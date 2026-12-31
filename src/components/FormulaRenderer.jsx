import { useEffect, useMemo, useRef, useState } from 'react';
import katex from 'katex';
import { Check, Copy } from 'lucide-react';

/**
 * Splits a multi-part equation on top-level `;` or `|` delimiters (ignoring delimiters
 * nested inside braces `{...}` or `\left ... \right` or `\|`).
 * Also splits on top-level `\quad` or `\qquad` separators when a display formula is long
 * so multi-part equations wrap cleanly onto separate lines on narrow phones.
 */
function splitEquationParts(input, splitOnWideSpace = false) {
  const str = String(input ?? '').trim();
  if (!str) return [];

  const parts = [];
  let current = '';
  let braceDepth = 0;

  for (let i = 0; i < str.length; i += 1) {
    const ch = str[i];
    const prev = i > 0 ? str[i - 1] : '';

    if (ch === '{' && prev !== '\\') {
      braceDepth += 1;
      current += ch;
      continue;
    }
    if (ch === '}' && prev !== '\\') {
      braceDepth = Math.max(0, braceDepth - 1);
      current += ch;
      continue;
    }

    if (braceDepth === 0 && (ch === ';' || ch === '|') && prev !== '\\') {
      const trimmed = current.trim();
      if (trimmed) parts.push(trimmed);
      current = '';
      continue;
    }

    if (splitOnWideSpace && braceDepth === 0 && ch === '\\') {
      if (str.startsWith('\\qquad', i)) {
        const trimmed = current.trim();
        if (trimmed) parts.push(trimmed);
        current = '';
        i += 5;
        continue;
      }
      if (str.startsWith('\\quad', i)) {
        const trimmed = current.trim();
        if (trimmed) parts.push(trimmed);
        current = '';
        i += 4;
        continue;
      }
    }

    current += ch;
  }

  const tail = current.trim();
  if (tail) parts.push(tail);
  return parts;
}

/**
 * Splits a long single equation (>40 chars) at top-level `\implies` or `\iff`
 * so wide multi-step derivations stack cleanly onto separate lines on 360px phones
 * while keeping the arrow symbol visible at the start of each continuation line.
 */
function splitLongDerivationSteps(parts) {
  const result = [];
  for (const raw of parts) {
    const str = String(raw ?? '').trim();
    if (!str) continue;
    if (str.length <= 40 || (!str.includes('\\implies') && !str.includes('\\iff'))) {
      result.push(str);
      continue;
    }

    let current = '';
    let braceDepth = 0;
    const subParts = [];

    for (let i = 0; i < str.length; i += 1) {
      const ch = str[i];
      const prev = i > 0 ? str[i - 1] : '';

      if (ch === '{' && prev !== '\\') {
        braceDepth += 1;
        current += ch;
        continue;
      }
      if (ch === '}' && prev !== '\\') {
        braceDepth = Math.max(0, braceDepth - 1);
        current += ch;
        continue;
      }

      if (braceDepth === 0 && ch === '\\') {
        if (str.startsWith('\\implies', i) && !/[a-zA-Z]/.test(str[i + 8] || '')) {
          const trimmed = current.trim();
          if (trimmed) subParts.push(trimmed);
          current = '\\implies ';
          i += 7;
          continue;
        }
        if (str.startsWith('\\iff', i) && !/[a-zA-Z]/.test(str[i + 4] || '')) {
          const trimmed = current.trim();
          if (trimmed) subParts.push(trimmed);
          current = '\\iff ';
          i += 3;
          continue;
        }
      }

      current += ch;
    }

    const last = current.trim();
    if (last) subParts.push(last);
    result.push(...(subParts.length > 0 ? subParts : [str]));
  }
  return result;
}

/**
 * Converts legacy simple HTML formulas (<sup>, <sub>, Unicode math/chem symbols)
 * into clean KaTeX-compatible LaTeX so older call sites automatically upgrade.
 */
function htmlToLatex(input) {
  let s = String(input ?? '').trim();
  if (!s) return '';

  // Convert nested/simple <sup> and <sub> tags safely
  let prev;
  do {
    prev = s;
    s = s.replace(/<sup>([^<>]*)<\/sup>/gi, '^{$1}');
    s = s.replace(/<sub>([^<>]*)<\/sub>/gi, '_{$1}');
  } while (s !== prev);

  // Strip any leftover HTML tags
  s = s.replace(/<[^>]*>/g, '');

  // If the string already contains LaTeX commands, keep them mostly untouched
  if (/\\[a-zA-Z]+/.test(s)) {
    return s;
  }

  // Convert common Unicode symbols into textbook KaTeX commands
  const replacements = [
    [/⇌/g, ' \\rightleftharpoons '],
    [/⇔/g, ' \\iff '],
    [/⇒/g, ' \\implies '],
    [/→/g, ' \\rightarrow '],
    [/←/g, ' \\leftarrow '],
    [/⊕/g, ' \\oplus '],
    [/×/g, ' \\times '],
    [/·/g, ' \\cdot '],
    [/÷/g, ' \\div '],
    [/±/g, ' \\pm '],
    [/∓/g, ' \\mp '],
    [/≤/g, ' \\le '],
    [/≥/g, ' \\ge '],
    [/≠/g, ' \\neq '],
    [/≈/g, ' \\approx '],
    [/∝/g, ' \\propto '],
    [/∞/g, ' \\infty '],
    [/Δ/g, '\\Delta '],
    [/Φ/g, '\\Phi '],
    [/Σ/g, '\\Sigma '],
    [/Ω/g, '\\Omega '],
    [/α/g, '\\alpha '],
    [/β/g, '\\beta '],
    [/γ/g, '\\gamma '],
    [/δ/g, '\\delta '],
    [/ε/g, '\\varepsilon '],
    [/η/g, '\\eta '],
    [/θ/g, '\\theta '],
    [/λ/g, '\\lambda '],
    [/μ/g, '\\mu '],
    [/ν/g, '\\nu '],
    [/π/g, '\\pi '],
    [/ρ/g, '\\rho '],
    [/σ/g, '\\sigma '],
    [/τ/g, '\\tau '],
    [/φ/g, '\\varphi '],
    [/χ/g, '\\chi '],
    [/ω/g, '\\omega '],
    [/½/g, '\\frac{1}{2}'],
    [/−/g, '-'],
    [/′/g, "'"],
    [/°/g, '^\\circ '],
    [/²/g, '^2'],
    [/³/g, '^3'],
  ];

  for (const [pattern, rep] of replacements) {
    s = s.replace(pattern, rep);
  }

  // Convert simple √(...) into \sqrt{...}
  s = s.replace(/√\(([^()]+)\)/g, '\\sqrt{$1}');
  s = s.replace(/√([0-9a-zA-Z]+)/g, '\\sqrt{$1}');

  // Clean up whitespace
  s = s.replace(/\s+/g, ' ').trim();
  return s;
}

