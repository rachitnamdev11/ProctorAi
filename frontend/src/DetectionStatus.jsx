// =====================================================
// DetectionStatus.jsx - Detection Result Component
// =====================================================
// This component displays the result from the AI model.
// It receives the detection data from App.jsx as props.
//
// Props received from App.jsx:
//   result - the detection result object, for example:
//     {
//       cheating: true,
//       message: "Phone detected in frame",
//       objects: [                         <- field is 'objects' (not 'detections')
//         { label: "cell phone", confidence: 0.92 },
//         { label: "person",     confidence: 0.87 }
//       ]
//     }
//   isMonitoring - boolean: is the camera currently on?
// =====================================================

import React from 'react';

// -- DetectionStatus Component ------------------------------
function DetectionStatus({ result, isMonitoring }) {

  // -- Helper: Format Confidence ---------------------------
  // Converts a decimal like 0.923 -> "92%"
  function formatConfidence(conf) {
    return Math.round(conf * 100) + '%';
  }

  // -- Helper: Determine Status Info -----------------------
  // Returns an object with badge text and CSS class
  // based on the current state.
  function getStatusInfo() {
    if (!isMonitoring) {
      // Camera hasn't been started yet
      return { label: 'Not Started', cls: 'idle' };
    }
    if (!result) {
      // Camera is on but no result yet (waiting for first frame)
      return { label: 'Waiting...', cls: 'idle' };
    }
    if (result.cheating) {
      // Cheating was detected!
      return { label: 'Violation Detected', cls: 'cheating' };
    }
    // No cheating - all clear
    return { label: 'All Clear', cls: 'safe' };
  }

  // Get the status info for the current state
  const status = getStatusInfo();

  // -- Render -----------------------------------------------
  return (
    <div className="card">
      {/* Card header */}
      <div className="card-header">
        <span className="card-title">AI Detection Status</span>
      </div>

      {/* Status indicator block */}
      <div className="status-indicator-block">
        {/* Status badge pill */}
        <span className={`status-badge ${status.cls}`}>
          {status.label}
        </span>

        {/* AI message */}
        {result && result.message && (
          <div className={`status-message${result.cheating ? ' danger-message' : ''}`}>
            {result.message}
          </div>
        )}
      </div>

      {/* Detected Objects */}
      <div className="detections-section">
        <p className="detections-heading">Detected Objects</p>

        {/*
          main.py (detect.py) returns objects as:
            objects: [{ label: 'face', confidence: 0.92, box: [...] }, ...]

          Older app.py returned objects as plain strings:
            objects: ['face', 'phone']

          We normalise both formats into: [{ label: string, confidence: number|null }]
        */}
        {(() => {
          // -- Normalise the objects array --------------------
          // Each element can be EITHER a plain string OR an object with a
          // .label property. We check with typeof and handle both cases.
          const rawObjects = (result && result.objects) ? result.objects : [];

          const items = rawObjects.map((item) => {
            if (typeof item === 'string') {
              // Old app.py format: plain string -> wrap it
              return { label: item, confidence: null };
            }
            // New main.py format: already { label, confidence, box }
            return { label: item.label || '?', confidence: item.confidence ?? null };
          });

          return items.length > 0 ? (
            <ul className="detections-list">
              {items.map((item, index) => (
                <li key={index} className="detection-item">
                  <span className="detection-item-label">
                    {item.label.charAt(0).toUpperCase() + item.label.slice(1)}
                  </span>
                  {item.confidence !== null && (
                    <span className="confidence-badge">
                      {formatConfidence(item.confidence)}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <div className="no-detections">
              {isMonitoring && result
                ? 'No objects detected in frame'
                : 'Start monitoring to see detections.'}
            </div>
          );
        })()}
      </div>
    </div>
  );
}

export default DetectionStatus;
