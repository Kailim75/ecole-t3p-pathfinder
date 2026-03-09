import { useAdminActions } from "@/hooks/useAdminActions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, ArrowRight, CheckCircle, ClipboardCheck, Users, Zap } from "lucide-react";

const iconMap: Record<string, React.ReactNode> = {
  admin_review_documents: <ClipboardCheck className="w-4 h-4" />,
  admin_blocked_learners: <AlertTriangle className="w-4 h-4" />,
  admin_stale_learners: <Users className="w-4 h-4" />,
};

const colorMap: Record<string, string> = {
  admin_review_documents: "bg-warning/10 text-warning border-warning/20",
  admin_blocked_learners: "bg-destructive/10 text-destructive border-destructive/20",
  admin_stale_learners: "bg-muted text-muted-foreground border-muted",
};

export default function AdminActionsCard() {
  const { actions, loading } = useAdminActions();
  const navigate = useNavigate();

  if (loading) {
    return (
      <Card className="border-0 shadow-md">
        <CardHeader className="pb-3">
          <Skeleton className="h-5 w-40" />
        </CardHeader>
        <CardContent className="space-y-3">
          {[...Array(2)].map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-0 shadow-md">
      <CardHeader className="pb-3 flex flex-row items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-warning/10 flex items-center justify-center">
            <Zap className="w-4 h-4 text-warning" />
          </div>
          <CardTitle className="text-base font-semibold">Actions prioritaires</CardTitle>
        </div>
        {actions.length > 0 && (
          <Badge variant="secondary" className="text-xs font-medium">
            {actions.length} action{actions.length > 1 ? "s" : ""}
          </Badge>
        )}
      </CardHeader>
      <CardContent>
        {actions.length === 0 ? (
          <div className="flex items-center gap-4 p-4 bg-success/5 rounded-xl border border-success/10">
            <div className="w-10 h-10 rounded-full bg-success/10 flex items-center justify-center shrink-0">
              <CheckCircle className="w-5 h-5 text-success" />
            </div>
            <div>
              <p className="font-medium text-sm">Tout est à jour</p>
              <p className="text-xs text-muted-foreground">Aucune action prioritaire requise</p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {actions.map((action, i) => (
              <div
                key={i}
                className={`flex items-center justify-between gap-3 p-4 rounded-xl border ${colorMap[action.action_type] || "bg-muted border-muted"}`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-background/80 flex items-center justify-center shrink-0">
                    {iconMap[action.action_type] ?? <ArrowRight className="w-4 h-4" />}
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-sm truncate">{action.title}</p>
                    <p className="text-xs opacity-80 truncate">{action.description}</p>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  className="shrink-0 bg-background/80 hover:bg-background"
                  onClick={() => navigate(action.cta_route)}
                >
                  {action.cta_label}
                  <ArrowRight className="w-3 h-3 ml-1" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
