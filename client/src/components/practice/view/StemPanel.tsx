import { Lock } from "lucide-react";
import { StemBlockRenderer } from "@/components/practice/StemBlockRenderer";
import type { StemTab } from "@/lib/practice/stemTabs";

type StemPanelProps = {
  /** From `splitStemTabs`. */
  tabs: StemTab[];
  activeTabId: string;
  /** Whether the student has already opened this tab (hides the "new" dot). */
  isTabSeen: (tabId: string) => boolean;
  onSelectTab: (tabId: string) => void;
};

/** Tab bar (only when the stem has more than one tab) plus the blocks of the active tab. */
export function StemPanel({ tabs, activeTabId, isTabSeen, onSelectTab }: StemPanelProps) {
  // A locked tab never shows its content, even if it was open when the student stepped back to an
  // earlier question: fall back to the first tab.
  const activeTab = tabs.find((tab) => tab.id === activeTabId && tab.unlocked) ?? tabs[0];

  return (
    <>
      {tabs.length > 1 && (
        <div className="flex items-center gap-1 mb-4 border-b border-border">
          {tabs.map((tab, index) => {
            const isActive = tab.id === activeTab.id;
            return (
              <button
                key={tab.id}
                onClick={() => onSelectTab(tab.id)}
                disabled={!tab.unlocked}
                className={`relative flex items-center gap-1.5 px-3 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${
                  !tab.unlocked
                    ? "border-transparent text-muted-foreground/40 cursor-not-allowed"
                    : isActive
                      ? "border-primary text-primary"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                {!tab.unlocked && <Lock className="w-3 h-3" />}
                {tab.title}
                {!tab.unlocked ? (
                  <span className="text-[10px] text-muted-foreground/70">
                    (unlocks at Q{tab.unlockAt})
                  </span>
                ) : (
                  index > 0 &&
                  !isTabSeen(tab.id) && <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                )}
              </button>
            );
          })}
        </div>
      )}
      <StemBlockRenderer blocks={activeTab?.blocks ?? []} />
    </>
  );
}
