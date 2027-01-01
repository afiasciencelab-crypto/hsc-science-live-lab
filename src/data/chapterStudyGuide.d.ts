import type { SyllabusChapter } from './physicsSyllabus';
import type { QuizQuestion } from '../components/QuickQuizModal';

export interface ChapterMathStep {
  text?: string;
  latex?: string;
  html?: string;
}

export interface ChapterMathProblem {
  id: string;
  topicId: string | null;
  tag: string;
  title: string;
  question: string;
  givenLines: string[];
  steps: ChapterMathStep[];
  answer: string;
}

export interface CreativeQuestionPart {
  label: string;
  mark: string;
  type: string;
  question: string;
  answer: string;
}

export interface ChapterCreativeQuestion {
  id: string;
  boardTag: string;
  stem: string;
  parts: CreativeQuestionPart[];
}

export const CHAPTER_CREATIVE_QUESTIONS: Record<string, ChapterCreativeQuestion[]>;
export function getChapterMathProblems(chapter: SyllabusChapter): ChapterMathProblem[];
export function getChapterCreativeQuestions(chapter: SyllabusChapter): ChapterCreativeQuestion[];
export function getChapterMcqs(chapter: SyllabusChapter): QuizQuestion[];
