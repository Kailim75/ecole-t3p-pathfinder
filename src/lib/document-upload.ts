import { supabase } from "@/integrations/supabase/client";
import { elementToPdfBlob } from "./pdf-generator";

export async function generateAndUpload(
  jobId: string,
  orgId: string,
  userId: string,
  htmlContainer: HTMLElement,
) {
  // 1) PDF blob
  const blob = await elementToPdfBlob(htmlContainer);

  // 2) upload storage
  const outputPath = `org/${orgId}/users/${userId}/generated-docs/${jobId}.pdf`;

  const up = await supabase.storage
    .from("generated-docs")
    .upload(outputPath, blob, { contentType: "application/pdf", upsert: true });

  if (up.error) throw up.error;

  // 3) finaliser le job via RPC
  const { error } = await supabase.rpc("finalize_document_job" as any, {
    p_job_id: jobId,
    p_output_path: outputPath,
    p_status: "generated",
    p_error_code: null,
    p_error_message: null,
  });

  if (error) throw error;

  return outputPath;
}
