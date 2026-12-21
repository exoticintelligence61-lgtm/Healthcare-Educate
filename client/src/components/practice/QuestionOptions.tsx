import type { KeyboardEvent, ReactNode } from "react";
import { CircleCheck, CircleX } from "lucide-react";
import type { PracticeMcqQuestion, RichText } from "@shared/models/practice";
import { RichContent, richWrapperTag } from "@/components/practice/RichContent";
import { StemBlockRenderer } from "@/components/practice/StemBlockRenderer";

/**
 * The one renderer for a question's answer options, shared by the answer view, the review view and
 * the admin editor ("edit" mode).
 *
 * Three layouts: plain text options (default), a table whose rows are the options
 * (`optionTable`), or options that carry their own tables / images (`optionBlocks`).
 * In every layout the selection radio sits next to the content it selects. In edit mode the
 * marker sets the correct answer, and the admin side supplies the actual text and block editors
 * through render props, so no editing code is loaded for students.
 */

/** Where a piece of option text sits, so the editor can write the change back to the right place. */
export type OptionTextContext =
  | { kind: "option"; optionIndex: number }
  | { kind: "cell"; optionIndex: number; cellIndex: number };

type QuestionOptionsProps = {
  question: PracticeMcqQuestion;
  optionLabels: string[];
} & (
  | {
      mode: "answer";
      selectedIndex?: number;
      onSelect: (optionIndex: number) => void;
    }
  | {
      mode: "review";
      selectedIndex?: number;
      correctIndex: number;
    }
  | {
      mode: "edit";
      correctIndex: number;
      onSelectCorrect: (optionIndex: number) => void;
      renderText: (value: RichText, context: OptionTextContext) => ReactNode;
      /** Editable content (images, tables) under an option in the card layout. */
      renderBlocks?: (optionIndex: number) => ReactNode;
      /** Per-option buttons (move, remove) drawn at the option's top-right corner. */
      renderControls?: (optionIndex: number) => ReactNode;
    }
);

/** Span for a plain-string option; a div for a rich document, which contains block elements. */
function OptionText({
  value,
  className,
  children,
}: {
  value: RichText;
  className?: string;
  children?: ReactNode;
}) {
  const Tag = richWrapperTag(value, "span");
  return <Tag className={className}>{children ?? <RichContent value={value} />}</Tag>;
}

export function hasRichOptions(question: PracticeMcqQuestion): boolean {
  return Boolean(question.optionTable) || Boolean(question.optionBlocks?.length);
}

function Marker({
  mode,
  isSelected,
  isCorrect,
  isWrong,
  onClick,
}: {
  mode: "answer" | "review" | "edit";
  isSelected: boolean;
  isCorrect: boolean;
  isWrong: boolean;
  onClick?: () => void;
}) {
  if (mode === "edit") {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={isCorrect}
        aria-label={isCorrect ? "Correct answer" : "Mark as the correct answer"}
        title={isCorrect ? "This is the correct answer" : "Click to make this the correct answer"}
        className="flex-shrink-0 rounded-full"
      >
        {isCorrect ? (
          <CircleCheck className="w-5 h-5 text-green-500" />
        ) : (
          <span className="block w-5 h-5 rounded-full border-2 border-muted-foreground/40 hover:border-green-500" />
        )}
      </button>
    );
  }

  if (mode === "review") {
    if (isCorrect) return <CircleCheck className="w-5 h-5 text-green-500 flex-shrink-0" />;
    if (isWrong) return <CircleX className="w-5 h-5 text-red-600 flex-shrink-0" />;
    return (
      <span className="block w-5 h-5 rounded-full border-2 border-muted-foreground/40 flex-shrink-0" />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`h-5 w-5 flex-shrink-0 aspect-square rounded-full border-2 flex items-center justify-center transition-colors ${
        isSelected ? "border-primary" : "border-muted-foreground/50"
      }`}
    >
      {isSelected && <span className="h-2.5 w-2.5 rounded-full bg-primary" />}
    </span>
  );
}

