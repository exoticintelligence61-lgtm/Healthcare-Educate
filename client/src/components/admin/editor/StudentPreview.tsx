import { useMemo, useState } from "react";
import { Bookmark, CircleCheck, CircleX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QuestionOptions } from "@/components/practice/QuestionOptions";
import {
  QuestionAside,
  QuestionSetLayout,
  StemSection,
} from "@/components/practice/view/QuestionSetLayout";
import { QuestionPromptCard } from "@/components/practice/view/QuestionPromptCard";
import { ReviewFooter } from "@/components/practice/view/ReviewFooter";
import { ReviewQuestionView } from "@/components/practice/view/ReviewQuestionView";
import { StemPanel } from "@/components/practice/view/StemPanel";
import { PASSAGE_TAB_ID, reviewStemBlocks, splitStemTabs } from "@/lib/practice/stemTabs";
import { OPTION_LABELS, type EditableSet } from "@/lib/admin/editorState";

type StudentPreviewProps = {
  set: EditableSet;
  questionIndex: number;
  onQuestionIndexChange: (index: number) => void;
  variant: "answer" | "review";
  subject: string;
};

/**
 * What a student sees for this set, built from the same components as the practice session, so
 * the preview can't drift from the real thing. Answers picked here are not saved anywhere.
 */
export function StudentPreview({ set, questionIndex, onQuestionIndexChange, variant, subject }: StudentPreviewProps) {
  const question = set.questions[questionIndex];
  const localNumber = questionIndex + 1;
  const [activeTab, setActiveTab] = useState(PASSAGE_TAB_ID);
  const [seenTabs, setSeenTabs] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [showFullStem, setShowFullStem] = useState(false);
  const [showExplanation, setShowExplanation] = useState(true);

  const tabs = useMemo(() => splitStemTabs(set.stem, localNumber), [set.stem, localNumber]);
  if (!question) return null;
  const choice = selected[question.id];

  if (variant === "review") {
    const isCorrect = choice === question.correctOptionIndex;
    return (
      <div className="space-y-4" data-testid="student-preview-review">
        <div className="flex items-center gap-2">
          <span className="text-base font-semibold text-foreground">
            Question {localNumber} of {set.questions.length}
          </span>
          {choice !== undefined && isCorrect && (
            <span className="flex items-center gap-1 text-xs font-medium text-green-600 border border-green-600/40 bg-green-600/10 rounded px-2 py-0.5">
              <CircleCheck className="w-3.5 h-3.5" /> Correct
            </span>
          )}
          {choice !== undefined && !isCorrect && (
            <span className="flex items-center gap-1 text-xs font-medium text-red-600 border border-red-600/40 bg-red-600/10 rounded px-2 py-0.5">
              <CircleX className="w-3.5 h-3.5" /> Incorrect
            </span>
          )}
          {choice === undefined && (
            <span className="text-xs font-medium text-muted-foreground border border-border rounded px-2 py-0.5">
              Not answered
            </span>
          )}
        </div>
        <ReviewQuestionView
          stem={reviewStemBlocks(set.stem, localNumber)}
          question={question}
          selectedIndex={choice}
          optionLabels={OPTION_LABELS}
          showFullStem={showFullStem}
          onToggleFullStem={() => setShowFullStem((prev) => !prev)}
          showExplanation={showExplanation}
          footer={
            <ReviewFooter
              showExplanation={showExplanation}
              onToggleExplanation={() => setShowExplanation((prev) => !prev)}
              subject={subject}
              onReport={() => {}}
            />
          }
        />
      </div>
    );
  }

  return (
    <QuestionSetLayout>
      <StemSection>
        <div className="relative mb-4">
          <h2 className="flex items-center gap-1.5 text-2xl font-semibold">Question {localNumber}</h2>
        </div>
        <StemPanel
          tabs={tabs}
          activeTabId={activeTab}
          isTabSeen={(tabId) => seenTabs.has(tabId)}
          onSelectTab={(tabId) => {
            const tab = tabs.find((candidate) => candidate.id === tabId);
            if (!tab?.unlocked) return;
            setActiveTab(tabId);
            if (tabId !== PASSAGE_TAB_ID) setSeenTabs((prev) => new Set(prev).add(tabId));
          }}
        />
      </StemSection>

      <QuestionAside>
        <QuestionPromptCard
          variant="answer"
          prompt={question.prompt}
          contentBlocks={question.contentBlocks}
          action={
            <button className="flex-shrink-0 p-0.5 rounded hover:bg-muted/60 transition-colors" aria-label="Bookmark question" type="button">
              <Bookmark className="w-5 h-5 transition-colors text-primary/70" />
            </button>
          }
        />
        <div className="mt-4">
          <QuestionOptions
            mode="answer"
            question={question}
            optionLabels={OPTION_LABELS}
            selectedIndex={choice}
            onSelect={(index) => setSelected((prev) => ({ ...prev, [question.id]: index }))}
          />
          <div className="mt-5 flex justify-end">
            <Button variant="outline" disabled={questionIndex === 0} onClick={() => onQuestionIndexChange(questionIndex - 1)} className="mr-2">
              Previous
            </Button>
            <Button
              disabled={choice === undefined || questionIndex >= set.questions.length - 1}
              onClick={() => onQuestionIndexChange(questionIndex + 1)}
              className="bg-primary hover:bg-primary/90"
            >
              Next
            </Button>
          </div>
        </div>
      </QuestionAside>
    </QuestionSetLayout>
  );
}
