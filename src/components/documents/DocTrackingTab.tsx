import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/hooks/use-toast";
import { downloadCSV } from "@/lib/exports";
import { Search, Download, Send, Archive, RefreshCw, Eye } from "lucide-react";
import JobStatusFilters from "./JobStatusFilters";

interface DocRow {
  id: string;
  file_name: string | null;
  status: string;
  user_id: string;
  cohort_id: string | null;
  template_id: string;
  generated_at: string | null;
  sent_at: string | null;
  viewed_at: string | null;
  signed_at: string | null;
  storage_path: string | null;
  created_at: string;
}

const statusLabels: Record<string, string> = {
  draft: "Brouillon", generated: "Généré", sent: "Envoyé", viewed: "Vu", signed: "Signé", archived: "Archivé", error: "Erreur",
};

const statusColors: Record<string, string> = {
  draft: "bg-muted text-muted-foreground",
  generated: "bg-info/10 text-info border-info/20",
  sent: "bg-primary/10 text-primary border-primary/20",
  viewed: "bg-success/10 text-success border-success/20",
  signed: "bg-success/10 text-success border-success/20",
  archived: "bg-muted text-muted-foreground",
  error: "bg-destructive/10 text-destructive border-destructive/20",
};

// Map doc statuses to filter keys
const statusToFilter: Record<string, string> = {
  draft: "queued", generated: "generated", sent: "generated", viewed: "generated", signed: "generated", archived: "generated", error: "failed",
};

export default function DocTrackingTab() {
  const [docs, setDocs] = useState<DocRow[]>([]);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");

  const fetchAll = async () => {
    const [{ data: d }, { data: p }, { data: t }] = await Promise.all([
      supabase.from("documents").select("*").order("created_at", { ascending: false }),
      supabase.from("profiles").select("user_id, first_name, last_name"),
      supabase.from("document_templates").select("id, title, key"),
    ]);
    setDocs((d as any[]) ?? []);
    setProfiles(p ?? []);
    setTemplates((t as any[]) ?? []);
    setLoading(false);
  };

  useEffect(() => { fetchAll(); }, []);

  const profileMap = useMemo(() => new Map(profiles.map(p => [p.user_id, p])), [profiles]);
  const templateMap = useMemo(() => new Map(templates.map(t => [t.id, t])), [templates]);

  const statusCounts = useMemo(() => {
    const c: Record<string, number> = {};
    docs.forEach(d => {
      const fk = statusToFilter[d.status] ?? d.status;
      c[fk] = (c[fk] ?? 0) + 1;
    });
    return c;
  }, [docs]);

  const filtered = useMemo(() => docs.filter(d => {
    if (filterStatus !== "all") {
      const fk = statusToFilter[d.status] ?? d.status;
      if (fk !== filterStatus) return false;
    }
    if (search) {
      const p = profileMap.get(d.user_id);
      const name = p ? `${p.first_name} ${p.last_name}`.toLowerCase() : "";
      const tpl = templateMap.get(d.template_id);
      const tplName = tpl ? tpl.title.toLowerCase() : "";
      if (!name.includes(search.toLowerCase()) && !tplName.includes(search.toLowerCase()) && !(d.file_name ?? "").toLowerCase().includes(search.toLowerCase())) return false;
    }
    return true;
  }), [docs, search, filterStatus, profileMap, templateMap]);

  const openDoc = async (d: DocRow) => {
    if (!d.storage_path) return;
    const { data } = await supabase.storage.from("generated-docs").createSignedUrl(d.storage_path, 600);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank");
    else toast({ title: "Erreur d'accès", variant: "destructive" });
  };

  const sendNotif = async (d: DocRow) => {
    await supabase.from("notifications").insert({
      user_id: d.user_id, type: "document_ready", title: "Document disponible",
      message: `Votre document "${templateMap.get(d.template_id)?.title ?? "Document"}" est prêt.`,
      action_url: "/apprenant/documents", status: "unread", read: false,
    });
    await supabase.from("documents").update({ status: "sent", sent_at: new Date().toISOString() }).eq("id", d.id);
    toast({ title: "Notification envoyée" });
    fetchAll();
  };

  const archiveDoc = async (d: DocRow) => {
    await supabase.from("documents").update({ status: "archived" }).eq("id", d.id);
    toast({ title: "Document archivé" });
    fetchAll();
  };

  const exportAudit = async () => {
    const { data: logs } = await supabase.from("document_audit_log").select("*").order("created_at", { ascending: false });
    if (!logs?.length) { toast({ title: "Aucun log" }); return; }
    downloadCSV(logs.map((l: any) => ({
      document_id: l.document_id, actor_id: l.actor_id, action: l.action,
      date: new Date(l.created_at).toLocaleString("fr-FR"),
      metadata: JSON.stringify(l.metadata),
    })), "audit_trail_documents");
  };

  if (loading) return <div className="space-y-3">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12" />)}</div>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Rechercher apprenant/template..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Button size="sm" variant="outline" onClick={exportAudit}><Download className="w-4 h-4 mr-1" />Audit CSV</Button>
        <Button size="sm" variant="outline" onClick={fetchAll}><RefreshCw className="w-4 h-4 mr-1" />Rafraîchir</Button>
      </div>

      <JobStatusFilters value={filterStatus} onChange={setFilterStatus} counts={statusCounts} />

      <p className="text-sm text-muted-foreground">{filtered.length} document(s)</p>

      <div className="border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Apprenant</TableHead>
              <TableHead>Template</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead>Généré le</TableHead>
              <TableHead>Envoyé</TableHead>
              <TableHead>Vu</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-8">Aucun document</TableCell></TableRow>
            ) : filtered.slice(0, 50).map(d => {
              const p = profileMap.get(d.user_id);
              const t = templateMap.get(d.template_id);
              return (
                <TableRow key={d.id}>
                  <TableCell className="text-sm">{p ? `${p.first_name} ${p.last_name}` : "—"}</TableCell>
                  <TableCell className="text-sm">{t?.title ?? "—"}</TableCell>
                  <TableCell><Badge variant="outline" className={statusColors[d.status] ?? ""}>{statusLabels[d.status] ?? d.status}</Badge></TableCell>
                  <TableCell className="text-xs text-muted-foreground">{d.generated_at ? new Date(d.generated_at).toLocaleDateString("fr-FR") : "—"}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{d.sent_at ? new Date(d.sent_at).toLocaleDateString("fr-FR") : "—"}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{d.viewed_at ? new Date(d.viewed_at).toLocaleDateString("fr-FR") : "—"}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      {d.storage_path && <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openDoc(d)} title="Ouvrir"><Eye className="w-3.5 h-3.5" /></Button>}
                      {(d.status === "generated" || d.status === "draft") && (
                        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => sendNotif(d)} title="Envoyer"><Send className="w-3.5 h-3.5" /></Button>
                      )}
                      {d.status !== "archived" && (
                        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => archiveDoc(d)} title="Archiver"><Archive className="w-3.5 h-3.5" /></Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
