/**
 * ==============================================================
 *  ProctorAI SDK  v2.0.0
 *  File: sdk/proctor-sdk.js
 *
 *  A plug-and-play AI proctoring SDK that can be integrated into
 *  ANY exam platform with just a few lines of code.
 *
 *  ── Quick Start (Vanilla HTML) ──────────────────────────────
 *  <script src="proctor-sdk.js"></script>
 *  <script>
 *    const proctor = new ProctorModule({
 *      apiUrl: "http://localhost:5001",
 *      sessionId: "exam-001"
 *    });
 *
 *    proctor.on("violation", (e) => console.warn("Violation:", e.message));
 *    proctor.on("warning",   (e) => console.info("Warning:",   e.message));
 *
 *    proctor.initialize().then(() => proctor.start());
 *  </script>
 *
 *  ── Backward-Compatible Legacy API ─────────────────────────
 *  // Old API still works — no migration required
 *  ProctorAI.init({ apiUrl: "...", onDetection: fn, onError: fn });
 *  ProctorAI.stop();
 *  ProctorAI.getViolationCount();
 *  ProctorAI.isRunning();
 *
 *  ── Docs ────────────────────────────────────────────────────
 *  See: docs/api-reference.md
 *       docs/events-reference.md
 *       docs/configuration-guide.md
 * ==============================================================
 */

// ── EventEmitter (Micro-implementation, no dependencies) ──────
class EventEmitter {
  constructor() {
    this._events = {};
  }

  /**
   * Register a listener for an event.
   * @param {string} event
   * @param {Function} listener
   * @returns {EventEmitter} this (chainable)
   */
  on(event, listener) {
    if (typeof listener !== "function") {
      throw new TypeError(`Listener for "${event}" must be a function`);
    }
    if (!this._events[event]) this._events[event] = [];
    this._events[event].push(listener);
    return this;
  }

  /**
   * Register a one-time listener.
   * @param {string} event
   * @param {Function} listener
   * @returns {EventEmitter} this (chainable)
   */
  once(event, listener) {
    const wrapper = (payload) => {
      listener(payload);
      this.off(event, wrapper);
    };
    wrapper._original = listener;
    return this.on(event, wrapper);
  }

  /**
   * Remove a listener.
   * @param {string} event
   * @param {Function} listener
   * @returns {EventEmitter} this (chainable)
   */
  off(event, listener) {
    if (!this._events[event]) return this;
    this._events[event] = this._events[event].filter(
      (l) => l !== listener && l._original !== listener
    );
    return this;
  }

  /**
   * Emit an event to all registered listeners.
   * @param {string} event
   * @param {*} payload
   */
  emit(event, payload) {
    (this._events[event] || []).forEach((l) => {
      try {
        l(payload);
      } catch (err) {
        console.error(`[ProctorAI] Error in "${event}" listener:`, err);
      }
    });
  }

  /** Remove all listeners for an event (or all events). */
  removeAllListeners(event) {
    if (event) {
      delete this._events[event];
    } else {
      this._events = {};
    }
    return this;
  }
}


// ── Default Configuration ─────────────────────────────────────
const DEFAULT_CONFIG = {
  /** URL of the ProctorAI Node.js backend */
  apiUrl: "http://localhost:5001",

  /** Frame capture interval in milliseconds */
  captureInterval: 3000,

  /** JPEG compression quality (0.0 – 1.0) */
  imageQuality: 0.75,

  /** Enable webcam capture */
  webcam: true,

  /** Optional exam session ID — auto-generated if null */
  sessionId: null,

  /** Show floating camera preview widget in bottom-right corner */
  renderPreview: true,

  /** Preview widget position: "bottom-right" | "bottom-left" | "top-right" | "top-left" */
  previewPosition: "bottom-right",

  /** Monitor for browser tab switches */
  monitorTabSwitch: true,

  /** Detection thresholds (overriding server-side defaults for client-side rules) */
  thresholds: {
    /** Number of consecutive violations before emitting 'escalation' event */
    consecutiveViolationsAlert: 3,
  },

  /** Logging configuration */
  logging: {
    enabled: true,
    /** "debug" | "info" | "warn" | "error" | "none" */
    level: "info",
  },

  // ── Legacy callback support (v1 API) ──────────────────────
  /** @deprecated Use proctor.on("violation") instead */
  onDetection: null,
  /** @deprecated Use proctor.on("error") instead */
  onError: null,
};


