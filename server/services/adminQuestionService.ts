import type {
  AdminQuestionSetDetail,
  AdminQuestionSetSummary,
  AdminSaveQuestionSetResult,
  AnswerCounts,
  QuestionSetRevisionDetail,
  QuestionSetRevisionSummary,
  RegradeSummary,
  UpdateQuestionSetInput,
} from "@shared/models/adminQuestionBank";
import type { PracticeMcqQuestion, StemBlock } from "@shared/models/practice";
import { Prisma } from "@prisma/client";
import { prisma } from "../db";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "../utils/AppError";
import { mapQuestionSet } from "./practiceService";

type Db = Prisma.TransactionClient;

const STALE_MESSAGE =
  "This question set was changed by someone else since you opened it. Reload the latest version before saving.";

function toJson(value: unknown): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}

function asQuestions(value: Prisma.JsonValue): PracticeMcqQuestion[] {
  return Array.isArray(value) ? (value as unknown as PracticeMcqQuestion[]) : [];
}

/** JSON.stringify with sorted keys, so Postgres jsonb key reordering doesn't look like a change. */
function stableStringify(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(",")}]`;
  }
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries
      .map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`)
      .join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

/**
 * How many student answers exist per question id. A question with answers is "locked": it can't be
 * deleted, and its options can't be removed, because stored answers point at it by id and position.
 */
async function loadAnswerCounts(db: Db, setId: number): Promise<AnswerCounts> {
  const prefix = `${setId}:`;
  const where = { questionKey: { startsWith: prefix } };

  const [attemptRows, progressRows] = await Promise.all([
    db.practiceAttemptAnswer.groupBy({
      by: ["questionKey"],
      where,
      _count: { _all: true },
    }),
    db.practiceQuestionProgress.groupBy({
      by: ["questionKey"],
      where,
      _count: { _all: true },
    }),
  ]);

  const counts: AnswerCounts = {};
  for (const row of [...attemptRows, ...progressRows]) {
    const questionId = row.questionKey.slice(prefix.length);
    counts[questionId] = Math.max(counts[questionId] ?? 0, row._count._all);
  }
  return counts;
}

function assertAnsweredQuestionsPreserved(
  oldQuestions: PracticeMcqQuestion[],
  newQuestions: PracticeMcqQuestion[],
  counts: AnswerCounts,
): void {
  const newById = new Map(newQuestions.map((question) => [question.id, question]));

  const removed = oldQuestions
    .filter((question) => !newById.has(question.id) && (counts[question.id] ?? 0) > 0)
    .map((question) => question.id);
  if (removed.length > 0) {
    throw new BadRequestError(
      `Cannot remove ${removed.join(", ")}: students have already answered ` +
        `${removed.length === 1 ? "it" : "them"}. Edit the question instead.`,
    );
  }

  const shrunk = oldQuestions
    .filter((question) => {
      const next = newById.get(question.id);
      return (
        next !== undefined &&
        (counts[question.id] ?? 0) > 0 &&
        next.options.length < question.options.length
      );
    })
    .map((question) => question.id);
  if (shrunk.length > 0) {
    throw new BadRequestError(
      `Cannot remove options from ${shrunk.join(", ")}: students have already answered ` +
        `${shrunk.length === 1 ? "it" : "them"}. Edit the option text instead.`,
    );
  }
}

/**
 * Re-marks stored student answers for every question whose correct option changed, so scores,
 * progress and the review screens stay consistent with the new key. Only rows whose verdict
 * actually flips are written (and counted).
 */
async function regradeChangedKeys(
  db: Db,
  setId: number,
  oldQuestions: PracticeMcqQuestion[],
  newQuestions: PracticeMcqQuestion[],
): Promise<RegradeSummary> {
  const oldById = new Map(oldQuestions.map((question) => [question.id, question]));
  const summary: RegradeSummary = { questionIds: [], attemptAnswers: 0, progressRows: 0 };

  for (const question of newQuestions) {
    const previous = oldById.get(question.id);
    if (!previous || previous.correctOptionIndex === question.correctOptionIndex) continue;

    const questionKey = `${setId}:${question.id}`;
    const correctIndex = question.correctOptionIndex;
    summary.questionIds.push(question.id);

    const [attemptNowCorrect, attemptNowWrong, progressNowCorrect, progressNowWrong] =
      await Promise.all([
        db.practiceAttemptAnswer.updateMany({
          where: { questionKey, isCorrect: false, selectedOptionIndex: correctIndex },
          data: { isCorrect: true },
        }),
        db.practiceAttemptAnswer.updateMany({
          where: { questionKey, isCorrect: true, selectedOptionIndex: { not: correctIndex } },
          data: { isCorrect: false },
        }),
        db.practiceQuestionProgress.updateMany({
          where: { questionKey, isCorrect: false, selectedOptionIndex: correctIndex },
          data: { isCorrect: true },
        }),
        db.practiceQuestionProgress.updateMany({
          where: {
            questionKey,
            isCorrect: true,
            AND: [
              { selectedOptionIndex: { not: null } },
              { selectedOptionIndex: { not: correctIndex } },
            ],
          },
          data: { isCorrect: false },
        }),
      ]);

    summary.attemptAnswers += attemptNowCorrect.count + attemptNowWrong.count;
    summary.progressRows += progressNowCorrect.count + progressNowWrong.count;
  }

  return summary;
}

