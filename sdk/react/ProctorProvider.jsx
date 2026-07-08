/**
 * ==============================================================
 *  ProctorAI SDK — React Context Provider
 *  File: sdk/react/ProctorProvider.jsx
 *
 *  Wraps any component tree with proctoring state accessible
 *  via useProctorContext() — no prop-drilling needed.
 *
 *  Usage:
 *    import { ProctorProvider, useProctorContext } from 'proctor-ai-sdk/react';
 *
 *    // Wrap your exam layout:
 *    <ProctorProvider config={{ apiUrl: "http://localhost:5001", sessionId: examId }}>
 *      <ExamLayout />
 *    </ProctorProvider>
 *
 *    // Anywhere deep in the tree:
 *    function ViolationBanner() {
 *      const { violations, isRunning } = useProctorContext();
 *      if (!violations.length) return null;
 *      return <div>⚠ {violations[0].message}</div>;
 *    }
 * ==============================================================
 */

import React, {
  createContext,
  useContext,
  useMemo,
  useCallback,
  useState,
} from "react";
import { useProctorSDK } from "./useProctorSDK.js";

// ── Context ───────────────────────────────────────────────────
const ProctorContext = createContext(null);


// ── Provider ──────────────────────────────────────────────────
/**
 * ProctorProvider
 *
 * @param {object}   props
 * @param {object}   props.config        ProctorModule config
 * @param {boolean}  [props.autoStart]   Auto-start on mount (default: false)
 * @param {Function} [props.onViolation] Global violation callback
 * @param {Function} [props.onWarning]   Global warning callback
 * @param {Function} [props.onError]     Global error callback
 * @param {ReactNode} props.children
 */
export function ProctorProvider({
  config = {},
  autoStart = false,
  onViolation,
  onWarning,
  onError,
  children,
}) {
  const sdk = useProctorSDK({
    ...config,
    autoStart,
    onViolation,
    onWarning,
    onError,
  });

  // Memoize context value to avoid unnecessary re-renders
  const contextValue = useMemo(() => sdk, [
    sdk.isRunning,
    sdk.isPaused,
    sdk.isInitialized,
    sdk.violations,
    sdk.warnings,
    sdk.lastEvent,
    sdk.statusEvent,
    sdk.error,
    sdk.violationCount,
    sdk.sessionId,
    // Functions are stable refs from useCallback — intentionally omitted
  ]);

  return (
    <ProctorContext.Provider value={contextValue}>
      {children}
    </ProctorContext.Provider>
  );
}


// ── Consumer Hook ─────────────────────────────────────────────
/**
 * useProctorContext()
 *
 * Access proctoring state anywhere inside a <ProctorProvider>.
 *
 * @returns {ReturnType<typeof useProctorSDK>}
 * @throws if called outside a ProctorProvider
 */
export function useProctorContext() {
  const ctx = useContext(ProctorContext);
  if (!ctx) {
    throw new Error(
      "[ProctorAI] useProctorContext() must be called inside a <ProctorProvider>."
    );
  }
  return ctx;
}


// ── ViolationBadge (optional convenience component) ──────────
/**
 * Displays a count badge of violations.
 * Only renders when violationCount > 0.
 */
export function ViolationBadge({ style = {} }) {
  const { violationCount } = useProctorContext();
  if (violationCount === 0) return null;
  return (
    <span
      style={{
        display:         "inline-flex",
        alignItems:      "center",
        justifyContent:  "center",
        minWidth:        20,
        height:          20,
        padding:         "0 6px",
        borderRadius:    10,
        background:      "#ef4444",
        color:           "#fff",
        fontSize:        11,
        fontWeight:      700,
        letterSpacing:   0.2,
        ...style,
      }}
      aria-label={`${violationCount} proctoring violation${violationCount !== 1 ? "s" : ""}`}
    >
      {violationCount}
    </span>
  );
}


// ── ProctorControls (optional convenience component) ─────────
/**
 * Start / Stop / Pause / Resume buttons bound to the context.
 */
export function ProctorControls({ className = "" }) {
  const { isRunning, isPaused, start, stop, pause, resume, error } =
    useProctorContext();

  return (
    <div className={`proctor-controls ${className}`} style={{ display: "flex", gap: 8 }}>
      {!isRunning ? (
        <button
          onClick={start}
          style={BTN_STYLE("#22c55e")}
          id="proctor-btn-start"
        >
          ▶ Start Monitoring
        </button>
      ) : (
        <>
          {!isPaused ? (
            <button onClick={pause} style={BTN_STYLE("#f59e0b")} id="proctor-btn-pause">
              ⏸ Pause
            </button>
          ) : (
            <button onClick={resume} style={BTN_STYLE("#3b82f6")} id="proctor-btn-resume">
              ▶ Resume
            </button>
          )}
          <button onClick={stop} style={BTN_STYLE("#ef4444")} id="proctor-btn-stop">
            ⏹ Stop
          </button>
        </>
      )}
      {error && (
        <span style={{ color: "#ef4444", fontSize: 12, alignSelf: "center" }}>
          {error}
        </span>
      )}
    </div>
  );
}

function BTN_STYLE(bg) {
  return {
    padding:       "6px 14px",
    borderRadius:  8,
    border:        "none",
    background:    bg,
    color:         "#fff",
    fontWeight:    600,
    fontSize:      13,
    cursor:        "pointer",
  };
}


export default ProctorProvider;
