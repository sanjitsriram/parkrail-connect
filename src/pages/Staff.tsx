import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, ScanLine, LogIn, LogOut, Search } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

export default function Staff() {
  const [token, setToken] = useState("");
  const [booking, setBooking] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const scannerRef = useRef<any>(null);
  const [todayList, setTodayList] = useState<any[]>([]);

  const loadToday = async () => {
    const start = new Date(); start.setHours(0,0,0,0);
    const end = new Date(); end.setHours(23,59,59,999);
    const { data } = await supabase.from("bookings")
      .select("*, slots(code), vehicles(plate), profiles(full_name)")
      .gte("start_at", start.toISOString()).lte("start_at", end.toISOString())
      .order("start_at");
    setTodayList(data ?? []);
  };
  useEffect(() => { loadToday(); }, []);

  const lookup = async (qr?: string) => {
    const t = (qr ?? token).trim();
    if (!t) return;
    setBusy(true);
    const { data, error } = await supabase.from("bookings")
      .select("*, slots(code, floor, zone), vehicles(plate, type), profiles(full_name)")
      .eq("qr_token", t).maybeSingle();
    setBusy(false);
    if (error || !data) return toast.error("Booking not found");
    setBooking(data);
  };

  const startScan = async () => {
    setScanning(true);
    const { Html5Qrcode } = await import("html5-qrcode");
    setTimeout(async () => {
      const sc = new Html5Qrcode("qr-reader");
      scannerRef.current = sc;
      try {
        await sc.start({ facingMode: "environment" }, { fps: 10, qrbox: 220 }, (decoded) => {
          sc.stop().then(() => sc.clear());
          setScanning(false);
          setToken(decoded);
          lookup(decoded);
        }, () => {});
      } catch (e: any) { toast.error(e.message); setScanning(false); }
    }, 100);
  };
  const stopScan = async () => {
    try { await scannerRef.current?.stop(); scannerRef.current?.clear(); } catch {}
    setScanning(false);
  };

  const markArrived = async () => {
    const { error } = await supabase.from("bookings").update({ arrived_at: new Date().toISOString(), status: "active" }).eq("id", booking.id);
    if (error) return toast.error(error.message);
    toast.success("Marked arrived"); setBooking({ ...booking, status: "active", arrived_at: new Date().toISOString() });
    loadToday();
  };
  const markExited = async () => {
    const { error } = await supabase.from("bookings").update({ exited_at: new Date().toISOString(), status: "completed" }).eq("id", booking.id);
    if (error) return toast.error(error.message);
    toast.success("Marked exited"); setBooking({ ...booking, status: "completed", exited_at: new Date().toISOString() });
    loadToday();
  };

  return (
    <div className="container py-6 md:py-10 max-w-3xl">
      <h1 className="font-display text-2xl md:text-3xl font-bold">Staff scanner</h1>
      <p className="text-sm text-muted-foreground mt-1">Scan a customer's QR pass or paste the token.</p>

      <section className="mt-6 pr-card p-5">
        {!scanning ? (
          <Button onClick={startScan} className="w-full h-12 bg-accent text-accent-foreground hover:bg-accent/90"><ScanLine className="h-4 w-4" /> Open camera scanner</Button>
        ) : (
          <>
            <div id="qr-reader" className="rounded-xl overflow-hidden bg-black" />
            <Button variant="outline" onClick={stopScan} className="w-full mt-3">Stop</Button>
          </>
        )}
        <div className="mt-4 flex gap-2">
          <Input placeholder="Paste QR token…" value={token} onChange={e => setToken(e.target.value)} />
          <Button onClick={() => lookup()} disabled={busy} variant="outline">{busy ? <Loader2 className="animate-spin h-4 w-4" /> : <Search className="h-4 w-4" />}</Button>
        </div>
      </section>

      {booking && (
        <section className="mt-4 pr-card-elevated p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Slot</p>
              <p className="font-display text-3xl font-bold">{booking.slots.code}</p>
            </div>
            <span className="pr-chip-accent capitalize">{booking.status}</span>
          </div>
          <div className="mt-3 text-sm space-y-1">
            <p><span className="text-muted-foreground">Customer:</span> {booking.profiles?.full_name ?? "—"}</p>
            <p><span className="text-muted-foreground">Vehicle:</span> {booking.vehicles.plate} ({booking.vehicles.type})</p>
            <p><span className="text-muted-foreground">Window:</span> {format(new Date(booking.start_at), "dd MMM, p")} → {format(new Date(booking.end_at), "dd MMM, p")}</p>
            {booking.arrived_at && <p><span className="text-muted-foreground">Arrived:</span> {format(new Date(booking.arrived_at), "dd MMM, p")}</p>}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button onClick={markArrived} disabled={booking.status === "active" || booking.status === "completed"} className="bg-success text-white hover:opacity-90"><LogIn className="h-4 w-4" /> Mark arrived</Button>
            <Button onClick={markExited} disabled={booking.status === "completed"} variant="outline"><LogOut className="h-4 w-4" /> Mark exited</Button>
          </div>
        </section>
      )}

      <section className="mt-8">
        <h2 className="font-display text-lg font-semibold">Today's expected arrivals</h2>
        <div className="mt-2 pr-card divide-y divide-border">
          {todayList.length === 0 && <div className="p-6 text-sm text-muted-foreground text-center">Nothing scheduled today.</div>}
          {todayList.map(b => (
            <div key={b.id} className="p-3 flex items-center justify-between text-sm">
              <div>
                <p className="font-medium">{b.profiles?.full_name ?? "—"} · {b.vehicles?.plate}</p>
                <p className="text-xs text-muted-foreground">Slot {b.slots?.code} · {format(new Date(b.start_at), "p")}</p>
              </div>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-muted capitalize">{b.status}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
