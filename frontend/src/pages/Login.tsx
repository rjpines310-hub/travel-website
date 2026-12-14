import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight, Briefcase, Eye, EyeOff, KeyRound, Loader2, ShieldCheck, Backpack } from "lucide-react";
import { Logo } from "../components/Layouts";
import { Scene } from "../components/Scene";
import { Field, Tabs, useToast } from "../components/ui";
import { useStore } from "../lib/store";
import { TOURS } from "../lib/tours";
import type { User } from "../lib/types";
import { cn } from "../lib/utils";

const loginSchema = z.object({ email: z.string().trim().email("Enter a valid email"), password: z.string().min(1, "Enter your password") });
const registerSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name").refine((v) => v.includes(" "), "Please include first and last name"),
  email: z.string().trim().email("Enter a valid email"),
  phone: z.string().trim().min(7, "Enter a phone number"),
  country: z.string().min(1, "Select your country"),
  password: z.string().min(8, "At least 8 characters").regex(/\d/, "Include at least one number"),
});

const DEMOS = [
  { email: "sofia@example.com", role: "Traveller", name: "Sofia Martinez", icon: Backpack, desc: "Book trips, pay deposits, request cancellations" },
  { email: "staff@altura.travel", role: "Staff", name: "Jordan Lee", icon: Briefcase, desc: "Approve bookings, verify payments" },
  { email: "admin@altura.travel", role: "Admin", name: "Alex Morgan", icon: ShieldCheck, desc: "Full access incl. refunds & tour editing" },
];

export default function Login() {
  const [tab, setTab] = useState<"in" | "up">("in");
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const toast = useToast();
  const { actions } = useStore();
  const nextUrl = sp.get("next");

  const land = (u: User) => {
    toast({ tone: "success", title: `Welcome${tab === "up" ? "" : " back"}, ${u.name.split(" ")[0]}!` });
    const dest = nextUrl && !(u.type !== "CUSTOMER" && (nextUrl.startsWith("/book") || nextUrl.startsWith("/account"))) && !(u.type === "CUSTOMER" && nextUrl.startsWith("/admin"))
      ? nextUrl : u.type === "CUSTOMER" ? "/account" : "/admin";
    nav(dest, { replace: true });
  };

  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-[1.1fr_1fr]">
      <div className="grain relative hidden overflow-hidden bg-ink-900 lg:block">
        <Scene palette={TOURS[4].scene} seed={55} className="absolute inset-0 h-full w-full" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-950/90 via-ink-950/20 to-ink-950/40" />
        <div className="relative flex h-full flex-col justify-between p-12">
          <Logo light />
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.9 }}>
            <p className="max-w-md font-display text-4xl font-light leading-tight text-white">“The aurora came out on our last night. Nobody said a word for twenty minutes.”</p>
            <p className="mt-4 text-sm text-white/60">— Ingrid L., Iceland: Fire, Ice & Aurora</p>
          </motion.div>
        </div>
      </div>

      <div className="flex items-center justify-center bg-sand-50 px-4 py-12 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden"><Logo /></div>
          <h1 className="font-display text-4xl font-light">{tab === "in" ? "Welcome back" : "Create your account"}</h1>
          <p className="mt-2 text-sm text-ink-500">{nextUrl ? "Sign in to continue where you left off." : "Manage trips, payments and documents in one place."}</p>

          <Tabs className="mt-6 w-fit" value={tab} onChange={setTab} items={[{ value: "in", label: "Sign in" }, { value: "up", label: "Create account" }]} />

          <AnimatePresence mode="wait">
            <motion.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.25 }} className="mt-6">
              {tab === "in" ? <SignIn onDone={land} /> : <SignUp onDone={land} />}
            </motion.div>
          </AnimatePresence>

          <div className="mt-10">
            <div className="flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.2em] text-ink-400"><span className="h-px flex-1 bg-ink-200" /> One-click demo accounts <span className="h-px flex-1 bg-ink-200" /></div>
            <div className="mt-4 grid gap-2">
              {DEMOS.map((d, i) => (
                <motion.button key={d.email} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 + i * 0.07 }}
                  onClick={() => { const r = actions.login(d.email, "demo1234"); if (r.ok) land(r.value!); }}
                  className="group flex items-center gap-3 rounded-2xl border border-ink-100 bg-white p-3 text-left transition hover:-translate-y-0.5 hover:border-ember-300 hover:shadow-[var(--shadow-soft)]">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sand-100 text-ember-600 transition group-hover:bg-ember-500 group-hover:text-white"><d.icon className="h-5 w-5" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-ink-900">{d.role} <span className="font-medium text-ink-400">· {d.name}</span></span>
                    <span className="block truncate text-xs text-ink-500">{d.desc}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 text-ink-300 transition group-hover:translate-x-1 group-hover:text-ember-500" />
                </motion.button>
              ))}
            </div>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-ink-400"><KeyRound className="h-3.5 w-3.5" /> All demo passwords: <code className="rounded bg-ink-100 px-1.5 font-bold text-ink-700">demo1234</code></p>
          </div>
        </div>
      </div>
    </div>
  );
}

