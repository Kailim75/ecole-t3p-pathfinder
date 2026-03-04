import { useAuth } from "@/hooks/useAuth";
import { Navigate, Outlet } from "react-router-dom";

type AppRole = "apprenant" | "formateur" | "admin" | "super_admin";

export default function ProtectedRoute({ allowedRoles }: { allowedRoles: AppRole[] }) {
  const { user, role, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (!user) return <Navigate to="/auth" replace />;
  if (role && !allowedRoles.includes(role)) {
    // super_admin has access to admin routes
    if (role === "super_admin" && allowedRoles.includes("admin")) {
      return <Outlet />;
    }
    const routes: Record<string, string> = {
      apprenant: "/apprenant",
      formateur: "/formateur",
      admin: "/admin",
      super_admin: "/admin",
    };
    return <Navigate to={routes[role] || "/"} replace />;
  }

  return <Outlet />;
}
