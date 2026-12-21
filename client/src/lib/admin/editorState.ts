import type {
  PracticeMcqQuestion,
  RichText,
  StemBlock,
  StemTabBlock,
  WorkedSolution,
} from "@shared/models/practice";
import { isRichTextEmpty } from "@shared/richText";
import type { AnswerCounts } from "@shared/models/adminQuestionBank";
import { issueMessage, updateQuestionSetSchema } from "@shared/schema";

/**
 * Pure state and helpers for the question-set editor. Everything here takes a value and returns a
 * new one (nothing is mutated), so it is cheap to keep undo history and easy to test.
 */

export type EditableSet = {
  title: string;
  isPublished: boolean;
  stem: StemBlock[];
  questions: PracticeMcqQuestion[];
};

/** The student screens label options A-E, so more than five can't be displayed. */
export const OPTION_LABELS = ["A", "B", "C", "D", "E"];
export const MAX_OPTIONS = OPTION_LABELS.length;
export const MIN_OPTIONS = 2;
const HISTORY_LIMIT = 100;

// ---------------------------------------------------------------------------
// History reducer
// ---------------------------------------------------------------------------

export type EditorState = {
  present: EditableSet;
  /** What the server has (last load or save). `present !== baseline` means unsaved changes. */
  baseline: EditableSet;
  past: EditableSet[];
  future: EditableSet[];
};

export type EditorAction =
  | { type: "load"; set: EditableSet }
  | { type: "saved" }
  /** Apply `recipe` to the set. `structural` edits (add/remove/move) are undoable from the bar. */
  | { type: "edit"; recipe: (set: EditableSet) => EditableSet; structural?: boolean }
  | { type: "undo" }
  | { type: "redo" };

export function initEditorState(set: EditableSet): EditorState {
  return { present: set, baseline: set, past: [], future: [] };
}

export function editorReducer(state: EditorState, action: EditorAction): EditorState {
  switch (action.type) {
    case "load":
      return initEditorState(action.set);
    case "saved":
      return { ...state, baseline: state.present };
    case "edit": {
      const next = action.recipe(state.present);
      if (next === state.present) return state;
      if (!action.structural) return { ...state, present: next };
      return {
        ...state,
        present: next,
        past: [...state.past, state.present].slice(-HISTORY_LIMIT),
        future: [],
      };
    }
    case "undo": {
      if (state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1];
      return {
        ...state,
        present: previous,
        past: state.past.slice(0, -1),
        future: [state.present, ...state.future],
      };
    }
    case "redo": {
      if (state.future.length === 0) return state;
      const [next, ...rest] = state.future;
      return { ...state, present: next, past: [...state.past, state.present], future: rest };
    }
  }
}

export const isDirty = (state: EditorState) => state.present !== state.baseline;

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

export function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return items;
  const next = items.slice();
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

export function replaceAt<T>(items: T[], index: number, value: T): T[] {
  if (items[index] === value) return items;
  const next = items.slice();
  next[index] = value;
  return next;
}

export function removeAt<T>(items: T[], index: number): T[] {
  return items.filter((_, i) => i !== index);
}

export function insertAt<T>(items: T[], index: number, value: T): T[] {
  const next = items.slice();
  next.splice(index, 0, value);
  return next;
}

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));

// ---------------------------------------------------------------------------
// Stem: tabs and blocks
// ---------------------------------------------------------------------------

/**
 * Older sets mark their "Additional Information" tab with a text block (`variant:
 * "additional-info"`). The editor works with explicit `tab` blocks, so the marker is rewritten
 * once on load. Students see exactly the same tabs and content (tested against every existing set).
 * A marker that is the very first block is left alone: there is no passage to put before a tab.
 */
