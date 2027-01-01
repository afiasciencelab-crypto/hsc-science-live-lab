import { toBengaliNumber } from '../data/subjects';

export interface ProgressRingProps {
  percent: number;
  size?: number;
  strokeWidth?: number;
  trackClassName?: string;
  indicatorClassName?: string;
  textClassName?: string;
  showLabel?: boolean;
  ariaLabel?: string;
}

export function ProgressRing({
  percent,
  size = 42,
  strokeWidth = 4,
  trackClassName = 'text-slate-900/12 dark:text-white/15',
  indicatorClassName = 'text-sky-600 dark:text-sky-400',
  textClassName = 'text-[10.5px] font-bold text-slate-900 dark:text-white',
  showLabel = true,
  ariaLabel,
}: ProgressRingProps) {
  const safePercent = Math.max(0, Math.min(100, Math.round(Number.isFinite(percent) ? percent : 0)));
  const radius = Math.max(4, (size - strokeWidth) / 2);
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (safePercent / 100) * circumference;

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center select-none"
      style={{ width: size, height: size }}
      role="progressbar"
      aria-valuenow={safePercent}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={ariaLabel ?? `অগ্রগতি ${toBengaliNumber(safePercent)}%`}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className={trackClassName}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className={`transition-[stroke-dashoffset] duration-500 ease-out ${indicatorClassName}`}
        />
      </svg>
      {showLabel && (
        <span
          className={`font-sans absolute inset-0 flex items-center justify-center leading-none tabular-nums ${textClassName}`}
        >
          {toBengaliNumber(safePercent)}%
        </span>
      )}
    </div>
  );
}
