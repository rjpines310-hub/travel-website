import { useMemo, useState } from "react";
import { addDays, format, parseISO } from "date-fns";
import { CalendarDays, Plus, Search } from "lucide-react";
import { Page } from "../../App";
import { PageHeader } from "../../components/Layouts";
import { DepartureBadge, EmptyState, Field, Guarded, Modal, Pagination, Tabs, useToast } from "../../components/ui";
import { useLookups, useStore } from "../../lib/store";
import type { Departure, DepartureStatus } from "../../lib/types";
import { SEAT_HOLDING, can, cn, daysUntil, fmtRange, money, seatsConfirmed, seatsTaken } from "../../lib/utils";

const PER_PAGE = 12;
type View = "upcoming" | "past" | "cancelled";

/** Allowed forward moves for each departure state. */
const NEXT: Record<DepartureStatus, DepartureStatus[]> = {
  SCHEDULED: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["DEPARTED", "CANCELLED"],
  DEPARTED: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: [],
};
const ACTION: Record<DepartureStatus, string> = { SCHEDULED: "Schedule", CONFIRMED: "Guarantee", DEPARTED: "Mark departed", COMPLETED: "Complete trip", CANCELLED: "Cancel" };
const DONE: Record<DepartureStatus, string> = { SCHEDULED: "Departure scheduled", CONFIRMED: "Departure guaranteed", DEPARTED: "Group has departed", COMPLETED: "Trip completed", CANCELLED: "Departure cancelled" };

