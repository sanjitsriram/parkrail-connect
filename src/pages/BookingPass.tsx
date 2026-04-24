import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Loader2, MapPin, Navigation, Train, Ticket } from "lucide-react";
import { format } from "date-fns";
import { formatINR } from "@/lib/parkrail";

export default function BookingPass() {
  const { id } = useParams();
  const [b, setB] = useState<any>(null);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("bookings")
        .select("*, slots(code, floor, zone), vehicles(plate, type), locations(name, address, lat, lng, gate_info)")
        .eq("id", id).single();
      setB(data);
    })();
  }, [id]);

  if (!b) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="animate-spin text-accent" /></div>;

  const mapsUrl = b.locations.lat
    ? `https://www.google.com/maps/dir/?api=1&destination=${b.locations.lat},${b.locations.lng}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.locations.name)}`;

  return (
    <div className="container py-6 md:py-10 max-w-md">
      <div className="text-center">
        <div className="inline-flex items-center gap-2 pr-chip-accent"><Ticket className="h-3 w-3" /> Booking confirmed</div>
        <h1 className="font-display text-2xl font-bold mt-2">Your parking pass</h1>
        <p className="text-sm text-muted-foreground mt-1">Show this QR at the gate</p>
      </div>

      <div className="mt-6 pr-card-elevated overflow-hidden">
        <div className="pr-gradient-primary p-5 text-primary-foreground">
          <div className="flex items-center gap-2 text-xs opacity-80"><Train className="h-3 w-3" /> {b.locations.name}</div>
          <div className="mt-3 flex items-end justify-between">
            <div>
              <div className="text-[11px] uppercase tracking-wider opacity-70">Slot</div>
              <div className="font-display text-3xl font-bold">{b.slots.code}</div>
            </div>
            <div className="text-right">
              <div className="text-[11px] uppercase tracking-wider opacity-70">Floor / Zone</div>
              <div className="font-display text-lg font-semibold">F{b.slots.floor} · {b.slots.zone}</div>
            </div>
          </div>
        </div>

        <div className="p-6 flex flex-col items-center bg-card">
          <div className="p-3 bg-white rounded-xl border border-border">
            <QRCodeSVG value={b.qr_token} size={188} />
          </div>
          <div className="mt-3 font-mono text-[10px] text-muted-foreground tracking-wider">{b.qr_token}</div>
        </div>

        <div className="p-5 border-t border-border space-y-2 text-sm">
          <Row label="Vehicle" value={`${b.vehicles.plate} · ${b.vehicles.type}`} />
          <Row label="From" value={format(new Date(b.start_at), "dd MMM, p")} />
          <Row label="To" value={format(new Date(b.end_at), "dd MMM, p")} />
          <Row label="Amount" value={formatINR(b.amount)} />
          {b.locations.gate_info && <Row label="Entry gate" value={b.locations.gate_info} />}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2">
        <a href={mapsUrl} target="_blank" rel="noreferrer">
          <Button variant="outline" className="w-full h-11"><Navigation className="h-4 w-4" /> Navigate</Button>
        </a>
        <Link to="/bookings"><Button className="w-full h-11 bg-primary text-primary-foreground">My bookings</Button></Link>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between"><span className="text-muted-foreground">{label}</span><span className="font-medium text-right">{value}</span></div>;
}
