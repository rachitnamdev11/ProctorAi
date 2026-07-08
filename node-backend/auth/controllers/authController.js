// =============================================================
// auth/controllers/authController.js — Authentication Logic
// =============================================================
//
// Endpoints handled:
//   POST /api/auth/register  → create organization + return tokens
//   POST /api/auth/login     → verify credentials + return tokens
//   POST /api/auth/logout    → revoke refresh token + clear cookie
//   POST /api/auth/refresh   → rotate refresh token + new access token
//   GET  /api/auth/me        → return authenticated org profile
//
// Token Strategy:
//   - Access token  → JSON response body (15 min)
//   - Refresh token → httpOnly cookie (7 days, stored hashed in DB)
// =============================================================

'use strict';

const Organization = require('../models/Organization');
const {
  createTokenPair,
  verifyRefreshToken,
  generateAccessToken,
  hashRefreshToken,
  refreshTokenCookieOptions,
} = require('../services/authService');

// ── Joi Validation Schemas ────────────────────────────────
const Joi = require('joi');

const registerSchema = Joi.object({
  name:        Joi.string().trim().min(2).max(100).required(),
  email:       Joi.string().trim().email().lowercase().required(),
  password:    Joi.string().min(8).max(128).required(),
  companyName: Joi.string().trim().min(2).max(150).required(),
});

const loginSchema = Joi.object({
  email:    Joi.string().trim().email().lowercase().required(),
  password: Joi.string().min(1).required(),
});


// ── Helper: send token pair ───────────────────────────────
async function _sendTokens(res, org, statusCode = 200) {
  const { accessToken, refreshToken } = createTokenPair(org);

  // Store SHA-256 hash of refresh token in DB
  const tokenHash = hashRefreshToken(refreshToken);

  // Keep at most 5 refresh tokens per org (multi-device support)
  const existing = await Organization.findById(org._id).select('+refreshTokens');
  const tokens   = (existing.refreshTokens || []).slice(-4); // keep last 4
  tokens.push(tokenHash);

  await Organization.findByIdAndUpdate(org._id, { refreshTokens: tokens });

  // Set refresh token as httpOnly cookie
  res.cookie('refreshToken', refreshToken, refreshTokenCookieOptions());

  return res.status(statusCode).json({
    success: true,
    accessToken,
    org:     org.toJSON ? org.toJSON() : org,
  });
}


// ── POST /api/auth/register ───────────────────────────────
/**
 * Registers a new organization.
 *
 * Body: { name, email, password, companyName }
 *
 * Returns: 201 + { accessToken, org }
 * Errors:  400 (validation), 409 (duplicate email)
 */
async function register(req, res) {
  // ── Validate input ──────────────────────────────────────
  const { error, value } = registerSchema.validate(req.body, { abortEarly: false });
  if (error) {
    return res.status(400).json({
      success: false,
      error:   'Validation failed',
      details: error.details.map(d => d.message),
    });
  }

  const { name, email, password, companyName } = value;

  // ── Check for duplicate email ───────────────────────────
  const existing = await Organization.findOne({ email });
  if (existing) {
    return res.status(409).json({
      success: false,
      error:   'Email already registered',
      detail:  'An account with this email address already exists.',
    });
  }

  // ── Create organization ─────────────────────────────────
  // Password is hashed by the pre-save hook in the model
  const org = await Organization.create({ name, email, password, companyName });

  console.log(`✅ [auth] New organization registered: ${email} (${org._id})`);

  return _sendTokens(res, org, 201);
}


// ── POST /api/auth/login ──────────────────────────────────
/**
 * Authenticates an organization.
 *
 * Body: { email, password }
 *
 * Returns: 200 + { accessToken, org }
 * Errors:  400 (validation), 401 (wrong credentials)
 */
