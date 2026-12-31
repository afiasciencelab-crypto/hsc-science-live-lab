import { useEffect, useState } from 'react';
import {
  Atom,
  BookOpenText,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  HelpCircle,
  Home,
  Star,
  X,
} from 'lucide-react';
import { useProgress } from '../context/ProgressContext';
import { SUBJECTS, toBengaliNumber, type SubjectId } from '../data/subjects';
import { getTopicById, getTotalSyllabusCounts, syllabusData } from '../data/syllabusData';
import { QUIZ_QUESTION_COUNT } from './QuickQuizModal';
import { SubjectIcon } from './SubjectIcon';

interface SidebarProps {
  selectedSubjectId: SubjectId | null;
  activeTopicId: string | null;
  onGoHome: () => void;
  onSelectSubject: (subjectId: SubjectId) => void;
  onSelectTopic: (topicId: string) => void;
  onOpenFormulaSheet: () => void;
  onOpenQuiz: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  isDesktopOpen: boolean;
}

interface SidebarContentProps {
  selectedSubjectId: SubjectId | null;
  activeTopicId: string | null;
  onGoHome: () => void;
  onSelectSubject: (subjectId: SubjectId) => void;
  onSelectTopic: (topicId: string) => void;
  onOpenFormulaSheet: () => void;
  onOpenQuiz: () => void;
  onAfterNavigate?: () => void;
}

const subjectMetaMap = new Map(SUBJECTS.map((item) => [item.id, item]));

