import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookOpenCheck,
  BookOpenText,
  CheckCircle2,
  ChevronRight,
  Circle,
  ClipboardList,
  HelpCircle,
  Lightbulb,
  SlidersHorizontal,
  Star,
} from 'lucide-react';
import { useProgress } from '../context/ProgressContext';
import { SUBJECTS, toBengaliNumber } from '../data/subjects';
import { customLabRegistry } from '../modules/labRegistry';
import { FormulaRenderer } from './FormulaRenderer';
import { ChapterIcon } from './SubjectChapterIcons';
import { UniversalSandbox } from './UniversalSandbox';

const WORKSPACE_TABS = [
  { id: 'simulation', label: 'লাইভ সিমুলেশন', icon: SlidersHorizontal },
  { id: 'formula', label: 'সূত্র ও প্রতিপাদন', icon: BookOpenText },
  { id: 'why', label: 'কেন ও কীভাবে?', icon: HelpCircle },
  { id: 'practical', label: 'ভার্চুয়াল ব্যবহারিক', icon: ClipboardList },
  { id: 'application', label: 'বাস্তব প্রয়োগ', icon: Lightbulb },
];

export function TopicWorkspace({
  topic,
  onGoHome,
  onSelectSubject,
  onOpenSolvedExamples,
  simulationFocusNonce = 0,
}) {
  const { isCompleted, isBookmarked, toggleComplete, toggleBookmark } = useProgress();
  const [activeTab, setActiveTab] = useState('simulation');
  const subjectMeta = SUBJECTS.find((item) => item.id === topic.paperId);
  const CustomLabComponent = customLabRegistry[topic.id];
  const hasLiveLab = Boolean(CustomLabComponent || topic.hasLiveLab);

  const completed = isCompleted(topic.id);
  const bookmarked = isBookmarked(topic.id);

  useEffect(() => {
    setActiveTab('simulation');
  }, [topic.id, simulationFocusNonce]);

  return (
    <article className="space-y-4 sm:space-y-5">
      {/* Return & Breadcrumb Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={onGoHome}
          className="glass-pill inline-flex min-h-[42px] items-center gap-2 rounded-xl px-3.5 text-sm font-semibold transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>মূল পাতায় ফিরুন</span>
        </button>

        <nav
          aria-label="পাঠের অবস্থান"
          className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs font-semibold leading-snug text-slate-700 dark:text-slate-200 sm:text-[13px]"
        >
          <button
            type="button"
            onClick={() => onSelectSubject(topic.paperId)}
            className="hover:text-sky-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:hover:text-sky-300"
          >
            {topic.paperTitle}
          </button>
          <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="whitespace-normal text-slate-900 dark:text-white">
            অধ্যায় {toBengaliNumber(topic.chapterNumber)}: {topic.chapterTitle}
          </span>
        </nav>
      </div>

      {/* Topic Header Card */}
      <header
        className={`rounded-2xl border p-3.5 sm:rounded-3xl sm:p-6 ${
          subjectMeta?.cardBg ?? 'glass-card'
        } ${subjectMeta?.cardBorder ?? 'border-white/70 dark:border-white/15'}`}
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-3 sm:gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/80 bg-white/85 p-1.5 shadow-xs backdrop-blur-md dark:border-white/15 dark:bg-slate-900/60 sm:h-14 sm:w-14">
              <ChapterIcon chapterId={topic.chapterId} className="h-9 w-9 sm:h-11 sm:w-11" />
            </span>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-semibold leading-snug text-slate-700 dark:text-slate-200">
                  {topic.paperTitle} › {topic.chapterTitle}
                </p>
                {hasLiveLab && (
                  <span className="rounded-md bg-emerald-600/15 px-2 py-0.5 text-[10.5px] font-bold text-emerald-800 dark:bg-emerald-500/25 dark:text-emerald-200">
                    লাইভ ল্যাব
                  </span>
                )}
              </div>
              <h1 className="font-display mt-1 text-xl font-bold leading-snug tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                {topic.title}
              </h1>
              <p className="mt-1.5 max-w-2xl text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200 sm:text-[15px]">
                {topic.shortDesc}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
            {onOpenSolvedExamples && (
              <button
                type="button"
                onClick={() => onOpenSolvedExamples(topic.id)}
                className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl border border-indigo-300/80 bg-indigo-50/90 px-3.5 py-2 text-sm font-bold text-indigo-900 transition-colors hover:bg-indigo-100/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 active:scale-[0.98] dark:border-indigo-400/35 dark:bg-indigo-500/20 dark:text-indigo-100 dark:hover:bg-indigo-500/30"
              >
                <BookOpenCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="whitespace-nowrap">বোর্ড অঙ্ক ও উদাহরণ</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => toggleBookmark(topic.id)}
              aria-pressed={bookmarked}
              className={`inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 active:scale-[0.98] ${
                bookmarked
                  ? 'border border-amber-300 bg-amber-100/90 text-amber-900 hover:bg-amber-200/90 dark:border-amber-400/40 dark:bg-amber-500/25 dark:text-amber-100'
                  : 'glass-pill hover:bg-white dark:hover:bg-slate-800'
              }`}
            >
              <Star
                className={`h-4 w-4 ${bookmarked ? 'fill-amber-500 text-amber-500' : ''}`}
                aria-hidden="true"
              />
              <span className="whitespace-nowrap">
                {bookmarked ? 'সংরক্ষিত' : 'সংরক্ষণ করুন'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => toggleComplete(topic.id)}
              aria-pressed={completed}
              className={`inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 active:scale-[0.98] ${
                completed
                  ? 'bg-emerald-600 text-white shadow-xs hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400'
                  : 'glass-pill hover:bg-white dark:hover:bg-slate-800'
              }`}
            >
              {completed ? (
                <>
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span className="whitespace-nowrap">শেখা সম্পন্ন</span>
                </>
              ) : (
                <>
                  <Circle className="h-4 w-4" aria-hidden="true" />
                  <span className="whitespace-nowrap">পড়া শেষ হয়েছে</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="mt-4">
          <FormulaRenderer latex={topic.formulaLatex} html={topic.formulaHtml} />
        </div>
      </header>

      {/* 5 Always-Visible Wrapped Tabs (No horizontal scrollbar) */}
      <div className="glass-card rounded-2xl">
        <div
          role="tablist"
          aria-label="পাঠের অংশসমূহ"
          className="grid grid-cols-2 gap-1.5 border-b border-slate-200/70 p-2 dark:border-white/12 sm:grid-cols-5 sm:p-2.5"
        >
          {WORKSPACE_TABS.map((tab, idx) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            const isLastOdd = idx === WORKSPACE_TABS.length - 1;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-center text-xs font-bold leading-tight transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 sm:text-[13px] ${
                  isLastOdd ? 'col-span-2 sm:col-span-1' : ''
                } ${
                  isActive
                    ? 'bg-gradient-to-r from-sky-600 to-indigo-600 text-white shadow-sm dark:from-sky-500 dark:to-indigo-500'
                    : 'border border-white/60 bg-white/55 text-slate-800 hover:bg-white/85 hover:text-slate-950 dark:border-white/10 dark:bg-white/5 dark:text-slate-100 dark:hover:bg-white/15'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="whitespace-normal">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Active Tab Content */}
        <div role="tabpanel" className="p-3 sm:p-5">
          {CustomLabComponent ? (
            <CustomLabComponent topic={topic} activeTab={activeTab} />
          ) : (
            <UniversalSandbox topic={topic} activeTab={activeTab} />
          )}
        </div>
      </div>
    </article>
  );
}
