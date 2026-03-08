import { useNavigate } from "react-router-dom";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { BookOpen, Lock, PlayCircle, CheckCircle2, GraduationCap, FileText, AlertTriangle } from "lucide-react";
import { useApprenantModules, type ModuleItem } from "@/hooks/useApprenantModules";

export default function ApprenantModules() {
  const navigate = useNavigate();
  const { enrollments, activeEnrollmentId, activeEnrollment, modules, loading, switching, handleSwitchEnrollment } = useApprenantModules();

  const statusIcon = (status: string) => {
    switch (status) {
      case "completed": return <CheckCircle2 className="w-5 h-5 text-primary" />;
      case "in_progress": return <PlayCircle className="w-5 h-5 text-primary" />;
      default: return <Lock className="w-5 h-5 text-muted-foreground" />;
    }
  };

  const statusBadge = (status: string) => {
    switch (status) {
      case "completed": return <Badge variant="secondary">Terminé</Badge>;
      case "in_progress": return <Badge variant="default">En cours</Badge>;
      default: return <Badge variant="outline">Verrouillé</Badge>;
    }
  };

  if (loading) return (
    <AppLayout>
      <div className="space-y-6 pb-20 md:pb-0">
        <Skeleton className="h-8 w-64" /><Skeleton className="h-12 w-full max-w-sm" />
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24" />)}
      </div>
    </AppLayout>
  );

  if (enrollments.length === 0) return (
    <AppLayout>
      <div className="space-y-6 pb-20 md:pb-0">
        <h1 className="text-2xl font-bold">Mes modules</h1>
        <Card><CardContent className="pt-6 text-center">
          <GraduationCap className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
          <p className="text-muted-foreground">Aucune inscription active. Contactez votre centre de formation.</p>
        </CardContent></Card>
      </div>
    </AppLayout>
  );

  return (
    <AppLayout>
      <div className="space-y-6 pb-20 md:pb-0">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Mes modules</h1>
            <p className="text-muted-foreground">{activeEnrollment ? `Formation : ${activeEnrollment.formation_name}` : "Sélectionnez une formation"}</p>
          </div>
          {enrollments.length > 1 && (
            <Select value={activeEnrollmentId ?? ""} onValueChange={handleSwitchEnrollment} disabled={switching}>
              <SelectTrigger className="w-full sm:w-72"><SelectValue placeholder="Choisir une formation" /></SelectTrigger>
              <SelectContent>{enrollments.map((e) => <SelectItem key={e.id} value={e.id}>{e.formation_name}</SelectItem>)}</SelectContent>
            </Select>
          )}
        </div>

        {modules.length > 0 && (
          <Card>
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">Progression globale</span>
                <span className="text-sm text-muted-foreground">{modules.filter((m) => m.status === "completed").length}/{modules.length} modules</span>
              </div>
              <Progress value={modules.length > 0 ? Math.round(modules.reduce((acc, m) => acc + m.progress_percent, 0) / modules.length) : 0} className="h-2" />
            </CardContent>
          </Card>
        )}

        <div className="space-y-3">
          {modules.map((mod) => (
            <Card key={mod.id} className={`transition-all ${mod.status === "locked" ? "opacity-60" : "hover:shadow-md"}`}>
              <CardContent className="p-4">
                <div className="flex items-start gap-4">
                  <div className="mt-0.5">{statusIcon(mod.status)}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <h3 className="font-semibold text-sm">{mod.title}</h3>
                      {statusBadge(mod.status)}
                    </div>
                    {mod.description && <p className="text-xs text-muted-foreground mb-2 line-clamp-2">{mod.description}</p>}
                    {mod.locked_reason && (
                      <div className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400 mb-2">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>{mod.locked_reason}</span>
                      </div>
                    )}
                    {mod.status !== "locked" && (
                      <div className="flex items-center gap-3">
                        <Progress value={mod.progress_percent} className="h-1.5 flex-1" />
                        <span className="text-xs text-muted-foreground whitespace-nowrap">{mod.progress_percent}%</span>
                      </div>
                    )}
                  </div>
                  {mod.status !== "locked" && (
                    <div className="flex gap-2 shrink-0">
                      {mod.has_pdf && (
                        <Button size="sm" variant="ghost" className="text-primary" onClick={() => navigate(`/apprenant/modules/${mod.id}?tab=pdf`)}>
                          <FileText className="w-4 h-4 mr-1" /> PDF
                        </Button>
                      )}
                      <Button size="sm" variant="outline" onClick={() => navigate(`/apprenant/modules/${mod.id}`)}>
                        {mod.status === "completed" ? "Revoir" : "Continuer"}
                      </Button>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}
