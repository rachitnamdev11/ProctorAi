# ProctorAI SDK — API Reference

Full reference for `ProctorModule` — the main class of the ProctorAI SDK.

---

## Constructor

```javascript
new ProctorModule(config)
```

Creates a new proctoring instance. Does **not** start the camera or monitoring yet.

| Parameter | Type | Description |
|---|---|---|
| `config` | `object` | Configuration options. See [Configuration Guide](./configuration-guide.md). |

```javascript
const proctor = new ProctorModule({
  apiUrl:    "http://localhost:5001",
  sessionId: "exam-001",
  captureInterval: 3000,
  renderPreview: true,
  logging: { level: "info" }
});
```

---

## Lifecycle Methods

### `proctor.initialize()`

Requests camera access and prepares the SDK. Must be called before `start()`.

- **Returns:** `Promise<void>`
- **Throws:** If camera access is denied by the user or browser.
- **Side effects:**
  - Requests `getUserMedia` permission
  - Creates hidden `<video>` and `<canvas>` DOM elements
  - Renders the floating preview widget (if `renderPreview: true`)
  - Registers tab visibility listener (if `monitorTabSwitch: true`)

```javascript
try {
  await proctor.initialize();
  console.log("Ready to start!");
} catch (err) {
  console.error("Camera denied:", err.message);
}
```

---

### `proctor.start()`

Begins periodic frame capture and AI detection.

- **Returns:** `void`
- **Requires:** `initialize()` must have been called first.
- **Throws:** `Error` if called before `initialize()`.

```javascript
proctor.start();
// Detection now runs every captureInterval milliseconds
```

---

### `proctor.stop()`

Stops all monitoring, releases the camera stream, and removes all DOM elements created by the SDK.

- **Returns:** `void`
- **Side effects:** Stops camera tracks, removes preview widget, removes canvas

```javascript
proctor.stop();
// Safe to call even if not running — no-op
```

---

### `proctor.pause()`

Temporarily suspends frame capture **without releasing the camera**.
The camera light stays on. Use `resume()` to continue.

- **Returns:** `void`
- **Warning:** No-op if `start()` has not been called.

```javascript
proctor.pause();
// Frame capture suspended; camera stream still active
```

---

### `proctor.resume()`

Resumes frame capture after a `pause()`.

- **Returns:** `void`
- **Warning:** No-op if not currently paused.

```javascript
proctor.resume();
```

---

## Event Methods

### `proctor.on(event, listener)`

Register a callback for a named event.

| Parameter | Type | Description |
|---|---|---|
| `event` | `string` | Event name (see [Events Reference](./events-reference.md)) |
| `listener` | `Function` | Callback `(payload) => void` |

- **Returns:** `this` (chainable)
- **Throws:** `TypeError` if listener is not a function

```javascript
proctor
  .on("violation", handleViolation)
  .on("warning",   handleWarning)
  .on("error",     handleError);
```

---

### `proctor.once(event, listener)`

Register a callback that fires only once, then removes itself.

```javascript
proctor.once("status", (event) => {
  if (event.type === "initialized") {
    console.log("SDK is ready!");
  }
});
```

---

### `proctor.off(event, listener)`

Remove a previously registered listener.

```javascript
const myHandler = (event) => { /* ... */ };
proctor.on("violation", myHandler);
// Later:
proctor.off("violation", myHandler);
```

---

### `proctor.removeAllListeners([event])`

Remove all listeners for a specific event, or all listeners for all events.

```javascript
proctor.removeAllListeners("violation"); // remove all "violation" listeners
proctor.removeAllListeners();            // remove ALL listeners (all events)
```

---

### `proctor.emit(event, payload)`

Manually emit an event (advanced use — useful for testing).

```javascript
proctor.emit("violation", {
  type: "violation",
  message: "Test violation",
  sessionId: "test",
  timestamp: new Date().toISOString(),
});
```

---

## State Methods

### `proctor.getState()`

Returns a snapshot of the current state.

- **Returns:** `object`

```javascript
const state = proctor.getState();
// {
//   isRunning:      boolean,
//   isPaused:       boolean,
//   isInitialized:  boolean,
//   violationCount: number,
//   sessionId:      string
// }
```

---

### `proctor.isRunning()`

