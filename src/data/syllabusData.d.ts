import type { SyllabusPaper, SyllabusTopic } from './physicsSyllabus';

export interface TopicWithContext extends SyllabusTopic {
  paperId: string;
  paperTitle: string;
  chapterId: string;
  chapterNumber: number;
  chapterTitle: string;
}

export interface PaperCounts {
  chapterCount: number;
  topicCount: number;
}

export interface TotalSyllabusCounts {
  paperCount: number;
  chapterCount: number;
  topicCount: number;
  liveLabCount: number;
}

export const syllabusData: SyllabusPaper[];

export function getPaperById(paperId: string): SyllabusPaper | null;
export function getPaperCounts(paperId: string): PaperCounts | null;
export function getTopicById(topicId: string): TopicWithContext | null;
export function searchTopics(query: string): TopicWithContext[];
export function getTotalSyllabusCounts(): TotalSyllabusCounts;
