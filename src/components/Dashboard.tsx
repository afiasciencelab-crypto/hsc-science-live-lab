import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  BookOpenText,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Compass,
  FlaskConical,
  HelpCircle,
  Star,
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
import { FormulaText } from './FormulaText';
import { QUIZ_QUESTION_COUNT } from './QuickQuizModal';
import { SubjectIcon } from './SubjectIcon';

interface DashboardProps {
  selectedSubjectId: SubjectId | null;
  onSelectSubject: (subjectId: SubjectId | null) => void;
  onSelectTopic: (topicId: string) => void;
  onOpenFormulaSheet: () => void;
  onOpenQuiz: () => void;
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

function SubjectBrowserView({
  subject,
  onBack,
  onSelectTopic,
}: {
  subject: SubjectItem;
  onBack: () => void;
  onSelectTopic: (topicId: string) => void;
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
    <section className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-200/60 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>হোম-এ ফিরুন</span>
      </button>

      <div className={`rounded-2xl border p-5 sm:p-7 ${subject.cardBg} ${subject.cardBorder}`}>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <span
              className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${subject.iconBg} ${subject.iconColor}`}
            >
              <SubjectIcon name={subject.icon} className="h-7 w-7" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                {subject.discipline} · {subject.paperLabel}
                {counts
                  ? ` · ${toBengaliNumber(counts.chapterCount)}টি অধ্যায় • ${toBengaliNumber(counts.topicCount)}টি টপিক`
                  : ''}
              </p>
              <h1 className="font-display mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 sm:text-3xl">
                {subject.title}
              </h1>
              <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
                {subject.description}
              </p>
            </div>
          </div>

          <div className="shrink-0 sm:text-right">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">সম্পন্ন</p>
            <p className={`font-mono text-2xl font-semibold tabular-nums ${subject.accentText}`}>
              {toBengaliNumber(paperPercent)}%
            </p>
            <p className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {toBengaliNumber(completedInPaper)} / {toBengaliNumber(totalInPaper)}টি টপিক
            </p>
          </div>
        </div>

        <div className="mt-5 h-2 w-full overflow-hidden rounded-full bg-white/80 dark:bg-slate-900/70">
          <div
            className={`h-full rounded-full transition-all duration-300 ${subject.accentBar}`}
            style={{ width: `${paperPercent}%` }}
          />
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-50 sm:text-xl">
            অধ্যায় ও টপিকসমূহ
          </h2>
          {paper && paper.chapters.length > 0 && (
            <button
              type="button"
              onClick={toggleAllChapters}
              className="inline-flex min-h-[38px] items-center rounded-lg px-3 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              {allExpanded ? 'সব অধ্যায় বন্ধ করুন' : 'সব অধ্যায় খুলুন'}
            </button>
          )}
        </div>

        <div className="space-y-3">
          {paper?.chapters.map((chapter) => {
            const isExpanded = expandedChapters.has(chapter.id);
            const chapterCompletedCount = chapter.topics.filter((topic) =>
              isCompleted(topic.id)
            ).length;

            return (
              <div
                key={chapter.id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              >
                <button
                  type="button"
                  onClick={() => toggleChapter(chapter.id)}
                  aria-expanded={isExpanded}
                  className="flex min-h-[60px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-500 dark:hover:bg-slate-800/60 sm:px-5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-mono text-sm font-semibold tabular-nums ${subject.iconBg} ${subject.iconColor}`}
                    >
                      {toBengaliNumber(chapter.chapterNumber)}
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-display text-[15.5px] font-bold leading-snug text-slate-900 dark:text-slate-50 sm:text-base">
                        {chapter.title}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {toBengaliNumber(chapter.topics.length)}টি টপিক
                        {chapterCompletedCount > 0
                          ? ` · ${toBengaliNumber(chapterCompletedCount)}টি সম্পন্ন`
                          : ''}
                      </p>
                    </div>
                  </div>
                  {isExpanded ? (
                    <ChevronDown
                      className="h-5 w-5 shrink-0 text-slate-500 dark:text-slate-400"
                      aria-hidden="true"
                    />
                  ) : (
                    <ChevronRight
                      className="h-5 w-5 shrink-0 text-slate-400 dark:text-slate-500"
                      aria-hidden="true"
                    />
                  )}
                </button>

                {isExpanded && (
                  <ul className="divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-800 dark:border-slate-800">
                    {chapter.topics.map((topic) => {
                      const completed = isCompleted(topic.id);
                      const bookmarked = isBookmarked(topic.id);
                      return (
                        <li key={topic.id}>
                          <button
                            type="button"
                            onClick={() => onSelectTopic(topic.id)}
                            className="group flex min-h-[68px] w-full items-center justify-between gap-4 px-4 py-3.5 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-500 dark:hover:bg-slate-800/50 sm:px-5"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                {completed && (
                                  <CheckCircle2
                                    className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                                    aria-label="সম্পন্ন"
                                  />
                                )}
                                <span className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
                                  {topic.title}
                                </span>
                                {bookmarked && (
                                  <Star
                                    className="h-3.5 w-3.5 shrink-0 fill-amber-500 text-amber-500"
                                    aria-label="বুকমার্ক করা"
                                  />
                                )}
                                {topic.hasLiveLab && (
                                  <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300">
                                    LIVE
                                  </span>
                                )}
                              </div>
                              <div className="formula-scroll-area mt-1.5 max-w-full overflow-x-auto text-xs font-medium text-sky-700 dark:text-sky-300 sm:text-[13px]">
                                <FormulaText latex={topic.formulaLatex} html={topic.formulaHtml} />
                              </div>
                              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400 sm:text-[13px]">
                                {topic.shortDesc}
                              </p>
                            </div>
                            <span
                              className={`inline-flex shrink-0 items-center gap-1 text-xs font-semibold sm:text-sm ${subject.accentText}`}
                            >
                              <span className="hidden sm:inline">খুলুন</span>
                              <ArrowRight
                                className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                                aria-hidden="true"
                              />
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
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
    <div className="space-y-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-slate-900 text-white shadow-sm dark:border dark:border-slate-800">
        <div className="grid items-stretch lg:grid-cols-12">
          <div className="relative z-10 flex flex-col justify-center px-6 py-8 sm:px-9 sm:py-10 lg:col-span-7 lg:py-12">
            <p className="text-xs font-medium text-sky-300">
              Afia Science Lab · পদার্থবিজ্ঞান ও রসায়ন · {toBengaliNumber(totals.chapterCount)}টি অধ্যায় ·{' '}
              {toBengaliNumber(totals.topicCount)}টি টপিক
            </p>
            <h1 className="font-display mt-3 max-w-xl text-balance text-[1.85rem] font-bold leading-[1.2] tracking-tight text-white sm:text-4xl lg:text-[2.6rem]">
              HSC বিজ্ঞান শিখুন হাতে-কলমে, লাইভ সিমুলেশনে
            </h1>
            <p className="mt-3.5 max-w-xl text-[15px] leading-relaxed text-slate-300 sm:text-base">
              বইয়ের জটিল সূত্র, বিক্রিয়া আর গ্রাফগুলো এখন চোখের সামনেই নাড়াচাড়া করে বুঝে নিন। বাংলাদেশের HSC শিক্ষার্থীদের জন্য তৈরি সহজ ও দ্রুতগতির ভার্চুয়াল বিজ্ঞান ল্যাব।
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={scrollToSubjects}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-sky-500 px-6 py-2.5 text-[15px] font-semibold text-white transition-colors hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 active:scale-[0.98]"
              >
                <span>বিষয় নির্বাচন করুন</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onSelectSubject('physics-1')}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-600/80 bg-slate-800/60 px-5 py-2.5 text-[15px] font-medium text-slate-100 transition-colors hover:border-slate-500 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 active:scale-[0.98]"
              >
                <Compass className="h-4 w-4 text-sky-300" aria-hidden="true" />
                <span>পদার্থবিজ্ঞান ১ম পত্র</span>
              </button>
            </div>
          </div>

          <div className="relative min-h-[210px] overflow-hidden bg-gradient-to-br from-slate-800 via-slate-900 to-sky-950 lg:col-span-5 lg:min-h-full">
            <img
              src={HERO_IMAGE_SRC}
              alt="আলো বিচ্ছুরণ প্রিজম, তরঙ্গ গ্রাফ, দোলক ও রসায়নের ফ্লাস্কসহ আধুনিক ভার্চুয়াল বিজ্ঞান ল্যাব"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover object-center lg:absolute lg:inset-0"
            />
            <div
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/20 to-transparent lg:bg-gradient-to-r lg:from-slate-900 lg:via-slate-900/25 lg:to-transparent"
              aria-hidden="true"
            />
          </div>
        </div>
      </section>

      {/* Overall Dynamic Progress Card */}
      <section
        aria-label="অগ্রগতির সারসংক্ষেপ"
        className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300">
              <BookOpen className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-50">
                আপনার শেখার অগ্রগতি
              </h2>
              <p className="mt-0.5 text-sm font-medium tabular-nums text-slate-600 dark:text-slate-400">
                মোট সম্পন্ন: {toBengaliNumber(completedCount)} / {toBengaliNumber(totals.topicCount)} টপিক
              </p>
            </div>
          </div>

          <div className="flex items-baseline gap-2 sm:flex-col sm:items-end sm:gap-0">
            <span className="font-mono text-3xl font-semibold tabular-nums tracking-tight text-slate-900 dark:text-slate-50">
              {toBengaliNumber(completedPercent)}%
            </span>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">সম্পন্ন</span>
          </div>
        </div>

        <div
          className="mt-5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
          role="progressbar"
          aria-valuenow={completedPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="শেখার অগ্রগতি"
        >
          <div
            className="h-full rounded-full bg-sky-600 transition-all duration-300 dark:bg-sky-500"
            style={{ width: `${completedPercent}%` }}
          />
        </div>

        <dl className="mt-5 grid grid-cols-3 divide-x divide-slate-200 border-t border-slate-100 pt-4 text-center dark:divide-slate-800 dark:border-slate-800 sm:text-left">
          <div className="pr-3">
            <dt className="text-xs text-slate-500 dark:text-slate-400">মোট অধ্যায়</dt>
            <dd className="mt-0.5 font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {toBengaliNumber(totals.chapterCount)}টি
            </dd>
          </div>
          <div className="px-3">
            <dt className="text-xs text-slate-500 dark:text-slate-400">মোট টপিক</dt>
            <dd className="mt-0.5 font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {toBengaliNumber(totals.topicCount)}টি
            </dd>
          </div>
          <div className="pl-3">
            <dt className="text-xs text-slate-500 dark:text-slate-400">বুকমার্ক করা</dt>
            <dd className="mt-0.5 font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {toBengaliNumber(bookmarkedTopicItems.length)}টি
            </dd>
          </div>
        </dl>
      </section>

      {/* Exam Prep Toolkit: Formula Sheet & Quiz Challenge */}
      <section aria-label="পরীক্ষার প্রস্তুতি টুলস" className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <button
          type="button"
          onClick={onOpenFormulaSheet}
          className="group flex items-start justify-between gap-4 rounded-2xl border border-sky-200/90 bg-sky-50/70 p-5 text-left transition-colors hover:border-sky-400 hover:bg-sky-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-sky-900/70 dark:bg-sky-950/30 dark:hover:border-sky-700"
        >
          <div className="flex min-w-0 items-start gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-600 text-white dark:bg-sky-500">
              <BookOpenText className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-50 sm:text-[17px]">
                সূত্র ভান্ডার (Formula Sheet)
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-[13px]">
                পদার্থ ও রসায়নের সকল {toBengaliNumber(totals.topicCount)}টি সূত্র অধ্যায়ভিত্তিক একসাথে দেখুন ও কপি করুন।
              </p>
            </div>
          </div>
          <ArrowRight
            className="mt-1 h-4 w-4 shrink-0 text-sky-700 transition-transform group-hover:translate-x-0.5 dark:text-sky-300"
            aria-hidden="true"
          />
        </button>

        <button
          type="button"
          onClick={onOpenQuiz}
          className="group flex items-start justify-between gap-4 rounded-2xl border border-teal-200/90 bg-teal-50/70 p-5 text-left transition-colors hover:border-teal-400 hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:border-teal-900/70 dark:bg-teal-950/30 dark:hover:border-teal-700"
        >
          <div className="flex min-w-0 items-start gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white dark:bg-teal-500">
              <HelpCircle className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-50 sm:text-[17px]">
                কুইজ চ্যালেঞ্জ (নিজেকে যাচাই করুন)
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-[13px]">
                লাইভ ল্যাবভিত্তিক {toBengaliNumber(QUIZ_QUESTION_COUNT)}টি গুরুত্বপূর্ণ HSC বহুনির্বাচনি প্রশ্ন, তাৎক্ষণিক ব্যাখ্যা ও স্কোরকার্ড।
              </p>
            </div>
          </div>
          <ArrowRight
            className="mt-1 h-4 w-4 shrink-0 text-teal-700 transition-transform group-hover:translate-x-0.5 dark:text-teal-300"
            aria-hidden="true"
          />
        </button>
      </section>

      {/* Bookmarked Topics Quick-Jump Section (shown when bookmarks exist) */}
      {bookmarkedTopicItems.length > 0 && (
        <section aria-label="বুকমার্ক করা টপিকসমূহ" className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Star
                className="h-5 w-5 fill-amber-500 text-amber-500"
                aria-hidden="true"
              />
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-50 sm:text-xl">
                বুকমার্ক করা টপিকসমূহ
              </h2>
            </div>
            <span className="text-xs font-medium tabular-nums text-slate-500 dark:text-slate-400">
              {toBengaliNumber(bookmarkedTopicItems.length)}টি সংরক্ষিত
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {bookmarkedTopicItems.map((topic) => (
              <button
                key={topic.id}
                type="button"
                onClick={() => onSelectTopic(topic.id)}
                className="group flex flex-col justify-between rounded-2xl border border-amber-200/90 bg-amber-50/50 p-4 text-left transition-all duration-150 hover:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:border-amber-900/70 dark:bg-amber-950/20 dark:hover:border-amber-700"
              >
                <div>
                  <p className="truncate text-[11.5px] font-medium text-slate-600 dark:text-slate-400">
                    {topic.paperTitle} › {topic.chapterTitle}
                  </p>
                  <div className="mt-1 flex items-center gap-1.5">
                    {isCompleted(topic.id) && (
                      <CheckCircle2
                        className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                        aria-label="সম্পন্ন"
                      />
                    )}
                    <h3 className="truncate text-[15px] font-bold text-slate-900 dark:text-slate-50">
                      {topic.title}
                    </h3>
                  </div>
                  <div className="formula-scroll-area mt-1.5 max-w-full overflow-x-auto text-xs text-sky-700 dark:text-sky-300">
                    <FormulaText latex={topic.formulaLatex} html={topic.formulaHtml} />
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-end text-xs font-semibold text-amber-700 dark:text-amber-300">
                  <span className="inline-flex items-center gap-1">
                    খুলুন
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

      {/* 4 Subject Quick-Access Cards with Individual Progress Bars */}
      <section id="subjects-section" className="scroll-mt-32 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50 sm:text-2xl">
              বিষয় নির্বাচন করুন
            </h2>
            <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
              যেকোনো কার্ডে ক্লিক করে অধ্যায় ও টপিক তালিকা ব্রাউজ করুন
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{toBengaliNumber(SUBJECTS.length)}টি পত্র প্রস্তুত</span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:gap-5">
          {SUBJECTS.map((subject) => {
            const paper = getPaperById(subject.id);
            const paperCounts = getPaperCounts(subject.id);
            const countSummary = paperCounts
              ? `${toBengaliNumber(paperCounts.chapterCount)}টি অধ্যায় • ${toBengaliNumber(paperCounts.topicCount)}টি টপিক`
              : null;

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
                className={`group flex h-full flex-col justify-between rounded-2xl border p-5 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 active:scale-[0.99] sm:p-6 ${subject.cardBg} ${subject.cardBorder} ${subject.hoverBorder}`}
              >
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <span
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${subject.iconBg} ${subject.iconColor} transition-transform duration-150 group-hover:scale-105`}
                    >
                      <SubjectIcon name={subject.icon} className="h-6 w-6" />
                    </span>
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      {subject.paperLabel}
                    </span>
                  </div>

                  <h3 className="font-display mt-4 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
                    {subject.title}
                  </h3>
                  {countSummary && (
                    <p className={`mt-1 text-xs font-semibold tabular-nums ${subject.accentText}`}>
                      {countSummary}
                    </p>
                  )}
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    {subject.description}
                  </p>
                </div>

                <div className="mt-5 space-y-3 border-t border-slate-900/10 pt-3.5 dark:border-white/10">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-medium tabular-nums text-slate-600 dark:text-slate-400">
                      <span>
                        সম্পন্ন: {toBengaliNumber(doneInPaper)} / {toBengaliNumber(totalInPaper)}
                      </span>
                      <span className={`font-mono font-semibold ${subject.accentText}`}>
                        {toBengaliNumber(paperPct)}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/80 dark:bg-slate-900/70">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${subject.accentBar}`}
                        style={{ width: `${paperPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-end">
                    <span
                      className={`inline-flex items-center gap-1.5 text-sm font-semibold ${subject.accentText}`}
                    >
                      <span>অধ্যায় দেখুন</span>
                      <ArrowRight
                        className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-1"
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Featured Live Labs Showcase (Dynamically populated where hasLiveLab === true) */}
      <section aria-label="জনপ্রিয় লাইভ ল্যাবসমূহ" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50 sm:text-2xl">
              জনপ্রিয় লাইভ ল্যাবসমূহ
            </h2>
            <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400 tabular-nums">
              {toBengaliNumber(allLiveLabs.length)}টি ইন্টারেক্টিভ ক্যানভাস সিমুলেশন — সম্পূর্ণ ৩০টি অধ্যায় এখন লাইভ!
            </p>
          </div>

          <div
            role="tablist"
            aria-label="লাইভ ল্যাব ফিল্টার"
            className="flex gap-1.5 overflow-x-auto pb-0.5"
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
                  className={`inline-flex min-h-[38px] shrink-0 items-center rounded-lg border px-3 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                    active
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-sky-500 dark:bg-sky-500'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visibleLiveLabs.map((lab) => {
            const meta = subjectMetaMap.get(lab.paperId as SubjectId);
            const completed = isCompleted(lab.id);
            return (
              <button
                key={lab.id}
                type="button"
                onClick={() => onSelectTopic(lab.id)}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-600"
              >
                <div className="min-w-0">
                  <p className="truncate text-[11.5px] font-medium text-slate-500 dark:text-slate-400">
                    {meta?.shortTitle ?? lab.paperTitle} · {lab.chapterTitle}
                  </p>
                  <div className="mt-1.5 flex items-start gap-2">
                    {completed && (
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                        aria-label="সম্পন্ন"
                      />
                    )}
                    <h3 className="text-[15px] font-bold leading-snug text-slate-900 dark:text-slate-50">
                      {lab.title}
                    </h3>
                  </div>
                  <div className="formula-scroll-area mt-2 max-w-full overflow-x-auto text-xs font-medium text-sky-700 dark:text-sky-300">
                    <FormulaText latex={lab.formulaLatex} html={lab.formulaHtml} />
                  </div>
                </div>

                <div className="mt-3.5 flex items-center justify-between border-t border-slate-100 pt-2.5 dark:border-slate-800">
                  <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-emerald-700 dark:text-emerald-400">
                    <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>লাইভ ল্যাব</span>
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-semibold ${
                      meta?.accentText ?? 'text-sky-700 dark:text-sky-300'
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
