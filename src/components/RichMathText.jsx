import { Fragment } from 'react';
import { FormulaRenderer } from './FormulaRenderer';

/**
 * Renders prose mixed with inline `$...$` LaTeX blocks and/or physics/chemistry
 * variable tokens (`f_w`, `μ_L`, `v_rms`, `θ_c`, `H_min`, `R_H`, `E_cell`, etc.)
 * without exposing raw underscore notation in the UI.
 */
const TOKEN_REGEX =
  /(\$[^$]+\$|(?:(?<![a-zA-Z_])[a-zA-Z]|[α-ωΑ-ΩμθδλωηρσΔΦΣΩ])_[a-zA-Z0-9∞]+)/g;

export function RichMathText({ text, className = '' }) {
  const input = String(text ?? '');
  if (!input) return null;

  const nodes = [];
  let lastIdx = 0;
  let match;
  let key = 0;

  TOKEN_REGEX.lastIndex = 0;
  while ((match = TOKEN_REGEX.exec(input)) !== null) {
    if (match.index > lastIdx) {
      nodes.push(<Fragment key={`t-${key++}`}>{input.slice(lastIdx, match.index)}</Fragment>);
    }

    const token = match[0];
    if (token.startsWith('$') && token.endsWith('$')) {
      const expr = token.slice(1, -1).trim();
      nodes.push(
        <FormulaRenderer
          key={`k-${key++}`}
          latex={expr}
          inline
          display={false}
          className="mx-0.5 align-baseline"
        />
      );
    } else {
      const sep = token.indexOf('_');
      const base = token.slice(0, sep);
      const sub = token.slice(sep + 1);
      nodes.push(
        <span key={`v-${key++}`} className="inline-flex items-baseline font-serif italic tracking-tight">
          <span>{base}</span>
          <sub className="not-italic text-[0.72em] leading-none font-sans">{sub}</sub>
        </span>
      );
    }

    lastIdx = match.index + token.length;
  }

  if (lastIdx < input.length) {
    nodes.push(<Fragment key={`t-${key++}`}>{input.slice(lastIdx)}</Fragment>);
  }

  return <span className={className}>{nodes}</span>;
}
