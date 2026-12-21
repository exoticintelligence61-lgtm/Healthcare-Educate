import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { useRichEditorContext } from "@/components/admin/rich/RichEditorContext";

/** Uploads one image through the page's uploader, showing a toast if it fails. */
export function useImageUploader() {
  const { uploadImage } = useRichEditorContext();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);

  const upload = async (file: File): Promise<string | null> => {
    if (!uploadImage) return null;
    setBusy(true);
    try {
      return await uploadImage(file);
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Image upload failed",
        description: error instanceof Error ? error.message : "Try again.",
      });
      return null;
    } finally {
      setBusy(false);
    }
  };

  return { upload, busy, canUpload: Boolean(uploadImage) };
}
