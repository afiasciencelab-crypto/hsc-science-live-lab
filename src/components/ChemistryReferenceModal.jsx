import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Atom,
  Search,
  Table2,
  X,
} from 'lucide-react';
import {
  ELEMENT_CATEGORIES,
  PERIODIC_ELEMENTS,
  PERIODIC_TRENDS,
} from '../data/periodicElements';
import { toBengaliNumber } from '../data/subjects';

const CATEGORY_FILTER_OPTIONS = [
  { id: 'all', label: 'সব ১১৮টি' },
  { id: 'alkali', label: 'ক্ষার ধাতু' },
  { id: 'alkaline-earth', label: 'মৃৎক্ষার ধাতু' },
  { id: 'transition', label: 'অবস্থান্তর ধাতু' },
  { id: 'nonmetal', label: 'অধাতু' },
  { id: 'metalloid', label: 'অপধাতু' },
  { id: 'halogen', label: 'হ্যালোজেন' },
  { id: 'noble-gas', label: 'নিষ্ক্রিয় গ্যাস' },
  { id: 'lanthanide', label: 'ল্যান্থানাইড' },
  { id: 'actinide', label: 'অ্যাক্টিনাইড' },
];

const CATEGORY_BADGE_CLASSES = {
  nonmetal: 'bg-sky-100 text-sky-900 dark:bg-sky-500/20 dark:text-sky-200',
  'noble-gas': 'bg-violet-100 text-violet-900 dark:bg-violet-500/20 dark:text-violet-200',
  alkali: 'bg-rose-100 text-rose-900 dark:bg-rose-500/20 dark:text-rose-200',
  'alkaline-earth': 'bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200',
  metalloid: 'bg-teal-100 text-teal-900 dark:bg-teal-500/20 dark:text-teal-200',
  halogen: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200',
  transition: 'bg-indigo-100 text-indigo-900 dark:bg-indigo-500/20 dark:text-indigo-200',
  'post-transition': 'bg-slate-200 text-slate-900 dark:bg-slate-700/60 dark:text-slate-100',
  lanthanide: 'bg-fuchsia-100 text-fuchsia-900 dark:bg-fuchsia-500/20 dark:text-fuchsia-200',
  actinide: 'bg-orange-100 text-orange-900 dark:bg-orange-500/20 dark:text-orange-200',
};

