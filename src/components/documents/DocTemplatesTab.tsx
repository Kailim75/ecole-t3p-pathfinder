import { useEffect, useState, useMemo } from "react";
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
import { Plus, Search, Pencil, Eye, EyeOff, Code } from "lucide-react";

interface DocTemplate {
  id: string;
  key: string;
  title: string;
  status: string;
  html_body: string;
  css: string | null;
  variables_schema: any;
  version: number;
}

const statusColors: Record<string, string> = {
  published: "bg-success/10 text-success border-success/20",
  draft: "bg-warning/10 text-warning border-warning/20",
  archived: "bg-muted text-muted-foreground",
};

const SUGGESTED_KEYS = [
  { value: "convention_formation", label: "Convention de formation" },
  { value: "convocation", label: "Convocation" },
  { value: "attestation_fin", label: "Attestation de fin de formation" },
  { value: "programme", label: "Programme de formation" },
  { value: "facture", label: "Facture" },
  { value: "reglement_interieur", label: "Règlement intérieur" },
  { value: "feuille_emargement", label: "Feuille d'émargement" },
  { value: "certificat", label: "Certificat de réalisation" },
];

const DEFAULT_VARIABLES = [
  { name: "prenom", type: "string", label: "Prénom de l'apprenant" },
  { name: "nom", type: "string", label: "Nom de l'apprenant" },
  { name: "email", type: "string", label: "Email" },
  { name: "formation", type: "string", label: "Type de formation" },
  { name: "date_debut", type: "string", label: "Date de début" },
  { name: "date_fin", type: "string", label: "Date de fin" },
  { name: "cohorte", type: "string", label: "Nom de la cohorte" },
  { name: "date_generation", type: "string", label: "Date de génération" },
  { name: "organisme", type: "string", label: "Nom de l'organisme" },
];

