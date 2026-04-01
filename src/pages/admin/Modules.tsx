import { useEffect, useState, useCallback } from "react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import AppLayout from "@/components/AppLayout";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, AlertTriangle, Eye, EyeOff, FileText, Loader2, ExternalLink } from "lucide-react";

interface Formation {
  id: string;
  code: string;
  name: string;
}

interface ModuleRow {
  id: string;
  code: string;
  title: string;
  description: string | null;
  order_index: number;
  module_type: string;
  is_published: boolean;
  formation_ids: string[];
  has_pdf: boolean;
  pdf_storage_path: string | null;
}

const INITIAL_CODES = ["taxi_initial", "vtc_initial", "vmdtr_initial"];
const PASSERELLE_MAP: Record<string, string[]> = {
  taxi: ["taxi_initial", "passerelle_taxi"],
  vtc: ["vtc_initial", "passerelle_vtc"],
  vmdtr: ["vmdtr_initial", "passerelle_vmdtr"],
};

export default function AdminModules() {
  const { orgId } = useAuth();
  const [modules, setModules] = useState<ModuleRow[]>([]);
  const [formations, setFormations] = useState<Formation[]>([]);
  const [loading, setLoading] = useState(true);

  // Dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingModule, setEditingModule] = useState<ModuleRow | null>(null);

  // PDF preview state
  const [pdfPreviewOpen, setPdfPreviewOpen] = useState(false);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [pdfPreviewTitle, setPdfPreviewTitle] = useState("");
  const [pdfPreviewLoading, setPdfPreviewLoading] = useState(false);

  // Form state
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [orderIndex, setOrderIndex] = useState(0);
  const [moduleType, setModuleType] = useState<"common" | "specific">("common");
  const [specificFiliere, setSpecificFiliere] = useState<"taxi" | "vtc" | "vmdtr">("taxi");
  const [selectedFormationIds, setSelectedFormationIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const fetchData = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);

    const [modRes, fmRes, formRes, assetsRes] = await Promise.all([
      supabase.from("modules").select("id, code, title, description, order_index, module_type, is_published").eq("org_id", orgId).order("order_index"),
      supabase.from("formation_modules").select("module_id, formation_id").eq("org_id", orgId),
      supabase.from("formations").select("id, code, name").eq("org_id", orgId).order("code"),
      supabase.from("module_assets").select("module_id, storage_path").eq("org_id", orgId).eq("asset_type", "course_pdf"),
    ]);

    setFormations(formRes.data ?? []);

    const fmMap = new Map<string, string[]>();
    for (const fm of fmRes.data ?? []) {
      const arr = fmMap.get(fm.module_id) || [];
      arr.push(fm.formation_id);
      fmMap.set(fm.module_id, arr);
    }

    const pdfModuleIds = new Set((assetsRes.data ?? []).map((a: any) => a.module_id));
    const pdfPathMap = new Map<string, string>();
    for (const a of assetsRes.data ?? []) {
      pdfPathMap.set((a as any).module_id, (a as any).storage_path);
    }

    setModules(
      (modRes.data ?? []).map((m: any) => ({
        ...m,
        formation_ids: fmMap.get(m.id) || [],
        has_pdf: pdfModuleIds.has(m.id),
        pdf_storage_path: pdfPathMap.get(m.id) ?? null,
      }))
    );
    setLoading(false);
  }, [orgId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const getFormationIdsByCode = (codes: string[]): string[] =>
    formations.filter((f) => codes.includes(f.code)).map((f) => f.id);

  const applyDefaults = (type: "common" | "specific", filiere?: string) => {
    if (type === "common") {
      setSelectedFormationIds(getFormationIdsByCode(INITIAL_CODES));
    } else if (filiere && PASSERELLE_MAP[filiere]) {
      setSelectedFormationIds(getFormationIdsByCode(PASSERELLE_MAP[filiere]));
    }
  };

  const openCreate = () => {
    setEditingModule(null);
    setCode("");
    setTitle("");
    setDescription("");
    setOrderIndex((modules.length + 1) * 10);
    setModuleType("common");
    setSpecificFiliere("taxi");
    // Apply defaults after formations are loaded
    setTimeout(() => applyDefaults("common"), 0);
    setDialogOpen(true);
  };

  const openEdit = (mod: ModuleRow) => {
    setEditingModule(mod);
    setCode(mod.code);
    setTitle(mod.title);
    setDescription(mod.description ?? "");
    setOrderIndex(mod.order_index);
    setModuleType(mod.module_type === "specific" ? "specific" : "common");
    setSelectedFormationIds(mod.formation_ids);
    setDialogOpen(true);
  };

  const handleTypeChange = (type: "common" | "specific") => {
    setModuleType(type);
    applyDefaults(type, specificFiliere);
  };

  const handleFiliereChange = (filiere: "taxi" | "vtc" | "vmdtr") => {
    setSpecificFiliere(filiere);
    applyDefaults("specific", filiere);
  };

  const toggleFormation = (formationId: string) => {
    setSelectedFormationIds((prev) =>
      prev.includes(formationId)
        ? prev.filter((id) => id !== formationId)
        : [...prev, formationId]
    );
  };

  const handleSave = async () => {
    if (!orgId || !code.trim() || !title.trim()) {
      toast.error("Code et titre requis");
      return;
    }
    setSaving(true);

    try {
      let moduleId: string;

      if (editingModule) {
        // Update module
        const { error } = await supabase
          .from("modules")
          .update({ code, title, description: description || null, order_index: orderIndex, module_type: moduleType })
          .eq("id", editingModule.id);
        if (error) throw error;
        moduleId = editingModule.id;

        // Sync formation_modules: delete removed, insert added
        const currentIds = editingModule.formation_ids;
        const toRemove = currentIds.filter((id) => !selectedFormationIds.includes(id));
        const toAdd = selectedFormationIds.filter((id) => !currentIds.includes(id));

        if (toRemove.length > 0) {
          await supabase
            .from("formation_modules")
            .delete()
            .eq("org_id", orgId)
            .eq("module_id", moduleId)
            .in("formation_id", toRemove);
        }

        if (toAdd.length > 0) {
          const inserts = toAdd.map((fid) => ({
            org_id: orgId,
            formation_id: fid,
            module_id: moduleId,
            order_index: orderIndex,
          }));
          const { error: fmErr } = await supabase.from("formation_modules").insert(inserts);
          if (fmErr) throw fmErr;
        }
      } else {
        // Create module
        const { data: newMod, error } = await supabase
          .from("modules")
          .insert({ org_id: orgId, code, title, description: description || null, order_index: orderIndex, module_type: moduleType })
          .select("id")
          .single();
        if (error) throw error;
        moduleId = newMod.id;

        // Insert formation_modules
        if (selectedFormationIds.length > 0) {
          const inserts = selectedFormationIds.map((fid) => ({
            org_id: orgId,
            formation_id: fid,
            module_id: moduleId,
            order_index: orderIndex,
          }));
          const { error: fmErr } = await supabase.from("formation_modules").insert(inserts);
          if (fmErr) throw fmErr;
        }
      }

      toast.success(editingModule ? "Module mis à jour" : "Module créé");
      setDialogOpen(false);
      await fetchData();
    } catch (err: any) {
      toast.error(err.message || "Erreur");
    }
    setSaving(false);
  };

  const [deleteTarget, setDeleteTarget] = useState<ModuleRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    if (!deleteTarget || !orgId) return;
    setDeleting(true);
    try {
      // Delete formation_modules links first
      await supabase.from("formation_modules").delete().eq("module_id", deleteTarget.id).eq("org_id", orgId);
      const { error } = await supabase.from("modules").delete().eq("id", deleteTarget.id).eq("org_id", orgId);
      if (error) throw error;
      toast.success("Module supprimé");
      setDeleteTarget(null);
      await fetchData();
    } catch (err: any) {
      toast.error(err.message || "Erreur lors de la suppression");
    }
    setDeleting(false);
  };

  const handlePdfPreview = async (mod: ModuleRow) => {
    if (!mod.pdf_storage_path) return;
    setPdfPreviewTitle(mod.title);
    setPdfPreviewOpen(true);
    setPdfPreviewLoading(true);
    setPdfPreviewUrl(null);
    try {
      const { data, error } = await supabase.storage
        .from("course-pdfs")
        .createSignedUrl(mod.pdf_storage_path, 600);
      if (error) throw error;

      const rawSignedUrl = (data as { signedUrl?: string; signedURL?: string } | null)?.signedUrl
        ?? (data as { signedUrl?: string; signedURL?: string } | null)?.signedURL;

      if (!rawSignedUrl) throw new Error("URL introuvable");

      const normalizedSignedUrl = rawSignedUrl.startsWith("http")
        ? rawSignedUrl
        : `${import.meta.env.VITE_SUPABASE_URL}/storage/v1${rawSignedUrl}`;

      setPdfPreviewUrl(normalizedSignedUrl);
    } catch (err: any) {
      toast.error("Impossible de charger le PDF : " + (err.message || "erreur inconnue"));
      setPdfPreviewOpen(false);
    } finally {
      setPdfPreviewLoading(false);
    }
  };

  const formationName = (id: string) => formations.find((f) => f.id === id)?.name ?? id;
  const formationCode = (id: string) => formations.find((f) => f.id === id)?.code ?? "";

  // Warning: common module not in all 3 initiales
  const isMissingInitiales = (mod: ModuleRow) => {
    if (mod.module_type !== "common") return false;
    const initialFormationIds = getFormationIdsByCode(INITIAL_CODES);
    return !initialFormationIds.every((id) => mod.formation_ids.includes(id));
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="space-y-4">
          <Skeleton className="h-8 w-48" />
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full" />)}
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Gestion des modules</h1>
            <p className="text-muted-foreground">{modules.length} modules • {formations.length} formations</p>
          </div>
          <Button onClick={openCreate}>
            <Plus className="w-4 h-4 mr-1" /> Nouveau module
          </Button>
        </div>

        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Titre</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Formations</TableHead>
                <TableHead>Ordre</TableHead>
                <TableHead>PDF</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {modules.map((mod) => (
                <TableRow key={mod.id}>
                  <TableCell className="font-mono text-xs">{mod.code}</TableCell>
                  <TableCell className="font-medium text-sm">
                    <div className="flex items-center gap-2">
                      {mod.title}
                      {isMissingInitiales(mod) && (
                        <span title="Module tronc commun non associé aux 3 formations initiales"><AlertTriangle className="w-4 h-4 text-destructive" /></span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={mod.module_type === "common" ? "default" : "secondary"}>
                      {mod.module_type === "common" ? "Tronc commun" : "Spécificité"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {mod.formation_ids.map((fid) => (
                        <Badge key={fid} variant="outline" className="text-xs">
                          {formationCode(fid)}
                        </Badge>
                      ))}
                      {mod.formation_ids.length === 0 && (
                        <span className="text-xs text-muted-foreground">Aucune</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>{mod.order_index}</TableCell>
                  <TableCell>
                    {mod.has_pdf ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="gap-1 h-7 px-2 text-primary hover:text-primary hover:bg-primary/10"
                        onClick={() => handlePdfPreview(mod)}
                      >
                        <FileText className="w-3 h-3" /> Voir PDF
                      </Button>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={mod.is_published ? "success" : "warning"}>
                      {mod.is_published ? "Actif" : "Inactif"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Button size="icon" variant="ghost" className="h-8 w-8" title={mod.is_published ? "Désactiver" : "Activer"} onClick={async () => {
                        const { error } = await supabase.from("modules").update({ is_published: !mod.is_published }).eq("id", mod.id);
                        if (error) { toast.error(error.message); return; }
                        toast.success(mod.is_published ? "Module désactivé" : "Module activé");
                        fetchData();
                      }}>
                        {mod.is_published ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </Button>
                      <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openEdit(mod)}>
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => setDeleteTarget(mod)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      </div>

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingModule ? "Modifier le module" : "Nouveau module"}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Code</Label>
                <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="COMMUN_F" />
              </div>
              <div>
                <Label>Ordre</Label>
                <Input type="number" value={orderIndex} onChange={(e) => setOrderIndex(Number(e.target.value))} />
              </div>
            </div>

            <div>
              <Label>Titre</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="F - Nouveau module" />
            </div>

            <div>
              <Label>Description</Label>
              <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
            </div>

            <div>
              <Label>Type de module</Label>
              <Select value={moduleType} onValueChange={(v) => handleTypeChange(v as "common" | "specific")}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="common">Tronc commun</SelectItem>
                  <SelectItem value="specific">Spécificité</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {moduleType === "specific" && (
              <div>
                <Label>Filière</Label>
                <Select value={specificFiliere} onValueChange={(v) => handleFiliereChange(v as any)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="taxi">Taxi</SelectItem>
                    <SelectItem value="vtc">VTC</SelectItem>
                    <SelectItem value="vmdtr">VMDTR</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            <div>
              <Label className="mb-2 block">Formations associées</Label>
              {moduleType === "common" && (
                <p className="text-xs text-muted-foreground mb-2 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  Un module tronc commun devrait être associé aux 3 formations initiales.
                </p>
              )}
              <div className="space-y-2 rounded-md border p-3">
                {formations.map((f) => (
                  <label key={f.id} className="flex items-center gap-2 cursor-pointer">
                    <Checkbox
                      checked={selectedFormationIds.includes(f.id)}
                      onCheckedChange={() => toggleFormation(f.id)}
                    />
                    <span className="text-sm">{f.name}</span>
                    <Badge variant="outline" className="text-xs ml-auto">{f.code}</Badge>
                  </label>
                ))}
                {formations.length === 0 && (
                  <p className="text-xs text-muted-foreground">Aucune formation trouvée. Exécutez d'abord le seed T3P.</p>
                )}
              </div>
            </div>

            <Button className="w-full" onClick={handleSave} disabled={saving}>
              {saving ? "Enregistrement…" : editingModule ? "Mettre à jour" : "Créer le module"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer le module ?</AlertDialogTitle>
            <AlertDialogDescription>
              Le module <strong>{deleteTarget?.title}</strong> et ses associations aux formations seront supprimés. Cette action est irréversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={deleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {deleting ? "Suppression…" : "Supprimer"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* PDF Preview Dialog */}
      <Dialog open={pdfPreviewOpen} onOpenChange={(open) => {
        if (!open && pdfPreviewUrl?.startsWith("blob:")) {
          URL.revokeObjectURL(pdfPreviewUrl);
        }
        if (!open) {
          setPdfPreviewUrl(null);
        }
        setPdfPreviewOpen(open);
      }}>
        <DialogContent className="max-w-4xl h-[85vh] flex flex-col p-0" aria-describedby="pdf-preview-desc">
          <div className="px-6 pt-6 pb-2 flex flex-col space-y-1.5">
            <DialogTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-primary" />
              {pdfPreviewTitle}
            </DialogTitle>
            <p id="pdf-preview-desc" className="text-sm text-muted-foreground">Aperçu du support de cours PDF</p>
          </div>
          <div className="flex-1 min-h-0 px-6 pb-6">
            {pdfPreviewLoading ? (
              <div className="flex items-center justify-center h-full">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
                <span className="ml-3 text-muted-foreground">Chargement du PDF…</span>
              </div>
            ) : pdfPreviewUrl ? (
              <div className="h-full flex flex-col gap-2">
                <div className="flex justify-end">
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1.5 text-xs"
                    onClick={() => window.open(pdfPreviewUrl, "_blank", "noopener,noreferrer")}
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Ouvrir dans un nouvel onglet
                  </Button>
                </div>
                {pdfPreviewUrl.startsWith("data:") || pdfPreviewUrl.startsWith("blob:") ? (
                  <embed
                    src={pdfPreviewUrl}
                    type="application/pdf"
                    className="flex-1 w-full rounded-lg border border-border"
                  />
                ) : (
                  <iframe
                    src={`https://mozilla.github.io/pdf.js/web/viewer.html?file=${encodeURIComponent(pdfPreviewUrl)}`}
                    className="flex-1 w-full rounded-lg border border-border"
                    title={`Aperçu ${pdfPreviewTitle}`}
                  />
                )}
              </div>
            ) : (
              <div className="flex items-center justify-center h-full text-muted-foreground">
                Aperçu indisponible
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
