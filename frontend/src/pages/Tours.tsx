import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { LayoutGrid, List, Search, SlidersHorizontal, X, Compass, RotateCcw } from "lucide-react";
import { Page } from "../App";
import { TourCard } from "../components/TourCard";
import { Drawer, EmptyState } from "../components/ui";
import { useStore } from "../lib/store";
import type { Category, Difficulty, Region } from "../lib/types";
import { cn, money, seatsTaken } from "../lib/utils";

const CATS: Category[] = ["Adventure", "Culture", "Coastal", "Wildlife", "Culinary", "Polar"];
const REGIONS: Region[] = ["Europe", "Asia", "Africa", "South America", "Arctic"];
const DIFFS: Difficulty[] = ["Easy", "Moderate", "Challenging"];
const DURATIONS = [{ v: "short", l: "Up to 7 days", t: (d: number) => d <= 7 }, { v: "mid", l: "8–9 days", t: (d: number) => d >= 8 && d <= 9 }, { v: "long", l: "10+ days", t: (d: number) => d >= 10 }];
const SORTS = [
  { v: "popular", l: "Most popular" },
  { v: "rating", l: "Highest rated" },
  { v: "price-asc", l: "Price: low to high" },
  { v: "price-desc", l: "Price: high to low" },
  { v: "duration", l: "Shortest first" },
  { v: "soonest", l: "Departing soonest" },
];

