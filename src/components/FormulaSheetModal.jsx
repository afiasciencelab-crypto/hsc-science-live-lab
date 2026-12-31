import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpenText,
  Check,
  Copy,
  FlaskConical,
  Search,
  Star,
  X,
} from 'lucide-react';
import { useProgress } from '../context/ProgressContext';
import { SUBJECTS, toBengaliNumber } from '../data/subjects';
import { syllabusData } from '../data/syllabusData';
import { FormulaRenderer } from './FormulaRenderer';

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

function FormulaCard({ topic, paperId, onOpenTopic, isBookmarked, onToggleBookmark }) {
  const [copied, setCopied] = useState(false);
  const meta = subjectMetaMap.get(paperId);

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
    <article className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700">
      <div className="min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h4 className="text-[14.5px] font-bold leading-snug text-slate-900 dark:text-slate-50">
              {topic.title}
            </h4>
            {topic.hasLiveLab && (
              <p className="mt-0.5 inline-flex items-center gap-1 text-[11.5px] font-medium text-emerald-700 dark:text-emerald-400">
                <FlaskConical className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>লাইভ সিমুলেশন</span>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onToggleBookmark(topic.id)}
            aria-label={isBookmarked ? 'বুকমার্ক সরান' : 'বুকমার্ক করুন'}
            aria-pressed={isBookmarked}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-amber-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:hover:bg-slate-800"
          >
            <Star
              className={`h-4 w-4 ${
                isBookmarked ? 'fill-amber-500 text-amber-500' : ''
              }`}
              aria-hidden="true"
            />
          </button>
        </div>

        <div className="formula-scroll-area mt-3 w-full max-w-full overflow-x-auto rounded-lg bg-slate-50 px-3 py-2.5 text-center dark:bg-slate-950/70">
          <FormulaRenderer
            latex={topic.formulaLatex}
            html={topic.formulaHtml}
            inline
            display
            className="mx-auto flex min-w-fit flex-col items-center justify-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-50 sm:text-[15px]"
          />
        </div>

        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          {topic.shortDesc}
        </p>
      </div>

      <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
        <button
          type="button"
          onClick={handleCopy}
          aria-label={`${topic.title} সূত্র কপি করুন`}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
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

        <button
          type="button"
          onClick={() => onOpenTopic(topic.id)}
          className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg px-3 text-xs font-semibold transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:hover:bg-slate-800 ${
            meta?.accentText ?? 'text-sky-700 dark:text-sky-300'
          }`}
        >
          <span className="whitespace-nowrap">ল্যাবে খুলুন</span>
          <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}

export function FormulaSheetModal({ isOpen, onClose, onSelectTopic }) {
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
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="formula-sheet-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-slate-50 shadow-2xl dark:border-slate-800 dark:bg-slate-950 sm:h-[90vh] sm:rounded-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300">
              <BookOpenText className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="formula-sheet-title"
                className="font-display truncate text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50 sm:text-xl"
              >
                সূত্র ভান্ডার (Formula Sheet)
              </h2>
              <p className="text-xs text-slate-600 tabular-nums dark:text-slate-400">
                মোট {toBengaliNumber(filterCounts.all)}টি সূত্র · দেখানো হচ্ছে{' '}
                {toBengaliNumber(totalVisible)}টি
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="সূত্র ভান্ডার বন্ধ করুন"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="space-y-3 border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900 sm:px-6">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="সূত্র, টপিক বা চলকের নাম লিখে খুঁজুন..."
              aria-label="সূত্র খুঁজুন"
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-500 focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-sky-400"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="সার্চ মুছে ফেলুন"
                className="absolute right-1.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div
            role="tablist"
            aria-label="পত্র অনুযায়ী ফিল্টার"
            className="flex gap-1.5 overflow-x-auto pb-0.5"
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
                  className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                    active
                      ? 'border-sky-600 bg-sky-600 text-white dark:border-sky-500 dark:bg-sky-500'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  <span>{option.label}</span>
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      active ? 'text-sky-100' : 'text-slate-500 dark:text-slate-400'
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
          className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6"
        >
          {groupedPapers.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-14 text-center dark:border-slate-700 dark:bg-slate-900">
              <Search className="h-7 w-7 text-slate-400" aria-hidden="true" />
              <p className="mt-3 text-base font-bold text-slate-900 dark:text-slate-100">
                {selectedFilter === 'bookmarked' && !query
                  ? 'এখনো কোনো সূত্র বুকমার্ক করা হয়নি'
                  : 'কোনো সূত্র পাওয়া যায়নি'}
              </p>
              <p className="mt-1 max-w-sm text-sm text-slate-600 dark:text-slate-400">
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
                  className="mt-4 inline-flex min-h-[40px] items-center rounded-xl bg-sky-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-sky-500"
                >
                  সব সূত্র দেখুন
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-8">
              {groupedPapers.map((paper) => {
                const meta = subjectMetaMap.get(paper.id);
                return (
                  <section key={paper.id} className="space-y-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-2.5 dark:border-slate-800">
                      <h3
                        className={`font-display text-lg font-bold tracking-tight sm:text-xl ${
                          meta?.accentText ?? 'text-slate-900 dark:text-slate-50'
                        }`}
                      >
                        {paper.title}
                      </h3>
                      <span className="text-xs font-medium tabular-nums text-slate-500 dark:text-slate-400">
                        {toBengaliNumber(paper.chapters.length)}টি অধ্যায় ·{' '}
                        {toBengaliNumber(paper.visibleCount)}টি সূত্র
                      </span>
                    </div>

                    <div className="space-y-6">
                      {paper.chapters.map((chapter) => (
                        <div key={chapter.id} className="space-y-3">
                          <h4 className="flex items-baseline gap-2 text-sm font-bold text-slate-800 dark:text-slate-200 sm:text-[15px]">
                            <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                              অধ্যায় {toBengaliNumber(chapter.chapterNumber)} ·
                            </span>
                            <span>{chapter.title}</span>
                          </h4>

                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {chapter.topics.map((topic) => (
                              <FormulaCard
                                key={topic.id}
                                topic={topic}
                                paperId={paper.id}
                                isBookmarked={isBookmarked(topic.id)}
                                onToggleBookmark={toggleBookmark}
                                onOpenTopic={handleOpenTopic}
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
