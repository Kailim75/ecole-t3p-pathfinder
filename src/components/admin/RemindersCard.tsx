import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, CheckCircle2, Clock, RefreshCw, ChevronDown, ChevronUp, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useReminders, type Reminder, type ReminderType } from "@/hooks/useReminders";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

const TYPE_ICONS: Record<ReminderType, string> = {
  doc_missing: "📄",
  doc_rejected: "🔴",
  module_abandoned: "📚",
  learner_inactive: "💤",
  admin_docs_pending: "📋",
  admin_blocked_learners: "🚧",
};

const TYPE_ROUTES: Partial<Record<ReminderType, string>> = {
  doc_missing: "/admin/documents",
  doc_rejected: "/admin/documents",
  admin_docs_pending: "/admin/documents",
  admin_blocked_learners: "/admin/utilisateurs",
};

function ReminderRow({ reminder, label, onResolve }: {
  reminder: Reminder;
  label: string;
  onResolve: (id: string) => void;
}) {
  const navigate = useNavigate();
  const route = TYPE_ROUTES[reminder.reminder_type];

  return (
    <div className="flex items-center gap-3 py-2 px-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors">
      <span className="text-base shrink-0">{TYPE_ICONS[reminder.reminder_type]}</span>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{label}</p>
        <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
          <span>{reminder.send_count}× envoyé</span>
          {reminder.last_sent_at && (
            <span>· {format(new Date(reminder.last_sent_at), "d MMM HH:mm", { locale: fr })}</span>
          )}
          {reminder.next_send_at && (
            <span>· prochain {format(new Date(reminder.next_send_at), "d MMM", { locale: fr })}</span>
          )}
        </div>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        {route && (
          <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => navigate(route)}>
            Voir
          </Button>
        )}
        <Button
          size="sm"
          variant="ghost"
          className="h-7 w-7 p-0 text-muted-foreground hover:text-success"
          onClick={() => onResolve(reminder.id)}
          title="Marquer comme résolu"
        >
          <CheckCircle2 className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}

export default function RemindersCard() {
  const { reminders, stats, loading, refresh, resolveReminder, REMINDER_LABELS } = useReminders("admin");
  const [expanded, setExpanded] = useState(false);

  const activeSent = reminders.filter((r) => r.status === "sent");
  const visible = expanded ? activeSent : activeSent.slice(0, 3);

  if (loading) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Bell className="w-4 h-4" /> Relances automatiques
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <Bell className="w-4 h-4" />
            Relances automatiques
            {stats && stats.total_sent > 0 && (
              <Badge variant="secondary" className="text-xs font-normal">
                {stats.total_sent} active{stats.total_sent > 1 ? "s" : ""}
              </Badge>
            )}
          </CardTitle>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 w-7 p-0"
            onClick={refresh}
            title="Rafraîchir"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {/* Stats summary */}
        {stats && (
          <div className="grid grid-cols-3 gap-2 pb-2 border-b">
            <div className="text-center">
              <p className="text-lg font-bold">{stats.pending_learner}</p>
              <p className="text-xs text-muted-foreground">Apprenants</p>
            </div>
            <div className="text-center">
              <p className="text-lg font-bold">{stats.pending_admin}</p>
              <p className="text-xs text-muted-foreground">Admin</p>
            </div>
            <div className="text-center">
              <p className="text-lg font-bold text-success">{stats.resolved_today}</p>
              <p className="text-xs text-muted-foreground">Résolus auj.</p>
            </div>
          </div>
        )}

        {activeSent.length === 0 ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
            <CheckCircle2 className="w-4 h-4 text-success" />
            Aucune relance active
          </div>
        ) : (
          <>
            <div className="space-y-1.5">
              {visible.map((r) => (
                <ReminderRow
                  key={r.id}
                  reminder={r}
                  label={
                    r.reminder_type === "admin_docs_pending"
                      ? `${r.payload?.count ?? ""} document(s) à valider`
                      : r.reminder_type === "admin_blocked_learners"
                      ? `${r.payload?.count ?? ""} apprenant(s) bloqué(s)`
                      : REMINDER_LABELS[r.reminder_type]
                  }
                  onResolve={resolveReminder}
                />
              ))}
            </div>

            {activeSent.length > 3 && (
              <Button
                variant="ghost"
                size="sm"
                className="w-full h-7 text-xs text-muted-foreground"
                onClick={() => setExpanded(!expanded)}
              >
                {expanded ? (
                  <><ChevronUp className="w-3.5 h-3.5 mr-1" /> Réduire</>
                ) : (
                  <><ChevronDown className="w-3.5 h-3.5 mr-1" /> Voir {activeSent.length - 3} de plus</>
                )}
              </Button>
            )}
          </>
        )}

        <div className="flex items-center gap-1.5 text-xs text-muted-foreground pt-1 border-t">
          <Clock className="w-3.5 h-3.5" />
          <span>Exécution automatique quotidienne à 8h</span>
        </div>
      </CardContent>
    </Card>
  );
}
