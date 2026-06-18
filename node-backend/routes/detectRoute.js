// =====================================================
// routes/detectRoute.js
// =====================================================
// A "route" file connects URL paths to controller functions.
// This file defines what happens when someone hits POST /detect.
//
// Why a separate file?
//   server.js stays clean — it just registers routes.
//   All URL-to-function mappings live here.
//   All actual logic lives in detectController.js.
//
// Flow:
//   POST /detect
//     → multer parses the request (handles file uploads)
//     → handleDetect() in the controller runs the logic
// =====================================================

const express = require('express');
const multer  = require('multer');

// Import the controller function that handles the detection logic
const { handleDetect } = require('../controllers/detectController');

// ── Create a Router ────────────────────────────────────
// An Express Router is a mini-app that handles a group of routes.
// We export it and mount it in server.js with a base path.
const router = express.Router();


// ── Configure Multer ───────────────────────────────────
// Multer handles multipart/form-data requests (file uploads).
//
// memoryStorage() means uploaded files are kept in memory (RAM)
// as a Buffer — we don't save them to disk at this step.
// The controller converts the buffer to base64 later.
//
// Why use multer even when React sends base64 JSON?
//   - Our controller supports BOTH base64-JSON and file uploads
//   - multer only activates when a file is actually uploaded
//   - For base64 JSON requests, multer does nothing (req.body still works)
const storage = multer.memoryStorage();

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // Max file size: 10 MB
  },
  fileFilter: (req, file, callback) => {
    // Only accept image files (jpeg, png, gif, webp)
    if (file.mimetype.startsWith('image/')) {
      callback(null, true);  // Accept the file
    } else {
      callback(new Error('Only image files are allowed!'), false); // Reject
    }
  },
});


// ── POST /detect ───────────────────────────────────────
/**
 * Main detection route.
 *
 * Accepts two formats:
 *
 * Format 1 — JSON with base64 image (used by React frontend):
 *   Content-Type: application/json
 *   Body: { "image": "<base64>", "sessionId": "abc" }
 *
 * Format 2 — File upload (for testing or SDK integration):
 *   Content-Type: multipart/form-data
 *   Field name: "frame" (the image file)
 *
 * upload.single('frame') tells multer to look for a file
 * field named "frame". If no file is found, it skips silently.
 */
router.post(
  '/detect',             // URL path (relative to where this router is mounted)
  upload.single('frame'), // Middleware: multer processes "frame" file field
  handleDetect            // Controller: runs the business logic
);


// Export the router so server.js can use it
module.exports = router;
