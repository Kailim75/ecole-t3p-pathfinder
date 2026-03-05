import { supabase } from "@/integrations/supabase/client";

// ── Types ──────────────────────────────────────────────────
export interface GenerationJobInput {
  templateId: string;
  orgId: string;
  userId?: string;
  prospectId?: string;
  sessionId?: string;
  contextType: "manual" | "apprenant" | "prospect" | "session" | "org";
  forceGenerate?: boolean;
}

export interface GenerationJob {
  id: string;
  org_id: string;
  user_id: string | null;
  prospect_id: string | null;
  session_id: string | null;
  template_id: string;
  context_type: string;
  status: string;
  error_code: string | null;
  error_message: string | null;
  missing_fields: string[];
  output_path: string | null;
  retry_count: number;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
  updated_at: string;
}

export interface DocTemplate {
  id: string;
  org_id: string;
  key: string;
  name: string;
  category: string;
  format: string;
  template_body: string;
  variables_schema: VariableSpec[];
  is_active: boolean;
  version: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  // Legacy compat
  title?: string;
  html_body?: string;
  css?: string | null;
  status?: string;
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

// ── Helpers to get template fields (handles both old and new columns) ──
export function tplName(t: DocTemplate): string {
  return t.name || t.title || "";
}
export function tplBody(t: DocTemplate): string {
  return t.template_body || t.html_body || "";
}
export function tplActive(t: DocTemplate): boolean {
  if (typeof t.is_active === "boolean") return t.is_active;
  return t.status === "published";
}

// ── Variable resolver ──────────────────────────────────────
export async function resolveVariables(
  contextType: string,
  ids: { userId?: string; prospectId?: string; sessionId?: string },
  orgId: string,
): Promise<Record<string, string>> {
  const vars: Record<string, string> = {
    date_generation: new Date().toLocaleDateString("fr-FR"),
  };

  // Org name / branding
  const [{ data: branding }, { data: org }] = await Promise.all([
    supabase.from("org_branding").select("email_from_name").eq("org_id", orgId).maybeSingle(),
    supabase.from("organizations").select("name").eq("id", orgId).maybeSingle(),
  ]);
  vars.organisme = (branding as any)?.email_from_name || org?.name || "Organisme";

  // Profile
  if (ids.userId) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("first_name, last_name, formation_type, start_date, end_date")
      .eq("user_id", ids.userId)
      .maybeSingle();
    if (profile) {
      vars.prenom = profile.first_name;
      vars.nom = profile.last_name;
      vars.formation = (profile.formation_type ?? "").toUpperCase();
      vars.date_debut = profile.start_date ? new Date(profile.start_date).toLocaleDateString("fr-FR") : "";
      vars.date_fin = profile.end_date ? new Date(profile.end_date).toLocaleDateString("fr-FR") : "";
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
export function renderTemplate(body: string, css: string | null, vars: Record<string, string>): string {
  let html = body;
  Object.entries(vars).forEach(([k, v]) => {
    html = html.replace(new RegExp(`\\{\\{${k}\\}\\}`, "g"), v ?? "");
  });
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${css ?? ""}</style></head><body>${html}</body></html>`;
}

// ── Preview with highlights ────────────────────────────────
export function renderPreview(body: string, css: string | null, vars: Record<string, string>, schema: VariableSpec[]): string {
  let html = body;
  schema.forEach((v) => {
    const value = vars[v.name];
    const display = value || `<span style="background:#fef08a;padding:0 2px;border-radius:2px">[${v.label}]</span>`;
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
  const body = tplBody(tpl);

  // Resolve variables
  const resolved = await resolveVariables(input.contextType, {
    userId: input.userId,
    prospectId: input.prospectId,
    sessionId: input.sessionId,
  }, input.orgId);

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
      prospect_id: input.prospectId ?? null,
      session_id: input.sessionId ?? null,
      template_id: input.templateId,
      context_type: input.contextType,
      status: "processing",
      missing_fields: missing,
      started_at: new Date().toISOString(),
    } as any)
    .select("*")
    .single();

  if (jobErr) return { error: jobErr.message };
  const jobRow = job as any;

  // Generate HTML and upload
  try {
    const fullHtml = renderTemplate(body, tpl.css ?? null, resolved);
    const blob = new Blob([fullHtml], { type: "text/html" });
    const userId = input.userId ?? "system";
    const fileName = `${tpl.key}_${Date.now()}.html`;
    const storagePath = `org/${input.orgId}/users/${userId}/generated-docs/${jobRow.id}_${fileName}`;

    const { error: uploadErr } = await supabase.storage
      .from("generated-docs")
      .upload(storagePath, blob, { contentType: "text/html" });
    if (uploadErr) throw new Error(uploadErr.message);

    // Update job → generated
    await supabase.from("document_generation_jobs").update({
      status: "generated",
      output_path: storagePath,
      finished_at: new Date().toISOString(),
    } as any).eq("id", jobRow.id);

    // Create legacy document record
    if (input.userId) {
      await supabase.from("documents").insert({
        template_id: input.templateId,
        user_id: input.userId,
        org_id: input.orgId,
        status: "generated",
        payload: resolved,
        storage_path: storagePath,
        file_name: fileName,
        mime_type: "text/html",
        generated_at: new Date().toISOString(),
      } as any);
    }

    // Log
    await supabase.from("document_generation_logs").insert({
      org_id: input.orgId,
      job_id: jobRow.id,
      level: "info",
      message: `Document généré: ${tplName(tpl)}`,
      payload: { template_key: tpl.key, file_name: fileName },
    } as any);

    return { job: { ...jobRow, status: "generated", output_path: storagePath } };
  } catch (e: any) {
    await supabase.from("document_generation_jobs").update({
      status: "failed",
      error_code: "GENERATION_ERROR",
      error_message: e.message,
      finished_at: new Date().toISOString(),
    } as any).eq("id", jobRow.id);

    await supabase.from("document_generation_logs").insert({
      org_id: input.orgId,
      job_id: jobRow.id,
      level: "error",
      message: `Échec: ${e.message}`,
    } as any);

    return { error: e.message };
  }
}

// ── Auto-fail stale jobs ───────────────────────────────────
export async function autoFailStaleJobs(orgId: string): Promise<number> {
  const cutoff = new Date(Date.now() - 15 * 60 * 1000).toISOString();
  const { data: stale } = await supabase
    .from("document_generation_jobs")
    .select("id")
    .eq("org_id", orgId)
    .in("status", ["queued", "processing"])
    .lt("updated_at", cutoff);

  if (!stale?.length) return 0;
  for (const j of stale) {
    await supabase.from("document_generation_jobs").update({
      status: "failed",
      error_code: "TIMEOUT",
      error_message: "Job expiré après 15 minutes",
      finished_at: new Date().toISOString(),
    } as any).eq("id", j.id);
  }
  return stale.length;
}

// ── Retry a failed job ─────────────────────────────────────
export async function retryJob(jobId: string): Promise<{ job?: GenerationJob; error?: string }> {
  const { data: old } = await supabase
    .from("document_generation_jobs")
    .select("*")
    .eq("id", jobId)
    .single();
  if (!old) return { error: "Job introuvable" };
  const j = old as any;

  // Increment retry_count on original
  await supabase.from("document_generation_jobs").update({
    retry_count: (j.retry_count ?? 0) + 1,
    last_retry_at: new Date().toISOString(),
  } as any).eq("id", jobId);

  return createGenerationJob({
    templateId: j.template_id,
    orgId: j.org_id,
    userId: j.user_id ?? undefined,
    prospectId: j.prospect_id ?? undefined,
    sessionId: j.session_id ?? undefined,
    contextType: j.context_type,
    forceGenerate: true,
  });
}
