import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpenCheck,
  CheckCircle2,
  ChevronDown,
  Clock,
  Medal,
  RotateCcw,
  Search,
  Shield,
  Sparkles,
  Target,
  Timer,
  Trophy,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner } from '../components/GuidedBanner';
import { useProgress } from '../context/ProgressContext';
import {
  KINEMATICS_BADGES,
  KINEMATICS_CHAPTER_LAB_IDS,
  KINEMATICS_MASTER_EXAM,
  KINEMATICS_PROBLEMS,
  KINEMATICS_PROBLEM_CATEGORIES,
  KINEMATICS_SUMMARY_SECTIONS,
} from '../data/kinematicsMasteryData';
import { toBengaliNumber } from '../data/subjects';

const MASTERY_STORAGE_KEY = 'afia-lab-kinematics-mastery-v1';
const EXAMS_STORAGE_KEY = 'afia-lab-exam-results-v1';

function readMastery() {
  if (typeof window === 'undefined') return { solvedIds: [], bestPercent: 0, attempts: 0 };
  try {
    const raw = window.localStorage.getItem(MASTERY_STORAGE_KEY);
    if (!raw) return { solvedIds: [], bestPercent: 0, attempts: 0 };
    const p = JSON.parse(raw);
    return {
      solvedIds: Array.isArray(p.solvedIds) ? p.solvedIds : [],
      bestPercent: Number.isFinite(p.bestPercent) ? p.bestPercent : 0,
      attempts: Number.isFinite(p.attempts) ? p.attempts : 0,
    };
  } catch {
    return { solvedIds: [], bestPercent: 0, attempts: 0 };
  }
}

function writeMastery(data) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MASTERY_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

