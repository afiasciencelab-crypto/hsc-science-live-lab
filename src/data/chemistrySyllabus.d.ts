import type { SyllabusPaper } from './physicsSyllabus';

export const chemistrySyllabus: SyllabusPaper[];

export function getChemistryCounts(
  paperId: string
): { chapterCount: number; topicCount: number } | null;
