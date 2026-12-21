import { NodeSelection } from "@tiptap/pm/state";
import type { JSONContent, CommandProps } from "@tiptap/core";

/**
 * Inserts content at the cursor. When an image or equation is currently selected, plain
 * `insertContent` would replace it; here the new content goes after it instead, so inserting
 * never silently deletes something the author already placed.
 */
export function insertContentSafely({ state, commands }: Pick<CommandProps, "state" | "commands">, content: JSONContent) {
  const { selection } = state;
  if (selection instanceof NodeSelection) {
    return commands.insertContentAt(selection.to, content);
  }
  return commands.insertContent(content);
}
