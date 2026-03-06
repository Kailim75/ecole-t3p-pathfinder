import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { BookOpen, Lock, PlayCircle, CheckCircle2, GraduationCap, FileText } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

interface Enrollment {
  id: string;
  formation_id: string;
  formation_name: string;
  formation_code: string;
}

interface ModuleItem {
  id: string;
  code: string;
  title: string;
  description: string | null;
  order_index: number;
  status: string;
  progress_percent: number;
  progress_id: string | null;
  has_pdf: boolean;
}

export default function ApprenantModules() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [activeEnrollmentId, setActiveEnrollmentId] = useState<string | null>(null);
  const [modules, setModules] = useState<ModuleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [switching, setSwitching] = useState(false);

  // Fetch enrollments
  useEffect(() => {
    if (!user) return;
    const load = async () => {
      const { data } = await supabase
        .from("enrollments")
        .select("id, formation_id, formations(name, code)")
        .eq("user_id", user.id)
        .eq("status", "active");

      const list: Enrollment[] = (data ?? []).map((e: any) => ({
        id: e.id,
        formation_id: e.formation_id,
        formation_name: e.formations?.name ?? "",
        formation_code: e.formations?.code ?? "",
      }));
      setEnrollments(list);

      // Get active enrollment from context
      const { data: ctx } = await supabase
        .from("user_training_context")
        .select("active_enrollment_id")
        .eq("user_id", user.id)
        .maybeSingle();

      const activeId = ctx?.active_enrollment_id;
      const valid = list.find((e) => e.id === activeId);
      if (valid) {
        setActiveEnrollmentId(valid.id);
      } else if (list.length > 0) {
        setActiveEnrollmentId(list[0].id);
        // Set server-side
        await supabase.rpc("set_active_enrollment", { p_enrollment_id: list[0].id });
      }
      setLoading(false);
    };
    load();
  }, [user]);

  // Fetch modules for active enrollment
  const fetchModules = useCallback(async () => {
    if (!activeEnrollmentId || !user) return;

    const enrollment = enrollments.find((e) => e.id === activeEnrollmentId);
    if (!enrollment) return;

    // Get formation_modules with module details
    const { data: fmData } = await supabase
      .from("formation_modules")
      .select("module_id, order_index, modules(id, code, title, description)")
      .eq("formation_id", enrollment.formation_id)
      .order("order_index");

    // Get module_progress for this enrollment
    const { data: progressData } = await supabase
      .from("module_progress")
      .select("id, module_id, status, progress_percent")
      .eq("enrollment_id", activeEnrollmentId);

    const progressMap = new Map(
      (progressData ?? []).map((p) => [p.module_id, p])
    );

    // Check which modules have PDF assets
    const moduleIds = (fmData ?? []).map((fm: any) => fm.modules?.id).filter(Boolean);
    const { data: assets } = moduleIds.length ? await supabase
      .from("module_assets")
      .select("module_id")
      .in("module_id", moduleIds)
      .eq("asset_type", "course_pdf")
      .eq("is_primary", true)
      .eq("status", "published") : { data: [] };
    const pdfSet = new Set((assets ?? []).map((a) => a.module_id));

    const moduleList: ModuleItem[] = (fmData ?? []).map((fm: any) => {
      const mod = fm.modules;
      const prog = progressMap.get(mod.id);
      return {
        id: mod.id,
        code: mod.code,
        title: mod.title,
        description: mod.description,
        order_index: fm.order_index,
        status: prog?.status ?? "locked",
        progress_percent: prog?.progress_percent ?? 0,
        progress_id: prog?.id ?? null,
        has_pdf: pdfSet.has(mod.id),
      };
    });

    setModules(moduleList);

    // Auto-create missing module_progress rows
    const missing = moduleList.filter((m) => !m.progress_id);
    if (missing.length > 0) {
      const orgId = enrollment.formation_id; // need org_id
      // Get org_id from enrollment
      const { data: enrollData } = await supabase
        .from("enrollments")
        .select("org_id")
        .eq("id", activeEnrollmentId)
        .single();

      const orgIdVal = enrollData?.org_id;
      if (orgIdVal) {
        const inserts = missing.map((m, idx) => ({
          org_id: orgIdVal,
          enrollment_id: activeEnrollmentId,
          module_id: m.id,
          status: idx === 0 ? "in_progress" : "locked",
          progress_percent: 0,
        }));

        await supabase.from("module_progress").insert(inserts);
        // Refresh
        const { data: freshProgress } = await supabase
          .from("module_progress")
          .select("id, module_id, status, progress_percent")
          .eq("enrollment_id", activeEnrollmentId);

        const freshMap = new Map(
          (freshProgress ?? []).map((p) => [p.module_id, p])
        );

        setModules((prev) =>
          prev.map((m) => {
            const prog = freshMap.get(m.id);
            return prog
              ? { ...m, status: prog.status, progress_percent: prog.progress_percent, progress_id: prog.id }
              : m;
          })
        );
      }
    }
  }, [activeEnrollmentId, enrollments, user]);

  useEffect(() => {
    fetchModules();
  }, [fetchModules]);

  const handleSwitchEnrollment = async (enrollmentId: string) => {
    setSwitching(true);
    try {
      await supabase.rpc("set_active_enrollment", { p_enrollment_id: enrollmentId });
      setActiveEnrollmentId(enrollmentId);
      toast.success("Formation active mise à jour");
    } catch {
      toast.error("Erreur lors du changement de formation");
    }
    setSwitching(false);
  };

  const activeEnrollment = enrollments.find((e) => e.id === activeEnrollmentId);

  const statusIcon = (status: string) => {
    switch (status) {
      case "completed":
        return <CheckCircle2 className="w-5 h-5 text-primary" />;
      case "in_progress":
        return <PlayCircle className="w-5 h-5 text-primary" />;
      default:
        return <Lock className="w-5 h-5 text-muted-foreground" />;
    }
  };

  const statusBadge = (status: string) => {
    switch (status) {
      case "completed":
        return <Badge variant="secondary">Terminé</Badge>;
      case "in_progress":
        return <Badge variant="default">En cours</Badge>;
      default:
        return <Badge variant="outline">Verrouillé</Badge>;
    }
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="space-y-6 pb-20 md:pb-0">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-12 w-full max-w-sm" />
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      </AppLayout>
    );
  }

  if (enrollments.length === 0) {
    return (
      <AppLayout>
        <div className="space-y-6 pb-20 md:pb-0">
          <h1 className="text-2xl font-bold">Mes modules</h1>
          <Card>
            <CardContent className="pt-6 text-center">
              <GraduationCap className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
              <p className="text-muted-foreground">Aucune inscription active. Contactez votre centre de formation.</p>
            </CardContent>
          </Card>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6 pb-20 md:pb-0">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Mes modules</h1>
            <p className="text-muted-foreground">
              {activeEnrollment
                ? `Formation : ${activeEnrollment.formation_name}`
                : "Sélectionnez une formation"}
            </p>
          </div>

          {enrollments.length > 1 && (
            <Select
              value={activeEnrollmentId ?? ""}
              onValueChange={handleSwitchEnrollment}
              disabled={switching}
            >
              <SelectTrigger className="w-full sm:w-72">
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

        {/* Overall progress */}
        {modules.length > 0 && (
          <Card>
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">Progression globale</span>
                <span className="text-sm text-muted-foreground">
                  {modules.filter((m) => m.status === "completed").length}/{modules.length} modules
                </span>
              </div>
              <Progress
                value={
                  modules.length > 0
                    ? Math.round(
                        modules.reduce((acc, m) => acc + m.progress_percent, 0) / modules.length
                      )
                    : 0
                }
                className="h-2"
              />
            </CardContent>
          </Card>
        )}

        {/* Module list */}
        <div className="space-y-3">
          {modules.map((mod) => (
            <Card
              key={mod.id}
              className={`transition-all ${
                mod.status === "locked" ? "opacity-60" : "hover:shadow-md"
              }`}
            >
              <CardContent className="p-4">
                <div className="flex items-start gap-4">
                  <div className="mt-0.5">{statusIcon(mod.status)}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <h3 className="font-semibold text-sm">{mod.title}</h3>
                      {statusBadge(mod.status)}
                    </div>
                    {mod.description && (
                      <p className="text-xs text-muted-foreground mb-2 line-clamp-2">
                        {mod.description}
                      </p>
                    )}
                    {mod.status !== "locked" && (
                      <div className="flex items-center gap-3">
                        <Progress value={mod.progress_percent} className="h-1.5 flex-1" />
                        <span className="text-xs text-muted-foreground whitespace-nowrap">
                          {mod.progress_percent}%
                        </span>
                      </div>
                    )}
                  </div>
                  {mod.status !== "locked" && (
                    <div className="flex gap-2 shrink-0">
                      {mod.has_pdf && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-primary"
                          onClick={() => navigate(`/apprenant/modules/${mod.id}?tab=pdf`)}
                        >
                          <FileText className="w-4 h-4 mr-1" /> PDF
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => navigate(`/apprenant/modules/${mod.id}`)}
                      >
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
