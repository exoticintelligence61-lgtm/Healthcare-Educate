import type { ImportLayout, ImportRole } from "@shared/importOutline";
import type {
  PracticeMcqQuestion,
  PracticeOptionTable,
  RichDoc,
  RichNode,
  StemBlock,
  WorkedSolution,
} from "@shared/models/practice";
import { asDoc, imageIndexOf, plainOf, type DocUnit } from "./buildUnits";

/** Builds a question set from the document's own units, arranged as the layout says. */

type Segment = ImportLayout["segments"][number] & { units: DocUnit[] };

const LETTERS = "ABCDEFGH";
const CAPTION_RE = /^(figure|fig\.|scheme|table|diagram|graph|panel)\s*[0-9A-Z]\b/i;

/** Word paragraphs are spaced apart; the editor's default is no gap, so ask for one. */
const spaced = (nodes: RichNode[]): RichDoc =>
  asDoc(
    nodes.map((node, i) =>
      node.type === "paragraph" && i < nodes.length - 1
        ? { ...node, attrs: { ...node.attrs, spaceAfter: "0.5" } }
        : node,
    ),
  );

/** Turns units back into nodes, regrouping neighbouring list items into their list. */
function nodesOf(units: DocUnit[]): RichNode[] {
  const out: RichNode[] = [];
  let openList: number | undefined;
  for (const unit of units) {
    if (unit.list) {
      if (openList !== unit.list.key) out.push({ type: unit.list.type, content: [] });
      out[out.length - 1].content!.push({ type: "listItem", content: [unit.node] });
      openList = unit.list.key;
    } else {
      out.push(unit.node);
      openList = undefined;
    }
  }
  return out;
}

const textLength = (node: RichNode): number => (node.type === "text" ? node.text!.length : 1);
/** A paragraph's text with one placeholder character per non-text node, so positions line up. */
const flatText = (node: RichNode): string =>
  (node.content ?? []).map((c) => (c.type === "text" ? c.text! : "￼")).join("");

function slice(node: RichNode, start: number, end: number): RichNode {
  const content: RichNode[] = [];
  let at = 0;
  for (const child of node.content ?? []) {
    const length = textLength(child);
    const from = Math.max(start - at, 0);
    const to = Math.min(end - at, length);
    if (to > from) content.push(child.type === "text" ? { ...child, text: child.text!.slice(from, to) } : child);
    at += length;
  }
  // Trim the ends, dropping text nodes that become empty.
  const trim = (index: number, pattern: RegExp) => {
    const child = content[index];
    if (child?.type !== "text") return;
    const text = child.text!.replace(pattern, "");
    if (text) content[index] = { ...child, text };
    else content.splice(index, 1);
  };
  trim(0, /^\s+/);
  trim(content.length - 1, /\s+$/);
  return { ...node, content };
}

const stripLabel = (node: RichNode, label: RegExp): RichNode => {
  if (node.type !== "paragraph") return node;
  const match = flatText(node).match(label);
  if (!match) return node;
  const rest = slice(node, match[0].length, Number.MAX_SAFE_INTEGER);
  return rest.content!.length ? rest : node;
};

const optionLabel = (letters: string) => {
  const one = `[${letters}]`;
  return new RegExp(
    `^[\\s•✗✘×✓]*(?:options?\\s+)?\\(?${one}\\)?(?:\\s*(?:,|&|and)\\s*${one})*(?:\\s*[.):\\-–—]+|\\s)\\s*`,
    "i",
  );
};
const ANSWER_LABEL = /^[\s✓✔]*(?:the\s+)?(?:correct\s+)?answer(?:\s+is)?\s*[:.\-–—]?\s*(?=\S)/i;
const QUESTION_LABEL = /^\s*(?:question\s*|q\s*)\d+\s*[.):\-–—]\s*/i;
const STRATEGY_LABEL = /^\s*strategy\s*[.:\-–—]\s*/i;

/** The node with every paragraph indent removed. */
function withoutIndent(node: RichNode): RichNode {
  if (node.type === "paragraph" && node.content?.[0]?.type === "text") {
    const [first, ...rest] = node.content;
    const text = first.text!.replace(/^\u00A0+/, "");
    node = { ...node, content: text ? [{ ...first, text }, ...rest] : rest };
  }
  const attrs = node.attrs && "indent" in node.attrs ? Object.fromEntries(Object.entries(node.attrs).filter(([k]) => k !== "indent")) : node.attrs;
  return {
    ...node,
    ...(attrs ? { attrs } : {}),
    ...(node.content ? { content: node.content.map(withoutIndent) } : {}),
  };
}

