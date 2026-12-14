import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  CalendarDays, Check, ChevronDown, CircleAlert, Clock, Compass, CreditCard, Heart, Hourglass, Landmark, Loader2, Lock, Plane, Star, Users, Wallet,
} from "lucide-react";
import { Page } from "../App";
import { Scene } from "../components/Scene";
import { TourCard } from "../components/TourCard";
import { BookingBadge, EmptyState, Field, Modal, PaymentBadge, Tabs, useToast } from "../components/ui";
import { useLookups, useStore } from "../lib/store";
import type { Booking } from "../lib/types";
import { balanceDueDate, bookingStatusMeta, cn, daysUntil, fmtDate, fmtRange, money, refundPolicy, relTime } from "../lib/utils";

type TabKey = "upcoming" | "past" | "wishlist" | "profile";

export default function Account() {
  const { db, user } = useStore();
  const { deps } = useLookups();
  const [tab, setTab] = useState<TabKey>("upcoming");
  const [pay, setPay] = useState<Booking | null>(null);
  const [cancel, setCancel] = useState<Booking | null>(null);
  const [review, setReview] = useState<Booking | null>(null);

  const mine = useMemo(() => db.bookings.filter((b) => b.customerId === user!.id), [db.bookings, user]);
  const isUpcoming = (b: Booking) => ["PENDING_APPROVAL", "AWAITING_PAYMENT", "CONFIRMED", "CANCELLATION_REQUESTED"].includes(b.status);
  const upcoming = mine.filter(isUpcoming).sort((a, b) => (deps.get(a.departureId)?.startDate ?? "").localeCompare(deps.get(b.departureId)?.startDate ?? ""));
  const past = mine.filter((b) => !isUpcoming(b));
  const wish = (db.wishlist[user!.id] ?? []).map((id) => db.tours.find((t) => t.id === id)).filter((t) => t !== undefined);

  const nextTrip = upcoming.find((b) => b.status === "CONFIRMED");
  const nextDep = nextTrip && deps.get(nextTrip.departureId);
  const paid = mine.reduce((s, b) => s + b.amountPaid - b.amountRefunded, 0);
  const due = upcoming.filter((b) => b.status === "AWAITING_PAYMENT" || b.status === "CONFIRMED").reduce((s, b) => s + b.total - b.amountPaid, 0);

  // Re-resolve from the store so an open modal always shows the latest state.
  const live = (b: Booking | null) => (b ? db.bookings.find((x) => x.id === b.id) ?? null : null);

  return (
    <Page className="min-h-screen bg-sand-50 pb-20">
      <section className="relative overflow-hidden bg-ink-900 pb-24 pt-32 text-white">
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-ember-500/20 blur-3xl" />
        <div className="container-x relative">
          <p className="eyebrow !text-ember-300">Traveller portal</p>
          <h1 className="mt-3 font-display text-5xl font-light sm:text-6xl">Hello, {user!.name.split(" ")[0]}.</h1>
          <p className="mt-2 text-white/65">
            {nextDep ? <>Your next adventure starts in <b className="text-white">{daysUntil(nextDep.startDate)} days</b>.</> : "Your next adventure is waiting to be planned."}
          </p>
        </div>
      </section>

      <div className="container-x relative -mt-14">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Tile icon={Plane} label="Active trips" value={String(upcoming.length)} />
          <Tile icon={CalendarDays} label="Next departure" value={nextDep ? fmtDate(nextDep.startDate, "d MMM yyyy") : "—"} />
          <Tile icon={Wallet} label="Paid to date" value={money(paid)} />
          <Tile icon={Clock} label="Still to pay" value={money(due)} />
        </div>

        <Tabs className="mt-8 w-fit max-w-full" value={tab} onChange={setTab} items={[
          { value: "upcoming", label: "Upcoming", count: upcoming.length },
          { value: "past", label: "Past & closed", count: past.length },
          { value: "wishlist", label: "Wishlist", count: wish.length },
          { value: "profile", label: "Profile" },
        ]} />

        <div className="mt-6">
          {tab === "upcoming" && (upcoming.length
            ? <div className="space-y-5">{upcoming.map((b) => <TripCard key={b.id} b={b} onPay={setPay} onCancel={setCancel} onReview={setReview} />)}</div>
            : <div className="card"><EmptyState icon={Compass} title="No upcoming trips" body="When you request a journey it will appear here with its approval and payment status." action={<Link to="/tours" className="btn-primary">Browse journeys</Link>} /></div>)}
          {tab === "past" && (past.length
            ? <div className="space-y-5">{past.map((b) => <TripCard key={b.id} b={b} onPay={setPay} onCancel={setCancel} onReview={setReview} />)}</div>
            : <div className="card"><EmptyState icon={Clock} title="Nothing here yet" body="Completed and cancelled trips will be listed here." /></div>)}
          {tab === "wishlist" && (wish.length
            ? <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{wish.map((t, i) => <TourCard key={t!.id} tour={t!} index={i} />)}</div>
            : <div className="card"><EmptyState icon={Heart} title="Your wishlist is empty" body="Tap the heart on any journey to save it for later." action={<Link to="/tours" className="btn-primary">Find something beautiful</Link>} /></div>)}
          {tab === "profile" && <Profile />}
        </div>
      </div>

      <PaymentModal booking={live(pay)} onClose={() => setPay(null)} />
      <CancelModal booking={live(cancel)} onClose={() => setCancel(null)} />
      <ReviewModal booking={live(review)} onClose={() => setReview(null)} />
    </Page>
  );
}

