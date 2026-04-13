const jwt = require('jsonwebtoken');
const crypto = require('crypto');

const ACCESS_COOKIE = process.env.ACCESS_COOKIE_NAME || 'access_token';
const REFRESH_COOKIE = process.env.REFRESH_COOKIE_NAME || 'refresh_token';

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'dev-access-secret-change-me';
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret-change-me';

const ACCESS_TTL_SECONDS = Number(process.env.JWT_ACCESS_TTL_SECONDS || 900); // 15m
const REFRESH_TTL_SECONDS = Number(process.env.JWT_REFRESH_TTL_SECONDS || 60 * 60 * 24 * 7); // 7d

function sha256(input) {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function signAccessToken({ userId, role }) {
  return jwt.sign(
    { sub: userId, role },
    ACCESS_SECRET,
    { expiresIn: ACCESS_TTL_SECONDS }
  );
}

function signRefreshToken({ userId, jti }) {
  return jwt.sign(
    { sub: userId, jti },
    REFRESH_SECRET,
    { expiresIn: REFRESH_TTL_SECONDS }
  );
}

function verifyAccessToken(token) {
  return jwt.verify(token, ACCESS_SECRET);
}

function verifyRefreshToken(token) {
  return jwt.verify(token, REFRESH_SECRET);
}

function createCookieOptions(isSecure) {
  return {
    httpOnly: true,
    secure: isSecure,
    sameSite: isSecure ? 'none' : 'lax'
  };
}

function setAuthCookies(res, { accessToken, refreshToken, accessMaxAgeMs, refreshMaxAgeMs }) {
  const isSecure = process.env.NODE_ENV === 'production';
  const base = createCookieOptions(isSecure);

  res.cookie(ACCESS_COOKIE, accessToken, {
    ...base,
    maxAge: accessMaxAgeMs
  });
  res.cookie(REFRESH_COOKIE, refreshToken, {
    ...base,
    maxAge: refreshMaxAgeMs
  });
}

function clearAuthCookies(res) {
  const isSecure = process.env.NODE_ENV === 'production';
  const base = createCookieOptions(isSecure);
  res.clearCookie(ACCESS_COOKIE, base);
  res.clearCookie(REFRESH_COOKIE, base);
}

module.exports = {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  sha256,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  setAuthCookies,
  clearAuthCookies,
  ACCESS_TTL_SECONDS,
  REFRESH_TTL_SECONDS
};

