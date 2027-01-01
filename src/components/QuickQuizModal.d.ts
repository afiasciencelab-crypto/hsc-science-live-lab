export interface QuizQuestion {
  id: string;
  subject: string;
  topicId: string;
  paperLabel: string;
  question: string;
  options: string[];
  correctIndex: number;
  formulaHtml?: string;
  explanation: string;
}

export const QUIZ_QUESTIONS: QuizQuestion[];
export const QUIZ_QUESTION_COUNT: number;

export interface QuickQuizModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTopic: (topicId: string) => void;
}

export function QuickQuizModal(props: QuickQuizModalProps): JSX.Element | null;
