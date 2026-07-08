// =============================================================
// middleware/apiKey.js
// =============================================================
// Optional API key authentication middleware for the ProctorAI
// Node.js backend.
//
// Behavior:
//   - When API_KEY is set in .env, every request to protected
//     routes must include the header:
//       X-API-Key: <your-api-key>
//   - When API_KEY is NOT set (or empty), this middleware is
//     completely disabled — requests pass through unchanged.
//     (Backward-compatible default behavior)
//
// Usage in server.js:
//   const apiKeyAuth = require('./middleware/apiKey');
//   app.use('/api/proctor', apiKeyAuth, detectRoute);
// =============================================================

"use strict";

const API_KEY = process.env.API_KEY || "";

/**
 * API Key Authentication Middleware
 *
 * Checks for a valid X-API-Key header on incoming requests.
 * Disabled automatically when API_KEY env var is not configured.
 *
 * @param {import('express').Request}  req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function apiKeyAuth(req, res, next) {
  // ── Disabled mode (API_KEY not configured) ───────────────
  // Pass all requests through without any check.
  if (!API_KEY) {
    return next();
  }

  // ── Enabled mode: validate the X-API-Key header ──────────
  const providedKey = req.headers["x-api-key"] || "";

  if (!providedKey) {
    return res.status(401).json({
      error:  "Unauthorized",
      detail: "Missing X-API-Key header.",
      hint:   "Include the header: X-API-Key: <your-key>",
    });
  }

  // Constant-time comparison to prevent timing attacks
  if (!timingSafeEqual(providedKey, API_KEY)) {
    console.warn(`[apiKey] Invalid API key attempt from ${req.ip}`);
    return res.status(403).json({
      error:  "Forbidden",
      detail: "Invalid API key.",
    });
  }

  // Key is valid — continue to route handler
  next();
}

/**
 * Constant-time string comparison (prevents timing attacks).
 * Returns true only if both strings are identical.
 */
function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

module.exports = apiKeyAuth;
