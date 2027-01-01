import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  BookOpenText,
  CheckCircle2,
  Clock,
  FlaskConical,
  Layers,
  Lightbulb,
  Sparkles,
  Star,
} from 'lucide-react';
import { useProgress } from '../context/ProgressContext';
import { toBengaliNumber } from '../data/subjects';
import { FormulaRenderer } from './FormulaRenderer';
import { ProgressRing } from './ProgressRing';
import {
  ChapterIcon,
  SubjectToolIcon,
  getChapterPastelTheme,
} from './SubjectChapterIcons';

export function ChapterView({
  subject,
  chapter,
  chapterIndex = 0,
  onBack,
  onSelectTopic,
  onOpenSolvedExamples,
}) {
  const { isCompleted, isBookmarked } = useProgress();
  const [viewMode, setViewMode] = useState('topics'); // 'topics' | 'summary'

  useEffect(() => {
    setViewMode('topics');
  }, [chapter.id]);

  const pastel = getChapterPastelTheme(chapterIndex);
  const totalTopics = chapter.topics.length;
  const completedCount = chapter.topics.filter((t) => isCompleted(t.id)).length;
  const chapterPct = totalTopics > 0 ? Math.round((completedCount / totalTopics) * 100) : 0;
  const liveLabCount = chapter.topics.filter((t) => t.hasLiveLab).length;
  const readingMinutes = Math.max(12, Math.min(25, totalTopics * 3 + 3));

  return (
    <section className="space-y-3.5 sm:space-y-5">
      {/* Top Navigation Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="glass-pill inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:hover:bg-slate-800 sm:min-h-[40px] sm:text-sm"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>পেছনে</span>
        </button>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${pastel.badge}`}
        >
          <span>{subject.shortTitle}</span>
          <span aria-hidden="true">•</span>
          <span>অধ্যায় {toBengaliNumber(chapter.chapterNumber)}</span>
        </span>
      </div>

      {/* Chapter Hero Header with Icon & ProgressRing */}
      <div
        className={`rounded-2xl border p-4 shadow-[0_8px_28px_rgba(15,23,42,0.06)] backdrop-blur-xl dark:shadow-[0_10px_30px_rgba(0,0,0,0.4)] sm:rounded-3xl sm:p-5 ${pastel.card}`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative shrink-0">
              <span
                className={`flex h-13 w-13 items-center justify-center rounded-2xl border shadow-xs backdrop-blur-md sm:h-15 sm:w-15 ${pastel.iconWrap}`}
              >
                <ChapterIcon chapterId={chapter.id} className="h-9 w-9 sm:h-11 sm:w-11" />
              </span>
              <span
                className={`absolute -bottom-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-lg border border-white/90 shadow-xs dark:border-slate-800 ${subject.iconBg}`}
                aria-hidden="true"
              >
                <SubjectToolIcon id={subject.id} className="h-4 w-4" />
              </span>
            </div>

            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                {subject.title} · অধ্যায় {toBengaliNumber(chapter.chapterNumber)}
              </p>
              <h1 className="font-display mt-0.5 text-lg font-bold leading-snug text-slate-900 dark:text-white sm:text-2xl">
                {chapter.title}
              </h1>
            </div>
          </div>

          <div className="shrink-0">
            <ProgressRing
              percent={chapterPct}
              size={56}
              strokeWidth={5}
              indicatorClassName={subject.accentText}
              textClassName="text-xs font-bold text-slate-900 dark:text-white"
              ariaLabel={`${chapter.title} অগ্রগতি ${toBengaliNumber(chapterPct)}%`}
            />
          </div>
        </div>

        {/* Slim Reading Chips */}
        <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-slate-900/10 pt-3 dark:border-white/12">
          <span className="glass-pill inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold text-slate-800 dark:text-slate-100">
            <Clock className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            <span>{toBengaliNumber(readingMinutes)} মিনিট পড়া</span>
          </span>
          <span className="glass-pill inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold text-slate-800 dark:text-slate-100">
            <Layers className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <span>মাঝারি</span>
          </span>
          <span className="glass-pill inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold text-slate-800 dark:text-slate-100">
            <FlaskConical className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>
              {toBengaliNumber(completedCount)}/{toBengaliNumber(totalTopics)} পাঠ
              {liveLabCount > 0 ? ` • ${toBengaliNumber(liveLabCount)}টি লাইভ ল্যাব` : ''}
            </span>
          </span>
        </div>
      </div>

      {/* Sleek Pill Toggle: পাঠসমূহ (টপিক) | সারসংক্ষেপ */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div
          role="tablist"
          aria-label="অধ্যায় পড়ার ধরন"
          className="glass-pill inline-flex w-full rounded-2xl p-1 sm:w-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'topics'}
            onClick={() => setViewMode('topics')}
            className={`flex-1 rounded-xl px-4 py-2 text-xs font-bold transition-all sm:flex-initial sm:text-sm ${
              viewMode === 'topics'
                ? 'bg-gradient-to-r from-sky-600 to-indigo-600 text-white shadow-xs dark:from-sky-500 dark:to-indigo-500'
                : 'text-slate-700 hover:text-slate-950 dark:text-slate-200 dark:hover:text-white'
            }`}
          >
            পাঠসমূহ (টপিক)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'summary'}
            onClick={() => setViewMode('summary')}
            className={`flex-1 rounded-xl px-4 py-2 text-xs font-bold transition-all sm:flex-initial sm:text-sm ${
              viewMode === 'summary'
                ? 'bg-gradient-to-r from-sky-600 to-indigo-600 text-white shadow-xs dark:from-sky-500 dark:to-indigo-500'
                : 'text-slate-700 hover:text-slate-950 dark:text-slate-200 dark:hover:text-white'
            }`}
          >
            সারসংক্ষেপ
          </button>
        </div>

        {onOpenSolvedExamples && (
          <button
            type="button"
            onClick={() => onOpenSolvedExamples(chapter.topics[0]?.id ?? null)}
            className="glass-pill inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold text-indigo-900 transition-colors hover:bg-white dark:text-indigo-200 dark:hover:bg-slate-800"
          >
            <BookOpenCheck className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-300" aria-hidden="true" />
            <span>বোর্ড অঙ্ক ও উদাহরণ</span>
          </button>
        )}
      </div>

      {/* Mode 1: পাঠসমূহ (টপিক) */}
      {viewMode === 'topics' ? (
        <div className="space-y-2.5 sm:space-y-3">
          {chapter.topics.map((topic, idx) => {
            const completed = isCompleted(topic.id);
            const bookmarked = isBookmarked(topic.id);

            return (
              <button
                key={topic.id}
                type="button"
                onClick={() => onSelectTopic(topic.id)}
                className="group glass-card flex w-full flex-col gap-2.5 rounded-2xl p-3.5 text-left transition-all hover:border-sky-400/75 hover:bg-white/95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 active:scale-[0.99] dark:hover:border-sky-400/45 dark:hover:bg-slate-900/90 sm:p-4"
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-slate-900/8 font-mono text-xs font-bold text-slate-800 dark:bg-white/12 dark:text-slate-100">
                      {toBengaliNumber(idx + 1)}
                    </span>
                    <h2 className="text-[14.5px] font-bold leading-snug text-slate-900 dark:text-white sm:text-base">
                      {topic.title}
                    </h2>
                    {topic.hasLiveLab && (
                      <span className="rounded-md bg-emerald-600/15 px-1.5 py-0.5 text-[10.5px] font-bold text-emerald-800 dark:bg-emerald-500/25 dark:text-emerald-200">
                        লাইভ
                      </span>
                    )}
                    {bookmarked && (
                      <Star
                        className="h-3.5 w-3.5 shrink-0 fill-amber-500 text-amber-500"
                        aria-label="সংরক্ষিত"
                      />
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {completed ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100/90 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>সম্পন্ন</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100/90 px-2.5 py-0.5 text-[11px] font-bold text-amber-900 dark:bg-amber-500/20 dark:text-amber-200">
                        <Sparkles className="h-3 w-3" aria-hidden="true" />
                        <span>+১০ XP</span>
                      </span>
                    )}
                    <ArrowRight
                      className={`h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5 ${pastel.accent}`}
                      aria-hidden="true"
                    />
                  </div>
                </div>

                {topic.shortDesc && (
                  <p className="line-clamp-2 text-xs leading-relaxed text-slate-700 dark:text-slate-200 sm:text-[13px]">
                    {topic.shortDesc}
                  </p>
                )}

                <div className="w-full rounded-xl border border-white/80 bg-white/85 px-3 py-2 text-center shadow-xs dark:border-white/10 dark:bg-slate-950/65">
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
      ) : (
        /* Mode 2: সারসংক্ষেপ — Clean White/Dark Textbook-Style Reading Sheet */
        <article className="space-y-5 rounded-2xl border border-slate-200/85 bg-white/95 p-4 shadow-[0_10px_30px_rgba(15,23,42,0.06)] dark:border-white/12 dark:bg-slate-900/92 sm:rounded-3xl sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-3.5 dark:border-white/10">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300">
                <BookOpenText className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white sm:text-lg">
                  অধ্যায় সারসংক্ষেপ ও নোট শিট
                </h2>
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  দ্রুত রিভিশনের জন্য মূল সংজ্ঞা, সূত্র ও অনুশীলন নির্দেশিকা
                </p>
              </div>
            </div>
          </div>

          {/* 1. Core Concepts & Definitions */}
          <section className="space-y-2.5">
            <h3 className="font-display text-sm font-bold text-sky-800 dark:text-sky-300 sm:text-base">
              ১. মূল ধারণা ও গুরুত্বপূর্ণ বিষয়সমূহ
            </h3>
            <ul className="space-y-2.5">
              {chapter.topics.map((topic, idx) => (
                <li
                  key={topic.id}
                  className="rounded-xl border border-slate-200/75 bg-slate-50/85 p-3 dark:border-white/10 dark:bg-slate-950/55"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {toBengaliNumber(idx + 1)}. {topic.title}
                    </p>
                    <button
                      type="button"
                      onClick={() => onSelectTopic(topic.id)}
                      className="shrink-0 text-xs font-bold text-sky-700 hover:underline dark:text-sky-300"
                    >
                      ল্যাব দেখুন →
                    </button>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-200 sm:text-sm">
                    {topic.shortDesc}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          {/* 2. Core Formulas Sheet */}
          <section className="space-y-2.5">
            <h3 className="font-display text-sm font-bold text-indigo-800 dark:text-indigo-300 sm:text-base">
              ২. অধ্যায়ের মূল সূত্রসমূহ
            </h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {chapter.topics.map((topic) => (
                <div
                  key={topic.id}
                  className="flex flex-col justify-between rounded-xl border border-indigo-200/70 bg-indigo-50/55 p-3 dark:border-indigo-400/20 dark:bg-indigo-950/30"
                >
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    {topic.title}
                  </p>
                  <div className="my-2 rounded-lg border border-white/90 bg-white/90 px-2.5 py-2 text-center dark:border-white/10 dark:bg-slate-900/80">
                    <FormulaRenderer
                      latex={topic.formulaLatex}
                      html={topic.formulaHtml}
                      inline
                      display
                      className="justify-center text-sm font-semibold text-slate-900 dark:text-white"
                    />
                  </div>
                  {Array.isArray(topic.variables) && topic.variables.length > 0 && (
                    <p className="text-[11px] leading-relaxed text-slate-700 dark:text-slate-300">
                      চলক:{' '}
                      {topic.variables
                        .map((v) => `${v.symbol} = ${v.name}${v.unit ? ` (${v.unit})` : ''}`)
                        .join(' · ')}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* 3. Quick Study Tips */}
          <section className="rounded-2xl border border-amber-200/80 bg-amber-50/75 p-3.5 dark:border-amber-400/25 dark:bg-amber-950/30 sm:p-4">
            <div className="flex items-start gap-2.5">
              <Lightbulb
                className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400"
                aria-hidden="true"
              />
              <div className="space-y-1.5 text-xs leading-relaxed text-slate-800 dark:text-slate-100 sm:text-sm">
                <p className="font-bold text-amber-900 dark:text-amber-200">
                  দ্রুত প্রস্তুতির কার্যকর কৌশল:
                </p>
                <p>
                  ১) প্রতিটি সূত্র মুখস্থ করার আগে লাইভ সিমুলেশনে চলকের মান বাড়িয়ে-কমিয়ে গ্রাফ ও ফলাফলের পরিবর্তন পর্যবেক্ষণ করুন।
                </p>
                <p>
                  ২) গাণিতিক সমস্যা সমাধানের সময় এককগুলো (SI একক) একই পদ্ধতিতে রূপান্তর করে নিলে ভুল হওয়ার ঝুঁকি কমে যায়।
                </p>
                <p>
                  ৩) অনুশীলন শেষে প্রতিটি পাঠ “সম্পন্ন” চিহ্নিত করে +১০ XP অর্জন করুন এবং বোর্ড অঙ্ক দেখে দক্ষতা ঝালিয়ে নিন।
                </p>
              </div>
            </div>
          </section>
        </article>
      )}
    </section>
  );
}
