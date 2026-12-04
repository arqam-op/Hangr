import { createContext, useContext, useEffect, useState } from 'react';
import { api } from './api.js';

const Ctx = createContext(null);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined);
  useEffect(() => { api.get('/me').then(d => setUser(d.user)).catch(() => setUser(null)); }, []);
  const value = {
    user, setUser,
    login: async (email, password) => setUser((await api.post('/auth/login', { email, password })).user),
    signup: async body => setUser((await api.post('/auth/signup', body)).user),
    logout: async () => { await api.post('/auth/logout'); setUser(null); },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useAuth = () => useContext(Ctx);
