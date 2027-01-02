import { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  RotateCcw,
  Search,
} from 'lucide-react';
import { FormulaRenderer } from '../../components/FormulaRenderer';
import { RichMathText } from '../../components/RichMathText';
import { StickyCanvasShell } from '../../components/StickyCanvasShell';
import {
  OPTICS_CH6_CQS,
  OPTICS_CH6_FORMULA_SHEET,
  OPTICS_CH6_KNOWLEDGE,
  OPTICS_CH6_MATH_PROBLEMS,
  OPTICS_CH6_MCQS,
  useFilteredOpticsItems,
} from '../../data/opticsCh6Data';
import { Optics3DCanvas } from './Optics3DCanvas';

const SECTIONS = [
  { id: 'math', label: '২৪টি 3D ম্যাথ' },
  { id: 'mcq', label: '৩২টি MCQ কুইজ' },
  { id: 'cq', label: '৮টি সৃজনশীল (CQ)' },
  { id: 'formulas', label: 'সম্পূর্ণ সূত্র শীট' },
  { id: 'knowledge', label: '২০টি জ্ঞান ও অনুধাবন' },
];

const MATH_CATEGORIES = [
  'সবগুলো',
  'প্রতিফলন ও প্রতিসরণ',
  'প্রিজম ও বিচ্ছুরণ',
  'গোলীয় তল ও লেন্স',
  'চোখ ও আলোক যন্ত্র',
];

