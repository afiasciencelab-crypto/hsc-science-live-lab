import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  FlaskConical,
  HelpCircle,
  RotateCcw,
  X,
  XCircle,
} from 'lucide-react';
import { toBengaliNumber } from '../data/subjects';
import { FormulaRenderer } from './FormulaRenderer';

const OPTION_LABELS = ['ক', 'খ', 'গ', 'ঘ'];

const QUIZ_QUESTIONS = [
  {
    id: 'q1',
    topicId: 'projectile-motion',
    paperLabel: 'পদার্থবিজ্ঞান ১ম · গতিবিদ্যা',
    question: 'বায়ুর বাধা উপেক্ষা করলে প্রাসের সর্বাধিক অনুভূমিক পাল্লা (R) পাওয়ার জন্য নিক্ষেপণ কোণ কত হতে হবে?',
    options: ['৩০°', '৪৫°', '৬০°', '৯০°'],
    correctIndex: 1,
    formulaHtml: 'R = (v<sub>0</sub><sup>2</sup> sin 2θ) / g',
    explanation: 'সর্বাধিক পাল্লার জন্য sin 2θ = ১ হতে হবে। অর্থাৎ 2θ = ৯০°, ফলে নিক্ষেপণ কোণ θ = ৪৫° হলেই প্রাস সবচেয়ে দূরে গিয়ে পড়বে।',
  },
  {
    id: 'q2',
    topicId: 'parallelogram-law-vectors',
    paperLabel: 'পদার্থবিজ্ঞান ১ম · ভেক্টর',
    question: 'দুটি সমান মানের ভেক্টর (P ও P) কত কোণে ক্রিয়া করলে তাদের লব্ধির মান সর্বোচ্চ হয়?',
    options: ['০°', '৯০°', '১২০°', '১৮০°'],
    correctIndex: 0,
    formulaHtml: 'R = √(P<sup>2</sup> + Q<sup>2</sup> + 2PQ cos θ)',
    explanation: 'cos θ-এর সর্বোচ্চ মান +১ যখন θ = ০°। তখন লব্ধি R = P + Q, যা দুটি ভেক্টরের সর্বোচ্চ লব্ধি।',
  },
  {
    id: 'q3',
    topicId: 'simple-pendulum',
    paperLabel: 'পদার্থবিজ্ঞান ১ম · পর্যায়বৃত্ত গতি',
    question: 'একটি সরল দোলকের কার্যকর দৈর্ঘ্য ৪ গুণ করা হলে তার দোলনকাল (T) কত গুণ হবে?',
    options: ['অর্ধেক', 'সমান থাকবে', '২ গুণ', '৪ গুণ'],
    correctIndex: 2,
    formulaHtml: 'T = 2π√(L / g)',
    explanation: 'দোলনকাল T ∝ √L। তাই দৈর্ঘ্য L চার গুণ হলে T √৪ = ২ গুণ হবে। ববের ভর পরিবর্তনে দোলনকালের কোনো পরিবর্তন হয় না।',
  },
  {
    id: 'q4',
    topicId: 'ohms-law',
    paperLabel: 'পদার্থবিজ্ঞান ২য় · চল তড়িৎ',
    question: 'একটি স্থির রোধের (R) মধ্য দিয়ে তড়িৎ প্রবাহ (I) দ্বিগুণ করলে একই সময়ে উৎপন্ন তাপ (H) কত গুণ হবে?',
    options: ['২ গুণ', '৩ গুণ', '৪ গুণ', 'অর্ধেক'],
    correctIndex: 2,
    formulaHtml: 'H = I<sup>2</sup>Rt',
    explanation: 'জুলের তাপীয় সূত্র অনুযায়ী স্থির রোধ ও সময়ে উৎপন্ন তাপ H ∝ I²। তাই প্রবাহ ২ গুণ হলে উৎপন্ন তাপ ২² = ৪ গুণ হয়।',
  },
  {
    id: 'q5',
    topicId: 'carnot-engine-efficiency',
    paperLabel: 'পদার্থবিজ্ঞান ২য় · তাপগতিবিদ্যা',
    question: 'একটি কার্নো ইঞ্জিনের দক্ষতা ১০০% করা বাস্তবে অসম্ভব কেন?',
    options: [
      'তাপ গ্রাহকের তাপমাত্রা T₂ = 0 K অর্জন অসম্ভব',
      'সকল তাপ উৎসের তাপমাত্রা সমান হয়',
      'তাপগতিবিদ্যার ১ম সূত্র লঙ্ঘিত হয়',
      'গ্যাস সবসময় স্থির আয়তনে থাকে',
    ],
    correctIndex: 0,
    formulaHtml: 'η = (1 − T<sub>2</sub> / T<sub>1</sub>) × 100%',
    explanation: 'η = ১০০% হতে হলে T₂/T₁ = ০, অর্থাৎ তাপ গ্রাহকের তাপমাত্রা পরম শূন্য (0 K বা −273.15°C) হতে হয়, যা বাস্তবে অর্জনযোগ্য নয়।',
  },
  {
    id: 'q6',
    topicId: 'youngs-double-slit',
    paperLabel: 'পদার্থবিজ্ঞান ২য় · ভৌত আলোকবিজ্ঞান',
    question: 'ইয়ংয়ের দ্বি-চিড় পরীক্ষায় লাল আলোর পরিবর্তে বেগুনি আলো ব্যবহার করলে ডোরার প্রস্থ (β) কী হবে?',
    options: ['বেড়ে যাবে', 'কমে যাবে', 'অপরিবর্তিত থাকবে', 'শূন্য হয়ে যাবে'],
    correctIndex: 1,
    formulaHtml: 'β = (λD) / a',
    explanation: 'ডোরার প্রস্থ আলোর তরঙ্গদৈর্ঘ্যের সমানুপাতিক (β ∝ λ)। বেগুনি আলোর তরঙ্গদৈর্ঘ্য লাল আলোর চেয়ে কম বলে ডোরার প্রস্থ কমে যাবে।',
  },
  {
    id: 'q7',
    topicId: 'einstein-photoelectric-effect',
    paperLabel: 'পদার্থবিজ্ঞান ২য় · আধুনিক পদার্থবিজ্ঞান',
    question: 'আপতিত আলোর কম্পাঙ্ক সূচন কম্পাঙ্কের (f₀) চেয়ে কম হলে আলোর তীব্রতা বহুগুণ বাড়ালে কী ঘটবে?',
    options: [
      'বেশি ইলেকট্রন নিঃসৃত হবে',
      'ইলেকট্রনের গতিশক্তি বেড়ে যাবে',
      'কোনো ইলেকট্রন নিঃসৃত হবে না',
      'নিবৃত্তি বিভব দ্বিগুণ হবে',
    ],
    correctIndex: 2,
    formulaHtml: 'K<sub>max</sub> = hf − φ',
    explanation: 'প্রতিটি ফোটনের শক্তি hf যদি ধাতুর কার্য-অপেক্ষক φ-এর চেয়ে কম হয় (f < f₀), তবে তীব্রতা যতই বাড়ানো হোক না কেন একটিও ইলেকট্রন বের হবে না।',
  },
  {
    id: 'q8',
    topicId: 'bohr-model',
    paperLabel: 'রসায়ন ১ম · গুণগত রসায়ন',
    question: 'হাইড্রোজেন পরমাণুর বর্ণালির কোন সিরিজটি খালি চোখে দৃশ্যমান আলো তৈরি করে?',
    options: ['লাইম্যান সিরিজ (n₁ = ১)', 'বামার সিরিজ (n₁ = ২)', 'প্যাশ্চেন সিরিজ (n₁ = ৩)', 'ব্র্যাকেট সিরিজ (n₁ = ৪)'],
    correctIndex: 1,
    formulaHtml: '1/λ = R<sub>H</sub>(1/n<sub>1</sub><sup>2</sup> − 1/n<sub>2</sub><sup>2</sup>)',
    explanation: 'উচ্চ শক্তিস্তর থেকে ইলেকট্রন যখন n₁ = ২ (L শেল) কক্ষপথে ফিরে আসে, তখন বামার সিরিজ তৈরি হয় যার রেখাগুলো (Hα–Hδ) দৃশ্যমান অঞ্চলে পড়ে।',
  },
  {
    id: 'q9',
    topicId: 'ionization-energy-trend',
    paperLabel: 'রসায়ন ১ম · মৌলের পর্যায়বৃত্ত ধর্ম',
    question: 'নাইট্রোজেনের (N) প্রথম আয়নিকরণ শক্তি অক্সিজেনের (O) চেয়ে বেশি কেন?',
    options: [
      'N-এর পারমাণবিক ব্যাসার্ধ O-এর চেয়ে কম',
      'N-এর অর্ধপূর্ণ সুস্থিত 2p³ ইলেকট্রন বিন্যাস',
      'O-এর তড়িৎ ঋণাত্মকতা N-এর চেয়ে কম',
      'N-এর পরমাণুতে প্রোটন সংখ্যা বেশি',
    ],
    correctIndex: 1,
    formulaHtml: 'N (2p<sup>3</sup>) > O (2p<sup>4</sup>)',
    explanation: 'নাইট্রোজেনের 2p অরবিটাল ঠিক অর্ধপূর্ণ (2p³) হওয়ায় তা অতিরিক্ত সুস্থিত। তাই N থেকে একটি ইলেকট্রন সরাতে অক্সিজেনের (2p⁴) চেয়ে বেশি শক্তি লাগে।',
  },
  {
    id: 'q10',
    topicId: 'chemical-equilibrium-kp-kc',
    paperLabel: 'রসায়ন ১ম · রাসায়নিক পরিবর্তন',
    question: 'হেবার পদ্ধতিতে (N₂ + 3H₂ ⇌ 2NH₃, ΔH = −92 kJ) অ্যামোনিয়ার উৎপাদন বাড়াতে চাপের কী পরিবর্তন করতে হবে?',
    options: ['চাপ বাড়াতে হবে', 'চাপ কমাতে হবে', 'চাপের কোনো প্রভাব নেই', 'চাপ শূন্য করতে হবে'],
    correctIndex: 0,
    formulaHtml: 'Δn = 2 − (1 + 3) = −2',
    explanation: 'লা-শাতেলিয়ার নীতি অনুসারে চাপ বাড়ালে সাম্যাবস্থা কম মোল সংখ্যার দিকে (৪ মোল থেকে ২ মোলের দিকে) সরে যায়, ফলে NH₃-এর উৎপাদন বাড়ে।',
  },
  {
    id: 'q11',
    topicId: 'ph-and-buffer-henderson',
    paperLabel: 'রসায়ন ১ম · রাসায়নিক পরিবর্তন',
    question: 'একটি অম্লীয় বাফার দ্রবণে সামান্য পরিমাণ তীব্র অ্যাসিড (H⁺) যোগ করলে দ্রবণের pH কী হয়?',
    options: ['দ্রুত কমে যায়', 'দ্রুত বেড়ে যায়', 'প্রায় অপরিবর্তিত থাকে', 'সবসময় ৭ হয়ে যায়'],
    correctIndex: 2,
    formulaHtml: 'pH = pK<sub>a</sub> + log([A<sup>−</sup>] / [HA])',
    explanation: 'বাফারে থাকা লবণের অ্যানায়ন (CH₃COO⁻) যোগ করা H⁺ আয়নের সাথে যুক্ত হয়ে দুর্বল অ্যাসিড (CH₃COOH) তৈরি করে, তাই pH প্রায় স্থির থাকে।',
  },
  {
    id: 'q12',
    topicId: 'gas-laws',
    paperLabel: 'রসায়ন ২য় · পরিবেশ রসায়ন',
    question: 'স্থির তাপমাত্রায় নির্দিষ্ট ভরের কোনো আদর্শ গ্যাসের চাপ দ্বিগুণ করলে আয়তন কী হবে?',
    options: ['দ্বিগুণ হবে', 'অর্ধেক হবে', 'চার গুণ হবে', 'স্থির থাকবে'],
    correctIndex: 1,
    formulaHtml: 'P<sub>1</sub>V<sub>1</sub> = P<sub>2</sub>V<sub>2</sub> (T স্থির)',
    explanation: 'বয়েলের সূত্র অনুসারে স্থির তাপমাত্রায় গ্যাসের আয়তন চাপের ব্যস্তানুপাতিক (V ∝ 1/P)। তাই চাপ দ্বিগুণ হলে আয়তন অর্ধেক হয়ে যায়।',
  },
  {
    id: 'q13',
    topicId: 'acid-base-titration',
    paperLabel: 'রসায়ন ২য় · পরিমাণগত রসায়ন',
    question: 'তীব্র ক্ষার (NaOH) ও দুর্বল অম্লের (CH₃COOH) টাইট্রেশনে কোন নির্দেশক সবচেয়ে উপযোগী?',
    options: ['মিথাইল অরেঞ্জ', 'ফেনলফথ্যালিন', 'মিথাইল রেড', 'লিটমাস'],
    correctIndex: 1,
    formulaHtml: 'V<sub>a</sub>S<sub>a</sub> = V<sub>b</sub>S<sub>b</sub>',
    explanation: 'তীব্র ক্ষার-দুর্বল অম্ল প্রশমনে তুল্যতা বিন্দু ক্ষারীয় অঞ্চলে (pH ≈ ৮.৭–৯.৫) পড়ে। ফেনলফথ্যালিন ৮.২–১০.০ pH সীমায় স্পষ্ট গোলাপি রঙ পরিবর্তন দেখায়।',
  },
  {
    id: 'q14',
    topicId: 'alkane-combustion-reaction',
    paperLabel: 'রসায়ন ২য় · জৈব রসায়ন',
    question: 'জ্যামিতিক (সিস-ট্রান্স) সমাণুতা প্রদর্শনের প্রধান গাঠনিক শর্ত কী?',
    options: [
      'অণুতে অবশ্যই কাইরাল কার্বন থাকতে হবে',
      'C=C দ্বিবন্ধনে মুক্ত ঘূর্ণন বাধাগ্রস্ত থাকা এবং প্রতিটি কার্বনে দুটি ভিন্ন গ্রুপ থাকা',
      'শুধুমাত্র একক বন্ধনযুক্ত শাখাহীন শিকল থাকা',
      'অণুতে অক্সিজেন পরমাণু থাকা',
    ],
    correctIndex: 1,
    formulaHtml: 'CH<sub>3</sub>−CH=CH−CH<sub>3</sub> (cis / trans)',
    explanation: 'π-বন্ধনের কারণে C=C দ্বিবন্ধনের মুক্ত ঘূর্ণন সম্ভব হয় না। ফলে প্রতিটি দ্বিবন্ধনযুক্ত কার্বনে দুটি ভিন্ন গ্রুপ থাকলে সিস ও ট্রান্স সমাণু গঠিত হয়।',
  },
  {
    id: 'q15',
    topicId: 'nernst-equation',
    paperLabel: 'রসায়ন ২য় · তড়িৎ রসায়ন',
    question: 'গ্যালভানিক কোষে লবণ সেতু (যেমন: KCl) ব্যবহারের মূল উদ্দেশ্য কী?',
    options: [
      'বাইরের তার দিয়ে ইলেকট্রন পরিবহন করা',
      'কোষের তড়িৎ নিরপেক্ষতা বজায় রাখা ও বর্তনী সম্পূর্ণ করা',
      'অ্যানোডের ওজন দ্রুত বাড়ানো',
      'ক্যাথোডকে তাপে গলানো',
    ],
    correctIndex: 1,
    formulaHtml: 'E<sub>cell</sub> = E°<sub>cell</sub> − (0.0592/n) log Q',
    explanation: 'লবণ সেতুর আয়নগুলো (K⁺ ও Cl⁻) দুই অর্ধকোষে গিয়ে অতিরিক্ত চার্জ প্রশমিত করে তড়িৎ নিরপেক্ষতা বজায় রাখে এবং কোষে নিরবচ্ছিন্ন প্রবাহ চালু রাখে।',
  },
];

