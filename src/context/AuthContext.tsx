import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { AuthStatus, AuthUser } from '../types';

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  authReady: boolean;
  status: AuthStatus | null;
  refreshStatus: () => Promise<void>;
  loginWithCredentials: (
    email: string,
    password: string,
  ) => Promise<{ ok: boolean; error?: string; needsClaim?: boolean }>;
  claimAdminPasscode: (
    email: string,
    password: string,
    confirmPassword?: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  updateSession: (newToken: string, updatedUser: AuthUser) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const SESSION_STORAGE_KEY = 'tt.session';

function readStoredToken(): string | null {
  try {
    return window.sessionStorage.getItem(SESSION_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStoredToken(value: string | null): void {
  try {
    if (value) window.sessionStorage.setItem(SESSION_STORAGE_KEY, value);
    else window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Storage can be blocked (private mode); the session just won't survive a refresh.
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [status, setStatus] = useState<AuthStatus | null>(null);
  const tokenRef = useRef<string | null>(null);

  useEffect(() => {
    tokenRef.current = token;
    if (token) writeStoredToken(token);
  }, [token]);

  // Restore a previous session after a page refresh.
  useEffect(() => {
    const stored = readStoredToken();
    if (!stored) {
      setAuthReady(true);
      return;
    }
    let active = true;
    void (async () => {
      try {
        const resp = await fetch('/api/auth/me', {
          headers: { Authorization: `Bearer ${stored}` },
        });
        if (!active) return;
        if (resp.ok) {
          const data = (await resp.json()) as { user?: AuthUser };
          if (data.user && !tokenRef.current) {
            setToken(stored);
            setUser(data.user);
          }
        } else if (resp.status === 401) {
          writeStoredToken(null);
        }
      } catch {
        // Offline at boot: keep the stored token and let the user retry.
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
      const resp = await fetch('/api/auth/status');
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

  const loginWithCredentials = useCallback(async (email: string, password: string) => {
    try {
      const resp = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = (await resp.json()) as {
        token?: string;
        user?: AuthUser;
        error?: string;
        needsClaim?: boolean;
      };
      if (!resp.ok || !data.token || !data.user) {
        return {
          ok: false,
          error: data.error || 'Authentication failed.',
          needsClaim: data.needsClaim,
        };
      }
      setToken(data.token);
      setUser(data.user);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error during authentication.' };
    }
  }, []);

  const claimAdminPasscode = useCallback(
    async (email: string, password: string, confirmPassword?: string) => {
      try {
        const resp = await fetch('/api/auth/admin-claim', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password, confirmPassword }),
        });
        const data = (await resp.json()) as {
          token?: string;
          user?: AuthUser;
          error?: string;
        };
        if (!resp.ok || !data.token || !data.user) {
          return { ok: false, error: data.error || 'Could not claim admin passcode.' };
        }
        setToken(data.token);
        setUser(data.user);
        await refreshStatus();
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error claiming admin passcode.' };
      }
    },
    [refreshStatus],
  );

  const updateSession = useCallback((newToken: string, updatedUser: AuthUser) => {
    setToken(newToken);
    setUser(updatedUser);
    writeStoredToken(newToken);
  }, []);

  const logout = useCallback(async () => {
    tokenRef.current = null;
    writeStoredToken(null);
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        authReady,
        status,
        refreshStatus,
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
