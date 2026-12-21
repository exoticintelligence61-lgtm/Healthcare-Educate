/**
 * Converts a Word equation (OMML, the `m:` elements in document.xml) to LaTeX for KaTeX.
 * Anything it does not know is reported through `onUnknown` so the admin is told to check it.
 */

type XmlElement = any;

const SYMBOLS: Record<string, string> = {
  "−": "-",
  "×": "\\times ",
  "÷": "\\div ",
  "±": "\\pm ",
  "∓": "\\mp ",
  "·": "\\cdot ",
  "⋅": "\\cdot ",
  "∝": "\\propto ",
  "≈": "\\approx ",
  "≃": "\\simeq ",
  "≅": "\\cong ",
  "≠": "\\neq ",
  "≤": "\\leq ",
  "≥": "\\geq ",
  "≪": "\\ll ",
  "≫": "\\gg ",
  "→": "\\rightarrow ",
  "←": "\\leftarrow ",
  "↔": "\\leftrightarrow ",
  "⇌": "\\rightleftharpoons ",
  "⇒": "\\Rightarrow ",
  "∞": "\\infty ",
  "∂": "\\partial ",
  "∇": "\\nabla ",
  "∼": "\\sim ",
  "°": "^{\\circ}",
  α: "\\alpha ",
  β: "\\beta ",
  γ: "\\gamma ",
  δ: "\\delta ",
  ε: "\\varepsilon ",
  ζ: "\\zeta ",
  η: "\\eta ",
  θ: "\\theta ",
  κ: "\\kappa ",
  λ: "\\lambda ",
  μ: "\\mu ",
  ν: "\\nu ",
  ξ: "\\xi ",
  π: "\\pi ",
  ρ: "\\rho ",
  σ: "\\sigma ",
  τ: "\\tau ",
  φ: "\\varphi ",
  χ: "\\chi ",
  ψ: "\\psi ",
  ω: "\\omega ",
  Γ: "\\Gamma ",
  Δ: "\\Delta ",
  Θ: "\\Theta ",
  Λ: "\\Lambda ",
  Π: "\\Pi ",
  Σ: "\\Sigma ",
  Φ: "\\Phi ",
  Ψ: "\\Psi ",
  Ω: "\\Omega ",
};

const NARY: Record<string, string> = { "∑": "\\sum", "∏": "\\prod", "∫": "\\int", "∮": "\\oint" };

const FUNCTIONS = new Set(["sin", "cos", "tan", "log", "ln", "exp", "lim", "max", "min", "sinh", "cosh", "tanh"]);

const DELIMITERS: Record<string, string> = {
  "(": "(",
  ")": ")",
  "[": "[",
  "]": "]",
  "{": "\\{",
  "}": "\\}",
  "|": "|",
  "‖": "\\|",
  "⟨": "\\langle ",
  "⟩": "\\rangle ",
  "": ".",
};

function children(el: XmlElement, name?: string): XmlElement[] {
  const out: XmlElement[] = [];
  for (let node = el.firstChild; node; node = node.nextSibling) {
    if (node.nodeType === 1 && (!name || node.localName === name)) out.push(node);
  }
  return out;
}

const child = (el: XmlElement, name: string): XmlElement | undefined => children(el, name)[0];

/** `m:val` of a property such as `m:dPr/m:begChr`, or undefined when the property is absent. */
function property(el: XmlElement, group: string, name: string): string | undefined {
  const props = child(el, group);
  const target = props && child(props, name);
  if (!target) return undefined;
  return target.getAttribute("m:val") ?? target.getAttribute("val") ?? "";
}

/** Word uses thin / em spaces that KaTeX has no glyphs for. */
const plainSpaces = (text: string) => text.replace(/[\u00a0\u2000-\u200a\u202f\u205f]/g, " ");

function escapeMath(text: string): string {
  return Array.from(plainSpaces(text))
    .map((char) => {
      if (SYMBOLS[char] !== undefined) return SYMBOLS[char];
      if ("%#&_{}$".includes(char)) return `\\${char}`;
      if (char === "\\") return "\\backslash ";
      return char;
    })
    .join("");
}

