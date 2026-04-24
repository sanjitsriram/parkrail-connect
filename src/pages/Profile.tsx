import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { VEHICLE_TYPES, VehicleType, vehicleLabel } from "@/lib/parkrail";
import { LogOut, Plus, Trash2, Upload, Loader2 } from "lucide-react";
import { toast } from "sonner";

export default function Profile() {
  const { user, signOut, roles } = useAuth();
  const [profile, setProfile] = useState<any>({ full_name: "", phone: "", avatar_url: "" });
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [newPlate, setNewPlate] = useState("");
  const [newType, setNewType] = useState<VehicleType>("car");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    (async () => {
      const [{ data: p }, { data: v }] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user!.id).maybeSingle(),
        supabase.from("vehicles").select("*").eq("user_id", user!.id),
      ]);
      if (p) setProfile(p);
      setVehicles(v ?? []);
    })();
  }, [user]);

  const save = async () => {
    setSaving(true);
    const { error } = await supabase.from("profiles").update({
      full_name: profile.full_name, phone: profile.phone,
    }).eq("id", user!.id);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Profile updated");
  };

  const uploadAvatar = async (file: File) => {
    setUploading(true);
    const path = `${user!.id}/${Date.now()}-${file.name}`;
    const { error } = await supabase.storage.from("avatars").upload(path, file, { upsert: true });
    if (error) { setUploading(false); return toast.error(error.message); }
    const { data } = supabase.storage.from("avatars").getPublicUrl(path);
    await supabase.from("profiles").update({ avatar_url: data.publicUrl }).eq("id", user!.id);
    setProfile((p: any) => ({ ...p, avatar_url: data.publicUrl }));
    setUploading(false);
    toast.success("Avatar updated");
  };

  const addVehicle = async () => {
    if (!newPlate.trim()) return;
    const { data, error } = await supabase.from("vehicles").insert({
      user_id: user!.id, plate: newPlate.trim().toUpperCase(), type: newType,
    }).select().single();
    if (error) return toast.error(error.message);
    setVehicles(v => [...v, data]); setNewPlate("");
  };

  const removeVehicle = async (id: string) => {
    await supabase.from("vehicles").delete().eq("id", id);
    setVehicles(v => v.filter(x => x.id !== id));
  };

  return (
    <div className="container py-6 md:py-10 max-w-2xl">
      <h1 className="font-display text-2xl md:text-3xl font-bold">Profile</h1>

      <section className="mt-6 pr-card p-5 flex items-center gap-4">
        <div className="relative">
          <div className="h-16 w-16 rounded-full bg-muted overflow-hidden border border-border">
            {profile.avatar_url
              ? <img src={profile.avatar_url} alt="" className="w-full h-full object-cover" />
              : <div className="w-full h-full flex items-center justify-center font-display font-bold text-xl">{(profile.full_name?.[0] ?? user?.email?.[0] ?? "U").toUpperCase()}</div>}
          </div>
          <label className="absolute -bottom-1 -right-1 h-7 w-7 rounded-full bg-accent text-accent-foreground flex items-center justify-center cursor-pointer shadow">
            {uploading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Upload className="h-3 w-3" />}
            <input type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && uploadAvatar(e.target.files[0])} />
          </label>
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-display font-semibold truncate">{profile.full_name || user?.email}</p>
          <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
          <div className="mt-1 flex gap-1 flex-wrap">
            {roles.map(r => <span key={r} className="pr-chip !text-[10px] !py-0.5 capitalize">{r}</span>)}
          </div>
        </div>
      </section>

      <section className="mt-4 pr-card p-5 space-y-3">
        <div><Label>Full name</Label><Input value={profile.full_name ?? ""} onChange={e => setProfile({ ...profile, full_name: e.target.value })} /></div>
        <div><Label>Phone</Label><Input value={profile.phone ?? ""} onChange={e => setProfile({ ...profile, phone: e.target.value })} /></div>
        <Button onClick={save} disabled={saving} className="bg-primary text-primary-foreground">{saving && <Loader2 className="animate-spin" />} Save</Button>
      </section>

      <section className="mt-4 pr-card p-5">
        <h3 className="font-display font-semibold">My vehicles</h3>
        <div className="mt-3 space-y-2">
          {vehicles.map(v => (
            <div key={v.id} className="flex items-center justify-between py-2 border-b border-border last:border-0">
              <div>
                <p className="font-medium text-sm">{v.plate}</p>
                <p className="text-xs text-muted-foreground">{vehicleLabel(v.type)} {v.make_model ? `· ${v.make_model}` : ""}</p>
              </div>
              <Button size="icon" variant="ghost" onClick={() => removeVehicle(v.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
            </div>
          ))}
          {vehicles.length === 0 && <p className="text-sm text-muted-foreground">No saved vehicles.</p>}
        </div>
        <div className="mt-4 grid grid-cols-[1fr_auto_auto] gap-2">
          <Input placeholder="Plate" value={newPlate} onChange={e => setNewPlate(e.target.value)} className="uppercase" />
          <Select value={newType} onValueChange={(v) => setNewType(v as VehicleType)}>
            <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
            <SelectContent>{VEHICLE_TYPES.map(v => <SelectItem key={v.value} value={v.value}>{v.label}</SelectItem>)}</SelectContent>
          </Select>
          <Button onClick={addVehicle} className="bg-accent text-accent-foreground"><Plus className="h-4 w-4" /></Button>
        </div>
      </section>

      <Button variant="outline" onClick={signOut} className="mt-6 w-full"><LogOut className="h-4 w-4" /> Sign out</Button>
    </div>
  );
}
