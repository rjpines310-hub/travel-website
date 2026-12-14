import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { addDays } from "date-fns";
import { buildSeed, type Seed } from "./seed";
import type { Booking, Departure, DepartureStatus, Notification, Tour, Transaction, Traveller, User } from "./types";
import { PAYMENT_WINDOW_DAYS, TODAY, daysUntil, nowISO, priceBooking, refundPolicy, seatsTaken, SEAT_HOLDING, money } from "./utils";

const KEY = "altura-demo-v3";

interface DB extends Seed {
  sessionUserId: string | null;
  wishlist: Record<string, string[]>;
}

type Result<T = undefined> = { ok: true; value?: T } | { ok: false; error: string };

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* storage unavailable — fall through to seed */ }
  return { ...buildSeed(), sessionUserId: null, wishlist: { "u-sofia": ["t5", "t9"] } };
}

let seq = 0;
const uid = (p: string) => `${p}-${Date.now().toString(36)}${(seq++).toString(36)}`;

function useStoreImpl() {
  const [db, setDb] = useState<DB>(load);

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* ignore quota/private mode */ }
  }, [db]);

  const user = db.users.find((u) => u.id === db.sessionUserId) ?? null;

  /** Apply a mutation to a cloned draft. Returns whatever the mutator returns. */
  const mutate = useCallback(<R,>(fn: (draft: DB) => R): R => {
    let out!: R;
    setDb((prev) => {
      const draft = structuredClone(prev);
      out = fn(draft);
      return draft;
    });
    return out;
  }, []);

  // We need synchronous validation results, so validate against current db before mutating.
  const actorName = user?.name ?? "System";

  const notify = (draft: DB, n: Omit<Notification, "id" | "at" | "read">) =>
    draft.notifications.unshift({ ...n, id: uid("n"), at: nowISO(), read: false });

  const pushHistory = (b: Booking, action: string, note?: string) =>
    b.history.push({ at: nowISO(), by: actorName, action, note });

  const tourOf = (id: string) => db.tours.find((t) => t.id === id)!;
  const depOf = (id: string) => db.departures.find((x) => x.id === id)!;

  const addTx = (draft: DB, b: Booking, type: Transaction["type"], amount: number, method: Transaction["method"], verified: boolean) => {
    const tx: Transaction = { id: uid("tx"), bookingId: b.id, type, amount, method, verified, reference: `ALT-${Math.floor(90000 + Math.random() * 9999)}`, createdAt: nowISO() };
    draft.transactions.unshift(tx);
    return tx;
  };

  const actions = {
    // ───────── Auth ─────────
    login(email: string, password: string): Result<User> {
      const u = db.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
      if (!u) return { ok: false, error: "No account found with that email." };
      if (u.password !== password) return { ok: false, error: "Incorrect password. Demo accounts use demo1234." };
      mutate((d) => { d.sessionUserId = u.id; });
      return { ok: true, value: u };
    },
    loginAs(id: string) { mutate((d) => { d.sessionUserId = id; }); },
    logout() { mutate((d) => { d.sessionUserId = null; }); },
    register(input: { name: string; email: string; password: string; phone: string; country: string }): Result<User> {
      if (db.users.some((u) => u.email.toLowerCase() === input.email.toLowerCase())) return { ok: false, error: "An account with this email already exists." };
      const u: User = { id: uid("u"), ...input, type: "CUSTOMER", joinedAt: nowISO() };
      mutate((d) => { d.users.push(u); d.sessionUserId = u.id; });
      return { ok: true, value: u };
    },
    updateProfile(patch: Partial<Pick<User, "name" | "phone" | "country">>) {
      if (!user) return;
      mutate((d) => { Object.assign(d.users.find((u) => u.id === user.id)!, patch); });
    },

    toggleWishlist(tourId: string): Result {
      if (!user) return { ok: false, error: "Sign in to save trips to your wishlist." };
      mutate((d) => {
        const list = (d.wishlist[user.id] ??= []);
        const i = list.indexOf(tourId);
        if (i >= 0) list.splice(i, 1); else list.push(tourId);
      });
      return { ok: true };
    },

    // ───────── Customer booking flow ─────────
    createBooking(input: { departureId: string; travellers: Traveller[]; singleRooms: number; phone: string; requests?: string }): Result<Booking> {
      if (!user) return { ok: false, error: "Please sign in to book." };
      const dep = depOf(input.departureId);
      const tour = tourOf(dep.tourId);
      if (dep.status === "CANCELLED") return { ok: false, error: "This departure has been cancelled." };
      const left = dep.capacity - seatsTaken(dep, db.bookings);
      if (input.travellers.length > left) return { ok: false, error: `Only ${left} seat${left === 1 ? "" : "s"} left on this departure.` };
      const p = priceBooking(dep.price, input.travellers.length, input.singleRooms, tour.singleSupplement, daysUntil(dep.startDate));
      const ref = `ALT-${String(Math.max(...db.bookings.map((x) => Number(x.ref.slice(4))), 1040) + 1).padStart(5, "0")}`;
      const b: Booking = {
        id: ref.toLowerCase() + "-" + uid("x").slice(-4), ref, tourId: tour.id, departureId: dep.id, customerId: user.id,
        travellers: input.travellers, singleRooms: input.singleRooms, phone: input.phone, requests: input.requests,
        subtotal: p.subtotal, total: p.total, depositDue: p.deposit, amountPaid: 0, amountRefunded: 0,
        status: "PENDING_APPROVAL", paymentStatus: "UNPAID", createdAt: nowISO(),
        history: [{ at: nowISO(), by: user.name, action: "Booking request submitted" }],
      };
      mutate((d) => {
        d.bookings.unshift(b);
        notify(d, { audience: "STAFF", title: "New booking request", body: `${b.ref} · ${tour.title} · ${b.travellers.length} pax`, link: `/admin/bookings?open=${b.id}`, tone: "info" });
        notify(d, { audience: user.id, title: "Request received", body: `We're confirming availability for ${tour.title}. Usually within 24 hours.`, link: "/account", tone: "info" });
      });
      return { ok: true, value: b };
    },

    payBooking(id: string, kind: "DEPOSIT" | "BALANCE" | "FULL", method: "Card" | "Bank transfer"): Result<number> {
      const b = db.bookings.find((x) => x.id === id);
      if (!b) return { ok: false, error: "Booking not found." };
      const amount = kind === "DEPOSIT" ? b.depositDue : b.total - b.amountPaid;
      if (amount <= 0) return { ok: false, error: "Nothing left to pay." };
      mutate((d) => {
        const x = d.bookings.find((y) => y.id === id)!;
        const tour = d.tours.find((t) => t.id === x.tourId)!;
        addTx(d, x, kind, amount, method, method === "Card");
        if (method === "Bank transfer") {
          x.paymentStatus = "VERIFICATION_PENDING";
          pushHistory(x, `Bank transfer of ${money(amount)} submitted for verification`);
          notify(d, { audience: "STAFF", title: "Bank transfer to verify", body: `${x.ref} · ${money(amount)} · ${tour.title}`, link: `/admin/bookings?open=${x.id}`, tone: "warning" });
        } else {
          x.amountPaid += amount;
          x.paymentStatus = x.amountPaid >= x.total ? "PAID" : "PARTIALLY_PAID";
          if (x.status === "AWAITING_PAYMENT") x.status = "CONFIRMED";
          pushHistory(x, `${kind === "BALANCE" ? "Balance" : kind === "FULL" ? "Full payment" : "Deposit"} of ${money(amount)} paid by card${x.status === "CONFIRMED" ? " — booking confirmed" : ""}`);
          notify(d, { audience: "STAFF", title: "Payment received", body: `${x.ref} · ${money(amount)} by card`, link: `/admin/bookings?open=${x.id}`, tone: "success" });
        }
      });
      return { ok: true, value: amount };
    },

    requestCancellation(id: string, reason: string) {
      mutate((d) => {
        const x = d.bookings.find((y) => y.id === id)!;
        x.statusBeforeCancelRequest = x.status;
        x.cancelReason = reason;
        if (x.status === "PENDING_APPROVAL" || (x.status === "AWAITING_PAYMENT" && x.amountPaid === 0 && x.paymentStatus !== "VERIFICATION_PENDING")) {
          // Nothing paid yet — cancel immediately, no refund needed.
          x.status = "CANCELLED";
          pushHistory(x, "Cancelled by customer (no payment taken)", reason);
          notify(d, { audience: "STAFF", title: "Booking withdrawn", body: `${x.ref} was cancelled before payment.`, link: `/admin/bookings?open=${x.id}`, tone: "info" });
        } else {
          x.status = "CANCELLATION_REQUESTED";
          pushHistory(x, "Cancellation requested", reason);
          notify(d, { audience: "STAFF", title: "Cancellation requested", body: `${x.ref} · ${reason}`, link: `/admin/bookings?open=${x.id}`, tone: "warning" });
        }
      });
    },

    // ───────── Back-office workflow ─────────
    approveBooking(id: string): Result {
      const b = db.bookings.find((x) => x.id === id)!;
      const dep = depOf(b.departureId);
      const others = seatsTaken(dep, db.bookings.filter((x) => x.id !== id));
      if (others + b.travellers.length > dep.capacity) return { ok: false, error: `Not enough seats: ${dep.capacity - others} left.` };
      mutate((d) => {
        const x = d.bookings.find((y) => y.id === id)!;
        x.status = "AWAITING_PAYMENT";
        x.paymentDeadline = addDays(new Date(nowISO()), PAYMENT_WINDOW_DAYS).toISOString();
        pushHistory(x, x.depositDue >= x.total ? "Booking approved — full payment requested" : "Booking approved — deposit requested");
        notify(d, { audience: x.customerId, title: "Your booking was approved 🎉", body: `Pay ${money(x.depositDue)} within ${PAYMENT_WINDOW_DAYS} days to secure your seats.`, link: "/account", tone: "success" });
      });
      return { ok: true };
    },
    rejectBooking(id: string, reason: string) {
      mutate((d) => {
        const x = d.bookings.find((y) => y.id === id)!;
        x.status = "REJECTED";
        x.rejectionReason = reason;
        pushHistory(x, "Booking rejected", reason);
        notify(d, { audience: x.customerId, title: "Booking update", body: `We couldn't confirm ${x.ref}: ${reason}`, link: "/account", tone: "danger" });
      });
    },
    verifyPayment(id: string, accept: boolean) {
      mutate((d) => {
        const x = d.bookings.find((y) => y.id === id)!;
        const tx = d.transactions.find((t) => t.bookingId === id && !t.verified && t.type !== "REFUND");
        if (!tx) return;
        if (accept) {
          tx.verified = true;
          x.amountPaid += tx.amount;
          x.paymentStatus = x.amountPaid >= x.total ? "PAID" : "PARTIALLY_PAID";
          if (x.status === "AWAITING_PAYMENT") x.status = "CONFIRMED";
          pushHistory(x, `Bank transfer of ${money(tx.amount)} verified${x.status === "CONFIRMED" ? " — booking confirmed" : ""}`);
          notify(d, { audience: x.customerId, title: "Payment verified", body: `We've received ${money(tx.amount)} for ${x.ref}. You're all set!`, link: "/account", tone: "success" });
        } else {
          d.transactions = d.transactions.filter((t) => t.id !== tx.id);
          x.paymentStatus = x.amountPaid > 0 ? "PARTIALLY_PAID" : "FAILED";
          pushHistory(x, `Bank transfer of ${money(tx.amount)} could not be matched`, "Customer asked to resubmit payment");
          notify(d, { audience: x.customerId, title: "Payment not received", body: `We couldn't match your transfer for ${x.ref}. Please try again or pay by card.`, link: "/account", tone: "danger" });
        }
      });
    },
    decideCancellation(id: string, approve: boolean): Result<number> {
      const b = db.bookings.find((x) => x.id === id)!;
      const dep = depOf(b.departureId);
      const pol = refundPolicy(daysUntil(dep.startDate));
      const refund = Math.round(b.amountPaid * pol.rate);
      mutate((d) => {
        const x = d.bookings.find((y) => y.id === id)!;
        if (approve) {
          if (refund > 0) addTx(d, x, "REFUND", refund, "Refund to card", true);
          x.amountRefunded = refund;
          x.status = "CANCELLED";
          if (refund > 0) x.paymentStatus = refund >= x.amountPaid ? "REFUNDED" : "PARTIALLY_REFUNDED";
          pushHistory(x, `Cancellation approved — ${pol.short} (${money(refund)})`);
          notify(d, { audience: x.customerId, title: "Cancellation confirmed", body: refund ? `${money(refund)} will be refunded to your card within 5–10 days.` : "Per our policy this cancellation is non-refundable.", link: "/account", tone: "info" });
        } else {
          x.status = x.statusBeforeCancelRequest ?? "CONFIRMED";
          pushHistory(x, "Cancellation request declined — booking reinstated");
          notify(d, { audience: x.customerId, title: "Cancellation declined", body: `${x.ref} remains active. Contact us if you have questions.`, link: "/account", tone: "warning" });
        }
      });
      return { ok: true, value: refund };
    },
    completeBooking(id: string) {
      mutate((d) => {
        const x = d.bookings.find((y) => y.id === id)!;
        x.status = "COMPLETED";
        pushHistory(x, "Marked as completed");
      });
    },

    // ───────── Departures ─────────
    setDepartureStatus(id: string, status: DepartureStatus): Result<string> {
      const dep = depOf(id);
      const affected = db.bookings.filter((b) => b.departureId === id && SEAT_HOLDING.includes(b.status));
      let summary = "";
      mutate((d) => {
        const x = d.departures.find((y) => y.id === id)!;
        x.status = status;
        const tour = d.tours.find((t) => t.id === x.tourId)!;
        if (status === "CANCELLED") {
          let refunded = 0;
          for (const a of affected) {
            const b = d.bookings.find((y) => y.id === a.id)!;
            if (b.amountPaid > 0) { addTx(d, b, "REFUND", b.amountPaid, "Refund to card", true); refunded += b.amountPaid; b.amountRefunded = b.amountPaid; b.paymentStatus = "REFUNDED"; }
            b.status = "CANCELLED";
            pushHistory(b, "Departure cancelled by operator — full refund issued");
            notify(d, { audience: b.customerId, title: "Departure cancelled", body: `We're sorry — the ${tour.title} departure was cancelled. ${b.amountPaid ? money(b.amountPaid) + " is being refunded in full." : ""}`, link: "/account", tone: "danger" });
          }
          summary = `${affected.length} booking(s) cancelled, ${money(refunded)} refunded`;
        } else if (status === "COMPLETED") {
          let n = 0;
          for (const a of affected) {
            const b = d.bookings.find((y) => y.id === a.id)!;
            if (b.status === "CONFIRMED") { b.status = "COMPLETED"; pushHistory(b, "Trip completed"); n++; }
          }
          summary = `${n} booking(s) marked completed`;
        } else if (status === "CONFIRMED") {
          for (const a of affected.filter((b) => b.status === "CONFIRMED")) notify(d, { audience: a.customerId, title: "Departure guaranteed ✓", body: `${tour.title} on ${x.startDate} is now guaranteed to run.`, link: "/account", tone: "success" });
          summary = "Travellers notified that the departure is guaranteed";
        }
      });
      void dep;
      return { ok: true, value: summary };
    },
    createDeparture(input: Omit<Departure, "id" | "status">) {
      mutate((d) => { d.departures.push({ ...input, id: uid("d"), status: "SCHEDULED" }); });
    },

    // ───────── Tours ─────────
    saveTour(t: Tour) {
      mutate((d) => {
        const i = d.tours.findIndex((x) => x.id === t.id);
        if (i >= 0) d.tours[i] = t; else d.tours.unshift(t);
      });
    },
    deleteTour(id: string): Result {
      const active = db.bookings.some((b) => b.tourId === id && SEAT_HOLDING.includes(b.status));
      if (active) return { ok: false, error: "This tour has active bookings. Archive it instead so existing travellers aren't affected." };
      mutate((d) => {
        d.tours = d.tours.filter((t) => t.id !== id);
        d.departures = d.departures.filter((x) => x.tourId !== id);
      });
      return { ok: true };
    },

    // ───────── Notifications ─────────
    markRead(id: string) { mutate((d) => { const n = d.notifications.find((x) => x.id === id); if (n) n.read = true; }); },
    markAllRead(audience: string) { mutate((d) => d.notifications.forEach((n) => { if (n.audience === audience) n.read = true; })); },

    resetDemo() {
      const seed = buildSeed();
      const keep = seed.users.some((u) => u.id === db.sessionUserId) ? db.sessionUserId : null;
      const fresh: DB = { ...seed, sessionUserId: keep, wishlist: { "u-sofia": ["t5", "t9"] } };
      setDb(fresh);
    },
  };

  const audience = user ? (user.type === "CUSTOMER" ? user.id : "STAFF") : null;
  const myNotifications = audience ? db.notifications.filter((n) => n.audience === audience) : [];

  return { db, user, actions, myNotifications, audience, tourOf, depOf, today: TODAY };
}

type Store = ReturnType<typeof useStoreImpl>;
const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const store = useStoreImpl();
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore outside provider");
  return s;
}

/** Derived lookups that many screens need. */
export function useLookups() {
  const { db } = useStore();
  return useMemo(() => {
    const tours = new Map(db.tours.map((t) => [t.id, t]));
    const deps = new Map(db.departures.map((d) => [d.id, d]));
    const users = new Map(db.users.map((u) => [u.id, u]));
    return { tours, deps, users };
  }, [db.tours, db.departures, db.users]);
}
