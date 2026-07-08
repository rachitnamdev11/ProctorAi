// =============================================================
// auth/services/authService.js — Token Generation & Verification
// =============================================================
// Encapsulates all JWT logic so controllers stay thin.
//
// Token Strategy:
//   - Access Token:  15 min TTL, sent in JSON response body.
//                    Frontend stores in memory / localStorage.
//   - Refresh Token: 7 day TTL, sent as httpOnly cookie.
//                    SHA-256 hash stored in DB for revocation.
//
// Security Notes:
//   - Separate secrets for access vs. refresh tokens.
//   - Refresh tokens stored hashed → DB breach cannot replay them.
//   - Token rotation: every refresh issues a new pair, old one revoked.
// =============================================================

'use strict';

const jwt    = require('jsonwebtoken');
const crypto = require('crypto');

// ── Read config from env ──────────────────────────────────
const ACCESS_SECRET   = process.env.JWT_SECRET         || 'proctor_ai_access_secret_change_in_prod';
const REFRESH_SECRET  = process.env.JWT_REFRESH_SECRET || 'proctor_ai_refresh_secret_change_in_prod';
const ACCESS_TTL      = process.env.ACCESS_TOKEN_TTL   || '15m';
const REFRESH_TTL     = process.env.REFRESH_TOKEN_TTL  || '7d';


// ── generateAccessToken ───────────────────────────────────
/**
 * Creates a short-lived JWT access token.
 *
 * Payload: { id, email, role }
 *
 * @param {object} org - Mongoose Organization document
 * @returns {string}   - Signed JWT string
 */
function generateAccessToken(org) {
  return jwt.sign(
    {
      id:   org._id.toString(),
      email: org.email,
      role:  org.role,
    },
    ACCESS_SECRET,
    { expiresIn: ACCESS_TTL }
  );
}


// ── generateRefreshToken ──────────────────────────────────
/**
 * Creates a long-lived JWT refresh token.
 * Includes a unique `jti` (JWT ID) for per-token revocation.
 *
 * @param {object} org - Mongoose Organization document
 * @returns {string}   - Signed JWT string
 */
function generateRefreshToken(org) {
  return jwt.sign(
    {
      id:  org._id.toString(),
      jti: crypto.randomBytes(16).toString('hex'), // unique per token
    },
    REFRESH_SECRET,
    { expiresIn: REFRESH_TTL }
  );
}


// ── verifyAccessToken ─────────────────────────────────────
/**
 * Verifies and decodes an access token.
 *
 * @param {string} token
 * @returns {object} decoded payload
 * @throws  {JsonWebTokenError | TokenExpiredError}
 */
function verifyAccessToken(token) {
  return jwt.verify(token, ACCESS_SECRET);
}


// ── verifyRefreshToken ────────────────────────────────────
/**
 * Verifies and decodes a refresh token.
 *
 * @param {string} token
 * @returns {object} decoded payload
 * @throws  {JsonWebTokenError | TokenExpiredError}
 */
function verifyRefreshToken(token) {
  return jwt.verify(token, REFRESH_SECRET);
}


// ── hashRefreshToken ──────────────────────────────────────
/**
 * SHA-256 hashes a refresh token for DB storage.
 * The plaintext token lives only in the httpOnly cookie.
 *
 * @param {string} token - raw refresh token JWT
 * @returns {string}     - hex digest
 */
function hashRefreshToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}


// ── createTokenPair ───────────────────────────────────────
/**
 * Generates both tokens and returns them together.
 *
 * @param {object} org
 * @returns {{ accessToken: string, refreshToken: string }}
 */
function createTokenPair(org) {
  return {
    accessToken:  generateAccessToken(org),
    refreshToken: generateRefreshToken(org),
  };
}


// ── refreshTokenCookieOptions ─────────────────────────────
/**
 * Returns cookie options for the refresh token.
 * httpOnly prevents JS access; SameSite=Strict prevents CSRF.
 */
function refreshTokenCookieOptions() {
  const secure = process.env.COOKIE_SECURE === 'true';
  return {
    httpOnly: true,
    secure,
    sameSite: 'Strict',
    maxAge:   7 * 24 * 60 * 60 * 1000, // 7 days in ms
    path:     '/api/auth',              // cookie only sent on auth routes
  };
}


module.exports = {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  hashRefreshToken,
  createTokenPair,
  refreshTokenCookieOptions,
};
