/**
 * ==============================================================
 *  ViolationsLog Component
 *  File: src/components/ViolationsLog.jsx
 *
 *  Displays a scrollable timeline of all detected violations
 *  during the current exam session, with timestamps.
 * ==============================================================
 */

import React from 'react';
import './ViolationsLog.css';

const API_URL = 'http://localhost:5001';

/**
 * @param {object} props
 *  - violationLog    → array of violation objects
 *  - violationCount  → total count of violations
 */
function ViolationsLog({ violationLog, violationCount }) {

  // Determine label for violation type (no emoji)
  const violationIcon = (objects = []) => {
    const all = objects.join(' ').toLowerCase();
    if (all.includes('phone') || all.includes('mobile') || all.includes('cell')) return 'Phone';
    if (all.includes('person') && violationLog.length > 0) return 'Multiple persons';
    return 'Violation';
  };

  return (
    <div className="violations-card">
      {/* ── Header ──────────────────────────────────────── */}
      <div className="violations-header">
        <div className="violations-title-group">
          {/* Log icon SVG */}
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
            style={{ color: 'var(--text-muted)' }} aria-hidden="true">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
            <polyline points="14 2 14 8 20 8"/>
            <line x1="16" y1="13" x2="8" y2="13"/>
            <line x1="16" y1="17" x2="8" y2="17"/>
            <polyline points="10 9 9 9 8 9"/>
          </svg>
          <h2 className="violations-title">Violations Log</h2>
        </div>
        {violationCount > 0 && (
          <span className="violations-badge">{violationCount} total</span>
        )}
      </div>

      {/* ── Log List ─────────────────────────────────────── */}
      <div className="violations-body">
        {violationLog.length === 0 ? (
          <div className="violations-empty">
            {/* Shield check icon */}
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
              style={{ color: 'var(--text-muted)', opacity: 0.5 }} aria-hidden="true">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
              <polyline points="9 12 11 14 15 10"/>
            </svg>
            <p>No violations detected yet</p>
            <p className="violations-empty-sub">Violations will appear here in real-time</p>
          </div>
        ) : (
          <div className="violations-list">
            {violationLog.map((v, idx) => (
              <div
                key={v.id}
                className="violation-item"
                style={{ animationDelay: `${Math.min(idx, 5) * 50}ms` }}
              >
                {/* Timeline dot */}
                <div className="violation-timeline">
                  <div className="timeline-dot" />
                  {idx < violationLog.length - 1 && <div className="timeline-line" />}
                </div>

                {/* Content */}
                <div className="violation-content">
                  <div className="violation-top">
                    <span className="violation-emoji"></span>
                    <span className="violation-message">{v.message}</span>
                    <span className="violation-time">{v.timestamp}</span>
                  </div>

                  {/* Objects detected */}
                  {v.objects.length > 0 && (
                    <div className="violation-tags">
                      {v.objects.map((obj, i) => (
                        <span key={i} className="violation-tag">{obj}</span>
                      ))}
                    </div>
                  )}

                  {/* Screenshot link */}
                  {v.screenshot && (
                    <a
                      href={`${API_URL}/screenshots/${v.screenshot}`}
                      target="_blank"
                      rel="noreferrer"
                      className="violation-screenshot-link"
                    >
                      View screenshot &rarr;
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default ViolationsLog;
