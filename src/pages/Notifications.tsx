import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Bell, Check } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export default function Notifications() {
  const { user } = useAuth();
  const [items, setItems] = useState<any[]>([]);

  const load = async () => {
    const { data } = await supabase.from("notifications").select("*").eq("user_id", user!.id).order("created_at", { ascending: false });
    setItems(data ?? []);
  };

  useEffect(() => {
    load();
    const ch = supabase.channel("notif")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${user!.id}` },
        (p) => setItems(prev => [p.new as any, ...prev]))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user]);

  const markAll = async () => {
    await supabase.from("notifications").update({ read: true }).eq("user_id", user!.id).eq("read", false);
    load();
  };

  return (
    <div className="container py-6 md:py-10 max-w-2xl">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl md:text-3xl font-bold">Notifications</h1>
        {items.some(i => !i.read) && <Button size="sm" variant="outline" onClick={markAll}><Check className="h-3 w-3" /> Mark all read</Button>}
      </div>

      <div className="mt-6 space-y-2">
        {items.length === 0 && <div className="pr-card p-8 text-center text-sm text-muted-foreground"><Bell className="h-8 w-8 mx-auto mb-2 opacity-40" />No notifications yet.</div>}
        {items.map(n => (
          <div key={n.id} className={cn("pr-card p-4 flex gap-3", !n.read && "border-accent/50")}>
            <div className={cn("h-9 w-9 rounded-xl flex items-center justify-center shrink-0", !n.read ? "bg-accent/15 text-accent" : "bg-muted text-muted-foreground")}>
              <Bell className="h-4 w-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm">{n.title}</p>
              {n.body && <p className="text-sm text-muted-foreground mt-0.5">{n.body}</p>}
              <p className="text-[11px] text-muted-foreground mt-1">{formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
