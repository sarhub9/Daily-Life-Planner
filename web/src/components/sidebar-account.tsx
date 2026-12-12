"use client";

import { useClerk } from "@clerk/nextjs";
import { ChevronsUpDown, LogOut, Settings, UserCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "./auth-provider";
import { Avatar, cn } from "./ui";

export function SidebarAccount({ variant = "sidebar" }: { variant?: "sidebar" | "drawer" }) {
  const { user } = useAuth();
  const { signOut } = useClerk();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const isDrawer = variant === "drawer";

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const signOutUser = async () => {
    setOpen(false);
    await signOut({ redirectUrl: "/sign-in" });
    router.replace("/sign-in");
  };

  return (
    <div
      ref={rootRef}
      className={cn(
        "relative",
        isDrawer ? "px-3 pb-4" : "border-t border-line/70 p-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]",
      )}
    >
      {open ? (
        <div
          role="menu"
          aria-label="Account menu"
          className={cn(
            "absolute bottom-full z-50 mb-2 overflow-hidden rounded-2xl border border-line bg-surface shadow-pop",
            isDrawer ? "left-3 right-3" : "inset-x-0",
          )}
        >
          <div className="flex items-center gap-2.5 border-b border-line-soft px-3.5 py-3">
            <Avatar name={user.name} size={36} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13.5px] font-bold leading-tight text-ink">{user.name}</p>
              <p className="truncate text-[11.5px] text-muted">{user.email}</p>
            </div>
          </div>
          <div className="py-1">
            <Link
              href="/account"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex w-full items-center gap-3 px-3.5 py-2.5 text-[14px] font-medium text-ink-2 transition hover:bg-amber-100"
            >
              <UserCircle size={17} strokeWidth={1.8} />
              Manage account
            </Link>
            <Link
              href="/settings"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex w-full items-center gap-3 px-3.5 py-2.5 text-[14px] font-medium text-ink-2 transition hover:bg-amber-100"
            >
              <Settings size={17} strokeWidth={1.8} />
              Settings
            </Link>
          </div>
          <div className="border-t border-line-soft py-1">
            <button
              type="button"
              role="menuitem"
              onClick={() => void signOutUser()}
              className="flex w-full items-center gap-3 px-3.5 py-2.5 text-[14px] font-medium text-ink-2 transition hover:bg-amber-100"
            >
              <LogOut size={17} strokeWidth={1.8} />
              Sign out
            </button>
          </div>
        </div>
      ) : null}

      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex w-full items-center gap-2.5 text-left transition",
          isDrawer
            ? cn("rounded-xl px-2.5 py-2 hover:bg-amber-100", open && "bg-amber-100")
            : cn(
                "rounded-xl border border-line bg-white p-3 shadow-card hover:bg-amber-50/80",
                open && "ring-2 ring-amber-200",
              ),
        )}
      >
        <Avatar name={user.name} size={isDrawer ? 36 : 40} />
        <span className="min-w-0 flex-1">
          <span
            className={cn(
              "block truncate font-bold leading-tight text-ink",
              isDrawer ? "text-[12px] sm:text-[13.5px]" : "text-[13px] sm:text-[15px]",
            )}
          >
            {user.name}
          </span>
          <span className="block truncate text-[11px] text-muted">
            {isDrawer ? "Stay productive!" : user.email}
          </span>
        </span>
        <ChevronsUpDown size={15} className="shrink-0 text-muted" />
      </button>
    </div>
  );
}