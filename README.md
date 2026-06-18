# ProctorAI – Real-Time AI Cheating Detection System

An AI-powered online exam proctoring system using **YOLOv8**, **FastAPI**, **Node.js**, and **React**. Detects cheating in real-time via webcam analysis.

## 🏗️ Project Structure

```
CheatingDetectionUsingYolo/
├── model/              → Original best.pt (source)
├── python-ai/          → FastAPI + YOLOv8 detection service (Port 8000)
│   ├── app.py
│   ├── requirements.txt
│   ├── venv/           → Python virtual environment
│   └── model/best.pt   → Copy of your trained model
├── node-backend/       → Express.js backend (Port 5001)
│   ├── server.js
│   ├── .env
│   └── package.json
├── sdk/
│   └── proctor-sdk.js  → Reusable JavaScript SDK
├── frontend/           → React + Vite UI (Port 5173)
│   └── src/
│       ├── App.jsx
│       ├── hooks/useProctor.js
│       └── components/
│           ├── WebcamMonitor.jsx
│           ├── DetectionStatus.jsx
│           ├── AlertBanner.jsx
│           ├── ExamSimulator.jsx
│           └── ViolationsLog.jsx
└── screenshots/        → Auto-saved violation images
```

## 🚀 How to Start (3 terminals)

### Terminal 1 — Python AI Service
```bash
cd python-ai
venv/bin/uvicorn app:app --host 0.0.0.0 --port 8000 --reload
```

### Terminal 2 — Node.js Backend
```bash
cd node-backend
npm start
```

### Terminal 3 — React Frontend
```bash
cd frontend
npm run dev
```

Then open **http://localhost:5173** in your browser.

## 🔍 How It Works

```
React Frontend (Port 5173)
       ↓  webcam frame (base64, every 3s)
Node.js Backend (Port 5001)
       ↓  forwards frame
Python AI Service (Port 8000)
       ↓  YOLOv8 inference
       ↑  { cheating: true/false, detections: [...], message: "..." }
Node.js Backend  ← saves screenshot if cheating
       ↑  returns full result
React Frontend   ← shows alert, logs violation
```

## 🚨 Cheating Rules

| Detected Situation        | Result                         |
|---------------------------|--------------------------------|
| No person in frame        | `cheating: true` (face absent) |
| More than 1 person        | `cheating: true` (multiple)    |
| Mobile phone visible      | `cheating: true` (phone)       |
| Normal: 1 person, no phone| `cheating: false`              |

## 📱 SDK Integration

To add ProctorAI to **any** existing exam platform:

```html
<!-- 1. Include SDK -->
<script src="path/to/proctor-sdk.js"></script>

<!-- 2. Initialize -->
<script>
  ProctorAI.init({
    apiUrl: "http://localhost:5001",
    interval: 3000,
    renderPreview: true,
    onDetection: function(result) {
      if (result.cheating) {
        alert("Violation: " + result.message);
      }
    }
  });
</script>
```

## 📸 Screenshots

Violation screenshots are auto-saved to `screenshots/` with names like:
```
violation_1716382103456_phone_detected.jpg
violation_1716382110789_multiple_persons.jpg
```

## 🛠️ Tech Stack

| Layer        | Technology                    |
|--------------|-------------------------------|
| Frontend     | React, Vite, Vanilla CSS      |
| Backend      | Node.js, Express.js, Axios    |
| AI Service   | Python, FastAPI, YOLOv8       |
| Detection    | Ultralytics, OpenCV, PyTorch  |
| SDK          | Vanilla JavaScript            |
