import { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { AlertTriangle } from "lucide-react";
import AppLayout from "@/components/AppLayout";

/**
 * Guard for apprenant routes that require an active enrollment.
 * Also blocks access when blocking documents are not validated.
 */
export default function EnrollmentGuard() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [status, setStatus] = useState<"loading" | "enrolled" | "no_enrollment" | "blocked_docs">("loading");

  // Pages that don't require enrollment or doc check
  const exemptPaths = [
    "/apprenant/choisir-formation",
    "/apprenant/profil",
    "/apprenant/notifications",
    "/apprenant/notifications/preferences",
    "/apprenant/badges",
    "/apprenant/documents",
  ];

  const isExempt = exemptPaths.some((p) => location.pathname.startsWith(p));

  useEffect(() => {
    if (!user || isExempt) {
      if (isExempt) setStatus("enrolled");
      return;
    }

    const check = async () => {
      // 1. Check enrollment
      const { data: enrollment } = await supabase
        .from("enrollments")
        .select("id")
        .eq("user_id", user.id)
        .eq("status", "active")
        .limit(1)
        .maybeSingle();

      if (!enrollment) {
        setStatus("no_enrollment");
        return;
      }

      // 2. Check blocking documents
      const { data: blockingDocs } = await supabase
        .from("learner_doc_checklist")
        .select("id, status, requirement:formation_doc_requirements(is_blocking)")
        .eq("enrollment_id", enrollment.id);

      const hasBlocking = (blockingDocs as any[] ?? []).some(
        (d) => d.requirement?.is_blocking && d.status !== "validated"
      );

      setStatus(hasBlocking ? "blocked_docs" : "enrolled");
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

  if (status === "blocked_docs" && !isExempt) {
    return (
      <AppLayout>
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <Alert variant="destructive" className="max-w-lg">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              Votre accès aux modules est restreint. Des documents bloquants doivent être fournis et validés avant de continuer votre parcours.
            </AlertDescription>
          </Alert>
          <Button onClick={() => navigate("/apprenant/documents")}>
            Aller à mes documents
          </Button>
        </div>
      </AppLayout>
    );
  }

  return <Outlet />;
}
