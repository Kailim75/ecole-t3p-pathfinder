import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { toast } from "@/hooks/use-toast";
import { FileText, Users, User, Send, Loader2 } from "lucide-react";

interface Template {
  id: string;
  key: string;
  title: string;
  html_body: string;
  css: string | null;
  variables_schema: any;
}

interface Cohort {
  id: string;
  name: string;
  formation_type: string;
  start_date: string;
  end_date: string;
}

interface Profile {
  user_id: string;
  first_name: string;
  last_name: string;
  formation_type: string | null;
  start_date: string | null;
  end_date: string | null;
}

export default function DocGenerateTab() {
  const { user } = useAuth();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedTemplate, setSelectedTemplate] = useState("");
  const [mode, setMode] = useState<"individual" | "batch">("individual");
  const [selectedUser, setSelectedUser] = useState("");
  const [selectedCohort, setSelectedCohort] = useState("");
  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [sendAfter, setSendAfter] = useState(false);

  useEffect(() => {
    const fetch = async () => {
      const [{ data: t }, { data: c }, { data: p }] = await Promise.all([
        supabase.from("document_templates").select("id, key, title, html_body, css, variables_schema").eq("status", "published"),
        supabase.from("cohorts").select("id, name, formation_type, start_date, end_date"),
        supabase.from("profiles").select("user_id, first_name, last_name, formation_type, start_date, end_date"),
      ]);
      setTemplates((t as any[]) ?? []);
      setCohorts(c ?? []);
      setProfiles(p ?? []);
      setLoading(false);
    };
    fetch();
  }, []);

  const renderTemplate = (template: Template, profile: Profile, cohort?: Cohort): string => {
    let html = template.html_body;
    const vars: Record<string, string> = {
      prenom: profile.first_name,
      nom: profile.last_name,
      email: "",
      formation: (profile.formation_type ?? "").toUpperCase(),
      date_debut: profile.start_date ? new Date(profile.start_date).toLocaleDateString("fr-FR") : "",
      date_fin: profile.end_date ? new Date(profile.end_date).toLocaleDateString("fr-FR") : "",
      cohorte: cohort?.name ?? "",
      date_generation: new Date().toLocaleDateString("fr-FR"),
      organisme: "École T3P",
    };
    Object.entries(vars).forEach(([k, v]) => {
      html = html.replace(new RegExp(`{{${k}}}`, "g"), v);
    });
    return html;
  };

  const generateForUser = async (template: Template, profile: Profile, cohortObj?: Cohort) => {
    const renderedHtml = renderTemplate(template, profile, cohortObj);
    const fullHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${template.css ?? ""}</style></head><body>${renderedHtml}</body></html>`;
    const blob = new Blob([fullHtml], { type: "text/html" });
    const fileName = `${template.key}_${profile.last_name}_${profile.first_name}_${Date.now()}.html`;
    const storagePath = `${profile.user_id}/${fileName}`;

    const { error: uploadErr } = await supabase.storage.from("generated-docs").upload(storagePath, blob, { contentType: "text/html" });
    if (uploadErr) throw new Error(`Upload failed: ${uploadErr.message}`);

    const payload = {
      prenom: profile.first_name,
      nom: profile.last_name,
      formation: profile.formation_type,
      cohorte: cohortObj?.name ?? null,
    };

    const { data: doc, error: docErr } = await supabase.from("documents").insert({
      template_id: template.id,
      user_id: profile.user_id,
      cohort_id: cohortObj?.id ?? null,
      formation_type: (profile.formation_type as any) ?? null,
      status: "generated",
      payload,
      storage_path: storagePath,
      file_name: fileName,
      mime_type: "text/html",
      generated_at: new Date().toISOString(),
      created_by: user?.id,
    } as any).select("id").single();

    if (docErr) throw new Error(`Doc insert failed: ${docErr.message}`);

    // Audit log
    if (doc) {
      await supabase.from("document_audit_log").insert({
        document_id: doc.id,
        actor_id: user?.id,
        action: "DOC_GENERATED",
        metadata: { template_key: template.key, file_name: fileName },
      } as any);
    }

    return doc;
  };

  const handleGenerate = async () => {
    const template = templates.find(t => t.id === selectedTemplate);
    if (!template) { toast({ title: "Sélectionnez un template", variant: "destructive" }); return; }

    setGenerating(true);
    setProgress(0);

    try {
      if (mode === "individual") {
        const profile = profiles.find(p => p.user_id === selectedUser);
        if (!profile) { toast({ title: "Sélectionnez un apprenant", variant: "destructive" }); return; }
        await generateForUser(template, profile);
        setProgress(100);
        toast({ title: "Document généré avec succès" });

        if (sendAfter) {
          await sendDocument(profile.user_id);
        }
      } else {
        // Batch mode
        const { data: members } = await supabase.from("cohort_members").select("user_id").eq("cohort_id", selectedCohort).eq("role_in_cohort", "learner");
        const memberIds = (members ?? []).map(m => m.user_id);
        const cohortObj = cohorts.find(c => c.id === selectedCohort);
        const batchProfiles = profiles.filter(p => memberIds.includes(p.user_id));

        for (let i = 0; i < batchProfiles.length; i++) {
          try {
            await generateForUser(template, batchProfiles[i], cohortObj);
          } catch (e) {
            console.error(`Error for ${batchProfiles[i].first_name}:`, e);
          }
          setProgress(Math.round(((i + 1) / batchProfiles.length) * 100));
        }
        toast({ title: `${batchProfiles.length} documents générés` });
      }
    } catch (e: any) {
      toast({ title: "Erreur", description: e.message, variant: "destructive" });
    } finally {
      setGenerating(false);
    }
  };

  const sendDocument = async (userId: string) => {
    // Create notification for the user
    await supabase.from("notifications").insert({
      user_id: userId,
      type: "document_ready",
      title: "Nouveau document disponible",
      message: "Un document a été généré pour vous. Consultez-le dans « Mes documents ».",
      action_url: "/apprenant/documents",
      status: "unread",
      read: false,
    });
  };

  if (loading) return <div className="space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-16" />)}</div>;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Générer des documents</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Template selection */}
          <div>
            <p className="text-sm font-medium mb-1.5">Template</p>
            <Select value={selectedTemplate} onValueChange={setSelectedTemplate}>
              <SelectTrigger><SelectValue placeholder="Choisir un template..." /></SelectTrigger>
              <SelectContent>
                {templates.map(t => <SelectItem key={t.id} value={t.id}>{t.title} ({t.key})</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Mode selection */}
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
    </div>
  );
}
