import { useEffect, useMemo, useState } from 'react';
import { FlaskConical, Wand2, X } from 'lucide-react';
import { toBengaliNumber } from '../data/subjects';
import { REVERSE_SOLVERS, UNIT_CONVERSIONS } from '../utils/reverseSolvers';
import { FormulaRenderer } from './FormulaRenderer';

/**
 * Dynamic parallelogram illustration only for the vector parallelogram solver,
 * avoiding any missing Unicode combining-arrow glyphs (□) on mobile devices.
 */
function DynamicParallelogramPreview({ P, Q, alphaDeg, R }) {
  const safeP = Math.max(1, Math.min(80, Number.isFinite(P) ? P : 25));
  const safeQ = Math.max(1, Math.min(80, Number.isFinite(Q) ? Q : 20));
  const safeAlpha = Number.isFinite(alphaDeg) ? alphaDeg : 60;
  const rad = (safeAlpha * Math.PI) / 180;

  const px = safeP;
  const py = 0;
  const qx = safeQ * Math.cos(rad);
  const qy = safeQ * Math.sin(rad);
  const rx = px + qx;
  const ry = py + qy;

  const minX = Math.min(0, px, qx, rx) - 6;
  const maxX = Math.max(0, px, qx, rx) + 6;
  const minY = Math.min(0, py, qy, ry) - 6;
  const maxY = Math.max(0, py, qy, ry) + 6;
  const span = Math.max(maxX - minX, maxY - minY, 20);
  const scale = Math.min(180 / span, 95 / Math.max(maxY - minY, 10));

  const ox = 160 - ((minX + maxX) * 0.5) * scale;
  const oy = 68 + ((minY + maxY) * 0.5) * scale;

  const sx = (x) => ox + x * scale;
  const sy = (y) => oy - y * scale;

  return (
    <div className="glass-subtle flex flex-col items-center rounded-2xl p-2.5">
      <svg viewBox="0 0 320 128" className="h-24 w-full max-w-sm" aria-label="সামান্তরিক সূত্রের লাইভ চিত্র">
        <defs>
          <marker id="solverArrowP" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto">
            <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#0284c7" />
          </marker>
          <marker id="solverArrowQ" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto">
            <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#059669" />
          </marker>
          <marker id="solverArrowR" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#e11d48" />
          </marker>
        </defs>

        <polygon
          points={`${sx(0)},${sy(0)} ${sx(px)},${sy(py)} ${sx(rx)},${sy(ry)} ${sx(qx)},${sy(qy)}`}
          fill="rgba(14,165,233,0.08)"
          stroke="rgba(148,163,184,0.6)"
          strokeWidth="1.2"
          strokeDasharray="4 3"
        />
        <line x1={sx(0)} y1={sy(0)} x2={sx(px)} y2={sy(py)} stroke="#0284c7" strokeWidth="2.6" markerEnd="url(#solverArrowP)" />
        <line x1={sx(0)} y1={sy(0)} x2={sx(qx)} y2={sy(qy)} stroke="#059669" strokeWidth="2.6" markerEnd="url(#solverArrowQ)" />
        <line x1={sx(0)} y1={sy(0)} x2={sx(rx)} y2={sy(ry)} stroke="#e11d48" strokeWidth="3" strokeDasharray="5 3" markerEnd="url(#solverArrowR)" />
        <circle cx={sx(0)} cy={sy(0)} r="3.5" fill="#475569" />

        <text x={(sx(0) + sx(px)) * 0.5} y={sy(0) + 13} textAnchor="middle" fill="#0284c7" fontSize="10.5" fontWeight="700">
          P = {Number(safeP.toFixed(1))} N
        </text>
        <text x={sx(qx) - 6} y={sy(qy) - 6} textAnchor="end" fill="#059669" fontSize="10.5" fontWeight="700">
          Q = {Number(safeQ.toFixed(1))} N
        </text>
        <text x={sx(rx) + 6} y={sy(ry) + 4} textAnchor="start" fill="#e11d48" fontSize="10.5" fontWeight="700">
          R = {Number.isFinite(R) ? R.toFixed(1) : '—'} N
        </text>
      </svg>
    </div>
  );
}

