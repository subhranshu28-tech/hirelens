import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, post } from './api';
import type { MeResponse, Profile, Role, User } from './types';

interface AuthContextValue {
  user: User | null;
  profile: Profile | null;
  completeness: number;
  provider: 'local' | 'llm';
  loading: boolean;
  refresh: () => Promise<void>;
  login: (email: string, password: string) => Promise<User>;
  register: (data: { name: string; email: string; password: string; role: Role; company?: string }) => Promise<User>;
  logout: () => Promise<void>;
  setProfile: (p: Profile) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [completeness, setCompleteness] = useState(0);
  const [provider, setProvider] = useState<'local' | 'llm'>('local');
  const [loading, setLoading] = useState(true);

  const applyMe = (me: MeResponse) => {
    setUser(me.user);
    setProfile(me.profile);
    setCompleteness(me.completeness || 0);
    setProvider(me.provider || 'local');
  };

  const refresh = useCallback(async () => {
    try {
      const me = await api<MeResponse>('/api/me');
      applyMe(me);
    } catch {
      setUser(null);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await post<{ user: User }>('/api/auth/login', { email, password });
    await refresh();
    return res.user;
  }, [refresh]);

  const register = useCallback(async (data: { name: string; email: string; password: string; role: Role; company?: string }) => {
    const res = await post<{ user: User }>('/api/auth/register', data);
    await refresh();
    return res.user;
  }, [refresh]);

  const logout = useCallback(async () => {
    await post('/api/auth/logout');
    setUser(null);
    setProfile(null);
    setCompleteness(0);
  }, []);

  const value = useMemo(
    () => ({ user, profile, completeness, provider, loading, refresh, login, register, logout, setProfile }),
    [user, profile, completeness, provider, loading, refresh, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
