import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { AlertTriangle, ArrowLeft, History, Loader2, Monitor, Redo2, Save, Smartphone, Tablet, Undo2 } from "lucide-react";
import type { AdminSaveQuestionSetResult, AnswerCounts, UpdateQuestionSetInput } from "@shared/models/adminQuestionBank";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { ApiError } from "@/lib/api-error";
import {
  QuestionAside,
  QuestionSetLayout,
  StemSection,
} from "@/components/practice/view/QuestionSetLayout";
import { QuestionPromptCard } from "@/components/practice/view/QuestionPromptCard";
import { RichEditorField } from "@/components/admin/rich/RichEditorField";
import { RichToolbar } from "@/components/admin/rich/RichToolbar";
import { BlockEditor } from "@/components/admin/editor/BlockEditor";
import { OptionsEditor } from "@/components/admin/editor/OptionsEditor";
import { QuestionStrip } from "@/components/admin/editor/QuestionStrip";
import { StudentPreview } from "@/components/admin/editor/StudentPreview";
import { DevicePreview } from "@/components/admin/editor/DevicePreview";
import { RevisionsDrawer } from "@/components/admin/editor/RevisionsDrawer";
import { DEVICES, type DeviceId } from "@/lib/admin/previewProtocol";
import { TabsEditor } from "@/components/admin/editor/TabsEditor";
import { WorkedSolutionEditor } from "@/components/admin/editor/WorkedSolutionEditor";
import {
  answeredKeyChanges,
  blankQuestion,
  duplicateQuestion,
  editorReducer,
  findFirstIssue,
  initEditorState,
  insertAt,
  isDirty,
  moveItem,
  nextQuestionId,
  normalizeLegacyTabs,
  removeAt,
  replaceAt,
  stemSegments,
  type AnswerKeyChange,
  type EditableSet,
} from "@/lib/admin/editorState";
import type { PracticeMcqQuestion, StemBlock } from "@shared/models/practice";

type Mode = "edit" | "answer" | "review";

export type SetEditorProps = {
  setId: number;
  categoryName: string;
  subcategoryName: string;
  initial: { set: EditableSet; updatedAt: string; answerCounts: AnswerCounts };
  onSave: (input: UpdateQuestionSetInput) => Promise<AdminSaveQuestionSetResult>;
  /** Called after a stale-edit (409) when the author chooses to load the latest version. */
  onReloadLatest: () => void;
  onBack: () => void;
};

type Banner = { kind: "conflict" | "error" | "invalid"; message: string };

type Draft = { baseUpdatedAt: string; savedAt: number; set: EditableSet };

const draftKey = (setId: number) => `qb-editor-draft:${setId}`;

function readDraft(setId: number): Draft | null {
  try {
    const raw = window.localStorage.getItem(draftKey(setId));
    return raw ? (JSON.parse(raw) as Draft) : null;
  } catch {
    return null;
  }
}

function writeDraft(setId: number, draft: Draft | null) {
  try {
    if (draft) window.localStorage.setItem(draftKey(setId), JSON.stringify(draft));
    else window.localStorage.removeItem(draftKey(setId));
  } catch {
    // Storage can be unavailable (private window, quota). Drafts are a convenience only.
  }
}

const MODES: Array<{ value: Mode; label: string; hint: string }> = [
  { value: "edit", label: "Edit", hint: "Click any text to edit it" },
  { value: "answer", label: "Student: answering", hint: "Exactly what a student sees while answering" },
  { value: "review", label: "Student: review", hint: "What a student sees after answering, with the worked solution" },
];

