// Global Team Helper Functions
let userTeams = [];
let activeTeamKey = localStorage.getItem('codefix_active_team') || null;

// Initialize Teams on Auth Load
async function initTeams(user) {
  if (!user) return;
  await loadUserTeams(user);
  renderTeamSidebarUI();
}

// Fetch teams where user is a member
async function loadUserTeams(user) {
  try {
    const email = user.email.toLowerCase().trim();
    const snapshot = await db.collection('teams')
      .where('members', 'array-contains', email)
      .get();

    userTeams = [];
    snapshot.forEach(doc => userTeams.push({ id: doc.id, ...doc.data() }));

    if (userTeams.length > 0) {
      const exists = userTeams.some(t => t.key === activeTeamKey);
      if (!exists) {
        activeTeamKey = userTeams[0].key;
        localStorage.setItem('codefix_active_team', activeTeamKey);
      }
    } else {
      activeTeamKey = null;
      localStorage.removeItem('codefix_active_team');
    }
  } catch (err) {
    console.error("Error loading teams:", err);
  }
}

// Render Team Switcher in Sidebar
function renderTeamSidebarUI() {
  const teamSelect = document.getElementById('team-select');
  if (!teamSelect) return;

  if (userTeams.length === 0) {
    teamSelect.innerHTML = '<option value="">No Teams Joined</option>';
    return;
  }

  teamSelect.innerHTML = userTeams.map(team => `
    <option value="${team.key}" ${team.key === activeTeamKey ? 'selected' : ''}>
      ${team.name} (${team.key})
    </option>
  `).join('');
}

// Switch Active Team
function switchActiveTeam(key) {
  if (!key) return;
  activeTeamKey = key;
  localStorage.setItem('codefix_active_team', key);
  showToast(`Switched active team`, 'info');
  window.location.reload();
}

