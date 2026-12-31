import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Atom,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Star,
  Table2,
} from 'lucide-react';
import { useProgress } from '../context/ProgressContext';
import {
  getPaperById,
  getPaperCounts,
  getTopicById,
  getTotalSyllabusCounts,
  type TopicWithContext,
} from '../data/syllabusData';
import { SUBJECTS, toBengaliNumber, type SubjectId, type SubjectItem } from '../data/subjects';
import type { ChemistryRefTab } from './ChemistryReferenceModal';
import { FormulaRenderer } from './FormulaRenderer';
import { FormulaText } from './FormulaText';
import { QUIZ_QUESTION_COUNT } from './QuickQuizModal';
import {
  ChapterIcon,
  SubjectToolIcon,
  getChapterPastelTheme,
} from './SubjectChapterIcons';

interface DashboardProps {
  selectedSubjectId: SubjectId | null;
  onSelectSubject: (subjectId: SubjectId | null) => void;
  onBackFromSubject?: () => void;
  onSelectTopic: (topicId: string) => void;
  onOpenFormulaSheet: () => void;
  onOpenQuiz: () => void;
  onOpenChemistryRef: (tab: ChemistryRefTab) => void;
  onOpenSolvedExamples?: (topicId?: string | null) => void;
}

const DASHBOARD_GRID_THEMES: Record<
  string,
  { card: string; iconWrap: string; badge: string; accent: string; bar: string }
> = {
  'physics-1': {
    card: 'bg-sky-50/80 border-sky-200/80 hover:border-sky-400/80 dark:bg-sky-950/45 dark:border-sky-400/25 dark:hover:border-sky-400/55',
    iconWrap: 'bg-white/85 border-sky-200/80 dark:bg-sky-900/45 dark:border-sky-400/25',
    badge: 'bg-sky-100/90 text-sky-900 dark:bg-sky-500/25 dark:text-sky-100',
    accent: 'text-sky-800 dark:text-sky-300',
    bar: 'bg-sky-600 dark:bg-sky-400',
  },
  'physics-2': {
    card: 'bg-indigo-50/80 border-indigo-200/80 hover:border-indigo-400/80 dark:bg-indigo-950/45 dark:border-indigo-400/25 dark:hover:border-indigo-400/55',
    iconWrap: 'bg-white/85 border-indigo-200/80 dark:bg-indigo-900/45 dark:border-indigo-400/25',
    badge: 'bg-indigo-100/90 text-indigo-900 dark:bg-indigo-500/25 dark:text-indigo-100',
    accent: 'text-indigo-800 dark:text-indigo-300',
    bar: 'bg-indigo-600 dark:bg-indigo-400',
  },
  'chemistry-1': {
    card: 'bg-emerald-50/80 border-emerald-200/80 hover:border-emerald-400/80 dark:bg-emerald-950/40 dark:border-emerald-400/25 dark:hover:border-emerald-400/55',
    iconWrap: 'bg-white/85 border-emerald-200/80 dark:bg-emerald-900/45 dark:border-emerald-400/25',
    badge: 'bg-emerald-100/90 text-emerald-900 dark:bg-emerald-500/25 dark:text-emerald-100',
    accent: 'text-emerald-800 dark:text-emerald-300',
    bar: 'bg-emerald-600 dark:bg-emerald-400',
  },
  'chemistry-2': {
    card: 'bg-amber-50/80 border-amber-200/80 hover:border-amber-400/80 dark:bg-amber-950/40 dark:border-amber-400/25 dark:hover:border-amber-400/55',
    iconWrap: 'bg-white/85 border-amber-200/80 dark:bg-amber-900/45 dark:border-amber-400/25',
    badge: 'bg-amber-100/90 text-amber-900 dark:bg-amber-500/25 dark:text-amber-100',
    accent: 'text-amber-800 dark:text-amber-300',
    bar: 'bg-amber-600 dark:bg-amber-400',
  },
  'formula-sheet': {
    card: 'bg-violet-50/80 border-violet-200/80 hover:border-violet-400/80 dark:bg-violet-950/40 dark:border-violet-400/25 dark:hover:border-violet-400/55',
    iconWrap: 'bg-white/85 border-violet-200/80 dark:bg-violet-900/45 dark:border-violet-400/25',
    badge: 'bg-violet-100/90 text-violet-900 dark:bg-violet-500/25 dark:text-violet-100',
    accent: 'text-violet-800 dark:text-violet-300',
    bar: 'bg-violet-600 dark:bg-violet-400',
  },
  'quiz-challenge': {
    card: 'bg-rose-50/80 border-rose-200/80 hover:border-rose-400/80 dark:bg-rose-950/40 dark:border-rose-400/25 dark:hover:border-rose-400/55',
    iconWrap: 'bg-white/85 border-rose-200/80 dark:bg-rose-900/45 dark:border-rose-400/25',
    badge: 'bg-rose-100/90 text-rose-900 dark:bg-rose-500/25 dark:text-rose-100',
    accent: 'text-rose-800 dark:text-rose-300',
    bar: 'bg-rose-600 dark:bg-rose-400',
  },
  'periodic-elements': {
    card: 'bg-teal-50/80 border-teal-200/80 hover:border-teal-400/80 dark:bg-teal-950/40 dark:border-teal-400/25 dark:hover:border-teal-400/55',
    iconWrap: 'bg-white/85 border-teal-200/80 dark:bg-teal-900/45 dark:border-teal-400/25',
    badge: 'bg-teal-100/90 text-teal-900 dark:bg-teal-500/25 dark:text-teal-100',
    accent: 'text-teal-800 dark:text-teal-300',
    bar: 'bg-teal-600 dark:bg-teal-400',
  },
  'solved-examples': {
    card: 'bg-blue-50/80 border-blue-200/80 hover:border-blue-400/80 dark:bg-blue-950/40 dark:border-blue-400/25 dark:hover:border-blue-400/55',
    iconWrap: 'bg-white/85 border-blue-200/80 dark:bg-blue-900/45 dark:border-blue-400/25',
    badge: 'bg-blue-100/90 text-blue-900 dark:bg-blue-500/25 dark:text-blue-100',
    accent: 'text-blue-800 dark:text-blue-300',
    bar: 'bg-blue-600 dark:bg-blue-400',
  },
};

