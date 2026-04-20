import { useState, useCallback, useEffect, useRef } from "react";
import AppLayout from "@/components/AppLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useSearchParams } from "react-router-dom";
import {
  Upload, FileText, Brain, GraduationCap, CheckCircle2,
  AlertTriangle, X, Loader2, Sparkles, RefreshCw, Plus, Eye, ExternalLink,
} from "lucide-react";

// ── Types ──
interface FileClassification {
  file_temp_id: string;
  file: File;
  kind: "course_pdf" | "qcm" | "exam" | "unknown";
  module_code: string | null;
  formation_code: string | null;
  title: string;
  confidence: number;
  warnings: string[];
  suggested_actions: { replace_existing: boolean; publish: boolean };
  selected_module_id: string | null;
  publish: boolean;
  status: "pending" | "uploading" | "done" | "error";
  error_message?: string;
}

interface ModuleOption { id: string; code: string; title: string; }
interface FormationOption { id: string; code: string; name: string; }

interface QcmRow {
  module_code: string; question: string;
  choice_a: string; choice_b: string; choice_c: string; choice_d: string;
  correct: string; explanation: string;
}

// ── Helpers ──
function parseCSVText(text: string): QcmRow[] {
  const lines = text.trim().split("\n");
  if (lines.length < 2) return [];
  const rows: QcmRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(/[;\t]/).map(c => c.trim().replace(/^"|"$/g, ""));
    if (cols.length < 7) continue;
    const correct = cols[6].toUpperCase().replace(/\s/g, "");
    const correctLetters = correct.split(",").filter(Boolean);
    if (correctLetters.length > 2) continue; // reject >2
    rows.push({
      module_code: cols[0], question: cols[1],
      choice_a: cols[2], choice_b: cols[3], choice_c: cols[4], choice_d: cols[5],
      correct: cols[6], explanation: cols[7] ?? "",
    });
  }
  return rows;
}

const confidenceBadge = (c: number) => {
  if (c >= 0.9) return <Badge className="bg-primary/10 text-primary border-primary/20">Confiance haute</Badge>;
  if (c >= 0.6) return <Badge className="bg-secondary/10 text-secondary-foreground border-secondary/20">À vérifier</Badge>;
  return <Badge variant="destructive">Manuel requis</Badge>;
};

