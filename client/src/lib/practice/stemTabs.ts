import type { StemBlock } from "@shared/models/practice";

export const PASSAGE_TAB_ID = "passage";
/** Id of the single tab produced by the legacy `variant: "additional-info"` text block. */
export const LEGACY_ADDITIONAL_TAB_ID = "additional";

export type StemTab = {
  id: string;
  title: string;
  /** Question number (within the set) from which this tab can be opened. */
  unlockAt: number;
  unlocked: boolean;
  /** Blocks of this tab that are visible at the current question (reveal rules applied). */
  blocks: StemBlock[];
};

function isRevealed(block: StemBlock, localQuestionNumber: number): boolean {
  return !block.revealAtQuestion || block.revealAtQuestion <= localQuestionNumber;
}

function revealedBlocks(blocks: StemBlock[], localQuestionNumber: number): StemBlock[] {
  return blocks.filter((block) => isRevealed(block, localQuestionNumber));
}

/**
 * Splits a question-set stem into tabs for the student/editor stem panel.
 *
 * - New format: explicit `{ type: "tab" }` blocks start tabs (Passage first).
 * - Legacy format: the first text block with `variant: "additional-info"` and everything after it
 *   forms one "Additional Information" tab. That marker block stays inside the tab (it renders as
 *   the highlighted box at the top of it).
 * - No tab marker: a single Passage tab holding the whole stem.
 *
 * `localQuestionNumber` is 1-based within the question set.
 */
export function splitStemTabs(stem: StemBlock[], localQuestionNumber: number): StemTab[] {
  const hasTabBlocks = stem.some((block) => block.type === "tab");

  if (hasTabBlocks) {
    const tabs: StemTab[] = [];
    let current: { id: string; title: string; unlockAt: number; blocks: StemBlock[] } = {
      id: PASSAGE_TAB_ID,
      title: "Passage",
      unlockAt: 1,
      blocks: [],
    };
    let tabCount = 0;

    const flush = () => {
      tabs.push({
        id: current.id,
        title: current.title,
        unlockAt: current.unlockAt,
        unlocked: localQuestionNumber >= current.unlockAt,
        blocks: revealedBlocks(current.blocks, localQuestionNumber),
      });
    };

    for (const block of stem) {
      if (block.type === "tab") {
        flush();
        tabCount += 1;
        current = {
          id: `tab-${tabCount}`,
          title: block.title,
          unlockAt: block.revealAtQuestion ?? 1,
          blocks: [],
        };
      } else {
        current.blocks.push(block);
      }
    }
    flush();

    // A stem that starts with a tab block has no passage content: drop the empty Passage tab.
    if (tabs.length > 1 && stem[0].type === "tab") {
      return tabs.slice(1);
    }
    return tabs;
  }

  const additionalInfoStart = stem.findIndex(
    (block) => block.type === "text" && block.variant === "additional-info",
  );

  if (additionalInfoStart === -1) {
    return [
      {
        id: PASSAGE_TAB_ID,
        title: "Passage",
        unlockAt: 1,
        unlocked: true,
        blocks: revealedBlocks(stem, localQuestionNumber),
      },
    ];
  }

  const unlockAt = stem[additionalInfoStart].revealAtQuestion ?? 1;

  return [
    {
      id: PASSAGE_TAB_ID,
      title: "Passage",
      unlockAt: 1,
      unlocked: true,
      blocks: revealedBlocks(stem.slice(0, additionalInfoStart), localQuestionNumber),
    },
    {
      id: LEGACY_ADDITIONAL_TAB_ID,
      title: "Additional Information",
      unlockAt,
      unlocked: localQuestionNumber >= unlockAt,
      blocks: revealedBlocks(stem.slice(additionalInfoStart), localQuestionNumber),
    },
  ];
}

/**
 * The stem as one continuous list for the review page, which has no tab bar: the blocks of every
 * tab unlocked at `localQuestionNumber`, in order, so the review shows exactly what the student
 * could open while answering that question. Each later tab starts with its title in the
 * highlighted box, unless the tab already opens with one (legacy Additional Information marker).
 */
export function reviewStemBlocks(stem: StemBlock[], localQuestionNumber: number): StemBlock[] {
  return splitStemTabs(stem, localQuestionNumber)
    .filter((tab) => tab.unlocked)
    .flatMap((tab, index) => {
      const first = tab.blocks[0];
      const opensWithBox = first?.type === "text" && first.variant === "additional-info";
      if (index === 0 || tab.id === PASSAGE_TAB_ID || opensWithBox) return tab.blocks;
      const title: StemBlock = { type: "text", variant: "additional-info", value: tab.title };
      return [title, ...tab.blocks];
    });
}
