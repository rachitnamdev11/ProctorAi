# ProctorAI SDK — Migration Guide

Migrating from SDK v1 (`ProctorAI.init(...)`) to SDK v2 (`new ProctorModule(...)`).

> [!NOTE]
> **The v1 API is 100% backward-compatible.** You don't need to migrate immediately.
> The `ProctorAI.init()` shim continues to work. Migrate when convenient.

---

## What Changed

| Feature | v1 (`ProctorAI.init`) | v2 (`new ProctorModule`) |
|---|---|---|
| Instantiation | `ProctorAI.init(config)` | `new ProctorModule(config)` |
| Start | `ProctorAI.init(...)` (combined) | `await proctor.initialize()` then `proctor.start()` |
| Stop | `ProctorAI.stop()` | `proctor.stop()` |
| Events | `onDetection` / `onError` callbacks | `proctor.on("violation", cb)` |
| Pause/Resume | ❌ Not supported | `proctor.pause()` / `proctor.resume()` |
| State | `ProctorAI.isRunning()` | `proctor.getState()` / `proctor.isRunning()` |
| Multiple instances | ❌ Singleton only | ✅ Multiple simultaneous instances |
| Named events | ❌ Only `onDetection` | ✅ 10+ semantic events |
| Config validation | ❌ None | ✅ `validateConfig()` |
| React hook | ❌ None | ✅ `useProctorSDK()` |
| Context Provider | ❌ None | ✅ `ProctorProvider` |
| Preview position | Fixed bottom-right | Configurable (4 positions) |

---

## Migration Steps

### Step 1 — Replace `ProctorAI.init()` with `ProctorModule`

**Before (v1):**
```javascript
ProctorAI.init({
  apiUrl:        "http://localhost:5001",
  interval:      3000,
  renderPreview: true,
  onDetection:   function(result) {
    if (result.cheating) {
      alert("Violation: " + result.message);
    }
  },
  onError: function(err) {
    console.error("Error:", err.message);
  }
});
```

**After (v2):**
```javascript
const proctor = new ProctorModule({
  apiUrl:          "http://localhost:5001",
  captureInterval: 3000,   // renamed from "interval"
  renderPreview:   true,
});

proctor.on("violation", (event) => {
  alert("Violation: " + event.message);
});

proctor.on("error", (event) => {
  console.error("Error:", event.message);
});

// Initialize and start are now separate steps
await proctor.initialize();
proctor.start();
```

> [!TIP]
> Keep using the v1 API if you prefer, and access v2 features via `ProctorAI.getInstance()`:
> ```javascript
> ProctorAI.init({ apiUrl: "..." });
> const proctor = ProctorAI.getInstance();
> proctor.on("mobilePhoneDetected", handlePhone);
> ```

---

### Step 2 — Rename Config Options

| v1 Option | v2 Option | Notes |
|---|---|---|
| `interval` | `captureInterval` | Renamed for clarity |
| `imageQuality` | `imageQuality` | Unchanged |
| `renderPreview` | `renderPreview` | Unchanged |
| `apiUrl` | `apiUrl` | Unchanged |
| `sessionId` | `sessionId` | Unchanged |
| `onDetection` | `proctor.on("violation", cb)` | Use events instead |
| `onError` | `proctor.on("error", cb)` | Use events instead |

> [!NOTE]
> The v1 `onDetection` and `onError` options still work in v2 for backward compat.
> You can mix them with the new event system.

---

### Step 3 — Replace Violation Callbacks with Named Events

The v1 `onDetection(result)` callback receives the raw API result. In v2, events are pre-classified.

**Before (v1):**
```javascript
onDetection: function(result) {
  if (result.cheating && result.message.includes("phone")) {
    handlePhone(result);
  }
  if (result.cheating && result.message.includes("Multiple")) {
    handleMultiplePeople(result);
  }
}
```

**After (v2) — much cleaner:**
```javascript
proctor.on("mobilePhoneDetected",   handlePhone);
proctor.on("multipleFacesDetected", handleMultiplePeople);
proctor.on("userAbsent",            handleFaceAbsent);
proctor.on("tabSwitchDetected",     handleTabSwitch);
```

---

### Step 4 — Replace `ProctorAI.stop()` with `proctor.stop()`

**Before:**
```javascript
document.getElementById("stop-btn").addEventListener("click", () => {
  ProctorAI.stop();
});
```

**After:**
```javascript
document.getElementById("stop-btn").addEventListener("click", () => {
  proctor.stop();
});
```

---

### Step 5 — Add Pause/Resume (Optional, New Feature)

```javascript
document.getElementById("pause-btn").addEventListener("click", () => {
  proctor.pause();
});

document.getElementById("resume-btn").addEventListener("click", () => {
  proctor.resume();
});
```

---

### Step 6 — React Migration

**Before (v1 in React):**
```jsx
// Using the old useProctor.js hook from frontend/src/hooks/
import { useProctor } from './hooks/useProctor';

function App() {
  const { videoRef, canvasRef, startMonitoring, stopMonitoring, isCheating } = useProctor();
  // ...
}
```

**After (v2 React hook):**
```jsx
// Using the new SDK hook
import { useProctorSDK } from 'proctor-ai-sdk/react';

function App() {
  const { isRunning, violations, start, stop } = useProctorSDK({
    apiUrl: "http://localhost:5001",
    onViolation: (event) => console.warn(event.message),
  });
  // ...
}
```

> [!IMPORTANT]
> The **original** `frontend/src/hooks/useProctor.js` is **not removed or changed**.
> The existing frontend continues to use it. The new `sdk/react/useProctorSDK.js`
> is only for external integrations.

---

## Full Compatibility Matrix

| v1 Code | v2 Equivalent | Status |
|---|---|---|
| `ProctorAI.init(cfg)` | `new ProctorModule(cfg)` + `.initialize()` + `.start()` | ✅ Shim provided |
| `ProctorAI.stop()` | `proctor.stop()` | ✅ Shim provided |
| `ProctorAI.isRunning()` | `proctor.isRunning()` | ✅ Shim provided |
| `ProctorAI.getViolationCount()` | `proctor.getViolationCount()` | ✅ Shim provided |
| `onDetection: fn` | `proctor.on("violation", fn)` | ✅ Both work |
| `onError: fn` | `proctor.on("error", fn)` | ✅ Both work |
| `interval: 3000` | `captureInterval: 3000` | ✅ Old name ignored |
