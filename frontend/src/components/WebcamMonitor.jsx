/**
 * ==============================================================
 *  WebcamMonitor Component
 *  File: src/components/WebcamMonitor.jsx
 *
 *  Displays the live webcam feed with a scan-line overlay,
 *  status badge, and Start/Stop controls.
 * ==============================================================
 */

import React from 'react';
import './WebcamMonitor.css';

/**
 * @param {object} props
 *  - videoRef        → ref to attach to <video> element
 *  - canvasRef       → ref to hidden canvas for frame capture
 *  - isMonitoring    → boolean: is proctoring active?
 *  - isCheating      → boolean: was cheating detected?
 *  - onStart         → function: called when "Start Monitoring" clicked
 *  - onStop          → function: called when "Stop Monitoring" clicked
 *  - checksCount     → number of checks run so far
 */
function WebcamMonitor({ videoRef, canvasRef, isMonitoring, isCheating, onStart, onStop, checksCount }) {
  return (
    <div className="webcam-card">
      {/* ── Card Header ───────────────────────────────────── */}
      <div className="webcam-header">
        <div className="webcam-title-group">
          {/* Camera SVG icon */}
          <svg
            width="14" height="14" viewBox="0 0 24 24"
            fill="none" stroke="currentColor" strokeWidth="2"
            strokeLinecap="round" strokeLinejoin="round"
            aria-hidden="true"
            style={{ color: 'var(--text-muted)' }}
          >
            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
            <circle cx="12" cy="13" r="4"/>
          </svg>
          <h2 className="webcam-title">Live Camera Feed</h2>
        </div>
        {/* Status badge shown when monitoring is active */}
        {isMonitoring && (
          <div className={`webcam-badge ${isCheating ? 'badge-danger' : 'badge-safe'}`}>
            <span className="badge-dot" />
            {isCheating ? 'ALERT' : 'LIVE'}
          </div>
        )}
      </div>

      {/* ── Video Container ───────────────────────────────── */}
      <div className={`webcam-video-container ${isCheating ? 'video-danger' : ''}`}>
        {/* Hidden canvas used for frame capture — never visible */}
        <canvas ref={canvasRef} style={{ display: 'none' }} />

        {/* Live webcam video element */}
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="webcam-video"
        />

        {/* Scan-line overlay when monitoring */}
        {isMonitoring && (
          <div className="scan-overlay">
            <div className="scan-line" />
          </div>
        )}

        {/* Placeholder shown when camera is off */}
        {!isMonitoring && (
          <div className="webcam-placeholder">
            <svg
              width="32" height="32" viewBox="0 0 24 24"
              fill="none" stroke="currentColor" strokeWidth="1.5"
              strokeLinecap="round" strokeLinejoin="round"
              style={{ color: '#374151' }}
              aria-hidden="true"
            >
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
              <circle cx="12" cy="13" r="4"/>
            </svg>
            <p>Camera is off</p>
            <p className="placeholder-sub">Click "Start Monitoring" to begin</p>
          </div>
        )}

        {/* Danger vignette overlay when cheating detected */}
        {isCheating && <div className="danger-vignette" />}
      </div>

      {/* ── Stats Row ─────────────────────────────────────── */}
      {isMonitoring && (
        <div className="webcam-stats">
          <div className="stat-item">
            <span className="stat-label">Checks Run</span>
            <span className="stat-value">{checksCount}</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Interval</span>
            <span className="stat-value">3s</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Status</span>
            <span className={`stat-value ${isCheating ? 'text-danger' : 'text-safe'}`}>
              {isCheating ? 'Violation' : 'Normal'}
            </span>
          </div>
        </div>
      )}

      {/* ── Controls ──────────────────────────────────────── */}
      <div className="webcam-controls">
        {!isMonitoring ? (
          <button className="btn btn-start" onClick={onStart} id="btn-start-monitoring">
            <span>▶</span> Start Monitoring
          </button>
        ) : (
          <button className="btn btn-stop" onClick={onStop} id="btn-stop-monitoring">
            <span>■</span> Stop Monitoring
          </button>
        )}
      </div>
    </div>
  );
}

export default WebcamMonitor;
