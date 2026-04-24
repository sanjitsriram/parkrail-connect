
# ParkRail — Smart Railway Junction Parking

A premium, mobile-first booking app for one railway junction (seeded), with full customer, admin, and staff flows. Mock payments in v1.

## Visual direction
- Palette: `#EAEFEF` background, `#BFC9D1` muted, `#25343F` dark/primary, `#FF9B51` accent
- Clean, airy mobile-first cards, soft shadows, rounded-xl, large tap targets
- Typography: Inter / Sora pairing, generous spacing
- Sticky bottom nav on mobile, sidebar on desktop

## Roles & Auth
- Supabase Auth: Email/password + Google OAuth
- Roles stored in a separate `user_roles` table (`customer`, `admin`, `staff`) with a `has_role()` security-definer function
- Auto-create `profiles` row on signup; default role = customer
- Protected routes per role; redirect on unauthorized

## Database (Supabase + RLS on every table)
- **profiles** — id, full_name, phone, avatar_url
- **user_roles** — user_id, role (enum)
- **locations** — name, address, lat/lng, gate info, image (1 seeded junction)
- **vehicles** — user_id, type (bike/car/ev/auto/taxi/van), plate, make/model
- **slots** — location_id, code, vehicle_type, status (available/maintenance), floor/zone
- **pricing** — location_id, vehicle_type, price_per_day, grace_minutes
- **bookings** — user_id, slot_id, vehicle_id, start_at, end_at, status (reserved/active/completed/cancelled/overdue), qr_token, amount
- **payments** — booking_id, amount, status, method='mock', txn_ref
- **notifications** — user_id, type, title, body, read, booking_id
- **maintenance_blocks** — slot_id, from/to, reason
- Storage buckets: `avatars` (public), `location-images` (public)
- RLS: users see only their own bookings/vehicles/payments/notifications; admins see all via `has_role`; staff can read bookings + update arrived/exited

## Customer flows
1. **Welcome / Auth** — Google + email
2. **Home** — Featured junction card, live availability counters per vehicle type, quick "Book now"
3. **Search & select** — Pick vehicle type → live grid of available slots → choose dates (per day pricing) → price summary
4. **Vehicle** — Pick saved vehicle or add new (plate, type)
5. **Mock payment** — Order summary → "Pay ₹X" → simulated success
6. **Booking pass** — QR code, slot code, gate, timings, navigation button (opens Maps to gate)
7. **My bookings** — Upcoming / Active / Past, with Extend, Cancel, Re-download QR
8. **Notifications** — In-app list + toast (expiry alerts, confirmations, overdue)
9. **Profile** — Name, phone, avatar upload, vehicles, sign out

## Admin dashboard
- KPIs: total slots, available / occupied / reserved, revenue today/week/month
- Live slot grid with status colors; click to block for maintenance
- Overstay/overdue list with user + vehicle + duration
- Pricing manager (per vehicle type)
- Staff management (invite by email, assign `staff` role)
- Reports: bookings & revenue CSV export

## Staff dashboard
- QR scanner (camera) → resolves booking → Mark Arrived / Mark Exited
- Today's expected arrivals & active vehicles
- Manual booking helper (create on behalf of a walk-in customer)

## Automation (Edge Functions + cron)
- `mark-overdue` — runs every 5 min, flips bookings past `end_at + grace` to `overdue` and creates notification
- `expiry-alerts` — runs every 10 min, notifies users 30 min before expiry
- `create-booking` — atomic slot reservation (prevents double-booking)
- `extend-booking` — checks slot availability for the extension window

## Notifications
- In-app via `notifications` table + realtime subscription
- Toast on new notification while app open

## Responsive
- Mobile: bottom tab bar (Home, Bookings, Scan [staff/admin], Notifications, Profile)
- Desktop: sidebar layout for admin/staff dashboards

## Out of scope for v1 (clearly noted)
- Real payment gateway (mock only — easy swap to Razorpay/Stripe later)
- SMS/email push (in-app notifications only)
- Multiple junctions (schema supports it; UI seeded with one)
