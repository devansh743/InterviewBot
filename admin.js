function seedAdminAccount() {
  if (!state.users['admin@interviewbot.com']) {
    state.users['admin@interviewbot.com'] = {
      name: 'Admin',
      email: 'admin@interviewbot.com',
      password: 'admin123',
      role: 'admin',
      createdAt: new Date().toISOString()
    };
    localStorage.setItem('ib_users', JSON.stringify(state.users));
  }
}

function isAdmin() {
  return !!state.user && state.user.role === 'admin';
}

function formatDuration(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${m}m ${sec}s`;
  if (m > 0) return `${m}m ${sec}s`;
  return `${sec}s`;
}

function getAllSessions() {
  const all = [];
  Object.entries(state.sessions || {}).forEach(([email, list]) => {
    const user = state.users[email] || { name: email, role: 'user' };
    list.forEach(session => {
      all.push({
        email,
        userName: user.name || email,
        userRole: user.role || 'user',
        ...session
      });
    });
  });
  return all.sort((a, b) => new Date(b.createdAt || b.date || 0) - new Date(a.createdAt || a.date || 0));
}

function updateAdminDashboard() {
  if (!isAdmin()) return;
  const allSessions = getAllSessions();
  const userCount = Object.keys(state.users || {}).length;
  const totalSessions = allSessions.length;
  const totalUsage = allSessions.reduce((sum, s) => sum + (s.duration || 0), 0);
  const avgScore = allSessions.length
    ? Math.round(allSessions.reduce((sum, s) => sum + (s.totalScore || 0), 0) / allSessions.length)
    : 0;

  const totalUsersEl = document.getElementById('admin-total-users');
  const totalSessionsEl = document.getElementById('admin-total-sessions');
  const totalUsageEl = document.getElementById('admin-total-usage');
  const avgScoreEl = document.getElementById('admin-avg-score');

  if (totalUsersEl) totalUsersEl.textContent = userCount;
  if (totalSessionsEl) totalSessionsEl.textContent = totalSessions;
  if (totalUsageEl) totalUsageEl.textContent = formatDuration(totalUsage);
  if (avgScoreEl) avgScoreEl.textContent = avgScore;

  const userRows = Object.entries(state.users || {}).map(([email, u]) => {
    const userSessions = state.sessions[email] || [];
    const userUsage = userSessions.reduce((sum, s) => sum + (s.duration || 0), 0);
    const userScore = userSessions.length
      ? Math.round(userSessions.reduce((sum, s) => sum + (s.totalScore || 0), 0) / userSessions.length)
      : 0;
    return `
      <tr>
        <td>${u.name || email}</td>
        <td>${email}</td>
        <td>${u.role || 'user'}</td>
        <td>${userSessions.length}</td>
        <td>${formatDuration(userUsage)}</td>
        <td>${userScore}</td>
      </tr>`;
  }).join('');

  const userTableBody = document.getElementById('admin-user-table-body');
  if (userTableBody) {
    userTableBody.innerHTML = userRows || '<tr><td colspan="6" style="text-align:center;color:var(--text3);padding:1rem;">No users found</td></tr>';
  }

  const sessionRows = allSessions.map(s => `
    <tr>
      <td>${s.userName}</td>
      <td>${s.email}</td>
      <td>${s.company || 'Practice Mode'}</td>
      <td>${s.role || 'General'}</td>
      <td>${s.totalScore || 0}</td>
      <td>${s.duration ? formatDuration(s.duration) : '0s'}</td>
      <td>${s.date || ''}</td>
    </tr>`).join('');

  const sessionTableBody = document.getElementById('admin-session-table-body');
  if (sessionTableBody) {
    sessionTableBody.innerHTML = sessionRows || '<tr><td colspan="7" style="text-align:center;color:var(--text3);padding:1rem;">No sessions yet</td></tr>';
  }
}

window.addEventListener('DOMContentLoaded', () => {
  seedAdminAccount();
  if (state && typeof updateAdminDashboard === 'function') {
    updateAdminDashboard();
  }
});
