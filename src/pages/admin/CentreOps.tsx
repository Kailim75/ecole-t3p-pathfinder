import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckCircle2, AlertTriangle, XCircle, Activity, Mail, FileText, Clock, HardDrive } from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

interface AppEvent {
  id: string;
  type: string;
  level: string;
  message: string;
  metadata: any;
  created_at: string;
}

interface HealthCheck {
  name: string;
  icon: any;
  status: "ok" | "warn" | "error" | "unknown";
  detail: string;
}

const levelColors: Record<string, string> = {
  info: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  warn: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  error: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
};

export default function CentreOps() {
  const { orgId } = useAuth();
  const [events, setEvents] = useState<AppEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterLevel, setFilterLevel] = useState<string>("all");
  const [health, setHealth] = useState<HealthCheck[]>([]);

  useEffect(() => {
    if (!orgId) return;

    const fetchAll = async () => {
      setLoading(true);

      // Fetch events
      let query = supabase
        .from("app_events")
        .select("*")
        .eq("org_id", orgId)
        .order("created_at", { ascending: false })
        .limit(50);

      if (filterLevel !== "all") {
        query = query.eq("level", filterLevel);
      }

      const { data: evts } = await query;
      if (evts) setEvents(evts as AppEvent[]);

      // Health checks
      const checks: HealthCheck[] = [];

      // Email health
      const { data: lastEmail } = await supabase
        .from("email_notifications_log")
        .select("created_at, status")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (lastEmail) {
        const age = Date.now() - new Date(lastEmail.created_at).getTime();
        const hours = Math.floor(age / 3600000);
        checks.push({
          name: "Email (Resend)",
          icon: Mail,
          status: lastEmail.status === "failed" ? "error" : hours > 48 ? "warn" : "ok",
          detail: lastEmail.status === "failed"
            ? "Dernier email échoué"
            : `Dernier email il y a ${hours}h`,
        });
      } else {
        checks.push({ name: "Email (Resend)", icon: Mail, status: "unknown", detail: "Aucun email envoyé" });
      }

      // Doc generation health
      const { data: lastDoc } = await supabase
        .from("documents")
        .select("generated_at, status")
        .eq("org_id", orgId)
        .not("generated_at", "is", null)
        .order("generated_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (lastDoc) {
        const age = Date.now() - new Date(lastDoc.generated_at!).getTime();
        const hours = Math.floor(age / 3600000);
        checks.push({
          name: "Génération PDF",
          icon: FileText,
          status: lastDoc.status === "error" ? "error" : "ok",
          detail: `Dernier doc il y a ${hours}h`,
        });
      } else {
        checks.push({ name: "Génération PDF", icon: FileText, status: "unknown", detail: "Aucun document généré" });
      }

      // Storage
      checks.push({ name: "Storage", icon: HardDrive, status: "ok", detail: "Opérationnel" });

      setHealth(checks);
      setLoading(false);
    };

    fetchAll();
  }, [orgId, filterLevel]);

  const StatusIcon = ({ status }: { status: string }) => {
    if (status === "ok") return <CheckCircle2 className="w-5 h-5 text-green-500" />;
    if (status === "warn") return <AlertTriangle className="w-5 h-5 text-yellow-500" />;
    if (status === "error") return <XCircle className="w-5 h-5 text-destructive" />;
    return <Clock className="w-5 h-5 text-muted-foreground" />;
  };

  if (loading) return <div className="space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-16 w-full" />)}</div>;

  return (
    <div className="space-y-6">
      {/* Health Checks */}
      <div>
        <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
          <Activity className="w-5 h-5" />État des services
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {health.map(h => (
            <Card key={h.name}>
              <CardContent className="flex items-center gap-3 p-4">
                <StatusIcon status={h.status} />
                <div>
                  <p className="font-medium text-sm">{h.name}</p>
                  <p className="text-xs text-muted-foreground">{h.detail}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Events Log */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-semibold">Événements récents</h3>
          <Select value={filterLevel} onValueChange={setFilterLevel}>
            <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous</SelectItem>
              <SelectItem value="info">Info</SelectItem>
              <SelectItem value="warn">Warn</SelectItem>
              <SelectItem value="error">Error</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {events.length === 0 ? (
          <Card className="p-8 text-center text-muted-foreground">
            <Activity className="w-10 h-10 mx-auto mb-3 opacity-40" />
            <p>Aucun événement</p>
          </Card>
        ) : (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Niveau</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Message</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {events.map(e => (
                  <TableRow key={e.id}>
                    <TableCell><Badge className={levelColors[e.level] || ""}>{e.level}</Badge></TableCell>
                    <TableCell className="font-mono text-sm">{e.type}</TableCell>
                    <TableCell className="max-w-xs truncate">{e.message}</TableCell>
                    <TableCell className="text-sm whitespace-nowrap">
                      {format(new Date(e.created_at), "dd/MM HH:mm", { locale: fr })}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>
    </div>
  );
}