// ══════════════════════════════════════════
export default function AdminImport() {
  const { user, orgId } = useAuth();
  const [searchParams] = useSearchParams();
  const defaultTab = searchParams.get("tab") ?? "pdf";

  const [modules, setModules] = useState<ModuleOption[]>([]);
  const [formations, setFormations] = useState<FormationOption[]>([]);
  const [loading, setLoading] = useState(true);

  // ── PDF state ──
  const [pdfFiles, setPdfFiles] = useState<FileClassification[]>([]);
  const [classifying, setClassifying] = useState(false);
  const [importing, setImporting] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [previewFileId, setPreviewFileId] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  // ── QCM state ──
  const [qcmRows, setQcmRows] = useState<QcmRow[]>([]);
  const [qcmModuleId, setQcmModuleId] = useState<string | null>(null);
  const [qcmPublish, setQcmPublish] = useState(true);
  const [qcmImporting, setQcmImporting] = useState(false);
  const [qcmPasteMode, setQcmPasteMode] = useState(false);
  const [qcmPasteText, setQcmPasteText] = useState("");

  // ── Exam state ──
  const [examFormationId, setExamFormationId] = useState<string | null>(null);
  const [examTitle, setExamTitle] = useState("Examen blanc");
  const [examQuestionCount, setExamQuestionCount] = useState(40);
  const [examDuration, setExamDuration] = useState(60);
  const [examPassScore, setExamPassScore] = useState(70);
  const [examPublish, setExamPublish] = useState(false);
  const [examGenerating, setExamGenerating] = useState(false);

  // Load modules + formations
  useEffect(() => {
    if (!orgId) return;
    Promise.all([
      supabase.from("modules").select("id, code, title").eq("org_id", orgId).order("order_index"),
      supabase.from("formations").select("id, code, name").eq("org_id", orgId).eq("is_active", true),
    ]).then(([modRes, formRes]) => {
      setModules(modRes.data ?? []);
      setFormations(formRes.data ?? []);
      setLoading(false);
    });
  }, [orgId]);

  // ── PDF handlers ──
  const handlePdfFiles = useCallback(async (fileList: FileList | File[]) => {
    const allFiles = Array.from(fileList);
    const rejected = allFiles.filter((f) => f.type !== "application/pdf" && !f.name.toLowerCase().endsWith(".pdf"));
    const accepted = allFiles.filter((f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf"));

    if (rejected.length > 0) {
      toast({
        title: `${rejected.length} fichier(s) rejeté(s)`,
        description: `Seuls les fichiers PDF sont acceptés. Fichiers ignorés : ${rejected.map((f) => f.name).join(", ")}`,
        variant: "destructive",
      });
    }
    if (!accepted.length) return;

    const newFiles: FileClassification[] = accepted.map((f) => ({
      file_temp_id: crypto.randomUUID(), file: f, kind: "course_pdf" as const,
      module_code: null, formation_code: null, title: f.name.replace(/\.[^.]+$/, ""),
      confidence: 0, warnings: [], suggested_actions: { replace_existing: true, publish: true },
      selected_module_id: null, publish: true, status: "pending" as const,
    }));
    setPdfFiles((prev) => [...prev, ...newFiles]);
    setClassifying(true);
    try {
      const { data, error } = await supabase.functions.invoke("ai-ingest-analyze", {
        body: { files: newFiles.map((f) => ({ file_temp_id: f.file_temp_id, filename: f.file.name, mime: f.file.type, size: f.file.size })), modules_list: modules.map((m) => ({ code: m.code, title: m.title })) },
      });
      if (error) throw error;
      const classifications = data?.classifications ?? [];
      setPdfFiles((prev) => prev.map((f) => {
        const cls = classifications.find((c: any) => c.file_temp_id === f.file_temp_id);
        if (!cls) return f;
        const matchedModule = cls.module_code ? modules.find((m) => m.code === cls.module_code) : null;
        return { ...f, kind: cls.kind, module_code: cls.module_code, formation_code: cls.formation_code, title: cls.title, confidence: cls.confidence, warnings: cls.warnings, suggested_actions: cls.suggested_actions, selected_module_id: matchedModule?.id ?? null, publish: cls.suggested_actions?.publish ?? true };
      }));
    } catch (err: any) {
      toast({ title: "Erreur de classification", description: err.message, variant: "destructive" });
    }
    setClassifying(false);
  }, [modules]);

  const executePdfImport = async () => {
    if (!orgId || !user) return;
    const toImport = pdfFiles.filter((f) => f.kind === "course_pdf" && f.selected_module_id && f.status === "pending");
    if (!toImport.length) { toast({ title: "Sélectionnez un module pour chaque PDF", variant: "destructive" }); return; }
    setImporting(true);
    for (const pf of toImport) {
      setPdfFiles((prev) => prev.map((f) => f.file_temp_id === pf.file_temp_id ? { ...f, status: "uploading" } : f));
      try {
        // Double-check: reject non-PDF before upload
        if (pf.file.type !== "application/pdf" && !pf.file.name.toLowerCase().endsWith(".pdf")) {
          throw new Error("Ce fichier n'est pas un PDF valide");
        }
        const mod = modules.find((m) => m.id === pf.selected_module_id)!;
        const storagePath = `org/${orgId}/modules/${mod.code}/${pf.file.name}`;
        const { error: upErr } = await supabase.storage.from("course-pdfs").upload(storagePath, pf.file, { contentType: "application/pdf", upsert: true });
        if (upErr) throw upErr;
        const { error: dbErr } = await supabase.from("module_assets").upsert({ org_id: orgId, module_id: pf.selected_module_id, asset_type: "course_pdf", title: pf.title, storage_path: storagePath, is_primary: true, status: pf.publish ? "published" : "draft", created_by: user.id } as any, { onConflict: "org_id,module_id,asset_type" } as any);
        if (dbErr) throw dbErr;
        setPdfFiles((prev) => prev.map((f) => f.file_temp_id === pf.file_temp_id ? { ...f, status: "done" } : f));
      } catch (err: any) {
        setPdfFiles((prev) => prev.map((f) => f.file_temp_id === pf.file_temp_id ? { ...f, status: "error", error_message: err.message } : f));
      }
    }
    setImporting(false);
    toast({ title: `${toImport.length} PDF importé(s)` });
  };
  const fileToDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

  const handlePreview = async (f: FileClassification) => {
    if (previewFileId === f.file_temp_id) {
      setPreviewFileId(null);
      setPreviewUrl(null);
      return;
    }

    setPreviewFileId(f.file_temp_id);
    setPreviewLoading(true);

    try {
      if (f.status === "done" && f.selected_module_id) {
        const mod = modules.find((m) => m.id === f.selected_module_id);
        if (!mod) throw new Error();

        const storagePath = `org/${orgId}/modules/${mod.code}/${f.file.name}`;
        const { data, error } = await supabase.storage
          .from("course-pdfs")
          .createSignedUrl(storagePath, 300);

        const rawSignedUrl = (data as { signedUrl?: string; signedURL?: string } | null)?.signedUrl
          ?? (data as { signedUrl?: string; signedURL?: string } | null)?.signedURL;

        if (!error && rawSignedUrl) {
          const normalizedSignedUrl = rawSignedUrl.startsWith("http")
            ? rawSignedUrl
            : `${import.meta.env.VITE_SUPABASE_URL}/storage/v1${rawSignedUrl}`;
          setPreviewUrl(normalizedSignedUrl);
          return;
        }
      }

      const dataUrl = await fileToDataUrl(f.file);
      setPreviewUrl(dataUrl);
    } catch {
      setPreviewUrl(null);
    } finally {
      setPreviewLoading(false);
    }
  };

  // ── QCM handlers ──
  const handleQcmFile = async (fileList: FileList) => {
    const file = fileList[0];
    if (!file) return;
    const text = await file.text();
    const rows = parseCSVText(text);
    if (!rows.length) { toast({ title: "Aucune question valide détectée", variant: "destructive" }); return; }
    setQcmRows(rows);
    // Auto-detect module from first row
    if (rows[0].module_code) {
      const m = modules.find((mod) => mod.code === rows[0].module_code);
      if (m) setQcmModuleId(m.id);
    }
  };

  const handleQcmPaste = () => {
    const rows = parseCSVText(qcmPasteText);
    if (!rows.length) { toast({ title: "Aucune question valide détectée", variant: "destructive" }); return; }
    setQcmRows(rows);
    setQcmPasteMode(false);
    if (rows[0].module_code) {
      const m = modules.find((mod) => mod.code === rows[0].module_code);
      if (m) setQcmModuleId(m.id);
    }
  };

  const executeQcmImport = async () => {
    if (!orgId || !user || !qcmModuleId || !qcmRows.length) return;
    setQcmImporting(true);
    try {
      const mod = modules.find((m) => m.id === qcmModuleId)!;
      // Get or create quiz
      let quizId: string;
      const quizTitle = `QCM du module ${mod.code}`;
      const { data: existing } = await supabase.from("qcm_quizzes" as any).select("id").eq("org_id", orgId).eq("module_id", qcmModuleId).eq("title", quizTitle).maybeSingle();
      if ((existing as any)?.id) {
        quizId = (existing as any).id;
      } else {
        const { data: newQuiz, error: qErr } = await supabase.from("qcm_quizzes" as any).insert({ org_id: orgId, module_id: qcmModuleId, title: quizTitle, is_published: qcmPublish }).select("id").single();
        if (qErr) throw qErr;
        quizId = (newQuiz as any).id;
      }

      // Lookup a legacy exam for backward compat (use first qcm_exams or create one)
      let examId: string;
      const { data: legacyExam } = await supabase.from("qcm_exams").select("id").eq("org_id", orgId).limit(1).maybeSingle();
      if (legacyExam?.id) {
        examId = legacyExam.id;
      } else {
        const { data: newExam, error: exErr } = await supabase.from("qcm_exams").insert({ org_id: orgId, title: "Banque QCM", formation_type: "taxi" as any }).select("id").single();
        if (exErr) throw exErr;
        examId = newExam.id;
      }

      let imported = 0;
      for (const row of qcmRows) {
        // Insert question
        const { data: q, error: qErr } = await supabase.from("qcm_questions").insert({
          org_id: orgId, module_id: qcmModuleId, quiz_id: quizId, exam_id: examId,
          question: row.question, prompt: row.question, explanation: row.explanation || null,
          options: [row.choice_a, row.choice_b, row.choice_c, row.choice_d].filter(Boolean),
          correct_answer: 0, // legacy field, actual correctness in qcm_choices
          status: "published",
        } as any).select("id").single();
        if (qErr) { console.error(qErr); continue; }

        // Insert choices
        const correctLetters = row.correct.toUpperCase().split(",").map(s => s.trim());
        const choices = [
          { label: row.choice_a, letter: "A" },
          { label: row.choice_b, letter: "B" },
          { label: row.choice_c, letter: "C" },
          { label: row.choice_d, letter: "D" },
        ].filter(c => c.label);

        for (let i = 0; i < choices.length; i++) {
          await supabase.from("qcm_choices" as any).insert({
            org_id: orgId, question_id: q.id,
            label: choices[i].label,
            is_correct: correctLetters.includes(choices[i].letter),
            order_index: i,
          });
        }
        imported++;
      }

      if (qcmPublish) {
        await supabase.from("qcm_quizzes" as any).update({ is_published: true }).eq("id", quizId);
      }

      toast({ title: `${imported} question(s) importée(s)` });
      setQcmRows([]);
    } catch (err: any) {
      toast({ title: "Erreur d'import QCM", description: err.message, variant: "destructive" });
    }
    setQcmImporting(false);
  };

  // ── Exam handlers ──
  const generateExam = async () => {
    if (!orgId || !examFormationId) return;
    setExamGenerating(true);
    try {
      // Get modules for this formation
      const { data: fmData } = await supabase.from("formation_modules").select("module_id").eq("formation_id", examFormationId);
      const moduleIds = (fmData ?? []).map((fm) => fm.module_id);
      if (!moduleIds.length) throw new Error("Aucun module trouvé pour cette formation");

      // Get questions from these modules (via qcm_questions.module_id)
      const { data: questions } = await supabase.from("qcm_questions").select("id, module_id").in("module_id", moduleIds).eq("status", "active");
      if (!questions?.length) throw new Error("Aucune question QCM trouvée dans les modules de cette formation");

      // Balanced selection across modules
      const byModule = new Map<string, string[]>();
      for (const q of questions) {
        if (!q.module_id) continue;
        const list = byModule.get(q.module_id) || [];
        list.push(q.id);
        byModule.set(q.module_id, list);
      }

      const selected: { id: string }[] = [];
      const perModule = Math.max(1, Math.ceil(examQuestionCount / byModule.size));
      for (const [, qIds] of byModule) {
        const shuffled = qIds.sort(() => Math.random() - 0.5);
        for (const qid of shuffled.slice(0, perModule)) {
          if (selected.length < examQuestionCount) selected.push({ id: qid });
        }
      }

      // Create exam
      const { data: exam, error: exErr } = await supabase.from("exams" as any).insert({
        org_id: orgId, formation_id: examFormationId, title: examTitle,
        duration_min: examDuration, question_count: selected.length,
        pass_score: examPassScore, is_published: examPublish,
      }).select("id").single();
      if (exErr) throw exErr;

      // Create exam_question_sets
      const sets = selected.map((q, i) => ({
        org_id: orgId, exam_id: (exam as any).id, question_id: q.id, order_index: i,
      }));
      const { error: setErr } = await supabase.from("exam_question_sets" as any).insert(sets);
      if (setErr) throw setErr;

      toast({ title: `Examen blanc créé (${selected.length} questions)` });
    } catch (err: any) {
      toast({ title: "Erreur de génération", description: err.message, variant: "destructive" });
    }
    setExamGenerating(false);
  };

  if (loading) return <AppLayout><div className="space-y-4"><Skeleton className="h-8 w-48" /><Skeleton className="h-64" /></div></AppLayout>;

  return (
    <AppLayout>
      <div className="space-y-6 pb-20 md:pb-0">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-primary" /> Import intelligent
          </h1>
          <p className="text-muted-foreground">Glissez-déposez vos fichiers — l'IA classifie automatiquement</p>
        </div>

        <Tabs defaultValue={defaultTab} className="w-full">
          <TabsList className="w-full justify-start">
            <TabsTrigger value="pdf" className="gap-1.5"><FileText className="w-4 h-4" />Cours (PDF)</TabsTrigger>
            <TabsTrigger value="qcm" className="gap-1.5"><Brain className="w-4 h-4" />QCM</TabsTrigger>
            <TabsTrigger value="exam" className="gap-1.5"><GraduationCap className="w-4 h-4" />Examen blanc</TabsTrigger>
          </TabsList>

          {/* ══ PDF TAB ══ */}
          <TabsContent value="pdf" className="space-y-4 mt-4">
            <div
              onDrop={(e) => { e.preventDefault(); setDragOver(false); if (e.dataTransfer.files.length) handlePdfFiles(e.dataTransfer.files); }}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              className={`relative border-2 border-dashed rounded-xl p-8 text-center transition-all cursor-pointer ${dragOver ? "border-primary bg-primary/5" : "border-muted-foreground/20 hover:border-primary/50"}`}
              onClick={() => { const i = document.createElement("input"); i.type = "file"; i.multiple = true; i.accept = ".pdf"; i.onchange = (e: any) => { if (e.target.files) handlePdfFiles(e.target.files); }; i.click(); }}
            >
              <Upload className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
              <p className="font-medium">Glissez-déposez vos PDF ici</p>
              <p className="text-sm text-muted-foreground mt-1">ou cliquez pour parcourir • Jusqu'à 20 fichiers</p>
              {classifying && <div className="absolute inset-0 bg-background/80 backdrop-blur-sm rounded-xl flex items-center justify-center gap-2"><Loader2 className="w-5 h-5 animate-spin text-primary" /><span className="text-sm font-medium">Classification IA en cours…</span></div>}
            </div>

            {pdfFiles.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-medium text-sm">{pdfFiles.filter(f => f.status === "pending").length} en attente • {pdfFiles.filter(f => f.status === "done").length} importé(s)</h3>
                  <Button onClick={executePdfImport} disabled={importing}>{importing ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Upload className="w-4 h-4 mr-1" />}Appliquer l'import</Button>
                </div>
                {pdfFiles.map((f) => (
                  <Card key={f.file_temp_id} className={f.status === "done" ? "border-primary/30 bg-primary/5" : f.status === "error" ? "border-destructive/30 bg-destructive/5" : ""}>
                    <CardContent className="p-4">
                      <div className="flex items-start gap-3">
                        <div className="mt-1">{f.status === "done" ? <CheckCircle2 className="w-5 h-5 text-primary" /> : f.status === "uploading" ? <Loader2 className="w-5 h-5 animate-spin text-primary" /> : f.status === "error" ? <AlertTriangle className="w-5 h-5 text-destructive" /> : <FileText className="w-5 h-5 text-muted-foreground" />}</div>
                        <div className="flex-1 min-w-0 space-y-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium text-sm truncate">{f.file.name}</span>
                            <span className="text-xs text-muted-foreground">({(f.file.size / 1024).toFixed(0)} KB)</span>
                            {f.confidence > 0 && confidenceBadge(f.confidence)}
                          </div>
                          {f.warnings.length > 0 && <div className="text-xs text-destructive flex items-start gap-1"><AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" />{f.warnings.join(", ")}</div>}
                          {f.error_message && <p className="text-xs text-destructive">{f.error_message}</p>}
                          {f.status === "pending" && (
                            <div className="flex items-center gap-3 flex-wrap">
                              <Select value={f.selected_module_id ?? "none"} onValueChange={(v) => setPdfFiles((prev) => prev.map((x) => x.file_temp_id === f.file_temp_id ? { ...x, selected_module_id: v === "none" ? null : v } : x))}>
                                <SelectTrigger className="h-8 text-xs min-w-[200px]"><SelectValue placeholder="Module cible" /></SelectTrigger>
                                <SelectContent><SelectItem value="none">— Sélectionner —</SelectItem>{modules.map((m) => <SelectItem key={m.id} value={m.id}>{m.code} — {m.title}</SelectItem>)}</SelectContent>
                              </Select>
                              <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                                <input type="checkbox" checked={f.publish} onChange={(e) => setPdfFiles((prev) => prev.map((x) => x.file_temp_id === f.file_temp_id ? { ...x, publish: e.target.checked } : x))} className="rounded" />
                                Publier
                              </label>
                            </div>
                          )}
                        </div>
                        {f.status === "pending" && <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={() => setPdfFiles((prev) => prev.filter((x) => x.file_temp_id !== f.file_temp_id))}><X className="w-4 h-4" /></Button>}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 shrink-0"
                          onClick={() => handlePreview(f)}
                          title="Aperçu"
                        >
                          <Eye className={`w-4 h-4 ${previewFileId === f.file_temp_id ? "text-primary" : "text-muted-foreground"}`} />
                        </Button>
                      </div>
                      {/* Inline PDF preview */}
                      {previewFileId === f.file_temp_id && (
                        <div className="mt-3 rounded-lg border border-border overflow-hidden">
                          {previewLoading ? (
                            <div className="flex items-center justify-center h-40 bg-muted/20">
                              <Loader2 className="w-5 h-5 animate-spin text-primary" />
                            </div>
                          ) : previewUrl ? (
                            <div className="relative">
                              {previewUrl.startsWith("data:") ? (
                                <embed
                                  src={previewUrl}
                                  type="application/pdf"
                                  className="w-full h-[50vh] border-0"
                                />
                              ) : (
                                <iframe
                                  src={`https://mozilla.github.io/pdf.js/web/viewer.html?file=${encodeURIComponent(previewUrl)}`}
                                  className="w-full h-[50vh] border-0"
                                  title={`Aperçu ${f.file.name}`}
                                />
                              )}
                              <div className="absolute top-2 right-2">
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  className="gap-1.5 text-xs shadow"
                                  onClick={() => window.open(previewUrl, "_blank")}
                                >
                                  <ExternalLink className="w-3.5 h-3.5" /> Ouvrir
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center justify-center h-40 bg-muted/20 text-sm text-muted-foreground">
                              Aperçu indisponible
                            </div>
                          )}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
                {pdfFiles.every(f => f.status === "done") && (
                  <div className="text-center py-4">
                    <CheckCircle2 className="w-8 h-8 mx-auto text-primary mb-2" />
                    <p className="font-medium">Tous les fichiers ont été importés !</p>
                    <Button variant="outline" className="mt-2" onClick={() => setPdfFiles([])}><RefreshCw className="w-4 h-4 mr-1" /> Nouvel import</Button>
                  </div>
                )}
              </div>
            )}

            {pdfFiles.length === 0 && (
              <Card><CardContent className="pt-6 text-center space-y-2">
                <FileText className="w-10 h-10 mx-auto text-muted-foreground" />
                <p className="text-sm text-muted-foreground">Déposez vos cours PDF. L'IA reconnaît les codes modules (COMMUN_A.pdf, a-cours.pdf, etc.)</p>
                <div className="flex flex-wrap gap-1 justify-center mt-2">{modules.slice(0, 7).map((m) => <Badge key={m.id} variant="outline" className="text-[10px]">{m.code}</Badge>)}{modules.length > 7 && <Badge variant="outline" className="text-[10px]">+{modules.length - 7}</Badge>}</div>
              </CardContent></Card>
            )}
          </TabsContent>

          {/* ══ QCM TAB ══ */}
          <TabsContent value="qcm" className="space-y-4 mt-4">
            <Card>
              <CardHeader><CardTitle className="text-base flex items-center gap-2"><Brain className="w-5 h-5 text-primary" /> Import QCM</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Format CSV/TSV : <code className="text-xs bg-muted px-1 rounded">module_code;question;choix_a;choix_b;choix_c;choix_d;correct;explication</code>
                  <br />La colonne "correct" accepte A, B, C, D ou une combinaison (A,C). Maximum 2 bonnes réponses.
                </p>

                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => { const i = document.createElement("input"); i.type = "file"; i.accept = ".csv,.tsv,.txt"; i.onchange = (e: any) => { if (e.target.files) handleQcmFile(e.target.files); }; i.click(); }}>
                    <Upload className="w-4 h-4 mr-1" /> Importer CSV
                  </Button>
                  <Button variant="outline" onClick={() => setQcmPasteMode(!qcmPasteMode)}>
                    <FileText className="w-4 h-4 mr-1" /> Coller du texte
                  </Button>
                </div>

                {qcmPasteMode && (
                  <div className="space-y-2">
                    <textarea className="w-full h-32 border rounded-md p-2 text-xs font-mono bg-muted" placeholder="Collez vos données CSV ici..." value={qcmPasteText} onChange={(e) => setQcmPasteText(e.target.value)} />
                    <Button size="sm" onClick={handleQcmPaste}>Analyser</Button>
                  </div>
                )}

                {qcmRows.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Badge variant="secondary">{qcmRows.length} question(s) détectée(s)</Badge>
                      <Button variant="ghost" size="sm" onClick={() => setQcmRows([])}><X className="w-4 h-4 mr-1" /> Effacer</Button>
                    </div>

                    <div>
                      <Label className="text-sm">Module cible</Label>
                      <Select value={qcmModuleId ?? "none"} onValueChange={(v) => setQcmModuleId(v === "none" ? null : v)}>
                        <SelectTrigger className="mt-1"><SelectValue placeholder="Choisir un module" /></SelectTrigger>
                        <SelectContent><SelectItem value="none">— Sélectionner —</SelectItem>{modules.map((m) => <SelectItem key={m.id} value={m.id}>{m.code} — {m.title}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>

                    <div className="flex items-center gap-2">
                      <Switch checked={qcmPublish} onCheckedChange={setQcmPublish} id="qcm-publish" />
                      <Label htmlFor="qcm-publish" className="text-sm">Publier maintenant</Label>
                    </div>

                    {/* Preview */}
                    <div className="border rounded-lg max-h-64 overflow-y-auto divide-y">
                      {qcmRows.slice(0, 10).map((r, i) => (
                        <div key={i} className="p-2 text-xs space-y-1">
                          <p className="font-medium">{i + 1}. {r.question}</p>
                          <div className="flex flex-wrap gap-2 text-muted-foreground">
                            {["A", "B", "C", "D"].map((letter) => {
                              const val = r[`choice_${letter.toLowerCase()}` as keyof QcmRow];
                              const isCorrect = r.correct.toUpperCase().includes(letter);
                              return val ? <span key={letter} className={isCorrect ? "text-primary font-medium" : ""}>{letter}. {val}</span> : null;
                            })}
                          </div>
                        </div>
                      ))}
                      {qcmRows.length > 10 && <div className="p-2 text-xs text-muted-foreground text-center">… et {qcmRows.length - 10} autres</div>}
                    </div>

                    <Button onClick={executeQcmImport} disabled={qcmImporting || !qcmModuleId} className="w-full">
                      {qcmImporting ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Plus className="w-4 h-4 mr-1" />}
                      Importer {qcmRows.length} question(s)
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ══ EXAM TAB ══ */}
          <TabsContent value="exam" className="space-y-4 mt-4">
            <Card>
              <CardHeader><CardTitle className="text-base flex items-center gap-2"><GraduationCap className="w-5 h-5 text-primary" /> Générer un examen blanc</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">Sélectionnez une formation et le système créera un examen blanc à partir de la banque de questions QCM existante, avec une répartition équilibrée entre modules.</p>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label className="text-sm">Formation</Label>
                    <Select value={examFormationId ?? "none"} onValueChange={(v) => setExamFormationId(v === "none" ? null : v)}>
                      <SelectTrigger className="mt-1"><SelectValue placeholder="Choisir" /></SelectTrigger>
                      <SelectContent><SelectItem value="none">— Sélectionner —</SelectItem>{formations.map((f) => <SelectItem key={f.id} value={f.id}>{f.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-sm">Titre</Label>
                    <Input className="mt-1" value={examTitle} onChange={(e) => setExamTitle(e.target.value)} />
                  </div>
                  <div>
                    <Label className="text-sm">Nombre de questions</Label>
                    <Input type="number" className="mt-1" value={examQuestionCount} onChange={(e) => setExamQuestionCount(Number(e.target.value))} min={5} max={200} />
                  </div>
                  <div>
                    <Label className="text-sm">Durée (minutes)</Label>
                    <Input type="number" className="mt-1" value={examDuration} onChange={(e) => setExamDuration(Number(e.target.value))} min={10} max={300} />
                  </div>
                  <div>
                    <Label className="text-sm">Score de passage (%)</Label>
                    <Input type="number" className="mt-1" value={examPassScore} onChange={(e) => setExamPassScore(Number(e.target.value))} min={1} max={100} />
                  </div>
                  <div className="flex items-end gap-2 pb-1">
                    <Switch checked={examPublish} onCheckedChange={setExamPublish} id="exam-publish" />
                    <Label htmlFor="exam-publish" className="text-sm">Publier immédiatement</Label>
                  </div>
                </div>

                <Button onClick={generateExam} disabled={examGenerating || !examFormationId} className="w-full">
                  {examGenerating ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Sparkles className="w-4 h-4 mr-1" />}
                  Générer l'examen blanc
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
