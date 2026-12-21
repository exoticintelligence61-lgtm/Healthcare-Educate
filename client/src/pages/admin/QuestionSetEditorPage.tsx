import { useState } from "react";
import { Link, useLocation, useParams } from "wouter";
import { Loader2 } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { usePracticeProgressSummary } from "@/hooks/use-practice-progress";
import { useAdminQuestionSet, useSaveAdminQuestionSet } from "@/hooks/use-admin-question-bank";
import { RichEditorProvider } from "@/components/admin/rich/RichEditorContext";
import { SetEditor } from "@/components/admin/editor/SetEditor";
import { uploadQuestionImage } from "@/lib/admin/uploadImage";

export default function QuestionSetEditorPage() {
  const { setId } = useParams<{ setId: string }>();
  const [, setLocation] = useLocation();
  const id = /^\d+$/.test(setId ?? "") ? Number.parseInt(setId as string, 10) : undefined;

  const detail = useAdminQuestionSet(id);
  const catalog = usePracticeProgressSummary();
  const save = useSaveAdminQuestionSet(id ?? 0);
  // Remounting the editor is how "load the latest version" replaces everything the author had open.
  const [mountKey, setMountKey] = useState(0);

  if (id === undefined || detail.error) {
    return (
      <DashboardLayout>
        <div className="max-w-md mx-auto py-24 text-center space-y-4">
          <h1 className="text-xl font-semibold">We couldn't open this question set</h1>
          <p className="text-sm text-muted-foreground">
            {detail.error instanceof Error ? detail.error.message : "The link isn't a valid question set."}
          </p>
          <Button variant="outline" asChild>
            <Link href="/admin/question-bank">Back to all sets</Link>
          </Button>
        </div>
      </DashboardLayout>
    );
  }

  if (!detail.data) {
    return (
      <DashboardLayout>
        <div className="max-w-md mx-auto py-24 text-center text-sm text-muted-foreground flex items-center justify-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading question set…
        </div>
      </DashboardLayout>
    );
  }

  const { questionSet, answerCounts } = detail.data;
  const category = catalog.data?.categories.find((c) => c.id === questionSet.categoryId);
  const subcategory = category?.subcategories.find((s) => s.id === questionSet.subcategoryId);

  return (
    <DashboardLayout>
      <RichEditorProvider uploadImage={uploadQuestionImage}>
        <SetEditor
          key={`${id}:${mountKey}`}
          setId={id}
          categoryName={category?.name ?? questionSet.categoryId}
          subcategoryName={subcategory?.name ?? questionSet.subcategoryId}
          initial={{
            set: {
              title: questionSet.title,
              isPublished: questionSet.isPublished,
              stem: questionSet.stem,
              questions: questionSet.questions,
            },
            updatedAt: questionSet.updatedAt,
            answerCounts,
          }}
          onSave={(input) => save.mutateAsync(input)}
          onReloadLatest={async () => {
            await detail.refetch();
            setMountKey((key) => key + 1);
          }}
          onBack={() => setLocation("/admin/question-bank")}
        />
      </RichEditorProvider>
    </DashboardLayout>
  );
}