export function ReverseSolverModal({
  isOpen,
  onClose,
  initialSolverId = null,
  onOpenLiveLab = null,
}) {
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
          throw new Error(`দয়া করে «${v.name}»-এর জন্য সঠিক সংখ্যা লিখুন।`);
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
      return { error: null, baseInputs, ...res };
    } catch (err) {
      return { error: err.message || 'গণনায় ত্রুটি ঘটেছে।', value: null, steps: [], baseInputs: {} };
    }
  }, [currentSolver, targetId, rawValues, unitSelections]);

  if (!isOpen) return null;

  const targetVarMeta = currentSolver.variables.find((v) => v.id === targetId);
  const formatDisplayLabel = (v) => (v.name.includes('(') ? v.name : `${v.name} (${v.id})`);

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
        {/* Header — Clear plain-Bengali explanation */}
        <div className="flex items-start justify-between gap-2.5 border-b border-slate-200/70 bg-white/55 px-3.5 py-3 dark:border-white/12 dark:bg-slate-900/45 sm:px-6 sm:py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-600 to-indigo-600 text-white shadow-sm">
              <Wand2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="reverse-solver-title"
                className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white sm:text-lg"
              >
                অজানা চলক ও সূত্র সলভার
              </h2>
              <p className="text-[11.5px] font-medium leading-snug text-slate-600 dark:text-slate-300 sm:text-xs">
                অঙ্কের জানা মানগুলো বসিয়ে যেকোনো অজানা রাশির মান ও ধাপে ধাপে সমাধান দেখুন
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {onOpenLiveLab && (
              <button
                type="button"
                onClick={() => {
                  onOpenLiveLab();
                  onClose();
                }}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-emerald-600 px-2.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 sm:px-3"
              >
                <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">লাইভ ল্যাবে দেখুন</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="সলভার বন্ধ করুন"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-700 transition-colors hover:bg-slate-200/60 dark:text-slate-200 dark:hover:bg-white/10"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Body Content */}
        <div className="glass-scroll min-h-0 flex-1 space-y-4 overflow-y-auto px-3.5 py-3.5 sm:px-6 sm:py-4">
          {/* 1. Formula Picker */}
          <div className="space-y-1.5">
            <label
              htmlFor="solver-select"
              className="block text-xs font-bold text-slate-800 dark:text-slate-200"
            >
              ১. সূত্র নির্বাচন করুন:
            </label>
            <select
              id="solver-select"
              value={selectedSolverId}
              onChange={(e) => setSelectedSolverId(e.target.value)}
              className="h-10.5 w-full rounded-xl border border-slate-300/80 bg-white/95 px-3 text-xs font-bold text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/25 dark:border-white/15 dark:bg-slate-800 dark:text-white sm:text-sm"
            >
              {REVERSE_SOLVERS.map((solver) => (
                <option key={solver.id} value={solver.id}>
                  {solver.title}
                </option>
              ))}
            </select>
          </div>

          {/* 2. Target Variable Selector */}
          <div className="space-y-1.5">
            <span className="block text-xs font-bold text-slate-800 dark:text-slate-200">
              ২. অঙ্কে কোনটি বের করতে হবে? (অজানা চলক বাছাই করুন):
            </span>
            <div className="flex flex-wrap gap-1.5">
              {currentSolver.variables.map((v) => {
                const active = targetId === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setTargetId(v.id)}
                    className={`inline-flex min-h-[36px] items-center rounded-xl px-3 text-xs font-bold transition-all ${
                      active
                        ? 'border border-sky-600 bg-gradient-to-r from-sky-600 to-indigo-600 text-white shadow-xs dark:border-sky-400 dark:from-sky-500 dark:to-indigo-500'
                        : 'glass-pill text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>{v.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Known Input Values & Clean Unit Switchers */}
          <div className="space-y-2">
            <span className="block text-xs font-bold text-slate-800 dark:text-slate-200">
              ৩. জানা মানগুলো দিন (প্রয়োজনে একক পরিবর্তন করুন):
            </span>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {currentSolver.variables
                .filter((v) => v.id !== targetId)
                .map((v) => {
                  const cat = UNIT_CONVERSIONS[v.type];
                  const currentUnit = unitSelections[v.id] || (cat ? Object.keys(cat.units)[0] : '');

                  return (
                    <div
                      key={v.id}
                      className="glass-subtle flex flex-col gap-1.5 rounded-xl p-2.5"
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <label
                          htmlFor={`var-input-${v.id}`}
                          className="truncate text-xs font-bold text-slate-900 dark:text-white"
                        >
                          {formatDisplayLabel(v)}
                        </label>
                        {cat && (
                          <div className="flex shrink-0 gap-1">
                            {Object.entries(cat.units).map(([uKey, uMeta]) => (
                              <button
                                key={uKey}
                                type="button"
                                onClick={() => handleUnitChange(v.id, uKey)}
                                title={uMeta.label}
                                className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold transition-colors ${
                                  currentUnit === uKey
                                    ? 'bg-sky-600 text-white'
                                    : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                }`}
                              >
                                {uKey}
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
                        className="h-9.5 w-full rounded-lg border border-slate-300/80 bg-white/95 px-2.5 text-sm font-semibold text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/25 dark:border-white/15 dark:bg-slate-800 dark:text-white"
                      />
                    </div>
                  );
                })}
            </div>
          </div>

          {/* 4. Instant Result + Relevant Visual + Step-by-Step Solution */}
          <div className="space-y-3 rounded-2xl border border-sky-200/80 bg-sky-50/75 p-3.5 dark:border-sky-400/25 dark:bg-sky-950/35 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-200/80 pb-2.5 dark:border-sky-400/20">
              <div>
                <span className="text-xs font-bold text-sky-800 dark:text-sky-300">
                  নির্ণেয় উত্তর ({targetVarMeta?.name}):
                </span>
                <p className="font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white sm:text-2xl">
                  {computedResult.error ? (
                    <span className="font-sans text-sm font-semibold text-rose-600 dark:text-rose-400">
                      {computedResult.error}
                    </span>
                  ) : (
                    <>
                      {computedResult.value !== null ? computedResult.value.toFixed(4) : '—'}{' '}
                      <span className="font-sans text-sm font-semibold text-slate-700 dark:text-slate-300">
                        {computedResult.unit}
                      </span>
                    </>
                  )}
                </p>
              </div>
            </div>

            {currentSolver.id === 'parallelogram-law' && !computedResult.error && (
              <DynamicParallelogramPreview
                P={targetId === 'P' ? computedResult.value : (computedResult.baseInputs?.P ?? Number(rawValues.P))}
                Q={targetId === 'Q' ? computedResult.value : (computedResult.baseInputs?.Q ?? Number(rawValues.Q))}
                alphaDeg={
                  targetId === 'alpha'
                    ? computedResult.value
                    : Number(rawValues.alpha ?? 60)
                }
                R={targetId === 'R' ? computedResult.value : (computedResult.baseInputs?.R ?? Number(rawValues.R))}
              />
            )}

            {!computedResult.error && Array.isArray(computedResult.steps) && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  ধাপে ধাপে সমাধান:
                </p>
                <ol className="space-y-2">
                  {computedResult.steps.map((step, idx) => (
                    <li
                      key={idx}
                      className="glass-card flex flex-col gap-1 rounded-xl p-2.5 text-xs sm:text-sm"
                    >
                      <span className="font-bold text-sky-900 dark:text-sky-200">
                        ধাপ {toBengaliNumber(idx + 1)}: {step.label}
                      </span>
                      <div className="overflow-x-auto text-center">
                        <FormulaRenderer
                          latex={step.latex}
                          label=""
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
