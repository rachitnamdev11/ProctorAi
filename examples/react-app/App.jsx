/**
 * ==============================================================
 *  ProctorAI SDK — React App Integration Example
 *  File: examples/react-app/App.jsx
 *
 *  Demonstrates useProctorSDK hook in a minimal React application.
 *  This shows how any React/Vite/CRA app can integrate proctoring.
 *
 *  How to run this example:
 *    cd examples/react-app
 *    npm install
 *    npm run dev
 * ==============================================================
 */

import React, { useEffect } from "react";
import { useProctorSDK } from "../../sdk/react/useProctorSDK.js";

// ── Styles (inline for self-containment) ──────────────────────
const STYLES = {
  root: {
    fontFamily: "'Inter', -apple-system, sans-serif",
    background: "#0a0a12",
    color: "#e2e8f0",
    minHeight: "100vh",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    padding: "40px 20px",
  },
  h1: {
    fontSize: 28,
    fontWeight: 800,
    background: "linear-gradient(135deg, #a78bfa, #60a5fa)",
    WebkitBackgroundClip: "text",
    WebkitTextFillColor: "transparent",
    marginBottom: 6,
  },
  subtitle: { color: "rgba(255,255,255,0.4)", fontSize: 14, marginBottom: 40 },
  card: {
    background: "rgba(255,255,255,0.04)",
    border: "1px solid rgba(255,255,255,0.08)",
    borderRadius: 16,
    padding: "28px 32px",
    width: "100%",
    maxWidth: 600,
    marginBottom: 16,
  },
  row: { display: "flex", alignItems: "center", gap: 10, marginBottom: 8 },
  btn: (color) => ({
    padding: "9px 18px",
    borderRadius: 10,
    border: "none",
    background: color,
    color: "#fff",
    fontWeight: 600,
    fontSize: 13,
    cursor: "pointer",
    marginRight: 8,
    marginTop: 12,
  }),
  violation: {
    background: "rgba(239,68,68,0.08)",
    border: "1px solid rgba(239,68,68,0.2)",
    borderRadius: 8,
    padding: "10px 12px",
    marginBottom: 8,
    fontSize: 12,
  },
};


