import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import AppLayout from "@/components/AppLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, ArrowRight, CheckCircle2, Circle, BookOpen, ShieldAlert, FileText, Download } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import ReactMarkdown from "react-markdown";

interface Lesson {
  id: string; title: string; order_index: number;
  content_markdown: string; estimated_minutes: number | null;
  status: string; progress_id: string | null;
}

export default function ModulePlayer() {
  const { moduleId } = useParams<{ moduleId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [moduleName, setModuleName] = useState("");
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [activeLessonIdx, setActiveLessonIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [denied, setDenied] = useState(false);
  const [enrollmentId, setEnrollmentId] = useState<string | null>(null);
  const [orgId, setOrgId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // PDF state
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [hasPdf, setHasPdf] = useState(false);

  // Watermark info
  const [watermarkText, setWatermarkText] = useState("");

  useEffect(() => {
    if (!user || !moduleId) return;
    const load = async () => {
      const { data: ctx } = await supabase.from("user_training_context").select("active_enrollment_id").eq("user_id", user.id).maybeSingle();
      let eid = ctx?.active_enrollment_id;
      if (!eid) {
        const { data: fallback } = await supabase.from("enrollments").select("id").eq("user_id", user.id).eq("status", "active").order("created_at", { ascending: false }).limit(1).maybeSingle();
        eid = fallback?.id;
      }
      if (!eid) { setDenied(true); setLoading(false); return; }
      setEnrollmentId(eid);

      const { data: enrollment } = await supabase.from("enrollments").select("org_id, formation_id").eq("id", eid).single();
      if (!enrollment) { setDenied(true); setLoading(false); return; }
      setOrgId(enrollment.org_id);

      const { data: fmCheck } = await supabase.from("formation_modules").select("id").eq("formation_id", enrollment.formation_id).eq("module_id", moduleId).maybeSingle();
      if (!fmCheck) { setDenied(true); setLoading(false); return; }

      const { data: mod } = await supabase.from("modules").select("title").eq("id", moduleId).single();
      setModuleName(mod?.title ?? "Module");

      // Get user profile for watermark
      const { data: profile } = await supabase.from("profiles").select("first_name, last_name").eq("user_id", user.id).maybeSingle();
      const userName = profile ? `${profile.first_name ?? ""} ${profile.last_name ?? ""}`.trim() : "";
      setWatermarkText(`Ecole T3P • ${userName} • ${user.email ?? ""} • ${new Date().toLocaleDateString("fr-FR")}`);

      // Check PDF asset
      const { data: asset } = await supabase.from("module_assets").select("id, storage_path").eq("module_id", moduleId).eq("asset_type", "course_pdf").eq("is_primary", true).eq("status", "published").maybeSingle();
      setHasPdf(!!asset?.storage_path);

      // Lessons
      const { data: lessonsData } = await supabase.from("module_lessons").select("id, title, order_index, content_markdown, estimated_minutes").eq("module_id", moduleId).eq("is_published", true).order("order_index");
      if (!lessonsData?.length) { setLessons([]); setLoading(false); return; }

      const { data: progressData } = await supabase.from("lesson_progress").select("id, lesson_id, status").eq("enrollment_id", eid).eq("module_id", moduleId);
      const progressMap = new Map((progressData ?? []).map((p) => [p.lesson_id, p]));
      const lessonList: Lesson[] = lessonsData.map((l) => {
        const prog = progressMap.get(l.id);
        return { ...l, status: prog?.status ?? "not_started", progress_id: prog?.id ?? null };
      });
      setLessons(lessonList);

      // Auto-create missing progress
      const missing = lessonList.filter((l) => !l.progress_id);
      if (missing.length > 0 && enrollment.org_id) {
        await supabase.from("lesson_progress").insert(missing.map((l) => ({ org_id: enrollment.org_id, enrollment_id: eid!, module_id: moduleId!, lesson_id: l.id, status: "not_started" })));
        const { data: fresh } = await supabase.from("lesson_progress").select("id, lesson_id, status").eq("enrollment_id", eid!).eq("module_id", moduleId!);
        const freshMap = new Map((fresh ?? []).map((p) => [p.lesson_id, p]));
        setLessons((prev) => prev.map((l) => { const p = freshMap.get(l.id); return p ? { ...l, status: p.status, progress_id: p.id } : l; }));
      }

      const firstIncomplete = lessonList.findIndex((l) => l.status !== "completed");
      setActiveLessonIdx(firstIncomplete >= 0 ? firstIncomplete : 0);
      setLoading(false);
    };
    load();
  }, [user, moduleId]);

  const updateModuleProgress = useCallback(async () => {
    if (!enrollmentId || !moduleId) return;
    const total = lessons.length;
    if (total === 0) return;
    const completed = lessons.filter((l) => l.status === "completed").length;
    const percent = Math.round((completed / total) * 100);
    const newStatus = percent >= 100 ? "completed" : percent > 0 ? "in_progress" : "locked";
    await supabase.from("module_progress").update({ progress_percent: percent, status: newStatus }).eq("enrollment_id", enrollmentId).eq("module_id", moduleId);
  }, [enrollmentId, moduleId, lessons]);

  const markCompleted = async () => {
    const lesson = lessons[activeLessonIdx];
    if (!lesson || !enrollmentId || lesson.status === "completed") return;
    setSaving(true);
    await supabase.from("lesson_progress").update({ status: "completed", completed_at: new Date().toISOString(), last_seen_at: new Date().toISOString() }).eq("enrollment_id", enrollmentId).eq("lesson_id", lesson.id);
    setLessons((prev) => prev.map((l, i) => i === activeLessonIdx ? { ...l, status: "completed" } : l));
    setSaving(false);
    toast.success("Leçon terminée !");
    setTimeout(() => updateModuleProgress(), 100);
  };

  useEffect(() => { if (!loading && lessons.length > 0) updateModuleProgress(); }, [lessons, loading, updateModuleProgress]);

  const loadPdf = async (action: "open" | "download" = "open") => {
    if (!moduleId || !orgId) return;
    setPdfLoading(true);
    try {
      const { data: asset } = await supabase.from("module_assets").select("id, storage_path").eq("module_id", moduleId).eq("asset_type", "course_pdf").eq("is_primary", true).eq("status", "published").single();
      if (!asset?.storage_path) throw new Error("PDF non trouvé");
      const { data, error } = await supabase.storage.from("course-pdfs").createSignedUrl(asset.storage_path, 300);
      if (error) throw error;
      setPdfUrl(data.signedUrl);

      // Log audit access
      await supabase.from("audit_content_access" as any).insert({
        org_id: orgId, user_id: user!.id, module_id: moduleId, asset_id: asset.id, action,
      });
    } catch (err: any) {
      toast.error("Erreur de chargement du PDF");
    }
    setPdfLoading(false);
  };

  const handleDownload = async () => {
    if (!moduleId || !orgId) return;
    try {
      const { data: asset } = await supabase.from("module_assets").select("id, storage_path").eq("module_id", moduleId).eq("asset_type", "course_pdf").eq("is_primary", true).eq("status", "published").single();
      if (!asset?.storage_path) return;
      const { data, error } = await supabase.storage.from("course-pdfs").createSignedUrl(asset.storage_path, 60);
      if (error) return;

      // Log download
      await supabase.from("audit_content_access" as any).insert({
        org_id: orgId, user_id: user!.id, module_id: moduleId, asset_id: asset.id, action: "download",
      });

      window.open(data.signedUrl, "_blank");
    } catch {}
  };

  const activeLesson = lessons[activeLessonIdx];
  const completedCount = lessons.filter((l) => l.status === "completed").length;
  const progressPercent = lessons.length > 0 ? Math.round((completedCount / lessons.length) * 100) : 0;

  if (loading) return <AppLayout><div className="space-y-4 pb-20 md:pb-0"><Skeleton className="h-8 w-48" /><Skeleton className="h-64" /></div></AppLayout>;

  if (denied) return (
    <AppLayout><div className="space-y-6 pb-20 md:pb-0"><Card><CardContent className="pt-6 text-center space-y-3">
      <ShieldAlert className="w-12 h-12 mx-auto text-destructive" />
      <h2 className="text-lg font-semibold">Accès refusé</h2>
      <p className="text-sm text-muted-foreground">Ce module ne fait pas partie de votre formation active.</p>
      <Button variant="outline" onClick={() => navigate("/apprenant/modules")}><ArrowLeft className="w-4 h-4 mr-2" /> Retour aux modules</Button>
    </CardContent></Card></div></AppLayout>
  );

  return (
    <AppLayout>
      <div className="space-y-4 pb-20 md:pb-0">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/apprenant/modules")}><ArrowLeft className="w-5 h-5" /></Button>
          <div className="flex-1 min-w-0">
            <h1 className="text-lg font-bold truncate">{moduleName}</h1>
            <div className="flex items-center gap-2 mt-1">
              <Progress value={progressPercent} className="h-1.5 flex-1 max-w-xs" />
              <span className="text-xs text-muted-foreground">{completedCount}/{lessons.length}</span>
            </div>
          </div>
        </div>

        <Tabs defaultValue="lessons">
          <TabsList>
            <TabsTrigger value="lessons"><BookOpen className="w-4 h-4 mr-1" /> Leçons</TabsTrigger>
            {hasPdf && <TabsTrigger value="pdf" onClick={() => { if (!pdfUrl) loadPdf("open"); }}><FileText className="w-4 h-4 mr-1" /> Cours PDF</TabsTrigger>}
          </TabsList>

          <TabsContent value="lessons">
            <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-4">
              <Card className="lg:sticky lg:top-4 h-fit">
                <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><BookOpen className="w-4 h-4 text-primary" /> Leçons</CardTitle></CardHeader>
                <CardContent className="space-y-1 p-3 pt-0">
                  {lessons.map((lesson, idx) => (
                    <button key={lesson.id} onClick={() => setActiveLessonIdx(idx)} className={`w-full text-left flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors ${idx === activeLessonIdx ? "bg-primary/10 text-primary font-medium" : "hover:bg-muted text-foreground"}`}>
                      {lesson.status === "completed" ? <CheckCircle2 className="w-4 h-4 text-primary shrink-0" /> : <Circle className="w-4 h-4 text-muted-foreground shrink-0" />}
                      <span className="truncate">{lesson.title}</span>
                      {lesson.estimated_minutes && <span className="text-xs text-muted-foreground ml-auto shrink-0">{lesson.estimated_minutes}min</span>}
                    </button>
                  ))}
                </CardContent>
              </Card>

              {activeLesson && (
                <Card>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <CardTitle className="text-base">{activeLesson.title}</CardTitle>
                      <Badge variant={activeLesson.status === "completed" ? "secondary" : "outline"}>{activeLesson.status === "completed" ? "Terminée" : "À faire"}</Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="prose prose-sm dark:prose-invert max-w-none mb-6"><ReactMarkdown>{activeLesson.content_markdown}</ReactMarkdown></div>
                    <div className="flex items-center justify-between pt-4 border-t gap-2 flex-wrap">
                      <Button variant="outline" size="sm" disabled={activeLessonIdx === 0} onClick={() => setActiveLessonIdx((i) => i - 1)}><ArrowLeft className="w-4 h-4 mr-1" /> Précédent</Button>
                      <div className="flex gap-2">
                        {activeLesson.status !== "completed" && <Button size="sm" onClick={markCompleted} disabled={saving}><CheckCircle2 className="w-4 h-4 mr-1" />{saving ? "..." : "Marquer terminée"}</Button>}
                        <Button variant="outline" size="sm" disabled={activeLessonIdx === lessons.length - 1} onClick={() => setActiveLessonIdx((i) => i + 1)}>Suivant <ArrowRight className="w-4 h-4 ml-1" /></Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          </TabsContent>

          {hasPdf && (
            <TabsContent value="pdf" className="space-y-4">
              {pdfLoading ? (
                <div className="flex items-center justify-center h-96"><Skeleton className="h-full w-full" /></div>
              ) : pdfUrl ? (
                <div className="space-y-2">
                  <div className="flex justify-end">
                    <Button variant="outline" size="sm" onClick={handleDownload}>
                      <Download className="w-4 h-4 mr-1" /> Télécharger
                    </Button>
                  </div>
                  <div className="relative">
                    <iframe src={pdfUrl} className="w-full h-[70vh] rounded-lg border" title="Cours PDF" />
                    {/* Watermark overlay */}
                    {watermarkText && (
                      <div className="absolute inset-0 pointer-events-none flex items-center justify-center overflow-hidden rounded-lg">
                        <div className="rotate-[-30deg] opacity-[0.08] text-foreground font-bold text-2xl whitespace-nowrap select-none" style={{ lineHeight: "3.5rem" }}>
                          {Array.from({ length: 8 }).map((_, i) => (
                            <div key={i} className="my-8">{watermarkText}</div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <Card><CardContent className="pt-6 text-center">
                  <FileText className="w-10 h-10 mx-auto text-muted-foreground mb-2" />
                  <p className="text-sm text-muted-foreground">Erreur de chargement du PDF</p>
                  <Button variant="outline" size="sm" className="mt-2" onClick={() => loadPdf("open")}>Réessayer</Button>
                </CardContent></Card>
              )}
            </TabsContent>
          )}
        </Tabs>
      </div>
    </AppLayout>
  );
}
