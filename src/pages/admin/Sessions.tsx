import { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import AppLayout from "@/components/AppLayout";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "@/hooks/use-toast";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { DocumentJobsPanel } from "@/components/documents/DocumentJobsPanel";
import {
  Plus, Calendar, MapPin, Clock, Users, RefreshCw, Eye, Copy,
  CheckCircle2, XCircle, AlertTriangle, Zap, ChevronRight,
  BookOpen, GraduationCap, Settings, FileText
} from "lucide-react";
import { format, isPast, isFuture, isToday, differenceInMinutes } from "date-fns";
import { fr } from "date-fns/locale";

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
  org_id: string | null;
}

interface Cohort {
  id: string;
  name: string;
  formation_type: string;
}

const typeLabels: Record<string, string> = {
  theory: "Théorie",
  practice: "Pratique",
  exam_prep: "Prépa examen",
  admin: "Administratif",
};

const typeIcons: Record<string, React.ReactNode> = {
  theory: <BookOpen className="w-3.5 h-3.5" />,
  practice: <Zap className="w-3.5 h-3.5" />,
  exam_prep: <GraduationCap className="w-3.5 h-3.5" />,
  admin: <Settings className="w-3.5 h-3.5" />,
};

export default function AdminSessions() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterCohort, setFilterCohort] = useState(searchParams.get("cohort") || "all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [showCreate, setShowCreate] = useState(false);
  const [selectedSession, setSelectedSession] = useState<Session | null>(null);
  const [confirmClose, setConfirmClose] = useState<Session | null>(null);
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

  const { todaySessions, upcomingSessions, pastSessions } = useMemo(() => {
    const today: Session[] = [];
    const upcoming: Session[] = [];
    const past: Session[] = [];
    filtered.forEach(s => {
      if (s.status === "cancelled") { past.push(s); return; }
      const start = new Date(s.starts_at);
      const end = new Date(s.ends_at);
      if (isToday(start) || isToday(end)) today.push(s);
      else if (isFuture(start)) upcoming.push(s);
      else past.push(s);
    });
    today.sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime());
    upcoming.sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime());
    past.sort((a, b) => new Date(b.starts_at).getTime() - new Date(a.starts_at).getTime());
    return { todaySessions: today, upcomingSessions: upcoming, pastSessions: past };
  }, [filtered]);

  // KPIs
  const totalScheduled = sessions.filter(s => s.status === "scheduled").length;
  const totalDone = sessions.filter(s => s.status === "done").length;
  const todayCount = todaySessions.length;
  const needsAction = sessions.filter(s => s.status === "scheduled" && isPast(new Date(s.ends_at))).length;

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
    toast({ title: "Session créée ✓" });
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
    toast({ title: "Session terminée ✓" });
    fetchData();
  };

  const requestClose = (s: Session) => setConfirmClose(s);

  const copyCode = async (code: string | null) => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      toast({ title: "Code copié", description: code });
    } catch {
      toast({ title: "Impossible de copier", variant: "destructive" });
    }
  };

  const getCohortName = (id: string) => cohorts.find(c => c.id === id)?.name || "—";

  const isLive = (s: Session) => {
    const now = new Date();
    return s.status === "scheduled" && new Date(s.starts_at) <= now && new Date(s.ends_at) >= now;
  };

  const hasActiveCode = (s: Session) =>
    !!s.session_code && !!s.session_code_expires_at && new Date(s.session_code_expires_at) > new Date();

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* ── Premium Header ── */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
              <Calendar className="w-3.5 h-3.5" />
              <span>Administration</span>
              <ChevronRight className="w-3 h-3" />
              <span className="text-foreground font-medium">Sessions</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight">Sessions de formation</h1>
            <p className="text-muted-foreground text-sm mt-0.5">
              Planning, émargement et suivi opérationnel
            </p>
          </div>
          <Dialog open={showCreate} onOpenChange={setShowCreate}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="w-4 h-4" />Nouvelle session
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader><DialogTitle>Créer une session</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Titre</Label>
                  <Input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Ex: Session théorie module 1" />
                </div>
                <div className="space-y-1.5">
                  <Label>Cohorte</Label>
                  <Select value={form.cohort_id} onValueChange={v => setForm(f => ({ ...f, cohort_id: v }))}>
                    <SelectTrigger><SelectValue placeholder="Sélectionner une cohorte" /></SelectTrigger>
                    <SelectContent>{cohorts.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Type</Label>
                  <Select value={form.type} onValueChange={v => setForm(f => ({ ...f, type: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Object.entries(typeLabels).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5"><Label>Début</Label><Input type="datetime-local" value={form.starts_at} onChange={e => setForm(f => ({ ...f, starts_at: e.target.value }))} /></div>
                  <div className="space-y-1.5"><Label>Fin</Label><Input type="datetime-local" value={form.ends_at} onChange={e => setForm(f => ({ ...f, ends_at: e.target.value }))} /></div>
                </div>
                <div className="space-y-1.5"><Label>Lieu (optionnel)</Label><Input value={form.location} onChange={e => setForm(f => ({ ...f, location: e.target.value }))} placeholder="Salle, adresse..." /></div>
                <Button onClick={createSession} className="w-full">Créer la session</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* ── KPI Row ── */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: "Aujourd'hui", value: todayCount, icon: Zap, accent: todayCount > 0 },
            { label: "Planifiées", value: totalScheduled, icon: Calendar, accent: false },
            { label: "Terminées", value: totalDone, icon: CheckCircle2, accent: false },
            { label: "Action requise", value: needsAction, icon: AlertTriangle, accent: needsAction > 0 },
          ].map(kpi => (
            <Card key={kpi.label} className={kpi.accent ? "border-primary/30 bg-primary/5" : ""}>
              <CardContent className="py-4 px-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground font-medium">{kpi.label}</p>
                    <p className="text-2xl font-bold mt-0.5">{kpi.value}</p>
                  </div>
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${kpi.accent ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>
                    <kpi.icon className="w-4.5 h-4.5" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* ── Filters ── */}
        <div className="flex flex-wrap gap-3">
          <Select value={filterCohort} onValueChange={setFilterCohort}>
            <SelectTrigger className="w-52"><SelectValue placeholder="Cohorte" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Toutes les cohortes</SelectItem>
              {cohorts.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-44"><SelectValue placeholder="Statut" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous les statuts</SelectItem>
              <SelectItem value="scheduled">Planifiée</SelectItem>
              <SelectItem value="done">Terminée</SelectItem>
              <SelectItem value="cancelled">Annulée</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* ── Loading ── */}
        {loading && (
          <div className="space-y-3">
            {[1, 2, 3].map(i => <Skeleton key={i} className="h-28 w-full rounded-xl" />)}
          </div>
        )}

        {/* ── Empty ── */}
        {!loading && filtered.length === 0 && (
          <EmptyState
            icon={<Calendar className="w-7 h-7 text-muted-foreground" />}
            title="Aucune session trouvée"
            description="Créez votre première session de formation pour commencer le suivi des présences."
            actionLabel="Créer une session"
            onAction={() => setShowCreate(true)}
          />
        )}

        {/* ── Needs Action Alert ── */}
        {!loading && needsAction > 0 && (
          <Card className="border-secondary/40 bg-secondary/5">
            <CardContent className="py-3 px-4 flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-secondary/10 flex items-center justify-center">
                <AlertTriangle className="w-4 h-4 text-secondary" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold">{needsAction} session{needsAction > 1 ? "s" : ""} non clôturée{needsAction > 1 ? "s" : ""}</p>
                <p className="text-xs text-muted-foreground">Des sessions passées sont encore au statut « Planifiée ». Pensez à les terminer.</p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* ── Today ── */}
        {!loading && todaySessions.length > 0 && (
          <SessionSection
            title="Aujourd'hui"
            sessions={todaySessions}
            getCohortName={getCohortName}
            isLive={isLive}
            hasActiveCode={hasActiveCode}
            generateCode={generateCode}
            requestClose={requestClose}
            copyCode={copyCode}
            onSelect={setSelectedSession}
          />
        )}

        {/* ── Upcoming ── */}
        {!loading && upcomingSessions.length > 0 && (
          <SessionSection
            title="À venir"
            sessions={upcomingSessions}
            getCohortName={getCohortName}
            isLive={isLive}
            hasActiveCode={hasActiveCode}
            generateCode={generateCode}
            requestClose={requestClose}
            copyCode={copyCode}
            onSelect={setSelectedSession}
          />
        )}

        {/* ── Past ── */}
        {!loading && pastSessions.length > 0 && (
          <SessionSection
            title="Sessions passées"
            sessions={pastSessions.slice(0, 20)}
            getCohortName={getCohortName}
            isLive={isLive}
            hasActiveCode={hasActiveCode}
            generateCode={generateCode}
            requestClose={requestClose}
            copyCode={copyCode}
            onSelect={setSelectedSession}
            muted
          />
        )}

        {/* ── Detail Dialog ── */}
        <Dialog open={!!selectedSession} onOpenChange={(open) => !open && setSelectedSession(null)}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            {selectedSession && (
              <>
                <DialogHeader>
                  <div className="flex items-center gap-2">
                    <DialogTitle className="text-lg">{selectedSession.title}</DialogTitle>
                    <SessionStatusBadge status={selectedSession.status} live={isLive(selectedSession)} />
                  </div>
                </DialogHeader>
                <div className="space-y-5">
                  <div className="grid grid-cols-2 gap-4">
                    <DetailItem icon={Users} label="Cohorte" value={getCohortName(selectedSession.cohort_id)} />
                    <DetailItem icon={BookOpen} label="Type" value={typeLabels[selectedSession.type] || selectedSession.type} />
                    <DetailItem icon={Clock} label="Horaire" value={`${format(new Date(selectedSession.starts_at), "dd MMM yyyy HH:mm", { locale: fr })} — ${format(new Date(selectedSession.ends_at), "HH:mm")}`} />
                    <DetailItem icon={MapPin} label="Lieu" value={selectedSession.location || "Non défini"} />
                  </div>

                  {hasActiveCode(selectedSession) && (
                    <Card className="border-primary/30 bg-primary/5">
                      <CardContent className="py-3 px-4 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs text-muted-foreground font-medium">Code présence actif</p>
                          <p className="text-2xl font-mono font-bold text-primary tracking-widest">{selectedSession.session_code}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            variant="outline"
                            size="sm"
                            className="gap-1.5"
                            onClick={() => copyCode(selectedSession.session_code)}
                          >
                            <Copy className="w-3.5 h-3.5" />Copier
                          </Button>
                          <Badge variant="outline" className="text-xs">
                            Expire dans {differenceInMinutes(new Date(selectedSession.session_code_expires_at!), new Date())} min
                          </Badge>
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {selectedSession.status === "scheduled" && (
                    <div className="flex gap-2">
                      <Button variant="outline" className="gap-2 flex-1" onClick={() => generateCode(selectedSession.id)}>
                        <RefreshCw className="w-4 h-4" />Générer un code
                      </Button>
                      <Button variant="outline" className="gap-2 flex-1" onClick={() => requestClose(selectedSession)}>
                        <CheckCircle2 className="w-4 h-4" />Clôturer
                      </Button>
                    </div>
                  )}

                  <DocumentJobsPanel
                    title="Documents générés"
                    contextType="session"
                    sessionId={selectedSession.id}
                  />
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>

        {/* ── Confirmation clôture ── */}
        <AlertDialog open={!!confirmClose} onOpenChange={(open) => !open && setConfirmClose(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Clôturer cette session ?</AlertDialogTitle>
              <AlertDialogDescription>
                {confirmClose?.title
                  ? `« ${confirmClose.title} » sera marquée comme terminée.`
                  : "La session sera marquée comme terminée."}
                {" "}Cette action met fin au suivi des présences en cours.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Annuler</AlertDialogCancel>
              <AlertDialogAction
                onClick={async () => {
                  if (confirmClose) {
                    await markDone(confirmClose.id);
                    if (selectedSession?.id === confirmClose.id) setSelectedSession(null);
                  }
                  setConfirmClose(null);
                }}
              >
                Clôturer
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </AppLayout>
  );
}

/* ── Sub-components ── */

function SessionStatusBadge({ status, live }: { status: string; live: boolean }) {
  if (live) return <Badge className="bg-primary text-primary-foreground text-[10px] gap-1"><span className="w-1.5 h-1.5 rounded-full bg-primary-foreground animate-pulse" />En cours</Badge>;
  if (status === "done") return <Badge variant="success" className="text-[10px]"><CheckCircle2 className="w-3 h-3 mr-0.5" />Terminée</Badge>;
  if (status === "cancelled") return <Badge variant="destructive" className="text-[10px]"><XCircle className="w-3 h-3 mr-0.5" />Annulée</Badge>;
  return <Badge variant="info" className="text-[10px]"><Clock className="w-3 h-3 mr-0.5" />Planifiée</Badge>;
}

function DetailItem({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2.5">
      <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center mt-0.5">
        <Icon className="w-4 h-4 text-muted-foreground" />
      </div>
      <div>
        <p className="text-[11px] text-muted-foreground font-medium">{label}</p>
        <p className="text-sm font-medium">{value}</p>
      </div>
    </div>
  );
}

interface SessionSectionProps {
  title: string;
  sessions: Session[];
  getCohortName: (id: string) => string;
  isLive: (s: Session) => boolean;
  hasActiveCode: (s: Session) => boolean;
  generateCode: (id: string) => void;
  requestClose: (s: Session) => void;
  copyCode: (code: string | null) => void;
  onSelect: (s: Session) => void;
  muted?: boolean;
}

function SessionSection({ title, sessions, getCohortName, isLive, hasActiveCode, generateCode, requestClose, copyCode, onSelect, muted }: SessionSectionProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <h2 className={`text-sm font-semibold uppercase tracking-wide ${muted ? "text-muted-foreground" : "text-foreground"}`}>{title}</h2>
        <span className="text-xs text-muted-foreground">({sessions.length})</span>
      </div>
      <div className="grid gap-3">
        {sessions.map(s => (
          <SessionCard
            key={s.id}
            session={s}
            cohortName={getCohortName(s.cohort_id)}
            live={isLive(s)}
            activeCode={hasActiveCode(s)}
            onGenerateCode={() => generateCode(s.id)}
            onRequestClose={() => requestClose(s)}
            onCopyCode={() => copyCode(s.session_code)}
            onSelect={() => onSelect(s)}
            muted={muted}
          />
        ))}
      </div>
    </div>
  );
}

interface SessionCardProps {
  session: Session;
  cohortName: string;
  live: boolean;
  activeCode: boolean;
  onGenerateCode: () => void;
  onRequestClose: () => void;
  onCopyCode: () => void;
  onSelect: () => void;
  muted?: boolean;
}

function SessionCard({ session: s, cohortName, live, activeCode, onGenerateCode, onRequestClose, onCopyCode, onSelect, muted }: SessionCardProps) {
  const needsClose = s.status === "scheduled" && isPast(new Date(s.ends_at)) && !isToday(new Date(s.starts_at));

  return (
    <Card
      className={`group cursor-pointer transition-all hover:shadow-md ${live ? "border-primary/40 bg-primary/[0.03] ring-1 ring-primary/20" : needsClose ? "border-secondary/40 bg-secondary/[0.03]" : ""} ${muted ? "opacity-70 hover:opacity-100" : ""}`}
      onClick={onSelect}
    >
      <CardContent className="py-4 px-5">
        <div className="flex items-start justify-between gap-4">
          {/* Left: timeline dot + info */}
          <div className="flex gap-3 min-w-0 flex-1">
            {/* Timeline dot */}
            <div className="flex flex-col items-center pt-1">
              <div className={`w-3 h-3 rounded-full border-2 ${live ? "border-primary bg-primary animate-pulse" : s.status === "done" ? "border-primary bg-primary" : needsClose ? "border-secondary bg-secondary" : "border-border bg-background"}`} />
              <div className="w-px flex-1 bg-border mt-1" />
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              {/* Title row */}
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-semibold text-sm truncate">{s.title}</h3>
                <SessionStatusBadge status={s.status} live={live} />
                {needsClose && (
                  <Badge variant="warning" className="text-[10px] gap-1">
                    <AlertTriangle className="w-3 h-3" />À clôturer
                  </Badge>
                )}
              </div>

              {/* Meta row */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {format(new Date(s.starts_at), "dd MMM yyyy", { locale: fr })} · {format(new Date(s.starts_at), "HH:mm")}–{format(new Date(s.ends_at), "HH:mm")}
                </span>
                <span className="flex items-center gap-1">
                  <Users className="w-3 h-3" />{cohortName}
                </span>
                {s.location && (
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3 h-3" />{s.location}
                  </span>
                )}
                <span className="flex items-center gap-1">
                  {typeIcons[s.type]}{typeLabels[s.type] || s.type}
                </span>
              </div>

              {/* Active code */}
              {activeCode && (
                <div className="flex items-center gap-2 mt-1" onClick={e => e.stopPropagation()}>
                  <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">Code :</span>
                  <span className="font-mono font-bold text-primary text-sm tracking-widest">{s.session_code}</span>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 w-6 p-0"
                    aria-label="Copier le code"
                    onClick={onCopyCode}
                  >
                    <Copy className="w-3 h-3" />
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* Right: actions */}
          <div className="flex items-center gap-1.5 shrink-0" onClick={e => e.stopPropagation()}>
            {s.status === "scheduled" && (
              <>
                <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs" onClick={onGenerateCode}>
                  <RefreshCw className="w-3 h-3" />Code
                </Button>
                <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs" onClick={onRequestClose}>
                  <CheckCircle2 className="w-3 h-3" />Clôturer
                </Button>
              </>
            )}
            <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={onSelect}>
              <Eye className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
