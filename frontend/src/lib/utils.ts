import { differenceInCalendarDays, format, parseISO } from "date-fns";
import type { Booking, BookingStatus, Departure, DepartureStatus, PaymentStatus, UserType } from "./types";

/** The prototype's "now" — kept fixed so seeded data always tells the same story. */
export const TODAY = new Date(2026, 10, 9, 10, 30); // 9 Nov 2026
export const nowISO = () => {
  // Advance the fixed clock by real elapsed seconds so new actions sort after seed data.
  const elapsed = Date.now() - BOOT;
  return new Date(TODAY.getTime() + elapsed).toISOString();
};
const BOOT = Date.now();

export const cn = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export const money = (n: number, opts: { cents?: boolean } = {}) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: opts.cents ? 2 : 0,
    minimumFractionDigits: opts.cents ? 2 : 0,
  }).format(n);

export const compactMoney = (n: number) =>
  "$" + new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n);

export const d = (iso: string) => parseISO(iso);
export const fmtDate = (iso: string, f = "d MMM yyyy") => format(parseISO(iso), f);
export const fmtRange = (a: string, b: string) => {
  const s = parseISO(a), e = parseISO(b);
  return s.getFullYear() === e.getFullYear()
    ? `${format(s, "d MMM")} – ${format(e, "d MMM yyyy")}`
    : `${format(s, "d MMM yyyy")} – ${format(e, "d MMM yyyy")}`;
};
export const daysUntil = (iso: string) => differenceInCalendarDays(parseISO(iso), TODAY);
export const relTime = (iso: string) => {
  const mins = Math.round((Date.now() - BOOT + TODAY.getTime() - parseISO(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h}h ago`;
  const days = Math.round(h / 24);
  if (days < 30) return `${days}d ago`;
  return fmtDate(iso, "d MMM");
};

export const initials = (name: string) =>
  name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();

/** Seeded PRNG so demo data is identical on every reset. */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ───────────────────────── Business rules ─────────────────────────
export const DEPOSIT_RATE = 0.25;
export const PAYMENT_WINDOW_DAYS = 7;
export const BALANCE_DUE_DAYS = 45; // balance due 45 days before departure

/** Statuses that hold seats on a departure. */
export const SEAT_HOLDING: BookingStatus[] = ["PENDING_APPROVAL", "AWAITING_PAYMENT", "CONFIRMED", "CANCELLATION_REQUESTED"];

export const seatsTaken = (dep: Departure, bookings: Booking[]) =>
  bookings
    .filter((b) => b.departureId === dep.id && SEAT_HOLDING.includes(b.status))
    .reduce((s, b) => s + b.travellers.length, 0);

export const seatsConfirmed = (dep: Departure, bookings: Booking[]) =>
  bookings
    .filter((b) => b.departureId === dep.id && (b.status === "CONFIRMED" || b.status === "COMPLETED" || b.status === "CANCELLATION_REQUESTED"))
    .reduce((s, b) => s + b.travellers.length, 0);

/** Inside the balance window there is no deposit stage: the full amount is due up front. */
export function priceBooking(pricePerPerson: number, travellers: number, singleRooms: number, singleSupplement: number, daysOut = Infinity) {
  const subtotal = pricePerPerson * travellers;
  const supplements = singleRooms * singleSupplement;
  const total = subtotal + supplements;
  const fullDue = daysOut <= BALANCE_DUE_DAYS;
  const deposit = fullDue ? total : Math.round(total * DEPOSIT_RATE);
  return { subtotal, supplements, total, deposit, fullDue };
}

export const seatsLeft = (n: number) => `${n} seat${n === 1 ? "" : "s"} left`;

/** Tiered cancellation policy based on days before departure. */
export function refundPolicy(daysBefore: number) {
  if (daysBefore >= 60) return { rate: 0.9, label: "60+ days before departure", short: "90% refund" };
  if (daysBefore >= 30) return { rate: 0.5, label: "30–59 days before departure", short: "50% refund" };
  return { rate: 0, label: "Under 30 days before departure", short: "Non-refundable" };
}

export const balanceDueDate = (startISO: string) => {
  const dt = parseISO(startISO);
  dt.setDate(dt.getDate() - BALANCE_DUE_DAYS);
  return dt.toISOString();
};

// ───────────────────────── Status presentation ─────────────────────────
type Tone = "amber" | "sky" | "emerald" | "rose" | "violet" | "slate" | "ink";
export const toneClasses: Record<Tone, string> = {
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  sky: "bg-sky-50 text-sky-800 ring-sky-200",
  emerald: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  rose: "bg-rose-50 text-rose-800 ring-rose-200",
  violet: "bg-violet-50 text-violet-800 ring-violet-200",
  slate: "bg-slate-100 text-slate-700 ring-slate-200",
  ink: "bg-ink-900 text-white ring-ink-900",
};

export const bookingStatusMeta: Record<BookingStatus, { label: string; tone: Tone; hint: string }> = {
  PENDING_APPROVAL: { label: "Pending approval", tone: "amber", hint: "Our team is confirming availability with local partners." },
  AWAITING_PAYMENT: { label: "Awaiting payment", tone: "sky", hint: "Approved — pay the deposit to secure your seats." },
  CONFIRMED: { label: "Confirmed", tone: "emerald", hint: "Your seats are secured. Get ready to go!" },
  REJECTED: { label: "Rejected", tone: "rose", hint: "We couldn't accommodate this request." },
  CANCELLATION_REQUESTED: { label: "Cancellation requested", tone: "violet", hint: "We're reviewing your cancellation request." },
  CANCELLED: { label: "Cancelled", tone: "slate", hint: "This booking has been cancelled." },
  COMPLETED: { label: "Completed", tone: "ink", hint: "Trip completed — we hope it was unforgettable." },
};

export const paymentStatusMeta: Record<PaymentStatus, { label: string; tone: Tone }> = {
  UNPAID: { label: "Unpaid", tone: "slate" },
  PARTIALLY_PAID: { label: "Deposit paid", tone: "sky" },
  PAID: { label: "Paid in full", tone: "emerald" },
  VERIFICATION_PENDING: { label: "Verifying transfer", tone: "amber" },
  FAILED: { label: "Failed", tone: "rose" },
  REFUNDED: { label: "Refunded", tone: "violet" },
  PARTIALLY_REFUNDED: { label: "Partly refunded", tone: "violet" },
};

export const departureStatusMeta: Record<DepartureStatus, { label: string; tone: Tone }> = {
  SCHEDULED: { label: "Scheduled", tone: "sky" },
  CONFIRMED: { label: "Guaranteed", tone: "emerald" },
  DEPARTED: { label: "On tour", tone: "amber" },
  COMPLETED: { label: "Completed", tone: "ink" },
  CANCELLED: { label: "Cancelled", tone: "rose" },
};

// ───────────────────────── Permissions ─────────────────────────
export type Permission =
  | "booking.approve"
  | "payment.verify"
  | "booking.complete"
  | "cancellation.decide"
  | "departure.status"
  | "departure.cancel"
  | "departure.create"
  | "tour.edit"
  | "tour.delete"
  | "customer.view";

const matrix: Record<UserType, Permission[]> = {
  ADMIN: ["booking.approve", "payment.verify", "booking.complete", "cancellation.decide", "departure.status", "departure.cancel", "departure.create", "tour.edit", "tour.delete", "customer.view"],
  STAFF: ["booking.approve", "payment.verify", "booking.complete", "departure.status", "customer.view"],
  CUSTOMER: [],
};
export const can = (role: UserType | undefined, p: Permission) => !!role && matrix[role].includes(p);

export function downloadCSV(filename: string, rows: (string | number)[][]) {
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
