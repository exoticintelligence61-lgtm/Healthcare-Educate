import { Request, Response, Router } from "express";
import { z } from "zod";
import { authenticate } from "../middleware/authMiddleware";
import {
  requireAdmin,
  requirePracticeAccess,
} from "../middleware/practiceAccess";
import { asyncHandler } from "../middleware/errorHandler";
import { ValidationError } from "../utils/AppError";
import { practiceService } from "../services/practiceService";
import { createQuestionSetSchema } from "@shared/schema";

const router = Router();

const reportQuestionSchema = z.object({
  categoryId: z.string().min(1),
  subcategoryId: z.string().min(1),
  questionSetId: z.number().int().positive(),
  questionId: z.string().min(1),
  message: z.string().min(1).max(2000),
});

const recordAnswerSchema = z.object({
  categoryId: z.string().min(1),
  subcategoryId: z.string().min(1),
  questionKey: z.string().min(1),
  isCorrect: z.boolean(),
  selectedOptionIndex: z.number().int().nonnegative(),
  attemptId: z.number().int().positive().optional(),
  currentQuestionIndex: z.number().int().nonnegative().optional(),
});

const createAttemptSchema = z.object({
  categoryId: z.string().min(1),
  subcategoryId: z.string().min(1),
  sets: z.number().int().min(1).max(10).default(1),
  resumeExisting: z.boolean().optional(),
});

const updateAttemptSchema = z.object({
  currentQuestionIndex: z.number().int().nonnegative().optional(),
  bookmarkedKeys: z.array(z.string().min(1).max(200)).max(500).optional(),
  action: z.enum(["save", "finish"]).optional(),
});

function readRequiredQueryParam(
  value: string | string[] | undefined,
  name: string,
): string {
  const normalized = Array.isArray(value) ? value[0] : value;

  if (!normalized || normalized.trim().length === 0) {
    throw new ValidationError(`${name} is required`);
  }

  return normalized;
}

router.get(
  "/progress",
  authenticate,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({
        status: "error",
        message: "Unauthorized",
      });
    }

    const categories = await practiceService.getProgressSummary(userId);

    return res.status(200).json({
      status: "success",
      data: {
        categories,
      },
    });
  }),
);

router.get(
  "/stats",
  authenticate,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({
        status: "error",
        message: "Unauthorized",
      });
    }

    const timeZone =
      typeof req.query.tz === "string" ? req.query.tz.slice(0, 64) : undefined;
    const stats = await practiceService.getStudyStats(userId, timeZone);

    return res.status(200).json({
      status: "success",
      data: stats,
    });
  }),
);

router.get(
  "/progress/:categoryId",
  authenticate,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({
        status: "error",
        message: "Unauthorized",
      });
    }

    const category = await practiceService.getCategoryProgress(
      userId,
      String(req.params.categoryId),
    );

    return res.status(200).json({
      status: "success",
      data: {
        category,
      },
    });
  }),
);

router.post(
  "/content",
  authenticate,
  requireAdmin,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({
        status: "error",
        message: "Unauthorized",
      });
    }

    const parseResult = createQuestionSetSchema.safeParse(req.body);

    if (!parseResult.success) {
      throw new ValidationError(
        parseResult.error.errors[0]?.message || "Invalid payload",
      );
    }

    const questionSet = await practiceService.createQuestionSet(
      parseResult.data,
    );

    return res.status(201).json({
      status: "success",
      data: {
        questionSet,
      },
    });
  }),
);

router.get(
  "/content",
  authenticate,
  requirePracticeAccess,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({
        status: "error",
        message: "Unauthorized",
      });
    }

    const categoryId = readRequiredQueryParam(
      req.query.categoryId as string | string[] | undefined,
      "categoryId",
    );
    const subcategoryId = readRequiredQueryParam(
      req.query.subcategoryId as string | string[] | undefined,
      "subcategoryId",
    );

    const questionSets = await practiceService.listQuestionSets(
      categoryId,
      subcategoryId,
    );

    return res.status(200).json({
      status: "success",
      data: {
        questionSets,
      },
    });
  }),
);

router.get(
  "/content/:questionSetId",
  authenticate,
  requirePracticeAccess,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({
        status: "error",
        message: "Unauthorized",
      });
    }

    const questionSetId = Number.parseInt(String(req.params.questionSetId), 10);

    if (!Number.isFinite(questionSetId)) {
      throw new ValidationError("questionSetId must be a number");
    }

    const questionSet = await practiceService.getQuestionSetById(questionSetId);

    return res.status(200).json({
      status: "success",
      data: {
        questionSet,
      },
    });
  }),
);

