import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpenCheck,
  BookOpenText,
  CheckCircle2,
  ChevronDown,
  Circle,
  ClipboardList,
  FileText,
  GraduationCap,
  HelpCircle,
  Lightbulb,
  ListChecks,
  RotateCcw,
  SlidersHorizontal,
  Star,
  Wand2,
  XCircle,
} from 'lucide-react';
import { useProgress } from '../context/ProgressContext';
import { SUBJECTS, toBengaliNumber } from '../data/subjects';
import { getTopicPracticeData } from '../data/topicPracticeData';
import { customLabRegistry } from '../modules/labRegistry';
import { FormulaRenderer } from './FormulaRenderer';
import { RichMathText } from './RichMathText';
import { UniversalSandbox } from './UniversalSandbox';

const OPTION_LABELS = ['ক', 'খ', 'গ', 'ঘ'];

function SectionHeader({ stepNum, title, subtitle, icon: Icon, badgeText, accentClass }) {
  return (
    <div className="flex items-start justify-between gap-2.5 border-b border-slate-200/75 px-3.5 py-3 dark:border-white/10 sm:px-5 sm:py-3.5">
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${accentClass}`}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-[15px] font-bold leading-snug text-slate-900 dark:text-white sm:text-base">
            {stepNum}. {title}
          </h2>
          {subtitle && (
            <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
              {subtitle}
            </p>
          )}
        </div>
      </div>
      {badgeText && (
        <span className="shrink-0 rounded-lg bg-slate-900/6 px-2 py-0.5 text-[11px] font-bold tabular-nums text-slate-700 dark:bg-white/10 dark:text-slate-200">
          {badgeText}
        </span>
      )}
    </div>
  );
}

function EmptySectionNotice({ message }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300/85 bg-slate-50/70 px-4 py-6 text-center text-xs font-medium text-slate-500 dark:border-white/15 dark:bg-slate-900/40 dark:text-slate-400 sm:text-sm">
      {message}
    </div>
  );
}

export function TopicWorkspace({
  topic,
  onBack,
  onSelectSubject,
  onOpenSolvedExamples,
  onOpenReverseSolver,
  simulationFocusNonce = 0,
}) {
  const { isCompleted, isBookmarked, toggleComplete, toggleBookmark, awardQuizXp } = useProgress();
  const simSectionRef = useRef(null);

  const [mcqSelections, setMcqSelections] = useState({});
  const [mcqRewarded, setMcqRewarded] = useState(false);
  const [openCqKeys, setOpenCqKeys] = useState(() => new Set());
  const [openAdmissionIds, setOpenAdmissionIds] = useState(() => new Set());

  const subjectMeta = SUBJECTS.find((item) => item.id === topic.paperId);
  const CustomLabComponent = customLabRegistry[topic.id];
  const hasLiveLab = Boolean(CustomLabComponent || topic.hasLiveLab);

  const completed = isCompleted(topic.id);
  const bookmarked = isBookmarked(topic.id);

  const { mcqs, cqs, admissionQuestions } = useMemo(() => getTopicPracticeData(topic), [topic]);

  useEffect(() => {
    setMcqSelections({});
    setMcqRewarded(false);
    setOpenCqKeys(new Set());
    setOpenAdmissionIds(admissionQuestions[0] ? new Set([admissionQuestions[0].id]) : new Set());
  }, [topic.id, admissionQuestions]);

  useEffect(() => {
    if (simulationFocusNonce > 0 && simSectionRef.current) {
      simSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [simulationFocusNonce]);

  const mcqAnsweredCount = Object.keys(mcqSelections).length;
  const mcqCorrectCount = mcqs.reduce(
    (sum, q) => sum + (mcqSelections[q.id] === q.correctIndex ? 1 : 0),
    0
  );

  const handleSelectMcq = (questionId, optionIndex) => {
    if (mcqSelections[questionId] !== undefined) return;
    const nextSelections = { ...mcqSelections, [questionId]: optionIndex };
    setMcqSelections(nextSelections);

    if (
      !mcqRewarded &&
      Object.keys(nextSelections).length === mcqs.length &&
      mcqs.length > 0 &&
      typeof awardQuizXp === 'function'
    ) {
      awardQuizXp(`topic-${topic.id}`);
      setMcqRewarded(true);
    }
  };

  const resetMcq = () => {
    setMcqSelections({});
    setMcqRewarded(false);
  };

  const toggleCqPart = (key) => {
    setOpenCqKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleAdmission = (id) => {
    setOpenAdmissionIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const renderLabSection = (tabId) =>
    CustomLabComponent ? (
      <CustomLabComponent topic={topic} activeTab={tabId} />
    ) : (
      <UniversalSandbox topic={topic} activeTab={tabId} />
    );

  return (
    <article className="space-y-3.5 pb-24 sm:space-y-5 sm:pb-12">
      {/* Compact Sticky-Ready Top Bar */}
      <header
        className={`flex items-center justify-between gap-2 rounded-2xl border px-2.5 py-2 sm:px-3.5 sm:py-2.5 ${
          subjectMeta?.cardBg ?? 'glass-card'
        } ${subjectMeta?.cardBorder ?? 'border-white/70 dark:border-white/15'}`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="অধ্যায়ে ফিরে যান"
            className="glass-pill inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:hover:bg-slate-800 sm:h-9 sm:w-auto sm:gap-1.5 sm:px-2.5"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span className="hidden text-xs font-bold sm:inline">পেছনে</span>
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <h1 className="font-display truncate text-[14.5px] font-bold leading-tight text-slate-900 dark:text-white sm:text-base">
                {topic.title}
              </h1>
              {hasLiveLab && (
                <span className="hidden shrink-0 rounded-md bg-emerald-600/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-500/25 dark:text-emerald-200 sm:inline">
                  লাইভ
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => onSelectSubject(topic.paperId)}
              className="block max-w-full truncate text-[10.5px] font-semibold text-slate-600 hover:text-sky-700 hover:underline dark:text-slate-300 dark:hover:text-sky-300"
            >
              {topic.paperTitle} › অধ্যায় {toBengaliNumber(topic.chapterNumber)}
            </button>
          </div>
        </div>

        {/* Compact Action Buttons */}
        <div className="flex shrink-0 items-center gap-1">
          {onOpenReverseSolver && (
            <button
              type="button"
              onClick={() => onOpenReverseSolver(topic.id)}
              aria-label="চলক সলভার"
              title="চলক সলভার"
              className="glass-pill inline-flex h-8 w-8 items-center justify-center rounded-xl text-sky-700 transition-colors hover:bg-sky-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-sky-300 dark:hover:bg-sky-900/50 sm:w-auto sm:gap-1 sm:px-2.5"
            >
              <Wand2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden text-xs font-bold md:inline">সলভার</span>
            </button>
          )}

          {onOpenSolvedExamples && (
            <button
              type="button"
              onClick={() => onOpenSolvedExamples(topic.id)}
              aria-label="বোর্ড অঙ্ক ও উদাহরণ"
              title="বোর্ড অঙ্ক"
              className="glass-pill inline-flex h-8 w-8 items-center justify-center rounded-xl text-indigo-700 transition-colors hover:bg-indigo-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-indigo-300 dark:hover:bg-indigo-900/50 sm:w-auto sm:gap-1 sm:px-2.5"
            >
              <BookOpenCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden text-xs font-bold md:inline">ম্যাথ</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => toggleBookmark(topic.id)}
            aria-pressed={bookmarked}
            aria-label={bookmarked ? 'সংরক্ষণ সরান' : 'সংরক্ষণ করুন'}
            title={bookmarked ? 'সংরক্ষিত' : 'সংরক্ষণ করুন'}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
              bookmarked
                ? 'border border-amber-300 bg-amber-100/90 text-amber-800 dark:border-amber-400/40 dark:bg-amber-500/25 dark:text-amber-200'
                : 'glass-pill text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <Star
              className={`h-3.5 w-3.5 ${bookmarked ? 'fill-amber-500 text-amber-500' : ''}`}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => toggleComplete(topic.id)}
            aria-pressed={completed}
            aria-label={completed ? 'শেখা সম্পন্ন' : 'পড়া শেষ চিহ্নিত করুন'}
            title={completed ? 'সম্পন্ন' : 'শেষ করুন'}
            className={`inline-flex h-8 items-center justify-center gap-1 rounded-xl px-2 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
              completed
                ? 'bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500'
                : 'glass-pill text-slate-800 hover:bg-white dark:text-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {completed ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Circle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{completed ? 'সম্পন্ন' : 'শেষ'}</span>
          </button>
        </div>
      </header>

      {/* ১. কনসেপ্ট ও সূত্র */}
      <section
        id="topic-section-formula"
        className="glass-card overflow-hidden rounded-2xl border border-sky-200/80 dark:border-sky-400/20"
      >
        <SectionHeader
          stepNum="১"
          title="কনসেপ্ট ও সূত্র"
          subtitle="মূল ধারণা, সূত্র ও প্রতিপাদন"
          icon={BookOpenText}
          accentClass="bg-sky-500/15 text-sky-700 dark:bg-sky-500/25 dark:text-sky-200"
        />
        <div className="space-y-3 p-3 sm:p-4">
          <div className="space-y-2.5 rounded-xl border border-sky-200/70 bg-sky-50/70 p-3 dark:border-sky-400/20 dark:bg-sky-950/35 sm:p-4">
            <p className="text-xs font-semibold text-sky-900 dark:text-sky-200">
              {topic.paperTitle} · অধ্যায় {toBengaliNumber(topic.chapterNumber)}: {topic.chapterTitle}
            </p>
            {topic.shortDesc && (
              <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-100">
                <RichMathText text={topic.shortDesc} />
              </p>
            )}
            {(topic.formulaLatex || topic.formulaHtml) && (
              <FormulaRenderer latex={topic.formulaLatex} html={topic.formulaHtml} />
            )}
          </div>
          {renderLabSection('formula')}
        </div>
      </section>

      {/* ২. সিমুলেশন ল্যাব */}
      <section
        id="topic-section-simulation"
        ref={simSectionRef}
        className="glass-card overflow-hidden rounded-2xl border border-emerald-200/80 scroll-mt-20 dark:border-emerald-400/20"
      >
        <SectionHeader
          stepNum="২"
          title="সিমুলেশন ল্যাব"
          subtitle="হাতে-কলমে ইন্টারঅ্যাক্টিভ ল্যাব"
          icon={SlidersHorizontal}
          badgeText={hasLiveLab ? 'লাইভ' : 'স্যান্ডবক্স'}
          accentClass="bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/25 dark:text-emerald-200"
        />
        <div className="p-2 sm:p-3.5">{renderLabSection('simulation')}</div>
      </section>

      {/* ৩. কেন ও কীভাবে? */}
      <section
        id="topic-section-why"
        className="glass-card overflow-hidden rounded-2xl border border-indigo-200/80 dark:border-indigo-400/20"
      >
        <SectionHeader
          stepNum="৩"
          title="কেন ও কীভাবে?"
          subtitle="ভৌত ব্যাখ্যা ও অন্তর্দৃষ্টি"
          icon={HelpCircle}
          accentClass="bg-indigo-500/15 text-indigo-700 dark:bg-indigo-500/25 dark:text-indigo-200"
        />
        <div className="p-3 sm:p-4">{renderLabSection('why')}</div>
      </section>

      {/* ৪. ব্যবহারিক */}
      <section
        id="topic-section-practical"
        className="glass-card overflow-hidden rounded-2xl border border-teal-200/80 dark:border-teal-400/20"
      >
        <SectionHeader
          stepNum="৪"
          title="ব্যবহারিক"
          subtitle="পরীক্ষাগার ও কাজের ধাপ"
          icon={ClipboardList}
          accentClass="bg-teal-500/15 text-teal-700 dark:bg-teal-500/25 dark:text-teal-200"
        />
        <div className="p-3 sm:p-4">{renderLabSection('practical')}</div>
      </section>

      {/* ৫. বাস্তব প্রয়োগ */}
      <section
        id="topic-section-application"
        className="glass-card overflow-hidden rounded-2xl border border-amber-200/80 dark:border-amber-400/20"
      >
        <SectionHeader
          stepNum="৫"
          title="বাস্তব প্রয়োগ"
          subtitle="দৈনন্দিন জীবন ও প্রযুক্তিতে ব্যবহার"
          icon={Lightbulb}
          accentClass="bg-amber-500/15 text-amber-700 dark:bg-amber-500/25 dark:text-amber-200"
        />
        <div className="p-3 sm:p-4">{renderLabSection('application')}</div>
      </section>

      {/* ৬. MCQ */}
      <section
        id="topic-section-mcq"
        className="glass-card overflow-hidden rounded-2xl border border-violet-200/80 dark:border-violet-400/20"
      >
        <SectionHeader
          stepNum="৬"
          title="MCQ"
          subtitle="এই কনসেপ্টের বহুনির্বাচনি অনুশীলন"
          icon={ListChecks}
          badgeText={mcqs.length > 0 ? `${toBengaliNumber(mcqs.length)}টি` : '০টি'}
          accentClass="bg-violet-500/15 text-violet-700 dark:bg-violet-500/25 dark:text-violet-200"
        />
        <div className="space-y-3 p-3 sm:p-4">
          {mcqs.length === 0 ? (
            <EmptySectionNotice message="এই কনসেপ্টের জন্য এখনো MCQ প্রশ্ন যুক্ত করা হয়নি।" />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <p className="text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                  সঠিক: {toBengaliNumber(mcqCorrectCount)}/{toBengaliNumber(mcqAnsweredCount)} (মোট{' '}
                  {toBengaliNumber(mcqs.length)}টি)
                </p>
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

              {mcqAnsweredCount === mcqs.length && (
                <div className="flex items-center gap-2 rounded-2xl border border-emerald-300/80 bg-emerald-50/90 px-3.5 py-2.5 text-emerald-950 dark:border-emerald-400/35 dark:bg-emerald-950/50 dark:text-emerald-100">
                  <Award className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-300" aria-hidden="true" />
                  <p className="text-xs font-bold sm:text-sm">
                    MCQ সম্পন্ন! স্কোর: {toBengaliNumber(mcqCorrectCount)}/
                    {toBengaliNumber(mcqs.length)}
                    {mcqRewarded ? ' (+২০ XP অর্জিত!)' : ''}
                  </p>
                </div>
              )}

              {mcqs.map((q, qIdx) => {
                const picked = mcqSelections[q.id];
                const answered = picked !== undefined;

                return (
                  <div
                    key={q.id}
                    className="space-y-2.5 rounded-2xl border border-slate-200/75 bg-white/75 p-3 dark:border-white/10 dark:bg-slate-900/55 sm:p-3.5"
                  >
                    <p className="text-xs font-bold leading-relaxed text-slate-900 dark:text-white sm:text-sm">
                      <span className="mr-1.5 inline-flex h-5 w-5 items-center justify-center rounded-md bg-violet-600/15 text-[11px] font-bold text-violet-900 dark:bg-violet-500/25 dark:text-violet-200">
                        {toBengaliNumber(qIdx + 1)}
                      </span>
                      <RichMathText text={q.question} />
                    </p>

                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {q.options.map((opt, optIdx) => {
                        const isPicked = picked === optIdx;
                        const isRight = optIdx === q.correctIndex;
                        let cls =
                          'border-slate-200/80 bg-white text-slate-900 hover:border-violet-400 dark:border-white/15 dark:bg-slate-900/70 dark:text-slate-100';
                        if (answered) {
                          if (isRight) {
                            cls =
                              'border-emerald-500 bg-emerald-50 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-950/60 dark:text-emerald-100';
                          } else if (isPicked) {
                            cls =
                              'border-rose-500 bg-rose-50 text-rose-950 dark:border-rose-400 dark:bg-rose-950/60 dark:text-rose-100';
                          } else {
                            cls =
                              'border-slate-200/50 bg-white/45 text-slate-500 dark:border-white/10 dark:bg-slate-900/35 dark:text-slate-400';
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
                              <span>
                                <RichMathText text={opt} />
                              </span>
                            </span>
                            {answered && isRight && (
                              <CheckCircle2
                                className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-300"
                                aria-hidden="true"
                              />
                            )}
                            {answered && isPicked && !isRight && (
                              <XCircle
                                className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-300"
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {answered && (
                      <div className="space-y-1.5 rounded-xl bg-slate-100/90 p-2.5 text-xs leading-relaxed text-slate-800 dark:bg-slate-950/70 dark:text-slate-200">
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
            </>
          )}
        </div>
      </section>

      {/* ৭. সৃজনশীল প্রশ্ন (CQ) */}
      <section
        id="topic-section-cq"
        className="glass-card overflow-hidden rounded-2xl border border-orange-200/80 dark:border-orange-400/20"
      >
        <SectionHeader
          stepNum="৭"
          title="সৃজনশীল প্রশ্ন (CQ)"
          subtitle="উদ্দীপক ও ক–ঘ মডেল সমাধান"
          icon={FileText}
          badgeText={cqs.length > 0 ? `${toBengaliNumber(cqs.length)}টি` : '০টি'}
          accentClass="bg-orange-500/15 text-orange-700 dark:bg-orange-500/25 dark:text-orange-200"
        />
        <div className="space-y-3 p-3 sm:p-4">
          {cqs.length === 0 ? (
            <EmptySectionNotice message="এই কনসেপ্টের জন্য এখনো সৃজনশীল প্রশ্ন যুক্ত করা হয়নি।" />
          ) : (
            cqs.map((cq, qIdx) => (
              <div
                key={cq.id}
                className="overflow-hidden rounded-2xl border border-amber-200/80 bg-white/70 dark:border-amber-400/20 dark:bg-slate-900/50"
              >
                <div className="border-b border-amber-200/70 bg-amber-50/75 p-3.5 dark:border-amber-400/20 dark:bg-amber-950/35">
                  <span className="inline-flex rounded-md bg-amber-200/80 px-2 py-0.5 text-[10.5px] font-bold text-amber-950 dark:bg-amber-500/25 dark:text-amber-100">
                    সৃজনশীল {toBengaliNumber(qIdx + 1)} · {cq.boardTag}
                  </span>
                  <p className="mt-2 text-xs font-medium leading-relaxed text-slate-900 dark:text-slate-100 sm:text-sm">
                    <strong className="font-bold text-amber-950 dark:text-amber-200">
                      উদ্দীপক:{' '}
                    </strong>
                    <RichMathText text={cq.stem} />
                  </p>
                </div>

                <div className="divide-y divide-slate-200/70 dark:divide-white/10">
                  {cq.parts.map((part) => {
                    const key = `${cq.id}-${part.label}`;
                    const isOpen = openCqKeys.has(key);
                    return (
                      <div key={key}>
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
        </div>
      </section>

      {/* ৮. ভর্তি পরীক্ষার প্রশ্ন */}
      <section
        id="topic-section-admission"
        className="glass-card overflow-hidden rounded-2xl border border-rose-200/80 dark:border-rose-400/20"
      >
        <SectionHeader
          stepNum="৮"
          title="ভর্তি পরীক্ষার প্রশ্ন"
          subtitle="BUET, CUET, KUET, BUTEX ও বিশ্ববিদ্যালয় ভর্তি প্রশ্ন"
          icon={GraduationCap}
          badgeText={
            admissionQuestions.length > 0
              ? `${toBengaliNumber(admissionQuestions.length)}টি`
              : '০টি'
          }
          accentClass="bg-rose-500/15 text-rose-700 dark:bg-rose-500/25 dark:text-rose-200"
        />
        <div className="space-y-3 p-3 sm:p-4">
          {admissionQuestions.length === 0 ? (
            <EmptySectionNotice message="এই কনসেপ্টের জন্য এখনো ভর্তি পরীক্ষার প্রশ্ন যুক্ত করা হয়নি।" />
          ) : (
            admissionQuestions.map((prob, idx) => {
              const isOpen = openAdmissionIds.has(prob.id);
              const steps = Array.isArray(prob.solutionSteps) ? prob.solutionSteps : [];
              return (
                <div
                  key={prob.id}
                  className="overflow-hidden rounded-2xl border border-rose-200/75 bg-white/75 dark:border-rose-400/20 dark:bg-slate-900/50"
                >
                  <button
                    type="button"
                    onClick={() => toggleAdmission(prob.id)}
                    aria-expanded={isOpen}
                    className="flex w-full items-start justify-between gap-2.5 p-3.5 text-left transition-colors hover:bg-rose-50/50 dark:hover:bg-rose-950/30"
                  >
                    <div className="min-w-0 space-y-1">
                      <span className="inline-flex rounded-md bg-rose-100 px-2 py-0.5 text-[10.5px] font-bold text-rose-900 dark:bg-rose-500/25 dark:text-rose-200">
                        প্রশ্ন {toBengaliNumber(idx + 1)} · {prob.boardTag}
                      </span>
                      <h3 className="text-sm font-bold leading-snug text-slate-900 dark:text-white sm:text-[15px]">
                        {prob.title}
                      </h3>
                      <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200 sm:text-[13px]">
                        <RichMathText text={prob.question} />
                      </p>
                    </div>
                    <ChevronDown
                      className={`mt-1 h-4 w-4 shrink-0 text-rose-700 transition-transform dark:text-rose-300 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {isOpen && (
                    <div className="space-y-3 border-t border-rose-200/60 bg-white/80 p-3.5 dark:border-white/10 dark:bg-slate-950/45">
                      {Array.isArray(prob.givenLines) && prob.givenLines.length > 0 && (
                        <div className="rounded-xl bg-slate-100/90 p-2.5 text-xs text-slate-800 dark:bg-slate-900 dark:text-slate-200">
                          <p className="mb-1 font-bold text-slate-900 dark:text-white">দেওয়া আছে:</p>
                          {prob.givenLines.map((line, i) => (
                            <p key={i} className="leading-relaxed">
                              • <RichMathText text={line} />
                            </p>
                          ))}
                        </div>
                      )}

                      {steps.length > 0 && (
                        <div className="space-y-2">
                          {steps.map((step, sIdx) => (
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
                      )}

                      {prob.answer && (
                        <div className="rounded-xl border border-emerald-300/70 bg-emerald-50/90 px-3 py-2 text-xs font-bold text-emerald-950 dark:border-emerald-400/30 dark:bg-emerald-950/45 dark:text-emerald-100">
                          উত্তর: <RichMathText text={prob.answer} />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>
    </article>
  );
}
