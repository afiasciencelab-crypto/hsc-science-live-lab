export type ChemistryRefTab = 'elements' | 'trends';

export interface ChemistryReferenceModalProps {
  isOpen: boolean;
  initialTab?: ChemistryRefTab;
  onClose: () => void;
}

export function ChemistryReferenceModal(
  props: ChemistryReferenceModalProps
): JSX.Element | null;
