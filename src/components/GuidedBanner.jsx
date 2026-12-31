import { Info } from 'lucide-react';

/**
 * Reusable compact Bengali instruction banner for interactive lab tabs.
 * Optionally displays a compact row of live numeric readouts below the hint.
 */
export function GuidedBanner({
  title = 'কীভাবে পরীক্ষা করবেন?',
  text,
  readouts = [],
  className = '',
}) {
  return (
    <div className={`space-y-2.5 ${className}`}>
      <div className="flex items-start gap-2.5 rounded-xl border border-sky-200/90 bg-sky-50/75 px-3.5 py-2.5 text-xs leading-relaxed text-sky-950 dark:border-sky-900/70 dark:bg-sky-950/35 dark:text-sky-100 sm:text-[13px]">
        <Info
          className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400"
          aria-hidden="true"
        />
        <p className="min-w-0">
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
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-center dark:border-slate-700 dark:bg-slate-800/80"
            >
              <p className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {item.label}
              </p>
              <p
                className={`mt-0.5 font-mono text-sm font-bold tabular-nums sm:text-base ${
                  item.toneClass ?? 'text-slate-900 dark:text-slate-50'
                }`}
              >
                {item.value}
                {item.unit ? (
                  <span className="ml-1 text-[11px] font-normal text-slate-500 dark:text-slate-400">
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
  1: 'border-sky-200 bg-sky-100/90 text-sky-900 dark:border-sky-800/70 dark:bg-sky-500/20 dark:text-sky-200',
  2: 'border-indigo-200 bg-indigo-100/90 text-indigo-900 dark:border-indigo-800/70 dark:bg-indigo-500/20 dark:text-indigo-200',
  3: 'border-emerald-200 bg-emerald-100/90 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-500/20 dark:text-emerald-200',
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
        <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 sm:text-sm">
          {title}
        </h4>
        {hint ? (
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{hint}</p>
        ) : null}
      </div>
    </div>
  );
}

