/**
 * ApplicationDetails.jsx — Application Detail, Edit, Status, Regenerate Secret, Delete
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import api from '../utils/api';
import '../pages/dashboard.css';

// ── Helpers ────────────────────────────────────────────────
function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function CopyValue({ value }) {
  const [copied, setCopied] = useState(false);
  const handle = () => {
    navigator.clipboard.writeText(value).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };
  return (
    <div className="copy-chip-row" style={{ marginTop: '0.35rem' }}>
      <div className="copy-chip">{value}</div>
      <button className={`copy-btn${copied ? ' copied' : ''}`} onClick={handle}>
        {copied ? '✓' : 'Copy'}
      </button>
    </div>
  );
}

// ── Delete confirm modal ───────────────────────────────────
function DeleteModal({ name, onConfirm, onCancel, loading }) {
  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal-box" onClick={e => e.stopPropagation()}>
        <div className="modal-title">Delete "{name}"?</div>
        <div className="modal-desc">
          This permanently deletes the application and invalidates all its API keys.
          This action cannot be undone.
        </div>
        <div className="modal-actions">
          <button className="btn btn-secondary" onClick={onCancel} disabled={loading}>Cancel</button>
          <button className="btn btn-danger" onClick={onConfirm} disabled={loading}>
            {loading ? <><span className="spinner" style={{ borderTopColor: '#f87171' }} /> Deleting…</> : 'Delete permanently'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Regenerate secret modal ────────────────────────────────
function RegenModal({ onConfirm, onCancel, loading, newSecret }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(newSecret).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  if (newSecret) {
    return (
      <div className="modal-backdrop">
        <div className="modal-box">
          <div className="modal-title">New Secret Key Generated</div>
          <div className="modal-desc">
            The old secret key has been invalidated. Copy the new secret now — it will never be shown again.
          </div>
          <div className="warn-banner" style={{ marginBottom: '1rem' }}>
          <span className="warn-icon">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
          </span>
            <span><strong>Save this immediately.</strong> This secret cannot be recovered.</span>
          </div>
          <div className="copy-chip-row" style={{ marginBottom: '0.75rem' }}>
            <div className="copy-chip">{newSecret}</div>
            <button id="copy-new-secret" className={`copy-btn${copied ? ' copied' : ''}`} onClick={handleCopy}>
              {copied ? '✓ Copied' : 'Copy'}
            </button>
          </div>
          <div className="modal-actions">
            <button className="btn btn-primary" onClick={onCancel}>Done</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal-box" onClick={e => e.stopPropagation()}>
        <div className="modal-title">Regenerate Secret Key?</div>
        <div className="modal-desc">
          The current secret key will be <strong style={{ color: '#f87171' }}>immediately invalidated</strong>.
          Any SDK integrations using the old secret will stop working until updated.
        </div>
        <div className="modal-actions">
          <button className="btn btn-secondary" onClick={onCancel} disabled={loading}>Cancel</button>
          <button id="btn-confirm-regen" className="btn btn-primary" onClick={onConfirm} disabled={loading}>
            {loading ? <><span className="spinner" /> Regenerating…</> : 'Regenerate Secret'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────
export default function ApplicationDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [app,          setApp]          = useState(null);
  const [loading,      setLoading]      = useState(true);
  const [error,        setError]        = useState('');
  const [activeTab,    setActiveTab]    = useState('overview');

  // Edit state
  const [editing,      setEditing]      = useState(false);
  const [editForm,     setEditForm]     = useState({ applicationName: '', description: '' });
  const [editLoading,  setEditLoading]  = useState(false);
  const [editErr,      setEditErr]      = useState('');

  // Modal states
  const [showDelete,   setShowDelete]   = useState(false);
  const [deleting,     setDeleting]     = useState(false);
  const [showRegen,    setShowRegen]    = useState(false);
  const [regenLoading, setRegenLoading] = useState(false);
  const [newSecret,    setNewSecret]    = useState('');

  // Suspend/activate
  const [statusLoading, setStatusLoading] = useState(false);

  // ── Fetch ────────────────────────────────────────────────
  const fetchApp = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await api.get(`/applications/${id}`);
      setApp(data.application);
      setEditForm({ applicationName: data.application.applicationName, description: data.application.description || '' });
    } catch (err) {
      setError(err.response?.data?.error || 'Application not found.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { fetchApp(); }, [fetchApp]);

  // ── Edit ─────────────────────────────────────────────────
  const handleEdit = async e => {
    e.preventDefault();
    if (!editForm.applicationName.trim() || editForm.applicationName.trim().length < 2) {
      setEditErr('Application name must be at least 2 characters.'); return;
    }
    setEditLoading(true); setEditErr('');
    try {
      const { data } = await api.put(`/applications/${id}`, {
        applicationName: editForm.applicationName.trim(),
        description:     editForm.description.trim(),
      });
      setApp(data.application);
      setEditing(false);
    } catch (err) {
      setEditErr(err.response?.data?.error || 'Update failed.');
    } finally {
      setEditLoading(false);
    }
  };

  // ── Suspend/Activate ─────────────────────────────────────
  const toggleStatus = async () => {
    if (!app) return;
    const newStatus = app.status === 'active' ? 'suspended' : 'active';
    setStatusLoading(true);
    try {
      const { data } = await api.put(`/applications/${id}`, { status: newStatus });
      setApp(data.application);
    } catch (err) {
      setError(err.response?.data?.error || 'Status update failed.');
    } finally {
      setStatusLoading(false);
    }
  };

  // ── Delete ────────────────────────────────────────────────
  const handleDelete = async () => {
    setDeleting(true);
    try {
      await api.delete(`/applications/${id}`);
      navigate('/applications', { replace: true });
    } catch (err) {
      setError(err.response?.data?.error || 'Delete failed.'); setDeleting(false); setShowDelete(false);
    }
  };

  // ── Regenerate secret ────────────────────────────────────
  const handleRegen = async () => {
    setRegenLoading(true);
    try {
      const { data } = await api.post(`/applications/${id}/regenerate-secret`);
      setNewSecret(data.secretKey);
    } catch (err) {
      setError(err.response?.data?.error || 'Regeneration failed.'); setShowRegen(false);
    } finally {
      setRegenLoading(false);
    }
  };

  // ── Render ───────────────────────────────────────────────
  if (loading) {
    return <div className="ds-content" style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}><span className="spinner spinner-page" /></div>;
  }

  if (error && !app) {
    return (
      <div className="ds-content">
        <div className="err-banner">{error}</div>
        <Link to="/applications" className="btn btn-secondary" style={{ marginTop: '1rem' }}>← Back</Link>
      </div>
    );
  }

  return (
    <div className="ds-content">
      {/* Breadcrumb */}
      <div className="ds-breadcrumb">
        <Link to="/applications">Applications</Link>
        <span className="ds-breadcrumb-sep">›</span>
        <span className="ds-breadcrumb-current">{app.applicationName}</span>
      </div>

      {error && <div className="err-banner" style={{ marginBottom: '1rem' }}>{error}</div>}

      {/* Header */}
      <div className="ds-page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text)', letterSpacing: '-0.03em' }}>
            {app.applicationName}
          </div>
          <span className={`badge badge-${app.status}`}>
            <span className="badge-dot" /> {app.status}
          </span>
        </div>
        <div className="ds-action-row">
          <button id="btn-edit-app" className="btn btn-secondary btn-sm" onClick={() => { setEditing(v => !v); setEditErr(''); }}>
            {editing ? 'Cancel Edit' : 'Edit'}
          </button>
          <button
            id="btn-toggle-status"
            className={`btn btn-sm ${app.status === 'active' ? 'btn-ghost' : 'btn-primary'}`}
            onClick={toggleStatus}
            disabled={statusLoading}
          >
            {statusLoading ? <span className="spinner" /> : app.status === 'active' ? 'Suspend' : 'Activate'}
          </button>
          <button id="btn-regen-secret" className="btn btn-secondary btn-sm" onClick={() => { setShowRegen(true); setNewSecret(''); }}>Regen Secret</button>
          <button id="btn-delete-app" className="btn btn-danger btn-sm" onClick={() => setShowDelete(true)}>Delete</button>
        </div>
      </div>

      {/* ── Edit form ─────────────────────────────────────── */}
      {editing && (
        <div className="ds-card" style={{ marginBottom: '1.5rem' }}>
          <div style={{ fontWeight: 600, color: 'var(--text)', marginBottom: '1rem' }}>Edit Application</div>
          {editErr && <div className="err-banner" style={{ marginBottom: '0.75rem' }}>{editErr}</div>}
          <form onSubmit={handleEdit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div className="ds-field">
              <label className="ds-label">Application Name *</label>
              <input
                className="ds-input"
                type="text"
                value={editForm.applicationName}
                onChange={e => setEditForm(f => ({ ...f, applicationName: e.target.value }))}
                maxLength={100}
              />
            </div>
            <div className="ds-field">
              <label className="ds-label">Description</label>
              <textarea
                className="ds-input ds-textarea"
                value={editForm.description}
                onChange={e => setEditForm(f => ({ ...f, description: e.target.value }))}
                maxLength={500}
              />
            </div>
            <div style={{ display: 'flex', gap: '0.6rem' }}>
              <button id="btn-save-edit" type="submit" className="btn btn-primary btn-sm" disabled={editLoading}>
                {editLoading ? <><span className="spinner" /> Saving…</> : 'Save Changes'}
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditing(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* ── Tabs ──────────────────────────────────────────── */}
      <div className="ds-tabs">
        <button className={`ds-tab${activeTab === 'overview' ? ' ds-tab-active' : ''}`} onClick={() => setActiveTab('overview')}>Overview</button>
        <button className={`ds-tab${activeTab === 'integration' ? ' ds-tab-active' : ''}`} onClick={() => setActiveTab('integration')}>Integration Guide</button>
      </div>

      {/* ── Overview tab ─────────────────────────────────── */}
      {activeTab === 'overview' && (
        <div className="ds-card">
          <div style={{ fontWeight: 600, color: 'var(--text)', marginBottom: '1.25rem' }}>Application Details</div>
          <div className="ds-info-grid" style={{ gap: '1.5rem' }}>
            <div className="ds-info-item">
              <div className="ds-info-label">Application Name</div>
              <div className="ds-info-value">{app.applicationName}</div>
            </div>
            {app.description && (
              <div className="ds-info-item" style={{ gridColumn: '1 / -1' }}>
                <div className="ds-info-label">Description</div>
                <div className="ds-info-value" style={{ color: 'var(--text-muted)' }}>{app.description}</div>
              </div>
            )}
            <div className="ds-info-item">
              <div className="ds-info-label">Status</div>
              <span className={`badge badge-${app.status}`} style={{ marginTop: '0.2rem' }}>
                <span className="badge-dot" /> {app.status}
              </span>
            </div>
            <div className="ds-info-item">
              <div className="ds-info-label">Created</div>
              <div className="ds-info-value">{formatDate(app.createdAt)}</div>
            </div>
            <div className="ds-info-item">
              <div className="ds-info-label">Last Updated</div>
              <div className="ds-info-value">{formatDate(app.updatedAt)}</div>
            </div>
          </div>

          <div className="ds-divider" />

          <div style={{ fontWeight: 600, color: 'var(--text)', marginBottom: '1rem' }}>API Credentials</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div className="ds-info-item">
              <div className="ds-info-label">Application ID</div>
              <CopyValue value={app.applicationId} />
            </div>
            <div className="ds-info-item">
              <div className="ds-info-label">API Key (Public)</div>
              <CopyValue value={app.apiKey} />
            </div>
            <div className="ds-info-item">
              <div className="ds-info-label">Secret Key</div>
              <div style={{
                background: 'var(--bg-elevated)', border: '1px dashed var(--border-bright)',
                borderRadius: 'var(--radius-sm)', padding: '0.5rem 0.75rem',
                fontSize: '0.78rem', color: 'var(--text-subtle)', fontFamily: 'monospace',
                display: 'flex', alignItems: 'center', gap: '0.5rem',
              }}>
                sk_live_••••••••••••••••••••••••••••••••••••••••
                <span style={{ fontSize: '0.7rem', color: 'var(--text-dim)', marginLeft: 'auto' }}>
                  Use "Regen Secret" to rotate
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Integration tab ───────────────────────────────── */}
      {activeTab === 'integration' && (
        <IntegrationTab app={app} />
      )}

      {/* ── Modals ───────────────────────────────────────── */}
      {showDelete && (
        <DeleteModal name={app.applicationName} onConfirm={handleDelete} onCancel={() => setShowDelete(false)} loading={deleting} />
      )}
      {showRegen && (
        <RegenModal
          onConfirm={handleRegen}
          onCancel={() => { setShowRegen(false); setNewSecret(''); }}
          loading={regenLoading}
          newSecret={newSecret}
        />
      )}
    </div>
  );
}

// ── Inline integration tab ─────────────────────────────────
function IntegrationTab({ app }) {
  const [copied, setCopied] = useState(false);

  const snippet = `import { ProctorModule } from 'proctor-sdk';

const proctor = new ProctorModule({
  apiUrl:        "http://your-backend.com",
  applicationId: "${app.applicationId}",
  apiKey:        "${app.apiKey}",
  secretKey:     "YOUR_SECRET_KEY",   // from env var — never hardcode
  sessionId:     "exam_session_001",
});

await proctor.initialize();   // request camera permission
proctor.start();              // begin detection (every 3s)

proctor.on('violation', (event) => {
  console.log('Violation detected:', event);
  // Log to your server, notify proctor, etc.
});

proctor.on('warning', (event) => {
  console.warn('Suspicious activity:', event);
});`;

  const handleCopy = () => {
    navigator.clipboard.writeText(snippet).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>

      {/* Credentials quick-ref */}
      <div className="ds-card">
        <div style={{ fontWeight: 600, color: 'var(--text)', marginBottom: '1rem' }}>Your Credentials</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <div className="creds-field">
            <div className="creds-label">Application ID</div>
            <div className="copy-chip-row">
              <div className="copy-chip">{app.applicationId}</div>
            </div>
          </div>
          <div className="creds-field">
            <div className="creds-label">API Key</div>
            <div className="copy-chip-row">
              <div className="copy-chip">{app.apiKey}</div>
            </div>
          </div>
          <div className="creds-field">
            <div className="creds-label">Secret Key</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-subtle)' }}>
              Not shown for security. Use the secret from when you created this app,
              or <strong style={{ color: '#a5b4fc', cursor: 'pointer' }}>regenerate</strong> a new one.
            </div>
          </div>
        </div>
      </div>

      {/* SDK snippet */}
      <div className="ds-card">
        <div style={{ fontWeight: 600, color: 'var(--text)', marginBottom: '0.75rem' }}>SDK Initialization</div>
        <div className="code-block">
          <div className="code-block-header">
            <span className="code-block-lang">JavaScript</span>
            <button id="btn-copy-snippet" className={`copy-btn${copied ? ' copied' : ''}`} onClick={handleCopy}>
              {copied ? '✓ Copied' : 'Copy'}
            </button>
          </div>
          <pre>{snippet}</pre>
        </div>
      </div>

      {/* Required params note */}
      <div className="ds-card">
        <div style={{ fontWeight: 600, color: 'var(--text)', marginBottom: '0.75rem' }}>
          Future: Exam Session Params
        </div>
        <p style={{ fontSize: '0.83rem', color: 'var(--text-muted)', marginBottom: '0.75rem', lineHeight: '1.6' }}>
          When Test & Session APIs are implemented (Phase 3), each proctoring session will require:
        </p>
        <div className="ds-info-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.75rem' }}>
          {[
            ['applicationId', 'This application\'s ID'],
            ['testId', 'The exam/test being taken'],
            ['userId', 'The student/candidate ID'],
            ['frame', 'Webcam frame (base64 JPEG)'],
          ].map(([param, desc]) => (
            <div key={param} style={{ background: 'var(--bg-elevated)', borderRadius: 'var(--radius-sm)', padding: '0.65rem 0.9rem' }}>
              <div style={{ fontFamily: 'monospace', fontSize: '0.78rem', color: '#a5b4fc', marginBottom: '0.2rem' }}>{param}</div>
              <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>{desc}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
