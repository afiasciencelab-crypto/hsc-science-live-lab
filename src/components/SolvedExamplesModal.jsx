import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  FlaskConical,
  Search,
  X,
} from 'lucide-react';
import { getExamplesByTopicId, SOLVED_EXAMPLES } from '../data/solvedExamples';
import { toBengaliNumber } from '../data/subjects';
import { getTopicById } from '../data/syllabusData';
import { evaluateTopicFormula } from '../utils/formulaEvaluator';
import { FormulaRenderer } from './FormulaRenderer';
import { RichMathText } from './RichMathText';

/**
 * Crisp labeled textbook SVG diagrams for key geometry/physics/chemistry problems.
 */
function SolvedDiagram({ type }) {
  if (!type) return null;

  return (
    <div className="my-3.5 flex justify-center rounded-xl border border-slate-200 bg-slate-50/75 p-3 dark:border-slate-800 dark:bg-slate-900/70">
      {type === 'vector-120' && (
        <svg viewBox="0 0 300 155" className="h-36 w-full max-w-[300px]" aria-label="১২০° কোণে ভেক্টর লব্ধি চিত্র">
          <line x1="88" y1="125" x2="215" y2="125" stroke="#0284c7" strokeWidth="2.6" />
          <polygon points="215,125 206,120 206,130" fill="#0284c7" />
          <line x1="88" y1="125" x2="36" y2="45" stroke="#059669" strokeWidth="2.6" />
          <polygon points="36,45 45,49 38,56" fill="#059669" />
          <line x1="88" y1="125" x2="163" y2="45" stroke="#e11d48" strokeWidth="2.8" />
          <polygon points="163,45 153,48 160,56" fill="#e11d48" />
          <line x1="36" y1="45" x2="163" y2="45" stroke="#94a3b8" strokeWidth="1.4" strokeDasharray="4 3" />
          <line x1="215" y1="125" x2="163" y2="45" stroke="#94a3b8" strokeWidth="1.4" strokeDasharray="4 3" />
          <path d="M115 125 A 26 26 0 0 0 74 103" fill="none" stroke="#f59e0b" strokeWidth="2" />
          <text x="68" y="96" fontSize="11" fontWeight="700" fill="#d97706">α = 120°</text>
          <text x="148" y="142" fontSize="11" fontWeight="700" fill="#0284c7">P = 5 N</text>
          <text x="18" y="88" fontSize="11" fontWeight="700" fill="#059669">Q = 8 N</text>
          <text x="132" y="76" fontSize="12" fontWeight="700" fill="#e11d48">R = 7 N</text>
          <text x="122" y="116" fontSize="10" fontWeight="600" fill="#e11d48">θ = 81.8°</text>
        </svg>
      )}

      {type === 'river-boat' && (
        <svg viewBox="0 0 300 155" className="h-36 w-full max-w-[300px]" aria-label="সোজাসুজি নদী পারাপার চিত্র">
          <rect x="20" y="34" width="260" height="86" rx="4" fill="#e0f2fe" fillOpacity="0.65" stroke="#38bdf8" strokeWidth="1.5" />
          <line x1="20" y1="34" x2="280" y2="34" stroke="#0f766e" strokeWidth="2.5" />
          <line x1="20" y1="120" x2="280" y2="120" stroke="#0f766e" strokeWidth="2.5" />
          <line x1="150" y1="120" x2="150" y2="38" stroke="#e11d48" strokeWidth="2.4" strokeDasharray="5 3" />
          <polygon points="150,36 145,45 155,45" fill="#e11d48" />
          <line x1="150" y1="120" x2="215" y2="120" stroke="#0284c7" strokeWidth="2.6" />
          <polygon points="216,120 208,115 208,125" fill="#0284c7" />
          <line x1="150" y1="120" x2="105" y2="42" stroke="#4f46e5" strokeWidth="2.6" />
          <polygon points="104,40 112,45 103,50" fill="#4f46e5" />
          <path d="M174 120 A 24 24 0 0 0 138 99" fill="none" stroke="#f59e0b" strokeWidth="1.8" />
          <text x="166" y="102" fontSize="10.5" fontWeight="700" fill="#d97706">α = 120°</text>
          <text x="86" y="84" fontSize="10.5" fontWeight="700" fill="#4f46e5">v = 6 km/h</text>
          <text x="180" y="138" fontSize="10.5" fontWeight="700" fill="#0284c7">স্রোত u = 3</text>
          <text x="157" y="64" fontSize="10.5" fontWeight="700" fill="#e11d48">d = 500 m</text>
          <text x="142" y="25" fontSize="10" fontWeight="700" fill="#0f766e">বিপরীত পাড় (A)</text>
        </svg>
      )}

      {type === 'rain-umbrella' && (
        <svg viewBox="0 0 280 155" className="h-36 w-full max-w-[280px]" aria-label="বৃষ্টি ও ছাতার আপেক্ষিক বেগ চিত্র">
          <line x1="145" y1="22" x2="145" y2="112" stroke="#0284c7" strokeWidth="2.6" />
          <polygon points="145,114 140,105 150,105" fill="#0284c7" />
          <line x1="145" y1="22" x2="78" y2="22" stroke="#059669" strokeWidth="2.6" />
          <polygon points="76,22 85,17 85,27" fill="#059669" />
          <line x1="145" y1="22" x2="78" y2="112" stroke="#e11d48" strokeWidth="2.8" />
          <polygon points="77,114 86,109 78,103" fill="#e11d48" />
          <line x1="78" y1="22" x2="78" y2="112" stroke="#94a3b8" strokeWidth="1.4" strokeDasharray="4 3" />
          <line x1="78" y1="112" x2="145" y2="112" stroke="#94a3b8" strokeWidth="1.4" strokeDasharray="4 3" />
          <text x="152" y="72" fontSize="11" fontWeight="700" fill="#0284c7">vᵣ = 8 m/s</text>
          <text x="92" y="15" fontSize="11" fontWeight="700" fill="#059669">−vₘ = 6 m/s</text>
          <text x="64" y="132" fontSize="11" fontWeight="700" fill="#e11d48">vᵣₘ = 10 m/s</text>
          <text x="122" y="64" fontSize="10.5" fontWeight="700" fill="#d97706">θ ≈ 36.9°</text>
        </svg>
      )}

      {type === 'projectile' && (
        <svg viewBox="0 0 300 155" className="h-36 w-full max-w-[300px]" aria-label="প্রাসের গতিপথ চিত্র">
          <line x1="25" y1="125" x2="275" y2="125" stroke="#475569" strokeWidth="2.2" />
          <path d="M 38 125 Q 150 15 262 125" fill="none" stroke="#0284c7" strokeWidth="2.6" />
          <line x1="150" y1="70" x2="150" y2="125" stroke="#e11d48" strokeWidth="1.8" strokeDasharray="4 3" />
          <line x1="38" y1="125" x2="88" y2="75" stroke="#f59e0b" strokeWidth="2.4" />
          <polygon points="89,74 80,76 86,83" fill="#f59e0b" />
          <circle cx="150" cy="70" r="4" fill="#e11d48" />
          <text x="62" y="114" fontSize="10.5" fontWeight="700" fill="#d97706">θ = 30°</text>
          <text x="48" y="68" fontSize="10.5" fontWeight="700" fill="#d97706">v₀ = 40 m/s</text>
          <text x="156" y="96" fontSize="10.5" fontWeight="700" fill="#e11d48">H = 20.4 m</text>
          <text x="128" y="142" fontSize="11" fontWeight="700" fill="#0284c7">পাল্লা R = 141.4 m</text>
        </svg>
      )}

      {type === 'banking' && (
        <svg viewBox="0 0 280 150" className="h-36 w-full max-w-[280px]" aria-label="রাস্তার ব্যাংকিং কোণ চিত্র">
          <line x1="30" y1="125" x2="250" y2="125" stroke="#64748b" strokeWidth="2" />
          <line x1="30" y1="125" x2="240" y2="62" stroke="#0284c7" strokeWidth="3" />
          <rect x="120" y="74" width="44" height="22" rx="4" fill="#fb923c" stroke="#c2410c" strokeWidth="2" transform="rotate(-16.5 142 85)" />
          <line x1="142" y1="84" x2="142" y2="132" stroke="#475569" strokeWidth="2" />
          <line x1="142" y1="84" x2="128" y2="34" stroke="#059669" strokeWidth="2.4" />
          <text x="115" y="42" fontSize="10.5" fontWeight="700" fill="#059669">N</text>
          <text x="148" y="120" fontSize="10.5" fontWeight="700" fill="#475569">mg</text>
          <text x="72" y="118" fontSize="11" fontWeight="700" fill="#0284c7">θ = 22.2°</text>
        </svg>
      )}

      {type === 'satellite' && (
        <svg viewBox="0 0 280 150" className="h-36 w-full max-w-[280px]" aria-label="কৃত্রিম উপগ্রহের কক্ষপথ চিত্র">
          <circle cx="140" cy="75" r="56" fill="none" stroke="#6366f1" strokeWidth="2" strokeDasharray="5 3" />
          <circle cx="140" cy="75" r="32" fill="#38bdf8" stroke="#0284c7" strokeWidth="2" />
          <circle cx="196" cy="75" r="6" fill="#f59e0b" stroke="#b45309" strokeWidth="1.5" />
          <line x1="140" y1="75" x2="172" y2="75" stroke="#0f172a" strokeWidth="1.6" />
          <line x1="172" y1="75" x2="190" y2="75" stroke="#e11d48" strokeWidth="1.8" />
          <text x="148" y="70" fontSize="10" fontWeight="700" fill="#0f172a">R</text>
          <text x="176" y="70" fontSize="10" fontWeight="700" fill="#e11d48">h</text>
          <text x="206" y="78" fontSize="10.5" fontWeight="700" fill="#d97706">v = 7.57 km/s</text>
        </svg>
      )}

      {type === 'coulomb' && (
        <svg viewBox="0 0 280 120" className="h-28 w-full max-w-[280px]" aria-label="কুলম্বের বলের চিত্র">
          <line x1="65" y1="60" x2="215" y2="60" stroke="#64748b" strokeWidth="2" strokeDasharray="4 3" />
          <line x1="65" y1="60" x2="28" y2="60" stroke="#e11d48" strokeWidth="2.4" />
          <polygon points="26,60 35,55 35,65" fill="#e11d48" />
          <line x1="215" y1="60" x2="252" y2="60" stroke="#e11d48" strokeWidth="2.4" />
          <polygon points="254,60 245,55 245,65" fill="#e11d48" />
          <circle cx="65" cy="60" r="14" fill="#fecdd3" stroke="#e11d48" strokeWidth="2" />
          <circle cx="215" cy="60" r="14" fill="#fecdd3" stroke="#e11d48" strokeWidth="2" />
          <text x="53" y="64" fontSize="10" fontWeight="700" fill="#be123c">+q₁</text>
          <text x="203" y="64" fontSize="10" fontWeight="700" fill="#be123c">+q₂</text>
          <text x="115" y="50" fontSize="11" fontWeight="700" fill="#0284c7">r = 30 cm</text>
          <text x="16" y="45" fontSize="10.5" fontWeight="700" fill="#e11d48">F</text>
          <text x="242" y="45" fontSize="10.5" fontWeight="700" fill="#e11d48">F</text>
        </svg>
      )}

      {type === 'circuit' && (
        <svg viewBox="0 0 280 140" className="h-32 w-full max-w-[280px]" aria-label="শ্রেণি রোধের বর্তনী চিত্র">
          <rect x="45" y="32" width="190" height="82" fill="none" stroke="#334155" strokeWidth="2.2" />
          <rect x="85" y="22" width="42" height="20" rx="3" fill="#bae6fd" stroke="#0284c7" strokeWidth="2" />
          <rect x="160" y="22" width="42" height="20" rx="3" fill="#fde68a" stroke="#d97706" strokeWidth="2" />
          <rect x="122" y="102" width="36" height="22" rx="4" fill="#e0e7ff" stroke="#4f46e5" strokeWidth="2" />
          <text x="95" y="36" fontSize="10.5" fontWeight="700" fill="#0369a1">4 Ω</text>
          <text x="170" y="36" fontSize="10.5" fontWeight="700" fill="#b45309">2 Ω</text>
          <text x="128" y="117" fontSize="10.5" fontWeight="700" fill="#4338ca">12 V</text>
          <text x="24" y="76" fontSize="10.5" fontWeight="700" fill="#e11d48">I = 2A</text>
        </svg>
      )}

      {type === 'double-slit' && (
        <svg viewBox="0 0 300 140" className="h-32 w-full max-w-[300px]" aria-label="ইয়ংয়ের দ্বি-চিড় ব্যতিচার চিত্র">
          <line x1="70" y1="20" x2="70" y2="48" stroke="#334155" strokeWidth="4" />
          <line x1="70" y1="58" x2="70" y2="82" stroke="#334155" strokeWidth="4" />
          <line x1="70" y1="92" x2="70" y2="120" stroke="#334155" strokeWidth="4" />
          <line x1="250" y1="18" x2="250" y2="122" stroke="#0f766e" strokeWidth="4" />
          <line x1="70" y1="53" x2="250" y2="42" stroke="#0284c7" strokeWidth="1.8" />
          <line x1="70" y1="87" x2="250" y2="42" stroke="#e11d48" strokeWidth="1.8" />
          <text x="38" y="73" fontSize="10.5" fontWeight="700" fill="#0f172a">a = 0.4mm</text>
          <text x="145" y="114" fontSize="11" fontWeight="700" fill="#0284c7">D = 1.2 m</text>
          <text x="256" y="46" fontSize="10" fontWeight="700" fill="#e11d48">P</text>
        </svg>
      )}

      {type === 'prism' && (
        <svg viewBox="0 0 280 140" className="h-32 w-full max-w-[280px]" aria-label="প্রিজমের আলোক রশ্মি চিত্র">
          <polygon points="140,22 80,115 200,115" fill="#e0f2fe" fillOpacity="0.65" stroke="#0284c7" strokeWidth="2.4" />
          <line x1="35" y1="82" x2="108" y2="72" stroke="#f59e0b" strokeWidth="2.4" />
          <line x1="108" y1="72" x2="172" y2="72" stroke="#059669" strokeWidth="2.4" />
          <line x1="172" y1="72" x2="245" y2="96" stroke="#e11d48" strokeWidth="2.4" />
          <text x="129" y="46" fontSize="10.5" fontWeight="700" fill="#0369a1">A=60°</text>
          <text x="205" y="76" fontSize="10.5" fontWeight="700" fill="#e11d48">δₘ = 38°</text>
        </svg>
      )}

      {type === 'titration' && (
        <svg viewBox="0 0 260 140" className="h-32 w-full max-w-[260px]" aria-label="অম্ল-ক্ষার টাইট্রেশন চিত্র">
          <rect x="118" y="10" width="14" height="46" rx="2" fill="#e0f2fe" stroke="#0284c7" strokeWidth="2" />
          <line x1="125" y1="56" x2="125" y2="72" stroke="#0284c7" strokeWidth="2" />
          <circle cx="125" cy="76" r="3" fill="#ec4899" />
          <path d="M115 84L95 124h60L135 84h-20Z" fill="#fbcfe8" stroke="#db2777" strokeWidth="2" strokeLinejoin="round" />
          <text x="142" y="34" fontSize="10.5" fontWeight="700" fill="#0369a1">HCl (20 mL)</text>
          <text x="158" y="114" fontSize="10.5" fontWeight="700" fill="#be185d">Na₂CO₃ (25 mL)</text>
        </svg>
      )}

      {type === 'galvanic' && (
        <svg viewBox="0 0 280 140" className="h-32 w-full max-w-[280px]" aria-label="গ্যালভানিক কোষ চিত্র">
          <rect x="38" y="54" width="66" height="62" rx="4" fill="#e0f2fe" stroke="#0284c7" strokeWidth="2" />
          <rect x="176" y="54" width="66" height="62" rx="4" fill="#fef3c7" stroke="#d97706" strokeWidth="2" />
          <rect x="52" y="42" width="12" height="58" rx="2" fill="#64748b" />
          <rect x="216" y="42" width="12" height="58" rx="2" fill="#ea580c" />
          <path d="M90 72V38h100v34" fill="none" stroke="#10b981" strokeWidth="5" strokeLinecap="round" />
          <path d="M58 42V18h164v24" fill="none" stroke="#334155" strokeWidth="2" />
          <circle cx="140" cy="18" r="12" fill="#ffffff" stroke="#0f766e" strokeWidth="2" />
          <text x="135" y="22" fontSize="10.5" fontWeight="700" fill="#0f766e">V</text>
          <text x="58" y="132" fontSize="10.5" fontWeight="700" fill="#0369a1">Zn (অ্যানোড)</text>
          <text x="184" y="132" fontSize="10.5" fontWeight="700" fill="#b45309">Cu (ক্যাথোড)</text>
        </svg>
      )}
    </div>
  );
}

