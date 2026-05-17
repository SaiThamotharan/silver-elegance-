import { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Layout } from "@/components/layout/Layout";

export const RequireAuth = ({ children, admin = false }: { children: ReactNode; admin?: boolean }) => {
  const { user, isAdmin, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Layout><p className="container-lux py-32 text-center text-muted-foreground">Loading...</p></Layout>;
  if (!user) return <Navigate to="/auth" state={{ from: location.pathname }} replace />;
  if (admin && !isAdmin) return <Navigate to="/" replace />;
  return <>{children}</>;
};
