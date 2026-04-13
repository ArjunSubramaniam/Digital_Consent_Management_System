const express = require('express');
const prisma = require('../db');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/asyncHandler');
const { validateConsentForm } = require('../validators/consentValidators');
const { effectiveConsentStatus } = require('../utils/status');
const { writeAudit } = require('../utils/audit');
const { exportConsentPdf } = require('../utils/pdf');

const router = express.Router();

function parsePagination(req) {
  const page = Math.max(1, Number(req.query.page || 1));
  const pageSize = Math.min(50, Math.max(5, Number(req.query.pageSize || 10)));
  return { page, pageSize };
}

function safeDetailsFromBody(body) {
  return {
    fullName: body.fullName,
    email: body.email,
    phone: body.phone,
    organization: body.organization,
    marketing: body.marketing,
    analytics: body.analytics,
    research: body.research,
    medical: body.medical,
    thirdPartySharing: body.thirdPartySharing,
    location: body.location,
    health: body.health,
    financial: body.financial,
    termsAccepted: body.termsAccepted,
    consentPurposeDisplay: body.consentPurpose
  };
}

router.post('/', requireAuth(), asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const body = validateConsentForm(req.body || {});

  if (!body.termsAccepted) {
    return res.status(400).json({ message: 'Terms must be accepted' });
  }

  const expiry = new Date(body.expiryDate);
  const status = expiry.getTime() <= Date.now() ? 'EXPIRED' : 'ACTIVE';

  const consent = await prisma.consent.create({
    data: {
      userId,
      purpose: body.consentPurpose,
      dataTypes: body.dataTypes,
      status,
      expiryDate: expiry,
      signature: body.signature,
      revokedAt: null,
      details: safeDetailsFromBody(body)
    }
  });

  await writeAudit({ action: 'CONSENT_CREATE', userId });
  res.status(201).json({ consent });
}));

router.get('/', requireAuth(), asyncHandler(async (req, res) => {
  const { page, pageSize } = parsePagination(req);
  const q = String(req.query.q || '').trim().toLowerCase();
  const statusFilter = req.query.status ? String(req.query.status).toUpperCase() : null;
  const purposeFilter = req.query.purpose ? String(req.query.purpose).toUpperCase() : null;

  const from = req.query.from ? new Date(String(req.query.from)) : null;
  const to = req.query.to ? new Date(String(req.query.to)) : null;

  const role = req.user.role;
  const where = role === 'ADMIN' ? {} : { userId: req.user.id };

  const raw = await prisma.consent.findMany({
    where: {
      ...where,
      ...(purposeFilter ? { purpose: purposeFilter } : {}),
      ...(from || to ? {
        givenAt: {
          gte: from || undefined,
          lte: to || undefined
        }
      } : {})
    },
    orderBy: { givenAt: 'desc' }
  });

  const effective = raw.map((c) => ({
    ...c,
    effectiveStatus: effectiveConsentStatus(c)
  }));

  const filtered = effective.filter((c) => {
    if (statusFilter) {
      if (c.effectiveStatus !== statusFilter) return false;
    }
    if (q) {
      const hay = [
        c.id,
        c.purpose,
        c.signature,
        (c.details?.fullName || ''),
        (c.details?.organization || ''),
        (c.details?.email || '')
      ].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const total = filtered.length;
  const start = (page - 1) * pageSize;
  const items = filtered.slice(start, start + pageSize);

  res.json({ items, total, page, pageSize });
}));

router.get('/:id', requireAuth(), asyncHandler(async (req, res) => {
  const id = req.params.id;
  const consent = await prisma.consent.findUnique({
    where: { id }
  });
  if (!consent) return res.status(404).json({ message: 'Consent not found' });

  if (req.user.role !== 'ADMIN' && consent.userId !== req.user.id) {
    return res.status(403).json({ message: 'Forbidden' });
  }

  const effectiveStatus = effectiveConsentStatus(consent);
  res.json({ ...consent, effectiveStatus });
}));

router.put('/:id', requireAuth(), asyncHandler(async (req, res) => {
  const id = req.params.id;
  const existing = await prisma.consent.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ message: 'Consent not found' });
  if (req.user.role !== 'ADMIN' && existing.userId !== req.user.id) {
    return res.status(403).json({ message: 'Forbidden' });
  }
  if (existing.status === 'REVOKED') {
    return res.status(409).json({ message: 'Cannot edit revoked consent' });
  }

  const body = validateConsentForm(req.body || {});
  if (!body.termsAccepted) return res.status(400).json({ message: 'Terms must be accepted' });

  const expiry = new Date(body.expiryDate);
  const status = expiry.getTime() <= Date.now() ? 'EXPIRED' : 'ACTIVE';

  const updated = await prisma.consent.update({
    where: { id },
    data: {
      purpose: body.consentPurpose,
      dataTypes: body.dataTypes,
      status,
      expiryDate: expiry,
      signature: body.signature,
      revokedAt: null,
      details: safeDetailsFromBody(body)
    }
  });

  await writeAudit({ action: 'CONSENT_UPDATE', userId: req.user.id });
  res.json({ consent: updated });
}));

router.delete('/:id', requireAuth(), asyncHandler(async (req, res) => {
  const id = req.params.id;
  const existing = await prisma.consent.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ message: 'Consent not found' });
  if (req.user.role !== 'ADMIN' && existing.userId !== req.user.id) {
    return res.status(403).json({ message: 'Forbidden' });
  }

  await prisma.consent.delete({ where: { id } });
  await writeAudit({ action: 'CONSENT_DELETE', userId: req.user.id });
  res.json({ success: true });
}));

router.post('/:id/revoke', requireAuth(), asyncHandler(async (req, res) => {
  const id = req.params.id;
  const existing = await prisma.consent.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ message: 'Consent not found' });
  if (req.user.role !== 'ADMIN' && existing.userId !== req.user.id) {
    return res.status(403).json({ message: 'Forbidden' });
  }
  if (existing.status === 'REVOKED') {
    return res.status(409).json({ message: 'Already revoked' });
  }

  const revokedAt = new Date();
  const updated = await prisma.consent.update({
    where: { id },
    data: {
      status: 'REVOKED',
      revokedAt
    }
  });

  await writeAudit({ action: 'CONSENT_REVOKE', userId: req.user.id });
  res.json({ consent: { ...updated, effectiveStatus: 'REVOKED' } });
}));

router.get('/:id/export/pdf', requireAuth(), asyncHandler(async (req, res) => {
  const id = req.params.id;
  const consent = await prisma.consent.findUnique({ where: { id } });
  if (!consent) return res.status(404).json({ message: 'Consent not found' });
  if (req.user.role !== 'ADMIN' && consent.userId !== req.user.id) {
    return res.status(403).json({ message: 'Forbidden' });
  }

  const effectiveStatus = effectiveConsentStatus(consent);
  const user = await prisma.user.findUnique({ where: { id: consent.userId }, select: { email: true } });

  exportConsentPdf(res, {
    ...consent,
    status: effectiveStatus,
    user
  });

  await writeAudit({ action: 'CONSENT_EXPORT_PDF', userId: req.user.id });
}));

module.exports = router;

