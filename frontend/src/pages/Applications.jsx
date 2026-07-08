/**
 * Applications.jsx — Application List + Stats Dashboard
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../utils/api';
import '../pages/dashboard.css';

// ── Icons ─────────────────────────────────────────────────
const IconEye    = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>;
const IconCopy   = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>;
const IconTrash  = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>;
const IconPlus   = () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>;

// ── Helpers ────────────────────────────────────────────────
function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function truncateId(id = '') {
  return id.length > 28 ? `${id.slice(0, 12)}…${id.slice(-8)}` : id;
}

// ── Copy hook ──────────────────────────────────────────────
function useCopy() {
  const [copiedKey, setCopiedKey] = useState(null);
  const copy = (text, key) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    });
  };
  return { copy, copiedKey };
}

// ── Delete modal ───────────────────────────────────────────
function DeleteModal({ app, onConfirm, onCancel, loading }) {
  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal-box" onClick={e => e.stopPropagation()}>

        <div className="modal-title">Delete "{app.applicationName}"?</div>
        <div className="modal-desc">
          This will permanently delete the application and invalidate its API keys.
          Any integrations using this app will stop working immediately.
        </div>
        <div style={{
          background: 'var(--bg-elevated)', borderRadius: 'var(--radius-sm)',
          padding: '0.65rem 0.9rem', fontFamily: 'monospace', fontSize: '0.78rem',
          color: '#94a3b8', marginBottom: '0.25rem',
        }}>
          {app.applicationId}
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

// ── Main component ─────────────────────────────────────────
export default function Applications() {
  const navigate = useNavigate();
  const { copy, copiedKey } = useCopy();

  const [apps,         setApps]         = useState([]);
  const [stats,        setStats]        = useState({ total: 0, active: 0, suspended: 0 });
  const [loading,      setLoading]      = useState(true);
  const [error,        setError]        = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting,     setDeleting]     = useState(false);

  // ── Fetch list ─────────────────────────────────────────
  const fetchApps = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const { data } = await api.get('/applications');
      setApps(data.applications || []);
      setStats(data.stats || { total: 0, active: 0, suspended: 0 });
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load applications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchApps(); }, [fetchApps]);

  // ── Delete ─────────────────────────────────────────────
  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/applications/${deleteTarget._id}`);
      setApps(prev => prev.filter(a => a._id !== deleteTarget._id));
      setStats(prev => ({
        total: prev.total - 1,
        active: deleteTarget.status === 'active' ? prev.active - 1 : prev.active,
        suspended: deleteTarget.status === 'suspended' ? prev.suspended - 1 : prev.suspended,
      }));
      setDeleteTarget(null);
    } catch (err) {
      setError(err.response?.data?.error || 'Delete failed.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="ds-content">

      {/* ── Header ──────────────────────────────────────── */}
      <div className="ds-page-header">
        <div>
          <h1 className="ds-page-title">Applications</h1>
          <p className="ds-page-subtitle">Manage your API applications and access credentials</p>
        </div>
        <Link to="/applications/create" className="btn btn-primary" id="btn-create-app">
          <IconPlus /> New Application
        </Link>
      </div>

      {/* ── Stats ───────────────────────────────────────── */}
      <div className="ds-stats-row">
        <div className="ds-stat-card">
          <div className="ds-stat-icon" style={{ background: 'var(--accent-light)' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#818cf8" strokeWidth="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>
          </div>
          <div>
            <div className="ds-stat-value">{stats.total}</div>
            <div className="ds-stat-label">Total Applications</div>
          </div>
        </div>
        <div className="ds-stat-card">
          <div className="ds-stat-icon" style={{ background: 'var(--green-light)' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#34d399" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
          </div>
          <div>
            <div className="ds-stat-value" style={{ color: '#34d399' }}>{stats.active}</div>
            <div className="ds-stat-label">Active</div>
          </div>
        </div>
        <div className="ds-stat-card">
          <div className="ds-stat-icon" style={{ background: 'var(--yellow-light)' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" strokeWidth="2"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>
          </div>
          <div>
            <div className="ds-stat-value" style={{ color: '#fbbf24' }}>{stats.suspended}</div>
            <div className="ds-stat-label">Suspended</div>
          </div>
        </div>
      </div>

      {/* ── Error ───────────────────────────────────────── */}
      {error && <div className="err-banner" style={{ marginBottom: '1.25rem' }}>{error}</div>}

      {/* ── Loading ─────────────────────────────────────── */}
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}>
          <span className="spinner spinner-page" />
        </div>
      ) : apps.length === 0 ? (
        /* ── Empty state ──────────────────────────────── */
        <div className="empty-state">
          <div className="empty-state-icon" style={{ fontSize: '2.5rem', opacity: 0.2 }}>☐</div>
          <div className="empty-state-title">No applications yet</div>
          <div className="empty-state-desc">Create your first application to get an API key and start integrating ProctorAI.</div>
          <Link to="/applications/create" className="btn btn-primary" id="btn-create-first-app">
            <IconPlus /> Create First Application
          </Link>
        </div>
      ) : (
        /* ── App grid ─────────────────────────────────── */
        <div className="app-grid">
          {apps.map(app => (
            <div key={app._id} className="app-card">
              <div className="app-card-header">
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.3rem' }}>
                    <div className="app-card-icon">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#818cf8" strokeWidth="2"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>
                    </div>
                    <div>
                      <div className="app-card-name">{app.applicationName}</div>
                      <div className="app-card-id">{truncateId(app.applicationId)}</div>
                    </div>
                  </div>
                  {app.description && (
                    <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: '1.5', marginTop: '0.25rem' }}>
                      {app.description.length > 80 ? `${app.description.slice(0, 80)}…` : app.description}
                    </p>
                  )}
                </div>
                <div>
                  <span className={`badge badge-${app.status}`}>
                    <span className="badge-dot" /> {app.status}
                  </span>
                </div>
              </div>

              <div className="app-card-footer">
                <div className="app-card-date">Created {formatDate(app.createdAt)}</div>
                <div className="app-card-actions">
                  {/* Copy API Key */}
                  <button
                    className={`btn btn-ghost btn-icon btn-sm copy-btn${copiedKey === app._id + 'key' ? ' copied' : ''}`}
                    title="Copy API Key"
                    onClick={() => copy(app.apiKey, app._id + 'key')}
                  >
                    {copiedKey === app._id + 'key' ? '✓' : <IconCopy />}
                  </button>
                  {/* View */}
                  <button
                    className="btn btn-secondary btn-icon btn-sm"
                    title="View Details"
                    onClick={() => navigate(`/applications/${app._id}`)}
                  >
                    <IconEye />
                  </button>
                  {/* Delete */}
                  <button
                    className="btn btn-danger btn-icon btn-sm"
                    title="Delete"
                    onClick={() => setDeleteTarget(app)}
                  >
                    <IconTrash />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Delete modal ─────────────────────────────────── */}
      {deleteTarget && (
        <DeleteModal
          app={deleteTarget}
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
          loading={deleting}
        />
      )}
    </div>
  );
}
