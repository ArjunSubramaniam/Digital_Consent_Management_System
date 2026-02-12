(function() {
  function getBase() {
    return window.location.origin;
  }

  window.api = {
    getBase: getBase,
    async login(email, password) {
      const res = await fetch(getBase() + '/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      return res.json();
    },
    async getConsents(role, userId) {
      const q = new URLSearchParams();
      if (role) q.set('role', role);
      if (userId) q.set('userId', userId);
      const res = await fetch(getBase() + '/consents?' + q.toString());
      return res.json();
    },
    async giveConsent(userId, userEmail) {
      const res = await fetch(getBase() + '/consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, userEmail })
      });
      return res.json();
    },
    async revokeConsent(consentId) {
      const res = await fetch(getBase() + '/consent/revoke', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ consentId })
      });
      return res.json();
    }
  };

  function getStoredUser() {
    try {
      const s = sessionStorage.getItem('user');
      return s ? JSON.parse(s) : null;
    } catch (e) {
      return null;
    }
  }

  window.getStoredUser = getStoredUser;
})();
