import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronRight,
  Cloud,
  Menu,
  Moon,
  Search,
  SearchX,
  Sun,
  UserCheck,
  X,
} from 'lucide-react';
import { useProgress } from '../context/ProgressContext';
import { toBengaliNumber } from '../data/subjects';
import { searchTopics, type TopicWithContext } from '../data/syllabusData';
import { FormulaText } from './FormulaText';

interface HeaderProps {
  activeTopic?: TopicWithContext | null;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onClearSearch: () => void;
  onSelectTopic: (topicId: string, source?: 'search' | 'subject' | 'direct') => void;
  onOpenAuthModal: () => void;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  onOpenMobileMenu: () => void;
  onToggleDesktopSidebar: () => void;
  isDesktopSidebarOpen: boolean;
  onGoHome: () => void;
}

interface SearchResultsDropdownProps {
  query: string;
  results: TopicWithContext[];
  onPick: (topicId: string) => void;
}

function SearchResultsDropdown({ query, results, onPick }: SearchResultsDropdownProps) {
  const visibleResults = results.slice(0, 12);

  return (
    <div
      role="listbox"
      aria-label="সার্চ ফলাফল"
      className="glass-modal absolute left-0 right-0 top-[calc(100%+6px)] z-50 max-h-[65vh] overflow-y-auto rounded-2xl"
    >
      {results.length === 0 ? (
        <div className="flex flex-col items-center px-4 py-8 text-center">
          <SearchX className="h-6 w-6 text-slate-600 dark:text-slate-300" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">
            “{query}” এর জন্য কোনো টপিক পাওয়া যায়নি
          </p>
          <p className="mt-1 text-xs text-slate-700 dark:text-slate-200">
            ওহম, বোর, প্রাস, pH বা তরঙ্গ লিখে চেষ্টা করুন
          </p>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between border-b border-slate-200/70 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:border-white/10 dark:text-slate-200">
            <span>পাওয়া গেছে: {toBengaliNumber(results.length)}টি পাঠ</span>
            {results.length > visibleResults.length && (
              <span>প্রথম {toBengaliNumber(visibleResults.length)}টি দেখানো হচ্ছে</span>
            )}
          </div>
          <ul className="divide-y divide-slate-200/60 dark:divide-white/10">
            {visibleResults.map((topic) => (
              <li key={topic.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={false}
                  onClick={() => onPick(topic.id)}
                  className="flex min-h-[56px] w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-sky-500/10 focus-visible:bg-sky-500/10 focus-visible:outline-none dark:hover:bg-white/10 dark:focus-visible:bg-white/10"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-[11.5px] font-medium leading-snug text-slate-700 dark:text-slate-200">
                      {topic.paperTitle} › {topic.chapterTitle}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2">
                      <span className="text-[14.5px] font-bold leading-snug text-slate-900 dark:text-white">
                        {topic.title}
                      </span>
                      {topic.hasLiveLab && (
                        <span className="shrink-0 rounded-md bg-emerald-600/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-500/25 dark:text-emerald-200">
                          লাইভ ল্যাব
                        </span>
                      )}
                    </div>
                    <div className="formula-katex-responsive mt-1 max-w-full text-xs font-medium text-sky-800 dark:text-sky-200">
                      <FormulaText latex={topic.formulaLatex} html={topic.formulaHtml} />
                    </div>
                  </div>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-slate-600 dark:text-slate-300"
                    aria-hidden="true"
                  />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

export function Header({
  activeTopic = null,
  searchQuery,
  onSearchChange,
  onClearSearch,
  onSelectTopic,
  onOpenAuthModal,
  isDarkMode,
  onToggleDarkMode,
  onOpenMobileMenu,
  onToggleDesktopSidebar,
  isDesktopSidebarOpen,
  onGoHome,
}: HeaderProps) {
  const { user } = useProgress();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const desktopSearchRef = useRef<HTMLDivElement>(null);
  const mobileSearchRef = useRef<HTMLDivElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);

  const trimmedQuery = searchQuery.trim();
  const results = useMemo(() => searchTopics(trimmedQuery), [trimmedQuery]);
  const showResults = isDropdownOpen && trimmedQuery.length > 0;
  const hasActiveTopic = Boolean(activeTopic);

  useEffect(() => {
    setIsMobileSearchOpen(false);
  }, [activeTopic?.id]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      const insideDesktop = desktopSearchRef.current?.contains(target);
      const insideMobile = mobileSearchRef.current?.contains(target);
      if (!insideDesktop && !insideMobile) {
        setIsDropdownOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsDropdownOpen(false);
        setIsMobileSearchOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const handleInputChange = (value: string) => {
    onSearchChange(value);
    setIsDropdownOpen(value.trim().length > 0);
  };

  const handlePickTopic = (topicId: string) => {
    onSelectTopic(topicId, 'search');
    onClearSearch();
    setIsDropdownOpen(false);
    setIsMobileSearchOpen(false);
  };

  const handleClear = () => {
    onClearSearch();
    setIsDropdownOpen(false);
  };

  const handleToggleMobileSearch = () => {
    setIsMobileSearchOpen((prev) => {
      const next = !prev;
      if (next) {
        window.setTimeout(() => mobileInputRef.current?.focus(), 40);
      } else {
        setIsDropdownOpen(false);
      }
      return next;
    });
  };

  return (
    <header className="sticky top-0 z-30 border-b border-white/65 bg-white/75 shadow-[0_4px_24px_rgba(15,23,42,0.05)] backdrop-blur-xl dark:border-white/12 dark:bg-slate-900/70 dark:shadow-[0_6px_28px_rgba(0,0,0,0.4)]">
      <div
        className={`mx-auto flex max-w-[1440px] items-center justify-between gap-2 px-2.5 sm:h-16 sm:gap-5 sm:px-5 lg:px-6 ${
          hasActiveTopic ? 'h-12' : 'h-16'
        }`}
      >
        {/* Left: Hamburger + App Title */}
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="মেনু খুলুন"
            className={`inline-flex shrink-0 items-center justify-center rounded-xl text-slate-800 transition-colors hover:bg-white/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 active:scale-95 dark:text-slate-100 dark:hover:bg-white/10 lg:hidden ${
              hasActiveTopic ? 'min-h-[38px] min-w-[38px]' : 'min-h-[42px] min-w-[42px]'
            }`}
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleDesktopSidebar}
            aria-label={isDesktopSidebarOpen ? 'সাইডবার লুকান' : 'সাইডবার দেখান'}
            aria-expanded={isDesktopSidebarOpen}
            className="hidden min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-slate-800 transition-colors hover:bg-white/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 active:scale-95 dark:text-slate-100 dark:hover:bg-white/10 lg:inline-flex"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              onGoHome();
              setIsDropdownOpen(false);
            }}
            className="flex min-w-0 shrink items-center gap-2.5 rounded-xl py-1 pr-1 text-left transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 sm:gap-3 sm:pr-2"
          >
            <span
              className={`flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200/80 bg-white p-0.5 shadow-sm transition-all ${
                hasActiveTopic ? 'h-9 w-9' : 'h-11 w-11 sm:h-12 sm:w-12'
              }`}
            >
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
                className="h-full w-full object-contain"
              />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="font-display truncate whitespace-nowrap text-[15.5px] font-bold leading-tight tracking-tight text-slate-900 dark:text-white sm:text-lg">
                আফিয়া সায়েন্স ল্যাব
              </span>
              {!hasActiveTopic && (
                <span className="truncate whitespace-nowrap text-[10.5px] font-medium leading-tight text-slate-600 dark:text-slate-300 sm:text-[11px] sm:font-semibold">
                  <span className="sm:hidden">পদার্থ ও রসায়ন লাইভ ল্যাব</span>
                  <span className="hidden sm:inline">
                    পদার্থবিজ্ঞান ও রসায়নের ইন্টার‍্যাক্টিভ লাইভ ল্যাব
                  </span>
                </span>
              )}
            </span>
          </button>
        </div>

        {/* Center: Instant live search bar on tablet & desktop */}
        <div className="hidden flex-1 justify-center md:flex">
          <div ref={desktopSearchRef} className="relative w-full max-w-md">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-600 dark:text-slate-300"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onFocus={() => trimmedQuery && setIsDropdownOpen(true)}
              onChange={(e) => handleInputChange(e.target.value)}
              placeholder="সূত্র, অধ্যায় বা পাঠের নাম খুঁজুন..."
              aria-label="সূত্র, অধ্যায় বা পাঠের নাম খুঁজুন"
              aria-expanded={showResults}
              className="h-11 w-full rounded-xl border border-white/80 bg-white/75 pl-10 pr-10 text-sm font-medium text-slate-900 placeholder:text-slate-600 shadow-xs backdrop-blur-md transition-colors focus:border-sky-500 focus:bg-white/95 focus:outline-none focus:ring-2 focus:ring-sky-500/25 dark:border-white/15 dark:bg-slate-800/70 dark:text-white dark:placeholder:text-slate-300 dark:focus:border-sky-400 dark:focus:bg-slate-900/90"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={handleClear}
                aria-label="খোঁজা মুছুন"
                className="absolute right-1.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-200/80 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            {showResults && (
              <SearchResultsDropdown
                query={trimmedQuery}
                results={results}
                onPick={handlePickTopic}
              />
            )}
          </div>
        </div>

        {/* Right: Mobile search icon (in topic view) + Cloud Sync / Auth + Dark/Light toggle */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {hasActiveTopic && (
            <button
              type="button"
              onClick={handleToggleMobileSearch}
              aria-label={isMobileSearchOpen ? 'সার্চ বন্ধ করুন' : 'পাঠ খুঁজুন'}
              aria-expanded={isMobileSearchOpen}
              className={`glass-pill inline-flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-xl transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 active:scale-95 dark:hover:bg-slate-800 md:hidden ${
                isMobileSearchOpen ? 'ring-2 ring-sky-500/60' : ''
              }`}
            >
              {isMobileSearchOpen ? (
                <X className="h-4.5 w-4.5" aria-hidden="true" />
              ) : (
                <Search className="h-4.5 w-4.5" aria-hidden="true" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenAuthModal}
            aria-label="পড়া সেভ ও লগইন"
            className={`glass-pill inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-2.5 text-xs font-semibold transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 active:scale-95 dark:hover:bg-slate-800 sm:min-h-[44px] sm:min-w-[44px] sm:px-3.5 ${
              hasActiveTopic ? 'min-h-[38px] min-w-[38px]' : 'min-h-[44px] min-w-[44px]'
            }`}
          >
            {user ? (
              <UserCheck
                className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
            ) : (
              <Cloud className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            )}
            <span className="hidden whitespace-nowrap sm:inline">
              {user ? 'সংরক্ষিত' : 'পড়া সেভ করুন'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={isDarkMode ? 'লাইট মোড চালু করুন' : 'ডার্ক মোড চালু করুন'}
            className={`glass-pill inline-flex shrink-0 items-center justify-center rounded-xl transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 active:scale-95 dark:text-amber-300 dark:hover:bg-slate-800 sm:min-h-[44px] sm:min-w-[44px] ${
              hasActiveTopic ? 'min-h-[38px] min-w-[38px]' : 'min-h-[44px] min-w-[44px]'
            }`}
          >
            {isDarkMode ? (
              <Sun className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Moon className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Compact mobile search bar: always shown on Dashboard, expandable on Topic view */}
      {(!hasActiveTopic || isMobileSearchOpen) && (
        <div className="border-t border-white/50 px-2.5 py-2 dark:border-white/10 md:hidden">
          <div ref={mobileSearchRef} className="relative w-full">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-600 dark:text-slate-300"
              aria-hidden="true"
            />
            <input
              ref={mobileInputRef}
              type="search"
              value={searchQuery}
              onFocus={() => trimmedQuery && setIsDropdownOpen(true)}
              onChange={(e) => handleInputChange(e.target.value)}
              placeholder="সূত্র, অধ্যায় বা পাঠের নাম খুঁজুন..."
              aria-label="সূত্র, অধ্যায় বা পাঠের নাম খুঁজুন"
              aria-expanded={showResults}
              className="h-10.5 w-full rounded-xl border border-white/80 bg-white/75 pl-10 pr-10 text-base font-medium text-slate-900 placeholder:text-slate-600 shadow-xs backdrop-blur-md transition-colors focus:border-sky-500 focus:bg-white/95 focus:outline-none focus:ring-2 focus:ring-sky-500/25 dark:border-white/15 dark:bg-slate-800/70 dark:text-white dark:placeholder:text-slate-300 dark:focus:border-sky-400 dark:focus:bg-slate-900/90"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={handleClear}
                aria-label="খোঁজা মুছুন"
                className="absolute right-1.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-200/80 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            {showResults && (
              <SearchResultsDropdown
                query={trimmedQuery}
                results={results}
                onPick={handlePickTopic}
              />
            )}
          </div>
        </div>
      )}
    </header>
  );
}
