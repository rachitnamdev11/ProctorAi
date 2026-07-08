// ============================================================
// streamStore.js — Module-level singleton for MediaStream
// ============================================================
// The History API (used by react-router navigate state) cannot
// serialize MediaStream objects — it throws a DataCloneError.
// This module stores the stream as a plain JS variable that
// persists for the lifetime of the page session.
// ============================================================

let _stream = null;

export function setStream(stream) {
  _stream = stream;
}

export function getStream() {
  return _stream;
}

export function clearStream() {
  if (_stream) {
    _stream.getTracks().forEach(t => t.stop());
  }
  _stream = null;
}