export function normalizeLegacyTabs(stem: StemBlock[]): StemBlock[] {
  if (stem.some((block) => block.type === "tab")) return stem;
  const markerIndex = stem.findIndex((b) => b.type === "text" && b.variant === "additional-info");
  if (markerIndex <= 0) return stem;

  const marker = stem[markerIndex];
  const tab: StemTabBlock = {
    type: "tab",
    title: "Additional Information",
    ...(marker.revealAtQuestion ? { revealAtQuestion: marker.revealAtQuestion } : {}),
  };
  const { revealAtQuestion: _unlock, ...contentBlock } = marker;
  return [...stem.slice(0, markerIndex), tab, contentBlock as StemBlock, ...stem.slice(markerIndex + 1)];
}

export type StemSegment = {
  /** "passage" or `tab-<n>`, in order. */
  id: string;
  title: string;
  /** Index of this tab's `tab` block in the stem, or -1 for the Passage. */
  tabIndex: number;
  /** Content blocks of the tab are stem[start .. end). */
  start: number;
  end: number;
  unlockAt: number;
};

/** The stem cut into its tabs (Passage first). Block indexes refer to the flat stem array. */
export function stemSegments(stem: StemBlock[]): StemSegment[] {
  const segments: StemSegment[] = [];
  let current: StemSegment = { id: "passage", title: "Passage", tabIndex: -1, start: 0, end: 0, unlockAt: 1 };
  let tabCount = 0;

  stem.forEach((block, index) => {
    if (block.type === "tab") {
      current.end = index;
      segments.push(current);
      tabCount += 1;
      current = {
        id: `tab-${tabCount}`,
        title: block.title,
        tabIndex: index,
        start: index + 1,
        end: index + 1,
        unlockAt: block.revealAtQuestion ?? 1,
      };
    }
  });
  current.end = stem.length;
  segments.push(current);
  return segments;
}

export type NewBlockKind = "text" | "highlight" | "image" | "equation" | "table" | "code" | "video";

export function blankBlock(kind: NewBlockKind): StemBlock {
  switch (kind) {
    case "text":
      return { type: "text", value: "New text" };
    case "highlight":
      return { type: "text", value: "Highlighted text", variant: "additional-info" };
    case "image":
      return { type: "image", url: "", alt: "" };
    case "equation":
      return { type: "equation", value: "x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}", mode: "block" };
    case "table":
      return { type: "table", columns: ["Column 1", "Column 2"], rows: [["", ""], ["", ""]] };
    case "code":
      return { type: "code", value: "" };
    case "video":
      return { type: "video", url: "", title: "" };
  }
}

/** Adds `block` at the end of the tab `segmentIndex`. */
export function addBlockToSegment(stem: StemBlock[], segmentIndex: number, block: StemBlock): StemBlock[] {
  const segment = stemSegments(stem)[segmentIndex];
  if (!segment) return stem;
  return insertAt(stem, segment.end, block);
}

/** Moves a content block up or down within its own tab (never across a tab boundary). */
export function moveBlockWithinSegment(stem: StemBlock[], index: number, direction: -1 | 1): StemBlock[] {
  const segment = stemSegments(stem).find((s) => index >= s.start && index < s.end);
  const target = index + direction;
  if (!segment || target < segment.start || target >= segment.end) return stem;
  return moveItem(stem, index, target);
}

export function addTab(stem: StemBlock[], title = "New tab"): StemBlock[] {
  return [
    ...stem,
    { type: "tab", title },
    { type: "text", value: "Tab content" },
  ];
}

/** Removes a tab and all the blocks inside it. */
export function removeTab(stem: StemBlock[], segmentIndex: number): StemBlock[] {
  const segment = stemSegments(stem)[segmentIndex];
  if (!segment || segment.tabIndex < 0) return stem;
  return [...stem.slice(0, segment.tabIndex), ...stem.slice(segment.end)];
}

