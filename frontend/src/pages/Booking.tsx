import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, ArrowRight, Check, CircleCheck, Clock, CreditCard, Hourglass, Loader2, Lock, Mail, BadgeCheck } from "lucide-react";
import { Page } from "../App";
import { Scene } from "../components/Scene";
import { Field, useToast } from "../components/ui";
import { useStore } from "../lib/store";
import type { Booking as BookingT } from "../lib/types";
import { DEPOSIT_RATE, PAYMENT_WINDOW_DAYS, cn, fmtRange, money, priceBooking, refundPolicy, daysUntil, seatsLeft, seatsTaken } from "../lib/utils";
import { Stepper } from "./TourDetail";
import NotFound from "./NotFound";

const schema = z.object({
  phone: z.string().trim().min(7, "Enter a phone number we can reach you on").regex(/^[+\d\s()-]+$/, "Use digits, spaces and + only"),
  travellers: z.array(z.object({
    firstName: z.string().trim().min(1, "Required"),
    lastName: z.string().trim().min(1, "Required"),
    email: z.string().trim().email("Enter a valid email").or(z.literal("")),
    dob: z.string().min(1, "Required").refine((v) => {
      const age = (new Date(2026, 10, 9).getTime() - new Date(v).getTime()) / (365.25 * 86400000);
      return age >= 12 && age < 100;
    }, "Travellers must be 12 or older"),
  })),
  requests: z.string().max(400, "Keep it under 400 characters").optional(),
  terms: z.literal(true, { message: "Please accept the booking terms" }),
});
type Form = z.infer<typeof schema>;

const STEPS = ["Trip", "Travellers", "Review"];

