import { useState, useEffect, useCallback, useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { CheckCircle, XCircle, ArrowRight, ArrowLeft, ChevronLeft } from "lucide-react";
import type { QcmPlayerProps, AnswersMap } from "@/types/qcm";

export default function QcmPlayer({
  questions,
  mode,
  initialAnswers,
  onSubmit,
  onBack,
  autoSaveKey,
  label = "QCM",
}: QcmPlayerProps) {
  const [answers, setAnswers] = useState<AnswersMap>(() => {
    if (initialAnswers) return initialAnswers;
    if (autoSaveKey) {
      try {
        const saved = localStorage.getItem(autoSaveKey);
        if (saved) return JSON.parse(saved);
      } catch {}
    }
    return {};
  });

  const [currentIdx, setCurrentIdx] = useState(0);
  const [confirmed, setConfirmed] = useState<Set<number>>(() => {
    if (mode === "review") return new Set(questions.map((_, i) => i));
    if (initialAnswers) {
      const set = new Set<number>();
      questions.forEach((q, i) => { if (initialAnswers[q.id]?.length) set.add(i); });
      return set;
    }
    return new Set();
  });

  const q = questions[currentIdx];
  const selected = useMemo(() => new Set(answers[q?.id] ?? []), [answers, q?.id]);
  const isConfirmed = confirmed.has(currentIdx);

  // Auto-save to localStorage
  useEffect(() => {
    if (autoSaveKey && mode === "take") {
      localStorage.setItem(autoSaveKey, JSON.stringify(answers));
    }
  }, [answers, autoSaveKey, mode]);

  const toggleChoice = useCallback((choiceId: string) => {
    if (mode === "review" || isConfirmed) return;
    setAnswers(prev => {
      const current = prev[q.id] ?? [];
      const set = new Set(current);
      if (set.has(choiceId)) {
        set.delete(choiceId);
      } else {
        if (q.max_correct === 1) return { ...prev, [q.id]: [choiceId] };
        if (set.size >= q.max_correct) return prev;
        set.add(choiceId);
      }
      return { ...prev, [q.id]: Array.from(set) };
    });
  }, [mode, isConfirmed, q]);

  const confirmAnswer = () => {
    if (selected.size === 0) return;
    setConfirmed(prev => new Set(prev).add(currentIdx));
  };

  const goNext = () => {
    if (currentIdx < questions.length - 1) setCurrentIdx(i => i + 1);
  };
  const goPrev = () => {
    if (currentIdx > 0) setCurrentIdx(i => i - 1);
  };

  const handleSubmit = () => {
    onSubmit?.(answers);
    if (autoSaveKey) localStorage.removeItem(autoSaveKey);
  };

  const allConfirmed = confirmed.size === questions.length;
  const isLast = currentIdx === questions.length - 1;
  const isFirst = currentIdx === 0;

  // In review mode, correct_choice_ids are used; in take mode after confirm we check against them
  const correctIds = useMemo(() => {
    if (q?.correct_choice_ids) return new Set(q.correct_choice_ids);
    return new Set<string>();
  }, [q]);

  const isReview = mode === "review";
  const showFeedback = isReview || isConfirmed;
  const answeredCorrectly = showFeedback && correctIds.size > 0 &&
    selected.size === correctIds.size &&
    [...selected].every(id => correctIds.has(id));

  // Progress stats
  const answeredCount = confirmed.size;
  const correctCount = useMemo(() => {
    if (mode !== "review") return 0;
    return questions.filter((qq, i) => {
      const a = new Set(answers[qq.id] ?? []);
      const c = new Set(qq.correct_choice_ids ?? []);
      return a.size === c.size && [...a].every(id => c.has(id));
    }).length;
  }, [questions, answers, mode]);

  if (!q) return null;

  return (
    <div className="space-y-4 pb-28 md:pb-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {onBack && (
            <Button variant="ghost" size="icon" onClick={onBack} aria-label="Retour">
              <ChevronLeft className="w-5 h-5" />
            </Button>
          )}
          <Badge variant="outline">
            Question {currentIdx + 1}/{questions.length}
          </Badge>
        </div>
        {mode === "review" && (
          <span className="text-sm text-muted-foreground">{correctCount}/{questions.length} correct</span>
        )}
        {mode === "take" && (
          <span className="text-sm text-muted-foreground">{answeredCount}/{questions.length} répondu</span>
        )}
      </div>

      <Progress value={((currentIdx + 1) / questions.length) * 100} className="h-2" />

      {/* Question card */}
      <Card>
        <CardContent className="pt-6 space-y-4">
          <p className="font-medium text-base leading-relaxed" id="qcm-prompt">
            {q.prompt}
          </p>
          {q.max_correct > 1 && (
            <p className="text-xs text-muted-foreground">
              ⚡ {q.max_correct} bonnes réponses attendues
            </p>
          )}

          {/* Choices */}
          <div className="space-y-2" role="group" aria-labelledby="qcm-prompt">
            {q.choices.map(choice => {
              const isSelected = selected.has(choice.id);
              const isCorrect = correctIds.has(choice.id);
              let classes = "w-full text-left flex items-center gap-3 px-4 py-3 rounded-lg border transition-colors";

              if (showFeedback && correctIds.size > 0) {
                if (isCorrect) classes += " border-primary bg-primary/10";
                else if (isSelected && !isCorrect) classes += " border-destructive bg-destructive/10";
              } else if (isSelected) {
                classes += " border-primary bg-primary/5";
              } else {
                classes += " hover:bg-muted";
              }

              return (
                <button
                  key={choice.id}
                  onClick={() => toggleChoice(choice.id)}
                  disabled={showFeedback || mode === "review"}
                  className={classes}
                  role={q.max_correct === 1 ? "radio" : "checkbox"}
                  aria-checked={isSelected}
                  aria-label={choice.label}
                >
                  {q.max_correct === 1 ? (
                    <div
                      className={`w-4 h-4 rounded-full border-2 shrink-0 ${isSelected ? "border-primary bg-primary" : "border-muted-foreground"}`}
                    />
                  ) : (
                    <div
                      className={`w-4 h-4 rounded-sm border-2 shrink-0 flex items-center justify-center ${isSelected ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground"}`}
                    >
                      {isSelected && <CheckCircle className="w-3 h-3" />}
                    </div>
                  )}
                  <span className="flex-1 text-sm">{choice.label}</span>
                  {showFeedback && correctIds.size > 0 && isCorrect && (
                    <CheckCircle className="w-4 h-4 shrink-0 text-primary" />
                  )}
                  {showFeedback && isSelected && !isCorrect && correctIds.size > 0 && (
                    <XCircle className="w-4 h-4 shrink-0 text-destructive" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Validate button (take mode, not yet confirmed) */}
          {mode === "take" && !isConfirmed && (
            <Button className="w-full" onClick={confirmAnswer} disabled={selected.size === 0}>
              Valider
            </Button>
          )}

          {/* Explanation */}
          {showFeedback && q.explanation && (
            <div className="p-3 rounded-lg bg-accent text-accent-foreground text-sm">
              <strong>Explication :</strong> {q.explanation}
            </div>
          )}

          {/* Review badge */}
          {showFeedback && correctIds.size > 0 && (
            <div className="flex justify-center">
              {answeredCorrectly ? (
                <Badge variant="success">Correct ✓</Badge>
              ) : (
                <Badge variant="destructive">Incorrect ✗</Badge>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Sticky footer for navigation — always visible on mobile */}
      <div className="fixed bottom-0 left-0 right-0 md:static md:mt-2 bg-background border-t md:border-0 p-3 md:p-0 flex items-center gap-2 z-40">
        <Button
          variant="outline"
          onClick={goPrev}
          disabled={isFirst}
          className="flex-1 md:flex-none"
          aria-label="Question précédente"
        >
          <ArrowLeft className="w-4 h-4 mr-1" /> Préc.
        </Button>

        {mode === "take" && isLast && allConfirmed ? (
          <Button onClick={handleSubmit} className="flex-1 md:flex-none">
            Soumettre
          </Button>
        ) : (
          <Button
            onClick={goNext}
            disabled={isLast}
            className="flex-1 md:flex-none"
          >
            Suiv. <ArrowRight className="w-4 h-4 ml-1" />
          </Button>
        )}
      </div>
    </div>
  );
}
