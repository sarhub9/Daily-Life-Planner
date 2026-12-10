"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { clearDataCache, revalidateKey, setCacheUser } from "@/lib/data-cache";
import { currentUser as mockUser } from "@/lib/mock";
import type { CurrentUser } from "@/lib/types";
import { LoadingScreen } from "./splash";

interface AuthContextValue {
  user: CurrentUser;
  loading: boolean;
  dbReady: boolean;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: mockUser,
  loading: true,
  dbReady: false,
  refreshUser: async () => {},
  logout: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<CurrentUser>(mockUser);
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [dbReady, setDbReady] = useState(false);

  const handleUnauthorized = useCallback(async () => {
    clearDataCache();
    setDbReady(true);
    setAuthorized(false);
    // Clear any stale/revoked cookie so proxy.ts does not loop back to /dashboard
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" }).catch(() => undefined);
    router.replace("/login");
  }, [router]);

  const refreshUser = useCallback(async () => {
    try {
      const data = await revalidateKey<{ user: CurrentUser }>("/api/auth/me", true);
      setCacheUser(data.user.id);
      setUser(data.user);
      setDbReady(true);
      setAuthorized(true);
    } catch (err) {
      if (err instanceof ApiClientError && (err.status === 401 || err.status === 403)) {
        await handleUnauthorized();
      } else if (err instanceof ApiClientError && err.status === 503) {
        clearDataCache();
        setDbReady(false);
        setUser(mockUser);
        setAuthorized(true);
      } else {
        await handleUnauthorized();
      }
    } finally {
      setLoading(false);
    }
  }, [handleUnauthorized]);

  useEffect(() => {
    let active = true;
    revalidateKey<{ user: CurrentUser }>("/api/auth/me", false)
      .then((data) => {
        if (!active) return;
        setCacheUser(data.user.id);
        setUser(data.user);
        setDbReady(true);
        setAuthorized(true);
        setLoading(false);
      })
      .catch(async (err) => {
        if (!active) return;
        if (err instanceof ApiClientError && (err.status === 401 || err.status === 403)) {
          await handleUnauthorized();
        } else if (err instanceof ApiClientError && err.status === 503) {
          clearDataCache();
          setDbReady(false);
          setUser(mockUser);
          setAuthorized(true);
          setLoading(false);
        } else {
          await handleUnauthorized();
        }
      });
    return () => {
      active = false;
    };
  }, [handleUnauthorized]);

  const logout = useCallback(async () => {
    // Unmount protected UI immediately into LoadingScreen before clearing cache/session
    setAuthorized(false);
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Ignore if DB is unconfigured
    }
    clearDataCache();
    router.replace("/login");
  }, [router]);

  if (loading || !authorized) {
    return <LoadingScreen />;
  }

  return (
    <AuthContext.Provider value={{ user, loading, dbReady, refreshUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
