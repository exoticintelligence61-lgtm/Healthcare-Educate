import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import type { PracticeMcqQuestion, RichText } from "@shared/models/practice";
import { richTextToPlain } from "@shared/richText";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { QuestionOptions, type OptionTextContext } from "@/components/practice/QuestionOptions";
import { RichEditorField } from "@/components/admin/rich/RichEditorField";
import { BlockEditor } from "@/components/admin/editor/BlockEditor";
import { cn } from "@/lib/utils";
import {
  MAX_OPTIONS,
  MIN_OPTIONS,
  OPTION_LABELS,
  addOption,
  getOptionLayout,
  moveOption,
  removeAt,
  removeOption,
  replaceAt,
  setOptionLayout,
  type OptionLayout,
} from "@/lib/admin/editorState";

type OptionsEditorProps = {
  question: PracticeMcqQuestion;
  /** Students who have already answered this question. They tie some edits down (see below). */
  answerCount: number;
  questionCount: number;
  /** `structural` edits (add / remove / move / layout / correct answer) are undoable from the bar. */
  onChange: (question: PracticeMcqQuestion, structural: boolean) => void;
};

const LAYOUTS: Array<{ value: OptionLayout; label: string; hint: string }> = [
  { value: "list", label: "List", hint: "One line of text per option" },
  { value: "table", label: "Table", hint: "Each option is a row of a table" },
  { value: "cards", label: "Cards", hint: "Each option has its own images or tables" },
];

function hasTableContent(question: PracticeMcqQuestion) {
  return (question.optionTable?.rows ?? []).some((row) => row.slice(1).some((cell) => richTextToPlain(cell).trim() !== ""));
}

function hasCardContent(question: PracticeMcqQuestion) {
  return (question.optionBlocks ?? []).some((blocks) => blocks.length > 0);
}

