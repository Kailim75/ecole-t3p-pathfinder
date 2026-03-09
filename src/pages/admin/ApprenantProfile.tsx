import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  ArrowLeft, User, Mail, Phone, Calendar, GraduationCap, FileText,
  Activity, Clock, AlertTriangle, CheckCircle, XCircle, ShieldX,
  ShieldCheck, TrendingUp, FolderOpen, Award, ChevronRight, Sparkles
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

interface LearnerProfile {
  user_id: string;
  first_name: string;
  last_name: string;
  phone: string | null;
  formation_type: string | null;
  is_active: boolean;
  start_date: string | null;
  end_date: string | null;
  avatar_url: string | null;
  created_at: string;
}

interface Enrollment {
  id: string;
  status: string;
  created_at: string;
  formation_name: string;
  formation_code: string;
  formation_id: string;
}

interface ModuleProgress {
  module_id: string;
  module_name: string;
  progress_percent: number;
  status: string;
}

interface DocChecklistItem {
  id: string;
  doc_key: string;
  label: string;
  status: string;
  rejection_reason: string | null;
  submitted_at: string | null;
}

interface MemberInfo {
  access_status: string;
  suspended_until: string | null;
  suspended_reason: string | null;
}

export default function AdminApprenantProfile() {
  const { userId } = useParams<{ userId: string }>();
  const navigate = useNavigate();
  const { orgId } = useAuth();

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<LearnerProfile | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [memberInfo, setMemberInfo] = useState<MemberInfo | null>(null);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [moduleProgress, setModuleProgress] = useState<ModuleProgress[]>([]);
  const [docChecklist, setDocChecklist] = useState<DocChecklistItem[]>([]);
  const [cohortName, setCohortName] = useState<string | null>(null);

  useEffect(() => {
    if (!userId || !orgId) return;
    fetchLearnerData();
  }, [userId, orgId]);

  const fetchLearnerData = async () => {
    if (!userId || !orgId) return;
    setLoading(true);

    try {
      // Fetch profile, member info, and email in parallel
      const [profileRes, memberRes, emailRes] = await Promise.all([
        supabase.from("profiles").select("*").eq("user_id", userId).single(),
        supabase.from("organization_members")
          .select("access_status, suspended_until, suspended_reason")
          .eq("user_id", userId).eq("org_id", orgId).single(),
        supabase.rpc("get_user_email", { p_user_id: userId }),
      ]);

      if (profileRes.data) setProfile(profileRes.data);
      if (memberRes.data) setMemberInfo(memberRes.data);
      setEmail((emailRes.data as string) ?? null);

      // Fetch enrollments
      const { data: enrollData } = await supabase
        .from("enrollments")
        .select("id, status, created_at, formation_id, formations(name, code)")
        .eq("user_id", userId)
        .eq("org_id", orgId)
        .order("created_at", { ascending: false });

      const enrollments: Enrollment[] = (enrollData ?? []).map((e: any) => ({
        id: e.id,
        status: e.status,
        created_at: e.created_at,
        formation_name: e.formations?.name ?? "",
        formation_code: e.formations?.code ?? "",
        formation_id: e.formation_id,
      }));
      setEnrollments(enrollments);

      // Get active enrollment for progress
      const activeEnrollment = enrollments.find(e => e.status === "active");
      if (activeEnrollment) {
        // Fetch module progress
        const { data: modProgress } = await supabase
          .from("module_progress")
          .select("module_id, progress_percent, status, modules(title)")
          .eq("enrollment_id", activeEnrollment.id)
          .order("progress_percent", { ascending: false });

        setModuleProgress((modProgress ?? []).map((mp: any) => ({
          module_id: mp.module_id,
          module_name: mp.modules?.title ?? "Module",
          progress_percent: mp.progress_percent ?? 0,
          status: mp.status,
        })));

        // Fetch doc checklist
        const { data: checklistData } = await supabase
          .from("learner_doc_checklist")
          .select("id, status, rejection_reason, submitted_at, requirement_id, formation_doc_requirements(doc_key, label)")
          .eq("enrollment_id", activeEnrollment.id);

        setDocChecklist((checklistData ?? []).map((d: any) => ({
          id: d.id,
          doc_key: d.formation_doc_requirements?.doc_key ?? "",
          label: d.formation_doc_requirements?.label ?? "",
          status: d.status,
          rejection_reason: d.rejection_reason,
          submitted_at: d.submitted_at,
        })));
      }

      // Fetch cohort
      const { data: cohortMember } = await supabase
        .from("cohort_members")
        .select("cohort_id, cohorts(name)")
        .eq("user_id", userId)
        .eq("role_in_cohort", "learner")
        .limit(1)
        .maybeSingle();

      if (cohortMember?.cohorts) {
        setCohortName((cohortMember.cohorts as any).name);
      }

    } catch (error) {
      console.error("Error fetching learner data:", error);
    }

    setLoading(false);
  };

  // Calculate KPIs
  const globalProgress = moduleProgress.length > 0
    ? Math.round(moduleProgress.reduce((sum, m) => sum + m.progress_percent, 0) / moduleProgress.length)
    : 0;

  const validatedDocs = docChecklist.filter(d => d.status === "validated").length;
  const rejectedDocs = docChecklist.filter(d => d.status === "rejected").length;
  const pendingDocs = docChecklist.filter(d => d.status === "pending" || d.status === "submitted").length;

  const hasBlockingIssues = memberInfo?.access_status === "suspended" || rejectedDocs > 0;

  if (loading) {
    return (
      <AppLayout>
        <div className="space-y-6">
          <div className="flex items-center gap-4">
            <Skeleton className="h-10 w-10 rounded-xl" />
            <div>
              <Skeleton className="h-8 w-56" />
              <Skeleton className="h-4 w-40 mt-2" />
            </div>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
          </div>
          <Skeleton className="h-96 rounded-xl" />
        </div>
      </AppLayout>
    );
  }

  if (!profile) {
    return (
      <AppLayout>
        <div className="flex flex-col items-center justify-center py-20">
          <User className="w-12 h-12 text-muted-foreground mb-4" />
          <p className="text-lg font-medium">Apprenant non trouvé</p>
          <Button variant="outline" onClick={() => navigate("/admin/utilisateurs")} className="mt-4">
            Retour à la liste
          </Button>
        </div>
      </AppLayout>
    );
  }

  const fullName = `${profile.first_name} ${profile.last_name}`.trim() || "Sans nom";
  const initials = fullName.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase();

  const statusBadge = memberInfo?.access_status === "suspended" ? (
    <Badge variant="destructive" className="gap-1">
      <ShieldX className="w-3 h-3" />Suspendu
    </Badge>
  ) : !profile.is_active ? (
    <Badge variant="outline" className="text-destructive border-destructive">Expiré</Badge>
  ) : (
    <Badge variant="success" className="gap-1">
      <ShieldCheck className="w-3 h-3" />Actif
    </Badge>
  );

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Premium Header Hero */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-card via-card to-muted/20 border shadow-lg p-6">
          <div className="absolute top-0 right-0 w-40 h-40 bg-primary/5 rounded-full -mr-20 -mt-20" />
          <div className="absolute bottom-0 left-0 w-32 h-32 bg-secondary/5 rounded-full -ml-16 -mb-16" />
          
          <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              <Button
                variant="ghost"
                size="icon"
                className="shrink-0 h-10 w-10"
                onClick={() => navigate("/admin/utilisateurs")}
              >
                <ArrowLeft className="w-5 h-5" />
              </Button>

              <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center border border-primary/10 shrink-0">
                {profile.avatar_url ? (
                  <img src={profile.avatar_url} alt="" className="w-20 h-20 rounded-2xl object-cover" />
                ) : (
                  <span className="text-2xl font-bold text-primary">{initials}</span>
                )}
              </div>

              <div>
                <div className="flex items-center gap-3 flex-wrap">
                  <h1 className="text-2xl font-bold tracking-tight">{fullName}</h1>
                  {statusBadge}
                  {hasBlockingIssues && (
                    <Badge variant="warning" className="gap-1">
                      <AlertTriangle className="w-3 h-3" />Blocage
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground flex-wrap">
                  {profile.formation_type && (
                    <span className="flex items-center gap-1">
                      <GraduationCap className="w-4 h-4" />
                      {profile.formation_type.toUpperCase()}
                    </span>
                  )}
                  {cohortName && (
                    <span className="flex items-center gap-1">
                      <Award className="w-4 h-4" />
                      {cohortName}
                    </span>
                  )}
                  {profile.start_date && profile.end_date && (
                    <span className="flex items-center gap-1">
                      <Calendar className="w-4 h-4" />
                      {profile.start_date} → {profile.end_date}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap lg:justify-end">
              <Button variant="outline" size="sm" onClick={() => navigate("/admin/documents")}>
                <FileText className="w-4 h-4 mr-2" />Documents
              </Button>
              <Button variant="outline" size="sm" onClick={() => navigate("/admin/sessions")}>
                <Calendar className="w-4 h-4 mr-2" />Sessions
              </Button>
            </div>
          </div>
        </div>

        {/* Alerts - Blocking Issues */}
        {memberInfo?.access_status === "suspended" && (
          <Alert variant="destructive">
            <ShieldX className="h-4 w-4" />
            <AlertDescription>
              <strong>Compte suspendu</strong>
              {memberInfo.suspended_reason && ` — ${memberInfo.suspended_reason}`}
              {memberInfo.suspended_until && (
                <span className="ml-2">
                  Jusqu'au {format(new Date(memberInfo.suspended_until), "d MMMM yyyy", { locale: fr })}
                </span>
              )}
            </AlertDescription>
          </Alert>
        )}

        {rejectedDocs > 0 && (
          <Alert className="border-warning/50 bg-warning/5">
            <AlertTriangle className="h-4 w-4 text-warning" />
            <AlertDescription>
              <strong className="text-warning">{rejectedDocs} document(s) rejeté(s)</strong> — L'apprenant doit re-soumettre les pièces concernées.
            </AlertDescription>
          </Alert>
        )}

        {/* KPI Cards Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="relative overflow-hidden border-0 shadow-md bg-gradient-to-br from-card to-card/80">
            <div className="absolute top-0 right-0 w-16 h-16 bg-primary/5 rounded-full -mr-8 -mt-8" />
            <CardContent className="pt-5 pb-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Progression</p>
                  <p className="text-3xl font-bold mt-1">{globalProgress}%</p>
                  <Progress value={globalProgress} className="h-1.5 w-20 mt-2" />
                </div>
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                  <TrendingUp className="w-5 h-5 text-primary" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="relative overflow-hidden border-0 shadow-md bg-gradient-to-br from-card to-card/80">
            <div className="absolute top-0 right-0 w-16 h-16 bg-success/5 rounded-full -mr-8 -mt-8" />
            <CardContent className="pt-5 pb-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Docs validés</p>
                  <p className="text-3xl font-bold mt-1">{validatedDocs}</p>
                  <p className="text-xs text-muted-foreground mt-1">sur {docChecklist.length}</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-success/10 flex items-center justify-center">
                  <CheckCircle className="w-5 h-5 text-success" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="relative overflow-hidden border-0 shadow-md bg-gradient-to-br from-card to-card/80">
            <div className="absolute top-0 right-0 w-16 h-16 bg-destructive/5 rounded-full -mr-8 -mt-8" />
            <CardContent className="pt-5 pb-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Docs rejetés</p>
                  <p className="text-3xl font-bold mt-1">{rejectedDocs}</p>
                  <p className="text-xs text-muted-foreground mt-1">{pendingDocs} en attente</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-destructive/10 flex items-center justify-center">
                  <XCircle className="w-5 h-5 text-destructive" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="relative overflow-hidden border-0 shadow-md bg-gradient-to-br from-card to-card/80">
            <div className="absolute top-0 right-0 w-16 h-16 bg-secondary/5 rounded-full -mr-8 -mt-8" />
            <CardContent className="pt-5 pb-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Dernière activité</p>
                  <p className="text-lg font-bold mt-1">
                    {profile.created_at
                      ? format(new Date(profile.created_at), "d MMM yyyy", { locale: fr })
                      : "—"}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">Inscription</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-secondary/10 flex items-center justify-center">
                  <Clock className="w-5 h-5 text-secondary" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs Content */}
        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="bg-muted/50 p-1 h-auto">
            <TabsTrigger value="overview" className="data-[state=active]:bg-background data-[state=active]:shadow-sm px-4 py-2">
              <User className="w-4 h-4 mr-2" />Vue d'ensemble
            </TabsTrigger>
            <TabsTrigger value="progression" className="data-[state=active]:bg-background data-[state=active]:shadow-sm px-4 py-2">
              <TrendingUp className="w-4 h-4 mr-2" />Progression
              {moduleProgress.length > 0 && (
                <Badge variant="secondary" className="ml-2 text-xs">{moduleProgress.length}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="documents" className="data-[state=active]:bg-background data-[state=active]:shadow-sm px-4 py-2">
              <FolderOpen className="w-4 h-4 mr-2" />Documents
              {docChecklist.length > 0 && (
                <Badge variant="secondary" className="ml-2 text-xs">{docChecklist.length}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="activity" className="data-[state=active]:bg-background data-[state=active]:shadow-sm px-4 py-2">
              <Activity className="w-4 h-4 mr-2" />Activité
            </TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            <div className="grid lg:grid-cols-2 gap-6">
              {/* Contact Info */}
              <Card className="border-0 shadow-md">
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                      <User className="w-4 h-4 text-primary" />
                    </div>
                    <CardTitle className="text-base font-semibold">Informations personnelles</CardTitle>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-xl">
                    <Mail className="w-4 h-4 text-muted-foreground" />
                    <div>
                      <p className="text-xs text-muted-foreground">Email</p>
                      <p className="text-sm font-medium">{email ?? "—"}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-xl">
                    <Phone className="w-4 h-4 text-muted-foreground" />
                    <div>
                      <p className="text-xs text-muted-foreground">Téléphone</p>
                      <p className="text-sm font-medium">{profile.phone ?? "—"}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-xl">
                    <GraduationCap className="w-4 h-4 text-muted-foreground" />
                    <div>
                      <p className="text-xs text-muted-foreground">Formation</p>
                      <p className="text-sm font-medium">
                        {profile.formation_type?.toUpperCase() ?? "—"}
                        {cohortName && ` · ${cohortName}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-xl">
                    <Calendar className="w-4 h-4 text-muted-foreground" />
                    <div>
                      <p className="text-xs text-muted-foreground">Période de formation</p>
                      <p className="text-sm font-medium">
                        {profile.start_date && profile.end_date
                          ? `${profile.start_date} → ${profile.end_date}`
                          : "Non définie"}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Enrollments */}
              <Card className="border-0 shadow-md">
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-success/10 flex items-center justify-center">
                      <GraduationCap className="w-4 h-4 text-success" />
                    </div>
                    <CardTitle className="text-base font-semibold">Inscriptions</CardTitle>
                  </div>
                </CardHeader>
                <CardContent>
                  {enrollments.length === 0 ? (
                    <div className="text-center py-8">
                      <div className="w-12 h-12 rounded-full bg-muted/50 flex items-center justify-center mx-auto mb-3">
                        <GraduationCap className="w-6 h-6 text-muted-foreground/50" />
                      </div>
                      <p className="text-sm text-muted-foreground">Aucune inscription</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {enrollments.map((e) => (
                        <div
                          key={e.id}
                          className="flex items-center justify-between p-3 bg-muted/30 rounded-xl hover:bg-muted/50 transition-colors"
                        >
                          <div>
                            <p className="font-medium text-sm">{e.formation_name}</p>
                            <p className="text-xs text-muted-foreground">
                              {e.formation_code} · Inscrit le {format(new Date(e.created_at), "d MMM yyyy", { locale: fr })}
                            </p>
                          </div>
                          <Badge variant={e.status === "active" ? "success" : "secondary"}>
                            {e.status === "active" ? "Actif" : e.status}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Progression Tab */}
          <TabsContent value="progression" className="space-y-6">
            <Card className="border-0 shadow-md">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                      <TrendingUp className="w-4 h-4 text-primary" />
                    </div>
                    <CardTitle className="text-base font-semibold">Progression par module</CardTitle>
                  </div>
                  <Badge variant="outline" className="text-xs">
                    {globalProgress}% global
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                {moduleProgress.length === 0 ? (
                  <div className="text-center py-12">
                    <div className="w-14 h-14 rounded-2xl bg-muted/50 flex items-center justify-center mx-auto mb-4">
                      <TrendingUp className="w-7 h-7 text-muted-foreground/50" />
                    </div>
                    <p className="font-medium text-muted-foreground">Aucune progression enregistrée</p>
                    <p className="text-sm text-muted-foreground/70 mt-1">L'apprenant n'a pas encore commencé sa formation</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {moduleProgress.map((mp) => (
                      <div key={mp.module_id} className="p-4 bg-muted/30 rounded-xl">
                        <div className="flex items-center justify-between mb-2">
                          <p className="font-medium text-sm">{mp.module_name}</p>
                          <span className="text-sm font-bold text-primary">{mp.progress_percent}%</span>
                        </div>
                        <Progress value={mp.progress_percent} className="h-2" />
                        <div className="flex items-center justify-between mt-2">
                          <Badge variant={mp.status === "completed" ? "success" : "secondary"} className="text-xs">
                            {mp.status === "completed" ? "Terminé" : mp.status === "in_progress" ? "En cours" : "Non commencé"}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Documents Tab */}
          <TabsContent value="documents" className="space-y-6">
            <Card className="border-0 shadow-md">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-warning/10 flex items-center justify-center">
                      <FolderOpen className="w-4 h-4 text-warning" />
                    </div>
                    <CardTitle className="text-base font-semibold">Checklist documentaire</CardTitle>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="success" className="text-xs">{validatedDocs} validé(s)</Badge>
                    {rejectedDocs > 0 && <Badge variant="destructive" className="text-xs">{rejectedDocs} rejeté(s)</Badge>}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {docChecklist.length === 0 ? (
                  <div className="text-center py-12">
                    <div className="w-14 h-14 rounded-2xl bg-muted/50 flex items-center justify-center mx-auto mb-4">
                      <FileText className="w-7 h-7 text-muted-foreground/50" />
                    </div>
                    <p className="font-medium text-muted-foreground">Aucun document requis</p>
                    <p className="text-sm text-muted-foreground/70 mt-1">La formation n'a pas de pièces obligatoires</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {docChecklist.map((doc) => (
                      <div
                        key={doc.id}
                        className={`flex items-center justify-between p-4 rounded-xl border-l-4 ${
                          doc.status === "validated"
                            ? "border-l-success bg-success/5"
                            : doc.status === "rejected"
                            ? "border-l-destructive bg-destructive/5"
                            : doc.status === "submitted"
                            ? "border-l-warning bg-warning/5"
                            : "border-l-muted bg-muted/30"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                            doc.status === "validated" ? "bg-success/10" :
                            doc.status === "rejected" ? "bg-destructive/10" :
                            doc.status === "submitted" ? "bg-warning/10" : "bg-muted"
                          }`}>
                            {doc.status === "validated" ? (
                              <CheckCircle className="w-4 h-4 text-success" />
                            ) : doc.status === "rejected" ? (
                              <XCircle className="w-4 h-4 text-destructive" />
                            ) : doc.status === "submitted" ? (
                              <Clock className="w-4 h-4 text-warning" />
                            ) : (
                              <FileText className="w-4 h-4 text-muted-foreground" />
                            )}
                          </div>
                          <div>
                            <p className="font-medium text-sm">{doc.label}</p>
                            {doc.rejection_reason && (
                              <p className="text-xs text-destructive mt-0.5">{doc.rejection_reason}</p>
                            )}
                            {doc.submitted_at && (
                              <p className="text-xs text-muted-foreground mt-0.5">
                                Soumis le {format(new Date(doc.submitted_at), "d MMM yyyy", { locale: fr })}
                              </p>
                            )}
                          </div>
                        </div>
                        <Badge
                          variant={
                            doc.status === "validated" ? "success" :
                            doc.status === "rejected" ? "destructive" :
                            doc.status === "submitted" ? "warning" : "secondary"
                          }
                        >
                          {doc.status === "validated" ? "Validé" :
                           doc.status === "rejected" ? "Rejeté" :
                           doc.status === "submitted" ? "En attente" : "Manquant"}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Activity Tab */}
          <TabsContent value="activity" className="space-y-6">
            <Card className="border-0 shadow-md">
              <CardHeader className="pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-secondary/10 flex items-center justify-center">
                    <Activity className="w-4 h-4 text-secondary" />
                  </div>
                  <CardTitle className="text-base font-semibold">Historique & Activité</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center gap-4 p-4 bg-muted/30 rounded-xl">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <User className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium text-sm">Compte créé</p>
                      <p className="text-xs text-muted-foreground">
                        {format(new Date(profile.created_at), "d MMMM yyyy 'à' HH:mm", { locale: fr })}
                      </p>
                    </div>
                  </div>
                  
                  {enrollments.map((e) => (
                    <div key={e.id} className="flex items-center gap-4 p-4 bg-muted/30 rounded-xl">
                      <div className="w-10 h-10 rounded-full bg-success/10 flex items-center justify-center">
                        <GraduationCap className="w-5 h-5 text-success" />
                      </div>
                      <div>
                        <p className="font-medium text-sm">Inscription à {e.formation_name}</p>
                        <p className="text-xs text-muted-foreground">
                          {format(new Date(e.created_at), "d MMMM yyyy 'à' HH:mm", { locale: fr })}
                        </p>
                      </div>
                    </div>
                  ))}

                  {memberInfo?.access_status === "suspended" && memberInfo.suspended_until && (
                    <div className="flex items-center gap-4 p-4 bg-destructive/5 rounded-xl border border-destructive/10">
                      <div className="w-10 h-10 rounded-full bg-destructive/10 flex items-center justify-center">
                        <ShieldX className="w-5 h-5 text-destructive" />
                      </div>
                      <div>
                        <p className="font-medium text-sm text-destructive">Suspension active</p>
                        <p className="text-xs text-muted-foreground">
                          Jusqu'au {format(new Date(memberInfo.suspended_until), "d MMMM yyyy", { locale: fr })}
                          {memberInfo.suspended_reason && ` — ${memberInfo.suspended_reason}`}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
