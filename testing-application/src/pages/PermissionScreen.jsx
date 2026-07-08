import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { setStream as saveStream } from '../streamStore.js';

export default function PermissionScreen() {
  const navigate     = useNavigate();
  const location     = useLocation();
  const studentName  = location.state?.studentName;
  const [status,  setStatus]  = useState('idle'); // idle | requesting | granted | denied
  const [stream,  setStream]  = useState(null);

  if (!studentName) { navigate('/'); return null; }

  async function requestCamera() {
    setStatus('requesting');
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      setStream(s);
      setStatus('granted');
    } catch {
      setStatus('denied');
    }
  }

  function proceedToExam() {
    saveStream(stream);
    navigate('/exam', { state: { studentName }, replace: true });
  }

  return (
    <div style={s.page}>
      {/* Nav */}
      <nav style={s.nav}>
        <div style={s.logo}>
          <EyeIcon />
          <span style={s.logoText}>ProctorAI</span>
        </div>
        <span style={s.navName}>{studentName}</span>
      </nav>

      <main style={s.main}>
        <div className="card fade-in" style={s.card}>

          {/* Camera icon */}
          <div style={s.iconWrap}>
            <CameraIcon color={
              status === 'granted' ? '#10B981' :
              status === 'denied'  ? '#EF4444' :
              '#3B82F6'
            } />
          </div>

          <h2 style={s.title}>Camera Permission</h2>
          <p style={s.desc}>
            This exam requires camera access for online proctoring. Your video is processed locally — no footage is stored.
          </p>

          {/* Requirements */}
          <div style={s.reqs}>
            {[
              'Sit in a well-lit area facing the camera',
              'Ensure no other people are present',
              'Keep your phone away from your desk',
              'Do not switch browser tabs during the exam',
            ].map((req, i) => (
              <div key={i} style={s.reqRow}>
                <CheckIcon />
                <span style={s.reqText}>{req}</span>
              </div>
            ))}
          </div>

          {/* Status / action */}
          {status === 'idle' && (
            <button id="btn-allow-camera" className="btn btn-primary btn-lg" style={s.fullBtn} onClick={requestCamera}>
              Allow Camera Access
            </button>
          )}
          {status === 'requesting' && (
            <div style={s.statusRow}>
              <span style={s.spinner} />
              <span style={{ color: '#6B7280', fontSize: '13px' }}>Waiting for permission…</span>
            </div>
          )}
          {status === 'granted' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={s.successRow}>
                <span style={{ color: '#10B981', fontSize: '13px', fontWeight: 500 }}>✓ Camera access granted</span>
              </div>
              <button id="btn-begin-exam" className="btn btn-primary btn-lg" style={s.fullBtn} onClick={proceedToExam}>
                Begin Examination
              </button>
            </div>
          )}
          {status === 'denied' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={s.errorRow}>
                <span style={{ color: '#EF4444', fontSize: '13px' }}>Camera access denied. Please allow camera in your browser settings and try again.</span>
              </div>
              <button className="btn btn-outline" style={s.fullBtn} onClick={requestCamera}>
                Try Again
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

/* ── Icons ─────────────────────────────────────────────────── */
function EyeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
      <circle cx="12" cy="12" r="3"/>
    </svg>
  );
}
function CameraIcon({ color }) {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
      <circle cx="12" cy="13" r="4"/>
    </svg>
  );
}
function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <polyline points="20 6 9 17 4 12"/>
    </svg>
  );
}

/* ── Styles ─────────────────────────────────────────────────── */
const s = {
  page: {
    minHeight:     '100vh',
    background:    '#0B0F1A',
    display:       'flex',
    flexDirection: 'column',
  },
  nav: {
    height:         '52px',
    display:        'flex',
    alignItems:     'center',
    justifyContent: 'space-between',
    padding:        '0 24px',
    borderBottom:   '1px solid #1F2937',
  },
  logo: { display: 'flex', alignItems: 'center', gap: '8px' },
  logoText: { fontWeight: 600, fontSize: '15px', color: '#F9FAFB', letterSpacing: '-0.01em' },
  navName: { fontSize: '13px', color: '#6B7280' },
  main: {
    flex:           1,
    display:        'flex',
    alignItems:     'center',
    justifyContent: 'center',
    padding:        '40px 16px',
  },
  card: {
    width:     '100%',
    maxWidth:  '420px',
    padding:   '32px',
  },
  iconWrap: {
    width:        '52px',
    height:       '52px',
    borderRadius: '12px',
    background:   '#1A2235',
    border:       '1px solid #1F2937',
    display:      'flex',
    alignItems:   'center',
    justifyContent: 'center',
    marginBottom: '20px',
    transition:   'border-color 0.2s',
  },
  title: { marginBottom: '8px' },
  desc: {
    fontSize:     '13px',
    color:        '#6B7280',
    lineHeight:   1.6,
    marginBottom: '20px',
  },
  reqs: {
    display:       'flex',
    flexDirection: 'column',
    gap:           '10px',
    padding:       '16px',
    background:    '#0B0F1A',
    border:        '1px solid #1F2937',
    borderRadius:  '8px',
    marginBottom:  '20px',
  },
  reqRow: { display: 'flex', alignItems: 'flex-start', gap: '10px' },
  reqText: { fontSize: '13px', color: '#9CA3AF', lineHeight: 1.5 },
  fullBtn: { width: '100%' },
  statusRow: {
    display:    'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap:        '10px',
    padding:    '12px',
    background: '#0B0F1A',
    border:     '1px solid #1F2937',
    borderRadius: '8px',
  },
  spinner: {
    display:    'inline-block',
    width:      '14px',
    height:     '14px',
    border:     '2px solid #1F2937',
    borderTop:  '2px solid #3B82F6',
    borderRadius: '50%',
    animation:  'spin 0.7s linear infinite',
  },
  successRow: {
    padding:    '10px 14px',
    background: 'rgba(16,185,129,0.07)',
    border:     '1px solid rgba(16,185,129,0.2)',
    borderRadius: '8px',
    textAlign:  'center',
  },
  errorRow: {
    padding:    '10px 14px',
    background: 'rgba(239,68,68,0.07)',
    border:     '1px solid rgba(239,68,68,0.2)',
    borderRadius: '8px',
    textAlign:  'center',
  },
};