function saveExamRecord(percent, score, totalMarks) {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(EXAMS_STORAGE_KEY);
    const map = raw ? JSON.parse(raw) : {};
    const prev = map[KINEMATICS_MASTER_EXAM.id];
    const nextPercent = prev && prev.percent > percent ? prev.percent : percent;
    map[KINEMATICS_MASTER_EXAM.id] = {
      examId: KINEMATICS_MASTER_EXAM.id,
      examTitle: KINEMATICS_MASTER_EXAM.title,
      percent: nextPercent,
      score: prev && prev.percent > percent ? prev.score : score,
      totalMarks,
      date: new Date().toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' }),
    };
    window.localStorage.setItem(EXAMS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

function getShield(percent) {
  if (percent >= 90) return { label: 'সোনা (Gold)', cls: 'border-amber-300 bg-amber-100 text-amber-900 dark:border-amber-700 dark:bg-amber-900/35 dark:text-amber-200' };
  if (percent >= 70) return { label: 'হীরা (Emerald)', cls: 'border-emerald-300 bg-emerald-100 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-900/35 dark:text-emerald-200' };
  if (percent >= 50) return { label: 'রূপা (Silver)', cls: 'border-sky-300 bg-sky-100 text-sky-900 dark:border-sky-700 dark:bg-sky-900/35 dark:text-sky-200' };
  return { label: 'অনুশীলন চালান', cls: 'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300' };
}

/* ========================================================
   TAB 1: TIMED MASTER EXAM (simulation tab)
   ======================================================== */
function ExamHubTab({ mastery, onExamFinished }) {
  const { awardQuizXp } = useProgress();
  const [stage, setStage] = useState('intro'); // 'intro' | 'running' | 'result'
  const [answers, setAnswers] = useState({});
  const [secondsLeft, setSecondsLeft] = useState(KINEMATICS_MASTER_EXAM.durationMinutes * 60);
  const [lastResult, setLastResult] = useState(null);

  const questions = KINEMATICS_MASTER_EXAM.questions;

  const finishExam = (currentAnswers = answers) => {
    let correct = 0;
    questions.forEach((q) => {
      if (currentAnswers[q.id] === q.correctIndex) correct += 1;
    });
    const score = correct * 2;
    const percent = Math.round((correct / questions.length) * 100);
    const res = { correct, score, totalMarks: KINEMATICS_MASTER_EXAM.totalMarks, percent };
    setLastResult(res);
    setStage('result');
    saveExamRecord(percent, score, KINEMATICS_MASTER_EXAM.totalMarks);
    onExamFinished(percent);
    awardQuizXp();
  };

  useEffect(() => {
    if (stage !== 'running') return undefined;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          finishExam();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  const startExam = () => {
    setAnswers({});
    setSecondsLeft(KINEMATICS_MASTER_EXAM.durationMinutes * 60);
    setLastResult(null);
    setStage('running');
  };

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const answeredCount = Object.keys(answers).length;
  const bestShield = getShield(mastery.bestPercent);

  if (stage === 'intro') {
    return (
      <div className="space-y-4">
        <GuidedBanner text="গতিবিদ্যার সবগুলো ল্যাব শেষে এবার নিজেকে যাচাই করুন! ১৫টি প্রশ্নের সময়ভিত্তিক পরীক্ষায় ৭০%+ পেলে ব্যাজ ও সনদ আনলক হবে।" />
        <div className="glass-card space-y-4 rounded-2xl p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${bestShield.cls}`}>
                <Shield className="h-3.5 w-3.5" />
                <span>সর্বোচ্চ ব্যাজ: {bestShield.label}</span>
              </span>
              <h2 className="font-display mt-2 text-lg font-bold text-slate-900 dark:text-white sm:text-xl">
                {KINEMATICS_MASTER_EXAM.title}
              </h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                বুলেট-তক্তা, বাউন্সিং বল, প্রাস, আনত তল, বৃত্তাকার গতি ও রোলার কোস্টারসহ পূর্ণাঙ্গ প্রস্তুতি পরীক্ষা।
              </p>
            </div>
            <div className="glass-subtle rounded-2xl px-4 py-3 text-center">
              <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">সর্বোচ্চ স্কোর</p>
              <p className="font-mono text-2xl font-bold text-sky-600 dark:text-sky-400">{toBengaliNumber(mastery.bestPercent)}%</p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className="glass-subtle rounded-xl p-2.5">
              <Clock className="mx-auto mb-1 h-4 w-4 text-amber-500" />
              <p className="font-bold text-slate-900 dark:text-white">{toBengaliNumber(15)} মিনিট</p>
            </div>
            <div className="glass-subtle rounded-xl p-2.5">
              <BookOpenCheck className="mx-auto mb-1 h-4 w-4 text-sky-500" />
              <p className="font-bold text-slate-900 dark:text-white">{toBengaliNumber(15)}টি প্রশ্ন</p>
            </div>
            <div className="glass-subtle rounded-xl p-2.5">
              <Sparkles className="mx-auto mb-1 h-4 w-4 text-emerald-500" />
              <p className="font-bold text-slate-900 dark:text-white">+20 XP ও সনদ</p>
            </div>
          </div>

          <button
            type="button"
            onClick={startExam}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 px-5 text-sm font-bold text-white shadow-md hover:opacity-95"
          >
            <Trophy className="h-4 w-4" />
            <span>{mastery.attempts > 0 ? 'পুনরায় এক্সাম শুরু করুন' : 'মাস্টার এক্সাম শুরু করুন'}</span>
          </button>
        </div>
      </div>
    );
  }

  if (stage === 'running') {
    return (
      <div className="space-y-4">
        <div className="glass-card sticky top-2 z-10 flex flex-wrap items-center justify-between gap-2 rounded-2xl p-3">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100">
            <Timer className={`h-4 w-4 ${secondsLeft < 60 ? 'text-rose-500' : 'text-sky-600'}`} />
            <span className="font-mono text-sm">
              {toBengaliNumber(String(mins).padStart(2, '0'))}:{toBengaliNumber(String(secs).padStart(2, '0'))}
            </span>
          </div>
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            উত্তর দিয়েছেন: {toBengaliNumber(answeredCount)}/{toBengaliNumber(questions.length)}
          </span>
          <button
            type="button"
            onClick={() => finishExam()}
            className="min-h-[34px] rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-700"
          >
            জমা দিন
          </button>
        </div>

        <div className="space-y-3">
          {questions.map((q, idx) => (
            <div key={q.id} className="glass-card rounded-2xl p-3.5 sm:p-4">
              <p className="text-xs font-bold leading-relaxed text-slate-900 dark:text-white sm:text-sm">
                <span className="mr-1.5 inline-flex h-5 w-5 items-center justify-center rounded-md bg-sky-100 font-mono text-[11px] text-sky-700 dark:bg-sky-900/50 dark:text-sky-300">
                  {toBengaliNumber(idx + 1)}
                </span>
                {q.question}
              </p>
              <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                {q.options.map((opt, optIdx) => {
                  const chosen = answers[q.id] === optIdx;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                      className={`min-h-[40px] rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors ${
                        chosen
                          ? 'border-sky-500 bg-sky-600 text-white shadow-sm'
                          : 'border-slate-200 bg-white/80 text-slate-700 hover:border-sky-300 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => finishExam()}
          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-bold text-white shadow-md hover:bg-emerald-700"
        >
          <CheckCircle2 className="h-4 w-4" />
          <span>পরীক্ষা জমা দিন ও ফলাফল দেখুন</span>
        </button>
      </div>
    );
  }

  const resShield = getShield(lastResult?.percent || 0);
  return (
    <div className="space-y-4">
      <div className="glass-card rounded-2xl p-5 text-center">
        <Trophy className="mx-auto h-10 w-10 text-amber-500" />
        <h2 className="font-display mt-2 text-xl font-bold text-slate-900 dark:text-white">ফলাফল প্রকাশিত (+20 XP অর্জিত)</h2>
        <p className="mt-1 font-mono text-3xl font-bold text-sky-600 dark:text-sky-400">
          {toBengaliNumber(lastResult?.percent || 0)}%
        </p>
        <p className="mt-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
          সঠিক উত্তর: {toBengaliNumber(lastResult?.correct || 0)} / {toBengaliNumber(questions.length)} • নম্বর: {toBengaliNumber(lastResult?.score || 0)} / {toBengaliNumber(lastResult?.totalMarks || 30)}
        </p>
        <span className={`mt-3 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${resShield.cls}`}>
          <Shield className="h-3.5 w-3.5" />
          <span>{resShield.label}</span>
        </span>
        <div className="mt-4">
          <button
            type="button"
            onClick={startExam}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sky-600 px-4 text-xs font-bold text-white hover:bg-sky-700"
          >
            <RotateCcw className="h-4 w-4" />
            <span>আবার দিন</span>
          </button>
        </div>
      </div>

      <div className="space-y-2.5">
        {questions.map((q, idx) => {
          const picked = answers[q.id];
          const isOk = picked === q.correctIndex;
          return (
            <div
              key={q.id}
              className={`rounded-2xl border p-3.5 text-xs ${
                isOk
                  ? 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-800/60 dark:bg-emerald-950/25'
                  : 'border-rose-300 bg-rose-50/70 dark:border-rose-800/60 dark:bg-rose-950/25'
              }`}
            >
              <p className="font-bold text-slate-900 dark:text-white">
                {toBengaliNumber(idx + 1)}. {q.question}
              </p>
              <p className="mt-1 font-semibold text-emerald-700 dark:text-emerald-300">
                সঠিক উত্তর: {q.options[q.correctIndex]}
              </p>
              <p className="mt-0.5 text-slate-600 dark:text-slate-300">{q.explanation}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ========================================================
   TAB 2: CHEAT-SHEET SUMMARY (formula tab)
   ======================================================== */
function SummaryCheatSheetTab() {
  return (
    <div className="space-y-3">
      <GuidedBanner text="পরীক্ষার আগে দ্রুত রিভিশনের জন্য গতিবিদ্যার সবগুলো মূল সূত্র ও ভর্তি শর্টকাট এক পাতায় সাজানো হয়েছে।" />
      <div className="grid gap-3 md:grid-cols-2">
        {KINEMATICS_SUMMARY_SECTIONS.map((sec) => (
          <div key={sec.title} className="glass-card flex flex-col gap-2 rounded-2xl p-4">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">{sec.title}</h3>
            <FormulaRenderer latex={sec.latex} label="" className="py-2" />
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">{sec.note}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ========================================================
   TAB 3: 20 SOLVED PROBLEMS (why tab)
   ======================================================== */
function TwentyProblemsTab({ solvedIds, onToggleSolved }) {
  const [cat, setCat] = useState('all');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState('km-01');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return KINEMATICS_PROBLEMS.filter((p) => {
      if (cat !== 'all' && p.category !== cat) return false;
      if (!q) return true;
      return `${p.title} ${p.question} ${p.tag}`.toLowerCase().includes(q);
    });
  }, [cat, query]);

  return (
    <div className="space-y-3.5">
      <div className="glass-card space-y-3 rounded-2xl p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
            মোট সম্পন্ন অঙ্ক: <span className="text-emerald-600 dark:text-emerald-400">{toBengaliNumber(solvedIds.length)} / ২০</span>
          </p>
          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="অঙ্ক খুঁজুন..."
              className="h-9 w-full rounded-xl border border-slate-200 bg-white/90 pl-8 pr-3 text-xs text-slate-800 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {KINEMATICS_PROBLEM_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCat(c.id)}
              className={`min-h-[32px] rounded-full px-3 text-[11px] font-bold transition-colors ${
                cat === c.id ? 'bg-sky-600 text-white' : 'glass-subtle text-slate-700 dark:text-slate-200'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2.5">
        {filtered.map((prob) => {
          const isOpen = openId === prob.id;
          const isDone = solvedIds.includes(prob.id);
          return (
            <div key={prob.id} className="glass-card overflow-hidden rounded-2xl">
              <button
                type="button"
                onClick={() => setOpenId(isOpen ? '' : prob.id)}
                className="flex w-full items-start justify-between gap-2 p-3.5 text-left"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-sky-100 font-mono text-[11px] font-bold text-sky-700 dark:bg-sky-900/50 dark:text-sky-300">
                      {toBengaliNumber(prob.num)}
                    </span>
                    <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {prob.tag}
                    </span>
                    {isDone && (
                      <span className="inline-flex items-center gap-0.5 rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" /> বুঝেছি
                      </span>
                    )}
                  </div>
                  <h4 className="mt-1 text-xs font-bold text-slate-900 dark:text-white sm:text-sm">{prob.title}</h4>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{prob.question}</p>
                </div>
                <ChevronDown className={`mt-1 h-4 w-4 shrink-0 text-slate-500 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
              </button>

              {isOpen && (
                <div className="space-y-2.5 border-t border-slate-200/80 px-3.5 py-3 dark:border-white/10">
                  {prob.steps.map((st, sIdx) => (
                    <div key={sIdx} className="space-y-1">
                      <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">{st.text}</p>
                      <FormulaRenderer latex={st.latex} label="" className="py-1.5" />
                    </div>
                  ))}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/75 px-3 py-2 text-xs font-bold text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/30 dark:text-emerald-200">
                    <span>উত্তর: {prob.answer}</span>
                    <button
                      type="button"
                      onClick={() => onToggleSolved(prob.id)}
                      className={`min-h-[32px] rounded-lg px-3 text-[11px] font-bold ${
                        isDone ? 'bg-emerald-600 text-white' : 'bg-white text-emerald-800 dark:bg-slate-900 dark:text-emerald-300'
                      }`}
                    >
                      {isDone ? 'সম্পন্ন ✓' : 'সমাধান বুঝেছি'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ========================================================
   TAB 4: BADGES & PROGRESS (practical tab)
   ======================================================== */
function BadgesProgressTab({ mastery }) {
  const { isCompleted } = useProgress();
  const labsDone = KINEMATICS_CHAPTER_LAB_IDS.filter((id) => isCompleted(id)).length;
  const solvedCount = mastery.solvedIds.length;

  const unlockMap = {
    'badge-solver-5': solvedCount >= 5,
    'badge-solver-20': solvedCount >= 20,
    'badge-exam-pass': mastery.bestPercent >= 70,
    'badge-exam-gold': mastery.bestPercent >= 90,
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="glass-card rounded-2xl p-3">
          <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">সম্পন্ন ল্যাব</p>
          <p className="font-mono text-lg font-bold text-sky-600 dark:text-sky-400">
            {toBengaliNumber(labsDone)}/{toBengaliNumber(KINEMATICS_CHAPTER_LAB_IDS.length)}
          </p>
        </div>
        <div className="glass-card rounded-2xl p-3">
          <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">বুঝেছেন অঙ্ক</p>
          <p className="font-mono text-lg font-bold text-emerald-600 dark:text-emerald-400">
            {toBengaliNumber(solvedCount)}/২০
          </p>
        </div>
        <div className="glass-card rounded-2xl p-3">
          <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">সর্বোচ্চ এক্সাম</p>
          <p className="font-mono text-lg font-bold text-amber-600 dark:text-amber-400">
            {toBengaliNumber(mastery.bestPercent)}%
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {KINEMATICS_BADGES.map((badge) => {
          const unlocked = unlockMap[badge.id];
          return (
            <div
              key={badge.id}
              className={`glass-card flex items-center gap-3.5 rounded-2xl p-4 ${unlocked ? '' : 'opacity-60'}`}
            >
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm ${
                  unlocked ? `bg-gradient-to-br ${badge.color}` : 'bg-slate-400 dark:bg-slate-700'
                }`}
              >
                <Medal className="h-6 w-6" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">{badge.title}</h4>
                  {unlocked && (
                    <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-900/45 dark:text-emerald-200">
                      অর্জিত
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{badge.desc}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ========================================================
   TAB 5: EXAM STRATEGY (application tab)
   ======================================================== */
function StrategyTab() {
  const tips = [
    {
      icon: Target,
      title: 'একক রূপান্তরের ফাঁদ এড়ান',
      latex: '72\\text{ km/h} = \\frac{72}{3.6} = 20\\text{ m/s}, \\quad 4\\text{ cm} = 0.04\\text{ m}',
      accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'km/h, cm ও g দেওয়া থাকলে শুরুতেই m/s, m ও kg এককে বদলে নিলে ৮০% গণনাগত ভুল এড়ানো যায়।',
    },
    {
      icon: Award,
      title: 'MCQ-তে শর্টকাট ব্যবহার করুন',
      latex: 'N = \\frac{n^2}{2n-1}, \\quad \\theta_{\\text{opt}} = 45^\\circ \\mp \\frac{\\beta}{2}',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'বুলেট-তক্তা, বাউন্স উচ্চতা ও আনত তলের সর্বোচ্চ পাল্লার অঙ্কগুলোতে সরাসরি শর্টকাট প্রয়োগ করে সময় বাঁচান।',
    },
    {
      icon: Shield,
      title: 'চিহ্ন প্রথা (Sign Convention)',
      latex: '-h = ut - \\frac{1}{2}gt^2, \\qquad N_{\\text{top}} = m\\left(\\frac{v^2}{R} - g\\right)',
      accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      desc: 'সেতু বা টাওয়ার থেকে উপরে ছোড়া বস্তুর সরণ ঋণাত্মক (−h) এবং লুপের শীর্ষে N ও mg একই দিকে ধরুন।',
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {tips.map((t) => {
        const Icon = t.icon;
        return (
          <div key={t.title} className="glass-card flex flex-col gap-3 rounded-2xl p-4">
            <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${t.accent}`}>
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">{t.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">{t.desc}</p>
            </div>
            <div className="mt-auto">
              <FormulaRenderer latex={t.latex} label="" className="py-2" />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function KinematicsExamHubLab({ activeTab }) {
  const [mastery, setMastery] = useState(() => readMastery());

  const handleToggleSolved = (id) => {
    setMastery((prev) => {
      const exists = prev.solvedIds.includes(id);
      const next = {
        ...prev,
        solvedIds: exists ? prev.solvedIds.filter((x) => x !== id) : [...prev.solvedIds, id],
      };
      writeMastery(next);
      return next;
    });
  };

  const handleExamFinished = (percent) => {
    setMastery((prev) => {
      const next = {
        ...prev,
        attempts: prev.attempts + 1,
        bestPercent: Math.max(prev.bestPercent, percent),
      };
      writeMastery(next);
      return next;
    });
  };

  if (activeTab === 'formula') return <SummaryCheatSheetTab />;
  if (activeTab === 'why') return <TwentyProblemsTab solvedIds={mastery.solvedIds} onToggleSolved={handleToggleSolved} />;
  if (activeTab === 'practical') return <BadgesProgressTab mastery={mastery} />;
  if (activeTab === 'application') return <StrategyTab />;
  return <ExamHubTab mastery={mastery} onExamFinished={handleExamFinished} />;
}
