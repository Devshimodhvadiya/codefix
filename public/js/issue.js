const issueId = window.location.pathname.split('/').pop();
let currentIssueData = null;

auth.onAuthStateChanged(async (user) => {
  if (user && issueId) {
    if (typeof initTeams === 'function') {
      await initTeams(user);
    }
    loadIssueDetails();
    loadComments();
    loadActivities();
  }
});

async function loadIssueDetails() {
  try {
    const doc = await db.collection('issues').doc(issueId).get();
    if (!doc.exists) {
      showToast('Issue not found', 'error');
      window.location.href = '/issues';
      return;
    }

    currentIssueData = { id: doc.id, ...doc.data() };
    
    const idElem = document.getElementById('issue-id-display');
    const titleElem = document.getElementById('issue-title');
    const descElem = document.getElementById('issue-description');
    const assigneeElem = document.getElementById('issue-assignee');
    const labelElem = document.getElementById('issue-label');
    const authorElem = document.getElementById('issue-author');
    const dateElem = document.getElementById('issue-date');
    const statusSelect = document.getElementById('quick-status');
    const prioritySelect = document.getElementById('quick-priority');

    if (idElem) idElem.textContent = `#${currentIssueData.id.substring(0, 5)}`;
    if (titleElem) titleElem.textContent = currentIssueData.title || 'Untitled Issue';
    if (descElem) descElem.textContent = currentIssueData.description || 'No description provided.';
    if (assigneeElem) assigneeElem.textContent = currentIssueData.assignee || 'Unassigned';
    if (labelElem) labelElem.textContent = currentIssueData.labels || 'None';
    if (authorElem) authorElem.textContent = currentIssueData.createdBy || 'Unknown';
    if (dateElem) dateElem.textContent = formatDate(currentIssueData.createdAt);

    if (statusSelect) statusSelect.value = currentIssueData.status || 'Open';
    if (prioritySelect) prioritySelect.value = currentIssueData.priority || 'Medium';

    applyPermissions();

  } catch (err) {
    console.error("Error loading issue details:", err);
    showToast('Error loading issue details', 'error');
  }
}

// Smart Identity Matcher
function checkUserMatch(targetField, currentEmail, currentName) {
  if (!targetField) return false;

  const target = targetField.toLowerCase().trim();
  const email = (currentEmail || '').toLowerCase().trim();
  const name = (currentName || '').toLowerCase().trim();

  // 1. Direct match
  if (target === email || target === name) return true;

  // 2. Substring match
  if (email && (target.includes(email) || email.includes(target))) return true;
  if (name && (target.includes(name) || name.includes(target))) return true;

  // 3. Word-by-word normalized match
  const targetClean = target.replace(/[^a-z0-9]/g, '');
  const emailClean = email.replace(/[^a-z0-9]/g, '');
  const nameClean = name.replace(/[^a-z0-9]/g, '');

  if (emailClean && (targetClean.includes(emailClean) || emailClean.includes(targetClean))) return true;
  if (nameClean && (targetClean.includes(nameClean) || nameClean.includes(targetClean))) return true;

  const nameWords = name.split(/\s+/).filter(w => w.length >= 3);
  for (let word of nameWords) {
    if (targetClean.includes(word)) return true;
  }

  return false;
}

// Enforce Role-Based Permissions & Dynamic Workflow Buttons
function applyPermissions() {
  if (!currentIssueData || !currentUser) return;

  const userEmail = currentUser.email;
  const userName = currentUser.displayName;

  const issueCreator = currentIssueData.createdBy;
  const issueAssignee = currentIssueData.assignee;

  // Smart matching
  const isCreator = checkUserMatch(issueCreator, userEmail, userName);
  const isAssignee = checkUserMatch(issueAssignee, userEmail, userName);

  const editBtn = document.getElementById('edit-btn');
  const deleteBtn = document.getElementById('delete-btn');
  const startBtn = document.getElementById('start-btn');
  const resolveBtn = document.getElementById('resolve-btn');
  const statusSelect = document.getElementById('quick-status');
  const prioritySelect = document.getElementById('quick-priority');

  if (isCreator || isAssignee) {
    if (editBtn) editBtn.style.display = 'inline-flex';
    if (statusSelect) statusSelect.disabled = false;
    if (prioritySelect) prioritySelect.disabled = false;

    // Show dynamic workflow buttons
    if (currentIssueData.status === 'Open') {
      if (startBtn) startBtn.style.display = 'inline-flex';
      if (resolveBtn) resolveBtn.style.display = 'none';
    } else if (currentIssueData.status === 'In Progress') {
      if (startBtn) startBtn.style.display = 'none';
      if (resolveBtn) resolveBtn.style.display = 'inline-flex';
    } else {
      // Resolved
      if (startBtn) startBtn.style.display = 'none';
      if (resolveBtn) resolveBtn.style.display = 'none';
    }
  } else {
    // Unrelated teammates
    if (editBtn) editBtn.style.display = 'none';
    if (startBtn) startBtn.style.display = 'none';
    if (resolveBtn) resolveBtn.style.display = 'none';
    if (statusSelect) statusSelect.disabled = true;
    if (prioritySelect) prioritySelect.disabled = true;
  }

  // Delete is Creator-only
  if (isCreator) {
    if (deleteBtn) deleteBtn.style.display = 'inline-flex';
  } else {
    if (deleteBtn) deleteBtn.style.display = 'none';
  }
}

