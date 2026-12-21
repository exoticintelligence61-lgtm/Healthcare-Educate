import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Loader2, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { usePracticeProgressSummary } from "@/hooks/use-practice-progress";
import { useAdminQuestionSets, useDeleteAdminQuestionSet, usePublishAdminQuestionSet } from "@/hooks/use-admin-question-bank";

const ALL = "all";

export default function QuestionBankList() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [categoryId, setCategoryId] = useState(ALL);
  const [subcategoryId, setSubcategoryId] = useState(ALL);

  const catalog = usePracticeProgressSummary();
  const sets = useAdminQuestionSets({
    categoryId: categoryId === ALL ? undefined : categoryId,
    subcategoryId: subcategoryId === ALL ? undefined : subcategoryId,
  });
  const publish = usePublishAdminQuestionSet();
  const remove = useDeleteAdminQuestionSet();
  const [toDelete, setToDelete] = useState<{ id: number; title: string } | null>(null);

  const categories = catalog.data?.categories ?? [];
  const subcategories = categories.find((c) => c.id === categoryId)?.subcategories ?? [];
  const nameOf = (catId: string, subId: string) => {
    const category = categories.find((c) => c.id === catId);
    return `${category?.name ?? catId} › ${category?.subcategories.find((s) => s.id === subId)?.name ?? subId}`;
  };

  return (
    <DashboardLayout>
      <div className="max-w-[1100px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-foreground">Question bank editor</h1>
            <p className="text-sm text-muted-foreground">
              Open a set to edit it exactly as students see it. Saving updates the question bank straight away.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" asChild>
              <Link href="/admin/question-bank/import">
                <Upload className="mr-2 h-4 w-4" /> Import from Word
              </Link>
            </Button>
            <Button asChild>
              <Link href="/admin/question-bank/new">
                <Plus className="mr-2 h-4 w-4" /> New question set
              </Link>
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <Select
            value={categoryId}
            onValueChange={(value) => {
              setCategoryId(value);
              setSubcategoryId(ALL);
            }}
          >
            <SelectTrigger className="w-56" aria-label="Filter by subject">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All subjects</SelectItem>
              {categories.map((category) => (
                <SelectItem key={category.id} value={category.id}>
                  {category.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={subcategoryId} onValueChange={setSubcategoryId} disabled={categoryId === ALL}>
            <SelectTrigger className="w-64" aria-label="Filter by topic">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All topics</SelectItem>
              {subcategories.map((subcategory) => (
                <SelectItem key={subcategory.id} value={subcategory.id}>
                  {subcategory.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {sets.isLoading && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading question sets…
          </p>
        )}
        {sets.error && (
          <p role="alert" className="text-sm text-destructive">
            {sets.error instanceof Error ? sets.error.message : "Could not load question sets."}
          </p>
        )}
        {sets.data && sets.data.questionSets.length === 0 && (
          <p className="rounded-md border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
            No question sets here yet.
          </p>
        )}

        {sets.data && sets.data.questionSets.length > 0 && (
          <div className="overflow-hidden rounded-lg border border-border bg-card">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-medium">Set</th>
                  <th className="hidden px-4 py-2 font-medium md:table-cell">Topic</th>
                  <th className="px-4 py-2 font-medium">Questions</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                  <th className="hidden px-4 py-2 font-medium lg:table-cell">Updated</th>
                  <th className="px-4 py-2" />
                </tr>
              </thead>
              <tbody>
                {sets.data.questionSets.map((set) => (
                  <tr key={set.id} className="border-t border-border/60 hover:bg-muted/30">
                    <td className="px-4 py-3 font-medium">
                      <Link href={`/admin/question-bank/${set.id}`} className="hover:underline">
                        {set.title}
                      </Link>
                    </td>
                    <td className="hidden px-4 py-3 text-muted-foreground md:table-cell">{nameOf(set.categoryId, set.subcategoryId)}</td>
                    <td className="px-4 py-3">{set.questionCount}</td>
                    <td className="px-4 py-3">
                      <label className="flex items-center gap-2">
                        <Switch
                          checked={set.isPublished}
                          disabled={publish.isPending}
                          aria-label={`${set.isPublished ? "Hide" : "Publish"} ${set.title}`}
                          onCheckedChange={(isPublished) =>
                            publish.mutate(
                              { id: set.id, isPublished },
                              {
                                onSuccess: () =>
                                  toast({ title: isPublished ? "Published to students" : "Hidden from students", description: set.title }),
                                onError: (error) =>
                                  toast({ variant: "destructive", title: "Could not change status", description: error instanceof Error ? error.message : undefined }),
                              },
                            )
                          }
                        />
                        <Badge variant={set.isPublished ? "default" : "secondary"}>{set.isPublished ? "Published" : "Hidden"}</Badge>
                      </label>
                    </td>
                    <td className="hidden px-4 py-3 text-muted-foreground lg:table-cell">{new Date(set.updatedAt).toLocaleString()}</td>
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" variant="outline" onClick={() => setLocation(`/admin/question-bank/${set.id}`)}>
                        <Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="ml-2 text-destructive hover:text-destructive"
                        aria-label={`Delete ${set.title}`}
                        onClick={() => setToDelete({ id: set.id, title: set.title })}
                      >
                        <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Delete
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <AlertDialog open={toDelete !== null} onOpenChange={(open) => !open && !remove.isPending && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this question set?</AlertDialogTitle>
            <AlertDialogDescription>
              “{toDelete?.title}” and all its questions will be permanently deleted. This can't be undone. If students
              have already used it, it can't be deleted; hide it instead.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={remove.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={remove.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(event) => {
                event.preventDefault();
                if (!toDelete) return;
                remove.mutate(toDelete.id, {
                  onSuccess: () => {
                    toast({ title: "Deleted", description: toDelete.title });
                    setToDelete(null);
                  },
                  onError: (error) => {
                    toast({ variant: "destructive", title: "Could not delete", description: error instanceof Error ? error.message : undefined });
                    setToDelete(null);
                  },
                });
              }}
            >
              {remove.isPending ? "Deleting…" : "Delete permanently"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
}
