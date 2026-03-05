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
import { Plus, Search, Pencil, Eye, EyeOff, Archive } from "lucide-react";

interface RevisionSheet {
  id: string;
  title: string;
  formation_type: string;
  module: string;
  status: string;
  essentiel: string;
  points_cles: string[];
  exemple_terrain: string | null;
  piege_examen: string | null;
  confusion: string | null;
  astuces: string | null;
  references_text: string | null;
  submodule_id: string | null;
}

const statusColors: Record<string, string> = {
  published: "bg-success/10 text-success border-success/20",
  draft: "bg-warning/10 text-warning border-warning/20",
  archived: "bg-muted text-muted-foreground",
};

export default function StudioRevisionSheets() {
  const { user } = useAuth();
  const [sheets, setSheets] = useState<RevisionSheet[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [editOpen, setEditOpen] = useState(false);
  const [editItem, setEditItem] = useState<Partial<RevisionSheet> | null>(null);

  const fetchAll = async () => {
    const { data } = await supabase.from("revision_sheets").select("*").order("created_at", { ascending: false });
    setSheets((data as any[]) ?? []);
    setLoading(false);
  };

  useEffect(() => { fetchAll(); }, []);

  const filtered = useMemo(() => {
    return sheets.filter(s => {
      if (search && !s.title.toLowerCase().includes(search.toLowerCase())) return false;
      if (filterStatus !== "all" && s.status !== filterStatus) return false;
      return true;
    });
  }, [sheets, search, filterStatus]);

  const openCreate = () => {
    setEditItem({ title: "", formation_type: "vtc", module: "", essentiel: "", points_cles: [], status: "draft" });
    setEditOpen(true);
  };

  const openEdit = (s: RevisionSheet) => { setEditItem({ ...s }); setEditOpen(true); };

  const save = async () => {
    if (!editItem?.title || !editItem.formation_type || !editItem.module) {
      toast({ title: "Champs requis manquants", variant: "destructive" }); return;
    }
    const payload = {
      title: editItem.title,
      formation_type: editItem.formation_type as any,
      module: editItem.module,
      essentiel: editItem.essentiel ?? "",
      points_cles: editItem.points_cles ?? [],
      exemple_terrain: editItem.exemple_terrain || null,
      piege_examen: editItem.piege_examen || null,
      confusion: editItem.confusion || null,
      astuces: editItem.astuces || null,
      references_text: editItem.references_text || null,
      submodule_id: editItem.submodule_id || null,
      status: editItem.status ?? "draft",
      updated_by: user?.id,
    };

    if (editItem.id) {
      const { error } = await supabase.from("revision_sheets").update(payload).eq("id", editItem.id);
      if (error) { toast({ title: "Erreur", description: error.message, variant: "destructive" }); return; }
      toast({ title: "Fiche mise à jour" });
    } else {
      const { error } = await supabase.from("revision_sheets").insert(payload);
      if (error) { toast({ title: "Erreur", description: error.message, variant: "destructive" }); return; }
      toast({ title: "Fiche créée" });
    }
    setEditOpen(false);
    fetchAll();
  };

  const togglePublish = async (s: RevisionSheet) => {
    const newStatus = s.status === "published" ? "draft" : "published";
    await supabase.from("revision_sheets").update({ status: newStatus, updated_by: user?.id }).eq("id", s.id);
    toast({ title: newStatus === "published" ? "Publié" : "Dépublié" });
    fetchAll();
  };

  if (loading) return <div className="space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-12" />)}</div>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Rechercher..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-[130px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous</SelectItem>
            <SelectItem value="published">Publié</SelectItem>
            <SelectItem value="draft">Brouillon</SelectItem>
            <SelectItem value="archived">Archivé</SelectItem>
          </SelectContent>
        </Select>
        <Button size="sm" onClick={openCreate}><Plus className="w-4 h-4 mr-1" />Créer</Button>
      </div>

      <div className="border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Titre</TableHead>
              <TableHead>Formation</TableHead>
              <TableHead>Module</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">Aucune fiche</TableCell></TableRow>
            ) : filtered.map(s => (
              <TableRow key={s.id}>
                <TableCell className="font-medium text-sm">{s.title}</TableCell>
                <TableCell><Badge variant="outline">{s.formation_type.toUpperCase()}</Badge></TableCell>
                <TableCell className="text-sm text-muted-foreground">{s.module}</TableCell>
                <TableCell><Badge variant="outline" className={statusColors[s.status] ?? ""}>{s.status === "published" ? "Publié" : s.status === "draft" ? "Brouillon" : "Archivé"}</Badge></TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-1">
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openEdit(s)}><Pencil className="w-3.5 h-3.5" /></Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => togglePublish(s)}>
                      {s.status === "published" ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editItem?.id ? "Modifier la fiche" : "Nouvelle fiche"}</DialogTitle>
          </DialogHeader>
          {editItem && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <Label>Titre *</Label>
                  <Input value={editItem.title ?? ""} onChange={e => setEditItem({ ...editItem, title: e.target.value })} />
                </div>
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
                <div>
                  <Label>Module *</Label>
                  <Input value={editItem.module ?? ""} onChange={e => setEditItem({ ...editItem, module: e.target.value })} />
                </div>
              </div>
              <div>
                <Label>Essentiel</Label>
                <Textarea value={editItem.essentiel ?? ""} onChange={e => setEditItem({ ...editItem, essentiel: e.target.value })} rows={3} />
              </div>
              <div>
                <Label>Points clés (un par ligne)</Label>
                <Textarea value={(editItem.points_cles ?? []).join("\n")} onChange={e => setEditItem({ ...editItem, points_cles: e.target.value.split("\n").filter(l => l.trim()) })} rows={3} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Exemple terrain</Label><Textarea value={editItem.exemple_terrain ?? ""} onChange={e => setEditItem({ ...editItem, exemple_terrain: e.target.value })} rows={2} /></div>
                <div><Label>Piège examen</Label><Textarea value={editItem.piege_examen ?? ""} onChange={e => setEditItem({ ...editItem, piege_examen: e.target.value })} rows={2} /></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Confusion fréquente</Label><Textarea value={editItem.confusion ?? ""} onChange={e => setEditItem({ ...editItem, confusion: e.target.value })} rows={2} /></div>
                <div><Label>Astuces</Label><Textarea value={editItem.astuces ?? ""} onChange={e => setEditItem({ ...editItem, astuces: e.target.value })} rows={2} /></div>
              </div>
              <div><Label>Références</Label><Input value={editItem.references_text ?? ""} onChange={e => setEditItem({ ...editItem, references_text: e.target.value })} /></div>
              <div>
                <Label>Statut</Label>
                <Select value={editItem.status ?? "draft"} onValueChange={v => setEditItem({ ...editItem, status: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">Brouillon</SelectItem>
                    <SelectItem value="published">Publié</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setEditOpen(false)}>Annuler</Button>
                <Button onClick={save}>Enregistrer</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
