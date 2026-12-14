import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpDown, Search, Users, X } from "lucide-react";
import { Page } from "../../App";
import { PageHeader } from "../../components/Layouts";
import { Avatar, BookingBadge, Drawer, EmptyState, Pagination } from "../../components/ui";
import { useLookups, useStore } from "../../lib/store";
import type { Booking, User } from "../../lib/types";
import { cn, fmtDate, money } from "../../lib/utils";

const PER_PAGE = 12;
type SortKey = "value" | "trips" | "name";

export default function AdminCustomers() {
  const { db } = useStore();
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<SortKey>("value");
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  useEffect(() => setPage(1), [q, sort]);

  const rows = useMemo(() => {
    const grouped = new globalThis.Map<string, Booking[]>();
    db.bookings.forEach((b) => grouped.set(b.customerId, [...(grouped.get(b.customerId) ?? []), b]));
    const ql = q.toLowerCase().trim();
    return db.users
      .filter((u) => u.type === "CUSTOMER" && (!ql || `${u.name} ${u.email} ${u.country}`.toLowerCase().includes(ql)))
      .map((u) => {
        const bookings = grouped.get(u.id) ?? [];
        return { u, bookings, value: bookings.reduce((s, b) => s + b.amountPaid - b.amountRefunded, 0), trips: bookings.filter((b) => b.status === "COMPLETED" || b.status === "CONFIRMED").length };
      })
      .sort((a, b) => sort === "name" ? a.u.name.localeCompare(b.u.name) : sort === "trips" ? b.trips - a.trips : b.value - a.value);
  }, [db.bookings, db.users, q, sort]);

  const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
  const view = rows.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const open = rows.find((r) => r.u.id === openId) ?? null;

  const sortHead = (k: SortKey, label: string, className?: string) => (
    <th className={className}><button onClick={() => setSort(k)} className="inline-flex items-center gap-1 uppercase hover:text-ink-900">{label}<ArrowUpDown className={cn("h-3 w-3", sort === k ? "text-ember-500" : "opacity-40")} /></button></th>
  );

  return (
    <Page>
      <PageHeader title="Customers" subtitle={`${rows.length} travellers, ranked by what they've spent with you.`} />
      <div className="card overflow-hidden">
        <div className="border-b border-ink-100 p-3">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input className="input !pl-9" placeholder="Search name, email or country…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search customers" />
          </div>
        </div>
        {view.length === 0 ? <EmptyState icon={Users} title="No customers found" body="Try a different search." /> : (
          <div className="overflow-x-auto">
            <table className="table-x min-w-[680px]">
              <thead><tr>{sortHead("name", "Customer")}<th>Country</th>{sortHead("trips", "Trips")}<th>Joined</th>{sortHead("value", "Lifetime value", "text-right")}</tr></thead>
              <tbody>
                {view.map(({ u, trips, value }) => (
                  <tr key={u.id} className="cursor-pointer" onClick={() => setOpenId(u.id)}>
                    <td><span className="flex items-center gap-3"><Avatar name={u.name} /><span className="min-w-0"><span className="block font-semibold">{u.name}</span><span className="block truncate text-xs text-ink-400">{u.email}</span></span></span></td>
                    <td className="text-ink-600">{u.country ?? "—"}</td>
                    <td className="font-semibold">{trips}</td>
                    <td className="whitespace-nowrap text-ink-500">{fmtDate(u.joinedAt, "MMM yyyy")}</td>
                    <td className="text-right font-semibold">{money(value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={page} pages={pages} onPage={setPage} total={rows.length} perPage={PER_PAGE} />
      </div>

      <Drawer open={!!open} onClose={() => setOpenId(null)} width="max-w-md">
        {open && <CustomerDetail u={open.u} bookings={open.bookings} value={open.value} onClose={() => setOpenId(null)} />}
      </Drawer>
    </Page>
  );
}

function CustomerDetail({ u, bookings, value, onClose }: { u: User; bookings: Booking[]; value: number; onClose: () => void }) {
  const { tours } = useLookups();
  return (
    <>
      <div className="flex items-start justify-between border-b border-ink-100 px-6 py-5">
        <div className="flex items-center gap-3">
          <Avatar name={u.name} className="h-12 w-12" />
          <div><h2 className="font-display text-2xl leading-tight">{u.name}</h2><p className="text-xs text-ink-500">{u.email}</p></div>
        </div>
        <button onClick={onClose} className="rounded-full p-1.5 text-ink-400 hover:bg-ink-100 hover:text-ink-900" aria-label="Close"><X className="h-5 w-5" /></button>
      </div>
      <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-sand-50 p-3"><p className="text-[11px] font-bold uppercase tracking-wider text-ink-400">Lifetime value</p><p className="font-display text-2xl">{money(value)}</p></div>
          <div className="rounded-2xl bg-sand-50 p-3"><p className="text-[11px] font-bold uppercase tracking-wider text-ink-400">Phone</p><p className="mt-1 text-sm font-semibold">{u.phone ?? "—"}</p></div>
        </div>
        <div>
          <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-ink-400">Bookings ({bookings.length})</p>
          {bookings.length === 0 && <p className="text-sm text-ink-400">No bookings yet.</p>}
          <ul className="space-y-2">
            {bookings.map((b) => (
              <li key={b.id}>
                <Link to={`/admin/bookings?open=${b.id}`} className="flex items-center justify-between gap-3 rounded-2xl border border-ink-100 p-3 transition hover:border-ember-300">
                  <span className="min-w-0"><span className="block truncate text-sm font-semibold">{tours.get(b.tourId)?.title}</span><span className="font-mono text-xs text-ink-400">{b.ref} · {money(b.total)}</span></span>
                  <BookingBadge s={b.status} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}
