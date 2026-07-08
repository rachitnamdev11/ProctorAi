/**
 * Register.jsx — Organization Registration Page
 */

import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import './auth.css';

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

// ── Password strength ────────────────────────────────────
function getStrength(pw) {
  let score = 0;
  if (pw.length >= 8)              score++;
  if (/[A-Z]/.test(pw))           score++;
  if (/[0-9]/.test(pw))           score++;
  if (/[^A-Za-z0-9]/.test(pw))   score++;
  return score; // 0–4
}

const STRENGTH_LABEL = ['', 'Weak', 'Fair', 'Good', 'Strong'];
const STRENGTH_COLOR = ['', '#ef4444', '#f59e0b', '#6366f1', '#10b981'];

export default function Register() {
  const navigate = useNavigate();
  const { register } = useAuth();

  const [form, setForm] = useState({
    name: '', companyName: '', email: '', password: '', confirmPassword: '',
  });
  const [errors,    setErrors]    = useState({});
  const [globalErr, setGlobalErr] = useState('');
  const [showPw,    setShowPw]    = useState(false);
  const [showCPw,   setShowCPw]   = useState(false);
  const [loading,   setLoading]   = useState(false);

  const strength = getStrength(form.password);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(f => ({ ...f, [name]: value }));
    setErrors(er => ({ ...er, [name]: '' }));
    setGlobalErr('');
  };

  const validate = () => {
    const errs = {};
    if (!form.name.trim() || form.name.trim().length < 2)
      errs.name = 'Full name must be at least 2 characters.';
    if (!form.companyName.trim() || form.companyName.trim().length < 2)
      errs.companyName = 'Company name must be at least 2 characters.';
    if (!form.email || !/\S+@\S+\.\S+/.test(form.email))
      errs.email = 'Enter a valid email address.';
    if (!form.password || form.password.length < 8)
      errs.password = 'Password must be at least 8 characters.';
    if (form.password !== form.confirmPassword)
      errs.confirmPassword = 'Passwords do not match.';
    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }

    setLoading(true);
    try {
      await register({
        name:        form.name.trim(),
        email:       form.email.trim(),
        password:    form.password,
        companyName: form.companyName.trim(),
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const detail = err.response?.data?.detail
        || err.response?.data?.error
        || 'Registration failed. Please try again.';
      setGlobalErr(detail);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell">

      {/* ── Left Hero ────────────────────────────────────── */}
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
            Start free today
          </div>
          <h1 className="hero-title">
            Secure your exams with<br /><span>real-time AI</span>
          </h1>
          <p className="hero-desc">
            Set up ProctorAI in minutes. Integrate into any exam platform
            with a single script tag. No hardware required.
          </p>
          <div className="hero-stats">
            <div>
              <div className="hero-stat-value">5min</div>
              <div className="hero-stat-label">Setup time</div>
            </div>
            <div>
              <div className="hero-stat-value">0</div>
              <div className="hero-stat-label">Hardware needed</div>
            </div>
            <div>
              <div className="hero-stat-value">SDK</div>
              <div className="hero-stat-label">Plug-and-play</div>
            </div>
          </div>
        </div>

        <div className="hero-features">
          {[
            ['🔒', 'bcrypt + JWT security by default'],
            ['📊', 'Real-time violation analytics'],
            ['🌐', 'Works on any exam platform'],
          ].map(([icon, text]) => (
            <div className="hero-feature" key={text}>
              <div className="hero-feature-icon">{icon}</div>
              {text}
            </div>
          ))}
        </div>
      </div>

      {/* ── Right Form ───────────────────────────────────── */}
      <div className="auth-form-panel">
        <div className="auth-form-card">

          <div className="auth-form-header">
            <h2 className="auth-form-title">Create account</h2>
            <p className="auth-form-subtitle">
              Already have one? <Link to="/login">Sign in</Link>
            </p>
          </div>

          <form className="auth-form" onSubmit={handleSubmit} noValidate>

            {globalErr && (
              <div className="auth-error-banner" role="alert">{globalErr}</div>
            )}

            {/* Name + Company row */}
            <div className="auth-field-row">
              <div className="auth-field">
                <label className="auth-label" htmlFor="reg-name">Full name</label>
                <input
                  id="reg-name"
                  className={`auth-input${errors.name ? ' input-error' : ''}`}
                  type="text"
                  name="name"
                  placeholder="Jane Smith"
                  value={form.name}
                  onChange={handleChange}
                  autoComplete="name"
                />
                {errors.name && <p className="auth-field-error">{errors.name}</p>}
              </div>

              <div className="auth-field">
                <label className="auth-label" htmlFor="reg-company">Company</label>
                <input
                  id="reg-company"
                  className={`auth-input${errors.companyName ? ' input-error' : ''}`}
                  type="text"
                  name="companyName"
                  placeholder="Acme Corp"
                  value={form.companyName}
                  onChange={handleChange}
                  autoComplete="organization"
                />
                {errors.companyName && <p className="auth-field-error">{errors.companyName}</p>}
              </div>
            </div>

            {/* Email */}
            <div className="auth-field">
              <label className="auth-label" htmlFor="reg-email">Work email</label>
              <input
                id="reg-email"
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
              <label className="auth-label" htmlFor="reg-password">Password</label>
              <div className="auth-input-wrap">
                <input
                  id="reg-password"
                  className={`auth-input auth-input-pw${errors.password ? ' input-error' : ''}`}
                  type={showPw ? 'text' : 'password'}
                  name="password"
                  placeholder="Min. 8 characters"
                  value={form.password}
                  onChange={handleChange}
                  autoComplete="new-password"
                />
                <button type="button" className="pw-toggle" onClick={() => setShowPw(v => !v)}>
                  {showPw ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              </div>
              {errors.password && <p className="auth-field-error">{errors.password}</p>}

              {/* Strength meter */}
              {form.password.length > 0 && (
                <div style={{ marginTop: '0.4rem' }}>
                  <div style={{ display: 'flex', gap: '3px', marginBottom: '0.25rem' }}>
                    {[1,2,3,4].map(i => (
                      <div key={i} style={{
                        flex: 1, height: '3px', borderRadius: '2px',
                        background: i <= strength ? STRENGTH_COLOR[strength] : '#1e2030',
                        transition: 'background 0.3s',
                      }} />
                    ))}
                  </div>
                  <span style={{ fontSize: '0.72rem', color: STRENGTH_COLOR[strength] }}>
                    {STRENGTH_LABEL[strength]}
                  </span>
                </div>
              )}
            </div>

            {/* Confirm Password */}
            <div className="auth-field">
              <label className="auth-label" htmlFor="reg-confirm-pw">Confirm password</label>
              <div className="auth-input-wrap">
                <input
                  id="reg-confirm-pw"
                  className={`auth-input auth-input-pw${errors.confirmPassword ? ' input-error' : ''}`}
                  type={showCPw ? 'text' : 'password'}
                  name="confirmPassword"
                  placeholder="Repeat password"
                  value={form.confirmPassword}
                  onChange={handleChange}
                  autoComplete="new-password"
                />
                <button type="button" className="pw-toggle" onClick={() => setShowCPw(v => !v)}>
                  {showCPw ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              </div>
              {errors.confirmPassword && <p className="auth-field-error">{errors.confirmPassword}</p>}
            </div>

            <button
              id="btn-register-submit"
              type="submit"
              className="auth-submit-btn"
              disabled={loading}
            >
              {loading ? <><span className="auth-spinner" /> Creating account…</> : 'Create account'}
            </button>

            <p style={{ fontSize: '0.72rem', color: '#374151', textAlign: 'center', margin: 0 }}>
              By registering you agree to our Terms of Service.
            </p>

          </form>
        </div>
      </div>
    </div>
  );
}
