import { useEffect, useMemo, useRef, useState } from 'react';
import katex from 'katex';
import { Check, Copy } from 'lucide-react';

/**
 * Splits a multi-part equation on top-level `;` or `|` delimiters (ignoring delimiters
 * nested inside braces `{...}` or `\left ... \right` or `\|`).
 */
function splitEquationParts(input) {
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

    current += ch;
  }

  const tail = current.trim();
  if (tail) parts.push(tail);
  return parts;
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
    [/→/g, ' \\rightarrow '],
    [/←/g, ' \\leftarrow '],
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

  return <span ref={ref} className={className} />;
}

/**
 * Textbook-grade KaTeX equation renderer.
 * - Accepts explicit `latex` prop or auto-converts `html` (`<sup>`/`<sub>` + Unicode) into KaTeX.
 * - Multi-part equations separated by `;` or `|` automatically stack on clean lines.
 * - Mobile 360px safe: uses `overflow-x-auto max-w-full` and shows a subtle scroll hint ONLY when overflowing.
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
  const [hasOverflow, setHasOverflow] = useState(false);
  const scrollRef = useRef(null);

  const sourceLatex = useMemo(() => {
    if (typeof latex === 'string' && latex.trim()) return latex.trim();
    return htmlToLatex(html);
  }, [latex, html]);

  const parts = useMemo(() => {
    if (inline) return [sourceLatex];
    const split = splitEquationParts(sourceLatex);
    return split.length > 0 ? split : [sourceLatex];
  }, [sourceLatex, inline]);

  const useDisplayMode = display !== undefined ? display : !inline;

  useEffect(() => {
    if (inline) return undefined;
    const node = scrollRef.current;
    if (!node) return undefined;

    let rafId = 0;
    const measure = () => {
      rafId = 0;
      const overflowing = node.scrollWidth > node.clientWidth + 2;
      setHasOverflow((prev) => (prev === overflowing ? prev : overflowing));
    };

    const scheduleMeasure = () => {
      if (!rafId) rafId = window.requestAnimationFrame(measure);
    };

    scheduleMeasure();

    let observer = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(scheduleMeasure);
      observer.observe(node);
    }
    window.addEventListener('resize', scheduleMeasure);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (observer) observer.disconnect();
      window.removeEventListener('resize', scheduleMeasure);
    };
  }, [inline, parts]);

  if (inline) {
    return (
      <span
        className={`inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-1 align-middle ${className}`}
      >
        {splitEquationParts(sourceLatex).map((part, idx) => (
          <span key={`p-${idx}`} className="inline-flex items-center gap-2">
            {idx > 0 && !useDisplayMode && (
              <span className="text-slate-400 dark:text-slate-500" aria-hidden="true">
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
      className={`relative w-full max-w-full rounded-2xl border border-slate-900/10 bg-white/95 px-3 py-4 text-center shadow-xs dark:border-white/10 dark:bg-slate-950/75 sm:px-6 sm:py-5 ${className}`}
    >
      {label && (
        <p className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
      )}

      <div
        ref={scrollRef}
        className="formula-scroll-area w-full max-w-full overflow-x-auto px-3 py-2"
      >
        <div className="mx-auto flex min-w-fit flex-col items-center justify-center gap-2 text-sm text-slate-900 dark:text-slate-50 sm:text-base">
          {parts.map((part, idx) => (
            <div key={`line-${idx}`} className="whitespace-nowrap px-1">
              <KatexLine expression={part} displayMode={useDisplayMode} />
            </div>
          ))}
        </div>
      </div>

      {hasOverflow && (
        <p className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          ← ডানে-বামে স্ক্রল করে পুরো সূত্র দেখুন →
        </p>
      )}

      <button
        type="button"
        onClick={handleCopy}
        aria-label="সূত্র কপি করুন"
        className="mt-3 inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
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
