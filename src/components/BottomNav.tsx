import { NavLink, useLocation } from "react-router-dom";
import { Home, Ticket, Bell, User, ScanLine, LayoutDashboard } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";

export function BottomNav() {
  const { isAdmin, isStaff } = useAuth();
  const loc = useLocation();
  const items = [
    { to: "/", icon: Home, label: "Home" },
    { to: "/bookings", icon: Ticket, label: "Bookings" },
    ...(isStaff || isAdmin ? [{ to: "/staff", icon: ScanLine, label: "Scan" }] : []),
    ...(isAdmin ? [{ to: "/admin", icon: LayoutDashboard, label: "Admin" }] : []),
    { to: "/notifications", icon: Bell, label: "Alerts" },
    { to: "/profile", icon: User, label: "Profile" },
  ];

  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80 pb-[env(safe-area-inset-bottom)]">
      <ul className="grid" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0,1fr))` }}>
        {items.map(({ to, icon: Icon, label }) => {
          const active = to === "/" ? loc.pathname === "/" : loc.pathname.startsWith(to);
          return (
            <li key={to}>
              <NavLink to={to} className={cn(
                "flex flex-col items-center justify-center gap-0.5 py-2.5 text-[10px] font-medium transition-colors",
                active ? "text-accent" : "text-muted-foreground hover:text-foreground"
              )}>
                <Icon className={cn("h-5 w-5", active && "stroke-[2.5]")} />
                <span>{label}</span>
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
