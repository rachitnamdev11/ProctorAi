// =====================================================
// App.js - Root Application Component
// =====================================================
// This is the main file that ties everything together.
//
// What this file does:
// 1. Imports and renders WebcamFeed and DetectionStatus
// 2. Holds the "result" state (what the AI detected)
// 3. Passes the result down to DetectionStatus to display
// 4. Shows an alert banner if cheating is detected
//
// Data flow:
//   WebcamFeed → sends frame → backend → gets result
//   WebcamFeed → calls onResult(data)
//   App.js     → stores data in state
//   App.js     → passes data to DetectionStatus as prop
// =====================================================

import React, { useState } from 'react';

// Import our two components
import WebcamFeed from './WebcamFeed';
import DetectionStatus from './DetectionStatus';

// Import the stylesheet
import './App.css';


// ── App Component ────────────────────────────────────
function App() {

  // ── State ─────────────────────────────────────────
  // result: the last detection result from the backend.
  // Starts as null (nothing detected yet).
  // When WebcamFeed gets a response, it calls onResult(data),
  // which updates this state, causing a re-render.
  const [result, setResult] = useState(null);

  // isMonitoring: tracks whether the camera is running.
  // This is needed by DetectionStatus to show correct messages.
  const [isMonitoring, setIsMonitoring] = useState(false);


  // ── Handle Result from WebcamFeed ─────────────────
  // This function is passed to WebcamFeed as the "onResult" prop.
  // Every time the backend returns a detection result,
  // WebcamFeed calls this function with the data.
  function handleResult(data) {
    if (data === null) {
      // null means monitoring stopped — clear the result
      setResult(null);
      setIsMonitoring(false);
    } else {
      // Store the latest detection result
      setResult(data);
      setIsMonitoring(true); // Camera must be running if we got data
    }
  }


  // ── Render ────────────────────────────────────────
  return (
    // Outer wrapper — provides max-width and centering
    <div className="app-container">

      {/* ── Header ──────────────────────────────────── */}
      <header className="app-header">
        <h1 className="app-title"> ProctorAI</h1>
        <p className="app-subtitle">
          Real-Time AI Cheating Detection System
        </p>
      </header>

      {/* ── Cheating Alert Banner ────────────────────── */}
      {/* Only shown when result says cheating = true */}
      {result && result.cheating && (
        <div className="alert-banner" role="alert">
          <span className="alert-icon"></span>
          <span className="alert-text">
            Cheating Detected! — {result.message}
          </span>
        </div>
      )}

      {/* ── WebcamFeed Component ─────────────────────── */}
      {/*
        We pass handleResult as the onResult prop.
        WebcamFeed will call this function every time
        it gets a detection result from the backend.

        We also pass setIsMonitoring so WebcamFeed
        can tell App.js when monitoring starts/stops.
      */}
      <WebcamFeed
        onResult={handleResult}
      />

      {/* ── DetectionStatus Component ────────────────── */}
      {/*
        We pass:
        - result: the current detection result (or null)
        - isMonitoring: whether the camera is running
        DetectionStatus is a "dumb" component — it just
        displays whatever data we give it.
      */}
      <DetectionStatus
        result={result}
        isMonitoring={isMonitoring}
      />

      {/* ── Footer ──────────────────────────────────── */}
      <footer className="app-footer">
        ProctorAI · React + FastAPI + YOLOv8 ·{' '}
        Python AI: port 8000 · Node.js: port 5001 · Frontend: port 5173
      </footer>

    </div>
  );
}

export default App;
