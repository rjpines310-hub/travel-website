import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowUpDown, Check, Download, Inbox, Landmark, Search, Undo2, X } from "lucide-react";
import { Page } from "../../App";
import { PageHeader } from "../../components/Layouts";
import { Avatar, BookingBadge, Drawer, EmptyState, Field, Guarded, Modal, PaymentBadge, Pagination, Tabs, useToast } from "../../components/ui";
import { useLookups, useStore } from "../../lib/store";
import type { Booking, BookingStatus } from "../../lib/types";
import { TODAY, can, cn, daysUntil, downloadCSV, fmtDate, fmtRange, money, refundPolicy, relTime, seatsTaken } from "../../lib/utils";

type TabKey = "ALL" | "VERIFY" | BookingStatus;
const PER_PAGE = 12;
type SortKey = "createdAt" | "departure" | "total";

const inTab = (b: Booking, t: TabKey) => t === "ALL" || (t === "VERIFY" ? b.paymentStatus === "VERIFICATION_PENDING" : b.status === t);

export default function AdminBookings() {
  const { db } = useStore();
  const { tours, users, deps } = useLookups();
  const [sp, setSp] = useSearchParams();
  const tab = (sp.get("tab") ?? "ALL") as TabKey;
  const openId = sp.get("open");
  const [q, setQ] = useState("");
  const [tourFilter, setTourFilter] = useState("");
  const [sort, setSort] = useState<{ k: SortKey; dir: 1 | -1 }>({ k: "createdAt", dir: -1 });
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [tab, q, tourFilter, sort]);

  const setParam = (k: string, v: string | null) => {
    const n = new URLSearchParams(sp);
    if (v) n.set(k, v); else n.delete(k);
    setSp(n, { replace: true });
  };

  const countOf = (t: TabKey) => db.bookings.filter((b) => inTab(b, t)).length;

  const rows = useMemo(() => {
    const ql = q.trim().toLowerCase();
    const list = db.bookings.filter((b) => {
      if (!inTab(b, tab)) return false;
      if (tourFilter && b.tourId !== tourFilter) return false;
      if (!ql) return true;
      const u = users.get(b.customerId);
      return [b.ref, u?.name, u?.email, tours.get(b.tourId)?.title, ...b.travellers.map((t) => `${t.firstName} ${t.lastName}`)].join(" ").toLowerCase().includes(ql);
    });
    const val = (b: Booking) => sort.k === "total" ? b.total : sort.k === "departure" ? deps.get(b.departureId)?.startDate ?? "" : b.createdAt;
    return list.sort((a, b) => { const x = val(a), y = val(b); return (x < y ? -1 : x > y ? 1 : 0) * sort.dir; });
  }, [db.bookings, tab, q, tourFilter, sort, users, tours, deps]);

  const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
  const view = rows.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const open = openId ? db.bookings.find((b) => b.id === openId) ?? null : null;

  const toggleSort = (k: SortKey) => setSort((s) => s.k === k ? { k, dir: s.dir === 1 ? -1 : 1 } : { k, dir: -1 });
  const sortHead = (k: SortKey, label: string) => (
    <th><button onClick={() => toggleSort(k)} className="inline-flex items-center gap-1 uppercase hover:text-ink-900">{label}<ArrowUpDown className={cn("h-3 w-3", sort.k === k ? "text-ember-500" : "opacity-40")} /></button></th>
  );

  const exportCsv = () => downloadCSV("altura-bookings.csv", [
    ["Reference", "Customer", "Tour", "Departure", "Travellers", "Total", "Paid", "Refunded", "Status", "Payment"],
    ...rows.map((b) => [b.ref, users.get(b.customerId)?.name ?? "", tours.get(b.tourId)?.title ?? "", deps.get(b.departureId)?.startDate ?? "", b.travellers.length, b.total, b.amountPaid, b.amountRefunded, b.status, b.paymentStatus]),
  ]);

  return (
    <Page>
      <PageHeader title="Bookings" subtitle="Approve requests, verify payments and resolve cancellations."
        actions={<button className="btn-outline btn-sm" onClick={exportCsv}><Download className="h-3.5 w-3.5" /> Export {rows.length} as CSV</button>} />

      <Tabs className="mb-4 max-w-full" value={tab} onChange={(v) => setParam("tab", v === "ALL" ? null : v)} items={[
        { value: "ALL", label: "All", count: countOf("ALL") },
        { value: "PENDING_APPROVAL", label: "To approve", count: countOf("PENDING_APPROVAL") },
        { value: "VERIFY", label: "To verify", count: countOf("VERIFY") },
        { value: "CANCELLATION_REQUESTED", label: "Cancellations", count: countOf("CANCELLATION_REQUESTED") },
        { value: "AWAITING_PAYMENT", label: "Awaiting payment", count: countOf("AWAITING_PAYMENT") },
        { value: "CONFIRMED", label: "Confirmed", count: countOf("CONFIRMED") },
        { value: "COMPLETED", label: "Completed", count: countOf("COMPLETED") },
        { value: "CANCELLED", label: "Cancelled", count: countOf("CANCELLED") },
        { value: "REJECTED", label: "Rejected", count: countOf("REJECTED") },
      ]} />

      <div className="card overflow-hidden">
        <div className="flex flex-wrap gap-3 border-b border-ink-100 p-3">
          <div className="relative min-w-56 flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search reference, customer, traveller or tour…" className="input !pl-9" aria-label="Search bookings" />
          </div>
          <select className="input !w-auto max-w-full" value={tourFilter} onChange={(e) => setTourFilter(e.target.value)} aria-label="Filter by tour">
            <option value="">All tours</option>
            {db.tours.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
          </select>
        </div>

        {view.length === 0 ? <EmptyState icon={Inbox} title="Nothing in this queue" body="No bookings match the current tab and search." /> : (
          <div className="overflow-x-auto">
            <table className="table-x min-w-[880px]">
              <thead><tr><th>Booking</th><th>Customer</th>{sortHead("departure", "Departure")}{sortHead("total", "Total")}<th>Status</th><th>Payment</th>{sortHead("createdAt", "Received")}</tr></thead>
              <tbody>
                {view.map((b) => {
                  const u = users.get(b.customerId);
                  const dep = deps.get(b.departureId);
                  return (
                    <tr key={b.id} className="cursor-pointer" onClick={() => setParam("open", b.id)}>
                      <td><span className="block font-mono text-xs font-bold text-ink-900">{b.ref}</span><span className="block max-w-56 truncate text-xs text-ink-500">{tours.get(b.tourId)?.title}</span></td>
                      <td><span className="block font-semibold text-ink-800">{u?.name}</span><span className="text-xs text-ink-400">{b.travellers.length} pax</span></td>
                      <td className="whitespace-nowrap text-ink-600">{dep ? fmtDate(dep.startDate) : "—"}</td>
                      <td className="font-semibold">{money(b.total)}</td>
                      <td><BookingBadge s={b.status} /></td>
                      <td><PaymentBadge s={b.paymentStatus} /></td>
                      <td className="whitespace-nowrap text-xs text-ink-500">{relTime(b.createdAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={page} pages={pages} onPage={setPage} total={rows.length} perPage={PER_PAGE} />
      </div>

      <Drawer open={!!open} onClose={() => setParam("open", null)}>
        {open && <BookingDetail b={open} onClose={() => setParam("open", null)} />}
      </Drawer>
    </Page>
  );
}

function BookingDetail({ b, onClose }: { b: Booking; onClose: () => void }) {
  const { db, user, actions } = useStore();
  const { tours, users, deps } = useLookups();
  const toast = useToast();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [err, setErr] = useState("");
  const tour = tours.get(b.tourId);
  const dep = deps.get(b.departureId);
  const cust = users.get(b.customerId);
  const txs = db.transactions.filter((t) => t.bookingId === b.id);
  const pendingTx = txs.find((t) => !t.verified && t.type !== "REFUND");
  const role = user?.type;
  const days = dep ? daysUntil(dep.startDate) : 0;
  const pol = refundPolicy(days);
  const refund = Math.round(b.amountPaid * pol.rate);
  const left = dep ? dep.capacity - seatsTaken(dep, db.bookings.filter((x) => x.id !== b.id)) : 0;

  const approve = () => {
    const r = actions.approveBooking(b.id);
    toast(r.ok ? { tone: "success", title: "Booking approved", body: `${cust?.name} has been asked for the ${money(b.depositDue)} deposit.` } : { tone: "error", title: "Can't approve", body: r.error });
  };
  const reject = () => {
    if (reason.trim().length < 10) { setErr("Give the traveller a helpful reason (10+ characters)"); return; }
    actions.rejectBooking(b.id, reason.trim());
    toast({ tone: "info", title: "Booking rejected", body: "The seats have been released." });
    setRejecting(false); setReason(""); setErr("");
  };

  return (
    <>
      <div className="flex items-start justify-between gap-3 border-b border-ink-100 px-6 py-5">
        <div>
          <p className="font-mono text-xs font-bold text-ink-400">{b.ref}</p>
          <h2 className="font-display text-2xl leading-tight">{tour?.title ?? "Removed tour"}</h2>
          <div className="mt-2 flex flex-wrap gap-1.5"><BookingBadge s={b.status} /><PaymentBadge s={b.paymentStatus} /></div>
        </div>
        <button onClick={onClose} className="rounded-full p-1.5 text-ink-400 hover:bg-ink-100 hover:text-ink-900" aria-label="Close"><X className="h-5 w-5" /></button>
      </div>

      <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
        {b.status === "PENDING_APPROVAL" && (
          <ActionPanel title="Approval needed" body={`${left} seat${left === 1 ? "" : "s"} available for this request of ${b.travellers.length}. Approving asks the traveller for a ${money(b.depositDue)} deposit.`}>
            <Guarded allowed={can(role, "booking.approve")}><button className="btn-success btn-sm" onClick={approve}><Check className="h-3.5 w-3.5" /> Approve</button></Guarded>
            <Guarded allowed={can(role, "booking.approve")}><button className="btn-outline btn-sm" onClick={() => setRejecting(true)}>Reject</button></Guarded>
          </ActionPanel>
        )}
        {b.paymentStatus === "VERIFICATION_PENDING" && pendingTx && (
          <ActionPanel icon={Landmark} title="Bank transfer to verify" body={`${money(pendingTx.amount)} declared against reference ${b.ref}. Confirm the funds have landed in the client account.`}>
            <Guarded allowed={can(role, "payment.verify")}><button className="btn-success btn-sm" onClick={() => { actions.verifyPayment(b.id, true); toast({ tone: "success", title: "Payment verified", body: `${money(pendingTx.amount)} applied to ${b.ref}.` }); }}><Check className="h-3.5 w-3.5" /> Funds received</button></Guarded>
            <Guarded allowed={can(role, "payment.verify")}><button className="btn-outline btn-sm" onClick={() => { actions.verifyPayment(b.id, false); toast({ tone: "warning", title: "Transfer marked unmatched", body: "The traveller has been asked to pay again." }); }}>Can't find it</button></Guarded>
          </ActionPanel>
        )}
        {b.status === "CANCELLATION_REQUESTED" && (
          <ActionPanel icon={Undo2} title="Cancellation requested" body={`Reason: ${b.cancelReason}. Departure in ${days} days: ${pol.short}. Refund due: ${money(refund)} of ${money(b.amountPaid)} paid.`}>
            <Guarded allowed={can(role, "cancellation.decide")}><button className="btn-danger btn-sm" onClick={() => { const r = actions.decideCancellation(b.id, true); if (r.ok) toast({ tone: "success", title: "Cancellation approved", body: r.value ? `${money(r.value)} refund issued.` : "Non-refundable under the cancellation policy." }); }}>Approve & refund {money(refund)}</button></Guarded>
            <Guarded allowed={can(role, "cancellation.decide")}><button className="btn-outline btn-sm" onClick={() => { actions.decideCancellation(b.id, false); toast({ tone: "info", title: "Request declined", body: "Booking reinstated." }); }}>Decline</button></Guarded>
          </ActionPanel>
        )}
        {b.status === "CONFIRMED" && dep && new Date(dep.endDate) < TODAY && (
          <ActionPanel title="Trip has ended" body="Close this booking now that the departure is over.">
            <Guarded allowed={can(role, "booking.complete")}><button className="btn-dark btn-sm" onClick={() => { actions.completeBooking(b.id); toast({ tone: "success", title: "Marked completed" }); }}>Mark completed</button></Guarded>
          </ActionPanel>
        )}

        <section className="flex items-center gap-3">
          {cust && <Avatar name={cust.name} className="h-11 w-11" />}
          <div className="min-w-0"><p className="font-semibold">{cust?.name}</p><p className="truncate text-xs text-ink-500">{cust?.email} · {b.phone}</p></div>
        </section>

        <section className="grid grid-cols-2 gap-3">
          <Fact l="Departure" v={dep ? fmtRange(dep.startDate, dep.endDate) : "—"} />
          <Fact l="Guide" v={dep?.guide ?? "—"} />
          <Fact l="Total" v={money(b.total)} />
          <Fact l="Paid / refunded" v={`${money(b.amountPaid)} / ${money(b.amountRefunded)}`} />
        </section>

        <section>
          <H>Travellers</H>
          <ul className="divide-y divide-ink-100 rounded-2xl border border-ink-100 text-sm">{b.travellers.map((t, i) => <li key={i} className="flex justify-between px-4 py-2.5"><span className="font-medium">{t.firstName} {t.lastName}</span><span className="text-xs text-ink-400">{i === 0 ? "Lead" : `Guest ${i}`}{i < b.singleRooms ? " · Single room" : ""}</span></li>)}</ul>
          {b.requests && <p className="mt-2 rounded-xl bg-sand-50 p-3 text-xs text-ink-600"><b>Requests:</b> {b.requests}</p>}
          {b.rejectionReason && <p className="mt-2 rounded-xl bg-rose-50 p-3 text-xs text-rose-800"><b>Rejected:</b> {b.rejectionReason}</p>}
        </section>

        <section>
          <H>Ledger</H>
          {txs.length === 0 ? <p className="text-sm text-ink-400">No transactions.</p> : (
            <ul className="space-y-2 text-sm">{txs.map((t) => <li key={t.id} className="flex items-center justify-between gap-2"><span><span className="font-medium">{t.type[0] + t.type.slice(1).toLowerCase()}</span> <span className="text-xs text-ink-400">{t.method} · {fmtDate(t.createdAt)}{!t.verified && " · unverified"}</span></span><b className={t.type === "REFUND" ? "text-violet-700" : ""}>{t.type === "REFUND" ? "−" : ""}{money(t.amount)}</b></li>)}</ul>
          )}
        </section>

        <section>
          <H>Audit trail</H>
          <ol className="space-y-3 border-l border-ink-100 pl-4">
            {[...b.history].reverse().map((h, i) => <li key={i} className="text-sm"><p className="font-medium text-ink-800">{h.action}</p>{h.note && <p className="text-xs text-ink-500">{h.note}</p>}<p className="text-[11px] text-ink-400">{h.by} · {relTime(h.at)}</p></li>)}
          </ol>
        </section>
      </div>

      <Modal open={rejecting} onClose={() => setRejecting(false)} size="sm" title="Reject booking" subtitle="The traveller sees this message and the seats are released."
        footer={<><button className="btn-ghost" onClick={() => setRejecting(false)}>Back</button><button className="btn-danger" onClick={reject}>Reject booking</button></>}>
        <Field label="Reason" error={err}><textarea rows={3} className={cn("input", err && "input-error")} value={reason} onChange={(e) => { setReason(e.target.value); setErr(""); }} placeholder="e.g. Lodge partners are fully committed on those dates…" /></Field>
      </Modal>
    </>
  );
}

const H = ({ children }: { children: React.ReactNode }) => <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-ink-400">{children}</p>;
const Fact = ({ l, v }: { l: string; v: string }) => <div className="rounded-2xl bg-sand-50 p-3"><p className="text-[11px] font-bold uppercase tracking-wider text-ink-400">{l}</p><p className="mt-0.5 text-sm font-semibold">{v}</p></div>;
function ActionPanel({ title, body, children, icon: I = Inbox }: { title: string; body: string; children: React.ReactNode; icon?: React.ComponentType<{ className?: string }> }) {
  return (
    <div className="rounded-2xl border border-ember-300 bg-ember-300/10 p-4">
      <p className="flex items-center gap-2 text-sm font-bold text-ink-900"><I className="h-4 w-4 text-ember-600" />{title}</p>
      <p className="mt-1 text-sm text-ink-600">{body}</p>
      <div className="mt-3 flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
