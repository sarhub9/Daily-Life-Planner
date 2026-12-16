"use client";

import {
  AlarmClock,
  Bell,
  BellRing,
  CalendarDays,
  CalendarRange,
  ChartNoAxesColumn,
  Flame,
  House,
  LayoutGrid,
  ListTodo,
  Menu,
  NotebookText,
  Plus,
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
import { apiFetch } from "@/lib/api-client";
import { mutateCache, revalidateKey, useCachedQuery } from "@/lib/data-cache";
import { notifications as mockNotifications } from "@/lib/mock";
import type { AppNotification } from "@/lib/types";
import { useVisibleNotifications } from "@/lib/notifications";
import { NotificationBridge } from "@/components/notification-bridge";
import { cn, useScrollLock } from "./ui";
import { NotificationMenu } from "./notification-menu";
import { GlobalSearch, type GlobalSearchHandle } from "./global-search";
import { QuickAdd } from "./quick-add";
import { SidebarAccount } from "./sidebar-account";

const nav = [
  { href: "/dashboard", label: "Dashboard", icon: House },
  { href: "/tasks", label: "Tasks", icon: SquareCheckBig },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/reminders", label: "Reminders", icon: AlarmClock },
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
  isAdmin,
}: {
  onNavigate?: () => void;
  unread: number;
  large?: boolean;
  isAdmin: boolean;
}) {
  const pathname = usePathname();

  const is = (href: string) =>
    pathname === href || pathname.startsWith(href + "/");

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
        <div className="flex-1" />
        <SidebarAccount variant="sidebar" />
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
      <SidebarAccount variant="drawer" />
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
  const { user, dbReady } = useAuth();
  const isAdmin = user.role === "Super Admin";
  const [open, setOpen] = useState(false);
  const [quick, setQuick] = useState(false);
  useScrollLock(open);
  const [localFallbackItems, setLocalFallbackItems] = useState<AppNotification[]>(mockNotifications);
  const { data: notifData } = useCachedQuery<{ notifications: AppNotification[]; preferences?: { push?: boolean; local?: boolean } }>(
    "/api/notifications",
    dbReady,
    dbReady ? { notifications: [] } : { notifications: localFallbackItems },
  );
  const rawItems = dbReady ? notifData.notifications : localFallbackItems;
  const items = useVisibleNotifications(rawItems);
  const [bell, setBell] = useState(false);
  const [bellM, setBellM] = useState(false);
  const desktopSearchRef = useRef<GlobalSearchHandle>(null);
  const mobileSearchRef = useRef<GlobalSearchHandle>(null);
  const unread = items.filter((n) => n.unread).length;
  const closeBell = useCallback(() => setBell(false), []);
  const closeBellM = useCallback(() => setBellM(false), []);

  const markAllRead = async () => {
    if (!dbReady) {
      setLocalFallbackItems((is) => is.map((n) => ({ ...n, unread: false })));
      return;
    }
    mutateCache<{ notifications: AppNotification[] }>("/api/notifications", (prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, unread: false })),
    }));
    try {
      await apiFetch("/api/notifications/read-all", { method: "POST" });
    } catch {
      void revalidateKey("/api/notifications", true);
    }
  };

  const markRead = async (id: string) => {
    if (!dbReady) {
      setLocalFallbackItems((is) => is.map((n) => (n.id === id ? { ...n, unread: false } : n)));
      return;
    }
    mutateCache<{ notifications: AppNotification[] }>("/api/notifications", (prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, unread: false } : n)),
    }));
    try {
      await apiFetch(`/api/notifications/${id}`, { method: "PATCH", json: { unread: false } });
    } catch {
      void revalidateKey("/api/notifications", true);
    }
  };

  // "/" focuses search, like most productivity apps
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(t.tagName) && !t.isContentEditable) {
        e.preventDefault();
        const desktop = window.matchMedia("(min-width: 1024px)").matches;
        (desktop ? desktopSearchRef : mobileSearchRef).current?.focus();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  return (
    <div className="min-h-screen max-lg:min-h-dvh lg:pl-60">
      <NotificationBridge
        items={items}
        enabled={dbReady && (notifData.preferences?.push ?? true) !== false && (notifData.preferences?.local ?? true) !== false}
      />
      {/* desktop sidebar */}
      <aside className="sidebar-bg fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-line/60 lg:block dark:border-r-0 dark:bg-surface">
        <SidebarContent unread={unread} isAdmin={isAdmin} />
      </aside>

      {/* mobile menu: slides in from the left, fades the backdrop, and animates out too */}
      <div
        className={cn(
          "fixed inset-0 z-[60] lg:hidden",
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
          <SidebarContent unread={unread} onNavigate={() => setOpen(false)} large isAdmin={isAdmin} />
        </aside>
      </div>

      <header className="sticky top-0 z-40 hidden items-center gap-4 overflow-visible bg-[color:var(--page-bg)]/80 px-8 pb-2 pt-5 backdrop-blur-md lg:flex 2xl:px-12">
        <GlobalSearch ref={desktopSearchRef} className="max-w-xl" />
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
      <header className="sticky top-0 z-40 flex items-center overflow-visible bg-[color:var(--page-bg)]/90 px-4 pb-2 pt-3 backdrop-blur-md lg:hidden">
        <GlobalSearch ref={mobileSearchRef} compact className="mr-3" />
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
