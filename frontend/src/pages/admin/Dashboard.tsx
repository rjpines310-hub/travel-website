import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { format, subMonths } from "date-fns";
import { ArrowRight, Banknote, CalendarDays, CircleAlert, Hourglass, Landmark, TrendingDown, TrendingUp, Undo2, Users } from "lucide-react";
import { Page } from "../../App";
import { PageHeader } from "../../components/Layouts";
import { BookingBadge, Counter, Tabs } from "../../components/ui";
import { useLookups, useStore } from "../../lib/store";
import { TODAY, bookingStatusMeta, cn, compactMoney, daysUntil, fmtDate, money, relTime, seatsTaken } from "../../lib/utils";
import type { BookingStatus } from "../../lib/types";

const SERIES = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100", "#e87ba4", "#008300"];
const axis = { fontSize: 11, fill: "#6f8a9c" };

function ChartTip({ active, payload, label, fmt = money }: { active?: boolean; payload?: readonly { value?: unknown; name?: unknown; payload?: { name?: string } }[]; label?: unknown; fmt?: (n: number) => string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-ink-100 bg-white px-3 py-2 text-xs shadow-[var(--shadow-lift)]">
      <p className="font-bold text-ink-900">{String(label ?? payload[0].payload?.name ?? "")}</p>
      <p className="text-ink-600">{fmt(Number(payload[0].value))}</p>
    </div>
  );
}