function SubjectBrowserView({
  subject,
  onBack,
  onSelectTopic,
  onOpenChemistryRef,
}: {
  subject: SubjectItem;
  onBack: () => void;
  onSelectTopic: (topicId: string) => void;
  onOpenChemistryRef: (tab: ChemistryRefTab) => void;
}) {
  const { isCompleted, isBookmarked } = useProgress();
  const paper = getPaperById(subject.id);
  const counts = getPaperCounts(subject.id);

  // All chapters start collapsed by default
  const [expandedChapters, setExpandedChapters] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    setExpandedChapters(new Set());
  }, [subject.id]);

  const toggleChapter = (chapterId: string) => {
    setExpandedChapters((prev) => {
      const next = new Set(prev);
      if (next.has(chapterId)) next.delete(chapterId);
      else next.add(chapterId);
      return next;
    });
  };

  const completedInPaper = paper
    ? paper.chapters.reduce(
        (sum, ch) => sum + ch.topics.filter((topic) => isCompleted(topic.id)).length,
        0
      )
    : 0;
  const totalInPaper = counts?.topicCount ?? 0;
  const paperPercent = totalInPaper > 0 ? Math.round((completedInPaper / totalInPaper) * 100) : 0;

  return (
    <section className="space-y-3.5 sm:space-y-5">
      <button
        type="button"
        onClick={onBack}
        className="glass-pill inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:hover:bg-slate-800 sm:min-h-[40px] sm:text-sm"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>মূল পাতা</span>
      </button>

      {/* Sleek Subject Banner Header */}
      <div className={`rounded-2xl border p-3.5 sm:rounded-3xl sm:p-5 ${subject.cardBg} ${subject.cardBorder}`}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/80 bg-white/85 p-1.5 shadow-xs backdrop-blur-md dark:border-white/15 dark:bg-slate-900/60 sm:h-14 sm:w-14">
              <SubjectToolIcon id={subject.id} className="h-9 w-9 sm:h-11 sm:w-11" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {counts
                  ? `${toBengaliNumber(counts.chapterCount)}টি অধ্যায় · ${toBengaliNumber(counts.topicCount)}টি পাঠ`
                  : subject.paperLabel}
              </p>
              <h1 className="font-display mt-0.5 text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
                {subject.title}
              </h1>
            </div>
          </div>

          <div className="shrink-0 text-right">
            <p className={`font-mono text-xl font-bold tabular-nums sm:text-2xl ${subject.accentText}`}>
              {toBengaliNumber(paperPercent)}%
            </p>
            <p className="text-[11px] font-medium tabular-nums text-slate-700 dark:text-slate-200">
              {toBengaliNumber(completedInPaper)}/{toBengaliNumber(totalInPaper)}
            </p>
          </div>
        </div>

        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-900/10 dark:bg-white/15">
          <div
            className={`h-full rounded-full transition-all duration-300 ${subject.accentBar}`}
            style={{ width: `${paperPercent}%` }}
          />
        </div>
      </div>

      {/* Quick-Access Chemistry Reference Pills under রসায়ন ১ম পত্র */}
      {subject.id === 'chemistry-1' && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onOpenChemistryRef('elements')}
            className="glass-pill inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-emerald-900 hover:bg-white dark:text-emerald-200 dark:hover:bg-slate-800"
          >
            <Atom className="h-4 w-4 text-emerald-600 dark:text-emerald-300" aria-hidden="true" />
            <span>১১৮টি মৌল ও পর্যায় সারণি</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenChemistryRef('trends')}
            className="glass-pill inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-teal-900 hover:bg-white dark:text-teal-200 dark:hover:bg-slate-800"
          >
            <Table2 className="h-4 w-4 text-teal-600 dark:text-teal-300" aria-hidden="true" />
            <span>পর্যায়বৃত্ত ধর্মের চারণি</span>
          </button>
        </div>
      )}

      {/* Minimalist Collapsed Chapters List */}
      <div className="space-y-2.5">
        {paper?.chapters.map((chapter, chapterIdx) => {
          const isExpanded = expandedChapters.has(chapter.id);
          const pastel = getChapterPastelTheme(chapterIdx);

          return (
            <div
              key={chapter.id}
              className={`overflow-hidden rounded-2xl border shadow-[0_6px_22px_rgba(15,23,42,0.05)] backdrop-blur-md transition-all dark:shadow-[0_8px_24px_rgba(0,0,0,0.38)] ${pastel.card}`}
            >
              <button
                type="button"
                onClick={() => toggleChapter(chapter.id)}
                aria-expanded={isExpanded}
                className="flex min-h-[60px] w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-white/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-500 dark:hover:bg-white/5 sm:px-4 sm:py-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border backdrop-blur-md sm:h-11 sm:w-11 ${pastel.iconWrap}`}
                  >
                    <ChapterIcon chapterId={chapter.id} className="h-7 w-7 sm:h-8 sm:w-8" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10.5px] font-bold ${pastel.badge}`}
                      >
                        অধ্যায় {toBengaliNumber(chapter.chapterNumber)}
                      </span>
                      <span className="text-[11.5px] font-semibold text-slate-700 dark:text-slate-200">
                        {toBengaliNumber(chapter.topics.length)}টি পাঠ
                      </span>
                    </div>
                    <h3 className="font-display mt-0.5 whitespace-normal text-[14.5px] font-bold leading-snug text-slate-900 dark:text-white sm:text-base">
                      {chapter.title}
                    </h3>
                  </div>
                </div>
                {isExpanded ? (
                  <ChevronDown
                    className="h-4.5 w-4.5 shrink-0 text-slate-800 dark:text-slate-100"
                    aria-hidden="true"
                  />
                ) : (
                  <ChevronRight
                    className="h-4.5 w-4.5 shrink-0 text-slate-700 dark:text-slate-200"
                    aria-hidden="true"
                  />
                )}
              </button>

              {isExpanded && (
                <div className="space-y-2 border-t border-slate-300/45 bg-white/45 p-2.5 dark:border-white/10 dark:bg-slate-950/35 sm:p-3.5">
                  {chapter.topics.map((topic) => {
                    const completed = isCompleted(topic.id);
                    const bookmarked = isBookmarked(topic.id);
                    return (
                      <button
                        key={topic.id}
                        type="button"
                        onClick={() => onSelectTopic(topic.id)}
                        className="group glass-card flex w-full flex-col gap-2 rounded-xl p-3 text-left transition-all hover:border-sky-400/75 hover:bg-white/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:hover:border-sky-400/45 dark:hover:bg-slate-900/85 sm:p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2.5">
                          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                            {completed && (
                              <CheckCircle2
                                className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                                aria-label="সম্পন্ন"
                              />
                            )}
                            <span className="text-[14px] font-bold leading-snug text-slate-900 dark:text-white sm:text-[15px]">
                              {topic.title}
                            </span>
                            {bookmarked && (
                              <Star
                                className="h-3.5 w-3.5 shrink-0 fill-amber-500 text-amber-500"
                                aria-label="সংরক্ষিত"
                              />
                            )}
                            {topic.hasLiveLab && (
                              <span className="rounded-md bg-emerald-600/15 px-1.5 py-0.5 text-[10.5px] font-bold text-emerald-800 dark:bg-emerald-500/25 dark:text-emerald-200">
                                লাইভ
                              </span>
                            )}
                          </div>

                          <ArrowRight
                            className={`h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5 ${pastel.accent}`}
                            aria-hidden="true"
                          />
                        </div>

                        {/* Clean KaTeX Formula Strip */}
                        <div className="w-full rounded-lg border border-white/80 bg-white/80 px-2.5 py-1.5 text-center shadow-xs dark:border-white/10 dark:bg-slate-900/70">
                          <FormulaRenderer
                            latex={topic.formulaLatex}
                            html={topic.formulaHtml}
                            inline
                            display
                            className="justify-center text-[13px] font-semibold text-slate-900 dark:text-white sm:text-sm"
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function Dashboard({
  selectedSubjectId,
  onSelectSubject,
  onBackFromSubject,
  onSelectTopic,
  onOpenFormulaSheet,
  onOpenQuiz,
  onOpenChemistryRef,
  onOpenSolvedExamples,
}: DashboardProps) {
  const { completedTopics, bookmarkedTopics, isCompleted } = useProgress();
  const [showBookmarks, setShowBookmarks] = useState(false);

  const selectedSubject = SUBJECTS.find((item) => item.id === selectedSubjectId) ?? null;

  if (selectedSubject) {
    return (
      <SubjectBrowserView
        subject={selectedSubject}
        onBack={() => (onBackFromSubject ? onBackFromSubject() : onSelectSubject(null))}
        onSelectTopic={onSelectTopic}
        onOpenChemistryRef={onOpenChemistryRef}
      />
    );
  }

  const totals = getTotalSyllabusCounts();
  const completedCount = completedTopics.length;
  const completedPercent =
    totals.topicCount > 0 ? Math.round((completedCount / totals.topicCount) * 100) : 0;

  const bookmarkedTopicItems = bookmarkedTopics
    .map((id) => getTopicById(id))
    .filter((item): item is TopicWithContext => item !== null);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Sleek Compact Glassmorphism Welcome Header */}
      <section className="glass-card flex flex-col gap-3 rounded-2xl px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:rounded-3xl sm:px-6 sm:py-4">
        <div className="flex min-w-0 items-center gap-3.5 sm:gap-4">
          <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-white/80 bg-white p-1 shadow-md sm:h-24 sm:w-24">
            <img
              src="/afia_original_design_animation-1.gif"
              alt="Afia Science Lab"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={(e) => {
                const img = e.currentTarget;
                if (img.dataset.fallbackApplied) return;
                img.dataset.fallbackApplied = '1';
                img.src =
                  'https://raw.githubusercontent.com/afiasciencelab-crypto/hsc-science-live-lab/main/public/afia_original_design_animation-1.gif';
              }}
              className="h-full w-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
              আফিয়া সায়েন্স ল্যাব
            </h1>
            <p className="mt-0.5 text-xs font-medium text-slate-700 dark:text-slate-200 sm:text-sm">
              পদার্থবিজ্ঞান ও রসায়নের ইন্টার‍্যাক্টিভ লাইভ ল্যাব
            </p>
          </div>
        </div>

        <div className="glass-pill inline-flex w-fit shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold tabular-nums text-sky-900 dark:text-sky-100">
          <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
          <span>
            {toBengaliNumber(completedPercent)}% • {toBengaliNumber(completedCount)}/
            {toBengaliNumber(totals.topicCount)} পাঠ
          </span>
        </div>
      </section>

      {/* Slim Collapsible Bookmarks Strip (only if bookmarks > 0) */}
      {bookmarkedTopicItems.length > 0 && (
        <section aria-label="সংরক্ষিত পাঠসমূহ" className="space-y-2">
          <button
            type="button"
            onClick={() => setShowBookmarks((prev) => !prev)}
            aria-expanded={showBookmarks}
            className="glass-pill inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-bold text-amber-900 transition-colors hover:bg-white dark:text-amber-200 dark:hover:bg-slate-800"
          >
            <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" aria-hidden="true" />
            <span>
              সংরক্ষিত পাঠসমূহ ({toBengaliNumber(bookmarkedTopicItems.length)})
            </span>
            {showBookmarks ? (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>

          {showBookmarks && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {bookmarkedTopicItems.map((topic) => (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => onSelectTopic(topic.id)}
                  className="glass-card flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left transition-colors hover:border-amber-400/75"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      {isCompleted(topic.id) && (
                        <CheckCircle2
                          className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                          aria-label="সম্পন্ন"
                        />
                      )}
                      <span className="truncate text-xs font-bold text-slate-900 dark:text-white sm:text-sm">
                        {topic.title}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate text-[11px] font-medium text-sky-800 dark:text-sky-200">
                      <FormulaText latex={topic.formulaLatex} html={topic.formulaHtml} />
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Minimalist 8-Card Glassmorphism Grid */}
      <section aria-label="বিষয় ও ল্যাব কর্নার">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {SUBJECTS.map((subject) => {
            const theme = DASHBOARD_GRID_THEMES[subject.id];
            const paper = getPaperById(subject.id);
            const paperCounts = getPaperCounts(subject.id);
            const doneInPaper = paper
              ? paper.chapters.reduce(
                  (sum, ch) => sum + ch.topics.filter((topic) => isCompleted(topic.id)).length,
                  0
                )
              : 0;
            const totalInPaper = paperCounts?.topicCount ?? 0;
            const paperPct =
              totalInPaper > 0 ? Math.round((doneInPaper / totalInPaper) * 100) : 0;

            return (
              <button
                key={subject.id}
                type="button"
                onClick={() => onSelectSubject(subject.id)}
                className={`group flex flex-col justify-between rounded-2xl border p-3 text-left shadow-[0_6px_22px_rgba(15,23,42,0.06)] backdrop-blur-xl transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 active:scale-[0.98] dark:shadow-[0_8px_24px_rgba(0,0,0,0.4)] sm:p-4 ${theme.card}`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border shadow-xs transition-transform duration-150 group-hover:scale-105 sm:h-13 sm:w-13 sm:rounded-2xl ${theme.iconWrap}`}
                    >
                      <SubjectToolIcon id={subject.id} className="h-8 w-8 sm:h-10 sm:w-10" />
                    </span>
                    <span
                      className={`rounded-lg px-2 py-0.5 text-[10.5px] font-bold tabular-nums ${theme.badge}`}
                    >
                      {toBengaliNumber(paperCounts?.chapterCount ?? 0)} অধ্যায়
                    </span>
                  </div>

                  <h2 className="font-display mt-2.5 text-[14.5px] font-bold leading-snug text-slate-900 dark:text-white sm:text-base">
                    {subject.title}
                  </h2>
                </div>

                <div className="mt-2.5 space-y-1.5 border-t border-slate-900/10 pt-2 dark:border-white/12">
                  <div className="flex items-center justify-between text-[11px] font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                    <span>
                      {toBengaliNumber(doneInPaper)}/{toBengaliNumber(totalInPaper)} পাঠ
                    </span>
                    <span className={`font-mono font-bold ${theme.accent}`}>
                      {toBengaliNumber(paperPct)}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-900/10 dark:bg-white/15">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${theme.bar}`}
                      style={{ width: `${paperPct}%` }}
                    />
                  </div>
                </div>
              </button>
            );
          })}

          {/* 5. সূত্র ভান্ডার */}
          <button
            type="button"
            onClick={onOpenFormulaSheet}
            className={`group flex flex-col justify-between rounded-2xl border p-3 text-left shadow-[0_6px_22px_rgba(15,23,42,0.06)] backdrop-blur-xl transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 active:scale-[0.98] dark:shadow-[0_8px_24px_rgba(0,0,0,0.4)] sm:p-4 ${DASHBOARD_GRID_THEMES['formula-sheet'].card}`}
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border shadow-xs transition-transform duration-150 group-hover:scale-105 sm:h-13 sm:w-13 sm:rounded-2xl ${DASHBOARD_GRID_THEMES['formula-sheet'].iconWrap}`}
                >
                  <SubjectToolIcon id="formula-sheet" className="h-8 w-8 sm:h-10 sm:w-10" />
                </span>
                <span
                  className={`rounded-lg px-2 py-0.5 text-[10.5px] font-bold tabular-nums ${DASHBOARD_GRID_THEMES['formula-sheet'].badge}`}
                >
                  {toBengaliNumber(totals.topicCount)}টি
                </span>
              </div>

              <h2 className="font-display mt-2.5 text-[14.5px] font-bold leading-snug text-slate-900 dark:text-white sm:text-base">
                সূত্র ভান্ডার
              </h2>
            </div>

            <div className="mt-2.5 flex items-center justify-between border-t border-slate-900/10 pt-2 text-xs font-bold text-violet-800 dark:border-white/12 dark:text-violet-300">
              <span>সব সূত্র</span>
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </div>
          </button>

          {/* 6. কুইজ চ্যালেঞ্জ */}
          <button
            type="button"
            onClick={onOpenQuiz}
            className={`group flex flex-col justify-between rounded-2xl border p-3 text-left shadow-[0_6px_22px_rgba(15,23,42,0.06)] backdrop-blur-xl transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 active:scale-[0.98] dark:shadow-[0_8px_24px_rgba(0,0,0,0.4)] sm:p-4 ${DASHBOARD_GRID_THEMES['quiz-challenge'].card}`}
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border shadow-xs transition-transform duration-150 group-hover:scale-105 sm:h-13 sm:w-13 sm:rounded-2xl ${DASHBOARD_GRID_THEMES['quiz-challenge'].iconWrap}`}
                >
                  <SubjectToolIcon id="quiz-challenge" className="h-8 w-8 sm:h-10 sm:w-10" />
                </span>
                <span
                  className={`rounded-lg px-2 py-0.5 text-[10.5px] font-bold tabular-nums ${DASHBOARD_GRID_THEMES['quiz-challenge'].badge}`}
                >
                  {toBengaliNumber(QUIZ_QUESTION_COUNT)} প্রশ্ন
                </span>
              </div>

              <h2 className="font-display mt-2.5 text-[14.5px] font-bold leading-snug text-slate-900 dark:text-white sm:text-base">
                কুইজ চ্যালেঞ্জ
              </h2>
            </div>

            <div className="mt-2.5 flex items-center justify-between border-t border-slate-900/10 pt-2 text-xs font-bold text-rose-800 dark:border-white/12 dark:text-rose-300">
              <span>অনুশীলন কুইজ</span>
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </div>
          </button>

          {/* 7. ১১৮টি মৌল ও পর্যায় সারণি */}
          <button
            type="button"
            onClick={() => onOpenChemistryRef('elements')}
            className={`group flex flex-col justify-between rounded-2xl border p-3 text-left shadow-[0_6px_22px_rgba(15,23,42,0.06)] backdrop-blur-xl transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 active:scale-[0.98] dark:shadow-[0_8px_24px_rgba(0,0,0,0.4)] sm:p-4 ${DASHBOARD_GRID_THEMES['periodic-elements'].card}`}
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border shadow-xs transition-transform duration-150 group-hover:scale-105 sm:h-13 sm:w-13 sm:rounded-2xl ${DASHBOARD_GRID_THEMES['periodic-elements'].iconWrap}`}
                >
                  <SubjectToolIcon id="periodic-elements" className="h-8 w-8 sm:h-10 sm:w-10" />
                </span>
                <span
                  className={`rounded-lg px-2 py-0.5 text-[10.5px] font-bold tabular-nums ${DASHBOARD_GRID_THEMES['periodic-elements'].badge}`}
                >
                  ১১৮ মৌল
                </span>
              </div>

              <h2 className="font-display mt-2.5 text-[14.5px] font-bold leading-snug text-slate-900 dark:text-white sm:text-base">
                ১১৮টি মৌল ও পর্যায় সারণি
              </h2>
            </div>

            <div className="mt-2.5 flex items-center justify-between border-t border-slate-900/10 pt-2 text-xs font-bold text-teal-800 dark:border-white/12 dark:text-teal-300">
              <span>সারণি দেখুন</span>
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </div>
          </button>

          {/* 8. বোর্ড অঙ্ক ও উদাহরণ */}
          {onOpenSolvedExamples && (
            <button
              type="button"
              onClick={() => onOpenSolvedExamples(null)}
              className={`group flex flex-col justify-between rounded-2xl border p-3 text-left shadow-[0_6px_22px_rgba(15,23,42,0.06)] backdrop-blur-xl transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 active:scale-[0.98] dark:shadow-[0_8px_24px_rgba(0,0,0,0.4)] sm:p-4 ${DASHBOARD_GRID_THEMES['solved-examples'].card}`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border shadow-xs transition-transform duration-150 group-hover:scale-105 sm:h-13 sm:w-13 sm:rounded-2xl ${DASHBOARD_GRID_THEMES['solved-examples'].iconWrap}`}
                  >
                    <SubjectToolIcon id="solved-examples" className="h-8 w-8 sm:h-10 sm:w-10" />
                  </span>
                  <span
                    className={`rounded-lg px-2 py-0.5 text-[10.5px] font-bold ${DASHBOARD_GRID_THEMES['solved-examples'].badge}`}
                  >
                    সমাধান
                  </span>
                </div>

                <h2 className="font-display mt-2.5 text-[14.5px] font-bold leading-snug text-slate-900 dark:text-white sm:text-base">
                  বোর্ড অঙ্ক ও উদাহরণ
                </h2>
              </div>

              <div className="mt-2.5 flex items-center justify-between border-t border-slate-900/10 pt-2 text-xs font-bold text-blue-800 dark:border-white/12 dark:text-blue-300">
                <span>অঙ্ক দেখুন</span>
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </div>
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
