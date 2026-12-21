import { z } from "zod";
import type { RichDoc } from "./models/practice";
import { isRichTextEmpty, validateRichDoc } from "./richText";

export const insertSubscriberSchema = z.object({
  email: z.string().email(),
});

export const insertUserSchema = z.object({
  username: z.string().min(3),
  password: z.string().min(6),
});

export type InsertSubscriber = z.infer<typeof insertSubscriberSchema>;
export type InsertUser = z.infer<typeof insertUserSchema>;


// ---------------------------------------------------------------------------
// Practice question-set content. Shared so the server (create / admin save) and the
// admin editor validate with exactly the same rules.
// ---------------------------------------------------------------------------

const revealAtQuestionSchema = z.number().int().positive().optional();

const richDocSchema = z.custom<RichDoc>((value) => typeof value === "object" && value !== null).superRefine(
  (value, ctx) => {
    const problem = validateRichDoc(value);
    if (problem) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: problem });
    } else if (isRichTextEmpty(value)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Text cannot be empty" });
    }
  },
);

/**
 * A readable message for a validation issue. Authored-text fields accept "a string or a document",
 * which zod reports as an unhelpful "Invalid input"; this finds the real reason instead.
 */
export function issueMessage(issue: z.ZodIssue): string {
  if (issue.code === z.ZodIssueCode.invalid_union) {
    const nested = issue.unionErrors.flatMap((error) => error.issues);
    const custom = nested.find((item) => item.code === z.ZodIssueCode.custom);
    if (custom) return custom.message;
    if (nested.some((item) => item.code === z.ZodIssueCode.too_small)) return "Text cannot be empty";
    return "Enter some text";
  }
  if (issue.code === z.ZodIssueCode.too_small && issue.type === "string") return "Text cannot be empty";
  return issue.message;
}

/** Authored text: a plain string (legacy, `$math$` allowed) or a rich-text document. */
export const richTextSchema = z.union([z.string().min(1), richDocSchema]);

export const stemBlockSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("text"),
    value: richTextSchema,
    variant: z.enum(["default", "additional-info"]).optional(),
    revealAtQuestion: revealAtQuestionSchema,
  }),
  z.object({
    type: z.literal("equation"),
    value: z.string().min(1),
    mode: z.enum(["inline", "block"]).optional(),
    revealAtQuestion: revealAtQuestionSchema,
  }),
  z.object({
    type: z.literal("image"),
    url: z.string().url(),
    alt: z.string().optional(),
    caption: z.string().optional(),
    width: z.number().min(1).max(100).optional(),
    align: z.enum(["left", "center", "right"]).optional(),
    revealAtQuestion: revealAtQuestionSchema,
  }),
  z.object({
    type: z.literal("table"),
    columns: z.array(z.string()).min(1),
    rows: z.array(z.array(z.string())).min(1),
    caption: z.string().optional(),
    revealAtQuestion: revealAtQuestionSchema,
  }),
  z.object({
    type: z.literal("code"),
    value: z.string().min(1),
    language: z.string().optional(),
    revealAtQuestion: revealAtQuestionSchema,
  }),
  z.object({
    type: z.literal("video"),
    url: z.string().url(),
    title: z.string().optional(),
    revealAtQuestion: revealAtQuestionSchema,
  }),
  z.object({
    type: z.literal("tab"),
    title: z.string().min(1),
    revealAtQuestion: revealAtQuestionSchema,
  }),
]);

export const workedSolutionSchema = z.object({
  strategy: richTextSchema.optional(),
  steps: z.array(
    z.object({
      heading: richTextSchema,
      body: richTextSchema,
    }),
  ),
  eliminations: z
    .array(
      z.object({
        option: z.string().min(1),
        reason: richTextSchema,
      }),
    )
    .optional(),
  answer: richTextSchema,
  answerIndex: z.number().int().nonnegative().optional(),
  eliminationsIndex: z.number().int().nonnegative().optional(),
});

export const mcqQuestionSchema = z
  .object({
    id: z.string().min(1),
    prompt: richTextSchema,
    contentBlocks: z.array(stemBlockSchema).optional(),
    options: z.array(richTextSchema).min(2),
    // Without these three, zod strips them and rich options are lost on save.
    optionTable: z
      .object({
        columns: z.array(z.string()).min(1),
        rows: z.array(z.array(richTextSchema)).min(1),
      })
      .optional(),
    optionBlocks: z.array(z.array(stemBlockSchema)).optional(),
    optionColumns: z.union([z.literal(1), z.literal(2)]).optional(),
    correctOptionIndex: z.number().int().nonnegative(),
    explanation: richTextSchema.optional(),
    workedSolution: workedSolutionSchema.optional(),
  })
  .refine((question) => question.correctOptionIndex < question.options.length, {
    message: "correctOptionIndex must be within options bounds",
    path: ["correctOptionIndex"],
  });

// Question ids are part of every student answer key (`${setId}:${questionId}`), so they must be
// unique within a set.
const questionsSchema = z
  .array(mcqQuestionSchema)
  .min(1)
  .superRefine((questions, ctx) => {
    const seen = new Set<string>();
    questions.forEach((question, index) => {
      if (seen.has(question.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate question id "${question.id}"`,
          path: [index, "id"],
        });
      }
      seen.add(question.id);
    });
  });

export const createQuestionSetSchema = z.object({
  categoryId: z.string().min(1),
  subcategoryId: z.string().min(1),
  title: z.string().min(1),
  stem: z.array(stemBlockSchema).min(1),
  questions: questionsSchema,
  isPublished: z.boolean().optional(),
});

/** Admin save. `expectedUpdatedAt` is the `updatedAt` the editor loaded (optimistic concurrency). */
export const updateQuestionSetSchema = z.object({
  title: z.string().min(1),
  stem: z.array(stemBlockSchema).min(1),
  questions: questionsSchema,
  isPublished: z.boolean().optional(),
  expectedUpdatedAt: z.string().min(1),
});

export const restoreRevisionSchema = z.object({
  expectedUpdatedAt: z.string().min(1),
});

export const publishQuestionSetSchema = z.object({
  isPublished: z.boolean(),
});
