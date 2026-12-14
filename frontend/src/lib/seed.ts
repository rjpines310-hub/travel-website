import { addDays, formatISO } from "date-fns";
import { TOURS } from "./tours";
import type { Booking, BookingStatus, Departure, Notification, Transaction, Tour, User } from "./types";
import { BALANCE_DUE_DAYS, DEPOSIT_RATE, PAYMENT_WINDOW_DAYS, TODAY, priceBooking, refundPolicy, rng } from "./utils";

const iso = (dt: Date) => formatISO(dt);
const dateOnly = (dt: Date) => formatISO(dt, { representation: "date" });

const FIRST = ["Olivia", "Liam", "Amara", "Noah", "Mei", "Lucas", "Isabella", "Ethan", "Aiko", "Mateo", "Chloe", "James", "Zara", "Leo", "Nadia", "Oscar", "Freya", "Ravi", "Elena", "Kai", "Grace", "Tomás", "Ingrid", "Samuel", "Yuki", "Ava", "Felix", "Leila", "Henry", "Sana", "Jonas", "Maya", "Diego", "Clara", "Arjun", "Ruby", "Hugo", "Emma", "Kenji", "Nora"];
const LAST = ["Chen", "Okafor", "Müller", "Rossi", "Haddad", "Nakamura", "Silva", "Andersson", "Kowalski", "O'Brien", "Dubois", "Patel", "Kim", "Novak", "García", "Johansson", "Mensah", "Fischer", "Tanaka", "Hughes", "Moreau", "Santos", "Larsen", "Ibrahim", "Walsh", "Reyes", "Becker", "Costa", "Yilmaz", "Brennan"];
const COUNTRIES = ["United Kingdom", "United States", "Canada", "Australia", "Germany", "Netherlands", "Singapore", "Sweden", "Ireland", "New Zealand", "France", "Japan"];
const GUIDES = ["Camila Reyes", "Haruto Sato", "Giulia Bianchi", "Baraka Mwangi", "Sigrún Jónsdóttir", "Youssef Amrani", "Inti Quispe", "Wayan Putra", "Marco Ferri", "Erik Solberg", "Linh Tran", "Astrid Nilsen"];

export const DEMO_PASSWORD = "demo1234";

export interface Seed {
  tours: Tour[];
  departures: Departure[];
  bookings: Booking[];
  transactions: Transaction[];
  users: User[];
  notifications: Notification[];
}

