import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import AppLayout from "@/components/AppLayout";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/hooks/use-toast";
import { Plus, Calendar, MapPin, Clock, Users, RefreshCw, Eye } from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { Skeleton } from "@/components/ui/skeleton";
import { DocumentJobsPanel } from "@/components/documents/DocumentJobsPanel";

interface Session {
  id: string;
  cohort_id: string;
  title: string;
  type: string;
  starts_at: string;
  ends_at: string;
  location: string | null;
  trainer_id: string | null;
  status: string;
  session_code: string | null;
  session_code_expires_at: string | null;
  created_at: string;
}

interface Cohort {
  id: string;
  name: string;
  formation_type: string;
}

const typeLabels: Record<string, string> = { theory: "Théorie", practice: "Pratique", exam_prep: "Prépa examen", admin: "Administratif" };
const statusColors: Record<string, string> = { scheduled: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200", done: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200", cancelled: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200" };

export default function AdminSessions() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterCohort, setFilterCohort] = useState(searchParams.get("cohort") || "all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [showCreate, setShowCreate] = useState(false);
  const [selectedSession, setSelectedSession] = useState<Session | null>(null);
  const [form, setForm] = useState({ title: "", cohort_id: "", type: "theory", starts_at: "", ends_at: "", location: "" });

  const fetchData = async () => {
    setLoading(true);
    const [sessRes, cohRes] = await Promise.all([
      supabase.from("training_sessions").select("*").order("starts_at", { ascending: false }),
      supabase.from("cohorts").select("id, name, formation_type"),
    ]);
    if (sessRes.data) setSessions(sessRes.data as Session[]);
    if (cohRes.data) setCohorts(cohRes.data);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  const filtered = sessions.filter(s => {
    if (filterCohort !== "all" && s.cohort_id !== filterCohort) return false;
    if (filterStatus !== "all" && s.status !== filterStatus) return false;
    return true;
  });

  const createSession = async () => {
    if (!form.title || !form.cohort_id || !form.starts_at || !form.ends_at) {
      toast({ title: "Champs requis manquants", variant: "destructive" });
      return;
    }
    const { error } = await supabase.from("training_sessions").insert({
      title: form.title,
      cohort_id: form.cohort_id,
      type: form.type,
      starts_at: form.starts_at,
      ends_at: form.ends_at,
      location: form.location || null,
      trainer_id: user?.id || null,
      created_by: user?.id || null,
    });
    if (error) { toast({ title: "Erreur", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Session créée" });
    setShowCreate(false);
    setForm({ title: "", cohort_id: "", type: "theory", starts_at: "", ends_at: "", location: "" });
    fetchData();
  };

  const generateCode = async (sessionId: string) => {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const expires = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    const { error } = await supabase.from("training_sessions").update({ session_code: code, session_code_expires_at: expires }).eq("id", sessionId);
    if (error) { toast({ title: "Erreur", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Code généré", description: `Code: ${code} (valide 10 min)` });
    fetchData();
  };

  const markDone = async (sessionId: string) => {
    const { error } = await supabase.from("training_sessions").update({ status: "done" }).eq("id", sessionId);
    if (error) { toast({ title: "Erreur", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Session terminée" });
    fetchData();
  };

  const getCohortName = (id: string) => cohorts.find(c => c.id === id)?.name || "—";

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Sessions de formation</h1>
            <p className="text-muted-foreground">Planning et gestion des sessions</p>
          </div>
          <Dialog open={showCreate} onOpenChange={setShowCreate}>
            <DialogTrigger asChild>
              <Button><Plus className="w-4 h-4 mr-2" />Nouvelle session</Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader><DialogTitle>Créer une session</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div><Label>Titre</Label><Input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} /></div>
                <div><Label>Cohorte</Label>
                  <Select value={form.cohort_id} onValueChange={v => setForm(f => ({ ...f, cohort_id: v }))}>
                    <SelectTrigger><SelectValue placeholder="Sélectionner" /></SelectTrigger>
                    <SelectContent>{cohorts.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div><Label>Type</Label>
                  <Select value={form.type} onValueChange={v => setForm(f => ({ ...f, type: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Object.entries(typeLabels).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div><Label>Début</Label><Input type="datetime-local" value={form.starts_at} onChange={e => setForm(f => ({ ...f, starts_at: e.target.value }))} /></div>
                  <div><Label>Fin</Label><Input type="datetime-local" value={form.ends_at} onChange={e => setForm(f => ({ ...f, ends_at: e.target.value }))} /></div>
                </div>
                <div><Label>Lieu (optionnel)</Label><Input value={form.location} onChange={e => setForm(f => ({ ...f, location: e.target.value }))} /></div>
                <Button onClick={createSession} className="w-full">Créer</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <div className="flex gap-3">
          <Select value={filterCohort} onValueChange={setFilterCohort}>
            <SelectTrigger className="w-48"><SelectValue placeholder="Cohorte" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Toutes les cohortes</SelectItem>
              {cohorts.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-40"><SelectValue placeholder="Statut" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous</SelectItem>
              <SelectItem value="scheduled">Planifiée</SelectItem>
              <SelectItem value="done">Terminée</SelectItem>
              <SelectItem value="cancelled">Annulée</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {loading ? (
          <div className="space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-16 w-full" />)}</div>
        ) : filtered.length === 0 ? (
          <Card><CardContent className="py-12 text-center text-muted-foreground"><Calendar className="w-12 h-12 mx-auto mb-4 opacity-50" /><p>Aucune session trouvée</p></CardContent></Card>
        ) : (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Session</TableHead>
                  <TableHead>Cohorte</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Lieu</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map(s => (
                  <TableRow key={s.id} className="cursor-pointer hover:bg-muted/50" onClick={() => setSelectedSession(s)}>
                    <TableCell className="font-medium">{s.title}</TableCell>
                    <TableCell>{getCohortName(s.cohort_id)}</TableCell>
                    <TableCell>{typeLabels[s.type] || s.type}</TableCell>
                    <TableCell className="text-sm">
                      <div>{format(new Date(s.starts_at), "dd MMM yyyy", { locale: fr })}</div>
                      <div className="text-muted-foreground">{format(new Date(s.starts_at), "HH:mm")} - {format(new Date(s.ends_at), "HH:mm")}</div>
                    </TableCell>
                    <TableCell>{s.location || "—"}</TableCell>
                    <TableCell><Badge className={statusColors[s.status] || ""}>{s.status === "scheduled" ? "Planifiée" : s.status === "done" ? "Terminée" : "Annulée"}</Badge></TableCell>
                    <TableCell>
                      {s.session_code && s.session_code_expires_at && new Date(s.session_code_expires_at) > new Date() ? (
                        <span className="font-mono font-bold text-primary">{s.session_code}</span>
                      ) : "—"}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1" onClick={e => e.stopPropagation()}>
                        {s.status === "scheduled" && (
                          <>
                            <Button size="sm" variant="outline" onClick={() => generateCode(s.id)} title="Générer code présence"><RefreshCw className="w-3 h-3" /></Button>
                            <Button size="sm" variant="outline" onClick={() => markDone(s.id)}>Terminer</Button>
                          </>
                        )}
                        <Button size="sm" variant="ghost" onClick={() => setSelectedSession(s)} title="Détails">
                          <Eye className="w-3 h-3" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}

        {/* Session detail dialog */}
        <Dialog open={!!selectedSession} onOpenChange={(open) => !open && setSelectedSession(null)}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{selectedSession?.title ?? "Session"}</DialogTitle>
            </DialogHeader>
            {selectedSession && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-muted-foreground">Cohorte :</span>{" "}
                    {getCohortName(selectedSession.cohort_id)}
                  </div>
                  <div>
                    <span className="text-muted-foreground">Type :</span>{" "}
                    {typeLabels[selectedSession.type] || selectedSession.type}
                  </div>
                  <div>
                    <span className="text-muted-foreground">Date :</span>{" "}
                    {format(new Date(selectedSession.starts_at), "dd MMM yyyy HH:mm", { locale: fr })} — {format(new Date(selectedSession.ends_at), "HH:mm")}
                  </div>
                  <div>
                    <span className="text-muted-foreground">Lieu :</span>{" "}
                    {selectedSession.location || "—"}
                  </div>
                </div>
                <DocumentJobsPanel
                  title="Documents générés"
                  contextType="session"
                  sessionId={selectedSession.id}
                />
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
}
