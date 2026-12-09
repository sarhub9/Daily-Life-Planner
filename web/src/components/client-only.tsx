"use client";

import { useSyncExternalStore, type ReactNode } from "react";

const subscribe = () => () => {};

export function useMounted() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

/** Renders children only in the browser. Used for anything that reads the current date/time. */
export function ClientOnly({
  children,
  fallback,
}: {
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const mounted = useMounted();
  if (!mounted)
    return (
      fallback ?? (
        <div className="space-y-4">
          <div className="h-10 w-64 animate-pulse rounded-2xl bg-amber-100" />
          <div className="h-64 animate-pulse rounded-3xl bg-amber-100/60" />
        </div>
      )
    );
  return <>{children}</>;
}
