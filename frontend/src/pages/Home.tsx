import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useScroll, useTransform } from "framer-motion";
import {
  ArrowRight, BadgeCheck, CalendarDays, ChevronDown, CircleCheck, Compass, CreditCard, Leaf, MapPin, Quote, Search, ShieldCheck, Sparkles, Users, Hourglass, ChevronLeft, ChevronRight,
} from "lucide-react";
import { Page } from "../App";
import { Scene } from "../components/Scene";
import { TourCard } from "../components/TourCard";
import { Counter, Reveal, Stars, Tabs } from "../components/ui";
import { useStore } from "../lib/store";
import { CATEGORY_META, REVIEWS } from "../lib/tours";
import { cn, fmtDate, money, relTime, seatsLeft, seatsTaken } from "../lib/utils";
import type { Category } from "../lib/types";

const HERO_WORDS = ["further", "slower", "deeper", "together"];

export default function Home() {
  const { db } = useStore();
  const featured = db.tours.filter((t) => t.featured && t.active);
  const [idx, setIdx] = useState(0);
  const [word, setWord] = useState(0);
  const heroRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ["start start", "end start"] });
  const textY = useTransform(scrollYProgress, [0, 1], [0, 160]);
  const textOpacity = useTransform(scrollYProgress, [0, 0.7], [1, 0]);

  useEffect(() => {
    const a = setInterval(() => setIdx((i) => (i + 1) % featured.length), 6500);
    const b = setInterval(() => setWord((i) => (i + 1) % HERO_WORDS.length), 2600);
    return () => { clearInterval(a); clearInterval(b); };
  }, [featured.length]);

  const hero = featured[idx] ?? db.tours[0];

  return (
    <Page>
      {/* ───────── HERO ───────── */}
      <section ref={heroRef} className="grain relative h-[100svh] min-h-[680px] overflow-hidden bg-ink-900">
        <AnimatePresence mode="sync">
          <motion.div key={hero.id} className="absolute inset-0" initial={{ opacity: 0, scale: 1.08 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1.6, ease: [0.16, 1, 0.3, 1] }}>
            <Scene palette={hero.scene} seed={Number(hero.id.slice(1)) * 11} progress={scrollYProgress} className="h-full w-full" label={hero.title} />
          </motion.div>
        </AnimatePresence>
        <div className="absolute inset-0 bg-gradient-to-b from-ink-950/55 via-ink-950/10 to-ink-950/80" />
        <div className="absolute inset-0 bg-gradient-to-r from-ink-950/50 via-ink-950/10 to-transparent" />

        <motion.div style={{ y: textY, opacity: textOpacity }} className="container-x relative flex h-full flex-col justify-center pb-24 pt-28">
          <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="eyebrow !text-ember-300">
            <Sparkles className="h-3.5 w-3.5" /> Small-group journeys · Max 16 travellers
          </motion.p>
          <h1 className="mt-5 max-w-4xl font-display text-[clamp(2.75rem,8vw,6.5rem)] font-light leading-[0.95] text-white">
            <motion.span className="block" initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}>Travel</motion.span>
            <span className="relative inline-flex h-[1.05em] overflow-hidden align-bottom">
              <AnimatePresence mode="wait">
                <motion.em key={HERO_WORDS[word]} className="text-gradient not-italic font-normal italic" initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "-100%" }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}>
                  {HERO_WORDS[word]}.
                </motion.em>
              </AnimatePresence>
            </span>
          </h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }} className="mt-6 max-w-xl text-base text-white/80 sm:text-lg">
            Expert-led journeys to the world's wildest corners — with local guides, hand-picked lodges and a booking process that's refreshingly human.
          </motion.p>

          <HeroSearch />

          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1 }} className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-white/80">
            <span className="flex items-center gap-2"><Stars value={5} /> <b className="text-white">4.9</b> from 3,200+ reviews</span>
            <span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-lagoon-300" /> Financially protected</span>
            <span className="flex items-center gap-2"><Leaf className="h-4 w-4 text-lagoon-300" /> Carbon-balanced</span>
          </motion.div>
        </motion.div>

        {/* Floating context card — the destination currently on screen */}
        <HeroFloatCard tourId={hero.id} />

        <div className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.25em] text-white/60 md:flex">
          Scroll <ChevronDown className="h-4 w-4 animate-bounce" />
        </div>
        <div className="absolute bottom-8 right-6 hidden gap-1.5 md:flex sm:right-10">
          {featured.map((t, i) => (
            <button key={t.id} onClick={() => setIdx(i)} aria-label={`Show ${t.title}`} className={cn("h-1.5 rounded-full transition-all duration-500", i === idx ? "w-8 bg-ember-400" : "w-1.5 bg-white/40 hover:bg-white/70")} />
          ))}
        </div>
      </section>

      {/* ───────── MARQUEE ───────── */}
      <div className="overflow-hidden border-b border-ink-100 bg-white py-5">
        <motion.div className="flex w-max gap-12 whitespace-nowrap font-display text-2xl text-ink-300" animate={{ x: ["0%", "-50%"] }} transition={{ duration: 40, repeat: Infinity, ease: "linear" }}>
          {[...db.tours, ...db.tours].map((t, i) => (
            <span key={i} className="flex items-center gap-12">{t.country} <span className="text-ember-400">✦</span></span>
          ))}
        </motion.div>
      </div>

      {/* ───────── STATS ───────── */}
      <section className="container-x grid grid-cols-2 gap-8 py-20 md:grid-cols-4">
        {[
          { n: 12, s: "", l: "Signature journeys", sub: "across 5 world regions" },
          { n: 4.9, s: "/5", d: 1, l: "Average rating", sub: "verified travellers" },
          { n: 11, s: "", l: "Avg. group size", sub: "never more than 16" },
          { n: 97, s: "%", l: "Departures guaranteed", sub: "in the last 12 months" },
        ].map((x, i) => (
          <Reveal key={x.l} delay={i * 0.08}>
            <p className="font-display text-5xl font-light text-ink-900 md:text-6xl"><Counter to={x.n} suffix={x.s} decimals={x.d ?? 0} /></p>
            <p className="mt-2 text-sm font-bold text-ink-800">{x.l}</p>
            <p className="text-xs text-ink-400">{x.sub}</p>
          </Reveal>
        ))}
      </section>

      <FeaturedSection />
      <CategoriesSection />
      <HowItWorks />
      <UpcomingDepartures />
      <Testimonials />

      {/* ───────── CTA ───────── */}
      <section className="container-x pb-24">
        <Reveal>
          <div className="grain relative overflow-hidden rounded-[2rem] bg-ink-900 px-6 py-16 text-center sm:px-16 sm:py-24">
            <div className="absolute inset-0 opacity-60"><Scene palette={db.tours[4].scene} seed={55} className="h-full w-full" /></div>
            <div className="absolute inset-0 bg-ink-950/50" />
            <div className="relative">
              <p className="eyebrow !text-ember-300">Northern lights season is here</p>
              <h2 className="mx-auto mt-4 max-w-2xl font-display text-4xl font-light text-white sm:text-6xl">Your next story starts with a single request.</h2>
              <p className="mx-auto mt-4 max-w-lg text-white/75">Reserve with no payment today. We confirm availability within 24 hours, then you secure your seats with a 25% deposit.</p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Link to="/tours" className="btn-primary btn-lg">Explore all journeys <ArrowRight className="h-4 w-4" /></Link>
                <Link to="/login" className="btn-glass btn-lg">Try the demo accounts</Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>
    </Page>
  );
}

