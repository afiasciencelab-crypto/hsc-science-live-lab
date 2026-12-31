/**
 * Custom colorful animated SVG icons for Dashboard grid cards & all 30 science chapters.
 * Zero duplicate gradient IDs — uses pure layered vector strokes/fills + GPU-friendly CSS keyframes.
 */

export const CHAPTER_PASTEL_THEMES = [
  {
    card: 'bg-sky-50/80 border-sky-200/80 dark:bg-sky-950/45 dark:border-sky-400/25',
    badge: 'bg-sky-100/90 text-sky-900 border-sky-200 dark:bg-sky-500/25 dark:text-sky-100 dark:border-sky-400/30',
    iconWrap: 'bg-white/85 border-sky-200/80 shadow-xs dark:bg-sky-900/45 dark:border-sky-400/25',
    accent: 'text-sky-800 dark:text-sky-300',
  },
  {
    card: 'bg-rose-50/80 border-rose-200/80 dark:bg-rose-950/40 dark:border-rose-400/25',
    badge: 'bg-rose-100/90 text-rose-900 border-rose-200 dark:bg-rose-500/25 dark:text-rose-100 dark:border-rose-400/30',
    iconWrap: 'bg-white/85 border-rose-200/80 shadow-xs dark:bg-rose-900/45 dark:border-rose-400/25',
    accent: 'text-rose-800 dark:text-rose-300',
  },
  {
    card: 'bg-emerald-50/80 border-emerald-200/80 dark:bg-emerald-950/40 dark:border-emerald-400/25',
    badge: 'bg-emerald-100/90 text-emerald-900 border-emerald-200 dark:bg-emerald-500/25 dark:text-emerald-100 dark:border-emerald-400/30',
    iconWrap: 'bg-white/85 border-emerald-200/80 shadow-xs dark:bg-emerald-900/45 dark:border-emerald-400/25',
    accent: 'text-emerald-800 dark:text-emerald-300',
  },
  {
    card: 'bg-amber-50/80 border-amber-200/80 dark:bg-amber-950/40 dark:border-amber-400/25',
    badge: 'bg-amber-100/90 text-amber-900 border-amber-200 dark:bg-amber-500/25 dark:text-amber-100 dark:border-amber-400/30',
    iconWrap: 'bg-white/85 border-amber-200/80 shadow-xs dark:bg-amber-900/45 dark:border-amber-400/25',
    accent: 'text-amber-800 dark:text-amber-300',
  },
  {
    card: 'bg-violet-50/80 border-violet-200/80 dark:bg-violet-950/40 dark:border-violet-400/25',
    badge: 'bg-violet-100/90 text-violet-900 border-violet-200 dark:bg-violet-500/25 dark:text-violet-100 dark:border-violet-400/30',
    iconWrap: 'bg-white/85 border-violet-200/80 shadow-xs dark:bg-violet-900/45 dark:border-violet-400/25',
    accent: 'text-violet-800 dark:text-violet-300',
  },
];

export function getChapterPastelTheme(index = 0) {
  return CHAPTER_PASTEL_THEMES[Math.abs(index) % CHAPTER_PASTEL_THEMES.length];
}

