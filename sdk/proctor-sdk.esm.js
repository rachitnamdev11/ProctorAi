/**
 * ==============================================================
 *  ProctorAI SDK v2.0.0 — ES Module Build
 *  File: sdk/proctor-sdk.esm.js
 *
 *  Identical logic to proctor-sdk.js but uses ES module syntax.
 *  Use this with Vite, webpack, Rollup, or native ES modules.
 *
 *  Import examples:
 *    import { ProctorModule } from './proctor-sdk.esm.js';
 *    import ProctorModule from 'proctor-ai-sdk';
 *    import { useProctorSDK } from 'proctor-ai-sdk/react';
 * ==============================================================
 */

// ── EventEmitter ──────────────────────────────────────────────
export class EventEmitter {
  constructor() { this._events = {}; }

  on(event, listener) {
    if (typeof listener !== "function") throw new TypeError(`Listener for "${event}" must be a function`);
    (this._events[event] = this._events[event] || []).push(listener);
    return this;
  }

  once(event, listener) {
    const wrapper = (p) => { listener(p); this.off(event, wrapper); };
    wrapper._original = listener;
    return this.on(event, wrapper);
  }

  off(event, listener) {
    if (!this._events[event]) return this;
    this._events[event] = this._events[event].filter((l) => l !== listener && l._original !== listener);
    return this;
  }

  emit(event, payload) {
    (this._events[event] || []).forEach((l) => {
      try { l(payload); } catch (e) { console.error(`[ProctorAI] Error in "${event}" listener:`, e); }
    });
  }

  removeAllListeners(event) {
    if (event) delete this._events[event]; else this._events = {};
    return this;
  }
}

// ── Default Config ────────────────────────────────────────────
export const DEFAULT_CONFIG = {
  apiUrl:           "http://localhost:5001",
  captureInterval:  3000,
  imageQuality:     0.75,
  webcam:           true,
  sessionId:        null,
  renderPreview:    true,
  previewPosition:  "bottom-right",
  monitorTabSwitch: true,
  thresholds: { consecutiveViolationsAlert: 3 },
  logging:    { enabled: true, level: "info" },
  onDetection: null,
  onError:     null,
};

// ── Utilities (internal) ──────────────────────────────────────
const LOG_LEVELS = { debug: 0, info: 1, warn: 2, error: 3, none: 99 };

function createLogger(cfg) {
  const lvl = LOG_LEVELS[cfg.logging?.level ?? "info"] ?? 1;
  const on  = cfg.logging?.enabled !== false;
  const p   = "[ProctorAI SDK]";
  return {
    debug: (...a) => on && lvl <= 0 && console.debug(p, ...a),
    info:  (...a) => on && lvl <= 1 && console.log(p,   ...a),
    warn:  (...a) => on && lvl <= 2 && console.warn(p,  ...a),
    error: (...a) => on && lvl <= 3 && console.error(p, ...a),
  };
}

function generateSessionId() {
  return "proctor_" + Math.random().toString(36).substring(2, 10) + "_" + Date.now();
}

function mergeConfig(defaults, overrides) {
  const result = { ...defaults };
  for (const key of Object.keys(overrides)) {
    if (overrides[key] !== null && typeof overrides[key] === "object" &&
        !Array.isArray(overrides[key]) && typeof defaults[key] === "object") {
      result[key] = { ...defaults[key], ...overrides[key] };
    } else {
      result[key] = overrides[key];
    }
  }
  return result;
}

function readGlobalConfig() {
  if (typeof window !== "undefined" && window.PROCTOR_CONFIG) return window.PROCTOR_CONFIG;
  if (typeof document !== "undefined") {
    const meta = document.querySelector('meta[name="proctor-config"]');
    if (meta) { try { return JSON.parse(meta.getAttribute("content") || "{}"); } catch {} }
  }
  return {};
}

