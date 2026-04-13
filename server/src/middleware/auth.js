const { z } = require('zod');
const prisma = require('../db');
const {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  ACCESS_TTL_SECONDS,
  REFRESH_TTL_SECONDS,
  clearAuthCookies,
  setAuthCookies,
  sha256,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken
} = require('../utils/jwt');

const UserPayloadSchema = z.object({
  sub: z.string().min(1),
  role: z.string().min(1)
});

async function rotateRefreshToken({ res, userId, oldJti, presentedRefreshToken }) {
  const presentedHash = sha256(presentedRefreshToken);
  const oldRecord = await prisma.refreshToken.findFirst({
    where: { userId, tokenHash: presentedHash, revokedAt: null }
  });

  if (!oldRecord) return null;
  if (oldRecord.expiresAt.getTime() <= Date.now()) return null;

  // Revoke old token (rotation)
  await prisma.refreshToken.update({
    where: { id: oldRecord.id },
    data: { revokedAt: new Date() }
  });

  const newJti = cryptoJti();
  const refreshToken = signRefreshToken({ userId, jti: newJti });
  const tokenHash = sha256(refreshToken);

  await prisma.refreshToken.create({
    data: {
      userId,
      tokenHash,
      expiresAt: new Date(Date.now() + REFRESH_TTL_SECONDS * 1000)
    }
  });

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return null;

  const accessToken = signAccessToken({ userId, role: user.role });
  setAuthCookies(res, {
    accessToken,
    refreshToken,
    accessMaxAgeMs: ACCESS_TTL_SECONDS * 1000,
    refreshMaxAgeMs: REFRESH_TTL_SECONDS * 1000
  });

  return { id: userId, role: user.role };
}

function cryptoJti() {
  // Avoid importing uuid: use built-in crypto
  return require('crypto').randomBytes(16).toString('hex');
}

function requireAuth(...allowedRoles) {
  return async function authMiddleware(req, res, next) {
    try {
      const accessToken = req.cookies?.[ACCESS_COOKIE];
      const refreshToken = req.cookies?.[REFRESH_COOKIE];

      if (accessToken) {
        try {
          const payload = verifyAccessToken(accessToken);
          const parsed = UserPayloadSchema.parse(payload);
          req.user = { id: parsed.sub, role: parsed.role };
        } catch (e) {
          // Fall through to refresh flow
        }
      }

      if (!req.user && refreshToken) {
        try {
          const payload = verifyRefreshToken(refreshToken);
          const parsed = z.object({ sub: z.string(), jti: z.string().min(1) }).parse(payload);
          const rotated = await rotateRefreshToken({
            res,
            userId: parsed.sub,
            oldJti: parsed.jti,
            presentedRefreshToken: refreshToken
          });
          if (!rotated) throw new Error('refresh invalid');
          req.user = rotated;
        } catch (e) {
          clearAuthCookies(res);
          return res.status(401).json({ message: 'Unauthorized' });
        }
      }

      if (!req.user) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      if (allowedRoles.length) {
        const ok = allowedRoles.includes(req.user.role);
        if (!ok) return res.status(403).json({ message: 'Forbidden' });
      }

      return next();
    } catch (err) {
      return next(err);
    }
  };
}

function getOptionalUser(req) {
  return req.user || null;
}

module.exports = {
  requireAuth,
  getOptionalUser,
  ACCESS_COOKIE,
  REFRESH_COOKIE
};

