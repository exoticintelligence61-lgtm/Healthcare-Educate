import { useState } from "react";
import { History, Loader2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import {
  useQuestionSetRevision,
  useQuestionSetRevisions,
  useRestoreQuestionSetRevision,
} from "@/hooks/use-admin-question-bank";
import { StudentPreview } from "@/components/admin/editor/StudentPreview";

type Props = {
  setId: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Version stamp the editor last loaded or saved; restoring is refused if someone else saved since. */
  serverUpdatedAt: string;
  hasUnsavedChanges: boolean;
  subject: string;
  /** Called after a restore so the editor reloads the restored content. */
  onRestored: () => void;
};

function formatWhen(iso: string) {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

/** Every save keeps the version it replaced. This lists them, previews one as a student, and restores. */
export function RevisionsDrawer({ setId, open, onOpenChange, serverUpdatedAt, hasUnsavedChanges, subject, onRestored }: Props) {
  const { toast } = useToast();
  const revisions = useQuestionSetRevisions(setId, open);
  const restore = useRestoreQuestionSetRevision(setId);
  const [previewId, setPreviewId] = useState<number | null>(null);
  const [restoreId, setRestoreId] = useState<number | null>(null);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [previewVariant, setPreviewVariant] = useState<"answer" | "review">("review");
  const preview = useQuestionSetRevision(setId, previewId);
  const revisionData = preview.data?.revision;

  const doRestore = async () => {
    if (restoreId === null) return;
    const revisionId = restoreId;
    setRestoreId(null);
    try {
      await restore.mutateAsync({ revisionId, expectedUpdatedAt: serverUpdatedAt });
      toast({ title: "Version restored. Students see it now." });
      setPreviewId(null);
      onOpenChange(false);
      onRestored();
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Couldn't restore that version",
        description: error instanceof Error ? error.message : "Try again.",
      });
    }
  };

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="flex w-full flex-col gap-0 sm:max-w-md" data-testid="revisions-drawer">
          <SheetHeader className="pb-3">
            <SheetTitle className="flex items-center gap-2">
              <History className="h-4 w-4" /> Version history
            </SheetTitle>
            <SheetDescription>
              Each save keeps the version it replaced. Restoring one is a new save, so it can be undone too.
            </SheetDescription>
          </SheetHeader>
          {hasUnsavedChanges && (
            <p className="mb-3 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs" role="note">
              You have unsaved changes. Save them (or reload) before restoring, or they will be lost.
            </p>
          )}
          <div className="-mx-1 flex-1 space-y-2 overflow-y-auto px-1">
            {revisions.isLoading && (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading versions…
              </p>
            )}
            {revisions.error && (
              <p className="text-sm text-destructive">
                {revisions.error instanceof Error ? revisions.error.message : "Couldn't load versions."}
              </p>
            )}
            {revisions.data && revisions.data.revisions.length === 0 && (
              <p className="text-sm text-muted-foreground">No earlier versions yet. They appear after the first save.</p>
            )}
            {revisions.data?.revisions.map((revision) => (
              <div key={revision.id} className="rounded-md border border-border p-3" data-testid="revision-row">
                <p className="text-sm font-medium">{formatWhen(revision.createdAt)}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {revision.title} · {revision.questionCount} question{revision.questionCount === 1 ? "" : "s"}
                  {revision.editedBy ? ` · replaced by ${revision.editedBy.username}` : ""}
                </p>
                <div className="mt-2 flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => { setPreviewIndex(0); setPreviewId(revision.id); }}>
                    Preview
                  </Button>
                  <Button size="sm" variant="ghost" disabled={restore.isPending} onClick={() => setRestoreId(revision.id)}>
                    <RotateCcw className="mr-1 h-3.5 w-3.5" /> Restore
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </SheetContent>
      </Sheet>

      <Dialog open={previewId !== null} onOpenChange={(next) => !next && setPreviewId(null)}>
        <DialogContent className="max-h-[92vh] max-w-[1200px] overflow-y-auto" data-testid="revision-preview">
          <DialogHeader>
            <DialogTitle>
              {revisionData ? `Version from ${formatWhen(revisionData.createdAt)}` : "Loading version…"}
            </DialogTitle>
            <DialogDescription>How students saw this version. Nothing here is saved.</DialogDescription>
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
          {preview.isLoading && <Loader2 className="h-5 w-5 animate-spin" />}
          {revisionData && (
            <StudentPreview
              set={{ title: revisionData.title, isPublished: true, stem: revisionData.stem, questions: revisionData.questions }}
              questionIndex={Math.min(previewIndex, revisionData.questions.length - 1)}
              onQuestionIndexChange={setPreviewIndex}
              variant={previewVariant}
              subject={subject}
            />
          )}
          {revisionData && (
            <div className="flex justify-end">
              <Button onClick={() => setRestoreId(revisionData.id)}>
                <RotateCcw className="mr-1 h-4 w-4" /> Restore this version
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={restoreId !== null} onOpenChange={(next) => !next && setRestoreId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Restore this version?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                <p>The current version is kept in the history, and the restored one goes live for students straight away.</p>
                {hasUnsavedChanges && <p className="font-medium text-foreground">Your unsaved changes in the editor will be lost.</p>}
                <p>If the old version has a different answer key, students' answers are re-marked to match.</p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void doRestore()}>Restore</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
