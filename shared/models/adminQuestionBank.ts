import type {
  PracticeMcqQuestion,
  PracticeQuestionSet,
  StemBlock,
} from "./practice";

/** Row in the admin question-set list (includes unpublished sets). */
export type AdminQuestionSetSummary = {
  id: number;
  categoryId: string;
  subcategoryId: string;
  title: string;
  isPublished: boolean;
  questionCount: number;
  createdAt: string;
  updatedAt: string;
};

/** Per question id: how many student answers exist (0 = safe to delete or restructure). */
export type AnswerCounts = Record<string, number>;

export type AdminQuestionSetDetail = {
  questionSet: PracticeQuestionSet;
  answerCounts: AnswerCounts;
};

export type UpdateQuestionSetInput = {
  title: string;
  stem: StemBlock[];
  questions: PracticeMcqQuestion[];
  isPublished?: boolean;
  /** The `updatedAt` the editor loaded; a mismatch means someone else saved first (409). */
  expectedUpdatedAt: string;
};

/** What changed in students' stored results because an answer key was edited. */
export type RegradeSummary = {
  questionIds: string[];
  /** Attempt answers whose correct/incorrect verdict flipped. */
  attemptAnswers: number;
  /** Per-student progress rows whose verdict flipped. */
  progressRows: number;
};

export type AdminSaveQuestionSetResult = AdminQuestionSetDetail & {
  /** False when the save changed nothing (no revision was written). */
  changed: boolean;
  regraded: RegradeSummary;
  /** In-progress attempts whose question total was recalculated. */
  attemptsResynced: number;
};

export type QuestionSetRevisionSummary = {
  id: number;
  createdAt: string;
  title: string;
  questionCount: number;
  /** The admin whose save replaced this version. */
  editedBy: { id: number; username: string } | null;
};

export type QuestionSetRevisionDetail = QuestionSetRevisionSummary & {
  stem: StemBlock[];
  questions: PracticeMcqQuestion[];
};

/** Parameters the browser needs to upload one image straight to Cloudinary. */
export type CloudinaryUploadSignature = {
  uploadUrl: string;
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  signature: string;
};
