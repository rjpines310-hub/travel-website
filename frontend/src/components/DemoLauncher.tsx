import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Backpack, Briefcase, Check, LogOut, ShieldCheck, Sparkles, X } from "lucide-react";
import { useStore } from "../lib/store";
import { cn } from "../lib/utils";
import { useToast } from "./ui";

const ROLES = [
  { id: "u-sofia", role: "Traveller", name: "Sofia Martinez", icon: Backpack, desc: "Book trips, pay, request cancellations", to: "/account" },
  { id: "u-staff", role: "Staff", name: "Jordan Lee", icon: Briefcase, desc: "Approve bookings, verify transfers", to: "/admin" },
  { id: "u-admin", role: "Admin", name: "Alex Morgan", icon: ShieldCheck, desc: "Everything, incl. refunds & tour editing", to: "/admin" },
];

/** Floating one-click sign-in for client demos, shown on every public page. */
export function DemoLauncher() {
  const { user, actions } = useStore();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const nav = useNavigate();
  const toast = useToast();

  useEffect(() => {
    if (!open) return;
    const click = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", click);
    window.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", click); window.removeEventListener("keydown", key); };
  }, [open]);

  const signIn = (r: (typeof ROLES)[number]) => {
    actions.loginAs(r.id);
    setOpen(false);
    toast({ tone: "success", title: `Signed in as ${r.name}`, body: `${r.role} demo account` });
    nav(r.to);
  };

  return (
    <div ref={ref} className="fixed bottom-4 left-4 z-[60] sm:bottom-6 sm:left-6">
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: 12, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.96 }} transition={{ duration: 0.2 }}
            role="dialog" aria-label="One-click demo sign in"
            className="absolute bottom-14 left-0 w-[min(20rem,calc(100vw-2rem))] origin-bottom-left overflow-hidden rounded-2xl border border-ink-100 bg-white p-2 shadow-[var(--shadow-lift)]">
            <div className="flex items-start justify-between px-2.5 pb-2 pt-1.5">
              <div>
                <p className="text-sm font-bold text-ink-900">One-click demo</p>
                <p className="text-xs text-ink-500">Sign in instantly as any role.</p>
              </div>
              <button onClick={() => setOpen(false)} className="rounded-full p-1 text-ink-400 hover:bg-ink-100 hover:text-ink-900" aria-label="Close"><X className="h-4 w-4" /></button>
            </div>
            {ROLES.map((r) => {
              const current = user?.id === r.id;
              return (
                <button key={r.id} onClick={() => signIn(r)}
                  className={cn("group flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition", current ? "bg-ember-300/15" : "hover:bg-sand-50")}>
                  <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-lg transition", current ? "bg-ember-500 text-white" : "bg-sand-100 text-ember-600 group-hover:bg-ember-500 group-hover:text-white")}><r.icon className="h-4 w-4" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-ink-900">{r.role} <span className="font-medium text-ink-400">· {r.name}</span></span>
                    <span className="block truncate text-xs text-ink-500">{r.desc}</span>
                  </span>
                  {current ? <Check className="h-4 w-4 text-ember-600" aria-label="Signed in" /> : <ArrowRight className="h-4 w-4 text-ink-300 transition group-hover:translate-x-0.5 group-hover:text-ember-500" />}
                </button>
              );
            })}
            {user && (
              <button onClick={() => { actions.logout(); setOpen(false); toast({ tone: "info", title: "Signed out" }); nav("/"); }}
                className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-xl border-t border-ink-100 px-3 py-2 text-xs font-semibold text-ink-500 hover:text-rose-600">
                <LogOut className="h-3.5 w-3.5" /> Sign out
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      <motion.button onClick={() => setOpen((o) => !o)} whileTap={{ scale: 0.95 }} aria-expanded={open}
        className="flex items-center gap-2 rounded-full bg-ink-900 py-2.5 pl-3 pr-4 text-sm font-semibold text-white shadow-[var(--shadow-lift)] ring-1 ring-white/10 transition hover:bg-ink-700">
        <span className="relative grid h-6 w-6 place-items-center rounded-full bg-ember-500">
          <Sparkles className="h-3.5 w-3.5" />
          {!user && <span className="absolute inset-0 animate-ping rounded-full bg-ember-400 opacity-40" />}
        </span>
        {user ? `Demo · ${ROLES.find((r) => r.id === user.id)?.role ?? "Switch"}` : "Try the demo"}
      </motion.button>
    </div>
  );
}
