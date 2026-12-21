import { Node, mergeAttributes } from "@tiptap/core";
import { insertContentSafely } from "./insertContentSafely";
import { IMAGE_ALIGNS } from "@shared/richText";

export type QbImageAttrs = {
  src: string;
  alt: string;
  /** Percentage of the column width (5-100). null = natural size capped by the column. */
  width: number | null;
  align: (typeof IMAGE_ALIGNS)[number];
};

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    qbImage: {
      insertQbImage: (attrs: Partial<QbImageAttrs> & { src: string }) => ReturnType;
    };
  }
}

/**
 * Image inside authored text, with a resizable width and left / centre / right position.
 * This is the schema only. The editor adds a node view with resize handles, and the student view
 * maps it to `RichImage` (click to enlarge), so both draw it with the same component.
 */
export const QbImage = Node.create({
  name: "qbImage",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      src: {
        default: "",
        parseHTML: (element: HTMLElement) => element.getAttribute("data-src") ?? "",
        renderHTML: (attributes: Record<string, unknown>) => ({ "data-src": String(attributes.src ?? "") }),
      },
      alt: {
        default: "",
        parseHTML: (element: HTMLElement) => element.getAttribute("data-alt") ?? "",
        renderHTML: (attributes: Record<string, unknown>) => ({ "data-alt": String(attributes.alt ?? "") }),
      },
      width: {
        default: null,
        parseHTML: (element: HTMLElement) => {
          const value = Number(element.getAttribute("data-width"));
          return Number.isFinite(value) && value > 0 ? value : null;
        },
        renderHTML: (attributes: Record<string, unknown>) =>
          attributes.width ? { "data-width": String(attributes.width) } : {},
      },
      align: {
        default: "center",
        parseHTML: (element: HTMLElement) => {
          const value = element.getAttribute("data-align");
          return IMAGE_ALIGNS.includes(value as never) ? value : "center";
        },
        renderHTML: (attributes: Record<string, unknown>) => ({ "data-align": String(attributes.align ?? "center") }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-qb-image]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-qb-image": "" })];
  },

  addCommands() {
    return {
      insertQbImage:
        (attrs) =>
        (props) =>
          insertContentSafely(props, { type: this.name, attrs }),
    };
  },
});
