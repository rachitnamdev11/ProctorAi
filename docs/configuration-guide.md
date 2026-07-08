# ProctorAI SDK — Configuration Guide

All configurable settings for every layer of the ProctorAI system.

---

## SDK (JavaScript) Configuration

Pass these options to the `ProctorModule` constructor.

```javascript
const proctor = new ProctorModule({
  // ... options below
});
```

### Backend Connection

| Option | Type | Default | Description |
|---|---|---|---|
| `apiUrl` | `string` | `"http://localhost:5001"` | URL of the ProctorAI Node.js backend |

### Frame Capture

| Option | Type | Default | Range | Description |
|---|---|---|---|---|
| `captureInterval` | `number` | `3000` | 500–60000 | How often to capture a frame (ms) |
| `imageQuality` | `number` | `0.75` | 0.1–1.0 | JPEG compression quality |
| `frameWidth` | `number` | `640` | 160–3840 | Webcam capture width |
| `frameHeight` | `number` | `480` | 120–2160 | Webcam capture height |

### Session

| Option | Type | Default | Description |
|---|---|---|---|
| `sessionId` | `string \| null` | `null` | Exam session ID. Auto-generated if null (`"proctor_abc123_timestamp"`) |
| `webcam` | `boolean` | `true` | Enable webcam capture |

### UI / Preview Widget

| Option | Type | Default | Description |
|---|---|---|---|
| `renderPreview` | `boolean` | `true` | Show floating camera widget |
| `previewPosition` | `string` | `"bottom-right"` | `"bottom-right"` / `"bottom-left"` / `"top-right"` / `"top-left"` |

### Monitoring

| Option | Type | Default | Description |
|---|---|---|---|
| `monitorTabSwitch` | `boolean` | `true` | Detect browser tab switches / window minimize |

### Thresholds (Client-Side)

| Option | Type | Default | Description |
|---|---|---|---|
| `thresholds.consecutiveViolationsAlert` | `number` | `3` | Number of consecutive CHEATING cycles before emitting `escalation` event. Set to `0` to disable. |

### Logging

| Option | Type | Default | Values | Description |
|---|---|---|---|---|
| `logging.enabled` | `boolean` | `true` | — | Enable/disable all SDK console logs |
| `logging.level` | `string` | `"info"` | `"debug"` / `"info"` / `"warn"` / `"error"` / `"none"` | Minimum log level to print |

### Legacy Callbacks (v1 API)

| Option | Type | Default | Description |
|---|---|---|---|
| `onDetection` | `Function \| null` | `null` | **Deprecated.** Use `.on("violation", cb)` instead |
| `onError` | `Function \| null` | `null` | **Deprecated.** Use `.on("error", cb)` instead |

### Config Priority (highest wins)

```
Constructor args
  > window.PROCTOR_CONFIG
  > <meta name="proctor-config" content='...'>
  > Environment variables (PROCTOR_*)
  > Built-in defaults
```

**`window.PROCTOR_CONFIG` example:**
```javascript
window.PROCTOR_CONFIG = { apiUrl: "http://prod-server:5001", logging: { level: "warn" } };
```

**`<meta>` tag example:**
```html
<meta name="proctor-config" content='{"apiUrl":"http://prod-server:5001","renderPreview":false}' />
```

**Node.js environment variables (for SSR/testing):**
```bash
PROCTOR_API_URL=http://prod-server:5001
PROCTOR_CAPTURE_INTERVAL=5000
PROCTOR_IMAGE_QUALITY=0.8
PROCTOR_LOG_LEVEL=warn
PROCTOR_RENDER_PREVIEW=false
```

---

## Node.js Backend Configuration

Configure via `node-backend/.env`. Copy `node-backend/.env.example` to get started.

### Server

| Variable | Default | Description |
|---|---|---|
| `PORT` | `5001` | Express server port |

### Python AI Connection

| Variable | Default | Description |
|---|---|---|
| `PYTHON_AI_URL` | `http://127.0.0.1:8000` | URL of the Python AI service |
| `REQUEST_TIMEOUT_MS` | `15000` | Request timeout to Python AI (ms) |

### File Handling

| Variable | Default | Description |
|---|---|---|
| `SCREENSHOTS_DIR` | `../screenshots` | Directory for violation screenshots (relative to project root) |
| `MAX_UPLOAD_SIZE_MB` | `10` | Max frame upload size (MB) |

