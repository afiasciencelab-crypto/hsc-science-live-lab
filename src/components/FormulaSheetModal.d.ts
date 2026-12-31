export interface FormulaSheetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTopic: (topicId: string) => void;
  onOpenSolvedExamples?: (topicId: string) => void;
}

export function FormulaSheetModal(props: FormulaSheetModalProps): JSX.Element | null;
