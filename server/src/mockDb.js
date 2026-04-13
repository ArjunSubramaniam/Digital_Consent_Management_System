const bcrypt = require('bcrypt');
const crypto = require('crypto');

function now() {
  return new Date();
}

function clone(value) {
  if (typeof structuredClone === 'function') return structuredClone(value);
  return JSON.parse(JSON.stringify(value));
}

function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return crypto.randomBytes(16).toString('hex');
}

function pickSelect(record, select) {
  if (!select) return record;
  const out = {};
  Object.keys(select).forEach((k) => {
    if (select[k]) out[k] = record[k];
  });
  return out;
}

function dateValue(v) {
  if (!v) return null;
  return v instanceof Date ? v : new Date(v);
}

function createMockState() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@demo.com';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin@12345';
  const userEmail = process.env.SEED_USER_EMAIL || 'user@demo.com';
  const userPassword = process.env.SEED_USER_PASSWORD || 'User@12345';

  const adminId = uuid();
  const userId = uuid();
  const createdAt = now();

  const users = [
    {
      id: adminId,
      email: adminEmail,
      password: bcrypt.hashSync(adminPassword, 10),
      role: 'ADMIN',
      createdAt
    },
    {
      id: userId,
      email: userEmail,
      password: bcrypt.hashSync(userPassword, 10),
      role: 'USER',
      createdAt
    }
  ];

  const consents = [];
  const auditLogs = [];
  const refreshTokens = [];

  return { users, consents, auditLogs, refreshTokens };
}

const state = global.__dcm_mock_db__ || createMockState();
if (!global.__dcm_mock_db__) global.__dcm_mock_db__ = state;

function consentEffectiveFilter(list, where) {
  if (!where) return list;
  return list.filter((c) => {
    if (where.userId && c.userId !== where.userId) return false;
    if (where.purpose && c.purpose !== where.purpose) return false;
    if (where.status && c.status !== where.status) return false;
    if (where.givenAt) {
      if (where.givenAt.gte && c.givenAt < where.givenAt.gte) return false;
      if (where.givenAt.lte && c.givenAt > where.givenAt.lte) return false;
    }
    return true;
  });
}

