import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Compass,
  FlaskConical,
  GraduationCap,
  LineChart,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { toBengaliNumber } from '../data/subjects';
import { FormulaRenderer } from './FormulaRenderer';

const BAR_COLORS = [
  {
    fill: 'bg-sky-500 dark:bg-sky-400',
    text: 'text-sky-700 dark:text-sky-300',
    stroke: '#0284c7',
    svgFill: 'fill-sky-500 dark:fill-sky-400',
  },
  {
    fill: 'bg-indigo-500 dark:bg-indigo-400',
    text: 'text-indigo-700 dark:text-indigo-300',
    stroke: '#4f46e5',
    svgFill: 'fill-indigo-500 dark:fill-indigo-400',
  },
  {
    fill: 'bg-teal-500 dark:bg-teal-400',
    text: 'text-teal-700 dark:text-teal-300',
    stroke: '#0d9488',
    svgFill: 'fill-teal-500 dark:fill-teal-400',
  },
  {
    fill: 'bg-amber-500 dark:bg-amber-400',
    text: 'text-amber-700 dark:text-amber-300',
    stroke: '#d97706',
    svgFill: 'fill-amber-500 dark:fill-amber-400',
  },
];

function computeSliderStep(min, max) {
  const span = Math.abs(max - min);
  if (!Number.isFinite(span) || span === 0) return 1;
  if (span < 1e-25) return span / 100;
  if (span < 1e-8) return span / 100;
  if (span < 0.05) return 0.001;
  if (span < 0.5) return 0.01;
  if (span < 5) return 0.05;
  if (span < 20) return 0.1;
  if (span < 100) return 1;
  if (span < 1000) return 5;
  if (span < 10000) return 10;
  return Math.round(span / 100);
}

function formatNumeric(value) {
  if (!Number.isFinite(value)) return '0';
  const abs = Math.abs(value);
  if (abs === 0) return '0';
  if (abs < 1e-3 || abs >= 1e6) return value.toExponential(2);
  if (Number.isInteger(value)) return String(value);
  if (abs < 1) return Number(value.toFixed(3)).toString();
  if (abs < 20) return Number(value.toFixed(2)).toString();
  return Number(value.toFixed(1)).toString();
}

function getNormalizedPercent(value, min, max) {
  if (max <= min) return 50;
  const pct = ((value - min) / (max - min)) * 100;
  return Math.max(0, Math.min(100, pct));
}

function buildInitialValues(variables) {
  const obj = {};
  for (const v of variables) {
    obj[v.symbol] = v.defaultVal;
  }
  return obj;
}

/**
 * Tab 1: Interactive Variable Sandbox with live sliders, visual magnitude bars & Reset.
 */
