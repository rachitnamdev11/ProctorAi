// ============================================================
// ProctorMonitor.jsx
// ============================================================
// Plug-and-play Proctor AI consumer.
//
// This component:
//   1. Accepts an already-granted MediaStream (stream prop)
//   2. Renders a small live webcam preview
//   3. Every 3 seconds: captures a frame → POSTs to Node backend
//   4. On each response: calls onEvent(result) with the raw AI output
//
// It does NOT contain any detection logic.
// All detection is handled by the existing Proctor AI at:
//   POST http://localhost:5001/detect
// ============================================================

import React, { useRef, useEffect, useCallback, useState } from 'react';

// ── ProctorAI Application Credentials (from .env) ────────────
// These are read at build time by Vite (VITE_ prefix required).
// The public API key is safe to embed client-side.
// The secret key is sensitive — keep .env out of version control.
const PROCTOR_API_URL = import.meta.env.VITE_PROCTOR_API_URL || 'http://localhost:5001';
const API_KEY         = import.meta.env.VITE_API_KEY         || '';
const SECRET_KEY      = import.meta.env.VITE_SECRET_KEY      || '';

const DETECT_URL       = `${PROCTOR_API_URL}/detect`;
const CAPTURE_INTERVAL = 3000; // ms

export default function ProctorMonitor({ stream, sessionId, onEvent, isActive }) {
  const videoRef    = useRef(null);
  const canvasRef   = useRef(null);
  const intervalRef = useRef(null);
  const sendingRef  = useRef(false);

  const [lastStatus, setLastStatus] = useState('SAFE');
  const [frameCount, setFrameCount] = useState(0);
  const [isSending,  setIsSending]  = useState(false);

  // ── Attach stream to <video> ─────────────────────────────
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !stream) return;
    if (video.srcObject !== stream) {
      video.srcObject = stream;
      video.play().catch(() => {});
    }
    return () => {
      video.srcObject = null;
    };
  }, [stream]);

  // ── Capture frame and send to Proctor AI ─────────────────
  const captureAndSend = useCallback(async () => {
    if (sendingRef.current || !isActive) return;

    const video  = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !video.srcObject || video.readyState < 2) return;

    try {
      sendingRef.current = true;
      setIsSending(true);

      // Draw current video frame to hidden canvas
      canvas.width  = video.videoWidth  || 640;
      canvas.height = video.videoHeight || 480;
      canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);

      // Convert to Blob (JPEG, 85% quality)
      const blob = await new Promise(resolve =>
        canvas.toBlob(resolve, 'image/jpeg', 0.85)
      );

      // Build FormData — field names must match multer config in Node backend
      const formData = new FormData();
      formData.append('frame',     blob, 'frame.jpg');
      formData.append('sessionId', sessionId || 'proctor-session');

      // POST to existing Node backend with application credentials in headers
      const res = await fetch(DETECT_URL, {
        method:  'POST',
        headers: {
          // Authenticate as a registered ProctorAI application
          'x-api-key':    API_KEY,
          'x-secret-key': SECRET_KEY,
          // NOTE: Do NOT set Content-Type here — browser sets it automatically
          //       with the correct multipart boundary for FormData
        },
        body: formData,
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const data = await res.json();

      // Update local status display
      setLastStatus(data.status || 'SAFE');
      setFrameCount(c => c + 1);

      // Bubble the raw AI result up to ExamScreen
      if (onEvent) onEvent(data);

    } catch (err) {
      console.warn('[ProctorMonitor] Detection error:', err.message);
      // Silently fail — don't disrupt the student's exam
    } finally {
      sendingRef.current = false;
      setIsSending(false);
    }
  }, [isActive, sessionId, onEvent]);

  // ── Start / stop interval when isActive changes ──────────
  useEffect(() => {
    if (!isActive) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    // Send first frame immediately, then every CAPTURE_INTERVAL ms
    captureAndSend();
    intervalRef.current = setInterval(captureAndSend, CAPTURE_INTERVAL);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [isActive, captureAndSend]);

  // ── Cleanup on unmount ────────────────────────────────────
  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <span style={styles.headerTitle}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ flexShrink: 0 }}>
            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
            <circle cx="12" cy="13" r="4"/>
          </svg>
          Live Monitoring
        </span>
        {/* Dot status */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
          <span style={{
            width: '6px', height: '6px', borderRadius: '50%',
            background: lastStatus === 'CHEATING' ? '#EF4444' : lastStatus === 'SUSPICIOUS' ? '#F59E0B' : '#10B981',
            transition: 'background 0.3s',
          }} />
          <span style={{ fontSize: '11px', fontWeight: 600, color: '#6B7280', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            {lastStatus === 'CHEATING' ? 'Cheating' : lastStatus === 'SUSPICIOUS' ? 'Alert' : 'Live'}
          </span>
        </div>
      </div>

      {/* Video */}
      <div style={styles.videoWrapper}>
        <video ref={videoRef} autoPlay muted playsInline style={styles.video} />
        <div style={styles.recBadge}>
          <span style={styles.recDot} />
          REC
        </div>
      </div>

      <canvas ref={canvasRef} style={{ display: 'none' }} />

      {/* Footer */}
      <div style={styles.footer}>
        <span style={styles.footerItem}>{frameCount} frames analyzed</span>
        <span style={styles.footerItem}>{isSending ? 'Analyzing…' : 'Monitoring active'}</span>
      </div>
    </div>
  );
}

const styles = {
  container: {
    background:   '#111827',
    border:       '1px solid #1F2937',
    borderRadius: '10px',
    overflow:     'hidden',
  },
  header: {
    display:        'flex',
    alignItems:     'center',
    justifyContent: 'space-between',
    padding:        '10px 14px',
    borderBottom:   '1px solid #1F2937',
  },
  headerTitle: {
    display:    'flex',
    alignItems: 'center',
    gap:        '6px',
    fontSize:   '11px',
    fontWeight: '600',
    color:      '#6B7280',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
  },
  videoWrapper: {
    position:    'relative',
    background:  '#0B0F1A',
    aspectRatio: '4/3',
    overflow:    'hidden',
  },
  video: {
    width:     '100%',
    height:    '100%',
    objectFit: 'cover',
    display:   'block',
    transform: 'scaleX(-1)',
  },
  recBadge: {
    position:    'absolute',
    top:         '8px',
    left:        '8px',
    display:     'flex',
    alignItems:  'center',
    gap:         '5px',
    background:  'rgba(0,0,0,0.55)',
    borderRadius: '4px',
    padding:     '3px 7px',
    fontSize:    '10px',
    fontWeight:  '700',
    color:       '#fff',
    letterSpacing: '0.06em',
  },
  recDot: {
    display:      'block',
    width:        '6px',
    height:       '6px',
    borderRadius: '50%',
    background:   '#EF4444',
  },
  footer: {
    display:        'flex',
    justifyContent: 'space-between',
    padding:        '8px 14px',
    borderTop:      '1px solid #1F2937',
  },
  footerItem: {
    fontSize: '11px',
    color:    '#4B5563',
  },
};
