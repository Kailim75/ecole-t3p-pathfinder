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
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader.startsWith("Bearer ")) return json({ error: "Missing bearer token" }, 401);

    const body = await req.json();
    const template_id: string = body.template_id;
    const instructions: string = body.instructions ?? "";
    const mode: "create" | "improve" = body.mode ?? "improve";

    if (!template_id) return json({ error: "template_id required" }, 400);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!lovableApiKey) return json({ error: "LOVABLE_API_KEY is not configured" }, 500);

    // Client with user's JWT (RLS)
    const supa = createClient(supabaseUrl, supabaseKey, {
      global: { headers: { Authorization: authHeader } },
    });

    // Check user identity
    const { data: { user }, error: userErr } = await supa.auth.getUser();
    if (userErr || !user) return json({ error: "Not authenticated" }, 401);

    // Load template (RLS ensures org membership)
    const { data: tpl, error: tplErr } = await supa
      .from("document_templates")
      .select("id, org_id, key, name, category, format, template_body, variables_schema, ai_instructions")
      .eq("id", template_id)
      .single();

    if (tplErr || !tpl) return json({ error: "Template not found / forbidden" }, 404);
    if (tpl.format !== "html_pdf") return json({ error: "Only html_pdf supported in assist v1" }, 400);

    // Check org_admin via RLS function
    const { data: isAdmin } = await supa.rpc("is_org_admin", {
      _user_id: user.id,
      _org_id: tpl.org_id,
    });
    if (!isAdmin) return json({ error: "Forbidden (org_admin required)" }, 403);

    const system = `
You are a document-template assistant for a French training center CRM.
Goal: produce clean A4 HTML for PDF generation (html2pdf/jsPDF), with reliable page breaks and professional layout.
Return ONLY valid JSON matching the provided JSON Schema (strict).
- Use {{dot.notation}} variables (no logic).
- Keep it compliant & administrative (DREETS/Qualiopi-ready tone).
- Include minimal A4 CSS, avoid overly complex layouts.
- Do NOT invent legal identifiers (SIRET, etc). Use variables.
    `.trim();

    const userPrompt = `
MODE: ${mode}
TEMPLATE_META:
- name: ${tpl.name}
- key: ${tpl.key}
- category: ${tpl.category}
EXISTING_HTML:
${tpl.template_body}

ADMIN_INSTRUCTIONS:
${instructions || tpl.ai_instructions || "(none)"}

TASK:
1) Improve the template for A4 printing (header/footer, spacing, avoid-break/page-break helpers)
2) Ensure variables are consistent and complete
3) Output variables_schema listing all variables used
4) Add warnings for missing mandatory blocks (footer, org identifiers placeholders, etc)
    `.trim();

    // Use tool calling for structured output via Lovable AI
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
              name: "template_assist_v1",
              description: "Return the improved HTML template, variables schema and warnings.",
              parameters: {
                type: "object",
                required: ["template_body", "variables_schema", "warnings"],
                additionalProperties: false,
                properties: {
                  template_body: { type: "string", description: "The full improved HTML template body" },
                  variables_schema: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["key", "label", "required"],
                      additionalProperties: false,
                      properties: {
                        key: { type: "string" },
                        label: { type: "string" },
                        required: { type: "boolean" },
                        type: {
                          type: "string",
                          enum: ["string", "number", "date", "email", "phone", "address", "id", "url"],
                        },
                        example: { type: "string" },
                      },
                    },
                  },
                  warnings: { type: "array", items: { type: "string" } },
                },
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "template_assist_v1" } },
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

    // Store as draft (admin validates before applying)
    const { error: upErr } = await supa
      .from("document_templates")
      .update({
        ai_draft_body: parsed.template_body,
        ai_draft_schema: parsed.variables_schema,
        ai_last_result: parsed,
        ai_last_run_at: new Date().toISOString(),
      })
      .eq("id", template_id);

    if (upErr) return json({ error: upErr.message }, 400);

    return json({ ok: true, draft: parsed });
  } catch (e) {
    console.error("template-assist error:", e);
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