export function buildSeed(): Seed {
  const r = rng(20261109);
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const between = (a: number, b: number) => Math.round(a + r() * (b - a));

  // ── Users ──
  const users: User[] = [
    { id: "u-admin", name: "Alex Morgan", email: "admin@altura.travel", password: DEMO_PASSWORD, type: "ADMIN", joinedAt: "2023-03-01T09:00:00Z" },
    { id: "u-staff", name: "Jordan Lee", email: "staff@altura.travel", password: DEMO_PASSWORD, type: "STAFF", joinedAt: "2024-06-12T09:00:00Z" },
    { id: "u-sofia", name: "Sofia Martinez", email: "sofia@example.com", password: DEMO_PASSWORD, type: "CUSTOMER", phone: "+44 7700 900123", country: "United Kingdom", joinedAt: "2025-02-14T12:00:00Z" },
  ];
  const usedNames = new Set<string>(["Sofia Martinez"]);
  for (let i = 0; i < 70; i++) {
    let name = "";
    do name = `${pick(FIRST)} ${pick(LAST)}`; while (usedNames.has(name));
    usedNames.add(name);
    const slug = name.toLowerCase().normalize("NFD").replace(/[̀-ͯ']/g, "").replace(" ", ".");
    users.push({
      id: `u-c${i}`, name, email: `${slug}@${pick(["gmail.com", "outlook.com", "icloud.com", "proton.me"])}`, password: DEMO_PASSWORD,
      type: "CUSTOMER", phone: `+${between(1, 65)} ${between(200, 999)} ${between(100, 999)} ${between(1000, 9999)}`, country: pick(COUNTRIES),
      joinedAt: iso(addDays(TODAY, -between(30, 900))),
    });
  }
  const customers = users.filter((u) => u.type === "CUSTOMER" && u.id !== "u-sofia");

  // ── Departures ──
  const departures: Departure[] = [];
  const offsets = [-250, -165, -80, -3, 34, 82, 140, 215, 300]; // days from today
  TOURS.forEach((t, ti) => {
    const chosen = offsets.filter((_, oi) => (oi + ti) % 3 !== 0 || oi === 3 && ti % 4 === 0 || oi >= 4);
    chosen.forEach((off, k) => {
      const start = addDays(TODAY, off + between(-12, 12) + (ti % 5) * 3);
      const end = addDays(start, t.durationDays - 1);
      const seasonal = 1 + (r() > 0.6 ? 0.08 : r() > 0.5 ? -0.05 : 0);
      departures.push({
        id: `d-${t.id}-${k}`, tourId: t.id, startDate: dateOnly(start), endDate: dateOnly(end), capacity: t.maxGroup,
        price: Math.round((t.basePrice * seasonal) / 10) * 10, status: "SCHEDULED", guide: GUIDES[ti],
      });
    });
  });

  // ── Bookings & transactions ──
  const bookings: Booking[] = [];
  const transactions: Transaction[] = [];
  let seq = 1040;
  let txSeq = 88120;

  const addTx = (b: Booking, type: Transaction["type"], amount: number, at: Date, method: Transaction["method"], verified = true) => {
    transactions.push({ id: `tx-${txSeq}`, bookingId: b.id, type, amount, method, verified, reference: `ALT-${txSeq++}`, createdAt: iso(at) });
  };

  const makeBooking = (dep: Departure, tour: Tour, customer: User, status: BookingStatus, createdAt: Date, pax: number): Booking => {
    const singles = pax === 1 && r() > 0.4 ? 1 : 0;
    const daysOut = Math.round((new Date(dep.startDate).getTime() - createdAt.getTime()) / 86400000);
    const p = priceBooking(dep.price, pax, singles, tour.singleSupplement, daysOut);
    const travellers = [{ firstName: customer.name.split(" ")[0], lastName: customer.name.split(" ").slice(1).join(" "), email: customer.email }];
    for (let i = 1; i < pax; i++) travellers.push({ firstName: pick(FIRST), lastName: travellers[0].lastName, email: "" });
    const ref = `ALT-${String(seq++).padStart(5, "0")}`;
    return {
      id: ref.toLowerCase(), ref, tourId: tour.id, departureId: dep.id, customerId: customer.id, travellers, singleRooms: singles,
      phone: customer.phone ?? "", subtotal: p.subtotal, total: p.total, depositDue: p.deposit, amountPaid: 0, amountRefunded: 0,
      status, paymentStatus: "UNPAID", createdAt: iso(createdAt),
      history: [{ at: iso(createdAt), by: customer.name, action: "Booking request submitted" }],
    };
  };

  /** Walk a booking through its lifecycle up to `target`, writing history + ledger as it goes. */
  const advance = (b: Booking, dep: Departure, target: BookingStatus, opts: { bank?: boolean; fullUpfront?: boolean; pendingVerification?: boolean } = {}) => {
    const created = new Date(b.createdAt);
    const approvedAt = addDays(created, 1);
    if (target === "PENDING_APPROVAL") return;
    if (target === "REJECTED") {
      b.status = "REJECTED";
      b.rejectionReason = "Departure fully committed with our lodge partners — we've suggested alternative dates.";
      b.history.push({ at: iso(approvedAt), by: "Jordan Lee", action: "Booking rejected", note: b.rejectionReason });
      return;
    }
    b.history.push({ at: iso(approvedAt), by: "Jordan Lee", action: "Booking approved — deposit requested" });
    b.paymentDeadline = iso(addDays(approvedAt, PAYMENT_WINDOW_DAYS));
    if (target === "AWAITING_PAYMENT") { b.status = "AWAITING_PAYMENT"; return; }

    const paidAt = addDays(approvedAt, between(0, 4));
    const method = opts.bank ? "Bank transfer" : "Card";
    const start = new Date(dep.startDate);
    const balanceAt = addDays(start, -BALANCE_DUE_DAYS - between(0, 10));
    const full = opts.fullUpfront || b.depositDue >= b.total;
    if (opts.pendingVerification) {
      const amt = full ? b.total : b.depositDue;
      addTx(b, full ? "FULL" : "DEPOSIT", amt, paidAt, "Bank transfer", false);
      b.status = "AWAITING_PAYMENT"; b.paymentStatus = "VERIFICATION_PENDING";
      b.history.push({ at: iso(paidAt), by: "Customer", action: `Bank transfer of $${amt.toLocaleString()} submitted for verification` });
      return;
    }
    if (full) {
      addTx(b, "FULL", b.total, paidAt, method); b.amountPaid = b.total; b.paymentStatus = "PAID";
      b.history.push({ at: iso(paidAt), by: "System", action: "Paid in full — booking confirmed" });
    } else {
      addTx(b, "DEPOSIT", b.depositDue, paidAt, method); b.amountPaid = b.depositDue; b.paymentStatus = "PARTIALLY_PAID";
      b.history.push({ at: iso(paidAt), by: "System", action: "Deposit received — booking confirmed" });
      if (balanceAt <= TODAY) {
        const later = addDays(paidAt, 1);
        const at = balanceAt > paidAt ? balanceAt : later > TODAY ? TODAY : later;
        addTx(b, "BALANCE", b.total - b.depositDue, at, method); b.amountPaid = b.total; b.paymentStatus = "PAID";
        b.history.push({ at: iso(at), by: "System", action: "Balance received — paid in full" });
      }
    }
    b.status = "CONFIRMED";
    if (target === "CONFIRMED") return;
    if (target === "COMPLETED") {
      if (b.paymentStatus !== "PAID") {
        addTx(b, "BALANCE", b.total - b.amountPaid, addDays(start, -50), method); b.amountPaid = b.total; b.paymentStatus = "PAID";
      }
      b.status = "COMPLETED";
      b.history.push({ at: iso(addDays(new Date(dep.endDate), 1)), by: "System", action: "Trip completed" });
      return;
    }
    const reqAt = addDays(paidAt, between(5, 40));
    const safeReq = reqAt > TODAY ? addDays(TODAY, -between(1, 3)) : reqAt;
    b.cancelReason = pick(["Family emergency", "Change in work commitments", "Medical reasons", "Visa not approved in time"]);
    b.history.push({ at: iso(safeReq), by: "Customer", action: "Cancellation requested", note: b.cancelReason });
    if (target === "CANCELLATION_REQUESTED") { b.statusBeforeCancelRequest = "CONFIRMED"; b.status = "CANCELLATION_REQUESTED"; return; }
    // CANCELLED
    const daysBefore = Math.round((start.getTime() - safeReq.getTime()) / 86400000);
    const pol = refundPolicy(daysBefore);
    const refund = Math.round(b.amountPaid * pol.rate);
    const decidedAt = addDays(safeReq, 1);
    if (refund > 0) addTx(b, "REFUND", refund, decidedAt, "Refund to card");
    b.amountRefunded = refund;
    b.paymentStatus = refund === 0 ? b.paymentStatus : refund >= b.amountPaid ? "REFUNDED" : "PARTIALLY_REFUNDED";
    b.status = "CANCELLED";
    b.history.push({ at: iso(decidedAt), by: "Alex Morgan", action: `Cancellation approved — ${pol.short} ($${refund.toLocaleString()})` });
  };

  for (const dep of departures) {
    const tour = TOURS.find((t) => t.id === dep.tourId)!;
    const start = new Date(dep.startDate);
    const end = new Date(dep.endDate);
    const past = end < TODAY;
    const live = start <= TODAY && end >= TODAY;
    const daysOut = (start.getTime() - TODAY.getTime()) / 86400000;
    const loadTarget = past || live ? 0.7 + r() * 0.3 : daysOut < 120 ? 0.45 + r() * 0.5 : 0.15 + r() * 0.45;
    let seats = 0;
    let guard = 0;
    while (seats < dep.capacity * loadTarget && guard++ < 20) {
      const pax = Math.min(dep.capacity - seats, r() < 0.28 ? 1 : r() < 0.75 ? 2 : r() < 0.5 ? 3 : 4);
      if (pax <= 0) break;
      const cust = pick(customers);
      // Departures leaving within three weeks are settled: no open requests that close.
      const roll = !past && !live && daysOut < 21 ? 0.5 : r();
      let status: BookingStatus;
      let created: Date;
      const opts: { bank?: boolean; fullUpfront?: boolean; pendingVerification?: boolean } = { bank: r() < 0.22, fullUpfront: r() < 0.3 };
      if (past || live) {
        created = addDays(start, -between(60, 220));
        status = roll < 0.07 ? "CANCELLED" : roll < 0.1 ? "REJECTED" : live ? "CONFIRMED" : "COMPLETED";
      } else {
        const latest = Math.min(daysOut - 5, 200);
        if (roll < 0.03) { status = "PENDING_APPROVAL"; created = addDays(TODAY, -between(0, 2)); created.setHours(between(7, 20), between(0, 59)); }
        else if (roll < 0.07) { status = "AWAITING_PAYMENT"; created = addDays(TODAY, -between(2, 5)); }
        else if (roll < 0.09) { status = "CONFIRMED"; opts.pendingVerification = true; created = addDays(TODAY, -between(3, 6)); }
        else if (roll < 0.11) { status = "CANCELLATION_REQUESTED"; created = addDays(TODAY, -between(20, Math.max(25, latest))); }
        else if (roll < 0.16) { status = "CANCELLED"; created = addDays(TODAY, -between(20, Math.max(25, latest))); }
        else if (roll < 0.18) { status = "REJECTED"; created = addDays(TODAY, -between(5, 40)); }
        else { status = "CONFIRMED"; created = addDays(TODAY, -between(8, Math.max(10, latest))); }
      }
      if (created > TODAY) created = addDays(TODAY, -1);
      const b = makeBooking(dep, tour, cust, status === "CANCELLED" || status === "CANCELLATION_REQUESTED" ? "CONFIRMED" : status, created, pax);
      advance(b, dep, status, opts);
      bookings.push(b);
      if (["PENDING_APPROVAL", "AWAITING_PAYMENT", "CONFIRMED", "CANCELLATION_REQUESTED", "COMPLETED"].includes(b.status)) seats += pax;
    }
  }

  // ── Sofia's curated bookings: one of every interesting state for the customer demo ──
  const sofia = users.find((u) => u.id === "u-sofia")!;
  const futureDep = (tourId: string, minDays: number) =>
    departures.filter((x) => x.tourId === tourId && (new Date(x.startDate).getTime() - TODAY.getTime()) / 86400000 > minDays)[0];
  const pastDep = (tourId: string) => departures.filter((x) => x.tourId === tourId && new Date(x.endDate) < TODAY).slice(-1)[0];

  const s1dep = pastDep("t3");
  if (s1dep) { const b = makeBooking(s1dep, TOURS[2], sofia, "CONFIRMED", addDays(new Date(s1dep.startDate), -150), 2); advance(b, s1dep, "COMPLETED"); bookings.push(b); }
  const s2dep = futureDep("t1", 60);
  if (s2dep) { const b = makeBooking(s2dep, TOURS[0], sofia, "CONFIRMED", addDays(TODAY, -38), 2); advance(b, s2dep, "CONFIRMED"); bookings.push(b); }
  const s3dep = futureDep("t2", 100);
  if (s3dep) { const b = makeBooking(s3dep, TOURS[1], sofia, "AWAITING_PAYMENT", addDays(TODAY, -2), 2); advance(b, s3dep, "AWAITING_PAYMENT"); bookings.push(b); }
  const s4dep = futureDep("t4", 150);
  if (s4dep) { const b = makeBooking(s4dep, TOURS[3], sofia, "PENDING_APPROVAL", addDays(TODAY, 0), 1); advance(b, s4dep, "PENDING_APPROVAL"); bookings.push(b); }

  // ── Departure statuses derived from load & dates ──
  for (const dep of departures) {
    const tour = TOURS.find((t) => t.id === dep.tourId)!;
    const start = new Date(dep.startDate), end = new Date(dep.endDate);
    const confirmed = bookings.filter((b) => b.departureId === dep.id && ["CONFIRMED", "COMPLETED", "CANCELLATION_REQUESTED"].includes(b.status)).reduce((s, b) => s + b.travellers.length, 0);
    dep.status = end < TODAY ? "COMPLETED" : start <= TODAY ? "DEPARTED" : confirmed >= tour.minToGuarantee ? "CONFIRMED" : "SCHEDULED";
  }

  bookings.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  transactions.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const notifications: Notification[] = [];
  const pend = bookings.filter((b) => b.status === "PENDING_APPROVAL").slice(0, 3);
  pend.forEach((b, i) => notifications.push({ id: `n-s${i}`, audience: "STAFF", title: "New booking request", body: `${b.ref} · ${TOURS.find((t) => t.id === b.tourId)!.title}`, at: b.createdAt, read: false, link: `/admin/bookings?open=${b.id}`, tone: "info" }));
  const ver = bookings.find((b) => b.paymentStatus === "VERIFICATION_PENDING");
  if (ver) notifications.push({ id: "n-v", audience: "STAFF", title: "Bank transfer to verify", body: `${ver.ref} · $${(ver.total * DEPOSIT_RATE).toLocaleString(undefined, { maximumFractionDigits: 0 })}+`, at: iso(addDays(TODAY, -1)), read: false, link: `/admin/bookings?open=${ver.id}`, tone: "warning" });
  const s3 = bookings.find((b) => b.customerId === "u-sofia" && b.status === "AWAITING_PAYMENT");
  if (s3) notifications.push({ id: "n-c1", audience: "u-sofia", title: "Your booking was approved", body: `Pay the ${"$" + s3.depositDue.toLocaleString()} deposit to secure your seats on Kyoto & the Kumano Kodo.`, at: iso(addDays(TODAY, -1)), read: false, link: "/account", tone: "success" });
  notifications.push({ id: "n-c2", audience: "u-sofia", title: "Balance reminder", body: "Your Patagonia balance is due 45 days before departure.", at: iso(addDays(TODAY, -4)), read: true, link: "/account", tone: "info" });

  return { tours: structuredClone(TOURS), departures, bookings, transactions, users, notifications };
}
