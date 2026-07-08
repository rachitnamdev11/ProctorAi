/**
 * Login.jsx — Organization Login Page
 */

import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import './auth.css';

// ── Eye icons ─────────────────────────────────────────────
const EyeIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

const EyeOffIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
    <line x1="1" y1="1" x2="23" y2="23" />
  </svg>
);

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [form,       setForm]       = useState({ email: '', password: '' });
  const [errors,     setErrors]     = useState({});
  const [globalErr,  setGlobalErr]  = useState('');
  const [showPw,     setShowPw]     = useState(false);
  const [loading,    setLoading]    = useState(false);

  // ── Field change handler ──────────────────────────────
  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(f => ({ ...f, [name]: value }));
    setErrors(er => ({ ...er, [name]: '' }));
    setGlobalErr('');
  };

  // ── Client-side validation ────────────────────────────
  const validate = () => {
    const errs = {};
    if (!form.email)   errs.email = 'Email is required.';
    else if (!/\S+@\S+\.\S+/.test(form.email)) errs.email = 'Enter a valid email.';
    if (!form.password) errs.password = 'Password is required.';
    return errs;
  };

  // ── Submit ────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }

    setLoading(true);
    try {
      await login(form.email, form.password);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const msg = err.response?.data?.detail
        || err.response?.data?.error
        || 'Login failed. Please try again.';
      setGlobalErr(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell">

      {/* ── Left Hero Panel ─────────────────────────────── */}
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
            AI-Powered Exam Proctoring
          </div>
          <h1 className="hero-title">
            Monitor exams with<br /><span>AI precision</span>
          </h1>
          <p className="hero-desc">
            Real-time webcam analysis using YOLOv8 and MediaPipe.
            Detect violations the instant they happen.
          </p>
          <div className="hero-stats">
            <div>
              <div className="hero-stat-value">99.2%</div>
              <div className="hero-stat-label">Detection accuracy</div>
            </div>
            <div>
              <div className="hero-stat-value">&lt;3s</div>
              <div className="hero-stat-label">Analysis latency</div>
            </div>
            <div>
              <div className="hero-stat-value">6+</div>
              <div className="hero-stat-label">Violation types</div>
            </div>
          </div>
        </div>

        <div className="hero-features">
          {[
            ['🎯', 'Phone & multi-face detection'],
            ['👁️', 'Head pose & gaze tracking'],
            ['⚡', 'Plug-and-play SDK integration'],
          ].map(([icon, text]) => (
            <div className="hero-feature" key={text}>
              <div className="hero-feature-icon">{icon}</div>
              {text}
            </div>
          ))}
        </div>
      </div>

      {/* ── Right Form Panel ────────────────────────────── */}
      <div className="auth-form-panel">
        <div className="auth-form-card">

          <div className="auth-form-header">
            <h2 className="auth-form-title">Welcome back</h2>
            <p className="auth-form-subtitle">
              Don't have an account?{' '}
              <Link to="/register">Create one free</Link>
            </p>
          </div>

          <form className="auth-form" onSubmit={handleSubmit} noValidate>

            {globalErr && (
              <div className="auth-error-banner" role="alert">{globalErr}</div>
            )}

            {/* Email */}
            <div className="auth-field">
              <label className="auth-label" htmlFor="login-email">Work email</label>
              <input
                id="login-email"
                className={`auth-input${errors.email ? ' input-error' : ''}`}
                type="email"
                name="email"
                placeholder="you@company.com"
                value={form.email}
                onChange={handleChange}
                autoComplete="email"
              />
              {errors.email && <p className="auth-field-error">{errors.email}</p>}
            </div>

            {/* Password */}
            <div className="auth-field">
              <label className="auth-label" htmlFor="login-password">Password</label>
              <div className="auth-input-wrap">
                <input
                  id="login-password"
                  className={`auth-input auth-input-pw${errors.password ? ' input-error' : ''}`}
                  type={showPw ? 'text' : 'password'}
                  name="password"
                  placeholder="••••••••"
                  value={form.password}
                  onChange={handleChange}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="pw-toggle"
                  onClick={() => setShowPw(v => !v)}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                >
                  {showPw ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              </div>
              {errors.password && <p className="auth-field-error">{errors.password}</p>}
            </div>

            {/* Extras row */}
            <div className="auth-extras">
              <label className="auth-checkbox-label">
                <input type="checkbox" /> Remember me
              </label>
              <Link to="/forgot-password" className="auth-forgot-link">Forgot password?</Link>
            </div>

            {/* Submit */}
            <button
              id="btn-login-submit"
              type="submit"
              className="auth-submit-btn"
              disabled={loading}
            >
              {loading ? <><span className="auth-spinner" /> Signing in…</> : 'Sign in'}
            </button>

          </form>
        </div>
      </div>
    </div>
  );
}
