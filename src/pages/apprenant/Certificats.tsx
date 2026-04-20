import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Award, Download, CheckCircle, XCircle, BookOpen, Brain } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

interface CertificateRow {
  id: string;
  certificate_number: string;
  formation_name: string;
  issued_at: string;
  status: string;
  pdf_path: string | null;
}

interface EligibilityCheck {
  modules_total: number;
  modules_completed: number;
  modules_missing: { title: string; code: string }[];
  exam_passed: boolean;
  exam_best_score: number | null;
  exam_pass_score: number | null;
}

export default function ApprenantCertificats() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [certificates, setCertificates] = useState<CertificateRow[]>([]);
  const [eligibility, setEligibility] = useState<EligibilityCheck | null>(null);
  const [enrollmentId, setEnrollmentId] = useState<string | null>(null);
  const [issuing, setIssuing] = useState(false);

  useEffect(() => {
    if (!user) return;
    loadData();
  }, [user]);

  const loadData = async () => {
    if (!user) return;
    // Get active enrollment
    const { data: ctx } = await supabase.from("user_training_context").select("active_enrollment_id").eq("user_id", user.id).maybeSingle();
    let eid = ctx?.active_enrollment_id;
    if (!eid) {
      const { data: fb } = await supabase.from("enrollments").select("id").eq("user_id", user.id).eq("status", "active").order("created_at", { ascending: false }).limit(1).maybeSingle();
      eid = fb?.id;
    }
    setEnrollmentId(eid ?? null);

    // Fetch certificates
    const { data: certs } = await supabase.from("certificates").select("id, certificate_number, formation_id, issued_at, status, pdf_path, formations(name)").eq("user_id", user.id).order("issued_at", { ascending: false });

    setCertificates((certs ?? []).map((c) => ({
      id: c.id,
      certificate_number: c.certificate_number,
      formation_name: (c.formations as { name: string } | null)?.name ?? "",
      issued_at: c.issued_at,
      status: c.status,
      pdf_path: c.pdf_path,
    })));

    // Check eligibility for current enrollment
    if (eid) {
      const { data: enrollment } = await supabase.from("enrollments").select("formation_id, org_id").eq("id", eid).single();
      if (enrollment) {
        // Get required modules
        const { data: fms } = await supabase.from("formation_modules").select("module_id, is_required, modules(id, title, code)").eq("formation_id", enrollment.formation_id);
        const required = (fms ?? []).filter((fm: any) => fm.is_required);

        // Get module progress
        const { data: progress } = await supabase.from("module_progress").select("module_id, status").eq("enrollment_id", eid);
        const completedSet = new Set((progress ?? []).filter(p => p.status === "completed").map(p => p.module_id));

        const missing = required.filter((fm: any) => !completedSet.has(fm.module_id)).map((fm: any) => ({
          title: fm.modules?.title ?? "",
          code: fm.modules?.code ?? "",
        }));

        // Check exam
        const { data: examAttempts } = await supabase.from("exam_attempts").select("score, exam_id").eq("user_id", user.id).eq("status", "finished");
        
        // Get pass scores for the formation's exams
        const { data: formationExams } = await supabase.from("exams").select("id, pass_score").eq("formation_id", enrollment.formation_id);
        const passScoreMap = new Map((formationExams ?? []).map(e => [e.id, e.pass_score]));
        
        const examData = examAttempts ?? [];
        const passedExam = examData.some((a) => {
          const passScore = passScoreMap.get(a.exam_id) ?? 70;
          return (a.score ?? 0) >= passScore;
        });
        const bestScore = examData.length ? Math.max(...examData.map((a) => a.score ?? 0)) : null;
        const passScore = formationExams?.length ? (formationExams[0]?.pass_score ?? 70) : null;

        setEligibility({
          modules_total: required.length,
          modules_completed: required.length - missing.length,
          modules_missing: missing,
          exam_passed: passedExam,
          exam_best_score: bestScore,
          exam_pass_score: passScore,
        });
      }
    }
    setLoading(false);
  };

  const requestCertificate = async () => {
    if (!enrollmentId) return;
    setIssuing(true);
    try {
      const { data, error } = await supabase.rpc("check_and_issue_certificate", { p_enrollment_id: enrollmentId });
      if (error) { toast.error(error.message); return; }
      const result = data as any;
      if (result?.eligible === false) {
        toast.error(result.reason === "modules_incomplete" ? "Modules requis non terminés" : "Examen blanc non réussi");
      } else if (result?.issued || result?.already_issued) {
        toast.success(`Certificat ${result.certificate_number} délivré !`);
        loadData();
      }
    } finally {
      setIssuing(false);
    }
  };

  const downloadCert = async (pdfPath: string) => {
    const { data, error } = await supabase.storage.from("certificates-pdfs").createSignedUrl(pdfPath, 120);
    if (error) { toast.error("Erreur de téléchargement"); return; }
    window.open(data.signedUrl, "_blank");
  };

  if (loading) return <AppLayout><div className="space-y-4 pb-20 md:pb-0"><Skeleton className="h-8 w-48" /><Skeleton className="h-64" /></div></AppLayout>;

  const issuedCerts = certificates.filter(c => c.status === "issued");
  const allModulesDone = eligibility ? eligibility.modules_missing.length === 0 : false;
  const examPassed = eligibility?.exam_passed ?? false;
  const isEligible = allModulesDone && examPassed;

  return (
    <AppLayout>
      <div className="space-y-6 pb-20 md:pb-0 max-w-2xl mx-auto">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Award className="w-6 h-6 text-primary" /> Mes certificats</h1>
          <p className="text-muted-foreground text-sm">Vos attestations de formation</p>
        </div>

        {/* Issued certificates */}
        {issuedCerts.length > 0 && (
          <div className="space-y-3">
            {issuedCerts.map(cert => (
              <Card key={cert.id} className="border-primary/30">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                        <Award className="w-5 h-5 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium text-sm">{cert.formation_name}</p>
                        <p className="text-xs text-muted-foreground">N° {cert.certificate_number} • {new Date(cert.issued_at).toLocaleDateString("fr-FR")}</p>
                      </div>
                    </div>
                    {cert.pdf_path && (
                      <Button size="sm" variant="outline" onClick={() => downloadCert(cert.pdf_path!)}>
                        <Download className="w-4 h-4 mr-1" /> PDF
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Eligibility checklist */}
        {eligibility && !issuedCerts.some(c => c.formation_name) && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Conditions d'obtention</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Modules */}
              <div className="flex items-start gap-3">
                {allModulesDone ? (
                  <CheckCircle className="w-5 h-5 text-primary mt-0.5 shrink-0" />
                ) : (
                  <XCircle className="w-5 h-5 text-destructive mt-0.5 shrink-0" />
                )}
                <div>
                  <p className="text-sm font-medium flex items-center gap-2">
                    <BookOpen className="w-4 h-4" />
                    Modules requis ({eligibility.modules_completed}/{eligibility.modules_total})
                  </p>
                  {eligibility.modules_missing.length > 0 && (
                    <ul className="mt-1 space-y-0.5">
                      {eligibility.modules_missing.map((m, i) => (
                        <li key={i} className="text-xs text-muted-foreground">• {m.code} — {m.title}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Exam */}
              <div className="flex items-start gap-3">
                {examPassed ? (
                  <CheckCircle className="w-5 h-5 text-primary mt-0.5 shrink-0" />
                ) : (
                  <XCircle className="w-5 h-5 text-destructive mt-0.5 shrink-0" />
                )}
                <div>
                  <p className="text-sm font-medium flex items-center gap-2">
                    <Brain className="w-4 h-4" />
                    Examen blanc réussi
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {eligibility.exam_best_score !== null
                      ? `Meilleur score : ${eligibility.exam_best_score}% (minimum requis : ${eligibility.exam_pass_score}%)`
                      : "Aucune tentative"
                    }
                  </p>
                </div>
              </div>

              <Button
                className="w-full"
                disabled={!isEligible || issuing}
                onClick={requestCertificate}
              >
                {issuing ? "Vérification…" : isEligible ? "Obtenir mon certificat" : "Conditions non remplies"}
              </Button>
            </CardContent>
          </Card>
        )}

        {issuedCerts.length === 0 && !eligibility && (
          <Card>
            <CardContent className="pt-6 text-center">
              <Award className="w-10 h-10 mx-auto text-muted-foreground mb-2" />
              <p className="text-sm text-muted-foreground">Inscrivez-vous à une formation pour accéder aux certificats.</p>
            </CardContent>
          </Card>
        )}
      </div>
    </AppLayout>
  );
}