// ── Widget helpers (inlined for ESM self-containment) ─────────
const WIDGET_STYLES = `
  #proctor-ai-widget {
    position: fixed; width: 208px;
    background: rgba(10,10,18,0.94);
    backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
    border: 1.5px solid rgba(255,255,255,0.12);
    border-radius: 16px; box-shadow: 0 8px 32px rgba(0,0,0,0.5);
    z-index: 2147483647; overflow: hidden;
    font-family: 'Inter', -apple-system, sans-serif;
    transition: border-color 0.35s ease, box-shadow 0.35s ease;
    cursor: move; user-select: none;
  }
  #proctor-ai-widget.proctor-widget-br { bottom: 20px; right: 20px; }
  #proctor-ai-widget.proctor-widget-bl { bottom: 20px; left:  20px; }
  #proctor-ai-widget.proctor-widget-tr { top:    20px; right: 20px; }
  #proctor-ai-widget.proctor-widget-tl { top:    20px; left:  20px; }
  #proctor-ai-widget .proctor-header {
    padding: 8px 10px 7px; display: flex; align-items: center; gap: 6px;
    background: rgba(255,255,255,0.04); border-bottom: 1px solid rgba(255,255,255,0.07);
  }
  #proctor-ai-widget .proctor-logo { font-size:10.5px; font-weight:700; color:#a78bfa; letter-spacing:0.6px; text-transform:uppercase; }
  #proctor-ai-widget .proctor-status-dot {
    width:7px; height:7px; border-radius:50%; background:#22c55e;
    margin-left:auto; transition:background 0.3s ease; animation: proctor-pulse 2s infinite;
  }
  @keyframes proctor-pulse { 0%,100%{opacity:1} 50%{opacity:0.35} }
  #proctor-ai-widget video { width:100%; height:116px; object-fit:cover; display:block; background:#000; }
  #proctor-ai-widget .proctor-footer { padding:7px 10px 8px; display:flex; flex-direction:column; gap:3px; }
  #proctor-ai-widget .proctor-status-text { font-size:10px; font-weight:600; color:#22c55e; transition:color 0.3s ease; }
  #proctor-ai-widget .proctor-violation-count { display:none; font-size:9px; color:#fbbf24; font-weight:500; }
  #proctor-ai-widget .proctor-session-id { font-size:8.5px; color:rgba(255,255,255,0.25); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  #proctor-ai-widget.proctor-alert-active { border-color:rgba(239,68,68,0.7)!important; box-shadow:0 0 0 1px rgba(239,68,68,0.15),0 8px 32px rgba(239,68,68,0.25)!important; }
`;

function _createWidget(videoEl, cfg, sid) {
  const old = document.getElementById("proctor-ai-widget"); if (old) old.remove();
  if (!document.getElementById("proctor-ai-widget-styles")) {
    const s = document.createElement("style"); s.id = "proctor-ai-widget-styles";
    s.textContent = WIDGET_STYLES; document.head.appendChild(s);
  }
  const posMap = { "bottom-right":"proctor-widget-br","bottom-left":"proctor-widget-bl","top-right":"proctor-widget-tr","top-left":"proctor-widget-tl" };
  const widget = document.createElement("div");
  widget.id = "proctor-ai-widget"; widget.className = posMap[cfg.previewPosition] || "proctor-widget-br";
  widget.innerHTML = `<div class="proctor-header"><span class="proctor-logo">⬡ ProctorAI</span><div class="proctor-status-dot"></div></div><div class="proctor-footer"><span class="proctor-status-text">● MONITORING</span><span class="proctor-violation-count"></span><span class="proctor-session-id">${sid}</span></div>`;
  widget.insertBefore(videoEl, widget.querySelector(".proctor-footer"));
  document.body.appendChild(widget);
  _makeDraggable(widget); return widget;
}

function _makeDraggable(el) {
  let d = false, sx, sy, sl, st;
  el.addEventListener("mousedown", (e) => { d=true; sx=e.clientX; sy=e.clientY; const r=el.getBoundingClientRect(); sl=r.left; st=r.top; e.preventDefault(); });
  document.addEventListener("mousemove", (e) => { if(!d)return; el.style.left=`${sl+(e.clientX-sx)}px`; el.style.top=`${st+(e.clientY-sy)}px`; el.style.right="auto"; el.style.bottom="auto"; });
  document.addEventListener("mouseup", ()=>{ d=false; });
}

