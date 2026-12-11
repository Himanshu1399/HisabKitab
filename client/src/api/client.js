import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
});

// Attach JWT token to every outgoing request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('hisabkitab_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// If the server revokes the session, clear it and return to the login page
api.interceptors.response.use(
  (res) => res,
  (error) => {
    const url = error.config?.url || '';
    const isAuthCall = url.includes('/auth/login') || url.includes('/auth/register-shop');
    const status = error.response?.status;
    const msg = error.response?.data?.message || '';

    const sessionRevoked =
      (status === 401 && !isAuthCall) ||
      (status === 403 && msg === 'This account has been deactivated');

    if (sessionRevoked && localStorage.getItem('hisabkitab_token')) {
      localStorage.removeItem('hisabkitab_token');
      window.location.reload();
    }
    return Promise.reject(error);
  }
);

export default api;
