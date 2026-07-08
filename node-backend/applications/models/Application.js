// =============================================================
// applications/models/Application.js — Mongoose Schema
// =============================================================
// Represents an API application created by an organization.
// Each application gets its own unique API key + secret key pair.
//
// Key generation:
//   applicationId  → app_[uuid]             (unique, permanent)
//   apiKey         → pk_live_[48hex]        (public, stored plaintext)
//   secretKey raw  → sk_live_[64hex]        (returned ONCE, never stored)
//   secretKeyHash  → SHA-256(secretKey raw) (stored, used for validation)
//
// The raw secretKey is NEVER persisted. The toJSON() transform
// also strips secretKeyHash so it never leaks via API responses.
// =============================================================

'use strict';

const mongoose = require('mongoose');
const crypto   = require('crypto');

// ── Key generation helpers ────────────────────────────────
function generateApplicationId() {
  return `app_${crypto.randomUUID()}`;
}

function generateApiKey() {
  return `pk_live_${crypto.randomBytes(24).toString('hex')}`;
}

function generateRawSecret() {
  return `sk_live_${crypto.randomBytes(32).toString('hex')}`;
}

function hashSecret(raw) {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

// ── Slug helper ───────────────────────────────────────────
function toSlug(name) {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 60);
}

// ── Schema ────────────────────────────────────────────────
const applicationSchema = new mongoose.Schema(
  {
    organizationId: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'Organization',
      required: [true, 'Organization ID is required'],
      index:    true,
    },

    applicationName: {
      type:      String,
      required:  [true, 'Application name is required'],
      trim:      true,
      minlength: [2, 'Application name must be at least 2 characters'],
      maxlength: [100, 'Application name cannot exceed 100 characters'],
    },

    applicationSlug: {
      type:      String,
      lowercase: true,
      trim:      true,
    },

    description: {
      type:      String,
      trim:      true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
      default:   '',
    },

    // Unique application identifier (app_uuid) — never changes
    applicationId: {
      type:   String,
      unique: true,
    },

    // Public API key — stored plaintext (safe to expose)
    apiKey: {
      type:   String,
      unique: true,
      select: true,
    },

    // SHA-256 hash of the secret key — NEVER the raw value
    secretKeyHash: {
      type:   String,
      select: false, // excluded from all queries by default
    },

    status: {
      type:    String,
      enum:    ['active', 'suspended'],
      default: 'active',
    },
  },
  {
    timestamps: true,
  }
);

// ── Compound index: slug unique per org ───────────────────
applicationSchema.index({ organizationId: 1, applicationSlug: 1 }, { unique: true, sparse: true });
applicationSchema.index({ organizationId: 1, createdAt: -1 });

// ── Pre-validate: auto-generate fields if new doc ─────────
applicationSchema.pre('validate', function (next) {
  if (this.isNew) {
    if (!this.applicationId) this.applicationId = generateApplicationId();
    if (!this.apiKey)        this.apiKey        = generateApiKey();
    if (!this.applicationSlug && this.applicationName) {
      this.applicationSlug = toSlug(this.applicationName);
    }
    // secretKeyHash is set explicitly by the controller (it also needs raw for response)
  }
  next();
});

// ── Static: generate a fresh key pair ────────────────────
// Returns { rawSecret, secretKeyHash } — controller stores hash, returns raw once.
applicationSchema.statics.generateSecretPair = function () {
  const rawSecret    = generateRawSecret();
  const secretKeyHash = hashSecret(rawSecret);
  return { rawSecret, secretKeyHash };
};

// ── Static: verify a presented secret against stored hash ─
applicationSchema.statics.verifySecret = function (raw, storedHash) {
  const presented = hashSecret(raw);
  // Constant-time compare
  const a = Buffer.from(presented,  'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
};

// ── toJSON: strip sensitive / internal fields ─────────────
applicationSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.secretKeyHash;
    delete ret.__v;
    return ret;
  },
});

module.exports = {
  Application: mongoose.model('Application', applicationSchema),
  generateRawSecret,
  hashSecret,
  toSlug,
};