function TrendIndicator({ label, direction }) {
  const isUp = direction === 'up';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold whitespace-nowrap ${
        isUp
          ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200'
          : 'bg-rose-100 text-rose-900 dark:bg-rose-500/20 dark:text-rose-200'
      }`}
    >
      {isUp ? (
        <ArrowUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <ArrowDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      )}
      <span>{label}</span>
    </span>
  );
}

export function ChemistryReferenceModal({
  isOpen,
  initialTab = 'elements',
  onClose,
}) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab || 'elements');
    }
  }, [isOpen, initialTab]);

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

  const filteredElements = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PERIODIC_ELEMENTS.filter((el) => {
      if (categoryFilter !== 'all' && el.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      const bnZ = toBengaliNumber(el.z);
      return (
        String(el.z) === q ||
        bnZ === q ||
        el.symbol.toLowerCase().includes(q) ||
        el.bnName.toLowerCase().includes(q) ||
        el.enName.toLowerCase().includes(q)
      );
    });
  }, [query, categoryFilter]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="chem-ref-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white text-slate-900 shadow-2xl dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 sm:h-[90vh] sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-emerald-50/70 px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900/90 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-white text-emerald-700 shadow-xs dark:border-emerald-500/30 dark:bg-emerald-950/60 dark:text-emerald-300">
              {activeTab === 'elements' ? (
                <Atom className="h-6 w-6" aria-hidden="true" />
              ) : (
                <Table2 className="h-6 w-6" aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0">
              <h2
                id="chem-ref-modal-title"
                className="font-display text-lg font-bold leading-snug tracking-tight text-slate-900 dark:text-white sm:text-xl"
              >
                {activeTab === 'elements'
                  ? '১১৮টি মৌলের নাম, প্রতীক ও পারমাণবিক ভর'
                  : 'মৌলের পর্যায়বৃত্ত ধর্মের সারণি'}
              </h2>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                রসায়ন ১ম পত্র · অধ্যায় ৩ (মৌলের পর্যায়বৃত্ত ধর্ম ও রাসায়নিক বন্ধন)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="রসায়ন রেফারেন্স বন্ধ করুন"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-slate-700 transition-colors hover:bg-slate-200/70 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Tab Switcher + Elements Search Bar */}
        <div className="space-y-3 border-b border-slate-200 bg-slate-50/75 px-4 py-3 dark:border-slate-800 dark:bg-slate-900/60 sm:px-6">
          <div
            role="tablist"
            aria-label="রসায়ন রেফারেন্স ট্যাব"
            className="grid grid-cols-2 gap-2"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'elements'}
              onClick={() => setActiveTab('elements')}
              className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 sm:text-sm ${
                activeTab === 'elements'
                  ? 'bg-emerald-600 text-white shadow-xs dark:bg-emerald-500'
                  : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Atom className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>১১৮টি মৌলের তালিকা</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'trends'}
              onClick={() => setActiveTab('trends')}
              className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 sm:text-sm ${
                activeTab === 'trends'
                  ? 'bg-emerald-600 text-white shadow-xs dark:bg-emerald-500'
                  : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Table2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>পর্যায়বৃত্ত ধর্মের সারণি</span>
            </button>
          </div>

          {activeTab === 'elements' && (
            <div className="space-y-2.5">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="মৌলের নাম (সোডিয়াম), প্রতীক (Na) বা সংখ্যা (11) লিখুন..."
                    aria-label="মৌল খুঁজুন"
                    className="h-10 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-9 text-sm font-medium text-slate-900 placeholder:text-slate-500 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-400"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      aria-label="খোঁজা মুছুন"
                      className="absolute right-1.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>

                <p className="shrink-0 text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300">
                  দেখানো হচ্ছে {toBengaliNumber(filteredElements.length)} /{' '}
                  {toBengaliNumber(PERIODIC_ELEMENTS.length)}টি মৌল
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {CATEGORY_FILTER_OPTIONS.map((opt) => {
                  const active = categoryFilter === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCategoryFilter(opt.id)}
                      className={`inline-flex min-h-[32px] items-center rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                        active
                          ? 'bg-emerald-600 text-white dark:bg-emerald-500'
                          : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Modal Body */}
        <div className="glass-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {activeTab === 'elements' ? (
            filteredElements.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-12 text-center dark:border-slate-700 dark:bg-slate-900/50">
                <Search className="h-7 w-7 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                <p className="mt-3 text-base font-bold text-slate-900 dark:text-white">
                  কোনো মৌল পাওয়া যায়নি
                </p>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  মৌলের প্রতীক (যেমন Fe, Na, C), বাংলা নাম বা পারমাণবিক সংখ্যা দিয়ে খুঁজে দেখুন।
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setCategoryFilter('all');
                  }}
                  className="mt-4 inline-flex min-h-[38px] items-center rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white hover:bg-emerald-500"
                >
                  সব ১১৮টি মৌল দেখুন
                </button>
              </div>
            ) : (
              <>
                {/* Desktop / Tablet Clean Textbook Table */}
                <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 sm:block">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-100/90 text-xs font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800/95 dark:text-slate-100">
                        <th className="px-3.5 py-3 tabular-nums">সংখ্যা (Z)</th>
                        <th className="px-3.5 py-3">প্রতীক</th>
                        <th className="px-3.5 py-3">মৌলের নাম (বাংলা ও ইংরেজি)</th>
                        <th className="px-3.5 py-3 tabular-nums">পারমাণবিক ভর</th>
                        <th className="px-3.5 py-3 tabular-nums">পর্যায় · গ্রুপ</th>
                        <th className="px-3.5 py-3">শ্রেণি</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
                      {filteredElements.map((el) => (
                        <tr
                          key={el.z}
                          className="transition-colors hover:bg-emerald-50/50 dark:hover:bg-slate-800/60"
                        >
                          <td className="px-3.5 py-2.5 font-mono text-xs font-bold tabular-nums text-slate-700 dark:text-slate-200">
                            {toBengaliNumber(el.z)} ({el.z})
                          </td>
                          <td className="px-3.5 py-2.5">
                            <span className="inline-flex min-w-[38px] items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-sm font-bold text-emerald-800 dark:border-emerald-500/35 dark:bg-slate-800 dark:text-emerald-300">
                              {el.symbol}
                            </span>
                          </td>
                          <td className="px-3.5 py-2.5">
                            <div className="font-bold text-slate-900 dark:text-white">
                              {el.bnName}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              {el.enName}
                            </div>
                          </td>
                          <td className="px-3.5 py-2.5 font-mono text-xs font-bold tabular-nums text-slate-900 dark:text-slate-100">
                            {el.mass}
                          </td>
                          <td className="px-3.5 py-2.5 text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                            পর্যায় {toBengaliNumber(el.period)} · গ্রুপ {toBengaliNumber(el.group)}
                          </td>
                          <td className="px-3.5 py-2.5">
                            <span
                              className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-bold whitespace-nowrap ${
                                CATEGORY_BADGE_CLASSES[el.category] ?? ''
                              }`}
                            >
                              {ELEMENT_CATEGORIES[el.category]}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Compact Cards (Zero Horizontal Overflow) */}
                <div className="grid grid-cols-1 gap-2.5 sm:hidden">
                  {filteredElements.map((el) => (
                    <div
                      key={el.z}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-xs dark:border-slate-700/80 dark:bg-slate-800/75"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50/80 dark:border-emerald-500/30 dark:bg-emerald-950/50">
                          <span className="font-mono text-[10px] font-bold leading-none tabular-nums text-slate-600 dark:text-slate-300">
                            {el.z}
                          </span>
                          <span className="font-mono text-base font-bold leading-tight text-emerald-800 dark:text-emerald-300">
                            {el.symbol}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                            {el.bnName}
                          </p>
                          <p className="text-xs text-slate-600 dark:text-slate-300">
                            {el.enName} · {ELEMENT_CATEGORIES[el.category]}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="font-mono text-xs font-bold tabular-nums text-slate-900 dark:text-white">
                          ভর: {el.mass}
                        </p>
                        <p className="mt-0.5 text-[11px] font-medium tabular-nums text-slate-600 dark:text-slate-300">
                          প-{toBengaliNumber(el.period)} · গ্রু-{toBengaliNumber(el.group)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )
          ) : (
            <div className="space-y-4">
              {/* Visual Orientation Guide Banner */}
              <div className="grid grid-cols-1 gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/75 p-3.5 dark:border-emerald-500/30 dark:bg-emerald-950/35 sm:grid-cols-2 sm:p-4">
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-emerald-700 shadow-xs dark:bg-slate-900 dark:text-emerald-300">
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-slate-900 dark:text-white sm:text-sm">
                      একই পর্যায়ে বাম থেকে ডানে গেলে
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                      নতুন শক্তিস্তর বাড়ে না, কিন্তু প্রোটন সংখ্যা বাড়ে — তাই ইলেকট্রনের প্রতি আকর্ষণ বেড়ে পরমাণু সংকুচিত হয়।
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-sky-700 shadow-xs dark:bg-slate-900 dark:text-sky-300">
                    <ArrowDown className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-slate-900 dark:text-white sm:text-sm">
                      একই গ্রুপে ওপর থেকে নিচে নামলে
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                      প্রতি ধাপে একটি করে নতুন শক্তিস্তর যোগ হয় — ফলে আকার বাড়ে এবং নিউক্লিয়াস থেকে যোজ্যতা ইলেকট্রন দূরে সরে যায়।
                    </p>
                  </div>
                </div>
              </div>

              {/* Desktop Comparison Table */}
              <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 md:block">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-100 text-xs font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-800/95 dark:text-slate-100">
                      <th className="w-[18%] px-4 py-3">পর্যায়বৃত্ত ধর্ম</th>
                      <th className="w-[16%] px-4 py-3">বাম → ডানে (পর্যায়ে)</th>
                      <th className="w-[16%] px-4 py-3">ওপর → নিচে (গ্রুপে)</th>
                      <th className="w-[26%] px-4 py-3">মূল কারণ</th>
                      <th className="w-[24%] px-4 py-3">বোর্ড পরীক্ষার ব্যতিক্রম</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {PERIODIC_TRENDS.map((row) => (
                      <tr
                        key={row.id}
                        className="align-top transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/50"
                      >
                        <td className="px-4 py-3.5 font-bold text-slate-900 dark:text-white">
                          {row.property}
                        </td>
                        <td className="px-4 py-3.5">
                          <TrendIndicator
                            label={row.acrossPeriod}
                            direction={row.acrossDirection}
                          />
                        </td>
                        <td className="px-4 py-3.5">
                          <TrendIndicator
                            label={row.downGroup}
                            direction={row.downDirection}
                          />
                        </td>
                        <td className="px-4 py-3.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                          {row.reason}
                        </td>
                        <td className="px-4 py-3.5 text-xs leading-relaxed font-medium text-amber-900 dark:text-amber-200">
                          {row.exception}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile / Small Screen Structured Cards */}
              <div className="space-y-3 md:hidden">
                {PERIODIC_TRENDS.map((row) => (
                  <article
                    key={row.id}
                    className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                  >
                    <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">
                      {row.property}
                    </h3>

                    <div className="mt-2.5 grid grid-cols-2 gap-2">
                      <div className="rounded-xl border border-slate-200/80 bg-slate-50/75 p-2.5 dark:border-slate-800 dark:bg-slate-950/60">
                        <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          বাম → ডানে (পর্যায়ে)
                        </p>
                        <div className="mt-1">
                          <TrendIndicator
                            label={row.acrossPeriod}
                            direction={row.acrossDirection}
                          />
                        </div>
                      </div>

                      <div className="rounded-xl border border-slate-200/80 bg-slate-50/75 p-2.5 dark:border-slate-800 dark:bg-slate-950/60">
                        <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          ওপর → নিচে (গ্রুপে)
                        </p>
                        <div className="mt-1">
                          <TrendIndicator
                            label={row.downGroup}
                            direction={row.downDirection}
                          />
                        </div>
                      </div>
                    </div>

                    <p className="mt-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                      <span className="font-bold text-slate-900 dark:text-white">কারণ: </span>
                      {row.reason}
                    </p>
                    <p className="mt-2 rounded-xl border border-amber-200/80 bg-amber-50/80 px-2.5 py-2 text-xs leading-relaxed text-amber-950 dark:border-amber-500/30 dark:bg-amber-950/35 dark:text-amber-100">
                      <span className="font-bold">ব্যতিক্রম: </span>
                      {row.exception}
                    </p>
                  </article>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
