import { useCallback, useEffect, useRef } from "react";
import { PREVIEW_MESSAGE, type PreviewPayload } from "@/lib/admin/previewProtocol";

type Props = PreviewPayload & {
  width: number;
  onQuestionIndexChange: (index: number) => void;
};

/** The real student page layout at a phone or tablet width, fed the draft that is being edited. */
export function DevicePreview({ width, onQuestionIndexChange, set, questionIndex, variant, subject }: Props) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const latest = useRef<PreviewPayload>({ set, questionIndex, variant, subject });
  latest.current = { set, questionIndex, variant, subject };

  const send = useCallback(() => {
    frameRef.current?.contentWindow?.postMessage(
      { type: PREVIEW_MESSAGE.draft, payload: latest.current },
      window.location.origin,
    );
  }, []);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frameRef.current?.contentWindow) return;
      const data = event.data as { type?: string; index?: number } | null;
      if (data?.type === PREVIEW_MESSAGE.ready) send();
      if (data?.type === PREVIEW_MESSAGE.index && typeof data.index === "number") onQuestionIndexChange(data.index);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [onQuestionIndexChange, send]);

  // Re-send whenever the draft, question or view changes (the iframe ignores repeats cheaply).
  useEffect(() => {
    send();
  }, [send, set, questionIndex, variant, subject]);

  return (
    <div className="flex justify-center rounded-lg border border-dashed border-border bg-muted/30 p-4" data-testid="device-preview">
      <iframe
        ref={frameRef}
        title={`Student preview, ${width}px wide`}
        src="/admin/preview-frame"
        style={{ width, maxWidth: "100%", height: "78vh", boxSizing: "content-box" }}
        className="rounded-xl border border-border bg-background shadow-md"
      />
    </div>
  );
}
