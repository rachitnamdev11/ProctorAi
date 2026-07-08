import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function LandingPage() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  function handleStart(e) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) { setError('Please enter your full name to continue.'); return; }
    if (trimmed.length < 2) { setError('Name must be at least 2 characters.'); return; }
    navigate('/permission', { state: { studentName: trimmed } });
  }

  return (
    <div style={s.page}>
      {/* Top bar */}
      <nav style={s.nav}>
        <div style={s.logo}>
          <EyeIcon />
          <span style={s.logoText}>ProctorAI</span>
        </div>
      </nav>

      {/* Center card */}
      <main style={s.main}>
        <div className="card fade-in" style={s.card}>

          {/* Header */}
          <div style={s.cardHeader}>
            <h1 style={s.title}>Online Examination</h1>
            <p style={s.subtitle}>Enter your name to begin. Your camera will be used for identity verification.</p>
          </div>

          <div className="divider" />

          {/* Form */}
          <form onSubmit={handleStart} style={s.form}>
            <div>
              <label className="label" htmlFor="student-name">Full Name</label>
              <input
                id="student-name"
                className="input"
                type="text"
                value={name}
                onChange={e => { setName(e.target.value); setError(''); }}
                placeholder="e.g. Rachit Namdev"
                autoComplete="off"
                autoFocus
              />
              {error && <p style={s.error}>{error}</p>}
            </div>

            {/* Info notice */}
            <div style={s.notice}>
              <InfoIcon />
              <span>Camera access is required for this exam. You will be prompted on the next screen.</span>
            </div>

            <button
              id="btn-start"
              type="submit"
              className="btn btn-primary btn-lg"
              style={{ width: '100%', marginTop: '4px' }}
            >
              Start Examination
            </button>
          </form>
        </div>

        {/* Footer note */}
        <p style={s.footerNote}>
          Monitored by ProctorAI · No video is stored or transmitted
        </p>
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
function InfoIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#6B7280" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: 1 }}>
      <circle cx="12" cy="12" r="10"/>
      <line x1="12" y1="8" x2="12" y2="12"/>
      <line x1="12" y1="16" x2="12.01" y2="16"/>
    </svg>
  );
}

/* ── Styles ─────────────────────────────────────────────────── */
const s = {
  page: {
    minHeight:     '100vh',
    display:       'flex',
    flexDirection: 'column',
    background:    '#0B0F1A',
  },
  nav: {
    height:       '52px',
    display:      'flex',
    alignItems:   'center',
    padding:      '0 24px',
    borderBottom: '1px solid #1F2937',
    flexShrink:   0,
  },
  logo: {
    display:    'flex',
    alignItems: 'center',
    gap:        '8px',
  },
  logoText: {
    fontWeight: 600,
    fontSize:   '15px',
    color:      '#F9FAFB',
    letterSpacing: '-0.01em',
  },
  main: {
    flex:           1,
    display:        'flex',
    flexDirection:  'column',
    alignItems:     'center',
    justifyContent: 'center',
    padding:        '40px 16px',
    gap:            '16px',
  },
  card: {
    width:   '100%',
    maxWidth: '400px',
    padding: '32px',
  },
  cardHeader: {
    marginBottom: '20px',
  },
  title: {
    fontSize:     '20px',
    fontWeight:   '700',
    marginBottom: '6px',
    color:        '#F9FAFB',
  },
  subtitle: {
    fontSize:   '13px',
    color:      '#6B7280',
    lineHeight: 1.6,
  },
  form: {
    display:       'flex',
    flexDirection: 'column',
    gap:           '16px',
  },
  error: {
    marginTop:  '6px',
    fontSize:   '12px',
    color:      '#EF4444',
  },
  notice: {
    display:    'flex',
    alignItems: 'flex-start',
    gap:        '8px',
    fontSize:   '12px',
    color:      '#6B7280',
    lineHeight: 1.5,
    padding:    '10px 12px',
    background: '#111827',
    border:     '1px solid #1F2937',
    borderRadius: '8px',
  },
  footerNote: {
    fontSize:  '12px',
    color:     '#374151',
    textAlign: 'center',
  },
};
