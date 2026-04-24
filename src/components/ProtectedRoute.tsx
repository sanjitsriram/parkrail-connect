import { Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2 } from "lucide-react";
import { ReactNode } from "react";

export function ProtectedRoute({ children, requireRole }: { children: ReactNode; requireRole?: "admin" | "staff" }) {
  const { user, loading, roles } = useAuth();
  if (loading) {
    return <div className="flex min-h-screen items-center justify-center"><Loader2 className="animate-spin text-accent" /></div>;
  }
  if (!user) return <Navigate to="/auth" replace />;
  if (requireRole && !roles.includes(requireRole)) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}