function _updateWidget(widget, isCheating, violationCount) {
  if (!widget) return;
  const dot=widget.querySelector(".proctor-status-dot"), txt=widget.querySelector(".proctor-status-text"), cnt=widget.querySelector(".proctor-violation-count");
  if (dot) dot.style.background = isCheating ? "#ef4444" : "#22c55e";
  if (txt) { txt.style.color=isCheating?"#ef4444":"#22c55e"; txt.textContent=isCheating?"⚠ VIOLATION":"● MONITORING"; }
  if (cnt && violationCount>0) { cnt.textContent=`${violationCount} violation${violationCount!==1?"s":""}`; cnt.style.display="block"; }
  if (isCheating) { widget.classList.add("proctor-alert-active"); setTimeout(()=>widget.classList.remove("proctor-alert-active"),2500); }
}

// ════════════════════════════════════════════════════════════════
//  ProctorModule (ESM)
// ════════════════════════════════════════════════════════════════
export class ProctorModule extends EventEmitter {
  constructor(config = {}) {
    super();
    const globalCfg = readGlobalConfig();
    this._config     = mergeConfig(DEFAULT_CONFIG, mergeConfig(globalCfg, config));
    this._sessionId  = this._config.sessionId || generateSessionId();
    this._videoStream = null; this._videoElement = null; this._canvasElement = null;
    this._intervalId = null; this._previewWidget = null;
    this._isRunning = false; this._isPaused = false; this._isInitialized = false;
    this._violationCount = 0; this._consecutiveViolations = 0;
    this._log = createLogger(this._config);
    this._log.info(`ProctorModule v2.0.0 | session=${this._sessionId}`);
  }

  getState() { return { isRunning: this._isRunning, isPaused: this._isPaused, isInitialized: this._isInitialized, violationCount: this._violationCount, sessionId: this._sessionId }; }
  getViolationCount() { return this._violationCount; }
  isRunning() { return this._isRunning; }
  getSessionId() { return this._sessionId; }

  async initialize() {
    if (this._isInitialized) { this._log.warn("Already initialized."); return; }
    if (this._config.webcam) {
      try {
        this._videoStream = await navigator.mediaDevices.getUserMedia({ video: { width:640, height:480, facingMode:"user" }, audio: false });
      } catch (err) {
        const error = new Error("Camera access denied: " + err.message);
        this.emit("error", { type:"camera_denied", message:error.message, originalError:err });
        if (typeof this._config.onError === "function") this._config.onError(error);
        throw error;
      }
      this._videoElement = document.createElement("video");
      this._videoElement.srcObject = this._videoStream;
      this._videoElement.autoplay = true; this._videoElement.muted = true; this._videoElement.playsInline = true;
      await new Promise((r) => { this._videoElement.onloadedmetadata = r; });
    }
    this._canvasElement = document.createElement("canvas");
    this._canvasElement.style.display = "none";
    document.body.appendChild(this._canvasElement);

    if (this._config.renderPreview && this._videoElement) {
      this._previewWidget = _createWidget(this._videoElement, this._config, this._sessionId);
    } else if (this._videoElement) {
      this._videoElement.style.display = "none"; document.body.appendChild(this._videoElement);
    }

    if (this._config.monitorTabSwitch) {
      this._tabHandler = () => {
        if (document.hidden) {
          const ev = { type:"tabSwitchDetected", timestamp:new Date().toISOString(), message:"Student switched browser tab.", sessionId:this._sessionId };
          this.emit("tabSwitchDetected", ev); this.emit("violation", ev);
        }
      };
      document.addEventListener("visibilitychange", this._tabHandler);
    }

    this._isInitialized = true;
    this.emit("status", { type:"initialized", message:"ProctorAI initialized.", sessionId:this._sessionId, timestamp:new Date().toISOString() });
  }

  start() {
    if (!this._isInitialized) throw new Error("Call initialize() before start().");
    if (this._isRunning) { this._log.warn("Already running."); return; }
    this._isRunning = true; this._isPaused = false;
    this._intervalId = setInterval(async () => {
      if (!this._isRunning || this._isPaused) return;
      const frame = this._captureFrame();
      if (frame) await this._sendFrame(frame);
    }, this._config.captureInterval);
    this.emit("status", { type:"started", message:"Monitoring started.", sessionId:this._sessionId, timestamp:new Date().toISOString() });
  }

