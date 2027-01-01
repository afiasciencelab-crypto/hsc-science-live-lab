import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpenCheck,
  Check,
  Copy,
  FlaskConical,
  Search,
  Star,
  Wand2,
  X,
} from 'lucide-react';
import { useProgress } from '../context/ProgressContext';
import { SUBJECTS, toBengaliNumber } from '../data/subjects';
import { syllabusData } from '../data/syllabusData';
import { FormulaRenderer } from './FormulaRenderer';
import { ChapterIcon, SubjectToolIcon, getChapterPastelTheme } from './SubjectChapterIcons';

const FILTER_OPTIONS = [
  { id: 'all', label: 'সবগুলো' },
  { id: 'physics-1', label: 'পদার্থ ১ম' },
  { id: 'physics-2', label: 'পদার্থ ২য়' },
  { id: 'chemistry-1', label: 'রসায়ন ১ম' },
  { id: 'chemistry-2', label: 'রসায়ন ২য়' },
  { id: 'bookmarked', label: 'বুকমার্ক করা' },
];

const subjectMetaMap = new Map(SUBJECTS.map((item) => [item.id, item]));

function stripTags(html) {
  return String(html ?? '').replace(/<[^>]*>/g, '');
}

function FormulaCard({
  topic,
  paperId,
  pastelIndex = 0,
  onOpenTopic,
  onOpenSolved,
  onOpenSolver,
  isBookmarked,
  onToggleBookmark,
}) {
  const [copied, setCopied] = useState(false);
  const meta = subjectMetaMap.get(paperId);
  const pastel = getChapterPastelTheme(pastelIndex);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(stripTags(topic.formulaHtml));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  return (
    <article
      className={`flex flex-col justify-between rounded-2xl border p-3.5 shadow-[0_6px_22px_rgba(15,23,42,0.05)] backdrop-blur-xl transition-colors hover:border-sky-400/80 dark:shadow-[0_6px_24px_rgba(0,0,0,0.4)] sm:p-4 ${pastel.card}`}
    >
      <div className="min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h4 className="text-[14.5px] font-bold leading-snug text-slate-900 dark:text-white">
              {topic.title}
            </h4>
            {topic.hasLiveLab && (
              <p className="mt-0.5 inline-flex items-center gap-1 text-[11.5px] font-semibold text-emerald-700 dark:text-emerald-300">
                <FlaskConical className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>লাইভ ল্যাব</span>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onToggleBookmark(topic.id)}
            aria-label={isBookmarked ? 'সংরক্ষণ সরান' : 'সংরক্ষণ করুন'}
            aria-pressed={isBookmarked}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-white/70 hover:text-amber-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-slate-300 dark:hover:bg-white/10"
          >
            <Star
              className={`h-4 w-4 ${
                isBookmarked ? 'fill-amber-500 text-amber-500' : ''
              }`}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Centered KaTeX Equation at Top */}
        <div className="mt-2.5 w-full max-w-full rounded-xl border border-white/85 bg-white/80 px-2.5 py-2.5 text-center shadow-xs backdrop-blur-sm dark:border-white/10 dark:bg-slate-900/70">
          <FormulaRenderer
            latex={topic.formulaLatex}
            html={topic.formulaHtml}
            inline
            display
            className="justify-center text-[13px] font-semibold text-slate-900 dark:text-white sm:text-sm"
          />
        </div>

        {/* Clear, Readable Variable Definitions Right Below */}
        {Array.isArray(topic.variables) && topic.variables.length > 0 && (
          <ul className="mt-2.5 space-y-1 rounded-xl border border-white/70 bg-white/55 px-2.5 py-2 dark:border-white/10 dark:bg-slate-900/45">
            {topic.variables.map((v) => (
              <li
                key={v.symbol}
                className="flex flex-wrap items-baseline gap-x-1.5 text-xs leading-snug text-slate-800 dark:text-slate-100"
              >
                <span className="font-mono font-bold text-sky-800 dark:text-sky-300">
                  {v.symbol}
                </span>
                <span className="font-medium">= {v.name}</span>
                {v.unit ? (
                  <span className="text-[11px] text-slate-700 dark:text-slate-200">
                    ({v.unit})
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        )}

        <p className="mt-2 text-xs font-normal leading-relaxed text-slate-700 dark:text-slate-200 sm:text-[13px]">
          {topic.shortDesc}
        </p>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-900/10 pt-2.5 dark:border-white/10">
        <button
          type="button"
          onClick={handleCopy}
          aria-label={`${topic.title} সূত্র কপি করুন`}
          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-white/70 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span className="whitespace-nowrap text-emerald-700 dark:text-emerald-300">কপি হয়েছে</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="whitespace-nowrap">কপি</span>
            </>
          )}
        </button>

        <div className="flex flex-wrap items-center gap-1.5">
          {onOpenSolver && (
            <button
              type="button"
              onClick={() => onOpenSolver(topic.id)}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-sky-200/80 bg-sky-50/85 px-2.5 text-xs font-bold text-sky-900 transition-colors hover:bg-sky-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-sky-400/30 dark:bg-sky-500/20 dark:text-sky-100 dark:hover:bg-sky-500/30"
            >
              <Wand2 className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-300" aria-hidden="true" />
              <span className="whitespace-nowrap">চলক সলভার</span>
            </button>
          )}

          {onOpenSolved && (
            <button
              type="button"
              onClick={() => onOpenSolved(topic.id)}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-indigo-200/80 bg-indigo-50/85 px-2.5 text-xs font-bold text-indigo-900 transition-colors hover:bg-indigo-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-indigo-400/30 dark:bg-indigo-500/20 dark:text-indigo-100 dark:hover:bg-indigo-500/30"
            >
              <BookOpenCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap">বোর্ড অঙ্ক ও উদাহরণ</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onOpenTopic(topic.id)}
            className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-bold transition-colors hover:bg-white/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:hover:bg-white/10 ${
              meta?.accentText ?? 'text-sky-800 dark:text-sky-300'
            }`}
          >
            <span className="whitespace-nowrap">ল্যাব</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}

export function FormulaSheetModal({
  isOpen,
  onClose,
  onSelectTopic,
  onOpenSolvedExamples,
  onOpenReverseSolver,
}) {
  const { isBookmarked, toggleBookmark, bookmarkedTopics } = useProgress();
  const [selectedFilter, setSelectedFilter] = useState('all');
  const [query, setQuery] = useState('');
  const scrollContainerRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [selectedFilter]);

  const filterCounts = useMemo(() => {
    const counts = { all: 0, bookmarked: 0 };
    for (const paper of syllabusData) {
      let paperTotal = 0;
      for (const chapter of paper.chapters) {
        paperTotal += chapter.topics.length;
        for (const topic of chapter.topics) {
          if (bookmarkedTopics.includes(topic.id)) {
            counts.bookmarked += 1;
          }
        }
      }
      counts[paper.id] = paperTotal;
      counts.all += paperTotal;
    }
    return counts;
  }, [bookmarkedTopics]);

  const groupedPapers = useMemo(() => {
    const normalized = query.trim().toLowerCase();

    return syllabusData
      .filter((paper) => {
        if (selectedFilter === 'all' || selectedFilter === 'bookmarked') return true;
        return paper.id === selectedFilter;
      })
      .map((paper) => {
        const filteredChapters = paper.chapters
          .map((chapter) => {
            const chapterTitleMatch =
              normalized && chapter.title.toLowerCase().includes(normalized);
            const topics = chapter.topics.filter((topic) => {
              if (selectedFilter === 'bookmarked' && !isBookmarked(topic.id)) {
                return false;
              }
              if (!normalized) return true;
              if (chapterTitleMatch) return true;
              const plainFormula = stripTags(topic.formulaHtml).toLowerCase();
              return (
                topic.title.toLowerCase().includes(normalized) ||
                topic.shortDesc.toLowerCase().includes(normalized) ||
                plainFormula.includes(normalized) ||
                paper.title.toLowerCase().includes(normalized) ||
                topic.variables.some(
                  (v) =>
                    v.name.toLowerCase().includes(normalized) ||
                    v.symbol.toLowerCase().includes(normalized)
                )
              );
            });
            return { ...chapter, topics };
          })
          .filter((chapter) => chapter.topics.length > 0);

        return {
          ...paper,
          chapters: filteredChapters,
          visibleCount: filteredChapters.reduce((sum, ch) => sum + ch.topics.length, 0),
        };
      })
      .filter((paper) => paper.visibleCount > 0);
  }, [selectedFilter, query, isBookmarked]);

  const totalVisible = groupedPapers.reduce((sum, p) => sum + p.visibleCount, 0);

  if (!isOpen) return null;

  const handleOpenTopic = (topicId) => {
    onClose();
    onSelectTopic(topicId);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="formula-sheet-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="glass-modal flex h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-t-3xl sm:h-[90vh] sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200/70 bg-white/50 px-3.5 py-3.5 dark:border-white/12 dark:bg-slate-900/40 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-violet-200/80 bg-violet-50/85 p-1 dark:border-violet-400/25 dark:bg-violet-950/50">
              <SubjectToolIcon id="formula-sheet" className="h-8 w-8" />
            </span>
            <div className="min-w-0">
              <h2
                id="formula-sheet-title"
                className="font-display text-lg font-bold leading-snug tracking-tight text-slate-900 dark:text-white sm:text-xl"
              >
                সূত্র ভান্ডার
              </h2>
              <p className="text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                মোট {toBengaliNumber(filterCounts.all)}টি সূত্রের মধ্যে{' '}
                {toBengaliNumber(totalVisible)}টি দেখানো হচ্ছে
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="সূত্র ভান্ডার বন্ধ করুন"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-slate-700 transition-colors hover:bg-slate-200/60 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="space-y-2.5 border-b border-slate-200/70 bg-white/40 px-3.5 py-3 dark:border-white/12 dark:bg-slate-900/30 sm:px-6">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-600 dark:text-slate-300"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="সূত্র, পাঠ বা রাশির নাম লিখে খুঁজুন..."
              aria-label="সূত্র খুঁজুন"
              className="h-11 w-full rounded-xl border border-white/80 bg-white/80 pl-10 pr-10 text-sm font-medium text-slate-900 placeholder:text-slate-600 backdrop-blur-md focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/25 dark:border-white/15 dark:bg-slate-800/75 dark:text-white dark:placeholder:text-slate-300 dark:focus:border-sky-400"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="খোঁজা মুছুন"
                className="absolute right-1.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-200/80 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div
            role="tablist"
            aria-label="পত্র অনুযায়ী ফিল্টার"
            className="flex flex-wrap gap-1.5"
          >
            {FILTER_OPTIONS.map((option) => {
              const active = selectedFilter === option.id;
              const count = filterCounts[option.id] ?? 0;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedFilter(option.id)}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                    active
                      ? 'border border-sky-600 bg-gradient-to-r from-sky-600 to-indigo-600 text-white shadow-xs dark:border-sky-400 dark:from-sky-500 dark:to-indigo-500'
                      : 'glass-pill hover:bg-white dark:hover:bg-slate-800'
                  }`}
                >
                  <span>{option.label}</span>
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      active ? 'text-sky-100' : 'text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {toBengaliNumber(count)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Formula Content List */}
        <div
          ref={scrollContainerRef}
          className="glass-scroll min-h-0 flex-1 overflow-y-auto px-3.5 py-4 sm:px-6 sm:py-5"
        >
          {groupedPapers.length === 0 ? (
            <div className="glass-card flex flex-col items-center justify-center rounded-2xl border-dashed px-4 py-14 text-center">
              <Search className="h-7 w-7 text-slate-600 dark:text-slate-300" aria-hidden="true" />
              <p className="mt-3 text-base font-bold text-slate-900 dark:text-white">
                {selectedFilter === 'bookmarked' && !query
                  ? 'এখনো কোনো সূত্র বুকমার্ক করা হয়নি'
                  : 'কোনো সূত্র পাওয়া যায়নি'}
              </p>
              <p className="mt-1 max-w-sm text-sm font-normal text-slate-700 dark:text-slate-200">
                {selectedFilter === 'bookmarked' && !query
                  ? 'যেকোনো সূত্রের পাশে তারকা আইকনে চাপ দিয়ে পরীক্ষার জন্য দ্রুত সংরক্ষণ করুন।'
                  : 'অন্য কোনো শব্দ বা পত্র নির্বাচন করে আবার চেষ্টা করুন।'}
              </p>
              {(selectedFilter !== 'all' || query) && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFilter('all');
                    setQuery('');
                  }}
                  className="mt-4 inline-flex min-h-[40px] items-center rounded-xl bg-sky-600 px-4 text-xs font-bold text-white transition-colors hover:bg-sky-500"
                >
                  সব সূত্র দেখুন
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-7">
              {groupedPapers.map((paper) => {
                const meta = subjectMetaMap.get(paper.id);
                return (
                  <section key={paper.id} className="space-y-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-300/60 pb-2 dark:border-white/15">
                      <h3
                        className={`font-display text-lg font-bold tracking-tight sm:text-xl ${
                          meta?.accentText ?? 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {paper.title}
                      </h3>
                      <span className="text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                        {toBengaliNumber(paper.chapters.length)}টি অধ্যায় ·{' '}
                        {toBengaliNumber(paper.visibleCount)}টি সূত্র
                      </span>
                    </div>

                    <div className="space-y-5">
                      {paper.chapters.map((chapter, chIdx) => (
                        <div key={chapter.id} className="space-y-2.5">
                          <h4 className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-900 dark:text-white sm:text-[15px]">
                            <ChapterIcon chapterId={chapter.id} className="h-5 w-5 shrink-0" />
                            <span className="font-mono text-xs font-bold tabular-nums text-slate-700 dark:text-slate-200">
                              অধ্যায় {toBengaliNumber(chapter.chapterNumber)} ·
                            </span>
                            <span className="whitespace-normal leading-snug">{chapter.title}</span>
                          </h4>

                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {chapter.topics.map((topic, tIdx) => (
                              <FormulaCard
                                key={topic.id}
                                topic={topic}
                                paperId={paper.id}
                                pastelIndex={chIdx + tIdx}
                                isBookmarked={isBookmarked(topic.id)}
                                onToggleBookmark={toggleBookmark}
                                onOpenTopic={handleOpenTopic}
                                onOpenSolved={onOpenSolvedExamples}
                                onOpenSolver={onOpenReverseSolver}
                              />
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
