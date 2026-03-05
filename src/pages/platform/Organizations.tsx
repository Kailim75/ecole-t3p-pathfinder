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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Building2 } from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

interface Org {
  id: string;
  name: string;
  slug: string;
  status: string;
  plan_key: string;
  max_learners: number;
  max_storage_gb: number;
  max_emails_per_day: number;
  created_at: string;
}

const statusColors: Record<string, string> = {
  active: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  suspended: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  trial: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  cancelled: "bg-muted text-muted-foreground",
};

export default function PlatformOrganizations() {
  const { user } = useAuth();
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: "", slug: "", plan_key: "basic" });

  const fetchOrgs = async () => {
    setLoading(true);
    const { data } = await supabase.from("organizations").select("*").order("created_at", { ascending: false });
    if (data) setOrgs(data as Org[]);
    setLoading(false);
  };

  useEffect(() => { fetchOrgs(); }, []);

  const createOrg = async () => {
    if (!form.name || !form.slug) { toast({ title: "Nom et slug requis", variant: "destructive" }); return; }
    const { error } = await supabase.from("organizations").insert({
      name: form.name,
      slug: form.slug.toLowerCase().replace(/[^a-z0-9-]/g, ""),
      plan_key: form.plan_key,
    });
    if (error) { toast({ title: "Erreur", description: error.message, variant: "destructive" }); return; }
    // Create default branding
    const { data: newOrg } = await supabase.from("organizations").select("id").eq("slug", form.slug.toLowerCase()).single();
    if (newOrg) {
      await supabase.from("org_branding").insert({ org_id: newOrg.id, email_from_name: form.name });
    }
    toast({ title: "Centre créé" });
    setShowCreate(false);
    setForm({ name: "", slug: "", plan_key: "basic" });
    fetchOrgs();
  };

  const toggleStatus = async (org: Org) => {
    const newStatus = org.status === "active" ? "suspended" : "active";
    await supabase.from("organizations").update({ status: newStatus }).eq("id", org.id);
    toast({ title: newStatus === "active" ? "Centre activé" : "Centre suspendu" });
    fetchOrgs();
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Centres de formation</h1>
            <p className="text-muted-foreground">Gestion des organisations de la plateforme</p>
          </div>
          <Dialog open={showCreate} onOpenChange={setShowCreate}>
            <DialogTrigger asChild>
              <Button><Plus className="w-4 h-4 mr-2" />Nouveau centre</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Créer un centre</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div><Label>Nom</Label><Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="École ABC" /></div>
                <div><Label>Slug (URL)</Label><Input value={form.slug} onChange={e => setForm(f => ({ ...f, slug: e.target.value }))} placeholder="ecole-abc" /></div>
                <div><Label>Plan</Label>
                  <Select value={form.plan_key} onValueChange={v => setForm(f => ({ ...f, plan_key: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="basic">Basic (50 apprenants)</SelectItem>
                      <SelectItem value="pro">Pro (200 apprenants)</SelectItem>
                      <SelectItem value="premium">Premium (500 apprenants)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button onClick={createOrg} className="w-full">Créer</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {loading ? (
          <div className="space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-16 w-full" />)}</div>
        ) : orgs.length === 0 ? (
          <Card><CardContent className="py-12 text-center text-muted-foreground"><Building2 className="w-12 h-12 mx-auto mb-4 opacity-50" /><p>Aucun centre</p></CardContent></Card>
        ) : (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Centre</TableHead>
                  <TableHead>Slug</TableHead>
                  <TableHead>Plan</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead>Limites</TableHead>
                  <TableHead>Créé le</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orgs.map(o => (
                  <TableRow key={o.id}>
                    <TableCell className="font-medium">{o.name}</TableCell>
                    <TableCell className="font-mono text-sm">{o.slug}</TableCell>
                    <TableCell><Badge variant="outline">{o.plan_key}</Badge></TableCell>
                    <TableCell><Badge className={statusColors[o.status] || ""}>{o.status}</Badge></TableCell>
                    <TableCell className="text-sm text-muted-foreground">{o.max_learners} apprenants · {o.max_storage_gb}GB · {o.max_emails_per_day} emails/j</TableCell>
                    <TableCell className="text-sm">{format(new Date(o.created_at), "dd/MM/yyyy", { locale: fr })}</TableCell>
                    <TableCell>
                      <Button size="sm" variant={o.status === "active" ? "destructive" : "default"} onClick={() => toggleStatus(o)}>
                        {o.status === "active" ? "Suspendre" : "Activer"}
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