/**
 * Generates a neat textbook-style fallback worked problem using a topic's live evaluator
 * whenever a topic doesn't have a custom board example in solvedExamples.js yet.
 */
function buildAutoWorkedExample(topic) {
  const vars = Array.isArray(topic.variables) ? topic.variables : [];
  const defaults = {};
  for (const v of vars) {
    defaults[v.symbol] = v.defaultVal;
  }
  const ev = evaluateTopicFormula(topic.id, defaults);

  const varDesc = vars
    .map((v) => `${v.name} (${v.symbol}) = ${v.defaultVal}${v.unit ? ` ${v.unit}` : ''}`)
    .join(', ');

  return {
    id: `auto-${topic.id}`,
    topicId: topic.id,
    boardTag: 'পাঠ্যবই আদর্শ অনুশীলন',
    title: `${topic.title} — গাণিতিক উদাহরণ`,
    question:
      vars.length > 0
        ? `যদি ${varDesc} হয়, তবে “${topic.title}” সূত্রটি ব্যবহার করে ${ev.resultLabel} নির্ণয় করো।`
        : `${topic.title} এর সূত্র ব্যবহার করে একটি আদর্শ মান নির্ণয় করো।`,
    givenLines: vars.map(
      (v) => `${v.name}, ${v.symbol} = ${v.defaultVal}${v.unit ? ` ${v.unit}` : ''}`
    ),
    solutionSteps: [
      {
        text: 'আমরা জানি, মূল সূত্র:',
        latex: topic.formulaLatex || '',
      },
      {
        text: 'প্রদত্ত মানসমূহ বসিয়ে হিসাব করে পাই:',
        latex: ev.substitutedLatex || '',
      },
    ],
    answer: `নির্ণেয় ${ev.resultLabel} = ${ev.formattedValue}${ev.unit ? ` ${ev.unit}` : ''}`,
  };
}

