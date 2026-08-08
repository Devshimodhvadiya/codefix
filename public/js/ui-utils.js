// Utility Functions: Toasts, Modals, Theme Toggle, Formatting
function showToast(message, type = 'info') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    document.body.appendChild(container);
  }
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3500);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  const target = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', target);
  localStorage.setItem('codefix_theme', target);
}

function initTheme() {
  const saved = localStorage.getItem('codefix_theme') || 'light';
  document.documentElement.setAttribute('data-theme', saved);
}

function formatDate(timestamp) {
  if (!timestamp) return 'N/A';
  const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function getPriorityBadgeClass(priority) {
  switch (priority.toLowerCase()) {
    case 'critical': return 'color: #dc2626;';
    case 'high': return 'color: #ea580c;';
    case 'medium': return 'color: #d97706;';
    default: return 'color: #64748b;';
  }
}

function getStatusBadgeClass(status) {
  switch (status) {
    case 'Open': return 'badge-open';
    case 'In Progress': return 'badge-progress';
    case 'Resolved': return 'badge-resolved';
    default: return '';
  }
}

initTheme();