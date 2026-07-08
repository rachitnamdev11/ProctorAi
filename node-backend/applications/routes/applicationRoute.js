// =============================================================
// applications/routes/applicationRoute.js
// =============================================================
// All routes require JWT authentication via protect middleware.
// Mounted at: /api/applications  (in server.js)
// =============================================================

'use strict';

const express = require('express');
const router  = express.Router();

const { protect } = require('../../auth/middleware/authMiddleware');
const {
  create,
  list,
  getOne,
  update,
  remove,
  regenerateSecret,
  getCredentials,
} = require('../controllers/applicationController');

// Async error wrapper — passes thrown errors to Express error handler
const asyncHandler = fn => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

// ── All routes below require a valid JWT ──────────────────
router.use(protect);

// CRUD
router.post('/',    asyncHandler(create));
router.get('/',     asyncHandler(list));
router.get('/:id',  asyncHandler(getOne));
router.put('/:id',  asyncHandler(update));
router.delete('/:id', asyncHandler(remove));

// Key management
router.post('/:id/regenerate-secret', asyncHandler(regenerateSecret));
router.get('/:id/credentials',        asyncHandler(getCredentials));

module.exports = router;