export function SolvedExamplesModal({
  isOpen,
  topicId,
  onClose,
  onJumpToSimulation,
}) {
  const [viewMode, setViewMode] = useState(topicId ? 'topic' : 'all');
  const [query, setQuery] = useState('');

  useEffect(() => {
    setViewMode(topicId ? 'topic' : 'all');
    setQuery('');
  }, [topicId, isOpen]);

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

  const topic = useMemo(() => (topicId ? getTopicById(topicId) : null), [topicId]);

  const examplesToShow = useMemo(() => {
    if (viewMode === 'topic' && topic) {
      const custom = getExamplesByTopicId(topic.id);
      return custom.length > 0 ? custom : [buildAutoWorkedExample(topic)];
    }

    const q = query.trim().toLowerCase();
    if (!q) return SOLVED_EXAMPLES;
    return SOLVED_EXAMPLES.filter((ex) => {
      const ctx = getTopicById(ex.topicId);
      return (
        ex.title.toLowerCase().includes(q) ||
        ex.question.toLowerCase().includes(q) ||
        ex.boardTag.toLowerCase().includes(q) ||
        (ctx?.title ?? '').toLowerCase().includes(q) ||
        (ctx?.chapterTitle ?? '').toLowerCase().includes(q)
      );
    });
  }, [viewMode, topic, query]);

  if (!isOpen) return null;

  const handleJump = (targetTopicId) => {
    onClose();
    onJumpToSimulation(targetTopicId);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="solved-examples-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {/* Clean Textbook-Style White Paper Reading Sheet */}
      <div className="flex h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white text-slate-900 shadow-2xl dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 sm:h-[90vh] sm:rounded-3xl">
        {/* Textbook Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-slate-50/90 px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900/90 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
              <BookOpenCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="solved-examples-title"
                className="font-display text-lg font-bold leading-snug text-slate-900 dark:text-white sm:text-xl"
              >
                বোর্ড অঙ্ক ও উদাহরণ
              </h2>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {viewMode === 'topic' && topic
                  ? `${topic.paperTitle} › ${topic.title}`
                  : `সকল গুরুত্বপূর্ণ গাণিতিক উদাহরণ (${toBengaliNumber(SOLVED_EXAMPLES.length)}টি বোর্ড অঙ্ক)`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="উদাহরণ বন্ধ করুন"
            className="inline-flex min-h-[42px] min-w-[42px] shrink-0 items-center justify-center rounded-xl text-slate-700 transition-colors hover:bg-slate-200/70 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Mode Switch & Search */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-200 bg-white px-4 py-2.5 dark:border-slate-800 dark:bg-slate-950 sm:px-6">
          {topic ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setViewMode('topic')}
                className={`min-h-[36px] rounded-xl px-3 text-xs font-bold transition-colors ${
                  viewMode === 'topic'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                }`}
              >
                এই পাঠের অঙ্ক
              </button>
              <button
                type="button"
                onClick={() => setViewMode('all')}
                className={`min-h-[36px] rounded-xl px-3 text-xs font-bold transition-colors ${
                  viewMode === 'all'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                }`}
              >
                সব বোর্ড অঙ্ক ({toBengaliNumber(SOLVED_EXAMPLES.length)})
              </button>
            </div>
          ) : (
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
              ঢাকা ও সকল শিক্ষা বোর্ড মানের ধাপে ধাপে সমাধান
            </span>
          )}

          {viewMode === 'all' && (
            <div className="relative w-full sm:w-64">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="অঙ্ক খুঁজুন..."
                aria-label="বোর্ড অঙ্ক খুঁজুন"
                className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs font-medium text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
          )}
        </div>

        {/* White Paper Body */}
        <div className="glass-scroll min-h-0 flex-1 overflow-y-auto bg-white px-4 py-4 dark:bg-slate-950 sm:px-7 sm:py-6">
          {examplesToShow.length === 0 ? (
            <p className="py-12 text-center text-sm font-medium text-slate-700 dark:text-slate-300">
              কোনো উদাহরণ পাওয়া যায়নি। অন্য শব্দ লিখে চেষ্টা করুন।
            </p>
          ) : (
            <div className="space-y-6">
              {examplesToShow.map((ex, idx) => {
                const exTopic = getTopicById(ex.topicId);
                return (
                  <article
                    key={ex.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/60 sm:p-6"
                  >
                    {/* Header tag + Title */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-3 dark:border-slate-800">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-800 dark:bg-indigo-500/20 dark:text-indigo-200">
                          উদাহরণ {toBengaliNumber(idx + 1)}
                        </span>
                        <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-200">
                          {ex.boardTag}
                        </span>
                      </div>
                      {exTopic && (
                        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                          {exTopic.chapterTitle}
                        </span>
                      )}
                    </div>

                    <h3 className="font-display mt-3 text-base font-bold text-slate-900 dark:text-white sm:text-lg">
                      {ex.title}
                    </h3>

                    {/* Question Box */}
                    <div className="mt-2.5 rounded-xl border-l-4 border-indigo-600 bg-slate-50 px-3.5 py-2.5 text-sm font-medium leading-relaxed text-slate-900 dark:bg-slate-900 dark:text-slate-100">
                      <span className="font-bold text-indigo-700 dark:text-indigo-300">প্রশ্ন: </span>
                      <RichMathText text={ex.question} />
                    </div>

                    {/* Optional Labeled Diagram */}
                    <SolvedDiagram type={ex.svgDiagram} />

                    {/* Solution */}
                    <div className="mt-4 space-y-3">
                      <h4 className="text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300 sm:text-sm">
                        সমাধান:
                      </h4>

                      {ex.givenLines?.length > 0 && (
                        <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900/70">
                          <p className="mb-1 text-xs font-bold text-slate-800 dark:text-slate-100">
                            এখানে,
                          </p>
                          <ul className="space-y-0.5 text-sm font-normal text-slate-800 dark:text-slate-200">
                            {ex.givenLines.map((line) => (
                              <li key={line}><RichMathText text={line} /></li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="space-y-2.5">
                        {ex.solutionSteps.map((step, sIdx) => (
                          <div key={sIdx} className="space-y-1.5">
                            {step.text && (
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                                <RichMathText text={step.text} />
                              </p>
                            )}
                            {step.latex && (
                              <FormulaRenderer
                                latex={step.latex}
                                label=""
                                className="!bg-slate-50/90 !border-slate-200 dark:!bg-slate-900/80 dark:!border-slate-800 py-2.5"
                              />
                            )}
                          </div>
                        ))}
                      </div>

                      {/* Final Answer Strip */}
                      <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2.5 text-sm font-bold text-emerald-950 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-100">
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300"
                          aria-hidden="true"
                        />
                        <span>∴ উত্তর: <RichMathText text={ex.answer} /></span>
                      </div>
                    </div>

                    {/* Action Footer: Jump straight to Tab 1 Live Simulation */}
                    <div className="mt-4 flex justify-end border-t border-slate-200/80 pt-3 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => handleJump(ex.topicId)}
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 sm:text-sm"
                      >
                        <FlaskConical className="h-4 w-4" aria-hidden="true" />
                        <span>লাইভ সিমুলেশনে দেখুন</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
