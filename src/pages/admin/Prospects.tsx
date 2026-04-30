import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import AppLayout from "@/components/AppLayout";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Search, UserPlus, ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

const STATUS_OPTIONS = [
  { value: "all", label: "Tous" },
  { value: "new", label: "Nouveau" },
  { value: "contacted", label: "Contacté" },
  { value: "qualified", label: "Qualifié" },
  { value: "converted", label: "Converti" },
  { value: "archived", label: "Archivé" },
];

const STATUS_LABELS: Record<string, string> = {
  new: "Nouveau",
  contacted: "Contacté",
  qualified: "Qualifié",
  converted: "Converti",
  archived: "Archivé",
};

const statusVariant = (s: string) => {
  switch (s) {
    case "new": return "default";
    case "contacted": return "secondary";
    case "qualified": return "outline";
    case "converted": return "default";
    case "archived": return "secondary";
    default: return "outline";
  }
};

type SortColumn = "full_name" | "phone" | "email" | "status" | "created_at";
type SortDir = "asc" | "desc";

export default function AdminProspects() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [prospects, setProspects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ full_name: "", phone: "", email: "", city: "", notes: "", source: "" });
  const [sortColumn, setSortColumn] = useState<SortColumn>("created_at");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const fetchProspects = async () => {
    setLoading(true);
    try {
      const { data: profile } = await supabase
        .from("profiles")
        .select("org_id")
        .eq("user_id", user?.id ?? "")
        .single();

      if (!profile?.org_id) return;

      const { data, error } = await supabase
        .from("prospects" as any)
        .select("*")
        .eq("org_id", profile.org_id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setProspects(data ?? []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.id) fetchProspects();
  }, [user?.id]);

  const counts = STATUS_OPTIONS.reduce((acc, s) => {
    acc[s.value] = s.value === "all" ? prospects.length : prospects.filter((p: any) => p.status === s.value).length;
    return acc;
  }, {} as Record<string, number>);

  const filtered = prospects.filter((p: any) => {
    if (statusFilter !== "all" && p.status !== statusFilter) return false;
    if (!search) return true;
    const s = search.toLowerCase();
    return (
      p.full_name?.toLowerCase().includes(s) ||
      p.phone?.toLowerCase().includes(s) ||
      p.email?.toLowerCase().includes(s)
    );
  });

  const sorted = [...filtered].sort((a: any, b: any) => {
    const av = a[sortColumn] ?? "";
    const bv = b[sortColumn] ?? "";
    if (av === bv) return 0;
    const cmp = av < bv ? -1 : 1;
    return sortDir === "asc" ? cmp : -cmp;
  });

  const toggleSort = (col: SortColumn) => {
    if (sortColumn === col) {
      setSortDir(sortDir === "asc" ? "desc" : "asc");
    } else {
      setSortColumn(col);
      setSortDir(col === "created_at" ? "desc" : "asc");
    }
  };

  const SortIcon = ({ col }: { col: SortColumn }) => {
    if (sortColumn !== col) return <ArrowUpDown className="w-3 h-3 opacity-40" />;
    return sortDir === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />;
  };

  const handleCreate = async () => {
    setCreating(true);
    try {
      const { data: profile } = await supabase
        .from("profiles")
        .select("org_id")
        .eq("user_id", user?.id ?? "")
        .single();

      if (!profile?.org_id) throw new Error("Org not found");

      const { error } = await supabase.from("prospects" as any).insert({
        org_id: profile.org_id,
        full_name: form.full_name || null,
        phone: form.phone || null,
        email: form.email || null,
        city: form.city || null,
        notes: form.notes || null,
        source: form.source || null,
      });

      if (error) throw error;
      toast({ title: "Prospect créé" });
      setShowCreate(false);
      setForm({ full_name: "", phone: "", email: "", city: "", notes: "", source: "" });
      fetchProspects();
    } catch (e: any) {
      toast({ title: "Erreur", description: e.message, variant: "destructive" });
    } finally {
      setCreating(false);
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Prospects</h1>
            <p className="text-muted-foreground">Gestion des prospects de votre centre</p>
          </div>
          <Button onClick={() => setShowCreate(true)}>
            <UserPlus className="w-4 h-4 mr-2" />
            Nouveau prospect
          </Button>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Rechercher par nom, téléphone ou email…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
              <div className="flex gap-2 flex-wrap">
                {STATUS_OPTIONS.map((s) => (
                  <Badge
                    key={s.value}
                    variant={statusFilter === s.value ? "default" : "outline"}
                    className="cursor-pointer gap-1.5"
                    onClick={() => setStatusFilter(s.value)}
                  >
                    {s.label}
                    <span className={`tabular-nums text-[10px] ${statusFilter === s.value ? "opacity-90" : "text-muted-foreground"}`}>
                      {counts[s.value] ?? 0}
                    </span>
                  </Badge>
                ))}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-center text-muted-foreground py-8">Chargement…</p>
            ) : sorted.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">Aucun prospect trouvé.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>
                      <button
                        onClick={() => toggleSort("full_name")}
                        className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors"
                      >
                        Nom <SortIcon col="full_name" />
                      </button>
                    </TableHead>
                    <TableHead>
                      <button
                        onClick={() => toggleSort("phone")}
                        className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors"
                      >
                        Téléphone <SortIcon col="phone" />
                      </button>
                    </TableHead>
                    <TableHead>
                      <button
                        onClick={() => toggleSort("email")}
                        className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors"
                      >
                        Email <SortIcon col="email" />
                      </button>
                    </TableHead>
                    <TableHead>
                      <button
                        onClick={() => toggleSort("status")}
                        className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors"
                      >
                        Statut <SortIcon col="status" />
                      </button>
                    </TableHead>
                    <TableHead>
                      <button
                        onClick={() => toggleSort("created_at")}
                        className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors"
                      >
                        Créé le <SortIcon col="created_at" />
                      </button>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sorted.map((p: any) => (
                    <TableRow
                      key={p.id}
                      className="cursor-pointer"
                      onClick={() => navigate(`/admin/prospects/${p.id}`)}
                    >
                      <TableCell className="font-medium">{p.full_name || "—"}</TableCell>
                      <TableCell>{p.phone || "—"}</TableCell>
                      <TableCell>{p.email || "—"}</TableCell>
                      <TableCell>
                        <Badge variant={statusVariant(p.status)}>{STATUS_LABELS[p.status] ?? p.status}</Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm">
                        {format(new Date(p.created_at), "dd MMM yyyy", { locale: fr })}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nouveau prospect</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Nom complet</Label>
              <Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Téléphone</Label>
                <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div>
                <Label>Email</Label>
                <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Ville</Label>
                <Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
              </div>
              <div>
                <Label>Source</Label>
                <Input placeholder="ex: site web, recommandation…" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} />
              </div>
            </div>
            <div>
              <Label>Notes</Label>
              <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>Annuler</Button>
            <Button onClick={handleCreate} disabled={creating}>
              {creating ? "Création…" : "Créer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