function SidebarContent({
  selectedSubjectId,
  activeTopicId,
  onGoHome,
  onSelectSubject,
  onSelectTopic,
  onOpenFormulaSheet,
  onOpenQuiz,
  onAfterNavigate,
}: SidebarContentProps) {
  const { completedTopics, isCompleted, isBookmarked } = useProgress();
  const totals = getTotalSyllabusCounts();
  const completedCount = completedTopics.length;
  const completedPercent =
    totals.topicCount > 0 ? Math.round((completedCount / totals.topicCount) * 100) : 0;

  const [expandedSubjects, setExpandedSubjects] = useState<Set<string>>(() => {
    const initial = new Set<string>();
    if (selectedSubjectId) initial.add(selectedSubjectId);
    return initial;
  });

  const [expandedChapters, setExpandedChapters] = useState<Set<string>>(() => new Set<string>());

  useEffect(() => {
    if (selectedSubjectId) {
      setExpandedSubjects((prev) => {
        if (prev.has(selectedSubjectId)) return prev;
        const next = new Set(prev);
        next.add(selectedSubjectId);
        return next;
      });
    }
  }, [selectedSubjectId]);

  useEffect(() => {
    if (!activeTopicId) return;
    const found = getTopicById(activeTopicId);
    if (!found) return;
    setExpandedSubjects((prev) => {
      if (prev.has(found.paperId)) return prev;
      const next = new Set(prev);
      next.add(found.paperId);
      return next;
    });
    setExpandedChapters((prev) => {
      if (prev.has(found.chapterId)) return prev;
      const next = new Set(prev);
      next.add(found.chapterId);
      return next;
    });
  }, [activeTopicId]);

  const toggleSubject = (paperId: string) => {
    setExpandedSubjects((prev) => {
      const next = new Set(prev);
      if (next.has(paperId)) next.delete(paperId);
      else next.add(paperId);
      return next;
    });
  };

  const toggleChapter = (chapterId: string) => {
    setExpandedChapters((prev) => {
      const next = new Set(prev);
      if (next.has(chapterId)) next.delete(chapterId);
      else next.add(chapterId);
      return next;
    });
  };

  const handleHomeClick = () => {
    onGoHome();
    onAfterNavigate?.();
  };

  const handleTopicClick = (topicId: string) => {
    onSelectTopic(topicId);
    onAfterNavigate?.();
  };

  const isHomeActive = activeTopicId === null && selectedSubjectId === null;

  return (
    <div className="flex h-full flex-col">
      <nav aria-label="প্রধান নেভিগেশন" className="flex-1 overflow-y-auto px-3 py-4">
        <button
          type="button"
          onClick={handleHomeClick}
          className={`flex min-h-[46px] w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[15px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
            isHomeActive
              ? 'bg-slate-900 text-white dark:bg-sky-600 dark:text-white'
              : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
          }`}
        >
          <Home className="h-5 w-5 shrink-0" strokeWidth={1.9} aria-hidden="true" />
          <span className="truncate whitespace-nowrap">হোম ড্যাশবোর্ড</span>
        </button>

        <div className="mt-2 space-y-1.5">
          <button
            type="button"
            onClick={() => {
              onOpenFormulaSheet();
              onAfterNavigate?.();
            }}
            className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-sky-200/80 bg-sky-50/70 px-3 py-2 text-left text-[14px] font-semibold text-sky-900 transition-colors hover:border-sky-300 hover:bg-sky-100/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-sky-900/70 dark:bg-sky-950/40 dark:text-sky-100 dark:hover:bg-sky-950/70"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <BookOpenText className="h-4.5 w-4.5 shrink-0 text-sky-700 dark:text-sky-300" aria-hidden="true" />
              <span className="truncate whitespace-nowrap">সূত্র ভান্ডার</span>
            </span>
            <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-sky-700 dark:text-sky-300">
              {toBengaliNumber(totals.topicCount)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenQuiz();
              onAfterNavigate?.();
            }}
            className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-teal-200/80 bg-teal-50/70 px-3 py-2 text-left text-[14px] font-semibold text-teal-900 transition-colors hover:border-teal-300 hover:bg-teal-100/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:border-teal-900/70 dark:bg-teal-950/40 dark:text-teal-100 dark:hover:bg-teal-950/70"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <HelpCircle className="h-4.5 w-4.5 shrink-0 text-teal-700 dark:text-teal-300" aria-hidden="true" />
              <span className="truncate whitespace-nowrap">কুইজ চ্যালেঞ্জ</span>
            </span>
            <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-teal-700 dark:text-teal-300">
              {toBengaliNumber(QUIZ_QUESTION_COUNT)}
            </span>
          </button>
        </div>

        <div className="mt-5">
          <p className="px-3 pb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            সিলেবাস নেভিগেশন
          </p>

          <ul className="space-y-1.5">
            {syllabusData.map((paper) => {
              const meta = subjectMetaMap.get(paper.id as SubjectId);
              const isSubjectExpanded = expandedSubjects.has(paper.id);
              const isSubjectSelected = activeTopicId === null && selectedSubjectId === paper.id;
              const topicCount = paper.chapters.reduce((sum, ch) => sum + ch.topics.length, 0);

              return (
                <li key={paper.id} className="rounded-xl">
                  <button
                    type="button"
                    onClick={() => toggleSubject(paper.id)}
                    aria-expanded={isSubjectExpanded}
                    className={`flex min-h-[48px] w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                      isSubjectSelected && meta
                        ? `${meta.activeNavBg} ${meta.activeNavText}`
                        : 'text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800/80'
                    }`}
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        meta?.iconBg ?? 'bg-slate-100 dark:bg-slate-800'
                      } ${meta?.iconColor ?? 'text-slate-700 dark:text-slate-300'}`}
                    >
                      <SubjectIcon name={meta?.icon ?? 'orbit'} className="h-[17px] w-[17px]" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14.5px] font-semibold leading-snug">
                        {paper.title}
                      </span>
                      <span className="block truncate text-[11.5px] text-slate-500 dark:text-slate-400">
                        {toBengaliNumber(paper.chapters.length)} অধ্যায় ·{' '}
                        {toBengaliNumber(topicCount)} টপিক
                      </span>
                    </span>
                    {isSubjectExpanded ? (
                      <ChevronDown
                        className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400"
                        aria-hidden="true"
                      />
                    ) : (
                      <ChevronRight
                        className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500"
                        aria-hidden="true"
                      />
                    )}
                  </button>

                  {isSubjectExpanded && (
                    <div className="mt-1 space-y-1 pl-3 pr-1">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectSubject(paper.id as SubjectId);
                          onAfterNavigate?.();
                        }}
                        className={`flex min-h-[38px] w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                          isSubjectSelected
                            ? `${meta?.accentText ?? 'text-sky-700'} bg-slate-100/80 dark:bg-slate-800/70`
                            : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-200'
                        }`}
                      >
                        <span>সব অধ্যায় একসাথে দেখুন</span>
                      </button>

                      <ul className="space-y-0.5">
                        {paper.chapters.map((chapter) => {
                          const isChapterExpanded = expandedChapters.has(chapter.id);
                          const hasActiveTopic = chapter.topics.some(
                            (topic) => topic.id === activeTopicId
                          );

                          return (
                            <li key={chapter.id}>
                              <button
                                type="button"
                                onClick={() => toggleChapter(chapter.id)}
                                aria-expanded={isChapterExpanded}
                                className={`flex min-h-[44px] w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13.5px] font-medium leading-snug transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                                  hasActiveTopic
                                    ? `${meta?.accentText ?? 'text-sky-700'} bg-slate-100/70 dark:bg-slate-800/60`
                                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/60'
                                }`}
                              >
                                <span className="shrink-0 font-mono text-xs tabular-nums text-slate-400 dark:text-slate-500">
                                  {toBengaliNumber(chapter.chapterNumber)}.
                                </span>
                                <span className="min-w-0 flex-1 line-clamp-2">{chapter.title}</span>
                                {isChapterExpanded ? (
                                  <ChevronDown
                                    className="h-3.5 w-3.5 shrink-0 text-slate-400"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <ChevronRight
                                    className="h-3.5 w-3.5 shrink-0 text-slate-400"
                                    aria-hidden="true"
                                  />
                                )}
                              </button>

                              {isChapterExpanded && (
                                <ul className="mb-1.5 mt-0.5 space-y-0.5 pl-4">
                                  {chapter.topics.map((topic) => {
                                    const isActive = activeTopicId === topic.id;
                                    const completed = isCompleted(topic.id);
                                    const bookmarked = isBookmarked(topic.id);

                                    return (
                                      <li key={topic.id}>
                                        <button
                                          type="button"
                                          onClick={() => handleTopicClick(topic.id)}
                                          aria-current={isActive ? 'page' : undefined}
                                          className={`flex min-h-[42px] w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] leading-snug transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                                            isActive
                                              ? `${meta?.activeNavBg ?? 'bg-sky-50 dark:bg-sky-950/60'} ${
                                                  meta?.activeNavText ??
                                                  'text-sky-800 dark:text-sky-200'
                                                } font-semibold`
                                              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100'
                                          }`}
                                        >
                                          <span className="flex min-w-0 flex-1 items-center gap-2">
                                            {completed ? (
                                              <CheckCircle2
                                                className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                                                aria-label="সম্পন্ন"
                                              />
                                            ) : (
                                              <span
                                                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                                  isActive
                                                    ? meta?.accentBar ?? 'bg-sky-600'
                                                    : 'bg-slate-300 dark:bg-slate-600'
                                                }`}
                                                aria-hidden="true"
                                              />
                                            )}
                                            <span className="truncate">{topic.title}</span>
                                          </span>

                                          <span className="flex shrink-0 items-center gap-1.5">
                                            {bookmarked && (
                                              <Star
                                                className="h-3.5 w-3.5 fill-amber-500 text-amber-500"
                                                aria-label="বুকমার্ক করা"
                                              />
                                            )}
                                            {topic.hasLiveLab && (
                                              <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300">
                                                LIVE
                                              </span>
                                            )}
                                          </span>
                                        </button>
                                      </li>
                                    );
                                  })}
                                </ul>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </nav>

      <div className="border-t border-slate-200 px-4 py-4 dark:border-slate-800">
        <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
          <span>মোট অগ্রগতি</span>
          <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {toBengaliNumber(completedPercent)}%
          </span>
        </div>
        <div
          className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
          role="progressbar"
          aria-valuenow={completedPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="মোট শিক্ষাগত অগ্রগতি"
        >
          <div
            className="h-full rounded-full bg-sky-600 transition-all duration-300 dark:bg-sky-500"
            style={{ width: `${completedPercent}%` }}
          />
        </div>
        <p className="mt-2 text-xs tabular-nums text-slate-500 dark:text-slate-400">
          {toBengaliNumber(completedCount)} / {toBengaliNumber(totals.topicCount)}টি টপিক সম্পন্ন
        </p>
      </div>
    </div>
  );
}

