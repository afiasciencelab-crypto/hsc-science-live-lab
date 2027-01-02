import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookOpenCheck,
  BookOpenText,
  CheckCircle2,
  Circle,
  ClipboardList,
  HelpCircle,
  Info,
  Lightbulb,
  SlidersHorizontal,
  Star,
  Wand2,
} from 'lucide-react';
import { useProgress } from '../context/ProgressContext';
import { SUBJECTS, toBengaliNumber } from '../data/subjects';
import { customLabRegistry } from '../modules/labRegistry';
import { FormulaRenderer } from './FormulaRenderer';
import { RichMathText } from './RichMathText';
import { UniversalSandbox } from './UniversalSandbox';

// Ordered strictly by student understanding flow:
// First see & explore simulation -> clear concept & formula -> why/how -> practical -> real life
const WORKSPACE_TABS = [
  { id: 'formula', label: 'কনসেপ্ট ও সূত্র', icon: BookOpenText },
  { id: 'simulation', label: 'সিমুলেশন ল্যাব', icon: SlidersHorizontal },
  { id: 'why', label: 'কেন ও কীভাবে?', icon: HelpCircle },
  { id: 'practical', label: 'ব্যবহারিক', icon: ClipboardList },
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
  const [showQuickInfo, setShowQuickInfo] = useState(false);

  const subjectMeta = SUBJECTS.find((item) => item.id === topic.paperId);
  const CustomLabComponent = customLabRegistry[topic.id];
  const hasLiveLab = Boolean(CustomLabComponent || topic.hasLiveLab);

  const completed = isCompleted(topic.id);
  const bookmarked = isBookmarked(topic.id);
  const isSimTab = activeTab === 'simulation';

  useEffect(() => {
    setActiveTab('simulation');
    setShowQuickInfo(false);
  }, [topic.id, simulationFocusNonce]);

  return (
    <article className="space-y-2 sm:space-y-3">
      {/* Ultra-Compact Single-Row Top Bar (~42px) — reclaims huge viewport space on mobile */}
      <header
        className={`flex items-center justify-between gap-2 rounded-2xl border px-2 py-1.5 sm:px-3 sm:py-2 ${
          subjectMeta?.cardBg ?? 'glass-card'
        } ${subjectMeta?.cardBorder ?? 'border-white/70 dark:border-white/15'}`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="অধ্যায়ে ফিরে যান"
            className="glass-pill inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:hover:bg-slate-800 sm:h-9 sm:w-auto sm:gap-1.5 sm:px-2.5"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span className="hidden text-xs font-bold sm:inline">পেছনে</span>
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <h1 className="font-display truncate text-[14px] font-bold leading-tight text-slate-900 dark:text-white sm:text-base">
                {topic.title}
              </h1>
              {hasLiveLab && (
                <span className="hidden shrink-0 rounded-md bg-emerald-600/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-500/25 dark:text-emerald-200 sm:inline">
                  লাইভ
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => onSelectSubject(topic.paperId)}
              className="block max-w-full truncate text-[10.5px] font-semibold text-slate-600 hover:text-sky-700 hover:underline dark:text-slate-300 dark:hover:text-sky-300"
            >
              {topic.paperTitle} › অধ্যায় {toBengaliNumber(topic.chapterNumber)}
            </button>
          </div>
        </div>

        {/* Compact Icon Actions Row (with labels on desktop) */}
        <div className="flex shrink-0 items-center gap-1">
          {isSimTab && (
            <button
              type="button"
              onClick={() => setShowQuickInfo((prev) => !prev)}
              aria-expanded={showQuickInfo}
              aria-label="সূত্র ও সংক্ষিপ্ত বিবরণ"
              title="সূত্র ও বিবরণ"
              className={`inline-flex h-8 w-8 items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                showQuickInfo
                  ? 'bg-sky-600 text-white'
                  : 'glass-pill text-sky-800 hover:bg-white dark:text-sky-200 dark:hover:bg-slate-800'
              }`}
            >
              <Info className="h-4 w-4" aria-hidden="true" />
            </button>
          )}

          {onOpenReverseSolver && (
            <button
              type="button"
              onClick={() => onOpenReverseSolver(topic.id)}
              aria-label="চলক সলভার"
              title="চলক সলভার"
              className="glass-pill inline-flex h-8 w-8 items-center justify-center rounded-xl text-sky-700 transition-colors hover:bg-sky-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-sky-300 dark:hover:bg-sky-900/50 sm:w-auto sm:gap-1 sm:px-2.5"
            >
              <Wand2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden text-xs font-bold md:inline">সলভার</span>
            </button>
          )}

          {onOpenSolvedExamples && (
            <button
              type="button"
              onClick={() => onOpenSolvedExamples(topic.id)}
              aria-label="বোর্ড অঙ্ক ও উদাহরণ"
              title="বোর্ড অঙ্ক"
              className="glass-pill inline-flex h-8 w-8 items-center justify-center rounded-xl text-indigo-700 transition-colors hover:bg-indigo-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-indigo-300 dark:hover:bg-indigo-900/50 sm:w-auto sm:gap-1 sm:px-2.5"
            >
              <BookOpenCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden text-xs font-bold md:inline">ম্যাথ</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => toggleBookmark(topic.id)}
            aria-pressed={bookmarked}
            aria-label={bookmarked ? 'সংরক্ষণ সরান' : 'সংরক্ষণ করুন'}
            title={bookmarked ? 'সংরক্ষিত' : 'সংরক্ষণ করুন'}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
              bookmarked
                ? 'border border-amber-300 bg-amber-100/90 text-amber-800 dark:border-amber-400/40 dark:bg-amber-500/25 dark:text-amber-200'
                : 'glass-pill text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <Star
              className={`h-3.5 w-3.5 ${bookmarked ? 'fill-amber-500 text-amber-500' : ''}`}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => toggleComplete(topic.id)}
            aria-pressed={completed}
            aria-label={completed ? 'শেখা সম্পন্ন' : 'পড়া শেষ চিহ্নিত করুন'}
            title={completed ? 'সম্পন্ন' : 'শেষ করুন'}
            className={`inline-flex h-8 items-center justify-center gap-1 rounded-xl px-2 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
              completed
                ? 'bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500'
                : 'glass-pill text-slate-800 hover:bg-white dark:text-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {completed ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Circle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{completed ? 'সম্পন্ন' : 'শেষ'}</span>
          </button>
        </div>
      </header>

      {/* Optional Expandable Quick Formula Strip on Simulation Tab */}
      {isSimTab && showQuickInfo && (
        <div className="glass-card space-y-2 rounded-2xl p-3">
          {topic.shortDesc && (
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200 sm:text-sm">
              <RichMathText text={topic.shortDesc} />
            </p>
          )}
          <FormulaRenderer latex={topic.formulaLatex} html={topic.formulaHtml} />
        </div>
      )}

      {/* Single-Row Scrollable Tab Bar (Zero Multi-Row Wrapping!) */}
      <div className="rounded-2xl border border-white/70 bg-white/55 shadow-[0_8px_28px_rgba(15,23,42,0.07)] dark:border-white/15 dark:bg-slate-900/50 dark:shadow-[0_8px_30px_rgba(0,0,0,0.45)]">
        <div
          role="tablist"
          aria-label="পাঠের অংশসমূহ"
          className="formula-scroll-area flex items-center gap-1 overflow-x-auto rounded-t-2xl border-b border-slate-200/70 bg-white/45 p-1.5 backdrop-blur-md dark:border-white/12 dark:bg-slate-900/45 sm:gap-1.5 sm:p-2"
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
                className={`inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 sm:flex-1 sm:py-2 sm:text-[13px] ${
                  isActive
                    ? 'bg-gradient-to-r from-sky-600 to-indigo-600 text-white shadow-sm dark:from-sky-500 dark:to-indigo-500'
                    : 'border border-white/60 bg-white/65 text-slate-800 hover:bg-white/90 hover:text-slate-950 dark:border-white/10 dark:bg-white/5 dark:text-slate-100 dark:hover:bg-white/15'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Concept intro cleanly shown at top of কনসেপ্ট ও সূত্র tab */}
        {activeTab === 'formula' && (
          <div className="mx-2.5 mt-2.5 space-y-2.5 rounded-xl border border-sky-200/70 bg-sky-50/70 p-3 dark:border-sky-400/20 dark:bg-sky-950/35 sm:mx-4 sm:mt-4 sm:p-4">
            <p className="text-xs font-semibold text-sky-900 dark:text-sky-200">
              {topic.paperTitle} · অধ্যায় {toBengaliNumber(topic.chapterNumber)}: {topic.chapterTitle}
            </p>
            {topic.shortDesc && (
              <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-100">
                <RichMathText text={topic.shortDesc} />
              </p>
            )}
            <FormulaRenderer latex={topic.formulaLatex} html={topic.formulaHtml} />
          </div>
        )}

        {/* Active Tab Content — Maximum clean viewport for live labs! */}
        <div role="tabpanel" className={`p-2 sm:p-3.5 ${isSimTab ? 'pb-20 sm:pb-10' : ''}`}>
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
