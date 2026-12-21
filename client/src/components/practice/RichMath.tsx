import { BlockMath, InlineMath } from "react-katex";
import { normalizeMath } from "@/components/practice/MathText";

/** Equation drawn with KaTeX; the same renderer `MathText` uses for `$...$` in plain strings. */
export function RichMath({ latex, display }: { latex: string; display: boolean }) {
  const math = normalizeMath(latex);
  return display ? (
    <div className="overflow-x-auto overflow-y-hidden [&_.katex-display]:my-1">
      <BlockMath math={math} />
    </div>
  ) : (
    <InlineMath math={math} />
  );
}
