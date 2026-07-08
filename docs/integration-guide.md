# ProctorAI SDK — Integration Guide

> Add AI-powered webcam proctoring to any exam platform in under 10 minutes.

## Table of Contents
- [Prerequisites](#prerequisites)
- [Architecture Overview](#architecture-overview)
- [5-Minute Quickstart](#5-minute-quickstart)
- [Framework-Specific Setup](#framework-specific-setup)
  - [Vanilla HTML / JavaScript](#vanilla-html--javascript)
  - [React / Vite](#react--vite)
  - [Next.js](#nextjs)
  - [Vue.js](#vuejs)
  - [Angular](#angular)
  - [Express.js (server-side)](#expressjs-server-side)
- [Start All Services](#start-all-services)

---

## Prerequisites

| Component | Version | Required |
|---|---|---|
| Node.js | ≥ 16 | ✅ |
| Python | ≥ 3.9 | ✅ |
| Browser | Chrome 90+, Firefox 88+, Edge 90+ | ✅ (for webcam) |
| HTTPS | Required for webcam on production | ⚠ |

The ProctorAI system runs as **three services** that must all be running:

```
Python AI Service   → port 8000
Node.js Backend     → port 5001
Your Exam App       → your port
```

---

## Architecture Overview

```
Your Exam App (any framework)
      │
      │  POST /api/proctor/detect
      │  { image: "<base64>", sessionId: "..." }
      ▼
Node.js Backend (port 5001)
      │  Forwards frame + saves screenshots
      ▼
Python AI Service (port 8000)
      │  YOLOv8 + MediaPipe
      │  Face count, phone detection, head pose
      ▼
Detection Result
  { cheating, status, message, face_count, phone_detected, ... }
      │
      ▲  Returned up the chain
      │
ProctorAI SDK
      │  Emits named events
      ▼
proctor.on("violation", callback)
proctor.on("warning",   callback)
proctor.on("status",    callback)
```

---

## 5-Minute Quickstart

### Step 1 — Start the Python AI Service

```bash
cd python-ai
venv/bin/uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

Or use the convenience script:
```bash
./start.sh
```

### Step 2 — Start the Node.js Backend

```bash
cd node-backend
npm start
```

### Step 3 — Include the SDK

**Option A — `<script>` tag (no build step needed):**
```html
<script src="path/to/sdk/proctor-sdk.js"></script>
```

**Option B — npm (once published):**
```bash
npm install proctor-ai-sdk
```

**Option C — ES Module import:**
```javascript
import { ProctorModule } from './sdk/proctor-sdk.esm.js';
```

### Step 4 — Initialize and Start

```javascript
// Create instance
const proctor = new ProctorModule({
  apiUrl:    "http://localhost:5001",
  sessionId: "exam-student-001",
});

// Listen for events
proctor.on("violation", (event) => {
  console.warn("VIOLATION:", event.message);
  // Save to your database, alert the proctor, etc.
});

proctor.on("warning", (event) => {
  console.info("WARNING:", event.message);
});

// Start monitoring
await proctor.initialize();  // Requests camera access
proctor.start();             // Begins periodic frame capture
```

That's it! The floating camera widget will appear in the bottom-right corner.

---

## Framework-Specific Setup

### Vanilla HTML / JavaScript

```html
<!DOCTYPE html>
<html>
<head>
  <title>My Exam</title>
</head>
<body>
  <!-- Your exam content here -->

  <script src="path/to/sdk/proctor-sdk.js"></script>
  <script>
    const proctor = new ProctorModule({
      apiUrl:         "http://localhost:5001",
      captureInterval: 3000,
      renderPreview:  true,
      onDetection:    (result) => {  // legacy v1 callback also works
        if (result.cheating) alert("Violation: " + result.message);
      }
    });

    proctor.on("violation", handleViolation);
    proctor.initialize().then(() => proctor.start());

    function handleViolation(event) {
      document.getElementById("alert-banner").textContent = event.message;
      document.getElementById("alert-banner").style.display = "block";
    }
  </script>
</body>
</html>
```

See the full working example: [`examples/vanilla-html/index.html`](../examples/vanilla-html/index.html)

---

### React / Vite

```jsx
import { useProctorSDK } from 'proctor-ai-sdk/react';
// Or for local usage:
// import { useProctorSDK } from '../../sdk/react/useProctorSDK.js';

function ExamPage({ examId }) {
  const { isRunning, violations, start, stop } = useProctorSDK({
    apiUrl:    "http://localhost:5001",
    sessionId: examId,
    onViolation: (event) => {
      // Send to your backend
      fetch('/api/violations', {
        method: 'POST',
        body: JSON.stringify({ examId, event }),
        headers: { 'Content-Type': 'application/json' }
      });
    }
  });

  return (
    <div>
      <button onClick={isRunning ? stop : start}>
        {isRunning ? 'Stop' : 'Start'} Monitoring
      </button>
      {violations.map((v, i) => (
        <div key={i} className="violation-alert">{v.message}</div>
      ))}
    </div>
  );
}
```

**Using the Context Provider** (no prop-drilling):
```jsx
import { ProctorProvider, useProctorContext } from 'proctor-ai-sdk/react';

function App() {
  return (
    <ProctorProvider config={{ apiUrl: "http://localhost:5001" }} autoStart>
      <ExamLayout />
    </ProctorProvider>
  );
}

function ViolationBanner() {
  const { violations } = useProctorContext();
  if (!violations.length) return null;
  return <div>⚠ {violations[0].message}</div>;
}
```

See the full example: [`examples/react-app/App.jsx`](../examples/react-app/App.jsx)

---

### Next.js

> [!IMPORTANT]
> The SDK uses browser APIs (`getUserMedia`, `document`) that don't exist on the server. Always use `dynamic` import with `{ ssr: false }`.

```javascript
// pages/exam.js
import dynamic from 'next/dynamic';

// Wrap your proctored component in dynamic import
const ProctoredExam = dynamic(
  () => import('../components/ProctoredExam'),
  { ssr: false }
);

export default function ExamPage({ examId }) {
  return <ProctoredExam examId={examId} />;
}

export async function getServerSideProps(ctx) {
  return { props: { examId: ctx.query.examId || 'demo' } };
}
```

```javascript
// components/ProctoredExam.jsx  (browser-only component)
import { useProctorSDK } from '../../sdk/react/useProctorSDK.js';

export default function ProctoredExam({ examId }) {
  const { isRunning, start, stop } = useProctorSDK({
    apiUrl: "http://localhost:5001",
    sessionId: examId,
  });
  // ...
}
```

See the full example: [`examples/nextjs-app/pages/exam.js`](../examples/nextjs-app/pages/exam.js)

---

### Vue.js

```javascript
// composables/useProctor.js
import { ref, onMounted, onUnmounted } from 'vue';

export function useProctor(config = {}) {
  const isRunning    = ref(false);
  const violations   = ref([]);
  const lastMessage  = ref('');
  let proctor = null;

  onMounted(async () => {
    // SDK must be loaded (add <script src="proctor-sdk.js"> in index.html)
    proctor = new window.ProctorModule({
      apiUrl: "http://localhost:5001",
      ...config,
    });

    proctor.on('violation', (event) => {
      violations.value.unshift(event);
      lastMessage.value = event.message;
    });

    proctor.on('status', (event) => {
      isRunning.value = event.type === 'started';
    });
  });

  onUnmounted(() => proctor?.stop());

  async function start() {
    await proctor.initialize();
    proctor.start();
  }

  function stop() { proctor?.stop(); }

  return { isRunning, violations, lastMessage, start, stop };
}
```

```vue
<!-- ExamView.vue -->
<template>
  <div>
    <button @click="isRunning ? stop() : start()">
      {{ isRunning ? 'Stop' : 'Start' }} Monitoring
    </button>
    <div v-for="v in violations" :key="v.timestamp" class="violation">
      {{ v.message }}
    </div>
  </div>
</template>

<script setup>
import { useProctor } from '@/composables/useProctor';
const { isRunning, violations, start, stop } = useProctor();
</script>
```

---

### Angular

```typescript
// proctor.service.ts
import { Injectable, OnDestroy } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

declare const window: any;

@Injectable({ providedIn: 'root' })
export class ProctorService implements OnDestroy {
  private proctor: any = null;

  isRunning$    = new BehaviorSubject<boolean>(false);
  violations$   = new BehaviorSubject<any[]>([]);
  lastMessage$  = new BehaviorSubject<string>('');

  async start(config: any = {}): Promise<void> {
    this.proctor = new window.ProctorModule({
      apiUrl: 'http://localhost:5001',
      ...config,
    });

    this.proctor.on('violation', (event: any) => {
      this.violations$.next([event, ...this.violations$.value]);
      this.lastMessage$.next(event.message);
    });

    this.proctor.on('status', (event: any) => {
      this.isRunning$.next(event.type === 'started');
    });

    await this.proctor.initialize();
    this.proctor.start();
  }

  stop(): void { this.proctor?.stop(); }
  pause(): void { this.proctor?.pause(); }
  resume(): void { this.proctor?.resume(); }

  ngOnDestroy(): void { this.stop(); }
}
```

```typescript
// exam.component.ts
import { Component } from '@angular/core';
import { ProctorService } from './proctor.service';

@Component({
  selector: 'app-exam',
  template: `
    <button (click)="proctor.isRunning$.value ? proctor.stop() : proctor.start()">
      {{ (proctor.isRunning$ | async) ? 'Stop' : 'Start' }} Monitoring
    </button>
    <div *ngFor="let v of proctor.violations$ | async">{{ v.message }}</div>
  `
})
export class ExamComponent {
  constructor(public proctor: ProctorService) {}
}
```

---

### Express.js (server-side)

If you want to embed the ProctorAI detection route into your existing Express backend:

```javascript
// your-app/server.js
const express = require('express');
const axios   = require('axios');
const multer  = require('multer');
const app     = express();

app.use(express.json({ limit: '10mb' }));

const upload = multer({ storage: multer.memoryStorage() });

// Mount ProctorAI detection endpoint
app.post('/api/proctor/detect', upload.single('frame'), async (req, res) => {
  const base64Image = req.body.image ||
    (req.file ? req.file.buffer.toString('base64') : null);

  if (!base64Image) return res.status(400).json({ error: 'No image provided' });

  const aiResponse = await axios.post('http://localhost:8000/detect', {
    image: base64Image,
    sessionId: req.body.sessionId,
  });

  return res.json(aiResponse.data);
});
```

See the full example: [`examples/express-integration/server.js`](../examples/express-integration/server.js)

---

## Start All Services

The `start.sh` script in the project root launches all three services automatically:

```bash
chmod +x start.sh
./start.sh
```

Or manually in three terminals:

```bash
# Terminal 1 — Python AI
cd python-ai && venv/bin/uvicorn main:app --port 8000 --reload

# Terminal 2 — Node.js Backend
cd node-backend && npm start

# Terminal 3 — Your App
cd your-app && npm run dev
```