export function SetEditor({ setId, categoryName, subcategoryName, initial, onSave, onReloadLatest, onBack }: SetEditorProps) {
  const { toast } = useToast();
  const [state, dispatch] = useReducer(editorReducer, initial.set, (set) =>
    initEditorState({ ...set, stem: normalizeLegacyTabs(set.stem) }),
  );
  const { present, baseline } = state;
  const dirty = isDirty(state);

  const [serverUpdatedAt, setServerUpdatedAt] = useState(initial.updatedAt);
  const [answerCounts, setAnswerCounts] = useState<AnswerCounts>(initial.answerCounts);
  const [mode, setMode] = useState<Mode>("edit");
  const [questionIndex, setQuestionIndex] = useState(0);
  const [segmentIndex, setSegmentIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [pendingKeyChanges, setPendingKeyChanges] = useState<AnswerKeyChange[] | null>(null);
  const [draftOffer, setDraftOffer] = useState<Draft | null>(null);
  const [device, setDevice] = useState<DeviceId>("desktop");
  const [historyOpen, setHistoryOpen] = useState(false);
  const savingRef = useRef(false);

  const qIndex = Math.min(questionIndex, present.questions.length - 1);
  const question = present.questions[qIndex];
  const segments = stemSegments(present.stem);
  const segIndex = Math.min(segmentIndex, segments.length - 1);
  const segment = segments[segIndex];

  const edit = useCallback(
    (recipe: (set: EditableSet) => EditableSet, structural = false) => dispatch({ type: "edit", recipe, structural }),
    [],
  );
  const updateQuestion = (index: number, next: PracticeMcqQuestion, structural: boolean) =>
    edit((set) => ({ ...set, questions: replaceAt(set.questions, index, next) }), structural);
  const updateStem = (stem: StemBlock[], structural: boolean) => edit((set) => ({ ...set, stem }), structural);

  // The title bar and toolbar stick to the top. Without an offset, the browser scrolls a field it
  // is bringing into view (a click, Tab, a caret moving down) to the very top, behind that bar.
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.style.scrollPaddingTop;
    root.style.scrollPaddingTop = "13rem";
    return () => {
      root.style.scrollPaddingTop = previous;
    };
  }, []);

  // ---- drafts: crash recovery for unsaved work -----------------------------------------------
  useEffect(() => {
    const draft = readDraft(setId);
    if (draft && draft.baseUpdatedAt === initial.updatedAt && JSON.stringify(draft.set) !== JSON.stringify(present)) {
      setDraftOffer(draft);
    } else if (draft) {
      writeDraft(setId, null);
    }
    // Only on first load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const timer = window.setTimeout(() => {
      writeDraft(setId, { baseUpdatedAt: serverUpdatedAt, savedAt: Date.now(), set: present });
    }, 800);
    return () => window.clearTimeout(timer);
  }, [dirty, present, serverUpdatedAt, setId]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // ---- saving ---------------------------------------------------------------------------------
  const doSave = useCallback(async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setBanner(null);
    try {
      const result = await onSave({
        title: present.title.trim(),
        isPublished: present.isPublished,
        stem: present.stem,
        questions: present.questions,
        expectedUpdatedAt: serverUpdatedAt,
      });
      dispatch({ type: "saved" });
      setServerUpdatedAt(result.questionSet.updatedAt);
      setAnswerCounts(result.answerCounts);
      writeDraft(setId, null);
      const remarked = result.regraded.attemptAnswers;
      toast({
        title: result.changed ? "Saved. Students see the changes now." : "Nothing to save",
        description: remarked > 0 ? `${remarked} student answer${remarked === 1 ? " was" : "s were"} re-marked for the new answer key.` : undefined,
      });
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setBanner({ kind: "conflict", message: error.message });
      } else {
        setBanner({ kind: "error", message: error instanceof Error ? error.message : "Saving failed. Try again." });
      }
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [onSave, present, serverUpdatedAt, setId, toast]);

  const requestSave = useCallback(() => {
    if (!dirty || savingRef.current) return;
    const issue = findFirstIssue(present);
    if (issue) {
      setBanner({ kind: "invalid", message: issue.message });
      if (issue.questionIndex !== undefined) setQuestionIndex(issue.questionIndex);
      setMode("edit");
      return;
    }
    const keyChanges = answeredKeyChanges(baseline.questions, present.questions, answerCounts);
    if (keyChanges.length > 0) {
      setPendingKeyChanges(keyChanges);
      return;
    }
    void doSave();
  }, [answerCounts, baseline.questions, dirty, doSave, present]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        requestSave();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [requestSave]);

  // ---- question list actions ------------------------------------------------------------------
  const addQuestion = () => {
    const id = nextQuestionId(present.questions);
    edit((set) => ({ ...set, questions: [...set.questions, blankQuestion(id)] }), true);
    setQuestionIndex(present.questions.length);
    setMode("edit");
  };
  const duplicateCurrent = () => {
    const id = nextQuestionId(present.questions);
    edit((set) => ({ ...set, questions: insertAt(set.questions, qIndex + 1, duplicateQuestion(set.questions[qIndex], id)) }), true);
    setQuestionIndex(qIndex + 1);
  };
  const deleteCurrent = () => {
    if ((answerCounts[question.id] ?? 0) > 0 || present.questions.length <= 1) return;
    edit((set) => ({ ...set, questions: removeAt(set.questions, qIndex) }), true);
    setQuestionIndex(Math.max(qIndex - 1, 0));
  };
  const moveQuestion = (from: number, to: number) => {
    edit((set) => ({ ...set, questions: moveItem(set.questions, from, to) }), true);
    setQuestionIndex(to);
  };

  const answered = answerCounts[question.id] ?? 0;
  const baselineQuestion = useMemo(() => baseline.questions.find((q) => q.id === question.id), [baseline.questions, question.id]);
  const keyChanged = answered > 0 && baselineQuestion && baselineQuestion.correctOptionIndex !== question.correctOptionIndex;

  const confirmBack = () => {
    if (dirty && !window.confirm("You have unsaved changes. Leave without saving?")) return;
    onBack();
  };

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-4 space-y-4">
      {/* Sticky controls: title, mode, save, then the formatting bar */}
      <div className="sticky top-16 z-40 -mx-2 space-y-2 bg-background/95 px-2 pb-2 pt-1 backdrop-blur" data-testid="editor-bar">
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="ghost" size="sm" onClick={confirmBack} aria-label="Back to all question sets">
            <ArrowLeft className="mr-1 h-4 w-4" /> All sets
          </Button>
          <div className="min-w-[14rem] flex-1">
            <Input
              value={present.title}
              onChange={(e) => edit((set) => ({ ...set, title: e.target.value }))}
              aria-label="Question set title"
              className="h-9 text-base font-semibold"
            />
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {categoryName} › {subcategoryName}
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-md bg-muted p-0.5 text-xs" role="group" aria-label="View mode">
            {MODES.map((item) => (
              <button
                key={item.value}
                type="button"
                title={item.hint}
                aria-pressed={mode === item.value}
                onClick={() => setMode(item.value)}
                className={cn(
                  "rounded px-3 py-1.5 font-medium transition-colors",
                  mode === item.value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          <label className="flex items-center gap-2 text-sm" title="Hidden sets are not shown to students">
            <Switch
              checked={present.isPublished}
              onCheckedChange={(isPublished) => edit((set) => ({ ...set, isPublished }))}
              aria-label="Published to students"
            />
            {present.isPublished ? "Published" : "Hidden"}
          </label>

          <div className="flex items-center gap-1">
            <Button type="button" variant="ghost" size="sm" className="h-8 w-8 p-0" aria-label="Undo structure change" title="Undo the last add / remove / move (Ctrl+Z inside text undoes typing)" disabled={state.past.length === 0} onClick={() => dispatch({ type: "undo" })}>
              <Undo2 className="h-4 w-4" />
            </Button>
            <Button type="button" variant="ghost" size="sm" className="h-8 w-8 p-0" aria-label="Redo structure change" title="Redo" disabled={state.future.length === 0} onClick={() => dispatch({ type: "redo" })}>
              <Redo2 className="h-4 w-4" />
            </Button>
          </div>

          <Button type="button" variant="outline" size="sm" onClick={() => setHistoryOpen(true)} aria-label="Version history" data-testid="history-button">
            <History className="mr-1 h-4 w-4" /> History
          </Button>

          <Button type="button" onClick={requestSave} disabled={!dirty || saving} aria-label="Save" data-testid="save-button">
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            {dirty ? "Save" : "Saved"}
          </Button>
        </div>
        {mode === "edit" && <RichToolbar />}
      </div>

      {draftOffer && (
        <div className="flex flex-wrap items-center gap-3 rounded-md border border-primary/40 bg-primary/5 px-4 py-3 text-sm" role="status">
          <span>
            Unsaved changes from {new Date(draftOffer.savedAt).toLocaleString()} were found on this device.
          </span>
          <Button
            size="sm"
            onClick={() => {
              edit(() => draftOffer.set);
              setDraftOffer(null);
            }}
          >
            Restore them
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              writeDraft(setId, null);
              setDraftOffer(null);
            }}
          >
            Discard
          </Button>
        </div>
      )}

      {banner && (
        <div
          role="alert"
          className={cn(
            "flex flex-wrap items-center gap-3 rounded-md border px-4 py-3 text-sm",
            banner.kind === "invalid" ? "border-amber-500/50 bg-amber-500/10" : "border-destructive/50 bg-destructive/10",
          )}
        >
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span className="flex-1">{banner.message}</span>
          {banner.kind === "conflict" && (
            <Button size="sm" variant="outline" onClick={onReloadLatest}>
              Load the latest version (discards my changes)
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => setBanner(null)}>
            Dismiss
          </Button>
        </div>
      )}

      <QuestionStrip
        questions={present.questions}
        activeIndex={qIndex}
        answerCounts={answerCounts}
        onSelect={setQuestionIndex}
        onMove={moveQuestion}
        onAdd={addQuestion}
        onDuplicate={duplicateCurrent}
        onDelete={deleteCurrent}
      />

      {mode !== "edit" && (
        <div className="flex items-center gap-1 self-start rounded-md bg-muted p-0.5 text-xs w-fit" role="group" aria-label="Preview device">
          {DEVICES.map((item) => {
            const Icon = item.id === "desktop" ? Monitor : item.id === "tablet" ? Tablet : Smartphone;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={device === item.id}
                onClick={() => setDevice(item.id)}
                className={cn(
                  "flex items-center gap-1.5 rounded px-3 py-1.5 font-medium transition-colors",
                  device === item.id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="h-3.5 w-3.5" /> {item.label}
                {item.width ? <span className="text-muted-foreground">{item.width}px</span> : null}
              </button>
            );
          })}
        </div>
      )}

      {mode !== "edit" ? (
        device === "desktop" ? (
          <StudentPreview
            set={present}
            questionIndex={qIndex}
            onQuestionIndexChange={setQuestionIndex}
            variant={mode}
            subject={categoryName}
          />
        ) : (
          <DevicePreview
            width={DEVICES.find((item) => item.id === device)?.width ?? 820}
            set={present}
            questionIndex={qIndex}
            onQuestionIndexChange={setQuestionIndex}
            variant={mode}
            subject={categoryName}
          />
        )
      ) : (
        <QuestionSetLayout>
          <StemSection>
            <div className="relative mb-4">
              <h2 className="flex items-center gap-1.5 text-2xl font-semibold">Question {qIndex + 1}</h2>
            </div>
            <TabsEditor
              stem={present.stem}
              activeIndex={segIndex}
              questionCount={present.questions.length}
              onSelect={setSegmentIndex}
              onChange={updateStem}
            />
            <BlockEditor
              blocks={present.stem.slice(segment.start, segment.end)}
              questionCount={present.questions.length}
              onChange={(blocks, structural) =>
                updateStem([...present.stem.slice(0, segment.start), ...blocks, ...present.stem.slice(segment.end)], structural)
              }
            />
          </StemSection>

          <QuestionAside sticky={false}>
            <QuestionPromptCard
              variant="answer"
              prompt={question.prompt}
              contentBlocks={question.contentBlocks}
              promptNode={
                <RichEditorField
                  value={question.prompt}
                  onChange={(doc) => updateQuestion(qIndex, { ...question, prompt: doc }, false)}
                  ariaLabel="Question text"
                />
              }
              blocksNode={
                <BlockEditor
                  blocks={question.contentBlocks ?? []}
                  compact
                  emphasizeText
                  questionCount={present.questions.length}
                  addLabel="Add to question"
                  kinds={["text", "image", "table", "equation"]}
                  allowReveal={false}
                  onChange={(blocks, structural) =>
                    updateQuestion(qIndex, { ...question, contentBlocks: blocks.length > 0 ? blocks : undefined }, structural)
                  }
                />
              }
            />

            <div className="mt-4 space-y-4">
              <OptionsEditor
                question={question}
                answerCount={answered}
                questionCount={present.questions.length}
                onChange={(next, structural) => updateQuestion(qIndex, next, structural)}
              />

              {keyChanged && (
                <p className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs" role="note">
                  You changed the correct answer. {answered} student answer{answered === 1 ? "" : "s"} will be re-marked when you save.
                </p>
              )}

              <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-3 text-xs text-muted-foreground">
                <span>
                  Question ID <code className="rounded bg-muted px-1">{question.id}</code>
                  {answered > 0 ? ` · answered by ${answered} student${answered === 1 ? "" : "s"}` : ""}
                </span>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" disabled={qIndex === 0} onClick={() => setQuestionIndex(qIndex - 1)}>
                    Previous
                  </Button>
                  <Button variant="outline" size="sm" disabled={qIndex >= present.questions.length - 1} onClick={() => setQuestionIndex(qIndex + 1)}>
                    Next
                  </Button>
                </div>
              </div>
            </div>
          </QuestionAside>
        </QuestionSetLayout>
      )}

      {/* Full width, like the solution card on the student's review page */}
      {mode === "edit" && (
        <WorkedSolutionEditor question={question} onChange={(next, structural) => updateQuestion(qIndex, next, structural)} />
      )}

      <RevisionsDrawer
        setId={setId}
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        serverUpdatedAt={serverUpdatedAt}
        hasUnsavedChanges={dirty}
        subject={categoryName}
        onRestored={onReloadLatest}
      />

      <AlertDialog open={pendingKeyChanges !== null} onOpenChange={(open) => !open && setPendingKeyChanges(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Re-mark student answers?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                <p>
                  You changed the correct answer on {pendingKeyChanges?.length === 1 ? "a question" : "questions"} students
                  have already answered:
                </p>
                <ul className="list-disc pl-5">
                  {pendingKeyChanges?.map((change) => (
                    <li key={change.questionId}>
                      Question {change.questionNumber}: {change.answers} answer{change.answers === 1 ? "" : "s"}
                    </li>
                  ))}
                </ul>
                <p>Their results, scores and review screens are updated to match the new answer when you save.</p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setPendingKeyChanges(null);
                void doSave();
              }}
            >
              Save and re-mark
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