Returns `true` if monitoring is currently active (even if paused).

- **Returns:** `boolean`

```javascript
if (proctor.isRunning()) {
  proctor.stop();
}
```

---

### `proctor.getViolationCount()`

Returns the total number of violations detected in this session.

- **Returns:** `number`

```javascript
const count = proctor.getViolationCount();
console.log(`${count} violations recorded.`);
```

---

### `proctor.getSessionId()`

Returns the session ID (auto-generated or user-provided).

- **Returns:** `string`

```javascript
const sessionId = proctor.getSessionId();
// "proctor_a7bc2d1f_1716382103456"  ← auto-generated
// "exam-student-123"                ← user-provided
```

---

## Backward-Compatible Legacy API

The `ProctorAI` IIFE object is provided for backward compatibility with SDK v1.

```javascript
// v1 API — still fully supported
ProctorAI.init({
  apiUrl:      "http://localhost:5001",
  interval:    3000,
  renderPreview: true,
  onDetection: (result) => {
    if (result.cheating) alert("Violation: " + result.message);
  },
  onError: (err) => console.error(err.message),
});

ProctorAI.stop();
ProctorAI.getViolationCount(); // number
ProctorAI.isRunning();         // boolean
ProctorAI.getInstance();       // Returns the underlying ProctorModule instance
```

> [!TIP]
> Use `ProctorAI.getInstance()` to get the `ProctorModule` instance and access the v2 event API:
> ```javascript
> ProctorAI.init({ apiUrl: "..." });
> const proctor = ProctorAI.getInstance();
> proctor.on("violation", callback); // v2 events work alongside v1 callbacks
> ```

---

## React Hook: `useProctorSDK`

```javascript
import { useProctorSDK } from 'proctor-ai-sdk/react';

const {
  // State
  isRunning,      // boolean
  isPaused,       // boolean
  isInitialized,  // boolean
  violations,     // Array of violation events (newest first)
  warnings,       // Array of warning events
  lastEvent,      // Most recent violation event (or null)
  statusEvent,    // Most recent status event (or null)
  error,          // Error message string (or null)
  violationCount, // number
  sessionId,      // string | null

  // Actions
  start,          // () => Promise<void>
  stop,           // () => void
  pause,          // () => void
  resume,         // () => void
  getState,       // () => object
} = useProctorSDK(config);
```

**Config (extends `ProctorModule` config):**

| Option | Type | Description |
|---|---|---|
| `onViolation` | `Function` | Called on each violation event |
| `onWarning` | `Function` | Called on each warning event |
| `onError` | `Function` | Called on each error event |
| `autoStart` | `boolean` | Auto-start on mount (default: `false`) |
| ...all ProctorModule options | | |

---

## React Context: `ProctorProvider`

```jsx
import { ProctorProvider, useProctorContext, ViolationBadge, ProctorControls } from 'proctor-ai-sdk/react';

// Wrap your exam layout:
<ProctorProvider
  config={{ apiUrl: "http://localhost:5001", sessionId: "exam-001" }}
  autoStart={false}
  onViolation={handleViolation}
>
  <ExamLayout />
</ProctorProvider>

// Access state anywhere in the tree:
function Sidebar() {
  const { violations, isRunning } = useProctorContext();
  return (
    <div>
      <ViolationBadge />
      <ProctorControls />
    </div>
  );
}
```

### `ViolationBadge`
Renders a red count badge when `violationCount > 0`. Invisible otherwise.

```jsx
<ViolationBadge style={{ marginLeft: 8 }} />
```

### `ProctorControls`
Renders Start / Pause / Resume / Stop buttons bound to the ProctorContext.

```jsx
<ProctorControls className="my-class" />
```

---

## Config Schema Utilities

```javascript
import { createConfig, validateConfig, DEFAULT_CONFIG } from 'proctor-ai-sdk/config';

// Create a resolved config (defaults + env vars + your overrides)
const config = createConfig({ apiUrl: "http://my-server:5001" });

// Validate before passing to ProctorModule
try {
  validateConfig(config);
  const proctor = new ProctorModule(config);
} catch (err) {
  console.error("Invalid config:", err.message);
}

// See all defaults
console.log(DEFAULT_CONFIG);
```
