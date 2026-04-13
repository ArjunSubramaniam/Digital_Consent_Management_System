const express = require('express');
const prisma = require('../db');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/asyncHandler');
const { writeAudit } = require('../utils/audit');

const router = express.Router();

function monthKey(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function effectiveConsentStatus(consent) {
  if (consent.status === 'REVOKED') return 'REVOKED';
  const isExpired = consent.expiryDate && consent.expiryDate.getTime() <= Date.now();
  if (isExpired) return 'EXPIRED';
  return consent.status;
}

router.get('/kpis', requireAuth('ADMIN'), asyncHandler(async (req, res) => {
  const [totalUsers, consents] = await Promise.all([
    prisma.user.count(),
    prisma.consent.findMany({
      select: { id: true, userId: true, purpose: true, status: true, expiryDate: true, givenAt: true }
    })
  ]);

  const effective = consents.map((c) => ({
    ...c,
    effectiveStatus: effectiveConsentStatus(c)
  }));

  const active = effective.filter((c) => c.effectiveStatus === 'ACTIVE').length;
  const revoked = effective.filter((c) => c.effectiveStatus === 'REVOKED').length;
  const expired = effective.filter((c) => c.effectiveStatus === 'EXPIRED').length;

  const purposeDistribution = effective.reduce((acc, c) => {
    acc[c.purpose] = (acc[c.purpose] || 0) + 1;
    return acc;
  }, {});

  const activeVsRevoked = {
    active,
    revoked
  };

  // Monthly trends: last 6 months
  const now = new Date();
  const keys = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now);
    d.setMonth(d.getMonth() - i);
    keys.push(monthKey(d));
  }

  const monthlyTrends = keys.map((k) => ({
    month: k,
    consents: effective.filter((c) => monthKey(c.givenAt) === k).length
  }));

  res.json({
    totalUsers,
    activeConsents: active,
    revokedConsents: revoked,
    expiredConsents: expired,
    charts: {
      purposes: purposeDistribution,
      activeVsRevoked,
      monthlyTrends
    }
  });
}));

router.get('/users', requireAuth('ADMIN'), asyncHandler(async (req, res) => {
  const users = await prisma.user.findMany({
    select: { id: true, email: true, role: true, createdAt: true }
  });
  res.json({ users });
}));

router.put('/users/:id', requireAuth('ADMIN'), asyncHandler(async (req, res) => {
  const id = req.params.id;
  const role = String(req.body?.role || '').toUpperCase();
  if (!['ADMIN', 'USER'].includes(role)) return res.status(400).json({ message: 'Invalid role' });

  const updated = await prisma.user.update({
    where: { id },
    data: { role },
    select: { id: true, email: true, role: true, createdAt: true }
  });

  await writeAudit({ action: 'ADMIN_USER_UPDATE', userId: req.user.id });
  res.json({ user: updated });
}));

router.delete('/users/:id', requireAuth('ADMIN'), asyncHandler(async (req, res) => {
  const id = req.params.id;
  await prisma.user.delete({ where: { id } });
  await writeAudit({ action: 'ADMIN_USER_DELETE', userId: req.user.id });
  res.json({ success: true });
}));

router.get('/audit', requireAuth('ADMIN'), asyncHandler(async (req, res) => {
  const limit = Math.min(200, Math.max(1, Number(req.query.limit || 50)));
  const items = await prisma.auditLog.findMany({
    orderBy: { timestamp: 'desc' },
    take: limit
  });
  res.json({ items });
}));

router.get('/consents/export/csv', requireAuth('ADMIN'), asyncHandler(async (req, res) => {
  const consents = await prisma.consent.findMany({
    orderBy: { givenAt: 'desc' },
    include: { user: { select: { email: true } } }
  });

  const headers = ['id', 'userEmail', 'purpose', 'dataTypes', 'status', 'effectiveStatus', 'expiryDate', 'signature', 'givenAt', 'revokedAt'];
  const lines = [headers.join(',')];

  consents.forEach((c) => {
    const effectiveStatus = effectiveConsentStatus(c);
    const row = [
      c.id,
      (c.user?.email || '').replace(/,/g, ' '),
      c.purpose,
      (c.dataTypes || []).join('|'),
      c.status,
      effectiveStatus,
      c.expiryDate?.toISOString?.() || '',
      String(c.signature).replace(/,/g, ' '),
      c.givenAt?.toISOString?.() || '',
      c.revokedAt?.toISOString?.() || ''
    ];
    lines.push(row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','));
  });

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="consents.csv"');
  res.status(200).send(lines.join('\n'));

  await writeAudit({ action: 'ADMIN_EXPORT_CSV', userId: req.user.id });
}));

module.exports = router;

