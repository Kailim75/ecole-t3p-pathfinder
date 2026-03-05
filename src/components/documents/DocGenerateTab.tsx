import { useEffect, useState, useMemo, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { FileText, Users, User, Loader2, RefreshCw, RotateCcw } from "lucide-react";
import {
  createGenerationJob, autoFailStaleJobs, retryJob, type GenerationJob,
} from "@/lib/document-generation";
import MissingFieldsModal from "./MissingFieldsModal";
import JobStatusFilters from "./JobStatusFilters";

interface Template { id: string; key: string; title: string; category: string; }
interface Cohort { id: string; name: string; formation_type: string; }
interface Profile { user_id: string; first_name: string; last_name: string; formation_type: string | null; }

const jobStatusLabels: Record<string, string> = {
  queued: "En attente", processing: "En cours", generated: "Généré", failed: "Échec",
};
const jobStatusColors: Record<string, string> = {
  queued: "bg-warning/10 text-warning border-warning/20",
  processing: "bg-info/10 text-info border-info/20",
  generated: "bg-success/10 text-success border-success/20",
  failed: "bg-destructive/10 text-destructive border-destructive/20",
};

export default function DocGenerateTab() {
  const { user } = useAuth();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [jobs, setJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [orgId, setOrgId] = useState("");

  const [selectedTemplate, setSelectedTemplate] = useState("");
  const [mode, setMode] = useState<"individual" | "batch">("individual");
  const [selectedUser, setSelectedUser] = useState("");
  const [selectedCohort, setSelectedCohort] = useState("");
  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [sendAfter, setSendAfter] = useState(false);
  const [jobFilter, setJobFilter] = useState("all");

  // Missing fields
  const [missingOpen, setMissingOpen] = useState(false);
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const [pendingInput, setPendingInput] = useState<any>(null);

  const fetchAll = useCallback(async () => {
    const { data: ctx } = await supabase
      .from("user_org_context")
      .select("active_org_id")
      .eq("user_id", user?.id ?? "")
      .maybeSingle();
    const oid = (ctx as any)?.active_org_id ?? "";
    setOrgId(oid);

    const [{ data: t }, { data: c }, { data: p }, { data: j }] = await Promise.all([
      supabase.from("document_templates").select("id, key, title, category").eq("status", "published"),
      supabase.from("cohorts").select("id, name, formation_type"),
      supabase.from("profiles").select("user_id, first_name, last_name, formation_type"),
      supabase.from("document_generation_jobs").select("*").order("created_at", { ascending: false }).limit(50),
    ]);
    setTemplates((t as any[]) ?? []);
    setCohorts(c ?? []);
    setProfiles(p ?? []);
    setJobs((j as any[]) ?? []);
    setLoading(false);

    // Auto-fail stale
    if (oid) {
      const staleCount = await autoFailStaleJobs(oid);
      if (staleCount > 0) {
        toast({ title: `${staleCount} job(s) expirés marqués en échec` });
        // Refresh jobs
        const { data: j2 } = await supabase.from("document_generation_jobs").select("*").order("created_at", { ascending: false }).limit(50);
        setJobs((j2 as any[]) ?? []);
      }
    }
  }, [user]);

  useEffect(() => { if (user) fetchAll(); }, [user, fetchAll]);

  const jobCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    jobs.forEach(j => { counts[j.status] = (counts[j.status] ?? 0) + 1; });
    return counts;
  }, [jobs]);

  const filteredJobs = useMemo(() => {
    if (jobFilter === "all") return jobs;
    return jobs.filter(j => j.status === jobFilter);
  }, [jobs, jobFilter]);

  const failedCount = jobCounts["failed"] ?? 0;

  const handleGenerate = async () => {
    const template = templates.find(t => t.id === selectedTemplate);
    if (!template) { toast({ title: "Sélectionnez un template", variant: "destructive" }); return; }
    if (!orgId) { toast({ title: "Aucun centre actif", variant: "destructive" }); return; }

    setGenerating(true);
    setProgress(0);

    try {
      if (mode === "individual") {
        if (!selectedUser) { toast({ title: "Sélectionnez un apprenant", variant: "destructive" }); setGenerating(false); return; }
        const input = {
          templateId: template.id,
          orgId,
          userId: selectedUser,
          contextType: "apprenant" as const,
          contextIds: { user_id: selectedUser },
        };
        const result = await createGenerationJob(input);
        if (result.missingFields) {
          setMissingFields(result.missingFields);
          setPendingInput(input);
          setMissingOpen(true);
        } else if (result.error) {
          toast({ title: "Erreur", description: result.error, variant: "destructive" });
        } else {
          setProgress(100);
          toast({ title: "Document généré ✓" });
          if (sendAfter) await sendNotification(selectedUser, template.title);
        }
      } else {
        const { data: members } = await supabase.from("cohort_members").select("user_id").eq("cohort_id", selectedCohort).eq("role_in_cohort", "learner");
        const memberIds = (members ?? []).map(m => m.user_id);

        for (let i = 0; i < memberIds.length; i++) {
          try {
            await createGenerationJob({
              templateId: template.id,
              orgId,
              userId: memberIds[i],
              contextType: "apprenant",
              contextIds: { user_id: memberIds[i], cohort_id: selectedCohort },
              forceGenerate: true,
            });
          } catch (e) { console.error(e); }
          setProgress(Math.round(((i + 1) / memberIds.length) * 100));
        }
        toast({ title: `${memberIds.length} documents générés` });
      }
    } catch (e: any) {
      toast({ title: "Erreur", description: e.message, variant: "destructive" });
    } finally {
      setGenerating(false);
      fetchAll();
    }
  };

  const sendNotification = async (userId: string, templateTitle: string) => {
    await supabase.from("notifications").insert({
      user_id: userId,
      type: "document_ready",
      title: "Nouveau document disponible",
      message: `Votre document "${templateTitle}" est prêt.`,
      action_url: "/apprenant/documents",
      status: "unread",
      read: false,
    });
  };

  const handleRetryAll = async () => {
    const failedJobs = jobs.filter(j => j.status === "failed");
    for (const j of failedJobs) {
      await retryJob(j.id);
    }
    toast({ title: `${failedJobs.length} job(s) relancé(s)` });
    fetchAll();
  };

  const handleForceGenerate = async () => {
    if (!pendingInput) return;
    setGenerating(true);
    const result = await createGenerationJob({ ...pendingInput, forceGenerate: true });
    if (result.error) toast({ title: "Erreur", description: result.error, variant: "destructive" });
    else toast({ title: "Document généré (forcé) ✓" });
    setGenerating(false);
    fetchAll();
  };

  if (loading) return <div className="space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-16" />)}</div>;

  return (
    <div className="space-y-6">
      {/* Generation form */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Générer des documents</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <p className="text-sm font-medium mb-1.5">Template</p>
            <Select value={selectedTemplate} onValueChange={setSelectedTemplate}>
              <SelectTrigger><SelectValue placeholder="Choisir un template..." /></SelectTrigger>
              <SelectContent>
                {templates.map(t => <SelectItem key={t.id} value={t.id}>{t.title} ({t.key})</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="flex gap-2">
            <Button variant={mode === "individual" ? "default" : "outline"} size="sm" onClick={() => setMode("individual")}>
              <User className="w-4 h-4 mr-1" />Individuel
            </Button>
            <Button variant={mode === "batch" ? "default" : "outline"} size="sm" onClick={() => setMode("batch")}>
              <Users className="w-4 h-4 mr-1" />Par cohorte
            </Button>
          </div>

          {mode === "individual" ? (
            <div>
              <p className="text-sm font-medium mb-1.5">Apprenant</p>
              <Select value={selectedUser} onValueChange={setSelectedUser}>
                <SelectTrigger><SelectValue placeholder="Choisir..." /></SelectTrigger>
                <SelectContent>
                  {profiles.map(p => (
                    <SelectItem key={p.user_id} value={p.user_id}>
                      {p.first_name} {p.last_name} {p.formation_type ? `(${p.formation_type.toUpperCase()})` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : (
            <div>
              <p className="text-sm font-medium mb-1.5">Cohorte</p>
              <Select value={selectedCohort} onValueChange={setSelectedCohort}>
                <SelectTrigger><SelectValue placeholder="Choisir..." /></SelectTrigger>
                <SelectContent>
                  {cohorts.map(c => <SelectItem key={c.id} value={c.id}>{c.name} ({c.formation_type.toUpperCase()})</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="flex items-center gap-2">
            <input type="checkbox" id="send-after" checked={sendAfter} onChange={e => setSendAfter(e.target.checked)} className="rounded" />
            <label htmlFor="send-after" className="text-sm">Envoyer notification après génération</label>
          </div>

          {generating && (
            <div className="space-y-2">
              <Progress value={progress} className="h-2" />
              <p className="text-xs text-muted-foreground">{progress}% — Génération en cours...</p>
            </div>
          )}

          <Button onClick={handleGenerate} disabled={generating || !selectedTemplate}>
            {generating ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <FileText className="w-4 h-4 mr-1" />}
            Générer
          </Button>
        </CardContent>
      </Card>

      {/* Jobs history */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Historique des jobs</CardTitle>
            <div className="flex gap-2">
              {failedCount > 0 && (
                <Button size="sm" variant="outline" onClick={handleRetryAll}>
                  <RotateCcw className="w-4 h-4 mr-1" />Relancer les échecs ({failedCount})
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={fetchAll}><RefreshCw className="w-4 h-4" /></Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <JobStatusFilters value={jobFilter} onChange={setJobFilter} counts={jobCounts} />
          {filteredJobs.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">Aucun job</p>
          ) : (
            <div className="space-y-2 max-h-[400px] overflow-y-auto">
              {filteredJobs.map(j => (
                <div key={j.id} className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className={jobStatusColors[j.status] ?? ""}>
                        {jobStatusLabels[j.status] ?? j.status}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {new Date(j.created_at).toLocaleString("fr-FR")}
                      </span>
                    </div>
                    {j.error_message && <p className="text-xs text-destructive mt-1">{j.error_message}</p>}
                  </div>
                  {j.status === "failed" && (
                    <Button size="sm" variant="ghost" onClick={async () => { await retryJob(j.id); fetchAll(); }}>
                      <RotateCcw className="w-3.5 h-3.5" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <MissingFieldsModal
        open={missingOpen}
        onOpenChange={setMissingOpen}
        missingFields={missingFields}
        isAdmin={true}
        onForceGenerate={handleForceGenerate}
      />
    </div>
  );
}
