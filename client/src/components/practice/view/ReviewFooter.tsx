import { Flag, ThumbsDown, ThumbsUp } from "lucide-react";

type ReviewFooterProps = {
  showExplanation: boolean;
  onToggleExplanation: () => void;
  subject: string;
  onReport: () => void;
};

/** Controls at the bottom of the review page: show/hide answers, subject, feedback and report. */
export function ReviewFooter({ showExplanation, onToggleExplanation, subject, onReport }: ReviewFooterProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <button
          onClick={onToggleExplanation}
          className="border border-border rounded px-3 py-1.5 text-foreground hover:bg-muted transition-colors"
        >
          {showExplanation ? "Hide" : "Show"} answers &amp; explanations
        </button>
        <span className="text-muted-foreground">
          Subject: <span className="text-foreground font-medium">{subject}</span>
        </span>
      </div>
      <div className="flex items-center gap-2">
        <button className="p-1 rounded hover:bg-muted transition-colors" aria-label="Helpful">
          <ThumbsUp className="w-4 h-4 text-muted-foreground" />
        </button>
        <button className="p-1 rounded hover:bg-muted transition-colors" aria-label="Not helpful">
          <ThumbsDown className="w-4 h-4 text-muted-foreground" />
        </button>
        <button
          onClick={onReport}
          className="flex items-center gap-1 text-xs text-muted-foreground border border-border rounded px-2 py-1 hover:bg-muted transition-colors"
        >
          <Flag className="w-3.5 h-3.5" />
          Report problem
        </button>
      </div>
    </div>
  );
}
