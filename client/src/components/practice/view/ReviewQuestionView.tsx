import type { ReactNode } from "react";
import type { PracticeMcqQuestion, StemBlock } from "@shared/models/practice";
import { QuestionOptions } from "@/components/practice/QuestionOptions";
import { RichContent, richWrapperTag } from "@/components/practice/RichContent";
import { StemBlockRenderer } from "@/components/practice/StemBlockRenderer";
import { WorkedSolutionView } from "@/components/practice/WorkedSolutionView";
import { QuestionPromptCard } from "@/components/practice/view/QuestionPromptCard";

function ExplanationTag({ question }: { question: PracticeMcqQuestion }) {
  const explanation = question.explanation!;
  const Tag = richWrapperTag(explanation, "p");
  return (
    <Tag className="text-sm text-foreground/85 leading-relaxed">
      <RichContent value={explanation} />
    </Tag>
  );
}

type ReviewQuestionViewProps = {
  stem: StemBlock[];
  question: PracticeMcqQuestion;
  selectedIndex?: number;
  optionLabels: string[];
  showFullStem: boolean;
  onToggleFullStem: () => void;
  showExplanation: boolean;
  /** Controls row inside the bottom card (show/hide answers, subject, report). */
  footer: ReactNode;
};

/**
 * Body of the review page: collapsible stem, prompt, options with the correct answer marked,
 * worked solution and explanation. Returns siblings, so the parent controls vertical spacing.
 */
export function ReviewQuestionView({
  stem,
  question,
  selectedIndex,
  optionLabels,
  showFullStem,
  onToggleFullStem,
  showExplanation,
  footer,
}: ReviewQuestionViewProps) {
  return (
    <>
      {/* Stem (collapsible) */}
      <div className="text-sm text-foreground/90 leading-relaxed">
        <div className={`${showFullStem ? "" : "max-h-72 overflow-hidden relative"}`}>
          <StemBlockRenderer blocks={stem} />
          {!showFullStem && (
            <div className="absolute bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-background to-transparent pointer-events-none" />
          )}
        </div>
        <button onClick={onToggleFullStem} className="mt-1 text-sm text-primary hover:underline">
          {showFullStem ? "Show less" : "Show more"}
        </button>
      </div>

      {/* Question prompt and per-question content blocks */}
      <QuestionPromptCard
        variant="review"
        prompt={question.prompt}
        contentBlocks={question.contentBlocks}
      />

      {/* Options */}
      <QuestionOptions
        mode="review"
        question={question}
        optionLabels={optionLabels}
        selectedIndex={selectedIndex}
        correctIndex={question.correctOptionIndex}
      />

      {/* Worked solution */}
      {showExplanation && question.workedSolution && (
        <div className="rounded-lg border border-border bg-card p-5 space-y-4">
          <h3 className="text-base font-semibold text-foreground">Worked solution</h3>
          <WorkedSolutionView solution={question.workedSolution} />
        </div>
      )}

      {/* Explanation, subject and report */}
      <div className="rounded-lg border border-border bg-card p-4 space-y-3">
        {showExplanation &&
          !question.workedSolution &&
          (question.explanation ? (
            <ExplanationTag question={question} />
          ) : (
            <p className="text-sm text-muted-foreground italic">No explanation available.</p>
          ))}
        {footer}
      </div>
    </>
  );
}
