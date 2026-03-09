import { useNextAction, type NextAction } from "@/hooks/useNextAction";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, ArrowRight, BookOpen, CheckCircle, FileText, Play } from "lucide-react";

const iconMap: Record<string, React.ReactNode> = {
  document_required: <FileText className="w-5 h-5" />,
  document_resubmit: <AlertTriangle className="w-5 h-5" />,
  resume_module: <Play className="w-5 h-5" />,
  resume_lesson: <Play className="w-5 h-5" />,
  start_module: <BookOpen className="w-5 h-5" />,
  take_quiz: <BookOpen className="w-5 h-5" />,
  completed: <CheckCircle className="w-5 h-5" />,
  no_enrollment: <BookOpen className="w-5 h-5" />,
};

export default function NextActionBanner() {
  const { action, loading } = useNextAction();
  const navigate = useNavigate();

  if (loading) {
    return <Skeleton className="h-20 w-full rounded-lg" />;
  }

  if (!action) return null;

  const isBlocking = action.blocking;
  const isCompleted = action.action_type === "completed";

  return (
    <Card
      className={
        isBlocking
          ? "border-destructive bg-destructive/5"
          : isCompleted
            ? "border-success bg-success/5"
            : "bg-primary text-primary-foreground"
      }
    >
      <CardContent className="pt-5 pb-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
              isBlocking
                ? "bg-destructive/10 text-destructive"
                : isCompleted
                  ? "bg-success/10 text-success"
                  : "bg-primary-foreground/20 text-primary-foreground"
            }`}
          >
            {iconMap[action.action_type] ?? <ArrowRight className="w-5 h-5" />}
          </div>
          <div className="min-w-0">
            <h2 className={`font-bold text-sm sm:text-base truncate ${
              isBlocking ? "text-destructive" : isCompleted ? "text-success" : ""
            }`}>
              {action.title}
            </h2>
            <p className={`text-xs sm:text-sm truncate ${
              isBlocking
                ? "text-destructive/70"
                : isCompleted
                  ? "text-success/70"
                  : "text-primary-foreground/80"
            }`}>
              {action.description}
            </p>
          </div>
        </div>
        <Button
          size="sm"
          variant={isBlocking ? "destructive" : isCompleted ? "outline" : "secondary"}
          className="shrink-0"
          onClick={() => navigate(action.cta_route)}
        >
          {action.cta_label}
          <ArrowRight className="w-4 h-4 ml-1" />
        </Button>
      </CardContent>
    </Card>
  );
}
