import { useRef, type PointerEvent as ReactPointerEvent } from "react";
import { MIN_IMAGE_WIDTH } from "@shared/richText";

export type ImageAlign = "left" | "center" | "right";
export type HandleSide = "left" | "right";

/**
 * Drag-to-resize for an image box inside a column. The width is reported as a percentage of the
 * column (5-100). A centred image grows on both sides at once, so its dragged edge moves half as
 * far as the pointer. Left- and right-aligned images only grow away from their pinned side.
 */
export function useImageResize(align: ImageAlign, onResize?: (widthPercent: number) => void) {
  const boxRef = useRef<HTMLElement | null>(null);

  const startResize = (event: ReactPointerEvent, side: HandleSide) => {
    const box = boxRef.current;
    const column = box?.parentElement;
    if (!box || !column || !onResize) return;
    event.preventDefault();
    event.stopPropagation();

    const startX = event.clientX;
    const startWidth = box.getBoundingClientRect().width;
    const columnWidth = column.getBoundingClientRect().width;
    const factor = align === "center" ? 2 : 1;
    const sign = side === "right" ? 1 : -1;

    const move = (moveEvent: PointerEvent) => {
      const next = startWidth + sign * (moveEvent.clientX - startX) * factor;
      const percent = Math.round((next / columnWidth) * 100);
      onResize(Math.min(100, Math.max(MIN_IMAGE_WIDTH, percent)));
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
  };

  const handleSides: HandleSide[] =
    align === "left" ? ["right"] : align === "right" ? ["left"] : ["left", "right"];

  return { boxRef, startResize, handleSides };
}
