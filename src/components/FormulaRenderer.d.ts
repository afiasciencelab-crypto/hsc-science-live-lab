export interface FormulaRendererProps {
  latex?: string;
  html?: string;
  label?: string;
  inline?: boolean;
  display?: boolean;
  className?: string;
}

export function FormulaRenderer(props: FormulaRendererProps): JSX.Element;