/**
 * Attempts freeze `totalQuestions` when they start. When a question is added to or removed from a
 * set, in-progress attempts are recalculated so they don't complete early or never complete.
 * Completed attempts stay as they were (history).
 */
async function resyncInProgressAttempts(db: Db, setId: number): Promise<number> {
  const attempts = await db.practiceAttempt.findMany({
    where: { status: "IN_PROGRESS", questionSetIds: { has: setId } },
    select: { id: true, questionSetIds: true, totalQuestions: true },
  });
  if (attempts.length === 0) return 0;

  const setIds = Array.from(new Set(attempts.flatMap((attempt) => attempt.questionSetIds)));
  const sets = await db.practiceQuestionSet.findMany({
    where: { id: { in: setIds } },
    select: { id: true, questions: true },
  });
  const sizeBySetId = new Map(sets.map((set) => [set.id, asQuestions(set.questions).length]));

  let resynced = 0;
  for (const attempt of attempts) {
    const total = attempt.questionSetIds.reduce(
      (sum, id) => sum + (sizeBySetId.get(id) ?? 0),
      0,
    );
    if (total !== attempt.totalQuestions) {
      await db.practiceAttempt.update({
        where: { id: attempt.id },
        data: { totalQuestions: total },
      });
      resynced += 1;
    }
  }
  return resynced;
}

