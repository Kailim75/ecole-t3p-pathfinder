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
import { toast } from "@/hooks/use-toast";
import { Plus, Search, Pencil, Eye, EyeOff, FileText, Download } from "lucide-react";

interface CourseResource {
  id: string;
  title: string;
  formation_type: string;
  module: string;
  resource_type: string;
  storage_path: string;
  status: string;
}

const statusColors: Record<string, string> = {
  published: "bg-success/10 text-success border-success/20",
  draft: "bg-warning/10 text-warning border-warning/20",
  archived: "bg-muted text-muted-foreground",
};

export default function StudioResources() {
  const { user } = useAuth();
  const [resources, setResources] = useState<CourseResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [editOpen, setEditOpen] = useState(false);
  const [editItem, setEditItem] = useState<Partial<CourseResource> & { file?: File | null }>({});
  const [uploading, setUploading] = useState(false);

  const fetchAll = async () => {
    const { data } = await supabase.from("course_resources").select("*").order("created_at", { ascending: false });
    setResources((data as any[]) ?? []);
    setLoading(false);
  };

  useEffect(() => { fetchAll(); }, []);

  const filtered = useMemo(() => resources.filter(r => {
    if (search && !r.title.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  }), [resources, search]);

  const openCreate = () => {
    setEditItem({ title: "", formation_type: "vtc", module: "", resource_type: "pdf", status: "draft", file: null });
    setEditOpen(true);
  };

  const save = async () => {
    if (!editItem.title || !editItem.formation_type || !editItem.module) {
      toast({ title: "Champs requis manquants", variant: "destructive" }); return;
    }

    let storagePath = editItem.storage_path ?? "";

    // Upload file if new
    if (editItem.file) {
      setUploading(true);
      const ext = editItem.file.name.split(".").pop();
      const path = `resources/${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;
      const { error: uploadErr } = await supabase.storage.from("course-assets").upload(path, editItem.file);
      setUploading(false);
      if (uploadErr) { toast({ title: "Erreur upload", description: uploadErr.message, variant: "destructive" }); return; }
      storagePath = path;
    }

    if (!storagePath && !editItem.id) {
      toast({ title: "Fichier requis", variant: "destructive" }); return;
    }

    const payload = {
      title: editItem.title,
      formation_type: editItem.formation_type as any,
      module: editItem.module,
      resource_type: editItem.resource_type ?? "pdf",
      storage_path: storagePath,
      status: editItem.status ?? "draft",
      updated_by: user?.id,
    };

    if (editItem.id) {
      const { error } = await supabase.from("course_resources").update(payload).eq("id", editItem.id);
      if (error) { toast({ title: "Erreur", description: error.message, variant: "destructive" }); return; }
      toast({ title: "Ressource mise à jour" });
    } else {
      const { error } = await supabase.from("course_resources").insert(payload);
      if (error) { toast({ title: "Erreur", description: error.message, variant: "destructive" }); return; }
      toast({ title: "Ressource créée" });
    }
    setEditOpen(false);
    fetchAll();
  };

  const togglePublish = async (r: CourseResource) => {
    const newStatus = r.status === "published" ? "draft" : "published";
    await supabase.from("course_resources").update({ status: newStatus, updated_by: user?.id }).eq("id", r.id);
    toast({ title: newStatus === "published" ? "Publié" : "Dépublié" });
    fetchAll();
  };

  const getSignedUrl = async (path: string) => {
    const { data } = await supabase.storage.from("course-assets").createSignedUrl(path, 300);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank");
    else toast({ title: "Erreur d'accès au fichier", variant: "destructive" });
  };

  if (loading) return <div className="space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-12" />)}</div>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Rechercher..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Button size="sm" onClick={openCreate}><Plus className="w-4 h-4 mr-1" />Ajouter</Button>
      </div>

      <div className="border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Titre</TableHead>
              <TableHead>Formation</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">Aucune ressource</TableCell></TableRow>
            ) : filtered.map(r => (
              <TableRow key={r.id}>
                <TableCell className="font-medium text-sm">{r.title}</TableCell>
                <TableCell><Badge variant="outline">{r.formation_type.toUpperCase()}</Badge></TableCell>
                <TableCell className="text-sm">{r.resource_type.toUpperCase()}</TableCell>
                <TableCell><Badge variant="outline" className={statusColors[r.status] ?? ""}>{r.status === "published" ? "Publié" : "Brouillon"}</Badge></TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-1">
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => getSignedUrl(r.storage_path)}><Download className="w-3.5 h-3.5" /></Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => { setEditItem({ ...r }); setEditOpen(true); }}><Pencil className="w-3.5 h-3.5" /></Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => togglePublish(r)}>
                      {r.status === "published" ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader><DialogTitle>{editItem.id ? "Modifier" : "Nouvelle ressource"}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label>Titre *</Label><Input value={editItem.title ?? ""} onChange={e => setEditItem({ ...editItem, title: e.target.value })} /></div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label>Formation *</Label>
                <Select value={editItem.formation_type ?? "vtc"} onValueChange={v => setEditItem({ ...editItem, formation_type: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="taxi">Taxi</SelectItem>
                    <SelectItem value="vtc">VTC</SelectItem>
                    <SelectItem value="vmdtr">VMDTR</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div><Label>Module *</Label><Input value={editItem.module ?? ""} onChange={e => setEditItem({ ...editItem, module: e.target.value })} /></div>
              <div>
                <Label>Type</Label>
                <Select value={editItem.resource_type ?? "pdf"} onValueChange={v => setEditItem({ ...editItem, resource_type: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pdf">PDF</SelectItem>
                    <SelectItem value="image">Image</SelectItem>
                    <SelectItem value="video">Vidéo</SelectItem>
                    <SelectItem value="other">Autre</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label>Fichier {!editItem.id && "*"}</Label>
              <Input type="file" onChange={e => setEditItem({ ...editItem, file: e.target.files?.[0] ?? null })} />
              {editItem.storage_path && <p className="text-xs text-muted-foreground mt-1">Fichier actuel : {editItem.storage_path}</p>}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEditOpen(false)}>Annuler</Button>
              <Button onClick={save} disabled={uploading}>{uploading ? "Upload..." : "Enregistrer"}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
