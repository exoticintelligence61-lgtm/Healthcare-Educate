import { z } from "zod";

/**
 * The contract between the Word importer (browser) and the layout reader (server).
 *
 * The browser splits a document into numbered units. The model never rewrites any of them: it only
 * says which unit numbers play which role, and the browser builds the question set from the
 * original content.
 */

export const IMPORT_ROLES = [
  "passage",
  "extra_info",
  "question",
  "option",
  "option_table",
  "option_picture",
  "strategy",
  "step",
  "answer",
  "elimination",
  "skip",
] as const;

export type ImportRole = (typeof IMPORT_ROLES)[number];

export const analyzeImportSchema = z.object({
  fileName: z.string().max(300),
  units: z
    .array(
      z.object({
        id: z.number().int().nonnegative(),
        text: z.string().max(4000),
        /** Small copy of a picture unit, so the model can see what is in it. */
        image: z
          .string()
          .regex(/^data:image\/(png|jpeg|webp|gif);base64,/)
          .optional(),
      }),
    )
    .min(1)
    .max(1500),
  /** Problems found in an earlier reading of the same file, so the model can correct itself. */
  problems: z.array(z.string().max(300)).max(20).optional(),
});

export type AnalyzeImportRequest = z.infer<typeof analyzeImportSchema>;

export const importLayoutSchema = z.object({
  isQuestionSet: z.boolean(),
  title: z.string(),
  segments: z.array(
    z.object({
      role: z.enum(IMPORT_ROLES),
      from: z.number().int(),
      to: z.number().int(),
      /** Question number the segment belongs to, 0 when it belongs to none. */
      question: z.number().int(),
      /** Option letters concerned, e.g. "B" or "CD"; empty when not relevant. */
      letters: z.string(),
    }),
  ),
  answers: z.array(z.object({ question: z.number().int(), letter: z.string() })),
  concerns: z.array(z.string()),
});

export type ImportLayout = z.infer<typeof importLayoutSchema>;