const withoutBold = (node: RichNode): RichNode => ({
  ...node,
  ...(node.marks ? { marks: node.marks.filter((mark) => mark.type !== "bold") } : {}),
  ...(node.content ? { content: node.content.map(withoutBold) } : {}),
});

/** Splits "A. first B. second" so each letter gets its own part of the line. */
function partForLetter(node: RichNode, letter: string, letters: string[]): RichNode {
  const text = flatText(node);
  const starts = letters
    .map((l) => ({ letter: l, at: text.search(new RegExp(`(?<=^|\\s)\\(?${l}[.):]`)) }))
    .filter((s) => s.at >= 0)
    .sort((a, b) => a.at - b.at);
  const index = starts.findIndex((s) => s.letter === letter);
  if (index < 0) return node;
  return slice(node, starts[index].at, starts[index + 1]?.at ?? text.length);
}

const isBoldLine = (unit: DocUnit): boolean => {
  const texts = (unit.node.content ?? []).filter((c) => c.type === "text" && c.text!.trim());
  return (
    unit.node.type === "paragraph" && !unit.heading && !unit.list &&
    texts.length > 0 && texts.every((c) => c.marks?.some((m) => m.type === "bold"))
  );
};

/** A solution part: a bold title (own line, or leading words) followed by its body. */
function toStep(units: DocUnit[]): { heading: RichDoc; body: RichDoc } {
  const [first, ...rest] = units;
  const content = first.node.type === "paragraph" ? first.node.content ?? [] : [];
  const boldCount = content.findIndex(
    (c) => !(c.type === "text" && (!c.text!.trim() || c.marks?.some((m) => m.type === "bold"))),
  );
  const lead = boldCount === -1 ? content.length : boldCount;
  const hasTitle = content.slice(0, lead).some((c) => c.text?.trim()) || (first.heading && content.length > 0);
  const paragraph = (nodes: RichNode[]): RichNode => ({ type: "paragraph", content: nodes });

  let heading: RichNode[] = [paragraph([{ type: "text", text: "Note" }])];
  let body = nodesOf(units);
  if (hasTitle) {
    const wholeLine = first.heading || lead === content.length;
    const title = wholeLine ? content : content.slice(0, lead);
    const remainder = wholeLine ? [] : content.slice(lead);
    heading = [withoutBold(paragraph(title))];
    body = [...(remainder.length ? [slice(paragraph(remainder), 0, Number.MAX_SAFE_INTEGER)] : []), ...nodesOf(rest)];
  }
  // The editor needs text in both the heading and the body of every step.
  return { heading: spaced(heading), body: spaced(body.length ? body : heading) };
}

function imageBlock(node: RichNode, caption?: string): StemBlock {
  return {
    type: "image",
    url: String(node.attrs!.src),
    alt: String(node.attrs!.alt ?? ""),
    ...(caption ? { caption } : {}),
  };
}

function stemBlocks(units: DocUnit[]): StemBlock[] {
  const blocks: StemBlock[] = [];
  let text: DocUnit[] = [];
  const flush = () => {
    if (text.length) blocks.push({ type: "text", value: spaced(nodesOf(text)) });
    text = [];
  };
  for (let i = 0; i < units.length; i++) {
    const unit = units[i];
    if (unit.node.type === "qbImage") {
      flush();
      const next = units[i + 1];
      const caption = next && CAPTION_RE.test(plainOf(next.node)) ? plainOf(next.node) : undefined;
      blocks.push(imageBlock(unit.node, caption));
      if (caption) i++;
    } else {
      text.push(unit);
    }
  }
  flush();
  return blocks;
}

function optionTable(node: RichNode, letters: string[]): PracticeOptionTable | null {
  const rows = node.type === "table" ? node.content ?? [] : [];
  if (rows.length !== letters.length + 1) return null;
  const [header, ...body] = rows;
  return {
    columns: (header.content ?? []).map((cell) => plainOf(cell)),
    rows: body.map((row) => (row.content ?? []).map((cell) => asDoc((cell.content ?? []).map(withoutBold)))),
  };
}

