/**
 * ============================================================
 *  AuthContext.jsx — Global Authentication State
 * ============================================================
 *  Provides auth state and actions to the entire app via React Context.
 *
 *  State:
 *    org         → current organization object (or null)
 *    accessToken → JWT access token (stored in memory + localStorage)
 *    isLoading   → true while restoring session on mount
 *    error       → last auth error message
 *
 *  Actions:
 *    login(email, password)          → authenticate + set tokens
 *    register(name, email, ...)      → create account + auto-login
 *    logout()                        → clear session
 *    refreshAccessToken()            → silently rotate tokens
 * ============================================================
 */

import React, {
  createContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from 'react';
import axios from 'axios';

const API_BASE = 'http://localhost:5001/api/auth';

// ── Axios instance with credentials (sends httpOnly cookie) ──
const api = axios.create({
  baseURL:         API_BASE,
  withCredentials: true, // required for httpOnly refresh token cookie
});

// ── Context ────────────────────────────────────────────────
export const AuthContext = createContext(null);

// ── Provider ───────────────────────────────────────────────
export function AuthProvider({ children }) {
  const [org,         setOrg]         = useState(null);
  const [accessToken, setAccessToken] = useState(() => localStorage.getItem('proctor_token'));
  const [isLoading,   setIsLoading]   = useState(true);
  const [error,       setError]       = useState(null);

  // ── Set auth headers on every request if token exists ────
  api.interceptors.request.use((config) => {
    const token = localStorage.getItem('proctor_token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  });

  // ── Restore session on mount ──────────────────────────────
  // If a token is in localStorage, validate it with GET /me
  useEffect(() => {
    const token = localStorage.getItem('proctor_token');
    if (!token) {
      setIsLoading(false);
      return;
    }

    api.get('/me')
      .then(res => {
        setOrg(res.data.org);
        setAccessToken(token);
      })
      .catch(async () => {
        // Token expired — try silent refresh via httpOnly cookie
        try {
          const refreshRes = await api.post('/refresh');
          const newToken   = refreshRes.data.accessToken;
          localStorage.setItem('proctor_token', newToken);
          setAccessToken(newToken);

          const meRes = await api.get('/me', {
            headers: { Authorization: `Bearer ${newToken}` },
          });
          setOrg(meRes.data.org);
        } catch {
          // Refresh failed — clear everything
          localStorage.removeItem('proctor_token');
          setAccessToken(null);
          setOrg(null);
        }
      })
      .finally(() => setIsLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── login ─────────────────────────────────────────────────
  const login = useCallback(async (email, password) => {
    setError(null);
    const res = await api.post('/login', { email, password });
    const { accessToken: token, org: orgData } = res.data;
    localStorage.setItem('proctor_token', token);
    setAccessToken(token);
    setOrg(orgData);
    return orgData;
  }, []);

  // ── register ──────────────────────────────────────────────
  const register = useCallback(async ({ name, email, password, companyName }) => {
    setError(null);
    const res = await api.post('/register', { name, email, password, companyName });
    const { accessToken: token, org: orgData } = res.data;
    localStorage.setItem('proctor_token', token);
    setAccessToken(token);
    setOrg(orgData);
    return orgData;
  }, []);

  // ── logout ────────────────────────────────────────────────
  const logout = useCallback(async () => {
    try {
      await api.post('/logout');
    } catch {
      // Always clear local state even if API call fails
    }
    localStorage.removeItem('proctor_token');
    setAccessToken(null);
    setOrg(null);
  }, []);

  // ── refreshAccessToken ────────────────────────────────────
  const refreshAccessToken = useCallback(async () => {
    const res      = await api.post('/refresh');
    const newToken = res.data.accessToken;
    localStorage.setItem('proctor_token', newToken);
    setAccessToken(newToken);
    return newToken;
  }, []);

  // ── Context value (memoized) ──────────────────────────────
  const value = useMemo(() => ({
    org,
    accessToken,
    isLoading,
    error,
    setError,
    login,
    register,
    logout,
    refreshAccessToken,
    isAuthenticated: !!org,
  }), [org, accessToken, isLoading, error, login, register, logout, refreshAccessToken]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}
