(function() {
  const user = window.getStoredUser();
  if (!user || user.role !== 'admin') {
    window.location.href = 'index.html';
    return;
  }

  document.getElementById('adminUserInfo').textContent = user.email;

  const kpiTotal = document.getElementById('kpiTotal');
  const kpiActive = document.getElementById('kpiActive');
  const kpiRevoked = document.getElementById('kpiRevoked');
  const adminTableBody = document.getElementById('adminTableBody');
  const barCanvas = document.getElementById('barChart');
  const pieCanvas = document.getElementById('pieChart');

  let barChart = null;
  let pieChart = null;

  async function load() {
    const data = await window.api.getConsents();
    const list = data.consents || [];

    const uniqueEmails = [...new Set(list.map(c => c.userEmail))];
    kpiTotal.textContent = uniqueEmails.length;
    kpiActive.textContent = list.filter(c => c.status === 'active').length;
    kpiRevoked.textContent = list.filter(c => c.status === 'revoked').length;

    adminTableBody.innerHTML = list.length === 0
      ? '<tr><td colspan="4">No consents recorded.</td></tr>'
      : list.map(c => {
          const givenAt = c.givenAt ? new Date(c.givenAt).toLocaleString() : '—';
          const revokedAt = c.revokedAt ? new Date(c.revokedAt).toLocaleString() : '—';
          const badgeClass = c.status === 'active' ? 'badge-active' : 'badge-revoked';
          return '<tr><td>' + c.userEmail + '</td><td><span class="badge ' + badgeClass + '">' + c.status + '</span></td><td>' + givenAt + '</td><td>' + revokedAt + '</td></tr>';
        }).join('');

    const byUser = {};
    list.forEach(c => {
      byUser[c.userEmail] = (byUser[c.userEmail] || 0) + 1;
    });
    const userLabels = Object.keys(byUser).slice(0, 8);
    const userValues = userLabels.map(e => byUser[e]);

    if (barChart) barChart.destroy();
    barChart = new Chart(barCanvas, {
      type: 'bar',
      data: {
        labels: userLabels,
        datasets: [{
          label: 'Consents',
          data: userValues,
          backgroundColor: 'rgba(59, 130, 246, 0.6)',
          borderColor: 'rgb(59, 130, 246)',
          borderWidth: 1
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: { beginAtZero: true, ticks: { stepSize: 1 } }
        },
        plugins: {
          legend: { display: false }
        }
      }
    });

    const activeCount = list.filter(c => c.status === 'active').length;
    const revokedCount = list.filter(c => c.status === 'revoked').length;
    if (pieChart) pieChart.destroy();
    pieChart = new Chart(pieCanvas, {
      type: 'pie',
      data: {
        labels: ['Active', 'Revoked'],
        datasets: [{
          data: [activeCount, revokedCount],
          backgroundColor: ['#22c55e', '#ef4444'],
          borderWidth: 1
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

  load();
})();
