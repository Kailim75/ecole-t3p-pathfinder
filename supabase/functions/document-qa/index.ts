import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

function json(res: unknown, status = 200) {
  return new Response(JSON.stringify(res), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader.startsWith("Bearer ")) return json({ error: "Missing bearer token" }, 401);

    const body = await req.json();
    const job_id: string = body.job_id;
    const compiled_html: string | undefined = body.compiled_html;

    if (!job_id) return json({ error: "job_id required" }, 400);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!lovableApiKey) return json({ error: "LOVABLE_API_KEY is not configured" }, 500);

    const supa = createClient(supabaseUrl, supabaseKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: userErr } = await supa.auth.getUser();
    if (userErr || !user) return json({ error: "Not authenticated" }, 401);

    // Load job (RLS ensures org membership)
    const { data: job, error: jobErr } = await supa
      .from("document_generation_jobs")
      .select("id, template_id, org_id, context_type, user_id, prospect_id, session_id")
      .eq("id", job_id)
      .single();
    if (jobErr || !job) return json({ error: "Job not found / forbidden" }, 404);

    // Check org_admin
    const { data: isAdmin } = await supa.rpc("is_org_admin", {
      _user_id: user.id,
      _org_id: job.org_id,
    });
    if (!isAdmin) return json({ error: "Forbidden (org_admin required)" }, 403);

    const { data: tpl, error: tplErr } = await supa
      .from("document_templates")
      .select("id, name, category, template_body, variables_schema")
      .eq("id", job.template_id)
      .single();
    if (tplErr || !tpl) return json({ error: "Template not found / forbidden" }, 404);

    const html = compiled_html ?? tpl.template_body;

    const system = `
You are a QA inspector for A4 PDF-ready HTML templates.
Return ONLY JSON matching schema (strict). Focus on:
- Missing administrative blocks (footer identifiers placeholders)
- Bad page breaks (tables split, missing avoid-break)
- Inconsistent variables / empty placeholders
- Print readability (margins, font sizes)
Give score 0-100 and actionable issues.
    `.trim();

    const userPrompt = `
DOC_META: ${tpl.name} / ${tpl.category}
VARIABLES_SCHEMA: ${JSON.stringify(tpl.variables_schema)}
HTML:
${html}
    `.trim();

    const aiRes = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${lovableApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: system },
          { role: "user", content: userPrompt },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "doc_qa_v1",
              description: "Return QA score, issues and suggestions for the document template.",
              parameters: {
                type: "object",
                required: ["score", "issues", "suggestions"],
                additionalProperties: false,
                properties: {
                  score: { type: "integer", description: "Quality score 0-100" },
                  issues: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["severity", "title", "details"],
                      additionalProperties: false,
                      properties: {
                        severity: { type: "string", enum: ["info", "warn", "error"] },
                        title: { type: "string" },
                        details: { type: "string" },
                      },
                    },
                  },
                  suggestions: { type: "array", items: { type: "string" } },
                },
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "doc_qa_v1" } },
        temperature: 0.2,
      }),
    });

    if (!aiRes.ok) {
      const status = aiRes.status;
      if (status === 429) return json({ error: "Rate limit exceeded, please try again later." }, 429);
      if (status === 402) return json({ error: "AI credits exhausted, please add funds." }, 402);
      const errText = await aiRes.text();
      console.error("AI gateway error:", status, errText);
      return json({ error: "AI gateway error" }, 502);
    }

    const aiPayload = await aiRes.json();
    const toolCall = aiPayload?.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall?.function?.arguments) return json({ error: "No model content" }, 502);

    const parsed = JSON.parse(toolCall.function.arguments);

    // Store QA result on job
    await supa.from("document_generation_jobs").update({
      qa_score: parsed.score,
      qa_issues: parsed.issues,
      qa_checked_at: new Date().toISOString(),
    }).eq("id", job_id);

    return json({ ok: true, qa: parsed });
  } catch (e) {
    console.error("document-qa error:", e);
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