const db = {
  user: {
    async findUnique({ where, select } = {}) {
      let user = null;
      if (where?.id) user = state.users.find((u) => u.id === where.id) || null;
      if (where?.email) user = state.users.find((u) => u.email === where.email) || null;
      if (!user) return null;
      return clone(pickSelect(user, select));
    },
    async create({ data, select }) {
      const record = {
        id: uuid(),
        email: data.email,
        password: data.password,
        role: data.role || 'USER',
        createdAt: now()
      };
      state.users.push(record);
      return clone(pickSelect(record, select));
    },
    async upsert({ where, update, create }) {
      const existingIdx = state.users.findIndex((u) => u.email === where.email);
      if (existingIdx >= 0) {
        state.users[existingIdx] = { ...state.users[existingIdx], ...update };
        return clone(state.users[existingIdx]);
      }
      const record = {
        id: uuid(),
        email: create.email,
        password: create.password,
        role: create.role || 'USER',
        createdAt: now()
      };
      state.users.push(record);
      return clone(record);
    },
    async count() {
      return state.users.length;
    },
    async findMany({ select } = {}) {
      return clone(state.users.map((u) => pickSelect(u, select)));
    },
    async update({ where, data, select }) {
      const idx = state.users.findIndex((u) => u.id === where.id);
      if (idx < 0) throw new Error('User not found');
      state.users[idx] = { ...state.users[idx], ...data };
      return clone(pickSelect(state.users[idx], select));
    },
    async delete({ where }) {
      const idx = state.users.findIndex((u) => u.id === where.id);
      if (idx < 0) throw new Error('User not found');
      const [removed] = state.users.splice(idx, 1);
      state.consents = state.consents.filter((c) => c.userId !== removed.id);
      state.refreshTokens = state.refreshTokens.filter((t) => t.userId !== removed.id);
      state.auditLogs = state.auditLogs.map((a) => (a.userId === removed.id ? { ...a, userId: null } : a));
      return clone(removed);
    }
  },
  consent: {
    async create({ data }) {
      const record = {
        id: uuid(),
        userId: data.userId,
        purpose: data.purpose,
        dataTypes: data.dataTypes || [],
        status: data.status || 'ACTIVE',
        expiryDate: dateValue(data.expiryDate),
        signature: data.signature || '',
        givenAt: now(),
        revokedAt: dateValue(data.revokedAt),
        details: data.details || {},
        createdAt: now(),
        updatedAt: now()
      };
      state.consents.push(record);
      return clone(record);
    },
    async createMany({ data }) {
      const items = Array.isArray(data) ? data : [];
      items.forEach((d) => {
        state.consents.push({
          id: uuid(),
          userId: d.userId,
          purpose: d.purpose,
          dataTypes: d.dataTypes || [],
          status: d.status || 'ACTIVE',
          expiryDate: dateValue(d.expiryDate),
          signature: d.signature || '',
          givenAt: now(),
          revokedAt: dateValue(d.revokedAt),
          details: d.details || {},
          createdAt: now(),
          updatedAt: now()
        });
      });
      return { count: items.length };
    },
    async findMany({ where, orderBy, include, select } = {}) {
      let list = consentEffectiveFilter(state.consents, where);
      if (orderBy?.givenAt === 'desc') {
        list = [...list].sort((a, b) => b.givenAt.getTime() - a.givenAt.getTime());
      }
      if (include?.user?.select?.email) {
        return clone(list.map((c) => ({
          ...c,
          user: { email: state.users.find((u) => u.id === c.userId)?.email || '' }
        })));
      }
      if (select) {
        return clone(list.map((c) => pickSelect(c, select)));
      }
      return clone(list);
    },
    async findUnique({ where }) {
      const found = state.consents.find((c) => c.id === where.id);
      return found ? clone(found) : null;
    },
    async update({ where, data }) {
      const idx = state.consents.findIndex((c) => c.id === where.id);
      if (idx < 0) throw new Error('Consent not found');
      state.consents[idx] = {
        ...state.consents[idx],
        ...data,
        expiryDate: data.expiryDate ? dateValue(data.expiryDate) : state.consents[idx].expiryDate,
        revokedAt: Object.prototype.hasOwnProperty.call(data, 'revokedAt')
          ? dateValue(data.revokedAt)
          : state.consents[idx].revokedAt,
        updatedAt: now()
      };
      return clone(state.consents[idx]);
    },
    async delete({ where }) {
      const idx = state.consents.findIndex((c) => c.id === where.id);
      if (idx < 0) throw new Error('Consent not found');
      const [removed] = state.consents.splice(idx, 1);
      return clone(removed);
    }
  },
  auditLog: {
    async create({ data }) {
      const record = {
        id: uuid(),
        action: data.action,
        userId: data.userId || null,
        timestamp: now()
      };
      state.auditLogs.push(record);
      return clone(record);
    },
    async findMany({ where, orderBy, take } = {}) {
      let list = [...state.auditLogs];
      if (where?.userId) list = list.filter((a) => a.userId === where.userId);
      if (orderBy?.timestamp === 'desc') {
        list = list.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
      }
      if (typeof take === 'number') list = list.slice(0, take);
      return clone(list);
    }
  },
  refreshToken: {
    async findFirst({ where } = {}) {
      const found = state.refreshTokens.find((t) => {
        if (where?.userId && t.userId !== where.userId) return false;
        if (where?.tokenHash && t.tokenHash !== where.tokenHash) return false;
        if (Object.prototype.hasOwnProperty.call(where || {}, 'revokedAt') && t.revokedAt !== where.revokedAt) {
          return false;
        }
        return true;
      });
      return found ? clone(found) : null;
    },
    async create({ data }) {
      const record = {
        id: uuid(),
        userId: data.userId,
        tokenHash: data.tokenHash,
        createdAt: now(),
        expiresAt: dateValue(data.expiresAt),
        revokedAt: dateValue(data.revokedAt)
      };
      state.refreshTokens.push(record);
      return clone(record);
    },
    async update({ where, data }) {
      const idx = state.refreshTokens.findIndex((t) => t.id === where.id);
      if (idx < 0) throw new Error('Refresh token not found');
      state.refreshTokens[idx] = { ...state.refreshTokens[idx], ...data };
      return clone(state.refreshTokens[idx]);
    },
    async updateMany({ where, data }) {
      let count = 0;
      state.refreshTokens = state.refreshTokens.map((t) => {
        if (where?.userId && t.userId !== where.userId) return t;
        if (where?.tokenHash && t.tokenHash !== where.tokenHash) return t;
        if (Object.prototype.hasOwnProperty.call(where || {}, 'revokedAt') && t.revokedAt !== where.revokedAt) {
          return t;
        }
        count += 1;
        return { ...t, ...data };
      });
      return { count };
    }
  }
};

module.exports = db;
