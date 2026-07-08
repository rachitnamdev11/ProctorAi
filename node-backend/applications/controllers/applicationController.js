// =============================================================
// applications/controllers/applicationController.js
// =============================================================
// Handles all 7 application management endpoints.
// Every operation enforces tenant isolation via organizationId.
//
// Endpoints:
//   POST   /api/applications                       → create
//   GET    /api/applications                       → list
//   GET    /api/applications/:id                   → getOne
//   PUT    /api/applications/:id                   → update
//   DELETE /api/applications/:id                   → remove
//   POST   /api/applications/:id/regenerate-secret → regenerateSecret
//   GET    /api/applications/:id/credentials       → getCredentials
// =============================================================

'use strict';

const Joi = require('joi');
const { Application } = require('../models/Application');

// ── Validation schemas ────────────────────────────────────
const createSchema = Joi.object({
  applicationName: Joi.string().trim().min(2).max(100).required(),
  description: Joi.string().trim().max(500).allow('').optional(),
});

const updateSchema = Joi.object({
  applicationName: Joi.string().trim().min(2).max(100).optional(),
  description: Joi.string().trim().max(500).allow('').optional(),
  status: Joi.string().valid('active', 'suspended').optional(),
}).min(1); // at least one field required

// ── Helper: find app owned by org (404 if not found) ──────
async function findOwnedApp(id, orgId) {
  const app = await Application.findOne({ _id: id, organizationId: orgId });
  return app; // null if not found or not owned
}


// ══════════════════════════════════════════════════════════
// POST /api/applications — Create Application
// ══════════════════════════════════════════════════════════
async function create(req, res) {
  const { error, value } = createSchema.validate(req.body, { abortEarly: false });
  if (error) {
    return res.status(400).json({
      success: false,
      error: 'Validation failed',
      details: error.details.map(d => d.message),
    });
  }

  // Generate secret pair BEFORE creating the doc (so we can return raw once)
  const { rawSecret, secretKeyHash } = Application.generateSecretPair();

  const app = await Application.create({
    organizationId: req.org.id,
    applicationName: value.applicationName,
    description: value.description || '',
    secretKeyHash,   // store only the hash
  });

  console.log(`[apps] Created: "${app.applicationName}" (${app.applicationId}) for org ${req.org.id}`);

  return res.status(201).json({
    success: true,
    application: app,
    // Raw secret returned ONCE — never stored, never shown again
    credentials: {
      applicationId: app.applicationId,
      apiKey: app.apiKey,
      secretKey: rawSecret,
    },
    warning: 'Save the secretKey now — it will never be shown again.',
  });
}


// ══════════════════════════════════════════════════════════
// GET /api/applications — List all applications for org
// ══════════════════════════════════════════════════════════
async function list(req, res) {
  const apps = await Application.find({ organizationId: req.org.id })
    .sort({ createdAt: -1 })
    .lean();

  const total = apps.length;
  const active = apps.filter(a => a.status === 'active').length;
  const suspended = apps.filter(a => a.status === 'suspended').length;

  return res.status(200).json({
    success: true,
    stats: { total, active, suspended },
    applications: apps,
  });
}


// ══════════════════════════════════════════════════════════
// GET /api/applications/:id — Get single application
// ══════════════════════════════════════════════════════════
async function getOne(req, res) {
  const app = await findOwnedApp(req.params.id, req.org.id);

  if (!app) {
    return res.status(404).json({
      success: false,
      error: 'Application not found',
    });
  }

  return res.status(200).json({ success: true, application: app });
}


// ══════════════════════════════════════════════════════════
// PUT /api/applications/:id — Update application
// ══════════════════════════════════════════════════════════
async function update(req, res) {
  const { error, value } = updateSchema.validate(req.body, { abortEarly: false });
  if (error) {
    return res.status(400).json({
      success: false,
      error: 'Validation failed',
      details: error.details.map(d => d.message),
    });
  }

  const app = await findOwnedApp(req.params.id, req.org.id);
  if (!app) {
    return res.status(404).json({ success: false, error: 'Application not found' });
  }

  // Apply updates
  if (value.applicationName !== undefined) {
    app.applicationName = value.applicationName;
    // Regenerate slug when name changes
    const { toSlug } = require('../models/Application');
    app.applicationSlug = toSlug(value.applicationName);
  }
  if (value.description !== undefined) app.description = value.description;
  if (value.status !== undefined) app.status = value.status;

  await app.save();

  return res.status(200).json({ success: true, application: app });
}


// ══════════════════════════════════════════════════════════
// DELETE /api/applications/:id — Delete application
// ══════════════════════════════════════════════════════════
async function remove(req, res) {
  const app = await findOwnedApp(req.params.id, req.org.id);
  if (!app) {
    return res.status(404).json({ success: false, error: 'Application not found' });
  }

  await Application.deleteOne({ _id: app._id });

  console.log(`🗑️  [apps] Deleted: "${app.applicationName}" (${app.applicationId})`);

  return res.status(200).json({
    success: true,
    message: `Application "${app.applicationName}" deleted successfully.`,
  });
}


// ══════════════════════════════════════════════════════════
// POST /api/applications/:id/regenerate-secret
// Generates a new secret, invalidating the old one immediately.
// Returns raw secret ONCE — then only the hash is stored.
// ══════════════════════════════════════════════════════════
async function regenerateSecret(req, res) {
  const app = await Application.findOne({ _id: req.params.id, organizationId: req.org.id })
    .select('+secretKeyHash');

  if (!app) {
    return res.status(404).json({ success: false, error: 'Application not found' });
  }

  // Generate brand new secret pair
  const { rawSecret, secretKeyHash } = Application.generateSecretPair();
  app.secretKeyHash = secretKeyHash;
  await app.save();

  console.log(`🔑 [apps] Secret regenerated for: "${app.applicationName}" (${app.applicationId})`);

  return res.status(200).json({
    success: true,
    secretKey: rawSecret, // returned ONCE — never stored
    warning: 'This is the new secret key. Save it now — it will never be shown again.',
    applicationId: app.applicationId,
  });
}


// ══════════════════════════════════════════════════════════
// GET /api/applications/:id/credentials
// Returns public credentials only (no secret)
// ══════════════════════════════════════════════════════════
async function getCredentials(req, res) {
  const app = await findOwnedApp(req.params.id, req.org.id);
  if (!app) {
    return res.status(404).json({ success: false, error: 'Application not found' });
  }

  return res.status(200).json({
    success: true,
    credentials: {
      applicationId: app.applicationId,
      apiKey: app.apiKey,
      status: app.status,
    },
  });
}


module.exports = { create, list, getOne, update, remove, regenerateSecret, getCredentials };
