import { Link } from "react-router-dom";
import { Compass } from "lucide-react";

export default function NotFound() {
  return (
    <div className="grid min-h-[80vh] place-items-center bg-sand-50 px-4 pt-20 text-center">
      <div>
        <Compass className="mx-auto h-14 w-14 text-ember-500" />
        <h1 className="mt-5 font-display text-5xl font-light">Off the map.</h1>
        <p className="mt-2 text-ink-500">We couldn't find that page, even with a very good guide.</p>
        <Link to="/tours" className="btn-primary mt-6">Back to the journeys</Link>
      </div>
    </div>
  );
}
