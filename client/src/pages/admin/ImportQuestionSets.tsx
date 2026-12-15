import { useState } from "react";
import { Link } from "wouter";
import { AlertTriangle, CheckCircle2, Eye, FileText, Loader2, Upload, X, XCircle } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { StudentPreview } from "@/components/admin/editor/StudentPreview";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { usePracticeProgressSummary } from "@/hooks/use-practice-progress";
import { useAdminQuestionSets, useCreateAdminQuestionSet } from "@/hooks/use-admin-question-bank";
import { parseQuestionDoc, withImageUrls, type ImportedSet } from "@/lib/admin/import/parseQuestionDoc";
import { analyzeLayout } from "@/lib/admin/import/analyzeLayout";
import { uploadQuestionImage } from "@/lib/admin/uploadImage";

type ImportItem = {
  key: number;
  fileName: string;
  set?: ImportedSet;
  title: string;
  /** Pictures already uploaded, so a retry doesn't send them again. */
  uploaded: string[];
  status: "reading" | "ready" | "creating" | "done" | "failed";
  progress?: string;
  message?: string;
  createdId?: number;
  /** Whether the set went live for students when it was created. */
  published?: boolean;
};

let nextKey = 1;

const dataUrl = (image: { contentType: string; base64: string }) => `data:${image.contentType};base64,${image.base64}`;

function imageFile(image: { contentType: string; base64: string }, index: number): File {
  const bytes = Uint8Array.from(atob(image.base64), (char) => char.charCodeAt(0));
  return new File([bytes], `picture-${index + 1}`, { type: image.contentType });
}

