let allIssues = [];

auth.onAuthStateChanged(async (user) => {
  if (user) {
    if (typeof initTeams === 'function') {
      await initTeams(user);
    }
    loadIssues();
  }
});

async function loadIssues() {
  try {
    if (!activeTeamKey) {
      allIssues = [];
      renderIssues();
      return;
    }

    // Fetch issues strictly belonging to the active team workspace
    const snapshot = await db.collection('issues')
      .where('teamKey', '==', activeTeamKey)
      .get();

    allIssues = [];
    snapshot.forEach(doc => {
      const data = doc.data();
      allIssues.push({ id: doc.id, ...data });
    });

    // Sort safely in JS memory by date
    allIssues.sort((a, b) => {
      const timeA = a.createdAt && a.createdAt.seconds ? a.createdAt.seconds : 0;
      const timeB = b.createdAt && b.createdAt.seconds ? b.createdAt.seconds : 0;
      return timeB - timeA;
    });

    renderIssues();
  } catch (error) {
    console.error("Firestore Load Error:", error);
    showToast('Failed to load issues: ' + error.message, 'error');
  }
}

function renderIssues() {
  const searchInput = document.getElementById('search-input');
  const statusSelect = document.getElementById('filter-status');
  const prioritySelect = document.getElementById('filter-priority');

  const searchTerm = searchInput ? searchInput.value.toLowerCase().trim() : '';
  const statusFilter = statusSelect ? statusSelect.value : 'All';
  const priorityFilter = prioritySelect ? prioritySelect.value : 'All';

  const urlParams = new URLSearchParams(window.location.search);
  const isMineOnly = urlParams.get('filter') === 'mine';

  const userDisplayName = (currentUser.displayName || '').toLowerCase().trim();
  const userEmail = (currentUser.email || '').toLowerCase().trim();

  const filtered = allIssues.filter(issue => {
    const issueTitle = (issue.title || '').toLowerCase();
    const issueIdStr = (issue.id || '').toLowerCase();
    const issueAssignee = (issue.assignee || '').toLowerCase().trim();
    const issueCreator = (issue.createdBy || '').toLowerCase().trim();

    const matchesSearch = issueTitle.includes(searchTerm) || issueIdStr.includes(searchTerm);
    const matchesStatus = statusFilter === 'All' || issue.status === statusFilter;
    const matchesPriority = priorityFilter === 'All' || issue.priority === priorityFilter;

    // Check if assigned to or created by current user
    const isAssignedToMe = issueAssignee && (
      issueAssignee === userEmail || 
      issueAssignee === userDisplayName || 
      userEmail.includes(issueAssignee) ||
      userDisplayName.includes(issueAssignee)
    );
    const isCreatedByMe = issueCreator && (
      issueCreator === userEmail || 
      issueCreator === userDisplayName ||
      userEmail.includes(issueCreator)
    );

    const matchesMine = !isMineOnly || isAssignedToMe || isCreatedByMe;

    return matchesSearch && matchesStatus && matchesPriority && matchesMine;
  });

  const tbody = document.getElementById('issues-list');
  if (!tbody) return;

  if (!activeTeamKey) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 2rem; color: var(--text-muted);">You have not created or joined a team yet. Click "+ Create Team" or "Join Team" in the sidebar.</td></tr>';
    return;
  }

  if (filtered.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 2rem; color: var(--text-muted);">No issues found matching parameters in this workspace.</td></tr>';
    return;
  }

  tbody.innerHTML = filtered.map(issue => `
    <tr onclick="window.location.href='/issue/${issue.id}'">
      <td><strong>#${issue.id.substring(0, 5)}</strong></td>
      <td style="font-weight: 600;">${issue.title}</td>
      <td><span class="priority-indicator" style="${getPriorityBadgeClass(issue.priority)}">${issue.priority}</span></td>
      <td><span class="badge ${getStatusBadgeClass(issue.status)}">${issue.status}</span></td>
      <td><span style="font-size:0.8rem; background: var(--border-color); padding: 0.2rem 0.5rem; border-radius: 4px;">${issue.labels || 'General'}</span></td>
      <td>${issue.assignee || 'Unassigned'}</td>
    </tr>
  `).join('');
}

// Attach Event Listeners
const searchElem = document.getElementById('search-input');
const statusElem = document.getElementById('filter-status');
const priorityElem = document.getElementById('filter-priority');

if (searchElem) searchElem.addEventListener('input', renderIssues);
if (statusElem) statusElem.addEventListener('change', renderIssues);
if (priorityElem) priorityElem.addEventListener('change', renderIssues);

// Modal Functions
function openCreateModal() {
  if (!activeTeamKey) {
    showToast('Please create or join a team first!', 'error');
    return;
  }
  document.getElementById('modal-title').textContent = 'Create New Issue';
  document.getElementById('issue-form').reset();
  document.getElementById('issue-id').value = '';
  document.getElementById('issue-modal').classList.add('active');
}

function closeModal() {
  document.getElementById('issue-modal').classList.remove('active');
}

// Issue Form Submission
const issueForm = document.getElementById('issue-form');
if (issueForm) {
  issueForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    if (!activeTeamKey) {
      showToast('No active workspace selected', 'error');
      return;
    }

    const assigneeVal = document.getElementById('form-assignee').value.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    // Email format validation
    if (assigneeVal && !emailRegex.test(assigneeVal)) {
      showToast('Assignee must be a valid email address (e.g. harshil@company.com)', 'error');
      return;
    }

    // ⛔ Feature 3 Check: Verify Assignee is in Active Team ⛔
    if (assigneeVal && typeof isUserInActiveTeam === 'function' && !isUserInActiveTeam(assigneeVal)) {
      alert(`⚠️ Pop-Up: User "${assigneeVal}" is NOT in your team workspace!\n\nIssues can only be assigned to members of your active team. Please ask them to join using Team Key: ${activeTeamKey}`);
      return; // Stop form submission
    }

    const issueId = document.getElementById('issue-id').value;
    const issueData = {
      title: document.getElementById('form-title').value,
      description: document.getElementById('form-description').value,
      priority: document.getElementById('form-priority').value,
      status: document.getElementById('form-status').value,
      assignee: assigneeVal.toLowerCase(),
      labels: document.getElementById('form-label').value,
      teamKey: activeTeamKey, // Attach to active team workspace
      createdBy: currentUser.email,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    };

    try {
      if (issueId) {
        await db.collection('issues').doc(issueId).update(issueData);
        showToast('Issue updated successfully', 'success');
      } else {
        const docRef = await db.collection('issues').add(issueData);
        
        await db.collection('activities').add({
          issueId: docRef.id,
          text: `Issue created by ${currentUser.displayName || currentUser.email}`,
          createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });

        showToast('Issue created successfully', 'success');
      }
      closeModal();
      loadIssues();
    } catch (err) {
      showToast('Failed to save issue: ' + err.message, 'error');
    }
  });
}