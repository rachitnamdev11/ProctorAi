/**
 * ==============================================================
 *  ProctorAI SDK — Configuration Schema & Validator
 *  File: sdk/proctor-sdk.config.js
 *
 *  Use this module to:
 *  1. Validate user-supplied configuration
 *  2. Generate a fully-resolved config object with defaults
 *  3. Read config from environment variables (Node.js usage)
 *
 *  Usage:
 *    import { createConfig, validateConfig } from './proctor-sdk.config.js';
 *    const config = createConfig({ apiUrl: "http://myserver:5001" });
 *    validateConfig(config); // throws on invalid values
 * ==============================================================
 */

"use strict";

// ── Default values ────────────────────────────────────────────
const DEFAULT_CONFIG = {
  // ── Backend Connection ──────────────────────────────────
  /** Base URL of the ProctorAI Node.js backend */
  apiUrl: "http://localhost:5001",

  // ── Capture Settings ────────────────────────────────────
  /** Frame capture interval in milliseconds (min: 500) */
  captureInterval: 3000,

  /** JPEG compression quality (0.0 – 1.0) */
  imageQuality: 0.75,

  /** Width of captured frame in pixels */
  frameWidth: 640,

  /** Height of captured frame in pixels */
  frameHeight: 480,

  // ── Hardware ────────────────────────────────────────────
  /** Enable webcam capture */
  webcam: true,

  // ── Session ─────────────────────────────────────────────
  /** Exam session ID — auto-generated if null */
  sessionId: null,

  // ── UI ──────────────────────────────────────────────────
  /** Show floating camera preview widget */
  renderPreview: true,

  /**
   * Preview widget position
   * "bottom-right" | "bottom-left" | "top-right" | "top-left"
   */
  previewPosition: "bottom-right",

  // ── Monitoring Extras ───────────────────────────────────
  /** Detect browser tab switches / window minimization */
  monitorTabSwitch: true,

  // ── Thresholds (client-side) ────────────────────────────
  thresholds: {
    /**
     * Number of consecutive CHEATING cycles before emitting
     * an 'escalation' event. Set to 0 to disable escalation.
     */
    consecutiveViolationsAlert: 3,
  },

  // ── Logging ─────────────────────────────────────────────
  logging: {
    enabled: true,
    /**
     * Minimum log level to print.
     * "debug" | "info" | "warn" | "error" | "none"
     */
    level: "info",
  },

  // ── Legacy Callbacks (v1 backward compat) ───────────────
  /** @deprecated Use proctor.on("violation") */
  onDetection: null,
  /** @deprecated Use proctor.on("error") */
  onError: null,
};


// ── Config Schema ─────────────────────────────────────────────
// Each entry: { type, required, min?, max?, enum?, validator? }
const CONFIG_SCHEMA = {
  apiUrl:          { type: "string",   required: true },
  captureInterval: { type: "number",   required: true, min: 500,  max: 60000 },
  imageQuality:    { type: "number",   required: true, min: 0.1,  max: 1.0   },
  frameWidth:      { type: "number",   required: true, min: 160,  max: 3840  },
  frameHeight:     { type: "number",   required: true, min: 120,  max: 2160  },
  webcam:          { type: "boolean",  required: true },
  sessionId:       { type: "string",   required: false, nullable: true },
  renderPreview:   { type: "boolean",  required: true },
  previewPosition: {
    type: "string", required: true,
    enum: ["bottom-right", "bottom-left", "top-right", "top-left"],
  },
  monitorTabSwitch: { type: "boolean", required: true },
};


// ── createConfig ──────────────────────────────────────────────
/**
 * Creates a fully-resolved config by deep-merging user overrides
 * over the default values. Also applies environment variables
 * when running in Node.js.
 *
 * Priority (highest wins):
 *   Constructor params > window.PROCTOR_CONFIG / meta tag > env vars > defaults
 *
 * @param {Partial<typeof DEFAULT_CONFIG>} overrides
 * @returns {typeof DEFAULT_CONFIG}
 */
function createConfig(overrides = {}) {
  // 1. Start with defaults
  let config = deepMerge(DEFAULT_CONFIG, {});

  // 2. Apply environment variables (Node.js only)
  if (typeof process !== "undefined" && process.env) {
    const envOverrides = readEnvConfig();
    config = deepMerge(config, envOverrides);
  }

  // 3. Apply user overrides
  config = deepMerge(config, overrides);

  return config;
}


// ── validateConfig ────────────────────────────────────────────
/**
 * Validates a config object against the schema.
 * Throws a descriptive TypeError/RangeError on invalid values.
 *
 * @param {object} config
 * @throws {TypeError|RangeError}
 */
