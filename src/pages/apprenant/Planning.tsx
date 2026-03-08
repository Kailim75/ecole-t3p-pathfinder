import { useState, useEffect } from "react";
import AppLayout from "@/components/AppLayout";
import { EmptyState } from "@/components/ui/empty-state";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Calendar, MapPin, Clock, Check, AlertTriangle } from "lucide-react";
import { format, isPast, isFuture, isToday } from "date-fns";
import { fr } from "date-fns/locale";

interface Session {
  id: string;
  title: string;
  type: string;
  starts_at: string;
  ends_at: string;
  location: string | null;
  status: string;
  session_code: string | null;
  session_code_expires_at: string | null;
}

interface AttendanceRecord {
  id: string;
  session_id: string;
  status: string;
  signed_by_learner_at: string | null;
  signed_by_trainer_at: string | null;
}

const typeLabels: Record<string, string> = { theory: "Théorie", practice: "Pratique", exam_prep: "Prépa examen", admin: "Administratif" };

export default function ApprenantPlanning() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [attendance, setAttendance] = useState<Map<string, AttendanceRecord>>(new Map());
  const [loading, setLoading] = useState(true);
  const [signingCode, setSigningCode] = useState("");
  const [signingSessionId, setSigningSessionId] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    const fetch = async () => {
      const { data: sess } = await supabase.from("training_sessions").select("id, title, type, starts_at, ends_at, location, status, session_code, session_code_expires_at").order("starts_at", { ascending: true });
      if (sess) setSessions(sess as Session[]);
      const { data: att } = await supabase.from("attendance_records").select("*").eq("user_id", user.id);
      if (att) {
        const map = new Map<string, AttendanceRecord>();
        (att as AttendanceRecord[]).forEach(a => map.set(a.session_id, a));
        setAttendance(map);
      }
      setLoading(false);
    };
    fetch();
  }, [user]);

  const signPresence = async (sessionId: string) => {
    if (!user) return;
    // Check code
    const session = sessions.find(s => s.id === sessionId);
    if (!session) return;
    if (!session.session_code || session.session_code !== signingCode) {
      toast({ title: "Code invalide", description: "Vérifiez le code auprès de votre formateur.", variant: "destructive" });
      return;
    }
    if (session.session_code_expires_at && new Date(session.session_code_expires_at) < new Date()) {
      toast({ title: "Code expiré", description: "Demandez un nouveau code à votre formateur.", variant: "destructive" });
      return;
    }
    const now = new Date().toISOString();
    const existing = attendance.get(sessionId);
    if (existing) {
      await supabase.from("attendance_records").update({
        signed_by_learner_at: now,
        check_in_at: now,
        status: "present",
        signature_method: "code",
        proof: { timestamp: now, user_agent_hash: navigator.userAgent.slice(0, 50) },
      }).eq("id", existing.id);
    } else {
      await supabase.from("attendance_records").insert({
        session_id: sessionId,
        user_id: user.id,
        signed_by_learner_at: now,
        check_in_at: now,
        status: "present",
        signature_method: "code",
        proof: { timestamp: now, user_agent_hash: navigator.userAgent.slice(0, 50) },
      });
    }
    // Audit
    await supabase.from("attendance_audit_log").insert({
      attendance_record_id: existing?.id || "",
      actor_id: user.id,
      action: "LEARNER_SIGN",
      metadata: { method: "code" } as any,
    });
    toast({ title: "Présence signée ✓" });
    setSigningSessionId(null);
    setSigningCode("");
    // Refresh attendance
    const { data: att } = await supabase.from("attendance_records").select("*").eq("user_id", user.id);
    if (att) {
      const map = new Map<string, AttendanceRecord>();
      (att as AttendanceRecord[]).forEach(a => map.set(a.session_id, a));
      setAttendance(map);
    }
  };

  const upcoming = sessions.filter(s => s.status !== "cancelled" && isFuture(new Date(s.starts_at)) || isToday(new Date(s.starts_at)));
  const past = sessions.filter(s => s.status !== "cancelled" && isPast(new Date(s.ends_at)) && !isToday(new Date(s.starts_at)));

  if (loading) return <AppLayout><div className="space-y-4">{[1,2,3].map(i => <Skeleton key={i} className="h-24 w-full" />)}</div></AppLayout>;

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Mon planning</h1>
          <p className="text-muted-foreground">Sessions de formation à venir</p>
        </div>

        {upcoming.length === 0 && past.length === 0 && (
          <EmptyState
            icon={<Calendar className="w-7 h-7 text-muted-foreground" />}
            title="Aucune session prévue"
            description="Votre planning de formation sera affiché ici dès que des sessions seront programmées par votre centre."
          />
        )}

        {upcoming.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-lg font-semibold">À venir</h2>
            {upcoming.map(s => {
              const att = attendance.get(s.id);
              const signed = !!att?.signed_by_learner_at;
              return (
                <Card key={s.id} className={isToday(new Date(s.starts_at)) ? "border-primary" : ""}>
                  <CardContent className="py-4">
                    <div className="flex items-start justify-between">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold">{s.title}</h3>
                          <Badge variant="outline">{typeLabels[s.type]}</Badge>
                          {isToday(new Date(s.starts_at)) && <Badge className="bg-primary text-primary-foreground">Aujourd'hui</Badge>}
                        </div>
                        <div className="flex items-center gap-4 text-sm text-muted-foreground">
                          <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{format(new Date(s.starts_at), "dd MMM yyyy HH:mm", { locale: fr })} — {format(new Date(s.ends_at), "HH:mm")}</span>
                          {s.location && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{s.location}</span>}
                        </div>
                      </div>
                      <div>
                        {signed ? (
                          <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"><Check className="w-3 h-3 mr-1" />Signé</Badge>
                        ) : signingSessionId === s.id ? (
                          <div className="flex gap-2 items-center">
                            <Input className="w-28" placeholder="Code 6 chiffres" value={signingCode} onChange={e => setSigningCode(e.target.value)} maxLength={6} />
                            <Button size="sm" onClick={() => signPresence(s.id)}>Valider</Button>
                            <Button size="sm" variant="ghost" onClick={() => setSigningSessionId(null)}>✕</Button>
                          </div>
                        ) : (
                          <Button size="sm" onClick={() => setSigningSessionId(s.id)}>Signer présence</Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {past.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-lg font-semibold text-muted-foreground">Sessions passées</h2>
            {past.slice(0, 10).map(s => {
              const att = attendance.get(s.id);
              return (
                <Card key={s.id} className="opacity-70">
                  <CardContent className="py-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-medium">{s.title}</span>
                        <span className="text-sm text-muted-foreground ml-3">{format(new Date(s.starts_at), "dd MMM yyyy", { locale: fr })}</span>
                      </div>
                      <Badge variant="outline">
                        {att?.signed_by_learner_at ? "✓ Présent" : att?.status === "absent" ? "Absent" : "Non signé"}
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
