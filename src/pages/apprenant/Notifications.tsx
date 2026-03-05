import { useEffect, useState, useCallback } from "react";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import {
  Bell, CheckCheck, Archive, ExternalLink, Inbox,
  AlertTriangle, BookOpen, ClipboardCheck, Brain, Shuffle, Layers
} from "lucide-react";
import { Link } from "react-router-dom";

interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  action_url: string | null;
  status: string;
  created_at: string;
}

const typeIcons: Record<string, React.ReactNode> = {
  correction_posted: <ClipboardCheck className="w-4 h-4" />,
  exercise_due: <AlertTriangle className="w-4 h-4" />,
  streak_reminder: <Shuffle className="w-4 h-4" />,
  exam_ready: <Brain className="w-4 h-4" />,
  new_course_resource: <BookOpen className="w-4 h-4" />,
  general: <Bell className="w-4 h-4" />,
};

export default function ApprenantNotifications() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [filter, setFilter] = useState<"all" | "unread">("all");

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    const query = supabase
      .from("notifications")
      .select("id, type, title, message, action_url, status, created_at")
      .eq("user_id", user.id)
      .neq("status", "archived")
      .order("created_at", { ascending: false })
      .limit(50);

    const { data } = await query;
    setNotifications((data as Notification[]) ?? []);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const markAsRead = async (id: string) => {
    await supabase.from("notifications").update({ status: "read", read: true }).eq("id", id).eq("user_id", user!.id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, status: "read" } : n)));
  };

  const markAllRead = async () => {
    await supabase.from("notifications").update({ status: "read", read: true }).eq("user_id", user!.id).eq("status", "unread");
    setNotifications((prev) => prev.map((n) => ({ ...n, status: "read" })));
    toast({ title: "Tout marqué comme lu" });
  };

  const archiveNotif = async (id: string) => {
    await supabase.from("notifications").update({ status: "archived" }).eq("id", id).eq("user_id", user!.id);
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  const filtered = filter === "unread" ? notifications.filter((n) => n.status === "unread") : notifications;
  const unreadCount = notifications.filter((n) => n.status === "unread").length;

  const formatDate = (d: string) => {
    const date = new Date(d);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `il y a ${mins}min`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `il y a ${hours}h`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `il y a ${days}j`;
    return date.toLocaleDateString("fr-FR");
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="space-y-4">
          <Skeleton className="h-8 w-48" />
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-20" />
          ))}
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
            <p className="text-muted-foreground text-sm">
              {unreadCount > 0 ? `${unreadCount} non lue(s)` : "Tout est à jour"}
            </p>
          </div>
          <div className="flex gap-2">
            {unreadCount > 0 && (
              <Button variant="outline" size="sm" onClick={markAllRead}>
                <CheckCheck className="w-4 h-4 mr-1" />
                Tout lire
              </Button>
            )}
            <Link to="/apprenant/notifications/preferences">
              <Button variant="ghost" size="sm">Préférences</Button>
            </Link>
          </div>
        </div>

        {/* Filter tabs */}
        <div className="flex gap-2">
          <Button
            variant={filter === "all" ? "default" : "outline"}
            size="sm"
            onClick={() => setFilter("all")}
          >
            Toutes ({notifications.length})
          </Button>
          <Button
            variant={filter === "unread" ? "default" : "outline"}
            size="sm"
            onClick={() => setFilter("unread")}
          >
            Non lues ({unreadCount})
          </Button>
        </div>

        {/* Notifications list */}
        {filtered.length === 0 ? (
          <Card>
            <CardContent className="pt-8 pb-8 text-center">
              <Inbox className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
              <p className="text-muted-foreground">
                {filter === "unread" ? "Aucune notification non lue" : "Aucune notification"}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {filtered.map((notif) => (
              <Card
                key={notif.id}
                className={`transition-colors ${notif.status === "unread" ? "border-primary/30 bg-primary/5" : ""}`}
              >
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <div className={`mt-1 w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                      notif.status === "unread" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                    }`}>
                      {typeIcons[notif.type] || typeIcons.general}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className={`text-sm font-medium ${notif.status === "unread" ? "text-foreground" : "text-muted-foreground"}`}>
                          {notif.title}
                        </p>
                        {notif.status === "unread" && (
                          <Badge variant="default" className="text-[10px] px-1.5 py-0">Nouveau</Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">{notif.message}</p>
                      <p className="text-xs text-muted-foreground/60 mt-1">{formatDate(notif.created_at)}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {notif.action_url && (
                        <Link to={notif.action_url}>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <ExternalLink className="w-3.5 h-3.5" />
                          </Button>
                        </Link>
                      )}
                      {notif.status === "unread" && (
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => markAsRead(notif.id)}>
                          <CheckCheck className="w-3.5 h-3.5" />
                        </Button>
                      )}
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => archiveNotif(notif.id)}>
                        <Archive className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
