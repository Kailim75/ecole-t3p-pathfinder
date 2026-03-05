import { supabase } from "@/integrations/supabase/client";

// ── Types ──────────────────────────────────────────────────
export interface GenerationJobInput {
  templateId: string;
  orgId: string;
  userId?: string;
  contextType?: "manual" | "apprenant" | "prospect" | "session";
  contextIds?: Record<string, string>;
  forceGenerate?: boolean;
}

export interface GenerationJob {
  id: string;
  org_id: string;
  user_id: string | null;
  template_id: string;
  context_type: string;
  context_ids: Record<string, string>;
  status: string;
  error_code: string | null;
  error_message: string | null;
  missing_fields: string[] | null;
  output_path: string | null;
  payload: Record<string, string>;
  force_generate: boolean;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
  updated_at: string;
}

export interface DocTemplate {
  id: string;
  key: string;
  title: string;
  status: string;
  html_body: string;
  css: string | null;
  variables_schema: VariableSpec[];
  version: number;
  category: string;
  org_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface VariableSpec {
  name: string;
  type: string;
  label: string;
  required?: boolean;
}

// ── Default variables ──────────────────────────────────────
export const DEFAULT_VARIABLES: VariableSpec[] = [
  { name: "prenom", type: "string", label: "Prénom de l'apprenant", required: true },
  { name: "nom", type: "string", label: "Nom de l'apprenant", required: true },
  { name: "email", type: "string", label: "Email" },
  { name: "formation", type: "string", label: "Type de formation" },
  { name: "date_debut", type: "string", label: "Date de début" },
  { name: "date_fin", type: "string", label: "Date de fin" },
  { name: "cohorte", type: "string", label: "Nom de la cohorte" },
  { name: "date_generation", type: "string", label: "Date de génération" },
  { name: "organisme", type: "string", label: "Nom de l'organisme" },
];

export const TEMPLATE_CATEGORIES = [
  { value: "convention", label: "Convention" },
  { value: "convocation", label: "Convocation" },
  { value: "attestation", label: "Attestation" },
  { value: "programme", label: "Programme" },
  { value: "facture", label: "Facture" },
  { value: "autre", label: "Autre" },
] as const;

export const SUGGESTED_KEYS = [
  { value: "convention_formation", label: "Convention de formation" },
  { value: "convocation", label: "Convocation" },
  { value: "attestation_fin", label: "Attestation de fin de formation" },
  { value: "programme", label: "Programme de formation" },
  { value: "facture", label: "Facture" },
  { value: "reglement_interieur", label: "Règlement intérieur" },
  { value: "feuille_emargement", label: "Feuille d'émargement" },
  { value: "certificat", label: "Certificat de réalisation" },
];

// ── Variable resolver ──────────────────────────────────────
export async function resolveVariables(
  contextType: string,
  contextIds: Record<string, string>,
  orgId: string,
): Promise<Record<string, string>> {
  const vars: Record<string, string> = {
    date_generation: new Date().toLocaleDateString("fr-FR"),
  };

  // Get org branding
  const { data: branding } = await supabase
    .from("org_branding")
    .select("*")
    .eq("org_id", orgId)
    .maybeSingle();
  
  const { data: org } = await supabase
    .from("organizations")
    .select("name")
    .eq("id", orgId)
    .maybeSingle();

  vars.organisme = branding?.email_from_name || org?.name || "Organisme";

  // Resolve user profile if user_id provided
  const userId = contextIds.user_id;
  if (userId) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("first_name, last_name, formation_type, start_date, end_date")
      .eq("user_id", userId)
      .maybeSingle();
    if (profile) {
      vars.prenom = profile.first_name;
      vars.nom = profile.last_name;
      vars.formation = (profile.formation_type ?? "").toUpperCase();
      vars.date_debut = profile.start_date
        ? new Date(profile.start_date).toLocaleDateString("fr-FR")
        : "";
      vars.date_fin = profile.end_date
        ? new Date(profile.end_date).toLocaleDateString("fr-FR")
        : "";
    }
  }

  // Resolve cohort if provided
  const cohortId = contextIds.cohort_id;
  if (cohortId) {
    const { data: cohort } = await supabase
      .from("cohorts")
      .select("name, formation_type, start_date, end_date")
      .eq("id", cohortId)
      .maybeSingle();
    if (cohort) {
      vars.cohorte = cohort.name;
      if (!vars.formation) vars.formation = cohort.formation_type?.toUpperCase() ?? "";
      if (!vars.date_debut) vars.date_debut = new Date(cohort.start_date).toLocaleDateString("fr-FR");
      if (!vars.date_fin) vars.date_fin = new Date(cohort.end_date).toLocaleDateString("fr-FR");
    }
  }

  return vars;
}

// ── Check missing fields ───────────────────────────────────
export function checkMissingFields(
  schema: VariableSpec[],
  resolved: Record<string, string>,
): string[] {
  return schema
    .filter((v) => v.required !== false && (!resolved[v.name] || resolved[v.name].trim() === ""))
    .map((v) => v.name);
}

