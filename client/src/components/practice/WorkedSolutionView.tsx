import { Fragment, useState, type ReactNode } from "react";
import { BlockMath } from "react-katex";
import { ZoomIn } from "lucide-react";
import { ImageLightbox } from "@/components/practice/ImageLightbox";
import type { RichText, WorkedSolution } from "@shared/models/practice";
import { MathText } from "@/components/practice/MathText";
import { RichContent } from "@/components/practice/RichContent";

/**
 * Renders worked-solution text written in a light markup:
 *   blank line   -> new paragraph        "- item"   -> bullet list
 *   $$ ... $$    -> display equation     $ ... $    -> inline math
 *   **bold** / *italic*                  | a | b |  -> table (2nd row is the separator)
 *   ![alt](https://...)                  -> image (must be its own paragraph)
 * Single newlines inside a paragraph are kept as line breaks.
 */

const EMPHASIS_RE = /(\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|\*[^*\n]+\*)/g;
const DISPLAY_MATH_RE = /^\$\$([\s\S]+)\$\$$/;
const IMAGE_RE = /^!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)$/;

function Inline({ text }: { text: string }) {
  return (
    <>
      {text.split(EMPHASIS_RE).map((part, i) => {
        if (!part) return null;
        if (part.startsWith("***") && part.endsWith("***") && part.length > 6) {
          return (
            <strong key={i}>
              <em>
                <MathText text={part.slice(3, -3)} />
              </em>
            </strong>
          );
        }
        if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
          return (
            <strong key={i} className="font-semibold text-foreground">
              <MathText text={part.slice(2, -2)} />
            </strong>
          );
        }
        if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
          return (
            <em key={i}>
              <MathText text={part.slice(1, -1)} />
            </em>
          );
        }
        return <MathText key={i} text={part} />;
      })}
    </>
  );
}

function SolutionImage({ src, alt }: { src: string; alt: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group relative mx-auto block cursor-zoom-in"
        aria-label={`Enlarge image: ${alt}`}
      >
        <img
          src={src}
          alt={alt}
          loading="lazy"
          draggable={false}
          onContextMenu={(event) => event.preventDefault()}
          className="mx-auto max-h-[28rem] max-w-full rounded-md border border-border bg-white object-contain"
        />
        <span className="absolute top-2 right-2 rounded bg-background/80 p-1 opacity-0 transition-opacity group-hover:opacity-100">
          <ZoomIn className="h-4 w-4 text-muted-foreground" />
        </span>
      </button>
      <ImageLightbox open={open} onOpenChange={setOpen} src={src} alt={alt} />
    </>
  );
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split(/(?<!\\)\|/)
    .map((cell) => cell.replace(/\\\|/g, "|").trim());
}

