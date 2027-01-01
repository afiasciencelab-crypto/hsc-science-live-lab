import type { SubjectId } from '../data/subjects';
import type { TopicWithContext } from '../data/syllabusData';

export interface TopicWorkspaceProps {
  topic: TopicWithContext;
  onBack: () => void;
  onSelectSubject: (subjectId: SubjectId) => void;
  onOpenSolvedExamples?: (topicId?: string | null) => void;
  onOpenReverseSolver?: (topicOrSolverId?: string | null) => void;
  simulationFocusNonce?: number;
}

export function TopicWorkspace(props: TopicWorkspaceProps): JSX.Element;