### CORS

| Variable | Default | Description |
|---|---|---|
| `CORS_ORIGIN` | `*` | Allowed origins. Use `*` for dev; specific domains for prod |

### Security

| Variable | Default | Description |
|---|---|---|
| `API_KEY` | _(empty)_ | When set, all `/detect` requests must include `X-API-Key: <value>`. Empty = disabled |
| `RATE_LIMIT_ENABLED` | `true` | Enable/disable rate limiting |
| `RATE_LIMIT_WINDOW_MS` | `60000` | Rate limit time window (ms) |
| `RATE_LIMIT_MAX_REQUESTS` | `100` | Max requests per window per IP |

### Logging

| Variable | Default | Values | Description |
|---|---|---|---|
| `LOG_LEVEL` | `dev` | `dev` / `combined` / `common` / `short` / `tiny` | Morgan HTTP log format |

---

## Python AI Service Configuration

Configure via `python-ai/.env`. Copy `python-ai/.env.example` to get started.

> [!IMPORTANT]
> All defaults match the original hard-coded values. Behavior is **identical** with no configuration set.

### Server

| Variable | Default | Description |
|---|---|---|
| `HOST` | `0.0.0.0` | Host to bind uvicorn on |
| `PORT` | `8000` | Port for the FastAPI service |

### CORS

| Variable | Default | Description |
|---|---|---|
| `CORS_ORIGINS` | `*` | Allowed origins for CORS |

### Model

| Variable | Default | Description |
|---|---|---|
| `MODEL_PATH` | `model/best.pt` | Path to YOLOv8 model weights |
| `SCREENSHOTS_DIR` | `screenshots/` | Directory for violation screenshots |
| `SAVE_SCREENSHOTS` | `true` | Enable/disable screenshot saving |

### Head Pose Thresholds

| Variable | Default | Range | Description |
|---|---|---|---|
| `EAR_THRESHOLD` | `0.20` | 0.10–0.30 | Eye Aspect Ratio below this → eyes closed (SAFE) |
| `YAW_THRESHOLD` | `0.12` | 0.05–0.25 | Nose offset fraction → left/right gaze |
| `PITCH_UP_THR` | `0.62` | 0.50–0.80 | Pitch metric above this → looking UP |
| `PITCH_DOWN_THR` | `0.28` | 0.15–0.40 | Pitch metric below this → looking DOWN (SAFE) |

> [!TIP]
> **Tuning the thresholds:**
> - Reduce `EAR_THRESHOLD` (e.g., 0.15) if blinking is triggering false positives
> - Reduce `YAW_THRESHOLD` (e.g., 0.08) for stricter gaze monitoring
> - Increase `GAZE_CONSECUTIVE_REQUIRED` (e.g., 3) to require more sustained gaze deviation before cheating

### Consecutive Frame Logic

| Variable | Default | Description |
|---|---|---|
| `GAZE_CONSECUTIVE_REQUIRED` | `2` | Consecutive frames of looking away before CHEATING. `1` = most sensitive |

### MediaPipe

| Variable | Default | Description |
|---|---|---|
| `MAX_NUM_FACES` | `1` | Maximum faces to detect (keep at 1 for single-student exams) |
| `MIN_DETECTION_CONFIDENCE` | `0.5` | Face detection minimum confidence (0.0–1.0) |
| `MIN_TRACKING_CONFIDENCE` | `0.5` | Face tracking minimum confidence (0.0–1.0) |

### Logging

| Variable | Default | Values | Description |
|---|---|---|---|
| `LOG_LEVEL` | `INFO` | `DEBUG` / `INFO` / `WARNING` / `ERROR` | Python logging level |

---

## Production Configuration Checklist

Before going to production:

- [ ] Set `CORS_ORIGIN` to your specific exam domain (not `*`)
- [ ] Set `API_KEY` to a strong random secret
- [ ] Lower `RATE_LIMIT_MAX_REQUESTS` (e.g., 30 per minute per student)
- [ ] Enable HTTPS (required for `getUserMedia` on production)
- [ ] Set `LOG_LEVEL=WARNING` in Python and `LOG_LEVEL=combined` in Node.js
- [ ] Set `SAVE_SCREENSHOTS=false` if disk space is a concern
- [ ] Change `CORS_ORIGINS=*` in Python to your specific domain
- [ ] Store secrets in a vault / environment injection — **never** commit `.env` to git