  stop() {
    this._isRunning = false; this._isPaused = false; this._isInitialized = false;
    if (this._intervalId) { clearInterval(this._intervalId); this._intervalId = null; }
    if (this._videoStream) { this._videoStream.getTracks().forEach(t=>t.stop()); this._videoStream = null; }
    if (this._previewWidget) { this._previewWidget.remove(); this._previewWidget = null; }
    if (this._canvasElement) { this._canvasElement.remove(); this._canvasElement = null; }
    if (this._videoElement && !this._config.renderPreview) this._videoElement.remove();
    this._videoElement = null;
    if (this._tabHandler) { document.removeEventListener("visibilitychange", this._tabHandler); this._tabHandler = null; }
    this.emit("status", { type:"stopped", message:"Monitoring stopped.", sessionId:this._sessionId, violationCount:this._violationCount, timestamp:new Date().toISOString() });
  }

  pause() { if (!this._isRunning) return; this._isPaused = true; this.emit("status", { type:"paused", sessionId:this._sessionId, timestamp:new Date().toISOString() }); }
  resume() { if (!this._isRunning) return; this._isPaused = false; this.emit("status", { type:"resumed", sessionId:this._sessionId, timestamp:new Date().toISOString() }); }

  _captureFrame() {
    const v=this._videoElement, c=this._canvasElement;
    if (!v||!c||v.readyState<2) return null;
    c.width=v.videoWidth||640; c.height=v.videoHeight||480;
    c.getContext("2d").drawImage(v,0,0,c.width,c.height);
    return c.toDataURL("image/jpeg", this._config.imageQuality);
  }

  async _sendFrame(dataUrl) {
    const b64 = dataUrl.includes(",") ? dataUrl.split(",")[1] : dataUrl;
    let result;
    try {
      const res = await fetch(`${this._config.apiUrl}/api/proctor/detect`, {
        method:"POST", headers:{"Content-Type":"application/json"},
        body: JSON.stringify({ image:b64, sessionId:this._sessionId }),
      });
      if (!res.ok) throw new Error(`Server ${res.status}: ${res.statusText}`);
      result = await res.json();
    } catch (err) {
      this.emit("error", { type:"network_error", message:err.message, originalError:err, sessionId:this._sessionId, timestamp:new Date().toISOString() });
      if (typeof this._config.onError === "function") this._config.onError(err);
      return;
    }
    this._processResult(result);
  }

  _processResult(result) {
    const isCheating   = result.cheating === true || result.status === "CHEATING";
    const isSuspicious = result.status   === "SUSPICIOUS";
    const phoneDetected = result.phone_detected === true;
    const faceCount     = result.face_count ?? -1;
    const base = { sessionId:this._sessionId, timestamp:result.timestamp||new Date().toISOString(), message:result.message||"", rawResult:result };

    this.emit("status", { ...base, type:"detection", status:result.status||(isCheating?"CHEATING":"SAFE"), faceCount, phoneDetected, headDirection:result.head_direction||"unknown", eyesClosed:result.eyes_closed||false });

    if (phoneDetected) this.emit("mobilePhoneDetected", { ...base, type:"mobilePhoneDetected" });
    if (faceCount === 0) this.emit("userAbsent", { ...base, type:"userAbsent" });
    if (faceCount >= 2)  this.emit("multipleFacesDetected", { ...base, type:"multipleFacesDetected", faceCount });

    if (isCheating) {
      this._violationCount++; this._consecutiveViolations++;
      const v = { ...base, type:"violation", violationNumber:this._violationCount, phoneDetected, faceCount };
      this.emit("violation", v);
      this.emit("suspiciousActivityDetected", { ...v, type:"suspiciousActivityDetected" });
      if (this._consecutiveViolations >= this._config.thresholds.consecutiveViolationsAlert)
        this.emit("escalation", { ...v, type:"escalation", consecutiveViolations:this._consecutiveViolations });
      if (typeof this._config.onDetection === "function") this._config.onDetection(result);
    } else if (isSuspicious) {
      this._consecutiveViolations = 0;
      this.emit("warning", { ...base, type:"warning" });
    } else {
      this._consecutiveViolations = 0;
    }

    _updateWidget(this._previewWidget, isCheating, this._violationCount);
  }
}

export default ProctorModule;
