"use client";

import {
  Bell,
  BellRing,
  CalendarDays,
  CalendarRange,
  ChartNoAxesColumn,
  ChevronDown,
  Flame,
  House,
  LayoutGrid,
  ListTodo,
  LogOut,
  Menu,
  NotebookText,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  SquareCheckBig,
  Target,
  X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "./auth-provider";
import { apiFetch, notifyRefresh } from "@/lib/api-client";
import { notifications as mockNotifications } from "@/lib/mock";
import type { AppNotification, CurrentUser } from "@/lib/types";
import { Avatar, cn } from "./ui";
import { NotificationMenu } from "./notification-menu";
import { QuickAdd } from "./quick-add";

const nav = [
  { href: "/dashboard", label: "Dashboard", icon: House },
  { href: "/tasks", label: "Tasks", icon: SquareCheckBig },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/habits", label: "Habits", icon: Flame },
  { href: "/goals", label: "Goals", icon: Target },
  { href: "/notes", label: "Notes & Journal", icon: NotebookText },
  { href: "/analytics", label: "Analytics", icon: ChartNoAxesColumn },
];

const secondary = [
  { href: "/notifications", label: "Notifications", icon: BellRing },
  { href: "/settings", label: "Settings", icon: Settings },
  { href: "/admin", label: "Super Admin", icon: ShieldCheck },
];

export function LogoMark({ size = 56 }: { size?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/brand/logo-auth.png" alt="" width={size} height={size} className="shrink-0" />;
}

export function Logo({ size = 56, onLight = false, stacked = false, compact = false }: { size?: number; onLight?: boolean; stacked?: boolean; compact?: boolean }) {
  return (
    <Link
      href="/dashboard"
      className={cn("flex items-center", compact ? "gap-2" : "gap-3", stacked && "flex-col gap-2 text-center")}
      aria-label="Daily Life Planner"
    >
      <LogoMark size={size} />
      <span className="leading-none">
        <span className={cn("block font-extrabold tracking-tight", compact ? "text-[13px] sm:text-[15px]" : "text-[19px] sm:text-[22px]", onLight ? "text-[#14110c]" : "text-ink")}>
          Daily Life
        </span>
        <span className={cn("block font-extrabold tracking-tight", compact ? "mt-0.5 text-[13px] sm:text-[15px]" : "mt-1 text-[19px] sm:text-[22px]", onLight ? "text-[#14110c]/80" : "text-amber-500")}>
          Planner
        </span>
      </span>
    </Link>
  );
}

function NavItem({
  href,
  label,
  icon: Icon,
  active,
  onClick,
  badge,
  large,
}: {
  href: string;
  label: string;
  icon: typeof Bell;
  active: boolean;
  onClick?: () => void;
  badge?: number;
  large?: boolean;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group flex items-center gap-3.5 rounded-xl px-4 py-2.5 text-[13px] sm:text-[15px] font-medium transition",
        large && "gap-3 rounded-xl px-3 py-2.5 text-[13px] sm:text-[15px]",
        active
          ? "bg-[linear-gradient(90deg,#ffe3b3,#fff0d6)] font-semibold text-ink"
          : "text-ink-2 hover:bg-amber-100",
      )}
    >
      <span className={cn("flex shrink-0 items-center justify-center", active ? "text-amber-500" : "text-ink-2")}>
        <Icon size={large ? 20 : 22} strokeWidth={1.8} />
      </span>
      <span className="flex-1">{label}</span>
      {badge ? (
        <span className="gradient-red flex min-w-[20px] items-center justify-center rounded-full px-1.5 text-[11px] font-extrabold leading-5 !text-white">
          {badge}
        </span>
      ) : null}
    </Link>
  );
}

