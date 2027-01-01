import { FlaskConical, Home } from 'lucide-react';

export type BottomNavTab = 'home' | 'labs';

interface BottomNavProps {
  activeTab: BottomNavTab;
  onSelectTab: (tab: BottomNavTab) => void;
}

const NAV_ITEMS: Array<{
  id: BottomNavTab;
  label: string;
  Icon: typeof Home;
}> = [
  { id: 'home', label: 'হোম', Icon: Home },
  { id: 'labs', label: 'ল্যাব', Icon: FlaskConical },
];

export function BottomNav({ activeTab, onSelectTab }: BottomNavProps) {
  return (
    <nav
      aria-label="ভাসমান নিচের নেভিগেশন"
      className="fixed bottom-2.5 left-1/2 z-40 w-[min(240px,calc(100vw-2rem))] -translate-x-1/2 rounded-full border border-white/75 bg-white/90 p-1 shadow-xl backdrop-blur-xl dark:border-white/15 dark:bg-slate-900/90"
    >
      <ul className="grid grid-cols-2 items-center gap-1">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const isActive = activeTab === id;
          return (
            <li key={id}>
              <button
                type="button"
                onClick={() => onSelectTab(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full px-3 py-1.5 text-center transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 active:scale-95 ${
                  isActive
                    ? 'bg-gradient-to-r from-sky-600 to-indigo-600 text-white shadow-sm dark:from-sky-500 dark:to-indigo-500'
                    : 'text-slate-700 hover:bg-slate-900/5 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white'
                }`}
              >
                <Icon className="h-[17px] w-[17px] shrink-0" strokeWidth={isActive ? 2.2 : 1.9} aria-hidden="true" />
                <span className="font-sans truncate text-xs font-bold leading-tight">
                  {label}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