export function OpticsExamHubLab({ activeTab = 'simulation' }) {
  const [section, setSection] = useState(activeTab === 'formula' ? 'formulas' : 'math');
  const [query, setQuery] = useState('');
  const [mathCat, setMathCat] = useState('সবগুলো');
  const [selectedMathId, setSelectedMathId] = useState(OPTICS_CH6_MATH_PROBLEMS[0].id);
  const [picks, setPicks] = useState({});
  const [mcqFilter, setMcqFilter] = useState('all'); // 'all' | 'unanswered_or_wrong'
  const [mcqSimOpen, setMcqSimOpen] = useState({});
  const [cqSimOpen, setCqSimOpen] = useState({});
  const [cqAnsOpen, setCqAnsOpen] = useState({});
  const [knowFilter, setKnowFilter] = useState('সব');

  const filteredMath = useMemo(() => {
    return OPTICS_CH6_MATH_PROBLEMS.filter((m) => {
      const catOk = mathCat === 'সবগুলো' || m.category === mathCat;
      const q = query.trim().toLowerCase();
      const qOk = !q || JSON.stringify(m).toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [mathCat, query]);

  const selectedMathIdx = Math.max(
    0,
    filteredMath.findIndex((m) => m.id === selectedMathId)
  );
  const activeMath = filteredMath[selectedMathIdx] || OPTICS_CH6_MATH_PROBLEMS[0];

  const filteredMcqs = useFilteredOpticsItems(OPTICS_CH6_MCQS, query).filter((item) => {
    if (mcqFilter === 'all') return true;
    return picks[item.id] === undefined || picks[item.id] !== item.ans;
  });

  const filteredCqs = useFilteredOpticsItems(OPTICS_CH6_CQS, query);
  const filteredKnowledge = useFilteredOpticsItems(OPTICS_CH6_KNOWLEDGE, query).filter(
    (k) => knowFilter === 'সব' || k.type === knowFilter
  );

  const answeredCount = Object.keys(picks).length;
  const correctCount = OPTICS_CH6_MCQS.filter((q) => picks[q.id] === q.ans).length;

  if (activeTab === 'formula') {
    return (
      <div className="space-y-3">
        {OPTICS_CH6_FORMULA_SHEET.map((grp) => (
          <div key={grp.group} className="glass-card rounded-2xl p-4 space-y-2">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">{grp.group}</h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {grp.items.map((it) => (
                <div key={it.label} className="rounded-xl bg-white/75 p-2.5 dark:bg-slate-900/60">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{it.label}</div>
                  <FormulaRenderer latex={it.latex} />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (activeTab !== 'simulation') {
    const body = {
      why: 'জ্যামিতিক আলোকবিজ্ঞান থেকে বোর্ড ও ভর্তি পরীক্ষায় (BUET, DU, মেডিকেল) সবচেয়ে বেশি প্রশ্ন আসে প্রিজমের ন্যূনতম বিচ্যুতি, লেন্স মেকার ও মাধ্যম পরিবর্তন, সংকট কোণ/মাছের দৃষ্টিবৃত্ত এবং চোখের ত্রুটি ও অণুবীক্ষণ-দূরবীক্ষণ যন্ত্র থেকে। প্রতিটি গাণিতিক সমস্যা ৩ডি চিত্রে কল্পনা করলে চিহ্ন-প্রথা (Sign Convention) কখনো ভুল হয় না।',
      practical: 'সৃজনশীল প্রশ্নের গ ও ঘ অংশে উত্তর করার আগে প্রথমেই চিহ্ন প্রথা নিশ্চিত করুন (বাস্তব বস্তু/বিম্ব u, v ধনাত্মক, অসদ বিম্ব ঋণাত্মক, উত্তল লেন্সের f ধনাত্মক ও অবতল লেন্সের f ঋণাত্মক) এবং এককগুলো একই (সব cm বা সব m) করে নিন।',
      application: 'এই মাস্টার এক্সাম হাবে সব ২৪টি গুরুত্বপূর্ণ ৩ডি ম্যাথ, ৩২টি বোর্ড ও অ্যাডমিশন MCQ, ৮টি পূর্ণাঙ্গ সৃজনশীল (ক–ঘ) এবং ২০টি জ্ঞান-অনুধাবন প্রশ্নোত্তর একসাথে চর্চা করতে পারবেন।',
    }[activeTab];
    return <div className="glass-card rounded-2xl p-4 text-sm leading-relaxed text-slate-700 dark:text-slate-200">{body}</div>;
  }

  return (
    <div className="space-y-3">
      {/* Top Section Switcher */}
      <div className="flex flex-wrap gap-1.5">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSection(s.id)}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
              section === s.id
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'glass-pill text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Quick Search Bar (except formulas) */}
      {section !== 'formulas' && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="প্রশ্ন, সূত্র বা টপিক খুঁজুন (যেমন: প্রিজম, মায়োপিয়া, 45°, ফোকাস)..."
            className="w-full rounded-xl border border-slate-200/80 bg-white/80 py-2 pl-8 pr-8 text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-white/10 dark:bg-slate-900/70 dark:text-slate-100"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-400 hover:text-slate-600"
            >
              ✕
            </button>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* 1. ১৬টি 3D গাণিতিক সমস্যা                                 */}
      {/* ========================================================= */}
      {section === 'math' && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {MATH_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setMathCat(cat)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                  mathCat === cat
                    ? 'bg-emerald-600 text-white'
                    : 'glass-pill text-slate-700 dark:text-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {filteredMath.map((m, idx) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedMathId(m.id)}
                className={`rounded-xl px-2.5 py-1.5 text-xs font-bold transition-colors ${
                  activeMath.id === m.id
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'glass-pill text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                {idx + 1}. {m.tag}
              </button>
            ))}
          </div>

          <StickyCanvasShell title={activeMath.title}>
            <Optics3DCanvas
              mode={activeMath.simMode}
              title={activeMath.title}
              params={activeMath.simParams}
            />
          </StickyCanvasShell>

          <div className="glass-card rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-lg bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-bold text-sky-700 dark:text-sky-300">
                {activeMath.category}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={selectedMathIdx <= 0}
                  onClick={() => {
                    const prev = filteredMath[selectedMathIdx - 1];
                    if (prev) setSelectedMathId(prev.id);
                  }}
                  className="glass-pill rounded-lg p-1 text-xs disabled:opacity-35"
                  aria-label="আগের সমস্যা"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  {selectedMathIdx + 1} / {filteredMath.length}
                </span>
                <button
                  type="button"
                  disabled={selectedMathIdx >= filteredMath.length - 1}
                  onClick={() => {
                    const next = filteredMath[selectedMathIdx + 1];
                    if (next) setSelectedMathId(next.id);
                  }}
                  className="glass-pill rounded-lg p-1 text-xs disabled:opacity-35"
                  aria-label="পরের সমস্যা"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <p className="text-sm font-semibold text-slate-900 dark:text-white leading-relaxed">
              <RichMathText text={activeMath.statement} />
            </p>
            <FormulaRenderer latex={activeMath.formula} />
            <ul className="list-disc pl-5 text-xs space-y-1 text-slate-700 dark:text-slate-200">
              {activeMath.steps.map((st) => (
                <li key={st}><RichMathText text={st} /></li>
              ))}
            </ul>
            <div className="rounded-xl bg-emerald-500/10 px-3 py-2 text-sm font-bold text-emerald-700 dark:text-emerald-300">
              উত্তর: <RichMathText text={activeMath.answer} />
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 2. ৩২টি MCQ কুইজ + স্কোরবোর্ড + ৩D সিমুলেশন              */}
      {/* ========================================================= */}
      {section === 'mcq' && (
        <div className="space-y-3">
          <div className="glass-card flex flex-wrap items-center justify-between gap-2 rounded-2xl p-3">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="rounded-lg bg-indigo-500/15 px-2.5 py-1 text-indigo-800 dark:text-indigo-200">
                উত্তর দিয়েছেন: {answeredCount} / {OPTICS_CH6_MCQS.length}
              </span>
              <span className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-emerald-800 dark:text-emerald-200">
                সঠিক: {correctCount} ({answeredCount ? Math.round((correctCount / answeredCount) * 100) : 0}%)
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMcqFilter((f) => (f === 'all' ? 'unanswered_or_wrong' : 'all'))}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                  mcqFilter !== 'all' ? 'bg-amber-600 text-white' : 'glass-pill'
                }`}
              >
                {mcqFilter === 'all' ? 'শুধু ভুল/বাকি' : 'সব ৩২টি দেখুন'}
              </button>
              <button
                type="button"
                onClick={() => setPicks({})}
                className="glass-pill inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold"
              >
                <RotateCcw className="h-3 w-3" /> রিসেট
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            {filteredMcqs.map((item) => {
              const origIdx = OPTICS_CH6_MCQS.findIndex((q) => q.id === item.id);
              const showMcq3d = Boolean(mcqSimOpen[item.id]);
              return (
                <div key={item.id} className="glass-card rounded-2xl p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="flex-1 text-sm font-semibold text-slate-900 dark:text-white">
                      {origIdx + 1}. <RichMathText text={item.q} />
                    </p>
                    <button
                      type="button"
                      onClick={() => setMcqSimOpen((p) => ({ ...p, [item.id]: !p[item.id] }))}
                      className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                        showMcq3d ? 'bg-sky-600 text-white' : 'glass-pill text-sky-700 dark:text-sky-300'
                      }`}
                    >
                      {showMcq3d ? '3D চিত্র লুকান' : '3D চিত্র দেখুন'}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {item.opts.map((opt, oi) => {
                      const chosen = picks[item.id] === oi;
                      const right = oi === item.ans;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setPicks((p) => ({ ...p, [item.id]: oi }))}
                          className={`rounded-lg border px-2 py-1.5 text-xs font-bold transition ${
                            chosen
                              ? right
                                ? 'border-emerald-500 bg-emerald-500/20 text-emerald-800 dark:text-emerald-200'
                                : 'border-rose-500 bg-rose-500/20 text-rose-800 dark:text-rose-200'
                              : 'border-slate-200 bg-white/75 text-slate-700 hover:border-sky-400 dark:border-white/10 dark:bg-slate-800/70 dark:text-slate-200'
                          }`}
                        >
                          <RichMathText text={opt} />
                        </button>
                      );
                    })}
                  </div>
                  {showMcq3d && (
                    <Optics3DCanvas
                      mode={item.simMode || 'prism'}
                      title={`MCQ ${origIdx + 1}: ৩ডি আলোক সিমুলেশন`}
                      params={item.simParams}
                    />
                  )}
                  {picks[item.id] !== undefined && (
                    <p className="flex items-start gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                      <CheckCircle2
                        className={`h-3.5 w-3.5 shrink-0 mt-0.5 ${
                          picks[item.id] === item.ans ? 'text-emerald-600' : 'text-amber-500'
                        }`}
                      />
                      <span><RichMathText text={item.exp} /></span>
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 3. ৮টি সৃজনশীল (CQ) + 3D দৃশ্য + উত্তর টগল              */}
      {/* ========================================================= */}
      {section === 'cq' && (
        <div className="space-y-3">
          {filteredCqs.map((cq) => {
            const show3d = Boolean(cqSimOpen[cq.id]);
            const showAns = cqAnsOpen[cq.id] !== false;
            return (
              <div key={cq.id} className="glass-card rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-block rounded-lg bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 dark:text-indigo-200">
                    {cq.boardTag}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCqSimOpen((p) => ({ ...p, [cq.id]: !p[cq.id] }))}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                        show3d ? 'bg-sky-600 text-white' : 'glass-pill text-sky-700 dark:text-sky-300'
                      }`}
                    >
                      {show3d ? '3D চিত্র লুকান' : '3D চিত্র দেখুন'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCqAnsOpen((p) => ({ ...p, [cq.id]: !showAns }))}
                      className="glass-pill inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold"
                    >
                      {showAns ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                      {showAns ? 'উত্তর লুকান' : 'উত্তর দেখুন'}
                    </button>
                  </div>
                </div>

                <p className="text-sm font-medium text-slate-900 dark:text-white leading-relaxed">
                  <RichMathText text={cq.stem} />
                </p>

                {show3d && (
                  <Optics3DCanvas
                    mode={cq.simMode}
                    title={cq.boardTag}
                    params={cq.simParams}
                  />
                )}

                <div className="space-y-2">
                  {cq.parts.map((pt) => (
                    <div
                      key={pt.label}
                      className="rounded-xl border border-slate-200/70 p-2.5 text-xs dark:border-white/10"
                    >
                      <div className="font-bold text-slate-900 dark:text-white">
                        {pt.label}) <RichMathText text={pt.question} />{' '}
                        <span className="text-slate-500">({pt.mark} · {pt.type})</span>
                      </div>
                      {showAns && (
                        <p className="mt-1 text-slate-700 dark:text-slate-300 leading-relaxed">
                          <RichMathText text={pt.answer} />
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ========================================================= */}
      {/* 4. সম্পূর্ণ সূত্র শীট                                      */}
      {/* ========================================================= */}
      {section === 'formulas' && (
        <div className="space-y-3">
          {OPTICS_CH6_FORMULA_SHEET.map((grp) => (
            <div key={grp.group} className="glass-card rounded-2xl p-4 space-y-2">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                <BookOpen className="h-4 w-4 text-sky-500" />
                {grp.group}
              </h3>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {grp.items.map((it) => (
                  <div key={it.label} className="rounded-xl bg-white/75 p-2.5 dark:bg-slate-900/60">
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {it.label}
                    </div>
                    <FormulaRenderer latex={it.latex} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ========================================================= */}
      {/* 5. ২০টি জ্ঞান ও অনুধাবন প্রশ্নোত্তর                       */}
      {/* ========================================================= */}
      {section === 'knowledge' && (
        <div className="space-y-2.5">
          <div className="flex gap-1.5">
            {['সব', 'জ্ঞানমূলক', 'অনুধাবনমূলক'].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setKnowFilter(t)}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                  knowFilter === t ? 'bg-sky-600 text-white' : 'glass-pill'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
          {filteredKnowledge.map((it) => (
            <div key={it.q} className="glass-card rounded-2xl p-3.5 text-xs space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-900 dark:text-white">
                  <RichMathText text={it.q} />
                </span>
                <span
                  className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                    it.type === 'জ্ঞানমূলক'
                      ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                      : 'bg-purple-500/15 text-purple-700 dark:text-purple-300'
                  }`}
                >
                  {it.type}
                </span>
              </div>
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                <RichMathText text={it.a} />
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
