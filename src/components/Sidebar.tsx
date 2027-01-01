import { useEffect, useState } from 'react';
import {
  Atom,
  BookOpenCheck,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Home,
  Star,
  Table2,
  Timer,
  User,
  X,
} from 'lucide-react';
import { useProgress } from '../context/ProgressContext';
import { SUBJECTS, toBengaliNumber, type SubjectId } from '../data/subjects';
import { getTopicById, getTotalSyllabusCounts, syllabusData } from '../data/syllabusData';
import type { ChemistryRefTab } from './ChemistryReferenceModal';
import { QUIZ_QUESTION_COUNT } from './QuickQuizModal';
import { ChapterIcon, SubjectToolIcon } from './SubjectChapterIcons';

type SidebarSection = 'exam' | 'study' | 'profile';

interface SidebarProps {
  activeView: 'home' | 'subject' | 'chapter' | 'topic' | 'labs' | 'exam' | 'study' | 'profile';
  selectedSubjectId: SubjectId | null;
  activeTopicId: string | null;
  onGoHome: () => void;
  onOpenSection: (section: SidebarSection) => void;
  onSelectSubject: (subjectId: SubjectId) => void;
  onSelectTopic: (topicId: string) => void;
  onOpenFormulaSheet: () => void;
  onOpenQuiz: () => void;
  onOpenChemistryRef: (tab: ChemistryRefTab) => void;
  onOpenSolvedExamples: (topicId?: string | null) => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  isDesktopOpen: boolean;
}

interface SidebarContentProps {
  activeView: 'home' | 'subject' | 'chapter' | 'topic' | 'labs' | 'exam' | 'study' | 'profile';
  selectedSubjectId: SubjectId | null;
  activeTopicId: string | null;
  onGoHome: () => void;
  onOpenSection: (section: SidebarSection) => void;
  onSelectSubject: (subjectId: SubjectId) => void;
  onSelectTopic: (topicId: string) => void;
  onOpenFormulaSheet: () => void;
  onOpenQuiz: () => void;
  onOpenChemistryRef: (tab: ChemistryRefTab) => void;
  onOpenSolvedExamples: (topicId?: string | null) => void;
  onAfterNavigate?: () => void;
}

const subjectMetaMap = new Map(SUBJECTS.map((item) => [item.id, item]));

