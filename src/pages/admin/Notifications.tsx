import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { RefreshCw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface EmailLog {
  id: string;
  template_key: string;
  subject: string;
  status: string;
  error: string | null;
  created_at: string;
}

export default function AdminNotifications() {
  const { role } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [logs, setLogs] = useState<EmailLog[]>([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [todaySent, setTodaySent] = useState(0);
  const [todayFailed, setTodayFailed] = useState(0);
  const [totalNotifs, setTotalNotifs] = useState(0);

  const fetchData = async () => {
    setLoading(true);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [{ data: allLogs }, { count: sentCount }, { count: failedCount }, { count: notifsCount }] =
      await Promise.all([
        supabase
          .from("email_notifications_log")
          .select("id, template_key, subject, status, error, created_at")
          .order("created_at", { ascending: false })
          .limit(100),
        supabase
          .from("email_notifications_log")
          .select("id", { count: "exact", head: true })
          .eq("status", "sent")
          .gte("created_at", today.toISOString()),
        supabase
          .from("email_notifications_log")
          .select("id", { count: "exact", head: true })
          .eq("status", "failed")
          .gte("created_at", today.toISOString()),
        supabase
          .from("notifications")
          .select("id", { count: "exact", head: true })
          .gte("created_at", today.toISOString()),
      ]);

    setLogs((allLogs as EmailLog[]) ?? []);
    setTodaySent(sentCount ?? 0);
    setTodayFailed(failedCount ?? 0);
    setTotalNotifs(notifsCount ?? 0);
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filteredLogs = statusFilter === "all" ? logs : logs.filter((l) => l.status === statusFilter);

  const formatDate = (d: string) => new Date(d).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });

  const statusBadge = (status: string) => {
    switch (status) {
      case "sent":
        return <Badge variant="default" className="text-xs">Envoyé</Badge>;
      case "failed":
        return <Badge variant="destructive" className="text-xs">Échoué</Badge>;
      case "skipped":
        return <Badge variant="secondary" className="text-xs">Ignoré</Badge>;
      default:
        return <Badge variant="outline" className="text-xs">{status}</Badge>;
    }
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="space-y-4">
          <Skeleton className="h-8 w-48" />
          <div className="grid grid-cols-3 gap-4">
            {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-24" />)}
          </div>
          <Skeleton className="h-64" />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Logs e-mail</h1>
            <p className="text-muted-foreground text-sm mt-0.5">Suivi des e-mails et notifications envoyés</p>
          </div>
          <Button variant="outline" size="sm" onClick={fetchData}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Actualiser
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          <Card className="border border-border/50 shadow-none">
            <CardContent className="py-4 px-4">
              <p className="text-xs font-medium text-muted-foreground">Notifs aujourd'hui</p>
              <p className="text-2xl font-semibold tabular-nums mt-1">{totalNotifs}</p>
            </CardContent>
          </Card>
          <Card className="border border-border/50 shadow-none">
            <CardContent className="py-4 px-4">
              <p className="text-xs font-medium text-muted-foreground">E-mails envoyés</p>
              <p className="text-2xl font-semibold tabular-nums mt-1">{todaySent}</p>
            </CardContent>
          </Card>
          <Card className={`border shadow-none ${todayFailed > 0 ? "border-destructive/40" : "border-border/50"}`}>
            <CardContent className="py-4 px-4">
              <p className="text-xs font-medium text-muted-foreground">Échecs</p>
              <p className={`text-2xl font-semibold tabular-nums mt-1 ${todayFailed > 0 ? "text-destructive" : ""}`}>{todayFailed}</p>
            </CardContent>
          </Card>
        </div>

        {/* Email logs */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Logs des emails</CardTitle>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous</SelectItem>
                  <SelectItem value="sent">Envoyés</SelectItem>
                  <SelectItem value="failed">Échoués</SelectItem>
                  <SelectItem value="skipped">Ignorés</SelectItem>
                  <SelectItem value="queued">En attente</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent>
            {filteredLogs.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Aucun log email</p>
            ) : (
              <div className="space-y-2">
                {filteredLogs.map((log) => (
                  <div key={log.id} className="flex items-center justify-between p-3 bg-muted rounded-lg">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium truncate">{log.subject}</p>
                        {statusBadge(log.status)}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {log.template_key} · {formatDate(log.created_at)}
                      </p>
                      {log.error && (
                        <p className="text-xs text-destructive mt-0.5">{log.error}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
