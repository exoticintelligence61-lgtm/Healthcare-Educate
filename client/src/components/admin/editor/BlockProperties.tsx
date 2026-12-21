import { useRef } from "react";
import { AlignCenter, AlignLeft, AlignRight, Loader2, Plus, Trash2, Upload } from "lucide-react";
import type {
  StemBlock,
  StemCodeBlock,
  StemEquationBlock,
  StemImageBlock,
  StemTableBlock,
  StemVideoBlock,
} from "@shared/models/practice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { insertAt, removeAt, replaceAt } from "@/lib/admin/editorState";
import { useImageUploader } from "@/components/admin/rich/useImageUploader";

type Props<T extends StemBlock> = { block: T; onChange: (block: T) => void };

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn("block space-y-1", className)}>
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

const WIDTHS = ["25", "50", "75", "100"];

export function ImageProperties({ block, onChange }: Props<StemImageBlock>) {
  const fileRef = useRef<HTMLInputElement>(null);
  const { upload, busy, canUpload } = useImageUploader();
  const align = block.align ?? "center";

  const choose = async (file: File | undefined) => {
    if (!file) return;
    const url = await upload(file);
    if (url) onChange({ ...block, url });
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" variant="outline" disabled={!canUpload || busy} onClick={() => fileRef.current?.click()}>
          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
          {block.url ? "Replace image" : "Upload image"}
        </Button>
        <div className="flex gap-0.5" role="group" aria-label="Image position">
          {(
            [
              { value: "left", label: "Align left", icon: AlignLeft },
              { value: "center", label: "Centre", icon: AlignCenter },
              { value: "right", label: "Align right", icon: AlignRight },
            ] as const
          ).map(({ value, label, icon: Icon }) => (
            <Button
              key={value}
              type="button"
              size="sm"
              variant="ghost"
              title={label}
              aria-label={label}
              aria-pressed={align === value}
              className={cn("h-8 w-8 p-0", align === value && "bg-primary/15 text-primary")}
              onClick={() => onChange({ ...block, align: value, width: block.width })}
            >
              <Icon className="h-4 w-4" />
            </Button>
          ))}
        </div>
        <Select
          value={block.width ? String(block.width) : "auto"}
          onValueChange={(value) => {
            if (value === "auto") {
              const { width: _w, align: _a, ...rest } = block;
              onChange({ ...rest, ...(block.align ? { align: block.align } : {}) } as StemImageBlock);
            } else onChange({ ...block, width: Number(value), align });
          }}
        >
          <SelectTrigger className="h-8 w-[112px] text-xs" aria-label="Image width">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="auto">Auto width</SelectItem>
            {WIDTHS.map((w) => (
              <SelectItem key={w} value={w}>
                {w}% wide
              </SelectItem>
            ))}
            {block.width && !WIDTHS.includes(String(block.width)) && (
              <SelectItem value={String(block.width)}>{block.width}% wide</SelectItem>
            )}
          </SelectContent>
        </Select>
        <span className="text-xs text-muted-foreground">Or drag the corner handles on the image.</span>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(event) => void choose(event.target.files?.[0])}
        />
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="Alt text (for screen readers)">
          <Input value={block.alt ?? ""} onChange={(e) => onChange({ ...block, alt: e.target.value })} />
        </Field>
        <Field label="Caption (shown under the image)">
          <Input value={block.caption ?? ""} onChange={(e) => onChange({ ...block, caption: e.target.value || undefined })} />
        </Field>
      </div>
      <Field label="Image address">
        <Input value={block.url} onChange={(e) => onChange({ ...block, url: e.target.value })} placeholder="https://…" />
      </Field>
    </div>
  );
}

export function EquationProperties({ block, onChange }: Props<StemEquationBlock>) {
  return (
    <div className="space-y-2">
      <Field label="Equation (LaTeX)">
        <Textarea
          value={block.value}
          onChange={(e) => onChange({ ...block, value: e.target.value })}
          rows={3}
          spellCheck={false}
          className="font-mono text-sm"
        />
      </Field>
      <Field label="Display" className="w-48">
        <Select value={block.mode ?? "block"} onValueChange={(mode) => onChange({ ...block, mode: mode as "inline" | "block" })}>
          <SelectTrigger className="h-8 text-xs" aria-label="Equation display">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="block">On its own line</SelectItem>
            <SelectItem value="inline">Inline</SelectItem>
          </SelectContent>
        </Select>
      </Field>
    </div>
  );
}

export function TableProperties({ block, onChange }: Props<StemTableBlock>) {
  const { columns, rows } = block;
  const setCell = (r: number, c: number, value: string) =>
    onChange({ ...block, rows: replaceAt(rows, r, replaceAt(rows[r], c, value)) });

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              {columns.map((column, c) => (
                <th key={c} className="p-1 align-bottom">
                  <div className="flex items-center gap-1">
                    <Input
                      value={column}
                      aria-label={`Column ${c + 1} heading`}
                      className="h-8 font-semibold"
                      onChange={(e) => onChange({ ...block, columns: replaceAt(columns, c, e.target.value) })}
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-8 w-8 shrink-0 p-0"
                      title="Delete column"
                      aria-label={`Delete column ${c + 1}`}
                      disabled={columns.length <= 1}
                      onClick={() =>
                        onChange({ ...block, columns: removeAt(columns, c), rows: rows.map((row) => removeAt(row, c)) })
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </th>
              ))}
              <th className="w-10" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row, r) => (
              <tr key={r}>
                {row.map((cell, c) => (
                  <td key={c} className="p-1">
                    <Input value={cell} aria-label={`Row ${r + 1}, column ${c + 1}`} className="h-8" onChange={(e) => setCell(r, c, e.target.value)} />
                  </td>
                ))}
                <td className="p-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-8 w-8 p-0"
                    title="Delete row"
                    aria-label={`Delete row ${r + 1}`}
                    disabled={rows.length <= 1}
                    onClick={() => onChange({ ...block, rows: removeAt(rows, r) })}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" onClick={() => onChange({ ...block, rows: insertAt(rows, rows.length, columns.map(() => "")) })}>
          <Plus className="mr-1 h-3.5 w-3.5" /> Row
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => onChange({ ...block, columns: [...columns, `Column ${columns.length + 1}`], rows: rows.map((row) => [...row, ""]) })}
        >
          <Plus className="mr-1 h-3.5 w-3.5" /> Column
        </Button>
      </div>
      <Field label="Caption">
        <Input value={block.caption ?? ""} onChange={(e) => onChange({ ...block, caption: e.target.value || undefined })} />
      </Field>
    </div>
  );
}

export function CodeProperties({ block, onChange }: Props<StemCodeBlock>) {
  return (
    <div className="space-y-2">
      <Field label="Code">
        <Textarea value={block.value} onChange={(e) => onChange({ ...block, value: e.target.value })} rows={5} spellCheck={false} className="font-mono text-xs" />
      </Field>
      <Field label="Language (optional)" className="w-48">
        <Input value={block.language ?? ""} onChange={(e) => onChange({ ...block, language: e.target.value || undefined })} />
      </Field>
    </div>
  );
}

export function VideoProperties({ block, onChange }: Props<StemVideoBlock>) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <Field label="Video link">
        <Input value={block.url} onChange={(e) => onChange({ ...block, url: e.target.value })} placeholder="https://…" />
      </Field>
      <Field label="Link text">
        <Input value={block.title ?? ""} onChange={(e) => onChange({ ...block, title: e.target.value || undefined })} />
      </Field>
    </div>
  );
}
