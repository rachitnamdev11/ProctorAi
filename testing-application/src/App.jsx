import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import LandingPage       from './pages/LandingPage.jsx';
import PermissionScreen  from './pages/PermissionScreen.jsx';
import ExamScreen        from './pages/ExamScreen.jsx';
import ReportPage        from './pages/ReportPage.jsx';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/"           element={<LandingPage />} />
        <Route path="/permission" element={<PermissionScreen />} />
        <Route path="/exam"       element={<ExamScreen />} />
        <Route path="/report"     element={<ReportPage />} />
        <Route path="*"           element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
