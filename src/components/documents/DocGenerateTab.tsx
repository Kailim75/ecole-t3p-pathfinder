import { useEffect, useState, useMemo, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { FileText, Users, User, Loader2, RefreshCw, RotateCcw, Wand2, Clock, Inbox } from "lucide-react";
import {
  createGenerationJob, autoFailStaleJobs, retryJob,
} from "@/lib/document-generation";
import MissingFieldsModal from "./MissingFieldsModal";
import JobStatusFilters from "./JobStatusFilters";

interface Template { id: string; key: string; name: string; title: string; category: string; }
interface Cohort { id: string; name: string; formation_type: string; }
interface Profile { user_id: string; first_name: string; last_name: string; formation_type: string | null; }

const jobStatusLabels: Record<string, string> = {
  queued: "En attente", processing: "En cours", generated: "Généré", failed: "Échec",
};
const jobStatusColors: Record<string, string> = {
  queued: "bg-warning/10 text-warning border-warning/30",
  processing: "bg-info/10 text-info border-info/30",
  generated: "bg-success/10 text-success border-success/30",
  failed: "bg-destructive/10 text-destructive border-destructive/30",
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
  const [missingOpen, setMissingOpen] = useState(false);
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const [pendingInput, setPendingInput] = useState<any>(null);

  const fetchAll = useCallback(async () => {
    const { data: ctx } = await supabase
      .from("user_org_context").select("active_org_id").eq("user_id", user?.id ?? "").maybeSingle();
    const oid = (ctx as any)?.active_org_id ?? "";
    setOrgId(oid);

    const [{ data: t }, { data: c }, { data: p }, { data: j }] = await Promise.all([
      supabase.from("document_templates").select("id, key, name, title, category").eq("is_active", true),
      supabase.from("cohorts").select("id, name, formation_type"),
      supabase.from("profiles").select("user_id, first_name, last_name, formation_type"),
      supabase.from("document_generation_jobs").select("*").order("created_at", { ascending: false }).limit(50),
    ]);
    setTemplates((t as any[]) ?? []);
    setCohorts(c ?? []);
    setProfiles(p ?? []);
    setJobs((j as any[]) ?? []);
    setLoading(false);

    if (oid) {
      const staleCount = await autoFailStaleJobs(oid);
      if (staleCount > 0) {
        toast({ title: `${staleCount} job(s) expirés marqués en échec` });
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

  const filteredJobs = useMemo(() => jobFilter === "all" ? jobs : jobs.filter(j => j.status === jobFilter), [jobs, jobFilter]);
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
        const input = { templateId: template.id, orgId, userId: selectedUser, contextType: "apprenant" as const };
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
          if (sendAfter) await sendNotification(selectedUser, template.name || template.title);
        }
      } else {
        const { data: members } = await supabase.from("cohort_members").select("user_id").eq("cohort_id", selectedCohort).eq("role_in_cohort", "learner");
        const memberIds = (members ?? []).map(m => m.user_id);
        for (let i = 0; i < memberIds.length; i++) {
          try {
            await createGenerationJob({
              templateId: template.id, orgId, userId: memberIds[i],
              contextType: "apprenant", forceGenerate: true,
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

  const sendNotification = async (userId: string, templateName: string) => {
    await supabase.from("notifications").insert({
      user_id: userId, type: "document_ready", title: "Nouveau document disponible",
      message: `Votre document "${templateName}" est prêt.`,
      action_url: "/apprenant/documents", status: "unread", read: false,
    });
  };

  const handleRetryAll = async () => {
    const failedJobs = jobs.filter(j => j.status === "failed");
    for (const j of failedJobs) { await retryJob(j.id); }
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

  if (loading) return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
      <div className="lg:col-span-2 space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-14 rounded-lg" />)}</div>
      <div className="lg:col-span-3 space-y-3">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-12 rounded-lg" />)}</div>
    </div>
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
      {/* Left: Generation panel */}
      <div className="lg:col-span-2">
        <Card className="shadow-sm">
          <CardHeader className="pb-3 space-y-1">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center">
                <Wand2 className="w-3.5 h-3.5 text-primary" />
              </div>
              <CardTitle className="text-sm font-semibold">Générer un document</CardTitle>
            </div>
            <CardDescription className="text-xs">Sélectionnez un template et une cible</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Template Select */}
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Template</label>
              <Select value={selectedTemplate} onValueChange={setSelectedTemplate}>
                <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Choisir un template..." /></SelectTrigger>
                <SelectContent>
                  {templates.map(t => <SelectItem key={t.id} value={t.id}>{t.name || t.title} <span className="text-muted-foreground">({t.key})</span></SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            {/* Mode Toggle */}
            <div className="flex gap-1.5 p-1 bg-muted rounded-lg">
              <button
                onClick={() => setMode("individual")}
                className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${mode === "individual" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
              >
                <User className="w-3.5 h-3.5" />Individuel
              </button>
              <button
                onClick={() => setMode("batch")}
                className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${mode === "batch" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
              >
                <Users className="w-3.5 h-3.5" />Cohorte
              </button>
            </div>

            {/* Target Select */}
            {mode === "individual" ? (
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Apprenant</label>
                <Select value={selectedUser} onValueChange={setSelectedUser}>
                  <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Choisir..." /></SelectTrigger>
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
                <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Cohorte</label>
                <Select value={selectedCohort} onValueChange={setSelectedCohort}>
                  <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Choisir..." /></SelectTrigger>
                  <SelectContent>
                    {cohorts.map(c => <SelectItem key={c.id} value={c.id}>{c.name} ({c.formation_type.toUpperCase()})</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Options */}
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={sendAfter} onChange={e => setSendAfter(e.target.checked)} className="rounded border-border" />
              <span className="text-xs text-muted-foreground">Notifier après génération</span>
            </label>

            {/* Progress */}
            {generating && (
              <div className="space-y-1.5">
                <Progress value={progress} className="h-1.5" />
                <p className="text-[10px] text-muted-foreground text-right">{progress}%</p>
              </div>
            )}

            {/* Generate Button */}
            <Button onClick={handleGenerate} disabled={generating || !selectedTemplate} className="w-full h-9 text-sm">
              {generating ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Wand2 className="w-4 h-4 mr-1.5" />}
              Générer
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Right: Jobs history */}
      <div className="lg:col-span-3">
        <Card className="shadow-sm h-full">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-accent flex items-center justify-center">
                  <Clock className="w-3.5 h-3.5 text-accent-foreground" />
                </div>
                <div>
                  <CardTitle className="text-sm font-semibold">Jobs récents</CardTitle>
                  <p className="text-xs text-muted-foreground">{jobs.length} job(s) • {failedCount} échec(s)</p>
                </div>
              </div>
              <div className="flex gap-1.5">
                {failedCount > 0 && (
                  <Button size="sm" variant="outline" onClick={handleRetryAll} className="h-7 text-xs px-2.5">
                    <RotateCcw className="w-3 h-3 mr-1" />Relancer tout
                  </Button>
                )}
                <Button size="sm" variant="ghost" onClick={fetchAll} className="h-7 w-7 p-0">
                  <RefreshCw className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <JobStatusFilters value={jobFilter} onChange={setJobFilter} counts={jobCounts} />
            {filteredJobs.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center mb-3">
                  <Inbox className="w-5 h-5 text-muted-foreground" />
                </div>
                <p className="text-sm font-medium text-muted-foreground">Aucun job à afficher</p>
                <p className="text-xs text-muted-foreground/70 mt-0.5">Lancez une génération pour voir l'historique</p>
              </div>
            ) : (
              <div className="space-y-1.5 max-h-[420px] overflow-y-auto pr-1">
                {filteredJobs.map(j => (
                  <div key={j.id} className="flex items-center justify-between p-2.5 rounded-lg border bg-card hover:bg-accent/30 transition-colors group">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <div className={`w-1.5 h-8 rounded-full shrink-0 ${
                        j.status === "generated" ? "bg-success" :
                        j.status === "failed" ? "bg-destructive" :
                        j.status === "processing" ? "bg-info" : "bg-warning"
                      }`} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className={`text-[10px] px-1.5 py-0 h-5 font-medium ${jobStatusColors[j.status] ?? ""}`}>
                            {jobStatusLabels[j.status] ?? j.status}
                          </Badge>
                          <span className="text-[11px] text-muted-foreground tabular-nums">
                            {new Date(j.created_at).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                          </span>
                          {j.retry_count > 0 && (
                            <span className="text-[10px] text-muted-foreground/60">retry ×{j.retry_count}</span>
                          )}
                        </div>
                        {j.error_message && (
                          <p className="text-[11px] text-destructive mt-0.5 truncate max-w-[300px]">{j.error_message}</p>
                        )}
                      </div>
                    </div>
                    {j.status === "failed" && (
                      <Button size="sm" variant="ghost" className="h-7 w-7 p-0 opacity-0 group-hover:opacity-100 transition-opacity" onClick={async () => { await retryJob(j.id); fetchAll(); }}>
                        <RotateCcw className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <MissingFieldsModal open={missingOpen} onOpenChange={setMissingOpen} missingFields={missingFields} isAdmin={true} onForceGenerate={handleForceGenerate} />
    </div>
  );
}