function SidebarContent({
  activeView,
  selectedSubjectId,
  activeTopicId,
  onGoHome,
  onOpenSection,
  onSelectSubject,
  onSelectTopic,
  onOpenFormulaSheet,
  onOpenQuiz,
  onOpenChemistryRef,
  onOpenSolvedExamples,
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

  const isHomeActive = activeView === 'home';

  const sectionItems: Array<{ id: SidebarSection; label: string; Icon: typeof ClipboardCheck }> = [
    { id: 'exam', label: 'এক্সাম', Icon: ClipboardCheck },
    { id: 'study', label: 'পড়ার ঘর', Icon: Timer },
    { id: 'profile', label: 'প্রোফাইল', Icon: User },
  ];

  return (
    <div className="flex h-full flex-col">
      <nav aria-label="প্রধান নেভিগেশন" className="glass-scroll flex-1 overflow-y-auto px-3 py-4">
        <button
          type="button"
          onClick={handleHomeClick}
          className={`flex min-h-[46px] w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[15px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
            isHomeActive
              ? 'bg-gradient-to-r from-sky-600 to-indigo-600 text-white shadow-sm dark:from-sky-500 dark:to-indigo-500'
              : 'text-slate-800 hover:bg-white/75 dark:text-slate-100 dark:hover:bg-white/10'
          }`}
        >
          <Home className="h-5 w-5 shrink-0" strokeWidth={1.9} aria-hidden="true" />
          <span className="whitespace-nowrap">মূল পাতা</span>
        </button>

        <div className="mt-2 grid grid-cols-3 gap-1.5">
          {sectionItems.map(({ id, label, Icon }) => {
            const isSectionActive = activeView === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onOpenSection(id);
                  onAfterNavigate?.();
                }}
                aria-current={isSectionActive ? 'page' : undefined}
                className={`flex min-h-[50px] flex-col items-center justify-center gap-1 rounded-xl border px-1.5 py-1.5 text-center text-[11.5px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                  isSectionActive
                    ? 'border-sky-500 bg-gradient-to-r from-sky-600 to-indigo-600 text-white shadow-sm dark:border-sky-400 dark:from-sky-500 dark:to-indigo-500'
                    : 'border-slate-200/80 bg-white/75 text-slate-800 hover:bg-white dark:border-white/12 dark:bg-white/8 dark:text-slate-100 dark:hover:bg-white/15'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />
                <span className="leading-tight">{label}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-2.5 space-y-1.5">
          <button
            type="button"
            onClick={() => {
              onOpenFormulaSheet();
              onAfterNavigate?.();
            }}
            className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-violet-200/80 bg-violet-50/75 px-3 py-2 text-left text-[14px] font-semibold text-violet-950 backdrop-blur-md transition-colors hover:border-violet-300 hover:bg-violet-100/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:border-violet-400/25 dark:bg-violet-500/15 dark:text-violet-100 dark:hover:bg-violet-500/25"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <SubjectToolIcon id="formula-sheet" className="h-5 w-5 shrink-0" />
              <span className="whitespace-normal leading-snug">সূত্র ভান্ডার</span>
            </span>
            <span className="shrink-0 font-mono text-xs font-bold tabular-nums text-violet-800 dark:text-violet-200">
              {toBengaliNumber(totals.topicCount)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenQuiz();
              onAfterNavigate?.();
            }}
            className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-rose-200/80 bg-rose-50/75 px-3 py-2 text-left text-[14px] font-semibold text-rose-950 backdrop-blur-md transition-colors hover:border-rose-300 hover:bg-rose-100/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 dark:border-rose-400/25 dark:bg-rose-500/15 dark:text-rose-100 dark:hover:bg-rose-500/25"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <SubjectToolIcon id="quiz-challenge" className="h-5 w-5 shrink-0" />
              <span className="whitespace-normal leading-snug">কুইজ চ্যালেঞ্জ</span>
            </span>
            <span className="shrink-0 font-mono text-xs font-bold tabular-nums text-rose-800 dark:text-rose-200">
              {toBengaliNumber(QUIZ_QUESTION_COUNT)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenSolvedExamples(activeTopicId ?? null);
              onAfterNavigate?.();
            }}
            className="flex min-h-[42px] w-full items-center justify-between gap-2 rounded-xl border border-indigo-200/80 bg-indigo-50/75 px-3 py-2 text-left text-[13.5px] font-semibold text-indigo-950 backdrop-blur-md transition-colors hover:border-indigo-300 hover:bg-indigo-100/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-indigo-400/25 dark:bg-indigo-500/15 dark:text-indigo-100 dark:hover:bg-indigo-500/25"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <BookOpenCheck className="h-4.5 w-4.5 shrink-0 text-indigo-700 dark:text-indigo-300" aria-hidden="true" />
              <span className="whitespace-normal leading-snug">বোর্ড অঙ্ক ও উদাহরণ</span>
            </span>
          </button>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => {
                onOpenChemistryRef('elements');
                onAfterNavigate?.();
              }}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-200/80 bg-emerald-50/75 px-2.5 py-1.5 text-left text-xs font-bold text-emerald-950 transition-colors hover:bg-emerald-100/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-100"
            >
              <Atom className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300" aria-hidden="true" />
              <span className="leading-tight">১১৮টি মৌল</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onOpenChemistryRef('trends');
                onAfterNavigate?.();
              }}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-teal-200/80 bg-teal-50/75 px-2.5 py-1.5 text-left text-xs font-bold text-teal-950 transition-colors hover:bg-teal-100/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:border-teal-400/25 dark:bg-teal-500/15 dark:text-teal-100"
            >
              <Table2 className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-300" aria-hidden="true" />
              <span className="leading-tight">পর্যায়বৃত্ত সারণি</span>
            </button>
          </div>
        </div>

        <div className="mt-5">
          <p className="px-3 pb-2 text-xs font-bold text-slate-700 dark:text-slate-200">
            পাঠ্যসূচি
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
                        : 'text-slate-900 hover:bg-white/70 dark:text-slate-100 dark:hover:bg-white/10'
                    }`}
                  >
                    <span className="flex h-11 w-8 shrink-0 overflow-hidden rounded-md border border-slate-200/80 bg-white shadow-xs dark:border-white/20">
                      <SubjectToolIcon id={paper.id} className="h-full w-full" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block whitespace-normal text-[14.5px] font-bold leading-snug text-slate-900 dark:text-white">
                        {paper.title}
                      </span>
                      <span className="block text-[11.5px] font-medium text-slate-700 dark:text-slate-200">
                        {toBengaliNumber(paper.chapters.length)} অধ্যায় ·{' '}
                        {toBengaliNumber(topicCount)} পাঠ
                      </span>
                    </span>
                    {isSubjectExpanded ? (
                      <ChevronDown
                        className="h-4 w-4 shrink-0 text-slate-700 dark:text-slate-200"
                        aria-hidden="true"
                      />
                    ) : (
                      <ChevronRight
                        className="h-4 w-4 shrink-0 text-slate-600 dark:text-slate-300"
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
                        className={`flex min-h-[38px] w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                          isSubjectSelected
                            ? `${meta?.accentText ?? 'text-sky-800'} bg-white/75 dark:bg-white/10`
                            : 'text-slate-700 hover:bg-white/65 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white'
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
                                className={`flex min-h-[42px] w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left text-[13.5px] font-semibold leading-snug transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                                  hasActiveTopic
                                    ? `${meta?.accentText ?? 'text-sky-800'} bg-white/70 dark:bg-white/10`
                                    : 'text-slate-800 hover:bg-white/65 dark:text-slate-100 dark:hover:bg-white/10'
                                }`}
                              >
                                <span className="mt-0.5 shrink-0">
                                  <ChapterIcon chapterId={chapter.id} className="h-4.5 w-4.5" />
                                </span>
                                <span className="min-w-0 flex-1 whitespace-normal leading-snug">
                                  {toBengaliNumber(chapter.chapterNumber)}. {chapter.title}
                                </span>
                                {isChapterExpanded ? (
                                  <ChevronDown
                                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-600 dark:text-slate-300"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <ChevronRight
                                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-600 dark:text-slate-300"
                                    aria-hidden="true"
                                  />
                                )}
                              </button>

                              {isChapterExpanded && (
                                <ul className="mb-1.5 mt-0.5 space-y-0.5 pl-3">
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
                                          className={`flex min-h-[40px] w-full items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] leading-snug transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                                            isActive
                                              ? `${meta?.activeNavBg ?? 'bg-sky-100/80 dark:bg-sky-500/20'} ${
                                                  meta?.activeNavText ??
                                                  'text-sky-900 dark:text-sky-100'
                                                } font-bold`
                                              : 'font-medium text-slate-700 hover:bg-white/65 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white'
                                          }`}
                                        >
                                          <span className="flex min-w-0 flex-1 items-start gap-2">
                                            {completed ? (
                                              <CheckCircle2
                                                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                                                aria-label="সম্পন্ন"
                                              />
                                            ) : (
                                              <span
                                                className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                                                  isActive
                                                    ? meta?.accentBar ?? 'bg-sky-600'
                                                    : 'bg-slate-400 dark:bg-slate-500'
                                                }`}
                                                aria-hidden="true"
                                              />
                                            )}
                                            <span className="min-w-0 flex-1 whitespace-normal leading-snug">
                                              {topic.title}
                                            </span>
                                          </span>

                                          <span className="mt-0.5 flex shrink-0 items-center gap-1">
                                            {bookmarked && (
                                              <Star
                                                className="h-3.5 w-3.5 fill-amber-500 text-amber-500"
                                                aria-label="বুকমার্ক করা"
                                              />
                                            )}
                                            {topic.hasLiveLab && (
                                              <span className="rounded bg-emerald-600/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-500/25 dark:text-emerald-200">
                                                লাইভ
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

      <div className="border-t border-white/60 bg-white/40 px-4 py-4 dark:border-white/10 dark:bg-slate-950/30">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-100">
          <span>মোট অগ্রগতি</span>
          <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
            {toBengaliNumber(completedPercent)}%
          </span>
        </div>
        <div
          className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-900/10 dark:bg-white/15"
          role="progressbar"
          aria-valuenow={completedPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="মোট শিক্ষাগত অগ্রগতি"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-600 to-teal-500 transition-all duration-300 dark:from-sky-400 dark:to-teal-400"
            style={{ width: `${completedPercent}%` }}
          />
        </div>
        <p className="mt-2 text-xs font-medium tabular-nums text-slate-700 dark:text-slate-200">
          {toBengaliNumber(completedCount)} / {toBengaliNumber(totals.topicCount)}টি পাঠ শেষ হয়েছে
        </p>
      </div>
    </div>
  );
}

export function Sidebar({
  activeView,
  selectedSubjectId,
  activeTopicId,
  onGoHome,
  onOpenSection,
  onSelectSubject,
  onSelectTopic,
  onOpenFormulaSheet,
  onOpenQuiz,
  onOpenChemistryRef,
  onOpenSolvedExamples,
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
        className={`hidden shrink-0 border-r border-white/65 bg-white/60 backdrop-blur-xl transition-all duration-200 dark:border-white/12 dark:bg-slate-900/55 lg:block ${
          isDesktopOpen ? 'w-80' : 'w-0 overflow-hidden border-r-0'
        }`}
      >
        <div className="sticky top-16 h-[calc(100vh-4rem)] w-80">
          <SidebarContent
            activeView={activeView}
            selectedSubjectId={selectedSubjectId}
            activeTopicId={activeTopicId}
            onGoHome={onGoHome}
            onOpenSection={onOpenSection}
            onSelectSubject={onSelectSubject}
            onSelectTopic={onSelectTopic}
            onOpenFormulaSheet={onOpenFormulaSheet}
            onOpenQuiz={onOpenQuiz}
            onOpenChemistryRef={onOpenChemistryRef}
            onOpenSolvedExamples={onOpenSolvedExamples}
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
          className={`absolute inset-0 bg-slate-950/50 backdrop-blur-xs transition-opacity duration-200 ${
            isMobileOpen ? 'opacity-100' : 'opacity-0'
          }`}
        />

        <aside
          aria-label="মোবাইল নেভিগেশন মেনু"
          className={`glass-modal absolute inset-y-0 left-0 flex w-[88vw] max-w-[340px] flex-col rounded-r-2xl border-l-0 transition-transform duration-200 ease-out ${
            isMobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex h-14 items-center justify-between border-b border-slate-200/70 px-3 dark:border-white/12">
            <div className="flex min-w-0 items-center gap-2.5 pl-1">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200/80 bg-white shadow-sm">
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
                  className="h-full w-full scale-[1.3] object-cover object-[50%_18%]"
                />
              </span>
              <span className="font-display truncate text-base font-bold text-slate-900 dark:text-white">
                আফিয়া সায়েন্স ল্যাব
              </span>
            </div>
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="মেনু বন্ধ করুন"
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-slate-700 transition-colors hover:bg-slate-200/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-slate-200 dark:hover:bg-white/10"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="min-h-0 flex-1">
            <SidebarContent
              activeView={activeView}
              selectedSubjectId={selectedSubjectId}
              activeTopicId={activeTopicId}
              onGoHome={onGoHome}
              onOpenSection={onOpenSection}
              onSelectSubject={onSelectSubject}
              onSelectTopic={onSelectTopic}
              onOpenFormulaSheet={onOpenFormulaSheet}
              onOpenQuiz={onOpenQuiz}
              onOpenChemistryRef={onOpenChemistryRef}
              onOpenSolvedExamples={onOpenSolvedExamples}
              onAfterNavigate={onCloseMobile}
            />
          </div>
        </aside>
      </div>
    </>
  );
}
