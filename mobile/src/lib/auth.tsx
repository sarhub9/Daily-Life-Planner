import { ClerkProvider, useAuth as useClerkAuth } from '@clerk/expo';
import { tokenCache } from '@clerk/expo/token-cache';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { api, ApiError, setTokenGetter, setUnauthorizedHandler } from './api';
import { clearDataCache } from './data';
import type { CurrentUser } from './types';

const PUBLISHABLE_KEY = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ?? '';

interface AuthValue {
  user: CurrentUser | null;
  loading: boolean;
  /** Message to show on the sign-in screen (e.g. account pending approval). */
  notice: string;
  clearNotice: () => void;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const Ctx = createContext<AuthValue>({
  user: null,
  loading: true,
  notice: '',
  clearNotice: () => {},
  logout: async () => {},
  refreshUser: async () => {},
});

function Inner({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn, getToken, signOut } = useClerkAuth();
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [resolving, setResolving] = useState(false);
  const [notice, setNotice] = useState('');
  const signOutRef = useRef(signOut);
  signOutRef.current = signOut;

  useEffect(() => {
    setTokenGetter(() => getToken());
    return () => setTokenGetter(null);
  }, [getToken]);

  const refreshUser = useCallback(async () => {
    const data = await api<{ user: CurrentUser }>('/api/auth/me');
    setUser(data.user);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearDataCache();
      setUser(null);
      signOutRef.current().catch(() => undefined);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      clearDataCache();
      setUser(null);
      setResolving(false);
      return;
    }
    let active = true;
    setResolving(true);
    (async () => {
      try {
        // A brand-new account can race with the server-side user creation (webhook), so retry transient errors.
        for (let attempt = 0; ; attempt++) {
          try {
            await refreshUser();
            break;
          } catch (err) {
            const fatal = err instanceof ApiError && [401, 403, 503].includes(err.status);
            if (fatal || attempt >= 3 || !active) throw err;
            await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
          }
        }
        if (active) setNotice('');
      } catch (e) {
        if (!active) return;
        // 403 = pending approval / suspended, 503 = maintenance: sign out and explain why.
        if (e instanceof ApiError && (e.status === 403 || e.status === 503)) setNotice(e.message);
        else if (e instanceof ApiError && e.status === 401) setNotice('The server rejected your sign-in (401). The app and the server must use the same Clerk project/keys.');
        else setNotice(`Could not load your account (${e instanceof Error ? e.message : 'network error'}). Check your connection and try again.`);
        setUser(null);
        await signOutRef.current().catch(() => undefined);
      } finally {
        if (active) setResolving(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [isLoaded, isSignedIn, refreshUser]);

  const logout = useCallback(async () => {
    clearDataCache();
    setUser(null);
    await signOut().catch(() => undefined);
  }, [signOut]);

  const loading = !isLoaded || (isSignedIn === true && !user && resolving);

  return (
    <Ctx.Provider value={{ user, loading, notice, clearNotice: () => setNotice(''), logout, refreshUser }}>
      {children}
    </Ctx.Provider>
  );
}

export function AuthProvider({ children }: { children: ReactNode }) {
  return (
    <ClerkProvider publishableKey={PUBLISHABLE_KEY} tokenCache={tokenCache}>
      <Inner>{children}</Inner>
    </ClerkProvider>
  );
}

export const useAuth = () => useContext(Ctx);
