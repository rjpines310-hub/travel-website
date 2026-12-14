import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Archive, ArchiveRestore, Eye, Map, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { Page } from "../../App";
import { PageHeader } from "../../components/Layouts";
import { Scene } from "../../components/Scene";
import { Badge, EmptyState, Field, Guarded, Modal, Tabs, useToast } from "../../components/ui";
import { useStore } from "../../lib/store";
import { TOURS } from "../../lib/tours";
import type { Category, Difficulty, Region, Tour } from "../../lib/types";
import { can, cn, daysUntil, money } from "../../lib/utils";

const CATS: Category[] = ["Adventure", "Culture", "Coastal", "Wildlife", "Culinary", "Polar"];
const REGIONS: Region[] = ["Europe", "Asia", "Africa", "South America", "Arctic"];
const DIFFS: Difficulty[] = ["Easy", "Moderate", "Challenging"];

export default function AdminTours() {
  const { db, user, actions } = useStore();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | "live" | "archived">("all");
  const [editing, setEditing] = useState<Tour | "new" | null>(null);
  const [deleting, setDeleting] = useState<Tour | null>(null);
  const role = user?.type;

  const rows = useMemo(() => {
    const ql = q.toLowerCase().trim();
    return db.tours
      .filter((t) => status === "all" || (status === "live" ? t.active : !t.active))
      .filter((t) => !ql || `${t.title} ${t.country} ${t.category}`.toLowerCase().includes(ql));
  }, [db.tours, q, status]);

  const upcomingCount = (id: string) => db.departures.filter((d) => d.tourId === id && daysUntil(d.startDate) > 0 && d.status !== "CANCELLED").length;

  return (
    <Page>
      <PageHeader title="Tours" subtitle="The product catalogue that powers the public site."
        actions={<Guarded allowed={can(role, "tour.edit")}><button className="btn-primary btn-sm" onClick={() => setEditing("new")}><Plus className="h-3.5 w-3.5" /> New tour</button></Guarded>} />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Tabs value={status} onChange={setStatus} items={[
          { value: "all", label: "All", count: db.tours.length },
          { value: "live", label: "Live", count: db.tours.filter((t) => t.active).length },
          { value: "archived", label: "Archived", count: db.tours.filter((t) => !t.active).length },
        ]} />
        <div className="relative min-w-56 flex-1 sm:max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
          <input className="input !pl-9" placeholder="Search tours…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search tours" />
        </div>
      </div>

      {rows.length === 0 ? <div className="card"><EmptyState icon={Map} title="No tours found" body="Try another search or status." /></div> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((t) => (
            <article key={t.id} className={cn("card flex flex-col overflow-hidden", !t.active && "opacity-70")}>
              <div className="relative h-32">
                <Scene palette={t.scene} seed={Number(t.id.slice(1)) * 11 || 13} animated={false} className="h-full w-full" />
                <div className="absolute left-3 top-3 flex gap-1.5">
                  <Badge tone={t.active ? "emerald" : "slate"}>{t.active ? "Live" : "Archived"}</Badge>
                  {t.featured && <Badge tone="ink" dot={false}>Featured</Badge>}
                </div>
              </div>
              <div className="flex flex-1 flex-col p-4">
                <h3 className="font-display text-lg leading-snug">{t.title}</h3>
                <p className="text-xs text-ink-500">{t.country} · {t.category} · {t.durationDays} days · {t.difficulty}</p>
                <div className="mt-3 flex items-end justify-between">
                  <p className="font-display text-2xl">{money(t.basePrice)}</p>
                  <p className="text-xs text-ink-400">{upcomingCount(t.id)} upcoming departure{upcomingCount(t.id) === 1 ? "" : "s"}</p>
                </div>
                <div className="mt-4 flex flex-wrap gap-1.5 border-t border-ink-100 pt-3">
                  <Link to={`/tours/${t.slug}`} className="btn-ghost btn-sm"><Eye className="h-3.5 w-3.5" /> View</Link>
                  <Guarded allowed={can(role, "tour.edit")}><button className="btn-ghost btn-sm" onClick={() => setEditing(t)}><Pencil className="h-3.5 w-3.5" /> Edit</button></Guarded>
                  <Guarded allowed={can(role, "tour.edit")}>
                    <button className="btn-ghost btn-sm" onClick={() => { actions.saveTour({ ...t, active: !t.active }); toast({ tone: "info", title: t.active ? "Tour archived" : "Tour is live", body: t.active ? "Hidden from the public site." : "Visible on the public site." }); }}>
                      {t.active ? <><Archive className="h-3.5 w-3.5" /> Archive</> : <><ArchiveRestore className="h-3.5 w-3.5" /> Restore</>}
                    </button>
                  </Guarded>
                  <Guarded allowed={can(role, "tour.delete")}><button className="btn-ghost btn-sm !text-rose-700" onClick={() => setDeleting(t)}><Trash2 className="h-3.5 w-3.5" /> Delete</button></Guarded>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <TourForm key={editing === "new" ? "new" : editing?.id ?? "none"} tour={editing} onClose={() => setEditing(null)} />

      <Modal open={!!deleting} onClose={() => setDeleting(null)} size="sm" title="Delete this tour?" subtitle={deleting?.title}
        footer={<>
          <button className="btn-ghost" onClick={() => setDeleting(null)}>Keep tour</button>
          <button className="btn-danger" onClick={() => {
            const r = actions.deleteTour(deleting!.id);
            toast(r.ok ? { tone: "success", title: "Tour deleted" } : { tone: "error", title: "Can't delete this tour", body: r.error });
            setDeleting(null);
          }}>Delete tour</button>
        </>}>
        <p className="text-sm text-ink-600">This removes the tour and its departures from the catalogue. Tours with active bookings can only be archived.</p>
      </Modal>
    </Page>
  );
}

function TourForm({ tour, onClose }: { tour: Tour | "new" | null; onClose: () => void }) {
  const { actions } = useStore();
  const toast = useToast();
  const existing = tour && tour !== "new" ? tour : null;
  const [f, setF] = useState({
    title: existing?.title ?? "", tagline: existing?.tagline ?? "", country: existing?.country ?? "",
    region: existing?.region ?? ("Europe" as Region), category: existing?.category ?? ("Adventure" as Category), difficulty: existing?.difficulty ?? ("Moderate" as Difficulty),
    durationDays: String(existing?.durationDays ?? 8), basePrice: String(existing?.basePrice ?? 3500), singleSupplement: String(existing?.singleSupplement ?? 600),
    maxGroup: String(existing?.maxGroup ?? 12), minToGuarantee: String(existing?.minToGuarantee ?? 4), highlights: existing?.highlights.join("\n") ?? "", featured: existing?.featured ?? false,
  });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const set = (k: keyof typeof f, v: string | boolean) => setF((s) => ({ ...s, [k]: v }));

  const save = () => {
    const e: Record<string, string> = {};
    if (f.title.trim().length < 5) e.title = "At least 5 characters";
    if (f.tagline.trim().length < 10) e.tagline = "At least 10 characters";
    if (f.country.trim().length < 2) e.country = "Required";
    if (!(+f.durationDays >= 2 && +f.durationDays <= 30)) e.durationDays = "2–30 days";
    if (!(+f.basePrice >= 500)) e.basePrice = "At least $500";
    if (!(+f.singleSupplement >= 0)) e.singleSupplement = "Must be 0 or more";
    if (!(+f.maxGroup >= 2 && +f.maxGroup <= 16)) e.maxGroup = "2–16 travellers";
    if (!(+f.minToGuarantee >= 1 && +f.minToGuarantee <= +f.maxGroup)) e.minToGuarantee = "Must not exceed max group";
    const highlights = f.highlights.split("\n").map((h) => h.trim()).filter(Boolean);
    if (highlights.length < 2) e.highlights = "Add at least two highlights, one per line";
    setErrs(e);
    if (Object.keys(e).length) return;

    const id = existing?.id ?? `t${Date.now()}`;
    const slug = existing?.slug ?? f.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const scene = existing?.scene ?? TOURS[Math.abs(f.title.length) % TOURS.length].scene;
    actions.saveTour({
      ...(existing ?? { rating: 5, reviewCount: 0, inclusions: ["Accommodation throughout", "Expert local guide", "Airport transfers"], itinerary: [{ day: "1", title: "Arrival", detail: "Meet your guide and group for a welcome dinner." }], active: true }),
      id, slug, scene, title: f.title.trim(), tagline: f.tagline.trim(), country: f.country.trim(), region: f.region, category: f.category, difficulty: f.difficulty,
      durationDays: +f.durationDays, basePrice: +f.basePrice, singleSupplement: +f.singleSupplement, maxGroup: +f.maxGroup, minToGuarantee: +f.minToGuarantee, highlights, featured: f.featured,
    });
    toast({ tone: "success", title: existing ? "Tour updated" : "Tour created", body: existing ? undefined : "Add a departure so travellers can book it." });
    onClose();
  };

  const input = (k: keyof typeof f, type = "text") => <input type={type} className={cn("input", errs[k] && "input-error")} value={f[k] as string} onChange={(e) => set(k, e.target.value)} />;
  const select = (k: keyof typeof f, opts: string[]) => <select className="input" value={f[k] as string} onChange={(e) => set(k, e.target.value)}>{opts.map((o) => <option key={o}>{o}</option>)}</select>;

  return (
    <Modal open={!!tour} onClose={onClose} size="lg" title={existing ? "Edit tour" : "New tour"} subtitle={existing?.title}
      footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" onClick={save}>{existing ? "Save changes" : "Create tour"}</button></>}>
      <div className="grid gap-4 sm:grid-cols-6">
        <Field label="Title" error={errs.title} className="sm:col-span-4">{input("title")}</Field>
        <Field label="Country" error={errs.country} className="sm:col-span-2">{input("country")}</Field>
        <Field label="Tagline" error={errs.tagline} className="sm:col-span-6">{input("tagline")}</Field>
        <Field label="Region" className="sm:col-span-2">{select("region", REGIONS)}</Field>
        <Field label="Category" className="sm:col-span-2">{select("category", CATS)}</Field>
        <Field label="Difficulty" className="sm:col-span-2">{select("difficulty", DIFFS)}</Field>
        <Field label="Days" error={errs.durationDays} className="sm:col-span-2">{input("durationDays", "number")}</Field>
        <Field label="Base price (USD)" error={errs.basePrice} className="sm:col-span-2">{input("basePrice", "number")}</Field>
        <Field label="Single supplement" error={errs.singleSupplement} className="sm:col-span-2">{input("singleSupplement", "number")}</Field>
        <Field label="Max group" error={errs.maxGroup} className="sm:col-span-3">{input("maxGroup", "number")}</Field>
        <Field label="Minimum to guarantee" error={errs.minToGuarantee} className="sm:col-span-3">{input("minToGuarantee", "number")}</Field>
        <Field label="Highlights (one per line)" error={errs.highlights} className="sm:col-span-6"><textarea rows={4} className={cn("input", errs.highlights && "input-error")} value={f.highlights} onChange={(e) => set("highlights", e.target.value)} /></Field>
        <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-ink-700 sm:col-span-6"><input type="checkbox" className="h-4 w-4 accent-ember-500" checked={f.featured} onChange={(e) => set("featured", e.target.checked)} /> Feature on the homepage</label>
      </div>
    </Modal>
  );
}
