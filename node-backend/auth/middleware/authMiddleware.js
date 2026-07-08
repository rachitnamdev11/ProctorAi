// =============================================================
// auth/middleware/authMiddleware.js — JWT Verification
// =============================================================
// Protects routes by verifying the Authorization Bearer token.
//
// Usage in routes:
//   const { protect } = require('../middleware/authMiddleware');
//   router.get('/me', protect, authController.getMe);
//
// On success:  attaches req.org = { id, email, role } and calls next()
// On failure:  returns 401 (missing/expired) or 403 (malformed)
// =============================================================

'use strict';

const { verifyAccessToken } = require('../services/authService');

/**
 * protect — JWT authentication middleware
 *
 * Reads token from: Authorization: Bearer <token>
 */
function protect(req, res, next) {
  const authHeader = req.headers.authorization || '';

  // ── Check header format ───────────────────────────────
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      error:   'Unauthorized',
      detail:  'No access token provided. Include: Authorization: Bearer <token>',
    });
  }

  const token = authHeader.split(' ')[1];

  if (!token || token === 'null' || token === 'undefined') {
    return res.status(401).json({
      success: false,
      error:   'Unauthorized',
      detail:  'Access token is empty.',
    });
  }

  // ── Verify token ──────────────────────────────────────
  try {
    const decoded = verifyAccessToken(token);

    // Attach org identity to request (does not hit DB)
    req.org = {
      id:    decoded.id,
      email: decoded.email,
      role:  decoded.role,
    };

    next();

  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        error:   'Token expired',
        detail:  'Access token has expired. Use POST /api/auth/refresh to get a new one.',
        code:    'TOKEN_EXPIRED',
      });
    }

    return res.status(403).json({
      success: false,
      error:   'Forbidden',
      detail:  'Invalid access token.',
    });
  }
}


/**
 * optionalAuth — Attaches org to req if a valid token is present.
 * Does NOT block unauthenticated requests.
 * Useful for routes that behave differently when logged in.
 */
function optionalAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';

  if (!authHeader.startsWith('Bearer ')) {
    req.org = null;
    return next();
  }

  const token = authHeader.split(' ')[1];

  try {
    req.org = verifyAccessToken(token);
  } catch {
    req.org = null;
  }

  next();
}


module.exports = { protect, optionalAuth };
