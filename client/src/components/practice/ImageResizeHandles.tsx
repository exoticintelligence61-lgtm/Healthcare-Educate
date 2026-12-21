import type { PointerEvent as ReactPointerEvent } from "react";
import type { HandleSide } from "@/lib/rich/useImageResize";

/** Drag handles on the bottom corners of an image the author has selected. */
export function ImageResizeHandles({
  sides,
  onStart,
}: {
  sides: HandleSide[];
  onStart: (event: ReactPointerEvent, side: HandleSide) => void;
}) {
  return (
    <>
      {sides.map((side) => (
        <span
          key={side}
          role="separator"
          aria-label={`Resize image from the ${side}`}
          onPointerDown={(event) => onStart(event, side)}
          className={`absolute -bottom-1.5 h-3.5 w-3.5 rounded-sm border-2 border-white bg-primary shadow ${
            side === "left" ? "-left-1.5 cursor-nesw-resize" : "-right-1.5 cursor-nwse-resize"
          }`}
        />
      ))}
    </>
  );
}
