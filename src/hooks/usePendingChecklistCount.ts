import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useOrgId } from "@/hooks/useOrgId";

export function usePendingChecklistCount() {
  const { orgId } = useOrgId();
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!orgId) return;
    const fetch = async () => {
      const { count: c } = await supabase
        .from("learner_doc_checklist")
        .select("id", { count: "exact", head: true })
        .eq("org_id", orgId)
        .eq("status", "submitted");
      setCount(c ?? 0);
    };
    fetch();
  }, [orgId]);

  return count;
}
