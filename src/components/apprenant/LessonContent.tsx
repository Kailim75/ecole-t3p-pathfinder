import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, ChevronRight, Clock, Lightbulb, AlertTriangle, BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import ReactMarkdown from "react-markdown";
import type { Lesson } from "@/hooks/useModulePlayerData";

interface Props {
  lesson: Lesson;
  lessonIndex: number;
  totalLessons: number;
  onMarkCompleted: () => void;
  onNext: () => void;
  hasNext: boolean;
}

export default function LessonContent({ lesson, lessonIndex, totalLessons, onMarkCompleted, onNext, hasNext }: Props) {
  const isCompleted = lesson.status === "completed";

  return (
    <div className="max-w-3xl mx-auto">
      {/* Lesson header */}
      <div className="mb-6 pb-4 border-b border-border/50">
        <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
          <BookOpen className="w-4 h-4" />
          <span>Leçon {lessonIndex + 1} sur {totalLessons}</span>
          {lesson.estimated_minutes && (
            <>
              <span>•</span>
              <Clock className="w-3.5 h-3.5" />
              <span>{lesson.estimated_minutes} min</span>
            </>
          )}
          {isCompleted && (
            <Badge variant="success" className="ml-auto gap-1 text-xs">
              <CheckCircle2 className="w-3 h-3" /> Terminée
            </Badge>
          )}
        </div>
        <h2 className="text-xl sm:text-2xl font-bold text-foreground">
          {lesson.title}
        </h2>
      </div>

      {/* Markdown content */}
      {lesson.content_markdown ? (
        <article className="prose prose-sm sm:prose-base dark:prose-invert max-w-none
          prose-headings:font-bold prose-headings:text-foreground
          prose-h2:text-lg prose-h2:mt-8 prose-h2:mb-3 prose-h2:pb-2 prose-h2:border-b prose-h2:border-border/50
          prose-h3:text-base prose-h3:mt-6 prose-h3:mb-2
          prose-p:text-muted-foreground prose-p:leading-relaxed
          prose-li:text-muted-foreground
          prose-strong:text-foreground prose-strong:font-semibold
          prose-blockquote:border-l-primary prose-blockquote:bg-primary/5 prose-blockquote:py-1 prose-blockquote:px-4 prose-blockquote:rounded-r-lg prose-blockquote:not-italic
          prose-code:bg-muted prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-code:text-sm prose-code:font-normal
          prose-table:border prose-table:border-border prose-th:bg-muted/50 prose-th:p-2 prose-td:p-2 prose-td:border prose-td:border-border
        ">
          <ReactMarkdown
            components={{
              blockquote: ({ children, ...props }) => {
                const text = String(children);
                const isImportant = text.includes("⚠") || text.includes("Important") || text.includes("Attention");
                const isTip = text.includes("💡") || text.includes("Astuce") || text.includes("Conseil");
                return (
                  <blockquote
                    {...props}
                    className={cn(
                      "my-4 p-4 rounded-r-lg border-l-4 not-italic",
                      isImportant
                        ? "border-l-warning bg-warning/5"
                        : isTip
                          ? "border-l-info bg-info/5"
                          : "border-l-primary bg-primary/5"
                    )}
                  >
                    <div className="flex items-start gap-2">
                      {isImportant ? (
                        <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
                      ) : isTip ? (
                        <Lightbulb className="w-4 h-4 text-info shrink-0 mt-0.5" />
                      ) : null}
                      <div>{children}</div>
                    </div>
                  </blockquote>
                );
              },
            }}
          >
            {lesson.content_markdown}
          </ReactMarkdown>
        </article>
      ) : (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="w-16 h-16 rounded-2xl bg-muted/50 flex items-center justify-center mb-4">
            <BookOpen className="w-8 h-8 text-muted-foreground" />
          </div>
          <p className="text-muted-foreground">Le contenu de cette leçon est en cours de rédaction.</p>
        </div>
      )}

      {/* Bottom actions */}
      <div className="mt-8 pt-6 border-t border-border/50 flex flex-col sm:flex-row items-center gap-3">
        {!isCompleted ? (
          <Button onClick={onMarkCompleted} size="lg" className="gap-2 w-full sm:w-auto">
            <CheckCircle2 className="w-4 h-4" />
            Marquer comme terminée
          </Button>
        ) : (
          <div className="flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400 font-medium">
            <CheckCircle2 className="w-4 h-4" />
            Leçon terminée
          </div>
        )}
        {hasNext && (
          <Button
            variant={isCompleted ? "default" : "outline"}
            size="lg"
            onClick={onNext}
            className="gap-2 w-full sm:w-auto"
          >
            Leçon suivante <ChevronRight className="w-4 h-4" />
          </Button>
        )}
      </div>
    </div>
  );
}
