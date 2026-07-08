// =====================================================
// WebcamFeed.jsx
// =====================================================
// SIMPLE design: capture one frame every 3 seconds,
// POST it to the Node backend, show the result.
//
// All gaze / head-pose detection is done in Python
// (MediaPipe FaceMesh + YOLO running server-side).
// No JS gaze math here at all.
// =====================================================

import React, { useRef, useState, useEffect, useCallback } from 'react';

const CAPTURE_INTERVAL_MS = 3000;
// ---------------------------------------------------------
// API_URL: where we send each webcam frame for AI analysis.
//
// Node.js backend (port 5001) is the "middle-man":
//   React -> Node.js (/detect) -> Python AI (/detect on 8000)
//
// Using the simple /detect alias added to server.js.
// ---------------------------------------------------------
const API_URL    = 'http://localhost:5001/api/proctor/detect';
const SESSION_ID = 'session-' + Date.now();


// -- Status config -----------------------------------------
const STATUS_INFO = {
  SAFE:       { color: 'var(--safe)',    bg: 'safe' },
  SUSPICIOUS: { color: 'var(--warning)', bg: 'warning' },
  CHEATING:   { color: 'var(--danger)',  bg: 'cheating' },
};

const DIRECTION_LABEL = {
  straight: 'Straight',
  left:     'Left',
  right:    'Right',
  up:       'Up',
  down:     'Down',
};

