import { useState } from "react";
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from "@tiptap/react";
import { RichImage, type RichImageAlign } from "@/components/practice/RichImage";
import { RichMath } from "@/components/practice/RichMath";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { MathEditor } from "@/components/admin/rich/MathEditor";
import { MathBlock, MathInline } from "@/lib/rich/math";
import { QbImage } from "@/lib/rich/qbImage";
import { richExtensions } from "@/lib/rich/extensions";

/** Same `RichImage` the student view draws, plus resize handles while selected. */
function QbImageView({ node, selected, updateAttributes }: NodeViewProps) {
  return (
    <NodeViewWrapper className="qb-image-node" data-drag-handle>
      <RichImage
        src={String(node.attrs.src ?? "")}
        alt={String(node.attrs.alt ?? "")}
        width={typeof node.attrs.width === "number" ? node.attrs.width : null}
        align={(node.attrs.align as RichImageAlign) ?? "center"}
        editable
        selected={selected}
        onResize={(width) => updateAttributes({ width })}
      />
    </NodeViewWrapper>
  );
}

function MathView({ node, selected, updateAttributes, display }: NodeViewProps & { display: boolean }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(String(node.attrs.latex ?? ""));
  const Anchor = display ? "div" : "span";

  return (
    <NodeViewWrapper as={display ? "div" : "span"} className={display ? "qb-math-block" : "qb-math-inline"}>
      <Popover
        open={open}
        onOpenChange={(next) => {
          if (next) setDraft(String(node.attrs.latex ?? ""));
          setOpen(next);
        }}
      >
        <PopoverAnchor asChild>
          <Anchor
            role="button"
            title="Double-click to edit equation"
            onDoubleClick={() => {
              setDraft(String(node.attrs.latex ?? ""));
              setOpen(true);
            }}
            className={`cursor-pointer rounded ${
              selected ? "bg-primary/15 ring-1 ring-primary" : "hover:bg-primary/10"
            }`}
          >
            <RichMath latex={String(node.attrs.latex ?? "")} display={display} />
          </Anchor>
        </PopoverAnchor>
        <PopoverContent className="w-96" align="start">
          <MathEditor
            value={draft}
            onChange={setDraft}
            display={display}
            applyLabel="Update"
            onApply={() => {
              const latex = draft.trim();
              if (!latex) return;
              updateAttributes({ latex });
              setOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>
    </NodeViewWrapper>
  );
}

const QbImageEditable = QbImage.extend({
  addNodeView() {
    return ReactNodeViewRenderer(QbImageView);
  },
});

const MathInlineEditable = MathInline.extend({
  addNodeView() {
    return ReactNodeViewRenderer((props: NodeViewProps) => <MathView {...props} display={false} />);
  },
});

const MathBlockEditable = MathBlock.extend({
  addNodeView() {
    return ReactNodeViewRenderer((props: NodeViewProps) => <MathView {...props} display />);
  },
});

const INTERACTIVE_NODES = new Set(["qbImage", "mathInline", "mathBlock"]);

/** The editing schema: the shared extension list with interactive views for images and equations. */
export const editableRichExtensions = [
  ...richExtensions.filter((extension) => !INTERACTIVE_NODES.has(extension.name)),
  QbImageEditable,
  MathInlineEditable,
  MathBlockEditable,
];
