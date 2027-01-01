import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Wand2,
  X,
  FlaskConical,
} from 'lucide-react';
import { toBengaliNumber } from '../data/subjects';
import { REVERSE_SOLVERS, UNIT_CONVERSIONS } from '../utils/reverseSolvers';
import { FormulaRenderer } from './FormulaRenderer';

export function ReverseSolverModal({ isOpen, onClose, initialSolverId = null, onOpenLiveLab = null }) {
  const [selectedSolverId, setSelectedSolverId] = useState(
    initialSolverId || REVERSE_SOLVERS[0].id
  );
  const currentSolver = useMemo(
    () => REVERSE_SOLVERS.find((s) => s.id === selectedSolverId) ?? REVERSE_SOLVERS[0],
    [selectedSolverId]
  );

  const [targetId, setTargetId] = useState(currentSolver.variables[0].id);
  const [rawValues, setRawValues] = useState({});
  const [unitSelections, setUnitSelections] = useState({});
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (initialSolverId) {
      const found = REVERSE_SOLVERS.find((s) => s.id === initialSolverId);
      if (found) {
        setSelectedSolverId(found.id);
        setTargetId(found.variables[0].id);
      }
    }
  }, [isOpen, initialSolverId]);

  useEffect(() => {
    const defaults = {};
    const units = {};
    for (const v of currentSolver.variables) {
      defaults[v.id] = v.default;
      const cat = UNIT_CONVERSIONS[v.type];
      if (cat) {
        units[v.id] = Object.keys(cat.units)[0];
      }
    }
    setRawValues(defaults);
    setUnitSelections(units);
    setTargetId(currentSolver.variables[0].id);
  }, [currentSolver]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  const handleValueChange = (varId, valStr) => {
    const num = Number.parseFloat(valStr);
    setRawValues((prev) => ({ ...prev, [varId]: Number.isFinite(num) ? num : valStr }));
  };

  const handleUnitChange = (varId, unitKey) => {
    setUnitSelections((prev) => ({ ...prev, [varId]: unitKey }));
  };

  const computedResult = useMemo(() => {
    try {
      const baseInputs = {};
      for (const v of currentSolver.variables) {
        if (v.id === targetId) continue;
        const raw = Number(rawValues[v.id]);
        if (!Number.isFinite(raw)) {
          throw new Error(`দয়া করে '${v.name}' এর জন্য সঠিক সংখ্যা লিখুন।`);
        }
        const unitKey = unitSelections[v.id];
        const cat = UNIT_CONVERSIONS[v.type];
        if (cat && unitKey && cat.units[unitKey]) {
          baseInputs[v.id] = cat.units[unitKey].toBase(raw);
        } else {
          baseInputs[v.id] = raw;
        }
      }

      const res = currentSolver.solve(targetId, baseInputs);
      return { error: null, ...res };
    } catch (err) {
      return { error: err.message || 'গণনায় ত্রুটি ঘটেছে।', value: null, steps: [] };
    }
  }, [currentSolver, targetId, rawValues, unitSelections]);

  if (!isOpen) return null;

  const targetVarMeta = currentSolver.variables.find((v) => v.id === targetId);

  const handleCopy = async () => {
    if (computedResult.error || computedResult.value === null) return;
    try {
      const text = `${currentSolver.title}\nনির্ণয়: ${targetVarMeta?.name} = ${computedResult.value.toFixed(4)} ${computedResult.unit}`;
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard write restrictions
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reverse-solver-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="glass-modal flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl sm:max-h-[90vh] sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200/70 bg-white/50 px-3.5 py-3.5 dark:border-white/12 dark:bg-slate-900/40 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-600 to-indigo-600 text-white shadow-sm">
              <Wand2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="reverse-solver-title"
                className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white sm:text-xl"
              >
                ইন্টারেক্টিভ চলক সলভার
              </h2>
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                যেকোনো চলক নির্বাচন করে তাৎক্ষণিক KaTeX সমাধান দেখুন
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {onOpenLiveLab && (
              <button
                type="button"
                onClick={() => {
                  onOpenLiveLab();
                  onClose();
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white shadow-xs hover:bg-emerald-700"
              >
                <FlaskConical className="h-4 w-4" />
                <span>লাইভ ল্যাবে দেখুন</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="সলভার বন্ধ করুন"
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-slate-700 transition-colors hover:bg-slate-200/60 dark:text-slate-200 dark:hover:bg-white/10"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Solver Selector Toolbar */}
        <div className="border-b border-slate-200/70 bg-white/35 px-3.5 py-3 dark:border-white/12 dark:bg-slate-900/30 sm:px-6">
          <label
            htmlFor="solver-select"
            className="block text-xs font-bold text-slate-800 dark:text-slate-200"
          >
            সূত্র নির্বাচন করুন:
          </label>
          <select
            id="solver-select"
            value={selectedSolverId}
            onChange={(e) => setSelectedSolverId(e.target.value)}
            className="mt-1.5 h-11 w-full rounded-xl border border-slate-300/80 bg-white/90 px-3 text-sm font-bold text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/25 dark:border-white/15 dark:bg-slate-800/85 dark:text-white"
          >
            {REVERSE_SOLVERS.map((solver) => (
              <option key={solver.id} value={solver.id}>
                {solver.title}
              </option>
            ))}
          </select>
        </div>

        {/* Body Content */}
        <div className="glass-scroll min-h-0 flex-1 overflow-y-auto px-3.5 py-4 sm:px-6 sm:py-5 space-y-5">
          {/* Visual SVG Vector Diagram */}
          <div className="glass-subtle flex items-center justify-center rounded-2xl p-3">
            <svg viewBox="0 0 320 140" className="h-28 w-full max-w-md">
              <defs>
                <marker id="arrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 2 L 10 5 L 0 8 z" fill="#0ea5e9" />
                </marker>
                <marker id="arrowRed" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 2 L 10 5 L 0 8 z" fill="#f43f5e" />
                </marker>
              </defs>
              <line x1="20" y1="120" x2="300" y2="120" stroke="#64748b" strokeWidth="1.5" />
              <line x1="60" y1="20" x2="60" y2="130" stroke="#64748b" strokeWidth="1.5" />
              {/* Dynamic Vector Illustration */}
              <line x1="60" y1="120" x2="200" y2="60" stroke="#0ea5e9" strokeWidth="3" markerEnd="url(#arrow)" />
              <text x="130" y="80" fill="#0ea5e9" fontSize="11" fontWeight="bold">P⃗</text>
              <line x1="200" y1="60" x2="260" y2="100" stroke="#10b981" strokeWidth="3" markerEnd="url(#arrow)" />
              <text x="235" y="75" fill="#10b981" fontSize="11" fontWeight="bold">Q⃗</text>
              <line x1="60" y1="120" x2="260" y2="100" stroke="#f43f5e" strokeWidth="3.5" strokeDasharray="6 4" markerEnd="url(#arrowRed)" />
              <text x="160" y="125" fill="#f43f5e" fontSize="11" fontWeight="bold">R⃗ (লব্ধি)</text>
              <circle cx="60" cy="120" r="4" fill="#64748b" />
            </svg>
          </div>

          {/* Target Variable Selector */}
          <div className="space-y-2">
            <span className="block text-xs font-bold text-slate-800 dark:text-slate-200">
              কোনটি বের করতে চাও? (টার্গেট চলক):
            </span>
            <div className="flex flex-wrap gap-2">
              {currentSolver.variables.map((v) => {
                const active = targetId === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setTargetId(v.id)}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition-all ${
                      active
                        ? 'border border-sky-600 bg-gradient-to-r from-sky-600 to-indigo-600 text-white shadow-xs dark:border-sky-400 dark:from-sky-500 dark:to-indigo-500'
                        : 'glass-pill hover:bg-white dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <span>{v.name} বের করো</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Input Values & Unit Switchers */}
          <div className="space-y-3">
            <span className="block text-xs font-bold text-slate-800 dark:text-slate-200">
              প্রদত্ত মানসমূহ ও একক পরিবর্তন:
            </span>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {currentSolver.variables
                .filter((v) => v.id !== targetId)
                .map((v) => {
                  const cat = UNIT_CONVERSIONS[v.type];
                  const currentUnit = unitSelections[v.id] || (cat ? Object.keys(cat.units)[0] : '');

                  return (
                    <div
                      key={v.id}
                      className="glass-subtle flex flex-col gap-1.5 rounded-xl p-3"
                    >
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor={`var-input-${v.id}`}
                          className="text-xs font-bold text-slate-900 dark:text-white"
                        >
                          {v.name} ({v.id})
                        </label>
                        {cat && (
                          <div className="flex gap-1">
                            {Object.entries(cat.units).map(([uKey, uMeta]) => (
                              <button
                                key={uKey}
                                type="button"
                                onClick={() => handleUnitChange(v.id, uKey)}
                                className={`rounded-md px-2 py-0.5 text-[10px] font-bold transition-colors ${
                                  currentUnit === uKey
                                    ? 'bg-sky-600 text-white'
                                    : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                }`}
                              >
                                {uMeta.label.split(' ')[0]}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      <input
                        id={`var-input-${v.id}`}
                        type="number"
                        step="any"
                        value={rawValues[v.id] ?? ''}
                        onChange={(e) => handleValueChange(v.id, e.target.value)}
                        className="h-10 w-full rounded-lg border border-slate-300/80 bg-white/90 px-3 text-sm font-semibold text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/25 dark:border-white/15 dark:bg-slate-800 dark:text-white"
                      />
                    </div>
                  );
                })}
            </div>
          </div>

          {/* Computed Result & Step-by-Step Vertical KaTeX Procedures */}
          <div className="space-y-3 rounded-2xl border border-sky-200/80 bg-sky-50/70 p-4 dark:border-sky-400/25 dark:bg-sky-950/30 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-200/80 pb-3 dark:border-sky-400/20">
              <div>
                <span className="text-xs font-bold text-sky-800 dark:text-sky-300">
                  নির্ণেয় মান ({targetVarMeta?.name}):
                </span>
                <p className="font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white sm:text-2xl">
                  {computedResult.error ? (
                    <span className="text-rose-600 dark:text-rose-400 text-sm font-semibold">
                      {computedResult.error}
                    </span>
                  ) : (
                    <>
                      {computedResult.value !== null ? computedResult.value.toFixed(4) : '—'}{' '}
                      <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                        {computedResult.unit}
                      </span>
                    </>
                  )}
                </p>
              </div>

              {!computedResult.error && (
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-sky-500"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4" aria-hidden="true" />
                      <span>কপি হয়েছে</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      <span>ফলাফল কপি</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {/* Vertical KaTeX Procedure Steps */}
            {!computedResult.error && Array.isArray(computedResult.steps) && (
              <div className="space-y-2.5">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  ধাপে ধাপে সমাধান প্রক্রিয়া:
                </p>
                <ol className="space-y-2">
                  {computedResult.steps.map((step, idx) => (
                    <li
                      key={idx}
                      className="glass-card flex flex-col gap-1 rounded-xl p-3 text-xs sm:text-sm"
                    >
                      <span className="font-semibold text-sky-900 dark:text-sky-200">
                        ধাপ {toBengaliNumber(idx + 1)}: {step.label}
                      </span>
                      <div className="overflow-x-auto py-1 text-center">
                        <FormulaRenderer
                          latex={step.latex}
                          inline={false}
                          className="text-slate-900 dark:text-white"
                        />
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
