/**
 * ==============================================================
 *  ProctorAI SDK — Express.js Integration Example
 *  File: examples/express-integration/server.js
 *
 *  Shows how to embed the ProctorAI Node.js backend routes
 *  into an EXISTING Express application (e.g., your LMS backend).
 *
 *  This is a pattern for server-to-server integration:
 *    - Your existing Express app mounts the ProctorAI route
 *    - Adds API key authentication
 *    - Forwards detection requests to the Python AI service
 *    - Returns results back to the client
 *
 *  How to run:
 *    cd examples/express-integration
 *    npm install express axios cors dotenv multer morgan
 *    node server.js
 * ==============================================================
 */

"use strict";

require("dotenv").config();

const express = require("express");
const cors    = require("cors");
const morgan  = require("morgan");
const path    = require("path");
const axios   = require("axios");
const multer  = require("multer");

const app  = express();
const PORT = process.env.PORT || 6001;

// ── Configuration ─────────────────────────────────────────────
const PYTHON_AI_URL = process.env.PYTHON_AI_URL || "http://localhost:8000";
const API_KEY       = process.env.API_KEY       || "";  // optional

// ── Middleware ────────────────────────────────────────────────
app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(morgan("dev"));

// ── Optional API Key Auth ─────────────────────────────────────
function apiKeyGuard(req, res, next) {
  if (!API_KEY) return next(); // disabled
  const key = req.headers["x-api-key"];
  if (key !== API_KEY) {
    return res.status(401).json({ error: "Unauthorized", detail: "Invalid or missing X-API-Key" });
  }
  next();
}

// ── Multer (for file upload support) ─────────────────────────
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

// ── Your existing application routes ──────────────────────────
app.get("/", (req, res) => {
  res.json({
    service: "My Exam Platform (with ProctorAI embedded)",
    endpoints: {
      health:  "GET  /health",
      courses: "GET  /api/courses",
      detect:  "POST /api/proctor/detect  ← ProctorAI detection",
    },
  });
});

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.get("/api/courses", (req, res) => {
  // Your existing LMS route
  res.json({ courses: ["Computer Science 101", "AI & Machine Learning"] });
});

// ── ProctorAI Detection Endpoint (embedded) ───────────────────
/**
 * POST /api/proctor/detect
 *
 * Accepts a base64 image and forwards it to the Python AI service.
 * Protected by optional API key.
 *
 * Request headers:
 *   X-API-Key: <key>          (when API_KEY is configured)
 *   Content-Type: application/json
 *
 * Request body:
 *   { "image": "<base64>", "sessionId": "exam-001" }
 *
 * OR multipart/form-data with field "frame".
 *
 * Response:
 *   { cheating, status, message, face_count, phone_detected, ... }
 */
app.post(
  "/api/proctor/detect",
  apiKeyGuard,
  upload.single("frame"),
  async (req, res) => {
    // ── Extract image ─────────────────────────────────────────
    let base64Image = null;
    const sessionId = req.body.sessionId || "unknown";

    if (req.body.image) {
      base64Image = req.body.image.includes(",")
        ? req.body.image.split(",")[1]
        : req.body.image;
    } else if (req.file) {
      base64Image = req.file.buffer.toString("base64");
    } else {
      return res.status(400).json({ error: "No image provided." });
    }

    // ── Forward to Python AI ──────────────────────────────────
    try {
      const aiResponse = await axios.post(
        `${PYTHON_AI_URL}/detect`,
        { image: base64Image, sessionId },
        { headers: { "Content-Type": "application/json" }, timeout: 15000 }
      );

      const result = aiResponse.data;

      // ── Log violations to your LMS database here ──────────
      if (result.cheating) {
        console.log(`[ProctorAI] Violation detected for session ${sessionId}:`, result.message);
        // await db.violations.create({ sessionId, message: result.message, timestamp: new Date() });
      }

      return res.json({ ...result, sessionId, timestamp: new Date().toISOString() });

    } catch (err) {
      if (err.code === "ECONNREFUSED") {
        return res.status(503).json({ error: "Python AI service offline." });
      }
      console.error("[ProctorAI] Detection error:", err.message);
      return res.status(500).json({ error: "Detection failed.", detail: err.message });
    }
  }
);

// ── Health check for the Python AI service ────────────────────
app.get("/api/proctor/health", async (req, res) => {
  try {
    const resp = await axios.get(`${PYTHON_AI_URL}/health`, { timeout: 3000 });
    res.json({ status: "ok", pythonAI: resp.data });
  } catch {
    res.status(503).json({ status: "error", detail: "Python AI unreachable" });
  }
});

// ── Start server ──────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n My Exam Platform + ProctorAI — running!`);
  console.log(`   URL:         http://localhost:${PORT}`);
  console.log(`   Python AI:   ${PYTHON_AI_URL}`);
  console.log(`   API Key:     ${API_KEY ? "enabled" : "disabled (set API_KEY in .env)"}\n`);
});
