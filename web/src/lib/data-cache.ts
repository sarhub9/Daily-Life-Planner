"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { apiFetch } from "./api-client";

interface CacheEntry<T = unknown> {
  data: T;
  fetchedAt: number;
  stale: boolean;
}

const store = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<unknown>>();
const listeners = new Map<string, Set<() => void>>();

let activeUserId: string | null = null;
const FRESH_MS = 2_000;

function emit(key: string) {
  const subs = listeners.get(key);
  if (subs) {
    for (const fn of subs) fn();
  }
}

export function setCacheUser(userId: string | null) {
  if (activeUserId !== userId) {
    activeUserId = userId;
    store.clear();
    inflight.clear();
    for (const key of listeners.keys()) emit(key);
  }
}

export function clearDataCache() {
  activeUserId = null;
  store.clear();
  inflight.clear();
  for (const key of listeners.keys()) emit(key);
}

export function getCached<T>(key: string): T | undefined {
  return store.get(key)?.data as T | undefined;
}

export function setCached<T>(key: string, data: T, notify = true) {
  store.set(key, { data, fetchedAt: Date.now(), stale: false });
  if (notify) emit(key);
}

export function mutateCache<T>(key: string, updater: (prev: T) => T) {
  const prev = store.get(key)?.data as T | undefined;
  if (prev === undefined) return;
  const next = updater(prev);
  store.set(key, { data: next, fetchedAt: Date.now(), stale: false });
  emit(key);
}

export function invalidateCache(...keys: string[]) {
  for (const key of keys) {
    const entry = store.get(key);
    if (entry) {
      entry.stale = true;
    }
    emit(key);
  }
}

export async function revalidateKey<T>(key: string, force = false): Promise<T> {
  const existingInflight = inflight.get(key) as Promise<T> | undefined;
  if (existingInflight && !force) {
    return existingInflight;
  }

  const entry = store.get(key);
  if (!force && entry && !entry.stale && Date.now() - entry.fetchedAt < FRESH_MS) {
    return entry.data as T;
  }

  const requestUser = activeUserId;
  const promise = apiFetch<T>(key)
    .then((data) => {
      if (activeUserId === requestUser) {
        setCached(key, data);
      }
      return data;
    })
    .finally(() => {
      if (inflight.get(key) === promise) {
        inflight.delete(key);
      }
    });

  inflight.set(key, promise);
  return promise;
}

/**
 * User-scoped Stale-While-Revalidate hook backed by useSyncExternalStore.
 * - Renders cached data instantaneously (0ms) on tab switches
 * - Revalidates against the server on mount, invalidation, and tab visibility
 * - Clears automatically on user change / logout so data never leaks
 */
export function useCachedQuery<T>(
  key: string | null,
  enabled: boolean,
  fallback: T,
  onData?: (data: T) => void,
): { data: T; loading: boolean; refresh: () => Promise<void> } {
  const subscribe = useCallback(
    (notify: () => void) => {
      if (!key || !enabled) return () => {};
      if (!listeners.has(key)) listeners.set(key, new Set());
      listeners.get(key)!.add(notify);
      return () => {
        listeners.get(key)?.delete(notify);
      };
    },
    [key, enabled],
  );

  const getSnapshot = useCallback((): T | undefined => {
    if (!key || !enabled) return undefined;
    return getCached<T>(key);
  }, [key, enabled]);

  const cached = useSyncExternalStore(subscribe, getSnapshot, () => undefined);

  useEffect(() => {
    if (!key || !enabled) return;
    let active = true;

    const run = (force = false) => {
      revalidateKey<T>(key, force)
        .then((fresh) => {
          if (active) onData?.(fresh);
        })
        .catch(() => undefined);
    };

    run(false);

    if (!listeners.has(key)) listeners.set(key, new Set());
    const onInvalidate = () => {
      if (store.get(key)?.stale) run(true);
    };
    listeners.get(key)!.add(onInvalidate);

    const onVisibility = () => {
      if (document.visibilityState === "visible") run(false);
    };
    const onGlobalRefresh = () => run(true);

    window.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("dlp:refresh", onGlobalRefresh);

    return () => {
      active = false;
      listeners.get(key)?.delete(onInvalidate);
      window.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("dlp:refresh", onGlobalRefresh);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled]);

  const refresh = useCallback(async () => {
    if (!key || !enabled) return;
    const fresh = await revalidateKey<T>(key, true);
    onData?.(fresh);
  }, [key, enabled, onData]);

  return {
    data: cached !== undefined ? cached : fallback,
    loading: Boolean(key && enabled && cached === undefined),
    refresh,
  };
}
