import type { AnalyzeImportRequest, ImportLayout } from "@shared/importOutline";
import type { PracticeMcqQuestion, StemBlock } from "@shared/models/practice";
import { createQuestionSetSchema, issueMessage } from "@shared/schema";
import { assembleSet } from "./assembleSet";
import { buildUnits, describeUnit, imageIndexOf } from "./buildUnits";
import { IMAGE_SRC_PREFIX, readDocx, type DocxImage } from "./readDocx";

/**
 * Reads one question set from a Word document, whatever its layout: the document is split into
 * numbered units, the AI says which units are what, and the set is built from the originals.
 *
 * Problems that would lose or break content are `errors` (the set can't be created); things the
 * admin should look at are `warnings`.
 */

export type ImportedSet = {
  title: string;
  stem: StemBlock[];
  questions: PracticeMcqQuestion[];
  images: DocxImage[];
  warnings: string[];
  errors: string[];
  leftOut: string[];
};

export type AnalyzeLayout = (request: AnalyzeImportRequest, images: DocxImage[]) => Promise<ImportLayout>;

const SHOWABLE = /^image\/(png|jpe?g|gif|webp)$/;

export async function parseQuestionDoc(
  data: ArrayBuffer,
  fileName: string,
  analyze: AnalyzeLayout,
): Promise<ImportedSet> {
  const content = await readDocx(data);
  const units = buildUnits(content);
  if (!units.length) throw new Error("This file has no text.");

  // Picture units carry their picture index; `analyze` swaps it for a small copy of the picture.
  const request: AnalyzeImportRequest = {
    fileName,
    units: units.map((unit) => {
      const index = imageIndexOf(unit.node);
      const image = index === null ? undefined : content.images[index];
      return {
        id: unit.id,
        text: describeUnit(unit),
        ...(image && SHOWABLE.test(image.contentType)
          ? { image: `data:${image.contentType};base64,${image.base64}` }
          : {}),
      };
    }),
  };

  let layout = await analyze(request, content.images);
  if (!layout.isQuestionSet) {
    throw new Error("No multiple-choice questions were found in this file.");
  }
  let assembled = assembleSet(layout, units);

  // The model's labelling can vary between reads. If the first one left problems, read once more
  // with those problems pointed out, and keep whichever reading is better.
  if (assembled.errors.length) {
    try {
      const second = await analyze({ ...request, problems: assembled.errors.slice(0, 20) }, content.images);
      if (second.isQuestionSet) {
        const retried = assembleSet(second, units);
        if (retried.errors.length < assembled.errors.length) {
          layout = second;
          assembled = retried;
        }
      }
    } catch {
      // keep the first reading and its errors
    }
  }
  const warnings = [...content.warnings, ...assembled.warnings];
  const errors = [...assembled.errors];

  // Keep (and later upload) only the pictures students will actually see.
  const images: DocxImage[] = [];
  const renumbered = new Map<string, string>();
  const renumber = <T,>(value: T): T => {
    if (typeof value === "string") {
      if (!value.startsWith(IMAGE_SRC_PREFIX)) return value;
      let next = renumbered.get(value);
      if (!next) {
        next = `${IMAGE_SRC_PREFIX}${images.length}`;
        renumbered.set(value, next);
        images.push(content.images[Number(value.slice(IMAGE_SRC_PREFIX.length))]);
      }
      return next as T;
    }
    if (Array.isArray(value)) return value.map(renumber) as T;
    if (value && typeof value === "object") {
      return Object.fromEntries(Object.entries(value).map(([key, v]) => [key, renumber(v)])) as T;
    }
    return value;
  };

  const set: ImportedSet = {
    title: layout.title.trim() || fileName.replace(/\.docx$/i, ""),
    stem: renumber(assembled.stem),
    questions: renumber(assembled.questions),
    images,
    warnings,
    errors,
    leftOut: assembled.leftOut,
  };

  images.forEach((image, i) => {
    if (!SHOWABLE.test(image.contentType)) {
      errors.push(`Picture ${i + 1} is a format browsers can't show (${image.contentType}). Insert it into Word as PNG or JPEG.`);
    }
  });

  // Same rules the server applies on save, so "Create" can't fail on content afterwards.
  if (!errors.length) {
    const check = createQuestionSetSchema.safeParse({
      categoryId: "check",
      subcategoryId: "check",
      ...withImageUrls(set, images.map((_, i) => `https://example.invalid/${i}`)),
    });
    if (!check.success) {
      for (const issue of check.error.issues.slice(0, 5)) errors.push(`${issue.path.join(" › ")}: ${issueMessage(issue)}`);
    }
  }

  return set;
}

/** The set's content with each picture placeholder replaced by `urls[n]`. */
export function withImageUrls(set: ImportedSet, urls: string[]) {
  const replace = <T,>(value: T): T => {
    if (typeof value === "string") {
      return (value.startsWith(IMAGE_SRC_PREFIX) ? urls[Number(value.slice(IMAGE_SRC_PREFIX.length))] : value) as T;
    }
    if (Array.isArray(value)) return value.map(replace) as T;
    if (value && typeof value === "object") {
      return Object.fromEntries(Object.entries(value).map(([key, v]) => [key, replace(v)])) as T;
    }
    return value;
  };
  return { title: set.title, stem: replace(set.stem), questions: replace(set.questions) };
}
