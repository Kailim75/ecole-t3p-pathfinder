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