// -- WebcamFeed Component -----------------------------------
function WebcamFeed({ onResult }) {
  const videoRef     = useRef(null);
  const canvasRef    = useRef(null);
  const streamRef    = useRef(null);
  const intervalRef  = useRef(null);
  const isSendingRef = useRef(false);

  const [isMonitoring, setIsMonitoring] = useState(false);
  const [isSending,    setIsSending]    = useState(false);
  const [frameCount,   setFrameCount]   = useState(0);
  const [error,        setError]        = useState('');
  const [lastResult,   setLastResult]   = useState(null);


  // -- Capture one frame and POST to backend -----------------
  //
  // HOW IT WORKS (step by step):
  //   1. Draw the current video frame onto a hidden <canvas>.
  //   2. Convert the canvas to a Blob (binary image data).
  //   3. Wrap the Blob in a FormData object (like an HTML file upload).
  //   4. Use fetch() to POST the FormData to the Node.js backend.
  //   5. Read the JSON response and update state.
  //
  const captureAndSend = useCallback(async () => {
    if (isSendingRef.current) return;   // skip if previous call still running

    const video  = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !video.srcObject || video.readyState < 2) return;

    try {
      isSendingRef.current = true;
      setIsSending(true);

      // -- Step 1: Draw current video frame onto hidden canvas --
      canvas.width  = video.videoWidth  || 640;
      canvas.height = video.videoHeight || 480;
      canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);

      // -- Step 2: Convert canvas to a Blob (binary image) ------
      // canvas.toBlob() is async -- we wrap it in a Promise.
      // 'image/jpeg' is the format; 0.85 is quality (85%).
      const blob = await new Promise((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', 0.85)
      );

      // -- Step 3: Build FormData --------------------------------
      // FormData is like an HTML <form> with file input.
      // The Node.js backend's multer middleware expects the image
      // in a field called "frame".
      const formData = new FormData();
      formData.append('frame', blob, 'frame.jpg');   // field name must match multer config
      formData.append('sessionId', SESSION_ID);       // optional session tracking

      // -- Step 4: Send to backend using fetch() ----------------
      // NOTE: Do NOT set Content-Type header manually when using FormData.
      // The browser sets it automatically with the correct boundary string.
      const res = await fetch(API_URL, {
        method: 'POST',
        body:   formData,
        // No 'Content-Type' header -- browser handles it for FormData
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      // -- Step 5: Read the JSON response -----------------------
      const data = await res.json();
      console.log('[WebcamFeed] result:', data);

      // -- Step 6: Update React state ---------------------------
      setLastResult(data);
      setFrameCount(c => c + 1);
      onResult(data);   // bubble result up to App.jsx

    } catch (err) {
      console.error('[WebcamFeed] error:', err.message);
      // Pass a safe fallback to parent so the UI still updates
      onResult({ cheating: false, status: 'SAFE', message: 'Error: ' + err.message, objects: [] });
    } finally {
      isSendingRef.current = false;
      setIsSending(false);
    }
  }, [onResult]);




  // -- Start monitoring --------------------------------------
  async function startMonitoring() {
    setError('');
    setFrameCount(0);
    setLastResult(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480 },
        audio: false,
      });
      streamRef.current = stream;
      setIsMonitoring(true);
    } catch (err) {
      setError(
        err.name === 'NotAllowedError' ? 'Camera permission denied.' :
        err.name === 'NotFoundError'   ? 'No camera found on this device.' :
        'Camera error: ' + err.message
      );
    }
  }


  // -- Attach stream to <video> and start interval -----------
  //
  // IMPORTANT: This effect depends on [isMonitoring, captureAndSend].
  // captureAndSend is now stable (App.jsx uses useCallback), but we
  // still guard against accidental double-runs by checking srcObject.
  //
  useEffect(() => {
    if (!isMonitoring) return;
    const video  = videoRef.current;
    const stream = streamRef.current;
    if (!video || !stream) return;

    // -- GUARD: only attach the stream once ------------------
    // If video.srcObject already points to this stream, DO NOT reassign.
    // Re-assigning the same srcObject can cause some browsers to fire
    // 'loadeddata' again -> new interval created -> blank frame captured
    // -> "No face detected" false positive.
    if (video.srcObject !== stream) {
      video.srcObject = stream;

      function onReady() {
        console.log('[WebcamFeed] Video ready:', video.videoWidth, 'x', video.videoHeight);
        if (intervalRef.current) clearInterval(intervalRef.current);
        // First capture immediately, then every 3 s
        captureAndSend();
        intervalRef.current = setInterval(captureAndSend, CAPTURE_INTERVAL_MS);
      }

      video.addEventListener('loadeddata', onReady);
      // Cleanup removes the listener so it's not duplicated
      return () => video.removeEventListener('loadeddata', onReady);
    }

    // Stream already attached -- update the interval's captureAndSend
    // reference so future captures use the latest closure version.
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = setInterval(captureAndSend, CAPTURE_INTERVAL_MS);
    }
  }, [isMonitoring, captureAndSend]);



  // -- Stop monitoring ----------------------------------------
  function stopMonitoring() {
    if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null; }
    if (streamRef.current)   { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null; }
    if (videoRef.current)    { videoRef.current.srcObject = null; }
    isSendingRef.current = false;
    setIsSending(false);
    setIsMonitoring(false);
    setLastResult(null);
    onResult(null);
  }


  // -- Cleanup on unmount ------------------------------------
  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (streamRef.current)   streamRef.current.getTracks().forEach(t => t.stop());
    };
  }, []);


  // -- Render -------------------------------------------------
  const statusKey = lastResult?.status || 'SAFE';
  const si        = STATUS_INFO[statusKey] || STATUS_INFO.SAFE;

  return (
    <div className="card">
      {/* Card header */}
      <div className="card-header">
        <span className="card-title">Live Camera Feed</span>
        {isMonitoring && (
          <span className={`status-badge ${si.bg}`}>
            <span className="live-dot" style={{ backgroundColor: si.color }} />
            {statusKey}
          </span>
        )}
      </div>

      {/* Error message */}
      {error && (
        <div style={{
          padding:         '10px 18px',
          fontSize:        '13px',
          color:           'var(--danger)',
          backgroundColor: 'var(--danger-bg)',
          borderBottom:    '1px solid var(--danger-border)',
        }}>
          {error}
        </div>
      )}

      {/* Video area */}
      <div className="webcam-box">
        {/* Live webcam video */}
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="webcam-video"
          style={{ display: isMonitoring ? 'block' : 'none' }}
        />

        {/* Placeholder when camera is off */}
        {!isMonitoring && (
          <div className="webcam-placeholder">
            <span className="webcam-placeholder-icon">
              {/* Camera icon SVG */}
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
                <circle cx="12" cy="13" r="4"/>
              </svg>
            </span>
            <span className="webcam-placeholder-text">
              Camera is off. Click Start Monitoring to begin.
            </span>
          </div>
        )}
      </div>

      {/* Hidden canvas for frame capture */}
      <canvas ref={canvasRef} style={{ display: 'none' }} />

      {/* Result panel -- shown while monitoring and result available */}
      {isMonitoring && lastResult && (
        <div className="result-panel">
          <div className="result-panel-row">
            <div className="result-panel-field">
              <span className="result-panel-label">Faces Detected</span>
              <span className="result-panel-value">{lastResult.face_count ?? '—'}</span>
            </div>
            <div className="result-panel-field">
              <span className="result-panel-label">Phone</span>
              <span className="result-panel-value"
                style={{ color: lastResult.phone_detected ? 'var(--danger)' : 'var(--text-primary)' }}>
                {lastResult.phone_detected ? 'Detected' : 'None'}
              </span>
            </div>
            <div className="result-panel-field">
              <span className="result-panel-label">Head Direction</span>
              <span className="result-panel-value">
                {DIRECTION_LABEL[lastResult.head_direction] ?? lastResult.head_direction ?? '—'}
              </span>
            </div>
            <div className="result-panel-field">
              <span className="result-panel-label">Eyes</span>
              <span className="result-panel-value">
                {lastResult.eyes_closed ? 'Closed' : 'Open'}
              </span>
            </div>
          </div>
          {lastResult.message && (
            <div style={{
              fontSize:        '12px',
              color:           'var(--text-muted)',
              fontStyle:       'italic',
              paddingTop:      '2px',
            }}>
              {lastResult.message}
            </div>
          )}
        </div>
      )}

      {/* Waiting indicator when no result yet */}
      {isMonitoring && !lastResult && (
        <div style={{
          padding:    '12px 18px',
          fontSize:   '12px',
          color:      'var(--text-muted)',
          fontStyle:  'italic',
          borderTop:  '1px solid var(--border-subtle)',
        }}>
          Waiting for first analysis...
        </div>
      )}

      {/* Controls */}
      <div className="webcam-controls">
        <button
          id="btn-start-monitoring"
          className="btn btn-start"
          onClick={startMonitoring}
          disabled={isMonitoring}
        >
          Start Monitoring
        </button>
        <button
          id="btn-stop-monitoring"
          className="btn btn-stop"
          onClick={stopMonitoring}
          disabled={!isMonitoring}
        >
          Stop
        </button>
      </div>

      {/* Status bar */}
      {isMonitoring && (
        <div className="webcam-info">
          <div className="webcam-info-item">
            <span className="live-dot" />
            Camera active
          </div>
          <div className="webcam-info-item">
            Frames sent: {frameCount}
          </div>
          <div className="webcam-info-item">
            {isSending ? 'Analyzing...' : 'Next in ~3s'}
          </div>
        </div>
      )}
    </div>
  );
}

export default WebcamFeed;
