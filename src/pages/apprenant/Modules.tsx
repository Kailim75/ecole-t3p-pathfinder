import { useNavigate } from "react-router-dom";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { 
  BookOpen, Lock, PlayCircle, CheckCircle2, GraduationCap, 
  FileText, AlertTriangle, ChevronRight, Target, Clock,
  Layers, Trophy, ArrowRight, Info
} from "lucide-react";
import { useApprenantModules, type ModuleItem } from "@/hooks/useApprenantModules";
import { cn } from "@/lib/utils";

export default function ApprenantModules() {
  const navigate = useNavigate();
  const { enrollments, activeEnrollmentId, activeEnrollment, modules, loading, switching, handleSwitchEnrollment } = useApprenantModules();

  // Calculs globaux
  const completedModules = modules.filter((m) => m.status === "completed").length;
  const inProgressModule = modules.find((m) => m.status === "in_progress");
  const globalProgress = modules.length > 0 
    ? Math.round(modules.reduce((acc, m) => acc + m.progress_percent, 0) / modules.length) 
    : 0;

  const getStatusConfig = (status: string) => {
    switch (status) {
      case "completed":
        return {
          icon: CheckCircle2,
          badge: "success" as const,
          badgeText: "Terminé",
          borderColor: "border-l-emerald-500",
          bgColor: "bg-emerald-50/50 dark:bg-emerald-950/20",
          iconColor: "text-emerald-600 dark:text-emerald-400"
        };
      case "in_progress":
        return {
          icon: PlayCircle,
          badge: "default" as const,
          badgeText: "En cours",
          borderColor: "border-l-primary",
          bgColor: "bg-primary/5",
          iconColor: "text-primary"
        };
      case "not_started":
        return {
          icon: BookOpen,
          badge: "secondary" as const,
          badgeText: "À découvrir",
          borderColor: "border-l-muted-foreground/50",
          bgColor: "bg-background",
          iconColor: "text-muted-foreground"
        };
      case "locked":
        return {
          icon: Lock,
          badge: "outline" as const,
          badgeText: "Verrouillé",
          borderColor: "border-l-muted-foreground/30",
          bgColor: "bg-muted/30",
          iconColor: "text-muted-foreground"
        };
      default:
        return {
          icon: BookOpen,
          badge: "secondary" as const,
          badgeText: "À découvrir",
          borderColor: "border-l-muted-foreground/50",
          bgColor: "bg-background",
          iconColor: "text-muted-foreground"
        };
    }
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="space-y-6 pb-20 md:pb-0">
          <Skeleton className="h-32 w-full" />
          <div className="grid gap-4">
            {[...Array(4)].map((_, i) => (
              <Skeleton key={i} className="h-40" />
            ))}
          </div>
        </div>
      </AppLayout>
    );
  }

  if (enrollments.length === 0) {
    return (
      <AppLayout>
        <div className="space-y-6 pb-20 md:pb-0">
          {/* Header */}
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Layers className="w-4 h-4" />
            <span>Parcours</span>
            <ChevronRight className="w-4 h-4" />
            <span>Modules</span>
          </div>

          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center mb-6">
                <GraduationCap className="w-8 h-8 text-primary" />
              </div>
              <h2 className="text-xl font-semibold mb-2">Aucune formation active</h2>
              <p className="text-muted-foreground max-w-md mb-6">
                Vous n'êtes inscrit à aucune formation pour le moment. 
                Contactez votre centre de formation pour démarrer votre parcours.
              </p>
              <Button variant="outline" onClick={() => navigate("/apprenant")}>
                Retour au tableau de bord
              </Button>
            </CardContent>
          </Card>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6 pb-20 md:pb-0">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Layers className="w-4 h-4" />
          <span>Parcours</span>
          <ChevronRight className="w-4 h-4" />
          <span className="text-foreground font-medium">Modules</span>
        </div>

        {/* Header Premium */}
        <Card className="bg-gradient-to-br from-card via-card to-primary/5 border-none shadow-lg">
          <CardContent className="p-6">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
              {/* Infos formation */}
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary to-primary/80 flex items-center justify-center shadow-lg">
                    <BookOpen className="w-6 h-6 text-primary-foreground" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h1 className="text-2xl font-bold">Mon parcours</h1>
                      <Badge variant="secondary" className="text-xs">
                        {activeEnrollment?.formation_code}
                      </Badge>
                    </div>
                    <p className="text-muted-foreground">
                      {activeEnrollment?.formation_name}
                    </p>
                  </div>
                </div>

                {/* Sélecteur multi-formations */}
                {enrollments.length > 1 && (
                  <Select value={activeEnrollmentId ?? ""} onValueChange={handleSwitchEnrollment} disabled={switching}>
                    <SelectTrigger className="w-full sm:w-80 bg-background/80">
                      <SelectValue placeholder="Choisir une formation" />
                    </SelectTrigger>
                    <SelectContent>
                      {enrollments.map((e) => (
                        <SelectItem key={e.id} value={e.id}>
                          {e.formation_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              {/* KPIs Progression */}
              <div className="flex flex-wrap gap-4">
                <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-background/80 backdrop-blur border">
                  <div className="w-10 h-10 rounded-lg bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
                    <Trophy className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{completedModules}/{modules.length}</p>
                    <p className="text-xs text-muted-foreground">Modules terminés</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-background/80 backdrop-blur border">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <Target className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{globalProgress}%</p>
                    <p className="text-xs text-muted-foreground">Progression globale</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Barre de progression globale */}
            {modules.length > 0 && (
              <div className="mt-6 pt-6 border-t border-border/50">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium">Avancement du parcours</span>
                  <span className="text-sm text-muted-foreground">
                    {completedModules} sur {modules.length} modules
                  </span>
                </div>
                <div className="relative">
                  <Progress value={globalProgress} className="h-3" />
                  {/* Indicateurs de modules */}
                  <div className="absolute inset-0 flex items-center justify-between px-1">
                    {modules.map((_, idx) => (
                      <div 
                        key={idx}
                        className={cn(
                          "w-2 h-2 rounded-full border-2 border-background",
                          idx < completedModules 
                            ? "bg-emerald-500" 
                            : idx === completedModules 
                              ? "bg-primary" 
                              : "bg-muted"
                        )}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Prochaine action */}
        {inProgressModule && (
          <Alert className="border-primary/30 bg-primary/5">
            <Target className="w-4 h-4 text-primary" />
            <AlertDescription className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <span className="font-medium">Prochaine étape : </span>
                <span className="text-muted-foreground">{inProgressModule.title}</span>
                <span className="text-xs text-muted-foreground ml-2">
                  ({inProgressModule.progress_percent}% complété)
                </span>
              </div>
              <Button size="sm" onClick={() => navigate(`/apprenant/modules/${inProgressModule.id}`)}>
                Continuer <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </AlertDescription>
          </Alert>
        )}

        {/* Timeline des modules */}
        <div className="relative">
          {/* Ligne de connexion verticale */}
          <div className="absolute left-6 top-8 bottom-8 w-0.5 bg-gradient-to-b from-primary via-border to-muted hidden md:block" />

          <div className="space-y-4">
            {modules.map((mod, idx) => {
              const config = getStatusConfig(mod.status);
              const StatusIcon = config.icon;
              const isNext = mod.status === "in_progress";
              const isLocked = mod.status === "locked";
              const isAccessible = !isLocked;

              return (
                <Card 
                  key={mod.id} 
                  className={cn(
                    "relative transition-all duration-200 border-l-4",
                    config.borderColor,
                    config.bgColor,
                    isNext && "ring-2 ring-primary/20 shadow-lg",
                    !isLocked && "hover:shadow-md cursor-pointer"
                  )}
                  onClick={() => !isLocked && navigate(`/apprenant/modules/${mod.id}`)}
                >
                  <CardContent className="p-5">
                    <div className="flex items-start gap-4">
                      {/* Numéro de séquence */}
                      <div className={cn(
                        "relative z-10 w-12 h-12 rounded-xl flex items-center justify-center font-bold text-lg shrink-0",
                        mod.status === "completed" 
                          ? "bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300"
                          : mod.status === "in_progress"
                            ? "bg-primary text-primary-foreground shadow-lg"
                            : "bg-muted text-muted-foreground"
                      )}>
                        {mod.status === "completed" ? (
                          <CheckCircle2 className="w-6 h-6" />
                        ) : mod.status === "locked" ? (
                          <Lock className="w-5 h-5" />
                        ) : (
                          idx + 1
                        )}
                      </div>

                      {/* Contenu principal */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-4 mb-2">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className={cn(
                                "font-semibold text-base",
                                isLocked && "text-muted-foreground"
                              )}>
                                {mod.title}
                              </h3>
                              <Badge variant={config.badge} className="text-xs">
                                {config.badgeText}
                              </Badge>
                              {isNext && (
                                <Badge variant="outline" className="text-xs border-primary/50 text-primary">
                                  À faire
                                </Badge>
                              )}
                            </div>
                            {mod.description && (
                              <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                                {mod.description}
                              </p>
                            )}
                          </div>

                          {/* Actions */}
                          {!isLocked && (
                            <div className="flex gap-2 shrink-0">
                              {mod.has_pdf && (
                                <Button 
                                  size="sm" 
                                  variant="ghost" 
                                  className="text-primary"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    navigate(`/apprenant/modules/${mod.id}?tab=pdf`);
                                  }}
                                >
                                  <FileText className="w-4 h-4 mr-1" /> PDF
                                </Button>
                              )}
                              <Button 
                                size="sm" 
                                variant={isNext ? "default" : "outline"}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  navigate(`/apprenant/modules/${mod.id}`);
                                }}
                              >
                                {mod.status === "completed" ? "Revoir" : "Continuer"}
                                <ChevronRight className="w-4 h-4 ml-1" />
                              </Button>
                            </div>
                          )}
                        </div>

                        {/* Détails leçons/quiz */}
                        {!isLocked && (
                          <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground mb-3">
                            <div className="flex items-center gap-1.5">
                              <BookOpen className="w-4 h-4" />
                              <span>{mod.completed_lessons}/{mod.total_lessons} leçons</span>
                            </div>
                            {mod.total_quizzes > 0 && (
                              <div className="flex items-center gap-1.5">
                                <Target className="w-4 h-4" />
                                <span>
                                  {mod.best_quiz_score !== null 
                                    ? `Quiz : ${mod.best_quiz_score}%` 
                                    : `${mod.total_quizzes} quiz à faire`}
                                </span>
                              </div>
                            )}
                            {mod.has_pdf && (
                              <div className="flex items-center gap-1.5">
                                <FileText className="w-4 h-4" />
                                <span>Support PDF</span>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Barre de progression */}
                        {!isLocked && (
                          <div className="flex items-center gap-3">
                            <Progress 
                              value={mod.progress_percent} 
                              className={cn(
                                "h-2 flex-1",
                                mod.status === "completed" && "[&>div]:bg-emerald-500"
                              )}
                            />
                            <span className={cn(
                              "text-sm font-medium min-w-[3rem] text-right",
                              mod.status === "completed" 
                                ? "text-emerald-600 dark:text-emerald-400" 
                                : "text-foreground"
                            )}>
                              {mod.progress_percent}%
                            </span>
                          </div>
                        )}

                        {/* Message de blocage */}
                        {mod.locked_reason && (
                          <div className="mt-3 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
                            <div className="flex items-start gap-2">
                              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                              <div>
                                <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
                                  Module verrouillé
                                </p>
                                <p className="text-sm text-amber-700 dark:text-amber-300">
                                  {mod.locked_reason}
                                </p>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>

        {/* Légende */}
        {modules.length > 0 && (
          <Card className="bg-muted/30">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground mb-3">
                <Info className="w-4 h-4" />
                <span className="font-medium">Légende des statuts</span>
              </div>
              <div className="flex flex-wrap gap-4 text-sm">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-emerald-500" />
                  <span>Terminé</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-primary" />
                  <span>En cours</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-muted-foreground/30" />
                  <span>Verrouillé</span>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </AppLayout>
  );
}