/** Swaps a tab with its neighbour. The Passage always stays first. */
export function moveTab(stem: StemBlock[], segmentIndex: number, direction: -1 | 1): StemBlock[] {
  const segments = stemSegments(stem);
  const from = segments[segmentIndex];
  const to = segments[segmentIndex + direction];
  if (!from || !to || from.tabIndex < 0 || to.tabIndex < 0) return stem;

  const [first, second] = direction === -1 ? [to, from] : [from, to];
  const firstChunk = stem.slice(first.tabIndex, first.end);
  const secondChunk = stem.slice(second.tabIndex, second.end);
  return [...stem.slice(0, first.tabIndex), ...secondChunk, ...firstChunk, ...stem.slice(second.end)];
}

// ---------------------------------------------------------------------------
// Questions and options
// ---------------------------------------------------------------------------

export function nextQuestionId(questions: PracticeMcqQuestion[]): string {
  const taken = new Set(questions.map((question) => question.id));
  let n =
    questions.reduce((max, question) => {
      const match = /^q(\d+)$/.exec(question.id);
      return match ? Math.max(max, Number(match[1])) : max;
    }, 0) + 1;
  while (taken.has(`q${n}`)) n += 1;
  return `q${n}`;
}

export function blankQuestion(id: string): PracticeMcqQuestion {
  return {
    id,
    prompt: "New question",
    options: ["Option A", "Option B", "Option C", "Option D"],
    correctOptionIndex: 0,
  };
}

export function duplicateQuestion(question: PracticeMcqQuestion, id: string): PracticeMcqQuestion {
  return { ...clone(question), id };
}

export type OptionLayout = "list" | "table" | "cards";

export function getOptionLayout(question: PracticeMcqQuestion): OptionLayout {
  if (question.optionTable) return "table";
  if (question.optionBlocks && question.optionBlocks.length > 0) return "cards";
  return "list";
}

export function setOptionLayout(question: PracticeMcqQuestion, layout: OptionLayout): PracticeMcqQuestion {
  const current = getOptionLayout(question);
  if (current === layout) return question;

  const { optionTable: _t, optionBlocks: _b, optionColumns: _c, ...base } = question;
  if (layout === "list") return base;
  if (layout === "table") {
    return {
      ...base,
      optionTable: {
        columns: ["Option", "Details"],
        rows: question.options.map((option, i) => [OPTION_LABELS[i], option]),
      },
    };
  }
  return { ...base, optionBlocks: question.options.map(() => []), optionColumns: 1 };
}

export function addOption(question: PracticeMcqQuestion): PracticeMcqQuestion {
  if (question.options.length >= MAX_OPTIONS) return question;
  const n = question.options.length;
  const label = OPTION_LABELS[n];
  return {
    ...question,
    options: [...question.options, `Option ${label}`],
    ...(question.optionTable
      ? {
          optionTable: {
            ...question.optionTable,
            rows: [...question.optionTable.rows, [label, ...question.optionTable.columns.slice(1).map(() => "")]],
          },
        }
      : {}),
    ...(question.optionBlocks ? { optionBlocks: [...question.optionBlocks, []] } : {}),
  };
}

export function removeOption(question: PracticeMcqQuestion, index: number): PracticeMcqQuestion {
  if (question.options.length <= MIN_OPTIONS || index < 0 || index >= question.options.length) return question;

  let correct = question.correctOptionIndex;
  if (index < correct) correct -= 1;
  else if (index === correct) correct = Math.min(correct, question.options.length - 2);

  // Table row labels (A, B, C...) follow the new positions.
  const relabel = (rows: RichText[][]) =>
    rows.map((row, i) => (typeof row[0] === "string" && OPTION_LABELS.includes(row[0]) ? [OPTION_LABELS[i], ...row.slice(1)] : row));

  return {
    ...question,
    options: removeAt(question.options, index),
    correctOptionIndex: correct,
    ...(question.optionTable
      ? { optionTable: { ...question.optionTable, rows: relabel(removeAt(question.optionTable.rows, index)) } }
      : {}),
    ...(question.optionBlocks ? { optionBlocks: removeAt(question.optionBlocks, index) } : {}),
  };
}

