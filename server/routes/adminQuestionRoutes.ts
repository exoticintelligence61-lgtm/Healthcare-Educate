import { Request, Response, Router } from "express";
import { z } from "zod";
import {
  createQuestionSetSchema,
  issueMessage,
  publishQuestionSetSchema,
  restoreRevisionSchema,
  updateQuestionSetSchema,
} from "@shared/schema";
import { authenticate } from "../middleware/authMiddleware";
import { requireAdmin } from "../middleware/practiceAccess";
import { asyncHandler } from "../middleware/errorHandler";
import { BadRequestError, UnauthorizedError, ValidationError } from "../utils/AppError";
import { adminQuestionService } from "../services/adminQuestionService";
import { practiceService } from "../services/practiceService";
import { signQuestionImageUpload } from "../services/cloudinarySigner";
import { analyzeImportDocument } from "../services/importAnalyzer";
import { analyzeImportSchema } from "@shared/importOutline";

/**
 * Admin question-bank editor API, mounted at /api/admin. Every route needs a valid login AND
 * isAdmin (checked against the database on each request).
 */
const router = Router();
router.use(authenticate, requireAdmin);

function parseBody<T extends z.ZodTypeAny>(schema: T, body: unknown): z.infer<T> {
  const result = schema.safeParse(body);
  if (!result.success) {
    const issue = result.error.issues[0];
    const where = issue.path.length > 0 ? `${issue.path.join(".")}: ` : "";
    throw new ValidationError(`${where}${issueMessage(issue)}`);
  }
  return result.data;
}

function parseId(value: unknown, name: string): number {
  const raw = String(value);
  if (!/^\d+$/.test(raw)) throw new BadRequestError(`${name} must be a number`);
  return Number.parseInt(raw, 10);
}

function requireUserId(req: Request): number {
  const userId = req.user?.userId;
  if (!userId) throw new UnauthorizedError("Unauthorized");
  return userId;
}

function optionalQuery(value: unknown): string | undefined {
  const normalized = Array.isArray(value) ? value[0] : value;
  return typeof normalized === "string" && normalized.trim() ? normalized.trim() : undefined;
}

router.get(
  "/question-sets",
  asyncHandler(async (req: Request, res: Response) => {
    const questionSets = await adminQuestionService.listQuestionSets({
      categoryId: optionalQuery(req.query.categoryId),
      subcategoryId: optionalQuery(req.query.subcategoryId),
    });
    return res.status(200).json({ status: "success", data: { questionSets } });
  }),
);

router.post(
  "/question-sets",
  asyncHandler(async (req: Request, res: Response) => {
    const input = parseBody(createQuestionSetSchema, req.body);
    const questionSet = await practiceService.createQuestionSet(input);
    return res.status(201).json({ status: "success", data: { questionSet } });
  }),
);

router.get(
  "/question-sets/:id",
  asyncHandler(async (req: Request, res: Response) => {
    const detail = await adminQuestionService.getQuestionSet(parseId(req.params.id, "id"));
    return res.status(200).json({ status: "success", data: detail });
  }),
);

router.put(
  "/question-sets/:id",
  asyncHandler(async (req: Request, res: Response) => {
    const input = parseBody(updateQuestionSetSchema, req.body);
    const result = await adminQuestionService.updateQuestionSet(
      parseId(req.params.id, "id"),
      input,
      requireUserId(req),
    );
    return res.status(200).json({ status: "success", data: result });
  }),
);

router.patch(
  "/question-sets/:id/publish",
  asyncHandler(async (req: Request, res: Response) => {
    const { isPublished } = parseBody(publishQuestionSetSchema, req.body);
    const detail = await adminQuestionService.setPublished(
      parseId(req.params.id, "id"),
      isPublished,
    );
    return res.status(200).json({ status: "success", data: detail });
  }),
);

router.delete(
  "/question-sets/:id",
  asyncHandler(async (req: Request, res: Response) => {
    await adminQuestionService.deleteQuestionSet(parseId(req.params.id, "id"));
    return res.status(200).json({ status: "success", data: { deleted: true } });
  }),
);

router.get(
  "/question-sets/:id/revisions",
  asyncHandler(async (req: Request, res: Response) => {
    const revisions = await adminQuestionService.listRevisions(parseId(req.params.id, "id"));
    return res.status(200).json({ status: "success", data: { revisions } });
  }),
);

router.get(
  "/question-sets/:id/revisions/:revisionId",
  asyncHandler(async (req: Request, res: Response) => {
    const revision = await adminQuestionService.getRevision(
      parseId(req.params.id, "id"),
      parseId(req.params.revisionId, "revisionId"),
    );
    return res.status(200).json({ status: "success", data: { revision } });
  }),
);

router.post(
  "/question-sets/:id/revisions/:revisionId/restore",
  asyncHandler(async (req: Request, res: Response) => {
    const { expectedUpdatedAt } = parseBody(restoreRevisionSchema, req.body);
    const result = await adminQuestionService.restoreRevision(
      parseId(req.params.id, "id"),
      parseId(req.params.revisionId, "revisionId"),
      expectedUpdatedAt,
      requireUserId(req),
    );
    return res.status(200).json({ status: "success", data: result });
  }),
);

router.post(
  "/import/analyze",
  asyncHandler(async (req: Request, res: Response) => {
    const input = parseBody(analyzeImportSchema, req.body);
    const { layout, model, usage } = await analyzeImportDocument(input);
    console.log(`Word import: ${model} read ${input.units.length} units (${usage.input} in, ${usage.output} out)`);
    return res.status(200).json({ status: "success", data: { layout } });
  }),
);

router.post(
  "/uploads/sign",
  asyncHandler(async (_req: Request, res: Response) => {
    return res.status(200).json({ status: "success", data: signQuestionImageUpload() });
  }),
);

export default router;
