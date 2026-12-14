import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "framer-motion";
import {
  Bell, CalendarDays, ChevronDown, Compass, CreditCard, LayoutDashboard, LogOut, Map, Menu, RotateCcw, Ticket, UserCog, Users, X, Mail, Phone, Globe, ArrowRight, ShieldCheck,
} from "lucide-react";
import { useStore } from "../lib/store";
import { cn, relTime } from "../lib/utils";
import { Avatar, useToast } from "./ui";
import { DemoLauncher } from "./DemoLauncher";

export function Logo({ light = false, className }: { light?: boolean; className?: string }) {
  return (
    <Link to="/" className={cn("group flex items-center gap-2.5", className)} aria-label="Altura Journeys home">
      <span className="relative grid h-9 w-9 place-items-center overflow-hidden rounded-xl bg-ink-900 ring-1 ring-white/10">
        <svg viewBox="0 0 64 64" className="h-9 w-9 transition-transform duration-700 group-hover:scale-110">
          <path d="M8 50 26 22l8 11 6-8 16 25Z" fill="#e8a25c" />
          <circle cx="44" cy="17" r="5" fill="#f4e3c8" />
        </svg>
      </span>
      <span className={cn("font-display text-xl font-medium tracking-tight", light ? "text-white" : "text-ink-900")}>
        Altura<span className="text-ember-500">.</span>
      </span>
    </Link>
  );
}

