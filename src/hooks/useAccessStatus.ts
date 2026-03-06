import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export interface AccessStatus {
  allowed: boolean;
  reason?: string;
  suspension_reason?: string;
  suspended_until?: string;
  grace_period_end?: string;
  billing_status?: string;
  bypass?: string;
}

export function useAccessStatus() {
  const { user, role, loading: authLoading } = useAuth();
  const [status, setStatus] = useState<AccessStatus | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setStatus(null);
      setLoading(false);
      return;
    }

    // super_admin always allowed - skip RPC call
    if (role === "super_admin") {
      setStatus({ allowed: true, bypass: "super_admin" });
      setLoading(false);
      return;
    }

    const check = async () => {
      const { data, error } = await supabase.rpc("get_access_status");
      if (error) {
        console.error("Access status check failed:", error.message);
        // On error, allow access to avoid lockout
        setStatus({ allowed: true });
      } else {
        setStatus(data as unknown as AccessStatus);
      }
      setLoading(false);
    };

    check();
  }, [user, role, authLoading]);

  return { accessStatus: status, accessLoading: loading };
}
