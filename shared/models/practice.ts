export type PracticeSubcategoryProgress = {
  id: string;
  name: string;
  totalQuestions: number;
  answeredQuestions: number;
  comingSoon: boolean;
};

export type PracticeCategoryProgress = {
  id: string;
  name: string;
  totalQuestions: number;
  answeredQuestions: number;
  subcategories: PracticeSubcategoryProgress[];
};

/** Study habits shown on the dashboard. Accuracy is null until the student has answered something. */
export type PracticeStudyStats = {
  streak: { current: number; best: number };
  /** Estimated from the gaps between answers; gaps over ten minutes count as breaks. */
  studyMinutes: { total: number; thisMonth: number; lastMonth: number };
  accuracy: {
    answered: number;
    percent: number | null;
    /** Share correct in the last 30 days and in the 30 before; null when there are too few answers. */
    last30Percent: number | null;
    previous30Percent: number | null;
  };
};

export type PracticeStudyStatsResponse = PracticeStudyStats;

export type PracticeProgressSummaryResponse = {
  categories: PracticeCategoryProgress[];
};

export type PracticeCategoryProgressResponse = {
  category: PracticeCategoryProgress;
};

export type RecordPracticeAnswerInput = {
  categoryId: string;
  subcategoryId: string;
  questionKey: string;
  isCorrect: boolean;
  selectedOptionIndex: number;
  /** When set, the answer is also stored against this attempt. */
  attemptId?: number;
  /** Position to restore when the attempt is resumed. */
  currentQuestionIndex?: number;
};

export type PracticeSavedAnswer = {
  selectedOptionIndex: number;
  isCorrect: boolean;
};

/** One mark (bold, font size, ...) on a rich-text node. Mirrors ProseMirror JSON. */
export type RichMark = {
  type: string;
  attrs?: Record<string, unknown>;
};

/** One node of a rich-text document. Mirrors ProseMirror / TipTap JSON. */
export type RichNode = {
  type: string;
  attrs?: Record<string, unknown>;
  content?: RichNode[];
  marks?: RichMark[];
  text?: string;
};

/**
 * Rich text authored in the admin editor (TipTap / ProseMirror JSON). The student view and the
 * admin editor render it through the same `RichContent` component. Legacy content is a plain
 * string with `$math$` in it and keeps working unchanged. Allowed node and mark types are
 * listed in `shared/richText.ts`.
 */
export type RichDoc = RichNode & { type: "doc" };

export type RichText = string | RichDoc;

export type StemTextBlock = {
  type: "text";
  value: RichText;
  variant?: "default" | "additional-info";
  revealAtQuestion?: number;
};

export type StemEquationBlock = {
  type: "equation";
  value: string;
  mode?: "inline" | "block";
  revealAtQuestion?: number;
};

export type StemImageAlign = "left" | "center" | "right";

export type StemImageBlock = {
  type: "image";
  url: string;
  alt?: string;
  caption?: string;
  /** Rendered width as a percentage of the column (1-100). Unset keeps the default max-height sizing. */
  width?: number;
  /** Horizontal position of the figure inside the column. Defaults to centred once `width` is set. */
  align?: StemImageAlign;
  revealAtQuestion?: number;
};

export type StemTableBlock = {
  type: "table";
  columns: string[];
  rows: string[][];
  caption?: string;
  revealAtQuestion?: number;
};

export type StemCodeBlock = {
  type: "code";
  value: string;
  language?: string;
  revealAtQuestion?: number;
};

export type StemVideoBlock = {
  type: "video";
  url: string;
  title?: string;
  revealAtQuestion?: number;
};

/**
 * Starts a stem tab. Blocks after it belong to that tab until the next `tab` block; blocks before
 * the first `tab` belong to the "Passage" tab. The tab block itself is never rendered.
 */
export type StemTabBlock = {
  type: "tab";
  title: string;
  /** Question number (within the set) from which the tab is unlocked. Defaults to 1. */
  revealAtQuestion?: number;
};

export type StemBlock =
  | StemTextBlock
  | StemEquationBlock
  | StemImageBlock
  | StemTableBlock
  | StemCodeBlock
  | StemVideoBlock
  | StemTabBlock;

