import type { Editor } from "@tiptap/core";

/** Uploads `file` and inserts it at the cursor as a centred image. */
export async function insertImageFile(
  editor: Editor,
  file: File,
  upload: (file: File) => Promise<string>,
): Promise<void> {
  const src = await upload(file);
  editor.chain().focus().insertQbImage({ src, alt: "", width: null, align: "center" }).run();
}

/** Uploads `file` and swaps it into the selected image, keeping its size and position. */
export async function replaceSelectedImage(
  editor: Editor,
  file: File,
  upload: (file: File) => Promise<string>,
): Promise<void> {
  const src = await upload(file);
  editor.chain().focus().updateAttributes("qbImage", { src }).run();
}
