import { chemistrySyllabus } from './chemistrySyllabus.js';
import { physicsSyllabus } from './physicsSyllabus.js';

/**
 * Combined NCTB HSC Science syllabus across all 4 papers:
 * Physics 1st, Physics 2nd, Chemistry 1st, Chemistry 2nd.
 */
export const syllabusData = [...physicsSyllabus, ...chemistrySyllabus];

/**
 * Strip simple HTML tags so formula search works on plain text.
 */
function stripHtml(text) {
  return String(text ?? '').replace(/<[^>]*>/g, '');
}

/**
 * Returns a paper object by id ("physics-1", "physics-2", "chemistry-1", "chemistry-2").
 */
export function getPaperById(paperId) {
  return syllabusData.find((paper) => paper.id === paperId) ?? null;
}

/**
 * Returns chapter and topic counts for any paper id.
 */
export function getPaperCounts(paperId) {
  const paper = getPaperById(paperId);
  if (!paper) return null;
  const chapterCount = paper.chapters.length;
  const topicCount = paper.chapters.reduce((sum, chapter) => sum + chapter.topics.length, 0);
  return { chapterCount, topicCount };
}

/**
 * Finds a topic by its unique slug id across all 4 papers.
 * Returns the topic enriched with paper/chapter context, or null if not found.
 */
export function getTopicById(topicId) {
  if (!topicId) return null;
  for (const paper of syllabusData) {
    for (const chapter of paper.chapters) {
      const topic = chapter.topics.find((item) => item.id === topicId);
      if (topic) {
        return {
          ...topic,
          paperId: paper.id,
          paperTitle: paper.title,
          chapterId: chapter.id,
          chapterNumber: chapter.chapterNumber,
          chapterTitle: chapter.title,
        };
      }
    }
  }
  return null;
}

/**
 * Searches topics across all 4 papers by title, description, formula, variables, chapter, or paper name.
 */
export function searchTopics(query) {
  const normalized = String(query ?? '').trim().toLowerCase();
  if (!normalized) return [];

  const results = [];
  for (const paper of syllabusData) {
    const paperTitleLower = paper.title.toLowerCase();
    for (const chapter of paper.chapters) {
      const chapterTitleLower = chapter.title.toLowerCase();
      for (const topic of chapter.topics) {
        const formulaText = stripHtml(topic.formulaHtml).toLowerCase();
        const matches =
          topic.title.toLowerCase().includes(normalized) ||
          topic.shortDesc.toLowerCase().includes(normalized) ||
          topic.id.toLowerCase().includes(normalized) ||
          formulaText.includes(normalized) ||
          chapterTitleLower.includes(normalized) ||
          paperTitleLower.includes(normalized) ||
          topic.variables.some(
            (variable) =>
              variable.name.toLowerCase().includes(normalized) ||
              variable.symbol.toLowerCase().includes(normalized) ||
              variable.unit.toLowerCase().includes(normalized)
          );

        if (matches) {
          results.push({
            ...topic,
            paperId: paper.id,
            paperTitle: paper.title,
            chapterId: chapter.id,
            chapterNumber: chapter.chapterNumber,
            chapterTitle: chapter.title,
          });
        }
      }
    }
  }

  return results;
}

/**
 * Returns aggregate counts across all 4 papers.
 */
export function getTotalSyllabusCounts() {
  let chapterCount = 0;
  let topicCount = 0;
  let liveLabCount = 0;

  for (const paper of syllabusData) {
    chapterCount += paper.chapters.length;
    for (const chapter of paper.chapters) {
      topicCount += chapter.topics.length;
      liveLabCount += chapter.topics.filter((topic) => topic.hasLiveLab).length;
    }
  }

  return {
    paperCount: syllabusData.length,
    chapterCount,
    topicCount,
    liveLabCount,
  };
}
