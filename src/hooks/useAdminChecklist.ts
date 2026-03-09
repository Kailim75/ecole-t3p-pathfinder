import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useOrgId } from "@/hooks/useOrgId";
import { toast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";

export interface AdminChecklistItem {
  id: string;
  status: string;
  rejection_reason: string | null;
  org_id: string;
  storage_path: string | null;
  submitted_at: string | null;
  enrollment_id: string;
  requirement: {
    label: string;
    is_blocking: boolean;
  } | null;
  // joined profile info
  user_email?: string;
  user_name?: string;
}

export function useAdminChecklist() {
  const { orgId } = useOrgId();
  const queryClient = useQueryClient();
  const [items, setItems] = useState<AdminChecklistItem[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchItems = useCallback(async () => {
    if (!orgId) return;
    const { data, error } = await supabase
      .from("learner_doc_checklist")
      .select(`
        id, status, rejection_reason, org_id, storage_path, submitted_at, enrollment_id,
        requirement:formation_doc_requirements(label, is_blocking),
        enrollment:enrollments(user_id, user:profiles(full_name, email))
      `)
      .eq("org_id", orgId)
      .in("status", ["submitted", "validated", "rejected"])
      .order("submitted_at", { ascending: false });

    if (error) {
      console.error("admin checklist fetch:", error.message);
      setItems([]);
    } else {
      const mapped = ((data as any[]) ?? []).map((row) => ({
        ...row,
        user_email: row.enrollment?.user?.email ?? "",
        user_name: row.enrollment?.user?.full_name ?? "",
        enrollment: undefined,
      }));
      setItems(mapped);
    }
    setLoading(false);
  }, [orgId]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const getSignedUrl = useCallback(async (storagePath: string) => {
    const { data, error } = await supabase.storage
      .from("submissions")
      .createSignedUrl(storagePath, 300); // 5 min
    if (error) {
      toast({ title: "Erreur", description: "Impossible d'accéder au fichier.", variant: "destructive" });
      return null;
    }
    return data.signedUrl;
  }, []);

  const invalidateAll = useCallback(async () => {
    await fetchItems();
    queryClient.invalidateQueries({ queryKey: ["checklist"] });
    queryClient.invalidateQueries({ queryKey: ["admin-checklist"] });
    queryClient.invalidateQueries({ queryKey: ["access-status"] });
    queryClient.invalidateQueries({ queryKey: ["apprenant-modules"] });
  }, [fetchItems, queryClient]);

  const validateItem = useCallback(
    async (checklistId: string) => {
      const { error } = await supabase
        .from("learner_doc_checklist")
        .update({
          status: "validated",
          validated_at: new Date().toISOString(),
          rejection_reason: null,
        })
        .eq("id", checklistId);

      if (error) {
        toast({ title: "Erreur", description: error.message, variant: "destructive" });
        return;
      }
      toast({ title: "✅ Document validé", description: "L'apprenant sera notifié du déblocage éventuel." });
      await invalidateAll();
    },
    [invalidateAll]
  );

  const rejectItem = useCallback(
    async (checklistId: string, reason: string) => {
      if (!reason.trim()) {
        toast({ title: "Motif obligatoire", description: "Veuillez saisir un motif de rejet.", variant: "destructive" });
        return;
      }
      const { error } = await supabase
        .from("learner_doc_checklist")
        .update({
          status: "rejected",
          rejection_reason: reason.trim(),
        })
        .eq("id", checklistId);

      if (error) {
        toast({ title: "Erreur", description: error.message, variant: "destructive" });
        return;
      }
      toast({ title: "❌ Document rejeté", description: "L'apprenant verra le motif et pourra renvoyer le document." });
      await invalidateAll();
    },
    [invalidateAll]
  );

  return {
    items,
    loading,
    getSignedUrl,
    validateItem,
    rejectItem,
    refetch: fetchItems,
  };
}
