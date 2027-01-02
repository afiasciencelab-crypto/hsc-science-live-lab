import { useEffect, useState, type ReactNode } from 'react';
import { Maximize2, Minimize2, Pin, PinOff } from 'lucide-react';

interface StickyCanvasShellProps {
  children: ReactNode;
  className?: string;
  title?: string;
  isFullscreen?: boolean;
  onFullscreenChange?: (next: boolean) => void;
}

export function StickyCanvasShell({
  children,
  className = '',
  title,
  isFullscreen: controlledFullscreen,
  onFullscreenChange,
}: StickyCanvasShellProps) {
  const [isPinned, setIsPinned] = useState(true);
  const [internalFullscreen, setInternalFullscreen] = useState(false);

  const isFullscreen =
    controlledFullscreen !== undefined ? controlledFullscreen : internalFullscreen;

  const setFullscreen = (next: boolean | ((prev: boolean) => boolean)) => {
    const resolved = typeof next === 'function' ? next(isFullscreen) : next;
    if (controlledFullscreen === undefined) {
      setInternalFullscreen(resolved);
    }
    onFullscreenChange?.(resolved);
  };

  useEffect(() => {
    if (!isFullscreen) return undefined;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setFullscreen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreen]);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      window.dispatchEvent(new Event('resize'));
    });
    return () => window.cancelAnimationFrame(id);
  }, [isFullscreen, isPinned]);

  return (
    <div
      className={
        isFullscreen
          ? 'sticky-canvas-fullscreen fixed inset-0 z-50 flex flex-col justify-start overflow-y-auto bg-slate-100/95 p-3 backdrop-blur-2xl dark:bg-slate-950/95 sm:p-5'
          : `${isPinned ? 'sticky-canvas-pinned sticky top-[48px] z-20 sm:top-[64px]' : 'relative z-10'} glass-card mb-2.5 rounded-2xl p-1.5 sm:p-2 ${className}`
      }
    >
      <div
        className={`mb-1.5 flex items-center gap-1.5 ${
          title ? 'justify-between' : 'justify-end'
        }`}
      >
        {title && (
          <span className="truncate px-1 text-[11px] font-bold text-slate-700 dark:text-slate-200">
            {title}
          </span>
        )}

        <div className="flex shrink-0 items-center gap-1.5">
          {!isFullscreen && (
            <button
              type="button"
              onClick={() => setIsPinned((prev) => !prev)}
              aria-pressed={isPinned}
              title={isPinned ? 'ক্যানভাস আনপিন করুন' : 'ক্যানভাস উপরে পিন করুন'}
              className={`inline-flex min-h-[26px] items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                isPinned
                  ? 'border-sky-300/80 bg-sky-50/90 text-sky-900 shadow-xs dark:border-sky-400/35 dark:bg-sky-500/20 dark:text-sky-100'
                  : 'border-white/70 bg-white/75 text-slate-700 hover:bg-white dark:border-white/15 dark:bg-slate-800/80 dark:text-slate-200'
              }`}
            >
              {isPinned ? (
                <Pin className="h-3 w-3 shrink-0" aria-hidden="true" />
              ) : (
                <PinOff className="h-3 w-3 shrink-0" aria-hidden="true" />
              )}
              <span>{isPinned ? 'পিন: চালু' : 'পিন: বন্ধ'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setFullscreen((prev) => !prev)}
            aria-label={isFullscreen ? 'ফুলস্ক্রিন বন্ধ করুন' : 'ফুলস্ক্রিন দেখুন'}
            className="inline-flex min-h-[26px] items-center gap-1 rounded-full border border-white/75 bg-white/85 px-2 py-0.5 text-[11px] font-bold text-slate-800 shadow-xs transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-white/15 dark:bg-slate-800/85 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>ছোট করুন</span>
              </>
            ) : (
              <>
                <Maximize2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>ফুলস্ক্রিন</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div className="space-y-2">{children}</div>
    </div>
  );
}
