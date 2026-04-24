import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SEED_LOCATION_ID, VEHICLE_TYPES, VehicleType, formatINR, vehicleLabel } from "@/lib/parkrail";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, ArrowLeft, Plus } from "lucide-react";
import { toast } from "sonner";
import { addDays, format, differenceInCalendarDays } from "date-fns";
import { cn } from "@/lib/utils";

const todayStr = (d = new Date()) => format(d, "yyyy-MM-dd");

export default function Book() {
  const [params] = useSearchParams();
  const { user } = useAuth();
  const nav = useNavigate();

  const [type, setType] = useState<VehicleType>((params.get("type") as VehicleType) || "car");
  const [start, setStart] = useState(todayStr());
  const [end, setEnd] = useState(todayStr(addDays(new Date(), 1)));
  const [slots, setSlots] = useState<any[]>([]);
  const [occupiedIds, setOccupiedIds] = useState<Set<string>>(new Set());
  const [pricing, setPricing] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [vehicleId, setVehicleId] = useState<string>("");
  const [newPlate, setNewPlate] = useState("");
  const [newType, setNewType] = useState<VehicleType>(type);
  const [showAdd, setShowAdd] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const days = Math.max(1, differenceInCalendarDays(new Date(end), new Date(start)));
  const price = pricing.find(p => p.vehicle_type === type);
  const total = price ? Number(price.price_per_day) * days : 0;

  useEffect(() => {
    (async () => {
      const [{ data: pr }, { data: sl }, { data: vh }] = await Promise.all([
        supabase.from("pricing").select("*").eq("location_id", SEED_LOCATION_ID),
        supabase.from("slots").select("*").eq("location_id", SEED_LOCATION_ID).order("code"),
        supabase.from("vehicles").select("*").eq("user_id", user!.id),
      ]);
      setPricing(pr ?? []);
      setSlots(sl ?? []);
      setVehicles(vh ?? []);
    })();
  }, [user]);

  // refresh occupancy when dates change
  useEffect(() => {
    (async () => {
      const startISO = new Date(start).toISOString();
      const endISO = new Date(end).toISOString();
      const { data } = await supabase
        .from("bookings")
        .select("slot_id")
        .in("status", ["reserved","active","overdue"])
        .lt("start_at", endISO).gt("end_at", startISO);
      setOccupiedIds(new Set((data ?? []).map((b: any) => b.slot_id)));
    })();
  }, [start, end]);

  const filteredSlots = useMemo(() => slots.filter(s => s.vehicle_type === type), [slots, type]);

  const addVehicle = async () => {
    if (!newPlate.trim()) return;
    const { data, error } = await supabase.from("vehicles").insert({
      user_id: user!.id, plate: newPlate.trim().toUpperCase(), type: newType,
    }).select().single();
    if (error) return toast.error(error.message);
    setVehicles(v => [...v, data]);
    setVehicleId(data.id);
    setShowAdd(false); setNewPlate("");
    toast.success("Vehicle added");
  };

  const proceed = async () => {
    if (!selectedSlot) return toast.error("Pick a slot");
    if (!vehicleId) return toast.error("Pick a vehicle");
    setSubmitting(true);
    try {
      const { data, error } = await supabase.from("bookings").insert({
        user_id: user!.id,
        slot_id: selectedSlot,
        vehicle_id: vehicleId,
        location_id: SEED_LOCATION_ID,
        start_at: new Date(start).toISOString(),
        end_at: new Date(end).toISOString(),
        amount: total,
        status: "reserved",
      }).select().single();
      if (error) throw error;
      nav(`/pay/${data.id}`);
    } catch (e: any) {
      toast.error(e.message);
    } finally { setSubmitting(false); }
  };

  return (
    <div className="container py-6 md:py-10 max-w-3xl">
      <button onClick={() => nav(-1)} className="text-sm text-muted-foreground inline-flex items-center gap-1 hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Back</button>
      <h1 className="font-display text-2xl md:text-3xl font-bold mt-2">Book a parking slot</h1>

      {/* Vehicle type chips */}
      <section className="mt-6">
        <Label className="text-xs uppercase tracking-wide text-muted-foreground">Vehicle type</Label>
        <div className="mt-2 flex gap-2 overflow-x-auto -mx-1 px-1 pb-1">
          {VEHICLE_TYPES.map(({ value, label, icon: Icon }) => (
            <button key={value} onClick={() => { setType(value); setSelectedSlot(null); }}
              className={cn("flex-shrink-0 flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-medium transition",
                type === value ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border hover:border-accent/50")}>
              <Icon className="h-4 w-4" /> {label}
            </button>
          ))}
        </div>
      </section>

      {/* Dates */}
      <section className="mt-6 grid grid-cols-2 gap-3">
        <div>
          <Label>From</Label>
          <Input type="date" value={start} min={todayStr()} onChange={e => { setStart(e.target.value); if (e.target.value >= end) setEnd(todayStr(addDays(new Date(e.target.value), 1))); }} />
        </div>
        <div>
          <Label>To</Label>
          <Input type="date" value={end} min={todayStr(addDays(new Date(start), 1))} onChange={e => setEnd(e.target.value)} />
        </div>
      </section>

      {/* Slots */}
      <section className="mt-6">
        <div className="flex items-end justify-between">
          <Label className="text-xs uppercase tracking-wide text-muted-foreground">Available slots</Label>
          <span className="text-xs text-muted-foreground">{filteredSlots.filter(s => s.status === "available" && !occupiedIds.has(s.id)).length} of {filteredSlots.length} free</span>
        </div>
        <div className="mt-2 grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2">
          {filteredSlots.map(s => {
            const taken = s.status !== "available" || occupiedIds.has(s.id);
            const sel = selectedSlot === s.id;
            return (
              <button key={s.id} disabled={taken} onClick={() => setSelectedSlot(s.id)}
                className={cn("aspect-square rounded-xl border text-xs font-semibold flex flex-col items-center justify-center transition",
                  sel ? "bg-accent text-accent-foreground border-accent" :
                  taken ? "bg-muted/60 text-muted-foreground/60 border-border line-through cursor-not-allowed" :
                  "bg-card border-border hover:border-accent")}>
                <span>{s.code}</span>
                <span className="text-[9px] font-normal opacity-70 mt-0.5">F{s.floor}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Vehicle */}
      <section className="mt-6">
        <Label className="text-xs uppercase tracking-wide text-muted-foreground">Your vehicle</Label>
        {vehicles.length > 0 && !showAdd && (
          <div className="mt-2 flex gap-2">
            <Select value={vehicleId} onValueChange={setVehicleId}>
              <SelectTrigger><SelectValue placeholder="Choose saved vehicle" /></SelectTrigger>
              <SelectContent>
                {vehicles.map(v => <SelectItem key={v.id} value={v.id}>{v.plate} · {vehicleLabel(v.type)}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={() => setShowAdd(true)}><Plus className="h-4 w-4" /></Button>
          </div>
        )}
        {(vehicles.length === 0 || showAdd) && (
          <div className="mt-2 pr-card p-4 grid sm:grid-cols-3 gap-2">
            <Input placeholder="Plate (KA-01-AB-1234)" value={newPlate} onChange={e => setNewPlate(e.target.value)} className="sm:col-span-2 uppercase" />
            <Select value={newType} onValueChange={(v) => setNewType(v as VehicleType)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{VEHICLE_TYPES.map(v => <SelectItem key={v.value} value={v.value}>{v.label}</SelectItem>)}</SelectContent>
            </Select>
            <div className="sm:col-span-3 flex gap-2 justify-end">
              {vehicles.length > 0 && <Button variant="ghost" onClick={() => setShowAdd(false)}>Cancel</Button>}
              <Button onClick={addVehicle} className="bg-primary text-primary-foreground">Save vehicle</Button>
            </div>
          </div>
        )}
      </section>

      {/* Summary */}
      <section className="mt-6 pr-card p-5">
        <div className="flex justify-between text-sm"><span className="text-muted-foreground">Rate</span><span>{price ? formatINR(price.price_per_day) : "—"} / day</span></div>
        <div className="flex justify-between text-sm mt-1"><span className="text-muted-foreground">Days</span><span>{days}</span></div>
        <div className="flex justify-between text-sm mt-1"><span className="text-muted-foreground">Grace period</span><span>{price?.grace_minutes ?? 30} min</span></div>
        <div className="border-t border-border my-3" />
        <div className="flex justify-between"><span className="font-display font-semibold">Total</span><span className="font-display text-xl font-bold text-accent">{formatINR(total)}</span></div>
        <Button onClick={proceed} disabled={submitting || !selectedSlot || !vehicleId} className="mt-4 w-full h-12 bg-accent text-accent-foreground hover:bg-accent/90">
          {submitting && <Loader2 className="animate-spin" />} Continue to payment
        </Button>
      </section>
    </div>
  );
}
