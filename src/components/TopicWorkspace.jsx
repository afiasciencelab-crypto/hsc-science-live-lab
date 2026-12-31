import { useEffect, useState } from 'react';
import {
  ArrowLeft,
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
import { SubjectIcon } from './SubjectIcon';
import { UniversalSandbox } from './UniversalSandbox';

const WORKSPACE_TABS = [
  { id: 'simulation', label: 'লাইভ সিমুলেশন', icon: SlidersHorizontal },
  { id: 'formula', label: 'সূত্র ও প্রতিপাদন', icon: BookOpenText },
  { id: 'why', label: 'কেন ও কীভাবে?', icon: HelpCircle },
  { id: 'practical', label: 'ভার্চুয়াল ব্যবহারিক', icon: ClipboardList },
  { id: 'application', label: 'বাস্তব প্রয়োগ', icon: Lightbulb },
];

export function TopicWorkspace({ topic, onGoHome, onSelectSubject }) {
  const { isCompleted, isBookmarked, toggleComplete, toggleBookmark } = useProgress();
  const [activeTab, setActiveTab] = useState('simulation');
  const subjectMeta = SUBJECTS.find((item) => item.id === topic.paperId);
  const CustomLabComponent = customLabRegistry[topic.id];
  const hasLiveLab = Boolean(CustomLabComponent || topic.hasLiveLab);

  const completed = isCompleted(topic.id);
  const bookmarked = isBookmarked(topic.id);

  useEffect(() => {
    setActiveTab('simulation');
  }, [topic.id]);

  return (
    <article className="space-y-6">
      {/* Return & Breadcrumb Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onGoHome}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>হোম-এ ফিরুন</span>
        </button>

        <nav
          aria-label="ব্রেডক্রাম্ব"
          className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 sm:text-[13px]"
        >
          <button
            type="button"
            onClick={() => onSelectSubject(topic.paperId)}
            className="hover:text-slate-900 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:hover:text-slate-100"
          >
            {topic.paperTitle}
          </button>
          <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate text-slate-700 dark:text-slate-300">
            অধ্যায় {toBengaliNumber(topic.chapterNumber)}: {topic.chapterTitle}
          </span>
        </nav>
      </div>

      {/* Topic Header Card */}
      <header
        className={`rounded-3xl border p-5 sm:p-7 ${
          subjectMeta?.cardBg ?? 'bg-white dark:bg-slate-900'
        } ${subjectMeta?.cardBorder ?? 'border-slate-200 dark:border-slate-800'}`}
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-4">
            <span
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl sm:h-14 sm:w-14 ${
                subjectMeta?.iconBg ?? 'bg-sky-100 dark:bg-sky-900/60'
              } ${subjectMeta?.iconColor ?? 'text-sky-700 dark:text-sky-300'}`}
            >
              <SubjectIcon name={subjectMeta?.icon ?? 'orbit'} className="h-6 w-6 sm:h-7 sm:w-7" />
            </span>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  {topic.paperTitle} › {topic.chapterTitle}
                </p>
                {hasLiveLab && (
                  <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300">
                    LIVE
                  </span>
                )}
              </div>
              <h1 className="font-display mt-1 text-2xl font-bold leading-snug tracking-tight text-slate-900 dark:text-slate-50 sm:text-3xl">
                {topic.title}
              </h1>
              <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
                {topic.shortDesc}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
            <button
              type="button"
              onClick={() => toggleBookmark(topic.id)}
              aria-pressed={bookmarked}
              className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 active:scale-[0.98] ${
                bookmarked
                  ? 'border border-amber-300 bg-amber-100 text-amber-800 hover:bg-amber-200/80 dark:border-amber-700 dark:bg-amber-950/70 dark:text-amber-300'
                  : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Star
                className={`h-4 w-4 ${bookmarked ? 'fill-amber-500 text-amber-500' : ''}`}
                aria-hidden="true"
              />
              <span className="whitespace-nowrap">
                {bookmarked ? 'বুকমার্ক করা' : 'বুকমার্ক'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => toggleComplete(topic.id)}
              aria-pressed={completed}
              className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 active:scale-[0.98] ${
                completed
                  ? 'bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-600 dark:hover:bg-emerald-500'
                  : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {completed ? (
                <>
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span className="whitespace-nowrap">সম্পন্ন হয়েছে</span>
                </>
              ) : (
                <>
                  <Circle className="h-4 w-4" aria-hidden="true" />
                  <span className="whitespace-nowrap">সম্পন্ন হিসেবে চিহ্নিত করুন</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="mt-5">
          <FormulaRenderer latex={topic.formulaLatex} html={topic.formulaHtml} />
        </div>
      </header>

      {/* 5 Horizontally Scrollable Touch-Friendly Tabs */}
      <div className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div
          role="tablist"
          aria-label="টপিক লার্নিং ট্যাবসমূহ"
          className="flex gap-1 overflow-x-auto border-b border-slate-200 p-2 dark:border-slate-800"
        >
          {WORKSPACE_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-[46px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                  isActive
                    ? 'bg-sky-600 text-white shadow-xs dark:bg-sky-500'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Active Tab Content */}
        <div role="tabpanel" className="p-4 sm:p-6">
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
