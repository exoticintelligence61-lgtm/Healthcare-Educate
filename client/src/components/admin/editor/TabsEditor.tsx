import { ArrowLeft, ArrowRight, Lock, Plus, Trash2 } from "lucide-react";
import type { StemBlock } from "@shared/models/practice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { addTab, moveTab, removeTab, replaceAt, stemSegments } from "@/lib/admin/editorState";

type TabsEditorProps = {
  stem: StemBlock[];
  activeIndex: number;
  questionCount: number;
  onSelect: (segmentIndex: number) => void;
  onChange: (stem: StemBlock[], structural: boolean) => void;
};

/**
 * The stem's tab bar, editable. Tabs look the same as the student's; the extra controls (name,
 * unlock question, order, delete) show only for the tab being edited.
 */
export function TabsEditor({ stem, activeIndex, questionCount, onSelect, onChange }: TabsEditorProps) {
  const segments = stemSegments(stem);
  const active = segments[Math.min(activeIndex, segments.length - 1)];
  const activeSegmentIndex = segments.indexOf(active);

  const setTabField = (patch: Partial<Extract<StemBlock, { type: "tab" }>>, structural = false) => {
    const block = stem[active.tabIndex];
    if (block?.type !== "tab") return;
    onChange(replaceAt(stem, active.tabIndex, { ...block, ...patch }), structural);
  };

  return (
    <div className="mb-4 space-y-3">
      <div className="flex flex-wrap items-center gap-1 border-b border-border" role="tablist" aria-label="Stem tabs">
        {segments.map((segment, index) => (
          <button
            key={segment.id}
            type="button"
            role="tab"
            aria-selected={index === activeSegmentIndex}
            onClick={() => onSelect(index)}
            className={cn(
              "relative flex items-center gap-1.5 px-3 py-2 text-sm font-medium border-b-2 -mb-px transition-colors",
              index === activeSegmentIndex
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {segment.unlockAt > 1 && <Lock className="h-3 w-3" aria-label={`Unlocks at question ${segment.unlockAt}`} />}
            {segment.title || "Untitled tab"}
          </button>
        ))}
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="ml-1 h-8 text-xs text-muted-foreground"
          onClick={() => {
            onChange(addTab(stem, `Tab ${segments.length}`), true);
            onSelect(segments.length);
          }}
        >
          <Plus className="mr-1 h-3.5 w-3.5" /> Add tab
        </Button>
      </div>

      {active.tabIndex >= 0 && (
        <div className="flex flex-wrap items-end gap-3 rounded-md border border-border bg-muted/30 p-3" data-testid="tab-settings">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-muted-foreground">Tab name</span>
            <Input
              value={active.title}
              aria-label="Tab name"
              className="h-8 w-52"
              onChange={(e) => setTabField({ title: e.target.value })}
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-muted-foreground">Unlocks at question</span>
            <Input
              type="number"
              min={1}
              max={Math.max(questionCount, 1)}
              value={active.unlockAt}
              aria-label="Tab unlocks at question"
              className="h-8 w-24"
              onChange={(e) => {
                const n = Number.parseInt(e.target.value, 10);
                const block = stem[active.tabIndex];
                if (block?.type !== "tab") return;
                const { revealAtQuestion: _drop, ...rest } = block;
                onChange(
                  replaceAt(stem, active.tabIndex, Number.isFinite(n) && n > 1 ? { ...rest, revealAtQuestion: n } : rest),
                  false,
                );
              }}
            />
          </label>
          <div className="flex gap-1">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-8 w-8 p-0"
              aria-label="Move tab left"
              title="Move tab left"
              disabled={activeSegmentIndex <= 1}
              onClick={() => {
                onChange(moveTab(stem, activeSegmentIndex, -1), true);
                onSelect(activeSegmentIndex - 1);
              }}
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-8 w-8 p-0"
              aria-label="Move tab right"
              title="Move tab right"
              disabled={activeSegmentIndex >= segments.length - 1}
              onClick={() => {
                onChange(moveTab(stem, activeSegmentIndex, 1), true);
                onSelect(activeSegmentIndex + 1);
              }}
            >
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-8 text-destructive hover:text-destructive"
              onClick={() => {
                onChange(removeTab(stem, activeSegmentIndex), true);
                onSelect(Math.max(activeSegmentIndex - 1, 0));
              }}
            >
              <Trash2 className="mr-1 h-3.5 w-3.5" /> Delete tab
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
