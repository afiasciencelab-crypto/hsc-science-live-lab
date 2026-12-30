import { Fragment, useState } from 'react';
import { Check, Copy } from 'lucide-react';

/**
 * Safely parses formulaHtml supporting nested <sup> and <sub> tags without dangerouslySetInnerHTML.
 */
function parseFormulaNodes(input) {
  const tokenRegex = /<\/?(sup|sub)>/gi;
  const stack = [{ tag: 'root', children: [] }];

  let lastIndex = 0;
  let match;
  let keyCounter = 0;

  while ((match = tokenRegex.exec(String(input ?? ''))) !== null) {
    if (match.index > lastIndex) {
      stack[stack.length - 1].children.push(
        <Fragment key={`t-${keyCounter++}`}>{input.slice(lastIndex, match.index)}</Fragment>
      );
    }

    const rawToken = match[0].toLowerCase();
    const tagName = match[1].toLowerCase();

    if (rawToken.startsWith('</')) {
      if (stack.length > 1 && stack[stack.length - 1].tag === tagName) {
        const finished = stack.pop();
        stack[stack.length - 1].children.push(
          finished.tag === 'sup' ? (
            <sup key={`sup-${keyCounter++}`} className="text-[0.7em] font-semibold leading-none">
              {finished.children}
            </sup>
          ) : (
            <sub key={`sub-${keyCounter++}`} className="text-[0.7em] font-semibold leading-none">
              {finished.children}
            </sub>
          )
        );
      }
    } else {
      stack.push({ tag: tagName, children: [] });
    }

    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < String(input ?? '').length) {
    stack[stack.length - 1].children.push(
      <Fragment key={`t-${keyCounter++}`}>{input.slice(lastIndex)}</Fragment>
    );
  }

  while (stack.length > 1) {
    const finished = stack.pop();
    stack[stack.length - 1].children.push(
      finished.tag === 'sup' ? (
        <sup key={`sup-${keyCounter++}`} className="text-[0.7em] font-semibold leading-none">
          {finished.children}
        </sup>
      ) : (
        <sub key={`sub-${keyCounter++}`} className="text-[0.7em] font-semibold leading-none">
          {finished.children}
        </sub>
      )
    );
  }

  return stack[0].children;
}

function stripFormulaTags(html) {
  return String(html ?? '').replace(/<[^>]*>/g, '');
}

/**
 * Clean, centered mathematical equation renderer with copy support and zero raw LaTeX.
 * Pass `inline` for compact usage inside breakdown rows.
 */
export function FormulaRenderer({ html, label = 'মূল সূত্র', inline = false, className = '' }) {
  const [copied, setCopied] = useState(false);

  if (inline) {
    return (
      <span className={`font-mono tracking-tight ${className}`}>{parseFormulaNodes(html)}</span>
    );
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(stripFormulaTags(html));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  return (
    <div
      className={`relative rounded-2xl border border-slate-900/10 bg-white/95 px-4 py-5 text-center shadow-xs dark:border-white/10 dark:bg-slate-950/70 sm:px-6 ${className}`}
    >
      {label && (
        <p className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
      )}

      <div className="overflow-x-auto px-2 py-1">
        <p className="inline-block select-all whitespace-nowrap font-mono text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 sm:text-2xl">
          {parseFormulaNodes(html)}
        </p>
      </div>

      <button
        type="button"
        onClick={handleCopy}
        aria-label="সূত্র কপি করুন"
        className="mt-3 inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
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
