import { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

/**
 * Guard for apprenant routes that require an active enrollment.
 * Redirects to /apprenant/choisir-formation if no active enrollment found.
 * Allows access to /apprenant/choisir-formation itself without enrollment.
 */
export default function EnrollmentGuard() {
  const { user } = useAuth();
  const location = useLocation();
  const [status, setStatus] = useState<"loading" | "enrolled" | "no_enrollment">("loading");

  // Pages that don't require enrollment
  const exemptPaths = [
    "/apprenant/choisir-formation",
    "/apprenant/profil",
    "/apprenant/notifications",
    "/apprenant/notifications/preferences",
    "/apprenant/badges",
  ];

  const isExempt = exemptPaths.some((p) => location.pathname.startsWith(p));

  useEffect(() => {
    if (!user || isExempt) {
      if (isExempt) setStatus("enrolled"); // skip check
      return;
    }

    const check = async () => {
      // Try to get active enrollment
      const { data } = await supabase
        .from("enrollments")
        .select("id")
        .eq("user_id", user.id)
        .eq("status", "active")
        .limit(1)
        .maybeSingle();

      setStatus(data ? "enrolled" : "no_enrollment");
    };

    check();
  }, [user, location.pathname]);

  if (status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (status === "no_enrollment" && !isExempt) {
    return <Navigate to="/apprenant/choisir-formation" replace />;
  }

  return <Outlet />;
}