export default function Tours() {
  const { db, today } = useStore();
  const [sp, setSp] = useSearchParams();
  const [view, setView] = useState<"grid" | "list">("grid");
  const [mobileFilters, setMobileFilters] = useState(false);

  const q = sp.get("q") ?? "";
  const cats = sp.getAll("category") as Category[];
  const regions = sp.getAll("region") as Region[];
  const diffs = sp.getAll("difficulty") as Difficulty[];
  const dur = sp.get("duration") ?? "";
  const maxPrice = Number(sp.get("max") ?? 9000);
  const month = sp.get("month") ?? "";
  const pax = Number(sp.get("pax") ?? 0);
  const sort = sp.get("sort") ?? "popular";

  const set = (k: string, v: string | string[] | null) => {
    const n = new URLSearchParams(sp);
    n.delete(k);
    if (Array.isArray(v)) v.forEach((x) => n.append(k, x));
    else if (v) n.set(k, v);
    setSp(n, { replace: true });
  };
  const toggle = (k: string, v: string, list: string[]) => set(k, list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const nextDeparture = useMemo(() => {
    const m = new Map<string, string>();
    db.departures.filter((d) => new Date(d.startDate) > today && d.status !== "CANCELLED").forEach((d) => {
      const cur = m.get(d.tourId);
      if (!cur || d.startDate < cur) m.set(d.tourId, d.startDate);
    });
    return m;
  }, [db.departures, today]);

  const results = useMemo(() => {
    const ql = q.toLowerCase().trim();
    let list = db.tours.filter((t) => t.active);
    if (ql) list = list.filter((t) => [t.title, t.country, t.region, t.category, t.tagline, ...t.highlights].join(" ").toLowerCase().includes(ql));
    if (cats.length) list = list.filter((t) => cats.includes(t.category));
    if (regions.length) list = list.filter((t) => regions.includes(t.region));
    if (diffs.length) list = list.filter((t) => diffs.includes(t.difficulty));
    if (dur) { const f = DURATIONS.find((x) => x.v === dur); if (f) list = list.filter((t) => f.t(t.durationDays)); }
    list = list.filter((t) => t.basePrice <= maxPrice);
    if (month || pax) {
      list = list.filter((t) => db.departures.some((d) =>
        d.tourId === t.id && new Date(d.startDate) > today && d.status !== "CANCELLED" &&
        (!month || d.startDate.startsWith(month)) && (!pax || d.capacity - seatsTaken(d, db.bookings) >= pax)));
    }
    const s = [...list];
    switch (sort) {
      case "rating": s.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount); break;
      case "price-asc": s.sort((a, b) => a.basePrice - b.basePrice); break;
      case "price-desc": s.sort((a, b) => b.basePrice - a.basePrice); break;
      case "duration": s.sort((a, b) => a.durationDays - b.durationDays); break;
      case "soonest": s.sort((a, b) => (nextDeparture.get(a.id) ?? "9").localeCompare(nextDeparture.get(b.id) ?? "9")); break;
      default: s.sort((a, b) => b.reviewCount * b.rating - a.reviewCount * a.rating);
    }
    return s;
  }, [db, q, cats, regions, diffs, dur, maxPrice, month, pax, sort, today, nextDeparture]);

  const activeCount = cats.length + regions.length + diffs.length + (dur ? 1 : 0) + (maxPrice < 9000 ? 1 : 0) + (month ? 1 : 0) + (pax ? 1 : 0);
  const clearAll = () => setSp(q ? { q } : {}, { replace: true });

  const filters = (
    <div className="space-y-7">
      <FilterGroup title="Travel style">
        <div className="flex flex-wrap gap-2">
          {CATS.map((c) => <button key={c} onClick={() => toggle("category", c, cats)} className={cn("chip", cats.includes(c) && "chip-active")}>{c}</button>)}
        </div>
      </FilterGroup>
      <FilterGroup title="Region">
        <div className="space-y-2">
          {REGIONS.map((r) => (
            <label key={r} className="flex cursor-pointer items-center justify-between text-sm text-ink-700">
              <span className="flex items-center gap-2.5">
                <input type="checkbox" checked={regions.includes(r)} onChange={() => toggle("region", r, regions)} className="h-4 w-4 rounded accent-ember-500" />{r}
              </span>
              <span className="text-xs text-ink-400">{db.tours.filter((t) => t.active && t.region === r).length}</span>
            </label>
          ))}
        </div>
      </FilterGroup>
      <FilterGroup title="Duration">
        <div className="flex flex-wrap gap-2">
          {DURATIONS.map((x) => <button key={x.v} onClick={() => set("duration", dur === x.v ? null : x.v)} className={cn("chip", dur === x.v && "chip-active")}>{x.l}</button>)}
        </div>
      </FilterGroup>
      <FilterGroup title={`Max price · ${money(maxPrice)}`}>
        <input type="range" min={2500} max={9000} step={250} value={maxPrice} onChange={(e) => set("max", e.target.value === "9000" ? null : e.target.value)} className="w-full accent-ember-500" />
        <div className="mt-1 flex justify-between text-[11px] text-ink-400"><span>$2,500</span><span>$9,000+</span></div>
      </FilterGroup>
      <FilterGroup title="Difficulty">
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-ink-50 p-1">
          {DIFFS.map((x) => <button key={x} onClick={() => toggle("difficulty", x, diffs)} className={cn("rounded-lg py-1.5 text-xs font-semibold transition", diffs.includes(x) ? "bg-white text-ink-900 shadow" : "text-ink-500 hover:text-ink-800")}>{x}</button>)}
        </div>
      </FilterGroup>
      <FilterGroup title="Availability">
        <div className="space-y-3">
          <input type="month" value={month} min="2026-11" onChange={(e) => set("month", e.target.value || null)} className="input" aria-label="Departure month" />
          <select value={pax || ""} onChange={(e) => set("pax", e.target.value || null)} className="input" aria-label="Seats needed">
            <option value="">Any group size</option>
            {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}+ seats available</option>)}
          </select>
        </div>
      </FilterGroup>
      {activeCount > 0 && <button onClick={clearAll} className="btn-ghost btn-sm w-full"><RotateCcw className="h-3.5 w-3.5" /> Clear {activeCount} filter{activeCount > 1 && "s"}</button>}
    </div>
  );

  return (
    <Page>
      <section className="relative overflow-hidden bg-ink-900 pb-16 pt-32 text-white">
        <div className="pointer-events-none absolute -right-20 -top-20 h-80 w-80 rounded-full bg-ember-500/20 blur-3xl" />
        <div className="pointer-events-none absolute bottom-0 left-1/3 h-60 w-60 rounded-full bg-lagoon-500/20 blur-3xl" />
        <div className="container-x relative">
          <p className="eyebrow !text-ember-300">{results.length} journeys available</p>
          <h1 className="mt-3 font-display text-5xl font-light sm:text-6xl">Find your journey</h1>
          <div className="relative mt-8 max-w-2xl">
            <Search className="absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-400" />
            <input value={q} onChange={(e) => set("q", e.target.value || null)} placeholder="Search destinations, experiences, countries…"
              className="w-full rounded-full border border-white/10 bg-white py-4 pl-14 pr-12 text-ink-900 shadow-2xl placeholder:text-ink-300 focus:outline-none focus:ring-4 focus:ring-ember-400/30" />
            {q && <button onClick={() => set("q", null)} className="absolute right-4 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink-400 hover:bg-ink-100" aria-label="Clear search"><X className="h-4 w-4" /></button>}
          </div>
        </div>
      </section>

      <div className="container-x grid gap-10 py-10 lg:grid-cols-[260px_1fr]">
        <aside className="hidden lg:block">
          <div className="sticky top-24">{filters}</div>
        </aside>

        <div>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button className="btn-outline btn-sm lg:hidden" onClick={() => setMobileFilters(true)}>
                <SlidersHorizontal className="h-3.5 w-3.5" /> Filters {activeCount > 0 && <span className="rounded-full bg-ember-500 px-1.5 text-[10px] text-white">{activeCount}</span>}
              </button>
              <AnimatePresence>
                {[...cats.map((c) => ["category", c]), ...regions.map((r) => ["region", r]), ...diffs.map((x) => ["difficulty", x]), ...(month ? [["month", month]] : []), ...(pax ? [["pax", `${pax}+ seats`]] : [])].map(([k, v]) => (
                  <motion.button key={k + v} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }}
                    onClick={() => k === "month" || k === "pax" ? set(k, null) : toggle(k, v, sp.getAll(k))} className="chip chip-active !py-1">
                    {v} <X className="h-3 w-3" />
                  </motion.button>
                ))}
              </AnimatePresence>
            </div>
            <div className="flex items-center gap-2">
              <select value={sort} onChange={(e) => set("sort", e.target.value === "popular" ? null : e.target.value)} className="input !w-auto !rounded-full !py-2 text-xs font-semibold" aria-label="Sort">
                {SORTS.map((s) => <option key={s.v} value={s.v}>{s.l}</option>)}
              </select>
              <div className="hidden rounded-full border border-ink-200 bg-white p-1 sm:flex">
                {(["grid", "list"] as const).map((v) => (
                  <button key={v} onClick={() => setView(v)} aria-label={`${v} view`} className={cn("rounded-full p-1.5 transition", view === v ? "bg-ink-900 text-white" : "text-ink-400 hover:text-ink-800")}>
                    {v === "grid" ? <LayoutGrid className="h-4 w-4" /> : <List className="h-4 w-4" />}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {results.length === 0 ? (
            <div className="card"><EmptyState icon={Compass} title="No journeys match those filters" body="Try widening your dates, budget, or travel style — or clear everything to start again." action={<button className="btn-dark" onClick={() => setSp({}, { replace: true })}>Clear all filters</button>} /></div>
          ) : (
            <motion.div layout className={cn("grid gap-6", view === "grid" ? "sm:grid-cols-2 xl:grid-cols-3" : "grid-cols-1")}>
              <AnimatePresence mode="popLayout">
                {results.map((t, i) => <TourCard key={t.id} tour={t} index={i} layout={view} />)}
              </AnimatePresence>
            </motion.div>
          )}
        </div>
      </div>

      <Drawer open={mobileFilters} onClose={() => setMobileFilters(false)} width="max-w-sm">
        <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
          <p className="font-display text-xl">Filters</p>
          <button onClick={() => setMobileFilters(false)} className="rounded-full p-1.5 hover:bg-ink-100" aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{filters}</div>
        <div className="border-t border-ink-100 p-4"><button className="btn-dark w-full" onClick={() => setMobileFilters(false)}>Show {results.length} journeys</button></div>
      </Drawer>
    </Page>
  );
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.18em] text-ink-500">{title}</p>
      {children}
    </div>
  );
}