// Quick Status Update
const quickStatusElem = document.getElementById('quick-status');
if (quickStatusElem) {
  quickStatusElem.addEventListener('change', async (e) => {
    const newStatus = e.target.value;
    try {
      await db.collection('issues').doc(issueId).update({ status: newStatus });
      await logActivity(`Status changed to ${newStatus} by ${currentUser.displayName || currentUser.email}`);
      showToast(`Status updated to ${newStatus}`, 'success');
      loadIssueDetails();
    } catch (err) {
      showToast('Failed to update status', 'error');
    }
  });
}

// Quick Priority Update
const quickPriorityElem = document.getElementById('quick-priority');
if (quickPriorityElem) {
  quickPriorityElem.addEventListener('change', async (e) => {
    const newPriority = e.target.value;
    try {
      await db.collection('issues').doc(issueId).update({ priority: newPriority });
      await logActivity(`Priority updated to ${newPriority} by ${currentUser.displayName || currentUser.email}`);
      showToast(`Priority updated to ${newPriority}`, 'success');
      loadIssueDetails();
    } catch (err) {
      showToast('Failed to update priority', 'error');
    }
  });
}

// Comments
async function loadComments() {
  const container = document.getElementById('comments-list');
  if (!container) return;
  try {
    const snapshot = await db.collection('comments')
      .where('issueId', '==', issueId)
      .orderBy('createdAt', 'asc')
      .get();

    if (snapshot.empty) {
      container.innerHTML = '<p style="color: var(--text-muted); font-size: 0.85rem;">No comments yet.</p>';
      return;
    }

    container.innerHTML = snapshot.docs.map(doc => {
      const data = doc.data();
      return `
        <div style="background: var(--bg-primary); padding: 0.75rem 1rem; border-radius: 0.5rem; border: 1px solid var(--border-color);">
          <div style="display: flex; justify-content: space-between; font-size: 0.8rem; color: var(--text-muted); margin-bottom: 0.35rem;">
            <strong>${data.userName}</strong>
            <span>${formatDate(data.createdAt)}</span>
          </div>
          <div style="font-size: 0.9rem;">${data.text}</div>
        </div>
      `;
    }).join('');
  } catch (err) {
    console.error(err);
  }
}

const commentFormElem = document.getElementById('comment-form');
if (commentFormElem) {
  commentFormElem.addEventListener('submit', async (e) => {
    e.preventDefault();
    const textInput = document.getElementById('comment-input');
    const text = textInput ? textInput.value.trim() : '';
    if (!text) return;

    try {
      await db.collection('comments').add({
        issueId,
        userId: currentUser.uid,
        userName: currentUser.displayName || currentUser.email,
        text,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });

      await logActivity(`Comment added by ${currentUser.displayName || currentUser.email}`);
      if (textInput) textInput.value = '';
      loadComments();
      showToast('Comment posted', 'success');
    } catch (err) {
      showToast('Failed to post comment', 'error');
    }
  });
}

// Delete Issue
const deleteBtnElem = document.getElementById('delete-btn');
if (deleteBtnElem) {
  deleteBtnElem.addEventListener('click', async () => {
    if (confirm('Are you sure you want to delete this issue?')) {
      try {
        await db.collection('issues').doc(issueId).delete();
        showToast('Issue deleted', 'success');
        window.location.href = '/issues';
      } catch (err) {
        showToast('Failed to delete issue', 'error');
      }
    }
  });
}

