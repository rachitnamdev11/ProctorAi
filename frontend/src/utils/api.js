/**
 * utils/api.js — Axios instance pre-configured with auth header
 * 
 * Usage:
 *   import api from '../utils/api';
 *   const { data } = await api.get('/applications');
 */

import axios from 'axios';

const api = axios.create({
  baseURL:         'http://localhost:5001/api',
  withCredentials: true,
});

// Attach JWT on every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('proctor_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// On 401 → clear token, redirect to login
api.interceptors.response.use(
  res => res,
  err => {
    if (err.response?.status === 401) {
      localStorage.removeItem('proctor_token');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export default api;