function validateConfig(config) {
  const errors = [];

  for (const [key, rule] of Object.entries(CONFIG_SCHEMA)) {
    const value = config[key];

    // Required check
    if (rule.required && (value === undefined || value === null) && !rule.nullable) {
      errors.push(`"${key}" is required.`);
      continue;
    }

    if (value === null && rule.nullable) continue;
    if (value === undefined || value === null) continue;

    // Type check
    if (rule.type === "boolean" && typeof value !== "boolean") {
      errors.push(`"${key}" must be a boolean, got ${typeof value}.`);
    }
    if (rule.type === "string" && typeof value !== "string") {
      errors.push(`"${key}" must be a string, got ${typeof value}.`);
    }
    if (rule.type === "number") {
      if (typeof value !== "number" || isNaN(value)) {
        errors.push(`"${key}" must be a number, got ${typeof value}.`);
      } else {
        if (rule.min !== undefined && value < rule.min) {
          errors.push(`"${key}" must be >= ${rule.min}, got ${value}.`);
        }
        if (rule.max !== undefined && value > rule.max) {
          errors.push(`"${key}" must be <= ${rule.max}, got ${value}.`);
        }
      }
    }

    // Enum check
    if (rule.enum && !rule.enum.includes(value)) {
      errors.push(`"${key}" must be one of [${rule.enum.join(", ")}], got "${value}".`);
    }
  }

  // Nested: thresholds
  if (config.thresholds) {
    if (typeof config.thresholds.consecutiveViolationsAlert !== "number") {
      errors.push(`"thresholds.consecutiveViolationsAlert" must be a number.`);
    }
  }

  // Nested: logging
  if (config.logging) {
    const validLevels = ["debug", "info", "warn", "error", "none"];
    if (!validLevels.includes(config.logging.level)) {
      errors.push(`"logging.level" must be one of [${validLevels.join(", ")}].`);
    }
  }

  if (errors.length > 0) {
    throw new TypeError(
      `[ProctorAI SDK] Invalid configuration:\n  • ${errors.join("\n  • ")}`
    );
  }

  return true;
}


// ── readEnvConfig ─────────────────────────────────────────────
/**
 * Reads ProctorAI configuration from environment variables.
 * Used when the SDK is loaded in a Node.js context (e.g., SSR, testing).
 *
 * Environment variable → config key mapping:
 *   PROCTOR_API_URL           → apiUrl
 *   PROCTOR_CAPTURE_INTERVAL  → captureInterval  (ms)
 *   PROCTOR_IMAGE_QUALITY     → imageQuality     (0.0-1.0)
 *   PROCTOR_SESSION_ID        → sessionId
 *   PROCTOR_RENDER_PREVIEW    → renderPreview    ("true"/"false")
 *   PROCTOR_MONITOR_TAB       → monitorTabSwitch ("true"/"false")
 *   PROCTOR_LOG_LEVEL         → logging.level
 *   PROCTOR_LOG_ENABLED       → logging.enabled  ("true"/"false")
 *
 * @returns {Partial<typeof DEFAULT_CONFIG>}
 */
function readEnvConfig() {
  const e = typeof process !== "undefined" ? process.env : {};
  const out = {};

  if (e.PROCTOR_API_URL)          out.apiUrl          = e.PROCTOR_API_URL;
  if (e.PROCTOR_CAPTURE_INTERVAL) out.captureInterval = parseInt(e.PROCTOR_CAPTURE_INTERVAL, 10);
  if (e.PROCTOR_IMAGE_QUALITY)    out.imageQuality    = parseFloat(e.PROCTOR_IMAGE_QUALITY);
  if (e.PROCTOR_SESSION_ID)       out.sessionId       = e.PROCTOR_SESSION_ID;
  if (e.PROCTOR_RENDER_PREVIEW)   out.renderPreview   = e.PROCTOR_RENDER_PREVIEW !== "false";
  if (e.PROCTOR_MONITOR_TAB)      out.monitorTabSwitch = e.PROCTOR_MONITOR_TAB !== "false";

  if (e.PROCTOR_LOG_LEVEL || e.PROCTOR_LOG_ENABLED !== undefined) {
    out.logging = {};
    if (e.PROCTOR_LOG_LEVEL)   out.logging.level   = e.PROCTOR_LOG_LEVEL;
    if (e.PROCTOR_LOG_ENABLED) out.logging.enabled = e.PROCTOR_LOG_ENABLED !== "false";
  }

  return out;
}


// ── deepMerge ─────────────────────────────────────────────────
function deepMerge(target, source) {
  const result = { ...target };
  for (const key of Object.keys(source)) {
    if (
      source[key] !== null &&
      typeof source[key] === "object" &&
      !Array.isArray(source[key]) &&
      typeof target[key] === "object"
    ) {
      result[key] = deepMerge(target[key], source[key]);
    } else if (source[key] !== undefined) {
      result[key] = source[key];
    }
  }
  return result;
}


// ── Exports ───────────────────────────────────────────────────
if (typeof module !== "undefined" && module.exports) {
  module.exports = { DEFAULT_CONFIG, CONFIG_SCHEMA, createConfig, validateConfig, readEnvConfig };
}

if (typeof window !== "undefined") {
  window.ProctorAIConfig = { DEFAULT_CONFIG, CONFIG_SCHEMA, createConfig, validateConfig };
}
