import { useAuth } from "@/hooks/useAuth";
import { useAccessStatus } from "@/hooks/useAccessStatus";
import { Navigate, Outlet } from "react-router-dom";
import SuspendedPage from "@/pages/Suspended";

type AppRole = "apprenant" | "formateur" | "admin" | "super_admin";

export default function ProtectedRoute({ allowedRoles }: { allowedRoles: AppRole[] }) {
  const { user, role, loading } = useAuth();
  const { accessStatus, accessLoading } = useAccessStatus();

  if (loading || accessLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (!user) return <Navigate to="/auth" replace />;

  // Check access suspension (skip for super_admin)
  if (accessStatus && !accessStatus.allowed && role !== "super_admin") {
    return (
      <SuspendedPage
        reason={accessStatus.reason}
        suspensionReason={accessStatus.suspension_reason}
        gracePeriodEnd={accessStatus.grace_period_end || null}
      />
    );
  }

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
