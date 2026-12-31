import type { SubjectId } from '../data/subjects';
import type { TopicWithContext } from '../data/syllabusData';

export interface TopicWorkspaceProps {
  topic: TopicWithContext;
  onGoHome: () => void;
  onSelectSubject: (subjectId: SubjectId) => void;
  onOpenSolvedExamples?: (topicId: string) => void;
  simulationFocusNonce?: number;
}

export function TopicWorkspace(props: TopicWorkspaceProps): JSX.Element;
