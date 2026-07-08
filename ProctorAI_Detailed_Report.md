# 🎓 ProctorAI — Comprehensive Project Report

> **AI-Powered Real-Time Exam Proctoring System**  
> Stack: YOLOv8 · MediaPipe · FastAPI · Node.js Express · React · Vanilla JS SDK · MongoDB

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Project Architecture Overview](#2-project-architecture-overview)
3. [System Components Deep Dive](#3-system-components-deep-dive)
4. [Class Diagrams](#4-class-diagrams)
5. [Low Level Design (LLD)](#5-low-level-design-lld)
6. [Data Flow Diagrams](#6-data-flow-diagrams)
7. [How Everything Is Integrated](#7-how-everything-is-integrated)
8. [Detection Rules & Logic](#8-detection-rules--logic)
9. [Database Design](#9-database-design)
10. [Security Architecture](#10-security-architecture)
11. [SDK Design](#11-sdk-design)
12. [Key Concept Definitions](#12-key-concept-definitions)

---

## 1. Executive Summary

**ProctorAI** is a multi-tier, AI-powered exam proctoring platform that detects cheating behavior in real-time using computer vision. It is designed as a **plug-and-play SDK** that any exam platform (LMS, EdTech, online assessment tool) can integrate in minutes.

### Core Capabilities

| Capability | Technology |
|---|---|
| Face detection & counting | YOLOv8 custom model (`best.pt`) |
| Phone/device detection | YOLOv8 custom model (`best.pt`) |
| Head pose estimation (gaze direction) | MediaPipe FaceMesh (468 facial landmarks) |
| Eye-blink / eye-closed detection | Eye Aspect Ratio (EAR) algorithm |
| Tab/window switch detection | Browser Visibility API |
| Authentication & multi-tenancy | JWT + httpOnly Refresh Tokens + MongoDB |
| SDK packaging | Vanilla JS (no dependencies), React adapter |

### Architecture at a Glance

```
┌─────────────────────────────────────────────────────────────────┐
│                       EXAM PLATFORM                             │
│   (Any website embedding ProctorAI SDK via <script> tag)        │
└──────────────────────────┬──────────────────────────────────────┘
                           │ POST /detect  (FormData or base64 JSON)
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│              NODE.JS EXPRESS BACKEND  (Port 5001)               │
│  • Auth routes  • Application management  • Proxy to Python AI  │
│  • Rate Limiting  • API Key validation  • Screenshot saving      │
└──────────────────────────┬──────────────────────────────────────┘
                           │ POST /detect  (base64 JSON via axios)
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│              PYTHON FASTAPI AI SERVICE  (Port 8000)             │
│  • YOLOv8 inference  • MediaPipe FaceMesh  • Cheating rules      │
│  • Head pose estimation  • EAR calculation  • Session state      │
└─────────────────────────────────────────────────────────────────┘
                           │
┌─────────────────────────────────────────────────────────────────┐
│                      MONGODB DATABASE                           │
│  • Organization (users)  • Application (API keys)               │
└─────────────────────────────────────────────────────────────────┘
```

---

## 2. Project Architecture Overview

### Directory Structure

```
CheatingDetectionUsingYolo/
│
├── python-ai/              ← AI Service (Port 8000)
│   ├── main.py             ← FastAPI entry point, route definitions
│   ├── detect.py           ← Core detection: YOLO + MediaPipe + rules
│   ├── app.py              ← Alternate self-contained FastAPI app
│   ├── config.py           ← ProctorConfig singleton (all env-driven)
│   ├── model/best.pt       ← Custom-trained YOLOv8 model (face, eye, phone)
│   └── requirements.txt
│
├── node-backend/           ← Express Proxy Backend (Port 5001)
│   ├── server.js           ← App entry: middleware, routes, static files
│   ├── controllers/
│   │   └── detectController.js  ← Forwards frames, saves screenshots
│   ├── routes/
│   │   └── detectRoute.js       ← POST /detect route with multer
│   ├── middleware/
│   │   ├── apiKey.js            ← X-API-Key header validation
│   │   └── rateLimit.js         ← In-memory per-IP rate limiter
│   ├── auth/               ← Authentication module
│   │   ├── models/Organization.js   ← Mongoose schema
│   │   ├── controllers/             ← login, register, logout, refresh
│   │   ├── routes/authRoute.js      ← /api/auth/*
│   │   ├── middleware/              ← JWT verification
│   │   └── services/               ← Token generation/validation
│   ├── applications/       ← API Application management
│   │   ├── models/Application.js    ← Mongoose schema (API keys)
│   │   ├── controllers/             ← CRUD for applications
│   │   ├── routes/applicationRoute.js  ← /api/applications/*
│   │   └── middleware/apiKeyMiddleware.js  ← SDK key validation
│   ├── config/
│   │   └── database.js     ← MongoDB connection manager
│   └── public/portal.html  ← SDK Portal demo page
│
├── frontend/               ← React Demo App (Port 5173)
│   └── src/
│       ├── App.jsx          ← Old standalone app (WebcamFeed + DetectionStatus)
│       ├── App.js           ← Router app (Auth + Dashboard)
│       ├── WebcamFeed.jsx   ← Direct webcam capture component
│       ├── DetectionStatus.jsx  ← Detection results display
│       ├── components/
│       │   ├── WebcamMonitor.jsx    ← Webcam UI (uses useProctor hook)
│       │   ├── DetectionStatus.jsx  ← AI result display
│       │   ├── ViolationsLog.jsx    ← Scrollable violation history
│       │   ├── ExamSimulator.jsx    ← Full exam simulation UI
│       │   ├── AlertBanner.jsx      ← Violation alert banner
│       │   ├── DashboardLayout.jsx  ← Sidebar layout wrapper
│       │   └── ProtectedRoute.jsx   ← Auth guard
│       ├── context/
│       │   └── AuthContext.jsx      ← JWT auth state (login/logout/refresh)
│       ├── hooks/
│       │   ├── useProctor.js        ← Core proctoring logic hook
│       │   └── useAuth.js           ← Access AuthContext
│       ├── pages/
│       │   ├── Login.jsx            ← Auth page
│       │   ├── Register.jsx         ← Registration page
│       │   ├── Dashboard.jsx        ← Dashboard landing
│       │   ├── Applications.jsx     ← API application list
│       │   ├── ApplicationDetails.jsx ← App detail, edit, delete
│       │   ├── CreateApplication.jsx  ← Create new API application
│       │   └── ForgotPassword.jsx
│       └── utils/api.js             ← Axios instance with auth headers
│
├── sdk/                    ← Distributable ProctorAI SDK
│   ├── proctor-sdk.js      ← CJS build (CommonJS, for <script> tag)
│   ├── proctor-sdk.esm.js  ← ES Module build
│   ├── proctor-sdk.config.js ← Config schema + validator
│   ├── react/
│   │   ├── useProctorSDK.js    ← React hook adapter for SDK
│   │   └── ProctorProvider.jsx ← React Context wrapper
│   └── test/smoke.js       ← Smoke tests
│
├── examples/               ← Integration examples for every framework
├── docs/                   ← Full API + integration documentation
├── screenshots/            ← Auto-saved violation images
└── start.sh                ← Convenience startup script
```

---

## 3. System Components Deep Dive

### 3.1 Python AI Service (`python-ai/`)

The brain of the system. It runs two computer vision models simultaneously on every webcam frame.

**Files:**

| File | Purpose |
|---|---|
| `main.py` | FastAPI app, request/response schemas, route `/detect` |
| `detect.py` | Core AI logic: YOLO inference + MediaPipe FaceMesh + cheating rules |
| `app.py` | Alternate self-contained FastAPI app (earlier version) |
| `config.py` | `ProctorConfig` singleton – all tunable thresholds from env vars |
| `model/best.pt` | Custom YOLOv8 model (classes: face=0, eye=1, phone=2) |

**Key Classes/Functions:**

```python
class ProctorConfig:           # config.py — singleton with all thresholds
class DetectionRequest(BaseModel)  # main.py — Pydantic input schema
class DetectionResponse(BaseModel) # main.py — Pydantic output schema

def run_detection(base64_image, session_id, gaze_direction) -> dict  # detect.py — entry point
def compute_gaze(frame_bgr) -> (str, bool)   # head direction + eyes_closed
def _ear(lm, indices) -> float               # Eye Aspect Ratio calculation
def decode_base64_to_frame(b64) -> ndarray   # Image decoding
def save_screenshot(frame, reason)           # Violation evidence saving
```

---

### 3.2 Node.js Express Backend (`node-backend/`)

Acts as a **secure proxy** between clients (frontend/SDK) and the Python AI service. It handles authentication, API key management, rate limiting, and image forwarding.

**Key Files:**

| File | Purpose |
|---|---|
| `server.js` | Express app init, all middleware, route mounting, health check |
| `controllers/detectController.js` | Forwards frames to Python, saves screenshots |
| `routes/detectRoute.js` | POST /detect with multer for file parsing |
| `middleware/rateLimit.js` | In-memory per-IP rate limiter (100 req/min default) |
| `middleware/apiKey.js` | Simple X-API-Key header validator |
| `config/database.js` | Mongoose connection with retry + graceful shutdown |
| `auth/*` | JWT-based auth (register, login, refresh, logout, /me) |
| `applications/*` | API application CRUD, key generation & rotation |

---

### 3.3 React Frontend (`frontend/src/`)

Two modes: a **standalone detection app** (App.jsx + WebcamFeed) and a **full SaaS dashboard** (App.js with auth + application management).

**Key Custom Hook — `useProctor`:**

The hook encapsulates ALL proctoring logic:
1. Requests camera access via `navigator.mediaDevices.getUserMedia()`
2. Attaches stream to `<video>` element
3. Uses `setInterval` (every 3s) to call `captureFrame()`
4. `captureFrame()` draws the video onto a hidden `<canvas>` and returns base64 JPEG
5. Sends frame to Node.js backend via `fetch + FormData`
6. Updates state: `isCheating`, `detections`, `violationLog`, `message`

---

### 3.4 SDK (`sdk/`)

A **zero-dependency JavaScript library** that can be embedded into any website. It encapsulates the same logic as `useProctor.js` but for non-React environments.

```javascript
const proctor = new ProctorModule({ apiUrl: "http://localhost:5001" });
proctor.on("violation", (e) => console.warn("Violation:", e.message));
await proctor.initialize();
proctor.start();
```

---

## 4. Class Diagrams

### 4.1 Python AI Layer

```mermaid
classDiagram
    class ProctorConfig {
        +str MODEL_PATH
        +str SCREENSHOTS_DIR
        +float EAR_THRESHOLD
        +float YAW_THRESHOLD
        +float PITCH_UP_THR
        +float PITCH_DOWN_THR
        +int GAZE_CONSECUTIVE_REQUIRED
        +int MAX_NUM_FACES
        +float MIN_DETECTION_CONFIDENCE
        +bool SAVE_SCREENSHOTS
        +str HOST
        +int PORT
        +str LOG_LEVEL
    }

    class DetectionRequest {
        +str image
        +str sessionId
        +str gazeDirection
    }

    class DetectionResponse {
        +int face_count
        +bool phone_detected
        +str head_direction
        +bool eyes_closed
        +str status
        +str message
        +list objects
        +bool cheating
    }

    class DetectedObject {
        +str label
        +float confidence
        +list box
    }

    class YOLOModel {
        +dict names
        +__call__(frame, verbose) Results
    }

    class MediaPipeFaceMesh {
        +process(rgb_frame) Results
        +multi_face_landmarks list
    }

    class DetectionEngine {
        -YOLOModel yolo_model
        -MediaPipeFaceMesh _mp_face_mesh
        -dict session_state
        +run_detection(base64_image, session_id) dict
        +compute_gaze(frame_bgr) tuple
        -_ear(lm, indices) float
        -decode_base64_to_frame(b64) ndarray
        -save_screenshot(frame, reason) void
        -_result(...) dict
    }

    DetectionEngine --> YOLOModel : uses
    DetectionEngine --> MediaPipeFaceMesh : uses
    DetectionEngine --> ProctorConfig : reads
    DetectionEngine ..> DetectionResponse : produces
    DetectionResponse --> DetectedObject : contains
    DetectionRequest --> DetectionEngine : feeds
```

---

### 4.2 Node.js Backend Layer

```mermaid
classDiagram
    class ExpressApp {
        +use(middleware) void
        +get(path, handler) void
        +post(path, handler) void
        +listen(port, callback) void
    }

    class DetectController {
        +handleDetect(req, res) Promise
        -saveScreenshot(base64Image, reason) str
        -getViolationReason(message, detections) str
    }

    class DetectRoute {
        +router Router
        -upload Multer
        +POST_detect() void
    }

    class RateLimitMiddleware {
        -Map _store
        -int WINDOW_MS
        -int MAX_REQS
        -bool ENABLED
        +rateLimit(req, res, next) void
        -_setHeaders(res, current, limit, resetAt) void
    }

    class ApiKeyMiddleware {
        -str API_KEY
        +apiKeyAuth(req, res, next) void
        -timingSafeEqual(a, b) bool
    }

    class DatabaseConfig {
        -str MONGODB_URI
        -int MAX_RETRIES
        +connectDB() Promise
    }

    class Organization {
        +String name
        +String email
        +String password
        +String companyName
        +String role
        +Boolean emailVerified
        +Array refreshTokens
        +comparePassword(plain) Promise
        +findByEmail(email) Query
    }

    class Application {
        +ObjectId organizationId
        +String applicationName
        +String applicationSlug
        +String description
        +String applicationId
        +String apiKey
        +String secretKeyHash
        +String status
        +generateSecretPair() Object
        +verifySecret(raw, hash) bool
    }

    class ApiKeyValidationMiddleware {
        +validateApiKey(req, res, next) void
    }

    ExpressApp --> DetectRoute : mounts at /api/proctor
    ExpressApp --> RateLimitMiddleware : uses
    ExpressApp --> ApiKeyMiddleware : uses
    ExpressApp --> DatabaseConfig : initializes
    DetectRoute --> DetectController : delegates to
    DetectController ..> Organization : (unused directly)
    Application --> Organization : belongs to (FK)
    ApiKeyValidationMiddleware --> Application : looks up
```

---

### 4.3 React Frontend Layer

```mermaid
classDiagram
    class AuthContext {
        +Object org
        +String accessToken
        +Boolean isLoading
        +String error
        +Boolean isAuthenticated
        +login(email, password) Promise
        +register(name, email, ...) Promise
        +logout() Promise
        +refreshAccessToken() Promise
    }

    class useProctor {
        -Ref videoRef
        -Ref canvasRef
        -Ref streamRef
        -Ref intervalRef
        +Boolean isMonitoring
        +Boolean isCheating
        +Array detections
        +String message
        +Array violationLog
        +Number violationCount
        +String lastScreenshot
        +Boolean isConnected
        +String error
        +startMonitoring() Promise
        +stopMonitoring() void
        -captureFrame() String
        -sendFrame(base64DataUrl) Promise
    }

    class WebcamMonitor {
        +Ref videoRef
        +Ref canvasRef
        +Boolean isMonitoring
        +Boolean isCheating
        +Number checksCount
        +onStart() void
        +onStop() void
        +render() JSX
    }

    class DetectionStatus {
        +Object result
        +Boolean isMonitoring
        +render() JSX
    }

    class ViolationsLog {
        +Array violationLog
        +Number violationCount
        +render() JSX
    }

    class ExamSimulator {
        +useProctor hook
        +render() JSX
    }

    class ProtectedRoute {
        +isAuthenticated Boolean
        +render() JSX
    }

    class DashboardLayout {
        +logout() void
        +render() JSX
    }

    useProctor --> WebcamMonitor : provides refs + state
    useProctor --> DetectionStatus : provides detections
    useProctor --> ViolationsLog : provides violationLog
    ExamSimulator --> useProctor : uses hook
    AuthContext --> ProtectedRoute : isAuthenticated
    DashboardLayout --> AuthContext : reads org
```

---

### 4.4 SDK Layer

```mermaid
classDiagram
    class ProctorModule {
        -String apiUrl
        -Number interval
        -String sessionId
        -Boolean isRunning
        -Boolean isPaused
        -Number violationCount
        -Map eventListeners
        -MediaStream stream
        -HTMLVideoElement video
        -HTMLCanvasElement canvas
        -Number intervalId

        +initialize() Promise
        +start() void
        +stop() void
        +pause() void
        +resume() void
        +on(event, callback) void
        +off(event, callback) void
        +getState() Object
        +getViolationCount() Number
        +isRunning() Boolean
        +getSessionId() String

        -captureFrame() String
        -sendFrame(base64) Promise
        -emit(event, data) void
        -handleDetectionResult(data) void
        -setupTabSwitchDetection() void
    }

    class ProctorSDKConfig {
        +String apiUrl
        +Number interval
        +Number escalationThreshold
        +Boolean enableTabSwitchDetection
        +validate(config) void
    }

    class useProctorSDK {
        +ProctorModule proctorRef
        +Boolean isRunning
        +Object lastResult
        +start() void
        +stop() void
    }

    class ProctorProvider {
        +ProctorModule instance
        +render() JSX
    }

    ProctorModule --> ProctorSDKConfig : validated by
    useProctorSDK --> ProctorModule : wraps
    ProctorProvider --> ProctorModule : provides via Context
```

---

## 5. Low Level Design (LLD)

### 5.1 Detection Pipeline — Frame by Frame

```
TIME: T+0s  → T+3s  → T+6s  → T+9s ...
                │
         ┌──────▼──────┐
         │ setInterval │  (every 3 seconds, in useProctor.js)
         └──────┬──────┘
                │
         ┌──────▼──────────────────────────────┐
         │ captureFrame()                       │
         │  canvas.width = video.videoWidth     │
         │  ctx.drawImage(video, 0, 0, w, h)    │
         │  return canvas.toDataURL('image/jpeg'│
         │         0.75)  ← 75% JPEG quality   │
         └──────┬──────────────────────────────┘
                │ base64 data URL
         ┌──────▼──────────────────────────────┐
         │ sendFrame(base64DataUrl)             │
         │  fetch(base64DataUrl) → Blob         │
         │  FormData.append('frame', blob)      │
         │  FormData.append('sessionId', ...)   │
         │  POST http://localhost:5001/detect   │
         └──────┬──────────────────────────────┘
                │
         ┌──────▼──────────────────────────────┐  NODE.JS BACKEND
         │ validateApiKey middleware             │  (if SDK mode)
         │ rateLimit middleware                  │
         │ multer.single('frame') middleware     │
         │   → req.file = {buffer, mimetype...} │
         └──────┬──────────────────────────────┘
                │
         ┌──────▼──────────────────────────────┐
         │ handleDetect(req, res)               │
         │  base64 = req.file.buffer.toString() │
         │  axios.post(PYTHON_AI_URL/detect,    │
         │    { image, sessionId, gazeDir })    │
         └──────┬──────────────────────────────┘
                │ HTTP POST to port 8000
         ┌──────▼──────────────────────────────┐  PYTHON AI SERVICE
         │ run_detection(base64, session_id)    │
         │                                      │
         │  Step 1: decode_base64_to_frame()   │
         │    base64 → bytes → cv2 BGR frame    │
         │                                      │
         │  Step 2: YOLO inference              │
         │    yolo_model(frame) → Results       │
         │    for box in results[0].boxes:      │
         │      label = model.names[cls]        │
         │      if "face"  → face_count++       │
         │      if "phone" → phone_count++      │
         │                                      │
         │  Step 3: MediaPipe FaceMesh          │
         │    compute_gaze(frame_bgr)           │
         │    → (head_direction, eyes_closed)   │
         │    EAR = (|p2-p6|+|p3-p5|)/(2|p1-p4│
         │    yaw_metric  = (nose.x-center)/w   │
         │    pitch_metric= (chin.y-nose.y)/h   │
         │                                      │
         │  Step 4: Apply rules (priority order)│
         │    phone > multiple faces >          │
         │    no face > gaze direction          │
         └──────┬──────────────────────────────┘
                │ JSON response
         ┌──────▼──────────────────────────────┐  BACK TO NODE.JS
         │ aiResult received                    │
         │  if cheating → saveScreenshot()     │
         │  res.json({...aiResult, screenshot}) │
         └──────┬──────────────────────────────┘
                │ JSON response
         ┌──────▼──────────────────────────────┐  BACK TO FRONTEND
         │ sendFrame result processing          │
         │  setIsCheating(data.cheating)        │
         │  setDetections(data.detections)      │
         │  setMessage(data.message)            │
         │  if cheating → setViolationLog(...)  │
         └─────────────────────────────────────┘
```

---

### 5.2 Authentication Flow — JWT with Refresh Tokens

```
REGISTER / LOGIN:
  POST /api/auth/register (or /login)
  └── Hash password (bcrypt, 12 rounds)
  └── Generate:
      • accessToken  → JWT, expires in 15min
      • refreshToken → opaque random token (SHA-256 hashed in DB)
  └── Store hash of refreshToken in Organization.refreshTokens[]
  └── Set refreshToken as httpOnly cookie (7-day expiry)
  └── Return accessToken in response body

AUTHENTICATED REQUESTS:
  Authorization: Bearer <accessToken>
  └── JWT verified → req.org = decoded payload
  └── If expired → 401 Unauthorized

SILENT TOKEN REFRESH:
  POST /api/auth/refresh
  └── Read httpOnly cookie → refreshToken
  └── Hash it, find in Organization.refreshTokens[]
  └── Issue new accessToken
  └── Rotate refresh token (revoke old, issue new)

LOGOUT:
  POST /api/auth/logout
  └── Remove refreshToken hash from Organization.refreshTokens[]
  └── Clear httpOnly cookie
  └── Client clears localStorage
```

---

### 5.3 API Key System — Application Credentials

```
CREATE APPLICATION:
  POST /api/applications
  └── Generate applicationId = "app_" + uuid
  └── Generate apiKey       = "pk_live_" + 48hex
  └── Generate rawSecret    = "sk_live_" + 64hex
  └── secretKeyHash         = SHA256(rawSecret)
  └── Store Application doc (secretKeyHash, NOT rawSecret)
  └── Return rawSecret ONCE to user — never shown again!

SDK USAGE:
  POST /detect
  Headers: X-API-Key: pk_live_... + X-Secret-Key: sk_live_...
  └── validateApiKey middleware:
      • Find Application by apiKey
      • crypto.timingSafeEqual(SHA256(presented), storedHash)
      • If active → req.application = doc → next()

REGENERATE SECRET:
  PATCH /api/applications/:id/regenerate-secret
  └── Generate new rawSecret
  └── SHA256 → update secretKeyHash in DB
  └── Return new rawSecret once → old key immediately invalidated
```

---

### 5.4 Rate Limiter — In-Memory Per-IP

```
Map<ip, { count: number, resetAt: number }>

Request arrives:
  ip = X-Forwarded-For header || req.ip
  entry = _store.get(ip)

  if entry is null OR now >= entry.resetAt:
    _store.set(ip, { count: 1, resetAt: now + WINDOW_MS })
    → ALLOW request

  else:
    entry.count++
    if entry.count > MAX_REQS (100):
      → REJECT with 429 Too Many Requests
      → Retry-After header set
    else:
      → ALLOW request

Cleanup: setInterval every 5min removes expired entries
```

---

### 5.5 MediaPipe Head Pose Estimation

```
Input: BGR frame (640×480 typical)

Step 1: BGR → RGB (MediaPipe needs RGB)

Step 2: FaceMesh.process(rgb)
        → 468 facial landmarks (x, y, z normalized 0-1)

Step 3: Eye Aspect Ratio (EAR)
        EAR = (|p2-p6| + |p3-p5|) / (2 × |p1-p4|)
              where p1..p6 are 6 specific eye landmarks
        LEFT_EYE indices:  [362, 385, 387, 263, 373, 380]
        RIGHT_EYE indices: [33,  160, 158, 133, 153, 144]
        
        avg_EAR = (ear_left + ear_right) / 2
        if avg_EAR < 0.20 → eyes_closed = True (SAFE)

Step 4: YAW (left/right head turn)
        face_center_x = (eye_right_outer.x + eye_left_outer.x) / 2
        face_width    = |eye_left.x - eye_right.x|
        yaw_metric    = (nose.x - face_center_x) / face_width
        
        if yaw_metric < -0.12 → direction = "right"
        if yaw_metric > +0.12 → direction = "left"

Step 5: PITCH (up/down head tilt)
        pitch_metric = (chin.y - nose.y) / (chin.y - forehead.y)
        Neutral value ≈ 0.45
        
        if pitch_metric > 0.62 → direction = "up"
        if pitch_metric < 0.28 → direction = "down"

Step 6: Return (head_direction, eyes_closed)
```

---

## 6. Data Flow Diagrams

### 6.1 End-to-End Request Flow

```mermaid
sequenceDiagram
    participant Browser as Browser (Student)
    participant SDK as ProctorModule / useProctor
    participant Node as Node.js :5001
    participant Python as FastAPI :8000
    participant DB as MongoDB
    participant FS as File System

    Browser->>SDK: Click "Start Exam"
    SDK->>Browser: navigator.mediaDevices.getUserMedia()
    Browser-->>SDK: MediaStream (webcam)
    SDK->>SDK: setInterval(3000ms)

    loop Every 3 seconds
        SDK->>SDK: canvas.drawImage(video) → base64
        SDK->>Node: POST /detect (FormData: frame.jpg)
        Node->>Node: multer parses → req.file.buffer
        Node->>Node: validateApiKey (DB lookup)
        Node->>Node: rateLimit check
        Node->>Python: POST /detect {image: base64, sessionId}
        Python->>Python: cv2.imdecode(base64) → BGR frame
        Python->>Python: yolo_model(frame) → detections
        Python->>Python: FaceMesh.process(frame) → landmarks
        Python->>Python: compute EAR, yaw, pitch
        Python->>Python: Apply cheating rules
        alt Cheating Detected
            Python->>FS: save_screenshot(frame, reason)
        end
        Python-->>Node: {cheating, status, message, objects, ...}
        alt Cheating Detected
            Node->>FS: saveScreenshot(base64, reason)
        end
        Node-->>SDK: {cheating, message, screenshot, timestamp}
        SDK->>SDK: setIsCheating, setViolationLog
        SDK->>Browser: emit("violation" | "warning" | "status")
    end
```

---

### 6.2 Authentication Flow

```mermaid
sequenceDiagram
    participant UI as React Frontend
    participant Node as Node.js Auth API
    participant DB as MongoDB
    participant Cookie as httpOnly Cookie

    UI->>Node: POST /api/auth/register {name, email, password, companyName}
    Node->>Node: bcrypt.hash(password, 12)
    Node->>DB: Organization.save()
    Node->>Node: sign JWT accessToken (15min)
    Node->>Node: generate refreshToken → SHA256 → store in DB
    Node->>Cookie: Set-Cookie: refreshToken (httpOnly, 7d)
    Node-->>UI: {accessToken, org}
    UI->>UI: localStorage.setItem('proctor_token', accessToken)

    UI->>Node: GET /api/auth/me (Bearer accessToken)
    Node->>Node: verify JWT
    Node-->>UI: {org}

    Note over UI,Cookie: accessToken expires after 15min
    UI->>Node: POST /api/auth/refresh (cookie auto-sent)
    Node->>Cookie: read refreshToken
    Node->>DB: find matching hash in refreshTokens[]
    Node->>Node: rotate: delete old, generate new
    Node-->>UI: {accessToken: newToken}
```

---

## 7. How Everything Is Integrated

### 7.1 Service-to-Service Integration

```
┌──────────────────────────────────────────────────────────────────────┐
│                     INTEGRATION MAP                                   │
│                                                                       │
│  ┌─────────────┐     FormData/JSON      ┌─────────────────────────┐  │
│  │  Browser /  │ ─── POST /detect ───► │  Node.js Express        │  │
│  │  React App  │ ◄── {cheating, msg} ── │  :5001                  │  │
│  │  or SDK     │                        │                          │  │
│  └─────────────┘                        │  Middleware Pipeline:   │  │
│                                         │  1. helmet (sec headers)│  │
│  ┌─────────────┐                        │  2. cors                │  │
│  │  Any HTML   │                        │  3. cookieParser        │  │
│  │  exam page  │                        │  4. express.json(10mb)  │  │
│  │  + SDK      │                        │  5. morgan (logging)    │  │
│  └─────────────┘                        │  6. validateApiKey      │  │
│         │                               │  7. multer (file parse) │  │
│   <script src="sdk/proctor-sdk.js">     │  8. handleDetect()      │  │
│   new ProctorModule({apiUrl: ...})      └──────────┬──────────────┘  │
│                                                    │ axios.post       │
│                                          ┌─────────▼──────────────┐  │
│                                          │  Python FastAPI         │  │
│                                          │  :8000                  │  │
│                                          │                          │  │
│                                          │  1. decode base64       │  │
│                                          │  2. YOLOv8(frame)       │  │
│                                          │  3. MediaPipe(frame)    │  │
│                                          │  4. apply rules         │  │
│                                          │  5. return JSON         │  │
│                                          └──────────┬──────────────┘  │
│                                                    │                  │
│                                          ┌─────────▼──────────────┐  │
│                                          │  MongoDB                │  │
│                                          │  proctor_ai DB          │  │
│                                          │  Collections:           │  │
│                                          │  • organizations        │  │
│                                          │  • applications         │  │
│                                          └────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────┘
```

### 7.2 Request Routing Map

| HTTP Method | Path | Middleware | Handler |
|---|---|---|---|
| `POST` | `/detect` | `validateApiKey`, `multer.single('frame')` | `handleDetect` |
| `POST` | `/api/proctor/detect` | `multer.single('frame')` | `handleDetect` |
| `GET` | `/api/health` | — | inline health check |
| `GET` | `/portal` | — | `public/portal.html` |
| `GET` | `/sdk/*` | — | static files from `sdk/` |
| `POST` | `/api/auth/register` | — | `authController.register` |
| `POST` | `/api/auth/login` | — | `authController.login` |
| `GET` | `/api/auth/me` | `verifyJWT` | `authController.getMe` |
| `POST` | `/api/auth/refresh` | — | `authController.refresh` |
| `POST` | `/api/auth/logout` | `verifyJWT` | `authController.logout` |
| `GET` | `/api/applications` | `verifyJWT` | list all apps |
| `POST` | `/api/applications` | `verifyJWT` | create application |
| `GET` | `/api/applications/:id` | `verifyJWT` | get one app |
| `PATCH` | `/api/applications/:id` | `verifyJWT` | update app |
| `DELETE` | `/api/applications/:id` | `verifyJWT` | delete app |
| `PATCH` | `/api/applications/:id/regenerate-secret` | `verifyJWT` | rotate secret |

### 7.3 Frontend Component Integration

```
App.js (Router)
├── AuthProvider (AuthContext)          ← wraps everything
│   ├── Route "/" → ProtectedRoute      ← checks isAuthenticated
│   │   └── DashboardLayout             ← sidebar, nav
│   │       └── Dashboard
│   ├── Route "/applications" → ProtectedRoute
│   │   └── Applications                ← lists API apps
│   ├── Route "/applications/new" → ProtectedRoute
│   │   └── CreateApplication
│   ├── Route "/applications/:id" → ProtectedRoute
│   │   └── ApplicationDetails
│   ├── Route "/login" → Login          ← uses AuthContext.login()
│   └── Route "/register" → Register   ← uses AuthContext.register()

Demo Page (uses ExamSimulator or WebcamMonitor):
ExamSimulator
├── useProctor()                         ← all proctoring state + logic
│   ├── videoRef    → <video>
│   ├── canvasRef   → <canvas> (hidden)
│   └── interval    → captureFrame() → sendFrame()
│
├── WebcamMonitor({ videoRef, canvasRef, isMonitoring, isCheating })
├── DetectionStatus({ result, isMonitoring })
├── ViolationsLog({ violationLog, violationCount })
└── AlertBanner({ message, isCheating })
```

---

## 8. Detection Rules & Logic

### Priority Order (Highest to Lowest)

| Priority | Condition | Status | Action |
|---|---|---|---|
| 1 | Phone/mobile device detected | **CHEATING** | Immediate flag + screenshot |
| 2 | 2 or more faces detected | **CHEATING** | Immediate flag + screenshot |
| 3 | 0 faces detected | **SUSPICIOUS** | Warning, no screenshot |
| 4a | Eyes closed (EAR < 0.20) | **SAFE** | No action (reset streak) |
| 4b | Looking DOWN (pitch < 0.28) | **SAFE** | No action (reset streak) |
| 4c | Looking LEFT/RIGHT/UP < 2 cycles | **SUSPICIOUS** | Warning, streak counter++ |
| 4d | Looking LEFT/RIGHT/UP ≥ 2 cycles | **CHEATING** | Flag + screenshot |
| 5 | Face forward, 1 person, no phone | **SAFE** | No action |

### Gaze Streak Logic

```
session_state[session_id] = { gaze_streak: 0 }

On each cycle:
  if looking left/right/up:
    gaze_streak++
    if gaze_streak >= GAZE_CONSECUTIVE_REQUIRED (2):
      → CHEATING
    else:
      → SUSPICIOUS (warning only)
  else (safe/phone/faces):
    gaze_streak = 0   ← reset
```

This prevents false positives from brief glances away.

---

## 9. Database Design

### MongoDB Collections

#### `organizations` Collection

```javascript
{
  _id: ObjectId,
  name: String,               // "John Doe"
  email: String,              // "john@company.com" (unique, lowercase)
  password: String,           // bcrypt hash (12 rounds), never returned
  companyName: String,        // "Acme University"
  role: "Owner",              // extensible for future roles
  emailVerified: Boolean,     // default: false
  refreshTokens: [String],    // SHA-256 hashes (multiple devices)
  createdAt: Date,
  updatedAt: Date
}

Indexes:
  email: unique (auto from unique:true)
```

#### `applications` Collection

```javascript
{
  _id: ObjectId,
  organizationId: ObjectId,   // FK → organizations
  applicationName: String,    // "My Exam Platform"
  applicationSlug: String,    // "my-exam-platform"
  description: String,
  applicationId: String,      // "app_<uuid>" — permanent ID
  apiKey: String,             // "pk_live_<48hex>" — public, plaintext
  secretKeyHash: String,      // SHA-256(rawSecret) — NEVER the raw value
  status: "active"|"suspended",
  createdAt: Date,
  updatedAt: Date
}

Indexes:
  apiKey: unique
  applicationId: unique
  organizationId + applicationSlug: unique compound
  organizationId + createdAt: compound (for listing)
```

### Entity-Relationship Diagram

```mermaid
erDiagram
    ORGANIZATION {
        ObjectId _id PK
        string name
        string email UK
        string password
        string companyName
        string role
        bool emailVerified
        stringArray refreshTokens
        date createdAt
        date updatedAt
    }

    APPLICATION {
        ObjectId _id PK
        ObjectId organizationId FK
        string applicationName
        string applicationSlug
        string description
        string applicationId UK
        string apiKey UK
        string secretKeyHash
        string status
        date createdAt
        date updatedAt
    }

    ORGANIZATION ||--o{ APPLICATION : "owns"
```

---

## 10. Security Architecture

### Security Layers

```
Layer 1: Network / HTTP Headers (Helmet.js)
  • X-Content-Type-Options: nosniff
  • X-Frame-Options: DENY
  • Strict-Transport-Security (HSTS)
  • Content-Security-Policy

Layer 2: CORS Policy
  • Express cors({ origin: true, credentials: true })
  • Production: restrict to specific domains

Layer 3: Rate Limiting
  • 100 requests / 60 seconds per IP
  • X-RateLimit-* headers on all responses
  • 429 Too Many Requests on violation

Layer 4: Authentication (JWT + httpOnly Cookie)
  • accessToken: JWT, 15min TTL, in-memory + localStorage
  • refreshToken: SHA-256 hashed, httpOnly cookie, 7-day TTL
  • Token rotation on every refresh
  • bcrypt(12 rounds) for passwords

Layer 5: API Key Authorization (SDK)
  • apiKey (pk_live_*): public identifier
  • secretKey (sk_live_*): raw shown ONCE, stored as SHA-256 hash
  • crypto.timingSafeEqual() prevents timing attacks
  • Application status check (active/suspended)

Layer 6: Input Validation
  • Pydantic schemas on Python side
  • Mongoose schemas on Node.js side
  • File type filtering (image/* only) in multer
  • 10MB file size limit

Layer 7: Data Sanitization
  • toJSON() transforms strip password, refreshTokens, secretKeyHash
  • __v removed from all MongoDB responses
  • Error messages never expose stack traces in production
```

---

## 11. SDK Design

The SDK (`sdk/proctor-sdk.js`) is the primary deliverable — a **self-contained, zero-dependency** JavaScript library.

### SDK Events Reference

| Event | Trigger | Payload |
|---|---|---|
| `violation` | CHEATING status detected | `{message, status, face_count, ...}` |
| `warning` | SUSPICIOUS status detected | `{message, status}` |
| `status` | Every detection cycle | `{cheating, status, message}` |
| `mobilePhoneDetected` | Phone in frame | `{message}` |
| `multipleFacesDetected` | 2+ faces | `{face_count, message}` |
| `userAbsent` | No face detected | `{message}` |
| `tabSwitchDetected` | Browser Visibility API | `{timestamp}` |
| `escalation` | N consecutive violations | `{violationCount}` |
| `error` | Camera/network error | `{error}` |

### SDK Lifecycle

```
new ProctorModule(config)
    │
    ▼ initialize()
    • navigator.mediaDevices.getUserMedia()
    • Create <video> + <canvas> elements
    • Attach stream to video
    │
    ▼ start()
    • setInterval → captureFrame → sendFrame → emit events
    • document.addEventListener('visibilitychange') → tab switch
    │
    ▼ pause()    → clearInterval (video stays on)
    ▼ resume()   → restart setInterval
    ▼ stop()     → clearInterval + stream.getTracks().stop()
```

---

## 12. Key Concept Definitions

### Computer Vision Concepts

#### **YOLOv8 (You Only Look Once v8)**
A real-time object detection neural network. Unlike traditional methods that apply a classifier to different regions of an image, YOLO passes the entire image through the network ONCE and predicts all bounding boxes and class probabilities simultaneously. The ProctorAI model (`best.pt`) is custom-trained on 3 classes: `face` (0), `eye` (1), `phone` (2).

#### **Bounding Box (BBox)**
A rectangle defined by coordinates `[x1, y1, x2, y2]` that outlines where a detected object is in an image. YOLO outputs one bounding box per detected object, along with its class and confidence score.

#### **Confidence Score**
A float (0.0–1.0) indicating how certain the model is about a detection. A phone detected with confidence 0.92 means the model is 92% sure it's a phone.

#### **MediaPipe FaceMesh**
Google's real-time face landmark detection solution. It produces **468 3D facial landmark points** on a face in each frame. ProctorAI uses these landmarks to compute head pose direction and eye openness without training any additional model.

#### **EAR — Eye Aspect Ratio**
A metric used to detect eye blinks or closed eyes. Computed from 6 specific points around the eye:
```
EAR = (|p2−p6| + |p3−p5|) / (2 × |p1−p4|)
```
When eyes are open, EAR ≈ 0.25–0.30. When closed, EAR drops below 0.20.

#### **Head Pose Estimation (YAW / PITCH / ROLL)**
- **YAW**: Left-right rotation of the head (shaking head "no")
- **PITCH**: Up-down rotation (nodding head "yes")
- **ROLL**: Tilting head to shoulder
ProctorAI uses YAW and PITCH to detect if a student is looking away. This is computed from MediaPipe landmark ratios (no PnP solver needed).

#### **Base64 Encoding**
A method to encode binary data (image bytes) as ASCII text. Used to transmit webcam frames over JSON APIs that expect text. A 640×480 JPEG frame at 75% quality is approximately 30–50 KB as base64.

---

### Web/Backend Concepts

#### **JWT — JSON Web Token**
A stateless authentication token containing `header.payload.signature`. ProctorAI uses short-lived (15 min) access tokens that carry the organization's ID and role. Since they're stateless, the server doesn't need to query the database on every request.

#### **httpOnly Cookie**
A browser cookie inaccessible to JavaScript (`document.cookie`). ProctorAI stores refresh tokens here to prevent XSS attacks from stealing the refresh token.

#### **Refresh Token Rotation**
Every time a new access token is issued using a refresh token, the old refresh token is revoked and a new one is issued. This limits the damage if a refresh token is ever compromised.

#### **Bcrypt**
A password hashing algorithm that includes a random "salt" to prevent rainbow table attacks and has an adjustable cost factor. ProctorAI uses 12 rounds (≈250ms per hash), making brute force impractical.

#### **SHA-256**
A deterministic one-way hash function. ProctorAI uses it to store API secret key hashes (instead of the raw secret). The raw secret is shown ONCE at creation — even the server cannot recover it.

#### **Timing-Safe Comparison**
Normal string comparison (`===`) short-circuits on the first differing character, creating a timing side channel. `crypto.timingSafeEqual()` always takes the same time regardless of where strings differ, preventing attackers from inferring partial matches.

#### **Rate Limiting**
Restricts the number of requests a single IP can make in a time window. ProctorAI defaults to 100 requests/minute. This prevents abuse, brute-force attacks, and runaway webcam polling.

#### **Multer**
Node.js middleware for handling `multipart/form-data` (file uploads). ProctorAI uses `memoryStorage()` so uploaded frames are kept in RAM as a Buffer — no disk writes needed before forwarding to Python.

#### **Axios**
A Promise-based HTTP client for Node.js. The detect controller uses axios to POST frames to the Python FastAPI service (server-to-server, not browser-to-server).

#### **CORS — Cross-Origin Resource Sharing**
A browser security policy that blocks web pages from making requests to a different domain unless that server explicitly allows it. ProctorAI's Node.js backend enables CORS so the React frontend (localhost:5173) can call the backend (localhost:5001).

---

### React/Frontend Concepts

#### **Custom Hook (`useProctor`)**
A React function starting with `use` that encapsulates stateful logic. `useProctor` bundles webcam access, periodic frame capture, API calls, and violation tracking into a single reusable hook that any component can use.

#### **useRef**
A React hook that holds a mutable reference that persists across renders without causing re-renders. Used for: `videoRef` (DOM element), `canvasRef` (DOM element), `streamRef` (MediaStream), `intervalRef` (setInterval ID).

#### **useCallback**
Memoizes a function, returning the same function reference across renders unless dependencies change. Critical in ProctorAI to prevent the video stream from being re-attached on every render cycle (which would cause blank frames → "no face" false positives).

#### **React Context**
A way to share state across the component tree without prop drilling. `AuthContext` provides `org`, `accessToken`, `login()`, `logout()` to any component in the tree.

#### **Protected Route**
A component that checks authentication status and redirects to `/login` if not authenticated. Wraps all dashboard routes.

#### **MediaStream API**
Browser API for accessing camera/microphone. `navigator.mediaDevices.getUserMedia({ video: true })` returns a `MediaStream` object that can be attached to a `<video>` element.

#### **Canvas API (toDataURL)**
`canvas.toDataURL('image/jpeg', 0.75)` draws the current video frame onto the canvas and exports it as a base64-encoded JPEG string at 75% quality — the frame sent to the backend.

---

### Python / AI Framework Concepts

#### **FastAPI**
A modern Python web framework for building APIs. It automatically generates interactive API documentation (`/docs`), validates request/response schemas using Pydantic, and is async-native (built on Starlette + uvicorn).

#### **Pydantic**
Python data validation library. `BaseModel` classes like `DetectionRequest` and `DetectionResponse` define the exact shape of JSON inputs and outputs, with automatic type coercion and validation.

#### **Uvicorn**
An ASGI (Async Server Gateway Interface) server that runs FastAPI. Equivalent to Node.js's built-in HTTP server or Express's `app.listen()`.

#### **NumPy / OpenCV**
NumPy provides the multi-dimensional array (`ndarray`) that represents image pixel data. OpenCV (`cv2`) handles image decoding, color space conversion (BGR↔RGB), and saving screenshots.

#### **Singleton Pattern (ProctorConfig)**
A design pattern ensuring only one instance of a class exists. `config = ProctorConfig()` at module level means all of `detect.py` reads from the same configuration object, loaded once at startup.

---

## Summary: The Full Request Journey in One Sentence

> A student's webcam frame is captured every 3 seconds by `useProctor.js`, sent as FormData to the Node.js Express backend which validates the API key, rate-limits the request, then forwards the base64 image via axios to the Python FastAPI service where YOLOv8 detects faces/phones and MediaPipe FaceMesh analyzes head pose and eye state, applies a priority-ordered rules engine to classify the result as SAFE/SUSPICIOUS/CHEATING, saves a screenshot if cheating is found, returns a JSON result which the frontend stores as violation state and emits to the exam application via SDK events.