function SidebarContent({
  onNavigate,
  unread,
  large,
  user,
  onLogout,
}: {
  onNavigate?: () => void;
  unread: number;
  large?: boolean;
  user: CurrentUser;
  onLogout: () => void;
}) {
  const pathname = usePathname();
  const is = (href: string) =>
    pathname === href || pathname.startsWith(href + "/");

  const isAdmin = user.role === "Super Admin";
  const items = [...nav, ...(isAdmin ? [secondary[2]] : [])];

  if (!large) {
    return (
      <div className="flex h-full flex-col">
        <div className="flex justify-center px-4 pb-5 pt-6">
          <Logo size={64} stacked />
        </div>
        <nav className="space-y-1 px-3" aria-label="Main">
          {items.map((n) => (
            <NavItem key={n.href} {...n} active={is(n.href)} onClick={onNavigate} />
          ))}
        </nav>
        <div className="mx-6 my-5 border-t border-line" />
        <Link href="/settings" className="mx-3 flex items-center gap-3 rounded-xl px-3 py-2 transition hover:bg-amber-100">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#ffc93c,#ff9f1c)] text-lg font-bold text-white ring-4 ring-[#fde3b0]">
            {user.first[0]}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1 text-[12px] sm:text-[14px] font-bold leading-tight">
              <span className="truncate">{user.name}</span>
              <ChevronDown size={14} className="shrink-0" />
            </span>
            <span className="block text-xs text-muted">Stay productive!</span>
          </span>
        </Link>
        <div className="flex-1" />
        <div className="space-y-1 px-3 pb-5">
          <NavItem {...secondary[1]} active={is("/settings")} onClick={onNavigate} />
          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center gap-3.5 rounded-xl px-4 py-2.5 text-[13px] sm:text-[15px] font-medium text-ink-2 transition hover:bg-amber-100"
          >
            <LogOut size={22} strokeWidth={1.8} /> Logout
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="h-12" />
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-2" aria-label="Main">
        {[...nav, secondary[0], secondary[1], ...(isAdmin ? [secondary[2]] : [])].map((n) => (
          <NavItem
            key={n.href}
            {...n}
            active={is(n.href)}
            onClick={onNavigate}
            large
            badge={n.href === "/notifications" ? unread : undefined}
          />
        ))}
      </nav>
      <div className="border-t border-line/70 p-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
        <div className="rounded-2xl border border-line bg-white p-3 shadow-card">
          <div className="flex items-center gap-3">
            <Avatar name={user.name} size={40} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] sm:text-[15px] font-extrabold leading-tight">{user.name}</p>
              <p className="mt-0.5 truncate text-[11px] sm:text-[12.5px] text-muted">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-danger/30 bg-danger/10 text-[12px] sm:text-[14px] font-bold !text-danger transition active:scale-[0.98]"
          >
            <LogOut size={16} /> Log out
          </button>
        </div>
      </div>
    </div>
  );
}

