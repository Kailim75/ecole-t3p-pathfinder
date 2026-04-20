import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, CheckCircle2, Clock, RefreshCw, ChevronDown, ChevronUp, Zap } from "lucide-react";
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
    <div className="flex items-center gap-3 p-3 rounded-xl bg-muted/30 hover:bg-muted/50 transition-colors border border-transparent hover:border-border/50">
      <div className="w-9 h-9 rounded-lg bg-background flex items-center justify-center shrink-0 text-base">
        {TYPE_ICONS[reminder.reminder_type]}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{label}</p>
        <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
          <span>{reminder.send_count}× envoyé</span>
          {reminder.last_sent_at && (
            <span>· {format(new Date(reminder.last_sent_at), "d MMM HH:mm", { locale: fr })}</span>
          )}
        </div>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        {route && (
          <Button size="sm" variant="ghost" className="h-8 px-2 text-xs" onClick={() => navigate(route)}>
            Voir
          </Button>
        )}
        <Button
          size="sm"
          variant="ghost"
          className="h-8 w-8 p-0 text-muted-foreground hover:text-success hover:bg-success/10"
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
      <Card className="border-0 shadow-md">
        <CardHeader className="pb-3">
          <Skeleton className="h-5 w-40" />
        </CardHeader>
        <CardContent className="space-y-3">
          {[...Array(2)].map((_, i) => <Skeleton key={i} className="h-14 rounded-xl" />)}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-0 shadow-md">
      <CardHeader className="pb-3 flex flex-row items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
            <Bell className="w-4 h-4 text-primary" />
          </div>
          <CardTitle className="text-base font-semibold">Relances automatiques</CardTitle>
          {stats && stats.total_sent > 0 && (
            <Badge variant="secondary" className="text-xs font-medium">
              {stats.total_sent} active{stats.total_sent > 1 ? "s" : ""}
            </Badge>
          )}
        </div>
        <Button
          size="sm"
          variant="ghost"
          className="h-8 w-8 p-0"
          onClick={refresh}
          title="Rafraîchir"
        >
          <RefreshCw className="w-4 h-4" />
        </Button>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Stats summary - Premium */}
        {stats && (
          <div className="grid grid-cols-3 gap-3">
            <div className="text-center p-3 bg-muted/30 rounded-xl">
              <p className="text-xl font-bold">{stats.pending_learner}</p>
              <p className="text-xs text-muted-foreground">Apprenants</p>
            </div>
            <div className="text-center p-3 bg-muted/30 rounded-xl">
              <p className="text-xl font-bold">{stats.pending_admin}</p>
              <p className="text-xs text-muted-foreground">Admin</p>
            </div>
            <div className="text-center p-3 bg-success/5 rounded-xl border border-success/10">
              <p className="text-xl font-bold text-success">{stats.resolved_today}</p>
              <p className="text-xs text-muted-foreground">Résolus auj.</p>
            </div>
          </div>
        )}

        {activeSent.length === 0 ? (
          <div className="flex items-center gap-4 p-4 bg-success/5 rounded-xl border border-success/10">
            <div className="w-10 h-10 rounded-full bg-success/10 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5 text-success" />
            </div>
            <div>
              <p className="font-medium text-sm">Aucune relance active</p>
              <p className="text-xs text-muted-foreground">Toutes les relances ont été traitées</p>
            </div>
          </div>
        ) : (
          <>
            <div className="space-y-2">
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
                className="w-full text-xs text-muted-foreground hover:bg-muted/50"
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

        <div className="flex items-center gap-2 text-xs text-muted-foreground pt-3 border-t border-border/50">
          <div className="w-5 h-5 rounded bg-muted/50 flex items-center justify-center">
            <Clock className="w-3 h-3" />
          </div>
          <span>Exécution automatique quotidienne à 8h</span>
        </div>
      </CardContent>
    </Card>
  );
}
