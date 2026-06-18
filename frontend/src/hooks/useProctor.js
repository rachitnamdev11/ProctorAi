/**
 * ==============================================================
 *  useProctor Hook
 *  File: src/hooks/useProctor.js
 *
 *  Custom React hook that encapsulates all proctoring logic:
 *    - Webcam access and streaming
 *    - Periodic frame capture using canvas
 *    - API call to Node.js backend
 *    - Returning detection state to components
 * ==============================================================
 */

import { useState, useEffect, useRef, useCallback } from 'react';

// ── Configuration ──────────────────────────────────────────
// API_URL: the Node.js backend that acts as a proxy to Python AI.
// The simple /detect alias works just like /api/proctor/detect.
const API_URL = 'http://localhost:5001'; // Node.js backend
const CAPTURE_INTERVAL_MS = 3000;        // Capture frame every 3 seconds
const IMAGE_QUALITY = 0.75;              // JPEG quality for captured frames

/**
 * useProctor()
 *
 * Returns:
 *  - videoRef        → Attach to <video> element for live feed
 *  - isMonitoring    → Boolean: is proctoring currently active?
 *  - isCheating      → Boolean: was cheating detected in last check?
 *  - detections      → Array of detected objects [{label, confidence, box}]
 *  - message         → String: AI service message about current status
 *  - violationLog    → Array of all past violations with timestamps
 *  - violationCount  → Number: total violations detected this session
 *  - lastScreenshot  → Filename of the last saved screenshot (if any)
 *  - startMonitoring → Function: start the proctoring session
 *  - stopMonitoring  → Function: stop the proctoring session
 *  - error           → String: any error message (e.g., camera denied)
 */
export function useProctor() {
  // ── Refs ─────────────────────────────────────────────────
  const videoRef = useRef(null);       // Reference to <video> DOM element
  const canvasRef = useRef(null);      // Hidden canvas for frame capture
  const streamRef = useRef(null);      // Camera MediaStream reference
  const intervalRef = useRef(null);    // setInterval reference for cleanup

  // ── State ─────────────────────────────────────────────────
  const [isMonitoring, setIsMonitoring] = useState(false);
  const [isCheating, setIsCheating] = useState(false);
  const [detections, setDetections] = useState([]);
  const [message, setMessage] = useState('Proctoring not started');
  const [violationLog, setViolationLog] = useState([]);
  const [violationCount, setViolationCount] = useState(0);
  const [lastScreenshot, setLastScreenshot] = useState(null);
  const [error, setError] = useState(null);
  const [isConnected, setIsConnected] = useState(false); // Backend reachable?
  const [checksCount, setChecksCount] = useState(0);     // Total checks run

  // ── Check backend connectivity on mount ───────────────────
  // Hits GET /api/health on the Node.js backend.
  // Sets isConnected so the UI can warn if the backend is offline.
  useEffect(() => {
    fetch(`${API_URL}/api/health`)
      .then(res => res.json())
      .then(() => setIsConnected(true))
      .catch(() => setIsConnected(false));
  }, []);

  // ── Helper: Capture current video frame as base64 ─────────
  const captureFrame = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2) return null;

    // Match canvas size to video dimensions
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;

    // Draw current video frame onto canvas
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    // Return as base64 JPEG string
    return canvas.toDataURL('image/jpeg', IMAGE_QUALITY);
  }, []);

  // ── Helper: Send frame to Node.js backend ─────────────────
  //
  // Uses fetch + FormData (like an HTML file upload).
  // The Node.js backend's multer middleware reads the 'frame' field.
  //
  const sendFrame = useCallback(async (base64DataUrl) => {
    try {
      // Convert base64 data URL → Blob → FormData
      const res_blob = await fetch(base64DataUrl);
      const blob = await res_blob.blob();

      // Build FormData — field name 'frame' matches multer config in detectRoute.js
      const formData = new FormData();
      formData.append('frame', blob, 'frame.jpg');
      formData.append('sessionId', 'react-session');

      // POST to the /detect alias on the Node.js backend
      const res = await fetch(`${API_URL}/detect`, {
        method: 'POST',
        body:   formData,
        // Do NOT set Content-Type — the browser handles it for FormData
      });

      if (!res.ok) throw new Error(`Backend returned ${res.status}`);

      const data = await res.json();

      // ── Update state with detection results ───────────────
      setIsCheating(data.cheating);
      setDetections(data.detections || []);
      setMessage(data.message);
      setChecksCount(prev => prev + 1);

      if (data.screenshot) {
        setLastScreenshot(data.screenshot);
      }

      // ── Log violations ────────────────────────────────────
      if (data.cheating) {
        const violation = {
          id:         Date.now(),
          timestamp:  new Date().toLocaleTimeString(),
          message:    data.message,
          // data.objects is a plain string array: ['face', 'phone']
          objects:    data.objects || [],
          screenshot: data.screenshot,
        };

        setViolationLog(prev => [violation, ...prev]); // newest first
        setViolationCount(prev => prev + 1);
      }

      setError(null); // Clear any previous error on success
    } catch (err) {
      // Don't crash the interval — just log the error
      setError(`Connection error: ${err.message}. Is the Node.js backend running?`);
      console.error('[useProctor] sendFrame error:', err.message);
    }
  }, []);

  // ── Start proctoring ──────────────────────────────────────
  const startMonitoring = useCallback(async () => {
    setError(null);

    // Request camera access
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: 'user' },
        audio: false,
      });

      streamRef.current = stream;

      // Attach stream to the video element
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setIsMonitoring(true);
      setMessage('Monitoring started. All clear...');

      // Begin periodic frame capture
      // captureFrame() returns a base64 data URL (e.g. "data:image/jpeg;base64,...")
      // We pass it straight to sendFrame which converts it to FormData
      intervalRef.current = setInterval(async () => {
        const frame = captureFrame();
        if (frame) await sendFrame(frame);
      }, CAPTURE_INTERVAL_MS);

    } catch (err) {
      if (err.name === 'NotAllowedError') {
        setError('Camera access was denied. Please allow camera permissions and try again.');
      } else {
        setError(`Failed to access camera: ${err.message}`);
      }
    }
  }, [captureFrame, sendFrame]);

  // ── Stop proctoring ───────────────────────────────────────
  const stopMonitoring = useCallback(() => {
    // Clear interval
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    // Stop all camera tracks
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }

    // Clear video source
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    setIsMonitoring(false);
    setIsCheating(false);
    setMessage('Monitoring stopped.');
  }, []);

  // ── Cleanup on component unmount ──────────────────────────
  useEffect(() => {
    return () => {
      stopMonitoring();
    };
  }, [stopMonitoring]);

  return {
    videoRef,
    canvasRef,
    isMonitoring,
    isCheating,
    detections,
    message,
    violationLog,
    violationCount,
    lastScreenshot,
    checksCount,
    isConnected,
    error,
    startMonitoring,
    stopMonitoring,
  };
}
