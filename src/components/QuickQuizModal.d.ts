export const QUIZ_QUESTION_COUNT: number;

export interface QuickQuizModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTopic: (topicId: string) => void;
}

export function QuickQuizModal(props: QuickQuizModalProps): JSX.Element | null;
