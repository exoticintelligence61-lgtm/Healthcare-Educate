import { Node, mergeAttributes } from "@tiptap/core";
import { insertContentSafely } from "./insertContentSafely";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    mathNodes: {
      insertMathInline: (latex: string) => ReturnType;
      insertMathBlock: (latex: string) => ReturnType;
    };
  }
}

const latexAttribute = {
  latex: {
    default: "",
    parseHTML: (element: HTMLElement) => element.getAttribute("data-latex") ?? "",
    renderHTML: (attributes: Record<string, unknown>) => ({ "data-latex": String(attributes.latex ?? "") }),
  },
};

/** Inline equation, e.g. `E = mc^2` inside a sentence. The student view draws it with KaTeX. */
export const MathInline = Node.create({
  name: "mathInline",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    return latexAttribute;
  },

  parseHTML() {
    return [{ tag: "span[data-math-inline]" }];
  },

  renderHTML({ node, HTMLAttributes }) {
    // The `$...$` text is the fallback when the page can't draw the equation (and what gets copied).
    return ["span", mergeAttributes(HTMLAttributes, { "data-math-inline": "" }), `$${node.attrs.latex}$`];
  },

  addCommands() {
    return {
      insertMathInline:
        (latex) =>
        (props) =>
          insertContentSafely(props, { type: this.name, attrs: { latex } }),
    };
  },
});

/** Display equation on its own line. */
export const MathBlock = Node.create({
  name: "mathBlock",
  group: "block",
  atom: true,
  selectable: true,

  addAttributes() {
    return latexAttribute;
  },

  parseHTML() {
    return [{ tag: "div[data-math-block]" }];
  },

  renderHTML({ node, HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-math-block": "" }), `$$${node.attrs.latex}$$`];
  },

  addCommands() {
    return {
      insertMathBlock:
        (latex) =>
        (props) =>
          insertContentSafely(props, { type: this.name, attrs: { latex } }),
    };
  },
});