// ── Logger ────────────────────────────────────────────────────
const LOG_LEVELS = { debug: 0, info: 1, warn: 2, error: 3, none: 99 };

function createLogger(config) {
  const level = LOG_LEVELS[config.logging?.level ?? "info"] ?? 1;
  const enabled = config.logging?.enabled !== false;
  const prefix = "[ProctorAI SDK]";

  return {
    debug: (...a) => enabled && level <= 0 && console.debug(prefix, ...a),
    info:  (...a) => enabled && level <= 1 && console.log(prefix, ...a),
    warn:  (...a) => enabled && level <= 2 && console.warn(prefix, ...a),
    error: (...a) => enabled && level <= 3 && console.error(prefix, ...a),
  };
}


// ── Utilities ─────────────────────────────────────────────────
function generateSessionId() {
  return (
    "proctor_" +
    Math.random().toString(36).substring(2, 10) +
    "_" +
    Date.now()
  );
}

/** Deep merge two plain objects (one level deep for nested objects). */
function mergeConfig(defaults, overrides) {
  const result = { ...defaults };
  for (const key of Object.keys(overrides)) {
    if (
      overrides[key] !== null &&
      typeof overrides[key] === "object" &&
      !Array.isArray(overrides[key]) &&
      typeof defaults[key] === "object"
    ) {
      result[key] = { ...defaults[key], ...overrides[key] };
    } else {
      result[key] = overrides[key];
    }
  }
  return result;
}

/** Read config from window.PROCTOR_CONFIG or <meta name="proctor-config">. */
function readGlobalConfig() {
  // 1. window.PROCTOR_CONFIG object
  if (typeof window !== "undefined" && window.PROCTOR_CONFIG) {
    return window.PROCTOR_CONFIG;
  }
  // 2. <meta name="proctor-config" content='{"apiUrl":"..."}'>
  if (typeof document !== "undefined") {
    const meta = document.querySelector('meta[name="proctor-config"]');
    if (meta) {
      try {
        return JSON.parse(meta.getAttribute("content") || "{}");
      } catch (e) {
        console.warn("[ProctorAI SDK] Invalid JSON in <meta name='proctor-config'>:", e);
      }
    }
  }
  return {};
}


// ── Preview Widget ────────────────────────────────────────────
const WIDGET_STYLES = `
  #proctor-ai-widget {
    position: fixed;
    width: 208px;
    background: rgba(10, 10, 18, 0.94);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    border: 1.5px solid rgba(255,255,255,0.12);
    border-radius: 16px;
    box-shadow: 0 8px 32px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.04);
    z-index: 2147483647;
    overflow: hidden;
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    transition: border-color 0.35s ease, box-shadow 0.35s ease;
    cursor: move;
    user-select: none;
  }
  #proctor-ai-widget.proctor-widget-br { bottom: 20px; right: 20px; }
  #proctor-ai-widget.proctor-widget-bl { bottom: 20px; left: 20px; }
  #proctor-ai-widget.proctor-widget-tr { top: 20px; right: 20px; }
  #proctor-ai-widget.proctor-widget-tl { top: 20px; left: 20px; }
  #proctor-ai-widget .proctor-header {
    padding: 8px 10px 7px;
    display: flex;
    align-items: center;
    gap: 6px;
    background: rgba(255,255,255,0.04);
    border-bottom: 1px solid rgba(255,255,255,0.07);
  }
  #proctor-ai-widget .proctor-logo {
    font-size: 10.5px;
    font-weight: 700;
    color: #a78bfa;
    letter-spacing: 0.6px;
    text-transform: uppercase;
  }
  #proctor-ai-widget .proctor-status-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #22c55e;
    margin-left: auto;
    flex-shrink: 0;
    transition: background 0.3s ease;
    animation: proctor-pulse 2s infinite;
  }
  @keyframes proctor-pulse {
    0%, 100% { opacity: 1; }
    50%       { opacity: 0.35; }
  }
  #proctor-ai-widget video {
    width: 100%;
    height: 116px;
    object-fit: cover;
    display: block;
    background: #000;
  }
  #proctor-ai-widget .proctor-footer {
    padding: 7px 10px 8px;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  #proctor-ai-widget .proctor-status-text {
    font-size: 10px;
    font-weight: 600;
    color: #22c55e;
    letter-spacing: 0.3px;
    transition: color 0.3s ease;
  }
  #proctor-ai-widget .proctor-violation-count {
    display: none;
    font-size: 9px;
    color: #fbbf24;
    font-weight: 500;
  }
  #proctor-ai-widget .proctor-session-id {
    font-size: 8.5px;
    color: rgba(255,255,255,0.25);
    font-weight: 400;
    margin-top: 1px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  #proctor-ai-widget.proctor-alert-active {
    border-color: rgba(239, 68, 68, 0.7) !important;
    box-shadow: 0 0 0 1px rgba(239,68,68,0.15), 0 8px 32px rgba(239,68,68,0.25) !important;
  }
`;