export class AdminQuestionService {
  async listQuestionSets(filter: {
    categoryId?: string;
    subcategoryId?: string;
  }): Promise<AdminQuestionSetSummary[]> {
    const sets = await prisma.practiceQuestionSet.findMany({
      where: {
        ...(filter.categoryId ? { categoryId: filter.categoryId } : {}),
        ...(filter.subcategoryId ? { subcategoryId: filter.subcategoryId } : {}),
      },
      // Same order students get (createdAt asc) within a topic.
      orderBy: [{ categoryId: "asc" }, { subcategoryId: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        categoryId: true,
        subcategoryId: true,
        title: true,
        isPublished: true,
        createdAt: true,
        updatedAt: true,
        questions: true,
      },
    });

    return sets.map((set) => ({
      id: set.id,
      categoryId: set.categoryId,
      subcategoryId: set.subcategoryId,
      title: set.title,
      isPublished: set.isPublished,
      questionCount: asQuestions(set.questions).length,
      createdAt: set.createdAt.toISOString(),
      updatedAt: set.updatedAt.toISOString(),
    }));
  }

  async getQuestionSet(setId: number): Promise<AdminQuestionSetDetail> {
    const set = await prisma.practiceQuestionSet.findUnique({ where: { id: setId } });
    if (!set) throw new NotFoundError("Question set not found");

    return {
      questionSet: mapQuestionSet(set),
      answerCounts: await loadAnswerCounts(prisma, setId),
    };
  }

  async setPublished(setId: number, isPublished: boolean): Promise<AdminQuestionSetDetail> {
    const exists = await prisma.practiceQuestionSet.findUnique({
      where: { id: setId },
      select: { id: true },
    });
    if (!exists) throw new NotFoundError("Question set not found");

    await prisma.practiceQuestionSet.update({ where: { id: setId }, data: { isPublished } });
    return this.getQuestionSet(setId);
  }

  /**
   * Permanently deletes a set (and its saved revisions and question reports). Refused once any
   * student has answered it or had it in a practice attempt: deleting would wipe their history,
   * so the set should be hidden instead.
   */
  async deleteQuestionSet(setId: number): Promise<void> {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.practiceQuestionSet.findUnique({
        where: { id: setId },
        select: { id: true },
      });
      if (!existing) throw new NotFoundError("Question set not found");

      const answered = Object.keys(await loadAnswerCounts(tx, setId)).length;
      const inAttempts = await tx.practiceAttempt.count({
        where: { questionSetIds: { has: setId } },
      });
      if (answered > 0 || inAttempts > 0) {
        throw new ConflictError(
          "Students have already used this set, so deleting it would erase their history. Hide it instead.",
        );
      }

      await tx.practiceQuestionReport.deleteMany({ where: { questionSetId: setId } });
      await tx.practiceQuestionSet.delete({ where: { id: setId } });
    });
  }

  /**
   * Saves an edited set; students see it on their next load. In one transaction:
   * stale-edit check → guard answered questions → snapshot the old version → write → re-mark
   * answers whose key changed → resync in-progress attempt totals.
   */
  async updateQuestionSet(
    setId: number,
    input: UpdateQuestionSetInput,
    editorId: number,
  ): Promise<AdminSaveQuestionSetResult> {
    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.practiceQuestionSet.findUnique({ where: { id: setId } });
      if (!existing) throw new NotFoundError("Question set not found");

      if (existing.updatedAt.toISOString() !== input.expectedUpdatedAt) {
        throw new ConflictError(STALE_MESSAGE);
      }

      const title = input.title.trim();
      const isPublished = input.isPublished ?? existing.isPublished;
      const oldQuestions = asQuestions(existing.questions);

      const unchanged =
        title === existing.title &&
        isPublished === existing.isPublished &&
        stableStringify(input.stem) === stableStringify(existing.stem) &&
        stableStringify(input.questions) === stableStringify(oldQuestions);
      if (unchanged) {
        return {
          changed: false,
          regraded: { questionIds: [], attemptAnswers: 0, progressRows: 0 },
          attemptsResynced: 0,
        };
      }

      const counts = await loadAnswerCounts(tx, setId);
      assertAnsweredQuestionsPreserved(oldQuestions, input.questions, counts);

      await tx.practiceQuestionSetRevision.create({
        data: {
          questionSetId: setId,
          title: existing.title,
          stem: toJson(existing.stem),
          questions: toJson(existing.questions),
          editedById: editorId,
        },
      });

      // Conditional on updatedAt so a save that raced in between our read and write still 409s.
      const updated = await tx.practiceQuestionSet.updateMany({
        where: { id: setId, updatedAt: existing.updatedAt },
        data: {
          title,
          stem: toJson(input.stem),
          questions: toJson(input.questions),
          isPublished,
        },
      });
      if (updated.count !== 1) throw new ConflictError(STALE_MESSAGE);

      const regraded = await regradeChangedKeys(tx, setId, oldQuestions, input.questions);
      const attemptsResynced =
        input.questions.length !== oldQuestions.length
          ? await resyncInProgressAttempts(tx, setId)
          : 0;

      return { changed: true, regraded, attemptsResynced };
    });

    return { ...(await this.getQuestionSet(setId)), ...result };
  }

  async listRevisions(setId: number): Promise<QuestionSetRevisionSummary[]> {
    const set = await prisma.practiceQuestionSet.findUnique({
      where: { id: setId },
      select: { id: true },
    });
    if (!set) throw new NotFoundError("Question set not found");

    const revisions = await prisma.practiceQuestionSetRevision.findMany({
      where: { questionSetId: setId },
      orderBy: { createdAt: "desc" },
    });

    const editors = await this.loadEditors(revisions.map((revision) => revision.editedById));
    return revisions.map((revision) => ({
      id: revision.id,
      createdAt: revision.createdAt.toISOString(),
      title: revision.title,
      questionCount: asQuestions(revision.questions).length,
      editedBy: revision.editedById ? (editors.get(revision.editedById) ?? null) : null,
    }));
  }

  async getRevision(setId: number, revisionId: number): Promise<QuestionSetRevisionDetail> {
    const revision = await prisma.practiceQuestionSetRevision.findFirst({
      where: { id: revisionId, questionSetId: setId },
    });
    if (!revision) throw new NotFoundError("Revision not found");

    const editors = await this.loadEditors([revision.editedById]);
    return {
      id: revision.id,
      createdAt: revision.createdAt.toISOString(),
      title: revision.title,
      questionCount: asQuestions(revision.questions).length,
      editedBy: revision.editedById ? (editors.get(revision.editedById) ?? null) : null,
      stem: (Array.isArray(revision.stem) ? revision.stem : []) as unknown as StemBlock[],
      questions: asQuestions(revision.questions),
    };
  }

  /** Restoring is a normal save of the old content, so every guard, snapshot and re-grade applies. */
  async restoreRevision(
    setId: number,
    revisionId: number,
    expectedUpdatedAt: string,
    editorId: number,
  ): Promise<AdminSaveQuestionSetResult> {
    const revision = await this.getRevision(setId, revisionId);
    return this.updateQuestionSet(
      setId,
      {
        title: revision.title,
        stem: revision.stem,
        questions: revision.questions,
        expectedUpdatedAt,
      },
      editorId,
    );
  }

  private async loadEditors(
    ids: Array<number | null>,
  ): Promise<Map<number, { id: number; username: string }>> {
    const unique = Array.from(new Set(ids.filter((id): id is number => id !== null)));
    if (unique.length === 0) return new Map();

    const users = await prisma.user.findMany({
      where: { id: { in: unique } },
      select: { id: true, username: true },
    });
    return new Map(users.map((user) => [user.id, user]));
  }
}

export const adminQuestionService = new AdminQuestionService();
