// =============================================================
// middleware/rateLimit.js
// =============================================================
// Simple in-memory rate limiter for the ProctorAI Node.js backend.
// No external dependencies (no express-rate-limit needed).
//
// Configuration (via .env):
//   RATE_LIMIT_WINDOW_MS=60000      (1 minute window)
//   RATE_LIMIT_MAX_REQUESTS=100     (max 100 requests per window)
//   RATE_LIMIT_ENABLED=true         (set to false to disable)
//
// Behavior:
//   - Tracks request counts per IP address
//   - Returns 429 Too Many Requests when limit is exceeded
//   - Window resets automatically per IP after WINDOW_MS
//   - When RATE_LIMIT_ENABLED=false, passes all requests through
//
// Note: For multi-process/cluster deployments, use Redis-backed
//       rate limiting instead (e.g., rate-limit-redis).
//
// Usage in server.js:
//   const rateLimit = require('./middleware/rateLimit');
//   app.use('/api/proctor', rateLimit);
// =============================================================

"use strict";

// ── Configuration ─────────────────────────────────────────────
const ENABLED     = process.env.RATE_LIMIT_ENABLED   !== "false";
const WINDOW_MS   = parseInt(process.env.RATE_LIMIT_WINDOW_MS    || "60000", 10); // 1 min
const MAX_REQS    = parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || "100",   10); // per window

// In-memory store: Map<ip, { count: number, resetAt: number }>
const _store = new Map();

// ── Periodic cleanup (every 5 minutes) ────────────────────────
// Removes expired entries to prevent unbounded memory growth.
setInterval(() => {
  const now = Date.now();
  for (const [ip, entry] of _store.entries()) {
    if (now >= entry.resetAt) {
      _store.delete(ip);
    }
  }
}, 5 * 60 * 1000).unref(); // .unref() prevents keeping the process alive

/**
 * Rate Limiting Middleware
 *
 * @param {import('express').Request}  req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function rateLimit(req, res, next) {
  // ── Disabled mode ──────────────────────────────────────────
  if (!ENABLED) return next();

  // ── Identify client ────────────────────────────────────────
  // Use X-Forwarded-For if behind a proxy/load balancer, fall back to req.ip
  const ip =
    (req.headers["x-forwarded-for"] || "").split(",")[0].trim() ||
    req.ip ||
    "unknown";

  const now    = Date.now();
  const entry  = _store.get(ip);

  // ── First request from this IP ─────────────────────────────
  if (!entry || now >= entry.resetAt) {
    _store.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    _setHeaders(res, 1, MAX_REQS, now + WINDOW_MS);
    return next();
  }

  // ── Increment and check ────────────────────────────────────
  entry.count += 1;

  if (entry.count > MAX_REQS) {
    const retryAfterSec = Math.ceil((entry.resetAt - now) / 1000);
    res.setHeader("Retry-After", retryAfterSec);
    _setHeaders(res, entry.count, MAX_REQS, entry.resetAt);
    console.warn(`[rateLimit] Rate limit exceeded for IP: ${ip} (${entry.count} requests)`);
    return res.status(429).json({
      error:      "Too Many Requests",
      detail:     `Rate limit: ${MAX_REQS} requests per ${WINDOW_MS / 1000}s window.`,
      retryAfter: retryAfterSec,
    });
  }

  _setHeaders(res, entry.count, MAX_REQS, entry.resetAt);
  next();
}

/**
 * Set standard rate-limit response headers.
 */
function _setHeaders(res, current, limit, resetAt) {
  res.setHeader("X-RateLimit-Limit",     limit);
  res.setHeader("X-RateLimit-Remaining", Math.max(0, limit - current));
  res.setHeader("X-RateLimit-Reset",     Math.ceil(resetAt / 1000)); // Unix timestamp
}

module.exports = rateLimit;
