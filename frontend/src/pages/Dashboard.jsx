/**
 * Dashboard.jsx — Redirects to /applications (Phase 2)
 * The DashboardLayout + Applications page now serves as the main dashboard.
 */
import { Navigate } from 'react-router-dom';
export default function Dashboard() {
  return <Navigate to="/applications" replace />;
}
