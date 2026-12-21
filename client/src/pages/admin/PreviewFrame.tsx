import { useEffect, useState } from "react";
import { StudentPreview } from "@/components/admin/editor/StudentPreview";
import type { EditableSet } from "@/lib/admin/editorState";
import { PREVIEW_MESSAGE, type PreviewPayload } from "@/lib/admin/previewProtocol";

/**
 * Rendered inside the editor's phone / tablet preview iframe. The student layout switches on the
 * browser width, so a narrow iframe is the only honest way to show it. This page holds no data of
 * its own: it draws whatever draft the editor window sends it, and only trusts its own origin.
 */
export default function PreviewFrame() {
  const [payload, setPayload] = useState<PreviewPayload | null>(null);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== window.parent) return;
      const data = event.data as { type?: string; payload?: PreviewPayload } | null;
      if (data?.type === PREVIEW_MESSAGE.draft && data.payload) setPayload(data.payload);
    };
    window.addEventListener("message", onMessage);
    window.parent.postMessage({ type: PREVIEW_MESSAGE.ready }, window.location.origin);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  if (!payload) {
    return <div className="p-6 text-sm text-muted-foreground">Loading preview…</div>;
  }

  const set: EditableSet = payload.set;
  return (
    <div className="min-h-screen bg-background px-3 py-4 text-foreground" data-testid="preview-frame">
      <StudentPreview
        set={set}
        questionIndex={Math.min(payload.questionIndex, set.questions.length - 1)}
        onQuestionIndexChange={(index) =>
          window.parent.postMessage({ type: PREVIEW_MESSAGE.index, index }, window.location.origin)
        }
        variant={payload.variant}
        subject={payload.subject}
      />
    </div>
  );
}
