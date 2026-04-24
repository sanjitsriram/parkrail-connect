import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { AppShell } from "@/components/AppShell";
import Auth from "./pages/Auth";
import Home from "./pages/Home";
import Book from "./pages/Book";
import Pay from "./pages/Pay";
import BookingPass from "./pages/BookingPass";
import MyBookings from "./pages/MyBookings";
import Notifications from "./pages/Notifications";
import Profile from "./pages/Profile";
import Admin from "./pages/Admin";
import Staff from "./pages/Staff";
import NotFound from "./pages/NotFound.tsx";

const queryClient = new QueryClient();

const Shell = ({ children }: { children: React.ReactNode }) => <AppShell>{children}</AppShell>;

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner position="top-center" />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/auth" element={<Auth />} />
            <Route path="/" element={<ProtectedRoute><Shell><Home /></Shell></ProtectedRoute>} />
            <Route path="/book" element={<ProtectedRoute><Shell><Book /></Shell></ProtectedRoute>} />
            <Route path="/pay/:id" element={<ProtectedRoute><Shell><Pay /></Shell></ProtectedRoute>} />
            <Route path="/pass/:id" element={<ProtectedRoute><Shell><BookingPass /></Shell></ProtectedRoute>} />
            <Route path="/bookings" element={<ProtectedRoute><Shell><MyBookings /></Shell></ProtectedRoute>} />
            <Route path="/notifications" element={<ProtectedRoute><Shell><Notifications /></Shell></ProtectedRoute>} />
            <Route path="/profile" element={<ProtectedRoute><Shell><Profile /></Shell></ProtectedRoute>} />
            <Route path="/admin" element={<ProtectedRoute requireRole="admin"><Shell><Admin /></Shell></ProtectedRoute>} />
            <Route path="/staff" element={<ProtectedRoute requireRole="staff"><Shell><Staff /></Shell></ProtectedRoute>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
