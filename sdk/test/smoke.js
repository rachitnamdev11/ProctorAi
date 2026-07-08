/**
 * ==============================================================
 *  ProctorAI SDK — Smoke Test
 *  File: sdk/test/smoke.js
 *
 *  Run with: node test/smoke.js
 *
 *  Tests:
 *    1. ProctorModule class instantiation
 *    2. EventEmitter on/off/emit/once
 *    3. Config merging and validation
 *    4. State accessors
 *    5. Backward-compat ProctorAI shim
 *    6. readEnvConfig (env var ingestion)
 * ==============================================================
 */

"use strict";

const assert = require("assert");
const { ProctorModule, ProctorAI, DEFAULT_CONFIG } = require("../proctor-sdk.js");
const {
  createConfig,
  validateConfig,
  readEnvConfig,
} = require("../proctor-sdk.config.js");

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✅ ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ❌ ${name}`);
    console.error(`     ${err.message}`);
    failed++;
  }
}

console.log("\n══════════════════════════════════════");
console.log("  ProctorAI SDK — Smoke Test Suite");
console.log("══════════════════════════════════════\n");

// ── Test 1: Default config ────────────────────────────────────
console.log("▶ Config Tests");

test("DEFAULT_CONFIG has required keys", () => {
  const required = ["apiUrl", "captureInterval", "imageQuality", "webcam", "renderPreview", "logging", "thresholds"];
  for (const k of required) {
    assert.ok(k in DEFAULT_CONFIG, `Missing key: ${k}`);
  }
});

test("createConfig() with no args returns defaults", () => {
  const cfg = createConfig();
  assert.strictEqual(cfg.apiUrl, "http://localhost:5001");
  assert.strictEqual(cfg.captureInterval, 3000);
  assert.strictEqual(cfg.imageQuality, 0.75);
  assert.strictEqual(cfg.webcam, true);
});

test("createConfig() overrides merge correctly", () => {
  const cfg = createConfig({ apiUrl: "http://my-server:9000", captureInterval: 5000 });
  assert.strictEqual(cfg.apiUrl, "http://my-server:9000");
  assert.strictEqual(cfg.captureInterval, 5000);
  assert.strictEqual(cfg.imageQuality, 0.75); // default kept
});

test("createConfig() deep merges nested logging config", () => {
  const cfg = createConfig({ logging: { level: "debug" } });
  assert.strictEqual(cfg.logging.level, "debug");
  assert.strictEqual(cfg.logging.enabled, true); // default kept
});

test("validateConfig() accepts valid config", () => {
  const cfg = createConfig({ apiUrl: "http://localhost:5001" });
  assert.doesNotThrow(() => validateConfig(cfg));
});

test("validateConfig() rejects invalid captureInterval (too low)", () => {
  const cfg = createConfig({ captureInterval: 100 });
  assert.throws(() => validateConfig(cfg), /captureInterval/);
});

test("validateConfig() rejects invalid imageQuality (> 1)", () => {
  const cfg = createConfig({ imageQuality: 1.5 });
  assert.throws(() => validateConfig(cfg), /imageQuality/);
});

test("validateConfig() rejects invalid previewPosition", () => {
  const cfg = createConfig({ previewPosition: "center" });
  assert.throws(() => validateConfig(cfg), /previewPosition/);
});

test("readEnvConfig() reads PROCTOR_API_URL", () => {
  process.env.PROCTOR_API_URL = "http://test-server:1234";
  const cfg = readEnvConfig();
  assert.strictEqual(cfg.apiUrl, "http://test-server:1234");
  delete process.env.PROCTOR_API_URL;
});

test("readEnvConfig() reads PROCTOR_CAPTURE_INTERVAL as integer", () => {
  process.env.PROCTOR_CAPTURE_INTERVAL = "7000";
  const cfg = readEnvConfig();
  assert.strictEqual(cfg.captureInterval, 7000);
  assert.strictEqual(typeof cfg.captureInterval, "number");
  delete process.env.PROCTOR_CAPTURE_INTERVAL;
});

test("createConfig() applies env vars with lower priority than explicit args", () => {
  process.env.PROCTOR_API_URL = "http://env-server:9999";
  const cfg = createConfig({ apiUrl: "http://explicit-server:1111" });
  assert.strictEqual(cfg.apiUrl, "http://explicit-server:1111");
  delete process.env.PROCTOR_API_URL;
});

// ── Test 2: ProctorModule class ───────────────────────────────
console.log("\n▶ ProctorModule Tests");

test("ProctorModule is a class/constructor", () => {
  assert.strictEqual(typeof ProctorModule, "function");
});

test("new ProctorModule() instantiates without error", () => {
  // Browser APIs (getUserMedia, document) are not available in Node.js
  // The constructor should not throw — only initialize() touches the DOM
  const p = new ProctorModule({ apiUrl: "http://localhost:5001" });
  assert.ok(p, "Instance created");
});

test("ProctorModule has all public API methods", () => {
  const p = new ProctorModule({});
  const methods = ["initialize", "start", "stop", "pause", "resume",
                   "on", "off", "once", "emit", "removeAllListeners",
                   "getState", "getViolationCount", "isRunning", "getSessionId"];
  for (const m of methods) {
    assert.strictEqual(typeof p[m], "function", `Missing method: ${m}`);
  }
});

test("ProctorModule.getState() returns correct shape", () => {
  const p = new ProctorModule({ sessionId: "test-session-123" });
  const state = p.getState();
  assert.strictEqual(typeof state.isRunning,     "boolean");
  assert.strictEqual(typeof state.isPaused,      "boolean");
  assert.strictEqual(typeof state.isInitialized, "boolean");
  assert.strictEqual(typeof state.violationCount,"number");
  assert.strictEqual(typeof state.sessionId,     "string");
  assert.strictEqual(state.sessionId, "test-session-123");
});

test("ProctorModule.getViolationCount() starts at 0", () => {
  const p = new ProctorModule({});
  assert.strictEqual(p.getViolationCount(), 0);
});

test("ProctorModule.isRunning() starts as false", () => {
  const p = new ProctorModule({});
  assert.strictEqual(p.isRunning(), false);
});

test("ProctorModule auto-generates sessionId when not provided", () => {
  const p = new ProctorModule({});
  const sid = p.getSessionId();
  assert.ok(typeof sid === "string" && sid.length > 0, "Session ID should be a non-empty string");
  assert.ok(sid.startsWith("proctor_"), `Session ID should start with 'proctor_', got: ${sid}`);
});

test("ProctorModule uses provided sessionId", () => {
  const p = new ProctorModule({ sessionId: "my-exam-abc" });
  assert.strictEqual(p.getSessionId(), "my-exam-abc");
});

// ── Test 3: EventEmitter ──────────────────────────────────────
console.log("\n▶ EventEmitter Tests");

test("on() registers listener; emit() calls it", () => {
  const p = new ProctorModule({});
  let called = false;
  p.on("test-event", (payload) => { called = payload.value; });
  p.emit("test-event", { value: true });
  assert.ok(called);
});

test("off() removes listener", () => {
  const p = new ProctorModule({});
  let count = 0;
  const fn = () => { count++; };
  p.on("ev", fn);
  p.emit("ev", {});
  p.off("ev", fn);
  p.emit("ev", {});
  assert.strictEqual(count, 1);
});

test("once() fires exactly once", () => {
  const p = new ProctorModule({});
  let count = 0;
  p.once("ev", () => { count++; });
  p.emit("ev", {});
  p.emit("ev", {});
  p.emit("ev", {});
  assert.strictEqual(count, 1);
});

test("on() is chainable", () => {
  const p = new ProctorModule({});
  const ret = p.on("ev", () => {});
  assert.strictEqual(ret, p);
});

test("emit() to non-existent event does not throw", () => {
  const p = new ProctorModule({});
  assert.doesNotThrow(() => p.emit("no-listener-event", {}));
});

test("removeAllListeners() for specific event", () => {
  const p = new ProctorModule({});
  let count = 0;
  p.on("ev", () => { count++; });
  p.on("ev", () => { count++; });
  p.removeAllListeners("ev");
  p.emit("ev", {});
  assert.strictEqual(count, 0);
});

test("listener throwing does not crash emitter", () => {
  const p = new ProctorModule({});
  p.on("bad", () => { throw new Error("Listener error"); });
  assert.doesNotThrow(() => p.emit("bad", {}));
});

// ── Test 4: _processResult (internal logic) ───────────────────
console.log("\n▶ Detection Logic Tests (mocked results)");

test("_processResult emits 'violation' on CHEATING status", () => {
  const p = new ProctorModule({});
  let emitted = null;
  p.on("violation", (e) => { emitted = e; });
  p._processResult({
    cheating: true, status: "CHEATING", message: "Phone detected",
    phone_detected: true, face_count: 1, head_direction: "straight",
    eyes_closed: false, timestamp: new Date().toISOString(),
  });
  assert.ok(emitted, "violation event should be emitted");
  assert.strictEqual(emitted.type, "violation");
});

test("_processResult emits 'warning' on SUSPICIOUS status", () => {
  const p = new ProctorModule({});
  let emitted = null;
  p.on("warning", (e) => { emitted = e; });
  p._processResult({
    cheating: false, status: "SUSPICIOUS", message: "Looking away",
    phone_detected: false, face_count: 1, head_direction: "left",
    eyes_closed: false, timestamp: new Date().toISOString(),
  });
  assert.ok(emitted, "warning event should be emitted");
});

test("_processResult emits 'mobilePhoneDetected' when phone=true", () => {
  const p = new ProctorModule({});
  let phoneEvent = null;
  p.on("mobilePhoneDetected", (e) => { phoneEvent = e; });
  p._processResult({
    cheating: true, status: "CHEATING", message: "Phone",
    phone_detected: true, face_count: 1, head_direction: "straight",
    eyes_closed: false, timestamp: new Date().toISOString(),
  });
  assert.ok(phoneEvent, "mobilePhoneDetected should fire");
});

test("_processResult emits 'userAbsent' when face_count=0", () => {
  const p = new ProctorModule({});
  let absent = null;
  p.on("userAbsent", (e) => { absent = e; });
  p._processResult({
    cheating: true, status: "SUSPICIOUS", message: "No face",
    phone_detected: false, face_count: 0, head_direction: "straight",
    eyes_closed: false, timestamp: new Date().toISOString(),
  });
  assert.ok(absent, "userAbsent should fire");
});

test("_processResult emits 'multipleFacesDetected' when face_count=3", () => {
  const p = new ProctorModule({});
  let multi = null;
  p.on("multipleFacesDetected", (e) => { multi = e; });
  p._processResult({
    cheating: true, status: "CHEATING", message: "Multiple",
    phone_detected: false, face_count: 3, head_direction: "straight",
    eyes_closed: false, timestamp: new Date().toISOString(),
  });
  assert.ok(multi, "multipleFacesDetected should fire");
  assert.strictEqual(multi.faceCount, 3);
});

test("_processResult increments violationCount on CHEATING", () => {
  const p = new ProctorModule({});
  const cheatingResult = {
    cheating: true, status: "CHEATING", message: "X",
    phone_detected: false, face_count: 1, head_direction: "left",
    eyes_closed: false, timestamp: new Date().toISOString(),
  };
  p._processResult(cheatingResult);
  p._processResult(cheatingResult);
  assert.strictEqual(p.getViolationCount(), 2);
});

test("_processResult emits 'escalation' after N consecutive violations", () => {
  const p = new ProctorModule({ thresholds: { consecutiveViolationsAlert: 2 } });
  let escalation = null;
  p.on("escalation", (e) => { escalation = e; });
  const r = { cheating:true, status:"CHEATING", message:"X", phone_detected:false, face_count:1, head_direction:"left", eyes_closed:false, timestamp:new Date().toISOString() };
  p._processResult(r);
  assert.strictEqual(escalation, null); // first hit → no escalation
  p._processResult(r);
  assert.ok(escalation, "escalation should fire on 2nd consecutive violation");
  assert.strictEqual(escalation.consecutiveViolations, 2);
});

test("_processResult resets consecutive count on SAFE", () => {
  const p = new ProctorModule({ thresholds: { consecutiveViolationsAlert: 2 } });
  let escalation = null;
  p.on("escalation", (e) => { escalation = e; });
  const bad = { cheating:true,  status:"CHEATING",  message:"X", phone_detected:false, face_count:1, head_direction:"left",     eyes_closed:false, timestamp:new Date().toISOString() };
  const safe= { cheating:false, status:"SAFE",      message:"Y", phone_detected:false, face_count:1, head_direction:"straight", eyes_closed:false, timestamp:new Date().toISOString() };
  p._processResult(bad);  // streak=1
  p._processResult(safe); // streak reset
  p._processResult(bad);  // streak=1 again — NOT 2 yet
  assert.strictEqual(escalation, null, "escalation should NOT fire after reset");
});

// ── Test 5: Backward Compat ───────────────────────────────────
console.log("\n▶ Backward Compatibility Tests");

test("ProctorAI shim is exported", () => {
  assert.ok(ProctorAI, "ProctorAI should be exported");
  assert.strictEqual(typeof ProctorAI.init,             "function");
  assert.strictEqual(typeof ProctorAI.stop,             "function");
  assert.strictEqual(typeof ProctorAI.getViolationCount,"function");
  assert.strictEqual(typeof ProctorAI.isRunning,        "function");
  assert.strictEqual(typeof ProctorAI.getInstance,      "function");
});

test("ProctorAI.isRunning() returns false when not initialized", () => {
  assert.strictEqual(ProctorAI.isRunning(), false);
});

test("ProctorAI.getViolationCount() returns 0 when not initialized", () => {
  assert.strictEqual(ProctorAI.getViolationCount(), 0);
});

// ── Summary ───────────────────────────────────────────────────
const total = passed + failed;
console.log("\n══════════════════════════════════════");
console.log(`  Results: ${passed}/${total} passed`);
if (failed > 0) {
  console.log(`  ⚠  ${failed} test(s) failed`);
} else {
  console.log("  🎉 All tests passed!");
}
console.log("══════════════════════════════════════\n");

process.exit(failed > 0 ? 1 : 0);
