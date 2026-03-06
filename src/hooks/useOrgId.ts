import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export function useOrgId() {
  const [orgId, setOrgId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setLoading(false); return; }

      const { data } = await supabase
        .from("user_org_context" as any)
        .select("active_org_id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (data && (data as any).active_org_id) {
        setOrgId((data as any).active_org_id);
      } else {
        // fallback: first org membership
        const { data: mem } = await supabase
          .from("organization_members")
          .select("org_id")
          .eq("user_id", user.id)
          .limit(1)
          .maybeSingle();
        setOrgId(mem?.org_id ?? null);
      }
      setLoading(false);
    };
    fetch();
  }, []);

  return { orgId, loading };
}
