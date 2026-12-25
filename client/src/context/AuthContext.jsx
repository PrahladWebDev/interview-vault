import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { setUnauthorizedHandler } from '../api/client.js';
import { auth } from '../api/index.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const qc = useQueryClient();
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | in | out | offline

  const enter = useCallback((u) => { setUser(u); setStatus('in'); return u; }, []);
  // The next person on this browser must not see the last person's questions
  const leave = useCallback(() => { setUser(null); setStatus('out'); qc.clear(); }, [qc]);

  // The refresh cookie brings back the last session
  const restore = useCallback(() => {
    setStatus('loading');
    // Only "not logged in" means out; no internet or a busy server must not look like a logout
    auth.restore().then(enter).catch((e) => (e.response?.status === 401 ? leave() : setStatus('offline')));
  }, [enter, leave]);

  useEffect(() => { setUnauthorizedHandler(leave); restore(); }, [leave, restore]);

  const value = useMemo(() => ({
    user, setUser, status, leave, restore,
    login: (b) => auth.login(b).then(enter),
    register: (b) => auth.register(b).then(enter),
    logout: () => auth.logout().catch(() => {}).then(leave),
  }), [user, status, enter, leave, restore]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
