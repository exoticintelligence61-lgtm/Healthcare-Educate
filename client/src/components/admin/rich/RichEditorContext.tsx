import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import type { Editor } from "@tiptap/core";

type RichEditorContextValue = {
  /** The field the author last clicked into; the toolbar acts on it. */
  activeEditor: Editor | null;
  setActiveEditor: (editor: Editor | null) => void;
  /** Uploads an image and resolves to its https URL. Omit to disable image upload. */
  uploadImage?: (file: File) => Promise<string>;
};

const RichEditorContext = createContext<RichEditorContextValue>({
  activeEditor: null,
  setActiveEditor: () => {},
});

/**
 * One toolbar serves every editable field on the page (like a word processor's ribbon): fields
 * register themselves as active when focused, and the toolbar formats whichever is active.
 */
export function RichEditorProvider({
  children,
  uploadImage,
}: {
  children: ReactNode;
  uploadImage?: (file: File) => Promise<string>;
}) {
  const [activeEditor, setActiveEditor] = useState<Editor | null>(null);
  const value = useMemo(
    () => ({ activeEditor, setActiveEditor, uploadImage }),
    [activeEditor, uploadImage],
  );
  return <RichEditorContext.Provider value={value}>{children}</RichEditorContext.Provider>;
}

export function useRichEditorContext() {
  return useContext(RichEditorContext);
}
