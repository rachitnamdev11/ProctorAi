// =============================================================
// applications/middleware/apiKeyMiddleware.js
// =============================================================
// Validates API Key + Secret Key for SDK/exam session requests.
// Used by FUTURE endpoints (test sessions, live monitoring).
//
// Expected headers:
//   x-api-key:    pk_live_...   (public API key)
//   x-secret-key: sk_live_...  (raw secret — compared via SHA-256)
//
// On success: attaches req.application for downstream handlers
// On failure: 401 (missing/invalid key), 403 (wrong secret / suspended)
// =============================================================

'use strict';

const { Application } = require('../models/Application');

async function validateApiKey(req, res, next) {
  const apiKey    = req.headers['x-api-key'];
  const secretKey = req.headers['x-secret-key'];

  // ── Check both headers present ────────────────────────
  if (!apiKey) {
    return res.status(401).json({
      success: false,
      error:   'Missing API key',
      detail:  'Include x-api-key header with your public API key.',
    });
  }

  if (!secretKey) {
    return res.status(401).json({
      success: false,
      error:   'Missing secret key',
      detail:  'Include x-secret-key header with your secret key.',
    });
  }

  // ── Find application by API key ───────────────────────
  const app = await Application.findOne({ apiKey }).select('+secretKeyHash');

  if (!app) {
    return res.status(401).json({
      success: false,
      error:   'Invalid API key',
      detail:  'No application found with this API key.',
    });
  }

  // ── Check application status ──────────────────────────
  if (app.status === 'suspended') {
    return res.status(403).json({
      success: false,
      error:   'Application suspended',
      detail:  'This application has been suspended. Contact your organization admin.',
    });
  }

  // ── Verify secret key (constant-time) ─────────────────
  const isValidSecret = Application.verifySecret(secretKey, app.secretKeyHash);
  if (!isValidSecret) {
    return res.status(403).json({
      success: false,
      error:   'Invalid secret key',
      detail:  'The provided secret key does not match.',
    });
  }

  // ── Attach application to request ─────────────────────
  req.application = {
    id:             app._id,
    applicationId:  app.applicationId,
    organizationId: app.organizationId,
    status:         app.status,
  };

  next();
}

module.exports = { validateApiKey };
