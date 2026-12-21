import { useState } from "react";
import { ArrowDown, ArrowUp, Eye, Highlighter, ImagePlus, Loader2, Plus, Trash2, Upload } from "lucide-react";
import type { StemBlock } from "@shared/models/practice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { ImageBlock, StemBlockRenderer } from "@/components/practice/StemBlockRenderer";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { RichEditorField } from "@/components/admin/rich/RichEditorField";
import { useImageUploader } from "@/components/admin/rich/useImageUploader";
import {
  CodeProperties,
  EquationProperties,
  ImageProperties,
  TableProperties,
  VideoProperties,
} from "@/components/admin/editor/BlockProperties";
import { blankBlock, insertAt, moveItem, removeAt, replaceAt, type NewBlockKind } from "@/lib/admin/editorState";

const KIND_LABELS: Record<NewBlockKind, string> = {
  text: "Text",
  highlight: "Highlighted text",
  image: "Image",
  equation: "Equation",
  table: "Table",
  code: "Code",
  video: "Video link",
};

export const ALL_BLOCK_KINDS: NewBlockKind[] = ["text", "highlight", "image", "equation", "table", "code", "video"];

type BlockEditorProps = {
  blocks: StemBlock[];
  /** `structural` is true for add / remove / move, which the editor's undo covers. */
  onChange: (blocks: StemBlock[], structural: boolean) => void;
  /** Same sizing the student view uses for these blocks (question content is compact + emphasised). */
  compact?: boolean;
  emphasizeText?: boolean;
  questionCount: number;
  kinds?: NewBlockKind[];
  addLabel?: string;
  /** Offer "show from question N" on each block. */
  allowReveal?: boolean;
};

function textClassName(block: Extract<StemBlock, { type: "text" }>, emphasizeText: boolean) {
  // Exactly the classes StemBlockRenderer puts around text, so type size and colour match.
  if (block.variant === "additional-info") return "text-base font-semibold leading-7 text-foreground whitespace-pre-line";
  return emphasizeText
    ? "text-base font-medium leading-6 text-foreground/95 whitespace-pre-line"
    : "text-sm leading-7 text-foreground/90 whitespace-pre-line";
}

function RevealControl({
  block,
  questionCount,
  onChange,
}: {
  block: StemBlock;
  questionCount: number;
  onChange: (block: StemBlock) => void;
}) {
  const value = block.revealAtQuestion;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          title="Choose when students see this block"
          aria-label="When students see this block"
          className={cn("h-7 gap-1 px-1.5 text-xs", value && "bg-primary/15 text-primary")}
        >
          <Eye className="h-3.5 w-3.5" />
          {value ? `Q${value}+` : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 space-y-2" align="end">
        <p className="text-sm font-medium">Show this block from question</p>
        <div className="flex items-center gap-2">
          <Input
            type="number"
            min={1}
            max={Math.max(questionCount, 1)}
            value={value ?? ""}
            placeholder="Always"
            aria-label="Show from question number"
            className="h-8"
            onChange={(e) => {
              const n = Number.parseInt(e.target.value, 10);
              const { revealAtQuestion: _drop, ...rest } = block;
              onChange(Number.isFinite(n) && n > 1 ? ({ ...rest, revealAtQuestion: n } as StemBlock) : (rest as StemBlock));
            }}
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              const { revealAtQuestion: _drop, ...rest } = block;
              onChange(rest as StemBlock);
            }}
          >
            Always
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Students only see it once they reach that question in the set. Leave empty to show it from the start.
        </p>
      </PopoverContent>
    </Popover>
  );
}

/**
 * The image as students see it, with resize handles. The picture only loads once the address has
 * stopped changing, so typing or pasting a link doesn't request every half-typed URL.
 */
function EditableImage({
  block,
  compact,
  selected,
  onResize,
}: {
  block: Extract<StemBlock, { type: "image" }>;
  compact: boolean;
  selected: boolean;
  onResize: (widthPercent: number) => void;
}) {
  const url = useDebouncedValue(block.url, 500);
  return <ImageBlock block={{ ...block, url }} compact={compact} editable selected={selected} onResize={onResize} />;
}

function ImagePlaceholder({ onUploaded }: { onUploaded: (url: string) => void }) {
  const { upload, busy, canUpload } = useImageUploader();
  return (
    <label
      className={cn(
        "flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed border-border bg-muted/20 px-4 py-8 text-sm text-muted-foreground",
        (!canUpload || busy) && "cursor-not-allowed opacity-60",
      )}
    >
      {busy ? <Loader2 className="h-6 w-6 animate-spin" /> : <ImagePlus className="h-6 w-6" />}
      <span className="flex items-center gap-1 font-medium text-foreground">
        <Upload className="h-4 w-4" /> Upload an image
      </span>
      <span>or paste an image address in the options below</span>
      <input
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="sr-only"
        disabled={!canUpload || busy}
        onChange={async (event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          const url = await upload(file);
          if (url) onUploaded(url);
          event.target.value = "";
        }}
      />
    </label>
  );
}

/**
 * Editable list of content blocks. Each block is drawn the way students see it; text is edited in
 * place, and other blocks open their options when selected. Move / reveal / delete controls
 * appear on hover so they don't change the layout.
 */
