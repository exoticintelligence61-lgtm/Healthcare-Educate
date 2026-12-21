import { Extension } from "@tiptap/core";
import { MAX_INDENT } from "@shared/richText";

/** One indent step, in rem. */
export const INDENT_STEP_REM = 2;

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    blockLayout: {
      /** Indent every paragraph in the selection one step (max 8). */
      indentParagraphs: () => ReturnType;
      /** Outdent every paragraph in the selection one step. */
      outdentParagraphs: () => ReturnType;
      /** Line height for the paragraphs in the selection ("1.5"). */
      setParagraphLineHeight: (lineHeight: string) => ReturnType;
      unsetParagraphLineHeight: () => ReturnType;
      /** Extra space below the paragraphs in the selection, in rem ("1"). */
      setParagraphSpaceAfter: (rem: string) => ReturnType;
      unsetParagraphSpaceAfter: () => ReturnType;
    };
  }
}

/**
 * Paragraph-level layout the brief asks for beyond alignment: indentation, line spacing and
 * space after. Stored as paragraph attributes, drawn as inline styles by both the editor and the
 * student view (same renderHTML), and validated against fixed ranges in `shared/richText.ts`.
 */
export const BlockLayout = Extension.create({
  name: "blockLayout",

  addGlobalAttributes() {
    return [
      {
        types: ["paragraph"],
        attributes: {
          indent: {
            default: 0,
            parseHTML: (element) => {
              const value = Number(element.getAttribute("data-indent"));
              return Number.isInteger(value) && value > 0 && value <= MAX_INDENT ? value : 0;
            },
            renderHTML: (attributes) =>
              attributes.indent
                ? {
                    "data-indent": String(attributes.indent),
                    style: `margin-left:${Number(attributes.indent) * INDENT_STEP_REM}rem`,
                  }
                : {},
          },
          lineHeight: {
            default: null,
            parseHTML: (element) => element.getAttribute("data-line-height"),
            renderHTML: (attributes) =>
              attributes.lineHeight
                ? {
                    "data-line-height": String(attributes.lineHeight),
                    style: `line-height:${attributes.lineHeight}`,
                  }
                : {},
          },
          spaceAfter: {
            default: null,
            parseHTML: (element) => element.getAttribute("data-space-after"),
            renderHTML: (attributes) =>
              attributes.spaceAfter
                ? {
                    "data-space-after": String(attributes.spaceAfter),
                    style: `margin-bottom:${attributes.spaceAfter}rem`,
                  }
                : {},
          },
        },
      },
    ];
  },

  addCommands() {
    const shiftIndent = (delta: 1 | -1) => () =>
      ({ state, tr, dispatch }: { state: any; tr: any; dispatch?: (tr: any) => void }) => {
        let changed = false;
        state.doc.nodesBetween(state.selection.from, state.selection.to, (node: any, pos: number) => {
          if (node.type.name !== "paragraph") return true;
          const current = Number(node.attrs.indent) || 0;
          const next = Math.min(Math.max(current + delta, 0), MAX_INDENT);
          if (next !== current) {
            tr.setNodeMarkup(pos, undefined, { ...node.attrs, indent: next });
            changed = true;
          }
          return false;
        });
        if (changed && dispatch) dispatch(tr);
        return changed;
      };

    return {
      indentParagraphs: shiftIndent(1),
      outdentParagraphs: shiftIndent(-1),
      setParagraphLineHeight:
        (lineHeight) =>
        ({ commands }) =>
          commands.updateAttributes("paragraph", { lineHeight }),
      unsetParagraphLineHeight:
        () =>
        ({ commands }) =>
          commands.updateAttributes("paragraph", { lineHeight: null }),
      setParagraphSpaceAfter:
        (rem) =>
        ({ commands }) =>
          commands.updateAttributes("paragraph", { spaceAfter: rem }),
      unsetParagraphSpaceAfter:
        () =>
        ({ commands }) =>
          commands.updateAttributes("paragraph", { spaceAfter: null }),
    };
  },
});