/** Reorders options, keeping the correct answer attached to the same option. */
export function moveOption(question: PracticeMcqQuestion, from: number, to: number): PracticeMcqQuestion {
  if (from === to || from < 0 || to < 0 || from >= question.options.length || to >= question.options.length) {
    return question;
  }
  let correct = question.correctOptionIndex;
  if (correct === from) correct = to;
  else if (from < correct && to >= correct) correct -= 1;
  else if (from > correct && to <= correct) correct += 1;

  const relabel = (rows: RichText[][]) =>
    rows.map((row, i) => (typeof row[0] === "string" && OPTION_LABELS.includes(row[0]) ? [OPTION_LABELS[i], ...row.slice(1)] : row));

  return {
    ...question,
    options: moveItem(question.options, from, to),
    correctOptionIndex: correct,
    ...(question.optionTable
      ? { optionTable: { ...question.optionTable, rows: relabel(moveItem(question.optionTable.rows, from, to)) } }
      : {}),
    ...(question.optionBlocks ? { optionBlocks: moveItem(question.optionBlocks, from, to) } : {}),
  };
}

// ---------------------------------------------------------------------------
// Worked solutions
// ---------------------------------------------------------------------------

export function blankWorkedSolution(): WorkedSolution {
  return {
    steps: [{ heading: "Step 1", body: "Explain this step." }],
    answer: "State the final answer.",
  };
}

export function addSolutionStep(solution: WorkedSolution): WorkedSolution {
  return {
    ...solution,
    steps: [...solution.steps, { heading: `Step ${solution.steps.length + 1}`, body: "Explain this step." }],
  };
}

/** The answer box sits before `steps[answerIndex]`; keep it inside the list when steps shrink. */
export function removeSolutionStep(solution: WorkedSolution, index: number): WorkedSolution {
  if (solution.steps.length <= 1 || index < 0 || index >= solution.steps.length) return solution;
  const steps = removeAt(solution.steps, index);
  return {
    ...solution,
    steps,
    ...(solution.answerIndex !== undefined ? { answerIndex: Math.min(solution.answerIndex, steps.length) } : {}),
    ...(solution.eliminationsIndex !== undefined
      ? { eliminationsIndex: Math.min(solution.eliminationsIndex, steps.length) }
      : {}),
  };
}

export function moveSolutionStep(solution: WorkedSolution, from: number, to: number): WorkedSolution {
  const steps = moveItem(solution.steps, from, to);
  return steps === solution.steps ? solution : { ...solution, steps };
}

/** `undefined` puts the answer box after the last step (the default). */
export function setAnswerPosition(solution: WorkedSolution, stepIndex: number | undefined): WorkedSolution {
  const { answerIndex: _drop, ...rest } = solution;
  return stepIndex === undefined || stepIndex >= solution.steps.length ? rest : { ...rest, answerIndex: stepIndex };
}

/** `undefined` puts the eliminations after the last step (the default). */
export function setEliminationsPosition(solution: WorkedSolution, stepIndex: number | undefined): WorkedSolution {
  const { eliminationsIndex: _drop, ...rest } = solution;
  return stepIndex === undefined || stepIndex >= solution.steps.length ? rest : { ...rest, eliminationsIndex: stepIndex };
}

export function addElimination(solution: WorkedSolution, optionCount: number): WorkedSolution {
  const eliminations = solution.eliminations ?? [];
  const used = new Set(eliminations.map((e) => e.option));
  const label = OPTION_LABELS.slice(0, optionCount).find((l) => !used.has(l)) ?? OPTION_LABELS[0];
  return { ...solution, eliminations: [...eliminations, { option: label, reason: "Why this option is wrong." }] };
}

export function removeElimination(solution: WorkedSolution, index: number): WorkedSolution {
  const eliminations = removeAt(solution.eliminations ?? [], index);
  const { eliminations: _drop, ...rest } = solution;
  return eliminations.length > 0 ? { ...rest, eliminations } : rest;
}

