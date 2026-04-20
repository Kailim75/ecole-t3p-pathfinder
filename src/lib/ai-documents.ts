import { supabase } from "@/integrations/supabase/client";

export async function aiProposeTemplate(templateId: string, instructions: string) {
  const { data, error } = await supabase.functions.invoke("template-assist", {
    body: { template_id: templateId, instructions, mode: "improve" },
  });
  if (error) throw error;
  return data;
}

export async function aiQaJob(jobId: string) {
  const { data, error } = await supabase.functions.invoke("document-qa", {
    body: { job_id: jobId },
  });
  if (error) throw error;
  return data;
}

export async function applyAiDraft(templateId: string) {
  const { data: tpl, error: e1 } = await supabase
    .from("document_templates")
    .select("ai_draft_body, ai_draft_schema")
    .eq("id", templateId)
    .single();
  if (e1) throw e1;

  const { error: e2 } = await supabase
    .from("document_templates")
    .update({
      template_body: tpl.ai_draft_body,
      variables_schema: tpl.ai_draft_schema,
      updated_at: new Date().toISOString(),
    })
    .eq("id", templateId);
  if (e2) throw e2;
}