function Tile({ icon: I, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string }) {
  return (
    <div className="card p-4 sm:p-5">
      <div className="flex items-center gap-2 text-xs font-semibold text-ink-500"><I className="h-4 w-4 text-ember-500" />{label}</div>
      <p className="mt-2 truncate font-display text-2xl text-ink-900 sm:text-3xl">{value}</p>
    </div>
  );
}

function TripCard({ b, onPay, onCancel, onReview }: { b: Booking; onPay: (b: Booking) => void; onCancel: (b: Booking) => void; onReview: (b: Booking) => void }) {
  const { tours, deps } = useLookups();
  const { db } = useStore();
  const [open, setOpen] = useState(false);
  const tour = tours.get(b.tourId);
  const dep = deps.get(b.departureId);
  if (!tour || !dep) return null;
  const pct = Math.min(100, (b.amountPaid / b.total) * 100);
  const txs = db.transactions.filter((t) => t.bookingId === b.id);
  const days = daysUntil(dep.startDate);
  const verifying = b.paymentStatus === "VERIFICATION_PENDING";
  const balance = b.total - b.amountPaid;

  return (
    <motion.article layout className="card overflow-hidden">
      <div className="grid md:grid-cols-[240px_1fr]">
        <div className="relative h-40 md:h-auto">
          <Scene palette={tour.scene} seed={Number(tour.id.slice(1)) * 11 || 7} animated={false} className="absolute inset-0 h-full w-full" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink-950/60 to-transparent" />
          {days > 0 && !["CANCELLED", "REJECTED", "COMPLETED"].includes(b.status) && (
            <div className="absolute bottom-3 left-4 text-white"><p className="font-display text-3xl leading-none">{days}</p><p className="text-[11px] font-semibold text-white/80">days to go</p></div>
          )}
        </div>
        <div className="p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-mono text-xs font-bold text-ink-400">{b.ref}</p>
              <Link to={`/tours/${tour.slug}`} className="font-display text-2xl text-ink-900 hover:text-ember-600">{tour.title}</Link>
              <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-500">
                <span className="flex items-center gap-1.5"><CalendarDays className="h-4 w-4" />{fmtRange(dep.startDate, dep.endDate)}</span>
                <span className="flex items-center gap-1.5"><Users className="h-4 w-4" />{b.travellers.length} traveller{b.travellers.length > 1 && "s"}</span>
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5"><BookingBadge s={b.status} /><PaymentBadge s={b.paymentStatus} /></div>
          </div>

          <div className="mt-4">
            <div className="flex justify-between text-xs"><span className="text-ink-500">{money(b.amountPaid)} of {money(b.total)} paid</span>{b.amountRefunded > 0 && <span className="font-semibold text-violet-700">{money(b.amountRefunded)} refunded</span>}</div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink-100">
              <motion.div className="h-full rounded-full bg-lagoon-500" initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }} />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-sand-50 p-3.5">
            <p className="min-w-52 flex-1 text-sm text-ink-600">
              {verifying ? "We've got your transfer details and are matching the payment — usually within one working day."
                : b.status === "AWAITING_PAYMENT" && b.paymentDeadline ? <>Approved! Pay <b>{money(b.depositDue)}</b> by <b>{fmtDate(b.paymentDeadline)}</b> to secure your seats.</>
                : b.status === "CONFIRMED" && balance > 0 ? <>Deposit received. <b>{money(balance)}</b> balance due by <b>{fmtDate(balanceDueDate(dep.startDate))}</b>.</>
                : b.status === "REJECTED" ? b.rejectionReason
                : bookingStatusMeta[b.status].hint}
            </p>
            <div className="flex flex-wrap gap-2">
              {b.status === "AWAITING_PAYMENT" && !verifying && <button className="btn-primary btn-sm" onClick={() => onPay(b)}><CreditCard className="h-3.5 w-3.5" /> Pay now</button>}
              {b.status === "CONFIRMED" && balance > 0 && !verifying && <button className="btn-primary btn-sm" onClick={() => onPay(b)}><CreditCard className="h-3.5 w-3.5" /> Pay balance</button>}
              {["PENDING_APPROVAL", "AWAITING_PAYMENT", "CONFIRMED"].includes(b.status) && !verifying && days > 0 && <button className="btn-outline btn-sm" onClick={() => onCancel(b)}>{b.status === "CONFIRMED" ? "Request cancellation" : "Withdraw"}</button>}
              {b.status === "REJECTED" && <Link to={`/tours/${tour.slug}`} className="btn-dark btn-sm">See other dates</Link>}
              {b.status === "COMPLETED" && <button className="btn-dark btn-sm" onClick={() => onReview(b)}><Star className="h-3.5 w-3.5" /> Leave a review</button>}
            </div>
          </div>

          <button onClick={() => setOpen((o) => !o)} className="mt-3 flex items-center gap-1 text-xs font-bold text-ink-500 hover:text-ink-900" aria-expanded={open}>
            {open ? "Hide details" : "Timeline, travellers & payments"} <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} />
          </button>
        </div>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="grid gap-8 border-t border-ink-100 p-5 sm:p-6 md:grid-cols-3">
              <div>
                <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-ink-400">Timeline</p>
                <ol className="space-y-3">
                  {[...b.history].reverse().map((h, i) => (
                    <li key={i} className="flex gap-2.5 text-sm"><span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", i === 0 ? "bg-ember-500" : "bg-ink-200")} /><span><span className="block font-medium text-ink-800">{h.action}</span>{h.note && <span className="block text-xs text-ink-500">{h.note}</span>}<span className="text-[11px] text-ink-400">{relTime(h.at)}</span></span></li>
                  ))}
                </ol>
              </div>
              <div>
                <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-ink-400">Travellers</p>
                <ul className="space-y-1.5 text-sm text-ink-700">{b.travellers.map((t, i) => <li key={i}>{t.firstName} {t.lastName}{i === 0 && <span className="ml-1.5 text-xs text-ink-400">Lead</span>}</li>)}</ul>
                {b.requests && <p className="mt-3 rounded-xl bg-sand-50 p-3 text-xs text-ink-600">{b.requests}</p>}
              </div>
              <div>
                <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-ink-400">Payments</p>
                {txs.length === 0 && <p className="text-sm text-ink-400">No payments yet.</p>}
                <ul className="space-y-2 text-sm">{txs.map((t) => (
                  <li key={t.id} className="flex justify-between gap-2"><span className="text-ink-600">{t.type[0] + t.type.slice(1).toLowerCase()} · {t.method}{!t.verified && " (verifying)"}</span><b className={t.type === "REFUND" ? "text-violet-700" : "text-ink-900"}>{t.type === "REFUND" ? "−" : ""}{money(t.amount)}</b></li>
                ))}</ul>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
}

