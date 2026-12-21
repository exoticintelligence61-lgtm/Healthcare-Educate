import { useEffect, useReducer, useRef, useState, type ReactNode } from "react";
import type { Editor } from "@tiptap/core";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  IndentDecrease,
  IndentIncrease,
  ImagePlus,
  Italic,
  List,
  ListOrdered,
  Loader2,
  Palette,
  Redo2,
  Sigma,
  Strikethrough,
  Subscript,
  Superscript,
  Table as TableIcon,
  Trash2,
  Underline,
  Undo2,
  Replace,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { insertImageFile, replaceSelectedImage } from "@/lib/rich/insertImage";
import { MathEditor } from "@/components/admin/rich/MathEditor";
import { useRichEditorContext } from "@/components/admin/rich/RichEditorContext";

const FONT_SIZES = ["12px", "14px", "16px", "18px", "20px", "24px", "28px", "32px"];
const LINE_HEIGHTS = ["1", "1.15", "1.5", "1.75", "2", "2.5"];
const SPACE_AFTER = ["0", "0.5", "1", "1.5", "2"];
const IMAGE_WIDTHS = ["25", "50", "75", "100"];
const COLORS = ["#dc2626", "#ea580c", "#ca8a04", "#16a34a", "#2563eb", "#7c3aed", "#db2777", "#6b7280"];
const DEFAULT_VALUE = "default";

function ToolButton({
  label,
  active = false,
  disabled = false,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn("h-8 w-8 shrink-0 p-0", active && "bg-primary/15 text-primary hover:bg-primary/20")}
    >
      {children}
    </Button>
  );
}

function Divider() {
  return <Separator orientation="vertical" className="mx-1 h-6" />;
}

function readToolbarState(editor: Editor) {
  const textStyle = editor.getAttributes("textStyle");
  const paragraph = editor.getAttributes("paragraph");
  return {
    bold: editor.isActive("bold"),
    italic: editor.isActive("italic"),
    underline: editor.isActive("underline"),
    strike: editor.isActive("strike"),
    subscript: editor.isActive("subscript"),
    superscript: editor.isActive("superscript"),
    bulletList: editor.isActive("bulletList"),
    orderedList: editor.isActive("orderedList"),
    inList: editor.isActive("listItem"),
    inTable: editor.isActive("table"),
    align: (["left", "center", "right", "justify"] as const).find((a) => editor.isActive({ textAlign: a })) ?? null,
    fontSize: (textStyle.fontSize as string | undefined) ?? null,
    lineHeight: (paragraph.lineHeight as string | undefined) ?? null,
    spaceAfter: (paragraph.spaceAfter as string | undefined) ?? null,
    image: editor.isActive("qbImage")
      ? (editor.getAttributes("qbImage") as { align: string; width: number | null; alt: string })
      : null,
    canUndo: editor.can().undo(),
    canRedo: editor.can().redo(),
  };
}

/**
 * Formatting state of the active field, read straight from the editor on every render and
 * refreshed on every transaction. (Read eagerly so the toolbar is usable the moment a field is
 * focused, even by keyboard, before any further edit happens.)
 */
function useToolbarState(editor: Editor | null) {
  const [, refresh] = useReducer((count: number) => count + 1, 0);

  useEffect(() => {
    if (!editor) return;
    editor.on("transaction", refresh);
    return () => {
      editor.off("transaction", refresh);
    };
  }, [editor]);

  return editor && !editor.isDestroyed ? readToolbarState(editor) : null;
}

function EquationButton({ editor }: { editor: Editor }) {
  const [open, setOpen] = useState(false);
  const [display, setDisplay] = useState(false);
  const [latex, setLatex] = useState("");

  const apply = () => {
    const value = latex.trim();
    if (!value) return;
    const chain = editor.chain().focus();
    (display ? chain.insertMathBlock(value) : chain.insertMathInline(value)).run();
    setLatex("");
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" size="sm" title="Insert equation" aria-label="Insert equation" className="h-8 w-8 shrink-0 p-0">
          <Sigma className="h-4 w-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-96" align="start">
        <div className="space-y-3">
          <div className="flex gap-1 rounded-md bg-muted p-1 text-xs">
            {[
              { value: false, label: "Inline (in a sentence)" },
              { value: true, label: "Display (own line)" },
            ].map((mode) => (
              <button
                key={String(mode.value)}
                type="button"
                onClick={() => setDisplay(mode.value)}
                className={cn(
                  "flex-1 rounded px-2 py-1 transition-colors",
                  display === mode.value ? "bg-background font-medium shadow-sm" : "text-muted-foreground",
                )}
              >
                {mode.label}
              </button>
            ))}
          </div>
          <MathEditor value={latex} onChange={setLatex} display={display} onApply={apply} applyLabel="Insert" />
        </div>
      </PopoverContent>
    </Popover>
  );
}

