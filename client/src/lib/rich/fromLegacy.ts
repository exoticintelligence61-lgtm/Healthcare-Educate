import type { RichDoc, RichMark, RichNode } from "@shared/models/practice";
import { normalizeMath } from "@/components/practice/MathText";

/**
 * Converts today's authored strings into a rich-text document, so existing content can be opened
 * in the editor. Two formats exist:
 *
 *  - "plain" (stem text, prompts, options, explanations): text with `$math$` in it. `*` is a literal
 *    asterisk here, so no markdown is applied.
 *  - "markdown" (worked solutions): additionally supports `**bold**` / `*italic*`, `- ` bullets,
 *    `| a | b |` tables, a lone `![alt](url)` image and a lone `$$...$$` display equation. This is
 *    exactly the markup `WorkedSolutionView` understands.
 *
 * Blank lines become paragraphs; single newlines become line breaks.
 */

export type LegacyFormat = "plain" | "markdown";

const MATH_SEGMENT_RE = /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g;
const EMPHASIS_RE = /(\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|\*[^*\n]+\*)/g;
const DISPLAY_MATH_RE = /^\$\$([\s\S]+)\$\$$/;
const IMAGE_RE = /^!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)$/;

const bold: RichMark = { type: "bold" };
const italic: RichMark = { type: "italic" };

const textNode = (text: string, marks: RichMark[]): RichNode =>
  marks.length > 0 ? { type: "text", text, marks } : { type: "text", text };

const paragraph = (content: RichNode[]): RichNode =>
  content.length > 0 ? { type: "paragraph", content } : { type: "paragraph" };

/** Text with `$math$` -> text nodes plus inline equations. `$$x$$` is returned as a display node. */
function mathAware(text: string, marks: RichMark[]): RichNode[] {
  const out: RichNode[] = [];
  for (const part of text.split(MATH_SEGMENT_RE)) {
    if (!part) continue;
    if (part.startsWith("$$") && part.endsWith("$$") && part.length > 4) {
      out.push({ type: "mathBlock", attrs: { latex: normalizeMath(part) } });
    } else if (part.startsWith("$") && part.endsWith("$") && part.length > 2) {
      out.push({ type: "mathInline", attrs: { latex: normalizeMath(part) } });
    } else {
      out.push(textNode(part, marks));
    }
  }
  return out;
}

function withEmphasis(text: string): RichNode[] {
  const out: RichNode[] = [];
  for (const part of text.split(EMPHASIS_RE)) {
    if (!part) continue;
    if (part.startsWith("***") && part.endsWith("***") && part.length > 6) {
      out.push(...mathAware(part.slice(3, -3), [bold, italic]));
    } else if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      out.push(...mathAware(part.slice(2, -2), [bold]));
    } else if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      out.push(...mathAware(part.slice(1, -1), [italic]));
    } else {
      out.push(...mathAware(part, []));
    }
  }
  return out;
}

/** One block of text (may contain single newlines) -> block nodes. */
function inlineToBlocks(text: string, format: LegacyFormat): RichNode[] {
  const lines = text.split("\n");
  const blocks: RichNode[] = [];
  let current: RichNode[] = [];

  const flush = () => {
    if (current.length > 0) blocks.push(paragraph(current));
    current = [];
  };

  lines.forEach((line, index) => {
    if (index > 0 && current.length > 0) current.push({ type: "hardBreak" });
    const nodes = format === "markdown" ? withEmphasis(line) : mathAware(line, []);
    for (const node of nodes) {
      if (node.type === "mathBlock") {
        // A display equation can't sit inside a paragraph: close it and emit the equation.
        if (current[current.length - 1]?.type === "hardBreak") current.pop();
        flush();
        blocks.push(node);
      } else {
        current.push(node);
      }
    }
  });
  if (current[current.length - 1]?.type === "hardBreak") current.pop();
  flush();
  return blocks;
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split(/(?<!\\)\|/)
    .map((cell) => cell.replace(/\\\|/g, "|").trim());
}

function tableNode(lines: string[]): RichNode {
  const [header, , ...rows] = lines.map(splitTableRow);
  const cell = (type: "tableHeader" | "tableCell", text: string): RichNode => {
    const blocks = inlineToBlocks(type === "tableHeader" ? text.replace(/^\*\*(.*)\*\*$/, "$1") : text, "markdown");
    return { type, content: blocks.length > 0 ? blocks : [{ type: "paragraph" }] };
  };
  return {
    type: "table",
    content: [
      { type: "tableRow", content: header.map((text) => cell("tableHeader", text)) },
      ...rows.map((row) => ({ type: "tableRow", content: row.map((text) => cell("tableCell", text)) })),
    ],
  };
}

export function fromLegacy(text: string, format: LegacyFormat = "plain"): RichDoc {
  const content: RichNode[] = [];

  const blocks = text.split(/\n{2,}/).filter((block) => block.trim());
  for (const block of blocks) {
    const lines = block.split("\n");

    if (format === "markdown") {
      if (lines.length >= 2 && lines.every((line) => line.trim().startsWith("|"))) {
        content.push(tableNode(lines));
        continue;
      }
      if (lines.every((line) => line.startsWith("- "))) {
        content.push({
          type: "bulletList",
          content: lines.map((line) => ({
            type: "listItem",
            content: [paragraph(withEmphasis(line.slice(2)))],
          })),
        });
        continue;
      }
      const image = block.trim().match(IMAGE_RE);
      if (image) {
        content.push({ type: "qbImage", attrs: { src: image[2], alt: image[1], width: null, align: "center" } });
        continue;
      }
      const display = block.trim().match(DISPLAY_MATH_RE);
      if (display) {
        content.push({ type: "mathBlock", attrs: { latex: normalizeMath(display[1]) } });
        continue;
      }
    }

    content.push(...inlineToBlocks(block, format));
  }

  return { type: "doc", content: content.length > 0 ? content : [{ type: "paragraph" }] };
}
