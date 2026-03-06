import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const MODULE_CODES = [
  "COMMUN_A", "COMMUN_B", "COMMUN_C", "COMMUN_D", "COMMUN_E",
  "TAXI_FT", "TAXI_GT", "VTC_FV", "VTC_GV", "VMDTR_FM", "VMDTR_GM",
];

const FORMATION_CODES = [
  "taxi_initial", "vtc_initial", "vmdtr_initial",
  "passerelle_taxi", "passerelle_vtc", "passerelle_vmdtr",
];

// Prefix mapping: filename starts with letter prefix
const PREFIX_MAP: Record<string, string> = {
  "A": "COMMUN_A", "B": "COMMUN_B", "C": "COMMUN_C",
  "D": "COMMUN_D", "E": "COMMUN_E",
};

// Keyword mapping for specialty modules (confidence 0.8)
const KEYWORD_RULES: { keywords: string[]; module_code: string }[] = [
  { keywords: ["territoire", "local"], module_code: "TAXI_FT" },
  { keywords: ["taxi", "taxis", "reglementation-nationale", "reglementation_nationale"], module_code: "TAXI_GT" },
  { keywords: ["developpement", "commercial"], module_code: "VTC_FV" },
  { keywords: ["vtc", "activite-vtc", "activite_vtc"], module_code: "VTC_GV" },
  { keywords: ["moto", "motocyclette", "2-roues", "2_roues", "deux-roues"], module_code: "VMDTR_FM" },
  { keywords: ["passager", "prise-en-charge", "prise_en_charge"], module_code: "VMDTR_GM" },
];

interface FileInput {
  file_temp_id: string;
  filename: string;
  mime: string;
  size: number;
  text_excerpt?: string;
}

interface ClassificationResult {
  file_temp_id: string;
  kind: "course_pdf" | "qcm" | "exam" | "unknown";
  module_code: string | null;
  formation_code: string | null;
  title: string;
  confidence: number;
  warnings: string[];
  suggested_actions: { replace_existing: boolean; publish: boolean };
}

