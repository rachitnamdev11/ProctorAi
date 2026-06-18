/**
 * ==============================================================
 *  DetectionStatus Component
 *  File: src/components/DetectionStatus.jsx
 *
 *  Shows the current AI detection result including:
 *   - Safe / Cheating status indicator
 *   - The AI message describing what was found
 *   - A list of detected objects with confidence scores
 * ==============================================================
 */

import React from 'react';
import './DetectionStatus.css';

/**
 * @param {object} props
 *  - isCheating   → boolean: cheating detected?
 *  - detections   → array of {label, confidence, box}
 *  - message      → string: AI message
 *  - isMonitoring → boolean: is proctoring active?
 */
function DetectionStatus({ isCheating, detections, message, isMonitoring }) {

  // Label prefix for object type (text-based, no emoji)
  const labelIcon = (label) => {
    const l = label.toLowerCase();
    if (l.includes('person'))                                     return 'Person';
    if (l.includes('phone') || l.includes('mobile') || l.includes('cell')) return 'Phone';
    if (l.includes('laptop') || l.includes('computer'))           return 'Laptop';
    if (l.includes('book') || l.includes('paper'))                return 'Book';
    return label.charAt(0).toUpperCase() + label.slice(1);
  };

  // Confidence percentage color
  const confidenceColor = (conf) => {
    if (conf >= 0.8) return '#ef4444'; // high — red
    if (conf >= 0.5) return '#f59e0b'; // medium — amber
    return '#22c55e';                  // low — green
  };

  return (
    <div className="status-card">
      {/* -- Header ---------------------------------------------- */}
      <div className="status-header">
        <h2 className="status-title">AI Detection Status</h2>
      </div>

      {/* -- Main Status Indicator ----------------------------- */}
      <div className={`status-indicator ${!isMonitoring ? 'status-idle-state' : isCheating ? 'status-danger-state' : 'status-safe-state'}`}>
        <div className={`status-pill ${!isMonitoring ? 'idle' : isCheating ? 'danger' : 'safe'}`}>
          {!isMonitoring ? 'Idle' : isCheating ? 'Violation Detected' : 'All Clear'}
        </div>
        <div className="status-message-text">{message}</div>
      </div>

      {/* ── Detected Objects List ─────────────────────── */}
      <div className="detections-section">
        <div className="detections-header">
          <span className="detections-title">Detected Objects</span>
          <span className="detections-count">
            {detections.length} found
          </span>
        </div>

        {detections.length === 0 ? (
          <div className="detections-empty">
            {isMonitoring ? 'Frame is clean — nothing suspicious detected' : 'Start monitoring to see detections'}
          </div>
        ) : (
          <div className="detections-list">
            {detections.map((det, idx) => (
              <div key={idx} className="detection-item" style={{ animationDelay: `${idx * 60}ms` }}>
                {/* Left: label */}
                <div className="detection-left">
                  <span className="detection-label">{det.label}</span>
                </div>

                {/* Right: confidence bar */}
                <div className="detection-right">
                  <div className="confidence-bar-wrap">
                    <div
                      className="confidence-bar-fill"
                      style={{
                        width: `${Math.round(det.confidence * 100)}%`,
                        backgroundColor: confidenceColor(det.confidence),
                      }}
                    />
                  </div>
                  <span
                    className="confidence-pct"
                    style={{ color: confidenceColor(det.confidence) }}
                  >
                    {Math.round(det.confidence * 100)}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default DetectionStatus;
