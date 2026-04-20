import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import {
  Bell, Mail, BarChart3, CheckCircle2, XCircle,
  Clock, RefreshCw, Send
} from "lucide-react";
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
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Bell className="w-6 h-6" />
              Notifications
            </h1>
            <p className="text-muted-foreground text-sm">Monitoring des notifications et emails</p>
          </div>
          <Button variant="outline" size="sm" onClick={fetchData}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Actualiser
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          <Card>
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Bell className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{totalNotifs}</p>
                  <p className="text-xs text-muted-foreground">Notifs aujourd'hui</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-accent/50 flex items-center justify-center">
                  <Mail className="w-5 h-5 text-accent-foreground" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{todaySent}</p>
                  <p className="text-xs text-muted-foreground">Emails envoyés</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-destructive/10 flex items-center justify-center">
                  <XCircle className="w-5 h-5 text-destructive" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{todayFailed}</p>
                  <p className="text-xs text-muted-foreground">Échecs</p>
                </div>
              </div>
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
