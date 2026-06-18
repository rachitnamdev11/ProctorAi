/**
 * ==============================================================
 *  ProctorAI SDK - Reusable Integration Library
 *  File: sdk/proctor-sdk.js
 *
 *  This SDK can be included in ANY online exam platform to add
 *  AI-powered cheating detection.
 *
 *  Usage:
 *    <script src="proctor-sdk.js"></script>
 *    <script>
 *      ProctorAI.init({
 *        apiUrl: "http://localhost:5001",  // Node.js backend URL
 *        interval: 3000,                  // Capture every 3 seconds
 *        renderPreview: true,             // Show floating camera widget
 *        onDetection: function(result) {
 *          if (result.cheating) {
 *            alert("Cheating detected: " + result.message);
 *          }
 *        }
 *      });
 *    </script>
 * ==============================================================
 */

const ProctorAI = (function () {
  // ── Private state ────────────────────────────────────────
  let _config = {};
  let _videoStream = null;
  let _videoElement = null;
  let _canvasElement = null;
  let _intervalId = null;
  let _previewContainer = null;
  let _isRunning = false;
  let _sessionId = null;
  let _violationCount = 0;

  // ── Default configuration ────────────────────────────────
  const DEFAULTS = {
    apiUrl: "http://localhost:5001",    // Backend API base URL
    interval: 3000,                     // Frame capture interval in ms
    renderPreview: true,                // Show floating camera preview widget
    imageQuality: 0.7,                  // JPEG compression quality (0.0 - 1.0)
    onDetection: null,                  // Callback: fn(result)
    onError: null,                      // Callback: fn(error)
    sessionId: null,                    // Optional exam session ID
  };

  // ── Helper: Generate a random session ID ─────────────────
  function _generateSessionId() {
    return "session_" + Math.random().toString(36).substring(2, 10) + "_" + Date.now();
  }

  // ── Helper: Capture frame from video as base64 ───────────
  /**
   * Takes the current frame from the video stream,
   * draws it on a hidden canvas, and returns it as a base64 JPEG string.
   */
  function _captureFrame() {
    if (!_videoElement || !_canvasElement) return null;

    const video = _videoElement;
    const canvas = _canvasElement;

    // Set canvas dimensions to match video
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;

    // Draw the current video frame onto the canvas
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    // Export canvas as base64 JPEG (more efficient than PNG)
    return canvas.toDataURL("image/jpeg", _config.imageQuality);
  }

  // ── Helper: Send frame to backend API ────────────────────
  /**
   * Sends a base64-encoded frame to the Node.js backend.
   * The backend will forward it to the Python AI service.
   */
  async function _sendFrame(base64Image) {
    try {
      const response = await fetch(`${_config.apiUrl}/api/proctor/detect`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image: base64Image,
          sessionId: _sessionId,
        }),
      });

      if (!response.ok) {
        throw new Error(`Server returned ${response.status}: ${response.statusText}`);
      }

      const result = await response.json();

      // Update violation count
      if (result.cheating) {
        _violationCount++;
        _updatePreviewStatus(true, result.message);
      } else {
        _updatePreviewStatus(false, result.message);
      }

      // Fire the user-defined callback
      if (typeof _config.onDetection === "function") {
        _config.onDetection(result);
      }

      return result;
    } catch (error) {
      console.error("[ProctorAI SDK] Error sending frame:", error.message);
      if (typeof _config.onError === "function") {
        _config.onError(error);
      }
    }
  }

  // ── Helper: Update the preview widget status indicator ───
  function _updatePreviewStatus(isCheating, message) {
    if (!_previewContainer) return;

    const statusDot = _previewContainer.querySelector(".proctor-status-dot");
    const statusText = _previewContainer.querySelector(".proctor-status-text");
    const countBadge = _previewContainer.querySelector(".proctor-violation-count");

    if (statusDot) {
      statusDot.style.backgroundColor = isCheating ? "#ef4444" : "#22c55e";
    }
    if (statusText) {
      statusText.textContent = isCheating ? " ALERT" : " MONITORING";
      statusText.style.color = isCheating ? "#ef4444" : "#22c55e";
    }
    if (countBadge) {
      countBadge.textContent = `${_violationCount} violations`;
      countBadge.style.display = _violationCount > 0 ? "block" : "none";
    }

    // Flash the border on violation
    if (isCheating && _previewContainer) {
      _previewContainer.style.border = "2px solid #ef4444";
      _previewContainer.style.boxShadow = "0 0 15px rgba(239, 68, 68, 0.5)";
      setTimeout(() => {
        if (_previewContainer) {
          _previewContainer.style.border = "2px solid rgba(255,255,255,0.15)";
          _previewContainer.style.boxShadow = "0 8px 32px rgba(0,0,0,0.4)";
        }
      }, 1500);
    }
  }

  // ── Helper: Create floating camera preview widget ─────────
  /**
   * Creates and injects a floating picture-in-picture style widget
   * in the bottom-right corner of the page. This shows the live
   * webcam feed and current monitoring status.
   */
  function _createPreviewWidget(videoElement) {
    // Remove old widget if it exists
    const old = document.getElementById("proctor-ai-widget");
    if (old) old.remove();

    // Inject CSS styles once
    if (!document.getElementById("proctor-ai-styles")) {
      const style = document.createElement("style");
      style.id = "proctor-ai-styles";
      style.textContent = `
        #proctor-ai-widget {
          position: fixed;
          bottom: 20px;
          right: 20px;
          width: 200px;
          background: rgba(15, 15, 25, 0.92);
          backdrop-filter: blur(10px);
          border: 2px solid rgba(255,255,255,0.15);
          border-radius: 16px;
          box-shadow: 0 8px 32px rgba(0,0,0,0.4);
          z-index: 99999;
          overflow: hidden;
          font-family: 'Inter', -apple-system, sans-serif;
          transition: border 0.3s ease, box-shadow 0.3s ease;
          cursor: move;
          user-select: none;
        }
        #proctor-ai-widget .proctor-header {
          padding: 8px 10px;
          display: flex;
          align-items: center;
          gap: 6px;
          background: rgba(255,255,255,0.05);
          border-bottom: 1px solid rgba(255,255,255,0.08);
        }
        #proctor-ai-widget .proctor-logo {
          font-size: 11px;
          font-weight: 700;
          color: #a78bfa;
          letter-spacing: 0.5px;
        }
        #proctor-ai-widget .proctor-status-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #22c55e;
          animation: pulse-dot 2s infinite;
          margin-left: auto;
          transition: background 0.3s ease;
        }
        @keyframes pulse-dot {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.4; }
        }
        #proctor-ai-widget video {
          width: 100%;
          height: 112px;
          object-fit: cover;
          display: block;
        }
        #proctor-ai-widget .proctor-footer {
          padding: 6px 10px;
          display: flex;
          flex-direction: column;
          gap: 2px;
        }
        #proctor-ai-widget .proctor-status-text {
          font-size: 10px;
          font-weight: 600;
          color: #22c55e;
          transition: color 0.3s ease;
        }
        #proctor-ai-widget .proctor-violation-count {
          display: none;
          font-size: 9px;
          color: #fbbf24;
          font-weight: 500;
        }
      `;
      document.head.appendChild(style);
    }

    // Build widget HTML
    const widget = document.createElement("div");
    widget.id = "proctor-ai-widget";
    widget.innerHTML = `
      <div class="proctor-header">
        <span class="proctor-logo"> ProctorAI</span>
        <div class="proctor-status-dot"></div>
      </div>
      <div class="proctor-footer">
        <span class="proctor-status-text"> MONITORING</span>
        <span class="proctor-violation-count">0 violations</span>
      </div>
    `;

    // Insert the video element before the footer
    const footer = widget.querySelector(".proctor-footer");
    widget.insertBefore(videoElement, footer);

    document.body.appendChild(widget);
    _previewContainer = widget;

    // Make widget draggable
    _makeDraggable(widget);

    return widget;
  }

  // ── Helper: Make an element draggable ────────────────────
  function _makeDraggable(el) {
    let isDragging = false;
    let startX, startY, startLeft, startBottom;

    el.addEventListener("mousedown", (e) => {
      isDragging = true;
      startX = e.clientX;
      startY = e.clientY;
      const rect = el.getBoundingClientRect();
      startLeft = rect.left;
      startBottom = window.innerHeight - rect.bottom;
    });

    document.addEventListener("mousemove", (e) => {
      if (!isDragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      el.style.left = `${startLeft + dx}px`;
      el.style.bottom = `${startBottom - dy}px`;
      el.style.right = "auto";
    });

    document.addEventListener("mouseup", () => {
      isDragging = false;
    });
  }

  // ── Public API ────────────────────────────────────────────

  /**
   * ProctorAI.init(config)
   *
   * Initializes the proctoring system.
   *
   * @param {object} config - Configuration options:
   *   - apiUrl {string}       Backend URL (default: http://localhost:5001)
   *   - interval {number}     Capture interval in ms (default: 3000)
   *   - renderPreview {bool}  Show camera widget (default: true)
   *   - imageQuality {number} JPEG quality 0-1 (default: 0.7)
   *   - sessionId {string}    Exam session ID (default: auto-generated)
   *   - onDetection {fn}      Callback fired on each detection result
   *   - onError {fn}          Callback fired on network errors
   */
  async function init(config = {}) {
    // Merge user config with defaults
    _config = { ...DEFAULTS, ...config };
    _sessionId = _config.sessionId || _generateSessionId();
    _violationCount = 0;

    console.log(`[ProctorAI SDK] Initializing...`);
    console.log(`[ProctorAI SDK] Session ID: ${_sessionId}`);
    console.log(`[ProctorAI SDK] API URL: ${_config.apiUrl}`);
    console.log(`[ProctorAI SDK] Capture interval: ${_config.interval}ms`);

    // ── Step 1: Request camera access ─────────────────────
    try {
      _videoStream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: "user" },
        audio: false,
      });
    } catch (err) {
      const error = new Error("Camera access denied: " + err.message);
      console.error("[ProctorAI SDK]", error.message);
      if (typeof _config.onError === "function") _config.onError(error);
      return;
    }

    // ── Step 2: Create hidden video element ───────────────
    _videoElement = document.createElement("video");
    _videoElement.srcObject = _videoStream;
    _videoElement.autoplay = true;
    _videoElement.muted = true;
    _videoElement.playsInline = true;

    // ── Step 3: Create hidden canvas for frame capture ────
    _canvasElement = document.createElement("canvas");
    _canvasElement.style.display = "none";
    document.body.appendChild(_canvasElement);

    // Wait for video to be ready
    await new Promise((resolve) => {
      _videoElement.onloadedmetadata = resolve;
    });

    // ── Step 4: Render camera preview widget (optional) ───
    if (_config.renderPreview) {
      _createPreviewWidget(_videoElement);
    } else {
      // Still need to attach video to DOM for it to play
      _videoElement.style.display = "none";
      document.body.appendChild(_videoElement);
    }

    // ── Step 5: Start periodic frame capture ──────────────
    _isRunning = true;
    _intervalId = setInterval(async () => {
      if (!_isRunning) return;

      const frame = _captureFrame();
      if (frame) {
        await _sendFrame(frame);
      }
    }, _config.interval);

    console.log(`[ProctorAI SDK]  Monitoring started!`);
  }

  /**
   * ProctorAI.stop()
   *
   * Stops the proctoring system, cleans up camera stream and widgets.
   */
  function stop() {
    _isRunning = false;

    // Clear capture interval
    if (_intervalId) {
      clearInterval(_intervalId);
      _intervalId = null;
    }

    // Stop camera stream tracks
    if (_videoStream) {
      _videoStream.getTracks().forEach((track) => track.stop());
      _videoStream = null;
    }

    // Remove preview widget
    if (_previewContainer) {
      _previewContainer.remove();
      _previewContainer = null;
    }

    // Remove canvas
    if (_canvasElement) {
      _canvasElement.remove();
      _canvasElement = null;
    }

    console.log("[ProctorAI SDK] ⏹ Monitoring stopped.");
  }

  /**
   * ProctorAI.getViolationCount()
   * Returns the number of violations detected in this session.
   */
  function getViolationCount() {
    return _violationCount;
  }

  /**
   * ProctorAI.isRunning()
   * Returns true if proctoring is currently active.
   */
  function isRunning() {
    return _isRunning;
  }

  // Expose public API
  return { init, stop, getViolationCount, isRunning };
})();

// Export for both CommonJS and ES module environments
if (typeof module !== "undefined" && module.exports) {
  module.exports = ProctorAI;
}