export function SubjectToolIcon({ id, className = 'h-10 w-10' }) {
  switch (id) {
    case 'physics-1':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <circle cx="24" cy="24" r="20" fill="#e0f2fe" fillOpacity="0.45" />
          <g className="anim-orbit-slow">
            <ellipse cx="24" cy="24" rx="17" ry="6.8" stroke="#0284c7" strokeWidth="2.2" transform="rotate(28 24 24)" />
            <ellipse cx="24" cy="24" rx="17" ry="6.8" stroke="#6366f1" strokeWidth="2.2" transform="rotate(-28 24 24)" />
            <circle cx="38" cy="17" r="2.6" fill="#0ea5e9" />
            <circle cx="10" cy="31" r="2.6" fill="#6366f1" />
          </g>
          <ellipse cx="24" cy="24" rx="17" ry="6.8" stroke="#06b6d4" strokeWidth="2" transform="rotate(90 24 24)" opacity="0.7" />
          <circle cx="24" cy="24" r="4.5" fill="#0284c7" className="anim-pulse-glow" />
          <circle cx="22.8" cy="22.8" r="1.4" fill="#bae6fd" />
        </svg>
      );

    case 'physics-2':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <circle cx="24" cy="22" r="15" fill="#fef3c7" fillOpacity="0.55" className="anim-pulse-glow" />
          <path
            d="M15 21a9 9 0 1 1 18 0c0 3.7-2.2 6.2-3.8 8.3-.7.9-1.2 1.9-1.3 3.2h-7.8c-.1-1.3-.6-2.3-1.3-3.2C17.2 27.2 15 24.7 15 21Z"
            fill="#fde68a"
            stroke="#d97706"
            strokeWidth="2.2"
          />
          <path d="M22.5 23l2.2-5-4.4 0 2.7-4.5" stroke="#b45309" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="anim-pulse-glow" />
          <rect x="19.5" y="34" width="9" height="3" rx="1.2" fill="#4f46e5" />
          <rect x="20.5" y="38.2" width="7" height="2.6" rx="1.3" fill="#6366f1" />
          <path d="M24 5v3M10 11l2.2 2.2M38 11l-2.2 2.2M6 21h3M39 21h3" stroke="#f59e0b" strokeWidth="2.1" strokeLinecap="round" className="anim-pulse-glow" />
        </svg>
      );

    case 'chemistry-1':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <path d="M18.5 8h11M20 8v9.5L11.5 34.2A4 4 0 0 0 15 40h18a4 4 0 0 0 3.5-5.8L28 17.5V8" stroke="#0f766e" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" fill="#ccfbf1" fillOpacity="0.4" />
          <path d="M14.2 29.5h19.6l2.3 4.6a2.8 2.8 0 0 1-2.5 4.1H14.4a2.8 2.8 0 0 1-2.5-4.1l2.3-4.6Z" fill="#14b8a6" fillOpacity="0.78" />
          <circle cx="20" cy="34" r="2" fill="#ffffff" className="anim-bubble-up" />
          <circle cx="26" cy="32" r="2.5" fill="#99f6e4" className="anim-bubble-up" />
          <circle cx="23.5" cy="24" r="1.9" fill="#0d9488" className="anim-bubble-up" />
          <circle cx="25.5" cy="14" r="1.5" fill="#2dd4bf" className="anim-bubble-up" />
        </svg>
      );

    case 'chemistry-2':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <g className="anim-float-gentle">
            <circle cx="21" cy="26" r="11" fill="#ffedd5" fillOpacity="0.6" stroke="#c2410c" strokeWidth="2.2" />
            <path d="M18 15V9h6v6" stroke="#c2410c" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M24 12.5h9.5a3 3 0 0 1 3 3V27" stroke="#e11d48" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M12.3 27.5c3.5-2.3 6.7 2 10.2 0 2.5-1.5 5-.5 7.4.5A9.5 9.5 0 0 1 21 36a9.5 9.5 0 0 1-8.7-8.5Z" fill="#fb923c" fillOpacity="0.82" />
          </g>
          <path d="M21 39.5c-2.5 0-4 1.8-4 3.5h8c0-1.7-1.5-3.5-4-3.5Z" fill="#f97316" className="anim-pulse-glow" />
          <circle cx="36.5" cy="31" r="2.2" fill="#e11d48" className="anim-bubble-up" />
        </svg>
      );

    case 'formula-sheet':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <g className="anim-float-gentle">
            <path d="M7 12.5c5.5-2.2 12-1.6 17 2.2V39c-5-3.2-11.5-3.6-17-1.4V12.5Z" fill="#e0e7ff" stroke="#4f46e5" strokeWidth="2.2" strokeLinejoin="round" />
            <path d="M41 12.5c-5.5-2.2-12-1.6-17 2.2V39c5-3.2 11.5-3.6 17-1.4V12.5Z" fill="#ede9fe" stroke="#6366f1" strokeWidth="2.2" strokeLinejoin="round" />
            <path d="M11.5 21.5h7M14 21.5v7M17.5 21.5v7" stroke="#4338ca" strokeWidth="2" strokeLinecap="round" />
            <path d="M35.5 20.5h-6l3.3 4.2-3.3 4.3h6" stroke="#7c3aed" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </g>
          <circle cx="24" cy="9" r="2.3" fill="#818cf8" className="anim-pulse-glow" />
        </svg>
      );

    case 'periodic-elements':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <rect x="7" y="10" width="34" height="28" rx="5" fill="#ccfbf1" fillOpacity="0.65" stroke="#0d9488" strokeWidth="2.2" />
          <rect x="12" y="15" width="7" height="7" rx="1.5" fill="#14b8a6" className="anim-pulse-glow" />
          <rect x="21" y="15" width="7" height="7" rx="1.5" fill="#2dd4bf" />
          <rect x="30" y="15" width="6" height="7" rx="1.5" fill="#0f766e" />
          <rect x="12" y="25" width="7" height="7" rx="1.5" fill="#5eead4" />
          <rect x="21" y="25" width="7" height="7" rx="1.5" fill="#0d9488" className="anim-pulse-glow" />
          <rect x="30" y="25" width="6" height="7" rx="1.5" fill="#14b8a6" />
          <circle cx="38" cy="9" r="3" fill="#0284c7" className="anim-float-gentle" />
        </svg>
      );

    case 'solved-examples':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <rect x="10" y="8" width="28" height="32" rx="4" fill="#e0e7ff" fillOpacity="0.7" stroke="#4f46e5" strokeWidth="2.2" />
          <path d="M16 22l9-9 7 9H16Z" fill="#a5b4fc" stroke="#4338ca" strokeWidth="1.9" strokeLinejoin="round" className="anim-float-gentle" />
          <path d="M16 28h16M16 33h10" stroke="#4f46e5" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="35" cy="33" r="5.5" fill="#10b981" className="anim-pulse-glow" />
          <path d="M32.5 33l1.7 1.7 3.2-3.4" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'quiz-challenge':
    default:
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <circle cx="24" cy="24" r="19" fill="#d1fae5" fillOpacity="0.45" />
          <g className="anim-pulse-glow">
            <path d="M16 11h16v9a8 8 0 0 1-16 0v-9Z" fill="#a7f3d0" stroke="#059669" strokeWidth="2.3" strokeLinejoin="round" />
            <path d="M16 14h-4.5a3.5 3.5 0 0 0 0 7H16M32 14h4.5a3.5 3.5 0 0 1 0 7H32" stroke="#0d9488" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M24 28v7M18 35h12" stroke="#059669" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M21 18.5l2.2 2.2 4.3-4.6" stroke="#047857" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
          </g>
          <circle cx="37" cy="9.5" r="2.2" fill="#f59e0b" className="anim-float-gentle" />
        </svg>
      );
  }
}

