'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { SESSION_EXPIRED_EVENT } from '@/services/api';
import { loadProfile, logIn, type Profile } from '@/services/authService';
import { clearToken, saveToken, readToken } from './session';

interface AuthContext {
  /** The signed-in user, or null if there is none. */
  user: Profile | null;
  /** true while the session is being checked when the page loads. */
  loading: boolean;
  login: (email: string, password: string, staySignedIn: boolean) => Promise<Profile>;
  logout: () => void;
  /** Replaces the profile kept in memory (e.g. after a name change on the "My account" screen). */
  updateProfile: (profile: Profile) => void;
}

const Context = createContext<AuthContext | null>(null);

/**
 * Keeps the signed-in user in memory for the whole application.
 * On load, if a token exists, the profile is requested again from the backend to check that it is still valid.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    clearToken();
    setUser(null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    checkSession().then((profile) => {
      if (cancelled) return;
      setUser(profile);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Token expired or account deactivated during use: back to the login screen.
  useEffect(() => {
    window.addEventListener(SESSION_EXPIRED_EVENT, logout);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, logout);
  }, [logout]);

  const login = useCallback(async (email: string, password: string, staySignedIn: boolean) => {
    const response = await logIn(email, password);
    saveToken(response.accessToken, staySignedIn);
    setUser(response.user);
    return response.user;
  }, []);

  const updateProfile = useCallback((profile: Profile) => setUser(profile), []);

  const value = useMemo(
    () => ({ user, loading, login, logout, updateProfile }),
    [user, loading, login, logout, updateProfile],
  );

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

/** Reloads the profile if a token exists. Token missing, expired or refused: no session (null). */
async function checkSession(): Promise<Profile | null> {
  if (!readToken()) return null;
  try {
    return await loadProfile();
  } catch {
    clearToken();
    return null;
  }
}

/** Access to the session in any client component: const { user } = useAuth(); */
export function useAuth(): AuthContext {
  const context = useContext(Context);
  if (!context) {
    throw new Error('useAuth must be used inside <AuthProvider>.');
  }
  return context;
}
