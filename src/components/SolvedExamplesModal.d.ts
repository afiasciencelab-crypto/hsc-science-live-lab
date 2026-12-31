export interface SolvedExamplesModalProps {
  isOpen: boolean;
  topicId: string | null;
  onClose: () => void;
  onJumpToSimulation: (topicId: string) => void;
}

export function SolvedExamplesModal(props: SolvedExamplesModalProps): JSX.Element | null;