export default function ImportQuestionSets() {
  const catalog = usePracticeProgressSummary();
  const create = useCreateAdminQuestionSet();
  const [categoryId, setCategoryId] = useState("");
  const [subcategoryId, setSubcategoryId] = useState("");
  const [items, setItems] = useState<ImportItem[]>([]);
  const [busy, setBusy] = useState(false);
  // Live straight away by default: checking and publishing dozens of sets one by one is slow.
  const [publish, setPublish] = useState(true);
  const [previewKey, setPreviewKey] = useState<number | null>(null);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [previewVariant, setPreviewVariant] = useState<"answer" | "review">("answer");

  const categories = catalog.data?.categories ?? [];
  const category = categories.find((c) => c.id === categoryId);
  const subcategories = category?.subcategories ?? [];
  const existing = useAdminQuestionSets({ categoryId: categoryId || undefined, subcategoryId: subcategoryId || undefined });
  const existingTitles = new Set(
    subcategoryId ? (existing.data?.questionSets ?? []).map((s) => s.title.trim().toLowerCase()) : [],
  );

  const update = (key: number, patch: Partial<ImportItem>) =>
    setItems((current) => current.map((item) => (item.key === key ? { ...item, ...patch } : item)));

  const addFiles = async (files: File[]) => {
    for (const file of files) {
      const key = nextKey++;
      setItems((current) => [...current, { key, fileName: file.name, title: "", uploaded: [], status: "reading" }]);
      try {
        if (!/\.docx$/i.test(file.name)) throw new Error("Only Word .docx files can be imported.");
        const set = await parseQuestionDoc(await file.arrayBuffer(), file.name, analyzeLayout);
        update(key, { set, title: set.title, status: "ready" });
      } catch (error) {
        update(key, { status: "failed", message: error instanceof Error ? error.message : "Could not read the file." });
      }
    }
  };

  const importable = items.filter(
    (item) => item.set && item.set.errors.length === 0 && item.title.trim() && (item.status === "ready" || item.status === "failed"),
  );

  const createAll = async () => {
    setBusy(true);
    for (const item of importable) {
      const set = item.set!;
      const uploaded = [...item.uploaded];
      try {
        update(item.key, { status: "creating", message: undefined });
        for (let i = uploaded.length; i < set.images.length; i++) {
          update(item.key, { progress: `Uploading picture ${i + 1} of ${set.images.length}` });
          uploaded.push(await uploadQuestionImage(imageFile(set.images[i], i)));
          update(item.key, { uploaded: [...uploaded] });
        }
        update(item.key, { progress: "Saving" });
        const { questionSet } = await create.mutateAsync({
          categoryId,
          subcategoryId,
          ...withImageUrls(set, uploaded),
          title: item.title.trim(),
          isPublished: publish,
        });
        update(item.key, { status: "done", createdId: questionSet.id, published: publish });
      } catch (error) {
        update(item.key, {
          status: "failed",
          uploaded,
          message: `Not created. ${error instanceof Error ? error.message : "Try again."}`,
        });
      }
    }
    setBusy(false);
  };

  const preview = items.find((item) => item.key === previewKey);

  return (
    <DashboardLayout>
      <div className="max-w-3xl mx-auto px-4 py-10 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-foreground">Import from Word</h1>
            <p className="text-sm text-muted-foreground">
              One Word file makes one question set. Existing sets are never changed.
            </p>
          </div>
          <Button variant="outline" asChild>
            <Link href="/admin/question-bank">Back to list</Link>
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="import-subject">Subject</Label>
            <Select
              value={categoryId}
              disabled={busy}
              onValueChange={(value) => {
                setCategoryId(value);
                setSubcategoryId("");
              }}
            >
              <SelectTrigger id="import-subject">
                <SelectValue placeholder="Choose a subject" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="import-topic">Topic</Label>
            <Select value={subcategoryId} onValueChange={setSubcategoryId} disabled={!categoryId || busy}>
              <SelectTrigger id="import-topic">
                <SelectValue placeholder="Choose a topic" />
              </SelectTrigger>
              <SelectContent>
                {subcategories.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <label
          className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed border-border px-6 py-8 text-center hover:border-primary/60"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            void addFiles(Array.from(event.dataTransfer.files));
          }}
        >
          <Upload className="h-6 w-6 text-muted-foreground" />
          <span className="text-sm font-medium text-foreground">Choose Word files, or drop them here</span>
          <span className="text-xs text-muted-foreground">You can pick several at once (.docx)</span>
          <input
            type="file"
            accept=".docx"
            multiple
            className="sr-only"
            data-testid="import-files"
            onChange={(event) => {
              void addFiles(Array.from(event.target.files ?? []));
              event.target.value = "";
            }}
          />
        </label>

        <p className="rounded-md border border-border px-4 py-3 text-sm text-muted-foreground">
          Each file is read by AI, which only sorts your content into passage, questions, options and solutions;
          it does not rewrite it. Always check the correct answers and the preview before creating. The document's
          text and pictures are sent to OpenAI for this. State each correct answer in the file.
        </p>

        <ul className="space-y-3">
          {items.map((item) => {
            const set = item.set;
            const tabs = set?.stem.filter((block) => block.type === "tab").length ?? 0;
            const duplicate = item.status === "ready" && existingTitles.has(item.title.trim().toLowerCase());
            return (
              <li key={item.key} className="space-y-3 rounded-lg border border-border p-4" data-testid="import-item">
                <div className="flex items-center gap-2 text-sm">
                  <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate text-muted-foreground">{item.fileName}</span>
                  {(item.status === "reading" || item.status === "creating") && (
                    <span className="flex items-center gap-1.5">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {item.status === "reading" ? "Reading (can take a minute)" : item.progress}
                    </span>
                  )}
                  {item.status === "done" && (
                    <span className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-primary" /> Created ({item.published ? "published" : "hidden"})
                      <Button size="sm" variant="outline" asChild>
                        <Link href={`/admin/question-bank/${item.createdId}`}>Open</Link>
                      </Button>
                    </span>
                  )}
                  {!busy && item.status !== "done" && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 p-0"
                      aria-label={`Remove ${item.fileName}`}
                      onClick={() => setItems((current) => current.filter((other) => other.key !== item.key))}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>

                {item.message && (
                  <p className="flex gap-2 text-sm text-destructive" role="alert">
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0" /> {item.message}
                  </p>
                )}

                {set && (
                  <>
                    <Input
                      aria-label="Set title"
                      value={item.title}
                      disabled={item.status === "done" || item.status === "creating"}
                      onChange={(event) => update(item.key, { title: event.target.value })}
                    />
                    <p className="text-sm text-muted-foreground">
                      {set.questions.length} questions · {set.images.length} pictures · {tabs} extra tabs
                    </p>
                    <p className="text-sm">
                      Correct answers:{" "}
                      {set.questions.map((q, i) => `${i + 1}-${"ABCDEFGH"[q.correctOptionIndex]}`).join(", ")}
                    </p>
                    {duplicate && (
                      <p className="flex gap-2 text-sm text-amber-500">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                        This topic already has a set with this title. Creating makes a second copy.
                      </p>
                    )}
                    {set.errors.map((error) => (
                      <p key={error} className="flex gap-2 text-sm text-destructive">
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
                      </p>
                    ))}
                    {set.warnings.map((warning) => (
                      <p key={warning} className="flex gap-2 text-sm text-amber-500">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {warning}
                      </p>
                    ))}
                    {set.leftOut.length > 0 && (
                      <details className="text-sm text-muted-foreground">
                        <summary className="cursor-pointer">Not shown to students ({set.leftOut.length} lines)</summary>
                        <ul className="mt-1 max-h-48 list-disc overflow-y-auto pl-5">
                          {Array.from(new Set(set.leftOut)).map((line) => {
                            const times = set.leftOut.filter((other) => other === line).length;
                            return <li key={line}>{times > 1 ? `${line} (×${times})` : line}</li>;
                          })}
                        </ul>
                      </details>
                    )}
                    {set.errors.length === 0 && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setPreviewIndex(0);
                          setPreviewKey(item.key);
                        }}
                      >
                        <Eye className="mr-1 h-4 w-4" /> Preview
                      </Button>
                    )}
                  </>
                )}
              </li>
            );
          })}
        </ul>

        {items.length > 0 && (
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={publish}
                disabled={busy}
                onCheckedChange={(value) => setPublish(value === true)}
                data-testid="import-publish"
              />
              Publish to students straight away
            </label>
            <Button onClick={createAll} disabled={busy || !subcategoryId || importable.length === 0} data-testid="import-create">
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create {importable.length} {importable.length === 1 ? "set" : "sets"}
            </Button>
            {!subcategoryId && <span className="text-sm text-muted-foreground">Choose a subject and topic first.</span>}
          </div>
        )}
      </div>

      <Dialog open={!!preview} onOpenChange={(open) => !open && setPreviewKey(null)}>
        <DialogContent className="max-h-[90vh] max-w-[95vw] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{preview?.title}</DialogTitle>
            <DialogDescription>How students will see it. Nothing is saved yet.</DialogDescription>
          </DialogHeader>
          <div className="flex gap-1 self-start rounded-md bg-muted p-0.5 text-xs" role="group" aria-label="Preview view">
            {(["answer", "review"] as const).map((variant) => (
              <button
                key={variant}
                type="button"
                aria-pressed={previewVariant === variant}
                onClick={() => setPreviewVariant(variant)}
                className={`rounded px-3 py-1.5 font-medium ${previewVariant === variant ? "bg-background shadow-sm" : "text-muted-foreground"}`}
              >
                {variant === "answer" ? "Answering" : "Review"}
              </button>
            ))}
          </div>
          {preview?.set && (
            <>
              <StudentPreview
                set={{ ...withImageUrls(preview.set, preview.set.images.map(dataUrl)), isPublished: false }}
                questionIndex={previewIndex}
                onQuestionIndexChange={setPreviewIndex}
                variant={previewVariant}
                subject={category?.name ?? ""}
              />
              <div className="flex justify-center gap-1" role="group" aria-label="Preview question">
                {preview.set.questions.map((question, i) => (
                  <Button
                    key={question.id}
                    type="button"
                    size="sm"
                    variant={i === previewIndex ? "default" : "outline"}
                    onClick={() => setPreviewIndex(i)}
                  >
                    {i + 1}
                  </Button>
                ))}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
