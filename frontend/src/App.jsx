// =====================================================
// App.jsx - Root Application Component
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
//   WebcamFeed -> sends frame -> backend -> gets result
//   WebcamFeed -> calls onResult(data)
//   App.jsx    -> stores data in state
//   App.jsx    -> passes data to DetectionStatus as prop
// =====================================================

import React, { useState, useCallback } from 'react';
// useCallback keeps handleResult's reference STABLE across re-renders.
// Without this, every setResult() call causes handleResult to be
// recreated -> WebcamFeed's captureAndSend invalidated -> effect re-runs
// -> video.srcObject reset -> blank frame captured -> infinite loop.

// Import our two components
import WebcamFeed from './WebcamFeed.jsx';
import DetectionStatus from './DetectionStatus.jsx';

// Import the stylesheet
import './App.css';


// -- App Component ----------------------------------------
function App() {

  // -- State -----------------------------------------------
  // result: the last detection result from the backend.
  // Starts as null (nothing detected yet).
  // When WebcamFeed gets a response, it calls onResult(data),
  // which updates this state, causing a re-render.
  const [result, setResult] = useState(null);

  // isMonitoring: tracks whether the camera is running.
  // This is needed by DetectionStatus to show correct messages.
  const [isMonitoring, setIsMonitoring] = useState(false);


  // -- Handle Result from WebcamFeed -----------------------
  // This function is passed to WebcamFeed as the "onResult" prop.
  // Every time the backend returns a detection result,
  // WebcamFeed calls this function with the data.
  //
  // WHY useCallback?
  // Without it: setResult(data) -> App re-renders -> handleResult gets
  // a NEW function reference -> onResult prop changes -> captureAndSend
  // useCallback re-runs -> the stream-attach useEffect re-runs ->
  // video.srcObject is reset -> loadeddata fires -> blank frame sent ->
  // model sees no face -> infinite "cheating" loop!
  //
  // useCallback with [] means: create this function ONCE and reuse the
  // same reference forever. setState functions (setResult, setIsMonitoring)
  // are guaranteed stable by React, so [] dependencies is safe.
  const handleResult = useCallback((data) => {
    if (data === null) {
      // null means monitoring stopped -- clear the result
      setResult(null);
      setIsMonitoring(false);
    } else {
      // Store the latest detection result
      setResult(data);
      setIsMonitoring(true); // Camera must be running if we got data
    }
  }, []); // <- empty array = stable reference, never recreated


  // -- Render ----------------------------------------------
  return (
    <div>

      {/* -- Top Navigation Bar -------------------------------- */}
      <header className="app-header">
        <div className="app-header-left">
          {/* Brand logo mark */}
          <div className="app-logo-mark" aria-hidden="true">
            <svg viewBox="0 0 16 16">
              <circle cx="8" cy="6" r="3" />
              <path d="M2 13c0-3.314 2.686-6 6-6s6 2.686 6 6" />
            </svg>
          </div>
          <div>
            <div className="app-title">ProctorAI</div>
            <div className="app-subtitle">Exam Proctoring System</div>
          </div>
        </div>

        <div className="app-header-right">
          <div className="system-status-pill">
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                backgroundColor: isMonitoring ? 'var(--safe)' : 'var(--text-muted)',
                display: 'inline-block',
                flexShrink: 0,
              }}
            />
            {isMonitoring ? 'Monitoring Active' : 'Standby'}
          </div>
        </div>
      </header>

      {/* -- Page content -------------------------------------- */}
      <div className="app-container">

        {/* -- Violation Alert Banner -------------------------- */}
        {/* Only shown when result says cheating = true */}
        {result && result.cheating && (
          <div className="alert-banner full-width" role="alert" aria-live="assertive">
            <div className="alert-icon-wrap">
              {/* Warning triangle SVG */}
              <svg
                className="alert-icon-svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 5zm0 9a1 1 0 100-2 1 1 0 000 2z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
            <div className="alert-content">
              <span className="alert-title">Integrity Violation Detected</span>
              <span className="alert-text">{result.message}</span>
            </div>
            <span className="alert-notice">Screenshot saved</span>
          </div>
        )}

        {/* -- Two-column grid --------------------------------- */}
        <div className="app-content">

          {/* -- Webcam Feed Component ------------------------- */}
          {/*
            We pass handleResult as the onResult prop.
            WebcamFeed will call this function every time
            it gets a detection result from the backend.
          */}
          <WebcamFeed
            onResult={handleResult}
          />

          {/* -- Detection Status Component -------------------- */}
          {/*
            We pass:
            - result: the current detection result (or null)
            - isMonitoring: whether the camera is running
            DetectionStatus is a "dumb" component -- it just
            displays whatever data we give it.
          */}
          <DetectionStatus
            result={result}
            isMonitoring={isMonitoring}
          />

        </div>

        {/* -- Footer ------------------------------------------ */}
        <footer className="app-footer">
          ProctorAI &middot; YOLOv8 + MediaPipe &middot;
          Python AI: port 8000 &middot; Node.js: port 5001 &middot; Frontend: port 5173
        </footer>

      </div>
    </div>
  );
}

export default App;
