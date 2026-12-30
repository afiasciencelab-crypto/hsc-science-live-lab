export interface FormulaRendererProps {
  html: string;
  label?: string;
  inline?: boolean;
  className?: string;
}

export function FormulaRenderer(props: FormulaRendererProps): JSX.Element;
