// =============================================================
// auth/routes/authRoute.js — Authentication Routes
// =============================================================
//
// Mounted at: /api/auth  (in server.js)
//
// Routes:
//   POST /api/auth/register  → register new organization
//   POST /api/auth/login     → login + get tokens
//   POST /api/auth/logout    → logout + revoke refresh token
//   POST /api/auth/refresh   → rotate refresh token
//   GET  /api/auth/me        → get own profile (protected)
// =============================================================

'use strict';

const express = require('express');
const router  = express.Router();

const {
  register,
  login,
  logout,
  refresh,
  getMe,
} = require('../controllers/authController');

const { protect } = require('../middleware/authMiddleware');


// ── Async error wrapper ───────────────────────────────────
// Catches any async errors and passes them to Express error handler
// so controllers don't each need try/catch around every DB call.
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);


// ── Public Routes ─────────────────────────────────────────

// POST /api/auth/register
router.post('/register', asyncHandler(register));

// POST /api/auth/login
router.post('/login', asyncHandler(login));

// POST /api/auth/logout
router.post('/logout', asyncHandler(logout));

// POST /api/auth/refresh
router.post('/refresh', asyncHandler(refresh));


// ── Protected Routes ──────────────────────────────────────

// GET /api/auth/me  (requires valid access token)
router.get('/me', protect, asyncHandler(getMe));


module.exports = router;
