// =====================================================
// controllers/detectController.js
// =====================================================
// A "controller" contains the actual business logic for a route.
// When React sends a frame, this file handles everything:
//
//   1. Read the image from the request
//   2. Forward it to the Python AI service using axios
//   3. If cheating is found, save a screenshot to disk
//   4. Send the result back to React
//
// Why separate from server.js?
//   Keeping logic here makes server.js clean and easy to read.
//   Each controller handles ONE feature — this one handles detection.
// =====================================================

const axios = require('axios'); // For making HTTP requests to Python AI
const fs    = require('fs');    // For saving screenshot files to disk
const path  = require('path'); // For building safe file paths

// ── Configuration ─────────────────────────────────────
// Read values from .env file (set by dotenv in server.js)
const PYTHON_AI_URL   = process.env.PYTHON_AI_URL   || 'http://localhost:8000';
const SCREENSHOTS_DIR = path.resolve(__dirname, '..', process.env.SCREENSHOTS_DIR || '../screenshots');

// Make sure the screenshots folder exists when the server starts
if (!fs.existsSync(SCREENSHOTS_DIR)) {
  fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
  console.log(' Created screenshots directory:', SCREENSHOTS_DIR);
}


// ── Helper: Save Screenshot ───────────────────────────
/**
 * Saves a base64 image as a .jpg file in the screenshots folder.
 *
 * @param {string} base64Image  - Raw base64 string (no "data:image/..." prefix)
 * @param {string} reason       - Label for the filename, e.g. "phone_detected"
 * @returns {string}            - The filename that was saved
 */
function saveScreenshot(base64Image, reason) {
  // Build a unique filename using the current timestamp
  // Example: violation_1716382103456_phone_detected.jpg
  const timestamp = Date.now();
  const safeReason = reason.replace(/[^a-z0-9]/gi, '_').toLowerCase(); // Remove special chars
  const filename   = `violation_${timestamp}_${safeReason}.jpg`;
  const filepath   = path.join(SCREENSHOTS_DIR, filename);

  // Write the base64 string as a binary .jpg file
  fs.writeFileSync(filepath, base64Image, { encoding: 'base64' });

  console.log(' Screenshot saved:', filename);
  return filename;
}


// ── Helper: Get Violation Reason ──────────────────────
/**
 * Reads the AI message and returns a short label for the screenshot filename.
 *
 * @param {string} message     - AI message, e.g. "Phone detected in frame"
 * @param {Array}  detections  - Array of detected objects from AI
 * @returns {string}           - Short label like "phone_detected"
 */
function getViolationReason(message = '', detections = []) {
  const msg = message.toLowerCase();

  if (msg.includes('phone') || msg.includes('mobile')) return 'phone_detected';
  if (msg.includes('multiple') || msg.includes('persons'))  return 'multiple_persons';
  if (msg.includes('face') || msg.includes('no person'))    return 'face_absent';

  // Fallback: use the label of the first detected object
  if (detections.length > 0) return detections[0].label;

  return 'unknown_violation';
}


// ── Main Controller: handleDetect ─────────────────────
/**
 * Handles POST /detect requests from the React frontend.
 *
 * Expected request body (JSON):
 *   {
 *     "image":     "<base64 string>",   ← webcam frame
 *     "sessionId": "abc123"             ← optional session ID
 *   }
 *
 * OR if sent as multipart/form-data (via multer):
 *   req.file will contain the uploaded image file
 *
 * Response JSON:
 *   {
 *     "cheating":    true/false,
 *     "message":     "Phone detected in frame",
 *     "detections":  [{ "label": "phone", "confidence": 0.92 }],
 *     "screenshot":  "violation_123_phone_detected.jpg",  ← only if cheating
 *     "timestamp":   "2024-05-23T10:00:00.000Z"
 *   }
 */
async function handleDetect(req, res) {

  // ── Step 1: Extract image from request ───────────────
  // The image can come in two ways:
  //   A) As a base64 string in JSON body: req.body.image
  //   B) As an uploaded file via multer:  req.file

  let base64Image = null;
  let sessionId   = req.body.sessionId || 'unknown';
  let gazeDirection = req.body.gazeDirection || 'normal';  // from MediaPipe FaceMesh

  if (req.body.image) {
    // Case A: base64 string sent directly in JSON
    // Strip the "data:image/jpeg;base64," prefix if present
    base64Image = req.body.image.includes(',')
      ? req.body.image.split(',')[1]
      : req.body.image;

    console.log(' Received base64 image from JSON body');

  } else if (req.file) {
    // Case B: file uploaded via multipart/form-data using multer
    // Convert the file buffer to a base64 string
    base64Image = req.file.buffer.toString('base64');

    console.log(' Received image file upload via multer:', req.file.originalname);

  } else {
    // Neither image nor file was provided — return a 400 error
    return res.status(400).json({
      error: "No image provided.",
      hint:  "Send a base64 string in the 'image' field, or upload a file."
    });
  }

  // ── Step 2: Forward image to Python AI service ────────
  console.log(` Forwarding frame to Python AI | Session: ${sessionId}`);

  let aiResult;

  try {
    // Send the image to the Python FastAPI service using axios
    const response = await axios.post(
      `${PYTHON_AI_URL}/detect`,
      {
        image:          base64Image,  // The webcam frame
        sessionId:      sessionId,    // Pass session ID for tracking
        gazeDirection:  gazeDirection, // Head pose from MediaPipe ("normal"|"looking_away"|"looking_down"|"eyes_closed")
      },
      {
        headers: { 'Content-Type': 'application/json' },
        timeout: 15000,
      }
    );

    // The Python AI returns something like:
    // { cheating: true, message: "Phone detected", detections: [...] }
    aiResult = response.data;

    console.log(
      ` AI result → cheating: ${aiResult.cheating} | objects: ${
        (aiResult.objects || []).join(', ') || 'none'
      }`
    );

  } catch (error) {
    // Handle connection errors (e.g., Python service not running)
    if (error.code === 'ECONNREFUSED') {
      console.error(' Cannot reach Python AI service. Is it running on port 8000?');
      return res.status(503).json({
        error: 'Python AI service is offline.',
        hint:  'Run: cd python-ai && uvicorn app:app --port 8000 --reload',
      });
    }

    // Handle errors returned by the Python service
    if (error.response) {
      console.error(' Python AI returned an error:', error.response.data);
      return res.status(502).json({
        error:  'AI service returned an error.',
        detail: error.response.data,
      });
    }

    // Any other unexpected error
    console.error(' Unexpected error calling Python AI:', error.message);
    return res.status(500).json({
      error:  'Detection failed.',
      detail: error.message,
    });
  }

  // ── Step 3: Save screenshot if cheating was detected ──
  let screenshotFilename = null;

  if (aiResult.cheating) {
    try {
      // Use 'objects' field (Python AI returns 'objects', not 'detections')
      const reason = getViolationReason(aiResult.message, aiResult.objects || []);
      screenshotFilename = saveScreenshot(base64Image, reason);
    } catch (saveError) {
      // Screenshot saving is optional — don't fail the whole request if it breaks
      console.warn('  Could not save screenshot:', saveError.message);
    }
  }

  // ── Step 4: Send final response back to React frontend ─
  return res.status(200).json({
    // Spread all AI result fields (cheating, message, detections)
    ...aiResult,
    // Add extra fields
    screenshot: screenshotFilename,           // null if not cheating
    timestamp:  new Date().toISOString(),     // When this check happened
    sessionId:  sessionId,                    // Echo back the session ID
  });
}


// Export the controller function so detectRoute.js can use it
module.exports = { handleDetect };