router.get(
  "/session",
  authenticate,
  requirePracticeAccess,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({
        status: "error",
        message: "Unauthorized",
      });
    }

    const categoryId = readRequiredQueryParam(
      req.query.categoryId as string | string[] | undefined,
      "categoryId",
    );
    const subcategoryId = readRequiredQueryParam(
      req.query.subcategoryId as string | string[] | undefined,
      "subcategoryId",
    );

    const requestedSets = Number.parseInt(String(req.query.sets ?? "1"), 10);
    const setsCount = Number.isFinite(requestedSets)
      ? Math.min(Math.max(requestedSets, 1), 10)
      : 1;

    const questionSets = await practiceService.getSessionQuestionSets(
      categoryId,
      subcategoryId,
      setsCount,
    );
    const savedAnswers = await practiceService.getSavedAnswers(
      userId,
      subcategoryId,
    );

    return res.status(200).json({
      status: "success",
      data: {
        questionSets,
        savedAnswers,
      },
    });
  }),
);

router.get(
  "/attempts",
  authenticate,
  requirePracticeAccess,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({
        status: "error",
        message: "Unauthorized",
      });
    }

    const statusParam = req.query.status;
    const status =
      statusParam === "IN_PROGRESS" || statusParam === "COMPLETED"
        ? statusParam
        : undefined;

    const attempts = await practiceService.listAttempts(userId, { status });

    return res.status(200).json({
      status: "success",
      data: {
        attempts,
      },
    });
  }),
);

router.post(
  "/attempts",
  authenticate,
  requirePracticeAccess,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({
        status: "error",
        message: "Unauthorized",
      });
    }

    const parseResult = createAttemptSchema.safeParse(req.body);

    if (!parseResult.success) {
      throw new ValidationError(
        parseResult.error.errors[0]?.message || "Invalid payload",
      );
    }

    const attempt = await practiceService.createAttempt(
      userId,
      parseResult.data,
    );

    return res.status(201).json({
      status: "success",
      data: {
        attempt,
      },
    });
  }),
);

function readAttemptId(value: string | string[] | undefined): number {
  const attemptId = Number.parseInt(String(value), 10);

  if (!Number.isFinite(attemptId) || attemptId <= 0) {
    throw new ValidationError("attemptId must be a number");
  }

  return attemptId;
}

router.get(
  "/attempts/:attemptId",
  authenticate,
  requirePracticeAccess,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({
        status: "error",
        message: "Unauthorized",
      });
    }

    const detail = await practiceService.getAttempt(
      userId,
      readAttemptId(req.params.attemptId),
    );

    return res.status(200).json({
      status: "success",
      data: detail,
    });
  }),
);

router.patch(
  "/attempts/:attemptId",
  authenticate,
  requirePracticeAccess,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({
        status: "error",
        message: "Unauthorized",
      });
    }

    const parseResult = updateAttemptSchema.safeParse(req.body);

    if (!parseResult.success) {
      throw new ValidationError(
        parseResult.error.errors[0]?.message || "Invalid payload",
      );
    }

    const attempt = await practiceService.updateAttempt(
      userId,
      readAttemptId(req.params.attemptId),
      parseResult.data,
    );

    return res.status(200).json({
      status: "success",
      data: {
        attempt,
      },
    });
  }),
);

router.post(
  "/answers",
  authenticate,
  requirePracticeAccess,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({
        status: "error",
        message: "Unauthorized",
      });
    }

    const parseResult = recordAnswerSchema.safeParse(req.body);

    if (!parseResult.success) {
      throw new ValidationError(
        parseResult.error.errors[0]?.message || "Invalid payload",
      );
    }

    const category = await practiceService.recordAnswer(
      userId,
      parseResult.data,
    );

    return res.status(200).json({
      status: "success",
      message: "Answer recorded successfully",
      data: {
        category,
      },
    });
  }),
);

router.post(
  "/report",
  authenticate,
  requirePracticeAccess,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({
        status: "error",
        message: "Unauthorized",
      });
    }

    const parseResult = reportQuestionSchema.safeParse(req.body);

    if (!parseResult.success) {
      throw new ValidationError(
        parseResult.error.errors[0]?.message || "Invalid payload",
      );
    }

    await practiceService.reportQuestion(userId, parseResult.data);

    return res.status(201).json({
      status: "success",
      message: "Report submitted successfully",
      data: {},
    });
  }),
);

export default router;
