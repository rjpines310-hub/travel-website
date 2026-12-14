import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowUpRight, Clock, Heart, MapPin, Users } from "lucide-react";
import type { Tour } from "../lib/types";
import { cn, money, seatsLeft, seatsTaken, fmtDate } from "../lib/utils";
import { useStore } from "../lib/store";
import { Scene } from "./Scene";
import { Stars, useToast } from "./ui";

export function useNextDeparture(tourId: string) {
  const { db, today } = useStore();
  const deps = db.departures
    .filter((d) => d.tourId === tourId && new Date(d.startDate) > today && d.status !== "CANCELLED")
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  const next = deps[0];
  const left = next ? next.capacity - seatsTaken(next, db.bookings) : 0;
  return { next, left, count: deps.length };
}

export function WishButton({ tourId, className }: { tourId: string; className?: string }) {
  const { db, user, actions } = useStore();
  const toast = useToast();
  const nav = useNavigate();
  const on = !!user && (db.wishlist[user.id] ?? []).includes(tourId);
  return (
    <motion.button
      whileTap={{ scale: 0.8 }}
      aria-label={on ? "Remove from wishlist" : "Save to wishlist"}
      onClick={(e) => {
        e.preventDefault(); e.stopPropagation();
        const r = actions.toggleWishlist(tourId);
        if (!r.ok) { toast({ tone: "info", title: "Sign in to save trips", body: r.error }); nav("/login"); return; }
        toast({ tone: "success", title: on ? "Removed from wishlist" : "Saved to your wishlist" });
      }}
      className={cn("grid h-9 w-9 place-items-center rounded-full bg-white/90 shadow-md backdrop-blur transition hover:scale-110", className)}>
      <Heart className={cn("h-4 w-4 transition", on ? "fill-rose-500 text-rose-500" : "text-ink-700")} />
    </motion.button>
  );
}

export function TourCard({ tour, index = 0, layout = "grid" }: { tour: Tour; index?: number; layout?: "grid" | "list" }) {
  const { next, left } = useNextDeparture(tour.id);
  const lowSeats = next && left > 0 && left <= 4;

  return (
    <motion.div layout initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.5, delay: Math.min(index, 8) * 0.05, ease: [0.16, 1, 0.3, 1] }}>
      <Link to={`/tours/${tour.slug}`}
        className={cn("group card relative flex overflow-hidden transition-all duration-500 hover:-translate-y-1.5 hover:shadow-[var(--shadow-lift)]",
          layout === "grid" ? "flex-col" : "flex-col sm:flex-row")}>
        <div className={cn("relative overflow-hidden", layout === "grid" ? "aspect-[4/3]" : "aspect-[4/3] sm:aspect-auto sm:w-80 sm:shrink-0")}>
          <div className="absolute inset-0 transition-transform duration-[1.2s] ease-out group-hover:scale-110">
            <Scene palette={tour.scene} seed={Number(tour.id.slice(1)) * 11} className="h-full w-full" animated={false} label={`${tour.title} illustration`} />
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-ink-950/60 via-transparent to-transparent" />
          <div className="absolute left-3 top-3 flex gap-1.5">
            <span className="rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold text-ink-800 backdrop-blur">{tour.category}</span>
            {lowSeats && <span className="rounded-full bg-ember-500 px-2.5 py-1 text-[11px] font-bold text-white">{seatsLeft(left)}</span>}
          </div>
          <WishButton tourId={tour.id} className="absolute right-3 top-3" />
          <div className="absolute bottom-3 left-4 flex items-center gap-1.5 text-xs font-semibold text-white">
            <MapPin className="h-3.5 w-3.5" /> {tour.country}
          </div>
        </div>

        <div className="flex flex-1 flex-col p-5">
          <div className="mb-2 flex items-center gap-2 text-xs text-ink-500">
            <Stars value={tour.rating} /> <b className="text-ink-800">{tour.rating.toFixed(1)}</b> <span>({tour.reviewCount})</span>
          </div>
          <h3 className="font-display text-xl leading-snug text-ink-900 transition-colors group-hover:text-ember-600">{tour.title}</h3>
          <p className={cn("mt-1.5 text-sm text-ink-500", layout === "grid" && "line-clamp-2")}>{tour.tagline}</p>
          <div className="mb-5 mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium text-ink-500">
            <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{tour.durationDays} days</span>
            <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" />Max {tour.maxGroup}</span>
            <span>{tour.difficulty}</span>
          </div>
          <div className="mt-auto flex items-end justify-between border-t border-ink-100 pt-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">From</p>
              <p className="font-display text-2xl text-ink-900">{money(tour.basePrice)}<span className="ml-1 font-sans text-xs text-ink-400">/ person</span></p>
              {next && <p className="text-[11px] text-ink-400">Next: {fmtDate(next.startDate, "d MMM yyyy")}</p>}
            </div>
            <span className="grid h-10 w-10 place-items-center rounded-full bg-ink-900 text-white transition-all duration-500 group-hover:rotate-45 group-hover:bg-ember-500">
              <ArrowUpRight className="h-5 w-5" />
            </span>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
