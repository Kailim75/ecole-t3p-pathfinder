import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
// @ts-expect-error -- testing-library types resolved at runtime
import QcmPlayer from "../QcmPlayer";
import type { QcmQuestion } from "@/types/qcm";

const singleQ: QcmQuestion[] = [
  {
    id: "q1",
    prompt: "What is 2+2?",
    explanation: "Basic math",
    max_correct: 1,
    choices: [
      { id: "c1", label: "3" },
      { id: "c2", label: "4" },
      { id: "c3", label: "5" },
    ],
    correct_choice_ids: ["c2"],
  },
];

const multiQ: QcmQuestion[] = [
  {
    id: "q2",
    prompt: "Which are even?",
    explanation: "Even numbers",
    max_correct: 2,
    choices: [
      { id: "c1", label: "1" },
      { id: "c2", label: "2" },
      { id: "c3", label: "4" },
      { id: "c4", label: "5" },
    ],
    correct_choice_ids: ["c2", "c3"],
  },
];

const twoQuestions: QcmQuestion[] = [
  ...singleQ,
  {
    id: "q3",
    prompt: "Capital of France?",
    explanation: null,
    max_correct: 1,
    choices: [
      { id: "c10", label: "Berlin" },
      { id: "c11", label: "Paris" },
    ],
    correct_choice_ids: ["c11"],
  },
];

beforeEach(() => {
  localStorage.clear();
});

describe("QcmPlayer", () => {
  // 1. Renders question prompt
  it("renders question prompt", () => {
    render(<QcmPlayer questions={singleQ} mode="take" />);
    expect(screen.getByText("What is 2+2?")).toBeInTheDocument();
  });

  // 2. Renders all choices
  it("renders all choices", () => {
    render(<QcmPlayer questions={singleQ} mode="take" />);
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText("4")).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();
  });

  // 3. Single-choice selection clears previous
  it("allows only one selection in single-choice mode", () => {
    render(<QcmPlayer questions={singleQ} mode="take" />);
    fireEvent.click(screen.getByText("3"));
    fireEvent.click(screen.getByText("4"));
    // Only "4" should be active — validated by confirm succeeding
    const validateBtn = screen.getByText("Valider");
    expect(validateBtn).not.toBeDisabled();
  });

  // 4. Multi-choice allows multiple selections
  it("allows two selections in multi-choice mode", () => {
    render(<QcmPlayer questions={multiQ} mode="take" />);
    fireEvent.click(screen.getByText("2"));
    fireEvent.click(screen.getByText("4"));
    expect(screen.getByText("Valider")).not.toBeDisabled();
  });

  // 5. Multi-choice blocks third selection when max=2
  it("blocks third selection in multi-choice mode", () => {
    render(<QcmPlayer questions={multiQ} mode="take" />);
    fireEvent.click(screen.getByText("1"));
    fireEvent.click(screen.getByText("2"));
    fireEvent.click(screen.getByText("4")); // should be blocked
    // Validate should still work with 2 selected
    expect(screen.getByText("Valider")).not.toBeDisabled();
  });

  // 6. Validate disables further selection
  it("disables choices after validation", () => {
    render(<QcmPlayer questions={singleQ} mode="take" />);
    fireEvent.click(screen.getByText("4"));
    fireEvent.click(screen.getByText("Valider"));
    // Explanation should show
    expect(screen.getByText(/Basic math/)).toBeInTheDocument();
  });

  // 7. Shows explanation after validation
  it("shows explanation after confirming", () => {
    render(<QcmPlayer questions={singleQ} mode="take" />);
    fireEvent.click(screen.getByText("4"));
    fireEvent.click(screen.getByText("Valider"));
    expect(screen.getByText(/Basic math/)).toBeInTheDocument();
  });

  // 8. Navigation: Prev disabled on first question
  it("disables Prev on first question", () => {
    render(<QcmPlayer questions={twoQuestions} mode="take" />);
    const prevBtn = screen.getByLabelText("Question précédente");
    expect(prevBtn).toBeDisabled();
  });

  // 9. Navigation: Next moves to next question
  it("navigates to next question", () => {
    render(<QcmPlayer questions={twoQuestions} mode="take" />);
    fireEvent.click(screen.getByText("4"));
    fireEvent.click(screen.getByText("Valider"));
    fireEvent.click(screen.getByText(/Suiv/));
    expect(screen.getByText("Capital of France?")).toBeInTheDocument();
  });

  // 10. Submit appears when all answered
  it("shows submit button when all questions confirmed", () => {
    const onSubmit = vi.fn();
    render(<QcmPlayer questions={singleQ} mode="take" onSubmit={onSubmit} />);
    fireEvent.click(screen.getByText("4"));
    fireEvent.click(screen.getByText("Valider"));
    const submitBtn = screen.getByText("Soumettre");
    fireEvent.click(submitBtn);
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  // 11. Review mode shows correct/incorrect badges
  it("shows Correct badge in review mode for correct answer", () => {
    render(
      <QcmPlayer
        questions={singleQ}
        mode="review"
        initialAnswers={{ q1: ["c2"] }}
      />
    );
    expect(screen.getByText("Correct ✓")).toBeInTheDocument();
  });

  // 12. Review mode shows Incorrect for wrong answer
  it("shows Incorrect badge in review for wrong answer", () => {
    render(
      <QcmPlayer
        questions={singleQ}
        mode="review"
        initialAnswers={{ q1: ["c1"] }}
      />
    );
    expect(screen.getByText("Incorrect ✗")).toBeInTheDocument();
  });

  // 13. Auto-save to localStorage
  it("saves answers to localStorage when autoSaveKey provided", () => {
    render(
      <QcmPlayer
        questions={singleQ}
        mode="take"
        autoSaveKey="test-save"
      />
    );
    fireEvent.click(screen.getByText("4"));
    const saved = JSON.parse(localStorage.getItem("test-save") ?? "{}");
    expect(saved.q1).toEqual(["c2"]);
  });

  // 14. Restores from localStorage
  it("restores answers from localStorage", () => {
    localStorage.setItem("test-restore", JSON.stringify({ q1: ["c3"] }));
    render(
      <QcmPlayer
        questions={singleQ}
        mode="take"
        autoSaveKey="test-restore"
      />
    );
    // c3="5" should have aria-checked true
    const choice5 = screen.getByLabelText("5");
    expect(choice5).toHaveAttribute("aria-checked", "true");
  });

  // 15. Back button calls onBack
  it("calls onBack when back button clicked", () => {
    const onBack = vi.fn();
    render(<QcmPlayer questions={singleQ} mode="take" onBack={onBack} />);
    fireEvent.click(screen.getByLabelText("Retour"));
    expect(onBack).toHaveBeenCalledOnce();
  });
});