/** A table with no header row whose rows are "A | text", "B | text"...: each row is one text option. */
function headerlessOptionRows(node: RichNode, letters: string[]): RichDoc[] | null {
  const rows = node.type === "table" ? node.content ?? [] : [];
  if (!letters.length || rows.length !== letters.length) return null;
  const options: RichDoc[] = [];
  for (let i = 0; i < rows.length; i++) {
    const cells = rows[i].content ?? [];
    const label = new RegExp(`^\\(?${letters[i]}\\)?[.):]?$`, "i");
    if (cells.length !== 2 || !label.test(plainOf(cells[0]).trim())) return null;
    options.push(asDoc((cells[1].content ?? []).map(withoutBold)));
  }
  return options;
}

export type Assembled = {
  stem: StemBlock[];
  questions: PracticeMcqQuestion[];
  errors: string[];
  warnings: string[];
  /** Lines of the file that students will not see, for the admin to check. */
  leftOut: string[];
};

export function assembleSet(layout: ImportLayout, units: DocUnit[]): Assembled {
  const errors: string[] = [];
  const warnings: string[] = [...layout.concerns];
  const used = new Set<number>();

  // Word indents are kept for the passage, extra information and question text (poems, quotes).
  // Elsewhere (options, solutions) they only line up labels, so they are dropped.
  const keepsIndent = new Set<ImportRole>(["passage", "extra_info", "question"]);
  const plainUnits = units.map((unit) => ({ ...unit, node: withoutIndent(unit.node) }));

  const segments: Segment[] = layout.segments.map((segment) => ({
    ...segment,
    units: (keepsIndent.has(segment.role) ? units : plainUnits).slice(
      Math.max(segment.from, 0),
      Math.min(segment.to, units.length - 1) + 1,
    ),
  }));
  segments.sort((a, b) => a.from - b.from);

  const pick = (role: ImportRole, question?: number) =>
    segments.filter((s) => s.role === role && (question === undefined || s.question === question));
  // A unit counts as used only once it is really placed, so a label that can't be placed
  // (wrong question number, no option letter) still shows up under "not shown to students".
  const unitsOf = (list: Segment[]) =>
    list.flatMap((s) => {
      s.units.forEach((unit) => used.add(unit.id));
      return s.units;
    });

  // ---------------------------------------------------------------- stem and tabs
  const stem = stemBlocks(unitsOf(pick("passage")));
  if (!stem.length) errors.push("No shared passage was found.");

  const extraAt = Array.from(new Set(pick("extra_info").map((s) => s.question))).sort((a, b) => a - b);
  for (const number of extraAt) {
    stem.push({
      type: "tab",
      title: extraAt.length > 1 ? `Additional Info (Q${number})` : "Additional Information",
      revealAtQuestion: Math.max(number, 1),
    });
    stem.push(...stemBlocks(unitsOf(pick("extra_info", number))));
  }

  // ---------------------------------------------------------------- questions
  const numbers = Array.from(new Set(pick("question").map((s) => s.question))).sort((a, b) => a - b);
  if (!numbers.length) errors.push("No questions were found.");

  const questions = numbers.map((number, index): PracticeMcqQuestion => {
    const name = `Question ${index + 1}`;
    const lettersOf = (s: Segment) => s.letters.toUpperCase().split("").filter((c) => LETTERS.includes(c));
    const pictureOptions = pick("option_picture", number);
    // A picture that belongs to one option (its letter is given) becomes that option's content.
    // One picture showing several options at once stays with the question, and the options are
    // just their letters. Models label "a letter line followed by its picture" either way, so
    // both readings are accepted.
    const combinedPictures = pictureOptions.filter((s) => lettersOf(s).length >= 2);
    const ownPictures = pictureOptions.filter((s) => lettersOf(s).length === 1);
    const picturesPerOption = ownPictures.length > 0 && combinedPictures.length === 0;
    const promptPictures = picturesPerOption ? pictureOptions.filter((s) => lettersOf(s).length === 0) : pictureOptions;
    const prompt = unitsOf([...pick("question", number), ...promptPictures])
      .sort((a, b) => a.id - b.id)
      .filter((unit, i, all) => i === 0 || unit.id !== all[i - 1].id);
    if (prompt[0]) prompt[0] = { ...prompt[0], node: stripLabel(prompt[0].node, QUESTION_LABEL) };

    let options: RichDoc[] = [];
    let optionBlocks: StemBlock[][] | undefined;
    let table: PracticeOptionTable | null = null;
    const tableSegment = pick("option_table", number)[0];
    const typed = pick("option", number)
      .filter((s) => lettersOf(s).length > 0)
      .map((s) => ({ ...s, letter: lettersOf(s)[0] }))
      .sort((a, b) => LETTERS.indexOf(a.letter) - LETTERS.indexOf(b.letter));

    if (tableSegment) {
      unitsOf([tableSegment]);
      table = tableSegment.units[0] ? optionTable(tableSegment.units[0].node, lettersOf(tableSegment)) : null;
      if (table) options = lettersOf(tableSegment).map((letter) => asDoc([{ type: "paragraph", content: [{ type: "text", text: letter }] }]));
      else {
        const rows = tableSegment.units[0] ? headerlessOptionRows(tableSegment.units[0].node, lettersOf(tableSegment)) : null;
        if (rows) options = rows;
        else errors.push(`${name}: the options table could not be read.`);
      }
    } else if (typed.length || picturesPerOption) {
      unitsOf(typed);
      const textOf = (segment: (typeof typed)[number], skip?: Set<number>) => {
        const sameLine = typed.filter((other) => other.from === segment.from).map((other) => other.letter);
        let nodes = nodesOf(segment.units.filter((unit) => !skip?.has(unit.id)).map((unit) => ({ ...unit, list: undefined })));
        if (sameLine.length > 1 && nodes[0]) nodes = [partForLetter(nodes[0], segment.letter, sameLine)];
        if (nodes[0]) nodes = [stripLabel(nodes[0], optionLabel(segment.letter)), ...nodes.slice(1)];
        return nodes;
      };

      // Each option is its text (if any) and its own pictures. Pictures go in `optionBlocks`, the
      // card layout the editor uses for picture options, not into the text.
      let parts: { letter: string; text: RichNode[]; pictures: RichNode[] }[];
      if (!picturesPerOption) {
        parts = typed.map((segment) => {
          const nodes = textOf(segment);
          return {
            letter: segment.letter,
            text: nodes.filter((node) => node.type !== "qbImage"),
            pictures: nodes.filter((node) => node.type === "qbImage"),
          };
        });
      } else {
        const ownByLetter = ownPictures
          .map((s) => ({ ...s, letter: lettersOf(s)[0] }))
          .sort((a, b) => a.from - b.from);
        unitsOf(ownByLetter);
        const letters = Array.from(new Set([...typed, ...ownByLetter].map((s) => s.letter))).sort(
          (a, b) => LETTERS.indexOf(a) - LETTERS.indexOf(b),
        );
        parts = letters.map((letter) => {
          const pictureUnits = ownByLetter
            .filter((s) => s.letter === letter)
            .flatMap((s) => s.units)
            .filter((unit, i, all) => all.findIndex((other) => other.id === unit.id) === i);
          // A picture that also sits inside a text segment (letter line + picture) is drawn once.
          const skip = new Set(pictureUnits.map((unit) => unit.id));
          return {
            letter,
            text: typed.filter((s) => s.letter === letter).flatMap((segment) => textOf(segment, skip)),
            pictures: pictureUnits.map((unit) => unit.node),
          };
        });
      }

      options = parts.map(({ letter, text, pictures }) => {
        // A line that only repeats the letter says nothing more once pictures follow; the letter
        // itself stays as the option's text so the option is never empty.
        const letterOnly = new RegExp(`^\\s*\\(?${letter}\\)?[\\s.):\\-–—]*$`, "i");
        const onlyLetter = text.every((node) => node.type === "paragraph" && letterOnly.test(plainOf(node)));
        return asDoc(
          pictures.length && onlyLetter
            ? [{ type: "paragraph", content: [{ type: "text", text: letter }] }]
            : text,
        );
      });
      if (parts.some((part) => part.pictures.length)) {
        optionBlocks = parts.map((part) => part.pictures.map((node) => imageBlock(node)));
      }
    } else if (pictureOptions[0]) {
      options = lettersOf(pictureOptions[0]).map((letter) =>
        asDoc([{ type: "paragraph", content: [{ type: "text", text: letter }] }]),
      );
    }

    if (!prompt.length) errors.push(`${name}: no question text.`);
    if (options.length < 2) errors.push(`${name}: fewer than two options were found.`);

    // The correct answer: what the AI read, checked against the document's own answer line.
    const letter = layout.answers.find((a) => a.question === number)?.letter.toUpperCase();
    const correct = letter ? LETTERS.indexOf(letter) : -1;
    if (correct < 0 || correct >= options.length) {
      errors.push(`${name}: the correct answer was not found. State it in the file, e.g. "Answer: B".`);
    }

    const answerUnits = unitsOf(pick("answer", number));
    const stated = answerUnits[0]
      ? plainOf(stripLabel(answerUnits[0].node, ANSWER_LABEL)).match(/^([A-H])(?![A-Za-z])/)?.[1]
      : undefined;
    if (stated && letter && stated !== letter) {
      errors.push(`${name}: the answer line says ${stated} but ${letter} was read. Check the file.`);
    }

    const strategy = nodesOf(unitsOf(pick("strategy", number)));
    if (strategy[0]) strategy[0] = stripLabel(strategy[0], STRATEGY_LABEL);

    const stepSegments = pick("step", number).filter((s) => s.units.length);
    const steps = stepSegments.map((segment) => {
      const part = unitsOf([segment]);
      // If the AI left the part's bold title line out, take it back from just above the part.
      const above = plainUnits[part[0].id - 1];
      const titled = isBoldLine(part[0]) || part[0].heading;
      if (!titled && above && !used.has(above.id) && isBoldLine(above)) {
        used.add(above.id);
        return toStep([above, ...part]);
      }
      return toStep(part);
    });

    const eliminations: NonNullable<WorkedSolution["eliminations"]> = [];
    for (const segment of pick("elimination", number)) {
      const letters = lettersOf(segment);
      const nodes = nodesOf(segment.units.map((unit) => ({ ...unit, list: undefined })));
      if (!letters.length || !nodes[0]) continue;
      unitsOf([segment]);
      nodes[0] = withoutBold(stripLabel(nodes[0], optionLabel(letters.join(""))));
      eliminations.push({ option: letters.join(", "), reason: spaced(nodes) });
    }

    const answerNodes = nodesOf(answerUnits);
    if (answerNodes[0]) answerNodes[0] = withoutBold(stripLabel(answerNodes[0], ANSWER_LABEL));
    else if (correct >= 0) answerNodes.push({ type: "paragraph", content: [{ type: "text", text: LETTERS[correct] }] });

    const hasSolution = strategy.length || steps.length || eliminations.length;
    if (!hasSolution) warnings.push(`${name}: no worked solution.`);
    else if (!eliminations.length) {
      warnings.push(`${name}: no explanations of the wrong options were recognised. Check its solution in the preview.`);
    }

    const answerFrom = pick("answer", number)[0]?.from;
    const answerIndex = answerFrom === undefined ? steps.length : stepSegments.filter((s) => s.from < answerFrom).length;
    // Steps written after the eliminations (a "common trap" note, say) keep their place after them.
    const eliminationsFrom = Math.min(...pick("elimination", number).map((s) => s.from));
    const eliminationsIndex = eliminations.length
      ? stepSegments.filter((s) => s.from < eliminationsFrom).length
      : steps.length;

    return {
      id: `q${index + 1}`,
      prompt: spaced(nodesOf(prompt)),
      options,
      ...(table ? { optionTable: table } : {}),
      ...(optionBlocks ? { optionBlocks, optionColumns: 1 as const } : {}),
      correctOptionIndex: Math.max(correct, 0),
      ...(hasSolution
        ? {
            workedSolution: {
              ...(strategy.length ? { strategy: spaced(strategy) } : {}),
              steps,
              ...(eliminations.length ? { eliminations } : {}),
              answer: spaced(answerNodes),
              ...(answerIndex < steps.length ? { answerIndex } : {}),
              ...(eliminationsIndex < steps.length ? { eliminationsIndex } : {}),
            },
          }
        : {}),
    };
  });

  // Anything not placed is shown to the admin, so nothing disappears silently.
  const leftOut = units
    .filter((unit) => !used.has(unit.id))
    .map((unit) => (imageIndexOf(unit.node) !== null ? "[picture]" : plainOf(unit.node)))
    .filter(Boolean);

  return { stem, questions, errors, warnings, leftOut };
}