function Table({ lines }: { lines: string[] }) {
  const [header, , ...rows] = lines.map(splitTableRow);
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr>
            {header.map((cell, i) => (
              <th key={i} className="border border-border bg-muted/60 px-3 py-1.5 text-left font-semibold">
                <Inline text={cell.replace(/^\*\*(.*)\*\*$/, "$1")} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={r}>
              {row.map((cell, c) => (
                <td key={c} className="border border-border px-3 py-1.5 align-top">
                  <Inline text={cell} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SolutionText({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/).filter((block) => block.trim());

  return (
    <div className="space-y-3 text-sm leading-relaxed text-foreground/90">
      {blocks.map((block, i): ReactNode => {
        const lines = block.split("\n");

        if (lines.length >= 2 && lines.every((line) => line.trim().startsWith("|"))) {
          return <Table key={i} lines={lines} />;
        }

        if (lines.every((line) => line.startsWith("- "))) {
          return (
            <ul key={i} className="list-disc space-y-1.5 pl-6 marker:text-muted-foreground">
              {lines.map((line, j) => (
                <li key={j} className="pl-1">
                  <Inline text={line.slice(2)} />
                </li>
              ))}
            </ul>
          );
        }

        const image = block.trim().match(IMAGE_RE);
        if (image) {
          return (
            <SolutionImage key={i} src={image[2]} alt={image[1]} />
          );
        }

        const display = block.trim().match(DISPLAY_MATH_RE);
        if (display) {
          return (
            <div key={i} className="overflow-x-auto overflow-y-hidden [&_.katex-display]:my-1">
              <BlockMath math={display[1].trim()} />
            </div>
          );
        }

        return (
          <p key={i} className="whitespace-pre-wrap">
            <Inline text={block} />
          </p>
        );
      })}
    </div>
  );
}

const HEADING_CLASS = "text-[0.95rem] font-semibold leading-snug text-foreground";

/** Solution body: legacy markup strings use the original renderer, rich documents the shared one. */
function SolutionBody({ body }: { body: RichText }) {
  if (typeof body === "string") return <SolutionText text={body} />;
  return (
    <div className="text-sm leading-relaxed text-foreground/90">
      <RichContent value={body} />
    </div>
  );
}

function Section({ heading, body }: { heading: RichText; body: RichText }) {
  return (
    <section className="space-y-2">
      {typeof heading === "string" ? (
        heading && (
          <h4 className={HEADING_CLASS}>
            <Inline text={heading} />
          </h4>
        )
      ) : (
        <div role="heading" aria-level={4} className={HEADING_CLASS}>
          <RichContent value={heading} />
        </div>
      )}
      <SolutionBody body={body} />
    </section>
  );
}

function AnswerCallout({ answer }: { answer: RichText }) {
  if (typeof answer !== "string") {
    return (
      <div className="space-y-2 rounded-md border border-primary/20 bg-primary/5 px-4 py-3">
        <p className="text-sm font-semibold text-foreground">Answer</p>
        <div className="text-sm text-foreground/90">
          <RichContent value={answer} />
        </div>
      </div>
    );
  }

  const [first, ...rest] = answer.split(/\n{2,}/);
  return (
    <div className="space-y-2 rounded-md border border-primary/20 bg-primary/5 px-4 py-3">
      <p className="text-sm font-semibold text-foreground">
        <Inline text={`Answer: ${first}`} />
      </p>
      {rest.length > 0 && <SolutionText text={rest.join("\n\n")} />}
    </div>
  );
}

function Eliminations({ items }: { items: NonNullable<WorkedSolution["eliminations"]> }) {
  // Plain-string reasons keep the original markup path; rich reasons need a list of their own.
  if (items.every((item) => typeof item.reason === "string")) {
    return (
      <Section
        heading="Eliminations"
        body={items.map((e) => `- **${e.option}** — ${e.reason as string}`).join("\n")}
      />
    );
  }

  return (
    <section className="space-y-2">
      <h4 className={HEADING_CLASS}>Eliminations</h4>
      <ul className="list-disc space-y-1.5 pl-6 text-sm leading-relaxed text-foreground/90 marker:text-muted-foreground">
        {items.map((item, i) => (
          <li key={i} className="qb-labelled pl-1">
            <strong className="font-semibold text-foreground">{item.option}</strong> —{" "}
            <RichContent value={item.reason} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function WorkedSolutionView({ solution }: { solution: WorkedSolution }) {
  const answerIndex = Math.min(solution.answerIndex ?? solution.steps.length, solution.steps.length);
  const answer = <AnswerCallout answer={solution.answer} />;
  const eliminations =
    solution.eliminations && solution.eliminations.length > 0 ? <Eliminations items={solution.eliminations} /> : null;
  const eliminationsIndex = Math.min(solution.eliminationsIndex ?? solution.steps.length, solution.steps.length);

  return (
    <div className="space-y-5">
      {solution.strategy && <Section heading="Strategy" body={solution.strategy} />}
      {solution.steps.map((step, i) => (
        <Fragment key={i}>
          {i === answerIndex && answer}
          {i === eliminationsIndex && eliminations}
          <Section heading={step.heading} body={step.body} />
        </Fragment>
      ))}
      {eliminationsIndex >= solution.steps.length && eliminations}
      {answerIndex >= solution.steps.length && answer}
    </div>
  );
}