function escapeText(text: string): string {
  return plainSpaces(text)
    .replace(/\\/g, "")
    .replace(/[%#&_{}$]/g, "\\$&")
    .replace(/−/g, "-");
}

export function ommlToLatex(root: XmlElement, onUnknown: (name: string) => void): string {
  const all = (el: XmlElement | undefined): string => (el ? children(el).map(one).join("") : "");

  const one = (el: XmlElement): string => {
    const name: string = el.localName;
    if (name.endsWith("Pr")) return "";

    switch (name) {
      case "r": {
        const text = children(el, "t")
          .map((t) => t.textContent ?? "")
          .join("");
        const props = child(el, "rPr");
        const isText = !!props && !!child(props, "nor");
        if (isText) return `\\text{${escapeText(text)}}`;
        return escapeMath(text);
      }
      case "f": {
        const type = property(el, "fPr", "type");
        const num = all(child(el, "num"));
        const den = all(child(el, "den"));
        return type === "lin" ? `${num}/${den}` : `\\frac{${num}}{${den}}`;
      }
      case "sSub":
        return `{${all(child(el, "e"))}}_{${all(child(el, "sub"))}}`;
      case "sSup":
        return `{${all(child(el, "e"))}}^{${all(child(el, "sup"))}}`;
      case "sSubSup":
        return `{${all(child(el, "e"))}}_{${all(child(el, "sub"))}}^{${all(child(el, "sup"))}}`;
      case "sPre":
        return `{}_{${all(child(el, "sub"))}}^{${all(child(el, "sup"))}}${all(child(el, "e"))}`;
      case "d": {
        const open = property(el, "dPr", "begChr") ?? "(";
        const close = property(el, "dPr", "endChr") ?? ")";
        const separator = property(el, "dPr", "sepChr") ?? "|";
        const body = children(el, "e").map(all).join(escapeMath(separator));
        return `\\left${DELIMITERS[open] ?? "("}${body}\\right${DELIMITERS[close] ?? ")"}`;
      }
      case "rad": {
        const degree = all(child(el, "deg"));
        return `\\sqrt${degree ? `[${degree}]` : ""}{${all(child(el, "e"))}}`;
      }
      case "nary": {
        const symbol = property(el, "naryPr", "chr") ?? "∫";
        const sub = all(child(el, "sub"));
        const sup = all(child(el, "sup"));
        return `${NARY[symbol] ?? escapeMath(symbol)}${sub ? `_{${sub}}` : ""}${sup ? `^{${sup}}` : ""}{${all(child(el, "e"))}}`;
      }
      case "func": {
        const fn = child(el, "fName");
        const label = (fn?.textContent ?? "").trim();
        const head = FUNCTIONS.has(label) ? `\\${label} ` : all(fn);
        return `${head}{${all(child(el, "e"))}}`;
      }
      case "bar":
        return property(el, "barPr", "pos") === "top"
          ? `\\overline{${all(child(el, "e"))}}`
          : `\\underline{${all(child(el, "e"))}}`;
      case "acc": {
        const accent = property(el, "accPr", "chr") ?? "̂";
        const command = ({ "̂": "\\hat", "̄": "\\bar", "̅": "\\bar", "⃗": "\\vec", "̇": "\\dot", "̃": "\\tilde" } as Record<string, string>)[accent];
        if (!command) onUnknown(`accent ${accent}`);
        return `${command ?? "\\hat"}{${all(child(el, "e"))}}`;
      }
      case "limLow":
        return `\\underset{${all(child(el, "lim"))}}{${all(child(el, "e"))}}`;
      case "limUpp":
        return `\\overset{${all(child(el, "lim"))}}{${all(child(el, "e"))}}`;
      case "m":
        return `\\begin{matrix}${children(el, "mr")
          .map((row) => children(row, "e").map(all).join(" & "))
          .join(" \\\\ ")}\\end{matrix}`;
      case "eqArr":
        return `\\begin{aligned}${children(el, "e").map(all).join(" \\\\ ")}\\end{aligned}`;
      case "oMath":
      case "e":
      case "box":
      case "borderBox":
        return all(el);
      default:
        onUnknown(name);
        return all(el);
    }
  };

  return one(root).trim();
}
