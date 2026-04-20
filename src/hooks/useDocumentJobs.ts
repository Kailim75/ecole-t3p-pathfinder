import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

type Filter = "all" | "pending" | "failed" | "generated";
type ContextType = "prospect" | "apprenant" | "session" | "org";

function applyFilter(filter: Filter, rows: any[]) {
  if (filter === "pending") return rows.filter(r => r.status === "queued" || r.status === "processing");
  if (filter === "failed") return rows.filter(r => r.status === "failed");
  if (filter === "generated") return rows.filter(r => r.status === "generated");
  return rows;
}

export function useDocumentJobs(params: {
  contextType: ContextType;
  userId?: string | null;
  prospectId?: string | null;
  sessionId?: string | null;
}) {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");

  const refresh = async () => {
    setLoading(true);
    try {
      // 1) auto-fail stale jobs
      await supabase.rpc("mark_stale_document_jobs" as any, { timeout_minutes: 15 });

      // 2) fetch via view
      let q = supabase
        .from("v_document_generation_jobs" as any)
        .select("*")
        .eq("context_type", params.contextType)
        .order("created_at", { ascending: false });

      if (params.userId) q = q.eq("user_id", params.userId);
      if (params.prospectId) q = q.eq("prospect_id", params.prospectId);
      if (params.sessionId) q = q.eq("session_id", params.sessionId);

      const { data, error } = await q;
      if (error) throw error;

      setRows(data ?? []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.contextType, params.userId, params.prospectId, params.sessionId]);

  const filtered = useMemo(() => applyFilter(filter, rows), [filter, rows]);
  const failedCount = useMemo(() => rows.filter(r => r.status === "failed").length, [rows]);

  const retryAllFailed = async () => {
    await supabase.rpc("retry_failed_document_jobs" as any, {
      p_context_type: params.contextType,
      p_user_id: params.userId ?? null,
      p_prospect_id: params.prospectId ?? null,
      p_session_id: params.sessionId ?? null,
    });
    await refresh();
  };

  return { rows, filtered, loading, filter, setFilter, failedCount, refresh, retryAllFailed };
}