// ───────────────────────── Notifications ─────────────────────────
function NotificationBell({ light }: { light?: boolean }) {
  const { myNotifications, actions, audience } = useStore();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const nav = useNavigate();
  const unread = myNotifications.filter((n) => !n.read).length;
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);
  const toneDot = { info: "bg-sky-500", success: "bg-emerald-500", warning: "bg-amber-500", danger: "bg-rose-500" };
  return (
    <div className="relative" ref={ref}>
      <button aria-label={`Notifications (${unread} unread)`} onClick={() => setOpen((o) => !o)}
        className={cn("relative grid h-10 w-10 place-items-center rounded-full transition", light ? "text-white hover:bg-white/10" : "text-ink-700 hover:bg-ink-100")}>
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <motion.span key={unread} initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-ember-500 px-1 text-[10px] font-bold text-white ring-2 ring-white">
            {unread}
          </motion.span>
        )}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: 8, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.97 }} transition={{ duration: 0.18 }}
            className="absolute right-0 top-12 z-50 w-[min(22rem,calc(100vw-2rem))] origin-top-right overflow-hidden rounded-2xl border border-ink-100 bg-white text-ink-900 shadow-[var(--shadow-lift)]">
            <div className="flex items-center justify-between border-b border-ink-100 px-4 py-3">
              <p className="text-sm font-bold">Notifications</p>
              <button className="text-xs font-semibold text-ember-600 hover:underline disabled:opacity-40" disabled={!unread} onClick={() => audience && actions.markAllRead(audience)}>Mark all read</button>
            </div>
            <div className="max-h-96 overflow-y-auto">
              {myNotifications.length === 0 && <p className="px-4 py-10 text-center text-sm text-ink-400">You're all caught up.</p>}
              {myNotifications.slice(0, 12).map((n) => (
                <button key={n.id} onClick={() => { actions.markRead(n.id); setOpen(false); if (n.link) nav(n.link); }}
                  className={cn("flex w-full gap-3 border-b border-ink-50 px-4 py-3 text-left transition hover:bg-sand-50", !n.read && "bg-ember-300/10")}>
                  <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", n.read ? "bg-ink-200" : toneDot[n.tone])} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{n.title}</span>
                    <span className="block text-xs text-ink-500">{n.body}</span>
                    <span className="mt-1 block text-[11px] text-ink-400">{relTime(n.at)}</span>
                  </span>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function UserMenu({ light }: { light?: boolean }) {
  const { user, actions } = useStore();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const nav = useNavigate();
  const toast = useToast();
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);
  if (!user) return null;
  const staff = user.type !== "CUSTOMER";
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className={cn("flex items-center gap-2 rounded-full py-1 pl-1 pr-2.5 transition", light ? "hover:bg-white/10" : "hover:bg-ink-100")}>
        <Avatar name={user.name} className="h-8 w-8" />
        <ChevronDown className={cn("h-4 w-4 transition", open && "rotate-180", light ? "text-white" : "text-ink-500")} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.15 }}
            className="absolute right-0 top-12 z-50 w-60 overflow-hidden rounded-2xl border border-ink-100 bg-white p-1.5 text-ink-900 shadow-[var(--shadow-lift)]">
            <div className="px-3 py-2.5">
              <p className="text-sm font-bold">{user.name}</p>
              <p className="truncate text-xs text-ink-500">{user.email}</p>
              <span className="mt-1.5 inline-block rounded-full bg-sand-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-ember-700">{user.type.toLowerCase()}</span>
            </div>
            <div className="my-1 h-px bg-ink-100" />
            {staff ? (
              <MenuLink to="/admin" icon={LayoutDashboard} onClick={() => setOpen(false)}>Operations console</MenuLink>
            ) : (
              <MenuLink to="/account" icon={Ticket} onClick={() => setOpen(false)}>My trips</MenuLink>
            )}
            <MenuLink to="/tours" icon={Compass} onClick={() => setOpen(false)}>Browse journeys</MenuLink>
            <button onClick={() => { actions.logout(); setOpen(false); toast({ tone: "info", title: "Signed out" }); nav("/"); }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50">
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
const MenuLink = ({ to, icon: I, children, onClick }: { to: string; icon: React.ComponentType<{ className?: string }>; children: ReactNode; onClick?: () => void }) => (
  <Link to={to} onClick={onClick} className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink-700 hover:bg-sand-50"><I className="h-4 w-4 text-ink-400" />{children}</Link>
);

// ───────────────────────── Public layout ─────────────────────────
export function PublicLayout() {
  const { user } = useStore();
  const loc = useLocation();
  const overHero = loc.pathname === "/" || loc.pathname === "/tours" || loc.pathname === "/account" || /^\/tours\/[^/]+$/.test(loc.pathname);
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  const [mobile, setMobile] = useState(false);
  useMotionValueEvent(scrollY, "change", (v) => setScrolled(v > 40));
  useEffect(() => setMobile(false), [loc.pathname]);
  const light = overHero && !scrolled && !mobile;

  const links = [
    { to: "/tours", label: "Journeys" },
    { to: "/tours?category=Adventure", label: "Adventure" },
    { to: "/tours?category=Wildlife", label: "Safaris" },
    { to: "/#how", label: "How booking works" },
  ];

  return (
    <div className="flex min-h-screen flex-col">
      <header className={cn("fixed inset-x-0 top-0 z-50 transition-all duration-500", light ? "bg-transparent py-4" : "border-b border-ink-100/70 bg-white/85 py-2.5 backdrop-blur-xl")}>
        <div className="container-x flex items-center justify-between gap-4">
          <Logo light={light} />
          <nav className="hidden items-center gap-1 lg:flex">
            {links.map((l) => (
              <Link key={l.label} to={l.to} className={cn("relative rounded-full px-4 py-2 text-sm font-semibold transition", light ? "text-white/85 hover:bg-white/10 hover:text-white" : "text-ink-600 hover:bg-ink-50 hover:text-ink-900")}>
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-1.5">
            {user ? (
              <>
                {user.type !== "CUSTOMER" && <Link to="/admin" className={cn("hidden sm:inline-flex btn-sm", light ? "btn-glass" : "btn-outline")}><LayoutDashboard className="h-3.5 w-3.5" /> Console</Link>}
                {user.type === "CUSTOMER" && <Link to="/account" className={cn("hidden sm:inline-flex btn-sm", light ? "btn-glass" : "btn-outline")}><Ticket className="h-3.5 w-3.5" /> My trips</Link>}
                <NotificationBell light={light} />
                <UserMenu light={light} />
              </>
            ) : (
              <>
                <Link to="/login" className={cn("hidden sm:inline-flex btn-sm", light ? "btn-ghost !text-white hover:!bg-white/10" : "btn-ghost")}>Sign in</Link>
                <Link to="/tours" className="btn-primary btn-sm">Find a journey</Link>
              </>
            )}
            <button className={cn("grid h-10 w-10 place-items-center rounded-full lg:hidden", light ? "text-white" : "text-ink-800")} onClick={() => setMobile((m) => !m)} aria-label="Toggle menu">
              {mobile ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
        <AnimatePresence>
          {mobile && (
            <motion.nav initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden lg:hidden">
              <div className="container-x flex flex-col gap-1 py-4">
                {links.map((l, i) => (
                  <motion.div key={l.label} initial={{ x: -16, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: i * 0.05 }}>
                    <Link to={l.to} className="flex items-center justify-between rounded-xl px-3 py-3 text-base font-semibold text-ink-800 hover:bg-sand-100">{l.label}<ArrowRight className="h-4 w-4 text-ink-300" /></Link>
                  </motion.div>
                ))}
                {!user && <Link to="/login" className="btn-dark mt-2">Sign in</Link>}
                {user?.type === "CUSTOMER" && <Link to="/account" className="btn-dark mt-2">My trips</Link>}
                {user && user.type !== "CUSTOMER" && <Link to="/admin" className="btn-dark mt-2">Operations console</Link>}
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>
      <main className="flex-1"><Outlet /></main>
      <Footer />
      <DemoLauncher />
    </div>
  );
}

function Footer() {
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [err, setErr] = useState("");
  return (
    <footer className="relative overflow-hidden bg-ink-950 text-ink-300">
      <div className="pointer-events-none absolute -right-40 -top-40 h-96 w-96 rounded-full bg-ember-500/10 blur-3xl" />
      <div className="container-x relative grid gap-12 py-16 md:grid-cols-12">
        <div className="md:col-span-4">
          <Logo light />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-ink-400">Small-group journeys designed by people who've walked every trail. Max 16 travellers, local guides, carbon-balanced since 2019.</p>
          <div className="mt-6 space-y-2 text-sm">
            <p className="flex items-center gap-2"><Phone className="h-4 w-4 text-ember-400" /> +1 (415) 555-0142</p>
            <p className="flex items-center gap-2"><Mail className="h-4 w-4 text-ember-400" /> hello@altura.travel</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-8 md:col-span-4">
          {[
            { h: "Journeys", l: [["Adventure", "/tours?category=Adventure"], ["Culture", "/tours?category=Culture"], ["Wildlife", "/tours?category=Wildlife"], ["Polar", "/tours?category=Polar"]] },
            { h: "Company", l: [["How booking works", "/#how"], ["My trips", "/account"], ["Staff console", "/admin"], ["Sign in", "/login"]] },
          ].map((c) => (
            <div key={c.h}>
              <p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-white">{c.h}</p>
              <ul className="space-y-2.5 text-sm">{c.l.map(([t, h]) => <li key={t}><Link to={h} className="transition hover:text-ember-300">{t}</Link></li>)}</ul>
            </div>
          ))}
        </div>
        <div className="md:col-span-4">
          <p className="mb-2 font-display text-2xl text-white">Field notes, monthly.</p>
          <p className="mb-4 text-sm text-ink-400">New departures, early-bird fares and stories from the trail.</p>
          <form noValidate onSubmit={(e) => {
            e.preventDefault();
            if (!/^\S+@\S+\.\S+$/.test(email)) { setErr("Enter a valid email address"); return; }
            setErr(""); setEmail("");
            toast({ tone: "success", title: "You're subscribed!", body: "Look out for our next field notes." });
          }} className="flex gap-2">
            <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@email.com" aria-label="Email"
              className="w-full rounded-full border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white placeholder:text-ink-500 focus:border-ember-400 focus:outline-none" />
            <button className="btn-primary shrink-0">Join</button>
          </form>
          {err && <p className="mt-2 text-xs text-rose-400">{err}</p>}
          <div className="mt-6 flex items-center gap-2 text-xs text-ink-400"><ShieldCheck className="h-4 w-4 text-lagoon-400" /> Financial protection · Secure payments</div>
        </div>
      </div>
      <div className="border-t border-white/5">
        <div className="container-x flex flex-col justify-between gap-2 py-6 text-xs text-ink-500 sm:flex-row">
          <span>© 2026 Altura Journeys. Prototype with simulated data.</span>
          <span className="flex items-center gap-1.5"><Globe className="h-3.5 w-3.5" /> English · USD</span>
        </div>
      </div>
    </footer>
  );
}

// ───────────────────────── Admin layout ─────────────────────────
const ADMIN_NAV = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/admin/bookings", label: "Bookings", icon: Ticket },
  { to: "/admin/departures", label: "Departures", icon: CalendarDays },
  { to: "/admin/tours", label: "Tours", icon: Map },
  { to: "/admin/payments", label: "Payments", icon: CreditCard },
  { to: "/admin/customers", label: "Customers", icon: Users },
];

export function AdminLayout() {
  const { user, db, actions } = useStore();
  const nav = useNavigate();
  const [side, setSide] = useState(false);
  const loc = useLocation();
  const toast = useToast();
  useEffect(() => setSide(false), [loc.pathname]);
  const pending = db.bookings.filter((b) => b.status === "PENDING_APPROVAL" || b.status === "CANCELLATION_REQUESTED" || b.paymentStatus === "VERIFICATION_PENDING").length;

  const sidebar = (
    <div className="flex h-full flex-col bg-ink-950 text-ink-300">
      <div className="flex h-16 items-center px-5"><Logo light /></div>
      <p className="px-5 pb-2 pt-4 text-[10px] font-bold uppercase tracking-[0.2em] text-ink-500">Operations</p>
      <nav className="flex-1 space-y-0.5 px-3">
        {ADMIN_NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end}
            className={({ isActive }) => cn("group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition", isActive ? "text-white" : "hover:bg-white/5 hover:text-white")}>
            {({ isActive }) => (
              <>
                {isActive && <motion.span layoutId="admin-nav" className="absolute inset-0 rounded-xl bg-white/10 ring-1 ring-white/10" transition={{ type: "spring", damping: 30, stiffness: 350 }} />}
                <n.icon className={cn("relative h-[18px] w-[18px]", isActive && "text-ember-400")} />
                <span className="relative flex-1">{n.label}</span>
                {n.label === "Bookings" && pending > 0 && <span className="relative rounded-full bg-ember-500 px-2 py-0.5 text-[10px] font-bold text-white">{pending}</span>}
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="m-3 rounded-2xl border border-white/10 bg-white/5 p-4">
        <p className="flex items-center gap-2 text-xs font-bold text-white"><UserCog className="h-4 w-4 text-ember-400" /> Demo: switch role</p>
        <p className="mt-1 text-[11px] text-ink-400">See how permissions change.</p>
        <div className="mt-3 grid grid-cols-3 gap-1">
          {[["u-admin", "Admin"], ["u-staff", "Staff"], ["u-sofia", "Traveller"]].map(([id, l]) => (
            <button key={id} onClick={() => { actions.loginAs(id); toast({ tone: "info", title: `Now viewing as ${l.toLowerCase()}` }); if (l === "Traveller") nav("/account"); }}
              className={cn("rounded-lg py-1.5 text-[11px] font-bold transition", user?.id === id ? "bg-ember-500 text-white" : "bg-white/5 text-ink-300 hover:bg-white/10")}>{l}</button>
          ))}
        </div>
        <button onClick={() => { actions.resetDemo(); toast({ tone: "success", title: "Demo data reset" }); }} className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-semibold text-ink-400 hover:bg-white/5 hover:text-white">
          <RotateCcw className="h-3 w-3" /> Reset demo data
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-sand-50">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 lg:block">{sidebar}</aside>
      <AnimatePresence>
        {side && (
          <motion.div className="fixed inset-0 z-50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-ink-950/50" onClick={() => setSide(false)} />
            <motion.aside initial={{ x: -280 }} animate={{ x: 0 }} exit={{ x: -280 }} transition={{ type: "spring", damping: 30, stiffness: 300 }} className="absolute inset-y-0 left-0 w-64">{sidebar}</motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-ink-100 bg-white/80 px-4 backdrop-blur-xl sm:px-6">
          <button className="grid h-10 w-10 place-items-center rounded-full text-ink-700 hover:bg-ink-100 lg:hidden" onClick={() => setSide(true)} aria-label="Open menu"><Menu className="h-5 w-5" /></button>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold text-ink-400">Monday, 9 November 2026</p>
          </div>
          <Link to="/" className="btn-ghost btn-sm hidden sm:inline-flex"><Globe className="h-3.5 w-3.5" /> View site</Link>
          <NotificationBell />
          <UserMenu />
        </header>
        <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8"><Suspense fallback={<div className="skeleton h-96 w-full" />}><Outlet /></Suspense></main>
      </div>
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-3xl font-normal text-ink-900 sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
