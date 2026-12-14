import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Download, Receipt, Search } from "lucide-react";
import { Page } from "../../App";
import { PageHeader } from "../../components/Layouts";
import { Badge, Counter, EmptyState, Pagination, Tabs } from "../../components/ui";
import { useLookups, useStore } from "../../lib/store";
import type { TransactionType } from "../../lib/types";
import { downloadCSV, fmtDate, money } from "../../lib/utils";

const PER_PAGE = 15;
type Filter = "ALL" | "UNVERIFIED" | TransactionType;

export default function AdminPayments() {
  const { db } = useStore();
  const { users } = useLookups();
  const [filter, setFilter] = useState<Filter>("ALL");
  const [method, setMethod] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [filter, method, q]);

  const byBooking = useMemo(() => new globalThis.Map(db.bookings.map((b) => [b.id, b])), [db.bookings]);

  const rows = useMemo(() => {
    const ql = q.toLowerCase().trim();
    return db.transactions.filter((t) => {
      if (filter === "UNVERIFIED" ? t.verified : filter !== "ALL" && t.type !== filter) return false;
      if (method && t.method !== method) return false;
      if (!ql) return true;
      const b = byBooking.get(t.bookingId);
      return `${t.reference} ${b?.ref} ${b ? users.get(b.customerId)?.name : ""}`.toLowerCase().includes(ql);
    });
  }, [db.transactions, filter, method, q, byBooking, users]);

  const verified = db.transactions.filter((t) => t.verified);
  const collected = verified.filter((t) => t.type !== "REFUND").reduce((s, t) => s + t.amount, 0);
  const refunded = verified.filter((t) => t.type === "REFUND").reduce((s, t) => s + t.amount, 0);
  const unverified = db.transactions.filter((t) => !t.verified).reduce((s, t) => s + t.amount, 0);
  const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
  const view = rows.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const exportCsv = () => downloadCSV("altura-transactions.csv", [
    ["Reference", "Booking", "Customer", "Type", "Method", "Amount", "Verified", "Date"],
    ...rows.map((t) => { const b = byBooking.get(t.bookingId); return [t.reference, b?.ref ?? "", b ? users.get(b.customerId)?.name ?? "" : "", t.type, t.method, t.type === "REFUND" ? -t.amount : t.amount, t.verified ? "Yes" : "No", t.createdAt.slice(0, 10)]; }),
  ]);

  const tiles = [
    { l: "Collected", to: collected, hint: "Verified receipts, all time" },
    { l: "Refunded", to: refunded, hint: `${collected ? ((refunded / collected) * 100).toFixed(1) : 0}% of receipts` },
    { l: "Net position", to: collected - refunded, hint: "Held in client account" },
    { l: "Awaiting verification", to: unverified, hint: "Declared bank transfers" },
  ];

  return (
    <Page>
      <PageHeader title="Payments" subtitle="Every deposit, balance and refund, reconciled against its booking."
        actions={<button className="btn-outline btn-sm" onClick={exportCsv}><Download className="h-3.5 w-3.5" /> Export {rows.length} as CSV</button>} />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.l} className="card p-5">
            <p className="text-xs font-semibold text-ink-500">{t.l}</p>
            <p className="mt-2 font-display text-2xl text-ink-900 sm:text-3xl"><Counter to={t.to} prefix="$" /></p>
            <p className="mt-1 text-xs text-ink-400">{t.hint}</p>
          </div>
        ))}
      </div>

      <Tabs className="mb-4 mt-6 max-w-full" value={filter} onChange={setFilter} items={[
        { value: "ALL", label: "All" }, { value: "DEPOSIT", label: "Deposits" }, { value: "BALANCE", label: "Balances" }, { value: "FULL", label: "Full" }, { value: "REFUND", label: "Refunds" }, { value: "UNVERIFIED", label: "Unverified" },
      ]} />

      <div className="card overflow-hidden">
        <div className="flex flex-wrap gap-3 border-b border-ink-100 p-3">
          <div className="relative min-w-56 flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input className="input !pl-9" placeholder="Search reference, booking or customer…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search transactions" />
          </div>
          <select className="input !w-auto" value={method} onChange={(e) => setMethod(e.target.value)} aria-label="Filter by method">
            <option value="">All methods</option>
            {["Card", "Bank transfer", "Refund to card"].map((m) => <option key={m}>{m}</option>)}
          </select>
        </div>
        {view.length === 0 ? <EmptyState icon={Receipt} title="No transactions" body="Nothing matches these filters." /> : (
          <div className="overflow-x-auto">
            <table className="table-x min-w-[760px]">
              <thead><tr><th>Reference</th><th>Booking</th><th>Customer</th><th>Type</th><th>Method</th><th>Date</th><th className="text-right">Amount</th></tr></thead>
              <tbody>
                {view.map((t) => {
                  const b = byBooking.get(t.bookingId);
                  return (
                    <tr key={t.id}>
                      <td className="font-mono text-xs font-bold">{t.reference}</td>
                      <td>{b ? <Link className="font-mono text-xs font-bold text-ember-600 hover:underline" to={`/admin/bookings?open=${b.id}`}>{b.ref}</Link> : "—"}</td>
                      <td className="font-medium">{b ? users.get(b.customerId)?.name : "—"}</td>
                      <td><Badge tone={t.type === "REFUND" ? "violet" : t.type === "DEPOSIT" ? "sky" : "emerald"} dot={false}>{t.type[0] + t.type.slice(1).toLowerCase()}</Badge></td>
                      <td className="text-ink-600">{t.method}{!t.verified && <Badge tone="amber" className="ml-2">Unverified</Badge>}</td>
                      <td className="whitespace-nowrap text-ink-500">{fmtDate(t.createdAt)}</td>
                      <td className="text-right font-semibold">{t.type === "REFUND" ? "−" : ""}{money(t.amount)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={page} pages={pages} onPage={setPage} total={rows.length} perPage={PER_PAGE} />
      </div>
    </Page>
  );
}
