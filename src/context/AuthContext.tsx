import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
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
  ) => Promise<{ ok: boolean; error?: string }>;
  loginWithGoogle: () => Promise<{ ok: boolean; error?: string }>;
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
  // The Firebase listener is subscribed once; it reads the live token through this ref
  // instead of re-subscribing on every token change (which could re-login a user mid-logout).
  const tokenRef = useRef<string | null>(null);

  useEffect(() => {
    tokenRef.current = token;
    // Only persist real tokens here: the initial null render must not wipe a stored session
    // before it is restored, and logout() clears storage explicitly.
    if (token) writeStoredToken(token);
  }, [token]);

  // Restore a previous session after a page refresh.
  useEffect(() => {
    const stored = readStoredToken();
    if (!stored) return;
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

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser && !tokenRef.current) {
        try {
          const idToken = await fbUser.getIdToken();
          const resp = await fetch('/api/auth/firebase-sync', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ idToken }),
          });
          if (resp.ok) {
            const data = (await resp.json()) as { token: string; user: AuthUser };
            setToken(data.token);
            setUser(data.user);
          }
        } catch {
          // User may not be an approved member yet
        }
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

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
    async (email: string, password: string) => {
      try {
        const resp = await fetch('/api/auth/admin-claim', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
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

  const loginWithGoogle = useCallback(async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const idToken = await cred.user.getIdToken();
      const resp = await fetch('/api/auth/firebase-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });
      const data = (await resp.json()) as {
        token?: string;
        user?: AuthUser;
        error?: string;
      };
      if (!resp.ok || !data.token || !data.user) {
        return {
          ok: false,
          error: data.error || 'Google account is not authorized as an active Team Terminator member.',
        };
      }
      setToken(data.token);
      setUser(data.user);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Google Sign-In failed.',
      };
    }
  }, []);

  const logout = useCallback(async () => {
    tokenRef.current = null;
    writeStoredToken(null);
    setToken(null);
    setUser(null);
    try {
      await signOut(auth);
    } catch {
      // ignore if signed in purely via server credentials
    }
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
        loginWithGoogle,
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
