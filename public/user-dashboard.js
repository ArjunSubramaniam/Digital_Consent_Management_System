(function() {
  const user = window.getStoredUser();
  if (!user) {
    window.location.href = 'index.html';
    return;
  }

  const base = window.api.getBase();
  const userInfoEl = document.getElementById('userInfo');
  const consentStatusEl = document.getElementById('consentStatus');
  const lastUpdateEl = document.getElementById('lastUpdate');
  const historyBody = document.getElementById('historyTableBody');
  const btnGive = document.getElementById('btnGiveConsent');
  const btnRevoke = document.getElementById('btnRevokeConsent');
  const canvas = document.getElementById('activityChart');

  userInfoEl.textContent = user.email;

  function renderStatus(list) {
    const active = list.find(c => c.userId === user.id && c.status === 'active');
    consentStatusEl.textContent = active ? 'Active' : 'No consent';
    consentStatusEl.className = 'card-value ' + (active ? '' : '');
    const last = list.filter(c => c.userId === user.id)[0];
    if (last) {
      const d = last.revokedAt ? last.revokedAt : last.givenAt;
      lastUpdateEl.textContent = new Date(d).toLocaleString();
    } else {
      lastUpdateEl.textContent = '—';
    }
  }

  function renderTable(list) {
    const mine = list.filter(c => c.userId === user.id);
    if (mine.length === 0) {
      historyBody.innerHTML = '<tr><td colspan="3">No consent history yet.</td></tr>';
      return;
    }
    historyBody.innerHTML = mine.map(c => {
      const date = new Date(c.givenAt).toLocaleString();
      const statusClass = c.status === 'active' ? 'badge-active' : 'badge-revoked';
      const action = c.status === 'active'
        ? '<button type="button" class="btn btn-secondary btn-sm revoke-btn" data-id="' + c.id + '">Revoke</button>'
        : '—';
      return '<tr><td>' + date + '</td><td><span class="badge ' + statusClass + '">' + c.status + '</span></td><td>' + action + '</td></tr>';
    }).join('');
    historyBody.querySelectorAll('.revoke-btn').forEach(btn => {
      btn.addEventListener('click', function() {
        revokeConsent(this.getAttribute('data-id'));
      });
    });
  }

  async function loadConsents() {
    const data = await window.api.getConsents('user', user.id);
    const list = data.consents || [];
    renderStatus(list);
    renderTable(list);
    updateActivityChart(list);
    return list;
  }

  async function giveConsent() {
    const data = await window.api.giveConsent(user.id, user.email);
    if (data.success) await loadConsents();
    else alert(data.message || 'Failed to give consent');
  }

  async function revokeConsent(consentId) {
    const data = await window.api.revokeConsent(consentId);
    if (data.success) await loadConsents();
    else alert(data.message || 'Failed to revoke');
  }

  let activityChart = null;
  function updateActivityChart(list) {
    const mine = list.filter(c => c.userId === user.id);
    const last7 = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dayStr = d.toISOString().slice(0, 10);
      const count = mine.filter(c => (c.givenAt || '').slice(0, 10) === dayStr).length;
      last7.push({ label: d.toLocaleDateString('en-US', { weekday: 'short' }), count });
    }
    const labels = last7.map(x => x.label);
    const values = last7.map(x => x.count);

    if (activityChart) activityChart.destroy();
    activityChart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [{
          label: 'Consents given',
          data: values,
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
  }

  btnGive.addEventListener('click', giveConsent);
  btnRevoke.addEventListener('click', function() {
    const list = (window._lastConsents || []).filter(c => c.userId === user.id && c.status === 'active');
    const c = list[0];
    if (!c) {
      alert('No active consent to revoke.');
      return;
    }
    revokeConsent(c.id);
  });

  loadConsents().then(list => { window._lastConsents = list; });
})();