function heuristicClassify(file: FileInput): ClassificationResult | null {
  const fn = file.filename.toUpperCase().replace(/[^A-Z0-9_]/g, "_");
  const fnLower = file.filename.toLowerCase().replace(/[^a-z0-9]/g, "_");

  // 1) Exact module code in filename (highest confidence)
  for (const code of MODULE_CODES) {
    if (fn.includes(code)) {
      return {
        file_temp_id: file.file_temp_id,
        kind: "course_pdf",
        module_code: code,
        formation_code: null,
        title: `Cours ${code}`,
        confidence: 1.0,
        warnings: [],
        suggested_actions: { replace_existing: true, publish: true },
      };
    }
  }

  // 2) Prefix-based: filename starts with "a-", "a_", "a " etc.
  const prefixMatch = file.filename.match(/^([a-eA-E])[\s_\-\.]/);
  if (prefixMatch) {
    const letter = prefixMatch[1].toUpperCase();
    const moduleCode = PREFIX_MAP[letter];
    if (moduleCode) {
      return {
        file_temp_id: file.file_temp_id,
        kind: "course_pdf",
        module_code: moduleCode,
        formation_code: null,
        title: `Cours ${moduleCode}`,
        confidence: 1.0,
        warnings: [],
        suggested_actions: { replace_existing: true, publish: true },
      };
    }
  }

  // 3) Keyword-based for specialty modules (confidence 0.8)
  const matches: { module_code: string }[] = [];
  for (const rule of KEYWORD_RULES) {
    for (const kw of rule.keywords) {
      if (fnLower.includes(kw.replace(/-/g, "_"))) {
        matches.push({ module_code: rule.module_code });
        break;
      }
    }
  }

  if (matches.length === 1) {
    // Detect if QCM or exam
    const isQcm = fnLower.includes("qcm") || fnLower.includes("question");
    const isExam = fnLower.includes("exam") || fnLower.includes("blanc");
    return {
      file_temp_id: file.file_temp_id,
      kind: isExam ? "exam" : isQcm ? "qcm" : "course_pdf",
      module_code: matches[0].module_code,
      formation_code: null,
      title: file.filename.replace(/\.[^.]+$/, ""),
      confidence: 0.8,
      warnings: [],
      suggested_actions: { replace_existing: false, publish: false },
    };
  }

  if (matches.length > 1) {
    // Ambiguity → let AI handle but provide warning
    return null;
  }

  // 4) Formation code in filename
  for (const code of FORMATION_CODES) {
    if (fn.includes(code.toUpperCase())) {
      const isQcm = fn.includes("QCM") || fn.includes("QUESTION");
      const isExam = fn.includes("EXAM") || fn.includes("BLANC");
      return {
        file_temp_id: file.file_temp_id,
        kind: isExam ? "exam" : isQcm ? "qcm" : "course_pdf",
        module_code: null,
        formation_code: code,
        title: file.filename.replace(/\.[^.]+$/, ""),
        confidence: 0.8,
        warnings: [],
        suggested_actions: { replace_existing: false, publish: false },
      };
    }
  }

  return null;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { files, modules_list } = (await req.json()) as {
      files: FileInput[];
      modules_list?: { code: string; title: string }[];
    };

    if (!files || !Array.isArray(files) || files.length === 0) {
      return new Response(
        JSON.stringify({ error: "No files provided" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const results: ClassificationResult[] = [];
    const needsAi: FileInput[] = [];

    for (const file of files) {
      const heuristic = heuristicClassify(file);
      if (heuristic) {
        results.push(heuristic);
      } else {
        needsAi.push(file);
      }
    }

    if (needsAi.length > 0) {
      const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");

      if (LOVABLE_API_KEY) {
        try {
          const modulesList = modules_list
            ? modules_list.map((m) => `${m.code}: ${m.title}`).join("\n")
            : MODULE_CODES.join(", ");

          const prompt = `Tu es un assistant qui classifie des fichiers pédagogiques pour une école de formation T3P (Taxi, VTC, VMDTR).

Modules disponibles:
${modulesList}

Formations: ${FORMATION_CODES.join(", ")}

Pour chaque fichier, détermine:
- kind: "course_pdf" (cours/support), "qcm" (questions), "exam" (examen blanc), "unknown"
- module_code: le code module si identifiable, sinon null
- formation_code: le code formation si identifiable, sinon null
- title: un titre clair
- confidence: 0.0-1.0
- warnings: liste de problèmes potentiels

Fichiers à classifier:
${needsAi.map((f) => `- ID: ${f.file_temp_id}, Nom: ${f.filename}, Type: ${f.mime}, Taille: ${f.size}B${f.text_excerpt ? `, Extrait: "${f.text_excerpt.slice(0, 500)}"` : ""}`).join("\n")}`;

          const response = await fetch(
            "https://ai.gateway.lovable.dev/v1/chat/completions",
            {
              method: "POST",
              headers: {
                Authorization: `Bearer ${LOVABLE_API_KEY}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                model: "google/gemini-3-flash-preview",
                messages: [
                  { role: "system", content: "Tu classifies des fichiers pédagogiques. Réponds uniquement via l'outil fourni." },
                  { role: "user", content: prompt },
                ],
                tools: [
                  {
                    type: "function",
                    function: {
                      name: "classify_files",
                      description: "Classify pedagogical files",
                      parameters: {
                        type: "object",
                        properties: {
                          classifications: {
                            type: "array",
                            items: {
                              type: "object",
                              properties: {
                                file_temp_id: { type: "string" },
                                kind: { type: "string", enum: ["course_pdf", "qcm", "exam", "unknown"] },
                                module_code: { type: "string", nullable: true },
                                formation_code: { type: "string", nullable: true },
                                title: { type: "string" },
                                confidence: { type: "number" },
                                warnings: { type: "array", items: { type: "string" } },
                              },
                              required: ["file_temp_id", "kind", "title", "confidence", "warnings"],
                              additionalProperties: false,
                            },
                          },
                        },
                        required: ["classifications"],
                        additionalProperties: false,
                      },
                    },
                  },
                ],
                tool_choice: { type: "function", function: { name: "classify_files" } },
              }),
            }
          );

          if (response.ok) {
            const data = await response.json();
            const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
            if (toolCall?.function?.arguments) {
              const parsed = JSON.parse(toolCall.function.arguments);
              for (const c of parsed.classifications || []) {
                results.push({
                  file_temp_id: c.file_temp_id,
                  kind: c.kind || "unknown",
                  module_code: c.module_code || null,
                  formation_code: c.formation_code || null,
                  title: c.title || "Sans titre",
                  confidence: c.confidence || 0.5,
                  warnings: c.warnings || [],
                  suggested_actions: { replace_existing: false, publish: false },
                });
              }
            }
          }
        } catch (aiErr) {
          console.error("AI classification error:", aiErr);
        }
      }

      // Fallback for unclassified
      for (const file of needsAi) {
        if (!results.find((r) => r.file_temp_id === file.file_temp_id)) {
          results.push({
            file_temp_id: file.file_temp_id,
            kind: file.mime === "application/pdf" ? "course_pdf" : "unknown",
            module_code: null,
            formation_code: null,
            title: file.filename.replace(/\.[^.]+$/, ""),
            confidence: 0.2,
            warnings: ["Classification automatique impossible. Sélectionnez le module manuellement."],
            suggested_actions: { replace_existing: false, publish: false },
          });
        }
      }
    }

    return new Response(JSON.stringify({ classifications: results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("ai-ingest-analyze error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
