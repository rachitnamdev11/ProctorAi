/**
 * ==============================================================
 *  ProctorAI SDK — React Hook Adapter
 *  File: sdk/react/useProctorSDK.js
 *
 *  A thin React adapter on top of ProctorModule.
 *  Works with React 16.8+, Next.js, Vite, and Create React App.
 *
 *  Usage:
 *    import { useProctorSDK } from 'proctor-ai-sdk/react';
 *
 *    function ExamPage({ examId }) {
 *      const {
 *        isRunning, isPaused, violations, lastEvent,
 *        start, stop, pause, resume, state
 *      } = useProctorSDK({
 *        apiUrl:    "http://localhost:5001",
 *        sessionId: examId,
 *        onViolation: (event) => reportToServer(event),
 *      });
 *
 *      return (
 *        <>
 *          <button onClick={start} disabled={isRunning}>Start Monitoring</button>
 *          <p>Violations: {violations.length}</p>
 *        </>
 *      );
 *    }
 * ==============================================================
 */

import { useState, useEffect, useRef, useCallback } from "react";

// Dynamic import of ProctorModule to support SSR (Next.js)
// The camera API only exists in browsers.
let ProctorModule = null;

async function getProctorModule() {
  if (ProctorModule) return ProctorModule;
  if (typeof window === "undefined") return null; // SSR guard

  // Try ESM import first, fall back to CJS require
  try {
    const mod = await import("../proctor-sdk.esm.js");
    ProctorModule = mod.ProctorModule || mod.default;
  } catch {
    try {
      ProctorModule = require("../proctor-sdk.js").ProctorModule;
    } catch {
      throw new Error("[ProctorAI] Could not load ProctorModule. Ensure proctor-ai-sdk is installed.");
    }
  }
  return ProctorModule;
}


/**
 * useProctorSDK(config)
 *
 * @param {object} config — ProctorModule configuration (see DEFAULT_CONFIG)
 * @param {Function} [config.onViolation]  — Called on each violation event
 * @param {Function} [config.onWarning]    — Called on each warning event
 * @param {Function} [config.onError]      — Called on each error event
 * @param {boolean}  [config.autoStart]    — Start monitoring automatically on mount (default: false)
 *
 * @returns {{
 *   isRunning:     boolean,
 *   isPaused:      boolean,
 *   isInitialized: boolean,
 *   violations:    Array,
 *   warnings:      Array,
 *   lastEvent:     object|null,
 *   statusEvent:   object|null,
 *   error:         string|null,
 *   violationCount: number,
 *   sessionId:     string|null,
 *   start:         () => Promise<void>,
 *   stop:          () => void,
 *   pause:         () => void,
 *   resume:        () => void,
 *   getState:      () => object,
 * }}
 */
export function useProctorSDK(config = {}) {
  const {
    onViolation,
    onWarning,
    onError,
    autoStart = false,
    ...sdkConfig
  } = config;

  // ── State ──────────────────────────────────────────────────
  const [isRunning,     setIsRunning]     = useState(false);
  const [isPaused,      setIsPaused]      = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const [violations,    setViolations]    = useState([]);
  const [warnings,      setWarnings]      = useState([]);
  const [lastEvent,     setLastEvent]     = useState(null);
  const [statusEvent,   setStatusEvent]   = useState(null);
  const [error,         setError]         = useState(null);
  const [violationCount, setViolationCount] = useState(0);
  const [sessionId,     setSessionId]     = useState(null);

  // ── Refs ───────────────────────────────────────────────────
  const proctorRef   = useRef(null);
  const configRef    = useRef(sdkConfig);

  // Keep configRef current (avoids stale closure in callbacks)
  useEffect(() => { configRef.current = sdkConfig; });

  // ── Initialize ProctorModule ───────────────────────────────
  const init = useCallback(async () => {
    if (typeof window === "undefined") return; // SSR guard

    const PM = await getProctorModule();
    if (!PM) return;

    // Destroy previous instance if any
    if (proctorRef.current) {
      proctorRef.current.stop();
      proctorRef.current.removeAllListeners();
    }

    const instance = new PM(configRef.current);
    proctorRef.current = instance;
    setSessionId(instance.getSessionId());

    // ── Bind events ─────────────────────────────────────────
    instance.on("violation", (event) => {
      setViolations((prev) => [event, ...prev].slice(0, 200)); // keep last 200
      setLastEvent(event);
      setViolationCount(instance.getViolationCount());
      if (typeof onViolation === "function") onViolation(event);
    });

    instance.on("warning", (event) => {
      setWarnings((prev) => [event, ...prev].slice(0, 200));
      if (typeof onWarning === "function") onWarning(event);
    });

    instance.on("status", (event) => {
      setStatusEvent(event);
      if (event.type === "started")     setIsRunning(true);
      if (event.type === "stopped")     { setIsRunning(false); setIsPaused(false); setIsInitialized(false); }
      if (event.type === "paused")      setIsPaused(true);
      if (event.type === "resumed")     setIsPaused(false);
      if (event.type === "initialized") setIsInitialized(true);
    });

    instance.on("error", (event) => {
      setError(event.message);
      if (typeof onError === "function") onError(event);
    });

    return instance;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Public: start ──────────────────────────────────────────
  const start = useCallback(async () => {
    setError(null);
    try {
      const instance = await init();
      if (!instance) return;
      await instance.initialize();
      instance.start();
    } catch (err) {
      setError(err.message);
    }
  }, [init]);

  // ── Public: stop ───────────────────────────────────────────
  const stop = useCallback(() => {
    if (proctorRef.current) {
      proctorRef.current.stop();
    }
    setIsRunning(false);
    setIsPaused(false);
    setIsInitialized(false);
  }, []);

  // ── Public: pause / resume ─────────────────────────────────
  const pause  = useCallback(() => proctorRef.current?.pause(),  []);
  const resume = useCallback(() => proctorRef.current?.resume(), []);

  // ── Public: getState ───────────────────────────────────────
  const getState = useCallback(() => {
    return proctorRef.current?.getState() ?? {
      isRunning: false, isPaused: false, isInitialized: false,
      violationCount: 0, sessionId: null,
    };
  }, []);

  // ── Auto-start ─────────────────────────────────────────────
  useEffect(() => {
    if (autoStart) start();
    return () => { proctorRef.current?.stop(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Cleanup on unmount ─────────────────────────────────────
  useEffect(() => {
    return () => {
      if (proctorRef.current) {
        proctorRef.current.stop();
        proctorRef.current.removeAllListeners();
        proctorRef.current = null;
      }
    };
  }, []);

  return {
    // State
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
    // Actions
    start,
    stop,
    pause,
    resume,
    getState,
  };
}

export default useProctorSDK;