function stripFormulaTags(html) {
  return String(html ?? '').replace(/<[^>]*>/g, '');
}

/**
 * Renders a single KaTeX expression directly into a DOM element using katex.render
 * (avoids dangerouslySetInnerHTML while producing crisp textbook MathML/HTML).
 */
function KatexLine({ expression, displayMode, className = '' }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    try {
      katex.render(expression, el, {
        throwOnError: false,
        displayMode,
        strict: 'ignore',
        trust: false,
        output: 'htmlAndMathml',
      });
    } catch {
      el.textContent = expression;
    }
  }, [expression, displayMode]);

  return <span ref={ref} className={`inline-block max-w-full ${className}`} />;
}

/**
 * Textbook-grade KaTeX equation renderer.
 * - Auto-scales cleanly on narrow screens (`text-[13px] sm:text-base`) so formulas never clip.
 * - Automatically wraps multi-part equations separated by `;`, `|`, `\quad`, or `\qquad` onto clean lines.
 * - Falls back gracefully with subtle horizontal overflow only for extraordinarily long single tokens.
 */
export function FormulaRenderer({
  latex,
  html = '',
  label = 'মূল সূত্র',
  inline = false,
  display,
  className = '',
}) {
  const [copied, setCopied] = useState(false);

  const sourceLatex = useMemo(() => {
    if (typeof latex === 'string' && latex.trim()) return latex.trim();
    return htmlToLatex(html);
  }, [latex, html]);

  const inlineParts = useMemo(() => {
    const split = splitEquationParts(sourceLatex, sourceLatex.length > 42);
    return split.length > 0 ? split : [sourceLatex];
  }, [sourceLatex]);

  const displayParts = useMemo(() => {
    const split = splitEquationParts(sourceLatex, true);
    const stacked = splitLongDerivationSteps(split.length > 0 ? split : [sourceLatex]);
    return stacked.length > 0 ? stacked : [sourceLatex];
  }, [sourceLatex]);

  const useDisplayMode = display !== undefined ? display : !inline;

  if (inline) {
    return (
      <span
        className={`formula-katex-responsive inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-1 align-middle text-[13px] sm:text-[14.5px] ${className}`}
      >
        {inlineParts.map((part, idx) => (
          <span key={`p-${idx}`} className="inline-flex max-w-full flex-wrap items-center gap-1.5">
            {idx > 0 && !useDisplayMode && (
              <span className="text-slate-600 dark:text-slate-300" aria-hidden="true">
                ;
              </span>
            )}
            <KatexLine expression={part} displayMode={useDisplayMode} />
          </span>
        ))}
      </span>
    );
  }

  const copyPayload = html ? stripFormulaTags(html) : sourceLatex;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(copyPayload);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  return (
    <div
      className={`glass-subtle relative w-full max-w-full rounded-2xl px-3 py-3.5 text-center shadow-xs sm:px-5 sm:py-4.5 ${className}`}
    >
      {label && (
        <p className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-200">{label}</p>
      )}

      <div className="formula-katex-responsive formula-scroll-area w-full max-w-full overflow-x-auto px-1 py-1.5">
        <div
          className={`mx-auto flex w-full max-w-full items-center justify-center text-[13px] font-medium text-slate-900 dark:text-white sm:text-base ${
            displayParts.length > 1 &&
            displayParts.some(
              (p) => p.length > 26 || p.startsWith('\\implies') || p.startsWith('\\iff')
            )
              ? 'flex-col gap-y-2'
              : 'flex-wrap gap-x-4 gap-y-2.5'
          }`}
        >
          {displayParts.map((part, idx) => (
            <div
              key={`line-${idx}`}
              className="flex max-w-full flex-col items-center justify-center"
            >
              <KatexLine expression={part} displayMode={useDisplayMode} />
            </div>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={handleCopy}
        aria-label="সূত্র কপি করুন"
        className="glass-pill mt-2.5 inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 py-1 text-xs font-semibold transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:hover:bg-slate-800"
      >
        {copied ? (
          <>
            <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span className="text-emerald-700 dark:text-emerald-300">কপি হয়েছে</span>
          </>
        ) : (
          <>
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            <span>সূত্র কপি করুন</span>
          </>
        )}
      </button>
    </div>
  );
}
