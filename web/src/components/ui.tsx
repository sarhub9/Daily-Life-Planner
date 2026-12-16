"use client";

import { CalendarDays, ChevronDown, Loader2, X } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { darken, grad, lighten } from "@/lib/color";
import type { Priority } from "@/lib/types";

export function cn(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

export function Card({
  className,
  children,
  ...rest
}: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "rounded-[28px] border border-line bg-surface shadow-card",
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}

export function Button({
  variant = "dark",
  size = "md",
  className,
  loading = false,
  children,
  disabled,
  ...rest
}: ComponentProps<"button"> & {
  variant?: "dark" | "amber" | "ghost" | "outline" | "danger" | "glass";
  size?: "sm" | "md" | "lg";
  /** Shows a spinner and blocks repeat clicks while an action is running. */
  loading?: boolean;
}) {
  const v = {
    dark: "bg-[linear-gradient(135deg,var(--btn-a),var(--btn-b))] text-[color:var(--btn-text)] shadow-[0_10px_20px_-10px_rgba(246,138,5,0.7)] hover:brightness-105",
    amber: "bg-[linear-gradient(135deg,#ffb12a,#f68a05)] text-white hover:brightness-105",
    glass: "bg-[linear-gradient(135deg,#ffb12a,#f68a05)] text-white shadow-[0_10px_20px_-10px_rgba(246,138,5,0.7)] hover:brightness-105",
    ghost: "text-ink-2 hover:bg-amber-100",
    outline: "border border-line bg-white text-ink hover:bg-amber-100",
    danger: "bg-[#ffe3e1] text-[#d92d20] hover:brightness-95",
  }[variant];
  const s = {
    sm: "h-9 px-3.5 text-[13px] sm:h-10 sm:px-4 sm:text-[15px]",
    md: "h-10 px-4 text-[14px] sm:h-12 sm:px-6 sm:text-[15px]",
    lg: "h-12 px-6 text-[15px] sm:h-14 sm:px-8 sm:text-[16px]",
  }[size];
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-full font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500 disabled:opacity-50",
        v,
        s,
        loading && "cursor-wait",
        className,
      )}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading && <Loader2 size={17} className="animate-spin" />}
      {children}
    </button>
  );
}

export function IconButton({
  className,
  label,
  ...rest
}: ComponentProps<"button"> & { label: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex size-12 items-center justify-center rounded-full bg-white text-ink-2 shadow-card transition hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-amber-500",
        className,
      )}
      {...rest}
    />
  );
}

export function IconChip({
  children,
  className,
  color,
}: {
  children: ReactNode;
  className?: string;
  color?: string;
}) {
  return (
    <span
      className={cn("inline-flex size-9 shrink-0 items-center justify-center", className)}
      style={{ color: color ?? "var(--amber-500)" }}
    >
      {children}
    </span>
  );
}

export function Badge({
  children,
  tone = "amber",
  className,
}: {
  children: ReactNode;
  tone?: "amber" | "green" | "red" | "crimson" | "blue" | "violet" | "gray" | "black";
  className?: string;
}) {
  const t = {
    amber: "bg-[#ffecc2] text-[#b86e00] dark:bg-[#3b362a] dark:text-[#e8dfc6]",
    green: "bg-[#d9f3df] text-[#1b8a46]",
    crimson: "bg-[#ffe3e1] text-[#e5392f]",
    red: "bg-[#ffe9c7] text-[#e07a00]",
    blue: "bg-[#e3eeff] text-[#2f6fd8]",
    violet: "bg-[#efe6fb] text-[#6b3fc4]",
    black: "bg-[#ffd98a] text-[#7a4300]",
    gray: "bg-[#f1eeea] text-ink-2 dark:bg-[#34322c] dark:text-[#e6e0d0]",
  }[tone];
  return (
    <span
      className={cn(
        "ui-badge inline-flex items-center gap-1 rounded-full px-3 py-1 text-[12.5px] font-semibold sm:text-[15px]",
        t,
        className,
      )}
    >
      {children}
    </span>
  );
}

