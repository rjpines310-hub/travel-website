import { lazy, useEffect, type ReactNode } from "react";
import { Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { ShieldAlert } from "lucide-react";
import { AdminLayout, PublicLayout } from "./components/Layouts";
import { useStore } from "./lib/store";
import type { UserType } from "./lib/types";
import Home from "./pages/Home";
import Tours from "./pages/Tours";
import TourDetail from "./pages/TourDetail";
import Booking from "./pages/Booking";
import Login from "./pages/Login";
import Account from "./pages/Account";
import NotFound from "./pages/NotFound";

// The console (and its charting library) only loads for staff who open it.
const Dashboard = lazy(() => import("./pages/admin/Dashboard"));
const AdminBookings = lazy(() => import("./pages/admin/Bookings"));
const AdminDepartures = lazy(() => import("./pages/admin/Departures"));
const AdminTours = lazy(() => import("./pages/admin/Tours"));
const AdminPayments = lazy(() => import("./pages/admin/Payments"));
const AdminCustomers = lazy(() => import("./pages/admin/Customers"));

function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const t = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: "smooth" }), 120);
      return () => clearTimeout(t);
    }
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [pathname, hash]);
  return null;
}

/** Fade/slide transition applied to every routed page. */
export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div className={className} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}>
      {children}
    </motion.div>
  );
}

function RequireRole({ roles, children }: { roles: UserType[]; children: ReactNode }) {
  const { user, actions } = useStore();
  const customerArea = !roles.includes("STAFF");
  const loc = useLocation();
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  if (!roles.includes(user.type))
    return (
      <div className="grid min-h-screen place-items-center bg-sand-50 p-6 text-center">
        <div className="card max-w-md p-10">
          <ShieldAlert className="mx-auto h-10 w-10 text-ember-500" />
          <h1 className="mt-4 font-display text-2xl">{customerArea ? "Traveller area" : "Staff area"}</h1>
          <p className="mt-2 text-sm text-ink-500">
            You're signed in as <b>{user.name}</b> ({user.type.toLowerCase()}).{" "}
            {customerArea ? "Bookings and trip management are done from a traveller account." : "The operations console is limited to Altura staff and administrators."}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {customerArea
              ? <button className="btn-primary" onClick={() => actions.loginAs("u-sofia")}>Continue as demo traveller</button>
              : <Link to="/account" className="btn-dark">My trips</Link>}
            <Link to={customerArea ? "/admin" : "/login"} className="btn-outline">{customerArea ? "Back to console" : "Switch account"}</Link>
          </div>
        </div>
      </div>
    );
  return <>{children}</>;
}

export default function App() {
  const loc = useLocation();
  return (
    <>
      <ScrollManager />
      <Routes location={loc}>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/tours" element={<Tours />} />
          <Route path="/tours/:slug" element={<TourDetail />} />
          <Route path="/book/:slug" element={<RequireRole roles={["CUSTOMER"]}><Booking /></RequireRole>} />
          <Route path="/account" element={<RequireRole roles={["CUSTOMER"]}><Account /></RequireRole>} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route path="/login" element={<Login />} />
        <Route path="/admin" element={<RequireRole roles={["ADMIN", "STAFF"]}><AdminLayout /></RequireRole>}>
          <Route index element={<Dashboard />} />
          <Route path="bookings" element={<AdminBookings />} />
          <Route path="departures" element={<AdminDepartures />} />
          <Route path="tours" element={<AdminTours />} />
          <Route path="payments" element={<AdminPayments />} />
          <Route path="customers" element={<AdminCustomers />} />
        </Route>
      </Routes>
    </>
  );
}
