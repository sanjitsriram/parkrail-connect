import { ReactNode } from "react";
import { BottomNav } from "./BottomNav";
import { NavLink, useLocation } from "react-router-dom";
import { Home, Ticket, Bell, User, ScanLine, LayoutDashboard, Train } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";

export function AppShell({ children }: { children: ReactNode }) {
  const { isAdmin, isStaff } = useAuth();
  const loc = useLocation();
  const navItems = [
    { to: "/", icon: Home, label: "Home" },
    { to: "/bookings", icon: Ticket, label: "My bookings" },
    { to: "/notifications", icon: Bell, label: "Notifications" },
    ...(isStaff || isAdmin ? [{ to: "/staff", icon: ScanLine, label: "Staff scan" }] : []),
    ...(isAdmin ? [{ to: "/admin", icon: LayoutDashboard, label: "Admin" }] : []),
    { to: "/profile", icon: User, label: "Profile" },
  ];

  return (
    <div className="min-h-screen flex w-full bg-background">
      {/* Desktop sidebar */}
      <aside className="hidden md:flex md:w-64 lg:w-72 flex-col border-r border-border bg-card sticky top-0 h-screen">
        <div className="px-6 py-6 flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl pr-gradient-primary flex items-center justify-center">
            <Train className="h-5 w-5 text-primary-foreground" />
          </div>
          <div>
            <div className="font-display font-bold text-lg leading-none">ParkRail</div>
            <div className="text-[11px] text-muted-foreground mt-0.5">Smart junction parking</div>
          </div>
        </div>
        <nav className="px-3 flex-1 space-y-0.5">
          {navItems.map(({ to, icon: Icon, label }) => {
            const active = to === "/" ? loc.pathname === "/" : loc.pathname.startsWith(to);
            return (
              <NavLink key={to} to={to} className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors",
                active ? "bg-accent/15 text-foreground" : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
              )}>
                <Icon className={cn("h-4.5 w-4.5", active && "text-accent")} />
                {label}
              </NavLink>
            );
          })}
        </nav>
        <div className="p-4 text-[11px] text-muted-foreground">© ParkRail · v1</div>
      </aside>

      {/* Main */}
      <main className="flex-1 min-w-0 pb-20 md:pb-0">
        {children}
      </main>

      <BottomNav />
    </div>
  );
}