export const priorityMeta: Record<
  Priority,
  { label: string; tone: "crimson" | "red" | "amber" | "gray"; color: string }
> = {
  urgent: { label: "Urgent", tone: "crimson", color: "#e5392f" },
  high: { label: "High", tone: "red", color: "#e07a00" },
  medium: { label: "Medium", tone: "amber", color: "#c47a00" },
  low: { label: "Low", tone: "gray", color: "#a39b86" },
};

export function PriorityBadge({ priority }: { priority: Priority }) {
  const m = priorityMeta[priority];
  return (
    <Badge tone={m.tone}>
      <span
        className="size-2 rounded-full"
        style={{ background: grad(m.color) }}
      />
      {m.label}
    </Badge>
  );
}

export function Progress({
  value,
  className,
  barClassName,
}: {
  value: number;
  className?: string;
  barClassName?: string;
}) {
  return (
    <div
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn("h-2 overflow-hidden rounded-full bg-[#f3ece0] dark:bg-amber-100", className)}
    >
      <div
        className={cn("h-full rounded-full gradient-yellow transition-all duration-300", barClassName)}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}

export function Ring({
  value,
  size = 96,
  stroke = 10,
  children,
  color = "#ff9f1c",
}: {
  value: number;
  size?: number;
  stroke?: number;
  children?: ReactNode;
  color?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const gid = "ring" + useId().replace(/:/g, "");
  return (
    <div
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={lighten(color, 0.25)} />
            <stop offset="50%" stopColor={color} />
            <stop offset="100%" stopColor={darken(color, 0.2)} />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#fde9c9"
          strokeOpacity={1}
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#${gid})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (c * Math.min(100, value)) / 100}
          className="ring-draw"
          style={{ transition: "stroke-dashoffset .6s ease", ["--c" as string]: c }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {children}
      </div>
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[24px] font-extrabold sm:text-[32px] tracking-tight text-ink">{title}</h1>
        {description && <p className="mt-1 hidden max-w-xl text-[13px] sm:text-[15px] text-muted sm:block">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function SectionTitle({
  num,
  title,
  subtitle,
  icon,
  iconColor,
  action,
}: {
  num?: string;
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  iconColor?: string;
  action?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "mb-4 flex items-center justify-between gap-3",
        
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        {icon && (
          <span
            className="flex size-9 shrink-0 items-center justify-center"
            style={{ color: "var(--amber-500)" }}
          >
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <h2 className="text-[18px] font-bold leading-tight tracking-tight text-ink sm:text-[22px]">{title}</h2>
          {subtitle && <p className="mt-0.5 truncate text-[11.5px] sm:text-[13.5px] text-muted">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <div className="inline-flex rounded-full border border-line bg-white p-1 shadow-card">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={cn(
            "rounded-full px-4 py-1.5 text-[11.5px] sm:text-[13.5px] font-semibold transition",
            value === o.value
              ? "bg-[linear-gradient(135deg,#ffb12a,#f68a05)] text-white shadow-sm"
              : "text-muted hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Locks background page scroll (also on iOS) while an overlay is open. Reference-counted so nested overlays are safe. */
let lockCount = 0;
let lockedScrollY = 0;
export function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const body = document.body;
    const html = document.documentElement;
    if (lockCount === 0) {
      lockedScrollY = window.scrollY;
      const sbw = window.innerWidth - html.clientWidth;
      body.style.position = "fixed";
      body.style.top = `-${lockedScrollY}px`;
      body.style.left = "0";
      body.style.right = "0";
      body.style.width = "100%";
      body.style.overflow = "hidden";
      html.style.overscrollBehavior = "none";
      if (sbw > 0) body.style.paddingRight = `${sbw}px`;
    }
    lockCount++;
    return () => {
      lockCount--;
      if (lockCount === 0) {
        body.style.position = "";
        body.style.top = "";
        body.style.left = "";
        body.style.right = "";
        body.style.width = "";
        body.style.overflow = "";
        body.style.paddingRight = "";
        html.style.overscrollBehavior = "";
        window.scrollTo(0, lockedScrollY);
      }
    };
  }, [active]);
}

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);

  useScrollLock(open);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 p-3 backdrop-blur-sm sm:p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="pop max-h-[calc(100dvh-1.5rem)] w-full max-w-lg overflow-y-auto overscroll-contain rounded-3xl border border-line/60 bg-surface p-4 shadow-pop sm:max-h-[85vh] sm:p-6"
      >
        <div className="mb-3 flex items-center justify-between sm:mb-4">
          <h2 className="text-[17px] font-extrabold sm:text-xl">{title}</h2>
          <IconButton label="Close" onClick={onClose} className="size-8">
            <X size={16} />
          </IconButton>
        </div>
        {children}
        {footer && <div className="mt-4 flex flex-wrap justify-end gap-2 sm:mt-6">{footer}</div>}
      </div>
    </div>
  );
}

const fieldBase =
  "rounded-2xl border border-line bg-white px-4 py-2.5 text-[14px] sm:text-[16px] text-ink sm:px-5 sm:py-3.5 placeholder:text-muted/80 focus:border-amber-500 focus:outline-2 focus:outline-amber-300";

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold text-ink-2">
        {label}
      </span>
      {children}
    </label>
  );
}

const wCls = (c?: string) => (c && /(^|\s)w-/.test(c) ? "" : "w-full");

export function Input(props: ComponentProps<"input">) {
  return (
    <input {...props} className={cn(fieldBase, wCls(props.className), props.className)} />
  );
}

export function Textarea(props: ComponentProps<"textarea">) {
  return (
    <textarea
      {...props}
      className={cn(fieldBase, wCls(props.className), "min-h-24", props.className)}
    />
  );
}

export function Select({ className, style, ...props }: ComponentProps<"select">) {
  const w = wCls(className);
  return (
    <span className={cn("relative inline-flex min-w-0", w && "w-full")}>
      <select
        {...props}
        style={{
          WebkitAppearance: "none",
          MozAppearance: "none",
          appearance: "none",
          backgroundImage: "none",
          ...style,
        }}
        className={cn(
          fieldBase,
          w,
          "appearance-none cursor-pointer whitespace-nowrap pl-3.5 pr-9 sm:pl-4 sm:pr-10 [&::-ms-expand]:hidden",
          className,
        )}
      />
      <ChevronDown
        size={15}
        aria-hidden
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-2"
      />
    </span>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-6 w-11 shrink-0 rounded-full transition-all duration-300 ease-out",
        checked
          ? "bg-[linear-gradient(135deg,#ffc93c,#ff9f1c)]"
          : "bg-[color:var(--ink)]/15 shadow-[inset_0_0_0_1px_var(--line)]",
      )}
    >
      <span
        className={cn(
          "absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,.35)] transition-transform duration-300 ease-out",
          checked ? "translate-x-5" : "translate-x-0",
        )}
      />
    </button>
  );
}

export function Check({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <button
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={cn(
        "group/check flex size-7 shrink-0 items-center justify-center rounded-full border-2 transition duration-200 active:scale-90",
        checked
          ? "border-amber-500 bg-amber-500 text-white hover:brightness-105"
          : "border-[#e2dcd3] bg-white text-amber-500 hover:scale-110 hover:border-amber-500",
      )}
    >
      <svg
        width="14"
        height="14"
        viewBox="0 0 12 12"
        fill="none"
        className={cn(
          "transition duration-200",
          !checked && "scale-50 opacity-0 group-hover/check:scale-100 group-hover/check:opacity-100",
        )}
      >
        <path
          d="M2 6.5l2.5 2.5L10 3.5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}

export function Avatar({
  name,
  size = 36,
}: {
  name: string;
  size?: number;
}) {
  const initials = name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("");
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#ffc93c,#ff9f1c)] font-bold text-white"
      style={{ width: size, height: size, fontSize: size * 0.38 }}
    >
      {initials}
    </span>
  );
}

/** Warm parchment shimmer placeholder shown while async data is loading. */
export function Skeleton({
  className,
  ...rest
}: ComponentProps<"div">) {
  return (
    <div
      aria-hidden="true"
      className={cn("skeleton-shimmer rounded-2xl bg-[#f3ebdd]", className)}
      {...rest}
    />
  );
}


const pad2 = (n: number) => String(n).padStart(2, "0");

function isoToDisplay(iso: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}

/**
 * Date input you can simply type (DD/MM/YYYY, slashes added automatically).
 * The calendar only opens when the small calendar icon is pressed. Value is always YYYY-MM-DD.
 */
export function DateField({
  value,
  onChange,
  min,
  className,
  ...aria
}: {
  value: string;
  onChange: (iso: string) => void;
  min?: string;
  className?: string;
  "aria-label"?: string;
}) {
  const [text, setText] = useState(() => isoToDisplay(value));
  const [invalid, setInvalid] = useState(false);
  const lastEmitted = useRef(value);
  const picker = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (value !== lastEmitted.current) {
      lastEmitted.current = value;
      setText(isoToDisplay(value));
      setInvalid(false);
    }
  }, [value]);

  const emit = (iso: string) => {
    lastEmitted.current = iso;
    onChange(iso);
  };

  const handle = (raw: string) => {
    const digits = raw.replace(/\D/g, "").slice(0, 8);
    let out = digits;
    if (digits.length > 4) out = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
    else if (digits.length > 2) out = `${digits.slice(0, 2)}/${digits.slice(2)}`;
    setText(out);
    if (digits.length === 0) {
      setInvalid(false);
      emit("");
      return;
    }
    if (digits.length < 8) {
      setInvalid(false);
      return;
    }
    const d = Number(digits.slice(0, 2));
    const m = Number(digits.slice(2, 4));
    const y = Number(digits.slice(4));
    const dt = new Date(y, m - 1, d);
    if (dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d) {
      setInvalid(false);
      emit(`${y}-${pad2(m)}-${pad2(d)}`);
    } else {
      setInvalid(true);
    }
  };

  return (
    <div className={cn("relative", className)}>
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="DD/MM/YYYY"
        value={text}
        onChange={(e) => handle(e.target.value)}
        aria-invalid={invalid || undefined}
        className={cn(fieldBase, "w-full min-w-0 !px-3 !pr-10 sm:!px-4 sm:!pr-11", invalid && "border-danger")}
        {...aria}
      />
      <button
        type="button"
        aria-label="Open calendar"
        onClick={() => {
          try {
            picker.current?.showPicker();
          } catch {
            picker.current?.focus();
          }
        }}
        className="absolute right-1 top-1/2 -translate-y-1/2 rounded-full p-2 text-muted transition hover:bg-amber-100 hover:text-ink"
      >
        <CalendarDays size={19} />
      </button>
      <input
        ref={picker}
        type="date"
        tabIndex={-1}
        aria-hidden
        min={min}
        value={value}
        onChange={(e) => {
          setText(isoToDisplay(e.target.value));
          setInvalid(false);
          emit(e.target.value);
        }}
        className="pointer-events-none absolute bottom-0 right-3 h-0 w-0 opacity-0"
      />
    </div>
  );
}

/** Promise-style confirm dialog: `const [confirm, confirmNode] = useConfirm();  if (await confirm({...}))` */
export function useConfirm() {
  const [state, setState] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    resolve: (v: boolean) => void;
  } | null>(null);

  const confirm = useCallback(
    (opts: { title?: string; message: string; confirmLabel?: string }) =>
      new Promise<boolean>((resolve) => {
        setState({
          title: opts.title ?? "Are you sure?",
          message: opts.message,
          confirmLabel: opts.confirmLabel ?? "Delete",
          resolve,
        });
      }),
    [],
  );

  const close = (v: boolean) => {
    state?.resolve(v);
    setState(null);
  };

  const node = (
    <Modal
      open={!!state}
      onClose={() => close(false)}
      title={state?.title ?? ""}
      footer={
        <>
          <Button variant="ghost" onClick={() => close(false)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={() => close(true)} autoFocus>
            {state?.confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-sm text-ink-2">{state?.message}</p>
    </Modal>
  );

  return [confirm, node] as const;
}
