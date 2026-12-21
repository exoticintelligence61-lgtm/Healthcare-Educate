import type { ReactNode } from "react";

/**
 * The two-column practice layout: stem on the left, question and options on the right.
 * The student session and the admin editor both build their screen from these three pieces, so
 * widths, spacing and breakpoints can only be changed in one place.
 */

export function QuestionSetLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(380px,44%)] gap-6 items-start">
      {children}
    </div>
  );
}

export function StemSection({ children }: { children: ReactNode }) {
  return (
    <section className="bg-card border border-border/60 rounded-lg p-5 min-h-[70vh]">
      {children}
    </section>
  );
}

export function QuestionAside({
  children,
  sticky = true,
}: {
  children: ReactNode;
  /** Students get a panel that stays in view while the stem scrolls. The editor turns this off. */
  sticky?: boolean;
}) {
  return (
    <aside
      className={
        sticky
          ? "bg-card border border-border/60 rounded-lg p-4 lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)] lg:overflow-y-auto self-start"
          : "bg-card border border-border/60 rounded-lg p-4 self-start"
      }
    >
      {children}
    </aside>
  );
}
