import type { SyllabusChapter } from '../data/physicsSyllabus';
import type { SubjectItem } from '../data/subjects';

export interface ChapterViewProps {
  subject: SubjectItem;
  chapter: SyllabusChapter;
  chapterIndex?: number;
  onBack: () => void;
  onSelectTopic: (topicId: string) => void;
  onOpenSolvedExamples?: (topicId?: string | null) => void;
}

export function ChapterView(props: ChapterViewProps): JSX.Element;
