import { analyzeImportLayout } from "@/lib/admin/admin-api";
import type { AnalyzeLayout } from "./parseQuestionDoc";

/** Pictures are only needed for the AI to recognise what they show, so send small copies. */
async function shrink(dataUrl: string): Promise<string | undefined> {
  try {
    const image = new Image();
    image.src = dataUrl;
    await image.decode();
    const scale = Math.min(1, 512 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.75);
  } catch {
    return undefined;
  }
}

export const analyzeLayout: AnalyzeLayout = async (request) => {
  const units = await Promise.all(
    request.units.map(async (unit) => (unit.image ? { ...unit, image: await shrink(unit.image) } : unit)),
  );
  const { layout } = await analyzeImportLayout({ ...request, units });
  return layout;
};
