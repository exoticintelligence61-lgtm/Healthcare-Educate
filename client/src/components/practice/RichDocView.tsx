import { useMemo } from "react";
import { renderToReactElement } from "@tiptap/static-renderer/pm/react";
import type { RichDoc } from "@shared/models/practice";
import { richTextToPlain } from "@shared/richText";
import { richExtensions } from "@/lib/rich/extensions";
import { RichImage, type RichImageAlign } from "@/components/practice/RichImage";
import { RichMath } from "@/components/practice/RichMath";

const nodeMapping = {
  qbImage: ({ node }: { node: { attrs: Record<string, unknown> } }) => (
    <RichImage
      src={String(node.attrs.src ?? "")}
      alt={String(node.attrs.alt ?? "")}
      width={typeof node.attrs.width === "number" ? node.attrs.width : null}
      align={(node.attrs.align as RichImageAlign) ?? "center"}
    />
  ),
  mathInline: ({ node }: { node: { attrs: Record<string, unknown> } }) => (
    <RichMath latex={String(node.attrs.latex ?? "")} display={false} />
  ),
  mathBlock: ({ node }: { node: { attrs: Record<string, unknown> } }) => (
    <RichMath latex={String(node.attrs.latex ?? "")} display />
  ),
};

/**
 * Read-only drawing of a rich-text document: what students see. It builds from the same extension
 * list as the editor, so formatting can't differ. A malformed document degrades to its plain text
 * instead of breaking the page.
 */
export function RichDocView({ doc, className }: { doc: RichDoc; className?: string }) {
  const element = useMemo(() => {
    try {
      return renderToReactElement({ extensions: richExtensions, content: doc, options: { nodeMapping } });
    } catch {
      return <p className="whitespace-pre-line">{richTextToPlain(doc)}</p>;
    }
  }, [doc]);

  return <div className={`qb-rich ${className ?? ""}`.trim()}>{element}</div>;
}
