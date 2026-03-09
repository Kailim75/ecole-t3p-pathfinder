import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import AppLayout from "@/components/AppLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  ArrowLeft, ArrowRight, CheckCircle2, Circle, BookOpen, ShieldAlert, 
  FileText, Download, ChevronRight, Layers, Clock, Target, Trophy,
  Brain, Sparkles
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import ReactMarkdown from "react-markdown";
import { cn } from "@/lib/utils";

interface Lesson {
  id: string; title: string; order_index: number;
  content_markdown: string; estimated_minutes: number | null;
  status: string; progress_id: string | null;
}

interface ModuleQuiz {
  id: string; title: string; question_count: number; pass_score: number;
  best_score: number | null; attempts: number;
}

export default function ModulePlayer() {
  const { moduleId } = useParams<{ moduleId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [moduleName, setModuleName] = useState("");
  const [moduleCode, setModuleCode] = useState("");
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [activeLessonIdx, setActiveLessonIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [denied, setDenied] = useState(false);
  const [enrollmentId, setEnrollmentId] = useState<string | null>(null);
  const [orgId, setOrgId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [quiz, setQuiz] = useState<ModuleQuiz | null>(null);

  // PDF state
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [hasPdf, setHasPdf] = useState(false);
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

      const { data: mod } = await supabase.from("modules").select("title, code").eq("id", moduleId).single();
      setModuleName(mod?.title ?? "Module");
      setModuleCode(mod?.code ?? "");

      // Profile for watermark
      const { data: profile } = await supabase.from("profiles").select("first_name, last_name").eq("user_id", user.id).maybeSingle();
      const userName = profile ? `${profile.first_name ?? ""} ${profile.last_name ?? ""}`.trim() : "";
      setWatermarkText(`Ecole T3P • ${userName} • ${user.email ?? ""} • ${new Date().toLocaleDateString("fr-FR")}`);

      // PDF asset
      const { data: asset } = await supabase.from("module_assets").select("id, storage_path").eq("module_id", moduleId).eq("asset_type", "course_pdf").eq("is_primary", true).eq("status", "published").maybeSingle();
      setHasPdf(!!asset?.storage_path);

      // Quiz for this module
      const { data: quizData } = await supabase.from("qcm_quizzes" as any).select("id, title, pass_score").eq("module_id", moduleId).eq("is_published", true).limit(1).maybeSingle();
      if (quizData) {
        const { count: qCount } = await supabase.from("qcm_questions").select("id", { count: "exact", head: true }).eq("module_id", moduleId).eq("status", "published");
        const { data: attempts } = await supabase.from("qcm_attempts" as any).select("id, score").eq("quiz_id", (quizData as any).id).eq("user_id", user.id).not("completed_at", "is", null);
        const scores = (attempts ?? []).map((a: any) => a.score).filter((s: any) => s !== null);
        setQuiz({
          id: (quizData as any).id,
          title: (quizData as any).title,
          question_count: qCount ?? 0,
          pass_score: (quizData as any).pass_score,
          best_score: scores.length > 0 ? Math.max(...scores) : null,
          attempts: attempts?.length ?? 0,
        });
      }

      // Lessons
      const { data: lessonsData } = await supabase.from("module_lessons").select("id, title, order_index, content_markdown, estimated_minutes").eq("module_id", moduleId).eq("is_published", true).order("order_index");
      if (!lessonsData?.length) { setLessons([]); setLoading(false); return; }

      const { data: progressData } = await supabase.from("lesson_progress").select("id, lesson_id, status").eq("enrollment_id", eid).eq("module_id", moduleId);
      const progressMap = new Map((progressData ?? []).map(p => [p.lesson_id, p]));
      const lessonList: Lesson[] = lessonsData.map(l => {
        const prog = progressMap.get(l.id);
        return { ...l, status: prog?.status ?? "not_started", progress_id: prog?.id ?? null };
      });
      setLessons(lessonList);

      // Auto-create missing progress
      const missing = lessonList.filter(l => !l.progress_id);
      if (missing.length > 0 && enrollment.org_id) {
        await supabase.from("lesson_progress").insert(missing.map(l => ({ org_id: enrollment.org_id, enrollment_id: eid!, module_id: moduleId!, lesson_id: l.id, status: "not_started" })));
        const { data: fresh } = await supabase.from("lesson_progress").select("id, lesson_id, status").eq("enrollment_id", eid!).eq("module_id", moduleId!);
        const freshMap = new Map((fresh ?? []).map(p => [p.lesson_id, p]));
        setLessons(prev => prev.map(l => { const p = freshMap.get(l.id); return p ? { ...l, status: p.status, progress_id: p.id } : l; }));
      }

      const firstIncomplete = lessonList.findIndex(l => l.status !== "completed");
      setActiveLessonIdx(firstIncomplete >= 0 ? firstIncomplete : 0);
      setLoading(false);
    };
    load();
  }, [user, moduleId]);

  const updateModuleProgress = useCallback(async () => {
    if (!enrollmentId || !moduleId) return;
    const total = lessons.length;
    if (total === 0) return;
    const completed = lessons.filter(l => l.status === "completed").length;
    const percent = Math.round((completed / total) * 100);
    const newStatus = percent >= 100 ? "completed" : percent > 0 ? "in_progress" : "locked";
    await supabase.from("module_progress").update({ progress_percent: percent, status: newStatus }).eq("enrollment_id", enrollmentId).eq("module_id", moduleId);
  }, [enrollmentId, moduleId, lessons]);

  const markCompleted = async () => {
    const lesson = lessons[activeLessonIdx];
    if (!lesson || !enrollmentId || lesson.status === "completed") return;
    setSaving(true);
    await supabase.from("lesson_progress").update({ status: "completed", completed_at: new Date().toISOString(), last_seen_at: new Date().toISOString() }).eq("enrollment_id", enrollmentId).eq("lesson_id", lesson.id);
    setLessons(prev => prev.map((l, i) => i === activeLessonIdx ? { ...l, status: "completed" } : l));
    setSaving(false);
    toast.success("Leçon terminée !");
    setTimeout(() => updateModuleProgress(), 100);

    // Auto-advance to next lesson
    if (activeLessonIdx < lessons.length - 1) {
      setTimeout(() => setActiveLessonIdx(i => i + 1), 500);
    }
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
      await supabase.from("audit_content_access" as any).insert({ org_id: orgId, user_id: user!.id, module_id: moduleId, asset_id: asset.id, action });
    } catch {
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
      await supabase.from("audit_content_access" as any).insert({ org_id: orgId, user_id: user!.id, module_id: moduleId, asset_id: asset.id, action: "download" });
      window.open(data.signedUrl, "_blank");
    } catch {}
  };

  const activeLesson = lessons[activeLessonIdx];
  const completedCount = lessons.filter(l => l.status === "completed").length;
  const progressPercent = lessons.length > 0 ? Math.round((completedCount / lessons.length) * 100) : 0;
  const totalMinutes = lessons.reduce((acc, l) => acc + (l.estimated_minutes ?? 0), 0);
  const allLessonsCompleted = completedCount === lessons.length && lessons.length > 0;

  if (loading) return (
    <AppLayout>
      <div className="space-y-4 pb-20 md:pb-0">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32" />
        <Skeleton className="h-64" />
      </div>
    </AppLayout>
  );

  if (denied) return (
    <AppLayout>
      <div className="space-y-6 pb-20 md:pb-0">
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <div className="w-16 h-16 rounded-2xl bg-destructive/10 flex items-center justify-center mb-6">
              <ShieldAlert className="w-8 h-8 text-destructive" />
            </div>
            <h2 className="text-xl font-semibold mb-2">Accès refusé</h2>
            <p className="text-muted-foreground max-w-md mb-6">Ce module ne fait pas partie de votre formation active.</p>
            <Button variant="outline" onClick={() => navigate("/apprenant/modules")}>
              <ArrowLeft className="w-4 h-4 mr-2" /> Retour aux modules
            </Button>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );

  return (
    <AppLayout>
      <div className="space-y-4 pb-20 md:pb-0">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Layers className="w-4 h-4" />
          <button onClick={() => navigate("/apprenant/modules")} className="hover:text-foreground transition-colors">Modules</button>
          <ChevronRight className="w-4 h-4" />
          <span className="text-foreground font-medium truncate">{moduleName}</span>
        </div>

        {/* Premium Module Header */}
        <Card className="bg-gradient-to-br from-card via-card to-primary/5 border-none shadow-lg">
          <CardContent className="p-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-center gap-3">
                <Button variant="ghost" size="icon" className="shrink-0" onClick={() => navigate("/apprenant/modules")}>
                  <ArrowLeft className="w-5 h-5" />
                </Button>
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="text-xl font-bold">{moduleName}</h1>
                    <Badge variant="secondary" className="text-xs">{moduleCode}</Badge>
                  </div>
                  <div className="flex items-center gap-3 mt-1 text-sm text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <BookOpen className="w-3.5 h-3.5" /> {lessons.length} leçon{lessons.length > 1 ? "s" : ""}
                    </span>
                    {totalMinutes > 0 && (
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" /> ~{totalMinutes} min
                      </span>
                    )}
                    {quiz && (
                      <span className="flex items-center gap-1">
                        <Brain className="w-3.5 h-3.5" /> Quiz disponible
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Progress Ring */}
              <div className="flex items-center gap-4">
                <div className="relative w-16 h-16">
                  <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64">
                    <circle cx="32" cy="32" r="28" fill="none" stroke="currentColor" strokeWidth="4" className="text-muted/30" />
                    <circle 
                      cx="32" cy="32" r="28" fill="none" 
                      stroke="currentColor" strokeWidth="4" 
                      strokeDasharray={`${progressPercent * 1.76} 176`}
                      strokeLinecap="round"
                      className={cn(
                        "transition-all duration-700",
                        allLessonsCompleted ? "text-emerald-500" : "text-primary"
                      )}
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    {allLessonsCompleted ? (
                      <Trophy className="w-5 h-5 text-emerald-500" />
                    ) : (
                      <span className="text-sm font-bold">{progressPercent}%</span>
                    )}
                  </div>
                </div>
                <div className="text-sm">
                  <p className="font-semibold">{completedCount}/{lessons.length}</p>
                  <p className="text-muted-foreground">leçons terminées</p>
                </div>
              </div>
            </div>

            {/* Progress bar */}
            <div className="mt-4 pt-4 border-t border-border/50">
              <div className="flex items-center gap-2">
                {lessons.map((l, idx) => (
                  <button
                    key={l.id}
                    onClick={() => setActiveLessonIdx(idx)}
                    className={cn(
                      "flex-1 h-2 rounded-full transition-all cursor-pointer",
                      l.status === "completed" 
                        ? "bg-emerald-500 hover:bg-emerald-400" 
                        : idx === activeLessonIdx 
                          ? "bg-primary hover:bg-primary/80" 
                          : "bg-muted hover:bg-muted-foreground/30"
                    )}
                    title={l.title}
                  />
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        <Tabs defaultValue="lessons">
          <TabsList>
            <TabsTrigger value="lessons"><BookOpen className="w-4 h-4 mr-1" /> Leçons</TabsTrigger>
            {hasPdf && (
              <TabsTrigger value="pdf" onClick={() => { if (!pdfUrl) loadPdf("open"); }}>
                <FileText className="w-4 h-4 mr-1" /> Cours PDF
              </TabsTrigger>
            )}
            {quiz && (
              <TabsTrigger value="quiz">
                <Brain className="w-4 h-4 mr-1" /> Quiz
                {quiz.best_score !== null && (
                  <Badge variant={quiz.best_score >= quiz.pass_score ? "success" : "warning"} className="ml-1.5 text-[10px]">
                    {quiz.best_score}%
                  </Badge>
                )}
              </TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="lessons">
            <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-4">
              {/* Lesson sidebar */}
              <Card className="lg:sticky lg:top-4 h-fit">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-primary" /> 
                    Sommaire
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-0.5 p-3 pt-0">
                  {lessons.map((lesson, idx) => (
                    <button 
                      key={lesson.id} 
                      onClick={() => setActiveLessonIdx(idx)} 
                      className={cn(
                        "w-full text-left flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm transition-all",
                        idx === activeLessonIdx 
                          ? "bg-primary/10 text-primary font-medium shadow-sm" 
                          : "hover:bg-muted text-foreground"
                      )}
                    >
                      <div className={cn(
                        "w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 transition-colors",
                        lesson.status === "completed"
                          ? "bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600"
                          : idx === activeLessonIdx
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground"
                      )}>
                        {lesson.status === "completed" ? <CheckCircle2 className="w-3.5 h-3.5" /> : idx + 1}
                      </div>
                      <span className="truncate flex-1">{lesson.title}</span>
                      {lesson.estimated_minutes && (
                        <span className="text-[10px] text-muted-foreground shrink-0">{lesson.estimated_minutes}′</span>
                      )}
                    </button>
                  ))}
                </CardContent>
              </Card>

              {/* Lesson content */}
              {activeLesson && (
                <Card className="overflow-hidden">
                  <CardHeader className="pb-3 bg-gradient-to-r from-card to-muted/30">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">
                          Leçon {activeLessonIdx + 1} sur {lessons.length}
                          {activeLesson.estimated_minutes && ` • ~${activeLesson.estimated_minutes} min`}
                        </p>
                        <CardTitle className="text-lg">{activeLesson.title}</CardTitle>
                      </div>
                      <Badge variant={activeLesson.status === "completed" ? "success" : "outline"} className="gap-1">
                        {activeLesson.status === "completed" ? <CheckCircle2 className="w-3 h-3" /> : <Circle className="w-3 h-3" />}
                        {activeLesson.status === "completed" ? "Terminée" : "À faire"}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="p-6">
                    <div className="prose prose-sm dark:prose-invert max-w-none mb-8 prose-headings:text-foreground prose-p:text-muted-foreground prose-strong:text-foreground prose-li:text-muted-foreground">
                      <ReactMarkdown>{activeLesson.content_markdown}</ReactMarkdown>
                    </div>
                    
                    {/* Navigation footer */}
                    <div className="flex items-center justify-between pt-4 border-t gap-2 flex-wrap">
                      <Button 
                        variant="outline" size="sm" 
                        disabled={activeLessonIdx === 0} 
                        onClick={() => setActiveLessonIdx(i => i - 1)}
                      >
                        <ArrowLeft className="w-4 h-4 mr-1" /> Précédent
                      </Button>
                      <div className="flex gap-2">
                        {activeLesson.status !== "completed" && (
                          <Button size="sm" onClick={markCompleted} disabled={saving} className="gap-1">
                            <CheckCircle2 className="w-4 h-4" />
                            {saving ? "..." : "Marquer terminée"}
                          </Button>
                        )}
                        {activeLessonIdx < lessons.length - 1 ? (
                          <Button 
                            variant={activeLesson.status === "completed" ? "default" : "outline"} 
                            size="sm" 
                            onClick={() => setActiveLessonIdx(i => i + 1)}
                          >
                            Suivant <ArrowRight className="w-4 h-4 ml-1" />
                          </Button>
                        ) : allLessonsCompleted && quiz ? (
                          <Button size="sm" onClick={() => navigate("/apprenant/quiz")} className="gap-1 bg-gradient-to-r from-primary to-primary/80">
                            <Brain className="w-4 h-4" /> Passer le quiz
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          </TabsContent>

          {/* Quiz tab */}
          {quiz && (
            <TabsContent value="quiz">
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                  <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center mb-6">
                    <Brain className="w-10 h-10 text-primary" />
                  </div>
                  <h2 className="text-xl font-bold mb-2">{quiz.title}</h2>
                  <p className="text-muted-foreground max-w-md mb-6">
                    Testez vos connaissances sur ce module avec un quiz de {quiz.question_count} questions. 
                    Score minimum requis : {quiz.pass_score}%.
                  </p>

                  {quiz.best_score !== null && (
                    <div className="flex items-center gap-4 mb-6">
                      <div className="px-4 py-3 rounded-xl bg-muted/50 text-center">
                        <p className={cn(
                          "text-2xl font-bold",
                          quiz.best_score >= quiz.pass_score ? "text-emerald-600" : "text-amber-600"
                        )}>
                          {quiz.best_score}%
                        </p>
                        <p className="text-xs text-muted-foreground">Meilleur score</p>
                      </div>
                      <div className="px-4 py-3 rounded-xl bg-muted/50 text-center">
                        <p className="text-2xl font-bold">{quiz.attempts}</p>
                        <p className="text-xs text-muted-foreground">Tentative{quiz.attempts > 1 ? "s" : ""}</p>
                      </div>
                    </div>
                  )}

                  {!allLessonsCompleted && (
                    <div className="px-4 py-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-sm text-amber-800 dark:text-amber-200 mb-4 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 shrink-0" />
                      Terminez toutes les leçons avant de passer le quiz pour de meilleurs résultats.
                    </div>
                  )}

                  <Button size="lg" onClick={() => navigate("/apprenant/quiz")} className="gap-2">
                    <Target className="w-5 h-5" />
                    {quiz.attempts > 0 ? "Retenter le quiz" : "Commencer le quiz"}
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>
          )}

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