// Generate Unique Team Key (e.g. TEAM-8291)
function generateTeamKey(name) {
  const prefix = name.replace(/[^a-zA-Z]/g, '').substring(0, 4).toUpperCase() || 'TEAM';
  const randomNum = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${randomNum}`;
}

// Create Team Handler
async function handleCreateTeam(teamName) {
  if (!teamName) return;
  const teamKey = generateTeamKey(teamName);
  const email = currentUser.email.toLowerCase().trim();

  try {
    await db.collection('teams').add({
      name: teamName,
      key: teamKey,
      createdBy: email,
      members: [email],
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });

    localStorage.setItem('codefix_active_team', teamKey);
    showToast(`Team "${teamName}" created! Key: ${teamKey}`, 'success');
    closeTeamModals();
    window.location.reload();
  } catch (err) {
    showToast('Failed to create team: ' + err.message, 'error');
  }
}

// Join Team Handler
async function handleJoinTeam(teamKeyInput) {
  const key = teamKeyInput.toUpperCase().trim();
  if (!key) return;
  const email = currentUser.email.toLowerCase().trim();

  try {
    const snapshot = await db.collection('teams').where('key', '==', key).get();
    if (snapshot.empty) {
      showToast('Invalid Team Key! Check with your team leader.', 'error');
      return;
    }

    const teamDoc = snapshot.docs[0];
    const teamData = teamDoc.data();

    if (!teamData.members.includes(email)) {
      await db.collection('teams').doc(teamDoc.id).update({
        members: firebase.firestore.FieldValue.arrayUnion(email)
      });
    }

    localStorage.setItem('codefix_active_team', key);
    showToast(`Successfully joined team "${teamData.name}"!`, 'success');
    closeTeamModals();
    window.location.reload();
  } catch (err) {
    showToast('Failed to join team: ' + err.message, 'error');
  }
}

// Feature 1 & 2: Manage Team Modal & View Members
function openManageTeamModal() {
  const currentTeam = userTeams.find(t => t.key === activeTeamKey);
  if (!currentTeam) {
    showToast('No active team selected. Create or join a team first!', 'error');
    return;
  }

  const currentUserEmail = currentUser.email.toLowerCase().trim();
  const isCreator = currentTeam.createdBy.toLowerCase().trim() === currentUserEmail;

  document.getElementById('manage-team-title').textContent = currentTeam.name;
  document.getElementById('manage-team-key').textContent = currentTeam.key;
  document.getElementById('manage-team-count').textContent = (currentTeam.members || []).length;

  const membersListElem = document.getElementById('manage-team-members');
  membersListElem.innerHTML = (currentTeam.members || []).map(member => {
    const isLeader = member.toLowerCase().trim() === currentTeam.createdBy.toLowerCase().trim();
    return `
      <div style="display: flex; justify-content: space-between; align-items: center; padding: 0.5rem 0.75rem; background: var(--bg-primary); border-radius: 0.375rem; border: 1px solid var(--border-color); font-size: 0.85rem;">
        <span><i class="fa-solid fa-user" style="margin-right: 0.5rem; color: var(--text-muted);"></i> ${member}</span>
        ${isLeader ? '<span class="badge badge-open" style="font-size: 0.65rem;">LEADER</span>' : '<span class="badge" style="font-size: 0.65rem; background: var(--border-color); color: var(--text-primary);">MEMBER</span>'}
      </div>
    `;
  }).join('');

  const deleteBtn = document.getElementById('delete-team-btn');
  const leaveBtn = document.getElementById('leave-team-btn');

  // Creator can DELETE team, Members can LEAVE team
  if (isCreator) {
    if (deleteBtn) deleteBtn.style.display = 'inline-flex';
    if (leaveBtn) leaveBtn.style.display = 'none';
  } else {
    if (deleteBtn) deleteBtn.style.display = 'none';
    if (leaveBtn) leaveBtn.style.display = 'inline-flex';
  }

  document.getElementById('manage-team-modal').classList.add('active');
}

function copyActiveTeamKey() {
  if (!activeTeamKey) return;
  navigator.clipboard.writeText(activeTeamKey);
  showToast('Team Key copied to clipboard!', 'success');
}

// Feature 1: Leave Team Handler
async function handleLeaveTeam() {
  const currentTeam = userTeams.find(t => t.key === activeTeamKey);
  if (!currentTeam) return;

  if (confirm(`Are you sure you want to leave team "${currentTeam.name}"?`)) {
    try {
      const email = currentUser.email.toLowerCase().trim();
      await db.collection('teams').doc(currentTeam.id).update({
        members: firebase.firestore.FieldValue.arrayRemove(email)
      });

      localStorage.removeItem('codefix_active_team');
      showToast(`Left team "${currentTeam.name}"`, 'info');
      closeTeamModals();
      window.location.reload();
    } catch (err) {
      showToast('Failed to leave team: ' + err.message, 'error');
    }
  }
}

// Feature 1: Delete Team Handler (Creator Only)
async function handleDeleteTeam() {
  const currentTeam = userTeams.find(t => t.key === activeTeamKey);
  if (!currentTeam) return;

  if (confirm(`DANGER: Are you sure you want to DELETE team "${currentTeam.name}"? All workspace team data will be permanently deleted.`)) {
    try {
      await db.collection('teams').doc(currentTeam.id).delete();
      localStorage.removeItem('codefix_active_team');
      showToast(`Team "${currentTeam.name}" deleted!`, 'success');
      closeTeamModals();
      window.location.reload();
    } catch (err) {
      showToast('Failed to delete team: ' + err.message, 'error');
    }
  }
}

// Feature 3 Helper: Verify if Assignee is in Active Team
function isUserInActiveTeam(assigneeEmail) {
  if (!activeTeamKey) return false;
  const currentTeam = userTeams.find(t => t.key === activeTeamKey);
  if (!currentTeam || !currentTeam.members) return false;

  const emailToTest = (assigneeEmail || '').toLowerCase().trim();
  return currentTeam.members.some(m => m.toLowerCase().trim() === emailToTest);
}

// Modal Helpers
function openCreateTeamModal() {
  document.getElementById('create-team-modal').classList.add('active');
}

function openJoinTeamModal() {
  document.getElementById('join-team-modal').classList.add('active');
}

function closeTeamModals() {
  const m1 = document.getElementById('create-team-modal');
  const m2 = document.getElementById('join-team-modal');
  const m3 = document.getElementById('manage-team-modal');
  if (m1) m1.classList.remove('active');
  if (m2) m2.classList.remove('active');
  if (m3) m3.classList.remove('active');
}