// ── Main Component ────────────────────────────────────────────
export default function App() {
  const {
    isRunning,
    isPaused,
    isInitialized,
    violations,
    warnings,
    lastEvent,
    statusEvent,
    error,
    violationCount,
    sessionId,
    start,
    stop,
    pause,
    resume,
  } = useProctorSDK({
    // ── SDK Configuration ──────────────────────────────────
    apiUrl:           "http://localhost:5001",
    captureInterval:  3000,
    imageQuality:     0.75,
    renderPreview:    true,
    previewPosition:  "bottom-right",
    monitorTabSwitch: true,

    // ── Event callbacks (also available as hook return values) ─
    onViolation: (event) => {
      console.warn("[App] Violation:", event.message);
      // In production: send to your backend, LMS, or analytics
    },
    onWarning: (event) => {
      console.info("[App] Warning:", event.message);
    },
    onError: (event) => {
      console.error("[App] Error:", event.message);
    },
  });

  const currentStatus = statusEvent?.status || (isRunning ? "MONITORING" : "IDLE");
  const dotColor = {
    CHEATING:   "#ef4444",
    SUSPICIOUS: "#f59e0b",
    SAFE:       "#22c55e",
    MONITORING: "#22c55e",
    IDLE:       "#4b5563",
  }[currentStatus] || "#4b5563";

  return (
    <div style={STYLES.root}>
      <h1 style={STYLES.h1}>ProctorAI SDK</h1>
      <p style={STYLES.subtitle}>React Integration Example</p>

      {/* ── Status Card ───────────────────────────────── */}
      <div style={STYLES.card}>
        <div style={{ fontSize: 13, fontWeight: 600, color: "rgba(255,255,255,0.4)", marginBottom: 12 }}>
          MONITORING STATUS
        </div>
        <div style={STYLES.row}>
          <span style={{
            width: 10, height: 10, borderRadius: "50%",
            background: dotColor, flexShrink: 0,
            boxShadow: isRunning ? `0 0 8px ${dotColor}` : "none",
          }} />
          <span style={{ fontWeight: 700, fontSize: 16 }}>
            {!isRunning ? "Idle" : isPaused ? "Paused" : currentStatus}
          </span>
          {violationCount > 0 && (
            <span style={{
              marginLeft: 8, background: "#ef4444", color: "#fff",
              borderRadius: 10, padding: "2px 8px", fontSize: 11, fontWeight: 700,
            }}>
              {violationCount} violation{violationCount !== 1 ? "s" : ""}
            </span>
          )}
        </div>

        <p style={{ fontSize: 13, color: "rgba(255,255,255,0.4)", marginBottom: 4 }}>
          {statusEvent?.message || lastEvent?.message || "Click Start to begin monitoring."}
        </p>

        {sessionId && (
          <p style={{ fontSize: 11, color: "rgba(255,255,255,0.2)", fontFamily: "monospace" }}>
            Session: {sessionId}
          </p>
        )}

        {error && (
          <p style={{ color: "#ef4444", fontSize: 12, marginTop: 8 }}>⚠ {error}</p>
        )}

        {/* Controls */}
        <div>
          {!isRunning ? (
            <button id="btn-start-react" style={STYLES.btn("#22c55e")} onClick={start}>
              ▶ Start Monitoring
            </button>
          ) : (
            <>
              {!isPaused ? (
                <button id="btn-pause-react" style={STYLES.btn("#f59e0b")} onClick={pause}>
                  ⏸ Pause
                </button>
              ) : (
                <button id="btn-resume-react" style={STYLES.btn("#3b82f6")} onClick={resume}>
                  ▶ Resume
                </button>
              )}
              <button id="btn-stop-react" style={STYLES.btn("#ef4444")} onClick={stop}>
                ⏹ Stop
              </button>
            </>
          )}
        </div>
      </div>

      {/* ── Violations Card ───────────────────────────── */}
      <div style={STYLES.card}>
        <div style={{ fontSize: 13, fontWeight: 600, color: "rgba(255,255,255,0.4)", marginBottom: 12 }}>
          VIOLATIONS ({violations.length})
        </div>
        {violations.length === 0 ? (
          <p style={{ fontSize: 13, color: "rgba(255,255,255,0.2)", textAlign: "center", padding: "16px 0" }}>
            No violations recorded yet.
          </p>
        ) : (
          violations.slice(0, 10).map((v, i) => (
            <div key={i} style={STYLES.violation}>
              <div style={{ color: "rgba(255,255,255,0.3)", fontSize: 11, marginBottom: 2 }}>
                {new Date(v.timestamp).toLocaleTimeString()} · {v.type}
              </div>
              <div style={{ color: "#fca5a5", fontWeight: 500 }}>{v.message}</div>
            </div>
          ))
        )}
      </div>

      {/* ── Warnings Card ─────────────────────────────── */}
      {warnings.length > 0 && (
        <div style={STYLES.card}>
          <div style={{ fontSize: 13, fontWeight: 600, color: "rgba(255,255,255,0.4)", marginBottom: 12 }}>
            WARNINGS ({warnings.length})
          </div>
          {warnings.slice(0, 5).map((w, i) => (
            <div key={i} style={{ ...STYLES.violation, background: "rgba(245,158,11,0.08)", borderColor: "rgba(245,158,11,0.2)" }}>
              <div style={{ color: "rgba(255,255,255,0.3)", fontSize: 11 }}>
                {new Date(w.timestamp).toLocaleTimeString()}
              </div>
              <div style={{ color: "#fde68a", fontWeight: 500 }}>{w.message}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
