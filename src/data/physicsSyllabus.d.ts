export interface TopicVariable {
  symbol: string;
  name: string;
  unit: string;
  min: number;
  max: number;
  defaultVal: number;
}

export interface SyllabusTopic {
  id: string;
  title: string;
  formulaHtml: string;
  formulaLatex?: string;
  shortDesc: string;
  variables: TopicVariable[];
  hasLiveLab: boolean;
}

export interface SyllabusChapter {
  id: string;
  chapterNumber: number;
  title: string;
  topics: SyllabusTopic[];
}

export interface SyllabusPaper {
  id: string;
  title: string;
  chapters: SyllabusChapter[];
}

export const physicsSyllabus: SyllabusPaper[];

export function getPhysicsCounts(
  paperId: string
): { chapterCount: number; topicCount: number } | null;