async function login(req, res) {
  // ── Validate input ──────────────────────────────────────
  const { error, value } = loginSchema.validate(req.body, { abortEarly: false });
  if (error) {
    return res.status(400).json({
      success: false,
      error:   'Validation failed',
      details: error.details.map(d => d.message),
    });
  }

  const { email, password } = value;

  // ── Find org (re-selects password) ─────────────────────
  const org = await Organization.findByEmail(email);

  // Use a generic message to avoid username enumeration
  if (!org) {
    return res.status(401).json({
      success: false,
      error:   'Invalid credentials',
      detail:  'Email or password is incorrect.',
    });
  }

  // ── Compare password (constant-time) ───────────────────
  const passwordMatch = await org.comparePassword(password);
  if (!passwordMatch) {
    console.warn(`⚠️  [auth] Failed login attempt for: ${email}`);
    return res.status(401).json({
      success: false,
      error:   'Invalid credentials',
      detail:  'Email or password is incorrect.',
    });
  }

  console.log(`✅ [auth] Login: ${email} (${org._id})`);

  return _sendTokens(res, org, 200);
}


// ── POST /api/auth/logout ─────────────────────────────────
/**
 * Logs out the current organization.
 *
 * Reads refresh token from cookie, removes its hash from DB,
 * and clears the cookie.
 *
 * Returns: 200 { success: true, message }
 */
async function logout(req, res) {
  const incomingToken = req.cookies?.refreshToken;

  if (incomingToken) {
    try {
      const decoded   = verifyRefreshToken(incomingToken);
      const tokenHash = hashRefreshToken(incomingToken);

      // Remove only this token hash from the DB
      await Organization.findByIdAndUpdate(decoded.id, {
        $pull: { refreshTokens: tokenHash },
      });
    } catch {
      // Token was already expired/invalid — still clear cookie
    }
  }

  // Clear the cookie
  res.clearCookie('refreshToken', { path: '/api/auth' });

  return res.status(200).json({
    success: true,
    message: 'Logged out successfully.',
  });
}


// ── POST /api/auth/refresh ────────────────────────────────
/**
 * Rotates the refresh token and issues a new access token.
 *
 * Reads refresh token from cookie.
 * On success: sets new cookie + returns new access token.
 * On failure: 401.
 */
async function refresh(req, res) {
  const incomingToken = req.cookies?.refreshToken;

  if (!incomingToken) {
    return res.status(401).json({
      success: false,
      error:   'No refresh token',
      detail:  'Refresh token cookie is missing. Please log in again.',
    });
  }

  // ── Verify the refresh token ────────────────────────────
  let decoded;
  try {
    decoded = verifyRefreshToken(incomingToken);
  } catch {
    res.clearCookie('refreshToken', { path: '/api/auth' });
    return res.status(401).json({
      success: false,
      error:   'Invalid or expired refresh token',
      detail:  'Please log in again.',
    });
  }

  // ── Confirm token hash exists in DB ────────────────────
  const tokenHash = hashRefreshToken(incomingToken);
  const org       = await Organization.findById(decoded.id).select('+refreshTokens');

  if (!org || !org.refreshTokens.includes(tokenHash)) {
    // Token reuse detected — revoke all tokens for this org
    if (org) {
      await Organization.findByIdAndUpdate(org._id, { refreshTokens: [] });
      console.warn(`🚨 [auth] Refresh token reuse detected for org ${org.email}. All tokens revoked.`);
    }
    res.clearCookie('refreshToken', { path: '/api/auth' });
    return res.status(401).json({
      success: false,
      error:   'Refresh token reuse detected',
      detail:  'Security event: please log in again.',
    });
  }

  // ── Rotate: remove old hash, add new ───────────────────
  const { accessToken, refreshToken: newRefreshToken } = createTokenPair(org);
  const newHash = hashRefreshToken(newRefreshToken);

  const updatedTokens = org.refreshTokens.filter(t => t !== tokenHash);
  updatedTokens.push(newHash);

  await Organization.findByIdAndUpdate(org._id, { refreshTokens: updatedTokens });

  res.cookie('refreshToken', newRefreshToken, refreshTokenCookieOptions());

  return res.status(200).json({
    success:     true,
    accessToken,
  });
}


// ── GET /api/auth/me ──────────────────────────────────────
/**
 * Returns the authenticated organization's profile.
 * Protected by authMiddleware — req.org already has { id, email, role }.
 *
 * Returns: 200 { success: true, org }
 */
async function getMe(req, res) {
  const org = await Organization.findById(req.org.id);

  if (!org) {
    return res.status(404).json({
      success: false,
      error:   'Organization not found',
    });
  }

  return res.status(200).json({
    success: true,
    org,
  });
}


module.exports = { register, login, logout, refresh, getMe };
