import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { formatINR } from "@/lib/parkrail";
import { format } from "date-fns";
import { Ticket, QrCode, MoreHorizontal } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const STATUS_COLOR: Record<string, string> = {
  reserved: "bg-accent/20 text-accent",
  active: "bg-success/20 text-success",
  completed: "bg-muted text-muted-foreground",
  cancelled: "bg-destructive/15 text-destructive",
  overdue: "bg-warning/20 text-warning",
};

export default function MyBookings() {
  const { user } = useAuth();
  const [bookings, setBookings] = useState<any[]>([]);
  const [extendOf, setExtendOf] = useState<any>(null);
  const [newEnd, setNewEnd] = useState("");

  const load = async () => {
    const { data } = await supabase.from("bookings")
      .select("*, slots(code, floor), vehicles(plate, type), locations(name)")
      .eq("user_id", user!.id).order("start_at", { ascending: false });
    setBookings(data ?? []);
  };
  useEffect(() => { load(); }, [user]);

  const now = new Date();
  const upcoming = bookings.filter(b => b.status === "reserved" && new Date(b.start_at) > now);
  const active = bookings.filter(b => ["reserved","active","overdue"].includes(b.status) && new Date(b.start_at) <= now && new Date(b.end_at) >= now);
  const past = bookings.filter(b => ["completed","cancelled"].includes(b.status) || new Date(b.end_at) < now);

  const cancel = async (b: any) => {
    if (!confirm("Cancel this booking?")) return;
    const { error } = await supabase.from("bookings").update({ status: "cancelled" }).eq("id", b.id);
    if (error) return toast.error(error.message);
    toast.success("Booking cancelled");
    load();
  };

  const extend = async () => {
    if (!extendOf || !newEnd) return;
    const newEndISO = new Date(newEnd).toISOString();
    // check conflicts
    const { data: conflicts } = await supabase.from("bookings")
      .select("id").eq("slot_id", extendOf.slot_id)
      .in("status", ["reserved","active","overdue"])
      .neq("id", extendOf.id)
      .lt("start_at", newEndISO).gt("end_at", extendOf.end_at);
    if (conflicts && conflicts.length) { toast.error("Slot is booked after your current end time"); return; }
    const { error } = await supabase.from("bookings").update({ end_at: newEndISO }).eq("id", extendOf.id);
    if (error) return toast.error(error.message);
    toast.success("Booking extended");
    setExtendOf(null); setNewEnd(""); load();
  };

  const Card = ({ b }: { b: any }) => (
    <div className="pr-card p-4 flex gap-3">
      <div className="h-12 w-12 rounded-xl bg-accent/15 flex items-center justify-center shrink-0">
        <Ticket className="h-5 w-5 text-accent" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-display font-semibold truncate">{b.locations.name}</p>
            <p className="text-xs text-muted-foreground truncate">Slot {b.slots.code} · {b.vehicles.plate}</p>
          </div>
          <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold uppercase ${STATUS_COLOR[b.status]}`}>{b.status}</span>
        </div>
        <p className="text-xs mt-2">{format(new Date(b.start_at), "dd MMM, p")} → {format(new Date(b.end_at), "dd MMM, p")}</p>
        <div className="mt-3 flex flex-wrap gap-2 items-center">
          <span className="font-semibold text-sm">{formatINR(b.amount)}</span>
          <div className="flex-1" />
          <Link to={`/pass/${b.id}`}><Button size="sm" variant="outline" className="h-8"><QrCode className="h-3 w-3" /> Pass</Button></Link>
          {(b.status === "reserved" || b.status === "active") && (
            <>
              <Button size="sm" variant="outline" className="h-8" onClick={() => { setExtendOf(b); setNewEnd(b.end_at.slice(0,16)); }}>Extend</Button>
              <Button size="sm" variant="ghost" className="h-8 text-destructive" onClick={() => cancel(b)}>Cancel</Button>
            </>
          )}
        </div>
      </div>
    </div>
  );

  const List = ({ items }: { items: any[] }) => items.length ? (
    <div className="space-y-3">{items.map(b => <Card key={b.id} b={b} />)}</div>
  ) : <div className="pr-card p-8 text-center text-sm text-muted-foreground">Nothing here yet.</div>;

  return (
    <div className="container py-6 md:py-10 max-w-2xl">
      <h1 className="font-display text-2xl md:text-3xl font-bold">My bookings</h1>
      <Tabs defaultValue="active" className="mt-6">
        <TabsList className="grid grid-cols-3 w-full">
          <TabsTrigger value="upcoming">Upcoming ({upcoming.length})</TabsTrigger>
          <TabsTrigger value="active">Active ({active.length})</TabsTrigger>
          <TabsTrigger value="past">Past ({past.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="upcoming" className="mt-4"><List items={upcoming} /></TabsContent>
        <TabsContent value="active" className="mt-4"><List items={active} /></TabsContent>
        <TabsContent value="past" className="mt-4"><List items={past} /></TabsContent>
      </Tabs>

      <Dialog open={!!extendOf} onOpenChange={(o) => !o && setExtendOf(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Extend booking</DialogTitle></DialogHeader>
          <Label>New end time</Label>
          <Input type="datetime-local" value={newEnd} onChange={e => setNewEnd(e.target.value)} />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setExtendOf(null)}>Cancel</Button>
            <Button className="bg-accent text-accent-foreground" onClick={extend}>Extend</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
