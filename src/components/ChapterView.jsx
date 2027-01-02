import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpenCheck,
  BookOpenText,
  Calculator,
  CheckCircle2,
  ChevronDown,
  FileText,
  FlaskConical,
  HelpCircle,
  Lightbulb,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Wand2,
  XCircle,
} from 'lucide-react';
import { useProgress } from '../context/ProgressContext';
import {
  getChapterCreativeQuestions,
  getChapterMathProblems,
  getChapterMcqs,
} from '../data/chapterStudyGuide';
import { toBengaliNumber } from '../data/subjects';
import { FormulaRenderer } from './FormulaRenderer';
import { ProgressRing } from './ProgressRing';
import { RichMathText } from './RichMathText';
import { ChapterIcon, getChapterPastelTheme } from './SubjectChapterIcons';

const OPTION_LABELS = ['ক', 'খ', 'গ', 'ঘ'];

const STUDY_STEPS = [
  { id: 'concept', stepNum: '১', label: 'কনসেপ্ট', fullTitle: 'কনসেপ্ট ও পাঠ', icon: BookOpenText },
  { id: 'lab', stepNum: '২', label: 'সিমুলেশন', fullTitle: '২D/৩D সিমুলেশন ও ল্যাব', icon: FlaskConical },
  { id: 'math', stepNum: '৩', label: 'ম্যাথ', fullTitle: 'গাণিতিক উদাহরণ ও সমাধান', icon: Calculator },
  { id: 'cq', stepNum: '৪', label: 'সৃজনশীল', fullTitle: 'সৃজনশীল প্রশ্ন (CQ)', icon: FileText },
  { id: 'mcq', stepNum: '৫', label: 'MCQ', fullTitle: 'বহুনির্বাচনি কুইজ (MCQ)', icon: HelpCircle },
  { id: 'summary', stepNum: '৬', label: 'সারসংক্ষেপ', fullTitle: 'সারসংক্ষেপ ও বাকি সব', icon: BookOpenCheck },
];

