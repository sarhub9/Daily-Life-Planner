import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';

type Listener = () => void;
const listeners = new Set<Listener>();
export const emitRefresh = () => listeners.forEach((l) => l());

/**
 * In-memory stale-while-revalidate cache (same idea as the web app's data-cache).
 * Screens render the last known data instantly and refresh quietly in the background.
 */
const store = new Map<string, unknown>();
const subs = new Map<string, Set<() => void>>();

const notify = (key: string) => subs.get(key)?.forEach((fn) => fn());

export function getCached<T>(key: string): T | undefined {
  return store.get(key) as T | undefined;
}

export function setCached<T>(key: string, value: T) {
  store.set(key, value);
  notify(key);
}

/** Wipe everything (called on sign-out so one user's data never shows for another). */
export function clearDataCache() {
  store.clear();
  subs.forEach((_, key) => notify(key));
}

/** Fetches `path`, shows cached data immediately, refetches on focus, pull-to-refresh and after emitRefresh(). */
export function useFetch<T>(path: string | null) {
  const [data, setDataState] = useState<T | null>(() => (path ? (getCached<T>(path) ?? null) : null));
  const [loading, setLoading] = useState(() => !(path && store.has(path)));
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const alive = useRef(true);

  // keep in sync with writes from other screens
  useEffect(() => {
    if (!path) return;
    const fn = () => {
      if (store.has(path)) setDataState(store.get(path) as T);
    };
    if (!subs.has(path)) subs.set(path, new Set());
    subs.get(path)!.add(fn);
    // path changed -> adopt whatever is cached for it
    if (store.has(path)) {
      setDataState(store.get(path) as T);
      setLoading(false);
    }
    return () => {
      subs.get(path)?.delete(fn);
    };
  }, [path]);

  const load = useCallback(async () => {
    if (!path) return;
    try {
      const d = await api<T>(path);
      if (!alive.current) return;
      store.set(path, d);
      notify(path);
      setDataState(d);
      setError(null);
    } catch (e) {
      if (alive.current) setError((e as Error).message);
    } finally {
      if (alive.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [path]);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  useEffect(() => {
    listeners.add(load);
    return () => {
      listeners.delete(load);
    };
  }, [load]);

  const refresh = useCallback(() => {
    setRefreshing(true);
    load();
  }, [load]);

  /** Optimistic local update; also written to the shared cache so other screens see it immediately. */
  const setData = useCallback(
    (updater: T | null | ((prev: T | null) => T | null)) => {
      setDataState((prev) => {
        const next = typeof updater === 'function' ? (updater as (p: T | null) => T | null)(prev) : updater;
        if (path && next !== null) {
          store.set(path, next);
          queueMicrotask(() => notify(path));
        }
        return next;
      });
    },
    [path],
  );

  return { data, setData, loading, refreshing, error, reload: load, refresh };
}
