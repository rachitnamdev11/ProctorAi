/**
 * CreateApplication.jsx — Create Application + One-Time Credentials
 */

import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../utils/api';
import '../pages/dashboard.css';

// ── Copy chip component ────────────────────────────────────
function CopyChip({ label, value, id }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(value).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className="creds-field">
      <div className="creds-label">{label}</div>
      <div className="copy-chip-row">
        <div className="copy-chip">{value}</div>
        <button id={id} className={`copy-btn${copied ? ' copied' : ''}`} onClick={handleCopy}>
          {copied ? '✓ Copied' : 'Copy'}
        </button>
      </div>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────
export default function CreateApplication() {
  const navigate = useNavigate();

  const [form,        setForm]        = useState({ applicationName: '', description: '' });
  const [errors,      setErrors]      = useState({});
  const [globalErr,   setGlobalErr]   = useState('');
  const [loading,     setLoading]     = useState(false);
  const [credentials, setCredentials] = useState(null); // set after success

  const handleChange = e => {
    const { name, value } = e.target;
    setForm(f => ({ ...f, [name]: value }));
    setErrors(er => ({ ...er, [name]: '' }));
    setGlobalErr('');
  };

  const validate = () => {
    const errs = {};
    if (!form.applicationName.trim() || form.applicationName.trim().length < 2)
      errs.applicationName = 'Application name must be at least 2 characters.';
    if (form.description.length > 500)
      errs.description = 'Description cannot exceed 500 characters.';
    return errs;
  };

  const handleSubmit = async e => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }

    setLoading(true);
    setGlobalErr('');
    try {
      const { data } = await api.post('/applications', {
        applicationName: form.applicationName.trim(),
        description:     form.description.trim(),
      });
      // Store credentials to show ONE TIME
      setCredentials({
        app:     data.application,
        ...data.credentials, // applicationId, apiKey, secretKey
      });
    } catch (err) {
      const detail = err.response?.data?.details?.[0]
        || err.response?.data?.error
        || 'Failed to create application.';
      setGlobalErr(detail);
    } finally {
      setLoading(false);
    }
  };

  // ── POST-CREATION: show credentials (one time) ───────────
  if (credentials) {
    return (
      <div className="ds-content">
        <div className="ds-breadcrumb">
          <Link to="/applications">Applications</Link>
          <span className="ds-breadcrumb-sep">›</span>
          <span className="ds-breadcrumb-current">New Application</span>
        </div>

        <div className="ds-page-header">
          <div>
            <h1 className="ds-page-title">Application Created</h1>
            <p className="ds-page-subtitle">Save your credentials below — the Secret Key will never be shown again.</p>
          </div>
        </div>

        {/* ── Warning ───────────────────────────────────── */}
        <div className="warn-banner" style={{ marginBottom: '1.5rem' }}>
          <span className="warn-icon">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
          </span>
          <div>
            <strong>This is the only time you'll see the Secret Key.</strong>{' '}
            Copy and store it in a secure location (password manager, environment variable).
            It cannot be retrieved after you leave this page — only regenerated.
          </div>
        </div>

        {/* ── Credentials box ───────────────────────────── */}
        <div className="creds-box" style={{ marginBottom: '1.5rem' }}>
          <div className="creds-box-header">
            <div className="creds-box-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#34d399" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
            </div>
            <div>
              <div className="creds-box-title">{credentials.app.applicationName}</div>
              <div className="creds-box-sub">Status: {credentials.app.status}</div>
            </div>
          </div>

          <CopyChip
            label="Application ID"
            value={credentials.applicationId}
            id="copy-app-id"
          />
          <CopyChip
            label="API Key (Public)"
            value={credentials.apiKey}
            id="copy-api-key"
          />
          <CopyChip
            label="Secret Key — Copy now, never shown again"
            value={credentials.secretKey}
            id="copy-secret-key"
          />
        </div>

        {/* ── Env var snippet ────────────────────────────── */}
        <div className="ds-card" style={{ marginBottom: '1.5rem' }}>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '0.75rem', fontWeight: 500 }}>
            Add to your <code style={{ color: '#a5b4fc' }}>.env</code> file:
          </div>
          <div className="code-block">
            <pre>{`PROCTOR_APP_ID=${credentials.applicationId}
PROCTOR_API_KEY=${credentials.apiKey}
PROCTOR_SECRET_KEY=${credentials.secretKey}`}</pre>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button
            id="btn-view-app"
            className="btn btn-primary"
            onClick={() => navigate(`/applications/${credentials.app._id}`)}
          >
            View Application →
          </button>
          <Link to="/applications" className="btn btn-secondary">
            Back to Applications
          </Link>
        </div>
      </div>
    );
  }

  // ── CREATE FORM ────────────────────────────────────────────
  return (
    <div className="ds-content">
      <div className="ds-breadcrumb">
        <Link to="/applications">Applications</Link>
        <span className="ds-breadcrumb-sep">›</span>
        <span className="ds-breadcrumb-current">New Application</span>
      </div>

      <div className="ds-page-header">
        <div>
          <h1 className="ds-page-title">Create Application</h1>
          <p className="ds-page-subtitle">A unique API key and secret will be generated automatically.</p>
        </div>
      </div>

      <div style={{ maxWidth: '520px' }}>
        {globalErr && <div className="err-banner" style={{ marginBottom: '1.25rem' }}>{globalErr}</div>}

        <div className="ds-card">
          <form
            onSubmit={handleSubmit}
            style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}
            noValidate
          >

            <div className="ds-field">
              <label className="ds-label" htmlFor="create-app-name">Application Name *</label>
              <input
                id="create-app-name"
                className={`ds-input${errors.applicationName ? ' input-error' : ''}`}
                type="text"
                name="applicationName"
                placeholder="My Exam Platform"
                value={form.applicationName}
                onChange={handleChange}
                maxLength={100}
              />
              {errors.applicationName && <span className="ds-field-error">{errors.applicationName}</span>}
            </div>

            <div className="ds-field">
              <label className="ds-label" htmlFor="create-app-desc">
                Description <span style={{ color: 'var(--text-dim)' }}>(optional)</span>
              </label>
              <textarea
                id="create-app-desc"
                className={`ds-input ds-textarea${errors.description ? ' input-error' : ''}`}
                name="description"
                placeholder="Describe what this application is used for…"
                value={form.description}
                onChange={handleChange}
                maxLength={500}
              />
              <div style={{ fontSize: '0.7rem', color: 'var(--text-dim)', textAlign: 'right' }}>
                {form.description.length}/500
              </div>
              {errors.description && <span className="ds-field-error">{errors.description}</span>}
            </div>

            {/* What will be generated */}
            <div style={{
              background: 'var(--accent-light)', border: '1px solid var(--accent-border)',
              borderRadius: 'var(--radius-sm)', padding: '0.875rem 1rem',
              fontSize: '0.8rem', color: '#a5b4fc', lineHeight: '1.65',
            }}>
              <div style={{ fontWeight: 600, marginBottom: '0.35rem' }}>Will be auto-generated:</div>
              <div>• <strong>Application ID</strong> — unique identifier (app_…)</div>
              <div>• <strong>API Key</strong> — public key for SDK (pk_live_…)</div>
              <div>• <strong>Secret Key</strong> — shown once only (sk_live_…)</div>
            </div>

            <button
              id="btn-generate-app"
              type="submit"
              className="btn btn-primary"
              disabled={loading}
              style={{ width: '100%', justifyContent: 'center', padding: '0.75rem' }}
            >
              {loading
                ? <><span className="spinner" /> Generating…</>
                : 'Generate Application & Keys'}
            </button>

          </form>
        </div>
      </div>
    </div>
  );
}
