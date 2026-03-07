import { useEffect, useState, useCallback } from "react";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import {
  RefreshCw, CheckCircle2, AlertTriangle, XCircle, Sprout, Users, FileText,
  HelpCircle, Award, ShieldCheck, HardDrive, ExternalLink, Loader2,
} from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

type Status = "ok" | "warning" | "ko";

interface HealthData {
  seed: { formations: number; modules: number; mappings: number; ok: boolean };
  enrollments: { active: number; missing: number; ok: boolean };
  pdf: { modules_with_pdf: number; modules_missing_pdf: { id: string; code: string; title: string }[]; ok: boolean };
  qcm: { modules_with_quiz: number; modules_missing_quiz: { id: string; code: string; title: string }[]; ok: boolean };
  exams: {
    by_formation: {
      formation_id: string; formation_code: string; formation_name: string;
      has_exam: boolean; question_count: number; available_questions: number;
    }[];
    ok: boolean;
  };
  certificates: { issued: number; eligible_without_cert: number; ok: boolean };
  strict_mode: { enabled: boolean };
}

function statusIcon(ok: boolean, warning?: boolean) {
  if (ok) return <CheckCircle2 className="w-5 h-5 text-emerald-500" />;
  if (warning) return <AlertTriangle className="w-5 h-5 text-amber-500" />;
  return <XCircle className="w-5 h-5 text-destructive" />;
}

function statusBadge(ok: boolean, warning?: boolean): Status {
  if (ok) return "ok";
  if (warning) return "warning";
  return "ko";
}

