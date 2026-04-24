import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { formatINR } from "@/lib/parkrail";
import { Loader2, ShieldCheck, CreditCard } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

export default function Pay() {
  const { id } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const [booking, setBooking] = useState<any>(null);
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("bookings")
        .select("*, slots(code, floor, zone, vehicle_type), vehicles(plate, type), locations(name)")
        .eq("id", id).single();
      setBooking(data);
    })();
  }, [id]);

  if (!booking) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="animate-spin text-accent" /></div>;

  const pay = async () => {
    setPaying(true);
    try {
      // mock payment
      await new Promise(r => setTimeout(r, 1200));
      const txn = "MOCK-" + Math.random().toString(36).slice(2, 10).toUpperCase();
      await supabase.from("payments").insert({
        booking_id: booking.id, amount: booking.amount, status: "succeeded", method: "mock", txn_ref: txn,
      });
      await supabase.from("notifications").insert({
        user_id: user!.id, type: "booking_confirmed", title: "Booking confirmed",
        body: `Slot ${booking.slots.code} reserved at ${booking.locations.name}.`, booking_id: booking.id,
      });
      toast.success("Payment successful");
      nav(`/pass/${booking.id}`, { replace: true });
    } catch (e: any) { toast.error(e.message); }
    finally { setPaying(false); }
  };

  return (
    <div className="container py-6 md:py-10 max-w-xl">
      <h1 className="font-display text-2xl md:text-3xl font-bold">Confirm & pay</h1>
      <p className="text-sm text-muted-foreground mt-1">Mock payment — no real charge.</p>

      <div className="mt-6 pr-card-elevated p-5 space-y-3">
        <Row label="Location" value={booking.locations.name} />
        <Row label="Slot" value={`${booking.slots.code} · Floor ${booking.slots.floor} · ${booking.slots.zone}`} />
        <Row label="Vehicle" value={`${booking.vehicles.plate} (${booking.vehicles.type})`} />
        <Row label="From" value={format(new Date(booking.start_at), "dd MMM yyyy, p")} />
        <Row label="To" value={format(new Date(booking.end_at), "dd MMM yyyy, p")} />
        <div className="border-t border-border my-1" />
        <div className="flex justify-between items-center">
          <span className="font-display font-semibold">Total</span>
          <span className="font-display text-2xl font-bold text-accent">{formatINR(booking.amount)}</span>
        </div>
      </div>

      <div className="mt-5 pr-card p-4 flex items-start gap-3 text-sm">
        <ShieldCheck className="h-5 w-5 text-success mt-0.5" />
        <div>
          <p className="font-medium">Secure simulated checkout</p>
          <p className="text-muted-foreground">v1 uses a mock gateway. Razorpay/Stripe can be added later.</p>
        </div>
      </div>

      <Button onClick={pay} disabled={paying} className="mt-5 w-full h-12 bg-accent text-accent-foreground hover:bg-accent/90">
        {paying ? <Loader2 className="animate-spin" /> : <CreditCard className="h-4 w-4" />}
        Pay {formatINR(booking.amount)}
      </Button>
      <Button variant="ghost" onClick={() => nav(-1)} className="mt-2 w-full">Cancel</Button>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between text-sm"><span className="text-muted-foreground">{label}</span><span className="font-medium text-right">{value}</span></div>;
}
