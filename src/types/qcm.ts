/** Shared types for the unified QCM player (Quiz + Examens) */

export interface QcmChoice {
  id: string;
  label: string;
}

export interface QcmQuestion {
  id: string;
  prompt: string;
  explanation: string | null;
  choices: QcmChoice[];
  /** 1 = single-choice, 2 = multi-choice (max 2 per business rule) */
  max_correct: 1 | 2;
  /** Only populated in review mode */
  correct_choice_ids?: string[];
}

/** User answers indexed by question id */
export type AnswersMap = Record<string, string[]>;

export interface QcmPlayerProps {
  questions: QcmQuestion[];
  mode: "take" | "review";
  /** Current user answers — player owns state in take mode, read-only in review */
  initialAnswers?: AnswersMap;
  /** Called when user submits all answers (take mode only) */
  onSubmit?: (answers: AnswersMap) => void;
  /** Called when user clicks back / close */
  onBack?: () => void;
  /** localStorage key for auto-save (opt-in) */
  autoSaveKey?: string;
  /** Pass score for result display context */
  passScore?: number;
  /** Label for the assessment (e.g. "Quiz" or "Examen") */
  label?: string;
}