export default function Dashboard() {
  const { db } = useStore();
  const { tours, users } = useLookups();
  const [range, setRange] = useState<"6" | "12">("12");

  const stats = useMemo(() => {
    const net = (from: Date, to: Date) => db.transactions
      .filter((t) => t.verified && new Date(t.createdAt) >= from && new Date(t.createdAt) < to)
      .reduce((s, t) => s + (t.type === "REFUND" ? -t.amount : t.amount), 0);
    const thisStart = new Date(TODAY.getFullYear(), TODAY.getMonth() - 2, 1);
    const prevStart = new Date(TODAY.getFullYear(), TODAY.getMonth() - 5, 1);
    const cur = net(thisStart, new Date(TODAY.getTime() + 864e5 * 365));
    const prev = net(prevStart, thisStart);
    const active = db.bookings.filter((b) => b.status === "CONFIRMED");
    const outstanding = active.reduce((s, b) => s + b.total - b.amountPaid, 0);
    const upcoming = db.departures.filter((d) => daysUntil(d.startDate) > 0 && d.status !== "CANCELLED");
    const cap = upcoming.reduce((s, d) => s + d.capacity, 0);
    const taken = upcoming.reduce((s, d) => s + seatsTaken(d, db.bookings), 0);
    return { cur, delta: prev ? ((cur - prev) / prev) * 100 : 0, confirmed: active.length, outstanding, load: cap ? (taken / cap) * 100 : 0, travellers: active.reduce((s, b) => s + b.travellers.length, 0) };
  }, [db]);

  const revenue = useMemo(() => {
    const n = Number(range);
    return Array.from({ length: n }, (_, i) => {
      const m = subMonths(new Date(TODAY.getFullYear(), TODAY.getMonth(), 1), n - 1 - i);
      const key = format(m, "yyyy-MM");
      const value = db.transactions.filter((t) => t.verified && format(new Date(t.createdAt), "yyyy-MM") === key).reduce((s, t) => s + (t.type === "REFUND" ? -t.amount : t.amount), 0);
      return { name: format(m, "MMM"), value };
    });
  }, [db.transactions, range]);

  const statusData = useMemo(() => (["CONFIRMED", "COMPLETED", "PENDING_APPROVAL", "AWAITING_PAYMENT", "CANCELLATION_REQUESTED", "CANCELLED"] as BookingStatus[])
    .map((s) => ({ name: bookingStatusMeta[s].label, value: db.bookings.filter((b) => b.status === s).length })), [db.bookings]);

  const byTour = useMemo(() => {
    const m = new Map<string, number>();
    db.bookings.filter((b) => ["CONFIRMED", "COMPLETED"].includes(b.status)).forEach((b) => m.set(b.tourId, (m.get(b.tourId) ?? 0) + b.total));
    return [...m].map(([id, value]) => ({ name: tours.get(id)?.title.split(/[:&]/)[0].trim() ?? "Removed", value })).sort((a, b) => b.value - a.value).slice(0, 6);
  }, [db.bookings, tours]);

  const queue = [
    { label: "Awaiting approval", n: db.bookings.filter((b) => b.status === "PENDING_APPROVAL").length, icon: Hourglass, to: "/admin/bookings?tab=PENDING_APPROVAL" },
    { label: "Transfers to verify", n: db.bookings.filter((b) => b.paymentStatus === "VERIFICATION_PENDING").length, icon: Landmark, to: "/admin/bookings?tab=VERIFY" },
    { label: "Cancellation requests", n: db.bookings.filter((b) => b.status === "CANCELLATION_REQUESTED").length, icon: Undo2, to: "/admin/bookings?tab=CANCELLATION_REQUESTED" },
  ];

  const nextDeps = db.departures.filter((d) => daysUntil(d.startDate) > 0 && d.status !== "CANCELLED").sort((a, b) => a.startDate.localeCompare(b.startDate)).slice(0, 5);
  const recent = db.bookings.slice(0, 6);
  const total = statusData.reduce((s, x) => s + x.value, 0);

  const kpis = [
    { label: "Net revenue · last 3 mo", icon: Banknote, node: <Counter to={stats.cur} prefix="$" />, delta: stats.delta },
    { label: "Confirmed bookings", icon: CalendarDays, node: <Counter to={stats.confirmed} />, sub: `${stats.travellers} travellers` },
    { label: "Balance outstanding", icon: CircleAlert, node: <Counter to={stats.outstanding} prefix="$" />, sub: "on confirmed bookings" },
    { label: "Forward load factor", icon: Users, node: <Counter to={stats.load} suffix="%" />, sub: "seats held on future departures" },
  ];

  return (
    <Page>
      <PageHeader title="Operations overview" subtitle="Everything that needs you today, and how the season is shaping up." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k, i) => (
          <motion.div key={k.label} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }} className="card p-5">
            <p className="flex items-center gap-2 text-xs font-semibold text-ink-500"><k.icon className="h-4 w-4 text-ember-500" />{k.label}</p>
            <p className="mt-3 font-display text-4xl text-ink-900">{k.node}</p>
            {k.delta !== undefined
              ? <p className={cn("mt-1 flex items-center gap-1 text-xs font-bold", k.delta >= 0 ? "text-emerald-700" : "text-rose-700")}>{k.delta >= 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}{Math.abs(k.delta).toFixed(0)}% vs prior 3 mo</p>
              : <p className="mt-1 text-xs text-ink-400">{k.sub}</p>}
          </motion.div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        {queue.map((q) => (
          <Link key={q.label} to={q.to} className="group card flex items-center gap-4 p-4 transition hover:-translate-y-0.5 hover:border-ember-300">
            <span className={cn("grid h-11 w-11 place-items-center rounded-xl", q.n ? "bg-ember-300/25 text-ember-700" : "bg-ink-100 text-ink-400")}><q.icon className="h-5 w-5" /></span>
            <span className="flex-1"><span className="block font-display text-2xl leading-none">{q.n}</span><span className="text-xs font-semibold text-ink-500">{q.label}</span></span>
            <ArrowRight className="h-4 w-4 text-ink-300 transition group-hover:translate-x-1 group-hover:text-ember-500" />
          </Link>
        ))}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <div className="card p-5 xl:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div><p className="font-bold text-ink-900">Net cash collected</p><p className="text-xs text-ink-400">Verified payments minus refunds, per month</p></div>
            <Tabs value={range} onChange={setRange} items={[{ value: "6", label: "6 months" }, { value: "12", label: "12 months" }]} />
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenue} margin={{ left: -8, right: 8, top: 8 }}>
                <defs><linearGradient id="rev" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={SERIES[0]} stopOpacity={0.25} /><stop offset="1" stopColor={SERIES[0]} stopOpacity={0} /></linearGradient></defs>
                <CartesianGrid vertical={false} stroke="#e7edf1" />
                <XAxis dataKey="name" tick={axis} axisLine={false} tickLine={false} />
                <YAxis tick={axis} axisLine={false} tickLine={false} tickFormatter={compactMoney} width={56} />
                <Tooltip content={(p) => <ChartTip active={p.active} payload={p.payload as never} label={p.label} />} cursor={{ stroke: "#a3b5c1", strokeDasharray: "3 3" }} />
                <Area type="monotone" dataKey="value" stroke={SERIES[0]} strokeWidth={2} fill="url(#rev)" activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <p className="font-bold text-ink-900">Bookings by status</p>
          <p className="text-xs text-ink-400">{total} bookings, all time</p>
          <div className="relative mt-2 h-44">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={statusData} dataKey="value" nameKey="name" innerRadius="66%" outerRadius="100%" paddingAngle={2} stroke="#fff" strokeWidth={2}>
                  {statusData.map((_, i) => <Cell key={i} fill={SERIES[i]} />)}
                </Pie>
                <Tooltip content={(p) => <ChartTip active={p.active} payload={p.payload as never} fmt={(n) => `${n} bookings`} />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 grid place-items-center text-center"><div><p className="font-display text-3xl leading-none">{total}</p><p className="text-[11px] text-ink-400">total</p></div></div>
          </div>
          <ul className="mt-3 space-y-1.5">
            {statusData.map((s, i) => (
              <li key={s.name} className="flex items-center justify-between text-xs"><span className="flex items-center gap-2 text-ink-600"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: SERIES[i] }} />{s.name}</span><b className="text-ink-900">{s.value}</b></li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <div className="card p-5">
          <p className="font-bold text-ink-900">Top journeys</p>
          <p className="text-xs text-ink-400">Booked value, confirmed + completed</p>
          <div className="mt-3 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byTour} layout="vertical" margin={{ left: 8, right: 12 }}>
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="name" tick={axis} axisLine={false} tickLine={false} width={96} />
                <Tooltip content={(p) => <ChartTip active={p.active} payload={p.payload as never} label={p.label} />} cursor={{ fill: "#f7f2e9" }} />
                <Bar dataKey="value" fill={SERIES[0]} barSize={14} radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between"><p className="font-bold text-ink-900">Next departures</p><Link to="/admin/departures" className="text-xs font-bold text-ember-600 hover:underline">All</Link></div>
          <ul className="mt-3 space-y-3.5">
            {nextDeps.map((d) => {
              const taken = seatsTaken(d, db.bookings);
              return (
                <li key={d.id}>
                  <div className="flex justify-between gap-2 text-sm"><span className="truncate font-semibold text-ink-800">{tours.get(d.tourId)?.title}</span><span className="shrink-0 text-xs text-ink-400">{fmtDate(d.startDate, "d MMM")}</span></div>
                  <div className="mt-1 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink-100"><motion.div className="h-full rounded-full bg-lagoon-500" initial={{ width: 0 }} animate={{ width: `${(taken / d.capacity) * 100}%` }} transition={{ duration: 1 }} /></div>
                    <span className="text-[11px] font-bold text-ink-600">{taken}/{d.capacity}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between"><p className="font-bold text-ink-900">Latest bookings</p><Link to="/admin/bookings" className="text-xs font-bold text-ember-600 hover:underline">All</Link></div>
          <ul className="mt-3 space-y-3">
            {recent.map((b) => (
              <li key={b.id}>
                <Link to={`/admin/bookings?open=${b.id}`} className="flex items-center justify-between gap-2 rounded-lg hover:bg-sand-50">
                  <span className="min-w-0"><span className="block truncate text-sm font-semibold text-ink-800">{users.get(b.customerId)?.name}</span><span className="block truncate text-xs text-ink-400">{tours.get(b.tourId)?.country ?? b.ref} · {relTime(b.createdAt)}</span></span>
                  <BookingBadge s={b.status} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Page>
  );
}
