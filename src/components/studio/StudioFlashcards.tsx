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
import { downloadCSV } from "@/lib/exports";
import { Plus, Search, Download, Upload, Pencil, Eye, EyeOff } from "lucide-react";

interface Flashcard {
  id: string;
  front: string;
  back_essential: string;
  back_key_points: string[] | null;
  back_tip: string | null;
  back_trap: string | null;
  formation_type: string;
  module: string;
  status: string;
}

const statusColors: Record<string, string> = {
  published: "bg-success/10 text-success border-success/20",
  draft: "bg-warning/10 text-warning border-warning/20",
  archived: "bg-muted text-muted-foreground",
};

export default function StudioFlashcards() {
  const { user } = useAuth();
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [editOpen, setEditOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editItem, setEditItem] = useState<Partial<Flashcard> | null>(null);
  const [importData, setImportData] = useState<any[]>([]);

  const fetchAll = async () => {
    const { data } = await supabase.from("flashcards").select("id, front, back_essential, back_key_points, back_tip, back_trap, formation_type, module, status").order("sort_order");
    setCards((data as any[]) ?? []);
    setLoading(false);
  };

  useEffect(() => { fetchAll(); }, []);

  const filtered = useMemo(() => cards.filter(c => {
    if (search && !c.front.toLowerCase().includes(search.toLowerCase())) return false;
    if (filterStatus !== "all" && c.status !== filterStatus) return false;
    return true;
  }), [cards, search, filterStatus]);

  const openCreate = () => {
    setEditItem({ front: "", back_essential: "", back_key_points: [], back_tip: "", back_trap: "", formation_type: "vtc", module: "", status: "draft" });
    setEditOpen(true);
  };

  const save = async () => {
    if (!editItem?.front || !editItem.formation_type || !editItem.module) {
      toast({ title: "Champs requis manquants", variant: "destructive" }); return;
    }
    const payload = {
      front: editItem.front,
      back_essential: editItem.back_essential ?? "",
      back_key_points: editItem.back_key_points ?? [],
      back_tip: editItem.back_tip || null,
      back_trap: editItem.back_trap || null,
      formation_type: editItem.formation_type as any,
      module: editItem.module,
      status: editItem.status ?? "draft",
      updated_by: user?.id,
    };

    if (editItem.id) {
      const { error } = await supabase.from("flashcards").update(payload).eq("id", editItem.id);
      if (error) { toast({ title: "Erreur", description: error.message, variant: "destructive" }); return; }
      toast({ title: "Flashcard mise à jour" });
    } else {
      const { error } = await supabase.from("flashcards").insert(payload);
      if (error) { toast({ title: "Erreur", description: error.message, variant: "destructive" }); return; }
      toast({ title: "Flashcard créée" });
    }
    setEditOpen(false);
    fetchAll();
  };

  const togglePublish = async (c: Flashcard) => {
    const newStatus = c.status === "published" ? "draft" : "published";
    await supabase.from("flashcards").update({ status: newStatus, updated_by: user?.id }).eq("id", c.id);
    toast({ title: newStatus === "published" ? "Publié" : "Dépublié" });
    fetchAll();
  };

  const exportCSV = () => {
    downloadCSV(filtered.map(c => ({
      front: c.front, back_essential: c.back_essential, back_tip: c.back_tip ?? "", back_trap: c.back_trap ?? "",
      formation: c.formation_type, module: c.module, status: c.status,
    })), "flashcards_export");
  };

  const handleImportFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      const lines = text.split("\n").filter(l => l.trim());
      if (lines.length < 2) return;
      const headers = lines[0].split(",").map(h => h.trim().replace(/^"|"$/g, ""));
      const rows = lines.slice(1).map(line => {
        const vals = line.split(",").map(v => v.trim().replace(/^"|"$/g, ""));
        const obj: Record<string, string> = {};
        headers.forEach((h, i) => { obj[h] = vals[i] ?? ""; });
        return obj;
      });
      setImportData(rows);
    };
    reader.readAsText(file);
  };

  const executeImport = async () => {
    const rows = importData.map(r => ({
      front: r.front ?? "", back_essential: r.back_essential ?? "", back_tip: r.back_tip || null, back_trap: r.back_trap || null,
      formation_type: (r.formation ?? "vtc") as any, module: r.module ?? "", status: "draft" as const, updated_by: user?.id,
    })).filter(r => r.front.length > 0);
    if (!rows.length) { toast({ title: "Aucune flashcard valide", variant: "destructive" }); return; }
    const { error } = await supabase.from("flashcards").insert(rows as any);
    if (error) { toast({ title: "Erreur", description: error.message, variant: "destructive" }); return; }
    toast({ title: `${rows.length} flashcards importées` });
    setImportOpen(false); setImportData([]); fetchAll();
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
          </SelectContent>
        </Select>
        <Button size="sm" onClick={openCreate}><Plus className="w-4 h-4 mr-1" />Créer</Button>
        <Button size="sm" variant="outline" onClick={() => setImportOpen(true)}><Upload className="w-4 h-4 mr-1" />Import</Button>
        <Button size="sm" variant="outline" onClick={exportCSV}><Download className="w-4 h-4 mr-1" />Export</Button>
      </div>

      <div className="border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Recto</TableHead>
              <TableHead>Formation</TableHead>
              <TableHead>Module</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">Aucune flashcard</TableCell></TableRow>
            ) : filtered.slice(0, 50).map(c => (
              <TableRow key={c.id}>
                <TableCell className="font-medium text-sm max-w-[300px] truncate">{c.front}</TableCell>
                <TableCell><Badge variant="outline">{c.formation_type.toUpperCase()}</Badge></TableCell>
                <TableCell className="text-sm text-muted-foreground">{c.module}</TableCell>
                <TableCell><Badge variant="outline" className={statusColors[c.status] ?? ""}>{c.status === "published" ? "Publié" : "Brouillon"}</Badge></TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-1">
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => { setEditItem({ ...c }); setEditOpen(true); }}><Pencil className="w-3.5 h-3.5" /></Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => togglePublish(c)}>
                      {c.status === "published" ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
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
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editItem?.id ? "Modifier" : "Nouvelle flashcard"}</DialogTitle></DialogHeader>
          {editItem && (
            <div className="space-y-4">
              <div><Label>Recto (question) *</Label><Input value={editItem.front ?? ""} onChange={e => setEditItem({ ...editItem, front: e.target.value })} /></div>
              <div><Label>Essentiel *</Label><Textarea value={editItem.back_essential ?? ""} onChange={e => setEditItem({ ...editItem, back_essential: e.target.value })} rows={3} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Astuce</Label><Textarea value={editItem.back_tip ?? ""} onChange={e => setEditItem({ ...editItem, back_tip: e.target.value })} rows={2} /></div>
                <div><Label>Piège</Label><Textarea value={editItem.back_trap ?? ""} onChange={e => setEditItem({ ...editItem, back_trap: e.target.value })} rows={2} /></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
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
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setEditOpen(false)}>Annuler</Button>
                <Button onClick={save}>Enregistrer</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Import Dialog */}
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader><DialogTitle>Import CSV Flashcards</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">Colonnes : front, back_essential, back_tip, back_trap, formation, module</p>
            <Input type="file" accept=".csv" onChange={e => e.target.files?.[0] && handleImportFile(e.target.files[0])} />
            {importData.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-medium">{importData.length} lignes</p>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => { setImportOpen(false); setImportData([]); }}>Annuler</Button>
                  <Button onClick={executeImport}>Importer</Button>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
