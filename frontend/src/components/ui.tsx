import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, animate, motion, useInView } from "framer-motion";
import { CircleAlert, CircleCheck, CircleX, Info, Lock, X, ChevronLeft, ChevronRight } from "lucide-react";
import { bookingStatusMeta, cn, departureStatusMeta, paymentStatusMeta, toneClasses } from "../lib/utils";
import type { BookingStatus, DepartureStatus, PaymentStatus } from "../lib/types";

// ───────────────────────── Badges ─────────────────────────
export function Badge({ tone = "slate", children, className, dot = true }: { tone?: keyof typeof toneClasses; children: ReactNode; className?: string; dot?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ring-inset", toneClasses[tone], className)}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />}
      {children}
    </span>
  );
}
export const BookingBadge = ({ s }: { s: BookingStatus }) => <Badge tone={bookingStatusMeta[s].tone}>{bookingStatusMeta[s].label}</Badge>;
export const PaymentBadge = ({ s }: { s: PaymentStatus }) => <Badge tone={paymentStatusMeta[s].tone} dot={false}>{paymentStatusMeta[s].label}</Badge>;
export const DepartureBadge = ({ s }: { s: DepartureStatus }) => <Badge tone={departureStatusMeta[s].tone}>{departureStatusMeta[s].label}</Badge>;

// ───────────────────────── Toasts ─────────────────────────
type ToastTone = "success" | "error" | "info" | "warning";
interface ToastItem { id: number; title: string; body?: string; tone: ToastTone }
const ToastCtx = createContext<(t: Omit<ToastItem, "id">) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((t: Omit<ToastItem, "id">) => {
    const id = Date.now() + Math.random();
    setItems((s) => [...s.slice(-3), { ...t, id }]);
    setTimeout(() => setItems((s) => s.filter((x) => x.id !== id)), 4500);
  }, []);
  const icon = { success: CircleCheck, error: CircleX, info: Info, warning: CircleAlert };
  const color = { success: "text-emerald-500", error: "text-rose-500", info: "text-sky-500", warning: "text-amber-500" };
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-4 bottom-4 z-[100] flex flex-col items-end gap-2 sm:left-auto sm:right-6 sm:bottom-6">
        <AnimatePresence>
          {items.map((t) => {
            const I = icon[t.tone];
            return (
              <motion.div key={t.id} layout initial={{ opacity: 0, y: 24, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, x: 60, transition: { duration: 0.2 } }}
                className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border border-ink-100 bg-white/95 p-4 shadow-[var(--shadow-lift)] backdrop-blur">
                <I className={cn("mt-0.5 h-5 w-5 shrink-0", color[t.tone])} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-ink-900">{t.title}</p>
                  {t.body && <p className="mt-0.5 text-xs text-ink-500">{t.body}</p>}
                </div>
                <button aria-label="Dismiss" onClick={() => setItems((s) => s.filter((x) => x.id !== t.id))} className="text-ink-300 hover:text-ink-700"><X className="h-4 w-4" /></button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  );
}

// ───────────────────────── Overlays ─────────────────────────
function useEscape(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", h); document.body.style.overflow = prev; };
  }, [open, onClose]);
}

export function Modal({ open, onClose, title, subtitle, children, footer, size = "md" }: { open: boolean; onClose: () => void; title: ReactNode; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode; size?: "sm" | "md" | "lg" }) {
  useEscape(open, onClose);
  const w = { sm: "max-w-md", md: "max-w-lg", lg: "max-w-3xl" }[size];
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[90] flex items-end justify-center p-0 sm:items-center sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-ink-950/50 backdrop-blur-sm" onClick={onClose} />
          <motion.div role="dialog" aria-modal="true"
            initial={{ opacity: 0, y: 40, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 30, scale: 0.98 }} transition={{ type: "spring", damping: 28, stiffness: 320 }}
            className={cn("relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl", w)}>
            <div className="flex items-start justify-between gap-4 border-b border-ink-100 px-6 py-5">
              <div>
                <h3 className="font-display text-xl font-medium text-ink-900">{title}</h3>
                {subtitle && <p className="mt-1 text-sm text-ink-500">{subtitle}</p>}
              </div>
              <button aria-label="Close" onClick={onClose} className="rounded-full p-1.5 text-ink-400 transition hover:rotate-90 hover:bg-ink-100 hover:text-ink-900"><X className="h-5 w-5" /></button>
            </div>
            <div className="overflow-y-auto px-6 py-5">{children}</div>
            {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-ink-100 bg-sand-50 px-6 py-4">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Drawer({ open, onClose, children, width = "max-w-xl" }: { open: boolean; onClose: () => void; children: ReactNode; width?: string }) {
  useEscape(open, onClose);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[80]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-ink-950/40 backdrop-blur-[2px]" onClick={onClose} />
          <motion.aside initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", damping: 32, stiffness: 300 }}
            className={cn("absolute right-0 top-0 flex h-full w-full flex-col bg-white shadow-2xl", width)}>
            {children}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ───────────────────────── Motion helpers ─────────────────────────
export function Reveal({ children, delay = 0, className, y = 28 }: { children: ReactNode; delay?: number; className?: string; y?: number }) {
  return (
    <motion.div className={className} initial={{ opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.8, delay, ease: [0.16, 1, 0.3, 1] }}>
      {children}
    </motion.div>
  );
}

export function Counter({ to, prefix = "", suffix = "", decimals = 0, className }: { to: number; prefix?: string; suffix?: string; decimals?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!inView) return;
    const c = animate(0, to, { duration: 1.6, ease: [0.16, 1, 0.3, 1], onUpdate: setV });
    return () => c.stop();
  }, [inView, to]);
  return <span ref={ref} className={className}>{prefix}{v.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}{suffix}</span>;
}

