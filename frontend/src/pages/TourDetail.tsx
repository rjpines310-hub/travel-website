import { useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AnimatePresence, motion, useScroll, useTransform } from "framer-motion";
import { ArrowLeft, BadgeCheck, Check, ChevronDown, Clock, Gauge, MapPin, Minus, Plus, ShieldCheck, Users, Info, CalendarDays } from "lucide-react";
import { Page } from "../App";
import { Scene } from "../components/Scene";
import { TourCard, WishButton } from "../components/TourCard";
import { DepartureBadge, Reveal, Stars } from "../components/ui";
import { useStore } from "../lib/store";
import { REVIEWS } from "../lib/tours";
import { DEPOSIT_RATE, cn, daysUntil, fmtRange, money, priceBooking, seatsLeft, seatsTaken } from "../lib/utils";
import NotFound from "./NotFound";

export default function TourDetail() {
  const { slug } = useParams();
  const { db, today } = useStore();
  const tour = db.tours.find((t) => t.slug === slug);
  const heroRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ["start start", "end start"] });
  const titleY = useTransform(scrollYProgress, [0, 1], [0, 120]);

  const departures = useMemo(() => tour ? db.departures
    .filter((d) => d.tourId === tour.id && new Date(d.startDate) > today && d.status !== "CANCELLED")
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .map((d) => ({ ...d, left: d.capacity - seatsTaken(d, db.bookings) })) : [], [db, tour, today]);

  const firstOpen = departures.find((d) => d.left >= 2) ?? departures.find((d) => d.left > 0);
  const [depId, setDepId] = useState<string | undefined>(firstOpen?.id);
  const [pax, setPax] = useState(2);
  const [singles, setSingles] = useState(0);
  const [openDay, setOpenDay] = useState(0);
  const nav = useNavigate();

  if (!tour) return <NotFound />;
  const dep = departures.find((d) => d.id === depId) ?? firstOpen;
  const maxPax = dep ? Math.min(dep.left, 8) : 8;
  const effPax = Math.min(pax, Math.max(1, maxPax));
  const price = priceBooking(dep?.price ?? tour.basePrice, effPax, Math.min(singles, effPax), tour.singleSupplement, dep ? daysUntil(dep.startDate) : Infinity);
  const review = REVIEWS.find((r) => r.tourId === tour.id);
  const similar = db.tours.filter((t) => t.id !== tour.id && t.active && (t.category === tour.category || t.region === tour.region)).slice(0, 3);

  return (
    <Page>
      {/* Hero */}
      <section ref={heroRef} className="grain relative h-[78svh] min-h-[560px] overflow-hidden bg-ink-900">
        <Scene palette={tour.scene} seed={Number(tour.id.slice(1)) * 11} progress={scrollYProgress} className="absolute inset-0 h-full w-full" label={tour.title} />
        <div className="absolute inset-0 bg-gradient-to-b from-ink-950/50 via-transparent to-ink-950/85" />
        <motion.div style={{ y: titleY }} className="container-x relative flex h-full flex-col justify-end pb-14">
          <Link to="/tours" className="mb-auto mt-28 inline-flex w-fit items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur hover:bg-white/20"><ArrowLeft className="h-3.5 w-3.5" /> All journeys</Link>
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-ember-500 px-3 py-1 text-xs font-bold text-white">{tour.category}</span>
              <span className="flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white backdrop-blur"><MapPin className="h-3.5 w-3.5" />{tour.country}</span>
            </div>
            <h1 className="mt-4 max-w-4xl font-display text-[clamp(2.4rem,6vw,5rem)] font-light leading-[1] text-white">{tour.title}</h1>
            <p className="mt-4 max-w-2xl text-lg text-white/80">{tour.tagline}</p>
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-white/85">
              <span className="flex items-center gap-2"><Stars value={tour.rating} /> <b>{tour.rating.toFixed(1)}</b> ({tour.reviewCount} reviews)</span>
              <span className="flex items-center gap-1.5"><Clock className="h-4 w-4" /> {tour.durationDays} days</span>
              <span className="flex items-center gap-1.5"><Users className="h-4 w-4" /> Max {tour.maxGroup}</span>
              <span className="flex items-center gap-1.5"><Gauge className="h-4 w-4" /> {tour.difficulty}</span>
            </div>
          </motion.div>
        </motion.div>
      </section>

      <div className="container-x grid gap-12 py-14 lg:grid-cols-[1fr_380px]">
        <div className="min-w-0 space-y-16">
          {/* Highlights */}
          <Reveal>
            <p className="eyebrow">Why you'll love it</p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {tour.highlights.map((h, i) => (
                <motion.div key={h} whileHover={{ y: -4 }} className="card flex items-start gap-3 p-5">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-sand-100 font-display text-lg text-ember-600">{i + 1}</span>
                  <p className="text-sm font-semibold leading-relaxed text-ink-800">{h}</p>
                </motion.div>
              ))}
            </div>
          </Reveal>

          {/* Itinerary */}
          <Reveal>
            <h2 className="font-display text-3xl font-light sm:text-4xl">Day-by-day itinerary</h2>
            <div className="relative mt-8">
              <div className="absolute bottom-4 left-[19px] top-4 w-px bg-ink-100" />
              {tour.itinerary.map((d, i) => (
                <div key={i} className="relative pb-3 pl-14">
                  <span className={cn("absolute left-0 top-2 grid h-10 w-10 place-items-center rounded-full text-[11px] font-bold ring-4 ring-sand-50 transition-colors", openDay === i ? "bg-ember-500 text-white" : "bg-white text-ink-600 border border-ink-200")}>{d.day}</span>
                  <button onClick={() => setOpenDay(openDay === i ? -1 : i)} className={cn("w-full rounded-2xl border p-4 text-left transition", openDay === i ? "border-ember-300 bg-white shadow-[var(--shadow-soft)]" : "border-transparent hover:bg-white")}>
                    <span className="flex items-center justify-between gap-3">
                      <span><span className="text-[11px] font-bold uppercase tracking-wider text-ink-400">Day {d.day}</span><span className="block font-semibold text-ink-900">{d.title}</span></span>
                      <ChevronDown className={cn("h-4 w-4 shrink-0 text-ink-400 transition-transform", openDay === i && "rotate-180")} />
                    </span>
                    <AnimatePresence initial={false}>
                      {openDay === i && (
                        <motion.p initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden text-sm leading-relaxed text-ink-500">
                          <span className="block pt-2">{d.detail}</span>
                        </motion.p>
                      )}
                    </AnimatePresence>
                  </button>
                </div>
              ))}
            </div>
          </Reveal>

          {/* Inclusions */}
          <Reveal>
            <h2 className="font-display text-3xl font-light sm:text-4xl">What's included</h2>
            <ul className="mt-6 grid gap-3 sm:grid-cols-2">
              {tour.inclusions.map((x) => (
                <li key={x} className="flex items-start gap-3 text-sm text-ink-700"><span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-lagoon-500/10 text-lagoon-600"><Check className="h-3.5 w-3.5" /></span>{x}</li>
              ))}
            </ul>
          </Reveal>

          {/* Departures table */}
          <Reveal>
            <div id="dates" className="flex flex-wrap items-end justify-between gap-2">
              <h2 className="font-display text-3xl font-light sm:text-4xl">Dates & availability</h2>
              <p className="text-xs text-ink-400">Guaranteed once {tour.minToGuarantee} travellers are confirmed</p>
            </div>
            <div className="card mt-6 divide-y divide-ink-100 overflow-hidden">
              {departures.length === 0 && <p className="p-8 text-center text-sm text-ink-500">No upcoming departures — check back soon.</p>}
              {departures.map((d) => (
                <button key={d.id} disabled={d.left <= 0} onClick={() => setDepId(d.id)}
                  className={cn("grid w-full grid-cols-[1fr_auto] items-center gap-3 px-5 py-4 text-left transition sm:grid-cols-[1.5fr_1fr_1fr_auto]", dep?.id === d.id ? "bg-ember-300/10" : "hover:bg-sand-50", d.left <= 0 && "cursor-not-allowed opacity-50")}>
                  <span>
                    <span className="block font-semibold text-ink-900">{fmtRange(d.startDate, d.endDate)}</span>
                    <span className="text-xs text-ink-400">Guide: {d.guide}</span>
                  </span>
                  <span className="hidden sm:block"><DepartureBadge s={d.status} /></span>
                  <span className={cn("hidden text-sm font-semibold sm:block", d.left <= 3 ? "text-ember-600" : "text-ink-600")}>{d.left <= 0 ? "Sold out" : seatsLeft(d.left)}</span>
                  <span className="flex items-center gap-3">
                    <span className="font-display text-lg">{money(d.price)}</span>
                    <span className={cn("grid h-5 w-5 place-items-center rounded-full border-2 transition", dep?.id === d.id ? "border-ember-500 bg-ember-500" : "border-ink-200")}>{dep?.id === d.id && <Check className="h-3 w-3 text-white" />}</span>
                  </span>
                </button>
              ))}
            </div>
          </Reveal>

          {/* Policy + review */}
          <div className="grid gap-6 md:grid-cols-2">
            <Reveal className="card p-6">
              <p className="flex items-center gap-2 font-semibold"><ShieldCheck className="h-5 w-5 text-lagoon-500" /> Flexible cancellation</p>
              <ul className="mt-4 space-y-2.5 text-sm text-ink-600">
                <li className="flex justify-between"><span>60+ days before</span><b className="text-ink-900">90% refund</b></li>
                <li className="flex justify-between"><span>30–59 days before</span><b className="text-ink-900">50% refund</b></li>
                <li className="flex justify-between"><span>Under 30 days</span><b className="text-ink-900">Non-refundable</b></li>
                <li className="flex justify-between"><span>We cancel the departure</span><b className="text-emerald-700">100% refund</b></li>
              </ul>
            </Reveal>
            {review && (
              <Reveal delay={0.1} className="card bg-ink-900 p-6 text-white">
                <Stars value={review.rating} />
                <p className="mt-3 font-display text-lg font-light leading-snug">“{review.text}”</p>
                <p className="mt-4 text-sm text-white/60">— {review.name}, {review.from}</p>
              </Reveal>
            )}
          </div>
        </div>

        {/* Booking widget */}
        <aside>
          <div className="sticky top-24">
            <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="card overflow-hidden">
              <div className="flex items-start justify-between border-b border-ink-100 p-6">
                <div>
                  <p className="text-xs font-semibold text-ink-400">From</p>
                  <p className="font-display text-4xl text-ink-900">{money(dep?.price ?? tour.basePrice)}</p>
                  <p className="text-xs text-ink-400">per person · twin share</p>
                </div>
                <WishButton tourId={tour.id} className="!bg-sand-100" />
              </div>
              <div className="space-y-5 p-6">
                <div>
                  <span className="field-label flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" /> Departure</span>
                  <select className="input" value={dep?.id ?? ""} onChange={(e) => setDepId(e.target.value)} disabled={!departures.length}>
                    {departures.map((d) => <option key={d.id} value={d.id} disabled={d.left <= 0}>{fmtRange(d.startDate, d.endDate)} — {d.left <= 0 ? "sold out" : `${d.left} left`}</option>)}
                  </select>
                  {dep && dep.left <= 4 && dep.left > 0 && <p className="mt-1.5 text-xs font-semibold text-ember-600">Only {seatsLeft(dep.left)} on this date</p>}
                </div>
                <Stepper label="Travellers" value={effPax} min={1} max={maxPax} onChange={(v) => { setPax(v); setSingles((s) => Math.min(s, v)); }} />
                <Stepper label={`Single rooms (+${money(tour.singleSupplement)} each)`} value={Math.min(singles, effPax)} min={0} max={effPax} onChange={setSingles} />

                <div className="space-y-2 rounded-2xl bg-sand-50 p-4 text-sm">
                  <Row l={`${money(dep?.price ?? tour.basePrice)} × ${effPax} traveller${effPax > 1 ? "s" : ""}`} r={money(price.subtotal)} />
                  {price.supplements > 0 && <Row l="Single supplements" r={money(price.supplements)} />}
                  <div className="my-2 h-px bg-ink-100" />
                  <Row l={<b>Total</b>} r={<motion.b key={price.total} initial={{ scale: 1.15, color: "#d9823a" }} animate={{ scale: 1, color: "#0b1d2a" }} className="font-display text-lg">{money(price.total)}</motion.b>} />
                  <Row l={<span className="text-ink-500">{price.fullDue ? "Due in full after approval" : `Deposit due after approval (${DEPOSIT_RATE * 100}%)`}</span>} r={<b className="text-ember-600">{money(price.deposit)}</b>} />
                </div>

                <button disabled={!dep} className="btn-primary btn-lg w-full"
                  onClick={() => dep && nav(`/book/${tour.slug}?dep=${dep.id}&pax=${effPax}&singles=${Math.min(singles, effPax)}`)}>
                  Request to book
                </button>
                <p className="flex items-start gap-2 text-xs text-ink-500"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" /> No payment today. We confirm availability within 24h{dep ? ` — ${daysUntil(dep.startDate)} days until departure` : ""}.</p>
              </div>
              <div className="flex items-center gap-2 border-t border-ink-100 bg-sand-50 px-6 py-3 text-xs text-ink-500"><BadgeCheck className="h-4 w-4 text-lagoon-500" /> Price-match guarantee & financial protection</div>
            </motion.div>
          </div>
        </aside>
      </div>

      {similar.length > 0 && (
        <section className="bg-sand-100/60 py-20">
          <div className="container-x">
            <h2 className="mb-8 font-display text-3xl font-light sm:text-4xl">You might also love</h2>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{similar.map((t, i) => <TourCard key={t.id} tour={t} index={i} />)}</div>
          </div>
        </section>
      )}
    </Page>
  );
}

const Row = ({ l, r }: { l: React.ReactNode; r: React.ReactNode }) => <div className="flex items-center justify-between gap-3"><span className="text-ink-600">{l}</span><span>{r}</span></div>;

export function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm font-semibold text-ink-700">{label}</span>
      <span className="flex items-center gap-3">
        <button type="button" disabled={value <= min} onClick={() => onChange(value - 1)} className="grid h-8 w-8 place-items-center rounded-full border border-ink-200 transition hover:border-ink-600 disabled:opacity-30" aria-label={`Decrease ${label}`}><Minus className="h-3.5 w-3.5" /></button>
        <motion.span key={value} initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="w-5 text-center font-bold">{value}</motion.span>
        <button type="button" disabled={value >= max} onClick={() => onChange(value + 1)} className="grid h-8 w-8 place-items-center rounded-full border border-ink-200 transition hover:border-ink-600 disabled:opacity-30" aria-label={`Increase ${label}`}><Plus className="h-3.5 w-3.5" /></button>
      </span>
    </div>
  );
}