export function OptionsEditor({ question, answerCount, questionCount, onChange }: OptionsEditorProps) {
  const layout = getOptionLayout(question);
  const locked = answerCount > 0;
  const lockedReason = `${answerCount} student${answerCount === 1 ? " has" : "s have"} already answered this question`;

  const changeLayout = (next: OptionLayout) => {
    if (next === layout) return;
    const losesContent = (layout === "table" && hasTableContent(question)) || (layout === "cards" && hasCardContent(question));
    if (losesContent && !window.confirm("Switching layout removes this question's table / option content. Continue?")) return;
    onChange(setOptionLayout(question, next), true);
  };

  const writeText = (value: RichText, context: OptionTextContext): PracticeMcqQuestion => {
    if (context.kind === "option") {
      return { ...question, options: replaceAt(question.options, context.optionIndex, value) };
    }
    const table = question.optionTable!;
    const row = replaceAt(table.rows[context.optionIndex], context.cellIndex, value);
    return { ...question, optionTable: { ...table, rows: replaceAt(table.rows, context.optionIndex, row) } };
  };

  const controls = (optionIndex: number) => (
    <div
      className={cn(
        "items-center gap-0.5 rounded-md border border-border bg-card p-0.5 shadow-sm",
        layout === "table" ? "flex" : "absolute right-1.5 top-1.5 z-10 hidden group-hover:flex group-focus-within:flex",
      )}
    >
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="h-6 w-6 p-0"
        aria-label={`Move option ${OPTION_LABELS[optionIndex]} up`}
        title={locked ? lockedReason : "Move up"}
        disabled={locked || optionIndex === 0}
        onClick={() => onChange(moveOption(question, optionIndex, optionIndex - 1), true)}
      >
        <ArrowUp className="h-3 w-3" />
      </Button>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="h-6 w-6 p-0"
        aria-label={`Move option ${OPTION_LABELS[optionIndex]} down`}
        title={locked ? lockedReason : "Move down"}
        disabled={locked || optionIndex === question.options.length - 1}
        onClick={() => onChange(moveOption(question, optionIndex, optionIndex + 1), true)}
      >
        <ArrowDown className="h-3 w-3" />
      </Button>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="h-6 w-6 p-0 text-destructive hover:text-destructive"
        aria-label={`Delete option ${OPTION_LABELS[optionIndex]}`}
        title={locked ? lockedReason : question.options.length <= MIN_OPTIONS ? "A question needs at least two options" : "Delete option"}
        disabled={locked || question.options.length <= MIN_OPTIONS}
        onClick={() => onChange(removeOption(question, optionIndex), true)}
      >
        <Trash2 className="h-3 w-3" />
      </Button>
    </div>
  );

  const table = question.optionTable;

  return (
    <div className="space-y-3" data-testid="options-editor">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 rounded-md bg-muted p-0.5 text-xs" role="group" aria-label="Option layout">
          {LAYOUTS.map((item) => (
            <button
              key={item.value}
              type="button"
              title={item.hint}
              aria-pressed={layout === item.value}
              onClick={() => changeLayout(item.value)}
              className={cn(
                "rounded px-2.5 py-1 font-medium transition-colors",
                layout === item.value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
        {layout === "cards" && (
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={question.optionColumns === 2}
              onChange={(e) => onChange({ ...question, optionColumns: e.target.checked ? 2 : 1 }, false)}
            />
            Two columns on tablets
          </label>
        )}
      </div>

      <QuestionOptions
        mode="edit"
        question={question}
        optionLabels={OPTION_LABELS}
        correctIndex={question.correctOptionIndex}
        onSelectCorrect={(index) =>
          index === question.correctOptionIndex ? undefined : onChange({ ...question, correctOptionIndex: index }, true)
        }
        renderText={(value, context) => (
          <RichEditorField
            value={value}
            onChange={(doc) => onChange(writeText(doc, context), false)}
            ariaLabel={
              context.kind === "option"
                ? `Option ${OPTION_LABELS[context.optionIndex]}`
                : `Option ${OPTION_LABELS[context.optionIndex]}, column ${context.cellIndex + 1}`
            }
          />
        )}
        renderBlocks={(optionIndex) => (
          <BlockEditor
            blocks={question.optionBlocks?.[optionIndex] ?? []}
            questionCount={questionCount}
            kinds={["image", "table", "text"]}
            allowReveal={false}
            addLabel="Add image or table"
            onChange={(blocks, structural) =>
              onChange({ ...question, optionBlocks: replaceAt(question.optionBlocks ?? [], optionIndex, blocks) }, structural)
            }
          />
        )}
        renderControls={controls}
      />

      {table && (
        <div className="rounded-md border border-border bg-muted/30 p-3" data-testid="table-columns">
          <p className="mb-2 text-xs font-medium text-muted-foreground">Table columns</p>
          <div className="flex flex-wrap items-center gap-2">
            {table.columns.map((column, c) => (
              <div key={c} className="flex items-center gap-1">
                <Input
                  value={column}
                  aria-label={`Column ${c + 1} heading`}
                  className="h-8 w-36"
                  onChange={(e) => onChange({ ...question, optionTable: { ...table, columns: replaceAt(table.columns, c, e.target.value) } }, false)}
                />
                {c > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-8 w-8 p-0"
                    aria-label={`Delete column ${c + 1}`}
                    title="Delete column"
                    onClick={() =>
                      onChange(
                        { ...question, optionTable: { columns: removeAt(table.columns, c), rows: table.rows.map((row) => removeAt(row, c)) } },
                        true,
                      )
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            ))}
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                onChange(
                  { ...question, optionTable: { columns: [...table.columns, `Column ${table.columns.length + 1}`], rows: table.rows.map((row) => [...row, ""]) } },
                  true,
                )
              }
            >
              <Plus className="mr-1 h-3.5 w-3.5" /> Column
            </Button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="border-dashed"
          disabled={question.options.length >= MAX_OPTIONS}
          onClick={() => onChange(addOption(question), true)}
        >
          <Plus className="mr-1 h-4 w-4" /> Add option
        </Button>
        <span className="text-xs text-muted-foreground">Click the circle beside an option to make it the correct answer.</span>
      </div>

      {locked && (
        <p className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-foreground" role="note">
          {lockedReason}. You can still edit the wording and change the correct answer (their results are re-marked when
          you save), but options can't be removed or reordered.
        </p>
      )}
    </div>
  );
}
