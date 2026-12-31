import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Atom,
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
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onClearSearch: () => void;
  onSelectTopic: (topicId: string) => void;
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
      className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 max-h-[65vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900"
    >
      {results.length === 0 ? (
        <div className="flex flex-col items-center px-4 py-8 text-center">
          <SearchX className="h-6 w-6 text-slate-400 dark:text-slate-500" aria-hidden="true" />
          <p className="mt-2 text-sm font-medium text-slate-800 dark:text-slate-200">
            “{query}” এর জন্য কোনো টপিক পাওয়া যায়নি
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            ওহম, বোর, প্রাস, pH বা তরঙ্গ লিখে চেষ্টা করুন
          </p>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between border-b border-slate-100 px-3.5 py-2 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <span>ফলাফল পাওয়া গেছে: {toBengaliNumber(results.length)}টি</span>
            {results.length > visibleResults.length && (
              <span>শীর্ষ {toBengaliNumber(visibleResults.length)}টি দেখানো হচ্ছে</span>
            )}
          </div>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {visibleResults.map((topic) => (
              <li key={topic.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={false}
                  onClick={() => onPick(topic.id)}
                  className="flex min-h-[56px] w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-sky-50/70 focus-visible:bg-sky-50 focus-visible:outline-none dark:hover:bg-slate-800 dark:focus-visible:bg-slate-800"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11.5px] font-medium text-slate-500 dark:text-slate-400">
                      {topic.paperTitle} › {topic.chapterTitle}
                    </p>
                    <div className="mt-0.5 flex items-center gap-2">
                      <span className="truncate text-[14.5px] font-semibold text-slate-900 dark:text-slate-100">
                        {topic.title}
                      </span>
                      {topic.hasLiveLab && (
                        <span className="shrink-0 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300">
                          LIVE
                        </span>
                      )}
                    </div>
                    <div className="formula-scroll-area mt-1 max-w-full overflow-x-auto text-xs text-sky-700 dark:text-sky-300">
                      <FormulaText latex={topic.formulaLatex} html={topic.formulaHtml} />
                    </div>
                  </div>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500"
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
  const desktopSearchRef = useRef<HTMLDivElement>(null);
  const mobileSearchRef = useRef<HTMLDivElement>(null);

  const trimmedQuery = searchQuery.trim();
  const results = useMemo(() => searchTopics(trimmedQuery), [trimmedQuery]);
  const showResults = isDropdownOpen && trimmedQuery.length > 0;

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
    onSelectTopic(topicId);
    onClearSearch();
    setIsDropdownOpen(false);
  };

  const handleClear = () => {
    onClearSearch();
    setIsDropdownOpen(false);
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/90 backdrop-blur-md dark:border-slate-800/90 dark:bg-slate-900/90">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-2 px-3 sm:h-16 sm:gap-5 sm:px-5 lg:px-6">
        {/* Left: Hamburger + App Title */}
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="মেনু খুলুন"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 active:scale-95 dark:text-slate-200 dark:hover:bg-slate-800 lg:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleDesktopSidebar}
            aria-label={isDesktopSidebarOpen ? 'সাইডবার লুকান' : 'সাইডবার দেখান'}
            aria-expanded={isDesktopSidebarOpen}
            className="hidden min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 active:scale-95 dark:text-slate-200 dark:hover:bg-slate-800 lg:inline-flex"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              onGoHome();
              setIsDropdownOpen(false);
            }}
            className="flex min-w-0 shrink items-center gap-2 rounded-xl py-1.5 pr-1 text-left transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 sm:gap-2.5 sm:pr-2"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-600 text-white shadow-sm dark:bg-sky-500 sm:h-9 sm:w-9">
              <Atom className="h-4.5 w-4.5 sm:h-5 sm:w-5" strokeWidth={2} aria-hidden="true" />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="font-display truncate whitespace-nowrap text-[15px] font-bold leading-tight tracking-tight text-slate-900 dark:text-slate-50 sm:text-lg">
                HSC বিজ্ঞান লাইভ ল্যাব
              </span>
              <span className="hidden truncate whitespace-nowrap text-[10.5px] font-medium leading-tight tracking-wide text-slate-500 dark:text-slate-400 sm:block">
                Afia Science Lab
              </span>
            </span>
          </button>
        </div>

        {/* Center: Instant live search bar on tablet & desktop */}
        <div className="hidden flex-1 justify-center md:flex">
          <div ref={desktopSearchRef} className="relative w-full max-w-md">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onFocus={() => trimmedQuery && setIsDropdownOpen(true)}
              onChange={(e) => handleInputChange(e.target.value)}
              placeholder="যেকোনো সূত্র বা অধ্যায় খুঁজুন..."
              aria-label="যেকোনো সূত্র বা অধ্যায় খুঁজুন"
              aria-expanded={showResults}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-500 transition-colors focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-sky-400 dark:focus:bg-slate-900"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={handleClear}
                aria-label="সার্চ মুছে ফেলুন"
                className="absolute right-1.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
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

        {/* Right: Cloud Sync / Auth + Dark/Light toggle */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onOpenAuthModal}
            aria-label="লগইন / সিঙ্ক"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 sm:px-3.5"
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
              {user ? 'সিঙ্ক সচল' : 'লগইন / সিঙ্ক'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={isDarkMode ? 'লাইট মোড চালু করুন' : 'ডার্ক মোড চালু করুন'}
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300 dark:hover:bg-slate-700"
          >
            {isDarkMode ? (
              <Sun className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Moon className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Compact mobile search bar with floating results dropdown */}
      <div className="border-t border-slate-100 px-3 py-2 dark:border-slate-800/70 md:hidden">
        <div ref={mobileSearchRef} className="relative w-full">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onFocus={() => trimmedQuery && setIsDropdownOpen(true)}
            onChange={(e) => handleInputChange(e.target.value)}
            placeholder="যেকোনো সূত্র বা অধ্যায় খুঁজুন..."
            aria-label="যেকোনো সূত্র বা অধ্যায় খুঁজুন"
            aria-expanded={showResults}
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-10 text-base text-slate-900 placeholder:text-slate-500 transition-colors focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-sky-400 dark:focus:bg-slate-900"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="সার্চ মুছে ফেলুন"
              className="absolute right-1.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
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
    </header>
  );
}
