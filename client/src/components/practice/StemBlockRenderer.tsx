import type { StemBlock, StemImageBlock } from "@shared/models/practice";
import { BlockMath, InlineMath } from "react-katex";
import { RichContent, richWrapperTag } from "./RichContent";
import { useState } from "react";
import { ImageLightbox } from "./ImageLightbox";
import { ZoomIn } from "lucide-react";
import { ImageResizeHandles } from "./ImageResizeHandles";
import { useImageResize } from "@/lib/rich/useImageResize";

type StemBlockRendererProps = {
  blocks: StemBlock[];
  compact?: boolean;
  /** Render text blocks in the same bold style as a question prompt (used inside the question card). */
  emphasizeText?: boolean;
};

const COMMON_LATEX_COMMANDS = [
  "frac",
  "sqrt",
  "cdot",
  "times",
  "leq",
  "geq",
  "neq",
  "approx",
  "pm",
  "mp",
  "left",
  "right",
  "sum",
  "int",
  "lim",
  "sin",
  "cos",
  "tan",
  "log",
  "ln",
  "alpha",
  "beta",
  "gamma",
  "delta",
  "theta",
  "lambda",
  "mu",
  "pi",
  "sigma",
  "omega",
  "text",
  "mathrm",
  "operatorname",
].join("|");

function normalizeMathExpression(value: string): string {
  let normalized = value.trim();

  normalized = normalized.replace(/^\$\$?\s*/, "").replace(/\s*\$\$?$/, "");

  // Convert over-escaped commands from persisted JSON strings (e.g. \\frac -> \frac).
  normalized = normalized.replace(/\\\\([a-zA-Z]+)/g, "\\$1");

  // Repair common LaTeX commands when the leading slash is missing (e.g. frac -> \frac).
  normalized = normalized.replace(
    new RegExp(
      `(^|[^\\\\a-zA-Z])(${COMMON_LATEX_COMMANDS})(?=[^a-zA-Z]|$)`,
      "g",
    ),
    "$1\\$2",
  );

  return normalized;
}

function optimizeCloudinaryImageUrl(url: string): string {
  return url;
}

type ImageBlockProps = {
  block: StemImageBlock;
  compact: boolean;
  /** Editor mode: no lightbox; resize handles while selected. */
  editable?: boolean;
  selected?: boolean;
  onResize?: (widthPercent: number) => void;
};

export function ImageBlock({ block, compact, editable = false, selected = false, onResize }: ImageBlockProps) {
  const [open, setOpen] = useState(false);
  const { boxRef, startResize, handleSides } = useImageResize(block.align ?? "center", onResize);
  const optimizedUrl = optimizeCloudinaryImageUrl(block.url);
  // Authored layout: an explicit width and/or alignment replaces the default max-height sizing.
  const hasAuthoredLayout = block.width !== undefined || block.align !== undefined;
  const align = block.align ?? "center";
  const figureStyle = hasAuthoredLayout
    ? {
        width: `${block.width ?? 100}%`,
        marginLeft: align === "left" ? 0 : "auto",
        marginRight: align === "right" ? 0 : "auto",
      }
    : undefined;
  return (
    <>
      <figure
        ref={boxRef as React.RefObject<HTMLElement>}
        className={[
          "rounded-lg border border-border/60 bg-muted/20 p-3",
          editable ? "" : "cursor-zoom-in",
          "group relative",
          selected ? "ring-2 ring-primary ring-offset-2" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        style={figureStyle}
        onClick={editable ? undefined : () => setOpen(true)}
        onContextMenu={(event) => event.preventDefault()}
      >
        <img
          src={optimizedUrl}
          alt={block.alt || "Stem figure"}
          className={`w-full ${
            hasAuthoredLayout ? "h-auto" : compact ? "max-h-[180px]" : "max-h-[300px]"
          } object-contain rounded-md mx-auto`}
          loading="lazy"
          draggable={false}
          onContextMenu={(event) => event.preventDefault()}
        />
        {!editable && (
          <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-background/80 rounded p-1">
            <ZoomIn className="w-4 h-4 text-muted-foreground" />
          </div>
        )}
        {editable && selected && <ImageResizeHandles sides={handleSides} onStart={startResize} />}
        {block.caption && (
          <figcaption className="text-xs text-muted-foreground mt-2">
            <RichContent value={block.caption} />
          </figcaption>
        )}
      </figure>

      <ImageLightbox
        open={open}
        onOpenChange={setOpen}
        src={optimizedUrl}
        alt={block.alt || "Stem figure"}
        caption={block.caption}
      />
    </>
  );
}

export function StemBlockRenderer({
  blocks,
  compact = false,
  emphasizeText = false,
}: StemBlockRendererProps) {
  return (
    <div className="space-y-4">
      {blocks.map((block, index) => {
        const key = `${block.type}-${index}`;

        if (block.type === "text") {
          const Tag = richWrapperTag(block.value, "p");

          if (block.variant === "additional-info") {
            return (
              <div
                key={key}
                className="rounded-lg border border-primary/30 bg-primary/5 px-4 py-3"
              >
                <Tag className="text-base font-semibold leading-7 text-foreground whitespace-pre-line">
                  <RichContent value={block.value} />
                </Tag>
              </div>
            );
          }

          return (
            <Tag
              key={key}
              className={
                emphasizeText
                  ? "text-base font-medium leading-6 text-foreground/95 whitespace-pre-line"
                  : "text-sm leading-7 text-foreground/90 whitespace-pre-line"
              }
            >
              <RichContent value={block.value} />
            </Tag>
          );
        }

        if (block.type === "equation") {
          const normalizedMath = normalizeMathExpression(block.value);

          return (
            <div key={key} className="overflow-x-auto py-1">
              {block.mode === "inline" ? (
                <InlineMath math={normalizedMath} />
              ) : (
                <BlockMath math={normalizedMath} />
              )}
            </div>
          );
        }

        if (block.type === "image") {
          return <ImageBlock key={key} block={block} compact={compact} />;
        }

        if (block.type === "table") {
          return (
            <div
              key={key}
              className="overflow-auto border border-border/60 rounded-lg"
            >
              <table className="w-full text-sm border-collapse">
                <thead className="bg-muted/40">
                  <tr>
                    {block.columns.map((column, columnIndex) => (
                      <th
                        key={`${key}-col-${columnIndex}`}
                        className="text-left px-3 py-2 border-b border-border/60 font-semibold"
                      >
                        {column}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.rows.map((row, rowIndex) => (
                    <tr key={`${key}-row-${rowIndex}`}>
                      {row.map((cell, cellIndex) => (
                        <td
                          key={`${key}-cell-${rowIndex}-${cellIndex}`}
                          className="px-3 py-2 border-b border-border/40"
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              {block.caption && (
                <p className="text-xs text-muted-foreground px-3 py-2">
                  {block.caption}
                </p>
              )}
            </div>
          );
        }

        if (block.type === "code") {
          return (
            <pre
              key={key}
              className="rounded-lg border border-border/60 bg-black text-white text-xs p-3 overflow-auto"
            >
              <code>{block.value}</code>
            </pre>
          );
        }

        if (block.type === "video") {
          return (
            <div
              key={key}
              className="rounded-lg border border-border/60 bg-muted/20 p-3"
            >
              <a
                href={block.url}
                target="_blank"
                rel="noreferrer"
                className="text-sm text-primary underline underline-offset-2"
              >
                {block.title || "Open video"}
              </a>
            </div>
          );
        }

        return null;
      })}
    </div>
  );
}
