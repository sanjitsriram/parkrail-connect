import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { VEHICLE_TYPES, SEED_LOCATION_ID, formatINR } from "@/lib/parkrail";
import { Button } from "@/components/ui/button";
import { MapPin, ArrowRight, Train, Bell } from "lucide-react";

export default function Home() {
  const { user, isAdmin, isStaff } = useAuth();
  const [location, setLocation] = useState<any>(null);
  const [pricing, setPricing] = useState<any[]>([]);
  const [availability, setAvailability] = useState<Record<string, { available: number; total: number }>>({});
  const [profile, setProfile] = useState<any>(null);

  useEffect(() => {
    (async () => {
      const [{ data: loc }, { data: pr }, { data: slots }, { data: bookings }] = await Promise.all([
        supabase.from("locations").select("*").eq("id", SEED_LOCATION_ID).single(),
        supabase.from("pricing").select("*").eq("location_id", SEED_LOCATION_ID),
        supabase.from("slots").select("id, vehicle_type, status").eq("location_id", SEED_LOCATION_ID),
        supabase.from("bookings").select("slot_id, status").in("status", ["reserved","active","overdue"]),
      ]);
      setLocation(loc);
      setPricing(pr ?? []);
      const occupied = new Set((bookings ?? []).map((b: any) => b.slot_id));
      const acc: Record<string, { available: number; total: number }> = {};
      (slots ?? []).forEach((s: any) => {
        acc[s.vehicle_type] ??= { available: 0, total: 0 };
        acc[s.vehicle_type].total++;
        if (s.status === "available" && !occupied.has(s.id)) acc[s.vehicle_type].available++;
      });
      setAvailability(acc);
      if (user) {
        const { data: p } = await supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle();
        setProfile(p);
      }
    })();
  }, [user]);

  const greeting = profile?.full_name?.split(" ")[0] ?? user?.email?.split("@")[0] ?? "there";

  // Role-based redirect: admins → /admin, staff → /staff
  if (isAdmin) return <Navigate to="/admin" replace />;
  if (isStaff) return <Navigate to="/staff" replace />;

  return (
    <div className="container py-6 md:py-10 max-w-5xl">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Hello, {greeting}</p>
          <h1 className="font-display text-2xl md:text-3xl font-bold mt-0.5">Where are you parking today?</h1>
        </div>
        <Link to="/notifications" className="h-10 w-10 rounded-full bg-card border border-border flex items-center justify-center hover:bg-muted transition">
          <Bell className="h-4 w-4" />
        </Link>
      </header>

      {/* Featured location */}
      <section className="mt-6 pr-card-elevated overflow-hidden">
        <div className="aspect-[16/7] relative bg-muted">
          {location?.image_url && <img src={location.image_url} alt={location.name} className="w-full h-full object-cover" />}
          <div className="absolute inset-0 bg-gradient-to-t from-primary/85 via-primary/20 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 p-5 text-primary-foreground">
            <div className="pr-chip-accent !bg-accent/25 !text-accent !backdrop-blur"><Train className="h-3 w-3" /> Featured junction</div>
            <h2 className="font-display text-2xl font-bold mt-2">{location?.name ?? "Loading…"}</h2>
            <p className="text-sm flex items-center gap-1.5 mt-1 opacity-90"><MapPin className="h-3.5 w-3.5" /> {location?.address}</p>
          </div>
        </div>
        <div className="p-5 flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground">Live availability across all vehicles</p>
            <p className="font-display text-lg font-bold mt-0.5">
              {Object.values(availability).reduce((a, b) => a + b.available, 0)} / {Object.values(availability).reduce((a, b) => a + b.total, 0)} slots free
            </p>
          </div>
          <Link to="/book"><Button className="bg-accent text-accent-foreground hover:bg-accent/90 h-11 px-5">Book now <ArrowRight className="h-4 w-4" /></Button></Link>
        </div>
      </section>

      {/* Vehicle types */}
      <section className="mt-8">
        <div className="flex items-end justify-between mb-3">
          <h3 className="font-display text-lg font-semibold">Pick a vehicle type</h3>
          <Link to="/book" className="text-xs text-accent font-medium">View all →</Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {VEHICLE_TYPES.map(({ value, label, icon: Icon }) => {
            const av = availability[value] ?? { available: 0, total: 0 };
            const price = pricing.find(p => p.vehicle_type === value);
            return (
              <Link key={value} to={`/book?type=${value}`} className="pr-card p-4 hover:border-accent/50 hover:-translate-y-0.5 transition-all">
                <div className="flex items-center justify-between">
                  <div className="h-10 w-10 rounded-xl bg-accent/15 flex items-center justify-center">
                    <Icon className="h-5 w-5 text-accent" />
                  </div>
                  <span className={`text-xs font-semibold ${av.available > 0 ? "text-success" : "text-destructive"}`}>
                    {av.available > 0 ? `${av.available} free` : "Full"}
                  </span>
                </div>
                <div className="mt-3">
                  <p className="font-display font-semibold">{label}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {price ? `${formatINR(price.price_per_day)} / day` : "—"} · {av.total} slots
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="mt-8 grid md:grid-cols-2 gap-3">
        <Link to="/bookings" className="pr-card p-5 flex items-center justify-between hover:border-accent/50 transition">
          <div>
            <p className="font-display font-semibold">My bookings</p>
            <p className="text-xs text-muted-foreground mt-0.5">Upcoming, active & past</p>
          </div>
          <ArrowRight className="h-4 w-4 text-muted-foreground" />
        </Link>
        <Link to="/profile" className="pr-card p-5 flex items-center justify-between hover:border-accent/50 transition">
          <div>
            <p className="font-display font-semibold">My vehicles</p>
            <p className="text-xs text-muted-foreground mt-0.5">Save plates for faster booking</p>
          </div>
          <ArrowRight className="h-4 w-4 text-muted-foreground" />
        </Link>
      </section>
    </div>
  );
}
