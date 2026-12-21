import type { RichDoc, RichNode, RichText } from "./models/practice";

/**
 * Rich-text documents are stored as ProseMirror JSON. This file is the single definition of what a
 * stored document may contain. The server validates every save against it, and a client test
 * checks it matches the editor's schema, so nothing can be stored that the student view can't draw.
 */

export const RICH_NODE_TYPES = [
  "doc",
  "paragraph",
  "text",
  "hardBreak",
  "bulletList",
  "orderedList",
  "listItem",
  "mathInline",
  "mathBlock",
  "qbImage",
  "table",
  "tableRow",
  "tableCell",
  "tableHeader",
] as const;

export const RICH_MARK_TYPES = [
  "bold",
  "italic",
  "underline",
  "strike",
  "subscript",
  "superscript",
  "textStyle",
] as const;

export const TEXT_ALIGNS = ["left", "center", "right", "justify"] as const;
export const IMAGE_ALIGNS = ["left", "center", "right"] as const;
/** Extra space below a paragraph, in rem. Stored as strings so "1.5" round-trips exactly. */
export const SPACE_AFTER_VALUES = ["0", "0.5", "1", "1.5", "2"] as const;
export const MAX_INDENT = 8;
export const MIN_LINE_HEIGHT = 1;
export const MAX_LINE_HEIGHT = 3;
export const MIN_IMAGE_WIDTH = 5;

const MAX_DEPTH = 12;
const MAX_NODES = 5000;
const MAX_LATEX_LENGTH = 2000;

const NODE_TYPES = new Set<string>(RICH_NODE_TYPES);
const MARK_TYPES = new Set<string>(RICH_MARK_TYPES);

const FONT_SIZE_RE = /^\d{1,3}(\.\d{1,2})?(px|rem|em)$/;
const COLOR_RE = /^#[0-9a-fA-F]{3,8}$/;
const HTTP_URL_RE = /^https?:\/\/\S+$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function checkAttrs(type: string, attrs: Record<string, unknown>, isMark: boolean): string | null {
  const bad = (name: string) => `${type}.${name} has an invalid value`;

  if (!isMark) {
    if ("textAlign" in attrs && attrs.textAlign !== null) {
      if (!TEXT_ALIGNS.includes(attrs.textAlign as never)) return bad("textAlign");
    }
    if ("indent" in attrs && attrs.indent !== null) {
      const v = attrs.indent;
      if (!Number.isInteger(v) || (v as number) < 0 || (v as number) > MAX_INDENT) return bad("indent");
    }
    if ("lineHeight" in attrs && attrs.lineHeight !== null) {
      const n = Number(attrs.lineHeight);
      if (!Number.isFinite(n) || n < MIN_LINE_HEIGHT || n > MAX_LINE_HEIGHT) return bad("lineHeight");
    }
    if ("spaceAfter" in attrs && attrs.spaceAfter !== null) {
      if (!SPACE_AFTER_VALUES.includes(attrs.spaceAfter as never)) return bad("spaceAfter");
    }
  }

  if (type === "qbImage") {
    if (typeof attrs.src !== "string" || !HTTP_URL_RE.test(attrs.src)) return bad("src");
    if (attrs.width !== null && attrs.width !== undefined) {
      const w = attrs.width;
      if (typeof w !== "number" || w < MIN_IMAGE_WIDTH || w > 100) return bad("width");
    }
    if (attrs.align !== null && attrs.align !== undefined) {
      if (!IMAGE_ALIGNS.includes(attrs.align as never)) return bad("align");
    }
    if (attrs.alt !== null && attrs.alt !== undefined && typeof attrs.alt !== "string") return bad("alt");
  }

  if (type === "mathInline" || type === "mathBlock") {
    if (typeof attrs.latex !== "string" || attrs.latex.trim() === "" || attrs.latex.length > MAX_LATEX_LENGTH) {
      return bad("latex");
    }
  }

  if (type === "textStyle") {
    if (attrs.fontSize !== null && attrs.fontSize !== undefined) {
      if (typeof attrs.fontSize !== "string" || !FONT_SIZE_RE.test(attrs.fontSize)) return bad("fontSize");
    }
    if (attrs.color !== null && attrs.color !== undefined) {
      if (typeof attrs.color !== "string" || !COLOR_RE.test(attrs.color)) return bad("color");
    }
  }

  if (type === "orderedList" && attrs.start !== null && attrs.start !== undefined) {
    if (!Number.isInteger(attrs.start) || (attrs.start as number) < 1) return bad("start");
  }

  if (type === "table" && "borderless" in attrs && typeof attrs.borderless !== "boolean") {
    return bad("borderless");
  }

  if (type === "tableCell" || type === "tableHeader") {
    for (const name of ["colspan", "rowspan"] as const) {
      const v = attrs[name];
      if (v !== null && v !== undefined && (!Number.isInteger(v) || (v as number) < 1 || (v as number) > 50)) {
        return bad(name);
      }
    }
    const widths = attrs.colwidth;
    if (widths !== null && widths !== undefined) {
      if (!Array.isArray(widths) || !widths.every((w) => w === null || (typeof w === "number" && w > 0))) {
        return bad("colwidth");
      }
    }
  }

  return null;
}

