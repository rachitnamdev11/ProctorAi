# ProctorAI SDK — Events Reference

Every event emitted by `ProctorModule` is documented here.
Use `proctor.on(eventName, callback)` to subscribe.

---

## Event Payload Shape

All events share these base fields:

```typescript
interface BaseEvent {
  type:      string;           // Event type identifier
  sessionId: string;           // Exam session ID
  timestamp: string;           // ISO 8601 timestamp
  message:   string;           // Human-readable description
  rawResult?: object;          // Full raw API response (detection events only)
}
```

---

## Detection Events

### `status`
Fired on **every detection cycle** (every `captureInterval` ms) and on lifecycle changes.

```javascript
proctor.on("status", (event) => {
  // event.type: "detection" | "started" | "stopped" | "paused" | "resumed" | "initialized"
  if (event.type === "detection") {
    console.log(event.status);        // "SAFE" | "SUSPICIOUS" | "CHEATING"
    console.log(event.faceCount);     // number
    console.log(event.phoneDetected); // boolean
    console.log(event.headDirection); // "straight" | "left" | "right" | "up" | "down"
    console.log(event.eyesClosed);    // boolean
  }
});
```

**Payload (detection type):**
| Field | Type | Description |
|---|---|---|
| `type` | `"detection"` | Always `"detection"` for detection cycles |
| `status` | `"SAFE" \| "SUSPICIOUS" \| "CHEATING"` | AI determination |
| `faceCount` | `number` | Faces detected in frame (0, 1, 2+) |
| `phoneDetected` | `boolean` | Mobile phone detected |
| `headDirection` | `string` | `"straight" \| "left" \| "right" \| "up" \| "down"` |
| `eyesClosed` | `boolean` | Both eyes closed |
| `sessionId` | `string` | — |
| `timestamp` | `string` | ISO 8601 |
| `message` | `string` | Human-readable status description |
| `rawResult` | `object` | Full API response |

---

### `violation`
Fired when the AI returns `status === "CHEATING"`.

```javascript
proctor.on("violation", (event) => {
  console.log(event.violationNumber); // 1, 2, 3, ...
  console.log(event.phoneDetected);
  console.log(event.faceCount);
  console.log(event.message);        // e.g. "Mobile Phone Detected"
  
  // Save to your backend:
  fetch('/api/violations', {
    method: 'POST',
    body: JSON.stringify(event),
    headers: { 'Content-Type': 'application/json' }
  });
});
```

**Payload:**
| Field | Type | Description |
|---|---|---|
| `type` | `"violation"` | — |
| `violationNumber` | `number` | Cumulative violation count this session |
| `phoneDetected` | `boolean` | — |
| `faceCount` | `number` | — |
| `sessionId` | `string` | — |
| `timestamp` | `string` | — |
| `message` | `string` | — |
| `rawResult` | `object` | — |

---

### `warning`
Fired when the AI returns `status === "SUSPICIOUS"` (e.g., first frame of looking away, before a confirmed violation).

```javascript
proctor.on("warning", (event) => {
  showWarningBanner(event.message);
});
```

**Payload:** Same as `BaseEvent`.

---

### `escalation`
Fired when the number of **consecutive** violations reaches `thresholds.consecutiveViolationsAlert` (default: 3).

```javascript
proctor.on("escalation", (event) => {
  // Student has had N violations in a row — take stronger action
  lockExam();
  notifyHumanProctor(event);
});
```

**Payload:**
| Field | Type | Description |
|---|---|---|
| `type` | `"escalation"` | — |
| `consecutiveViolations` | `number` | How many in a row |
| ...all violation fields | | — |

---

## Semantic Detection Events

These are convenience events so you don't have to check fields in the `violation` payload.

### `mobilePhoneDetected`
Fires whenever `phone_detected === true` in the API response.

```javascript
proctor.on("mobilePhoneDetected", (event) => {
  showAlert("Please put your phone away.");
});
```

---

### `userAbsent`
Fires whenever `face_count === 0` (student not in frame).

```javascript
proctor.on("userAbsent", (event) => {
  showAlert("Please face the camera.");
});
```

---

### `multipleFacesDetected`
Fires whenever `face_count >= 2`.

```javascript
proctor.on("multipleFacesDetected", (event) => {
  console.log(`${event.faceCount} faces detected.`);
  showAlert("Only one person is allowed during the exam.");
});
```

**Additional field:** `faceCount: number`

---

### `suspiciousActivityDetected`
Fires alongside every `violation` event. Useful as a catch-all for any suspicious or cheating activity.

```javascript
proctor.on("suspiciousActivityDetected", (event) => {
  logToAuditTrail(event);
});
```

---

### `tabSwitchDetected`
Fires when the student switches browser tabs or minimizes the window (uses the Page Visibility API).

> Enabled by default (`monitorTabSwitch: true`). Set `monitorTabSwitch: false` to disable.

```javascript
proctor.on("tabSwitchDetected", (event) => {
  console.warn("Student left the exam window!");
});
```

---

## Lifecycle Events

These are delivered on the `"status"` event channel (not separate channels).

| `event.type` | When |
|---|---|
| `"initialized"` | `initialize()` completed successfully |
| `"started"` | `start()` called — periodic capture begins |
| `"paused"` | `pause()` called |
| `"resumed"` | `resume()` called |
| `"stopped"` | `stop()` called — camera released |

```javascript
proctor.on("status", (event) => {
  if (event.type === "stopped") {
    console.log("Final violation count:", event.violationCount);
  }
});
```

---

## Error Events

### `error`
Fires on network errors, camera access denial, or unexpected failures.

```javascript
proctor.on("error", (event) => {
  console.error(event.type, event.message);
  // event.originalError — the original Error object
});
```

**Payload:**
| Field | Type | Description |
|---|---|---|
| `type` | `"camera_denied" \| "network_error"` | Error category |
| `message` | `string` | Human-readable error |
| `originalError` | `Error` | Original JavaScript error |
| `sessionId` | `string` | — |
| `timestamp` | `string` | — |

---

## Full Event Reference Table

| Event | Fired When | Always? |
|---|---|---|
| `status` | Every detection cycle + lifecycle changes | ✅ |
| `violation` | AI returns `CHEATING` | On violation |
| `warning` | AI returns `SUSPICIOUS` | On warning |
| `escalation` | N consecutive violations | On N-th consecutive |
| `mobilePhoneDetected` | `phone_detected === true` | On phone detection |
| `userAbsent` | `face_count === 0` | On absent frame |
| `multipleFacesDetected` | `face_count >= 2` | On multi-face frame |
| `suspiciousActivityDetected` | Any `CHEATING` status | On violation |
| `tabSwitchDetected` | Browser tab hidden | On tab switch |
| `error` | Network/camera failure | On error |
