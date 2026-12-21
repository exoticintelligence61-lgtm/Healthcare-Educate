import { useEffect, useMemo, useRef } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import type { Editor } from "@tiptap/core";
import type { RichDoc, RichText } from "@shared/models/practice";
import { useToast } from "@/hooks/use-toast";
import { fromLegacy, type LegacyFormat } from "@/lib/rich/fromLegacy";
import { insertImageFile } from "@/lib/rich/insertImage";
import { editableRichExtensions } from "@/components/admin/rich/NodeViews";
import { useRichEditorContext } from "@/components/admin/rich/RichEditorContext";

type RichEditorFieldProps = {
  value: RichText;
  /** Called with the full document on every edit. The first edit converts a legacy string. */
  onChange: (doc: RichDoc) => void;
  /** How to read a legacy string when it is first opened for editing. */
  legacyFormat?: LegacyFormat;
  /** Same classes the student view puts around this text, so type size and colour match. */
  className?: string;
  ariaLabel?: string;
};

function toDoc(value: RichText, format: LegacyFormat): RichDoc {
  return typeof value === "string" ? fromLegacy(value, format) : value;
}

/**
 * Click-to-edit text. It is the same text the student sees, drawn from the same extensions and
 * `.qb-rich` styles, with the cursor in it. Formatting comes from the shared `RichToolbar`.
 */
export function RichEditorField({
  value,
  onChange,
  legacyFormat = "plain",
  className,
  ariaLabel,
}: RichEditorFieldProps) {
  const { setActiveEditor, activeEditor, uploadImage } = useRichEditorContext();
  const { toast } = useToast();

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const uploadRef = useRef(uploadImage);
  uploadRef.current = uploadImage;
  const editorRef = useRef<Editor | null>(null);
  // The value this field last emitted or applied. An incoming value that is identical is ours.
  const appliedRef = useRef<RichText>(value);

  const initialContent = useMemo(() => toDoc(value, legacyFormat), []); // eslint-disable-line react-hooks/exhaustive-deps

  const insertFirstImage = (files: File[]): boolean => {
    const image = files.find((file) => file.type.startsWith("image/"));
    const upload = uploadRef.current;
    const target = editorRef.current;
    if (!image || !upload || !target) return false;
    insertImageFile(target, image, upload).catch((error: unknown) =>
      toast({
        variant: "destructive",
        title: "Image upload failed",
        description: error instanceof Error ? error.message : "Try again.",
      }),
    );
    return true;
  };

  const editor = useEditor({
    extensions: editableRichExtensions,
    content: initialContent,
    editorProps: {
      attributes: {
        class: "qb-rich qb-rich-editable",
        ...(ariaLabel ? { "aria-label": ariaLabel } : {}),
      },
      handlePaste: (_view, event) => {
        const files = Array.from(event.clipboardData?.files ?? []);
        if (files.length === 0 || !insertFirstImage(files)) return false;
        event.preventDefault();
        return true;
      },
      handleDrop: (_view, event) => {
        const files = Array.from((event as DragEvent).dataTransfer?.files ?? []);
        if (files.length === 0 || !insertFirstImage(files)) return false;
        event.preventDefault();
        return true;
      },
    },
    onUpdate: ({ editor: updated }) => {
      const doc = updated.getJSON() as RichDoc;
      appliedRef.current = doc;
      onChangeRef.current(doc);
    },
    onFocus: ({ editor: focused }) => setActiveEditor(focused),
  });
  editorRef.current = editor;

  // Pick up changes made elsewhere (moving or restoring content, set-level undo). A value that is
  // identical to what this field itself last emitted is just our own edit coming back, so typing
  // is never interrupted.
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    if (value === appliedRef.current) return;
    appliedRef.current = value;
    editor.commands.setContent(toDoc(value, legacyFormat), { emitUpdate: false });
  }, [value, editor, legacyFormat]);

  // Release the toolbar if this field goes away while it is the active one. Reads the active
  // editor through a ref so the cleanup only runs on unmount, not whenever focus moves.
  const activeEditorRef = useRef(activeEditor);
  activeEditorRef.current = activeEditor;
  useEffect(() => {
    return () => {
      if (editor && activeEditorRef.current === editor) setActiveEditor(null);
    };
  }, [editor, setActiveEditor]);

  return (
    <div className={className}>
      <EditorContent editor={editor} />
    </div>
  );
}
