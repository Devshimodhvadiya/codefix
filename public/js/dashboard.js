let chartInstance = null;

auth.onAuthStateChanged(async (user) => {
  if (user) {
    await initTeams(user); // Initialize team list first
    loadDashboardData();
  }
});

async function loadDashboardData() {
  try {
    if (!activeTeamKey) {
      document.getElementById('stat-total').textContent = '0';
      document.getElementById('stat-open').textContent = '0';
      document.getElementById('stat-progress').textContent = '0';
      document.getElementById('stat-resolved').textContent = '0';
      document.getElementById('recent-issues-list').innerHTML = '<tr><td colspan="4" style="text-align:center; padding: 1.5rem;">No active team selected. Click "+ Create Team" in the sidebar to get started!</td></tr>';
      document.getElementById('my-issues-list').innerHTML = '<tr><td colspan="3" style="text-align:center; padding: 1.5rem;">No active team selected.</td></tr>';
      return;
    }

    // Fetch issues for current active team workspace
    const snapshot = await db.collection('issues')
      .where('teamKey', '==', activeTeamKey)
      .get();

    const issues = [];
    snapshot.forEach(doc => issues.push({ id: doc.id, ...doc.data() }));

    let openCount = 0;
    let progressCount = 0;
    let resolvedCount = 0;

    issues.forEach(issue => {
      if (issue.status === 'Open') openCount++;
      else if (issue.status === 'In Progress') progressCount++;
      else if (issue.status === 'Resolved') resolvedCount++;
    });

    // Update Stat Cards
    document.getElementById('stat-total').textContent = issues.length;
    document.getElementById('stat-open').textContent = openCount;
    document.getElementById('stat-progress').textContent = progressCount;
    document.getElementById('stat-resolved').textContent = resolvedCount;

    // Render Recent Issues
    const recentIssues = [...issues].sort((a, b) => {
      const timeA = a.createdAt && a.createdAt.seconds ? a.createdAt.seconds : 0;
      const timeB = b.createdAt && b.createdAt.seconds ? b.createdAt.seconds : 0;
      return timeB - timeA;
    }).slice(0, 5);

    const recentList = document.getElementById('recent-issues-list');
    recentList.innerHTML = recentIssues.length === 0 
      ? '<tr><td colspan="4" style="text-align:center; padding: 1.5rem;">No issues found in this team workspace.</td></tr>'
      : recentIssues.map(issue => `
        <tr onclick="window.location.href='/issue/${issue.id}'">
          <td><strong>#${issue.id.substring(0, 5)}</strong> ${issue.title}</td>
          <td><span class="badge ${getStatusBadgeClass(issue.status)}">${issue.status}</span></td>
          <td><span style="${getPriorityBadgeClass(issue.priority)}">${issue.priority}</span></td>
          <td>${issue.assignee || 'Unassigned'}</td>
        </tr>
      `).join('');

    // Render My Assigned Issues
    const userEmail = (currentUser.email || '').toLowerCase().trim();
    const myIssues = issues.filter(i => (i.assignee || '').toLowerCase().trim() === userEmail).slice(0, 5);
    
    const myIssuesList = document.getElementById('my-issues-list');
    myIssuesList.innerHTML = myIssues.length === 0
      ? '<tr><td colspan="3" style="text-align:center; padding: 1.5rem;">No issues assigned to you in this team.</td></tr>'
      : myIssues.map(issue => `
        <tr onclick="window.location.href='/issue/${issue.id}'">
          <td><strong>#${issue.id.substring(0, 5)}</strong> ${issue.title}</td>
          <td><span class="badge ${getStatusBadgeClass(issue.status)}">${issue.status}</span></td>
          <td><span style="${getPriorityBadgeClass(issue.priority)}">${issue.priority}</span></td>
        </tr>
      `).join('');

    renderChart(openCount, progressCount, resolvedCount);

  } catch (error) {
    console.error("Dashboard Load Error:", error);
    showToast('Failed to load dashboard data', 'error');
  }
}

function renderChart(open, progress, resolved) {
  const ctx = document.getElementById('statusChart').getContext('2d');
  if (chartInstance) chartInstance.destroy();

  chartInstance = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: ['Open', 'In Progress', 'Resolved'],
      datasets: [{
        data: [open, progress, resolved],
        backgroundColor: ['#2563eb', '#d97706', '#16a34a'],
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'bottom' }
      }
    }
  });
}