function SimulationTab({ topic, values, onChange, onReset }) {
  const variables = topic.variables ?? [];

  const meanScale = useMemo(() => {
    if (!variables.length) return 0;
    const total = variables.reduce(
      (sum, v) => sum + getNormalizedPercent(values[v.symbol] ?? v.defaultVal, v.min, v.max),
      0
    );
    return Math.round(total / variables.length);
  }, [variables, values]);

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Interactive Stage: Magnitude Visualization */}
      <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-950/60 lg:col-span-7 sm:p-6">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-slate-50">
                চলকের স্কেল ভিজ্যুয়ালাইজার
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                স্লাইডার পরিবর্তন করে প্রতিটি রাশির আপেক্ষিক মান পর্যবেক্ষণ করুন
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                গড় স্কেল মাত্রা
              </p>
              <p className="font-mono text-xl font-semibold tabular-nums text-sky-700 dark:text-sky-300">
                {toBengaliNumber(meanScale)}%
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-5">
            {variables.map((variable, index) => {
              const color = BAR_COLORS[index % BAR_COLORS.length];
              const current = values[variable.symbol] ?? variable.defaultVal;
              const pct = getNormalizedPercent(current, variable.min, variable.max);

              return (
                <div key={variable.symbol} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <span className={`font-mono font-semibold ${color.text}`}>
                        {variable.symbol}
                      </span>
                      <span className="ml-2 text-slate-700 dark:text-slate-300">
                        {variable.name}
                      </span>
                    </div>
                    <span className="shrink-0 font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-50">
                      {formatNumeric(current)}{' '}
                      <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                        {variable.unit}
                      </span>
                    </span>
                  </div>

                  <div className="relative h-4 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all duration-150 ${color.fill}`}
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>

                  <div className="flex justify-between font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                    <span>
                      সর্বনিম্ন: {formatNumeric(variable.min)} {variable.unit}
                    </span>
                    <span>{toBengaliNumber(Math.round(pct))}%</span>
                    <span>
                      সর্বোচ্চ: {formatNumeric(variable.max)} {variable.unit}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
          <p className="text-xs text-slate-600 dark:text-slate-400">
            এই টপিকের জন্য বিশেষায়িত HTML5 ক্যানভাস সিমুলেশন পরবর্তী ধাপে যুক্ত হবে।
          </p>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 dark:text-sky-300">
            <Activity className="h-3.5 w-3.5" aria-hidden="true" />
            <span>স্যান্ডবক্স সচল</span>
          </span>
        </div>
      </div>

      {/* Control Deck: Touch-friendly Range Sliders */}
      <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5 sm:p-6">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3.5 dark:border-slate-800">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
            রাশি নিয়ন্ত্রণ প্যানেল
          </h3>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>রিসেট করুন</span>
          </button>
        </div>

        <div className="mt-5 flex-1 space-y-5">
          {variables.map((variable, index) => {
            const color = BAR_COLORS[index % BAR_COLORS.length];
            const current = values[variable.symbol] ?? variable.defaultVal;
            const step = computeSliderStep(variable.min, variable.max);
            const sliderId = `sim-slider-${topic.id}-${index}`;

            return (
              <div key={variable.symbol} className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={sliderId}
                    className="text-sm font-medium text-slate-800 dark:text-slate-200"
                  >
                    <span className={`font-mono font-semibold ${color.text}`}>
                      {variable.symbol}
                    </span>{' '}
                    — {variable.name}
                  </label>
                  <span className="shrink-0 rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-slate-900 dark:bg-slate-800 dark:text-slate-100">
                    {formatNumeric(current)} {variable.unit}
                  </span>
                </div>

                <input
                  id={sliderId}
                  type="range"
                  min={variable.min}
                  max={variable.max}
                  step={step}
                  value={current}
                  onChange={(e) => onChange(variable.symbol, parseFloat(e.target.value))}
                  className="h-2.5 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-sky-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:bg-slate-700 dark:accent-sky-400"
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/**
 * Tab 2: Step-by-step Formula Breakdown.
 */
function FormulaTab({ topic }) {
  const variables = topic.variables ?? [];
  const totalSteps = variables.length + 2; // Step 1: equation, 2..N+1: variables, last: concept summary
  const [revealedCount, setRevealedCount] = useState(1);

  useEffect(() => {
    setRevealedCount(1);
  }, [topic.id]);

  const canRevealMore = revealedCount < totalSteps;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-bold text-slate-900 dark:text-slate-50">
            ধাপে ধাপে সূত্র বিশ্লেষণ
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            প্রকাশিত ধাপ: {toBengaliNumber(revealedCount)} / {toBengaliNumber(totalSteps)}টি
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {revealedCount > 1 && (
            <button
              type="button"
              onClick={() => setRevealedCount(1)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>আবার শুরু</span>
            </button>
          )}
          {canRevealMore && (
            <button
              type="button"
              onClick={() => setRevealedCount(totalSteps)}
              className="inline-flex min-h-[40px] items-center rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              সব ধাপ দেখুন
            </button>
          )}
        </div>
      </div>

      {/* Step 1: Main Formula */}
      <div className="rounded-2xl border border-sky-200/80 bg-sky-50/50 p-5 dark:border-sky-900/70 dark:bg-sky-950/25">
        <p className="text-xs font-semibold text-sky-700 dark:text-sky-300">
          ধাপ {toBengaliNumber(1)} · মূল সমীকরণ
        </p>
        <div className="mt-3">
          <FormulaRenderer html={topic.formulaHtml} label="" />
        </div>
      </div>

      {/* Steps 2..N+1: Individual Variables */}
      {variables.slice(0, Math.max(0, revealedCount - 1)).map((variable, idx) => (
        <div
          key={variable.symbol}
          className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between sm:p-5"
        >
          <div className="flex items-start gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 font-mono text-base font-bold text-slate-900 dark:bg-slate-800 dark:text-slate-50">
              {variable.symbol}
            </span>
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                ধাপ {toBengaliNumber(idx + 2)} · রাশির পরিচয়
              </p>
              <h4 className="mt-0.5 text-[15px] font-bold text-slate-900 dark:text-slate-50">
                {variable.name}
              </h4>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                সাধারণ মান: <span className="font-mono font-semibold">{formatNumeric(variable.defaultVal)}</span>{' '}
                {variable.unit} · ব্যাপ্তি: {formatNumeric(variable.min)} থেকে {formatNumeric(variable.max)} {variable.unit}
              </p>
            </div>
          </div>

          <div className="shrink-0 sm:text-right">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">SI / প্রচলিত একক</p>
            <p className="font-mono text-sm font-semibold text-sky-700 dark:text-sky-300">
              {variable.unit}
            </p>
          </div>
        </div>
      ))}

      {/* Final step: Synthesis */}
      {revealedCount >= totalSteps && (
        <div className="rounded-2xl border border-emerald-200/90 bg-emerald-50/60 p-5 dark:border-emerald-900/70 dark:bg-emerald-950/25">
          <div className="flex items-start gap-3">
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
            <div>
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                ধাপ {toBengaliNumber(totalSteps)} · সারসংক্ষেপ
              </p>
              <p className="mt-1 text-[15px] leading-relaxed text-slate-800 dark:text-slate-200">
                {topic.shortDesc}
              </p>
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                পরীক্ষায় গাণিতিক সমস্যা সমাধানের সময় সবগুলো রাশির একক একই পদ্ধতিতে (SI এককে) রূপান্তর করে সূত্রটিতে মান বসাতে হয়।
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Next step CTA */}
      {canRevealMore && (
        <button
          type="button"
          onClick={() => setRevealedCount((prev) => Math.min(totalSteps, prev + 1))}
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-6 py-3 text-[15px] font-semibold text-white transition-colors hover:bg-sky-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 active:scale-[0.99] sm:w-auto"
        >
          <span>পরবর্তী ধাপ (Next Step)</span>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/**
 * Tab 3: 3 expandable accordion cards ("কী হচ্ছে?", "কীভাবে হচ্ছে?", "কেন হচ্ছে?").
 */
function WhyHowTab({ topic }) {
  const [openKey, setOpenKey] = useState('what');
  const variableNames = (topic.variables ?? []).map((v) => `${v.name} (${v.symbol})`).join(', ');
  const firstVar = topic.variables?.[0];
  const isChemistry = String(topic.paperId ?? '').startsWith('chemistry');

  const sections = [
    {
      key: 'what',
      title: 'কী হচ্ছে?',
      subtitle: 'মূল ধারণা ও ভৌত বা রাসায়নিক ঘটনা',
      body: `${topic.title} অধ্যায় “${topic.chapterTitle ?? ''}”-এর একটি গুরুত্বপূর্ণ ভিত্তি। ${topic.shortDesc} এই নীতিতে প্রধানত ${variableNames} রাশিগুলো একসাথে একটি নির্দিষ্ট সম্পর্ক বজায় রাখে।`,
    },
    {
      key: 'how',
      title: 'কীভাবে হচ্ছে?',
      subtitle: 'চলকগুলোর পারস্পরিক পরিবর্তন ও প্রভাব',
      body: firstVar
        ? `“লাইভ সিমুলেশন” ট্যাবে ${firstVar.name} (${firstVar.symbol}) বা অন্য যেকোনো রাশির মান বাড়ালে বা কমালে সমীকরণের ভারসাম্য পরিবর্তিত হয়। গাণিতিকভাবে সবগুলো রাশির একক (যেমন ${firstVar.unit}) সঠিক রেখে হিসাব করলে প্রকৃত পরিবর্তনটি পরিমাপ করা যায়।`
        : 'প্রতিটি রাশির মান ধাপে ধাপে পরিবর্তন করে সিস্টেমটির প্রতিক্রিয়া ও গাণিতিক সম্পর্ক পর্যবেক্ষণ করা যায়।',
    },
    {
      key: 'why',
      title: 'কেন হচ্ছে?',
      subtitle: isChemistry ? 'আণবিক ও রাসায়নিক কারণ' : 'মৌলিক ভৌত সূত্র ও কারণ',
      body: isChemistry
        ? `রসায়নের এই প্রক্রিয়াটি শক্তির সংরক্ষণ, কণার সংঘর্ষ, ঘনমাত্রা এবং সাম্যাবস্থার মৌলিক নিয়ম মেনে চলে। তাই নির্দিষ্ট তাপমাত্রা ও চাপে “${topic.title}” এর সমীকরণটি নির্ভরযোগ্য পূর্বাভাস দিতে সক্ষম।`
        : `পদার্থবিজ্ঞানের মৌলিক সংরক্ষণ সূত্র ও প্রাকৃতিক নিয়মের কারণেই “${topic.title}” সম্পর্কটি সর্বত্র একইভাবে কাজ করে। এটি পরীক্ষাগারে পাওয়া পর্যবেক্ষণকে নির্ভুল গাণিতিক রূপ দেয়।`,
    },
  ];

  return (
    <div className="space-y-3">
      {sections.map((section, idx) => {
        const isOpen = openKey === section.key;
        return (
          <div
            key={section.key}
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
          >
            <button
              type="button"
              onClick={() => setOpenKey(isOpen ? '' : section.key)}
              aria-expanded={isOpen}
              className="flex min-h-[64px] w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-500 dark:hover:bg-slate-800/60"
            >
              <div className="flex items-center gap-3.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 font-mono text-sm font-semibold text-sky-700 dark:bg-sky-950/70 dark:text-sky-300">
                  {toBengaliNumber(idx + 1)}
                </span>
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
                    {section.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{section.subtitle}</p>
                </div>
              </div>
              {isOpen ? (
                <ChevronDown className="h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
              ) : (
                <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
              )}
            </button>

            {isOpen && (
              <div className="border-t border-slate-100 px-5 pb-5 pt-4 text-[15px] leading-relaxed text-slate-700 dark:border-slate-800 dark:text-slate-300">
                <p>{section.body}</p>
                {section.key === 'how' && topic.variables?.length > 0 && (
                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    {topic.variables.map((v) => (
                      <div
                        key={v.symbol}
                        className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs dark:bg-slate-800/60"
                      >
                        <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                          {v.symbol}
                        </span>{' '}
                        <span className="text-slate-600 dark:text-slate-300">
                          ({v.name}): {formatNumeric(v.min)} – {formatNumeric(v.max)} {v.unit}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/**
 * Tab 4: Interactive Data Logger with Observation Table + auto-updating SVG line/bar chart.
 */
function PracticalTab({ topic, values, onChange }) {
  const variables = topic.variables ?? [];
  const [readings, setReadings] = useState([]);
  const [chartType, setChartType] = useState('line');
  const [selectedSymbol, setSelectedSymbol] = useState(variables[0]?.symbol ?? '');

  useEffect(() => {
    setReadings([]);
    setSelectedSymbol(topic.variables?.[0]?.symbol ?? '');
  }, [topic.id, topic.variables]);

  const activeVar = variables.find((v) => v.symbol === selectedSymbol) ?? variables[0];

  const handleRecord = () => {
    const snapshot = { id: Date.now(), ...values };
    setReadings((prev) => [...prev, snapshot]);
  };

  const handleRemoveRow = (id) => {
    setReadings((prev) => prev.filter((row) => row.id !== id));
  };

  // SVG chart dimensions
  const chartW = 560;
  const chartH = 220;
  const padL = 52;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;

  const seriesValues = readings.map((r) => (activeVar ? Number(r[activeVar.symbol]) : 0));
  const rawMin = activeVar ? Math.min(activeVar.min, ...seriesValues) : 0;
  const rawMax = activeVar ? Math.max(activeVar.max, ...seriesValues) : 1;
  const span = rawMax - rawMin || 1;

  const getY = (val) => padT + innerH - ((val - rawMin) / span) * innerH;
  const getX = (idx) => {
    if (readings.length <= 1) return padL + innerW / 2;
    return padL + (idx / (readings.length - 1)) * innerW;
  };

  const linePath = readings
    .map((r, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(Number(r[activeVar.symbol])).toFixed(1)}`)
    .join(' ');

  return (
    <div className="space-y-6">
      {/* Quick Adjust & Record Panel */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60 sm:p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {variables.map((v, idx) => {
            const current = values[v.symbol] ?? v.defaultVal;
            const step = computeSliderStep(v.min, v.max);
            const id = `lab-slider-${topic.id}-${idx}`;
            return (
              <div key={v.symbol} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label htmlFor={id} className="font-medium text-slate-700 dark:text-slate-300">
                    <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {v.symbol}
                    </span>{' '}
                    ({v.name})
                  </label>
                  <span className="font-mono font-semibold tabular-nums text-sky-700 dark:text-sky-300">
                    {formatNumeric(current)} {v.unit}
                  </span>
                </div>
                <input
                  id={id}
                  type="range"
                  min={v.min}
                  max={v.max}
                  step={step}
                  value={current}
                  onChange={(e) => onChange(v.symbol, parseFloat(e.target.value))}
                  className="h-2 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-sky-600 dark:bg-slate-700 dark:accent-sky-400"
                />
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleRecord}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>রিডিং নিন (Record Reading)</span>
          </button>

          {readings.length > 0 && (
            <button
              type="button"
              onClick={() => setReadings([])}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>টেবিল পরিষ্কার করুন</span>
            </button>
          )}
        </div>
      </div>

      {/* Auto-updating SVG Chart */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
              পর্যবেক্ষণ লেখচিত্র
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              রেকর্ডকৃত মান: {toBengaliNumber(readings.length)}টি রিডিং
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {variables.length > 1 && (
              <select
                value={activeVar?.symbol ?? ''}
                onChange={(e) => setSelectedSymbol(e.target.value)}
                aria-label="লেখচিত্রের রাশি নির্বাচন করুন"
                className="h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {variables.map((v) => (
                  <option key={v.symbol} value={v.symbol}>
                    {v.symbol} — {v.name}
                  </option>
                ))}
              </select>
            )}

            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setChartType('line')}
                aria-label="লাইন চার্ট"
                className={`inline-flex min-h-[36px] items-center gap-1 rounded-md px-2.5 text-xs font-medium transition-colors ${
                  chartType === 'line'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <LineChart className="h-3.5 w-3.5" aria-hidden="true" />
                <span>লাইন</span>
              </button>
              <button
                type="button"
                onClick={() => setChartType('bar')}
                aria-label="বার চার্ট"
                className={`inline-flex min-h-[36px] items-center gap-1 rounded-md px-2.5 text-xs font-medium transition-colors ${
                  chartType === 'bar'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>বার</span>
              </button>
            </div>
          </div>
        </div>

        {readings.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
            লেখচিত্র দেখতে স্লাইডার পরিবর্তন করে উপরের <strong className="font-semibold text-slate-700 dark:text-slate-200">“রিডিং নিন”</strong> বাটনে ক্লিক করুন।
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="h-56 w-full min-w-[320px]"
              role="img"
              aria-label={`${activeVar?.name ?? ''} বনাম পর্যবেক্ষণ নম্বর লেখচিত্র`}
            >
              {/* Horizontal gridlines & Y ticks */}
              {[0, 0.5, 1].map((t) => {
                const y = padT + innerH * (1 - t);
                const labelVal = rawMin + span * t;
                return (
                  <g key={t}>
                    <line
                      x1={padL}
                      x2={chartW - padR}
                      y1={y}
                      y2={y}
                      className="stroke-slate-200 dark:stroke-slate-800"
                      strokeWidth="1"
                      strokeDasharray={t === 0 ? undefined : '4 4'}
                    />
                    <text
                      x={padL - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-500 font-mono text-[10px] dark:fill-slate-400"
                    >
                      {formatNumeric(labelVal)}
                    </text>
                  </g>
                );
              })}

              {/* Line or Bar plot */}
              {chartType === 'line' ? (
                <>
                  {readings.length > 1 && (
                    <path
                      d={linePath}
                      fill="none"
                      stroke="#0284c7"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                  {readings.map((r, i) => {
                    const x = getX(i);
                    const y = getY(Number(r[activeVar.symbol]));
                    return (
                      <g key={r.id}>
                        <circle
                          cx={x}
                          cy={y}
                          r="5"
                          className="fill-sky-600 stroke-white dark:fill-sky-400 dark:stroke-slate-900"
                          strokeWidth="2"
                        />
                        <text
                          x={x}
                          y={chartH - 12}
                          textAnchor="middle"
                          className="fill-slate-500 font-mono text-[10px] dark:fill-slate-400"
                        >
                          #{toBengaliNumber(i + 1)}
                        </text>
                      </g>
                    );
                  })}
                </>
              ) : (
                readings.map((r, i) => {
                  const slotW = innerW / readings.length;
                  const barW = Math.min(44, Math.max(12, slotW * 0.56));
                  const x = padL + slotW * i + (slotW - barW) / 2;
                  const y = getY(Number(r[activeVar.symbol]));
                  const h = Math.max(4, padT + innerH - y);
                  return (
                    <g key={r.id}>
                      <rect
                        x={x}
                        y={y}
                        width={barW}
                        height={h}
                        rx="6"
                        className="fill-sky-500 dark:fill-sky-400"
                      />
                      <text
                        x={x + barW / 2}
                        y={chartH - 12}
                        textAnchor="middle"
                        className="fill-slate-500 font-mono text-[10px] dark:fill-slate-400"
                      >
                        #{toBengaliNumber(i + 1)}
                      </text>
                    </g>
                  );
                })
              )}
            </svg>
          </div>
        )}
      </div>

      {/* Observation Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 px-4 py-3 dark:border-slate-800 sm:px-5">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
            পর্যবেক্ষণ ছক
          </h3>
        </div>
        {readings.length === 0 ? (
          <p className="px-5 py-6 text-center text-sm text-slate-500 dark:text-slate-400">
            এখনো কোনো রিডিং যুক্ত করা হয়নি।
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
                <tr>
                  <th className="px-4 py-3">ক্রম</th>
                  {variables.map((v) => (
                    <th key={v.symbol} className="px-4 py-3 font-mono">
                      {v.symbol} ({v.unit})
                    </th>
                  ))}
                  <th className="px-4 py-3 text-right">মুছুন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {readings.map((row, index) => (
                  <tr key={row.id} className="text-slate-800 dark:text-slate-200">
                    <td className="px-4 py-2.5 font-mono font-medium tabular-nums">
                      #{toBengaliNumber(index + 1)}
                    </td>
                    {variables.map((v) => (
                      <td key={v.symbol} className="px-4 py-2.5 font-mono tabular-nums">
                        {formatNumeric(Number(row[v.symbol]))}
                      </td>
                    ))}
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleRemoveRow(row.id)}
                        aria-label={`রিডিং ${index + 1} মুছুন`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Tab 5: Real-world context and HSC exam relevance.
 */
function ApplicationTab({ topic }) {
  const isChemistry = String(topic.paperId ?? '').startsWith('chemistry');

  const cards = [
    {
      icon: Compass,
      title: 'দৈনন্দিন ও বাস্তব প্রয়োগ',
      text: isChemistry
        ? `“${topic.title}” ধারণাটি ওষুধ শিল্প, খাদ্য সংরক্ষণ, পানি বিশুদ্ধকরণ, পরিবেশ পর্যবেক্ষণ ও শিল্প-কারখানায় রাসায়নিক প্রক্রিয়া নিয়ন্ত্রণে সরাসরি ব্যবহৃত হয়।`
        : `“${topic.title}” নীতিটি প্রকৌশল, পরিবহন, বৈদ্যুতিক যন্ত্রপাতি, যোগাযোগ ব্যবস্থা ও আধুনিক প্রযুক্তির নকশায় অপরিহার্যভাবে ব্যবহৃত হয়।`,
    },
    {
      icon: FlaskConical,
      title: 'ল্যাব ও ব্যবহারিক গুরুত্ব',
      text: `HSC ব্যবহারিক পরীক্ষায় “${topic.chapterTitle ?? ''}” অধ্যায় থেকে সঠিক পাঠ গ্রহণ, একক রূপান্তর এবং লেখচিত্র বিশ্লেষণের জন্য এই সূত্রের স্পষ্ট ধারণা থাকা জরুরি।`,
    },
    {
      icon: GraduationCap,
      title: 'HSC বোর্ড পরীক্ষার প্রস্তুতি',
      text: `সৃজনশীল (গ ও ঘ) এবং বহুনির্বাচনি (MCQ) প্রশ্নে এই টপিক থেকে সাধারণত ${(topic.variables ?? [])
        .map((v) => v.symbol)
        .join(', ')} সম্পর্কিত গাণিতিক সমস্যা ও একক পরিবর্তন যাচাই করা হয়।`,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-slate-50">
              {topic.title} — বাস্তব প্রয়োগ ও গুরুত্ব
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {topic.shortDesc}
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.title}
              className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <h4 className="font-display mt-3.5 text-base font-bold text-slate-900 dark:text-slate-50">
                {card.title}
              </h4>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                {card.text}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Smart 5-tab interactive fallback sandbox used whenever customLabRegistry[topic.id] is not yet registered.
 */
export function UniversalSandbox({ topic, activeTab }) {
  const [values, setValues] = useState(() => buildInitialValues(topic.variables ?? []));

  useEffect(() => {
    setValues(buildInitialValues(topic.variables ?? []));
  }, [topic.id, topic.variables]);

  const handleChange = (symbol, nextValue) => {
    if (!Number.isFinite(nextValue)) return;
    setValues((prev) => ({ ...prev, [symbol]: nextValue }));
  };

  const handleReset = () => {
    setValues(buildInitialValues(topic.variables ?? []));
  };

  switch (activeTab) {
    case 'simulation':
      return (
        <SimulationTab
          topic={topic}
          values={values}
          onChange={handleChange}
          onReset={handleReset}
        />
      );
    case 'formula':
      return <FormulaTab topic={topic} />;
    case 'why':
      return <WhyHowTab topic={topic} />;
    case 'practical':
      return <PracticalTab topic={topic} values={values} onChange={handleChange} />;
    case 'application':
      return <ApplicationTab topic={topic} />;
    default:
      return (
        <SimulationTab
          topic={topic}
          values={values}
          onChange={handleChange}
          onReset={handleReset}
        />
      );
  }
}