// ── Render template ────────────────────────────────────────
export function renderTemplate(
  htmlBody: string,
  css: string | null,
  vars: Record<string, string>,
): string {
  let html = htmlBody;
  Object.entries(vars).forEach(([k, v]) => {
    html = html.replace(new RegExp(`\\{\\{${k}\\}\\}`, "g"), v ?? "");
  });
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${css ?? ""}</style></head><body>${html}</body></html>`;
}

// ── Preview with highlights ────────────────────────────────
export function renderPreview(
  htmlBody: string,
  css: string | null,
  vars: Record<string, string>,
  schema: VariableSpec[],
): string {
  let html = htmlBody;
  schema.forEach((v) => {
    const value = vars[v.name];
    const display = value
      ? value
      : `<span style="background:#fef08a;padding:0 2px;border-radius:2px">[${v.label}]</span>`;
    html = html.replace(new RegExp(`\\{\\{${v.name}\\}\\}`, "g"), display);
  });
  return `<style>${css ?? ""}</style>${html}`;
}

// ── Create generation job ──────────────────────────────────
export async function createGenerationJob(
  input: GenerationJobInput,
): Promise<{ job?: GenerationJob; missingFields?: string[]; error?: string }> {
  // Fetch template
  const { data: template, error: tplErr } = await supabase
    .from("document_templates")
    .select("*")
    .eq("id", input.templateId)
    .single();
  if (tplErr || !template) return { error: "Template introuvable" };

  const tpl = template as any as DocTemplate;

  // Resolve variables
  const resolved = await resolveVariables(
    input.contextType ?? "manual",
    input.contextIds ?? {},
    input.orgId,
  );

  // Check missing
  const missing = checkMissingFields(tpl.variables_schema ?? [], resolved);

  if (missing.length > 0 && !input.forceGenerate) {
    return { missingFields: missing };
  }

  // Create job
  const { data: job, error: jobErr } = await supabase
    .from("document_generation_jobs")
    .insert({
      org_id: input.orgId,
      user_id: input.userId ?? null,
      template_id: input.templateId,
      context_type: input.contextType ?? "manual",
      context_ids: input.contextIds ?? {},
      status: "processing",
      payload: resolved,
      force_generate: input.forceGenerate ?? false,
      started_at: new Date().toISOString(),
    } as any)
    .select("*")
    .single();

  if (jobErr) return { error: jobErr.message };

  // Generate HTML file and upload
  try {
    const fullHtml = renderTemplate(tpl.html_body, tpl.css, resolved);
    const blob = new Blob([fullHtml], { type: "text/html" });
    const userId = input.userId ?? "system";
    const fileName = `${tpl.key}_${Date.now()}.html`;
    const storagePath = `org/${input.orgId}/users/${userId}/generated-docs/${(job as any).id}_${fileName}`;

    const { error: uploadErr } = await supabase.storage
      .from("generated-docs")
      .upload(storagePath, blob, { contentType: "text/html" });

    if (uploadErr) throw new Error(uploadErr.message);

    // Update job as generated
    await supabase
      .from("document_generation_jobs")
      .update({
        status: "generated",
        output_path: storagePath,
        finished_at: new Date().toISOString(),
      } as any)
      .eq("id", (job as any).id);

    // Also create a document record for backward compat
    await supabase.from("documents").insert({
      template_id: input.templateId,
      user_id: input.userId ?? null,
      org_id: input.orgId,
      status: "generated",
      payload: resolved,
      storage_path: storagePath,
      file_name: fileName,
      mime_type: "text/html",
      generated_at: new Date().toISOString(),
    } as any);

    // Log success
    await supabase.from("document_generation_logs").insert({
      org_id: input.orgId,
      job_id: (job as any).id,
      level: "info",
      message: `Document généré: ${tpl.title}`,
      payload: { template_key: tpl.key, file_name: fileName },
    } as any);

    return { job: { ...(job as any), status: "generated", output_path: storagePath } };
  } catch (e: any) {
    // Mark job failed
    await supabase
      .from("document_generation_jobs")
      .update({
        status: "failed",
        error_code: "GENERATION_ERROR",
        error_message: e.message,
        finished_at: new Date().toISOString(),
      } as any)
      .eq("id", (job as any).id);

    await supabase.from("document_generation_logs").insert({
      org_id: input.orgId,
      job_id: (job as any).id,
      level: "error",
      message: `Échec génération: ${e.message}`,
    } as any);

    return { error: e.message };
  }
}

// ── Auto-fail stale jobs ───────────────────────────────────
export async function autoFailStaleJobs(orgId: string): Promise<number> {
  const fifteenMinAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString();
  const { data: stale } = await supabase
    .from("document_generation_jobs")
    .select("id")
    .eq("org_id", orgId)
    .in("status", ["queued", "processing"])
    .lt("updated_at", fifteenMinAgo);

  if (!stale?.length) return 0;

  for (const job of stale) {
    await supabase
      .from("document_generation_jobs")
      .update({
        status: "failed",
        error_code: "TIMEOUT",
        error_message: "Job expiré après 15 minutes sans réponse",
        finished_at: new Date().toISOString(),
      } as any)
      .eq("id", job.id);
  }
  return stale.length;
}

// ── Retry a failed job ─────────────────────────────────────
export async function retryJob(jobId: string): Promise<{ job?: GenerationJob; error?: string }> {
  const { data: oldJob } = await supabase
    .from("document_generation_jobs")
    .select("*")
    .eq("id", jobId)
    .single();
  if (!oldJob) return { error: "Job introuvable" };
  const j = oldJob as any;

  return createGenerationJob({
    templateId: j.template_id,
    orgId: j.org_id,
    userId: j.user_id,
    contextType: j.context_type,
    contextIds: j.context_ids,
    forceGenerate: j.force_generate,
  });
}