/** Explanation text for questions without a worked solution; cleared text removes the field. */
export function setExplanation(question: PracticeMcqQuestion, value: RichText): PracticeMcqQuestion {
  if (isRichTextEmpty(value)) {
    const { explanation: _drop, ...rest } = question;
    return rest;
  }
  return { ...question, explanation: value };
}

// ---------------------------------------------------------------------------
// Saving: validation and the answer-key warning
// ---------------------------------------------------------------------------

const PATH_NAMES: Record<string, string> = {
  prompt: "question text",
  options: "option",
  contentBlocks: "question content",
  stem: "passage",
  title: "title",
  workedSolution: "worked solution",
  explanation: "explanation",
  optionTable: "option table",
  optionBlocks: "option content",
};

export type EditorIssue = { message: string; questionIndex?: number };

/** Human-readable first problem with a set (shared schema rules plus editor-only rules), or null. */
export function findFirstIssue(set: EditableSet): EditorIssue | null {
  if (!set.title.trim()) return { message: "Give the set a title." };

  const segments = stemSegments(set.stem);
  if (segments.length > 1 && segments[0].start === segments[0].end) {
    return { message: "Add some passage content before the first tab, or the Passage tab will be empty." };
  }
  const emptyTab = segments.find((segment) => segment.tabIndex >= 0 && segment.start === segment.end);
  if (emptyTab) return { message: `The tab "${emptyTab.title}" is empty. Add a block to it or delete the tab.` };

  const parsed = updateQuestionSetSchema.safeParse({ ...set, expectedUpdatedAt: "x" });
  if (parsed.success) return null;

  const issue = parsed.error.issues[0];
  const [root, index, ...rest] = issue.path;
  if (root === "questions" && typeof index === "number") {
    const field = rest.find((part) => typeof part === "string") as string | undefined;
    const optionIndex = rest.find((part, i) => typeof part === "number" && rest[i - 1] === "options") as number | undefined;
    let where =
      field === "options" && optionIndex !== undefined
        ? `option ${OPTION_LABELS[optionIndex] ?? optionIndex + 1}`
        : (field && PATH_NAMES[field]) || field || "";
    if (field === "workedSolution") {
      const part = rest[rest.indexOf("workedSolution") + 1] as string | undefined;
      const n = rest[rest.indexOf("workedSolution") + 2];
      const what = rest[rest.indexOf("workedSolution") + 3] as string | undefined;
      where =
        part === "steps" && typeof n === "number"
          ? `worked solution › step ${n + 1}${what ? ` ${what}` : ""}`
          : part === "eliminations" && typeof n === "number"
            ? `worked solution › elimination ${n + 1}`
            : `worked solution${part ? ` › ${part}` : ""}`;
    }
    return {
      message: `Question ${index + 1}${where ? ` › ${where}` : ""}: ${issueMessage(issue)}`,
      questionIndex: index,
    };
  }
  if (root === "stem") return { message: `Passage: ${issueMessage(issue)}` };
  return { message: issueMessage(issue) };
}

export type AnswerKeyChange = { questionId: string; questionNumber: number; answers: number };

/** Questions whose correct option changed although students have already answered them. */
export function answeredKeyChanges(
  baseline: PracticeMcqQuestion[],
  current: PracticeMcqQuestion[],
  counts: AnswerCounts,
): AnswerKeyChange[] {
  const before = new Map(baseline.map((question) => [question.id, question]));
  const changes: AnswerKeyChange[] = [];
  current.forEach((question, index) => {
    const previous = before.get(question.id);
    const answers = counts[question.id] ?? 0;
    if (previous && answers > 0 && previous.correctOptionIndex !== question.correctOptionIndex) {
      changes.push({ questionId: question.id, questionNumber: index + 1, answers });
    }
  });
  return changes;
}
