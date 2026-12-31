import { Fragment, type ReactNode } from 'react';
import { FormulaRenderer } from './FormulaRenderer';

interface FormulaTextProps {
  latex?: string;
  html: string;
  className?: string;
}

type TagName = 'sup' | 'sub';

/**
 * Safely renders formulaHtml supporting nested <sup> and <sub> tags without dangerouslySetInnerHTML.
 * Used as fallback when no explicit KaTeX latex prop is supplied.
 */
function parseFormulaNodes(input: string): ReactNode[] {
  const tokenRegex = /<\/?(sup|sub)>/gi;
  const stack: Array<{ tag: TagName | 'root'; children: ReactNode[] }> = [
    { tag: 'root', children: [] },
  ];

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyCounter = 0;

  while ((match = tokenRegex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      const textChunk = input.slice(lastIndex, match.index);
      stack[stack.length - 1].children.push(
        <Fragment key={`t-${keyCounter++}`}>{textChunk}</Fragment>
      );
    }

    const rawToken = match[0].toLowerCase();
    const tagName = match[1].toLowerCase() as TagName;

    if (rawToken.startsWith('</')) {
      if (stack.length > 1 && stack[stack.length - 1].tag === tagName) {
        const finished = stack.pop()!;
        const element =
          finished.tag === 'sup' ? (
            <sup key={`sup-${keyCounter++}`} className="text-[0.72em] leading-none">
              {finished.children}
            </sup>
          ) : (
            <sub key={`sub-${keyCounter++}`} className="text-[0.72em] leading-none">
              {finished.children}
            </sub>
          );
        stack[stack.length - 1].children.push(element);
      }
    } else {
      stack.push({ tag: tagName, children: [] });
    }

    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < input.length) {
    stack[stack.length - 1].children.push(
      <Fragment key={`t-${keyCounter++}`}>{input.slice(lastIndex)}</Fragment>
    );
  }

  while (stack.length > 1) {
    const finished = stack.pop()!;
    const element =
      finished.tag === 'sup' ? (
        <sup key={`sup-${keyCounter++}`} className="text-[0.72em] leading-none">
          {finished.children}
        </sup>
      ) : (
        <sub key={`sub-${keyCounter++}`} className="text-[0.72em] leading-none">
          {finished.children}
        </sub>
      );
    stack[stack.length - 1].children.push(element);
  }

  return stack[0].children;
}

export function FormulaText({ latex, html, className }: FormulaTextProps) {
  if (latex) {
    return <FormulaRenderer latex={latex} html={html} inline className={className} />;
  }
  return <span className={className}>{parseFormulaNodes(html)}</span>;
}