function createPreviewWidget(videoElement, config, sessionId) {
  const existing = document.getElementById("proctor-ai-widget");
  if (existing) existing.remove();

  // Inject styles once
  if (!document.getElementById("proctor-ai-widget-styles")) {
    const style = document.createElement("style");
    style.id = "proctor-ai-widget-styles";
    style.textContent = WIDGET_STYLES;
    document.head.appendChild(style);
  }

  const posMap = {
    "bottom-right": "proctor-widget-br",
    "bottom-left":  "proctor-widget-bl",
    "top-right":    "proctor-widget-tr",
    "top-left":     "proctor-widget-tl",
  };
  const posClass = posMap[config.previewPosition] || "proctor-widget-br";

  const widget = document.createElement("div");
  widget.id = "proctor-ai-widget";
  widget.className = posClass;
  widget.innerHTML = `
    <div class="proctor-header">
      <span class="proctor-logo">⬡ ProctorAI</span>
      <div class="proctor-status-dot"></div>
    </div>
    <div class="proctor-footer">
      <span class="proctor-status-text">● MONITORING</span>
      <span class="proctor-violation-count"></span>
      <span class="proctor-session-id">${sessionId}</span>
    </div>
  `;

  // Insert video before footer
  const footer = widget.querySelector(".proctor-footer");
  widget.insertBefore(videoElement, footer);

  document.body.appendChild(widget);
  makeDraggable(widget);
  return widget;
}

function makeDraggable(el) {
  let isDragging = false, startX, startY, startLeft, startTop;

  el.addEventListener("mousedown", (e) => {
    isDragging = true;
    startX = e.clientX;
    startY = e.clientY;
    const rect = el.getBoundingClientRect();
    startLeft = rect.left;
    startTop = rect.top;
    e.preventDefault();
  });

  document.addEventListener("mousemove", (e) => {
    if (!isDragging) return;
    el.style.left   = `${startLeft + (e.clientX - startX)}px`;
    el.style.top    = `${startTop  + (e.clientY - startY)}px`;
    el.style.right  = "auto";
    el.style.bottom = "auto";
  });

  document.addEventListener("mouseup", () => { isDragging = false; });
}

function updateWidgetStatus(widget, isCheating, message, violationCount) {
  if (!widget) return;
  const dot   = widget.querySelector(".proctor-status-dot");
  const text  = widget.querySelector(".proctor-status-text");
  const count = widget.querySelector(".proctor-violation-count");

  if (dot)  dot.style.background  = isCheating ? "#ef4444" : "#22c55e";
  if (text) {
    text.style.color   = isCheating ? "#ef4444" : "#22c55e";
    text.textContent   = isCheating ? "⚠ VIOLATION" : "● MONITORING";
  }
  if (count && violationCount > 0) {
    count.textContent = `${violationCount} violation${violationCount !== 1 ? "s" : ""}`;
    count.style.display = "block";
  }

  if (isCheating) {
    widget.classList.add("proctor-alert-active");
    setTimeout(() => widget.classList.remove("proctor-alert-active"), 2500);
  }
}


// ════════════════════════════════════════════════════════════════
//  ProctorModule — Main Class
// ════════════════════════════════════════════════════════════════
/**
 * ProctorModule
 *
 * @example
 * const proctor = new ProctorModule({
 *   apiUrl: "http://localhost:5001",
 *   sessionId: "exam-001"
 * });
 *
 * proctor.on("violation", (e) => console.warn(e.message));
 * await proctor.initialize();
 * proctor.start();
 */
