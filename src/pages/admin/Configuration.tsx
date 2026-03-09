import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import {
  Settings, Shield, GraduationCap, Users, BookOpen,
  Clock, Bell, Database, ChevronRight, Save, RefreshCw
} from "lucide-react";

interface FormationConfig {
  type: string;
  label: string;
  enabled: boolean;
  modules: number;
  questions: number;
  submodules: number;
}

interface UserStats {
  role: string;
  count: number;
}

export default function AdminConfiguration() {
  const { role } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [formations, setFormations] = useState<FormationConfig[]>([]);
  const [userStats, setUserStats] = useState<UserStats[]>([]);
  const [totalQuestions, setTotalQuestions] = useState(0);
  const [totalModules, setTotalModules] = useState(0);
  const [totalFlashcards, setTotalFlashcards] = useState(0);
  const [totalSubmodules, setTotalSubmodules] = useState(0);

  useEffect(() => {
    if (role !== "super_admin") return;
    fetchData();
  }, [role]);

  const fetchData = async () => {
    setLoading(true);

    // Fetch counts per formation type
    const [
      { data: modules },
      { data: questions },
      { data: flashcards },
      { data: submodules },
      { data: roles },
    ] = await Promise.all([
      supabase.from("modules").select("id, module_type, is_published"),
      supabase.from("qcm_questions").select("id, exam_id"),
      supabase.from("flashcards").select("id, formation_type"),
      supabase.from("submodules").select("id, formation_type, module"),
      supabase.from("user_roles").select("role"),
    ]);

    const formationTypes = ["taxi", "vtc", "vmdtr"];
    const formationLabels: Record<string, string> = {
      taxi: "Taxi",
      vtc: "VTC",
      vmdtr: "VMDTR",
    };

    // Get exams per formation for question counts
    const { data: exams } = await supabase.from("qcm_exams").select("id, formation_type");
    const examFormationMap = new Map<string, string>();
    (exams ?? []).forEach(e => examFormationMap.set(e.id, e.formation_type));

    const formationConfigs: FormationConfig[] = formationTypes.map(ft => {
      const ftCourses = (courses ?? []).filter(c => c.formation_type === ft).length;
      const ftQuestions = (questions ?? []).filter(q => {
        const examFt = examFormationMap.get(q.exam_id);
        return examFt === ft;
      }).length;
      const ftModules = new Set((submodules ?? []).filter(s => s.formation_type === ft).map(s => s.module)).size;

      return {
        type: ft,
        label: formationLabels[ft],
        enabled: ftCourses > 0 || ftQuestions > 0,
        modules: ftModules,
        questions: ftQuestions,
        courses: ftCourses,
      };
    });

    setFormations(formationConfigs);
    setTotalQuestions((questions ?? []).length);
    setTotalCourses((courses ?? []).length);
    setTotalFlashcards((flashcards ?? []).length);
    setTotalSubmodules((submodules ?? []).length);

    // User stats
    const roleCounts: Record<string, number> = {};
    (roles ?? []).forEach(r => {
      const rr = r.role as string;
      roleCounts[rr] = (roleCounts[rr] ?? 0) + 1;
    });
    setUserStats(Object.entries(roleCounts).map(([role, count]) => ({ role, count })));

    setLoading(false);
  };

  if (role !== "super_admin") {
    return (
      <AppLayout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <Card className="max-w-md w-full">
            <CardContent className="pt-6 text-center space-y-3">
              <Shield className="w-12 h-12 text-destructive mx-auto" />
              <h2 className="text-lg font-bold">Accès restreint</h2>
              <p className="text-sm text-muted-foreground">
                Cette page est réservée au Super Administrateur.
              </p>
            </CardContent>
          </Card>
        </div>
      </AppLayout>
    );
  }

  if (loading) {
    return (
      <AppLayout>
        <div className="space-y-6">
          <div><Skeleton className="h-8 w-64" /><Skeleton className="h-4 w-48 mt-2" /></div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24" />)}
          </div>
          <Skeleton className="h-64" />
        </div>
      </AppLayout>
    );
  }

  const roleLabels: Record<string, string> = {
    super_admin: "Super Admin",
    admin: "Administrateur",
    formateur: "Formateur",
    apprenant: "Apprenant",
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Settings className="w-6 h-6" />
              Configuration système
            </h1>
            <p className="text-muted-foreground text-sm">
              Paramètres globaux et vue d'ensemble de la plateforme
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={fetchData}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Actualiser
          </Button>
        </div>

        {/* Platform overview */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <BookOpen className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{totalCourses}</p>
                  <p className="text-xs text-muted-foreground">Cours</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-accent/50 flex items-center justify-center">
                  <Database className="w-5 h-5 text-accent-foreground" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{totalQuestions}</p>
                  <p className="text-xs text-muted-foreground">Questions QCM</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-secondary/50 flex items-center justify-center">
                  <GraduationCap className="w-5 h-5 text-secondary-foreground" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{totalFlashcards}</p>
                  <p className="text-xs text-muted-foreground">Flashcards</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center">
                  <Users className="w-5 h-5 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-2xl font-bold">
                    {userStats.reduce((sum, s) => sum + s.count, 0)}
                  </p>
                  <p className="text-xs text-muted-foreground">Utilisateurs</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Users by role */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Shield className="w-4 h-4" />
              Répartition des utilisateurs
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {userStats.map(({ role, count }) => (
                <div key={role} className="p-3 bg-muted rounded-lg text-center">
                  <p className="text-xl font-bold">{count}</p>
                  <p className="text-xs text-muted-foreground">{roleLabels[role] ?? role}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Formations */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <GraduationCap className="w-4 h-4" />
              Formations configurées
            </CardTitle>
            <CardDescription>
              Vue d'ensemble du contenu par type de formation
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {formations.map((f) => (
              <div key={f.type} className="p-4 bg-muted rounded-lg">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <h3 className="font-semibold">{f.label}</h3>
                    <Badge variant={f.enabled ? "default" : "secondary"}>
                      {f.enabled ? "Actif" : "Vide"}
                    </Badge>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-4 text-sm">
                  <div>
                    <p className="text-muted-foreground text-xs">Cours</p>
                    <p className="font-medium">{f.courses}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground text-xs">Modules</p>
                    <p className="font-medium">{f.modules}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground text-xs">Questions</p>
                    <p className="font-medium">{f.questions}</p>
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Sous-modules overview */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Database className="w-4 h-4" />
              Sous-modules
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              <span className="font-bold text-foreground">{totalSubmodules}</span> sous-modules configurés au total.
            </p>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
