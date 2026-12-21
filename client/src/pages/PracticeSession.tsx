import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useParams, useSearch } from "wouter";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import {
  useCreatePracticeAttempt,
  usePracticeAttempt,
  useRecordPracticeAnswer,
  useReportPracticeQuestion,
  useUpdatePracticeAttempt,
} from "@/hooks/use-practice-progress";
import {
  getPracticeSessionPath,
  PRACTICE_HISTORY_PATH,
} from "@/lib/practice-routes";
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
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Bookmark, ChevronDown, ChevronLeft, ChevronRight, CircleCheck, CircleX, FlaskConical, LogOut, Navigation, X } from "lucide-react";
import { Watermark } from "@/components/practice/Watermark";

const OPTION_LABELS = ["A", "B", "C", "D", "E"];

function answerKey(setId: number, questionId: string) {
  return `${setId}:${questionId}`;
}

export default function PracticeSession() {
  const { category: categoryId, subcategory: subcategoryId } = useParams<{
    category: string;
    subcategory: string;
  }>();
  const [, setLocation] = useLocation();
  const search = useSearch();
  const params = new URLSearchParams(search);
  const parsedSets = Number.parseInt(params.get("sets") || "1", 10);
  const requestedSets = Number.isFinite(parsedSets)
    ? Math.min(Math.max(parsedSets, 1), 10)
    : 1;
  const attemptParam = params.get("attempt");
  const attemptId =
    attemptParam && /^\d+$/.test(attemptParam)
      ? Number.parseInt(attemptParam, 10)
      : undefined;

  const createAttemptMutation = useCreatePracticeAttempt();
  const startAttempt = createAttemptMutation.mutate;
  const attemptQuery = usePracticeAttempt(attemptId);
  const updateAttemptMutation = useUpdatePracticeAttempt(attemptId);
  const saveSnapshot = updateAttemptMutation.mutate;
  const data = attemptQuery.data;
  // Without an attempt id (old links / direct navigation) we resume the newest
  // in-progress attempt for this topic, or start a new one, then re-route to it.
  const isLoading =
    attemptId === undefined
      ? !createAttemptMutation.isError
      : attemptQuery.isLoading;
  const error =
    attemptId === undefined ? createAttemptMutation.error : attemptQuery.error;
  const recordAnswerMutation = useRecordPracticeAnswer(categoryId);
  const reportQuestionMutation = useReportPracticeQuestion();
  const { toast } = useToast();
  const [reportDialogOpen, setReportDialogOpen] = useState(false);
  const [reportMessage, setReportMessage] = useState("");

  const questionSets = useMemo(() => data?.questionSets ?? [], [data]);
  const savedAnswers = useMemo(() => data?.savedAnswers ?? {}, [data]);

  const sessionQuestions = useMemo(
    () =>
      questionSets.flatMap((set, setIndex) =>
        set.questions.map((question, localIndex) => ({
          setIndex,
          localNumber: localIndex + 1,
          question,
        })),
      ),
    [questionSets],
  );

  const questions = useMemo(
    () => sessionQuestions.map((entry) => entry.question),
    [sessionQuestions],
  );

  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedByQuestionId, setSelectedByQuestionId] = useState<
    Record<string, number>
  >({});
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());
  const [showNavigator, setShowNavigator] = useState(false);
  const [activeStemTab, setActiveStemTab] = useState<string>(PASSAGE_TAB_ID);
  // Keys are `${questionSetId}:${tabId}`; a tab shows a "new" dot until it has been opened.
  const [seenStemTabKeys, setSeenStemTabKeys] = useState<Set<string>>(new Set());
  const [showPreFinish, setShowPreFinish] = useState(false);
  const [completedAt, setCompletedAt] = useState<Date | null>(null);
  const [isReviewMode, setIsReviewMode] = useState(false);
  const [showExplanation, setShowExplanation] = useState(true);
  const [showFullStem, setShowFullStem] = useState(false);
  const [hasHydrated, setHasHydrated] = useState(false);
  const lastSyncedSnapshot = useRef<string>("");
  const bootstrapStarted = useRef(false);

  const currentEntry = sessionQuestions[currentQuestionIndex];
  const currentQuestion = currentEntry?.question;
  const questionSet = currentEntry
    ? questionSets[currentEntry.setIndex]
    : undefined;
  const currentLocalQuestionNumber = currentEntry?.localNumber ?? 1;
  const currentQuestionNumber = currentQuestionIndex + 1;

  // Start (or resume) an attempt when the URL does not name one.
  useEffect(() => {
    if (
      attemptId !== undefined ||
      bootstrapStarted.current ||
      !categoryId ||
      !subcategoryId
    ) {
      return;
    }
    bootstrapStarted.current = true;

    startAttempt(
      {
        categoryId,
        subcategoryId,
        sets: requestedSets,
        resumeExisting: true,
      },
      {
        onSuccess: ({ attempt }) =>
          setLocation(
            getPracticeSessionPath(
              attempt.categoryId,
              attempt.subcategoryId,
              attempt.setsCount,
              attempt.id,
            ),
            { replace: true },
          ),
      },
    );
  }, [attemptId, categoryId, subcategoryId, requestedSets, startAttempt, setLocation]);

  // Keep the URL in sync with the attempt's real topic (e.g. hand-edited links).
  const routeMismatch =
    data !== undefined &&
    (data.attempt.categoryId !== categoryId ||
      data.attempt.subcategoryId !== subcategoryId);

  useEffect(() => {
    if (!data || !routeMismatch) return;
    setLocation(
      getPracticeSessionPath(
        data.attempt.categoryId,
        data.attempt.subcategoryId,
        data.attempt.setsCount,
        data.attempt.id,
      ),
      { replace: true },
    );
  }, [data, routeMismatch, setLocation]);

  // Restore the attempt exactly as it was left: answers, bookmarks and the
  // current question. Completed attempts open straight on the results page.
  useEffect(() => {
    if (hasHydrated || !data || routeMismatch || sessionQuestions.length === 0) {
      return;
    }

    const restored: Record<string, number> = {};
    sessionQuestions.forEach((entry) => {
      const set = questionSets[entry.setIndex];
      const key = answerKey(set.id, entry.question.id);
      const saved = savedAnswers[key];
      if (saved) restored[key] = saved.selectedOptionIndex;
    });

    const bookmarks = new Set(data.bookmarkedKeys);
    let startIndex = Math.min(
      data.attempt.currentQuestionIndex,
      sessionQuestions.length - 1,
    );

    if (data.attempt.status === "COMPLETED") {
      startIndex = sessionQuestions.length;
      setCompletedAt(
        new Date(data.attempt.completedAt ?? data.attempt.updatedAt),
      );
    }

    lastSyncedSnapshot.current = JSON.stringify([
      startIndex,
      Array.from(bookmarks).sort(),
    ]);
    setSelectedByQuestionId(restored);
    setBookmarkedIds(bookmarks);
    setCurrentQuestionIndex(startIndex);
    setHasHydrated(true);
  }, [hasHydrated, data, routeMismatch, sessionQuestions, questionSets, savedAnswers]);

  const isFinished = completedAt !== null;

  // Snapshot the position/bookmarks shortly after they change so a refresh or
  // closed tab resumes in the right place, not only after "Save & Exit".
  useEffect(() => {
    if (
      !hasHydrated ||
      !attemptId ||
      isFinished ||
      currentQuestionIndex >= sessionQuestions.length
    ) {
      return;
    }

    const bookmarkedKeys = Array.from(bookmarkedIds).sort();
    const snapshot = JSON.stringify([currentQuestionIndex, bookmarkedKeys]);
    if (snapshot === lastSyncedSnapshot.current) return;

    const handle = setTimeout(() => {
      lastSyncedSnapshot.current = snapshot;
      saveSnapshot({ currentQuestionIndex, bookmarkedKeys });
    }, 800);

    return () => clearTimeout(handle);
  }, [
    hasHydrated,
    attemptId,
    isFinished,
    currentQuestionIndex,
    bookmarkedIds,
    sessionQuestions.length,
    saveSnapshot,
  ]);

  // The stem is split into tabs: Passage, plus any Additional Information / custom tabs
  // (see splitStemTabs for the authoring formats and unlock rules).
  const stemTabs = useMemo(
    () => (questionSet ? splitStemTabs(questionSet.stem, currentLocalQuestionNumber) : []),
    [questionSet, currentLocalQuestionNumber],
  );

  // Reset to the passage tab whenever a new question set comes into view.
  useEffect(() => {
    setActiveStemTab(PASSAGE_TAB_ID);
  }, [questionSet?.id]);

  function handleSelectStemTab(tabId: string) {
    const tab = stemTabs.find((candidate) => candidate.id === tabId);
    if (!tab || !tab.unlocked || !questionSet) return;
    setActiveStemTab(tabId);
    if (tabId !== PASSAGE_TAB_ID) {
      setSeenStemTabKeys((prev) => new Set(prev).add(`${questionSet.id}:${tabId}`));
    }
  }

  function toggleBookmark(questionId: string) {
    setBookmarkedIds((prev) => {
      const next = new Set(prev);
      next.has(questionId) ? next.delete(questionId) : next.add(questionId);
      return next;
    });
  }

  const selectedOptionIndex = useMemo(() => {
    if (!currentQuestion || !questionSet) {
      return undefined;
    }

    return selectedByQuestionId[answerKey(questionSet.id, currentQuestion.id)];
  }, [currentQuestion, questionSet, selectedByQuestionId]);

  const isComplete =
    questions.length > 0 && currentQuestionIndex >= questions.length;

  if (isLoading || routeMismatch || (questionSets.length > 0 && !hasHydrated)) {
    return (
      <DashboardLayout>
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <p className="text-muted-foreground">Loading practice session...</p>
        </div>
      </DashboardLayout>
    );
  }

  if (questionSets.length === 0) {
    return (
      <DashboardLayout>
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <h1 className="text-2xl font-semibold text-foreground mb-3">
            {error
              ? "We couldn't open this attempt"
              : "No question set is available for this topic yet"}
          </h1>
          <p className="text-sm text-muted-foreground mb-5">
            {error instanceof Error
              ? error.message
              : "Add one question set using POST /api/practice/content, then start practice again."}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => setLocation(PRACTICE_HISTORY_PATH)}
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to History
            </Button>
            <Button
              variant="outline"
              onClick={() => setLocation(`/dashboard/practice/${categoryId}`)}
            >
              Back to Topic
            </Button>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  function handleSelectOption(optionIndex: number) {
    if (!currentQuestion || !questionSet || isFinished) return;

    setSelectedByQuestionId((prev) => ({
      ...prev,
      [answerKey(questionSet.id, currentQuestion.id)]: optionIndex,
    }));

    recordAnswerMutation.mutate({
      categoryId: String(categoryId),
      subcategoryId: String(subcategoryId),
      questionKey: `${questionSet.id}:${currentQuestion.id}`,
      isCorrect: optionIndex === currentQuestion.correctOptionIndex,
      selectedOptionIndex: optionIndex,
      attemptId,
      currentQuestionIndex,
    });
  }

  function handleNext() {
    if (currentQuestionIndex >= questions.length - 1) {
      setShowPreFinish(true);
    } else {
      setCurrentQuestionIndex((prev) => prev + 1);
    }
  }

  function handlePrevious() {
    setCurrentQuestionIndex((prev) => Math.max(prev - 1, 0));
  }

  function handleSaveAndExit() {
    if (!attemptId || isFinished) {
      setLocation(PRACTICE_HISTORY_PATH, { replace: true });
      return;
    }

    // The server marks the attempt completed only if every question is answered.
    updateAttemptMutation.mutate(
      {
        action: "save",
        currentQuestionIndex,
        bookmarkedKeys: Array.from(bookmarkedIds),
      },
      {
        onSuccess: () => setLocation(PRACTICE_HISTORY_PATH, { replace: true }),
        onError: (err) =>
          toast({
            title: "Could not save your progress",
            description: err instanceof Error ? err.message : "Please try again.",
            variant: "destructive",
          }),
      },
    );
  }

  function handleFinish() {
    updateAttemptMutation.mutate(
      {
        action: "finish",
        currentQuestionIndex: Math.min(currentQuestionIndex, questions.length - 1),
        bookmarkedKeys: Array.from(bookmarkedIds),
      },
      {
        onSuccess: ({ attempt }) => {
          setCompletedAt(new Date(attempt.completedAt ?? Date.now()));
          setShowPreFinish(false);
          setCurrentQuestionIndex(questions.length);
        },
        onError: (err) =>
          toast({
            title: "Could not finish the session",
            description: err instanceof Error ? err.message : "Please try again.",
            variant: "destructive",
          }),
      },
    );
  }

  function handleSubmitReport(
    targetSet: { id: number } | undefined,
    targetQuestionId: string | undefined,
  ) {
    if (!targetSet || !targetQuestionId || !reportMessage.trim()) return;

    reportQuestionMutation.mutate(
      {
        categoryId: String(categoryId),
        subcategoryId: String(subcategoryId),
        questionSetId: targetSet.id,
        questionId: targetQuestionId,
        message: reportMessage.trim(),
      },
      {
        onSuccess: () => {
          toast({ title: "Thanks — we'll review this question." });
          setReportDialogOpen(false);
          setReportMessage("");
        },
        onError: (err) => {
          toast({
            title: "Could not submit report",
            description: err instanceof Error ? err.message : "Please try again.",
            variant: "destructive",
          });
        },
      },
    );
  }

  if (showPreFinish) {
    const answeredCount = Object.keys(selectedByQuestionId).length;
    return (
      <DashboardLayout>
        <div className="min-h-[calc(100vh-4rem)] flex flex-col">
          <div className="flex-1 flex flex-col items-center justify-center px-4 py-16">
            <div className="w-full max-w-2xl">
              <h1 className="text-2xl font-bold text-primary text-center mb-8 tracking-wide uppercase">
                Healthcare Educate
              </h1>
              <p className="text-xl font-semibold text-primary mb-6">
                You are about to complete your practice session.
              </p>
              <div className="rounded border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-700 px-5 py-4 mb-6 text-foreground">
                You have answered {answeredCount} out of {questions.length} question{questions.length !== 1 ? "s" : ""}.
              </div>
              <p className="text-sm text-foreground/80 mb-4">
                If you would like to go back to answer any questions you may have missed, or to change any of your selected answers, please click &apos;Go Back&apos;.
              </p>
              <p className="text-sm text-foreground/80">
                Click &quot;Finish&quot; to mark your work.
              </p>
            </div>
          </div>
          <div className="sticky bottom-0 border-t border-border bg-muted/60 backdrop-blur-sm px-6 py-4 flex items-center justify-between">
            <Button
              onClick={() => setShowPreFinish(false)}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              Go Back
            </Button>
            <Button
              onClick={handleFinish}
              disabled={updateAttemptMutation.isPending}
              className="bg-green-700 hover:bg-green-800 text-white"
            >
              {updateAttemptMutation.isPending ? "Finishing..." : "Finish"}
            </Button>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  if (isComplete) {
    const answeredCount = Object.keys(selectedByQuestionId).length;
    const correctCount = sessionQuestions.filter((entry) => {
      const set = questionSets[entry.setIndex];
      return (
        selectedByQuestionId[answerKey(set.id, entry.question.id)] ===
        entry.question.correctOptionIndex
      );
    }).length;
    const categoryLabel = (categoryId ?? "")
      .split("-")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
    const completedLabel = completedAt
      ? completedAt.toLocaleDateString("en-AU", {
          weekday: "short",
          day: "numeric",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "";

    return (
      <DashboardLayout>
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-8 items-start">
            {/* Main */}
            <div>
              <button
                onClick={() => setLocation(PRACTICE_HISTORY_PATH)}
                className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mb-3"
              >
                <ArrowLeft className="w-4 h-4" />
                Practice history
              </button>
              <h1 className="text-3xl font-bold text-foreground mb-1">
                Untimed Practice Results
              </h1>
              {completedLabel && (
                <p className="text-sm text-muted-foreground mb-5">
                  Completed {completedLabel}
                </p>
              )}
              <Button
                onClick={() => {
                  setCurrentQuestionIndex(0);
                  setShowFullStem(false);
                  setShowExplanation(true);
                  setIsReviewMode(true);
                }}
                className="mb-8"
              >
                Review All Questions
              </Button>

              <div className="flex flex-wrap gap-2">
                {sessionQuestions.map((entry, idx) => {
                  const set = questionSets[entry.setIndex];
                  const sel = selectedByQuestionId[answerKey(set.id, entry.question.id)];
                  const isCorrect = sel === entry.question.correctOptionIndex;
                  const isWrong = sel !== undefined && !isCorrect;
                  return (
                    <button
                      key={idx}
                      onClick={() => {
                        setCurrentQuestionIndex(idx);
                        setShowFullStem(false);
                        setShowExplanation(true);
                        setIsReviewMode(true);
                      }}
                      className={`w-11 h-11 rounded text-sm font-medium border transition-colors flex items-center justify-center text-white ${
                        isCorrect
                          ? "bg-green-600 border-green-600"
                          : isWrong
                          ? "bg-red-600 border-red-600"
                          : "bg-muted border-border text-foreground"
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sidebar */}
            <div className="rounded-lg border border-border bg-card p-5">
              <h3 className="text-base font-semibold text-foreground mb-4">
                Practice results
              </h3>
              <div className="flex items-center gap-2 mb-3">
                <FlaskConical className="w-4 h-4 text-primary flex-shrink-0" />
                <span className="text-sm font-medium text-foreground">
                  {categoryLabel}
                </span>
              </div>
              <p className="text-2xl font-bold text-foreground mb-2">
                {correctCount}
                <span className="text-base font-normal text-muted-foreground">
                  /{questions.length} correct
                </span>
              </p>
              <div className="w-full h-2 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full transition-all"
                  style={{
                    width: `${questions.length > 0 ? (correctCount / questions.length) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  if (isReviewMode) {
    const reviewEntry = sessionQuestions[currentQuestionIndex];
    const reviewSet = reviewEntry ? questionSets[reviewEntry.setIndex] : undefined;
    const reviewQuestion = reviewEntry?.question;
    const reviewKey =
      reviewSet && reviewQuestion
        ? answerKey(reviewSet.id, reviewQuestion.id)
        : undefined;
    const reviewSelected = reviewKey ? selectedByQuestionId[reviewKey] : undefined;
    const reviewCorrect = reviewQuestion ? reviewQuestion.correctOptionIndex : -1;
    const optionLabels = OPTION_LABELS;
    const isCurrentCorrect = reviewSelected === reviewCorrect;
    const isCurrentWrong = reviewSelected !== undefined && !isCurrentCorrect;
    const categoryLabel = (categoryId ?? "")
      .split("-")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");

    return (
      <DashboardLayout>
        <Watermark
          className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-4 space-y-3 practice-protected"
          onContextMenu={(event) => event.preventDefault()}
        >
          {/* Top bar */}
          <div className="flex items-center justify-between py-1">
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => {
                  setIsReviewMode(false);
                  setCurrentQuestionIndex(questions.length);
                }}
                className="p-1 hover:bg-muted rounded transition-colors"
                aria-label="Exit review"
              >
                <X className="w-4 h-4" />
              </button>
              <span className="text-sm font-medium text-foreground">Untimed Practice</span>
            </div>
            <button className="flex items-center gap-1.5 text-sm text-foreground border border-border rounded px-3 py-1.5 hover:bg-muted transition-colors">
              <Navigation className="w-4 h-4" />
              Navigator
            </button>
          </div>

          {/* Question navigator row */}
          <div className="flex flex-wrap gap-1.5 pb-1 border-b border-border">
            {sessionQuestions.map((entry, idx) => {
              const set = questionSets[entry.setIndex];
              const sel = selectedByQuestionId[answerKey(set.id, entry.question.id)];
              const correct = sel === entry.question.correctOptionIndex;
              const wrong = sel !== undefined && !correct;
              const isCurrent = idx === currentQuestionIndex;
              return (
                <button
                  key={idx}
                  onClick={() => { setCurrentQuestionIndex(idx); setShowFullStem(false); }}
                  className={`w-10 h-10 rounded text-sm font-medium transition-colors flex items-center justify-center outline-none ${
                    isCurrent ? "ring-2 ring-offset-1 ring-primary ring-offset-background" : ""
                  } ${
                    correct
                      ? "bg-green-600 text-white"
                      : wrong
                      ? "bg-red-700 text-white"
                      : "bg-muted text-foreground border border-border"
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          {/* Main content */}
          <div>
            {/* Left column */}
            <div className="space-y-4">
              {/* Question header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-base font-semibold text-foreground">
                    Question {currentQuestionIndex + 1} of {questions.length}
                  </span>
                  <button
                    onClick={() => reviewKey && toggleBookmark(reviewKey)}
                    className="p-0.5 rounded hover:bg-muted transition-colors"
                    aria-label="Bookmark"
                  >
                    <Bookmark
                      className={`w-4 h-4 transition-colors ${
                        reviewKey && bookmarkedIds.has(reviewKey)
                          ? "fill-amber-500 text-amber-500"
                          : "text-muted-foreground"
                      }`}
                    />
                  </button>
                  {isCurrentCorrect && (
                    <span className="flex items-center gap-1 text-xs font-medium text-green-600 border border-green-600/40 bg-green-600/10 rounded px-2 py-0.5">
                      <CircleCheck className="w-3.5 h-3.5" /> Correct
                    </span>
                  )}
                  {isCurrentWrong && (
                    <span className="flex items-center gap-1 text-xs font-medium text-red-600 border border-red-600/40 bg-red-600/10 rounded px-2 py-0.5">
                      <CircleX className="w-3.5 h-3.5" /> Incorrect
                    </span>
                  )}
                  {reviewSelected === undefined && (
                    <span className="text-xs font-medium text-muted-foreground border border-border rounded px-2 py-0.5">
                      Not answered
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setCurrentQuestionIndex((prev) => Math.max(prev - 1, 0))}
                    disabled={currentQuestionIndex === 0}
                    className="p-1.5 rounded border border-border hover:bg-muted disabled:opacity-30 transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setCurrentQuestionIndex((prev) => Math.min(prev + 1, questions.length - 1))}
                    disabled={currentQuestionIndex >= questions.length - 1}
                    className="p-1.5 rounded border border-border hover:bg-muted disabled:opacity-30 transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {reviewSet && reviewQuestion && (
                <ReviewQuestionView
                  stem={reviewStemBlocks(reviewSet.stem, reviewEntry?.localNumber ?? 1)}
                  question={reviewQuestion}
                  selectedIndex={reviewSelected}
                  optionLabels={optionLabels}
                  showFullStem={showFullStem}
                  onToggleFullStem={() => setShowFullStem((prev) => !prev)}
                  showExplanation={showExplanation}
                  footer={
                    <ReviewFooter
                      showExplanation={showExplanation}
                      onToggleExplanation={() => setShowExplanation((prev) => !prev)}
                      subject={categoryLabel}
                      onReport={() => setReportDialogOpen(true)}
                    />
                  }
                />
              )}
            </div>
          </div>
        </Watermark>

        <Dialog open={reportDialogOpen} onOpenChange={setReportDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Report a problem with this question</DialogTitle>
            </DialogHeader>
            <Textarea
              value={reportMessage}
              onChange={(event) => setReportMessage(event.target.value)}
              placeholder="What's wrong with this question? (e.g. wrong answer, unclear stem, broken image)"
              rows={4}
            />
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setReportDialogOpen(false)}
                disabled={reportQuestionMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                onClick={() => handleSubmitReport(reviewSet, reviewQuestion?.id)}
                disabled={!reportMessage.trim() || reportQuestionMutation.isPending}
              >
                {reportQuestionMutation.isPending ? "Submitting..." : "Submit report"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </DashboardLayout>
    );
  }

  if (!questionSet || !currentQuestion) {
    return null;
  }

  return (
    <DashboardLayout>
      <Watermark
        className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-4 practice-protected"
        onContextMenu={(event) => event.preventDefault()}
      >
        <div className="bg-green-600 text-white rounded-md px-4 py-2 flex items-center justify-between">
          <div className="flex items-center gap-3 text-sm font-medium">
            <button
              onClick={() => setLocation(`/dashboard/practice/${categoryId}`)}
              className="rounded-sm bg-white/20 p-1 hover:bg-white/30 transition-colors"
              aria-label="Close session"
            >
              <X className="w-4 h-4" />
            </button>
            <span>Practice Session - {questionSet.title}</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs opacity-90">
              Question set {(currentEntry?.setIndex ?? 0) + 1} of {questionSets.length}
            </span>
            <button
              onClick={handleSaveAndExit}
              disabled={updateAttemptMutation.isPending}
              className="flex items-center gap-1.5 text-xs font-medium bg-white/20 hover:bg-white/30 rounded px-2.5 py-1.5 transition-colors disabled:opacity-60"
            >
              <LogOut className="w-3.5 h-3.5" />
              Save &amp; Exit
            </button>
          </div>
        </div>

        <QuestionSetLayout>
          <StemSection>
            <div className="relative mb-4">
              <button
                onClick={() => setShowNavigator((prev) => !prev)}
                className="flex items-center gap-1.5 text-2xl font-semibold hover:text-primary/80 transition-colors"
              >
                Question {currentQuestionIndex + 1}
                <ChevronDown
                  className={`w-5 h-5 transition-transform ${showNavigator ? "rotate-180" : ""}`}
                />
              </button>
              {showNavigator && (
                <div className="absolute top-full left-0 mt-1 bg-card border border-border rounded-lg shadow-lg p-3 z-20 min-w-fit">
                  <p className="text-xs text-muted-foreground mb-2 font-medium">
                    {questionSet.title}
                  </p>
                  <div className="flex gap-2 flex-wrap">
                    {sessionQuestions.map((entry, idx) => {
                      const set = questionSets[entry.setIndex];
                      const key = answerKey(set.id, entry.question.id);
                      const isCurrent = idx === currentQuestionIndex;
                      const isAnswered = selectedByQuestionId[key] !== undefined;
                      const isBookmarked = bookmarkedIds.has(key);
                      return (
                        <button
                          key={idx}
                          onClick={() => {
                            setCurrentQuestionIndex(idx);
                            setShowNavigator(false);
                          }}
                          className={`relative flex-shrink-0 w-11 h-11 rounded text-sm font-medium border transition-colors flex items-center justify-center ${
                            isCurrent
                              ? "bg-primary border-primary text-white"
                              : isAnswered
                              ? "border-primary/40 bg-primary/10 text-primary"
                              : "border-border text-foreground hover:border-primary/40"
                          }`}
                        >
                          {idx + 1}
                          {isBookmarked && (
                            <span className="absolute -top-1 -right-1">
                              <Bookmark className="w-3 h-3 fill-amber-500 text-amber-500" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                    <button
                      onClick={() => {
                        setCurrentQuestionIndex(questions.length - 1);
                        setShowNavigator(false);
                      }}
                      className="flex-shrink-0 h-11 px-4 rounded text-sm font-medium border border-border text-foreground hover:border-primary/40 transition-colors flex items-center justify-center"
                    >
                      End
                    </button>
                  </div>
                </div>
              )}
            </div>
            {questionSet && (
              <StemPanel
                tabs={stemTabs}
                activeTabId={activeStemTab}
                isTabSeen={(tabId) => seenStemTabKeys.has(`${questionSet.id}:${tabId}`)}
                onSelectTab={handleSelectStemTab}
              />
            )}
          </StemSection>

          <QuestionAside>
            <QuestionPromptCard
              variant="answer"
              prompt={currentQuestion.prompt}
              contentBlocks={currentQuestion.contentBlocks}
              action={
                <button
                  onClick={() =>
                    toggleBookmark(answerKey(questionSet.id, currentQuestion.id))
                  }
                  className="flex-shrink-0 p-0.5 rounded hover:bg-muted/60 transition-colors"
                  aria-label={
                    bookmarkedIds.has(answerKey(questionSet.id, currentQuestion.id))
                      ? "Remove bookmark"
                      : "Bookmark question"
                  }
                >
                  <Bookmark
                    className={`w-5 h-5 transition-colors ${
                      bookmarkedIds.has(answerKey(questionSet.id, currentQuestion.id))
                        ? "fill-amber-500 text-amber-500"
                        : "text-primary/70"
                    }`}
                  />
                </button>
              }
            />

            <div className="mt-4">
              <QuestionOptions
                mode="answer"
                question={currentQuestion}
                optionLabels={OPTION_LABELS}
                selectedIndex={selectedOptionIndex}
                onSelect={handleSelectOption}
              />

              <div className="mt-5 flex justify-end">
                <Button
                  variant="outline"
                  disabled={currentQuestionIndex === 0}
                  onClick={handlePrevious}
                  className="mr-2"
                >
                  Previous
                </Button>
                <Button
                  disabled={selectedOptionIndex === undefined}
                  onClick={handleNext}
                  className="bg-primary hover:bg-primary/90"
                >
                  Next
                </Button>
              </div>
            </div>
          </QuestionAside>
        </QuestionSetLayout>
      </Watermark>
    </DashboardLayout>
  );
}
