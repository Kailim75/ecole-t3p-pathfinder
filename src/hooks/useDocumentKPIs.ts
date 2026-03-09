import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export interface DocumentKPIs {
  toTreat: number;
  rejected: number;
  generatedToday: number;
  failed: number;
  loading: boolean;
}

export function useDocumentKPIs(): DocumentKPIs {
  const { user } = useAuth();
  const [kpis, setKpis] = useState<DocumentKPIs>({
    toTreat: 0, rejected: 0, generatedToday: 0, failed: 0, loading: true,
  });

  useEffect(() => {
    if (!user) return;

    const fetch = async () => {
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      const [checklist, jobs] = await Promise.all([
        supabase.from("learner_doc_checklist").select("status"),
        supabase.from("document_generation_jobs").select("status, created_at"),
      ]);

      const docs = checklist.data ?? [];
      const allJobs = jobs.data ?? [];

      setKpis({
        toTreat: docs.filter(d => d.status === "submitted").length,
        rejected: docs.filter(d => d.status === "rejected").length,
        generatedToday: allJobs.filter(j => j.status === "generated" && new Date(j.created_at) >= todayStart).length,
        failed: allJobs.filter(j => j.status === "failed").length,
        loading: false,
      });
    };

    fetch();
  }, [user]);

  return kpis;
}
