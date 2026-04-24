import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { SEED_LOCATION_ID, formatINR, vehicleLabel } from "@/lib/parkrail";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Activity, IndianRupee, ParkingSquare, AlertTriangle, Download, Wrench } from "lucide-react";
import { format, startOfDay, startOfWeek, startOfMonth } from "date-fns";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export default function Admin() {
  const [slots, setSlots] = useState<any[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [pricing, setPricing] = useState<any[]>([]);
  const [staffEmail, setStaffEmail] = useState("");

  const load = async () => {
    const [{ data: sl }, { data: bk }, { data: pay }, { data: pr }] = await Promise.all([
      supabase.from("slots").select("*").eq("location_id", SEED_LOCATION_ID).order("code"),
      supabase.from("bookings").select("*, slots(code, vehicle_type), vehicles(plate), profiles(full_name)").order("created_at", { ascending: false }).limit(200),
      supabase.from("payments").select("*").eq("status", "succeeded"),
      supabase.from("pricing").select("*").eq("location_id", SEED_LOCATION_ID),
    ]);
    setSlots(sl ?? []); setBookings(bk ?? []); setPayments(pay ?? []); setPricing(pr ?? []);
  };
  useEffect(() => { load(); }, []);

  const occupiedIds = useMemo(() => new Set(bookings.filter(b => ["reserved","active","overdue"].includes(b.status)).map(b => b.slot_id)), [bookings]);
  const total = slots.length;
  const maint = slots.filter(s => s.status === "maintenance").length;
  const occupied = slots.filter(s => occupiedIds.has(s.id) && s.status === "available").length;
  const available = total - occupied - maint;

  const sumSince = (d: Date) => payments.filter(p => new Date(p.created_at) >= d).reduce((a, p) => a + Number(p.amount), 0);
  const today = sumSince(startOfDay(new Date()));
  const week = sumSince(startOfWeek(new Date()));
  const month = sumSince(startOfMonth(new Date()));

  const overdue = bookings.filter(b => b.status === "overdue" || (["reserved","active"].includes(b.status) && new Date(b.end_at) < new Date()));

  const toggleMaintenance = async (s: any) => {
    const newStatus = s.status === "maintenance" ? "available" : "maintenance";
    const { error } = await supabase.from("slots").update({ status: newStatus }).eq("id", s.id);
    if (error) return toast.error(error.message);
    load();
  };

  const updatePrice = async (id: string, value: string) => {
    await supabase.from("pricing").update({ price_per_day: Number(value) }).eq("id", id);
    toast.success("Pricing updated");
    load();
  };

  const inviteStaff = async () => {
    if (!staffEmail.trim()) return;
    const { data: prof } = await supabase.from("profiles").select("id, full_name").ilike("full_name", `%${staffEmail}%`).limit(1).maybeSingle();
    // simplified: lookup by full_name OR ask user to share user id; for v1 we use email-as-name fallback
    if (!prof) return toast.error("User not found. They must sign up first.");
    const { error } = await supabase.from("user_roles").insert({ user_id: prof.id, role: "staff" });
    if (error) return toast.error(error.message);
    toast.success("Staff role granted");
    setStaffEmail("");
  };

  const exportCSV = () => {
    const rows = [["id","user","vehicle","slot","start","end","status","amount"], ...bookings.map(b => [
      b.id, b.profiles?.full_name ?? "", b.vehicles?.plate ?? "", b.slots?.code ?? "",
      b.start_at, b.end_at, b.status, b.amount,
    ])];
    const csv = rows.map(r => r.map(c => `"${String(c ?? "").replace(/"/g,'""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `parkrail-bookings-${Date.now()}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="container py-6 md:py-10 max-w-6xl">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold">Admin dashboard</h1>
          <p className="text-sm text-muted-foreground">KSR Bengaluru Junction</p>
        </div>
        <Button variant="outline" onClick={exportCSV}><Download className="h-4 w-4" /> Export CSV</Button>
      </div>

      <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-3">
        <Kpi icon={ParkingSquare} label="Total slots" value={total} />
        <Kpi icon={Activity} label="Available / Occupied" value={`${available} / ${occupied}`} />
        <Kpi icon={IndianRupee} label="Revenue today" value={formatINR(today)} />
        <Kpi icon={AlertTriangle} label="Overdue / overstay" value={overdue.length} accent={overdue.length > 0} />
      </div>

      <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-3">
        <Kpi label="This week" value={formatINR(week)} />
        <Kpi label="This month" value={formatINR(month)} />
        <Kpi label="Maintenance" value={maint} />
        <Kpi label="Bookings (200 latest)" value={bookings.length} />
      </div>

      <Tabs defaultValue="slots" className="mt-8">
        <TabsList>
          <TabsTrigger value="slots">Slots</TabsTrigger>
          <TabsTrigger value="overdue">Overdue</TabsTrigger>
          <TabsTrigger value="pricing">Pricing</TabsTrigger>
          <TabsTrigger value="staff">Staff</TabsTrigger>
        </TabsList>

        <TabsContent value="slots" className="mt-4">
          <div className="pr-card p-5">
            <div className="flex gap-3 text-xs mb-3">
              <Legend color="bg-success" label="Available" />
              <Legend color="bg-accent" label="Occupied / reserved" />
              <Legend color="bg-warning" label="Maintenance" />
            </div>
            <div className="grid grid-cols-6 sm:grid-cols-10 md:grid-cols-12 gap-2">
              {slots.map(s => {
                const occ = occupiedIds.has(s.id);
                const maintn = s.status === "maintenance";
                return (
                  <button key={s.id} onClick={() => toggleMaintenance(s)} title="Click to toggle maintenance"
                    className={cn("aspect-square rounded-lg text-[10px] font-bold flex flex-col items-center justify-center border transition",
                      maintn ? "bg-warning/30 border-warning text-foreground" :
                      occ ? "bg-accent/25 border-accent" :
                      "bg-success/15 border-success/40")}>
                    {s.code}
                    <span className="text-[8px] font-normal opacity-70">{s.vehicle_type}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="overdue" className="mt-4">
          <div className="pr-card divide-y divide-border">
            {overdue.length === 0 && <div className="p-8 text-center text-sm text-muted-foreground">No overdue bookings.</div>}
            {overdue.map(b => (
              <div key={b.id} className="p-4 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-sm">{b.profiles?.full_name ?? "—"} · {b.vehicles?.plate}</p>
                  <p className="text-xs text-muted-foreground">Slot {b.slots?.code} · ended {format(new Date(b.end_at), "dd MMM, p")}</p>
                </div>
                <span className="pr-chip-accent !bg-warning/20 !text-warning">{b.status}</span>
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="pricing" className="mt-4">
          <div className="pr-card p-5 space-y-3">
            {pricing.map(p => (
              <div key={p.id} className="grid grid-cols-3 gap-3 items-center">
                <div className="font-medium">{vehicleLabel(p.vehicle_type)}</div>
                <Input type="number" defaultValue={p.price_per_day} onBlur={(e) => updatePrice(p.id, e.target.value)} />
                <span className="text-xs text-muted-foreground">{p.grace_minutes} min grace</span>
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="staff" className="mt-4">
          <div className="pr-card p-5">
            <p className="text-sm text-muted-foreground mb-2">Grant the <span className="font-semibold text-foreground">staff</span> role to a registered user (search by name).</p>
            <div className="flex gap-2">
              <Input placeholder="Search by full name…" value={staffEmail} onChange={e => setStaffEmail(e.target.value)} />
              <Button onClick={inviteStaff} className="bg-accent text-accent-foreground">Grant staff</Button>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Kpi({ icon: Icon, label, value, accent }: { icon?: any; label: string; value: any; accent?: boolean }) {
  return (
    <div className={cn("pr-card p-4", accent && "border-warning/60")}>
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">{label}</p>
        {Icon && <Icon className="h-4 w-4 text-muted-foreground" />}
      </div>
      <p className="font-display text-xl md:text-2xl font-bold mt-1">{value}</p>
    </div>
  );
}
function Legend({ color, label }: { color: string; label: string }) {
  return <div className="flex items-center gap-1.5"><span className={cn("h-3 w-3 rounded", color)} /><span className="text-muted-foreground">{label}</span></div>;
}
