# ProctorAI — AI-Powered Exam Proctoring SDK

Real-time webcam-based cheating detection, packaged as a **plug-and-play SDK** that integrates into any exam platform in minutes.

**Stack:** YOLOv8 · FastAPI · Node.js · React · Vanilla JS

---

## 5-Line Integration

```html
<script src="sdk/proctor-sdk.js"></script>
<script>
  const proctor = new ProctorModule({ apiUrl: "http://localhost:5001" });
  proctor.on("violation", (e) => console.warn("Violation:", e.message));
  await proctor.initialize();
  proctor.start();
</script>
```

---

## Project Structure

```
CheatingDetectionUsingYolo/
├── python-ai/              → FastAPI + YOLOv8 AI service (Port 8000)
│   ├── detect.py           ← Core detection logic (YOLO + MediaPipe)
│   ├── main.py             ← FastAPI server entry point
│   ├── config.py           ← Configuration from env vars
│   ├── .env.example        ← Environment variable template
│   └── requirements.txt
│
├── node-backend/           → Express.js proxy backend (Port 5001)
│   ├── server.js
│   ├── controllers/detectController.js
│   ├── routes/detectRoute.js
│   ├── middleware/
│   │   ├── apiKey.js       ← Optional API key authentication
│   │   └── rateLimit.js    ← Configurable rate limiting
│   ├── .env                ← Active config (copy from .env.example)
│   └── .env.example        ← Environment variable template
│
├── sdk/                    → Reusable ProctorAI SDK (main deliverable)
│   ├── proctor-sdk.js      ← CJS build (script tag or require())
│   ├── proctor-sdk.esm.js  ← ES module build (import)
│   ├── proctor-sdk.config.js ← Config schema + validator
│   ├── package.json        ← npm package metadata
│   ├── react/
│   │   ├── useProctorSDK.js   ← React hook adapter
│   │   └── ProctorProvider.jsx ← React Context provider
│   └── test/
│       └── smoke.js        ← Self-contained test suite
│
├── examples/               → Integration examples
│   ├── vanilla-html/index.html     ← No build step required
│   ├── react-app/App.jsx           ← React/Vite example
│   ├── nextjs-app/pages/exam.js    ← Next.js SSR-safe example
│   └── express-integration/server.js ← Embed in existing Express app
│
├── docs/                   → Full documentation
│   ├── integration-guide.md
│   ├── api-reference.md
│   ├── events-reference.md
│   ├── configuration-guide.md
│   └── migration-guide.md
│
├── frontend/               → Standalone React demo app (Port 5173)
├── screenshots/            → Auto-saved violation images
└── start.sh                → Convenience script (starts all services)
```

---

## Quick Start

### Start All Services

```bash
chmod +x start.sh && ./start.sh
```

**Or manually in 3 terminals:**

```bash
# Terminal 1 — Python AI
cd python-ai && venv/bin/uvicorn main:app --port 8000 --reload

# Terminal 2 — Node.js Backend
cd node-backend && npm start

# Terminal 3 — React Demo App (optional)
cd frontend && npm run dev
```

Open `http://localhost:5173` for the demo app.

---

## SDK API

```javascript
const proctor = new ProctorModule(config);

// Lifecycle
await proctor.initialize();   // Request camera
proctor.start();              // Begin monitoring
proctor.stop();               // Release camera
proctor.pause();              // Suspend (camera stays on)
proctor.resume();             // Continue after pause

// Events
proctor.on("violation",              callback);  // CHEATING detected
proctor.on("warning",                callback);  // SUSPICIOUS detected
proctor.on("status",                 callback);  // Every detection cycle
proctor.on("mobilePhoneDetected",    callback);  // Phone in frame
proctor.on("multipleFacesDetected",  callback);  // > 1 face
proctor.on("userAbsent",             callback);  // No face
proctor.on("tabSwitchDetected",      callback);  // Tab/window switch
proctor.on("escalation",             callback);  // N consecutive violations
proctor.on("error",                  callback);  // Network/camera error

// State
proctor.getState();           // { isRunning, isPaused, violationCount, sessionId }
proctor.getViolationCount();  // number
proctor.isRunning();          // boolean
proctor.getSessionId();       // string
```

---

## Detection Rules

| Detected Situation | Event | Status |
|---|---|---|
| Mobile phone visible | `mobilePhoneDetected`, `violation` | `CHEATING` |
| More than 1 face | `multipleFacesDetected`, `violation` | `CHEATING` |
| Looking left/right/up (N frames) | `violation` | `CHEATING` |
| Looking left/right/up (< N frames) | `warning` | `SUSPICIOUS` |
| Face not visible | `userAbsent`, `warning` | `SUSPICIOUS` |
| Tab switch | `tabSwitchDetected`, `violation` | — |
| Looking down / eyes closed | — | `SAFE` |
| 1 face, facing forward | — | `SAFE` |

---

## Framework Examples

| Framework | File |
|---|---|
| Vanilla HTML | [`examples/vanilla-html/index.html`](examples/vanilla-html/index.html) |
| React / Vite | [`examples/react-app/App.jsx`](examples/react-app/App.jsx) |
| Next.js | [`examples/nextjs-app/pages/exam.js`](examples/nextjs-app/pages/exam.js) |
| Express.js | [`examples/express-integration/server.js`](examples/express-integration/server.js) |

---

## Documentation

| Guide | Description |
|---|---|
| [Integration Guide](docs/integration-guide.md) | Step-by-step setup for all frameworks |
| [API Reference](docs/api-reference.md) | All methods, hooks, and components |
| [Events Reference](docs/events-reference.md) | All events and payload shapes |
| [Configuration Guide](docs/configuration-guide.md) | All config options (SDK + Node.js + Python) |
| [Migration Guide](docs/migration-guide.md) | Upgrading from v1 to v2 API |

---

## Backward-Compatible Legacy API

The v1 `ProctorAI.init()` API still works unchanged:

```javascript
ProctorAI.init({
  apiUrl:       "http://localhost:5001",
  interval:     3000,
  renderPreview: true,
  onDetection:  (result) => { if (result.cheating) alert(result.message); }
});
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| AI Detection | Python, FastAPI, YOLOv8 (Ultralytics), MediaPipe |
| Backend | Node.js, Express.js, Axios, Multer |
| SDK | Vanilla JavaScript (no dependencies) |
| React Adapter | React 16.8+ Hooks + Context |
| Demo Frontend | React, Vite, CSS |

---

## Run Tests

```bash
cd sdk && node test/smoke.js
```
