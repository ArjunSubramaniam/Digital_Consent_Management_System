const bcrypt = require('bcrypt');
const prisma = require('../db');
const { asyncHandler } = require('../middleware/asyncHandler');
const { requireAuth } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimiter');
const { logger } = require('../utils/logger');
const { writeAudit } = require('../utils/audit');
const {
  clearAuthCookies,
  setAuthCookies,
  signAccessToken,
  signRefreshToken,
  sha256,
  REFRESH_TTL_SECONDS,
  ACCESS_TTL_SECONDS,
  REFRESH_COOKIE
} = require('../utils/jwt');
const { loginSchema, registerSchema } = require('../validators/authValidators');

function cryptoJti() {
  return require('crypto').randomBytes(16).toString('hex');
}

const router = require('express').Router();

router.post('/register', authLimiter(), asyncHandler(async (req, res) => {
  const body = registerSchema.parse(req.body || {});
  const existing = await prisma.user.findUnique({ where: { email: body.email } });
  if (existing) return res.status(409).json({ message: 'Email already in use' });

  const passwordHash = await bcrypt.hash(body.password, 10);
  const user = await prisma.user.create({
    data: {
      email: body.email,
      password: passwordHash,
      role: 'USER'
    },
    select: { id: true, email: true, role: true, createdAt: true }
  });

  await writeAudit({ action: 'AUTH_REGISTER', userId: user.id });
  return res.status(201).json({ user });
}));

router.post('/login', authLimiter(), asyncHandler(async (req, res) => {
  const body = loginSchema.parse(req.body || {});
  const user = await prisma.user.findUnique({ where: { email: body.email } });
  if (!user) return res.status(401).json({ message: 'Invalid credentials' });

  const ok = await bcrypt.compare(body.password, user.password);
  if (!ok) return res.status(401).json({ message: 'Invalid credentials' });

  // Revoke previous active refresh tokens
  await prisma.refreshToken.updateMany({
    where: { userId: user.id, revokedAt: null },
    data: { revokedAt: new Date() }
  });

  const jti = cryptoJti();
  const refreshToken = signRefreshToken({ userId: user.id, jti });
  const tokenHash = sha256(refreshToken);
  const expiresAt = new Date(Date.now() + REFRESH_TTL_SECONDS * 1000);

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash,
      expiresAt
    }
  });

  const accessToken = signAccessToken({ userId: user.id, role: user.role });

  setAuthCookies(res, {
    accessToken,
    refreshToken,
    accessMaxAgeMs: ACCESS_TTL_SECONDS * 1000,
    refreshMaxAgeMs: REFRESH_TTL_SECONDS * 1000
  });

  await writeAudit({ action: 'AUTH_LOGIN', userId: user.id });
  logger.info('login success', { userId: user.id });

  res.json({
    user: { id: user.id, email: user.email, role: user.role }
  });
}));

router.post('/logout', requireAuth(), asyncHandler(async (req, res) => {
  const refreshTokenRaw = req.cookies?.[REFRESH_COOKIE];
  if (refreshTokenRaw) {
    const tokenHash = sha256(refreshTokenRaw);
    await prisma.refreshToken.updateMany({
      where: { userId: req.user.id, tokenHash, revokedAt: null },
      data: { revokedAt: new Date() }
    });
  }

  clearAuthCookies(res);
  await writeAudit({ action: 'AUTH_LOGOUT', userId: req.user.id });
  res.json({ success: true });
}));

router.get('/me', requireAuth(), asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: { id: true, email: true, role: true, createdAt: true }
  });
  return res.json({ user });
}));

module.exports = router;

