import { useState, useEffect } from "react";
import AppLayout from "@/components/AppLayout";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { ClipboardCheck, Check, X, Clock, AlertTriangle } from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { downloadCSV } from "@/lib/exports";

interface AttendanceRow {
  id: string;
  session_id: string;
  user_id: string;
  status: string;
  signed_by_learner_at: string | null;
  signed_by_trainer_at: string | null;
  check_in_at: string | null;
  profile?: { first_name: string; last_name: string };
}

interface Session {
  id: string;
  title: string;
  starts_at: string;
  status: string;
  cohort_id: string;
  session_code: string | null;
}

const statusIcons: Record<string, any> = { present: Check, late: Clock, absent: X, excused: AlertTriangle, pending: Clock };
const statusLabels: Record<string, string> = { present: "Présent", late: "En retard", absent: "Absent", excused: "Excusé", pending: "En attente" };

export default function AdminAttendance() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [selectedSession, setSelectedSession] = useState<string>("");
  const [records, setRecords] = useState<AttendanceRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.from("training_sessions").select("id, title, starts_at, status, cohort_id, session_code").order("starts_at", { ascending: false }).then(({ data }) => {
      if (data) setSessions(data as Session[]);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    if (!selectedSession) return;
    setLoading(true);
    const fetchRecords = async () => {
      const session = sessions.find(s => s.id === selectedSession);
      if (!session) return;
      // Get cohort members
      const { data: members } = await supabase.from("cohort_members").select("user_id").eq("cohort_id", session.cohort_id).eq("role_in_cohort", "learner");
      if (!members) { setLoading(false); return; }
      // Get existing attendance
      const { data: att } = await supabase.from("attendance_records").select("*").eq("session_id", selectedSession);
      // Get profiles
      const userIds = members.map(m => m.user_id);
      const { data: profiles } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", userIds);
      const profileMap = new Map((profiles || []).map(p => [p.user_id, p]));
      const attMap = new Map((att || []).map(a => [a.user_id, a]));
      const merged: AttendanceRow[] = userIds.map(uid => {
        const existing = attMap.get(uid);
        return {
          id: existing?.id || "",
          session_id: selectedSession,
          user_id: uid,
          status: existing?.status || "pending",
          signed_by_learner_at: existing?.signed_by_learner_at || null,
          signed_by_trainer_at: existing?.signed_by_trainer_at || null,
          check_in_at: existing?.check_in_at || null,
          profile: profileMap.get(uid) || { first_name: "?", last_name: "?" },
        };
      });
      setRecords(merged);
      setLoading(false);
    };
    fetchRecords();
  }, [selectedSession, sessions]);

  const updateStatus = async (record: AttendanceRow, newStatus: string) => {
    if (record.id) {
      const { error } = await supabase.from("attendance_records").update({ status: newStatus, updated_at: new Date().toISOString() }).eq("id", record.id);
      if (error) { toast({ title: "Erreur", description: error.message, variant: "destructive" }); return; }
    } else {
      const { error } = await supabase.from("attendance_records").insert({ session_id: record.session_id, user_id: record.user_id, status: newStatus });
      if (error) { toast({ title: "Erreur", description: error.message, variant: "destructive" }); return; }
    }
    // Audit log
    await supabase.from("attendance_audit_log").insert({ attendance_record_id: record.id || undefined, actor_id: user?.id!, action: "STATUS_CHANGE", metadata: { new_status: newStatus } as any });
    toast({ title: `Statut: ${statusLabels[newStatus]}` });
    // Refresh
    setSelectedSession(s => { const v = s; setSelectedSession(""); setTimeout(() => setSelectedSession(v), 50); return s; });
  };

  const validateSession = async () => {
    const now = new Date().toISOString();
    for (const r of records) {
      if (r.id) {
        await supabase.from("attendance_records").update({ signed_by_trainer_at: now }).eq("id", r.id);
      }
    }
    await supabase.from("training_sessions").update({ status: "done" }).eq("id", selectedSession);
    toast({ title: "Session validée", description: "Tous les émargements ont été signés par le formateur." });
    // Refresh sessions
    const { data } = await supabase.from("training_sessions").select("id, title, starts_at, status, cohort_id, session_code").order("starts_at", { ascending: false });
    if (data) setSessions(data as Session[]);
  };

  const exportCSV = () => {
    const session = sessions.find(s => s.id === selectedSession);
    const rows = records.map(r => ({
      Nom: r.profile?.last_name || "",
      Prénom: r.profile?.first_name || "",
      Statut: statusLabels[r.status] || r.status,
      "Signé apprenant": r.signed_by_learner_at ? format(new Date(r.signed_by_learner_at), "dd/MM/yyyy HH:mm") : "Non",
      "Validé formateur": r.signed_by_trainer_at ? format(new Date(r.signed_by_trainer_at), "dd/MM/yyyy HH:mm") : "Non",
    }));
    downloadCSV(rows, `emargement_${session?.title || "session"}`);
  };

  const currentSession = sessions.find(s => s.id === selectedSession);

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Émargement</h1>
          <p className="text-muted-foreground">Gestion des présences et signatures</p>
        </div>

        <div className="flex gap-3 items-end">
          <div className="flex-1 max-w-sm">
            <Select value={selectedSession} onValueChange={setSelectedSession}>
              <SelectTrigger><SelectValue placeholder="Sélectionner une session" /></SelectTrigger>
              <SelectContent>
                {sessions.map(s => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.title} — {format(new Date(s.starts_at), "dd/MM/yyyy HH:mm", { locale: fr })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {selectedSession && <Button variant="outline" onClick={exportCSV}>Export CSV</Button>}
        </div>

        {currentSession?.session_code && (
          <Card className="bg-primary/5 border-primary/20">
            <CardContent className="py-4 flex items-center gap-4">
              <ClipboardCheck className="w-8 h-8 text-primary" />
              <div>
                <p className="text-sm text-muted-foreground">Code de présence (valide 10 min)</p>
                <p className="text-3xl font-mono font-bold text-primary tracking-widest">{currentSession.session_code}</p>
              </div>
            </CardContent>
          </Card>
        )}

        {!selectedSession ? (
          <Card><CardContent className="py-12 text-center text-muted-foreground"><ClipboardCheck className="w-12 h-12 mx-auto mb-4 opacity-50" /><p>Sélectionnez une session pour gérer les présences</p></CardContent></Card>
        ) : loading ? (
          <div className="space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-14 w-full" />)}</div>
        ) : (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg">{currentSession?.title}</CardTitle>
              {currentSession?.status === "scheduled" && (
                <Button onClick={validateSession}>Valider la session</Button>
              )}
            </CardHeader>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Apprenant</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead>Signature apprenant</TableHead>
                  <TableHead>Validation formateur</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {records.map(r => {
                  const Icon = statusIcons[r.status] || Clock;
                  const isValidated = !!r.signed_by_trainer_at;
                  return (
                    <TableRow key={r.user_id}>
                      <TableCell className="font-medium">{r.profile?.first_name} {r.profile?.last_name}</TableCell>
                      <TableCell><Badge variant="outline" className="gap-1"><Icon className="w-3 h-3" />{statusLabels[r.status]}</Badge></TableCell>
                      <TableCell>{r.signed_by_learner_at ? <span className="text-green-600">✓ {format(new Date(r.signed_by_learner_at), "HH:mm")}</span> : <span className="text-muted-foreground">—</span>}</TableCell>
                      <TableCell>{r.signed_by_trainer_at ? <span className="text-green-600">✓ {format(new Date(r.signed_by_trainer_at), "HH:mm")}</span> : <span className="text-muted-foreground">—</span>}</TableCell>
                      <TableCell>
                        {!isValidated && (
                          <div className="flex gap-1">
                            <Button size="sm" variant={r.status === "present" ? "default" : "outline"} onClick={() => updateStatus(r, "present")}>P</Button>
                            <Button size="sm" variant={r.status === "late" ? "default" : "outline"} onClick={() => updateStatus(r, "late")}>R</Button>
                            <Button size="sm" variant={r.status === "absent" ? "destructive" : "outline"} onClick={() => updateStatus(r, "absent")}>A</Button>
                            <Button size="sm" variant={r.status === "excused" ? "secondary" : "outline"} onClick={() => updateStatus(r, "excused")}>E</Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>
    </AppLayout>
  );
}