// Start Working & Resolve Handlers
const startBtnElem = document.getElementById('start-btn');
if (startBtnElem) {
  startBtnElem.addEventListener('click', async () => {
    try {
      await db.collection('issues').doc(issueId).update({ status: 'In Progress' });
      await logActivity(`Started working on issue (In Progress) by ${currentUser.displayName || currentUser.email}`);
      showToast('Status updated to In Progress!', 'success');
      loadIssueDetails();
    } catch (err) {
      showToast('Failed to update status', 'error');
    }
  });
}

const resolveBtnElem = document.getElementById('resolve-btn');
if (resolveBtnElem) {
  resolveBtnElem.addEventListener('click', async () => {
    try {
      await db.collection('issues').doc(issueId).update({ status: 'Resolved' });
      await logActivity(`Issue marked as Resolved by ${currentUser.displayName || currentUser.email}`);
      showToast('Issue marked as Resolved!', 'success');
      loadIssueDetails();
    } catch (err) {
      showToast('Failed to update status', 'error');
    }
  });
}

// Edit Modal Handler
const editBtnElem = document.getElementById('edit-btn');
if (editBtnElem) {
  editBtnElem.addEventListener('click', () => {
    if (!currentIssueData) return;
    document.getElementById('edit-form-title').value = currentIssueData.title || '';
    document.getElementById('edit-form-description').value = currentIssueData.description || '';
    document.getElementById('edit-form-priority').value = currentIssueData.priority || 'Medium';
    document.getElementById('edit-form-status').value = currentIssueData.status || 'Open';
    document.getElementById('edit-form-assignee').value = currentIssueData.assignee || '';
    document.getElementById('edit-form-label').value = currentIssueData.labels || '';
    document.getElementById('edit-issue-modal').classList.add('active');
  });
}

function closeEditModal() {
  const modal = document.getElementById('edit-issue-modal');
  if (modal) modal.classList.remove('active');
}

const editFormElem = document.getElementById('edit-issue-form');
if (editFormElem) {
  editFormElem.addEventListener('submit', async (e) => {
    e.preventDefault();
    const assigneeVal = document.getElementById('edit-form-assignee').value.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (assigneeVal && !emailRegex.test(assigneeVal)) {
      showToast('Assignee must be a valid email address', 'error');
      return;
    }

    // ⛔ Feature 3 Check: Verify Assignee is in Active Team ⛔
    if (assigneeVal && typeof isUserInActiveTeam === 'function' && !isUserInActiveTeam(assigneeVal)) {
      alert(`⚠️ Pop-Up: User "${assigneeVal}" is NOT in your team workspace!\n\nIssues can only be assigned to members of your active team. Please ask them to join using Team Key: ${activeTeamKey}`);
      return; // Stop form submission
    }

    const updatedData = {
      title: document.getElementById('edit-form-title').value,
      description: document.getElementById('edit-form-description').value,
      priority: document.getElementById('edit-form-priority').value,
      status: document.getElementById('edit-form-status').value,
      assignee: assigneeVal.toLowerCase(),
      labels: document.getElementById('edit-form-label').value
    };

    try {
      await db.collection('issues').doc(issueId).update(updatedData);
      await logActivity(`Issue details updated by ${currentUser.displayName || currentUser.email}`);
      showToast('Issue updated successfully', 'success');
      closeEditModal();
      loadIssueDetails();
    } catch (err) {
      showToast('Failed to update issue: ' + err.message, 'error');
    }
  });
}

// Activity Helpers
async function logActivity(text) {
  await db.collection('activities').add({
    issueId,
    text,
    createdAt: firebase.firestore.FieldValue.serverTimestamp()
  });
  loadActivities();
}

async function loadActivities() {
  const container = document.getElementById('activity-list');
  if (!container) return;
  try {
    const snapshot = await db.collection('activities')
      .where('issueId', '==', issueId)
      .orderBy('createdAt', 'desc')
      .get();

    container.innerHTML = snapshot.docs.map(doc => {
      const data = doc.data();
      return `
        <li class="timeline-item">
          <div style="font-size: 0.85rem; font-weight: 500;">${data.text}</div>
          <div class="timeline-time">${formatDate(data.createdAt)}</div>
        </li>
      `;
    }).join('');
  } catch (err) {
    console.error(err);
  }
}