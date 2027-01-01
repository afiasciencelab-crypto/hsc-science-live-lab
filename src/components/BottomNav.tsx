import { ClipboardCheck, FlaskConical, Home, Timer, User } from 'lucide-react';

export type BottomNavTab = 'home' | 'labs' | 'exam' | 'study' | 'profile';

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
  { id: 'exam', label: 'এক্সাম', Icon: ClipboardCheck },
  { id: 'study', label: 'পড়ার ঘর', Icon: Timer },
  { id: 'profile', label: 'প্রোফাইল', Icon: User },
];

export function BottomNav({ activeTab, onSelectTab }: BottomNavProps) {
  return (
    <nav
      aria-label="ভাসমান নিচের নেভিগেশন"
      className="fixed bottom-3 inset-x-3 z-40 mx-auto max-w-lg rounded-full border border-white/70 bg-white/85 px-1.5 py-1.5 shadow-xl backdrop-blur-xl dark:border-white/15 dark:bg-slate-900/85"
    >
      <ul className="grid grid-cols-5 items-center gap-1">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const isActive = activeTab === id;
          return (
            <li key={id}>
              <button
                type="button"
                onClick={() => onSelectTab(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex min-h-[46px] w-full flex-col items-center justify-center gap-0.5 rounded-full px-1 py-1 text-center transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 active:scale-95 ${
                  isActive
                    ? 'bg-gradient-to-r from-sky-600 to-indigo-600 text-white shadow-sm dark:from-sky-500 dark:to-indigo-500'
                    : 'text-slate-700 hover:bg-slate-900/5 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white'
                }`}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={isActive ? 2.2 : 1.9} aria-hidden="true" />
                <span className="font-sans truncate text-[10.5px] font-bold leading-tight tracking-tight sm:text-[11px]">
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