function HeroSearch() {
  const nav = useNavigate();
  const { db } = useStore();
  const [q, setQ] = useState("");
  const [month, setMonth] = useState("");
  const [pax, setPax] = useState(2);
  const [focus, setFocus] = useState(false);
  const months = useMemo(() => {
    const out: { v: string; l: string }[] = [];
    for (let i = 0; i < 12; i++) { const dt = new Date(2026, 10 + i, 1); out.push({ v: `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`, l: dt.toLocaleString("en-US", { month: "long", year: "numeric" }) }); }
    return out;
  }, []);
  const suggestions = q.length > 0 ? db.tours.filter((t) => (t.title + t.country + t.region).toLowerCase().includes(q.toLowerCase())).slice(0, 4) : [];

  const go = (e?: React.FormEvent) => {
    e?.preventDefault();
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (month) p.set("month", month);
    if (pax) p.set("pax", String(pax));
    nav(`/tours?${p}`);
  };

  return (
    <motion.form onSubmit={go} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
      className="relative mt-10 grid w-full max-w-3xl grid-cols-1 gap-1 rounded-3xl bg-white/95 p-2 shadow-2xl backdrop-blur-xl sm:grid-cols-[1.4fr_1fr_0.8fr_auto] sm:rounded-full">
      <label className="relative flex items-center gap-3 rounded-full px-4 py-2.5 transition hover:bg-sand-100">
        <MapPin className="h-5 w-5 shrink-0 text-ember-500" />
        <span className="flex-1">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-ink-400">Where</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} onFocus={() => setFocus(true)} onBlur={() => setTimeout(() => setFocus(false), 150)} placeholder="Patagonia, Japan, safari…" className="w-full bg-transparent text-sm font-semibold text-ink-900 placeholder:font-normal placeholder:text-ink-300 focus:outline-none" />
        </span>
        <AnimatePresence>
          {focus && suggestions.length > 0 && (
            <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="absolute left-0 right-0 top-full z-20 mt-3 overflow-hidden rounded-2xl bg-white p-1.5 shadow-[var(--shadow-lift)]">
              {suggestions.map((t) => (
                <Link key={t.id} to={`/tours/${t.slug}`} className="flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-sand-50">
                  <span className="h-9 w-9 overflow-hidden rounded-lg"><Scene palette={t.scene} seed={Number(t.id.slice(1)) * 11} animated={false} className="h-full w-full" /></span>
                  <span><span className="block text-sm font-semibold text-ink-900">{t.title}</span><span className="text-xs text-ink-400">{t.country} · {t.durationDays} days</span></span>
                </Link>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </label>
      <label className="flex items-center gap-3 rounded-full px-4 py-2.5 transition hover:bg-sand-100">
        <CalendarDays className="h-5 w-5 shrink-0 text-ember-500" />
        <span className="flex-1">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-ink-400">When</span>
          <select value={month} onChange={(e) => setMonth(e.target.value)} className="w-full cursor-pointer bg-transparent text-sm font-semibold text-ink-900 focus:outline-none">
            <option value="">Any month</option>
            {months.map((m) => <option key={m.v} value={m.v}>{m.l}</option>)}
          </select>
        </span>
      </label>
      <div className="flex items-center gap-3 rounded-full px-4 py-2.5 transition hover:bg-sand-100">
        <Users className="h-5 w-5 shrink-0 text-ember-500" />
        <span className="flex-1">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-ink-400">Travellers</span>
          <span className="flex items-center gap-2">
            <button type="button" onClick={() => setPax((p) => Math.max(1, p - 1))} className="grid h-5 w-5 place-items-center rounded-full border border-ink-200 text-xs font-bold hover:border-ink-500" aria-label="Fewer travellers">−</button>
            <span className="w-4 text-center text-sm font-semibold">{pax}</span>
            <button type="button" onClick={() => setPax((p) => Math.min(8, p + 1))} className="grid h-5 w-5 place-items-center rounded-full border border-ink-200 text-xs font-bold hover:border-ink-500" aria-label="More travellers">+</button>
          </span>
        </span>
      </div>
      <button className="btn-primary h-full min-h-12 !rounded-full px-6"><Search className="h-4 w-4" /> <span>Search</span></button>
    </motion.form>
  );
}

function HeroFloatCard({ tourId }: { tourId: string }) {
  const { db, today } = useStore();
  const tour = db.tours.find((t) => t.id === tourId)!;
  const next = db.departures.filter((d) => d.tourId === tourId && new Date(d.startDate) > today && d.status !== "CANCELLED").sort((a, b) => a.startDate.localeCompare(b.startDate))[0];
  const left = next ? next.capacity - seatsTaken(next, db.bookings) : 0;
  const latest = db.bookings.find((b) => b.status === "PENDING_APPROVAL" || b.status === "CONFIRMED");
  const latestTour = latest && db.tours.find((t) => t.id === latest.tourId);
  const latestName = latest ? latest.travellers[0].firstName : "";
  return (
    <div className="absolute bottom-24 right-6 hidden xl:block xl:right-12">
      <AnimatePresence mode="wait">
        <motion.div key={tourId} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}>
          <Link to={`/tours/${tour.slug}`} className="block w-72 animate-float rounded-3xl border border-white/20 bg-white/10 p-5 text-white backdrop-blur-xl transition hover:bg-white/15">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-ember-300">Now showing</p>
            <p className="mt-1 font-display text-xl leading-tight">{tour.title}</p>
            <p className="mt-1 text-xs text-white/70">{tour.country} · {tour.durationDays} days · from {money(tour.basePrice)}</p>
            {next && (
              <div className="mt-4 rounded-2xl bg-white/10 p-3">
                <div className="flex justify-between text-xs"><span>Next: {fmtDate(next.startDate, "d MMM")}</span><b className={left <= 4 ? "text-ember-300" : ""}>{seatsLeft(left)}</b></div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/15">
                  <motion.div className="h-full rounded-full bg-ember-400" initial={{ width: 0 }} animate={{ width: `${((next.capacity - left) / next.capacity) * 100}%` }} transition={{ duration: 1.2, delay: 0.4 }} />
                </div>
              </div>
            )}
          </Link>
        </motion.div>
      </AnimatePresence>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 2 }} className="absolute -left-36 -top-16 flex items-center gap-2.5 rounded-2xl bg-white px-3.5 py-2.5 shadow-2xl" style={{ animation: "float 6s ease-in-out infinite", animationDelay: "-2s" }}>
        <span className="grid h-8 w-8 place-items-center rounded-full bg-emerald-100 text-emerald-600"><CircleCheck className="h-4 w-4" /></span>
        <span><span className="block text-xs font-bold text-ink-900">{latest?.status === "CONFIRMED" ? "Booking confirmed" : "New booking request"}</span><span className="block text-[11px] text-ink-400">{latestName} · {latestTour?.country} · {latest ? relTime(latest.createdAt) : ""}</span></span>
      </motion.div>
    </div>
  );
}

function SectionHead({ eyebrow, title, body, action }: { eyebrow: string; title: React.ReactNode; body?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
      <Reveal className="max-w-2xl">
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="mt-3 font-display text-4xl font-light leading-tight text-ink-900 sm:text-5xl">{title}</h2>
        {body && <p className="mt-3 text-ink-500">{body}</p>}
      </Reveal>
      {action && <Reveal delay={0.1}>{action}</Reveal>}
    </div>
  );
}

function FeaturedSection() {
  const { db } = useStore();
  const [cat, setCat] = useState<"All" | Category>("All");
  const list = db.tours.filter((t) => t.active && (cat === "All" ? t.featured : t.category === cat)).slice(0, 4);
  return (
    <section className="bg-sand-100/60 py-24">
      <div className="container-x">
        <SectionHead eyebrow="Signature journeys" title={<>Hand-crafted itineraries,<br className="hidden sm:block" /> <em className="italic text-ember-600">walked first</em> by our team.</>}
          action={<Link to="/tours" className="btn-outline">View all {db.tours.filter((t) => t.active).length} journeys <ArrowRight className="h-4 w-4" /></Link>} />
        <Tabs className="mb-8 w-fit max-w-full" value={cat} onChange={setCat}
          items={[{ value: "All", label: "Featured" }, ...(["Adventure", "Culture", "Coastal", "Wildlife", "Culinary", "Polar"] as Category[]).map((c) => ({ value: c, label: c }))]} />
        <motion.div layout className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <AnimatePresence mode="popLayout">
            {list.map((t, i) => <TourCard key={t.id} tour={t} index={i} />)}
          </AnimatePresence>
        </motion.div>
      </div>
    </section>
  );
}

function CategoriesSection() {
  const { db } = useStore();
  const cats = Object.keys(CATEGORY_META) as Category[];
  return (
    <section className="container-x py-24">
      <SectionHead eyebrow="Travel styles" title="Choose how you want to feel." body="Every journey is graded for pace and difficulty, so you always know what you're signing up for." />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
        {cats.map((c, i) => {
          const t = db.tours.find((x) => x.category === c) ?? db.tours[0];
          const count = db.tours.filter((x) => x.category === c && x.active).length;
          return (
            <Reveal key={c} delay={i * 0.06}>
              <Link to={`/tours?category=${c}`} className={cn("group relative block overflow-hidden rounded-3xl", i === 0 || i === 3 ? "aspect-[4/5] md:aspect-[4/3]" : "aspect-[4/5] md:aspect-[4/3]")}>
                <div className="absolute inset-0 transition-transform duration-[1.4s] ease-out group-hover:scale-110">
                  <Scene palette={t.scene} seed={i * 17 + 3} animated={false} className="h-full w-full" />
                </div>
                <div className="absolute inset-0 bg-gradient-to-t from-ink-950/80 via-ink-950/10 to-transparent transition-opacity group-hover:opacity-90" />
                <div className="absolute inset-x-0 bottom-0 p-5 text-white sm:p-6">
                  <p className="text-xs font-semibold text-white/70">{count} journey{count !== 1 && "s"}</p>
                  <p className="font-display text-2xl sm:text-3xl">{c}</p>
                  <p className="mt-1 hidden text-sm text-white/75 sm:block">{CATEGORY_META[c].blurb}</p>
                  <span className="mt-3 inline-flex translate-y-2 items-center gap-1.5 text-xs font-bold text-ember-300 opacity-0 transition-all duration-500 group-hover:translate-y-0 group-hover:opacity-100">Explore <ArrowRight className="h-3.5 w-3.5" /></span>
                </div>
              </Link>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}

function HowItWorks() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 75%", "end 60%"] });
  const scaleX = useTransform(scrollYProgress, [0, 1], [0, 1]);
  const steps = [
    { icon: Compass, title: "Request your seats", body: "Pick a departure and tell us who's travelling. No payment needed yet — seats are held for you instantly.", tag: "Pending approval" },
    { icon: Hourglass, title: "We confirm in 24h", body: "Our operations team checks lodges, permits and guides with local partners, then approves your request.", tag: "Approved" },
    { icon: CreditCard, title: "Secure with 25%", body: "Pay a 25% deposit by card (instant) or bank transfer (verified within a day). Balance is due 45 days out.", tag: "Awaiting payment" },
    { icon: BadgeCheck, title: "You're going!", body: "Your booking is confirmed. Once a departure hits its minimum group size, it's guaranteed to run.", tag: "Confirmed" },
  ];
  return (
    <section id="how" className="relative overflow-hidden bg-ink-900 py-24 text-white">
      <div className="pointer-events-none absolute -left-32 top-10 h-96 w-96 rounded-full bg-ember-500/15 blur-3xl" />
      <div className="pointer-events-none absolute -right-32 bottom-0 h-96 w-96 rounded-full bg-lagoon-500/15 blur-3xl" />
      <div className="container-x relative">
        <Reveal className="max-w-2xl">
          <p className="eyebrow !text-ember-300">How booking works</p>
          <h2 className="mt-3 font-display text-4xl font-light leading-tight sm:text-5xl">Real people, checking real availability.</h2>
          <p className="mt-3 text-white/60">Small groups mean limited lodges and permits. Rather than overbook, every request is reviewed by our team — and you only pay once it's confirmed.</p>
        </Reveal>
        <div ref={ref} className="relative mt-16">
          <div className="absolute left-0 right-0 top-7 hidden h-px bg-white/10 lg:block" />
          <motion.div style={{ scaleX }} className="absolute left-0 right-0 top-7 hidden h-px origin-left bg-gradient-to-r from-ember-400 to-lagoon-400 lg:block" />
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <Reveal key={s.title} delay={i * 0.12}>
                <div className="relative grid h-14 w-14 place-items-center rounded-2xl border border-white/15 bg-ink-800 text-ember-300 shadow-xl">
                  <s.icon className="h-6 w-6" />
                  <span className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full bg-ember-500 text-[11px] font-bold text-white">{i + 1}</span>
                </div>
                <h3 className="mt-6 font-display text-2xl">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/60">{s.body}</p>
                <span className="mt-4 inline-block rounded-full border border-white/15 px-2.5 py-1 text-[11px] font-semibold text-white/70">Status: {s.tag}</span>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function UpcomingDepartures() {
  const { db, today } = useStore();
  const rows = db.departures
    .filter((d) => new Date(d.startDate) > today && d.status !== "CANCELLED" && db.tours.find((t) => t.id === d.tourId)?.active)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .slice(0, 6);
  return (
    <section className="container-x py-24">
      <SectionHead eyebrow="Departing soon" title="Last seats on upcoming departures." action={<Link to="/tours" className="btn-outline">See all dates <ArrowRight className="h-4 w-4" /></Link>} />
      <div className="card divide-y divide-ink-100 overflow-hidden">
        {rows.map((d, i) => {
          const t = db.tours.find((x) => x.id === d.tourId)!;
          const taken = seatsTaken(d, db.bookings);
          const left = d.capacity - taken;
          const pct = (taken / d.capacity) * 100;
          return (
            <Reveal key={d.id} delay={i * 0.05} y={12}>
              <Link to={`/book/${t.slug}?dep=${d.id}`} className="group grid grid-cols-[auto_1fr_auto] items-center gap-4 px-4 py-4 transition hover:bg-sand-50 sm:grid-cols-[auto_1.6fr_1fr_1fr_auto] sm:px-6">
                <div className="w-14 text-center">
                  <p className="text-[11px] font-bold uppercase text-ember-600">{fmtDate(d.startDate, "MMM")}</p>
                  <p className="font-display text-3xl leading-none text-ink-900">{fmtDate(d.startDate, "d")}</p>
                </div>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-ink-900 group-hover:text-ember-600">{t.title}</p>
                  <p className="text-xs text-ink-400">{t.country} · {t.durationDays} days · Guide {d.guide}</p>
                </div>
                <div className="hidden sm:block">
                  <div className="flex justify-between text-xs"><span className="text-ink-500">{taken}/{d.capacity} booked</span><span className={cn("font-bold", left <= 3 ? "text-ember-600" : "text-ink-700")}>{left} left</span></div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink-100">
                    <motion.div className={cn("h-full rounded-full", pct > 75 ? "bg-ember-500" : "bg-lagoon-500")} initial={{ width: 0 }} whileInView={{ width: `${pct}%` }} viewport={{ once: true }} transition={{ duration: 1, delay: 0.2 }} />
                  </div>
                </div>
                <p className="hidden text-right font-display text-xl text-ink-900 sm:block">{money(d.price)}</p>
                <span className="grid h-9 w-9 place-items-center rounded-full border border-ink-200 transition group-hover:border-ember-500 group-hover:bg-ember-500 group-hover:text-white"><ArrowRight className="h-4 w-4" /></span>
              </Link>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}

function Testimonials() {
  const { db } = useStore();
  const [i, setI] = useState(0);
  useEffect(() => { const t = setInterval(() => setI((x) => (x + 1) % REVIEWS.length), 7000); return () => clearInterval(t); }, []);
  const r = REVIEWS[i];
  const tour = db.tours.find((t) => t.id === r.tourId);
  return (
    <section className="bg-sand-100/60 py-24">
      <div className="container-x grid items-center gap-12 lg:grid-cols-[1fr_1.4fr]">
        <Reveal>
          <p className="eyebrow">Traveller stories</p>
          <h2 className="mt-3 font-display text-4xl font-light text-ink-900 sm:text-5xl">“It felt deeply personal.”</h2>
          <p className="mt-3 text-ink-500">Over 3,200 verified reviews. 94% of our travellers book a second journey with us.</p>
          <div className="mt-8 flex gap-2">
            <button className="btn-outline !p-3" onClick={() => setI((x) => (x - 1 + REVIEWS.length) % REVIEWS.length)} aria-label="Previous review"><ChevronLeft className="h-4 w-4" /></button>
            <button className="btn-outline !p-3" onClick={() => setI((x) => (x + 1) % REVIEWS.length)} aria-label="Next review"><ChevronRight className="h-4 w-4" /></button>
          </div>
        </Reveal>
        <div className="relative min-h-[300px]">
          <AnimatePresence mode="wait">
            <motion.figure key={i} initial={{ opacity: 0, y: 20, rotate: -1 }} animate={{ opacity: 1, y: 0, rotate: 0 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              className="card relative p-8 sm:p-10">
              <Quote className="absolute right-8 top-8 h-12 w-12 text-sand-200" />
              <Stars value={r.rating} />
              <blockquote className="mt-5 font-display text-2xl font-light leading-snug text-ink-900 sm:text-3xl">“{r.text}”</blockquote>
              <figcaption className="mt-8 flex items-center justify-between gap-4">
                <span><b className="block text-ink-900">{r.name}</b><span className="text-sm text-ink-400">{r.from}</span></span>
                {tour && <Link to={`/tours/${tour.slug}`} className="text-right text-xs font-semibold text-ember-600 hover:underline">{tour.title} →</Link>}
              </figcaption>
            </motion.figure>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
