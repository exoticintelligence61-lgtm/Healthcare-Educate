import type { RichDoc, RichNode } from "@shared/models/practice";
import { richTextToPlain } from "@shared/richText";
import { createRichConverter } from "./htmlToRich";
import { IMAGE_SRC_PREFIX, type DocxContent } from "./readDocx";

/**
 * One numbered piece of the document: a line, a list item, a table or a picture. The AI refers to
 * units by number, and the question set is assembled from these original nodes.
 */
export type DocUnit = {
  id: number;
  node: RichNode;
  /** Units from the same Word list share a key, so they can be put back into one list. */
  list?: { key: number; type: "bulletList" | "orderedList" };
  heading: boolean;
};

/** A manual line break (Shift+Enter) starts a new unit: authors often put several things in one paragraph. */
function splitLines(node: RichNode): RichNode[] {
  if (node.type !== "paragraph" || !node.content?.some((c) => c.type === "hardBreak")) return [node];
  const lines: RichNode[][] = [[]];
  for (const child of node.content) {
    if (child.type === "hardBreak") lines.push([]);
    else lines[lines.length - 1].push(child);
  }
  return lines
    .filter((line) => line.some((c) => c.type !== "text" || c.text!.trim()))
    .map((content) => ({ ...node, content }));
}

export function buildUnits(content: DocxContent): DocUnit[] {
  const rich = createRichConverter(content.equations);
  const units: DocUnit[] = [];
  const add = (node: RichNode, extra: Partial<DocUnit> = {}) =>
    units.push({ id: units.length, node, heading: false, ...extra });

  content.blocks.forEach((el: any, key) => {
    const heading = /^h[1-6]$/.test(el.localName) || /^(title|subtitle)$/.test(el.getAttribute("class") ?? "");
    for (const node of rich.block(el)) {
      if (node.type === "bulletList" || node.type === "orderedList") {
        const list = { key, type: node.type as "bulletList" | "orderedList" };
        for (const item of node.content ?? []) {
          const [first, ...rest] = item.content ?? [];
          if (first) add(first, { list });
          for (const child of rest) add(child, { list });
        }
      } else {
        for (const line of splitLines(node)) add(line, { heading });
      }
    }
  });

  return units;
}

export const asDoc = (nodes: RichNode[]): RichDoc => ({ type: "doc", content: nodes });

export const plainOf = (node: RichNode): string => richTextToPlain(asDoc([node])).replace(/\s+/g, " ").trim();

/** Text of a node including equations, which `richTextToPlain` may leave out. */
function outlineText(node: RichNode): string {
  if (node.type === "text") return node.text ?? "";
  if (node.type === "mathInline" || node.type === "mathBlock") return `$${node.attrs?.latex}$`;
  if (node.type === "qbImage") return "[picture]";
  const separator = node.type === "tableRow" ? " | " : node.type === "table" ? " // " : "";
  return (node.content ?? []).map(outlineText).join(separator);
}

const isAllBold = (node: RichNode): boolean => {
  const texts = (node.content ?? []).filter((c) => c.type === "text" && c.text!.trim());
  return texts.length > 0 && texts.every((c) => c.marks?.some((m) => m.type === "bold"));
};

/** One line of the outline the model reads. */
export function describeUnit(unit: DocUnit): string {
  const { node } = unit;
  const tags = [
    unit.heading ? "heading" : "",
    unit.list ? "list item" : "",
    node.type === "table" ? "table" : "",
    node.type === "paragraph" && !unit.heading && isAllBold(node) ? "bold" : "",
  ].filter(Boolean);
  const text = outlineText(node).replace(/\s+/g, " ").trim();
  // Long units are shortened to save cost; the note stops the AI from thinking text is missing.
  const limit = node.type === "table" ? 3500 : 1200;
  const shown =
    text.length > limit
      ? `${text.slice(0, limit - 400)} [middle shortened here, the file has it all] ${text.slice(-300)}`
      : text;
  return `${tags.length ? `(${tags.join(", ")}) ` : ""}${shown}`;
}

export const imageIndexOf = (node: RichNode): number | null => {
  const src = node.type === "qbImage" ? String(node.attrs?.src ?? "") : "";
  return src.startsWith(IMAGE_SRC_PREFIX) ? Number(src.slice(IMAGE_SRC_PREFIX.length)) : null;
};
