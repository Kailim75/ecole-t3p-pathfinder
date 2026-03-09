import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";

export interface ChecklistItem {
  id: string;
  status: string;
  rejection_reason: string | null;
  org_id: string;
  storage_path: string | null;
  submitted_at: string | null;
  requirement: {
    label: string;
    is_blocking: boolean;
  } | null;
}

export function useChecklistDocuments() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [items, setItems] = useState<ChecklistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadingId, setUploadingId] = useState<string | null>(null);

  const fetchChecklist = useCallback(async () => {
    if (!user) return;
    const { data, error } = await supabase
      .from("learner_doc_checklist")
      .select(`
        id, status, rejection_reason, org_id, storage_path, submitted_at,
        requirement:formation_doc_requirements(label, is_blocking)
      `)
      .order("created_at", { ascending: true });

    if (error) {
      console.error("checklist fetch error:", error.message);
    }
    setItems((data as unknown as ChecklistItem[]) ?? []);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    fetchChecklist();
  }, [fetchChecklist]);

  const hasBlockingIncomplete = items.some(
    (i) => i.requirement?.is_blocking && i.status !== "validated"
  );

  const uploadDocument = useCallback(
    async (checklistId: string, file: File) => {
      if (!user) return;
      const item = items.find((i) => i.id === checklistId);
      if (!item) return;

      setUploadingId(checklistId);

      try {
        // Step 1: Upload to storage (strict separation)
        const ext = file.name.split(".").pop() ?? "pdf";
        const storagePath = `org/${item.org_id}/users/${user.id}/submissions/${checklistId}.${ext}`;

        const { error: uploadError } = await supabase.storage
          .from("submissions")
          .upload(storagePath, file, {
            contentType: file.type,
            upsert: true,
          });

        if (uploadError) {
          throw new Error(`Upload échoué: ${uploadError.message}`);
        }

        // Step 2: Only update DB if upload succeeded
        const { error: updateError } = await supabase
          .from("learner_doc_checklist")
          .update({
            status: "submitted",
            storage_path: storagePath,
            submitted_at: new Date().toISOString(),
            rejection_reason: null,
          })
          .eq("id", checklistId);

        if (updateError) {
          throw new Error(`Mise à jour échouée: ${updateError.message}`);
        }

        toast({ title: "✅ Document envoyé", description: "Votre document est en cours de vérification par le centre." });

        // Step 3: Invalidate caches
        await fetchChecklist();
        queryClient.invalidateQueries({ queryKey: ["checklist"] });
        queryClient.invalidateQueries({ queryKey: ["admin-checklist"] });
        queryClient.invalidateQueries({ queryKey: ["access-status"] });
        queryClient.invalidateQueries({ queryKey: ["apprenant-modules"] });
      } catch (err: any) {
        toast({
          title: "Erreur",
          description: err.message || "Impossible d'envoyer le document.",
          variant: "destructive",
        });
      } finally {
        setUploadingId(null);
      }
    },
    [user, items, fetchChecklist, queryClient]
  );

  return {
    items,
    loading,
    uploadingId,
    hasBlockingIncomplete,
    uploadDocument,
    refetch: fetchChecklist,
  };
}