export function ChapterView({
  subject,
  chapter,
  chapterIndex = 0,
  onBack,
  onSelectTopic,
  onOpenSolvedExamples,
  onOpenReverseSolver,
  onOpenFormulaSheet,
}) {
  const { isCompleted, isBookmarked, awardQuizXp } = useProgress();
  const [activeStep, setActiveStep] = useState('concept');
  const [openMathIds, setOpenMathIds] = useState(() => new Set());
  const [openCqKeys, setOpenCqKeys] = useState(() => new Set());

  // Inline MCQ Quiz state (reset cleanly per chapter)
  const [mcqSelections, setMcqSelections] = useState({});
  const [mcqRewarded, setMcqRewarded] = useState(false);

  const mathProblems = useMemo(() => getChapterMathProblems(chapter), [chapter]);
  const creativeQuestions = useMemo(() => getChapterCreativeQuestions(chapter), [chapter]);
  const mcqQuestions = useMemo(() => getChapterMcqs(chapter), [chapter]);
  const liveLabTopics = useMemo(() => chapter.topics.filter((t) => t.hasLiveLab), [chapter]);

  useEffect(() => {
    setActiveStep('concept');
    setOpenMathIds(mathProblems[0] ? new Set([mathProblems[0].id]) : new Set());
    setOpenCqKeys(new Set());
    setMcqSelections({});
    setMcqRewarded(false);
  }, [chapter.id, mathProblems]);

  const pastel = getChapterPastelTheme(chapterIndex);
  const totalTopics = chapter.topics.length;
  const completedCount = chapter.topics.filter((t) => isCompleted(t.id)).length;
  const chapterPct = totalTopics > 0 ? Math.round((completedCount / totalTopics) * 100) : 0;

  const currentStepIndex = STUDY_STEPS.findIndex((s) => s.id === activeStep);
  const nextStep = STUDY_STEPS[currentStepIndex + 1] ?? null;

  const mcqAnsweredCount = Object.keys(mcqSelections).length;
  const mcqCorrectCount = mcqQuestions.reduce(
    (sum, q) => sum + (mcqSelections[q.id] === q.correctIndex ? 1 : 0),
    0
  );

  const toggleMath = (id) => {
    setOpenMathIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleCqPart = (key) => {
    setOpenCqKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleSelectMcq = (questionId, optionIndex) => {
    if (mcqSelections[questionId] !== undefined) return;
    const nextSelections = { ...mcqSelections, [questionId]: optionIndex };
    setMcqSelections(nextSelections);

    if (
      !mcqRewarded &&
      Object.keys(nextSelections).length === mcqQuestions.length &&
      mcqQuestions.length > 0 &&
      typeof awardQuizXp === 'function'
    ) {
      awardQuizXp(`chapter-${chapter.id}`);
      setMcqRewarded(true);
    }
  };

  const resetMcq = () => {
    setMcqSelections({});
    setMcqRewarded(false);
  };

  const getBadgeCount = (stepId) => {
    if (stepId === 'concept') return totalTopics;
    if (stepId === 'lab') return liveLabTopics.length;
    if (stepId === 'math') return mathProblems.length;
    if (stepId === 'cq') return creativeQuestions.length;
    if (stepId === 'mcq') return mcqQuestions.length;
    return null;
  };

  const renderNextStepFooter = () => {
    if (!nextStep) return null;
    const NextIcon = nextStep.icon;
    return (
      <div className="pt-2">
        <button
          type="button"
          onClick={() => {
            setActiveStep(nextStep.id);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="group flex w-full items-center justify-between gap-3 rounded-2xl border border-sky-200/85 bg-gradient-to-r from-sky-600 to-indigo-600 px-4 py-3 text-left text-white shadow-sm transition-all hover:opacity-95 active:scale-[0.99] dark:from-sky-500 dark:to-indigo-500"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/20">
              <NextIcon className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[10.5px] font-semibold text-white/85">পরবর্তী ধাপ</p>
              <p className="truncate text-sm font-bold">
                {nextStep.stepNum}. {nextStep.fullTitle}
              </p>
            </div>
          </div>
          <ArrowRight
            className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-1"
            aria-hidden="true"
          />
        </button>
      </div>
    );
  };

  return (
    <section className="space-y-2.5 sm:space-y-4">
      {/* Ultra-Compact Chapter Header (~66px) so learning steps & content sit immediately above the fold */}
      <header
        className={`flex items-center justify-between gap-2.5 rounded-2xl border px-2.5 py-2 shadow-[0_6px_22px_rgba(15,23,42,0.06)] backdrop-blur-xl dark:shadow-[0_8px_24px_rgba(0,0,0,0.4)] sm:px-4 sm:py-3 ${pastel.card}`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="বিষয়ে ফিরে যান"
            className="glass-pill inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:hover:bg-slate-800 sm:h-9 sm:w-auto sm:gap-1 sm:px-2.5"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span className="hidden text-xs font-bold sm:inline">পেছনে</span>
          </button>

          <span
            className={`hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl border shadow-xs sm:flex ${pastel.iconWrap}`}
          >
            <ChapterIcon chapterId={chapter.id} className="h-7 w-7" />
          </span>

          <div className="min-w-0 flex-1">
            <p className="truncate text-[10.5px] font-bold text-slate-700 dark:text-slate-200 sm:text-xs">
              {subject.shortTitle} · অধ্যায় {toBengaliNumber(chapter.chapterNumber)} ·{' '}
              {toBengaliNumber(completedCount)}/{toBengaliNumber(totalTopics)} পাঠ
              {liveLabTopics.length > 0 ? ` · ${toBengaliNumber(liveLabTopics.length)} ল্যাব` : ''}
            </p>
            <h1 className="font-display truncate text-[15px] font-bold leading-snug text-slate-900 dark:text-white sm:text-xl">
              {chapter.title}
            </h1>
          </div>
        </div>

        <ProgressRing
          percent={chapterPct}
          size={42}
          strokeWidth={4}
          indicatorClassName={subject.accentText}
          textClassName="text-[10px] font-bold text-slate-900 dark:text-white"
          ariaLabel={`${chapter.title} অগ্রগতি ${toBengaliNumber(chapterPct)}%`}
        />
      </header>

      {/* Universal 6-Step Guided Learning Flow Strip */}
      <nav
        aria-label="অধ্যায়ের ধারাবাহিক পড়ার ধাপ"
        className="glass-pill formula-scroll-area flex items-center gap-1 overflow-x-auto rounded-2xl p-1 sm:gap-1.5 sm:p-1.5"
      >
        {STUDY_STEPS.map((step) => {
          const Icon = step.icon;
          const isActive = activeStep === step.id;
          const count = getBadgeCount(step.id);

          return (
            <button
              key={step.id}
              type="button"
              onClick={() => setActiveStep(step.id)}
              aria-current={isActive ? 'step' : undefined}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-xs font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 sm:flex-1 sm:justify-center sm:px-3 sm:text-[13px] ${
                isActive
                  ? 'bg-gradient-to-r from-sky-600 to-indigo-600 text-white shadow-sm dark:from-sky-500 dark:to-indigo-500'
                  : 'text-slate-700 hover:bg-white/80 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/10'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {step.stepNum}. {step.label}
              </span>
              {count !== null && count > 0 && (
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                    isActive
                      ? 'bg-white/25 text-white'
                      : 'bg-slate-900/8 text-slate-700 dark:bg-white/15 dark:text-slate-200'
                  }`}
                >
                  {toBengaliNumber(count)}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* STEP 1: কনসেপ্ট ও পাঠ */}
      {activeStep === 'concept' && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white sm:text-base">
              ১. প্রথমে মূল কনসেপ্ট ও পাঠগুলো পরিষ্কার করুন
            </h2>
          </div>

          {chapter.topics.map((topic, idx) => {
            const completed = isCompleted(topic.id);
            const bookmarked = isBookmarked(topic.id);

            return (
              <button
                key={topic.id}
                type="button"
                onClick={() => onSelectTopic(topic.id)}
                className="group glass-card flex w-full flex-col gap-2 rounded-2xl p-3 text-left transition-all hover:border-sky-400/75 hover:bg-white/95 active:scale-[0.99] dark:hover:border-sky-400/45 dark:hover:bg-slate-900/90 sm:p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-sky-600/12 text-xs font-bold text-sky-900 dark:bg-sky-500/25 dark:text-sky-200">
                      {toBengaliNumber(idx + 1)}
                    </span>
                    <h3 className="text-[14px] font-bold leading-snug text-slate-900 dark:text-white sm:text-[15.5px]">
                      {topic.title}
                    </h3>
                    {topic.hasLiveLab && (
                      <span className="rounded-md bg-emerald-600/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-500/25 dark:text-emerald-200">
                        লাইভ ল্যাব
                      </span>
                    )}
                    {bookmarked && (
                      <Star
                        className="h-3.5 w-3.5 shrink-0 fill-amber-500 text-amber-500"
                        aria-label="সংরক্ষিত"
                      />
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {completed ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100/90 px-2 py-0.5 text-[10.5px] font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        <span>সম্পন্ন</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100/90 px-2 py-0.5 text-[10.5px] font-bold text-amber-900 dark:bg-amber-500/20 dark:text-amber-200">
                        <Sparkles className="h-3 w-3" aria-hidden="true" />
                        <span>+১০ XP</span>
                      </span>
                    )}
                    <ArrowRight
                      className={`h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5 ${pastel.accent}`}
                      aria-hidden="true"
                    />
                  </div>
                </div>

                {topic.shortDesc && (
                  <p className="line-clamp-2 text-xs leading-relaxed text-slate-700 dark:text-slate-200 sm:text-[13px]">
                    {topic.shortDesc}
                  </p>
                )}

                <div className="w-full rounded-xl border border-white/80 bg-white/85 px-2.5 py-1.5 text-center shadow-xs dark:border-white/10 dark:bg-slate-950/65">
                  <FormulaRenderer
                    latex={topic.formulaLatex}
                    html={topic.formulaHtml}
                    inline
                    display
                    className="justify-center text-[12.5px] font-semibold text-slate-900 dark:text-white sm:text-sm"
                  />
                </div>
              </button>
            );
          })}

          {renderNextStepFooter()}
        </div>
      )}

      {/* STEP 2: ২D/৩D সিমুলেশন ও লাইভ ল্যাব */}
      {activeStep === 'lab' && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white sm:text-base">
              ২. হাতে-কলমে ২D/৩D সিমুলেশন ও এনিমেশন দেখুন
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {(liveLabTopics.length > 0 ? liveLabTopics : chapter.topics).map((topic, idx) => (
              <button
                key={topic.id}
                type="button"
                onClick={() => onSelectTopic(topic.id)}
                className="group glass-card flex flex-col justify-between gap-2.5 rounded-2xl p-3.5 text-left transition-all hover:border-emerald-400/75 active:scale-[0.99] dark:hover:border-emerald-400/45"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/12 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200">
                      <FlaskConical className="h-3 w-3" aria-hidden="true" />
                      <span>
                        {topic.hasLiveLab ? `লাইভ ল্যাব ${toBengaliNumber(idx + 1)}` : `স্যান্ডবক্স ${toBengaliNumber(idx + 1)}`}
                      </span>
                    </span>
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-emerald-600 text-white shadow-xs transition-transform group-hover:scale-105">
                      <Play className="h-3.5 w-3.5 fill-current pl-0.5" aria-hidden="true" />
                    </span>
                  </div>
                  <h3 className="text-sm font-bold leading-snug text-slate-900 dark:text-white sm:text-[15px]">
                    {topic.title}
                  </h3>
                  <p className="line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {topic.shortDesc}
                  </p>
                </div>

                <div className="flex items-center justify-between border-t border-slate-900/8 pt-2 text-xs font-bold text-emerald-700 dark:border-white/10 dark:text-emerald-300">
                  <span>সিমুলেশন চালু করুন</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </div>
              </button>
            ))}
          </div>

          {renderNextStepFooter()}
        </div>
      )}

      {/* STEP 3: ম্যাথ ও উদাহরণ (Inline Chapter-Scoped Worked Problems!) */}
      {activeStep === 'math' && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white sm:text-base">
              ৩. এই অধ্যায়ের গাণিতিক উদাহরণ ও সমাধান
            </h2>
            {onOpenSolvedExamples && (
              <button
                type="button"
                onClick={() => onOpenSolvedExamples(chapter.topics[0]?.id ?? null)}
                className="text-xs font-bold text-indigo-700 hover:underline dark:text-indigo-300"
              >
                সব অধ্যায়ের বোর্ড অঙ্ক →
              </button>
            )}
          </div>

          {mathProblems.map((prob, idx) => {
            const isOpen = openMathIds.has(prob.id);
            return (
              <div
                key={prob.id}
                className="glass-card overflow-hidden rounded-2xl border border-indigo-200/75 dark:border-indigo-400/20"
              >
                <button
                  type="button"
                  onClick={() => toggleMath(prob.id)}
                  aria-expanded={isOpen}
                  className="flex w-full items-start justify-between gap-2.5 p-3.5 text-left transition-colors hover:bg-indigo-50/50 dark:hover:bg-indigo-950/30"
                >
                  <div className="min-w-0 space-y-1">
                    <span className="inline-flex rounded-md bg-indigo-100 px-2 py-0.5 text-[10.5px] font-bold text-indigo-900 dark:bg-indigo-500/25 dark:text-indigo-200">
                      ম্যাথ {toBengaliNumber(idx + 1)} · {prob.tag}
                    </span>
                    <h3 className="text-sm font-bold leading-snug text-slate-900 dark:text-white sm:text-[15px]">
                      {prob.title}
                    </h3>
                    <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200 sm:text-[13px]">
                      <RichMathText text={prob.question} />
                    </p>
                  </div>
                  <ChevronDown
                    className={`mt-1 h-4 w-4 shrink-0 text-indigo-700 transition-transform dark:text-indigo-300 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {isOpen && (
                  <div className="space-y-3 border-t border-indigo-200/60 bg-white/70 p-3.5 dark:border-white/10 dark:bg-slate-950/45">
                    {prob.givenLines.length > 0 && (
                      <div className="rounded-xl bg-slate-100/90 p-2.5 text-xs text-slate-800 dark:bg-slate-900 dark:text-slate-200">
                        <p className="mb-1 font-bold text-slate-900 dark:text-white">দেওয়া আছে:</p>
                        {prob.givenLines.map((line, i) => (
                          <p key={i} className="leading-relaxed">
                            • <RichMathText text={line} />
                          </p>
                        ))}
                      </div>
                    )}

                    <div className="space-y-2">
                      {prob.steps.map((step, sIdx) => (
                        <div key={sIdx} className="space-y-1.5">
                          {step.text && (
                            <p className="text-xs font-medium leading-relaxed text-slate-800 dark:text-slate-100 sm:text-[13px]">
                              <RichMathText text={step.text} />
                            </p>
                          )}
                          {(step.latex || step.html) && (
                            <div className="rounded-xl border border-slate-200/80 bg-white/90 px-2.5 py-2 dark:border-white/10 dark:bg-slate-900/90">
                              <FormulaRenderer
                                latex={step.latex}
                                html={step.html}
                                label=""
                                display
                                inline
                                className="justify-center text-[13px] font-semibold text-slate-900 dark:text-white"
                              />
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-300/70 bg-emerald-50/90 px-3 py-2 text-xs font-bold text-emerald-950 dark:border-emerald-400/30 dark:bg-emerald-950/45 dark:text-emerald-100">
                      <span>উত্তর: <RichMathText text={prob.answer} /></span>
                      {prob.topicId && (
                        <button
                          type="button"
                          onClick={() => onSelectTopic(prob.topicId)}
                          className="shrink-0 text-emerald-800 underline dark:text-emerald-300"
                        >
                          ল্যাবে দেখুন →
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {renderNextStepFooter()}
        </div>
      )}

      {/* STEP 4: সৃজনশীল (CQ — ক, খ, গ, ঘ) */}
      {activeStep === 'cq' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white sm:text-base">
              ৪. সৃজনশীল প্রশ্ন ও মডেল সমাধান (CQ)
            </h2>
          </div>

          {creativeQuestions.length === 0 ? (
            <div className="glass-card rounded-2xl p-5 text-center text-sm text-slate-700 dark:text-slate-200">
              এই অধ্যায়ের সৃজনশীল প্রশ্ন শীঘ্রই যুক্ত করা হবে।
            </div>
          ) : (
            creativeQuestions.map((cq, qIdx) => (
              <div
                key={cq.id}
                className="glass-card overflow-hidden rounded-2xl border border-amber-200/80 dark:border-amber-400/20"
              >
                <div className="border-b border-amber-200/70 bg-amber-50/75 p-3.5 dark:border-amber-400/20 dark:bg-amber-950/35">
                  <span className="inline-flex rounded-md bg-amber-200/80 px-2 py-0.5 text-[10.5px] font-bold text-amber-950 dark:bg-amber-500/25 dark:text-amber-100">
                    সৃজনশীল {toBengaliNumber(qIdx + 1)} · {cq.boardTag}
                  </span>
                  <p className="mt-2 text-xs font-medium leading-relaxed text-slate-900 dark:text-slate-100 sm:text-sm">
                    <strong className="font-bold text-amber-950 dark:text-amber-200">উদ্দীপক: </strong>
                    <RichMathText text={cq.stem} />
                  </p>
                </div>

                <div className="divide-y divide-slate-200/70 dark:divide-white/10">
                  {cq.parts.map((part) => {
                    const key = `${cq.id}-${part.label}`;
                    const isOpen = openCqKeys.has(key);
                    return (
                      <div key={key} className="bg-white/65 dark:bg-slate-950/35">
                        <button
                          type="button"
                          onClick={() => toggleCqPart(key)}
                          aria-expanded={isOpen}
                          className="flex w-full items-start justify-between gap-2.5 px-3.5 py-2.5 text-left transition-colors hover:bg-amber-50/40 dark:hover:bg-white/5"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <p className="text-xs font-bold leading-snug text-slate-900 dark:text-white sm:text-[13.5px]">
                              <span className="mr-1.5 inline-flex h-5 w-5 items-center justify-center rounded-md bg-amber-500/15 text-[11px] font-bold text-amber-900 dark:text-amber-200">
                                {part.label}
                              </span>
                              <RichMathText text={part.question} />
                            </p>
                            <p className="pl-6.5 text-[10.5px] font-semibold text-slate-600 dark:text-slate-400">
                              {part.type} · নম্বর {part.mark}
                            </p>
                          </div>
                          <span className="mt-0.5 shrink-0 rounded-full bg-slate-900/6 px-2 py-0.5 text-[10.5px] font-bold text-slate-700 dark:bg-white/10 dark:text-slate-200">
                            {isOpen ? 'লুকান' : 'উত্তর'}
                          </span>
                        </button>

                        {isOpen && (
                          <div className="border-t border-slate-200/60 bg-emerald-50/60 px-3.5 py-2.5 text-xs leading-relaxed text-slate-800 dark:border-white/10 dark:bg-emerald-950/35 dark:text-slate-100 sm:text-[13px]">
                            <strong className="font-bold text-emerald-800 dark:text-emerald-300">
                              সমাধান:{' '}
                            </strong>
                            <RichMathText text={part.answer} />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}

          {renderNextStepFooter()}
        </div>
      )}

      {/* STEP 5: MCQ কুইজ (Inline Interactive Practice with Score & XP!) */}
      {activeStep === 'mcq' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white sm:text-base">
                ৫. বহুনির্বাচনি কুইজ (MCQ)
              </h2>
              <p className="text-[11.5px] font-medium text-slate-600 dark:text-slate-300">
                সঠিক: {toBengaliNumber(mcqCorrectCount)}/{toBengaliNumber(mcqAnsweredCount)} (মোট{' '}
                {toBengaliNumber(mcqQuestions.length)}টি)
              </p>
            </div>
            {mcqAnsweredCount > 0 && (
              <button
                type="button"
                onClick={resetMcq}
                className="glass-pill inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold hover:bg-white dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>পুনরায় দিন</span>
              </button>
            )}
          </div>

          {mcqAnsweredCount === mcqQuestions.length && mcqQuestions.length > 0 && (
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-300/80 bg-emerald-50/90 px-3.5 py-3 text-emerald-950 dark:border-emerald-400/35 dark:bg-emerald-950/50 dark:text-emerald-100">
              <div className="flex items-center gap-2">
                <Award className="h-5 w-5 text-emerald-600 dark:text-emerald-300" aria-hidden="true" />
                <p className="text-xs font-bold sm:text-sm">
                  কুইজ সম্পন্ন! স্কোর: {toBengaliNumber(mcqCorrectCount)}/
                  {toBengaliNumber(mcqQuestions.length)}
                  {mcqRewarded ? ' (+২০ XP অর্জিত!)' : ''}
                </p>
              </div>
            </div>
          )}

          {mcqQuestions.map((q, qIdx) => {
            const picked = mcqSelections[q.id];
            const answered = picked !== undefined;

            return (
              <div key={q.id} className="glass-card space-y-2.5 rounded-2xl p-3.5">
                <p className="text-xs font-bold leading-relaxed text-slate-900 dark:text-white sm:text-sm">
                  <span className="mr-1.5 inline-flex h-5 w-5 items-center justify-center rounded-md bg-sky-600/15 text-[11px] font-bold text-sky-900 dark:bg-sky-500/25 dark:text-sky-200">
                    {toBengaliNumber(qIdx + 1)}
                  </span>
                  <RichMathText text={q.question} />
                </p>

                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {q.options.map((opt, optIdx) => {
                    const isPicked = picked === optIdx;
                    const isRight = optIdx === q.correctIndex;
                    let cls =
                      'border-white/75 bg-white/75 text-slate-900 hover:border-sky-400 dark:border-white/15 dark:bg-slate-900/60 dark:text-slate-100';
                    if (answered) {
                      if (isRight) {
                        cls =
                          'border-emerald-500 bg-emerald-50 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-950/60 dark:text-emerald-100';
                      } else if (isPicked) {
                        cls =
                          'border-rose-500 bg-rose-50 text-rose-950 dark:border-rose-400 dark:bg-rose-950/60 dark:text-rose-100';
                      } else {
                        cls =
                          'border-white/40 bg-white/35 text-slate-500 dark:border-white/10 dark:bg-slate-900/35 dark:text-slate-400';
                      }
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        disabled={answered}
                        onClick={() => handleSelectMcq(q.id, optIdx)}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors disabled:cursor-default sm:text-[13px] ${cls}`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-slate-900/8 text-[11px] font-bold dark:bg-white/15">
                            {OPTION_LABELS[optIdx]}
                          </span>
                          <span><RichMathText text={opt} /></span>
                        </span>
                        {answered && isRight && (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-300" aria-hidden="true" />
                        )}
                        {answered && isPicked && !isRight && (
                          <XCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-300" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {answered && (
                  <div className="space-y-1.5 rounded-xl bg-slate-100/85 p-2.5 text-xs leading-relaxed text-slate-800 dark:bg-slate-900/75 dark:text-slate-200">
                    {q.formulaHtml && (
                      <FormulaRenderer
                        html={q.formulaHtml}
                        inline
                        display
                        className="justify-start text-xs font-semibold text-sky-900 dark:text-sky-200"
                      />
                    )}
                    <p>
                      <strong className="font-bold">ব্যাখ্যা: </strong>
                      <RichMathText text={q.explanation} />
                    </p>
                  </div>
                )}
              </div>
            );
          })}

          {renderNextStepFooter()}
        </div>
      )}

      {/* STEP 6: সারসংক্ষেপ ও বাকি সব */}
      {activeStep === 'summary' && (
        <article className="space-y-4 rounded-2xl border border-slate-200/85 bg-white/95 p-4 shadow-[0_8px_28px_rgba(15,23,42,0.06)] dark:border-white/12 dark:bg-slate-900/92 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-3 dark:border-white/10">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              ৬. অধ্যায় সারসংক্ষেপ, সূত্র শিট ও বাকি টুলস
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {onOpenReverseSolver && (
                <button
                  type="button"
                  onClick={() => onOpenReverseSolver(chapter.topics[0]?.id ?? null)}
                  className="glass-pill inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold text-sky-800 hover:bg-white dark:text-sky-200 dark:hover:bg-slate-800"
                >
                  <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>চলক সলভার</span>
                </button>
              )}
              {onOpenFormulaSheet && (
                <button
                  type="button"
                  onClick={onOpenFormulaSheet}
                  className="glass-pill inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold text-violet-800 hover:bg-white dark:text-violet-200 dark:hover:bg-slate-800"
                >
                  <BookOpenText className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>সব সূত্র</span>
                </button>
              )}
            </div>
          </div>

          <section className="space-y-2">
            <h3 className="font-display text-sm font-bold text-indigo-800 dark:text-indigo-300">
              অধ্যায়ের মূল সূত্রসমূহ
            </h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {chapter.topics.map((topic) => (
                <div
                  key={topic.id}
                  className="flex flex-col justify-between rounded-xl border border-indigo-200/70 bg-indigo-50/55 p-3 dark:border-indigo-400/20 dark:bg-indigo-950/30"
                >
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    {topic.title}
                  </p>
                  <div className="my-2 rounded-lg border border-white/90 bg-white/90 px-2.5 py-2 text-center dark:border-white/10 dark:bg-slate-900/80">
                    <FormulaRenderer
                      latex={topic.formulaLatex}
                      html={topic.formulaHtml}
                      inline
                      display
                      className="justify-center text-sm font-semibold text-slate-900 dark:text-white"
                    />
                  </div>
                  {Array.isArray(topic.variables) && topic.variables.length > 0 && (
                    <p className="text-[11px] leading-relaxed text-slate-700 dark:text-slate-300">
                      চলক:{' '}
                      <RichMathText
                        text={topic.variables
                          .map((v) => `${v.symbol} = ${v.name}${v.unit ? ` (${v.unit})` : ''}`)
                          .join(' · ')}
                      />
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-amber-200/80 bg-amber-50/75 p-3.5 dark:border-amber-400/25 dark:bg-amber-950/30">
            <div className="flex items-start gap-2.5">
              <Lightbulb
                className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400"
                aria-hidden="true"
              />
              <div className="space-y-1 text-xs leading-relaxed text-slate-800 dark:text-slate-100 sm:text-sm">
                <p className="font-bold text-amber-900 dark:text-amber-200">
                  পরীক্ষার প্রস্তুতির ক্রম (সেরা পদ্ধতি):
                </p>
                <p>১) কনসেপ্ট ও পাঠ → ২) ২D/৩D সিমুলেশন দেখে অনুধাবন → ৩) গাণিতিক উদাহরণ → ৪) সৃজনশীল (CQ) → ৫) MCQ কুইজ → ৬) সারসংক্ষেপ রিভিশন।</p>
              </div>
            </div>
          </section>
        </article>
      )}
    </section>
  );
}
