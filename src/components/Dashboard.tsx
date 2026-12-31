import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Atom,
  BookOpen,
  BookOpenCheck,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Compass,
  FlaskConical,
  Star,
  Table2,
} from 'lucide-react';
import { useProgress } from '../context/ProgressContext';
import {
  getPaperById,
  getPaperCounts,
  getTopicById,
  getTotalSyllabusCounts,
  syllabusData,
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
  onSelectTopic: (topicId: string) => void;
  onOpenFormulaSheet: () => void;
  onOpenQuiz: () => void;
  onOpenChemistryRef: (tab: ChemistryRefTab) => void;
  onOpenSolvedExamples?: (topicId?: string | null) => void;
}

const LIVE_LAB_FILTERS: Array<{ id: 'all' | SubjectId; label: string }> = [
  { id: 'all', label: 'সবগুলো' },
  { id: 'physics-1', label: 'পদার্থ ১ম' },
  { id: 'physics-2', label: 'পদার্থ ২য়' },
  { id: 'chemistry-1', label: 'রসায়ন ১ম' },
  { id: 'chemistry-2', label: 'রসায়ন ২য়' },
];

const subjectMetaMap = new Map(SUBJECTS.map((item) => [item.id, item]));

const HERO_IMAGE_SRC = '/src/assets/images/hero_science_lab_1798571167582.jpg';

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

  const [expandedChapters, setExpandedChapters] = useState<Set<string>>(() => {
    const firstChapterId = paper?.chapters[0]?.id;
    return firstChapterId ? new Set([firstChapterId]) : new Set();
  });

  useEffect(() => {
    const firstChapterId = paper?.chapters[0]?.id;
    setExpandedChapters(firstChapterId ? new Set([firstChapterId]) : new Set());
  }, [subject.id, paper]);

  const toggleChapter = (chapterId: string) => {
    setExpandedChapters((prev) => {
      const next = new Set(prev);
      if (next.has(chapterId)) next.delete(chapterId);
      else next.add(chapterId);
      return next;
    });
  };

  const allExpanded = paper ? expandedChapters.size === paper.chapters.length : false;
  const toggleAllChapters = () => {
    if (!paper) return;
    setExpandedChapters(
      allExpanded ? new Set() : new Set(paper.chapters.map((chapter) => chapter.id))
    );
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
    <section className="space-y-4 sm:space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="glass-pill inline-flex min-h-[42px] items-center gap-2 rounded-xl px-3.5 text-sm font-semibold transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:hover:bg-slate-800"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>মূল পাতায় ফিরুন</span>
      </button>

      {/* Subject Banner Header */}
      <div className={`rounded-2xl border p-3.5 sm:rounded-3xl sm:p-6 ${subject.cardBg} ${subject.cardBorder}`}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3 sm:gap-4">
            <span className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl border border-white/80 bg-white/85 p-1.5 shadow-xs backdrop-blur-md dark:border-white/15 dark:bg-slate-900/60 sm:h-15 sm:w-15">
              <SubjectToolIcon id={subject.id} className="h-10 w-10 sm:h-12 sm:w-12" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {subject.discipline} · {subject.paperLabel}
                {counts
                  ? ` · ${toBengaliNumber(counts.chapterCount)}টি অধ্যায় · ${toBengaliNumber(counts.topicCount)}টি টপিক`
                  : ''}
              </p>
              <h1 className="font-display mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                {subject.title}
              </h1>
              <p className="mt-1.5 max-w-2xl text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200 sm:text-[15px]">
                {subject.description}
              </p>
            </div>
          </div>

          <div className="shrink-0 sm:text-right">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">পড়া সম্পন্ন</p>
            <p className={`font-mono text-2xl font-bold tabular-nums ${subject.accentText}`}>
              {toBengaliNumber(paperPercent)}%
            </p>
            <p className="text-xs font-medium tabular-nums text-slate-700 dark:text-slate-200">
              {toBengaliNumber(completedInPaper)} / {toBengaliNumber(totalInPaper)}টি পাঠ
            </p>
          </div>
        </div>

        <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-900/10 dark:bg-white/15">
          <div
            className={`h-full rounded-full transition-all duration-300 ${subject.accentBar}`}
            style={{ width: `${paperPercent}%` }}
          />
        </div>
      </div>

      {/* Quick-Access Chemistry Reference Tables under রসায়ন ১ম পত্র */}
      {subject.id === 'chemistry-1' && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => onOpenChemistryRef('elements')}
            className="group flex items-center justify-between gap-3 rounded-2xl border border-emerald-200/85 bg-emerald-50/85 p-3.5 text-left shadow-[0_6px_22px_rgba(15,23,42,0.05)] backdrop-blur-xl transition-all hover:border-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:border-emerald-400/25 dark:bg-emerald-950/45 sm:p-4"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-white text-emerald-700 shadow-xs dark:border-emerald-400/30 dark:bg-emerald-900/50 dark:text-emerald-300">
                <Atom className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-bold leading-snug text-slate-900 dark:text-white sm:text-[15px]">
                  ১১৮টি মৌলের নাম, প্রতীক ও পারমাণবিক ভর
                </h2>
                <p className="mt-0.5 text-xs text-slate-700 dark:text-slate-200">
                  সব ১১৮টি মৌল সার্চ ও গ্রুপ-পর্যায়সহ একসাথে দেখুন
                </p>
              </div>
            </div>
            <ArrowRight
              className="h-4 w-4 shrink-0 text-emerald-700 transition-transform group-hover:translate-x-0.5 dark:text-emerald-300"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => onOpenChemistryRef('trends')}
            className="group flex items-center justify-between gap-3 rounded-2xl border border-teal-200/85 bg-teal-50/85 p-3.5 text-left shadow-[0_6px_22px_rgba(15,23,42,0.05)] backdrop-blur-xl transition-all hover:border-teal-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:border-teal-400/25 dark:bg-teal-950/45 sm:p-4"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-teal-200 bg-white text-teal-700 shadow-xs dark:border-teal-400/30 dark:bg-teal-900/50 dark:text-teal-300">
                <Table2 className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-bold leading-snug text-slate-900 dark:text-white sm:text-[15px]">
                  মৌলের পর্যায়বৃত্ত ধর্মের চারণি
                </h2>
                <p className="mt-0.5 text-xs text-slate-700 dark:text-slate-200">
                  আকার, আয়নিকরণ শক্তি, EN ও বোর্ডের ব্যতিক্রম তুলনা
                </p>
              </div>
            </div>
            <ArrowRight
              className="h-4 w-4 shrink-0 text-teal-700 transition-transform group-hover:translate-x-0.5 dark:text-teal-300"
              aria-hidden="true"
            />
          </button>
        </div>
      )}

      {/* Full-Width Horizontal Pastel Frosted Glass Chapter Banners */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white sm:text-xl">
            অধ্যায়সমূহ
          </h2>
          {paper && paper.chapters.length > 0 && (
            <button
              type="button"
              onClick={toggleAllChapters}
              className="glass-pill inline-flex min-h-[38px] items-center rounded-xl px-3 text-xs font-semibold transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:hover:bg-slate-800"
            >
              {allExpanded ? 'সব অধ্যায় গুটিয়ে নিন' : 'সব অধ্যায় একসাথে দেখুন'}
            </button>
          )}
        </div>

        <div className="space-y-3">
          {paper?.chapters.map((chapter, chapterIdx) => {
            const isExpanded = expandedChapters.has(chapter.id);
            const chapterCompletedCount = chapter.topics.filter((topic) =>
              isCompleted(topic.id)
            ).length;
            const pastel = getChapterPastelTheme(chapterIdx);

            return (
              <div
                key={chapter.id}
                className={`overflow-hidden rounded-2xl border shadow-[0_6px_24px_rgba(15,23,42,0.06)] backdrop-blur-md transition-all dark:shadow-[0_8px_28px_rgba(0,0,0,0.4)] ${pastel.card}`}
              >
                <button
                  type="button"
                  onClick={() => toggleChapter(chapter.id)}
                  aria-expanded={isExpanded}
                  className="flex min-h-[68px] w-full items-center justify-between gap-3 px-3.5 py-3 text-left transition-colors hover:bg-white/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-500 dark:hover:bg-white/5 sm:px-5 sm:py-3.5"
                >
                  <div className="flex min-w-0 items-center gap-3 sm:gap-3.5">
                    <span
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border backdrop-blur-md ${pastel.iconWrap}`}
                    >
                      <ChapterIcon chapterId={chapter.id} className="h-9 w-9" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold ${pastel.badge}`}
                        >
                          অধ্যায় {toBengaliNumber(chapter.chapterNumber)}
                        </span>
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                          {toBengaliNumber(chapter.topics.length)}টি টপিক
                          {chapterCompletedCount > 0
                            ? ` · ${toBengaliNumber(chapterCompletedCount)}টি শেষ`
                            : ''}
                        </span>
                      </div>
                      <h3 className="font-display mt-1 whitespace-normal text-[15px] font-bold leading-snug text-slate-900 dark:text-white sm:text-lg">
                        {chapter.title}
                      </h3>
                    </div>
                  </div>
                  {isExpanded ? (
                    <ChevronDown
                      className="h-5 w-5 shrink-0 text-slate-800 dark:text-slate-100"
                      aria-hidden="true"
                    />
                  ) : (
                    <ChevronRight
                      className="h-5 w-5 shrink-0 text-slate-700 dark:text-slate-200"
                      aria-hidden="true"
                    />
                  )}
                </button>

                {isExpanded && (
                  <div className="space-y-2.5 border-t border-slate-300/50 bg-white/45 p-3 dark:border-white/10 dark:bg-slate-950/35 sm:p-4">
                    {chapter.topics.map((topic) => {
                      const completed = isCompleted(topic.id);
                      const bookmarked = isBookmarked(topic.id);
                      return (
                        <button
                          key={topic.id}
                          type="button"
                          onClick={() => onSelectTopic(topic.id)}
                          className="group glass-card flex w-full flex-col gap-2.5 rounded-2xl p-3 text-left transition-all hover:border-sky-400/75 hover:bg-white/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:hover:border-sky-400/45 dark:hover:bg-slate-900/85 sm:p-4"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex min-w-0 flex-wrap items-center gap-2">
                              {completed && (
                                <CheckCircle2
                                  className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                                  aria-label="সম্পন্ন"
                                />
                              )}
                              <span className="text-[15px] font-bold leading-snug text-slate-900 dark:text-white sm:text-base">
                                {topic.title}
                              </span>
                              {bookmarked && (
                                <Star
                                  className="h-3.5 w-3.5 shrink-0 fill-amber-500 text-amber-500"
                                  aria-label="সংরক্ষিত"
                                />
                              )}
                              {topic.hasLiveLab && (
                                <span className="rounded-md bg-emerald-600/15 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-500/25 dark:text-emerald-200">
                                  লাইভ ল্যাব
                                </span>
                              )}
                            </div>

                            <span
                              className={`inline-flex shrink-0 items-center gap-1 text-xs font-bold sm:text-sm ${pastel.accent}`}
                            >
                              <span>ল্যাব দেখুন</span>
                              <ArrowRight
                                className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                                aria-hidden="true"
                              />
                            </span>
                          </div>

                          {/* Centered KaTeX Formula Strip */}
                          <div className="w-full rounded-xl border border-white/80 bg-white/80 px-2.5 py-2 text-center shadow-xs backdrop-blur-sm dark:border-white/10 dark:bg-slate-900/70">
                            <FormulaRenderer
                              latex={topic.formulaLatex}
                              html={topic.formulaHtml}
                              inline
                              display
                              className="justify-center text-[13px] font-semibold text-slate-900 dark:text-white sm:text-sm"
                            />
                          </div>

                          {/* Clear Variable Definitions Right Below */}
                          {Array.isArray(topic.variables) && topic.variables.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {topic.variables.map((v) => (
                                <span
                                  key={v.symbol}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200/80 bg-white/75 px-2 py-1 text-xs font-medium text-slate-800 dark:border-white/10 dark:bg-white/5 dark:text-slate-100"
                                >
                                  <span className="font-mono font-bold text-sky-800 dark:text-sky-300">
                                    {v.symbol}
                                  </span>
                                  <span>= {v.name}</span>
                                  {v.unit ? (
                                    <span className="text-[11px] text-slate-700 dark:text-slate-200">
                                      ({v.unit})
                                    </span>
                                  ) : null}
                                </span>
                              ))}
                            </div>
                          )}

                          <p className="text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200">
                            {topic.shortDesc}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function Dashboard({
  selectedSubjectId,
  onSelectSubject,
  onSelectTopic,
  onOpenFormulaSheet,
  onOpenQuiz,
  onOpenChemistryRef,
  onOpenSolvedExamples,
}: DashboardProps) {
  const { completedTopics, bookmarkedTopics, isCompleted } = useProgress();
  const [liveLabFilter, setLiveLabFilter] = useState<'all' | SubjectId>('all');

  const allLiveLabs = useMemo<TopicWithContext[]>(() => {
    const items: TopicWithContext[] = [];
    for (const paper of syllabusData) {
      for (const chapter of paper.chapters) {
        for (const topic of chapter.topics) {
          if (topic.hasLiveLab) {
            items.push({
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
    return items;
  }, []);

  const visibleLiveLabs = useMemo(
    () =>
      liveLabFilter === 'all'
        ? allLiveLabs
        : allLiveLabs.filter((lab) => lab.paperId === liveLabFilter),
    [allLiveLabs, liveLabFilter]
  );

  const selectedSubject = SUBJECTS.find((item) => item.id === selectedSubjectId) ?? null;

  if (selectedSubject) {
    return (
      <SubjectBrowserView
        subject={selectedSubject}
        onBack={() => onSelectSubject(null)}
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

  const scrollToSubjects = () => {
    document.getElementById('subjects-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="space-y-5 sm:space-y-7">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-white/20 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white shadow-[0_14px_40px_rgba(15,23,42,0.22)] sm:rounded-3xl">
        <div className="grid items-stretch lg:grid-cols-12">
          <div className="relative z-10 flex flex-col justify-center px-4 py-5 sm:px-8 sm:py-9 lg:col-span-7 lg:py-10">
            <p className="text-xs font-semibold text-sky-200">
              উচ্চমাধ্যমিক বিজ্ঞান · {toBengaliNumber(totals.chapterCount)}টি অধ্যায় ·{' '}
              {toBengaliNumber(totals.topicCount)}টি পাঠ ·{' '}
              {toBengaliNumber(allLiveLabs.length)}টি লাইভ ল্যাব
            </p>
            <h1 className="font-display mt-2 max-w-xl text-balance text-[1.6rem] font-bold leading-[1.24] tracking-tight text-white sm:text-4xl lg:text-[2.5rem]">
              হাতে-কলমে HSC বিজ্ঞান শিখুন, চোখের সামনে
            </h1>
            <p className="mt-2.5 max-w-xl text-sm font-normal leading-relaxed text-slate-100/95 sm:text-base">
              বইয়ের জটিল সূত্র, বিক্রিয়া আর লেখচিত্রগুলো এবার নিজেই নাড়াচাড়া করে বুঝে নিন। বাংলাদেশের উচ্চমাধ্যমিক শিক্ষার্থীদের জন্য সহজ, দ্রুত ও প্রাণবন্ত ভার্চুয়াল বিজ্ঞান ল্যাব।
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2.5 sm:mt-5 sm:gap-3">
              <button
                type="button"
                onClick={scrollToSubjects}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 active:scale-[0.98] sm:text-[15px]"
              >
                <span>বিষয় বেছে নিন</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onSelectSubject('physics-1')}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 active:scale-[0.98] sm:px-5 sm:text-[15px]"
              >
                <Compass className="h-4 w-4 text-sky-300" aria-hidden="true" />
                <span>পদার্থবিজ্ঞান ১ম পত্র</span>
              </button>
            </div>
          </div>

          <div className="relative min-h-[180px] overflow-hidden bg-gradient-to-br from-slate-800 via-indigo-950 to-sky-950 sm:min-h-[220px] lg:col-span-5 lg:min-h-full">
            <img
              src={HERO_IMAGE_SRC}
              alt="প্রিজমের আলো বিচ্ছুরণ, তরঙ্গ গ্রাফ, সরল দোলক ও রসায়নের ফ্লাস্কসহ আধুনিক ভার্চুয়াল বিজ্ঞান ল্যাব"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover object-center lg:absolute lg:inset-0"
            />
            <div
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/25 to-transparent lg:bg-gradient-to-r lg:from-slate-900 lg:via-slate-900/25 lg:to-transparent"
              aria-hidden="true"
            />
          </div>
        </div>
      </section>

      {/* Modern 6-Card Pastel Glassmorphism Grid (Subjects + Formula Sheet + Quiz) */}
      <section id="subjects-section" className="scroll-mt-28 space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
              বিষয় ও প্রস্তুতি কর্নার
            </h2>
            <p className="mt-0.5 text-sm font-normal text-slate-700 dark:text-slate-200">
              পছন্দের বিষয়, সূত্র ভান্ডার কিংবা কুইজে ট্যাপ করে শুরু করুন
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-3.5">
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
                className={`group flex flex-col justify-between rounded-2xl border p-3 text-left shadow-[0_6px_24px_rgba(15,23,42,0.06)] backdrop-blur-xl transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 active:scale-[0.98] dark:shadow-[0_8px_26px_rgba(0,0,0,0.4)] sm:p-4 ${theme.card}`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border shadow-xs transition-transform duration-150 group-hover:scale-105 sm:h-14 sm:w-14 ${theme.iconWrap}`}
                    >
                      <SubjectToolIcon id={subject.id} className="h-9 w-9 sm:h-11 sm:w-11" />
                    </span>
                    <span
                      className={`rounded-lg px-2 py-0.5 text-[11px] font-bold tabular-nums ${theme.badge}`}
                    >
                      {toBengaliNumber(paperCounts?.chapterCount ?? 0)} অধ্যায়
                    </span>
                  </div>

                  <h3 className="font-display mt-3 text-[15px] font-bold leading-snug text-slate-900 dark:text-white sm:text-lg">
                    {subject.title}
                  </h3>
                  <p className="mt-0.5 text-xs font-medium text-slate-700 dark:text-slate-200">
                    {toBengaliNumber(totalInPaper)}টি পাঠ ও ল্যাব
                  </p>
                </div>

                <div className="mt-3 space-y-1.5 border-t border-slate-900/10 pt-2.5 dark:border-white/12">
                  <div className="flex items-center justify-between text-[11.5px] font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                    <span>সম্পন্ন {toBengaliNumber(doneInPaper)}/{toBengaliNumber(totalInPaper)}</span>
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

          {/* 5th Card: সূত্র ভান্ডার */}
          <button
            type="button"
            onClick={onOpenFormulaSheet}
            className={`group flex flex-col justify-between rounded-2xl border p-3 text-left shadow-[0_6px_24px_rgba(15,23,42,0.06)] backdrop-blur-xl transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 active:scale-[0.98] dark:shadow-[0_8px_26px_rgba(0,0,0,0.4)] sm:p-4 ${DASHBOARD_GRID_THEMES['formula-sheet'].card}`}
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <span
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border shadow-xs transition-transform duration-150 group-hover:scale-105 sm:h-14 sm:w-14 ${DASHBOARD_GRID_THEMES['formula-sheet'].iconWrap}`}
                >
                  <SubjectToolIcon id="formula-sheet" className="h-9 w-9 sm:h-11 sm:w-11" />
                </span>
                <span
                  className={`rounded-lg px-2 py-0.5 text-[11px] font-bold tabular-nums ${DASHBOARD_GRID_THEMES['formula-sheet'].badge}`}
                >
                  {toBengaliNumber(totals.topicCount)}টি সূত্র
                </span>
              </div>

              <h3 className="font-display mt-3 text-[15px] font-bold leading-snug text-slate-900 dark:text-white sm:text-lg">
                সূত্র ভান্ডার
              </h3>
              <p className="mt-0.5 text-xs font-normal leading-relaxed text-slate-700 dark:text-slate-200">
                সব অধ্যায়ের প্রয়োজনীয় সূত্র ও একক একনজরে
              </p>
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-slate-900/10 pt-2.5 text-xs font-bold text-violet-800 dark:border-white/12 dark:text-violet-300">
              <span>সূত্র দেখুন</span>
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </div>
          </button>

          {/* 6th Card: কুইজ চ্যালেঞ্জ */}
          <button
            type="button"
            onClick={onOpenQuiz}
            className={`group flex flex-col justify-between rounded-2xl border p-3 text-left shadow-[0_6px_24px_rgba(15,23,42,0.06)] backdrop-blur-xl transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 active:scale-[0.98] dark:shadow-[0_8px_26px_rgba(0,0,0,0.4)] sm:p-4 ${DASHBOARD_GRID_THEMES['quiz-challenge'].card}`}
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <span
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border shadow-xs transition-transform duration-150 group-hover:scale-105 sm:h-14 sm:w-14 ${DASHBOARD_GRID_THEMES['quiz-challenge'].iconWrap}`}
                >
                  <SubjectToolIcon id="quiz-challenge" className="h-9 w-9 sm:h-11 sm:w-11" />
                </span>
                <span
                  className={`rounded-lg px-2 py-0.5 text-[11px] font-bold tabular-nums ${DASHBOARD_GRID_THEMES['quiz-challenge'].badge}`}
                >
                  {toBengaliNumber(QUIZ_QUESTION_COUNT)}টি প্রশ্ন
                </span>
              </div>

              <h3 className="font-display mt-3 text-[15px] font-bold leading-snug text-slate-900 dark:text-white sm:text-lg">
                কুইজ চ্যালেঞ্জ
              </h3>
              <p className="mt-0.5 text-xs font-normal leading-relaxed text-slate-700 dark:text-slate-200">
                বোর্ড পরীক্ষার উপযোগী বহুনির্বাচনি অনুশীলন
              </p>
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-slate-900/10 pt-2.5 text-xs font-bold text-rose-800 dark:border-white/12 dark:text-rose-300">
              <span>কুইজ খেলুন</span>
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </div>
          </button>
        </div>
      </section>

      {/* Quick Reference Strip: 118 Elements, Periodic Trends & Board Worked Examples */}
      <section aria-label="বোর্ড অঙ্ক ও রসায়ন রেফারেন্স চারণি" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => onOpenChemistryRef('elements')}
          className="group flex items-center justify-between gap-3 rounded-2xl border border-emerald-200/85 bg-emerald-50/80 p-3.5 text-left shadow-[0_6px_22px_rgba(15,23,42,0.05)] backdrop-blur-xl transition-all hover:border-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:border-emerald-400/25 dark:bg-emerald-950/40"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-white text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-900/50 dark:text-emerald-300">
              <Atom className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-bold leading-snug text-slate-900 dark:text-white">
                ১১৮টি মৌলের নাম, প্রতীক ও পারমাণবিক ভর
              </h3>
              <p className="mt-0.5 text-xs text-slate-700 dark:text-slate-200">
                রসায়ন ১ম পত্র · পূর্ণাঙ্গ পর্যায় সারণি
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-emerald-700 transition-transform group-hover:translate-x-0.5 dark:text-emerald-300" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onOpenChemistryRef('trends')}
          className="group flex items-center justify-between gap-3 rounded-2xl border border-teal-200/85 bg-teal-50/80 p-3.5 text-left shadow-[0_6px_22px_rgba(15,23,42,0.05)] backdrop-blur-xl transition-all hover:border-teal-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:border-teal-400/25 dark:bg-teal-950/40"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-teal-200 bg-white text-teal-700 dark:border-teal-400/30 dark:bg-teal-900/50 dark:text-teal-300">
              <Table2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-bold leading-snug text-slate-900 dark:text-white">
                মৌলের পর্যায়বৃত্ত ধর্মের চারণি
              </h3>
              <p className="mt-0.5 text-xs text-slate-700 dark:text-slate-200">
                পর্যায়-গ্রুপ পরিবর্তন ও বোর্ডের ব্যতিক্রম
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-teal-700 transition-transform group-hover:translate-x-0.5 dark:text-teal-300" aria-hidden="true" />
        </button>

        {onOpenSolvedExamples && (
          <button
            type="button"
            onClick={() => onOpenSolvedExamples(null)}
            className="group flex items-center justify-between gap-3 rounded-2xl border border-indigo-200/85 bg-indigo-50/80 p-3.5 text-left shadow-[0_6px_22px_rgba(15,23,42,0.05)] backdrop-blur-xl transition-all hover:border-indigo-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-indigo-400/25 dark:bg-indigo-950/40"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-indigo-200 bg-white text-indigo-700 dark:border-indigo-400/30 dark:bg-indigo-900/50 dark:text-indigo-300">
                <BookOpenCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-bold leading-snug text-slate-900 dark:text-white">
                  বোর্ড অঙ্ক ও উদাহরণ
                </h3>
                <p className="mt-0.5 text-xs text-slate-700 dark:text-slate-200">
                  চিত্র ও ধাপে ধাপে সমাধানসহ বোর্ড গাণিতিক সমস্যা
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-indigo-700 transition-transform group-hover:translate-x-0.5 dark:text-indigo-300" aria-hidden="true" />
          </button>
        )}
      </section>

      {/* Overall Dynamic Progress Card */}
      <section aria-label="শেখার অগ্রগতি" className="glass-card rounded-2xl p-3.5 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-sky-200/80 bg-sky-100/85 text-sky-700 dark:border-sky-400/25 dark:bg-sky-500/20 dark:text-sky-200">
              <BookOpen className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                আপনার পড়াশোনার অগ্রগতি
              </h2>
              <p className="mt-0.5 text-sm font-medium tabular-nums text-slate-700 dark:text-slate-200">
                শেষ হয়েছে: {toBengaliNumber(completedCount)} / {toBengaliNumber(totals.topicCount)}টি পাঠ
              </p>
            </div>
          </div>

          <div className="flex items-baseline gap-2 sm:flex-col sm:items-end sm:gap-0">
            <span className="font-mono text-3xl font-bold tabular-nums tracking-tight text-slate-900 dark:text-white">
              {toBengaliNumber(completedPercent)}%
            </span>
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">সম্পন্ন</span>
          </div>
        </div>

        <div
          className="mt-3.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-900/10 dark:bg-white/15"
          role="progressbar"
          aria-valuenow={completedPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="শেখার অগ্রগতি"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-600 to-teal-500 transition-all duration-300 dark:from-sky-400 dark:to-teal-400"
            style={{ width: `${completedPercent}%` }}
          />
        </div>

        <dl className="mt-4 grid grid-cols-3 divide-x divide-slate-300/60 border-t border-slate-200/70 pt-3.5 text-center dark:divide-white/15 dark:border-white/12 sm:text-left">
          <div className="pr-2 sm:pr-3">
            <dt className="text-xs font-semibold text-slate-700 dark:text-slate-200">মোট অধ্যায়</dt>
            <dd className="mt-0.5 font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white">
              {toBengaliNumber(totals.chapterCount)}টি
            </dd>
          </div>
          <div className="px-2 sm:px-3">
            <dt className="text-xs font-semibold text-slate-700 dark:text-slate-200">মোট পাঠ</dt>
            <dd className="mt-0.5 font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white">
              {toBengaliNumber(totals.topicCount)}টি
            </dd>
          </div>
          <div className="pl-2 sm:pl-3">
            <dt className="text-xs font-semibold text-slate-700 dark:text-slate-200">সংরক্ষিত পাঠ</dt>
            <dd className="mt-0.5 font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white">
              {toBengaliNumber(bookmarkedTopicItems.length)}টি
            </dd>
          </div>
        </dl>
      </section>

      {/* Bookmarked Topics Quick-Jump Section */}
      {bookmarkedTopicItems.length > 0 && (
        <section aria-label="সংরক্ষিত পাঠসমূহ" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Star className="h-5 w-5 fill-amber-500 text-amber-500" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white sm:text-xl">
                আপনার সংরক্ষিত পাঠসমূহ
              </h2>
            </div>
            <span className="text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-200">
              মোট {toBengaliNumber(bookmarkedTopicItems.length)}টি
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {bookmarkedTopicItems.map((topic) => (
              <button
                key={topic.id}
                type="button"
                onClick={() => onSelectTopic(topic.id)}
                className="group glass-card flex flex-col justify-between rounded-2xl border-amber-200/80 bg-amber-50/75 p-3.5 text-left transition-all duration-150 hover:border-amber-400/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:border-amber-400/25 dark:bg-amber-950/35 sm:p-4"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium leading-snug text-slate-700 dark:text-slate-200">
                    {topic.paperTitle} › {topic.chapterTitle}
                  </p>
                  <div className="mt-1 flex items-start gap-1.5">
                    {isCompleted(topic.id) && (
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                        aria-label="সম্পন্ন"
                      />
                    )}
                    <h3 className="text-[15px] font-bold leading-snug text-slate-900 dark:text-white">
                      {topic.title}
                    </h3>
                  </div>
                  <div className="formula-katex-responsive mt-1.5 max-w-full text-xs font-semibold text-sky-800 dark:text-sky-200">
                    <FormulaText latex={topic.formulaLatex} html={topic.formulaHtml} />
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-end text-xs font-bold text-amber-800 dark:text-amber-300">
                  <span className="inline-flex items-center gap-1">
                    ল্যাব খুলুন
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Featured Live Labs Showcase */}
      <section aria-label="হাতে-কলমে লাইভ ল্যাবসমূহ" className="space-y-3.5">
        <div className="flex flex-col gap-3">
          <div>
            <h2 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
              হাতে-কলমে লাইভ ল্যাবসমূহ
            </h2>
            <p className="mt-0.5 text-sm font-normal tabular-nums text-slate-700 dark:text-slate-200">
              {toBengaliNumber(allLiveLabs.length)}টি প্রাণবন্ত সিমুলেশন — সম্পূর্ণ{' '}
              {toBengaliNumber(totals.chapterCount)}টি অধ্যায় ও{' '}
              {toBengaliNumber(totals.topicCount)}টি পাঠ প্রস্তুত
            </p>
          </div>

          <div
            role="tablist"
            aria-label="লাইভ ল্যাব ফিল্টার"
            className="flex flex-wrap gap-1.5"
          >
            {LIVE_LAB_FILTERS.map((tab) => {
              const active = liveLabFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setLiveLabFilter(tab.id)}
                  className={`inline-flex min-h-[38px] items-center rounded-xl px-3.5 text-xs font-bold whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                    active
                      ? 'border border-sky-600 bg-gradient-to-r from-sky-600 to-indigo-600 text-white shadow-sm dark:border-sky-400 dark:from-sky-500 dark:to-indigo-500'
                      : 'glass-pill hover:bg-white dark:hover:bg-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visibleLiveLabs.map((lab, labIdx) => {
            const meta = subjectMetaMap.get(lab.paperId as SubjectId);
            const completed = isCompleted(lab.id);
            const pastel = getChapterPastelTheme(lab.chapterNumber + labIdx);
            return (
              <button
                key={lab.id}
                type="button"
                onClick={() => onSelectTopic(lab.id)}
                className={`group flex flex-col justify-between rounded-2xl border p-3.5 text-left shadow-[0_6px_22px_rgba(15,23,42,0.05)] backdrop-blur-xl transition-all duration-150 hover:border-sky-400/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:shadow-[0_6px_24px_rgba(0,0,0,0.4)] sm:p-4 ${pastel.card}`}
              >
                <div className="min-w-0">
                  <div className="flex items-start gap-2.5">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${pastel.iconWrap}`}
                    >
                      <ChapterIcon chapterId={lab.chapterId} className="h-6 w-6" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11.5px] font-semibold leading-snug text-slate-700 dark:text-slate-200">
                        {meta?.shortTitle ?? lab.paperTitle} · {lab.chapterTitle}
                      </p>
                      <div className="mt-0.5 flex items-start gap-1.5">
                        {completed && (
                          <CheckCircle2
                            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                            aria-label="সম্পন্ন"
                          />
                        )}
                        <h3 className="text-[15px] font-bold leading-snug text-slate-900 dark:text-white">
                          {lab.title}
                        </h3>
                      </div>
                    </div>
                  </div>

                  <div className="formula-katex-responsive mt-2.5 rounded-xl border border-white/75 bg-white/75 px-2.5 py-1.5 text-center text-xs font-semibold text-sky-900 dark:border-white/10 dark:bg-slate-900/65 dark:text-sky-200">
                    <FormulaText latex={lab.formulaLatex} html={lab.formulaHtml} />
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-slate-900/10 pt-2.5 dark:border-white/10">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>লাইভ ল্যাব</span>
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-bold ${
                      meta?.accentText ?? 'text-sky-800 dark:text-sky-300'
                    }`}
                  >
                    <span>খুলুন</span>
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