/**
 * Returns an error message when `value` is not a document the editor and the student view can
 * both draw, or null when it is fine. Checks node and mark types, attribute values (style values
 * are restricted to safe patterns) and size limits.
 */
export function validateRichDoc(value: unknown): string | null {
  if (!isRecord(value) || value.type !== "doc") return "Rich text must be a document";

  let nodeCount = 0;

  const visit = (node: unknown, depth: number): string | null => {
    if (depth > MAX_DEPTH) return "Rich text is nested too deeply";
    if (!isRecord(node) || typeof node.type !== "string") return "Rich text contains an invalid node";
    if (++nodeCount > MAX_NODES) return "Rich text is too large";
    if (!NODE_TYPES.has(node.type)) return `Rich text contains an unsupported element "${node.type}"`;

    if (node.type === "text") {
      if (typeof node.text !== "string" || node.text === "") return "Rich text contains an empty text node";
      if (node.content !== undefined) return "Rich text contains an invalid text node";
    }

    if (node.attrs !== undefined) {
      if (!isRecord(node.attrs)) return `Rich text ${node.type} has invalid attributes`;
      const problem = checkAttrs(node.type, node.attrs, false);
      if (problem) return `Rich text ${problem}`;
    } else if (node.type === "qbImage" || node.type === "mathInline" || node.type === "mathBlock") {
      return `Rich text ${node.type} is missing its attributes`;
    }

    if (node.marks !== undefined) {
      if (!Array.isArray(node.marks)) return "Rich text contains invalid marks";
      for (const mark of node.marks) {
        if (!isRecord(mark) || typeof mark.type !== "string" || !MARK_TYPES.has(mark.type)) {
          return `Rich text contains an unsupported style "${isRecord(mark) ? String(mark.type) : "?"}"`;
        }
        if (mark.attrs !== undefined) {
          if (!isRecord(mark.attrs)) return `Rich text ${mark.type} has invalid attributes`;
          const problem = checkAttrs(mark.type, mark.attrs, true);
          if (problem) return `Rich text ${problem}`;
        }
      }
    }

    if (node.content !== undefined) {
      if (!Array.isArray(node.content)) return "Rich text contains invalid content";
      for (const child of node.content) {
        const problem = visit(child, depth + 1);
        if (problem) return problem;
      }
    }
    return null;
  };

  return visit(value, 0);
}

export function isRichDoc(value: unknown): value is RichDoc {
  return isRecord(value) && value.type === "doc";
}

/** Plain-text view of any authored text (list titles, report messages, "is it empty" checks). */
export function richTextToPlain(value: RichText | undefined | null): string {
  if (value === undefined || value === null) return "";
  if (typeof value === "string") return value;

  const parts: string[] = [];
  const walk = (node: RichNode) => {
    if (node.type === "text") parts.push(node.text ?? "");
    else if (node.type === "hardBreak") parts.push("\n");
    else if (node.type === "mathInline" || node.type === "mathBlock") {
      parts.push(`$${String(node.attrs?.latex ?? "")}$`);
    }
    node.content?.forEach(walk);
    if (node.type === "paragraph" || node.type === "listItem" || node.type === "tableRow") parts.push("\n");
  };
  walk(value);
  return parts.join("").trim();
}

/** True when nothing visible would be drawn (an image, equation or table counts as content). */
export function isRichTextEmpty(value: RichText | undefined | null): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === "string") return value.trim() === "";

  let hasObject = false;
  const walk = (node: RichNode) => {
    if (node.type === "qbImage" || node.type === "mathInline" || node.type === "mathBlock" || node.type === "table") {
      hasObject = true;
    }
    node.content?.forEach(walk);
  };
  walk(value);
  return !hasObject && richTextToPlain(value).trim() === "";
}