function getScoreFeedback(score, total) {
  const pct = Math.round((score / total) * 100);
  if (pct >= 87) {
    return {
      title: 'অসাধারণ প্রস্তুতি!',
      subtitle: 'HSC পরীক্ষার মৌলিক ধারণাগুলো আপনার দারুণভাবে আয়ত্তে আছে।',
      tone: 'text-emerald-700 dark:text-emerald-400',
    };
  }
  if (pct >= 67) {
    return {
      title: 'ভালো হয়েছে!',
      subtitle: 'আরও একটু অনুশীলন ও ভুল প্রশ্নগুলোর ল্যাব দেখে নিলে শতভাগ প্রস্তুতি হবে।',
      tone: 'text-sky-700 dark:text-sky-400',
    };
  }
  return {
    title: 'চালিয়ে যান!',
    subtitle: 'ভুল হওয়া টপিকগুলোর লাইভ সিমুলেশন একবার ঘুরে এলে বিষয়গুলো একদম সহজ হয়ে যাবে।',
    tone: 'text-amber-700 dark:text-amber-400',
  };
}

export function QuickQuizModal({ isOpen, onClose, onSelectTopic }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [isFinished, setIsFinished] = useState(false);
  const bodyScrollRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (bodyScrollRef.current) {
      bodyScrollRef.current.scrollTop = 0;
    }
  }, [currentIndex, isFinished]);

  const totalQuestions = QUIZ_QUESTIONS.length;
  const currentQuestion = QUIZ_QUESTIONS[currentIndex];
  const score = useMemo(
    () => answers.filter((entry) => entry.isCorrect).length,
    [answers]
  );

  if (!isOpen) return null;

  const hasAnswered = selectedOption !== null;
  const isLastQuestion = currentIndex === totalQuestions - 1;
  const progressPct = Math.round(((currentIndex + (hasAnswered ? 1 : 0)) / totalQuestions) * 100);
  const accuracyPct = Math.round((score / totalQuestions) * 100);
  const feedback = getScoreFeedback(score, totalQuestions);

  const handleSelectOption = (optionIdx) => {
    if (hasAnswered) return;
    setSelectedOption(optionIdx);
    const isCorrect = optionIdx === currentQuestion.correctIndex;
    setAnswers((prev) => [
      ...prev,
      {
        questionId: currentQuestion.id,
        selectedIndex: optionIdx,
        isCorrect,
      },
    ]);
  };

  const handleNext = () => {
    if (!hasAnswered) return;
    if (isLastQuestion) {
      setIsFinished(true);
    } else {
      setCurrentIndex((prev) => prev + 1);
      setSelectedOption(null);
    }
  };

  const handleRestart = () => {
    setCurrentIndex(0);
    setSelectedOption(null);
    setAnswers([]);
    setIsFinished(false);
  };

  const handleOpenLab = (topicId) => {
    onClose();
    onSelectTopic(topicId);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-quiz-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:max-h-[90vh] sm:rounded-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-3.5 dark:border-slate-800 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300">
              <HelpCircle className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="quick-quiz-title"
                className="font-display truncate text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50"
              >
                কুইজ চ্যালেঞ্জ
              </h2>
              <p className="text-xs text-slate-600 tabular-nums dark:text-slate-400">
                {isFinished
                  ? 'ফলাফল ও পর্যালোচনা'
                  : `প্রশ্ন ${toBengaliNumber(currentIndex + 1)} / ${toBengaliNumber(totalQuestions)} · সঠিক: ${toBengaliNumber(score)}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="কুইজ বন্ধ করুন"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Progress Bar */}
        {!isFinished && (
          <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full bg-teal-600 transition-all duration-300 dark:bg-teal-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        )}

        {/* Body */}
        <div ref={bodyScrollRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6">
          {isFinished ? (
            <div className="space-y-6">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center dark:border-slate-800 dark:bg-slate-950/70 sm:p-7">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300">
                  <Award className="h-7 w-7" aria-hidden="true" />
                </span>
                <p className={`mt-4 font-display text-xl font-bold sm:text-2xl ${feedback.tone}`}>
                  {feedback.title}
                </p>
                <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {feedback.subtitle}
                </p>

                <dl className="mx-auto mt-5 grid max-w-md grid-cols-3 divide-x divide-slate-200 border-t border-slate-200 pt-4 dark:divide-slate-800 dark:border-slate-800">
                  <div className="pr-2">
                    <dt className="text-xs text-slate-500 dark:text-slate-400">মোট স্কোর</dt>
                    <dd className="mt-0.5 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-slate-50">
                      {toBengaliNumber(score)}/{toBengaliNumber(totalQuestions)}
                    </dd>
                  </div>
                  <div className="px-2">
                    <dt className="text-xs text-slate-500 dark:text-slate-400">সঠিকতা</dt>
                    <dd className="mt-0.5 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-slate-50">
                      {toBengaliNumber(accuracyPct)}%
                    </dd>
                  </div>
                  <div className="pl-2">
                    <dt className="text-xs text-slate-500 dark:text-slate-400">ভুল উত্তর</dt>
                    <dd className="mt-0.5 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-slate-50">
                      {toBengaliNumber(totalQuestions - score)}টি
                    </dd>
                  </div>
                </dl>

                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={handleRestart}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-teal-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:bg-teal-500 dark:hover:bg-teal-400"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    <span>আবার খেলুন</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    ড্যাশবোর্ডে ফিরুন
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                  সকল প্রশ্নের সংক্ষিপ্ত পর্যালোচনা
                </h3>
                <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/40">
                  {QUIZ_QUESTIONS.map((q, idx) => {
                    const entry = answers.find((a) => a.questionId === q.id);
                    const ok = entry?.isCorrect;
                    return (
                      <li key={q.id} className="flex items-start justify-between gap-3 px-3.5 py-3">
                        <div className="flex min-w-0 items-start gap-2.5">
                          {ok ? (
                            <CheckCircle2
                              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                              aria-label="সঠিক"
                            />
                          ) : (
                            <XCircle
                              className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
                              aria-label="ভুল"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-semibold leading-snug text-slate-900 dark:text-slate-100">
                              {toBengaliNumber(idx + 1)}. {q.question}
                            </p>
                            <p className="mt-0.5 text-[11.5px] text-slate-600 dark:text-slate-400">
                              সঠিক উত্তর: <span className="font-semibold text-slate-800 dark:text-slate-200">{q.options[q.correctIndex]}</span>
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleOpenLab(q.topicId)}
                          className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg px-2 text-[11.5px] font-semibold text-sky-700 hover:bg-sky-50 dark:text-sky-300 dark:hover:bg-sky-950/60"
                        >
                          <span className="whitespace-nowrap">ল্যাব</span>
                          <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {currentQuestion.paperLabel}
                </p>
                <h3 className="font-display mt-1.5 text-lg font-bold leading-snug text-slate-900 dark:text-slate-50 sm:text-xl">
                  {currentQuestion.question}
                </h3>
              </div>

              <div className="space-y-2.5">
                {currentQuestion.options.map((option, idx) => {
                  const isPicked = selectedOption === idx;
                  const isRight = idx === currentQuestion.correctIndex;

                  let styleClasses =
                    'border-slate-200 bg-white text-slate-800 hover:border-sky-400 hover:bg-sky-50/40 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:hover:border-sky-500 dark:hover:bg-slate-800';

                  if (hasAnswered) {
                    if (isRight) {
                      styleClasses =
                        'border-emerald-500 bg-emerald-50 text-emerald-950 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-100';
                    } else if (isPicked && !isRight) {
                      styleClasses =
                        'border-rose-500 bg-rose-50 text-rose-950 dark:border-rose-500 dark:bg-rose-950/50 dark:text-rose-100';
                    } else {
                      styleClasses =
                        'border-slate-200 bg-slate-50 text-slate-400 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-500';
                    }
                  }

                  return (
                    <button
                      key={`${currentQuestion.id}-opt-${idx}`}
                      type="button"
                      disabled={hasAnswered}
                      onClick={() => handleSelectOption(idx)}
                      className={`flex min-h-[52px] w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-[14.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 disabled:cursor-default ${styleClasses}`}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 font-mono text-xs font-bold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                          {OPTION_LABELS[idx]}
                        </span>
                        <span className="leading-snug">{option}</span>
                      </span>

                      {hasAnswered && isRight && (
                        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          <span className="hidden sm:inline">সঠিক</span>
                        </span>
                      )}
                      {hasAnswered && isPicked && !isRight && (
                        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-rose-700 dark:text-rose-300">
                          <XCircle className="h-4 w-4" aria-hidden="true" />
                          <span className="hidden sm:inline">ভুল</span>
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {hasAnswered && (
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950/70">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p
                      className={`inline-flex items-center gap-1.5 text-sm font-bold ${
                        selectedOption === currentQuestion.correctIndex
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {selectedOption === currentQuestion.correctIndex ? (
                        <>
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          <span>সঠিক উত্তর!</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="h-4 w-4" aria-hidden="true" />
                          <span>সঠিক উত্তর: {currentQuestion.options[currentQuestion.correctIndex]}</span>
                        </>
                      )}
                    </p>

                    <button
                      type="button"
                      onClick={() => handleOpenLab(currentQuestion.topicId)}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-sky-700 transition-colors hover:bg-sky-100/70 dark:text-sky-300 dark:hover:bg-sky-950"
                    >
                      <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="whitespace-nowrap">লাইভ ল্যাবে দেখুন</span>
                    </button>
                  </div>

                  <div className="formula-scroll-area w-full max-w-full overflow-x-auto rounded-lg bg-white px-3 py-2.5 text-center dark:bg-slate-900">
                    <FormulaRenderer
                      html={currentQuestion.formulaHtml}
                      inline
                      display
                      className="mx-auto flex min-w-fit flex-col items-center justify-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    {currentQuestion.explanation}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer action bar while quiz is running */}
        {!isFinished && (
          <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/60 sm:px-6">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {hasAnswered ? 'ব্যাখ্যা পড়ে পরের প্রশ্নে যান' : 'যেকোনো একটি অপশন নির্বাচন করুন'}
            </p>
            <button
              type="button"
              disabled={!hasAnswered}
              onClick={handleNext}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-teal-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 dark:bg-teal-500 dark:hover:bg-teal-400 dark:disabled:bg-slate-800 dark:disabled:text-slate-500"
            >
              <span className="whitespace-nowrap">
                {isLastQuestion ? 'ফলাফল দেখুন' : 'পরের প্রশ্ন'}
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
