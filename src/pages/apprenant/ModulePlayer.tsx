import { useEffect, useState } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ArrowLeft, ShieldAlert, FileText, ChevronRight, Layers, Clock,
  Brain, BookOpen, Menu, X
} from "lucide-react";
import { useModulePlayerData } from "@/hooks/useModulePlayerData";
import LessonSidebar from "@/components/apprenant/LessonSidebar";
import LessonContent from "@/components/apprenant/LessonContent";
import ModulePdfViewer from "@/components/apprenant/ModulePdfViewer";
import ModuleQuizSection from "@/components/apprenant/ModuleQuizSection";
import { cn } from "@/lib/utils";

type PlayerTab = "lessons" | "pdf" | "quiz";

const isValidTab = (value: string | null): value is PlayerTab =>
  value === "lessons" || value === "pdf" || value === "quiz";

export default function ModulePlayer() {
  const { moduleId } = useParams<{ moduleId: string }>();
  const navigate = useNavigate();
  const data = useModulePlayerData(moduleId);
  const [searchParams, setSearchParams] = useSearchParams();

  const urlTab = searchParams.get("tab");
  const initialTab = isValidTab(urlTab) ? urlTab : "lessons";

  const [activeTab, setActiveTab] = useState<PlayerTab>(initialTab);
  const [pdfFullscreen, setPdfFullscreen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const activeLesson = data.lessons.find((l) => l.id === data.activeLessonId);
  const activeLessonIdx = data.lessons.findIndex((l) => l.id === data.activeLessonId);
  const allLessonsCompleted = data.totalLessons > 0 && data.completedLessons === data.totalLessons;
  const quizPassed =
    data.quiz?.best_score !== null &&
    data.quiz?.best_score !== undefined &&
    data.quiz.best_score >= data.quiz.pass_score;

  const hasLessons = data.lessons.length > 0;
  const hasPdfContent = data.hasPdf;
  const hasQuiz = !!data.quiz;

  useEffect(() => {
    if (isValidTab(urlTab) && urlTab !== activeTab) {
      setActiveTab(urlTab);
    }
  }, [urlTab, activeTab]);

  useEffect(() => {
    const availableTabs: PlayerTab[] = [];
    if (hasLessons) availableTabs.push("lessons");
    if (hasPdfContent) availableTabs.push("pdf");
    if (hasQuiz) availableTabs.push("quiz");

    if (!availableTabs.length) return;
    if (!availableTabs.includes(activeTab)) {
      const nextTab = availableTabs[0];
      setActiveTab(nextTab);

      const nextParams = new URLSearchParams(searchParams);
      if (nextTab === "lessons") nextParams.delete("tab");
      else nextParams.set("tab", nextTab);
      setSearchParams(nextParams, { replace: true });
    }
  }, [hasLessons, hasPdfContent, hasQuiz, activeTab, searchParams, setSearchParams]);

  useEffect(() => {
    if (activeTab === "pdf" && hasPdfContent && !data.pdfUrl && !data.pdfLoading) {
      void data.loadPdf();
    }
  }, [activeTab, hasPdfContent, data.pdfUrl, data.pdfLoading, data.loadPdf]);

  const handleTabChange = (tab: string) => {
    if (!isValidTab(tab)) return;

    setActiveTab(tab);
    const nextParams = new URLSearchParams(searchParams);
    if (tab === "lessons") nextParams.delete("tab");
    else nextParams.set("tab", tab);
    setSearchParams(nextParams, { replace: true });
  };

  if (data.loading) {
    return (
      <AppLayout>
        <div className="space-y-4 pb-20 md:pb-0">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-20 rounded-2xl" />
          <Skeleton className="h-[60vh] rounded-2xl" />
        </div>
      </AppLayout>
    );
  }

  if (data.denied) {
    return (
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
  }

  return (
    <AppLayout>
      <div className="pb-20 md:pb-0 space-y-4">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Layers className="w-4 h-4" />
          <button onClick={() => navigate("/apprenant/modules")} className="hover:text-foreground transition-colors">Modules</button>
          <ChevronRight className="w-4 h-4" />
          <span className="text-foreground font-medium truncate">{data.moduleName}</span>
        </div>

        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary via-primary/90 to-primary/70">
          <div className="absolute inset-0 opacity-10">
            <div className="absolute -top-10 -right-10 w-40 h-40 rounded-full bg-secondary" />
            <div className="absolute -bottom-10 -left-10 w-32 h-32 rounded-full bg-white" />
          </div>
          <div className="relative p-4 sm:p-5">
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="icon"
                className="shrink-0 text-primary-foreground/80 hover:text-primary-foreground hover:bg-white/10"
                onClick={() => navigate("/apprenant/modules")}
              >
                <ArrowLeft className="w-5 h-5" />
              </Button>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge className="bg-white/20 text-primary-foreground border-white/20 text-xs">{data.moduleCode}</Badge>
                  {allLessonsCompleted && (
                    <Badge className="bg-emerald-500/30 text-primary-foreground border-emerald-400/30 text-xs">✓ Terminé</Badge>
                  )}
                </div>
                <h1 className="text-lg sm:text-xl font-extrabold text-primary-foreground leading-tight mt-1">{data.moduleName}</h1>
              </div>

              <div className="hidden sm:flex items-center gap-2">
                {data.totalLessons > 0 && (
                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 text-primary-foreground text-xs font-medium">
                    <BookOpen className="w-3.5 h-3.5" />
                    {data.completedLessons}/{data.totalLessons}
                  </div>
                )}
                {data.totalMinutes > 0 && (
                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 text-primary-foreground text-xs font-medium">
                    <Clock className="w-3.5 h-3.5" />
                    ~{data.totalMinutes} min
                  </div>
                )}
                {hasQuiz && (
                  <div
                    className={cn(
                      "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium",
                      quizPassed ? "bg-emerald-500/30 text-primary-foreground" : "bg-white/15 text-primary-foreground"
                    )}
                  >
                    <Brain className="w-3.5 h-3.5" />
                    {quizPassed ? `Quiz ${data.quiz!.best_score}%` : "Quiz"}
                  </div>
                )}
              </div>
            </div>

            {data.totalLessons > 0 && (
              <div className="mt-3">
                <div className="h-1.5 bg-white/15 rounded-full overflow-hidden">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-700",
                      allLessonsCompleted ? "bg-emerald-400" : "bg-secondary"
                    )}
                    style={{ width: `${data.progressPercent}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={handleTabChange}>
          <div className="flex items-center gap-2">
            <TabsList className="flex-1">
              {hasLessons && (
                <TabsTrigger value="lessons" className="gap-1.5">
                  <BookOpen className="w-4 h-4" />
                  <span className="hidden sm:inline">Leçons</span>
                  <span className="sm:hidden">Cours</span>
                </TabsTrigger>
              )}
              {hasPdfContent && (
                <TabsTrigger value="pdf" className="gap-1.5">
                  <FileText className="w-4 h-4" />
                  <span>PDF</span>
                </TabsTrigger>
              )}
              {hasQuiz && (
                <TabsTrigger value="quiz" className="gap-1.5">
                  <Brain className="w-4 h-4" />
                  <span>Quiz</span>
                </TabsTrigger>
              )}
            </TabsList>

            {hasLessons && activeTab === "lessons" && (
              <Button
                variant="outline"
                size="icon"
                className="md:hidden"
                onClick={() => setSidebarOpen(!sidebarOpen)}
              >
                {sidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              </Button>
            )}
          </div>

          {hasLessons && (
            <TabsContent value="lessons" className="mt-4">
              <div className="flex gap-4 relative">
                <div
                  className={cn(
                    "w-72 shrink-0 rounded-xl border border-border/50 bg-card shadow-sm overflow-hidden",
                    "hidden md:block",
                    sidebarOpen && "!block fixed inset-0 z-50 w-full md:relative md:w-72 md:z-auto"
                  )}
                >
                  {sidebarOpen && (
                    <div className="flex items-center justify-between p-3 border-b md:hidden">
                      <span className="font-semibold text-sm">Sommaire</span>
                      <Button variant="ghost" size="icon" onClick={() => setSidebarOpen(false)}>
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                  )}
                  <LessonSidebar
                    lessons={data.lessons}
                    activeLessonId={data.activeLessonId}
                    onSelect={(id) => {
                      data.setActiveLessonId(id);
                      setSidebarOpen(false);
                    }}
                    progressPercent={data.progressPercent}
                    completedLessons={data.completedLessons}
                  />
                </div>

                <div className="flex-1 min-w-0 rounded-xl border border-border/50 bg-card shadow-sm p-6">
                  {activeLesson ? (
                    <LessonContent
                      lesson={activeLesson}
                      lessonIndex={activeLessonIdx}
                      totalLessons={data.totalLessons}
                      onMarkCompleted={() => data.markLessonCompleted(activeLesson.id)}
                      onNext={() => {
                        const nextLesson = data.lessons[activeLessonIdx + 1];
                        if (nextLesson) data.setActiveLessonId(nextLesson.id);
                      }}
                      hasNext={activeLessonIdx < data.lessons.length - 1}
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center py-20 text-center">
                      <BookOpen className="w-10 h-10 text-muted-foreground mb-4" />
                      <p className="text-muted-foreground">Sélectionnez une leçon pour commencer.</p>
                    </div>
                  )}
                </div>
              </div>
            </TabsContent>
          )}

          {hasPdfContent && (
            <TabsContent value="pdf" className="mt-4">
              <ModulePdfViewer
                pdfUrl={data.pdfUrl}
                pdfLoading={data.pdfLoading}
                pdfError={data.pdfError}
                watermarkText={data.watermarkText}
                fullscreen={pdfFullscreen}
                onToggleFullscreen={() => setPdfFullscreen(!pdfFullscreen)}
                onDownload={data.handleDownload}
                onRetry={data.loadPdf}
              />
            </TabsContent>
          )}

          {hasQuiz && (
            <TabsContent value="quiz" className="mt-4">
              <ModuleQuizSection quiz={data.quiz!} allLessonsCompleted={allLessonsCompleted} />
            </TabsContent>
          )}
        </Tabs>

        {!hasLessons && !hasPdfContent && (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
              <div className="w-20 h-20 rounded-2xl bg-muted/50 flex items-center justify-center mb-6">
                <FileText className="w-10 h-10 text-muted-foreground" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Cours bientôt disponible</h3>
              <p className="text-muted-foreground text-sm max-w-md">
                Le contenu de ce module est en cours de préparation. Revenez prochainement !
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </AppLayout>
  );
}