export function BlockEditor({
  blocks,
  onChange,
  compact = false,
  emphasizeText = false,
  questionCount,
  kinds = ALL_BLOCK_KINDS,
  addLabel = "Add block",
  allowReveal = true,
}: BlockEditorProps) {
  const [selected, setSelected] = useState<number | null>(null);

  const update = (index: number, block: StemBlock) => onChange(replaceAt(blocks, index, block), false);

  return (
    <div className="space-y-4" data-testid="block-editor">
      {blocks.map((block, index) => {
        const isSelected = selected === index;
        return (
          <div
            key={index}
            data-testid={`block-${block.type}`}
            className={cn(
              "group relative rounded-md",
              isSelected && "outline outline-2 outline-offset-4 outline-primary/40",
            )}
            onFocusCapture={() => setSelected(index)}
            onMouseDownCapture={() => setSelected(index)}
          >
            {/* Body: what students see */}
            {block.type === "text" ? (
              block.variant === "additional-info" ? (
                <div className="rounded-lg border border-primary/30 bg-primary/5 px-4 py-3">
                  <RichEditorField
                    value={block.value}
                    onChange={(doc) => update(index, { ...block, value: doc })}
                    className={textClassName(block, emphasizeText)}
                    ariaLabel="Highlighted text"
                  />
                </div>
              ) : (
                <RichEditorField
                  value={block.value}
                  onChange={(doc) => update(index, { ...block, value: doc })}
                  className={textClassName(block, emphasizeText)}
                  ariaLabel="Text"
                />
              )
            ) : block.type === "image" ? (
              block.url ? (
                <EditableImage
                  block={block}
                  compact={compact}
                  selected={isSelected}
                  onResize={(width) => update(index, { ...block, width, align: block.align ?? "center" })}
                />
              ) : (
                <ImagePlaceholder onUploaded={(url) => update(index, { ...block, url })} />
              )
            ) : block.type === "tab" ? null : (
              <StemBlockRenderer blocks={[block]} compact={compact} />
            )}

            {/* Hover controls (overlay: never moves the content) */}
            <div
              className={cn(
                "absolute -top-3 right-0 z-10 hidden items-center gap-0.5 rounded-md border border-border bg-card p-0.5 shadow-sm",
                "group-hover:flex group-focus-within:flex",
                isSelected && "flex",
              )}
            >
              <Button type="button" size="sm" variant="ghost" className="h-7 w-7 p-0" title="Move up" aria-label="Move block up" disabled={index === 0} onClick={() => onChange(moveItem(blocks, index, index - 1), true)}>
                <ArrowUp className="h-3.5 w-3.5" />
              </Button>
              <Button type="button" size="sm" variant="ghost" className="h-7 w-7 p-0" title="Move down" aria-label="Move block down" disabled={index === blocks.length - 1} onClick={() => onChange(moveItem(blocks, index, index + 1), true)}>
                <ArrowDown className="h-3.5 w-3.5" />
              </Button>
              {block.type === "text" && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  title="Highlight as an information box"
                  aria-label="Toggle highlighted box"
                  aria-pressed={block.variant === "additional-info"}
                  className={cn("h-7 w-7 p-0", block.variant === "additional-info" && "bg-primary/15 text-primary")}
                  onClick={() => {
                    const { variant: _v, ...rest } = block;
                    onChange(
                      replaceAt(blocks, index, block.variant === "additional-info" ? (rest as StemBlock) : { ...block, variant: "additional-info" }),
                      true,
                    );
                  }}
                >
                  <Highlighter className="h-3.5 w-3.5" />
                </Button>
              )}
              {allowReveal && <RevealControl block={block} questionCount={questionCount} onChange={(next) => update(index, next)} />}
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                title="Delete block"
                aria-label="Delete block"
                onClick={() => {
                  onChange(removeAt(blocks, index), true);
                  setSelected(null);
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>

            {/* Options for the selected non-text block */}
            {isSelected && block.type !== "text" && block.type !== "tab" && (
              <div className="mt-2 rounded-md border border-border bg-muted/30 p-3" data-testid="block-properties">
                {block.type === "image" && <ImageProperties block={block} onChange={(next) => update(index, next)} />}
                {block.type === "equation" && <EquationProperties block={block} onChange={(next) => update(index, next)} />}
                {block.type === "table" && <TableProperties block={block} onChange={(next) => update(index, next)} />}
                {block.type === "code" && <CodeProperties block={block} onChange={(next) => update(index, next)} />}
                {block.type === "video" && <VideoProperties block={block} onChange={(next) => update(index, next)} />}
              </div>
            )}
          </div>
        );
      })}

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" size="sm" variant="outline" className="border-dashed text-muted-foreground">
            <Plus className="mr-1 h-4 w-4" />
            {addLabel}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          {kinds.map((kind) => (
            <DropdownMenuItem
              key={kind}
              onSelect={() => {
                onChange(insertAt(blocks, blocks.length, blankBlock(kind)), true);
                setSelected(blocks.length);
              }}
            >
              {KIND_LABELS[kind]}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