export default function Booking() {
  const { slug } = useParams();
  const [sp] = useSearchParams();
  const { db, user, actions, today } = useStore();
  const toast = useToast();
  const nav = useNavigate();
  const tour = db.tours.find((t) => t.slug === slug);

  const departures = useMemo(() => tour ? db.departures
    .filter((d) => d.tourId === tour.id && new Date(d.startDate) > today && d.status !== "CANCELLED")
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .map((d) => ({ ...d, left: d.capacity - seatsTaken(d, db.bookings) })) : [], [db, tour, today]);

  const [step, setStep] = useState(0);
  const [depId, setDepId] = useState(sp.get("dep") ?? departures.find((d) => d.left > 0)?.id ?? "");
  const [pax, setPax] = useState(Number(sp.get("pax") ?? 2));
  const [singles, setSingles] = useState(Number(sp.get("singles") ?? 0));
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<BookingT | null>(null);

  const [first, ...rest] = (user?.name ?? "").split(" ");
  const { register, control, handleSubmit, trigger, getValues, formState: { errors } } = useForm<Form>({
    resolver: zodResolver(schema),
    mode: "onTouched",
    defaultValues: {
      phone: user?.phone ?? "",
      travellers: [{ firstName: first ?? "", lastName: rest.join(" "), email: user?.email ?? "", dob: "1988-06-15" }],
      requests: "",
      terms: false as unknown as true,
    },
  });
  const { fields, append, remove } = useFieldArray({ control, name: "travellers" });

  const dep = departures.find((d) => d.id === depId);
  const maxPax = dep ? Math.min(dep.left, 8) : 1;

  useEffect(() => { // keep traveller rows in sync with party size
    if (fields.length < pax) for (let i = fields.length; i < pax; i++) append({ firstName: "", lastName: "", email: "", dob: "" }, { shouldFocus: false });
    else if (fields.length > pax) remove(Array.from({ length: fields.length - pax }, (_, i) => pax + i));
  }, [pax, fields.length, append, remove]);

  useEffect(() => { if (dep && pax > maxPax) setPax(Math.max(1, maxPax)); }, [dep, maxPax, pax]);
  useEffect(() => { window.scrollTo({ top: 0, behavior: "smooth" }); }, [step]);

  if (!tour) return <NotFound />;
  const price = priceBooking(dep?.price ?? tour.basePrice, pax, Math.min(singles, pax), tour.singleSupplement, dep ? daysUntil(dep.startDate) : Infinity);
  const pol = dep ? refundPolicy(daysUntil(dep.startDate)) : null;

  const next = async () => {
    if (step === 0) {
      if (!dep) { toast({ tone: "error", title: "Choose a departure date" }); return; }
      if (pax > dep.left) { toast({ tone: "error", title: `Only ${dep.left} seats left`, body: "Reduce the number of travellers or pick another date." }); return; }
    }
    if (step === 1 && !(await trigger(["phone", "travellers", "requests"]))) { toast({ tone: "error", title: "Please fix the highlighted fields" }); return; }
    setStep((s) => s + 1);
  };

  const submit = handleSubmit(async (v) => {
    if (!dep) return;
    setSubmitting(true);
    await new Promise((r) => setTimeout(r, 1100)); // simulate network
    const res = actions.createBooking({ departureId: dep.id, travellers: v.travellers, singleRooms: Math.min(singles, pax), phone: v.phone, requests: v.requests });
    setSubmitting(false);
    if (!res.ok) { toast({ tone: "error", title: "Couldn't submit request", body: res.error }); setStep(0); return; }
    setDone(res.value!);
    toast({ tone: "success", title: "Request sent!", body: `Reference ${res.value!.ref}` });
  }, (errs) => {
    // A missing terms tick is shown on this step; only traveller errors need the previous one.
    if (Object.keys(errs).some((k) => k !== "terms")) { toast({ tone: "error", title: "Please complete the required fields" }); setStep(1); }
  });

  if (done) return <Success booking={done} tourTitle={tour.title} />;

  return (
    <Page className="min-h-screen bg-sand-50 pb-20 pt-24">
      <div className="container-x">
        <Link to={`/tours/${tour.slug}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-500 hover:text-ink-900"><ArrowLeft className="h-4 w-4" /> Back to {tour.title}</Link>
        <h1 className="mt-4 font-display text-4xl font-light sm:text-5xl">Request your seats</h1>

        {/* progress */}
        <div className="mt-8 flex max-w-xl items-center">
          {STEPS.map((s, i) => (
            <div key={s} className="flex flex-1 items-center last:flex-none">
              <button onClick={() => i < step && setStep(i)} className="flex items-center gap-2" disabled={i > step}>
                <span className={cn("grid h-8 w-8 place-items-center rounded-full text-xs font-bold transition-all duration-500", i < step ? "bg-lagoon-500 text-white" : i === step ? "bg-ink-900 text-white ring-4 ring-ink-900/10" : "bg-white text-ink-400 ring-1 ring-ink-200")}>
                  {i < step ? <Check className="h-4 w-4" /> : i + 1}
                </span>
                <span className={cn("hidden text-sm font-semibold sm:block", i <= step ? "text-ink-900" : "text-ink-400")}>{s}</span>
              </button>
              {i < STEPS.length - 1 && <div className="mx-3 h-px flex-1 bg-ink-200"><motion.div className="h-full bg-lagoon-500" animate={{ width: i < step ? "100%" : "0%" }} transition={{ duration: 0.5 }} /></div>}
            </div>
          ))}
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
          <form onSubmit={submit} noValidate className="card min-w-0 overflow-hidden">
            <AnimatePresence mode="wait">
              <motion.div key={step} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }} className="p-6 sm:p-8">
                {step === 0 && (
                  <div className="space-y-6">
                    <h2 className="font-display text-2xl">Choose your departure</h2>
                    <div className="grid gap-3">
                      {departures.map((d) => (
                        <button type="button" key={d.id} disabled={d.left <= 0} onClick={() => setDepId(d.id)}
                          className={cn("flex items-center justify-between gap-3 rounded-2xl border-2 p-4 text-left transition", depId === d.id ? "border-ember-500 bg-ember-300/10" : "border-ink-100 hover:border-ink-300", d.left <= 0 && "cursor-not-allowed opacity-40")}>
                          <span>
                            <span className="block font-semibold">{fmtRange(d.startDate, d.endDate)}</span>
                            <span className="text-xs text-ink-500">{d.status === "CONFIRMED" ? "✓ Guaranteed departure" : "Scheduled"} · {d.left <= 0 ? "Sold out" : seatsLeft(d.left)}</span>
                          </span>
                          <span className="font-display text-xl">{money(d.price)}</span>
                        </button>
                      ))}
                    </div>
                    <div className="space-y-4 rounded-2xl bg-sand-50 p-5">
                      <Stepper label="Travellers" value={pax} min={1} max={Math.max(1, maxPax)} onChange={(v) => { setPax(v); setSingles((s) => Math.min(s, v)); }} />
                      <Stepper label={`Single rooms (+${money(tour.singleSupplement)})`} value={Math.min(singles, pax)} min={0} max={pax} onChange={setSingles} />
                    </div>
                  </div>
                )}

                {step === 1 && (
                  <div className="space-y-6">
                    <div>
                      <h2 className="font-display text-2xl">Who's travelling?</h2>
                      <p className="mt-1 text-sm text-ink-500">Names must match passports. Traveller 1 is the lead contact.</p>
                    </div>
                    {fields.map((f, i) => {
                      const e = errors.travellers?.[i];
                      return (
                        <motion.fieldset key={f.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl border border-ink-100 p-5">
                          <legend className="px-2 text-xs font-bold uppercase tracking-wider text-ink-500">Traveller {i + 1}{i === 0 && " · Lead"}</legend>
                          <div className="grid gap-4 sm:grid-cols-2">
                            <Field label="First name" error={e?.firstName?.message}><input className={cn("input", e?.firstName && "input-error")} {...register(`travellers.${i}.firstName`)} /></Field>
                            <Field label="Last name" error={e?.lastName?.message}><input className={cn("input", e?.lastName && "input-error")} {...register(`travellers.${i}.lastName`)} /></Field>
                            <Field label={i === 0 ? "Email" : "Email (optional)"} error={e?.email?.message}><input type="email" className={cn("input", e?.email && "input-error")} {...register(`travellers.${i}.email`)} /></Field>
                            <Field label="Date of birth" error={e?.dob?.message}><input type="date" className={cn("input", e?.dob && "input-error")} {...register(`travellers.${i}.dob`)} /></Field>
                          </div>
                        </motion.fieldset>
                      );
                    })}
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label="Mobile phone" error={errors.phone?.message}><input className={cn("input", errors.phone && "input-error")} placeholder="+44 7700 900123" {...register("phone")} /></Field>
                    </div>
                    <Field label="Dietary needs or special requests" error={errors.requests?.message} hint="Optional — we'll share these with your guide and lodges.">
                      <textarea rows={3} className="input" placeholder="e.g. vegetarian, celebrating an anniversary…" {...register("requests")} />
                    </Field>
                  </div>
                )}

                {step === 2 && dep && (
                  <div className="space-y-6">
                    <h2 className="font-display text-2xl">Review & send request</h2>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Info label="Journey" value={tour.title} />
                      <Info label="Dates" value={fmtRange(dep.startDate, dep.endDate)} />
                      <Info label="Travellers" value={getValues("travellers").map((t) => `${t.firstName} ${t.lastName}`).join(", ")} />
                      <Info label="Rooms" value={`${Math.min(singles, pax)} single · ${Math.ceil((pax - Math.min(singles, pax)) / 2)} twin`} />
                    </div>
                    <div className="rounded-2xl bg-ink-900 p-5 text-white">
                      <p className="text-sm font-bold">What happens next</p>
                      <ol className="mt-3 space-y-3 text-sm text-white/75">
                        <li className="flex gap-3"><Hourglass className="h-4 w-4 shrink-0 text-ember-300" /> Your seats are held while our team confirms availability (usually within 24 hours).</li>
                        <li className="flex gap-3"><CreditCard className="h-4 w-4 shrink-0 text-ember-300" /> Once approved, pay {price.fullDue ? `the full ${money(price.total)}` : `a ${money(price.deposit)} deposit`} within {PAYMENT_WINDOW_DAYS} days to confirm.</li>
                        {!price.fullDue && <li className="flex gap-3"><Clock className="h-4 w-4 shrink-0 text-ember-300" /> The {money(price.total - price.deposit)} balance is due 45 days before departure.</li>}
                      </ol>
                    </div>
                    {pol && <p className="text-xs text-ink-500">Cancellation if you cancel today: <b>{pol.short}</b> of amounts paid ({pol.label.toLowerCase()}).</p>}
                    <label className="flex cursor-pointer items-start gap-3 text-sm text-ink-700">
                      <input type="checkbox" className="mt-0.5 h-4 w-4 accent-ember-500" {...register("terms")} />
                      <span>I agree to the booking conditions and cancellation policy, and confirm all travellers are 12+.</span>
                    </label>
                    {errors.terms && <p className="field-error">{errors.terms.message}</p>}
                  </div>
                )}
              </motion.div>
            </AnimatePresence>

            <div className="flex items-center justify-between gap-3 border-t border-ink-100 bg-sand-50 px-6 py-4 sm:px-8">
              <button type="button" className="btn-ghost" disabled={step === 0} onClick={() => setStep((s) => s - 1)}><ArrowLeft className="h-4 w-4" /> Back</button>
              {step < 2 ? (
                <button type="button" className="btn-dark" onClick={next}>Continue <ArrowRight className="h-4 w-4" /></button>
              ) : (
                <button type="submit" className="btn-primary min-w-44" disabled={submitting}>
                  {submitting ? <><Loader2 className="h-4 w-4 animate-spin" /> Sending…</> : <>Send request <ArrowRight className="h-4 w-4" /></>}
                </button>
              )}
            </div>
          </form>

          {/* summary */}
          <aside>
            <div className="card sticky top-24 overflow-hidden">
              <div className="relative h-36"><Scene palette={tour.scene} seed={Number(tour.id.slice(1)) * 11} animated={false} className="h-full w-full" /><div className="absolute inset-0 bg-gradient-to-t from-ink-950/70 to-transparent" /><p className="absolute bottom-3 left-4 right-4 font-display text-xl leading-tight text-white">{tour.title}</p></div>
              <div className="space-y-2.5 p-5 text-sm">
                {dep && <p className="text-ink-500">{fmtRange(dep.startDate, dep.endDate)}</p>}
                <div className="flex justify-between"><span className="text-ink-500">{money(dep?.price ?? 0)} × {pax}</span><span>{money(price.subtotal)}</span></div>
                {price.supplements > 0 && <div className="flex justify-between"><span className="text-ink-500">Single supplements</span><span>{money(price.supplements)}</span></div>}
                <div className="flex justify-between border-t border-ink-100 pt-2.5 font-bold"><span>Total</span><span className="font-display text-xl">{money(price.total)}</span></div>
                <div className="flex justify-between rounded-xl bg-ember-300/15 px-3 py-2 text-ember-700"><span>{price.fullDue ? "Due in full" : `Deposit (${DEPOSIT_RATE * 100}%)`} after approval</span><b>{money(price.deposit)}</b></div>
                <p className="flex items-center gap-1.5 pt-2 text-xs text-ink-400"><Lock className="h-3.5 w-3.5" /> Nothing is charged today</p>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </Page>
  );
}

const Info = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-2xl bg-sand-50 p-4"><p className="text-[11px] font-bold uppercase tracking-wider text-ink-400">{label}</p><p className="mt-1 text-sm font-semibold text-ink-900">{value}</p></div>
);

function Success({ booking, tourTitle }: { booking: BookingT; tourTitle: string }) {
  const pieces = useMemo(() => Array.from({ length: 28 }, () => ({ x: (Math.random() - 0.5) * 900, y: -200 - Math.random() * 200, r: Math.random() * 720, d: 2.4 + Math.random() })), []);
  return (
    <Page className="relative grid min-h-screen place-items-center overflow-hidden bg-sand-50 px-4 pb-16 pt-28">
      {pieces.map((p, i) => (
        <motion.span key={i} className="pointer-events-none absolute top-1/3 h-2.5 w-1.5 rounded-sm" style={{ left: "50%", background: ["#e8a25c", "#4fb6a6", "#0b1d2a", "#f2bf8a"][i % 4] }}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }} animate={{ x: p.x, y: [0, p.y, 600], opacity: [1, 1, 0], rotate: p.r }} transition={{ duration: p.d, ease: "easeOut" }} />
      ))}
      <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", damping: 20 }} className="card relative max-w-lg p-8 text-center sm:p-12">
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.2, type: "spring", damping: 12 }} className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-lagoon-500 text-white">
          <CircleCheck className="h-8 w-8" />
        </motion.div>
        <h1 className="mt-6 font-display text-4xl font-light">Request received</h1>
        <p className="mt-2 text-ink-500">Your seats on <b className="text-ink-800">{tourTitle}</b> are on hold while our team confirms availability.</p>
        <div className="mx-auto mt-6 inline-flex items-center gap-2 rounded-full bg-sand-100 px-4 py-2 font-mono text-sm font-bold">{booking.ref}</div>
        <div className="mt-6 space-y-2 text-left text-sm text-ink-600">
          <p className="flex items-center gap-2"><Mail className="h-4 w-4 text-ember-500" /> Confirmation sent to {booking.travellers[0].email || "your email"}</p>
          <p className="flex items-center gap-2"><BadgeCheck className="h-4 w-4 text-ember-500" /> {money(booking.depositDue)} due only after approval</p>
        </div>
        <div className="mt-8 flex flex-wrap justify-center gap-2">
          <Link to="/account" className="btn-dark">Track in My trips <ArrowRight className="h-4 w-4" /></Link>
          <Link to="/tours" className="btn-outline">Keep exploring</Link>
        </div>
        <p className="mt-6 text-xs text-ink-400">Demo tip: sign in as staff from the console to approve this request.</p>
      </motion.div>
    </Page>
  );
}