class ProctorModule extends EventEmitter {
  /**
   * @param {object} config — See DEFAULT_CONFIG for all options.
   */
  constructor(config = {}) {
    super();

    // Resolve config: constructor args override window.PROCTOR_CONFIG
    const globalCfg = readGlobalConfig();
    this._config = mergeConfig(DEFAULT_CONFIG, mergeConfig(globalCfg, config));

    // Session
    this._sessionId = this._config.sessionId || generateSessionId();

    // Private state
    this._videoStream   = null;
    this._videoElement  = null;
    this._canvasElement = null;
    this._intervalId    = null;
    this._previewWidget = null;
    this._isRunning     = false;
    this._isPaused      = false;
    this._isInitialized = false;
    this._violationCount = 0;
    this._consecutiveViolations = 0;

    this._log = createLogger(this._config);
    this._log.info(`ProctorModule v2.0.0 created | session=${this._sessionId}`);
  }

  // ── Read-only state ────────────────────────────────────────

  /**
   * Returns a snapshot of the current state.
   * @returns {{ isRunning: boolean, isPaused: boolean, isInitialized: boolean, violationCount: number, sessionId: string }}
   */
  getState() {
    return {
      isRunning:     this._isRunning,
      isPaused:      this._isPaused,
      isInitialized: this._isInitialized,
      violationCount: this._violationCount,
      sessionId:     this._sessionId,
    };
  }

  /** @returns {number} Total violations in this session */
  getViolationCount() { return this._violationCount; }

  /** @returns {boolean} */
  isRunning() { return this._isRunning; }

  /** @returns {string} Auto-generated or user-provided session ID */
  getSessionId() { return this._sessionId; }

  // ── Lifecycle ──────────────────────────────────────────────

