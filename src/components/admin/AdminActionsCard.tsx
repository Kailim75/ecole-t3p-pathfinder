import { useAdminActions } from "@/hooks/useAdminActions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, ArrowRight, CheckCircle, ClipboardCheck, Users } from "lucide-react";

const iconMap: Record<string, React.ReactNode> = {
  admin_review_documents: <ClipboardCheck className="w-5 h-5 text-warning" />,
  admin_blocked_learners: <AlertTriangle className="w-5 h-5 text-destructive" />,
  admin_stale_learners: <Users className="w-5 h-5 text-muted-foreground" />,
};

export default function AdminActionsCard() {
  const { actions, loading } = useAdminActions();
  const navigate = useNavigate();

  if (loading) {
    return <Skeleton className="h-32 w-full rounded-lg" />;
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          🎯 Actions prioritaires
        </CardTitle>
      </CardHeader>
      <CardContent>
        {actions.length === 0 ? (
          <div className="flex items-center gap-3 p-3 bg-success/5 rounded-lg">
            <CheckCircle className="w-5 h-5 text-success shrink-0" />
            <div>
              <p className="font-medium text-sm">Aucune action prioritaire</p>
              <p className="text-xs text-muted-foreground">Tout est à jour</p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {actions.map((action, i) => (
              <div
                key={i}
                className="flex items-center justify-between gap-3 p-3 bg-muted rounded-lg"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="shrink-0">
                    {iconMap[action.action_type] ?? <ArrowRight className="w-5 h-5" />}
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-sm truncate">{action.title}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {action.description}
                    </p>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="shrink-0"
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
