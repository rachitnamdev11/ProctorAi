// =====================================================
// main.jsx - Entry Point (Phase 2: App Management)
// =====================================================
// Phase 1: Auth (login/register/forgot-password)
// Phase 2: DashboardLayout wrapping all app-management
//          pages — applications list, create, details.
//          Existing proctoring demo stays at /demo.
// =====================================================

import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

// Auth infrastructure
import { AuthProvider }  from './context/AuthContext.jsx';
import ProtectedRoute    from './components/ProtectedRoute.jsx';
import DashboardLayout   from './components/DashboardLayout.jsx';

// Auth pages (Phase 1)
import Login          from './pages/Login.jsx';
import Register       from './pages/Register.jsx';
import ForgotPassword from './pages/ForgotPassword.jsx';

// App-management pages (Phase 2)
import Applications       from './pages/Applications.jsx';
import CreateApplication  from './pages/CreateApplication.jsx';
import ApplicationDetails from './pages/ApplicationDetails.jsx';

// Existing proctoring demo — UNCHANGED
import App from './App.jsx';

// Global styles
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider>
        <Routes>

          {/* ── Public (no auth needed) ───────────────── */}
          <Route path="/login"            element={<Login />} />
          <Route path="/register"         element={<Register />} />
          <Route path="/forgot-password"  element={<ForgotPassword />} />

          {/* ── Protected (JWT required) ──────────────── */}
          <Route element={<ProtectedRoute />}>

            {/* Phase 2: app-management pages share sidebar layout */}
            <Route element={<DashboardLayout />}>
              <Route path="/dashboard"                element={<Navigate to="/applications" replace />} />
              <Route path="/applications"             element={<Applications />} />
              <Route path="/applications/create"      element={<CreateApplication />} />
              <Route path="/applications/:id"         element={<ApplicationDetails />} />
            </Route>

            {/* Proctoring demo — no sidebar wrapper */}
            <Route path="/demo" element={<App />} />

          </Route>

          {/* ── Default redirect ──────────────────────── */}
          <Route path="/"  element={<Navigate to="/applications" replace />} />
          <Route path="*"  element={<Navigate to="/applications" replace />} />

        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