function PaymentModal({ booking: b, onClose }: { booking: Booking | null; onClose: () => void }) {
  const { actions, db } = useStore();
  const toast = useToast();
  const [kind, setKind] = useState<"DEPOSIT" | "FULL">("DEPOSIT");
  const [method, setMethod] = useState<"Card" | "Bank transfer">("Card");
  const [card, setCard] = useState({ name: "", number: "", exp: "", cvc: "" });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const isBalance = !!b && b.status === "CONFIRMED";
  const fullOnly = !!b && b.depositDue >= b.total;
  const payKind = fullOnly ? "FULL" : kind;
  const amount = !b ? 0 : isBalance || payKind === "FULL" ? b.total - b.amountPaid : b.depositDue;
  const tour = b && db.tours.find((t) => t.id === b.tourId);

  const close = () => { setErrs({}); setCard({ name: "", number: "", exp: "", cvc: "" }); setKind("DEPOSIT"); setMethod("Card"); onClose(); };

  const validate = () => {
    const e: Record<string, string> = {};
    const digits = card.number.replace(/\s/g, "");
    if (card.name.trim().length < 2) e.name = "Name as shown on card";
    if (!/^\d{16}$/.test(digits)) e.number = "Enter the 16-digit card number";
    const m = card.exp.match(/^(\d{2})\/(\d{2})$/);
    if (!m || +m[1] < 1 || +m[1] > 12) e.exp = "Use MM/YY";
    else if (new Date(2000 + +m[2], +m[1], 0) < new Date(2026, 10, 9)) e.exp = "This card has expired";
    if (!/^\d{3,4}$/.test(card.cvc)) e.cvc = "3–4 digits";
    setErrs(e);
    return Object.keys(e).length === 0;
  };

  const submit = async () => {
    if (!b) return;
    if (method === "Card" && !validate()) return;
    setBusy(true);
    await new Promise((r) => setTimeout(r, 1200));
    const r = actions.payBooking(b.id, isBalance ? "BALANCE" : payKind, method);
    setBusy(false);
    if (!r.ok) { toast({ tone: "error", title: "Payment failed", body: r.error }); return; }
    toast(method === "Card"
      ? { tone: "success", title: "Payment successful", body: `${money(r.value!)} received for ${b.ref}.` }
      : { tone: "info", title: "Transfer submitted", body: "We'll confirm once the funds are matched." });
    close();
  };

  const fmtCard = (v: string) => v.replace(/\D/g, "").slice(0, 16).replace(/(.{4})(?=.)/g, "$1 ");
  const fmtExp = (v: string) => { const d = v.replace(/\D/g, "").slice(0, 4); return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d; };

  return (
    <Modal open={!!b} onClose={close} title={isBalance ? "Pay your balance" : "Secure your seats"} subtitle={tour ? `${b!.ref} · ${tour.title}` : ""}
      footer={<>
        <button className="btn-ghost" onClick={close} disabled={busy}>Not now</button>
        <button className="btn-primary min-w-40" onClick={submit} disabled={busy}>
          {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> Processing…</> : method === "Card" ? <><Lock className="h-4 w-4" /> Pay {money(amount)}</> : <>I've sent {money(amount)}</>}
        </button>
      </>}>
      {b && (
        <div className="space-y-5">
          {fullOnly && <p className="rounded-2xl bg-sand-50 p-3 text-sm text-ink-600">This departure is inside the 45-day balance window, so the full amount is due now.</p>}
          {!isBalance && !fullOnly && (
            <div className="grid grid-cols-2 gap-2">
              {([["DEPOSIT", "25% deposit", b.depositDue], ["FULL", "Pay in full", b.total]] as const).map(([k, l, a]) => (
                <button key={k} type="button" onClick={() => setKind(k)} className={cn("rounded-2xl border-2 p-4 text-left transition", kind === k ? "border-ember-500 bg-ember-300/10" : "border-ink-100 hover:border-ink-300")}>
                  <span className="block text-xs font-semibold text-ink-500">{l}</span>
                  <span className="font-display text-2xl">{money(a)}</span>
                </button>
              ))}
            </div>
          )}
          <Tabs className="w-fit" value={method} onChange={setMethod} items={[{ value: "Card", label: "Card · instant" }, { value: "Bank transfer", label: "Bank transfer" }]} />
          {method === "Card" ? (
            <div className="grid grid-cols-2 gap-4">
              <Field label="Name on card" error={errs.name} className="col-span-2"><input className={cn("input", errs.name && "input-error")} value={card.name} onChange={(e) => setCard({ ...card, name: e.target.value })} /></Field>
              <Field label="Card number" error={errs.number} className="col-span-2" hint="Prototype: any 16 digits work, nothing is charged."><input inputMode="numeric" placeholder="4242 4242 4242 4242" className={cn("input", errs.number && "input-error")} value={card.number} onChange={(e) => setCard({ ...card, number: fmtCard(e.target.value) })} /></Field>
              <Field label="Expiry" error={errs.exp}><input inputMode="numeric" placeholder="MM/YY" className={cn("input", errs.exp && "input-error")} value={card.exp} onChange={(e) => setCard({ ...card, exp: fmtExp(e.target.value) })} /></Field>
              <Field label="CVC" error={errs.cvc}><input inputMode="numeric" placeholder="123" maxLength={4} className={cn("input", errs.cvc && "input-error")} value={card.cvc} onChange={(e) => setCard({ ...card, cvc: e.target.value.replace(/\D/g, "") })} /></Field>
            </div>
          ) : (
            <div className="rounded-2xl bg-sand-50 p-5 text-sm">
              <p className="flex items-center gap-2 font-bold text-ink-900"><Landmark className="h-4 w-4 text-ember-500" /> Transfer details (sample)</p>
              <dl className="mt-3 space-y-1.5 text-ink-600">
                <div className="flex justify-between"><dt>Account name</dt><dd className="font-semibold text-ink-900">Altura Journeys Client Trust</dd></div>
                <div className="flex justify-between"><dt>Payment reference</dt><dd className="font-mono font-bold text-ink-900">{b.ref}</dd></div>
                <div className="flex justify-between"><dt>Amount</dt><dd className="font-semibold text-ink-900">{money(amount)}</dd></div>
              </dl>
              <p className="mt-3 flex gap-2 text-xs text-ink-500"><Hourglass className="h-3.5 w-3.5 shrink-0" /> Your booking confirms once our finance team verifies the funds.</p>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

function CancelModal({ booking: b, onClose }: { booking: Booking | null; onClose: () => void }) {
  const { actions } = useStore();
  const { deps } = useLookups();
  const toast = useToast();
  const [reason, setReason] = useState("");
  const [err, setErr] = useState("");
  const dep = b && deps.get(b.departureId);
  const days = dep ? daysUntil(dep.startDate) : 0;
  const pol = refundPolicy(days);
  const refund = b ? Math.round(b.amountPaid * pol.rate) : 0;
  const close = () => { setReason(""); setErr(""); onClose(); };

  return (
    <Modal open={!!b} onClose={close} size="sm" title={b?.status === "CONFIRMED" ? "Request cancellation" : "Withdraw this request"} subtitle={b?.ref}
      footer={<>
        <button className="btn-ghost" onClick={close}>Keep my booking</button>
        <button className="btn-danger" onClick={() => {
          if (!reason) { setErr("Please choose a reason"); return; }
          actions.requestCancellation(b!.id, reason);
          toast({ tone: "info", title: b!.amountPaid > 0 ? "Cancellation requested" : "Booking withdrawn", body: b!.amountPaid > 0 ? "An administrator will review it shortly." : "No payment was taken." });
          close();
        }}>Confirm</button>
      </>}>
      {b && (
        <div className="space-y-4">
          {b.amountPaid > 0 && (
            <div className="rounded-2xl bg-sand-50 p-4 text-sm">
              <p className="flex items-center gap-2 font-bold"><CircleAlert className="h-4 w-4 text-amber-500" /> Estimated refund</p>
              <p className="mt-2 font-display text-3xl text-ink-900">{money(refund)}</p>
              <p className="text-xs text-ink-500">{pol.short} of {money(b.amountPaid)} paid · departure in {days} days ({pol.label.toLowerCase()})</p>
            </div>
          )}
          <Field label="Reason" error={err}>
            <select className={cn("input", err && "input-error")} value={reason} onChange={(e) => { setReason(e.target.value); setErr(""); }}>
              <option value="">Select a reason…</option>
              {["Change of plans", "Family emergency", "Medical reasons", "Work commitments", "Visa not approved", "Found another date"].map((r) => <option key={r}>{r}</option>)}
            </select>
          </Field>
        </div>
      )}
    </Modal>
  );
}

function ReviewModal({ booking: b, onClose }: { booking: Booking | null; onClose: () => void }) {
  const { tours } = useLookups();
  const toast = useToast();
  const [stars, setStars] = useState(5);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const close = () => { setText(""); setErr(""); setStars(5); onClose(); };
  return (
    <Modal open={!!b} onClose={close} size="sm" title="How was your journey?" subtitle={b && tours.get(b.tourId)?.title}
      footer={<>
        <button className="btn-ghost" onClick={close}>Later</button>
        <button className="btn-primary" onClick={() => {
          if (text.trim().length < 20) { setErr("Tell us a little more (20 characters minimum)"); return; }
          toast({ tone: "success", title: "Thank you for your review!", body: "It will appear once moderated." });
          close();
        }}>Submit review</button>
      </>}>
      <div className="space-y-4">
        <div className="flex justify-center gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <motion.button key={n} whileHover={{ scale: 1.2 }} whileTap={{ scale: 0.9 }} onClick={() => setStars(n)} aria-label={`${n} stars`}>
              <Star className={cn("h-8 w-8", n <= stars ? "fill-ember-400 text-ember-400" : "text-ink-200")} />
            </motion.button>
          ))}
        </div>
        <Field label="Your review" error={err}><textarea rows={4} className={cn("input", err && "input-error")} value={text} onChange={(e) => { setText(e.target.value); setErr(""); }} /></Field>
      </div>
    </Modal>
  );
}

function Profile() {
  const { user, actions } = useStore();
  const toast = useToast();
  const [form, setForm] = useState({ name: user!.name, phone: user!.phone ?? "", country: user!.country ?? "" });
  const [err, setErr] = useState("");
  const dirty = form.name !== user!.name || form.phone !== (user!.phone ?? "") || form.country !== (user!.country ?? "");
  return (
    <div className="card max-w-xl space-y-4 p-6">
      <Field label="Full name" error={err}><input className={cn("input", err && "input-error")} value={form.name} onChange={(e) => { setForm({ ...form, name: e.target.value }); setErr(""); }} /></Field>
      <Field label="Email" hint="Contact support to change your login email."><input className="input bg-sand-50 text-ink-500" value={user!.email} readOnly /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Phone"><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
        <Field label="Country"><input className="input" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} /></Field>
      </div>
      <button className="btn-dark" disabled={!dirty} onClick={() => {
        if (!form.name.trim().includes(" ")) { setErr("Please include first and last name"); return; }
        actions.updateProfile(form);
        toast({ tone: "success", title: "Profile updated" });
      }}><Check className="h-4 w-4" /> Save changes</button>
    </div>
  );
}
