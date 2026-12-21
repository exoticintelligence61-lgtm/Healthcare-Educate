import type { EditableSet } from "@/lib/admin/editorState";

/** Messages between the editor window and its preview iframe (same origin only). */
export const PREVIEW_MESSAGE = {
  ready: "qb-preview-ready",
  draft: "qb-preview-draft",
  index: "qb-preview-index",
} as const;

export type PreviewPayload = {
  set: EditableSet;
  questionIndex: number;
  variant: "answer" | "review";
  subject: string;
};

export type DeviceId = "desktop" | "tablet" | "phone";

export const DEVICES: Array<{ id: DeviceId; label: string; width: number | null }> = [
  { id: "desktop", label: "Desktop", width: null },
  { id: "tablet", label: "Tablet", width: 820 },
  { id: "phone", label: "Phone", width: 390 },
];
