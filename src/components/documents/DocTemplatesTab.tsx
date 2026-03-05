import { useEffect, useState, useMemo, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { Plus, Search, Pencil, Eye, EyeOff, Code, FileOutput } from "lucide-react";
import {
  type DocTemplate, DEFAULT_VARIABLES, TEMPLATE_CATEGORIES, SUGGESTED_KEYS,
  renderPreview, createGenerationJob, tplName, tplBody, tplActive,
} from "@/lib/document-generation";
import MissingFieldsModal from "./MissingFieldsModal";

const activeColors = {
  true: "bg-success/10 text-success border-success/20",
  false: "bg-muted text-muted-foreground",
};

const DEFAULT_CSS = `
body { font-family: Arial, sans-serif; font-size: 12pt; color: #333; line-height: 1.6; }
.header { text-align: center; margin-bottom: 30px; }
.header h1 { font-size: 18pt; margin: 0; }
.section { margin-bottom: 20px; }
.section h2 { font-size: 14pt; border-bottom: 1px solid #ccc; padding-bottom: 5px; }
.field { margin: 8px 0; }
.field .label { font-weight: bold; color: #555; }
.signature-block { margin-top: 60px; display: flex; justify-content: space-between; }
.signature-box { width: 45%; border-top: 1px solid #333; padding-top: 10px; text-align: center; }
`;

const DEFAULT_HTML = `<div class="header">
  <h1>{{organisme}}</h1>
  <p>Document généré le {{date_generation}}</p>
</div>
<div class="section">
  <h2>Informations</h2>
  <div class="field"><span class="label">Nom :</span> {{nom}}</div>
  <div class="field"><span class="label">Prénom :</span> {{prenom}}</div>
</div>
<div class="section">
  <h2>Formation</h2>
  <div class="field"><span class="label">Type :</span> {{formation}}</div>
  <div class="field"><span class="label">Du :</span> {{date_debut}} <span class="label">au :</span> {{date_fin}}</div>
</div>
<div class="signature-block">
  <div class="signature-box">L'organisme</div>
  <div class="signature-box">L'apprenant(e)</div>
</div>`;

export default function DocTemplatesTab() {
  const { user } = useAuth();
  const [templates, setTemplates] = useState<DocTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState("all");
  const [editOpen, setEditOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewHtml, setPreviewHtml] = useState("");
  const [editItem, setEditItem] = useState<any | null>(null);
  const [generating, setGenerating] = useState<string | null>(null);
  const [missingOpen, setMissingOpen] = useState(false);
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const [pendingGenId, setPendingGenId] = useState("");

  const fetchAll = useCallback(async () => {
    const { data } = await supabase
      .from("document_templates")
      .select("*")
      .order("created_at", { ascending: false });
    setTemplates((data as any[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const filtered = useMemo(() => templates.filter(t => {
    if (filterCat !== "all" && t.category !== filterCat) return false;
    if (search) {
      const q = search.toLowerCase();
      return tplName(t).toLowerCase().includes(q) || t.key.toLowerCase().includes(q);
    }
    return true;
  }), [templates, search, filterCat]);

  const openCreate = () => {
    setEditItem({
      key: "", name: "", category: "autre", format: "html_pdf",
      template_body: DEFAULT_HTML, css: DEFAULT_CSS,
      variables_schema: DEFAULT_VARIABLES, is_active: false,
    });
    setEditOpen(true);
  };

  const save = async () => {
    if (!editItem?.key || !editItem.name) {
      toast({ title: "Clé et nom requis", variant: "destructive" }); return;
    }

    // Get org_id
    const { data: ctx } = await supabase
      .from("user_org_context")
      .select("active_org_id")
      .eq("user_id", user?.id ?? "")
      .maybeSingle();
    const orgId = (ctx as any)?.active_org_id;

    const payload: any = {
      key: editItem.key,
      name: editItem.name,
      title: editItem.name, // keep legacy column in sync
      category: editItem.category ?? "autre",
      format: editItem.format ?? "html_pdf",
      template_body: editItem.template_body ?? "",
      html_body: editItem.template_body ?? "", // legacy
      css: editItem.css || null,
      variables_schema: editItem.variables_schema ?? [],
      is_active: editItem.is_active ?? false,
      status: editItem.is_active ? "published" : "draft", // legacy
      updated_by: user?.id,
    };

    if (editItem.id) {
      const { error } = await supabase.from("document_templates")
        .update({ ...payload, version: (editItem.version ?? 1) + 1 })
        .eq("id", editItem.id);
      if (error) { toast({ title: "Erreur", description: error.message, variant: "destructive" }); return; }
      toast({ title: `Template v${(editItem.version ?? 1) + 1} sauvegardé` });
    } else {
      payload.org_id = orgId;
      payload.created_by = user?.id;
      const { error } = await supabase.from("document_templates").insert(payload);
      if (error) { toast({ title: "Erreur", description: error.message, variant: "destructive" }); return; }
      toast({ title: "Template créé" });
    }
    setEditOpen(false);
    fetchAll();
  };

  const toggleActive = async (t: DocTemplate) => {
    const newActive = !tplActive(t);
    await supabase.from("document_templates").update({
      is_active: newActive,
      status: newActive ? "published" : "draft",
      updated_by: user?.id,
    } as any).eq("id", t.id);
    toast({ title: newActive ? "Activé" : "Désactivé" });
    fetchAll();
  };

  const showPreview = (t: DocTemplate) => {
    const html = renderPreview(tplBody(t), t.css ?? null, {}, t.variables_schema ?? DEFAULT_VARIABLES);
    setPreviewHtml(html);
    setPreviewOpen(true);
  };

  const handleGenerate = async (templateId: string, force = false) => {
    setGenerating(templateId);
    const { data: ctx } = await supabase
      .from("user_org_context")
      .select("active_org_id")
      .eq("user_id", user?.id ?? "")
      .maybeSingle();
    const orgId = (ctx as any)?.active_org_id;
    if (!orgId) { toast({ title: "Aucun centre actif", variant: "destructive" }); setGenerating(null); return; }

    const result = await createGenerationJob({
      templateId, orgId, userId: user?.id, contextType: "manual", forceGenerate: force,
    });

    if (result.missingFields) {
      setMissingFields(result.missingFields);
      setPendingGenId(templateId);
      setMissingOpen(true);
    } else if (result.error) {
      toast({ title: "Erreur", description: result.error, variant: "destructive" });
    } else {
      toast({ title: "Document généré ✓" });
    }
    setGenerating(null);
  };

  if (loading) return <div className="space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-12" />)}</div>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Rechercher..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={filterCat} onValueChange={setFilterCat}>
          <SelectTrigger className="w-[140px]"><SelectValue placeholder="Catégorie" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toutes</SelectItem>
            {TEMPLATE_CATEGORIES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button size="sm" onClick={openCreate}><Plus className="w-4 h-4 mr-1" />Créer</Button>
      </div>

      <div className="border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nom</TableHead>
              <TableHead>Clé</TableHead>
              <TableHead>Catégorie</TableHead>
              <TableHead>Format</TableHead>
              <TableHead>Version</TableHead>
              <TableHead>Actif</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-8">Aucun template</TableCell></TableRow>
            ) : filtered.map(t => (
              <TableRow key={t.id}>
                <TableCell className="font-medium text-sm">{tplName(t)}</TableCell>
                <TableCell><code className="text-xs bg-muted px-1.5 py-0.5 rounded">{t.key}</code></TableCell>
                <TableCell className="text-sm capitalize">{t.category}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{t.format ?? "html_pdf"}</TableCell>
                <TableCell className="text-sm">v{t.version}</TableCell>
                <TableCell>
                  <Badge variant="outline" className={tplActive(t) ? activeColors.true : activeColors.false}>
                    {tplActive(t) ? "Actif" : "Inactif"}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-1">
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => showPreview(t)} title="Aperçu">
                      <Eye className="w-3.5 h-3.5" />
                    </Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => {
                      setEditItem({ ...t, name: tplName(t), template_body: tplBody(t), is_active: tplActive(t) });
                      setEditOpen(true);
                    }} title="Modifier">
                      <Pencil className="w-3.5 h-3.5" />
                    </Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => toggleActive(t)} title={tplActive(t) ? "Désactiver" : "Activer"}>
                      {tplActive(t) ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => handleGenerate(t.id)} disabled={generating === t.id} title="Générer">
                      <FileOutput className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Edit Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editItem?.id ? "Modifier le template" : "Nouveau template"}</DialogTitle>
          </DialogHeader>
          {editItem && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div>
                  <Label>Nom *</Label>
                  <Input value={editItem.name ?? ""} onChange={e => setEditItem({ ...editItem, name: e.target.value })} />
                </div>
                <div>
                  <Label>Clé unique *</Label>
                  <Select value={editItem.key ?? ""} onValueChange={v => setEditItem({ ...editItem, key: v })}>
                    <SelectTrigger><SelectValue placeholder="Choisir..." /></SelectTrigger>
                    <SelectContent>
                      {SUGGESTED_KEYS.map(k => <SelectItem key={k.value} value={k.value}>{k.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Catégorie</Label>
                  <Select value={editItem.category ?? "autre"} onValueChange={v => setEditItem({ ...editItem, category: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {TEMPLATE_CATEGORIES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Format</Label>
                  <Select value={editItem.format ?? "html_pdf"} onValueChange={v => setEditItem({ ...editItem, format: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="html_pdf">HTML → PDF</SelectItem>
                      <SelectItem value="docx">DOCX</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input type="checkbox" id="tpl-active" checked={editItem.is_active ?? false} onChange={e => setEditItem({ ...editItem, is_active: e.target.checked })} className="rounded" />
                <label htmlFor="tpl-active" className="text-sm font-medium">Actif (visible pour la génération)</label>
              </div>

              <div className="p-3 bg-muted rounded-lg">
                <p className="text-xs font-medium text-muted-foreground mb-1">Variables disponibles :</p>
                <div className="flex flex-wrap gap-1">
                  {DEFAULT_VARIABLES.map(v => (
                    <code key={v.name} className="text-xs bg-background px-1.5 py-0.5 rounded cursor-pointer hover:bg-accent" onClick={() => {
                      setEditItem({ ...editItem, template_body: (editItem.template_body ?? "") + `{{${v.name}}}` });
                    }}>{`{{${v.name}}}`}</code>
                  ))}
                </div>
              </div>

              <div>
                <Label className="flex items-center gap-1"><Code className="w-3.5 h-3.5" />Template Body (HTML)</Label>
                <Textarea value={editItem.template_body ?? ""} onChange={e => setEditItem({ ...editItem, template_body: e.target.value })} rows={12} className="font-mono text-xs" />
              </div>
              <div>
                <Label>CSS (optionnel)</Label>
                <Textarea value={editItem.css ?? ""} onChange={e => setEditItem({ ...editItem, css: e.target.value })} rows={5} className="font-mono text-xs" />
              </div>

              {/* Live preview */}
              <div>
                <Label>Aperçu</Label>
                <div
                  className="border rounded-lg p-4 bg-background overflow-auto max-h-[300px] text-sm"
                  dangerouslySetInnerHTML={{
                    __html: renderPreview(editItem.template_body ?? "", editItem.css ?? null, {}, editItem.variables_schema ?? DEFAULT_VARIABLES),
                  }}
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setEditOpen(false)}>Annuler</Button>
                <Button onClick={save}>Enregistrer</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Preview Dialog */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-3xl max-h-[85vh]">
          <DialogHeader><DialogTitle>Aperçu du template</DialogTitle></DialogHeader>
          <div className="border rounded-lg p-4 bg-background overflow-auto max-h-[70vh]" dangerouslySetInnerHTML={{ __html: previewHtml }} />
        </DialogContent>
      </Dialog>

      <MissingFieldsModal
        open={missingOpen}
        onOpenChange={setMissingOpen}
        missingFields={missingFields}
        isAdmin={true}
        onForceGenerate={() => handleGenerate(pendingGenId, true)}
      />
    </div>
  );
}
