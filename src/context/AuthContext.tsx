import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { apiFetch } from '../lib/apiClient';
import type { AuthStatus, AuthUser } from '../types';

interface AuthContextValue {
  user: AuthUser | null;
  authReady: boolean;
  rememberMe: boolean;
  status: AuthStatus | null;
  refreshStatus: () => Promise<void>;
  refreshSession: () => Promise<void>;
  loginWithCredentials: (
    email: string,
    password: string,
    rememberMe?: boolean,
  ) => Promise<{ ok: boolean; error?: string; needsClaim?: boolean }>;
  claimAdminPasscode: (
    email: string,
    password: string,
    confirmPassword?: string,
    rememberMe?: boolean,
  ) => Promise<{ ok: boolean; error?: string }>;
  updateSession: (updatedUser: AuthUser) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [status, setStatus] = useState<AuthStatus | null>(null);

  const refreshSession = useCallback(async () => {
    try {
      const resp = await apiFetch('/api/auth/me');
      if (resp.ok) {
        const data = (await resp.json()) as {
          user?: AuthUser;
          rememberMe?: boolean;
        };
        if (data.user) {
          setUser(data.user);
          if (typeof data.rememberMe === 'boolean') {
            setRememberMe(data.rememberMe);
          }
          return;
        }
      }
      if (resp.status === 401) {
        setUser(null);
      }
    } catch {
      // Keep current in-memory state if offline during a background check
    }
  }, []);

  // Restore persistent HttpOnly cookie session on page load or refresh.
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const resp = await apiFetch('/api/auth/me');
        if (!active) return;
        if (resp.ok) {
          const data = (await resp.json()) as {
            user?: AuthUser;
            rememberMe?: boolean;
          };
          if (data.user) {
            setUser(data.user);
            if (typeof data.rememberMe === 'boolean') {
              setRememberMe(data.rememberMe);
            }
          }
        } else if (resp.status === 401) {
          setUser(null);
        }
      } catch {
        // Offline at boot; leave user unauthenticated without wiping server cookie.
      } finally {
        if (active) setAuthReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const refreshStatus = useCallback(async () => {
    try {
      const resp = await apiFetch('/api/auth/status');
      if (resp.ok) {
        const data = (await resp.json()) as AuthStatus;
        setStatus(data);
      }
    } catch {
      // ignore network glitches during boot
    }
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const loginWithCredentials = useCallback(
    async (email: string, password: string, keepSignedIn = true) => {
      try {
        const resp = await apiFetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password, rememberMe: keepSignedIn }),
        });
        const data = (await resp.json()) as {
          user?: AuthUser;
          rememberMe?: boolean;
          error?: string;
          needsClaim?: boolean;
        };
        if (!resp.ok || !data.user) {
          return {
            ok: false,
            error: data.error || 'Authentication failed.',
            needsClaim: data.needsClaim,
          };
        }
        setUser(data.user);
        setRememberMe(data.rememberMe ?? keepSignedIn);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error during authentication.' };
      }
    },
    [],
  );

  const claimAdminPasscode = useCallback(
    async (
      email: string,
      password: string,
      confirmPassword?: string,
      keepSignedIn = true,
    ) => {
      try {
        const resp = await apiFetch('/api/auth/admin-claim', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email,
            password,
            confirmPassword,
            rememberMe: keepSignedIn,
          }),
        });
        const data = (await resp.json()) as {
          user?: AuthUser;
          rememberMe?: boolean;
          error?: string;
        };
        if (!resp.ok || !data.user) {
          return { ok: false, error: data.error || 'Could not claim admin passcode.' };
        }
        setUser(data.user);
        setRememberMe(data.rememberMe ?? keepSignedIn);
        await refreshStatus();
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error claiming admin passcode.' };
      }
    },
    [refreshStatus],
  );

  const updateSession = useCallback((updatedUser: AuthUser) => {
    setUser(updatedUser);
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Clear client state even if offline
    } finally {
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        rememberMe,
        status,
        refreshStatus,
        refreshSession,
        loginWithCredentials,
        claimAdminPasscode,
        updateSession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
