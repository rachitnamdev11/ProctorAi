/**
 * ProtectedRoute.jsx
 *
 * Guards routes that require authentication.
 *   - While loading (session restore) → shows a centered spinner
 *   - Not authenticated               → redirects to /login
 *   - Authenticated                   → renders the child route
 *
 * Usage in router:
 *   <Route element={<ProtectedRoute />}>
 *     <Route path="/dashboard" element={<Dashboard />} />
 *   </Route>
 */

import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

export default function ProtectedRoute() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div style={{
        minHeight:      '100vh',
        display:        'flex',
        alignItems:     'center',
        justifyContent: 'center',
        background:     'var(--bg, #0a0a0f)',
      }}>
        <div style={{ textAlign: 'center' }}>
          <div className="auth-spinner" />
          <p style={{ color: 'var(--text-muted, #888)', marginTop: '1rem', fontSize: '0.875rem' }}>
            Verifying session…
          </p>
        </div>
      </div>
    );
  }

  return isAuthenticated ? <Outlet /> : <Navigate to="/login" replace />;
}