export function QuestionOptions(props: QuestionOptionsProps) {
  const { question, optionLabels, mode } = props;
  const selectedIndex = props.mode === "edit" ? undefined : props.selectedIndex;

  const stateFor = (optionIndex: number) => {
    const isSelected = props.mode !== "edit" && selectedIndex === optionIndex;
    const correctIndex = props.mode === "review" || props.mode === "edit" ? props.correctIndex : -1;
    const isCorrect = (mode === "review" || mode === "edit") && optionIndex === correctIndex;
    const isWrong = mode === "review" && isSelected && !isCorrect;
    return { isSelected, isCorrect, isWrong };
  };

  const select = (optionIndex: number) => {
    if (props.mode === "answer") props.onSelect(optionIndex);
  };
  const markCorrect = (optionIndex: number) => {
    if (props.mode === "edit") props.onSelectCorrect(optionIndex);
  };
  const edit = props.mode === "edit" ? props : null;

  const interactive = (optionIndex: number) =>
    mode === "answer"
      ? {
          role: "radio" as const,
          tabIndex: 0,
          "aria-checked": selectedIndex === optionIndex,
          onClick: () => select(optionIndex),
          onKeyDown: (event: KeyboardEvent) => {
            if (event.key === " " || event.key === "Enter") {
              event.preventDefault();
              select(optionIndex);
            }
          },
        }
      : {};

  const textTone = (isCorrect: boolean, isWrong: boolean) =>
    mode === "review" && isCorrect
      ? "text-green-600 font-medium"
      : mode === "review" && isWrong
        ? "text-red-600"
        : "text-foreground";

  if (!hasRichOptions(question)) {
    if (edit) {
      return (
        <div className="space-y-2">
          {question.options.map((option, optionIndex) => {
            const { isCorrect } = stateFor(optionIndex);
            return (
              <div
                key={`${question.id}-option-${optionIndex}`}
                className={`group relative w-full border rounded-lg px-3 py-2 transition-colors ${
                  isCorrect ? "border-green-500/60 bg-green-500/5" : "border-border/60"
                }`}
              >
                <div className="flex items-center gap-3">
                  <Marker mode="edit" isSelected={false} isCorrect={isCorrect} isWrong={false} onClick={() => markCorrect(optionIndex)} />
                  <div className="min-w-0 flex-1 text-sm">
                    {edit.renderText(option, { kind: "option", optionIndex })}
                  </div>
                </div>
                {edit.renderControls?.(optionIndex)}
              </div>
            );
          })}
        </div>
      );
    }

    if (mode === "answer") {
      return (
        <div className="space-y-2">
          {question.options.map((option, optionIndex) => {
            const { isSelected } = stateFor(optionIndex);

            return (
              <button
                key={`${question.id}-option-${optionIndex}`}
                onClick={() => select(optionIndex)}
                className={`w-full text-left border rounded-lg px-3 py-2 transition-colors ${
                  isSelected
                    ? "border-primary bg-primary/10"
                    : "border-border/60 hover:border-primary/40"
                }`}
              >
                <div className="flex items-center gap-3">
                  <Marker mode="answer" isSelected={isSelected} isCorrect={false} isWrong={false} />
                  <OptionText value={option} className="text-sm" />
                </div>
              </button>
            );
          })}
        </div>
      );
    }

    return (
      <div className="space-y-1.5">
        {question.options.map((option, optionIndex) => {
          const { isCorrect, isWrong } = stateFor(optionIndex);
          return (
            <div key={optionIndex} className="flex items-center gap-3 py-1">
              {isCorrect ? (
                <CircleCheck className="w-5 h-5 text-green-500 flex-shrink-0" />
              ) : isWrong ? (
                <CircleX className="w-5 h-5 text-red-600 flex-shrink-0" />
              ) : (
                <span className="w-5 h-5 rounded-full border-2 border-muted-foreground/40 flex-shrink-0" />
              )}
              <OptionText
                value={option}
                className={`qb-labelled text-sm ${
                  isCorrect
                    ? "text-green-600 font-medium"
                    : isWrong
                      ? "text-red-600"
                      : "text-foreground"
                }`}
              >
                {optionLabels[optionIndex]}. <RichContent value={option} />
              </OptionText>
            </div>
          );
        })}
      </div>
    );
  }

  if (question.optionTable) {
    const { columns, rows } = question.optionTable;

    return (
      <div
        role={mode === "answer" ? "radiogroup" : undefined}
        className="overflow-x-auto border border-border/60 rounded-lg"
      >
        <table className="w-full text-sm border-collapse">
          <thead className="bg-muted/40">
            <tr>
              {columns.map((column, columnIndex) => (
                <th
                  key={columnIndex}
                  className="text-left px-3 py-2 border-b border-border/60 font-semibold"
                >
                  <RichContent value={column} />
                </th>
              ))}
              {edit && <th className="w-16 border-b border-border/60" aria-label="Option controls" />}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => {
              const { isSelected, isCorrect, isWrong } = stateFor(rowIndex);
              return (
                <tr
                  key={rowIndex}
                  {...interactive(rowIndex)}
                  className={`${mode === "answer" ? "cursor-pointer" : ""} transition-colors ${
                    isSelected && mode === "answer"
                      ? "bg-primary/10"
                      : mode === "answer"
                        ? "hover:bg-muted/40"
                        : edit && isCorrect
                          ? "bg-green-500/5"
                          : ""
                  }`}
                >
                  {row.map((cell, cellIndex) => (
                    <td
                      key={cellIndex}
                      className={`px-3 py-2 border-b border-border/40 align-top ${textTone(isCorrect, isWrong)}`}
                    >
                      {cellIndex === 0 ? (
                        <span className="flex items-center gap-3">
                          <Marker
                            mode={mode}
                            isSelected={isSelected}
                            isCorrect={isCorrect}
                            isWrong={isWrong}
                            onClick={() => markCorrect(rowIndex)}
                          />
                          {edit ? (
                            <div className="min-w-0 flex-1">
                              {edit.renderText(cell, { kind: "cell", optionIndex: rowIndex, cellIndex })}
                            </div>
                          ) : (
                            <OptionText value={cell}>
                              <RichContent value={cell} />
                            </OptionText>
                          )}
                        </span>
                      ) : edit ? (
                        edit.renderText(cell, { kind: "cell", optionIndex: rowIndex, cellIndex })
                      ) : (
                        <RichContent value={cell} />
                      )}
                    </td>
                  ))}
                  {edit && (
                    <td className="relative w-16 border-b border-border/40 align-top">
                      {edit.renderControls?.(rowIndex)}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  const blocks = question.optionBlocks ?? [];
  const twoColumns = question.optionColumns === 2;

  return (
    <div
      role={mode === "answer" ? "radiogroup" : undefined}
      // Two columns only while the question is full width (below lg); in the side-by-side layout
      // the panel is narrow, so one per row keeps each graph large and legible.
      className={`grid gap-3 ${twoColumns ? "md:max-lg:grid-cols-2" : ""}`}
    >
      {question.options.map((option, optionIndex) => {
        const { isSelected, isCorrect, isWrong } = stateFor(optionIndex);
        return (
          <div
            key={`${question.id}-option-${optionIndex}`}
            {...interactive(optionIndex)}
            className={`border rounded-lg px-3 py-3 transition-colors ${
              mode === "answer" ? "cursor-pointer" : edit ? "group relative" : ""
            } ${
              isSelected && mode === "answer"
                ? "border-primary bg-primary/10"
                : isCorrect
                  ? edit
                    ? "border-green-500/60 bg-green-500/5"
                    : "border-green-500/60"
                  : isWrong
                    ? "border-red-600/60"
                    : "border-border/60 hover:border-primary/40"
            }`}
          >
            <div className="flex items-start gap-3">
              <span className="pt-0.5">
                <Marker
                  mode={mode}
                  isSelected={isSelected}
                  isCorrect={isCorrect}
                  isWrong={isWrong}
                  onClick={() => markCorrect(optionIndex)}
                />
              </span>
              <div className="min-w-0 flex-1 space-y-2">
                {edit ? (
                  <div className="block text-sm text-foreground">
                    {edit.renderText(option, { kind: "option", optionIndex })}
                  </div>
                ) : (
                  <OptionText value={option} className={`qb-labelled block text-sm ${textTone(isCorrect, isWrong)}`}>
                    {mode === "review" ? `${optionLabels[optionIndex]}. ` : ""}
                    <RichContent value={option} />
                  </OptionText>
                )}
                {edit
                  ? edit.renderBlocks?.(optionIndex)
                  : blocks[optionIndex] && blocks[optionIndex].length > 0 && (
                      <StemBlockRenderer blocks={blocks[optionIndex]} />
                    )}
              </div>
            </div>
            {edit?.renderControls?.(optionIndex)}
          </div>
        );
      })}
    </div>
  );
}