function ImageControls({
  editor,
  image,
  canUpload,
  onReplace,
  busy,
}: {
  editor: Editor;
  image: { align: string; width: number | null; alt: string };
  canUpload: boolean;
  onReplace: () => void;
  busy: boolean;
}) {
  const update = (attrs: Record<string, unknown>) => editor.chain().focus().updateAttributes("qbImage", attrs).run();
  const [alt, setAlt] = useState(image.alt);

  return (
    <div className="flex flex-wrap items-center gap-1 border-t border-border/60 pt-1" aria-label="Image options">
      <span className="px-1 text-xs font-medium text-muted-foreground">Image</span>
      {(
        [
          { value: "left", label: "Align image left", icon: AlignLeft },
          { value: "center", label: "Centre image", icon: AlignCenter },
          { value: "right", label: "Align image right", icon: AlignRight },
        ] as const
      ).map(({ value, label, icon: Icon }) => (
        <ToolButton key={value} label={label} active={image.align === value} onClick={() => update({ align: value })}>
          <Icon className="h-4 w-4" />
        </ToolButton>
      ))}
      <Divider />
      <Select
        value={image.width ? String(image.width) : DEFAULT_VALUE}
        onValueChange={(value) => update({ width: value === DEFAULT_VALUE ? null : Number(value) })}
      >
        <SelectTrigger className="h-8 w-[104px] text-xs" aria-label="Image width">
          <SelectValue placeholder="Width" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={DEFAULT_VALUE}>Auto width</SelectItem>
          {IMAGE_WIDTHS.map((width) => (
            <SelectItem key={width} value={width}>
              {width}% wide
            </SelectItem>
          ))}
          {image.width && !IMAGE_WIDTHS.includes(String(image.width)) && (
            <SelectItem value={String(image.width)}>{image.width}% wide</SelectItem>
          )}
        </SelectContent>
      </Select>
      <Popover onOpenChange={(open) => open && setAlt(image.alt)}>
        <PopoverTrigger asChild>
          <Button type="button" variant="ghost" size="sm" className="h-8 px-2 text-xs">
            Alt text
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-72" align="start">
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              update({ alt });
            }}
          >
            <Input value={alt} onChange={(event) => setAlt(event.target.value)} placeholder="Describe the image" aria-label="Alt text" />
            <Button type="submit" size="sm">
              Save
            </Button>
          </form>
        </PopoverContent>
      </Popover>
      <ToolButton label="Replace image" disabled={!canUpload || busy} onClick={onReplace}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Replace className="h-4 w-4" />}
      </ToolButton>
      <ToolButton label="Delete image" onClick={() => editor.chain().focus().deleteSelection().run()}>
        <Trash2 className="h-4 w-4" />
      </ToolButton>
    </div>
  );
}

/**
 * The editor's formatting bar. One bar serves every text field on the page and acts on whichever
 * field the author last clicked into. Buttons keep focus in the text so the selection survives.
 */
