import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Sparkles,
  Star,
} from 'lucide-react';
import { useProgress } from '../context/ProgressContext';
import { toBengaliNumber } from '../data/subjects';
import { FormulaRenderer } from './FormulaRenderer';
import { ProgressRing } from './ProgressRing';
import { ChapterIcon, getChapterPastelTheme } from './SubjectChapterIcons';

export function ChapterView({
  subject,
  chapter,
  chapterIndex = 0,
  onBack,
  onSelectTopic,
}) {
  const { isCompleted, isBookmarked } = useProgress();

  const pastel = getChapterPastelTheme(chapterIndex);
  const totalTopics = chapter.topics.length;
  const completedCount = chapter.topics.filter((t) => isCompleted(t.id)).length;
  const chapterPct = totalTopics > 0 ? Math.round((completedCount / totalTopics) * 100) : 0;
  const liveLabCount = chapter.topics.filter((t) => t.hasLiveLab).length;

  return (
    <section className="space-y-3 pb-24 sm:space-y-4 sm:pb-12">
      {/* Compact Chapter Header */}
      <header
        className={`flex items-center justify-between gap-2.5 rounded-2xl border px-3 py-2.5 shadow-[0_6px_22px_rgba(15,23,42,0.06)] backdrop-blur-xl dark:shadow-[0_8px_24px_rgba(0,0,0,0.4)] sm:px-4 sm:py-3.5 ${pastel.card}`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="বিষয়ে ফিরে যান"
            className="glass-pill inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:hover:bg-slate-800 sm:w-auto sm:gap-1.5 sm:px-3"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span className="hidden text-xs font-bold sm:inline">পেছনে</span>
          </button>

          <span
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border shadow-xs ${pastel.iconWrap}`}
          >
            <ChapterIcon chapterId={chapter.id} className="h-9 w-9" />
          </span>

          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] font-bold text-slate-700 dark:text-slate-200 sm:text-xs">
              {subject.shortTitle} · অধ্যায় {toBengaliNumber(chapter.chapterNumber)} ·{' '}
              {toBengaliNumber(totalTopics)}টি কনসেপ্ট
              {liveLabCount > 0 ? ` · ${toBengaliNumber(liveLabCount)} লাইভ` : ''}
            </p>
            <h1 className="font-display truncate text-[16px] font-bold leading-snug text-slate-900 dark:text-white sm:text-xl">
              {chapter.title}
            </h1>
          </div>
        </div>

        <ProgressRing
          percent={chapterPct}
          size={44}
          strokeWidth={4}
          indicatorClassName={subject.accentText}
          textClassName="text-[10px] font-bold text-slate-900 dark:text-white"
          ariaLabel={`${chapter.title} অগ্রগতি ${toBengaliNumber(chapterPct)}%`}
        />
      </header>

      {/* Clean Vertical List of Concepts */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white sm:text-base">
            অধ্যায়ের কনসেপ্টসমূহ ({toBengaliNumber(totalTopics)})
          </h2>
          <span className="text-[11px] font-semibold tabular-nums text-slate-600 dark:text-slate-300">
            {toBengaliNumber(completedCount)}/{toBengaliNumber(totalTopics)} সম্পন্ন
          </span>
        </div>

        {chapter.topics.map((topic, idx) => {
          const completed = isCompleted(topic.id);
          const bookmarked = isBookmarked(topic.id);

          return (
            <button
              key={topic.id}
              type="button"
              onClick={() => onSelectTopic(topic.id)}
              className="group glass-card flex w-full flex-col gap-2 rounded-2xl p-3.5 text-left transition-all hover:border-sky-400/75 hover:bg-white/95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 active:scale-[0.99] dark:hover:border-sky-400/45 dark:hover:bg-slate-900/90 sm:p-4"
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2">
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-600/12 text-xs font-bold tabular-nums text-sky-900 dark:bg-sky-500/25 dark:text-sky-200">
                    {toBengaliNumber(idx + 1)}
                  </span>
                  <h3 className="text-[14.5px] font-bold leading-snug text-slate-900 dark:text-white sm:text-[16px]">
                    {topic.title}
                  </h3>
                  {topic.hasLiveLab && (
                    <span className="rounded-md bg-emerald-600/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-500/25 dark:text-emerald-200">
                      লাইভ ল্যাব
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
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100/90 px-2 py-0.5 text-[10.5px] font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200">
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      <span>সম্পন্ন</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100/90 px-2 py-0.5 text-[10.5px] font-bold text-amber-900 dark:bg-amber-500/20 dark:text-amber-200">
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

              {(topic.formulaLatex || topic.formulaHtml) && (
                <div className="w-full rounded-xl border border-white/80 bg-white/85 px-2.5 py-1.5 text-center shadow-xs dark:border-white/10 dark:bg-slate-950/65">
                  <FormulaRenderer
                    latex={topic.formulaLatex}
                    html={topic.formulaHtml}
                    inline
                    display
                    className="justify-center text-[12.5px] font-semibold text-slate-900 dark:text-white sm:text-sm"
                  />
                </div>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
