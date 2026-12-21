import StarterKit from "@tiptap/starter-kit";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import TextAlign from "@tiptap/extension-text-align";
import { Color, FontSize, TextStyle } from "@tiptap/extension-text-style";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import type { Extensions } from "@tiptap/core";
import { NodeSelection } from "@tiptap/pm/state";
import { BlockLayout } from "./blockLayout";
import { MathBlock, MathInline } from "./math";
import { QbImage } from "./qbImage";

/**
 * Table whose `insertTable` never replaces a selected image or equation: it starts a new paragraph
 * after the selected node first (same rule as the other insert commands).
 */
const SafeTable = Table.configure({ resizable: false }).extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      /** A table used for layout (e.g. a passage with a line-number column): no cell borders. */
      borderless: {
        default: false,
        parseHTML: (element) => element.getAttribute("data-borderless") === "true",
        renderHTML: (attributes) => (attributes.borderless ? { "data-borderless": "true" } : {}),
      },
    };
  },
  addCommands() {
    const parent = this.parent?.();
    return {
      ...parent,
      insertTable:
        (options) =>
        (props) => {
          const { selection } = props.state;
          if (selection instanceof NodeSelection) {
            props.commands.insertContentAt(selection.to, { type: "paragraph" });
          }
          return parent!.insertTable!(options)(props);
        },
    };
  },
});

/**
 * The rich-text schema: the only node and mark types that can exist in an authored document.
 * `shared/richText.ts` lists the same names for server-side validation, and a test keeps the two
 * in sync. The student view and the editor both build from this list (the editor swaps in
 * interactive node views for images and equations).
 */
export const richExtensions: Extensions = [
  StarterKit.configure({
    // Not offered to authors: keep the stored vocabulary small.
    blockquote: false,
    code: false,
    codeBlock: false,
    heading: false,
    horizontalRule: false,
    link: false,
    trailingNode: false,
  }),
  Subscript,
  Superscript,
  TextStyle,
  FontSize,
  Color,
  TextAlign.configure({ types: ["paragraph"] }),
  BlockLayout,
  MathInline,
  MathBlock,
  QbImage,
  SafeTable,
  TableRow,
  TableHeader,
  TableCell,
];
