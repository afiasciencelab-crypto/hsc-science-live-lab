import { Info } from 'lucide-react';

/**
 * Reusable compact Bengali instruction banner for interactive lab tabs.
 * Optionally displays a compact row of live numeric readouts below the hint.
 */
export function GuidedBanner({
  title = 'যেভাবে পরীক্ষা করবেন:',
  text,
  readouts = [],
  className = '',
}) {
  return (
    <div className={`space-y-2.5 ${className}`}>
      <div className="flex items-start gap-2.5 rounded-xl border border-sky-200/80 bg-sky-50/75 px-3.5 py-2.5 text-xs leading-relaxed text-slate-900 backdrop-blur-md dark:border-sky-400/25 dark:bg-sky-500/15 dark:text-slate-100 sm:text-[13px]">
        <Info
          className="mt-0.5 h-4 w-4 shrink-0 text-sky-700 dark:text-sky-300"
          aria-hidden="true"
        />
        <p className="min-w-0 font-normal">
          <span className="font-bold text-sky-900 dark:text-sky-200">{title}</span>{' '}
          <span>{text}</span>
        </p>
      </div>

      {readouts.length > 0 && (
        <div
          className={`grid gap-2 ${
            readouts.length >= 4
              ? 'grid-cols-2 sm:grid-cols-4'
              : readouts.length === 3
                ? 'grid-cols-3'
                : 'grid-cols-2'
          }`}
        >
          {readouts.map((item) => (
            <div
              key={item.label}
              className="glass-pill rounded-xl px-2.5 py-2 text-center"
            >
              <p className="text-[11px] font-semibold leading-snug text-slate-700 dark:text-slate-200">
                {item.label}
              </p>
              <p
                className={`mt-0.5 font-mono text-sm font-bold tabular-nums sm:text-base ${
                  item.toneClass ?? 'text-slate-900 dark:text-white'
                }`}
              >
                {item.value}
                {item.unit ? (
                  <span className="ml-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                    {item.unit}
                  </span>
                ) : null}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const STEP_TONES = {
  1: 'border-sky-300/80 bg-sky-100/90 text-sky-950 dark:border-sky-400/35 dark:bg-sky-500/20 dark:text-sky-100',
  2: 'border-indigo-300/80 bg-indigo-100/90 text-indigo-950 dark:border-indigo-400/35 dark:bg-indigo-500/20 dark:text-indigo-100',
  3: 'border-emerald-300/80 bg-emerald-100/90 text-emerald-950 dark:border-emerald-400/35 dark:bg-emerald-500/20 dark:text-emerald-100',
};

const BENGALI_STEP_NUM = {
  1: 'ধাপ ১',
  2: 'ধাপ ২',
  3: 'ধাপ ৩',
};

/**
 * Subtle numbered step heading used across Tab 4 (ভার্চুয়াল ব্যবহারিক)
 * to structure experiments into 3 clear stages.
 */
export function PracticalStepHeader({ step, title, hint, className = '' }) {
  const tone = STEP_TONES[step] ?? STEP_TONES[1];
  const badge = BENGALI_STEP_NUM[step] ?? `ধাপ ${step}`;
  return (
    <div className={`mb-2.5 flex flex-wrap items-center gap-2 ${className}`}>
      <span
        className={`inline-flex shrink-0 items-center rounded-md border px-2 py-0.5 text-[11px] font-bold tracking-tight ${tone}`}
      >
        {badge}
      </span>
      <div className="min-w-0">
        <h4 className="text-xs font-bold text-slate-900 dark:text-white sm:text-sm">
          {title}
        </h4>
        {hint ? (
          <p className="text-[11.5px] font-normal leading-snug text-slate-700 dark:text-slate-200">
            {hint}
          </p>
        ) : null}
      </div>
    </div>
  );
}
