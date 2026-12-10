import { createContext, useContext, useEffect, useState } from 'react';
import api from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('hisabkitab_token');
    if (!token) {
      setLoading(false);
      return;
    }

    api
      .get('/auth/me')
      .then((res) => setUser(res.data.user))
      .catch(() => {
        localStorage.removeItem('hisabkitab_token');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  async function login(email, password) {
    const res = await api.post('/auth/login', { email, password });
    localStorage.setItem('hisabkitab_token', res.data.token);
    setUser(res.data.user);
    return res.data.user;
  }

  async function registerShop(shopData) {
    const res = await api.post('/auth/register-shop', shopData);
    localStorage.setItem('hisabkitab_token', res.data.token);
    setUser(res.data.user);
    return res.data.user;
  }

  function updateSession(token, updatedUser) {
    localStorage.setItem('hisabkitab_token', token);
    setUser(updatedUser);
  }

  function logout() {
    localStorage.removeItem('hisabkitab_token');
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, registerShop, updateSession, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
