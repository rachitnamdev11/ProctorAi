// =====================================================
// server.js - Express Application Entry Point
// =====================================================
// This is the main file that starts the Node.js server.
//
// Responsibilities:
//   1. Load environment variables from .env
//   2. Create the Express app
//   3. Set up middleware (cors, json parsing, logging)
//   4. Register routes
//   5. Start listening on a port
//
// What this file does NOT do:
//   - Business logic (that's in controllers/)
//   - Route definitions (that's in routes/)
//
// Run with: node server.js
//       or: npm start
//       or: npm run dev   (uses nodemon for auto-restart)
// =====================================================

// ── Step 1: Load environment variables ───────────────
// dotenv reads the .env file and adds variables to process.env
// Must be called BEFORE anything else uses process.env
require('dotenv').config();

// ── Step 2: Import packages ───────────────────────────
const express      = require('express'); // Web framework
const cors         = require('cors');    // Allows cross-origin requests (React → Node)
const morgan       = require('morgan'); // Logs every HTTP request in the terminal
const multer       = require('multer'); // Parses multipart/form-data (FormData file uploads)
const path         = require('path');   // Node.js built-in path utilities
const helmet       = require('helmet');       // [Phase 1] Security headers
const cookieParser = require('cookie-parser'); // [Phase 1] Parse httpOnly refresh token cookie

// Import our route file (connects /detect URL to the controller)
const detectRoute    = require('./routes/detectRoute');
const { handleDetect } = require('./controllers/detectController');

// [Phase 1] Auth routes + DB connection
const authRoute  = require('./auth/routes/authRoute');
const connectDB  = require('./config/database');

// [Phase 2] Application management routes
const applicationRoute = require('./applications/routes/applicationRoute');

// [Phase 2] API key middleware — authenticates SDK/exam clients
const { validateApiKey } = require('./applications/middleware/apiKeyMiddleware');

// ── Step 3: Read configuration ────────────────────────
// These values come from .env file (or fallback defaults)
const PORT           = process.env.PORT           || 5001;
const PYTHON_AI_URL  = process.env.PYTHON_AI_URL  || 'http://localhost:8000';

// ── Step 4: Create Express application ───────────────
const app = express();

// [Phase 1] Connect to MongoDB (non-blocking — server starts regardless)
connectDB();

// ── Step 5: Set up Middleware ─────────────────────────
// Middleware runs on EVERY request before it reaches the route handler.
// Think of it as a pipeline: request → middleware → route → response

// [Phase 1] Helmet: Sets secure HTTP headers (XSS protection, HSTS, CSP, etc.)
app.use(helmet());

// CORS: Allows the React frontend (on port 5173/5174) to call this server
// Without this, the browser will block the request for security reasons
app.use(cors({ origin: true, credentials: true }));

// [Phase 1] Cookie parser: reads the httpOnly refresh token cookie
app.use(cookieParser());

// express.json(): Parses incoming JSON request bodies
// The limit is set to 10mb to handle large base64 image strings
// Without this, req.body would be undefined
app.use(express.json({ limit: '10mb' }));

// express.urlencoded(): Parses form-encoded request bodies
// Extended: true means nested objects are supported
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// morgan: Logs request info to the terminal in "dev" format
// Example output: POST /detect 200 142ms - 256
app.use(morgan('dev'));

// ── Step 5b: Serve static SDK files ─────────────────
// The SDK JS files are in the /sdk directory at project root.
// Serving them here lets any external page load the SDK via:
//   <script src="http://localhost:5001/sdk/proctor-sdk.js"></script>
app.use('/sdk', express.static(path.join(__dirname, '..', 'sdk')));

// ── Step 5c: Serve the SDK Portal page ───────────────
// The plug-and-play portal lives in node-backend/public/
// Access at: http://localhost:5001/portal
app.use(express.static(path.join(__dirname, 'public')));
app.get('/portal', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'portal.html'));
});

// ── Step 6: Register Routes ───────────────────────────
// [Phase 1] Auth routes — mounted at /api/auth (no conflict with existing routes)
app.use('/api/auth', authRoute);

// [Phase 2] Application routes — mounted at /api/applications
app.use('/api/applications', applicationRoute);

// We "mount" the detectRoute at the path '/api/proctor'
// This means:
//   POST /api/proctor/detect  →  routes/detectRoute.js  →  controllers/detectController.js
// This matches the URL the React frontend is already using.
app.use('/api/proctor', detectRoute);

// ── Multer config for the /detect alias ──────────────
// multer is a middleware that reads multipart/form-data requests.
// When the React frontend sends FormData, multer extracts the
// image file and puts it in req.file so the controller can read it.
//
// memoryStorage() keeps the file in RAM (no disk write needed).
// The field name 'frame' must match formData.append('frame', ...) in React.
const upload = multer({
  storage: multer.memoryStorage(),
  limits:  { fileSize: 10 * 1024 * 1024 }, // max 10 MB
});

// ── Top-level /detect alias ───────────────────────────────────────────
// Requires a valid API key + secret key from a registered application.
// upload.single('frame') runs BEFORE handleDetect and parses
// the FormData, so req.file is available inside the controller.
app.post('/detect', validateApiKey, upload.single('frame'), handleDetect);


// ── Health Check Route ────────────────────────────────
// A simple GET / route to confirm the server is running
// Useful for testing: open http://localhost:5001 in a browser
app.get('/', (req, res) => {
  res.json({
    status:         'running',
    service:        'ProctorAI Node.js Backend',
    pythonAI:       PYTHON_AI_URL,
    endpoints: {
      detect:       'POST /detect  (or POST /api/proctor/detect)',
      health:       'GET  /  |  GET /api/health',
    },
  });
});

// ── /api/health alias ─────────────────────────────────
// Lets useProctor.js check connectivity at GET /api/health
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'ProctorAI Node.js Backend' });
});

// ── Step 7: Global Error Handler ─────────────────────
// This catches any errors that were not handled by route controllers.
// Express calls this automatically if a route calls next(error).
// It takes 4 parameters — Express recognizes it as an error handler.
app.use((err, req, res, next) => {
  console.error(' Unhandled error:', err.message);

  // Handle multer-specific errors (e.g., file too large)
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({
      error: 'File too large. Maximum size is 10MB.',
    });
  }

  // Generic error fallback
  res.status(500).json({
    error:  'Something went wrong on the server.',
    detail: err.message,
  });
});

// ── Step 8: Start the Server ──────────────────────────
// app.listen() starts the server on the given port.
// The callback function runs once the server is ready.
app.listen(PORT, () => {
  console.log('\n ProctorAI Node.js Backend is running!');
  console.log(`   URL:         http://localhost:${PORT}`);
  console.log(`   Python AI:   ${PYTHON_AI_URL}`);
  console.log('\n Available Endpoints:');
  console.log(`   POST http://localhost:${PORT}/detect               → Send webcam frame for detection`);
  console.log(`   GET  http://localhost:${PORT}/                     → Health check`);
  console.log(`   GET  http://localhost:${PORT}/portal               → SDK Portal (plug & play demo)`);
  console.log(`   GET  http://localhost:${PORT}/sdk/proctor-sdk.js   → SDK script (embed anywhere)\n`);
});