function SignIn({ onDone }: { onDone: (u: User) => void }) {
  const { actions } = useStore();
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const { register, handleSubmit, formState: { errors } } = useForm<z.infer<typeof loginSchema>>({ resolver: zodResolver(loginSchema) });
  return (
    <form noValidate className="space-y-4" onSubmit={handleSubmit(async (v) => {
      setBusy(true); setErr("");
      await new Promise((r) => setTimeout(r, 600));
      const r = actions.login(v.email, v.password);
      setBusy(false);
      if (!r.ok) setErr(r.error); else onDone(r.value!);
    })}>
      <Field label="Email" error={errors.email?.message}><input type="email" autoComplete="email" className={cn("input", errors.email && "input-error")} placeholder="you@email.com" {...register("email")} /></Field>
      <Field label="Password" error={errors.password?.message}>
        <span className="relative block">
          <input type={show ? "text" : "password"} autoComplete="current-password" className={cn("input pr-10", errors.password && "input-error")} {...register("password")} />
          <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-700" aria-label={show ? "Hide password" : "Show password"}>{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
        </span>
      </Field>
      <AnimatePresence>{err && <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">{err}</motion.p>}</AnimatePresence>
      <button className="btn-dark btn-lg w-full" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Sign in <ArrowRight className="h-4 w-4" /></>}</button>
    </form>
  );
}

function SignUp({ onDone }: { onDone: (u: User) => void }) {
  const { actions } = useStore();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const { register, handleSubmit, watch, formState: { errors } } = useForm<z.infer<typeof registerSchema>>({ resolver: zodResolver(registerSchema), mode: "onTouched" });
  const pw = watch("password") ?? "";
  const strength = [pw.length >= 8, /\d/.test(pw), /[A-Z]/.test(pw), /[^A-Za-z0-9]/.test(pw)].filter(Boolean).length;
  return (
    <form noValidate className="space-y-4" onSubmit={handleSubmit(async (v) => {
      setBusy(true); setErr("");
      await new Promise((r) => setTimeout(r, 700));
      const r = actions.register(v);
      setBusy(false);
      if (!r.ok) setErr(r.error); else onDone(r.value!);
    })}>
      <Field label="Full name" error={errors.name?.message}><input className={cn("input", errors.name && "input-error")} {...register("name")} /></Field>
      <Field label="Email" error={errors.email?.message}><input type="email" className={cn("input", errors.email && "input-error")} {...register("email")} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Phone" error={errors.phone?.message}><input className={cn("input", errors.phone && "input-error")} {...register("phone")} /></Field>
        <Field label="Country" error={errors.country?.message}>
          <select className={cn("input", errors.country && "input-error")} {...register("country")} defaultValue="">
            <option value="" disabled>Select…</option>
            {["United Kingdom", "United States", "Canada", "Australia", "Germany", "Netherlands", "Singapore", "Philippines", "Other"].map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
      </div>
      <Field label="Password" error={errors.password?.message}>
        <input type="password" autoComplete="new-password" className={cn("input", errors.password && "input-error")} {...register("password")} />
        <span className="mt-2 flex gap-1">{[0, 1, 2, 3].map((i) => <span key={i} className={cn("h-1 flex-1 rounded-full transition-colors", i < strength ? ["bg-rose-400", "bg-amber-400", "bg-lagoon-400", "bg-emerald-500"][strength - 1] : "bg-ink-100")} />)}</span>
      </Field>
      {err && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">{err}</p>}
      <button className="btn-primary btn-lg w-full" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Create account <ArrowRight className="h-4 w-4" /></>}</button>
    </form>
  );
}