export function ChapterIcon({ chapterId, className = 'h-7 w-7' }) {
  switch (chapterId) {
    /* ========= PHYSICS 1ST PAPER (10 CHAPTERS) ========= */
    case 'p1-ch1': // ভৌত জগৎ ও পরিমাপ — Vernier Caliper
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <path d="M6 12h28v5H13v9l-3 5-4-5V12Z" fill="#e0f2fe" stroke="#0284c7" strokeWidth="2" strokeLinejoin="round" />
          <g className="anim-wave-shift">
            <path d="M18 11h10v7h-4v7l-2.8 4.5-3.2-4.5V11Z" fill="#bae6fd" stroke="#0369a1" strokeWidth="1.9" strokeLinejoin="round" />
          </g>
          <path d="M11 12v3M15 12v2M19 12v3M23 12v2M27 12v3M31 12v2" stroke="#0284c7" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );

    case 'p1-ch2': // ভেক্টর — 3D XYZ Axes + Vector Arrow
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <path d="M14 26V7M14 26h19M14 26L6 34" stroke="#64748b" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M11 10l3-3 3 3M30 23l3 3-3 3M6 30v4h4" stroke="#64748b" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          <g className="anim-pulse-glow">
            <path d="M14 26L30 11" stroke="#e11d48" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M24 11h6v6" stroke="#e11d48" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </g>
          <circle cx="14" cy="26" r="2.5" fill="#0284c7" />
        </svg>
      );

    case 'p1-ch3': // গতিবিদ্যা — Projectile Arc
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <path d="M6 33h28" stroke="#64748b" strokeWidth="2" strokeLinecap="round" />
          <path d="M8 32C12 10 26 10 32 32" stroke="#0284c7" strokeWidth="2.2" strokeDasharray="3.5 3" strokeLinecap="round" />
          <g className="anim-float-gentle">
            <circle cx="20" cy="14" r="3.8" fill="#f97316" stroke="#c2410c" strokeWidth="1.5" />
            <path d="M20 14l6-2" stroke="#ea580c" strokeWidth="1.8" strokeLinecap="round" />
          </g>
          <circle cx="8" cy="32" r="2.5" fill="#0284c7" />
        </svg>
      );

    case 'p1-ch4': // নিউটোনিয়ান বলবিদ্যা — Inclined Plane Block
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <path d="M5 33h30L35 15 5 33Z" fill="#e0e7ff" stroke="#4f46e5" strokeWidth="2" strokeLinejoin="round" />
          <g className="anim-float-gentle">
            <rect x="16.5" y="15.5" width="9" height="7" rx="1.2" fill="#f59e0b" stroke="#b45309" strokeWidth="1.8" transform="rotate(-31 21 19)" />
            <path d="M16 20l-6 3.5" stroke="#e11d48" strokeWidth="2" strokeLinecap="round" />
          </g>
        </svg>
      );

    case 'p1-ch5': // কাজ, শক্তি ও ক্ষমতা — Spring & Mass
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <path d="M7 12v16M7 28h27" stroke="#64748b" strokeWidth="2" strokeLinecap="round" />
          <g className="anim-wave-shift">
            <path d="M7 20h4l2.2-5 3.4 10 3.4-10 3.4 10 2.1-5H27" stroke="#0d9488" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="27" y="14" width="8" height="12" rx="2" fill="#99f6e4" stroke="#0f766e" strokeWidth="2" />
          </g>
        </svg>
      );

    case 'p1-ch6': // মহাকর্ষ ও অভিকর্ষ — Orbiting Satellite & Planet
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <circle cx="20" cy="20" r="7" fill="#38bdf8" stroke="#0284c7" strokeWidth="2" />
          <path d="M16 18c2 1 4-2 6 0" stroke="#e0f2fe" strokeWidth="1.6" strokeLinecap="round" />
          <g className="anim-orbit-slow">
            <ellipse cx="20" cy="20" rx="15" ry="6" stroke="#6366f1" strokeWidth="1.8" transform="rotate(-24 20 20)" />
            <circle cx="33" cy="14" r="3" fill="#f59e0b" stroke="#b45309" strokeWidth="1.3" />
          </g>
        </svg>
      );

    case 'p1-ch7': // পদার্থের গাঠনিক ধর্ম — Stress Wire & Load
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <path d="M10 7h20" stroke="#475569" strokeWidth="2.6" strokeLinecap="round" />
          <line x1="20" y1="7" x2="20" y2="23" stroke="#0284c7" strokeWidth="2.2" />
          <g className="anim-float-gentle">
            <rect x="14" y="23" width="12" height="10" rx="2" fill="#bae6fd" stroke="#0369a1" strokeWidth="2" />
            <path d="M20 33v4M17.5 35l2.5 2.5 2.5-2.5" stroke="#e11d48" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </svg>
      );

    case 'p1-ch8': // পর্যাবৃত্ত গতি — Swinging Pendulum
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <path d="M9 7h22" stroke="#475569" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M11 29c4.5 4 13.5 4 18 0" stroke="#94a3b8" strokeWidth="1.6" strokeDasharray="3 3" strokeLinecap="round" />
          <g className="anim-pendulum">
            <line x1="20" y1="7" x2="20" y2="26" stroke="#6366f1" strokeWidth="2" />
            <circle cx="20" cy="29" r="4.5" fill="#fb7185" stroke="#be123c" strokeWidth="2" />
          </g>
        </svg>
      );

    case 'p1-ch9': // তরঙ্গ — Bouncing Sine Wave
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <line x1="4" y1="20" x2="36" y2="20" stroke="#94a3b8" strokeWidth="1.4" strokeDasharray="3 2" />
          <g className="anim-wave-shift">
            <path d="M5 20c3-11 7-11 10 0s7 11 10 0 7-11 10 0" stroke="#0284c7" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M5 20c3 7 7 7 10 0s7-7 10 0 7 7 10 0" stroke="#14b8a6" strokeWidth="1.9" strokeLinecap="round" opacity="0.7" />
          </g>
        </svg>
      );

    case 'p1-ch10': // আদর্শ গ্যাস — Bouncing Gas Molecules
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <rect x="7" y="7" width="26" height="26" rx="5" fill="#ecfeff" fillOpacity="0.55" stroke="#0891b2" strokeWidth="2" />
          <circle cx="15" cy="16" r="2.8" fill="#0284c7" className="anim-bubble-up" />
          <circle cx="25" cy="14" r="2.4" fill="#f97316" className="anim-float-gentle" />
          <circle cx="24" cy="25" r="3" fill="#10b981" className="anim-bubble-up" />
          <circle cx="14" cy="26" r="2.2" fill="#8b5cf6" className="anim-float-gentle" />
        </svg>
      );

    /* ========= PHYSICS 2ND PAPER (10 CHAPTERS) ========= */
    case 'p2-ch1': // তাপগতিবিদ্যা — Piston & Heat
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <path d="M11 10v23h18V10" stroke="#b45309" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <g className="anim-float-gentle">
            <rect x="13" y="16" width="14" height="4.5" rx="1" fill="#f59e0b" stroke="#b45309" strokeWidth="1.6" />
            <line x1="20" y1="7" x2="20" y2="16" stroke="#b45309" strokeWidth="2.2" strokeLinecap="round" />
          </g>
          <path d="M16 29c0-2 2-3.5 4-3.5s4 1.5 4 3.5H16Z" fill="#ef4444" className="anim-pulse-glow" />
        </svg>
      );

    case 'p2-ch2': // স্থির তড়িৎ — + / - Charge & Field
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <circle cx="12.5" cy="20" r="6" fill="#fecdd3" stroke="#e11d48" strokeWidth="2" />
          <path d="M10 20h5M12.5 17.5v5" stroke="#be123c" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="27.5" cy="20" r="6" fill="#bae6fd" stroke="#0284c7" strokeWidth="2" />
          <path d="M25 20h5" stroke="#0369a1" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M16 14c3-3 5-3 8 0M16 26c3 3 5 3 8 0" stroke="#f59e0b" strokeWidth="1.8" strokeLinecap="round" className="anim-pulse-glow" />
        </svg>
      );

    case 'p2-ch3': // চলতড়িৎ — Glowing Bulb
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <circle cx="20" cy="18" r="11" fill="#fef08a" fillOpacity="0.65" className="anim-pulse-glow" />
          <path d="M13 18a7 7 0 1 1 14 0c0 2.7-1.6 4.7-2.8 6.4-.5.7-.9 1.6-.9 2.6h-6.6c0-1-.4-1.9-.9-2.6C14.6 22.7 13 20.7 13 18Z" fill="#fde047" stroke="#ca8a04" strokeWidth="2" />
          <path d="M17.5 18.5c1-2 4-2 5 0" stroke="#b45309" strokeWidth="1.8" strokeLinecap="round" />
          <rect x="16.5" y="29" width="7" height="4" rx="1.2" fill="#4f46e5" />
        </svg>
      );

    case 'p2-ch4': // চুম্বকত্ব — Horseshoe Magnet
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <path d="M11 11v12a9 9 0 0 0 18 0V11h-5v12a4 4 0 0 1-8 0V11h-5Z" fill="#fecaca" stroke="#dc2626" strokeWidth="2" strokeLinejoin="round" />
          <rect x="11" y="9" width="5" height="5" fill="#dc2626" />
          <rect x="24" y="9" width="5" height="5" fill="#2563eb" />
          <path d="M16 6c2.5-2 5.5-2 8 0" stroke="#38bdf8" strokeWidth="1.8" strokeLinecap="round" className="anim-pulse-glow" />
        </svg>
      );

    case 'p2-ch5': // আবেশ ও পরিবর্তী প্রবাহ — Coil + AC Wave
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <path d="M7 22c0-7 4-7 4 0s4 7 4 0 4-7 4 0 4 7 4 0 4-7 4 0" stroke="#d97706" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M11 10c3-4 6-4 9 0s6 4 9 0" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" className="anim-wave-shift" />
          <line x1="6" y1="31" x2="34" y2="31" stroke="#64748b" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'p2-ch6': // জ্যামিতিক আলোকবিজ্ঞান — Prism Rainbow
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <path d="M4 23l11-3" stroke="#f8fafc" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M19 8L9 31h20L19 8Z" fill="#e0f2fe" fillOpacity="0.8" stroke="#0284c7" strokeWidth="2" strokeLinejoin="round" />
          <g className="anim-pulse-glow">
            <path d="M24 19l11-4" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" />
            <path d="M25 22l11 0" stroke="#22c55e" strokeWidth="2" strokeLinecap="round" />
            <path d="M26 25l10 4" stroke="#6366f1" strokeWidth="2" strokeLinecap="round" />
          </g>
        </svg>
      );

    case 'p2-ch7': // ভৌত আলোকবিজ্ঞান — Double Slit Interference
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <line x1="11" y1="7" x2="11" y2="14" stroke="#334155" strokeWidth="3" strokeLinecap="round" />
          <line x1="11" y1="18" x2="11" y2="22" stroke="#334155" strokeWidth="3" strokeLinecap="round" />
          <line x1="11" y1="26" x2="11" y2="33" stroke="#334155" strokeWidth="3" strokeLinecap="round" />
          <g className="anim-wave-shift">
            <path d="M15 12c4 2 4 6 0 8M15 20c4 2 4 6 0 8" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
            <path d="M21 10c6 4 6 16 0 20" stroke="#6366f1" strokeWidth="2" strokeLinecap="round" />
          </g>
          <line x1="32" y1="8" x2="32" y2="32" stroke="#10b981" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );

    case 'p2-ch8': // আধুনিক পদার্থবিজ্ঞান — Photon & Electron Ejection
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <rect x="7" y="27" width="26" height="6" rx="2" fill="#cbd5e1" stroke="#475569" strokeWidth="1.8" />
          <path d="M9 10l4 4-3 3 5 4 4 4" stroke="#f59e0b" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" className="anim-pulse-glow" />
          <g className="anim-float-gentle">
            <path d="M21 25l9-12" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
            <circle cx="30" cy="13" r="3" fill="#38bdf8" stroke="#0369a1" strokeWidth="1.5" />
          </g>
        </svg>
      );

    case 'p2-ch9': // নিউক্লিয়ার পদার্থবিজ্ঞান — Nucleus & Orbiting Electron
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <g className="anim-orbit-slow">
            <ellipse cx="20" cy="20" rx="15" ry="6.5" stroke="#8b5cf6" strokeWidth="1.9" transform="rotate(30 20 20)" />
            <ellipse cx="20" cy="20" rx="15" ry="6.5" stroke="#ec4899" strokeWidth="1.9" transform="rotate(-30 20 20)" />
            <circle cx="33" cy="14" r="2.2" fill="#0ea5e9" />
          </g>
          <circle cx="18.5" cy="19" r="2.6" fill="#ef4444" />
          <circle cx="21.5" cy="19.5" r="2.6" fill="#3b82f6" />
          <circle cx="20" cy="21.8" r="2.5" fill="#f59e0b" />
        </svg>
      );

    case 'p2-ch10': // সেমিকন্ডাক্টর ও ইলেকট্রনিক্স — Microchip IC
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <rect x="11" y="11" width="18" height="18" rx="3" fill="#c7d2fe" stroke="#4338ca" strokeWidth="2" />
          <rect x="15.5" y="15.5" width="9" height="9" rx="1.5" fill="#4f46e5" className="anim-pulse-glow" />
          <path d="M15 7v4M20 7v4M25 7v4M15 29v4M20 29v4M25 29v4M7 15h4M7 20h4M7 25h4M29 15h4M29 20h4M29 25h4" stroke="#6366f1" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    /* ========= CHEMISTRY 1ST PAPER (5 CHAPTERS) ========= */
    case 'c1-ch1': // ল্যাবরেটরির নিরাপদ ব্যবহার — Volumetric Flask
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <path d="M16 7h8M17.5 7v9L11 28.5A4 4 0 0 0 14.5 34h11a4 4 0 0 0 3.5-5.5L22.5 16V7" fill="#ccfbf1" fillOpacity="0.6" stroke="#0d9488" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="17.5" y1="12" x2="22.5" y2="12" stroke="#0f766e" strokeWidth="1.8" />
          <path d="M13 27h14l1.2 2.2a2.5 2.5 0 0 1-2.2 3.6H14a2.5 2.5 0 0 1-2.2-3.6L13 27Z" fill="#14b8a6" />
          <circle cx="19" cy="24" r="1.6" fill="#0d9488" className="anim-bubble-up" />
        </svg>
      );

    case 'c1-ch2': // গুণগত রসায়ন — Flame Test & Spectral Lines
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <rect x="13" y="30" width="14" height="4" rx="1.5" fill="#475569" />
          <rect x="17.5" y="21" width="5" height="9" fill="#64748b" />
          <g className="anim-pulse-glow">
            <path d="M20 7c-3.5 4.2-5 7.2-5 9.8a5 5 0 0 0 10 0c0-2.6-1.5-5.6-5-9.8Z" fill="#fb923c" stroke="#ea580c" strokeWidth="1.6" />
            <path d="M20 12c-1.5 2-2.2 3.5-2.2 4.8a2.2 2.2 0 0 0 4.4 0c0-1.3-.7-2.8-2.2-4.8Z" fill="#fef08a" />
          </g>
        </svg>
      );

    case 'c1-ch3': // পর্যায়বৃত্ত ধর্ম ও রাসায়নিক বন্ধন — Periodic Tiles
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <g className="anim-float-gentle">
            <rect x="7" y="8" width="11" height="11" rx="2.5" fill="#bae6fd" stroke="#0284c7" strokeWidth="1.8" />
            <rect x="22" y="8" width="11" height="11" rx="2.5" fill="#ddd6fe" stroke="#7c3aed" strokeWidth="1.8" />
            <rect x="7" y="22" width="11" height="11" rx="2.5" fill="#a7f3d0" stroke="#059669" strokeWidth="1.8" />
            <rect x="22" y="22" width="11" height="11" rx="2.5" fill="#fde68a" stroke="#d97706" strokeWidth="1.8" />
          </g>
        </svg>
      );

    case 'c1-ch4': // রাসায়নিক পরিবর্তন — Reversible Equilibrium ⇌
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <circle cx="11" cy="20" r="5.5" fill="#fecdd3" stroke="#e11d48" strokeWidth="1.9" />
          <circle cx="29" cy="20" r="5.5" fill="#a7f3d0" stroke="#059669" strokeWidth="1.9" />
          <g className="anim-wave-shift">
            <path d="M16 14h10l-3-3M24 26H14l3 3" stroke="#4f46e5" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </svg>
      );

    case 'c1-ch5': // কর্মমুখী রসায়ন — Food Preservation Beaker & Crystals
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <path d="M10 10h20v19a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4V10Z" fill="#fef3c7" stroke="#d97706" strokeWidth="2" strokeLinejoin="round" />
          <path d="M12 22h16v7a2 2 0 0 1-2 2H14a2 2 0 0 1-2-2v-7Z" fill="#fbbf24" fillOpacity="0.8" />
          <circle cx="17" cy="18" r="1.8" fill="#d97706" className="anim-bubble-up" />
          <circle cx="23" cy="16" r="2" fill="#f59e0b" className="anim-bubble-up" />
        </svg>
      );

    /* ========= CHEMISTRY 2ND PAPER (5 CHAPTERS) ========= */
    case 'c2-ch1': // পরিবেশ রসায়ন — Globe & Atmosphere
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <circle cx="20" cy="20" r="13.5" stroke="#38bdf8" strokeWidth="1.8" strokeDasharray="4 2.5" className="anim-orbit-slow" />
          <circle cx="20" cy="20" r="9" fill="#bae6fd" stroke="#0284c7" strokeWidth="2" />
          <path d="M15 17c2-1 4 2 6 0s3-1 4 2" stroke="#10b981" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M16 24c2 0 3-1 5 0" stroke="#10b981" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );

    case 'c2-ch2': // জৈব রসায়ন — Aromatic Benzene Ring
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <polygon
            points="20,6 32,13 32,27 20,34 8,27 8,13"
            fill="#fae8ff"
            fillOpacity="0.65"
            stroke="#9333ea"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <circle cx="20" cy="20" r="6.5" stroke="#c026d3" strokeWidth="2" strokeDasharray="6 3" className="anim-orbit-slow" />
        </svg>
      );

    case 'c2-ch3': // পরিমাণগত রসায়ন — Burette & Titration Flask
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <rect x="17.5" y="5" width="5" height="12" rx="1" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.8" />
          <line x1="20" y1="17" x2="20" y2="21" stroke="#0284c7" strokeWidth="1.8" />
          <circle cx="20" cy="22.5" r="1.7" fill="#ec4899" className="anim-bubble-up" />
          <path d="M17 24l-5 10h16l-5-10h-6Z" fill="#fbcfe8" stroke="#db2777" strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );

    case 'c2-ch4': // তড়িৎ রসায়ন — Galvanic Cell / Battery
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <rect x="7" y="15" width="10" height="17" rx="2" fill="#bae6fd" stroke="#0284c7" strokeWidth="1.9" />
          <rect x="23" y="15" width="10" height="17" rx="2" fill="#fde68a" stroke="#d97706" strokeWidth="1.9" />
          <path d="M12 15v-4h16v4" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="20" cy="11" r="3.2" fill="#10b981" className="anim-pulse-glow" />
        </svg>
      );

    case 'c2-ch5': // অর্থনৈতিক রসায়ন — Industrial Chemical Tower
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <path d="M9 33V19l7 4v-5l7 4v-9h8v20H9Z" fill="#fed7aa" stroke="#ea580c" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="25.5" cy="9" r="2.2" fill="#94a3b8" className="anim-bubble-up" />
          <circle cx="29" cy="6.5" r="1.8" fill="#cbd5e1" className="anim-bubble-up" />
          <rect x="14" y="26" width="4" height="7" fill="#c2410c" />
          <rect x="22" y="25" width="5" height="4" fill="#fff7ed" stroke="#c2410c" strokeWidth="1.4" />
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <circle cx="20" cy="20" r="12" fill="#e0f2fe" stroke="#0284c7" strokeWidth="2" />
          <circle cx="20" cy="20" r="4" fill="#0284c7" className="anim-pulse-glow" />
        </svg>
      );
  }
}
