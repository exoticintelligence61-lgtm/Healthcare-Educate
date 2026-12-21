import { lazy, Suspense } from "react";
import type { RichDoc, RichText } from "@shared/models/practice";
import { richTextToPlain } from "@shared/richText";
import { MathText } from "@/components/practice/MathText";

// The rich-text renderer pulls in the whole TipTap/ProseMirror schema. Loading it on demand keeps
// it out of the main bundle until a rich document is actually on screen (existing content is
// plain strings and never needs it).
const RichDocView = lazy(() =>
  import("@/components/practice/RichDocView").then((module) => ({ default: module.RichDocView })),
);

type RichContentProps = {
  value: RichText;
  className?: string;
};

/**
 * Single entry point for drawing authored text in the student view (and the editor's read-only
 * preview). Plain strings, which is all existing content, go through the original `$math$`
 * renderer, so their output is unchanged. Rich documents go through the shared TipTap renderer.
 *
 * Editing lives in `RichEditorField`, which is built from the same extensions.
 */
export function RichContent({ value, className }: RichContentProps) {
  if (typeof value === "string") {
    return <MathText text={value} className={className} />;
  }
  return (
    <Suspense
      fallback={<div className={`qb-rich whitespace-pre-line ${className ?? ""}`.trim()}>{richTextToPlain(value)}</div>}
    >
      <RichDocView doc={value as RichDoc} className={className} />
    </Suspense>
  );
}

/**
 * Wrapper tag for authored text. A rich document renders block elements (paragraphs, lists), which
 * can't live inside a <p> or <span>, so callers use `div` for documents and keep their original
 * tag for plain strings.
 */
export function richWrapperTag<T extends "p" | "span">(value: RichText, stringTag: T): T | "div" {
  return typeof value === "string" ? stringTag : "div";
}