function StatusBadgeUI({ status }: { status: Status }) {
  const map = {
    ok: { label: "OK", cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200" },
    warning: { label: "Attention", cls: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200" },
    ko: { label: "KO", cls: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200" },
  };
  const m = map[status];
  return <Badge className={cn("text-xs font-semibold", m.cls)}>{m.label}</Badge>;
}

export default function EtatPlateforme() {
  const [health, setHealth] = useState<HealthData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [examModal, setExamModal] = useState(false);
  const [examParams, setExamParams] = useState({ question_count: 40, duration_min: 60, pass_score: 70, max_attempts: 3 });

  const fetchHealth = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase.rpc("get_platform_health" as any);
      if (err) throw err;
      setHealth(data as unknown as HealthData);
    } catch (e: any) {
      setError(e.message || "Erreur lors du chargement");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchHealth(); }, [fetchHealth]);

  const runAction = async (name: string, rpcName: string, params?: any) => {
    setActionLoading(name);
    try {
      const { data, error: err } = await supabase.rpc(rpcName as any, params);
      if (err) throw err;
      toast({ title: "Action terminée", description: JSON.stringify(data) });
      fetchHealth();
    } catch (e: any) {
      toast({ title: "Erreur", description: e.message, variant: "destructive" });
    } finally {
      setActionLoading(null);
    }
  };

  const handleToggleStrict = async (enabled: boolean) => {
    setActionLoading("strict");
    try {
      const { error: err } = await supabase.rpc("toggle_strict_mode" as any, { p_enabled: enabled });
      if (err) throw err;
      toast({ title: enabled ? "Mode strict activé" : "Mode strict désactivé" });
      fetchHealth();
    } catch (e: any) {
      toast({ title: "Erreur", description: e.message, variant: "destructive" });
    } finally {
      setActionLoading(null);
    }
  };

  const handleGenerateExams = () => {
    setExamModal(false);
    runAction("exams", "fix_generate_missing_exams", {
      p_question_count: examParams.question_count,
      p_duration_min: examParams.duration_min,
      p_pass_score: examParams.pass_score,
      p_max_attempts: examParams.max_attempts,
    });
  };

  if (loading && !health) {
    return (
      <AppLayout>
        <div className="p-6 space-y-4 max-w-5xl mx-auto">
          <Skeleton className="h-8 w-64" />
          {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-32 w-full" />)}
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="p-6 max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">État de la plateforme</h1>
            <p className="text-sm text-muted-foreground">Vérifiez que votre centre est correctement configuré</p>
          </div>
          <Button onClick={fetchHealth} disabled={loading} variant="outline" size="sm">
            <RefreshCw className={cn("w-4 h-4 mr-2", loading && "animate-spin")} />
            Tout vérifier
          </Button>
        </div>

        {error && (
          <Card className="border-destructive">
            <CardContent className="py-4 text-sm text-destructive">{error}</CardContent>
          </Card>
        )}

        {health && (
          <div className="grid gap-4">
            {/* SEED */}
            <HealthCard
              icon={<Sprout className="w-5 h-5" />}
              title="Initialisation (Seed)"
              status={statusBadge(health.seed.ok)}
              detail={`${health.seed.formations} formation(s), ${health.seed.modules} module(s), ${health.seed.mappings} association(s)`}
            >
              {!health.seed.ok && (
                <Button size="sm" onClick={() => runAction("seed", "fix_run_seed")} disabled={actionLoading === "seed"}>
                  {actionLoading === "seed" && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}
                  Exécuter le seed T3P
                </Button>
              )}
            </HealthCard>

            {/* ENROLLMENTS */}
            <HealthCard
              icon={<Users className="w-5 h-5" />}
              title="Inscriptions & parcours"
              status={statusBadge(health.enrollments.ok, health.enrollments.missing > 0 && health.enrollments.missing <= 3)}
              detail={`${health.enrollments.active} inscription(s) active(s), ${health.enrollments.missing} apprenant(s) sans inscription`}
            >
              {health.enrollments.missing > 0 && (
                <Button size="sm" variant="outline" asChild>
                  <Link to="/admin/utilisateurs">
                    <ExternalLink className="w-4 h-4 mr-1" /> Voir utilisateurs
                  </Link>
                </Button>
              )}
            </HealthCard>

            {/* PDF */}
            <HealthCard
              icon={<FileText className="w-5 h-5" />}
              title="Contenus PDF"
              status={statusBadge(health.pdf.ok, health.pdf.modules_missing_pdf.length > 0 && health.pdf.modules_missing_pdf.length <= 3)}
              detail={`${health.pdf.modules_with_pdf} module(s) avec PDF`}
            >
              {health.pdf.modules_missing_pdf.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground">
                    Modules sans PDF : {health.pdf.modules_missing_pdf.map(m => m.code).join(", ")}
                  </p>
                  <Button size="sm" variant="outline" asChild>
                    <Link to="/admin/import"><ExternalLink className="w-4 h-4 mr-1" /> Import IA (PDF)</Link>
                  </Button>
                </div>
              )}
            </HealthCard>

            {/* QCM */}
            <HealthCard
              icon={<HelpCircle className="w-5 h-5" />}
              title="QCM"
              status={statusBadge(health.qcm.ok, health.qcm.modules_missing_quiz.length > 0 && health.qcm.modules_missing_quiz.length <= 3)}
              detail={`${health.qcm.modules_with_quiz} module(s) avec quiz publié`}
            >
              {health.qcm.modules_missing_quiz.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground">
                    Modules sans QCM : {health.qcm.modules_missing_quiz.map(m => m.code).join(", ")}
                  </p>
                  <Button size="sm" variant="outline" asChild>
                    <Link to="/admin/import"><ExternalLink className="w-4 h-4 mr-1" /> Import IA (QCM)</Link>
                  </Button>
                </div>
              )}
            </HealthCard>

            {/* EXAMS */}
            <HealthCard
              icon={<Award className="w-5 h-5" />}
              title="Examens blancs"
              status={statusBadge(health.exams.ok)}
              detail={`${health.exams.by_formation.filter(f => f.has_exam).length}/${health.exams.by_formation.length} formation(s) avec examen publié`}
            >
              {health.exams.by_formation.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs space-y-1">
                    {health.exams.by_formation.map(f => (
                      <div key={f.formation_id} className="flex items-center gap-2">
                        {statusIcon(f.has_exam)}
                        <span className="font-medium">{f.formation_code}</span>
                        <span className="text-muted-foreground">
                          — {f.question_count} Q liées, {f.available_questions} Q dispo
                          {!f.has_exam && f.available_questions < 40 && " ⚠️ banque insuffisante"}
                        </span>
                      </div>
                    ))}
                  </div>
                  {!health.exams.ok && (
                    <Button size="sm" onClick={() => setExamModal(true)} disabled={!!actionLoading}>
                      {actionLoading === "exams" && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}
                      Générer examens manquants
                    </Button>
                  )}
                </div>
              )}
            </HealthCard>

            {/* CERTIFICATES */}
            <HealthCard
              icon={<Award className="w-5 h-5" />}
              title="Certificats"
              status={statusBadge(health.certificates.ok, health.certificates.eligible_without_cert > 0 && health.certificates.eligible_without_cert <= 2)}
              detail={`${health.certificates.issued} délivré(s), ${health.certificates.eligible_without_cert} éligible(s) sans certificat`}
            >
              {health.certificates.eligible_without_cert > 0 && (
                <Button size="sm" onClick={() => runAction("certs", "fix_issue_missing_certificates")} disabled={actionLoading === "certs"}>
                  {actionLoading === "certs" && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}
                  Rattraper certificats manquants
                </Button>
              )}
            </HealthCard>

            {/* STRICT MODE */}
            <HealthCard
              icon={<ShieldCheck className="w-5 h-5" />}
              title="Mode strict"
              status={health.strict_mode.enabled ? "ok" : "warning"}
              detail={health.strict_mode.enabled ? "Activé — les apprenants doivent suivre l'ordre des modules" : "Désactivé — parcours libre"}
            >
              <div className="flex items-center gap-3">
                <Switch
                  checked={health.strict_mode.enabled}
                  onCheckedChange={handleToggleStrict}
                  disabled={actionLoading === "strict"}
                />
                <span className="text-sm">{health.strict_mode.enabled ? "ON" : "OFF"}</span>
              </div>
            </HealthCard>

            {/* STORAGE (sanity) */}
            <StorageHealthCard />
          </div>
        )}
      </div>

      {/* Exam generation modal */}
      <Dialog open={examModal} onOpenChange={setExamModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Générer les examens blancs manquants</DialogTitle>
            <DialogDescription>Configurez les paramètres des examens à créer automatiquement.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            {([
              ["question_count", "Nombre de questions", 40],
              ["duration_min", "Durée (min)", 60],
              ["pass_score", "Score de passage (%)", 70],
              ["max_attempts", "Tentatives max", 3],
            ] as const).map(([key, label, def]) => (
              <div key={key} className="flex items-center gap-3">
                <Label className="w-44 text-sm">{label}</Label>
                <Input
                  type="number"
                  className="w-24"
                  value={(examParams as any)[key]}
                  onChange={e => setExamParams(p => ({ ...p, [key]: parseInt(e.target.value) || def }))}
                />
              </div>
            ))}
          </div>
          <DialogFooter>
            <DialogClose asChild><Button variant="outline">Annuler</Button></DialogClose>
            <Button onClick={handleGenerateExams}>Générer</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}

function HealthCard({ icon, title, status, detail, children }: {
  icon: React.ReactNode; title: string; status: Status; detail: string; children?: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {icon}
            <CardTitle className="text-base">{title}</CardTitle>
          </div>
          <StatusBadgeUI status={status} />
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">{detail}</p>
        {children}
      </CardContent>
    </Card>
  );
}

function StorageHealthCard() {
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const [detail, setDetail] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const { data, error } = await supabase.storage.from("course-pdfs").list("", { limit: 1 });
        if (error) { setStatus("error"); setDetail(error.message); return; }
        setStatus("ok");
        setDetail("Bucket course-pdfs accessible");
      } catch (e: any) {
        setStatus("error");
        setDetail(e.message);
      }
    })();
  }, []);

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <HardDrive className="w-5 h-5" />
            <CardTitle className="text-base">Storage (santé)</CardTitle>
          </div>
          <StatusBadgeUI status={status === "loading" ? "warning" : status === "ok" ? "ok" : "ko"} />
        </div>
      </CardHeader>
      <CardContent>
        {status === "loading" ? (
          <Skeleton className="h-4 w-48" />
        ) : (
          <p className="text-sm text-muted-foreground">{detail}</p>
        )}
      </CardContent>
    </Card>
  );
}
