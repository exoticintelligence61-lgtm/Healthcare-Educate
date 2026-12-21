import type { ReactNode } from "react";
import type { RichText, StemBlock } from "@shared/models/practice";
import { RichContent, richWrapperTag } from "@/components/practice/RichContent";
import { StemBlockRenderer } from "@/components/practice/StemBlockRenderer";

type QuestionPromptCardProps = {
  prompt: RichText;
  contentBlocks?: StemBlock[];
  /** "answer": the card in the side panel while answering. "review": the card on the review page. */
  variant: "answer" | "review";
  /** Rendered beside the prompt in the answer variant (the bookmark button). */
  action?: ReactNode;
  /** Editor only: replaces the drawn prompt / content blocks with editable versions. */
  promptNode?: ReactNode;
  blocksNode?: ReactNode;
};

export function QuestionPromptCard({
  prompt,
  contentBlocks,
  variant,
  action,
  promptNode,
  blocksNode,
}: QuestionPromptCardProps) {
  const hasBlocks = Boolean(contentBlocks && contentBlocks.length > 0);
  const PromptTag = promptNode ? "div" : richWrapperTag(prompt, "p");

  if (variant === "review") {
    return (
      <div className="rounded border border-border/50 bg-muted/30 px-4 py-3 text-sm text-foreground space-y-4">
        <div>
          <RichContent value={prompt} />
        </div>
        {hasBlocks && <StemBlockRenderer blocks={contentBlocks!} compact />}
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-border/50 bg-muted/40 px-3 py-3">
      <div className="flex items-start justify-between gap-2">
        <PromptTag className="text-base font-medium leading-6 text-foreground/95">
          {promptNode ?? <RichContent value={prompt} />}
        </PromptTag>
        {action}
      </div>

      {(blocksNode || hasBlocks) && (
        <div className="mt-4">
          {blocksNode ?? <StemBlockRenderer blocks={contentBlocks!} compact emphasizeText />}
        </div>
      )}
    </div>
  );
}