function MobileTabs({ onMore, onAdd }: { onMore: () => void; onAdd: () => void }) {
  const pathname = usePathname();
  const is = (href: string) => pathname === href || pathname.startsWith(href + "/");
  const item = (active: boolean) =>
    cn(
      "flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl py-1.5 text-[11px] font-semibold leading-none transition active:scale-95",
      active ? "text-amber-600" : "text-[#8a8174]",
    );
  const icon = (active: boolean) =>
    cn(
      "flex h-8 w-14 items-center justify-center rounded-full transition",
      active && "bg-[linear-gradient(90deg,#ffe3b3,#fff0d6)]",
    );
  const tab = (href: string, label: string, Icon: typeof Bell) => (
    <Link key={href} href={href} aria-current={is(href) ? "page" : undefined} className={item(is(href))}>
      <span className={icon(is(href))}>
        <Icon size={22} strokeWidth={is(href) ? 2.3 : 1.8} />
      </span>
      {label}
    </Link>
  );
  return (
    <nav
      aria-label="Tabs"
      className="fixed inset-x-3 bottom-[max(env(safe-area-inset-bottom),0.75rem)] z-30 flex transform-gpu will-change-transform items-center rounded-[28px] border border-line bg-white px-2 py-2 shadow-[0_18px_40px_-14px_rgba(180,110,20,0.4)] lg:hidden"
    >
      {tab("/dashboard", "Home", House)}
      {tab("/tasks", "Tasks", SquareCheckBig)}
      <div className="flex flex-1 items-center justify-center">
        <button
          onClick={onAdd}
          aria-label="Quick add"
          className="-my-3 flex size-16 items-center justify-center rounded-full bg-[linear-gradient(135deg,#ffb12a,#f68a05)] text-white shadow-[0_12px_22px_-8px_rgba(246,138,5,0.8)] ring-[6px] ring-white transition active:scale-95"
        >
          <Plus size={32} strokeWidth={2.6} />
        </button>
      </div>
      {tab("/calendar", "Calendar", CalendarDays)}
      <button onClick={onMore} aria-label="More" className={item(false)}>
        <span className={icon(false)}>
          <Menu size={22} strokeWidth={1.8} />
        </span>
        More
      </button>
    </nav>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  const { user, dbReady, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [quick, setQuick] = useState(false);
  const [items, setItems] = useState<AppNotification[]>(() => (dbReady ? [] : mockNotifications));
  const [bell, setBell] = useState(false);
  const [bellM, setBellM] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const unread = items.filter((n) => n.unread).length;
  const closeBell = useCallback(() => setBell(false), []);
  const closeBellM = useCallback(() => setBellM(false), []);

  useEffect(() => {
    if (!dbReady) return;
    let active = true;
    const sync = () => {
      apiFetch<{ notifications: AppNotification[] }>("/api/notifications")
        .then((data) => {
          if (active) setItems(data.notifications);
        })
        .catch(() => undefined);
    };
    sync();
    window.addEventListener("dlp:refresh", sync);
    return () => {
      active = false;
      window.removeEventListener("dlp:refresh", sync);
    };
  }, [dbReady]);

  const markAllRead = async () => {
    setItems((is) => is.map((n) => ({ ...n, unread: false })));
    if (dbReady) {
      await apiFetch("/api/notifications/read-all", { method: "POST" }).catch(() => undefined);
      notifyRefresh();
    }
  };

  const markRead = async (id: string) => {
    setItems((is) => is.map((n) => (n.id === id ? { ...n, unread: false } : n)));
    if (dbReady) {
      await apiFetch(`/api/notifications/${id}`, { method: "PATCH", json: { unread: false } }).catch(() => undefined);
      notifyRefresh();
    }
  };

  // "/" focuses search, like most productivity apps
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(t.tagName) && !t.isContentEditable) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  return (
    <div className="min-h-screen max-lg:min-h-dvh lg:pl-60">
      {/* desktop sidebar */}
      <aside className="sidebar-bg fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-line/60 lg:block dark:border-r-0 dark:bg-surface">
        <SidebarContent unread={unread} user={user} onLogout={logout} />
      </aside>

      {/* mobile menu: slides in from the left, fades the backdrop, and animates out too */}
      <div
        className={cn(
          "fixed inset-0 z-40 lg:hidden",
          !open && "pointer-events-none invisible [transition:visibility_0s_linear_0.35s]",
        )}
        aria-hidden={!open}
      >
        <div
          className={cn(
            "absolute inset-0 bg-black/55 backdrop-blur-sm transition-opacity duration-300",
            open ? "opacity-100" : "opacity-0",
          )}
          onClick={() => setOpen(false)}
        />
        <aside
          className={cn(
            "absolute inset-y-0 left-0 w-[80%] max-w-[300px] bg-[color:var(--cream)] shadow-pop transition-transform duration-[350ms] ease-[cubic-bezier(0.22,1,0.36,1)]",
            open ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <button
            aria-label="Close menu"
            className="absolute right-3 top-3 z-10 flex size-8 items-center justify-center rounded-full border border-line bg-[var(--glass)] text-ink-2 transition active:scale-90 hover:bg-amber-100"
            onClick={() => setOpen(false)}
          >
            <X size={16} />
          </button>
          <SidebarContent unread={unread} onNavigate={() => setOpen(false)} large user={user} onLogout={logout} />
        </aside>
      </div>

      <header className="sticky top-0 z-30 hidden items-center gap-4 bg-[color:var(--page-bg)]/80 px-8 pb-2 pt-5 backdrop-blur-md lg:flex 2xl:px-12">
        <div className="relative max-w-xl flex-1">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-2" />
          <input
            ref={searchRef}
            aria-label="Search"
            placeholder="Search tasks, notes, events..."
            className="h-12 w-full rounded-full border border-line bg-white pl-12 pr-10 text-[13px] sm:text-[15px] shadow-card placeholder:text-muted focus:border-amber-500 focus:outline-2 focus:outline-amber-300"
          />
        </div>
        <div className="flex-1" />
        <NotificationMenu
          items={items}
          open={bell}
          onToggle={() => setBell((b) => !b)}
          onClose={closeBell}
          onMarkAll={markAllRead}
          onRead={markRead}
        />
        <button
          onClick={() => setQuick(true)}
          className="inline-flex h-12 items-center gap-2 rounded-full bg-[linear-gradient(135deg,#ffb12a,#f68a05)] px-6 text-[13px] sm:text-[15px] font-bold text-white shadow-[0_10px_20px_-8px_rgba(246,138,5,0.7)] transition hover:brightness-105 active:scale-[0.98]"
        >
          <Plus size={20} strokeWidth={2.4} /> Quick Add
        </button>
      </header>

      {/* mobile header */}
      <header className="sticky top-0 z-20 flex items-center bg-[color:var(--page-bg)]/90 px-4 pb-2 pt-3 backdrop-blur-md lg:hidden">
        <div className="relative mr-3 min-w-0 flex-1">
          <Search size={19} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-2" />
          <input
            aria-label="Search"
            placeholder="Search tasks, notes..."
            className="h-12 w-full rounded-full border border-line bg-white pl-11 pr-4 text-[13px] sm:text-[15px] shadow-card placeholder:text-muted focus:border-amber-500 focus:outline-2 focus:outline-amber-300"
          />
        </div>
        <NotificationMenu
          items={items}
          open={bellM}
          onToggle={() => setBellM((b) => !b)}
          onClose={closeBellM}
          onMarkAll={markAllRead}
          onRead={markRead}
        />
      </header>

      <main className="w-full px-4 pb-28 pt-5 sm:px-8 lg:py-4 2xl:px-12">{children}</main>
      <MobileTabs onMore={() => setOpen(true)} onAdd={() => setQuick(true)} />
      <QuickAdd open={quick} onClose={() => setQuick(false)} />
    </div>
  );
}
