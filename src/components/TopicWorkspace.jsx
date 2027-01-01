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
  Wand2,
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
  onBack,
  onSelectSubject,
  onOpenSolvedExamples,
  onOpenReverseSolver,
  simulationFocusNonce = 0,
}) {
  const { isCompleted, isBookmarked, toggleComplete, toggleBookmark } = useProgress();
  const [activeTab, setActiveTab] = useState('simulation');
  const [showSimDetails, setShowSimDetails] = useState(false);
  const subjectMeta = SUBJECTS.find((item) => item.id === topic.paperId);
  const CustomLabComponent = customLabRegistry[topic.id];
  const hasLiveLab = Boolean(CustomLabComponent || topic.hasLiveLab);

  const completed = isCompleted(topic.id);
  const bookmarked = isBookmarked(topic.id);
  const isSimTab = activeTab === 'simulation';
  const showHeaderDetails = !isSimTab || showSimDetails;

  useEffect(() => {
    setActiveTab('simulation');
    setShowSimDetails(false);
  }, [topic.id, simulationFocusNonce]);

  return (
    <article className="space-y-2.5 sm:space-y-4">
      {/* Return & Breadcrumb Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="glass-pill inline-flex min-h-[34px] items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:hover:bg-slate-800 sm:min-h-[40px] sm:px-3.5 sm:text-sm"
        >
          <ArrowLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
          <span>পেছনে যান</span>
        </button>

        <nav
          aria-label="পাঠের অবস্থান"
          className="flex min-w-0 flex-wrap items-center gap-1 text-[11.5px] font-semibold leading-snug text-slate-700 dark:text-slate-200 sm:gap-1.5 sm:text-[13px]"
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

      {/* Topic Header Card (Compact on Tab 1 so Canvas + Controls stay in view) */}
      <header
        className={`rounded-2xl border sm:rounded-3xl ${
          isSimTab ? 'p-2.5 sm:p-4' : 'p-3.5 sm:p-5'
        } ${subjectMeta?.cardBg ?? 'glass-card'} ${
          subjectMeta?.cardBorder ?? 'border-white/70 dark:border-white/15'
        }`}
      >
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2.5 sm:gap-3.5">
            <span
              className={`flex shrink-0 items-center justify-center rounded-xl border border-white/80 bg-white/85 p-1 shadow-xs backdrop-blur-md dark:border-white/15 dark:bg-slate-900/60 sm:rounded-2xl sm:p-1.5 ${
                isSimTab ? 'h-9 w-9 sm:h-12 sm:w-12' : 'h-11 w-11 sm:h-14 sm:w-14'
              }`}
            >
              <ChapterIcon
                chapterId={topic.chapterId}
                className={isSimTab ? 'h-6 w-6 sm:h-9 sm:w-9' : 'h-8 w-8 sm:h-11 sm:w-11'}
              />
            </span>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="truncate text-[11px] font-semibold leading-snug text-slate-700 dark:text-slate-200 sm:text-xs">
                  {topic.chapterTitle}
                </p>
                {hasLiveLab && (
                  <span className="rounded-md bg-emerald-600/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-500/25 dark:text-emerald-200">
                    লাইভ
                  </span>
                )}
              </div>
              <h1
                className={`font-display mt-0.5 font-bold leading-snug tracking-tight text-slate-900 dark:text-white ${
                  isSimTab ? 'text-lg sm:text-2xl' : 'text-xl sm:text-3xl'
                }`}
              >
                {topic.title}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 lg:shrink-0">
            {isSimTab && (
              <button
                type="button"
                onClick={() => setShowSimDetails((prev) => !prev)}
                aria-expanded={showSimDetails}
                className="glass-pill inline-flex min-h-[34px] shrink-0 items-center justify-center gap-1 rounded-xl px-2.5 py-1 text-xs font-bold text-sky-900 transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-sky-100 dark:hover:bg-slate-800 sm:min-h-[40px] sm:px-3 sm:text-sm"
              >
                <span>সূত্র ও বিবরণ {showSimDetails ? '▲' : '▼'}</span>
              </button>
            )}

            {onOpenReverseSolver && (
              <button
                type="button"
                onClick={() => onOpenReverseSolver(topic.id)}
                className="inline-flex min-h-[36px] sm:min-h-[40px] items-center gap-1.5 rounded-xl border border-sky-300/80 bg-sky-50/85 px-3 text-xs font-bold text-sky-900 transition-colors hover:bg-sky-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-sky-400/30 dark:bg-sky-500/20 dark:text-sky-100 dark:hover:bg-sky-500/30"
              >
                <Wand2 className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-300" aria-hidden="true" />
                <span className="whitespace-nowrap">চলক সলভার</span>
              </button>
            )}

            {onOpenSolvedExamples && (
              <button
                type="button"
                onClick={() => onOpenSolvedExamples(topic.id)}
                className="inline-flex min-h-[34px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-indigo-300/80 bg-indigo-50/90 px-2.5 py-1 text-xs font-bold text-indigo-900 transition-colors hover:bg-indigo-100/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 active:scale-[0.98] dark:border-indigo-400/35 dark:bg-indigo-500/20 dark:text-indigo-100 dark:hover:bg-indigo-500/30 sm:min-h-[40px] sm:px-3.5 sm:text-sm"
              >
                <BookOpenCheck className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
                <span className="whitespace-nowrap sm:hidden">বোর্ড অঙ্ক</span>
                <span className="hidden whitespace-nowrap sm:inline">বোর্ড অঙ্ক ও উদাহরণ</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => toggleBookmark(topic.id)}
              aria-pressed={bookmarked}
              className={`inline-flex min-h-[34px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 active:scale-[0.98] sm:min-h-[40px] sm:px-3.5 sm:text-sm ${
                bookmarked
                  ? 'border border-amber-300 bg-amber-100/90 text-amber-900 hover:bg-amber-200/90 dark:border-amber-400/40 dark:bg-amber-500/25 dark:text-amber-100'
                  : 'glass-pill hover:bg-white dark:hover:bg-slate-800'
              }`}
            >
              <Star
                className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${bookmarked ? 'fill-amber-500 text-amber-500' : ''}`}
                aria-hidden="true"
              />
              <span className="whitespace-nowrap sm:hidden">
                {bookmarked ? 'সংরক্ষিত' : 'সংরক্ষণ'}
              </span>
              <span className="hidden whitespace-nowrap sm:inline">
                {bookmarked ? 'সংরক্ষিত' : 'সংরক্ষণ করুন'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => toggleComplete(topic.id)}
              aria-pressed={completed}
              className={`inline-flex min-h-[34px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 active:scale-[0.98] sm:min-h-[40px] sm:px-3.5 sm:text-sm ${
                completed
                  ? 'bg-emerald-600 text-white shadow-xs hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400'
                  : 'glass-pill hover:bg-white dark:hover:bg-slate-800'
              }`}
            >
              {completed ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                  <span className="whitespace-nowrap sm:hidden">সম্পন্ন</span>
                  <span className="hidden whitespace-nowrap sm:inline">শেখা সম্পন্ন</span>
                </>
              ) : (
                <>
                  <Circle className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                  <span className="whitespace-nowrap sm:hidden">শেষ করুন</span>
                  <span className="hidden whitespace-nowrap sm:inline">পড়া শেষ হয়েছে</span>
                </>
              )}
            </button>
          </div>
        </div>

        {showHeaderDetails && (
          <div className="mt-3 space-y-3 border-t border-white/50 pt-3 dark:border-white/10">
            <p className="max-w-2xl text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200 sm:text-[15px]">
              {topic.shortDesc}
            </p>
            <FormulaRenderer latex={topic.formulaLatex} html={topic.formulaHtml} />
          </div>
        )}
      </header>

      {/* 5 Always-Visible Wrapped Slim Tabs (avoid backdrop-blur on outer container so fixed Fullscreen works cleanly) */}
      <div className="rounded-2xl border border-white/70 bg-white/55 shadow-[0_8px_30px_rgba(15,23,42,0.07)] dark:border-white/15 dark:bg-slate-900/50 dark:shadow-[0_8px_32px_rgba(0,0,0,0.45)]">
        <div
          role="tablist"
          aria-label="পাঠের অংশসমূহ"
          className="grid grid-cols-2 gap-1 rounded-t-2xl border-b border-slate-200/70 bg-white/40 p-1.5 backdrop-blur-md dark:border-white/12 dark:bg-slate-900/40 sm:grid-cols-5 sm:gap-1.5 sm:p-2"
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
                className={`inline-flex min-h-[34px] items-center justify-center gap-1 rounded-xl px-2 py-1.5 text-center text-xs font-bold leading-tight transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 sm:min-h-[40px] sm:gap-1.5 sm:px-2.5 sm:text-[13px] ${
                  isLastOdd ? 'col-span-2 sm:col-span-1' : ''
                } ${
                  isActive
                    ? 'bg-gradient-to-r from-sky-600 to-indigo-600 text-white shadow-sm dark:from-sky-500 dark:to-indigo-500'
                    : 'border border-white/60 bg-white/60 text-slate-800 hover:bg-white/85 hover:text-slate-950 dark:border-white/10 dark:bg-white/5 dark:text-slate-100 dark:hover:bg-white/15'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
                <span className="whitespace-normal">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Active Tab Content */}
        <div role="tabpanel" className="p-2.5 sm:p-4">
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
