/**
 * DashboardLayout.jsx — Shared sidebar layout for all app-management pages.
 * All protected app-management routes nest inside this layout via <Outlet />.
 */

import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import '../pages/dashboard.css';

// ── Icons ─────────────────────────────────────────────────
const IconApps = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/>
    <rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>
  </svg>
);

const IconPlus = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
  </svg>
);

const IconDemo = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
  </svg>
);

const IconLogout = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
    <polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
  </svg>
);

const IconBrand = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
    <circle cx="12" cy="12" r="3"/>
  </svg>
);

// ── Helpers ────────────────────────────────────────────────
function getInitials(name = '') {
  return name.trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase()).join('');
}

export default function DashboardLayout() {
  const { org, logout } = useAuth();
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="ds-shell">

      {/* ── Sidebar ──────────────────────────────────────── */}
      <aside className="ds-sidebar">

        {/* Brand */}
        <div className="ds-brand">
          <div className="ds-brand-icon"><IconBrand /></div>
          <span className="ds-brand-name">ProctorAI</span>
        </div>

        {/* Nav */}
        <div className="ds-nav-section">
          <div className="ds-nav-label">Applications</div>

          <NavLink
            to="/applications"
            end
            className={({ isActive }) => `ds-nav-item${isActive ? ' ds-nav-active' : ''}`}
          >
            <span className="ds-nav-icon"><IconApps /></span>
            All Applications
          </NavLink>

          <NavLink
            to="/applications/create"
            className={({ isActive }) => `ds-nav-item${isActive ? ' ds-nav-active' : ''}`}
          >
            <span className="ds-nav-icon"><IconPlus /></span>
            Create Application
          </NavLink>
        </div>

        <div className="ds-nav-section">
          <div className="ds-nav-label">Proctoring</div>
          <NavLink
            to="/demo"
            className={({ isActive }) => `ds-nav-item${isActive ? ' ds-nav-active' : ''}`}
          >
            <span className="ds-nav-icon"><IconDemo /></span>
            Live Demo
          </NavLink>
        </div>

        {/* Footer */}
        <div className="ds-sidebar-footer">
          {org && (
            <div className="ds-org-pill">
              <div className="ds-org-avatar">{getInitials(org.name)}</div>
              <div style={{ minWidth: 0 }}>
                <div className="ds-org-name">{org.name}</div>
                <div className="ds-org-role">{org.companyName}</div>
              </div>
            </div>
          )}
          <button
            id="btn-sidebar-logout"
            className="ds-logout-btn"
            onClick={handleLogout}
            disabled={loggingOut}
          >
            <IconLogout />
            {loggingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </aside>

      {/* ── Main content (child routes render here) ──── */}
      <main className="ds-main">
        <Outlet />
      </main>

    </div>
  );
}
