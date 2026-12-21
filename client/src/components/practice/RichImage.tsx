import { useState } from "react";
import { ZoomIn } from "lucide-react";
import { ImageLightbox } from "@/components/practice/ImageLightbox";
import { ImageResizeHandles } from "@/components/practice/ImageResizeHandles";
import { useImageResize } from "@/lib/rich/useImageResize";

export type RichImageAlign = "left" | "center" | "right";

type RichImageProps = {
  src: string;
  alt: string;
  /** Percentage of the column width. null = natural size, capped by the column. */
  width: number | null;
  align: RichImageAlign;
  /** Editor mode: no lightbox, shows resize handles while selected. */
  editable?: boolean;
  selected?: boolean;
  onResize?: (widthPercent: number) => void;
};

const JUSTIFY = { left: "flex-start", center: "center", right: "flex-end" } as const;

/**
 * An image inside authored text. The student view and the editor both draw it with this
 * component, so size and position can't differ between them. Students can click it to enlarge.
 */
export function RichImage({ src, alt, width, align, editable = false, selected = false, onResize }: RichImageProps) {
  const [open, setOpen] = useState(false);
  const { boxRef, startResize, handleSides } = useImageResize(align, onResize);

  const imageClass = width
    ? "block h-auto w-full rounded-md border border-border bg-white"
    : "block h-auto max-h-[28rem] w-auto max-w-full rounded-md border border-border bg-white object-contain";

  return (
    <div className="qb-image" style={{ display: "flex", justifyContent: JUSTIFY[align] }}>
      <div
        ref={boxRef as React.RefObject<HTMLDivElement>}
        className={selected ? "relative max-w-full ring-2 ring-primary ring-offset-2" : "relative max-w-full"}
        style={width ? { width: `${width}%` } : undefined}
      >
        {editable ? (
          <>
            <img src={src} alt={alt} draggable={false} className={imageClass} />
            {selected && <ImageResizeHandles sides={handleSides} onStart={startResize} />}
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="group relative block w-full cursor-zoom-in"
              aria-label={`Enlarge image: ${alt || "figure"}`}
            >
              <img
                src={src}
                alt={alt}
                loading="lazy"
                draggable={false}
                onContextMenu={(event) => event.preventDefault()}
                className={imageClass}
              />
              <span className="absolute right-2 top-2 rounded bg-background/80 p-1 opacity-0 transition-opacity group-hover:opacity-100">
                <ZoomIn className="h-4 w-4 text-muted-foreground" />
              </span>
            </button>
            <ImageLightbox open={open} onOpenChange={setOpen} src={src} alt={alt} />
          </>
        )}
      </div>
    </div>
  );
}
