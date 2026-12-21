import { Fragment } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import type { PracticeMcqQuestion, WorkedSolution } from "@shared/models/practice";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RichEditorField } from "@/components/admin/rich/RichEditorField";
import { cn } from "@/lib/utils";
import {
  OPTION_LABELS,
  addElimination,
  addSolutionStep,
  blankWorkedSolution,
  moveSolutionStep,
  removeElimination,
  removeSolutionStep,
  replaceAt,
  setAnswerPosition,
  setEliminationsPosition,
  setExplanation,
} from "@/lib/admin/editorState";

// Same classes WorkedSolutionView uses, so the text looks identical to what students read.
const HEADING_CLASS = "text-[0.95rem] font-semibold leading-snug text-foreground";
const BODY_CLASS = "text-sm leading-relaxed text-foreground/90";

type Props = {
  question: PracticeMcqQuestion;
  onChange: (question: PracticeMcqQuestion, structural: boolean) => void;
};

function Hover({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute -top-3 right-0 z-10 hidden items-center gap-0.5 rounded-md border border-border bg-card p-0.5 shadow-sm group-hover:flex group-focus-within:flex">
      {children}
    </div>
  );
}

function IconButton({
  label,
  onClick,
  disabled,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      className={cn("h-7 w-7 p-0", danger && "text-destructive hover:text-destructive")}
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

/**
 * Edits a question's worked solution (or, when it has none, its plain explanation). Laid out like
 * the solution card on the student's review page: strategy, steps, eliminations and the answer box
 * in the spot students see it. Old solutions are written in a light markup; they open here as
 * formatted text and turn into rich documents once edited.
 */
export function WorkedSolutionEditor({ question, onChange }: Props) {
  const solution = question.workedSolution;
  const update = (next: WorkedSolution | undefined, structural: boolean) => {
    if (next) onChange({ ...question, workedSolution: next }, structural);
    else {
      const { workedSolution: _drop, ...rest } = question;
      onChange(rest, structural);
    }
  };

  if (!solution) {
    return (
      <div className="space-y-3 rounded-lg border border-border bg-card p-5" data-testid="solution-editor">
        <h3 className="text-base font-semibold text-foreground">Worked solution</h3>
        <p className="text-sm text-muted-foreground">
          This question has no worked solution. Students see the explanation below (if any) after answering.
        </p>
        <Button type="button" size="sm" variant="outline" onClick={() => update(blankWorkedSolution(), true)}>
          <Plus className="mr-1 h-4 w-4" /> Add worked solution
        </Button>
        <div className="space-y-1.5 border-t border-border/60 pt-3">
          <p className="text-xs font-medium text-muted-foreground">Explanation (optional)</p>
          <RichEditorField
            value={question.explanation ?? ""}
            onChange={(doc) => onChange(setExplanation(question, doc), false)}
            className="text-sm text-foreground/85 leading-relaxed"
            ariaLabel="Explanation"
          />
        </div>
      </div>
    );
  }

  const set = (patch: Partial<WorkedSolution>, structural = false) => update({ ...solution, ...patch }, structural);
  const answerAt = Math.min(solution.answerIndex ?? solution.steps.length, solution.steps.length);

  const answer = (
    <div className="space-y-2 rounded-md border border-primary/20 bg-primary/5 px-4 py-3" data-testid="solution-answer">
      <p className="text-sm font-semibold text-foreground">Answer</p>
      <RichEditorField
        value={solution.answer}
        onChange={(doc) => set({ answer: doc })}
        legacyFormat="markdown"
        className="text-sm text-foreground/90"
        ariaLabel="Solution answer"
      />
    </div>
  );

  const hasEliminations = !!solution.eliminations && solution.eliminations.length > 0;
  const eliminationsAt = Math.min(solution.eliminationsIndex ?? solution.steps.length, solution.steps.length);
  const eliminationsSection = (
    <section className="space-y-2" data-testid="solution-eliminations">
      <h4 className={HEADING_CLASS}>Eliminations</h4>
      <ul className="list-disc space-y-1.5 pl-6 text-sm leading-relaxed text-foreground/90 marker:text-muted-foreground">
        {(solution.eliminations ?? []).map((elimination, i) => (
          <li key={i} className="group relative pl-1">
            <div className="flex items-start gap-2">
              <Select
                value={elimination.option}
                onValueChange={(option) => set({ eliminations: replaceAt(solution.eliminations!, i, { ...elimination, option }) })}
              >
                <SelectTrigger className="h-7 w-16 shrink-0 text-xs font-semibold" aria-label={`Elimination ${i + 1} option`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {OPTION_LABELS.slice(0, question.options.length).map((label) => (
                    <SelectItem key={label} value={label}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <span className="pt-0.5">—</span>
              <RichEditorField
                value={elimination.reason}
                onChange={(doc) => set({ eliminations: replaceAt(solution.eliminations!, i, { ...elimination, reason: doc }) })}
                legacyFormat="markdown"
                className="min-w-0 flex-1"
                ariaLabel={`Elimination ${i + 1} reason`}
              />
            </div>
            <Hover>
              <IconButton label={`Delete elimination ${i + 1}`} danger onClick={() => update(removeElimination(solution, i), true)}>
                <Trash2 className="h-3.5 w-3.5" />
              </IconButton>
            </Hover>
          </li>
        ))}
      </ul>
      <Button type="button" size="sm" variant="outline" className="border-dashed" onClick={() => update(addElimination(solution, question.options.length), true)}>
        <Plus className="mr-1 h-4 w-4" /> Add elimination
      </Button>
    </section>
  );

  return (
    <div className="space-y-4 rounded-lg border border-border bg-card p-5" data-testid="solution-editor">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-foreground">Worked solution</h3>
        <div className="flex items-center gap-2">
          <Select
            value={solution.answerIndex === undefined || solution.answerIndex >= solution.steps.length ? "end" : String(solution.answerIndex)}
            onValueChange={(value) => update(setAnswerPosition(solution, value === "end" ? undefined : Number(value)), true)}
          >
            <SelectTrigger className="h-8 w-[170px] text-xs" aria-label="Where the answer box appears">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="end">Answer after last step</SelectItem>
              {solution.steps.map((_, i) => (
                <SelectItem key={i} value={String(i)}>
                  Answer before step {i + 1}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {hasEliminations && (
            <Select
              value={solution.eliminationsIndex === undefined || solution.eliminationsIndex >= solution.steps.length ? "end" : String(solution.eliminationsIndex)}
              onValueChange={(value) => update(setEliminationsPosition(solution, value === "end" ? undefined : Number(value)), true)}
            >
              <SelectTrigger className="h-8 w-[200px] text-xs" aria-label="Where the eliminations appear">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="end">Eliminations after last step</SelectItem>
                {solution.steps.map((_, i) => (
                  <SelectItem key={i} value={String(i)}>
                    Eliminations before step {i + 1}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-8 text-destructive hover:text-destructive"
            onClick={() => update(undefined, true)}
          >
            <Trash2 className="mr-1 h-3.5 w-3.5" /> Remove
          </Button>
        </div>
      </div>

      <div className="space-y-5">
        {solution.strategy !== undefined ? (
          <section className="group relative space-y-2" data-testid="solution-strategy">
            <h4 className={HEADING_CLASS}>Strategy</h4>
            <RichEditorField
              value={solution.strategy}
              onChange={(doc) => set({ strategy: doc })}
              legacyFormat="markdown"
              className={BODY_CLASS}
              ariaLabel="Strategy"
            />
            <Hover>
              <IconButton
                label="Remove strategy"
                danger
                onClick={() => {
                  const { strategy: _drop, ...rest } = solution;
                  update(rest, true);
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </IconButton>
            </Hover>
          </section>
        ) : (
          <Button type="button" size="sm" variant="outline" className="border-dashed" onClick={() => set({ strategy: "Outline the approach." }, true)}>
            <Plus className="mr-1 h-4 w-4" /> Add strategy
          </Button>
        )}

        {solution.steps.map((step, i) => (
          <Fragment key={i}>
            {i === answerAt && answer}
            {hasEliminations && i === eliminationsAt && eliminationsSection}
            <section className="group relative space-y-2" data-testid="solution-step">
              <RichEditorField
                value={step.heading}
                onChange={(doc) => set({ steps: replaceAt(solution.steps, i, { ...step, heading: doc }) })}
                legacyFormat="markdown"
                className={HEADING_CLASS}
                ariaLabel={`Step ${i + 1} heading`}
              />
              <RichEditorField
                value={step.body}
                onChange={(doc) => set({ steps: replaceAt(solution.steps, i, { ...step, body: doc }) })}
                legacyFormat="markdown"
                className={BODY_CLASS}
                ariaLabel={`Step ${i + 1} text`}
              />
              <Hover>
                <IconButton label={`Move step ${i + 1} up`} disabled={i === 0} onClick={() => update(moveSolutionStep(solution, i, i - 1), true)}>
                  <ArrowUp className="h-3.5 w-3.5" />
                </IconButton>
                <IconButton
                  label={`Move step ${i + 1} down`}
                  disabled={i === solution.steps.length - 1}
                  onClick={() => update(moveSolutionStep(solution, i, i + 1), true)}
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </IconButton>
                <IconButton
                  label={`Delete step ${i + 1}`}
                  danger
                  disabled={solution.steps.length <= 1}
                  onClick={() => update(removeSolutionStep(solution, i), true)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </IconButton>
              </Hover>
            </section>
          </Fragment>
        ))}
        {answerAt >= solution.steps.length && answer}

        <Button type="button" size="sm" variant="outline" className="border-dashed" onClick={() => update(addSolutionStep(solution), true)}>
          <Plus className="mr-1 h-4 w-4" /> Add step
        </Button>

        {hasEliminations ? (
          eliminationsAt >= solution.steps.length && eliminationsSection
        ) : (
          <Button type="button" size="sm" variant="outline" className="border-dashed" onClick={() => update(addElimination(solution, question.options.length), true)}>
            <Plus className="mr-1 h-4 w-4" /> Add eliminations
          </Button>
        )}
      </div>
    </div>
  );
}