export default function DocTemplatesTab() {
  const { user } = useAuth();
  const [templates, setTemplates] = useState<DocTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [editOpen, setEditOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewHtml, setPreviewHtml] = useState("");
  const [editItem, setEditItem] = useState<Partial<DocTemplate> | null>(null);

  const fetchAll = async () => {
    const { data } = await supabase.from("document_templates").select("*").order("created_at", { ascending: false });
    setTemplates((data as any[]) ?? []);
    setLoading(false);
  };

  useEffect(() => { fetchAll(); }, []);

  const filtered = useMemo(() => templates.filter(t =>
    !search || t.title.toLowerCase().includes(search.toLowerCase()) || t.key.toLowerCase().includes(search.toLowerCase())
  ), [templates, search]);

  const openCreate = () => {
    setEditItem({
      key: "", title: "", status: "draft", html_body: DEFAULT_HTML_TEMPLATE,
      css: DEFAULT_CSS, variables_schema: DEFAULT_VARIABLES,
    });
    setEditOpen(true);
  };

  const save = async () => {
    if (!editItem?.key || !editItem.title) {
      toast({ title: "Clé et titre requis", variant: "destructive" }); return;
    }
    const payload = {
      key: editItem.key,
      title: editItem.title,
      status: editItem.status ?? "draft",
      html_body: editItem.html_body ?? "",
      css: editItem.css || null,
      variables_schema: editItem.variables_schema ?? [],
      updated_by: user?.id,
    };

    if (editItem.id) {
      const { error } = await supabase.from("document_templates").update({ ...payload, version: (editItem.version ?? 1) + 1 }).eq("id", editItem.id);
      if (error) { toast({ title: "Erreur", description: error.message, variant: "destructive" }); return; }
      toast({ title: "Template mis à jour (v" + ((editItem.version ?? 1) + 1) + ")" });
    } else {
      const { error } = await supabase.from("document_templates").insert(payload);
      if (error) { toast({ title: "Erreur", description: error.message, variant: "destructive" }); return; }
      toast({ title: "Template créé" });
    }
    setEditOpen(false);
    fetchAll();
  };

  const togglePublish = async (t: DocTemplate) => {
    const newStatus = t.status === "published" ? "draft" : "published";
    await supabase.from("document_templates").update({ status: newStatus, updated_by: user?.id }).eq("id", t.id);
    toast({ title: newStatus === "published" ? "Publié" : "Dépublié" });
    fetchAll();
  };

  const showPreview = (t: DocTemplate) => {
    let html = t.html_body;
    DEFAULT_VARIABLES.forEach(v => {
      html = html.replace(new RegExp(`{{${v.name}}}`, "g"), `<span style="background:#fef08a;padding:0 2px">[${v.label}]</span>`);
    });
    setPreviewHtml(`<style>${t.css ?? ""}</style>${html}`);
    setPreviewOpen(true);
  };

  if (loading) return <div className="space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-12" />)}</div>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Rechercher..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Button size="sm" onClick={openCreate}><Plus className="w-4 h-4 mr-1" />Créer</Button>
      </div>

      <div className="border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Titre</TableHead>
              <TableHead>Clé</TableHead>
              <TableHead>Version</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">Aucun template</TableCell></TableRow>
            ) : filtered.map(t => (
              <TableRow key={t.id}>
                <TableCell className="font-medium text-sm">{t.title}</TableCell>
                <TableCell><code className="text-xs bg-muted px-1.5 py-0.5 rounded">{t.key}</code></TableCell>
                <TableCell className="text-sm">v{t.version}</TableCell>
                <TableCell><Badge variant="outline" className={statusColors[t.status] ?? ""}>{t.status === "published" ? "Publié" : t.status === "draft" ? "Brouillon" : "Archivé"}</Badge></TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-1">
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => showPreview(t)} title="Aperçu"><Eye className="w-3.5 h-3.5" /></Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => { setEditItem({ ...t }); setEditOpen(true); }}><Pencil className="w-3.5 h-3.5" /></Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => togglePublish(t)}>
                      {t.status === "published" ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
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
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <Label>Titre *</Label>
                  <Input value={editItem.title ?? ""} onChange={e => setEditItem({ ...editItem, title: e.target.value })} />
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
                  <Label>Statut</Label>
                  <Select value={editItem.status ?? "draft"} onValueChange={v => setEditItem({ ...editItem, status: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="draft">Brouillon</SelectItem>
                      <SelectItem value="published">Publié</SelectItem>
                      <SelectItem value="archived">Archivé</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="p-3 bg-muted rounded-lg">
                <p className="text-xs font-medium text-muted-foreground mb-1">Variables disponibles :</p>
                <div className="flex flex-wrap gap-1">
                  {DEFAULT_VARIABLES.map(v => (
                    <code key={v.name} className="text-xs bg-background px-1.5 py-0.5 rounded cursor-pointer hover:bg-accent" onClick={() => {
                      const body = (editItem.html_body ?? "") + `{{${v.name}}}`;
                      setEditItem({ ...editItem, html_body: body });
                    }}>{`{{${v.name}}}`}</code>
                  ))}
                </div>
              </div>

              <div>
                <Label className="flex items-center gap-1"><Code className="w-3.5 h-3.5" />HTML Body</Label>
                <Textarea value={editItem.html_body ?? ""} onChange={e => setEditItem({ ...editItem, html_body: e.target.value })} rows={12} className="font-mono text-xs" />
              </div>
              <div>
                <Label>CSS (optionnel)</Label>
                <Textarea value={editItem.css ?? ""} onChange={e => setEditItem({ ...editItem, css: e.target.value })} rows={6} className="font-mono text-xs" />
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
    </div>
  );
}

const DEFAULT_CSS = `
body { font-family: Arial, sans-serif; font-size: 12pt; color: #333; line-height: 1.6; }
.header { text-align: center; margin-bottom: 30px; }
.header h1 { font-size: 18pt; margin: 0; }
.header p { color: #666; margin: 5px 0; }
.section { margin-bottom: 20px; }
.section h2 { font-size: 14pt; border-bottom: 1px solid #ccc; padding-bottom: 5px; }
.field { margin: 8px 0; }
.field .label { font-weight: bold; color: #555; }
.signature-block { margin-top: 60px; display: flex; justify-content: space-between; }
.signature-box { width: 45%; border-top: 1px solid #333; padding-top: 10px; text-align: center; }
`;

const DEFAULT_HTML_TEMPLATE = `<div class="header">
  <h1>{{organisme}}</h1>
  <p>Document généré le {{date_generation}}</p>
</div>

<div class="section">
  <h2>Informations de l'apprenant</h2>
  <div class="field"><span class="label">Nom :</span> {{nom}}</div>
  <div class="field"><span class="label">Prénom :</span> {{prenom}}</div>
  <div class="field"><span class="label">Email :</span> {{email}}</div>
</div>

<div class="section">
  <h2>Formation</h2>
  <div class="field"><span class="label">Type :</span> {{formation}}</div>
  <div class="field"><span class="label">Cohorte :</span> {{cohorte}}</div>
  <div class="field"><span class="label">Du :</span> {{date_debut}} <span class="label">au :</span> {{date_fin}}</div>
</div>

<div class="signature-block">
  <div class="signature-box">L'organisme de formation</div>
  <div class="signature-box">L'apprenant(e)</div>
</div>`;
