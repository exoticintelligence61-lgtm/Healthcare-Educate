import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Loader2 } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { usePracticeProgressSummary } from "@/hooks/use-practice-progress";
import { useCreateAdminQuestionSet } from "@/hooks/use-admin-question-bank";
import { blankQuestion } from "@/lib/admin/editorState";

export default function NewQuestionSet() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const catalog = usePracticeProgressSummary();
  const create = useCreateAdminQuestionSet();
  const [categoryId, setCategoryId] = useState("");
  const [subcategoryId, setSubcategoryId] = useState("");
  const [title, setTitle] = useState("");

  const categories = catalog.data?.categories ?? [];
  const subcategories = categories.find((c) => c.id === categoryId)?.subcategories ?? [];
  const ready = categoryId && subcategoryId && title.trim();

  return (
    <DashboardLayout>
      <div className="max-w-xl mx-auto px-4 py-10 space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">New question set</h1>
          <p className="text-sm text-muted-foreground">
            It starts hidden from students, with one question to edit. Publish it when it's ready.
          </p>
        </div>

        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!ready) return;
            create.mutate(
              {
                categoryId,
                subcategoryId,
                title: title.trim(),
                isPublished: false,
                stem: [{ type: "text", value: "Write the passage here." }],
                questions: [blankQuestion("q1")],
              },
              {
                onSuccess: ({ questionSet }) => setLocation(`/admin/question-bank/${questionSet.id}`),
                onError: (error) =>
                  toast({ variant: "destructive", title: "Could not create the set", description: error instanceof Error ? error.message : undefined }),
              },
            );
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="new-set-subject">Subject</Label>
            <Select
              value={categoryId}
              onValueChange={(value) => {
                setCategoryId(value);
                setSubcategoryId("");
              }}
            >
              <SelectTrigger id="new-set-subject">
                <SelectValue placeholder="Choose a subject" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((category) => (
                  <SelectItem key={category.id} value={category.id}>
                    {category.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new-set-topic">Topic</Label>
            <Select value={subcategoryId} onValueChange={setSubcategoryId} disabled={!categoryId}>
              <SelectTrigger id="new-set-topic">
                <SelectValue placeholder="Choose a topic" />
              </SelectTrigger>
              <SelectContent>
                {subcategories.map((subcategory) => (
                  <SelectItem key={subcategory.id} value={subcategory.id}>
                    {subcategory.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new-set-title">Title</Label>
            <Input id="new-set-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Enzyme kinetics: Michaelis–Menten" />
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={!ready || create.isPending}>
              {create.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create and start editing
            </Button>
            <Button type="button" variant="outline" asChild>
              <Link href="/admin/question-bank">Cancel</Link>
            </Button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}