// ───────────────────────── Form bits ─────────────────────────
export function Field({ label, error, children, hint, className }: { label: string; error?: string; children: ReactNode; hint?: string; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="field-label">{label}</span>
      {children}
      <AnimatePresence>
        {error ? (
          <motion.span initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="field-error"><CircleAlert className="h-3.5 w-3.5" />{error}</motion.span>
        ) : hint ? <span className="mt-1 block text-xs text-ink-400">{hint}</span> : null}
      </AnimatePresence>
    </label>
  );
}

export function Tabs<T extends string>({ value, onChange, items, className }: { value: T; onChange: (v: T) => void; items: { value: T; label: ReactNode; count?: number }[]; className?: string }) {
  return (
    <div className={cn("scrollbar-none flex gap-1 overflow-x-auto rounded-full border border-ink-100 bg-white p-1", className)}>
      {items.map((it) => (
        <button key={it.value} onClick={() => onChange(it.value)} className={cn("relative flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition", value === it.value ? "text-white" : "text-ink-500 hover:text-ink-900")}>
          {value === it.value && <motion.span layoutId={`tab-${items.map((i) => i.value).join("")}`} className="absolute inset-0 rounded-full bg-ink-900" transition={{ type: "spring", damping: 30, stiffness: 400 }} />}
          <span className="relative">{it.label}</span>
          {it.count !== undefined && <span className={cn("relative rounded-full px-1.5 text-[10px]", value === it.value ? "bg-white/20" : "bg-ink-100")}>{it.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Pagination({ page, pages, onPage, total, perPage }: { page: number; pages: number; onPage: (p: number) => void; total: number; perPage: number }) {
  if (total === 0) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs text-ink-500">
      <span>Showing <b className="text-ink-800">{(page - 1) * perPage + 1}–{Math.min(page * perPage, total)}</b> of <b className="text-ink-800">{total}</b></span>
      <div className="flex items-center gap-1">
        <button className="btn-outline btn-sm !px-2" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></button>
        <span className="px-2 font-semibold text-ink-700">{page} / {pages}</span>
        <button className="btn-outline btn-sm !px-2" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page"><ChevronRight className="h-4 w-4" /></button>
      </div>
    </div>
  );
}

export function EmptyState({ icon: I, title, body, action }: { icon: React.ComponentType<{ className?: string }>; title: string; body: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-sand-100 text-ember-600"><I className="h-6 w-6" /></div>
      <p className="font-display text-lg text-ink-900">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-ink-500">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Wraps an action that the current role can't perform — keeps it visible but explains why. */
export function Guarded({ allowed, reason = "Admin only", children }: { allowed: boolean; reason?: string; children: ReactNode }) {
  if (allowed) return <>{children}</>;
  return (
    <span className="group relative inline-flex">
      <span className="pointer-events-none inline-flex opacity-50">{children}</span>
      <span className="absolute inset-0 grid cursor-not-allowed place-items-center" />
      <span className="pointer-events-none absolute -top-9 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-lg bg-ink-900 px-2.5 py-1.5 text-[11px] font-semibold text-white opacity-0 transition group-hover:opacity-100">
        <Lock className="h-3 w-3" /> {reason}
      </span>
    </span>
  );
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  const hues = ["bg-ember-400", "bg-lagoon-400", "bg-sky-400", "bg-violet-400", "bg-rose-400", "bg-amber-400"];
  const h = hues[[...name].reduce((s, c) => s + c.charCodeAt(0), 0) % hues.length];
  return <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-full text-xs font-bold text-white", h, className)}>{name.split(" ").map((p) => p[0]).slice(0, 2).join("")}</span>;
}

export function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn("inline-flex", className)} aria-label={`${value} out of 5`}>
      {[0, 1, 2, 3, 4].map((i) => (
        <svg key={i} viewBox="0 0 20 20" className={cn("h-3.5 w-3.5", i < Math.round(value) ? "fill-ember-400" : "fill-ink-200")}><path d="M10 1.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L10 14.8l-5.2 2.8 1-5.8L1.5 7.7l5.9-.8z" /></svg>
      ))}
    </span>
  );
}
