import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export function useFailedDocJobsCount() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const fetch = async () => {
      const { count: c } = await supabase
        .from("document_generation_jobs")
        .select("id", { count: "exact", head: true })
        .eq("status", "failed");
      setCount(c ?? 0);
    };
    fetch();
  }, []);

  return count;
}