export default function AdminDepartures() {
  const { db, user, actions } = useStore();
  const { tours } = useLookups();
  const toast = useToast();
  const [view, setView] = useState<View>("upcoming");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState<Departure | null>(null);
  const role = user?.type;

  const rows = useMemo(() => {
    const ql = q.toLowerCase().trim();
    return db.departures
      .filter((d) => view === "cancelled" ? d.status === "CANCELLED" : d.status !== "CANCELLED" && (view === "upcoming" ? d.status !== "COMPLETED" : d.status === "COMPLETED"))
      .filter((d) => !ql || `${tours.get(d.tourId)?.title} ${d.guide}`.toLowerCase().includes(ql))
      .sort((a, b) => view === "upcoming" ? a.startDate.localeCompare(b.startDate) : b.startDate.localeCompare(a.startDate));
  }, [db.departures, view, q, tours]);
  const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
  const safePage = Math.min(page, pages);
  const shown = rows.slice((safePage - 1) * PER_PAGE, safePage * PER_PAGE);

  const move = (d: Departure, s: DepartureStatus) => {
    if (s === "CANCELLED") { setConfirmCancel(d); return; }
    const tour = tours.get(d.tourId);
    if (s === "CONFIRMED" && tour && seatsConfirmed(d, db.bookings) < tour.minToGuarantee) {
      toast({ tone: "error", title: "Below minimum group size", body: `Needs ${tour.minToGuarantee} confirmed travellers, currently ${seatsConfirmed(d, db.bookings)}.` });
      return;
    }
    const r = actions.setDepartureStatus(d.id, s);
    if (r.ok) toast({ tone: "success", title: DONE[s], body: r.value || undefined });
  };

  const cancelImpact = confirmCancel ? db.bookings.filter((b) => b.departureId === confirmCancel.id && SEAT_HOLDING.includes(b.status)) : [];

  return (
    <Page>
      <PageHeader title="Departures" subtitle="Manage capacity and move each departure through its lifecycle."
        actions={<Guarded allowed={can(role, "departure.create")}><button className="btn-primary btn-sm" onClick={() => setCreating(true)}><Plus className="h-3.5 w-3.5" /> New departure</button></Guarded>} />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Tabs value={view} onChange={(v) => { setView(v); setPage(1); }} items={[{ value: "upcoming", label: "Active" }, { value: "past", label: "Completed" }, { value: "cancelled", label: "Cancelled" }]} />
        <div className="relative min-w-56 flex-1 sm:max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
          <input className="input !pl-9" placeholder="Search tour or guide…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search departures" />
        </div>
      </div>

      <div className="card overflow-hidden">
        {shown.length === 0 ? <EmptyState icon={CalendarDays} title="No departures here" body="Try a different tab or search term." /> : (
          <div className="overflow-x-auto">
            <table className="table-x min-w-[860px]">
              <thead><tr><th>Departure</th><th>Dates</th><th>Load</th><th>Price</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
              <tbody>
                {shown.map((d) => {
                  const tour = tours.get(d.tourId);
                  const taken = seatsTaken(d, db.bookings);
                  const pct = (taken / d.capacity) * 100;
                  const days = daysUntil(d.startDate);
                  return (
                    <tr key={d.id}>
                      <td><span className="block max-w-64 truncate font-semibold text-ink-900">{tour?.title}</span><span className="text-xs text-ink-400">Guide: {d.guide}</span></td>
                      <td className="whitespace-nowrap text-ink-600"><span className="block">{fmtRange(d.startDate, d.endDate)}</span>{days > 0 && <span className="text-xs text-ink-400">in {days} days</span>}</td>
                      <td className="w-44"><div className="flex items-center gap-2"><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink-100"><div className={cn("h-full rounded-full", pct >= 85 ? "bg-ember-500" : "bg-lagoon-500")} style={{ width: `${pct}%` }} /></div><span className="text-xs font-bold text-ink-700">{taken}/{d.capacity}</span></div></td>
                      <td className="font-semibold">{money(d.price)}</td>
                      <td><DepartureBadge s={d.status} /></td>
                      <td className="text-right">
                        <div className="flex justify-end gap-1.5">
                          {NEXT[d.status].map((s) => (
                            <Guarded key={s} allowed={can(role, s === "CANCELLED" ? "departure.cancel" : "departure.status")}>
                              <button className={cn("btn-sm", s === "CANCELLED" ? "btn-outline !text-rose-700" : "btn-dark")} onClick={() => move(d, s)}>{ACTION[s]}</button>
                            </Guarded>
                          ))}
                          {NEXT[d.status].length === 0 && <span className="text-xs text-ink-400">Closed</span>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={safePage} pages={pages} onPage={setPage} total={rows.length} perPage={PER_PAGE} />
      </div>

      <Modal open={!!confirmCancel} onClose={() => setConfirmCancel(null)} size="sm" title="Cancel this departure?" subtitle={confirmCancel ? tours.get(confirmCancel.tourId)?.title : ""}
        footer={<>
          <button className="btn-ghost" onClick={() => setConfirmCancel(null)}>Keep departure</button>
          <button className="btn-danger" onClick={() => {
            const r = actions.setDepartureStatus(confirmCancel!.id, "CANCELLED");
            if (r.ok) toast({ tone: "warning", title: "Departure cancelled", body: `${cancelImpact.length} booking(s) cancelled and refunded in full.` });
            setConfirmCancel(null);
          }}>Cancel & refund everyone</button>
        </>}>
        <div className="rounded-2xl bg-rose-50 p-4 text-sm text-rose-900">
          <p><b>{cancelImpact.length}</b> active booking(s) will be cancelled.</p>
          <p className="mt-1"><b>{money(cancelImpact.reduce((s, b) => s + b.amountPaid, 0))}</b> will be refunded in full and every traveller notified. This can't be undone.</p>
        </div>
      </Modal>

      <CreateDeparture open={creating} onClose={() => setCreating(false)} />
    </Page>
  );
}

function CreateDeparture({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { db, actions } = useStore();
  const toast = useToast();
  const [form, setForm] = useState({ tourId: "", startDate: "", capacity: "", price: "", guide: "" });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const tour = db.tours.find((t) => t.id === form.tourId);
  const end = tour && form.startDate ? format(addDays(parseISO(form.startDate), tour.durationDays - 1), "yyyy-MM-dd") : "";
  const pickTour = (id: string) => {
    const t = db.tours.find((x) => x.id === id);
    setForm((f) => ({ ...f, tourId: id, capacity: t ? String(t.maxGroup) : "", price: t ? String(t.basePrice) : "" }));
  };
  const save = () => {
    const e: Record<string, string> = {};
    if (!tour) e.tourId = "Choose a tour";
    if (!form.startDate) e.startDate = "Choose a start date";
    else if (daysUntil(form.startDate) < 14) e.startDate = "Must be at least 14 days out";
    if (!(+form.capacity >= 2 && +form.capacity <= 16)) e.capacity = "Between 2 and 16";
    if (!(+form.price >= 500)) e.price = "At least $500";
    if (form.guide.trim().length < 3) e.guide = "Assign a guide";
    setErrs(e);
    if (Object.keys(e).length) return;
    actions.createDeparture({ tourId: tour!.id, startDate: form.startDate, endDate: end, capacity: +form.capacity, price: +form.price, guide: form.guide.trim() });
    toast({ tone: "success", title: "Departure created", body: `${tour!.title} is now open for requests.` });
    setForm({ tourId: "", startDate: "", capacity: "", price: "", guide: "" });
    onClose();
  };
  return (
    <Modal open={open} onClose={onClose} title="New departure" footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" onClick={save}>Create departure</button></>}>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Tour" error={errs.tourId} className="col-span-2">
          <select className={cn("input", errs.tourId && "input-error")} value={form.tourId} onChange={(e) => pickTour(e.target.value)}>
            <option value="">Select a tour…</option>
            {db.tours.filter((t) => t.active).map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
          </select>
        </Field>
        <Field label="Start date" error={errs.startDate} hint={end ? `Ends ${end}` : undefined}><input type="date" className={cn("input", errs.startDate && "input-error")} value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></Field>
        <Field label="Guide" error={errs.guide}><input className={cn("input", errs.guide && "input-error")} value={form.guide} onChange={(e) => setForm({ ...form, guide: e.target.value })} /></Field>
        <Field label="Capacity" error={errs.capacity}><input type="number" className={cn("input", errs.capacity && "input-error")} value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} /></Field>
        <Field label="Price per person (USD)" error={errs.price}><input type="number" className={cn("input", errs.price && "input-error")} value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}