export type WorkedSolutionStep = {
  heading: RichText;
  body: RichText;
};

export type WorkedSolutionElimination = {
  /** Option label (e.g. "A"). */
  option: string;
  reason: RichText;
};

export type WorkedSolution = {
  strategy?: RichText;
  steps: WorkedSolutionStep[];
  eliminations?: WorkedSolutionElimination[];
  answer: RichText;
  /** Render the answer callout before steps[answerIndex]; defaults to after the last step. */
  answerIndex?: number;
  /** Render the eliminations before steps[eliminationsIndex]; defaults to after the last step. */
  eliminationsIndex?: number;
};

/**
 * Options laid out as the rows of a table. Row i is option i, and the first cell of each
 * row (e.g. "A") is the option label that the selection radio sits next to.
 */
export type PracticeOptionTable = {
  columns: string[];
  rows: RichText[][];
};

export type PracticeMcqQuestion = {
  id: string;
  prompt: RichText;
  contentBlocks?: StemBlock[];
  options: RichText[];
  /** Render the options as table rows (radio in the first cell) instead of text buttons. */
  optionTable?: PracticeOptionTable;
  /** Per-option content (tables, images) shown inside the selectable option, aligned with `options`. */
  optionBlocks?: StemBlock[][];
  /** Number of columns for `optionBlocks` options on wide screens (default 1). */
  optionColumns?: 1 | 2;
  correctOptionIndex: number;
  explanation?: RichText;
  workedSolution?: WorkedSolution;
};

export type ReportPracticeQuestionInput = {
  categoryId: string;
  subcategoryId: string;
  questionSetId: number;
  questionId: string;
  message: string;
};

export type CreatePracticeQuestionSetInput = {
  categoryId: string;
  subcategoryId: string;
  title: string;
  stem: StemBlock[];
  questions: PracticeMcqQuestion[];
  isPublished?: boolean;
};

export type PracticeQuestionSet = {
  id: number;
  categoryId: string;
  subcategoryId: string;
  title: string;
  stem: StemBlock[];
  questions: PracticeMcqQuestion[];
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
};

export type PracticeQuestionSetResponse = {
  questionSet: PracticeQuestionSet;
};

export type PracticeQuestionSetListResponse = {
  questionSets: PracticeQuestionSet[];
};

export type PracticeSessionResponse = {
  questionSets: PracticeQuestionSet[];
  savedAnswers: Record<string, PracticeSavedAnswer>;
};

export type PracticeAttemptStatus = "IN_PROGRESS" | "COMPLETED";

export type PracticeAttemptSummary = {
  id: number;
  categoryId: string;
  categoryName: string;
  subcategoryId: string;
  subcategoryName: string;
  status: PracticeAttemptStatus;
  setsCount: number;
  totalQuestions: number;
  answeredQuestions: number;
  correctQuestions: number;
  currentQuestionIndex: number;
  startedAt: string;
  updatedAt: string;
  completedAt: string | null;
};

export type PracticeAttemptDetail = {
  attempt: PracticeAttemptSummary;
  questionSets: PracticeQuestionSet[];
  /** Keyed by `${questionSetId}:${questionId}`. */
  savedAnswers: Record<string, PracticeSavedAnswer>;
  bookmarkedKeys: string[];
};

export type PracticeAttemptListResponse = {
  attempts: PracticeAttemptSummary[];
};

export type PracticeAttemptResponse = {
  attempt: PracticeAttemptSummary;
};

export type CreatePracticeAttemptInput = {
  categoryId: string;
  subcategoryId: string;
  sets: number;
  /** Reuse the newest in-progress attempt for this topic instead of starting a new one. */
  resumeExisting?: boolean;
};

export type UpdatePracticeAttemptInput = {
  currentQuestionIndex?: number;
  bookmarkedKeys?: string[];
  /**
   * "save": Save & Exit — completes the attempt only if every question is answered.
   * "finish": the user finished the session — always completes it.
   * Omitted: progress snapshot only (index / bookmarks).
   */
  action?: "save" | "finish";
};
