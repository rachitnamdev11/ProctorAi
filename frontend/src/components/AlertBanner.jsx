/**
 * ==============================================================
 *  AlertBanner Component
 *  File: src/components/AlertBanner.jsx
 *
 *  A prominent full-width banner that appears at the top
 *  of the page when a cheating violation is detected.
 *  It auto-dismisses after a few seconds.
 * ==============================================================
 */

import React, { useEffect, useState } from 'react';
import './AlertBanner.css';

/**
 * @param {object} props
 *  - isCheating  → boolean: show the banner?
 *  - message     → string: the violation message from AI
 */
function AlertBanner({ isCheating, message }) {
  const [visible, setVisible] = useState(false);

  // Show banner whenever a new cheating event is detected
  useEffect(() => {
    if (isCheating) {
      setVisible(true);

      // Auto-hide after 5 seconds
      const timer = setTimeout(() => setVisible(false), 5000);
      return () => clearTimeout(timer);
    }
  }, [isCheating, message]); // Re-trigger when message changes (new violation)

  if (!visible) return null;

  return (
    <div className="alert-banner" role="alert" aria-live="assertive">
      {/* ── Left: Icon ──────────────────────────────────── */}
      <div className="alert-icon-wrap">
        {/* Warning triangle SVG */}
        <svg
          className="alert-icon"
          viewBox="0 0 20 20"
          fill="currentColor"
          aria-hidden="true"
          style={{ width: 16, height: 16, display: 'block', color: 'var(--danger)' }}
        >
          <path
            fillRule="evenodd"
            d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 5zm0 9a1 1 0 100-2 1 1 0 000 2z"
            clipRule="evenodd"
          />
        </svg>
      </div>

      {/* ── Center: Text ─────────────────────────────────── */}
      <div className="alert-content">
        <span className="alert-title">CHEATING DETECTED</span>
        <span className="alert-message">{message}</span>
      </div>

      {/* ── Right: Screenshot saved notice ───────────────── */}
      <div className="alert-notice">
        <span>Screenshot saved</span>
      </div>

      {/* ── Dismiss Button ───────────────────────────────── */}
      <button
        className="alert-dismiss"
        onClick={() => setVisible(false)}
        aria-label="Dismiss alert"
        id="btn-dismiss-alert"
      >
        &times;
      </button>
    </div>
  );
}

export default AlertBanner;
