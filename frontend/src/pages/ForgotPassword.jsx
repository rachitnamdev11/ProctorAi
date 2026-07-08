/**
 * ForgotPassword.jsx — UI Only (no backend wired yet)
 */

import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import './auth.css';

export default function ForgotPassword() {
  const [email,   setEmail]   = useState('');
  const [error,   setError]   = useState('');
  const [sent,    setSent]    = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email || !/\S+@\S+\.\S+/.test(email)) {
      setError('Enter a valid email address.');
      return;
    }
    setError('');
    setLoading(true);
    // Simulate a brief delay (UI only — no backend endpoint yet)
    setTimeout(() => {
      setLoading(false);
      setSent(true);
    }, 1200);
  };

  return (
    <div className="auth-shell">

      {/* ── Hero ─────────────────────────────────────────── */}
      <div className="auth-hero">
        <div className="auth-hero-grid" />
        <div className="hero-brand">
          <div className="hero-brand-icon">
            <svg viewBox="0 0 24 24"><path d="M12 2a5 5 0 1 0 0 10A5 5 0 0 0 12 2zm0 12c-5.33 0-8 2.67-8 4v2h16v-2c0-1.33-2.67-4-8-4z"/></svg>
          </div>
          <span className="hero-brand-name">ProctorAI</span>
        </div>

        <div className="hero-content">
          <div className="hero-badge">
            <span className="hero-badge-dot" />
            Account recovery
          </div>
          <h1 className="hero-title">
            Forgot your<br /><span>password?</span>
          </h1>
          <p className="hero-desc">
            No worries. Enter your registered email and we'll send you
            a secure reset link within minutes.
          </p>
        </div>

        <div className="hero-features">
          {[
            ['🔐', 'Secure reset link via email'],
            ['⏱️', 'Link expires in 1 hour'],
            ['🛡️', 'Your data stays protected'],
          ].map(([icon, text]) => (
            <div className="hero-feature" key={text}>
              <div className="hero-feature-icon">{icon}</div>
              {text}
            </div>
          ))}
        </div>
      </div>

      {/* ── Form ──────────────────────────────────────────── */}
      <div className="auth-form-panel">
        <div className="auth-form-card">

          <div className="auth-form-header">
            <h2 className="auth-form-title">Reset password</h2>
            <p className="auth-form-subtitle">
              Remembered it? <Link to="/login">Back to sign in</Link>
            </p>
          </div>

          {sent ? (
            <div className="auth-success-box">
              <div className="auth-success-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>
              <h3 className="auth-success-title">Check your inbox</h3>
              <p className="auth-success-msg">
                We sent a password reset link to <strong style={{ color: '#f1f5f9' }}>{email}</strong>.
                The link expires in 1 hour.
              </p>
              <Link
                to="/login"
                style={{
                  display: 'inline-block',
                  marginTop: '1rem',
                  fontSize: '0.82rem',
                  color: '#818cf8',
                  textDecoration: 'none',
                }}
              >
                ← Back to sign in
              </Link>
            </div>
          ) : (
            <form className="auth-form" onSubmit={handleSubmit} noValidate>

              {error && (
                <div className="auth-error-banner" role="alert">{error}</div>
              )}

              <div className="auth-field">
                <label className="auth-label" htmlFor="forgot-email">Registered email</label>
                <input
                  id="forgot-email"
                  className={`auth-input${error ? ' input-error' : ''}`}
                  type="email"
                  placeholder="you@company.com"
                  value={email}
                  onChange={e => { setEmail(e.target.value); setError(''); }}
                  autoComplete="email"
                />
              </div>

              <button
                id="btn-forgot-submit"
                type="submit"
                className="auth-submit-btn"
                disabled={loading}
              >
                {loading
                  ? <><span className="auth-spinner" /> Sending…</>
                  : 'Send reset link'}
              </button>

            </form>
          )}
        </div>
      </div>
    </div>
  );
}
