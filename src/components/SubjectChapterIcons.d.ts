export interface ChapterPastelTheme {
  card: string;
  badge: string;
  iconWrap: string;
  accent: string;
}

export const CHAPTER_PASTEL_THEMES: ChapterPastelTheme[];

export function getChapterPastelTheme(index?: number): ChapterPastelTheme;

export function SubjectToolIcon(props: {
  id:
    | 'physics-1'
    | 'physics-2'
    | 'chemistry-1'
    | 'chemistry-2'
    | 'formula-sheet'
    | 'quiz-challenge'
    | 'periodic-elements'
    | 'solved-examples'
    | string;
  className?: string;
}): JSX.Element;

export function ChapterIcon(props: {
  chapterId: string;
  className?: string;
}): JSX.Element;
