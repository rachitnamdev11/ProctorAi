// =============================================================
// auth/models/Organization.js — Mongoose Schema
// =============================================================
// Represents an organization (exam platform customer) using
// ProctorAI. Each organization has one Owner account in Phase 1.
//
// Fields:
//   name            → Full name of the owner (person)
//   email           → Unique login email (lowercased)
//   password        → Bcrypt-hashed password (never returned to client)
//   companyName     → Organization / company name
//   role            → "Owner" (extensible for future roles)
//   emailVerified   → Phase 2 will add email verification
//   refreshTokens   → SHA-256 hashed refresh tokens (array)
//   timestamps      → createdAt, updatedAt (auto-managed by Mongoose)
//
// Security:
//   - Pre-save hook hashes plain password before storing
//   - comparePassword() uses bcrypt.compare (constant-time)
//   - toJSON() strips password + refreshTokens from responses
// =============================================================

'use strict';

const mongoose = require('mongoose');
const bcrypt   = require('bcryptjs');

const SALT_ROUNDS = 12;

// ── Schema Definition ─────────────────────────────────────
const organizationSchema = new mongoose.Schema(
  {
    name: {
      type:     String,
      required: [true, 'Name is required'],
      trim:     true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },

    email: {
      type:      String,
      required:  [true, 'Email is required'],
      unique:    true,
      lowercase: true,
      trim:      true,
      match:     [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },

    password: {
      type:      String,
      required:  [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters'],
      select:    false, // never returned in queries by default
    },

    companyName: {
      type:      String,
      required:  [true, 'Company name is required'],
      trim:      true,
      minlength: [2, 'Company name must be at least 2 characters'],
      maxlength: [150, 'Company name cannot exceed 150 characters'],
    },

    role: {
      type:    String,
      enum:    ['Owner'],
      default: 'Owner',
    },

    emailVerified: {
      type:    Boolean,
      default: false,
    },

    // SHA-256 hashed refresh tokens — multiple devices supported
    refreshTokens: {
      type:    [String],
      default: [],
      select:  false, // never returned in queries by default
    },
  },
  {
    timestamps: true, // adds createdAt + updatedAt automatically
  }
);

// ── Indexes ───────────────────────────────────────────────
// Note: email index is already created automatically via unique:true above

// ── Pre-Save Hook: Hash Password ──────────────────────────
// Only runs when password field is actually modified (not on every save)
organizationSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();

  try {
    this.password = await bcrypt.hash(this.password, SALT_ROUNDS);
    next();
  } catch (err) {
    next(err);
  }
});

// ── Instance Method: comparePassword ─────────────────────
// bcrypt.compare is constant-time — safe against timing attacks
organizationSchema.methods.comparePassword = async function (plainPassword) {
  return bcrypt.compare(plainPassword, this.password);
};

// ── Static Method: findByEmail ────────────────────────────
// Re-selects password explicitly since it's excluded by default
organizationSchema.statics.findByEmail = function (email) {
  return this.findOne({ email: email.toLowerCase().trim() }).select('+password +refreshTokens');
};

// ── toJSON Transform: Sanitize Output ─────────────────────
// Removes sensitive fields before any JSON serialization
organizationSchema.set('toJSON', {
  transform: function (_doc, ret) {
    delete ret.password;
    delete ret.refreshTokens;
    delete ret.__v;
    return ret;
  },
});

const Organization = mongoose.model('Organization', organizationSchema);

module.exports = Organization;
