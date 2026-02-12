const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// --- In-memory store (used when PostgreSQL is not configured) ---
const users = [
  { id: '1', email: 'admin@example.com', password: 'admin123', role: 'admin' },
  { id: '2', email: 'user@example.com', password: 'user123', role: 'user' }
];
let consents = [
  { id: 'c1', userId: '2', userEmail: 'user@example.com', status: 'active', givenAt: new Date().toISOString(), revokedAt: null }
];

let usePg = false;
let pool = null;

function initDb() {
  const conn = process.env.DATABASE_URL;
  if (!conn) return;
  try {
    const { Pool } = require('pg');
    pool = new Pool({ connectionString: conn, ssl: conn.includes('localhost') ? false : { rejectUnauthorized: false } });
    usePg = true;
  } catch (e) {
    console.warn('PostgreSQL not available, using in-memory store.');
  }
}

async function getConsentsFromDb() {
  if (!usePg || !pool) return consents;
  try {
    const res = await pool.query('SELECT id, user_id as "userId", user_email as "userEmail", status, given_at as "givenAt", revoked_at as "revokedAt" FROM consents ORDER BY given_at DESC');
    return res.rows;
  } catch (e) {
    return consents;
  }
}

async function addConsentToDb(record) {
  if (!usePg || !pool) {
    consents.unshift(record);
    return record;
  }
  try {
    await pool.query(
      'INSERT INTO consents (id, user_id, user_email, status, given_at, revoked_at) VALUES ($1, $2, $3, $4, $5, $6)',
      [record.id, record.userId, record.userEmail, record.status, record.givenAt, record.revokedAt]
    );
    return record;
  } catch (e) {
    consents.unshift(record);
    return record;
  }
}

async function updateConsentInDb(id, status, revokedAt) {
  if (!usePg || !pool) {
    const c = consents.find(x => x.id === id);
    if (c) {
      c.status = status;
      c.revokedAt = revokedAt;
    }
    return c;
  }
  try {
    await pool.query('UPDATE consents SET status = $1, revoked_at = $2 WHERE id = $3', [status, revokedAt, id]);
    const res = await pool.query('SELECT id, user_id as "userId", user_email as "userEmail", status, given_at as "givenAt", revoked_at as "revokedAt" FROM consents WHERE id = $1', [id]);
    return res.rows[0] || null;
  } catch (e) {
    const c = consents.find(x => x.id === id);
    if (c) {
      c.status = status;
      c.revokedAt = revokedAt;
    }
    return c;
  }
}

// --- Routes ---

app.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  const u = users.find(x => x.email === email && x.password === password);
  if (!u) {
    return res.status(401).json({ success: false, message: 'Invalid credentials' });
  }
  res.json({ success: true, user: { id: u.id, email: u.email, role: u.role } });
});

app.get('/consents', async (req, res) => {
  const role = req.query.role;
  const userId = req.query.userId;
  let list = await getConsentsFromDb();
  if (role === 'user' && userId) {
    list = list.filter(c => c.userId === userId);
  }
  res.json({ consents: list });
});

app.post('/consent', async (req, res) => {
  const { userId, userEmail } = req.body || {};
  if (!userId || !userEmail) {
    return res.status(400).json({ success: false, message: 'userId and userEmail required' });
  }
  const id = 'c' + Date.now();
  const record = {
    id,
    userId,
    userEmail,
    status: 'active',
    givenAt: new Date().toISOString(),
    revokedAt: null
  };
  await addConsentToDb(record);
  res.json({ success: true, consent: record });
});

app.post('/consent/revoke', async (req, res) => {
  const { consentId } = req.body || {};
  const list = await getConsentsFromDb();
  const c = list.find(x => x.id === consentId);
  if (!c) {
    return res.status(404).json({ success: false, message: 'Consent not found' });
  }
  const revokedAt = new Date().toISOString();
  await updateConsentInDb(c.id, 'revoked', revokedAt);
  res.json({ success: true, consent: { ...c, status: 'revoked', revokedAt } });
});

// SPA fallback: serve index for non-file routes
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});
app.get('/user-dashboard.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'user-dashboard.html'));
});
app.get('/admin-dashboard.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin-dashboard.html'));
});

initDb();

if (!process.env.VERCEL) {
  function tryListen(port) {
    const server = app.listen(port, () => console.log('Server running on http://localhost:' + port));
    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.log('Port ' + port + ' in use, trying ' + (port + 1) + '...');
        tryListen(port + 1);
      } else {
        throw err;
      }
    });
  }
  tryListen(PORT);
}

module.exports = app;
