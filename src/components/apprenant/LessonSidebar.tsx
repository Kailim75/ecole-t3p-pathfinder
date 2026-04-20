import { CheckCircle2, Circle, Clock, PlayCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";
import type { Lesson } from "@/hooks/useModulePlayerData";

interface Props {
  lessons: Lesson[];
  activeLessonId: string | null;
  onSelect: (id: string) => void;
  progressPercent: number;
  completedLessons: number;
}

export default function LessonSidebar({ lessons, activeLessonId, onSelect, progressPercent, completedLessons }: Props) {
  return (
    <div className="flex flex-col h-full">
      {/* Progress header */}
      <div className="p-4 border-b border-border/50">
        <div className="flex items-center justify-between text-sm mb-2">
          <span className="font-semibold text-foreground">Progression</span>
          <span className="text-muted-foreground">{completedLessons}/{lessons.length}</span>
        </div>
        <Progress value={progressPercent} className="h-2" />
        <p className="text-xs text-muted-foreground mt-1">{progressPercent}% terminé</p>
      </div>

      {/* Lesson list */}
      <div className="flex-1 overflow-y-auto">
        <nav className="p-2 space-y-0.5">
          {lessons.map((lesson, idx) => {
            const isActive = lesson.id === activeLessonId;
            const isCompleted = lesson.status === "completed";

            return (
              <button
                key={lesson.id}
                onClick={() => onSelect(lesson.id)}
                className={cn(
                  "w-full flex items-start gap-3 px-3 py-2.5 rounded-lg text-left transition-all group",
                  isActive
                    ? "bg-primary/10 border border-primary/20"
                    : "hover:bg-muted/50",
                )}
              >
                {/* Status icon */}
                <div className="mt-0.5 shrink-0">
                  {isCompleted ? (
                    <CheckCircle2 className="w-4.5 h-4.5 text-emerald-600 dark:text-emerald-400" />
                  ) : isActive ? (
                    <PlayCircle className="w-4.5 h-4.5 text-primary" />
                  ) : (
                    <Circle className="w-4.5 h-4.5 text-muted-foreground/40" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <p className={cn(
                    "text-sm leading-tight",
                    isActive ? "font-semibold text-primary" : isCompleted ? "text-muted-foreground line-through decoration-1" : "text-foreground",
                  )}>
                    {idx + 1}. {lesson.title}
                  </p>
                  {lesson.estimated_minutes && (
                    <div className="flex items-center gap-1 mt-1 text-xs text-muted-foreground">
                      <Clock className="w-3 h-3" />
                      <span>{lesson.estimated_minutes} min</span>
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
