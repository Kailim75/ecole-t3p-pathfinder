import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import AppLayout from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DocumentJobsPanel } from "@/components/documents/DocumentJobsPanel";
import { ArrowLeft, Save, User, FileText } from "lucide-react";
import { toast } from "@/hooks/use-toast";

const STATUSES: Array<{ value: string; label: string }> = [
  { value: "new", label: "Nouveau" },
  { value: "contacted", label: "Contacté" },
  { value: "qualified", label: "Qualifié" },
  { value: "converted", label: "Converti" },
  { value: "archived", label: "Archivé" },
];

const STATUS_LABELS: Record<string, string> = STATUSES.reduce((acc, s) => {
  acc[s.value] = s.label;
  return acc;
}, {} as Record<string, string>);

export default function ProspectDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [prospect, setProspect] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    full_name: "", phone: "", email: "", city: "", notes: "", status: "new", source: "",
  });

  const fetchProspect = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("prospects" as any)
      .select("*")
      .eq("id", id!)
      .single();
    if (error || !data) {
      toast({ title: "Prospect introuvable", variant: "destructive" });
      navigate("/admin/prospects");
      return;
    }
    const d = data as any;
    setProspect(d);
    setForm({
      full_name: d.full_name || "",
      phone: d.phone || "",
      email: d.email || "",
      city: d.city || "",
      notes: d.notes || "",
      status: d.status || "new",
      source: d.source || "",
    });
    setLoading(false);
  };

  useEffect(() => {
    if (id) fetchProspect();
  }, [id]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const { error } = await supabase
        .from("prospects" as any)
        .update({
          full_name: form.full_name || null,
          phone: form.phone || null,
          email: form.email || null,
          city: form.city || null,
          notes: form.notes || null,
          status: form.status,
          source: form.source || null,
        })
        .eq("id", id!);
      if (error) throw error;
      toast({ title: "Prospect mis à jour" });
      fetchProspect();
    } catch (e: any) {
      toast({ title: "Erreur", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/admin/prospects")}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="flex-1">
            <h1 className="text-2xl font-bold">{prospect?.full_name || "Prospect sans nom"}</h1>
            <Badge variant="outline">{STATUS_LABELS[prospect?.status] ?? prospect?.status}</Badge>
          </div>
        </div>

        <Tabs defaultValue="infos" className="w-full">
          <TabsList>
            <TabsTrigger value="infos" className="gap-1.5">
              <User className="w-4 h-4" />
              Infos
            </TabsTrigger>
            <TabsTrigger value="documents" className="gap-1.5">
              <FileText className="w-4 h-4" />
              Documents
            </TabsTrigger>
          </TabsList>

          <TabsContent value="infos">
            <Card>
              <CardHeader>
                <CardTitle>Informations du prospect</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label>Nom complet</Label>
                    <Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
                  </div>
                  <div>
                    <Label>Statut</Label>
                    <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {STATUSES.map((s) => (
                          <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Téléphone</Label>
                    <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                  </div>
                  <div>
                    <Label>Email</Label>
                    <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                  </div>
                  <div>
                    <Label>Ville</Label>
                    <Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
                  </div>
                  <div>
                    <Label>Source</Label>
                    <Input value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} />
                  </div>
                </div>
                <div>
                  <Label>Notes</Label>
                  <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={4} />
                </div>
                <Button onClick={handleSave} disabled={saving}>
                  <Save className="w-4 h-4 mr-2" />
                  {saving ? "Enregistrement…" : "Enregistrer"}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="documents">
            <DocumentJobsPanel
              title="Documents générés"
              contextType="prospect"
              prospectId={id}
            />
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