  /**
   * initialize()
   *
   * Requests camera access and prepares the SDK.
   * Must be called before start().
   *
   * @returns {Promise<void>}
   * @fires error  if camera access is denied
   */
  async initialize() {
    if (this._isInitialized) {
      this._log.warn("Already initialized. Call stop() first to reinitialize.");
      return;
    }

    this._log.info("Initializing...");

    // ── Request camera ──────────────────────────────────────
    if (this._config.webcam) {
      try {
        this._videoStream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480, facingMode: "user" },
          audio: false,
        });
      } catch (err) {
        const error = new Error("Camera access denied: " + err.message);
        this._log.error(error.message);
        this.emit("error", { type: "camera_denied", message: error.message, originalError: err });
        // Legacy callback
        if (typeof this._config.onError === "function") this._config.onError(error);
        throw error;
      }

      // Create off-screen video element
      this._videoElement = document.createElement("video");
      this._videoElement.srcObject = this._videoStream;
      this._videoElement.autoplay   = true;
      this._videoElement.muted      = true;
      this._videoElement.playsInline = true;

      // Wait for video metadata
      await new Promise((resolve) => {
        this._videoElement.onloadedmetadata = resolve;
      });

      this._log.info("Camera stream ready.");
    }

    // ── Hidden canvas for frame capture ───────────────────
    this._canvasElement = document.createElement("canvas");
    this._canvasElement.style.display = "none";
    document.body.appendChild(this._canvasElement);

    // ── Preview widget ─────────────────────────────────────
    if (this._config.renderPreview && this._videoElement) {
      this._previewWidget = createPreviewWidget(
        this._videoElement,
        this._config,
        this._sessionId
      );
    } else if (this._videoElement) {
      // Video must be in DOM to play in some browsers
      this._videoElement.style.display = "none";
      document.body.appendChild(this._videoElement);
    }

    // ── Tab visibility monitoring ──────────────────────────
    if (this._config.monitorTabSwitch) {
      this._tabVisibilityHandler = () => {
        if (document.hidden) {
          this._log.warn("Tab switch / focus lost detected.");
          this.emit("tabSwitchDetected", {
            type:      "tabSwitchDetected",
            timestamp: new Date().toISOString(),
            message:   "Student switched browser tab or minimized window.",
            sessionId: this._sessionId,
          });
          this.emit("violation", {
            type:      "tabSwitchDetected",
            message:   "Tab switch detected — student left the exam window.",
            timestamp: new Date().toISOString(),
            sessionId: this._sessionId,
          });
        }
      };
      document.addEventListener("visibilitychange", this._tabVisibilityHandler);
    }

    this._isInitialized = true;
    this._log.info("Initialization complete.");

    this.emit("status", {
      type:      "initialized",
      message:   "ProctorAI initialized and ready.",
      sessionId: this._sessionId,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * start()
   *
   * Begins periodic frame capture and detection.
   * Requires initialize() to have been called first.
   */
  start() {
    if (!this._isInitialized) {
      throw new Error("Call initialize() before start().");
    }
    if (this._isRunning) {
      this._log.warn("Already running.");
      return;
    }

    this._isRunning = true;
    this._isPaused  = false;

    this._intervalId = setInterval(async () => {
      if (!this._isRunning || this._isPaused) return;
      const frame = this._captureFrame();
      if (frame) await this._sendFrame(frame);
    }, this._config.captureInterval);

    this._log.info(`Monitoring started. Interval: ${this._config.captureInterval}ms`);

    this.emit("status", {
      type:      "started",
      message:   "Proctoring monitoring started.",
      sessionId: this._sessionId,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * stop()
   *
   * Stops all monitoring, releases the camera, and cleans up DOM elements.
   */
  stop() {
    this._isRunning     = false;
    this._isPaused      = false;
    this._isInitialized = false;

    // Clear capture interval
    if (this._intervalId) {
      clearInterval(this._intervalId);
      this._intervalId = null;
    }

    // Stop camera tracks
    if (this._videoStream) {
      this._videoStream.getTracks().forEach((t) => t.stop());
      this._videoStream = null;
    }

    // Remove DOM elements
    if (this._previewWidget) {
      this._previewWidget.remove();
      this._previewWidget = null;
    }
    if (this._canvasElement) {
      this._canvasElement.remove();
      this._canvasElement = null;
    }
    if (this._videoElement && !this._config.renderPreview) {
      this._videoElement.remove();
    }
    this._videoElement = null;

    // Remove tab visibility listener
    if (this._tabVisibilityHandler) {
      document.removeEventListener("visibilitychange", this._tabVisibilityHandler);
      this._tabVisibilityHandler = null;
    }

    this._log.info("Monitoring stopped.");

    this.emit("status", {
      type:          "stopped",
      message:       "Proctoring monitoring stopped.",
      sessionId:     this._sessionId,
      violationCount: this._violationCount,
      timestamp:     new Date().toISOString(),
    });
  }

  /**
   * pause()
   *
   * Temporarily suspends frame capture without releasing the camera.
   * Use resume() to continue.
   */
  pause() {
    if (!this._isRunning) {
      this._log.warn("Cannot pause — not running.");
      return;
    }
    this._isPaused = true;
    this._log.info("Monitoring paused.");
    this.emit("status", {
      type: "paused", message: "Monitoring paused.", sessionId: this._sessionId,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * resume()
   *
   * Resumes frame capture after a pause().
   */
  resume() {
    if (!this._isRunning) {
      this._log.warn("Cannot resume — not running.");
      return;
    }
    this._isPaused = false;
    this._log.info("Monitoring resumed.");
    this.emit("status", {
      type: "resumed", message: "Monitoring resumed.", sessionId: this._sessionId,
      timestamp: new Date().toISOString(),
    });
  }

  // ── Private: Frame Capture ─────────────────────────────────

  _captureFrame() {
    const video  = this._videoElement;
    const canvas = this._canvasElement;
    if (!video || !canvas || video.readyState < 2) return null;

    canvas.width  = video.videoWidth  || 640;
    canvas.height = video.videoHeight || 480;

    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    return canvas.toDataURL("image/jpeg", this._config.imageQuality);
  }

  // ── Private: Send Frame & Process Result ───────────────────

  async _sendFrame(base64DataUrl) {
    // Strip data URI prefix for cleaner transmission
    const base64 = base64DataUrl.includes(",")
      ? base64DataUrl.split(",")[1]
      : base64DataUrl;

    let result;
    try {
      const response = await fetch(`${this._config.apiUrl}/api/proctor/detect`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({
          image:     base64,
          sessionId: this._sessionId,
        }),
      });

      if (!response.ok) {
        throw new Error(`Server responded ${response.status}: ${response.statusText}`);
      }

      result = await response.json();
    } catch (err) {
      this._log.error("Frame send error:", err.message);
      this.emit("error", {
        type:          "network_error",
        message:       err.message,
        originalError: err,
        sessionId:     this._sessionId,
        timestamp:     new Date().toISOString(),
      });
      if (typeof this._config.onError === "function") this._config.onError(err);
      return;
    }

    this._processResult(result);
  }

  // ── Private: Process Detection Result ─────────────────────

  _processResult(result) {
    const isCheating    = result.cheating === true || result.status === "CHEATING";
    const isSuspicious  = result.status   === "SUSPICIOUS";
    const phoneDetected = result.phone_detected === true;
    const faceCount     = result.face_count ?? -1;

    const baseEvent = {
      sessionId:   this._sessionId,
      timestamp:   result.timestamp || new Date().toISOString(),
      message:     result.message   || "",
      rawResult:   result,
    };

    // ── Always emit 'status' ────────────────────────────────
    this.emit("status", {
      ...baseEvent,
      type:          "detection",
      status:        result.status || (isCheating ? "CHEATING" : "SAFE"),
      faceCount:     faceCount,
      phoneDetected: phoneDetected,
      headDirection: result.head_direction || "unknown",
      eyesClosed:    result.eyes_closed    || false,
    });

    // ── Named semantic events ───────────────────────────────
    if (phoneDetected) {
      this.emit("mobilePhoneDetected", { ...baseEvent, type: "mobilePhoneDetected" });
    }
    if (faceCount === 0) {
      this.emit("userAbsent", { ...baseEvent, type: "userAbsent" });
    }
    if (faceCount >= 2) {
      this.emit("multipleFacesDetected", { ...baseEvent, type: "multipleFacesDetected", faceCount });
    }

    // ── Violation / Warning / Safe ──────────────────────────
    if (isCheating) {
      this._violationCount++;
      this._consecutiveViolations++;

      const violationEvent = {
        ...baseEvent,
        type:              "violation",
        violationNumber:   this._violationCount,
        phoneDetected,
        faceCount,
      };

      this.emit("violation", violationEvent);
      this.emit("suspiciousActivityDetected", { ...violationEvent, type: "suspiciousActivityDetected" });

      // Escalation after N consecutive violations
      if (
        this._consecutiveViolations >=
        this._config.thresholds.consecutiveViolationsAlert
      ) {
        this.emit("escalation", {
          ...violationEvent,
          type:                    "escalation",
          consecutiveViolations:   this._consecutiveViolations,
        });
      }

      // Legacy callback
      if (typeof this._config.onDetection === "function") {
        this._config.onDetection(result);
      }

    } else if (isSuspicious) {
      this._consecutiveViolations = 0;
      this.emit("warning", { ...baseEvent, type: "warning" });

    } else {
      this._consecutiveViolations = 0;
    }

    // ── Update preview widget ───────────────────────────────
    updateWidgetStatus(
      this._previewWidget,
      isCheating,
      result.message,
      this._violationCount
    );

    this._log.debug(
      `Result → cheating=${isCheating} | status=${result.status} | faces=${faceCount} | violations=${this._violationCount}`
    );
  }
}


// ════════════════════════════════════════════════════════════════
//  Backward-Compatible Legacy API  (ProctorAI.init / .stop / ...)
//  Wraps the new ProctorModule class to preserve the v1 API.
// ════════════════════════════════════════════════════════════════
const ProctorAI = (function () {
  let _instance = null;

  async function init(config = {}) {
    if (_instance) {
      console.warn("[ProctorAI] Already initialized. Call stop() first.");
      return;
    }
    _instance = new ProctorModule(config);
    await _instance.initialize();
    _instance.start();
    return _instance;
  }

  function stop() {
    if (_instance) {
      _instance.stop();
      _instance = null;
    }
  }

  function getViolationCount() {
    return _instance ? _instance.getViolationCount() : 0;
  }

  function isRunning() {
    return _instance ? _instance.isRunning() : false;
  }

  /** Get the underlying ProctorModule instance (v2 API). */
  function getInstance() {
    return _instance;
  }

  return { init, stop, getViolationCount, isRunning, getInstance };
})();


// ── Exports ───────────────────────────────────────────────────
// CommonJS (Node.js / bundlers)
if (typeof module !== "undefined" && module.exports) {
  module.exports = { ProctorModule, ProctorAI, DEFAULT_CONFIG };
}

// Browser global
if (typeof window !== "undefined") {
  window.ProctorModule = ProctorModule;
  window.ProctorAI     = ProctorAI;
}
 