export function Sidebar({
  selectedSubjectId,
  activeTopicId,
  onGoHome,
  onSelectSubject,
  onSelectTopic,
  onOpenFormulaSheet,
  onOpenQuiz,
  isMobileOpen,
  onCloseMobile,
  isDesktopOpen,
}: SidebarProps) {
  useEffect(() => {
    if (!isMobileOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseMobile();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMobileOpen, onCloseMobile]);

  return (
    <>
      <aside
        aria-label="বিষয় ও অধ্যায় তালিকা"
        className={`hidden shrink-0 border-r border-slate-200 bg-white transition-all duration-200 dark:border-slate-800 dark:bg-slate-900 lg:block ${
          isDesktopOpen ? 'w-80' : 'w-0 overflow-hidden border-r-0'
        }`}
      >
        <div className="sticky top-16 h-[calc(100vh-4rem)] w-80">
          <SidebarContent
            selectedSubjectId={selectedSubjectId}
            activeTopicId={activeTopicId}
            onGoHome={onGoHome}
            onSelectSubject={onSelectSubject}
            onSelectTopic={onSelectTopic}
            onOpenFormulaSheet={onOpenFormulaSheet}
            onOpenQuiz={onOpenQuiz}
          />
        </div>
      </aside>

      <div
        className={`fixed inset-0 z-50 lg:hidden ${
          isMobileOpen ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
        aria-hidden={!isMobileOpen}
      >
        <div
          onClick={onCloseMobile}
          className={`absolute inset-0 bg-slate-950/50 backdrop-blur-[2px] transition-opacity duration-200 ${
            isMobileOpen ? 'opacity-100' : 'opacity-0'
          }`}
        />

        <aside
          aria-label="মোবাইল নেভিগেশন মেনু"
          className={`absolute inset-y-0 left-0 flex w-[86vw] max-w-[330px] flex-col border-r border-slate-200 bg-white shadow-2xl transition-transform duration-200 ease-out dark:border-slate-800 dark:bg-slate-900 ${
            isMobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex h-14 items-center justify-between border-b border-slate-200 px-3 dark:border-slate-800">
            <div className="flex min-w-0 items-center gap-2.5 pl-1">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-600 text-white dark:bg-sky-500">
                <Atom className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="font-display truncate text-base font-bold text-slate-900 dark:text-slate-50">
                HSC বিজ্ঞান লাইভ ল্যাব
              </span>
            </div>
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="মেনু বন্ধ করুন"
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="min-h-0 flex-1">
            <SidebarContent
              selectedSubjectId={selectedSubjectId}
              activeTopicId={activeTopicId}
              onGoHome={onGoHome}
              onSelectSubject={onSelectSubject}
              onSelectTopic={onSelectTopic}
              onOpenFormulaSheet={onOpenFormulaSheet}
              onOpenQuiz={onOpenQuiz}
              onAfterNavigate={onCloseMobile}
            />
          </div>
        </aside>
      </div>
    </>
  );
}
