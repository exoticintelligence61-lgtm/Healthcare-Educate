import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { RichMath } from "@/components/practice/RichMath";

type MathEditorProps = {
  value: string;
  onChange: (value: string) => void;
  onApply: () => void;
  display: boolean;
  applyLabel?: string;
};

/** LaTeX box with a live preview, used when inserting or editing an equation. */
export function MathEditor({ value, onChange, onApply, display, applyLabel = "Apply" }: MathEditorProps) {
  const trimmed = value.trim();
  return (
    <div className="space-y-3">
      <Textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if ((event.metaKey || event.ctrlKey) && event.key === "Enter" && trimmed) {
            event.preventDefault();
            onApply();
          }
        }}
        rows={3}
        spellCheck={false}
        placeholder="LaTeX, e.g. \frac{a}{b} or E = mc^2"
        aria-label="Equation (LaTeX)"
        className="font-mono text-sm"
        autoFocus
      />
      <div className="min-h-[3rem] overflow-x-auto rounded-md border border-dashed border-border bg-muted/30 px-3 py-2">
        {trimmed ? (
          <RichMath latex={trimmed} display={display} />
        ) : (
          <span className="text-xs text-muted-foreground">Preview appears here</span>
        )}
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">Ctrl/⌘ + Enter to apply</span>
        <Button type="button" size="sm" disabled={!trimmed} onClick={onApply}>
          {applyLabel}
        </Button>
      </div>
    </div>
  );
}
