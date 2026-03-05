import { useState, useEffect } from "react";
import AppLayout from "@/components/AppLayout";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Package, Trash2 } from "lucide-react";

interface Pack {
  id: string;
  name: string;
  description: string | null;
  scope: string;
  created_at: string;
}

export default function PlatformPacks() {
  const { user } = useAuth();
  const [packs, setPacks] = useState<Pack[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: "", description: "" });

  const fetchPacks = async () => {
    setLoading(true);
    const { data } = await supabase.from("content_packs").select("*").order("created_at", { ascending: false });
    if (data) setPacks(data as Pack[]);
    setLoading(false);
  };

  useEffect(() => { fetchPacks(); }, []);

  const createPack = async () => {
    if (!form.name) { toast({ title: "Nom requis", variant: "destructive" }); return; }
    const { error } = await supabase.from("content_packs").insert({
      name: form.name,
      description: form.description || null,
      scope: "global",
      created_by: user?.id,
    });
    if (error) { toast({ title: "Erreur", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Pack créé" });
    setShowCreate(false);
    setForm({ name: "", description: "" });
    fetchPacks();
  };

  const deletePack = async (id: string) => {
    await supabase.from("content_packs").delete().eq("id", id);
    toast({ title: "Pack supprimé" });
    setPacks(p => p.filter(x => x.id !== id));
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Packs de contenus</h1>
            <p className="text-muted-foreground">Gestion des packs réutilisables</p>
          </div>
          <Dialog open={showCreate} onOpenChange={setShowCreate}>
            <DialogTrigger asChild>
              <Button><Plus className="w-4 h-4 mr-2" />Nouveau pack</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Créer un pack</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div><Label>Nom</Label><Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="T3P Base" /></div>
                <div><Label>Description</Label><Textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Pack complet..." /></div>
                <Button onClick={createPack} className="w-full">Créer</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {loading ? (
          <div className="space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-16 w-full" />)}</div>
        ) : packs.length === 0 ? (
          <Card><CardContent className="py-12 text-center text-muted-foreground"><Package className="w-12 h-12 mx-auto mb-4 opacity-50" /><p>Aucun pack</p></CardContent></Card>
        ) : (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nom</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Scope</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {packs.map(p => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{p.name}</TableCell>
                    <TableCell className="text-sm text-muted-foreground max-w-xs truncate">{p.description || "—"}</TableCell>
                    <TableCell><Badge variant="outline">{p.scope}</Badge></TableCell>
                    <TableCell>
                      <Button size="sm" variant="ghost" onClick={() => deletePack(p.id)}>
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>
    </AppLayout>
  );
}
