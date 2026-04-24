
-- Enums
create type public.app_role as enum ('admin','staff','customer');
create type public.vehicle_type as enum ('bike','car','ev','auto','taxi','van');
create type public.slot_status as enum ('available','maintenance');
create type public.booking_status as enum ('reserved','active','completed','cancelled','overdue');
create type public.payment_status as enum ('pending','succeeded','failed','refunded');

-- Profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

-- User roles
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role app_role not null,
  created_at timestamptz not null default now(),
  unique(user_id, role)
);
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

-- Locations
create table public.locations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text not null,
  city text,
  lat double precision,
  lng double precision,
  gate_info text,
  image_url text,
  created_at timestamptz not null default now()
);
alter table public.locations enable row level security;

-- Vehicles
create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type vehicle_type not null,
  plate text not null,
  make_model text,
  created_at timestamptz not null default now()
);
alter table public.vehicles enable row level security;

-- Slots
create table public.slots (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations(id) on delete cascade,
  code text not null,
  vehicle_type vehicle_type not null,
  status slot_status not null default 'available',
  floor text,
  zone text,
  created_at timestamptz not null default now(),
  unique(location_id, code)
);
alter table public.slots enable row level security;

-- Pricing
create table public.pricing (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations(id) on delete cascade,
  vehicle_type vehicle_type not null,
  price_per_day numeric(10,2) not null,
  grace_minutes int not null default 30,
  unique(location_id, vehicle_type)
);
alter table public.pricing enable row level security;

-- Bookings
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  slot_id uuid not null references public.slots(id),
  vehicle_id uuid not null references public.vehicles(id),
  location_id uuid not null references public.locations(id),
  start_at timestamptz not null,
  end_at timestamptz not null,
  status booking_status not null default 'reserved',
  qr_token text not null unique default encode(gen_random_bytes(16),'hex'),
  amount numeric(10,2) not null,
  arrived_at timestamptz,
  exited_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.bookings enable row level security;
create index on public.bookings(user_id);
create index on public.bookings(slot_id, start_at, end_at);

-- Payments
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  amount numeric(10,2) not null,
  status payment_status not null default 'pending',
  method text not null default 'mock',
  txn_ref text,
  created_at timestamptz not null default now()
);
alter table public.payments enable row level security;

-- Notifications
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null,
  title text not null,
  body text,
  read boolean not null default false,
  booking_id uuid references public.bookings(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.notifications enable row level security;

-- Maintenance blocks
create table public.maintenance_blocks (
  id uuid primary key default gen_random_uuid(),
  slot_id uuid not null references public.slots(id) on delete cascade,
  from_at timestamptz not null,
  to_at timestamptz not null,
  reason text,
  created_at timestamptz not null default now()
);
alter table public.maintenance_blocks enable row level security;

-- Trigger: updated_at
create or replace function public.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger trg_profiles_updated before update on public.profiles for each row execute function public.set_updated_at();
create trigger trg_bookings_updated before update on public.bookings for each row execute function public.set_updated_at();

-- Trigger: auto-create profile + customer role
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, full_name) values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.email));
  insert into public.user_roles(user_id, role) values (new.id, 'customer');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- RLS POLICIES

-- profiles
create policy "profiles self read" on public.profiles for select using (auth.uid() = id or public.has_role(auth.uid(),'admin') or public.has_role(auth.uid(),'staff'));
create policy "profiles self update" on public.profiles for update using (auth.uid() = id);
create policy "profiles self insert" on public.profiles for insert with check (auth.uid() = id);

-- user_roles
create policy "roles self read" on public.user_roles for select using (auth.uid() = user_id or public.has_role(auth.uid(),'admin'));
create policy "roles admin manage" on public.user_roles for all using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

-- locations (public read)
create policy "locations read" on public.locations for select using (true);
create policy "locations admin write" on public.locations for all using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

-- vehicles
create policy "vehicles owner read" on public.vehicles for select using (auth.uid() = user_id or public.has_role(auth.uid(),'admin') or public.has_role(auth.uid(),'staff'));
create policy "vehicles owner write" on public.vehicles for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- slots (public read)
create policy "slots read" on public.slots for select using (true);
create policy "slots admin write" on public.slots for all using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

-- pricing (public read)
create policy "pricing read" on public.pricing for select using (true);
create policy "pricing admin write" on public.pricing for all using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

-- bookings
create policy "bookings owner read" on public.bookings for select using (auth.uid() = user_id or public.has_role(auth.uid(),'admin') or public.has_role(auth.uid(),'staff'));
create policy "bookings owner insert" on public.bookings for insert with check (auth.uid() = user_id);
create policy "bookings owner update" on public.bookings for update using (auth.uid() = user_id or public.has_role(auth.uid(),'admin') or public.has_role(auth.uid(),'staff'));
create policy "bookings admin delete" on public.bookings for delete using (public.has_role(auth.uid(),'admin'));

-- payments
create policy "payments owner read" on public.payments for select using (
  exists(select 1 from public.bookings b where b.id = booking_id and (b.user_id = auth.uid() or public.has_role(auth.uid(),'admin')))
);
create policy "payments owner insert" on public.payments for insert with check (
  exists(select 1 from public.bookings b where b.id = booking_id and b.user_id = auth.uid())
);

-- notifications
create policy "notif owner read" on public.notifications for select using (auth.uid() = user_id);
create policy "notif owner update" on public.notifications for update using (auth.uid() = user_id);
create policy "notif owner insert" on public.notifications for insert with check (auth.uid() = user_id);

-- maintenance blocks
create policy "maint read" on public.maintenance_blocks for select using (true);
create policy "maint admin write" on public.maintenance_blocks for all using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

-- Storage buckets
insert into storage.buckets (id, name, public) values ('avatars','avatars',true) on conflict do nothing;
insert into storage.buckets (id, name, public) values ('location-images','location-images',true) on conflict do nothing;

create policy "avatars public read" on storage.objects for select using (bucket_id='avatars');
create policy "avatars owner write" on storage.objects for insert with check (bucket_id='avatars' and auth.uid()::text = (storage.foldername(name))[1]);
create policy "avatars owner update" on storage.objects for update using (bucket_id='avatars' and auth.uid()::text = (storage.foldername(name))[1]);
create policy "loc-img public read" on storage.objects for select using (bucket_id='location-images');