export function RichToolbar({ className }: { className?: string }) {
  const { activeEditor: editor, uploadImage } = useRichEditorContext();
  const state = useToolbarState(editor);
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const replacingRef = useRef(false);
  const [uploading, setUploading] = useState(false);

  const disabled = !editor || !state;

  const run = (fn: (chain: ReturnType<Editor["chain"]>) => ReturnType<Editor["chain"]>) => {
    if (!editor) return;
    fn(editor.chain().focus()).run();
  };

  const pickImage = (replace: boolean) => {
    replacingRef.current = replace;
    fileInputRef.current?.click();
  };

  const onFileChosen = async (file: File | undefined) => {
    if (!file || !editor || !uploadImage) return;
    setUploading(true);
    try {
      if (replacingRef.current) await replaceSelectedImage(editor, file, uploadImage);
      else await insertImageFile(editor, file, uploadImage);
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Image upload failed",
        description: error instanceof Error ? error.message : "Try again.",
      });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const indent = () => (state?.inList ? run((c) => c.sinkListItem("listItem")) : run((c) => c.indentParagraphs()));
  const outdent = () => (state?.inList ? run((c) => c.liftListItem("listItem")) : run((c) => c.outdentParagraphs()));

  return (
    <div
      role="toolbar"
      aria-label="Text formatting"
      className={cn("space-y-1 rounded-lg border border-border bg-card p-1.5 shadow-sm", className)}
      // Keep the cursor in the text when a toolbar button is pressed (inputs excepted).
      onMouseDown={(event) => {
        const target = event.target as HTMLElement;
        if (event.currentTarget.contains(target) && !target.closest("input, textarea, [role=combobox]")) {
          event.preventDefault();
        }
      }}
    >
      <div className="flex flex-wrap items-center gap-1">
        <ToolButton label="Undo" disabled={disabled || !state?.canUndo} onClick={() => run((c) => c.undo())}>
          <Undo2 className="h-4 w-4" />
        </ToolButton>
        <ToolButton label="Redo" disabled={disabled || !state?.canRedo} onClick={() => run((c) => c.redo())}>
          <Redo2 className="h-4 w-4" />
        </ToolButton>
        <Divider />

        <Select
          disabled={disabled}
          value={state?.fontSize ?? DEFAULT_VALUE}
          onValueChange={(value) => run((c) => (value === DEFAULT_VALUE ? c.unsetFontSize() : c.setFontSize(value)))}
        >
          <SelectTrigger className="h-8 w-[116px] text-xs" aria-label="Font size">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={DEFAULT_VALUE}>Default size</SelectItem>
            {FONT_SIZES.map((size) => (
              <SelectItem key={size} value={size}>
                {size.replace("px", "")} px
              </SelectItem>
            ))}
            {state?.fontSize && !FONT_SIZES.includes(state.fontSize) && (
              <SelectItem value={state.fontSize}>{state.fontSize}</SelectItem>
            )}
          </SelectContent>
        </Select>

        <ToolButton label="Bold" active={state?.bold} disabled={disabled} onClick={() => run((c) => c.toggleBold())}>
          <Bold className="h-4 w-4" />
        </ToolButton>
        <ToolButton label="Italic" active={state?.italic} disabled={disabled} onClick={() => run((c) => c.toggleItalic())}>
          <Italic className="h-4 w-4" />
        </ToolButton>
        <ToolButton label="Underline" active={state?.underline} disabled={disabled} onClick={() => run((c) => c.toggleUnderline())}>
          <Underline className="h-4 w-4" />
        </ToolButton>
        <ToolButton label="Strikethrough" active={state?.strike} disabled={disabled} onClick={() => run((c) => c.toggleStrike())}>
          <Strikethrough className="h-4 w-4" />
        </ToolButton>
        <ToolButton label="Subscript" active={state?.subscript} disabled={disabled} onClick={() => run((c) => c.toggleSubscript())}>
          <Subscript className="h-4 w-4" />
        </ToolButton>
        <ToolButton label="Superscript" active={state?.superscript} disabled={disabled} onClick={() => run((c) => c.toggleSuperscript())}>
          <Superscript className="h-4 w-4" />
        </ToolButton>

        <Popover>
          <PopoverTrigger asChild>
            <Button type="button" variant="ghost" size="sm" disabled={disabled} title="Text colour" aria-label="Text colour" className="h-8 w-8 shrink-0 p-0">
              <Palette className="h-4 w-4" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-2" align="start">
            <div className="grid grid-cols-4 gap-1.5">
              {COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={`Colour ${color}`}
                  onClick={() => run((c) => c.setColor(color))}
                  className="h-6 w-6 rounded-full border border-border"
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
            <Button type="button" variant="ghost" size="sm" className="mt-2 h-7 w-full text-xs" onClick={() => run((c) => c.unsetColor())}>
              Default colour
            </Button>
          </PopoverContent>
        </Popover>
        <Divider />

        {(
          [
            { value: "left", label: "Align left", icon: AlignLeft },
            { value: "center", label: "Align centre", icon: AlignCenter },
            { value: "right", label: "Align right", icon: AlignRight },
            { value: "justify", label: "Justify", icon: AlignJustify },
          ] as const
        ).map(({ value, label, icon: Icon }) => (
          <ToolButton key={value} label={label} active={state?.align === value} disabled={disabled} onClick={() => run((c) => c.setTextAlign(value))}>
            <Icon className="h-4 w-4" />
          </ToolButton>
        ))}
        <Divider />

        <ToolButton label="Bulleted list" active={state?.bulletList} disabled={disabled} onClick={() => run((c) => c.toggleBulletList())}>
          <List className="h-4 w-4" />
        </ToolButton>
        <ToolButton label="Numbered list" active={state?.orderedList} disabled={disabled} onClick={() => run((c) => c.toggleOrderedList())}>
          <ListOrdered className="h-4 w-4" />
        </ToolButton>
        <ToolButton label="Increase indent" disabled={disabled} onClick={indent}>
          <IndentIncrease className="h-4 w-4" />
        </ToolButton>
        <ToolButton label="Decrease indent" disabled={disabled} onClick={outdent}>
          <IndentDecrease className="h-4 w-4" />
        </ToolButton>
        <Divider />

        <Select
          disabled={disabled}
          value={state?.lineHeight ?? DEFAULT_VALUE}
          onValueChange={(value) => run((c) => (value === DEFAULT_VALUE ? c.unsetParagraphLineHeight() : c.setParagraphLineHeight(value)))}
        >
          <SelectTrigger className="h-8 w-[112px] text-xs" aria-label="Line spacing">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={DEFAULT_VALUE}>Line spacing</SelectItem>
            {LINE_HEIGHTS.map((height) => (
              <SelectItem key={height} value={height}>
                Line {height}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          disabled={disabled}
          value={state?.spaceAfter ?? DEFAULT_VALUE}
          onValueChange={(value) => run((c) => (value === DEFAULT_VALUE ? c.unsetParagraphSpaceAfter() : c.setParagraphSpaceAfter(value)))}
        >
          <SelectTrigger className="h-8 w-[124px] text-xs" aria-label="Space after paragraph">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={DEFAULT_VALUE}>Space after</SelectItem>
            {SPACE_AFTER.map((rem) => (
              <SelectItem key={rem} value={rem}>
                {rem === "0" ? "No extra space" : `+${rem} line`}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Divider />

        {editor && <EquationButton editor={editor} />}
        <ToolButton
          label={uploadImage ? "Insert image" : "Insert image (upload not available)"}
          disabled={disabled || !uploadImage || uploading}
          onClick={() => pickImage(false)}
        >
          {uploading && !replacingRef.current ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
        </ToolButton>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="ghost" size="sm" disabled={disabled} title="Table" aria-label="Table" className="h-8 w-8 shrink-0 p-0">
              <TableIcon className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuItem onSelect={() => run((c) => c.insertTable({ rows: 3, cols: 3, withHeaderRow: true }))}>
              Insert 3 × 3 table
            </DropdownMenuItem>
            {state?.inTable && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => run((c) => c.addRowAfter())}>Add row below</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => run((c) => c.addColumnAfter())}>Add column right</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => run((c) => c.toggleHeaderRow())}>Toggle header row</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => run((c) => c.deleteRow())}>Delete row</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => run((c) => c.deleteColumn())}>Delete column</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => run((c) => c.deleteTable())}>Delete table</DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {editor && state?.image && (
        <ImageControls
          editor={editor}
          image={state.image}
          canUpload={Boolean(uploadImage)}
          busy={uploading && replacingRef.current}
          onReplace={() => pickImage(true)}
        />
      )}

      {disabled && (
        <p className="px-1 pb-0.5 text-xs text-muted-foreground">Click into any text to format it.</p>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => void onFileChosen(event.target.files?.[0])}
      />
    </div>
  );
}
