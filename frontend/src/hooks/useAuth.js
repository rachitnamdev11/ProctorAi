/**
 * useAuth.js — Convenience hook for consuming AuthContext
 *
 * Usage:
 *   import { useAuth } from '../hooks/useAuth';
 *
 *   function MyComponent() {
 *     const { org, login, logout, isAuthenticated } = useAuth();
 *   }
 */

import { useContext } from 'react';
import { AuthContext } from '../context/AuthContext';

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return context;
}
