// =====================================================
// main.jsx - Entry Point
// =====================================================
// This is the very first file React runs.
// It finds the <div id="root"> in index.html and
// renders our App component inside it.
// =====================================================

import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css'; // Global design tokens, reset, and body styles
import App from './App.jsx'; // Import from App.jsx

// Find the root div in index.html and render the App inside it
const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  // StrictMode runs checks in development to catch common mistakes
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
