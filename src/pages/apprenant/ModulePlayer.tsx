import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  ArrowLeft, CheckCircle2, ShieldAlert, 
  FileText, Download, ChevronRight, Layers, Clock, 
  Brain, Sparkles, Target, Trophy, BookOpen, 
  Play, Eye, ChevronDown, ChevronUp, ExternalLink
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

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
  const [moduleDescription, setModuleDescription] = useState("");
  const [loading, setLoading] = useState(true);
  const [denied, setDenied] = useState(false);
  const [enrollmentId, setEnrollmentId] = useState<string | null>(null);
  const [orgId, setOrgId] = useState<string | null>(null);
  const [quiz, setQuiz] = useState<ModuleQuiz | null>(null);

  // PDF state
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [hasPdf, setHasPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [watermarkText, setWatermarkText] = useState("");
  const [pdfFullscreen, setPdfFullscreen] = useState(false);

  // Progress
  const [progressPercent, setProgressPercent] = useState(0);
  const [lessonsCount, setLessonsCount] = useState(0);
  const [completedLessons, setCompletedLessons] = useState(0);
  const [totalMinutes, setTotalMinutes] = useState(0);

  // Expandable sections
  const [showQuizSection, setShowQuizSection] = useState(false);

  const getPublishedCourseAsset = async (targetModuleId: string) => {
    const { data: primary } = await supabase
      .from("module_assets")
      .select("id, storage_path")
      .eq("module_id", targetModuleId)
      .eq("asset_type", "course_pdf")
      .eq("is_primary", true)
      .eq("status", "published")
      .maybeSingle();

    if (primary?.storage_path) return primary;

    const { data: fallback } = await supabase
      .from("module_assets")
      .select("id, storage_path")
      .eq("module_id", targetModuleId)
      .eq("asset_type", "course_pdf")
      .eq("status", "published")
      .order("updated_at", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    return fallback ?? null;
  };

  const loadPdfPreview = async (targetModuleId: string, targetOrgId?: string | null) => {
    if (!user) return false;

    setPdfLoading(true);
    setPdfError(null);
    try {
      const asset = await getPublishedCourseAsset(targetModuleId);
      setHasPdf(!!asset?.storage_path);

      if (!asset?.storage_path) {
        setPdfUrl(null);
        return false;
      }

      const { data: signedData, error } = await supabase.storage
        .from("course-pdfs")
        .createSignedUrl(asset.storage_path, 300);

      if (error || !signedData?.signedUrl) {
        throw error ?? new Error("signed_url_unavailable");
      }

      setPdfUrl(signedData.signedUrl);

      if (targetOrgId) {
        await supabase.from("audit_content_access").insert({
          org_id: targetOrgId,
          user_id: user.id,
          module_id: targetModuleId,
          asset_id: asset.id,
          action: "open",
        });
      }
      return true;
    } catch {
      setPdfUrl(null);
      setPdfError("Le cours est importé, mais l'aperçu PDF n'a pas pu se charger.");
      return false;
    } finally {
      setPdfLoading(false);
    }
  };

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

      const { data: mod } = await supabase.from("modules").select("title, code, description").eq("id", moduleId).single();
      setModuleName(mod?.title ?? "Module");
      setModuleCode(mod?.code ?? "");
      setModuleDescription(mod?.description ?? "");

      // Profile for watermark
      const { data: profile } = await supabase.from("profiles").select("first_name, last_name").eq("user_id", user.id).maybeSingle();
      const userName = profile ? `${profile.first_name ?? ""} ${profile.last_name ?? ""}`.trim() : "";
      setWatermarkText(`Ecole T3P • ${userName} • ${user.email ?? ""} • ${new Date().toLocaleDateString("fr-FR")}`);

      // PDF asset + preview
      await loadPdfPreview(moduleId, enrollment.org_id);

      // Quiz
      const { data: quizData } = await supabase.from("qcm_quizzes")
        .select("id, title, pass_score")
        .eq("module_id", moduleId)
        .eq("is_published", true)
        .limit(1)
        .maybeSingle();

      if (quizData) {
        const { count: qCount } = await supabase.from("qcm_questions").select("id", { count: "exact", head: true }).eq("module_id", moduleId).eq("status", "published");
        // qcm_attempts uses exam_id to store quiz_id (by design via start_qcm_attempt RPC)
        const { data: attempts } = await supabase.from("qcm_attempts").select("id, score").eq("exam_id", quizData.id).eq("user_id", user.id).not("completed_at", "is", null);
        const scores = (attempts ?? []).map(a => a.score).filter((s): s is number => s !== null);
        setQuiz({
          id: quizData.id,
          title: quizData.title,
          question_count: qCount ?? 0,
          pass_score: quizData.pass_score,
          best_score: scores.length > 0 ? Math.max(...scores) : null,
          attempts: attempts?.length ?? 0,
        });
      }

      // Lessons for progress info
      const { data: lessonsData } = await supabase.from("module_lessons").select("id, estimated_minutes").eq("module_id", moduleId).eq("is_published", true);
      const { data: progressData } = await supabase.from("lesson_progress").select("lesson_id, status").eq("enrollment_id", eid).eq("module_id", moduleId);
      
      const total = lessonsData?.length ?? 0;
      const completed = (progressData ?? []).filter(p => p.status === "completed").length;
      setLessonsCount(total);
      setCompletedLessons(completed);
      setProgressPercent(total > 0 ? Math.round((completed / total) * 100) : 0);
      setTotalMinutes((lessonsData ?? []).reduce((acc, l) => acc + (l.estimated_minutes ?? 0), 0));

      setLoading(false);
    };
    load();
  }, [user, moduleId]);

  const handleDownload = async () => {
    if (!moduleId || !orgId) return;
    try {
      const asset = await getPublishedCourseAsset(moduleId);
      if (!asset?.storage_path) return;
      const { data, error } = await supabase.storage.from("course-pdfs").createSignedUrl(asset.storage_path, 60);
      if (error) return;
      await supabase.from("audit_content_access").insert({
        org_id: orgId,
        user_id: user!.id,
        module_id: moduleId,
        asset_id: asset.id,
        action: "download",
      });
      window.open(data.signedUrl, "_blank");
    } catch { /* download failure is non-critical */ }
  };

  const allCompleted = completedLessons === lessonsCount && lessonsCount > 0;
  const quizPassed = quiz?.best_score !== null && quiz?.best_score !== undefined && quiz.best_score >= quiz.pass_score;

  if (loading) return (
    <AppLayout>
      <div className="space-y-4 pb-20 md:pb-0">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-48 rounded-2xl" />
        <Skeleton className="h-[60vh] rounded-2xl" />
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
      <div className={cn(
        "pb-20 md:pb-0 transition-all",
        pdfFullscreen ? "fixed inset-0 z-50 bg-background p-4 overflow-auto" : "space-y-5"
      )}>
        {/* Breadcrumb */}
        {!pdfFullscreen && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Layers className="w-4 h-4" />
            <button onClick={() => navigate("/apprenant/modules")} className="hover:text-foreground transition-colors">Modules</button>
            <ChevronRight className="w-4 h-4" />
            <span className="text-foreground font-medium truncate">{moduleName}</span>
          </div>
        )}

        {/* Hero Header */}
        <div className={cn(
          "relative overflow-hidden rounded-2xl",
          "bg-gradient-to-br from-primary via-primary/90 to-primary/70",
          pdfFullscreen && "rounded-xl mb-4"
        )}>
          {/* Decorative elements */}
          <div className="absolute inset-0 opacity-10">
            <div className="absolute -top-10 -right-10 w-40 h-40 rounded-full bg-secondary" />
            <div className="absolute -bottom-10 -left-10 w-32 h-32 rounded-full bg-white" />
            <div className="absolute top-1/2 right-1/4 w-20 h-20 rounded-full bg-secondary/50" />
          </div>
          
          <div className="relative p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
              <div className="flex items-start gap-3">
                <Button 
                  variant="ghost" size="icon" 
                  className="shrink-0 text-primary-foreground/80 hover:text-primary-foreground hover:bg-white/10 mt-0.5"
                  onClick={() => pdfFullscreen ? setPdfFullscreen(false) : navigate("/apprenant/modules")}
                >
                  <ArrowLeft className="w-5 h-5" />
                </Button>
                <div>
                  <Badge className="bg-white/20 text-primary-foreground border-white/20 text-xs mb-2">
                    {moduleCode}
                  </Badge>
                  <h1 className="text-xl sm:text-2xl font-extrabold text-primary-foreground leading-tight">
                    {moduleName}
                  </h1>
                  {!pdfFullscreen && moduleDescription && (
                    <p className="text-primary-foreground/70 text-sm mt-1 max-w-lg line-clamp-2">
                      {moduleDescription}
                    </p>
                  )}
                </div>
              </div>

              {/* Stats pills */}
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                {lessonsCount > 0 && (
                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 text-primary-foreground text-xs font-medium">
                    <BookOpen className="w-3.5 h-3.5" />
                    {completedLessons}/{lessonsCount} leçons
                  </div>
                )}
                {totalMinutes > 0 && (
                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 text-primary-foreground text-xs font-medium">
                    <Clock className="w-3.5 h-3.5" />
                    ~{totalMinutes} min
                  </div>
                )}
                {quiz && (
                  <div className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium",
                    quizPassed ? "bg-success/30 text-success-foreground" : "bg-white/15 text-primary-foreground"
                  )}>
                    <Brain className="w-3.5 h-3.5" />
                    {quizPassed ? `Quiz réussi ${quiz.best_score}%` : "Quiz à passer"}
                  </div>
                )}
              </div>
            </div>

            {/* Progress bar */}
            {lessonsCount > 0 && !pdfFullscreen && (
              <div className="mt-4 pt-4 border-t border-white/10">
                <div className="flex items-center justify-between text-xs text-primary-foreground/60 mb-2">
                  <span>Progression</span>
                  <span className="font-semibold text-primary-foreground">{progressPercent}%</span>
                </div>
                <div className="h-2 bg-white/15 rounded-full overflow-hidden">
                  <div 
                    className={cn(
                      "h-full rounded-full transition-all duration-700",
                      allCompleted ? "bg-success" : "bg-secondary"
                    )}
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* PDF Viewer - Primary Content */}
        {hasPdf && (
          <div className={cn(
            "rounded-2xl overflow-hidden border border-border/50 bg-card shadow-lg",
            pdfFullscreen ? "flex-1" : ""
          )}>
            {/* PDF Toolbar */}
            <div className="flex items-center justify-between px-4 py-3 bg-muted/30 border-b border-border/50">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-destructive/10 flex items-center justify-center">
                  <FileText className="w-4 h-4 text-destructive" />
                </div>
                <div>
                  <p className="text-sm font-semibold">Support de cours</p>
                  <p className="text-[11px] text-muted-foreground">PDF interactif</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button 
                  variant="outline" size="sm" 
                  className="gap-1.5 text-xs"
                  onClick={handleDownload}
                >
                  <Download className="w-3.5 h-3.5" /> Télécharger
                </Button>
                <Button 
                  variant={pdfFullscreen ? "default" : "outline"} 
                  size="sm" 
                  className="gap-1.5 text-xs"
                  onClick={() => setPdfFullscreen(!pdfFullscreen)}
                >
                  <Eye className="w-3.5 h-3.5" /> 
                  {pdfFullscreen ? "Quitter plein écran" : "Plein écran"}
                </Button>
                {pdfUrl && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5 text-xs"
                    onClick={() => window.open(pdfUrl, "_blank")}
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Ouvrir
                  </Button>
                )}
              </div>
            </div>
            
            {/* PDF Content */}
            {pdfLoading ? (
              <div className="flex items-center justify-center h-[70vh] bg-muted/10">
                <div className="text-center">
                  <div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin mx-auto mb-4" />
                  <p className="text-sm text-muted-foreground">Chargement du cours...</p>
                </div>
              </div>
            ) : pdfUrl ? (
              <div className="relative">
                <iframe 
                  src={pdfUrl} 
                  className={cn(
                    "w-full border-0",
                    pdfFullscreen ? "h-[calc(100vh-220px)]" : "h-[70vh]"
                  )} 
                  title="Cours PDF" 
                />
                {watermarkText && (
                  <div className="absolute inset-0 pointer-events-none flex items-center justify-center overflow-hidden">
                    <div className="rotate-[-30deg] opacity-[0.06] text-foreground font-bold text-xl whitespace-nowrap select-none" style={{ lineHeight: "4rem" }}>
                      {Array.from({ length: 6 }).map((_, i) => (
                        <div key={i} className="my-10">{watermarkText}</div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <div className="w-16 h-16 rounded-2xl bg-muted/50 flex items-center justify-center mb-4">
                  <FileText className="w-8 h-8 text-muted-foreground" />
                </div>
                <p className="text-sm text-muted-foreground mb-3">{pdfError ?? "Impossible de charger le PDF"}</p>
                <Button variant="outline" size="sm" onClick={async () => {
                  if (!moduleId) return;
                  const loaded = await loadPdfPreview(moduleId, orgId);
                  if (!loaded) toast.error("Erreur de chargement");
                }}>
                  Réessayer
                </Button>
              </div>
            )}
          </div>
        )}

        {/* No PDF fallback */}
        {!hasPdf && !pdfFullscreen && (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
              <div className="w-20 h-20 rounded-2xl bg-muted/50 flex items-center justify-center mb-6">
                <FileText className="w-10 h-10 text-muted-foreground" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Cours bientôt disponible</h3>
              <p className="text-muted-foreground text-sm max-w-md">
                Le support de cours pour ce module est en cours de préparation. 
                Revenez prochainement !
              </p>
            </CardContent>
          </Card>
        )}

        {/* Quiz Section */}
        {quiz && !pdfFullscreen && (
          <div className="rounded-2xl border border-border/50 overflow-hidden bg-card shadow-sm">
            <button 
              onClick={() => setShowQuizSection(!showQuizSection)}
              className="w-full flex items-center justify-between px-5 py-4 hover:bg-muted/30 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className={cn(
                  "w-10 h-10 rounded-xl flex items-center justify-center",
                  quizPassed 
                    ? "bg-success/10" 
                    : "bg-gradient-to-br from-secondary/20 to-secondary/5"
                )}>
                  {quizPassed 
                    ? <Trophy className="w-5 h-5 text-success" /> 
                    : <Brain className="w-5 h-5 text-secondary" />
                  }
                </div>
                <div className="text-left">
                  <p className="font-semibold text-sm">{quiz.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {quiz.question_count} questions • Score minimum {quiz.pass_score}%
                    {quiz.best_score !== null && ` • Meilleur score : ${quiz.best_score}%`}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {quizPassed && (
                  <Badge variant="success" className="gap-1 text-xs">
                    <CheckCircle2 className="w-3 h-3" /> Réussi
                  </Badge>
                )}
                {showQuizSection ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
              </div>
            </button>
            
            {showQuizSection && (
              <div className="px-5 pb-5 pt-1 border-t border-border/50">
                <div className="flex flex-col sm:flex-row items-center gap-4 pt-4">
                  {/* Stats */}
                  {quiz.best_score !== null && (
                    <div className="flex items-center gap-3">
                      <div className="px-4 py-3 rounded-xl bg-muted/50 text-center min-w-[80px]">
                        <p className={cn(
                          "text-2xl font-extrabold",
                          quiz.best_score >= quiz.pass_score ? "text-success" : "text-secondary"
                        )}>
                          {quiz.best_score}%
                        </p>
                        <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide">Score</p>
                      </div>
                      <div className="px-4 py-3 rounded-xl bg-muted/50 text-center min-w-[80px]">
                        <p className="text-2xl font-extrabold">{quiz.attempts}</p>
                        <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide">Tentative{quiz.attempts > 1 ? "s" : ""}</p>
                      </div>
                    </div>
                  )}
                  
                  <div className="flex-1" />
                  
                  <Button 
                    size="lg" 
                    onClick={() => navigate("/apprenant/quiz")} 
                    className="gap-2 rounded-xl shadow-md w-full sm:w-auto"
                  >
                    {quizPassed ? (
                      <>
                        <Sparkles className="w-4 h-4" /> Améliorer mon score
                      </>
                    ) : quiz.attempts > 0 ? (
                      <>
                        <Target className="w-4 h-4" /> Retenter le quiz
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4" /> Commencer le quiz
                      </>
                    )}
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </AppLayout>
  );
}