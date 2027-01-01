import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookMarked,
  BookOpen,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  FlaskConical,
  Flame,
  HelpCircle,
  Pencil,
  Plus,
  Pause,
  Play,
  Printer,
  RotateCcw,
  Share2,
  Shield,
  Sparkles,
  Timer,
  Trash2,
  Trophy,
  UserCheck,
} from 'lucide-react';
import { useProgress } from '../context/ProgressContext';
import { SUBJECTS, toBengaliNumber, type SubjectId } from '../data/subjects';
import {
  getPaperById,
  getPaperCounts,
  getTopicById,
  getTotalSyllabusCounts,
  syllabusData,
  type TopicWithContext,
} from '../data/syllabusData';
import type { ChemistryRefTab } from './ChemistryReferenceModal';
import { ProgressRing } from './ProgressRing';
import { QUIZ_QUESTION_COUNT } from './QuickQuizModal';
import { KINEMATICS_MASTER_EXAM } from '../data/kinematicsMasteryData';

const STUDY_MINUTES_KEY = 'afia-lab-study-minutes-';
const DAILY_GOAL_KEY = 'afia-lab-study-goal';
const DOUBTS_STORAGE_KEY = 'afia-lab-doubts-v1';
const EXAMS_STORAGE_KEY = 'afia-lab-exam-results-v1';

const FOCUS_PRESETS = [
  { id: '25', minutes: 25, label: '২৫ মি. ফোকাস' },
  { id: '50', minutes: 50, label: '৫০ মি. গভীর' },
  { id: '15', minutes: 15, label: '১৫ মি. অনুশীলন' },
  { id: 'stopwatch', minutes: 0, label: 'খোলা (স্টপওয়াচ)' },
] as const;

const DOUBT_SUBJECTS = [
  { id: 'all', label: 'সবগুলো' },
  { id: 'physics-1', label: 'পদার্থবিজ্ঞান ১ম' },
  { id: 'physics-2', label: 'পদার্থবিজ্ঞান ২য়' },
  { id: 'chemistry-1', label: 'রসায়ন ১ম' },
  { id: 'chemistry-2', label: 'রসায়ন ২য়' },
] as const;

const EXAMS_DATA = [
  {
    id: 'exam-physical-world',
    title: 'ভৌত জগৎ ও পরিমাপ',
    subjectLabel: 'পদার্থবিজ্ঞান ১ম পত্র',
    durationMinutes: 10,
    totalMarks: 20,
    passingMarks: 10,
    questions: [
      {
        id: 'pw-1',
        question: 'নিচের কোনটি মৌলিক রাশি নয়?',
        options: ['ভর', 'দৈর্ঘ্য', 'বল', 'তাপমাত্রা'],
        correctIndex: 2,
        explanation: 'বল একটি লব্ধ রাশি, কারণ এটি ভর ও ত্বরণের গুণফল থেকে পাওয়া যায়।',
      },
      {
        id: 'pw-2',
        question: '১ আলোক বর্ষ (Light Year) হলো—',
        options: ['সময়ের একক', 'দূরত্বের একক', 'বেগের একক', 'শক্তির একক'],
        correctIndex: 1,
        explanation: 'আলো শূন্য মাধ্যমে এক বছরে যে দূরত্ব অতিক্রম করে তাকে ১ আলোক বর্ষ বলে। এটি দূরত্বের একক।',
      },
      {
        id: 'pw-3',
        question: 'পরমাণুর নিউক্লিয়াসে কোন বল সবচেয়ে শক্তিশালী?',
        options: ['মহাকর্ষ বল', 'তড়িৎ চুম্বকীয় বল', 'সবল নিউক্লীয় বল', 'দুর্বল নিউক্লীয় বল'],
        correctIndex: 2,
        explanation: 'প্রকৃতির চার fundamental বলের মধ্যে সবল নিউক্লীয় বল সবচেয়ে শক্তিশালী।',
      },
      {
        id: 'pw-4',
        question: 'SI এককে কোণের একক কী?',
        options: ['রেডিয়ান', 'ডিগ্রি', 'স্টেরেডিয়ান', 'মিনিট'],
        correctIndex: 0,
        explanation: 'সমতল কোণের SI একক হলো রেডিয়ান এবং ঘন কোণের একক স্টেরেডিয়ান।',
      },
    ],
  },
  {
    id: 'exam-vectors',
    title: 'ভেক্টর রাশি ও সামান্তরিক সূত্র',
    subjectLabel: 'পদার্থবিজ্ঞান ১ম পত্র',
    durationMinutes: 15,
    totalMarks: 25,
    passingMarks: 12,
    questions: [
      {
        id: 'vec-1',
        question: 'দুটি সমান মানের ভেক্টর কত কোণে কাজ করলে তাদের লব্ধির মান শূন্য হয়?',
        options: ['০°', '৯০°', '১২০°', '১৮০°'],
        correctIndex: 3,
        explanation: 'θ = ১৮০° হলে cos(১৮০°) = -১, ফলে লব্ধি P - P = 0 হয়।',
      },
      {
        id: 'vec-2',
        question: 'দুটি ভেক্টরের স্কেলার গুণফল (Dot Product) শূন্য হলে তাদের মধ্যবর্তী কোণ কত?',
        options: ['০°', '৪৫°', '৯০°', '১৮০°'],
        correctIndex: 2,
        explanation: 'A • B = AB cosθ = 0 হলে cosθ = 0, অর্থাৎ θ = ৯০° (পরস্পর লম্ব)।',
      },
      {
        id: 'vec-3',
        question: 'î × ĵ এর মান কত?',
        options: ['0', '1', 'k̂', '-k̂'],
        correctIndex: 2,
        explanation: 'একক ভেক্টরের ক্রস গুণন নিয়ম অনুযায়ী î × ĵ = k̂।',
      },
      {
        id: 'vec-4',
        question: 'দুটি ভেক্টরের লব্ধির সর্বোচ্চ মান পাওয়া যায় যখন তাদের মধ্যবর্তী কোণ হয়—',
        options: ['০°', '৯০°', '১২০°', '১৮০°'],
        correctIndex: 0,
        explanation: 'θ = ০° হলে cosθ = ১, ফলে লব্ধি সর্বোচ্চ (P + Q) হয়।',
      },
      {
        id: 'exam-vec-5',
        question: 'নদীর স্রোত ও নৌকার বেগের মধ্যবর্তী কোণ কত হলে নদী পার হতে সর্বনিম্ন সময় লাগবে?',
        options: ['০°', '৯০°', '১২০°', '১৮০°'],
        correctIndex: 1,
        explanation: 'স্রোতের সাথে লম্বভাবে (৯০°) নৌকা চালালে সবচেয়ে কম সময়ে নদী পার হওয়া যায়।',
      },
    ],
  },
  {
    id: 'exam-projectile',
    title: 'গতিবিদ্যা ও প্রাসের গতি',
    subjectLabel: 'পদার্থবিজ্ঞান ১ম পত্র',
    durationMinutes: 15,
    totalMarks: 25,
    passingMarks: 12,
    questions: [
      {
        id: 'proj-1',
        question: 'বায়ুর বাধা উপেক্ষা করলে প্রাসের গতিপথ কীরূপ হয়?',
        options: ['বৃত্তাকার', 'উপবৃত্তাকার', 'অধিবৃত্তাকার (Parabola)', 'সরলরৈখিক'],
        correctIndex: 2,
        explanation: 'প্রাসের গতিপথ সর্বদা একটি প্যারাবোলা বা অধিবৃত্ত হয়।',
      },
      {
        id: 'proj-2',
        question: 'সর্বাধিক অনুভূমিক পাল্লা পাওয়ার জন্য নিক্ষেপণ কোণ কত হতে হবে?',
        options: ['৩০°', '৪৫°', '৬০°', '৯০°'],
        correctIndex: 1,
        explanation: 'θ = ৪৫° হলে sin(2θ) = sin(90°) = ১ হয়, যা পাল্লা সর্বোচ্চ করে।',
      },
      {
        id: 'proj-3',
        question: 'সর্বোচ্চ উচ্চতায় প্রাসের বেগের উলম্ব উপাংশ কত হয়?',
        options: ['সর্বোচ্চ', 'শূন্য', 'আদি বেগের সমান', 'অর্ধেক'],
        correctIndex: 1,
        explanation: 'সর্বোচ্চ বিন্দুতে উলম্ব বেগ শূন্য হয়ে যায় এবং কেবল অনুভূমিক বেগ কার্যকর থাকে।',
      },
      {
        id: 'proj-4',
        question: 'একটি বস্তুকে অনুভূমিকের সাথে ৬০° কোণে নিক্ষেপ করা হলো। আর একটি বস্তুকে কত কোণে নিক্ষেপ করলে পাল্লা সমান হবে?',
        options: ['১৫°', '৩০°', '৪৫°', '৭৫°'],
        correctIndex: 1,
        explanation: 'θ এবং (90° - θ) কোণের জন্য পাল্লা সমান হয়। সুতরাং 90° - 60° = 30°।',
      },
    ],
  },
  KINEMATICS_MASTER_EXAM,
  {
    id: 'exam-newtonian',
    title: 'নিউটনীয় বলবিদ্যা ও ঘর্ষণ',
    subjectLabel: 'পদার্থবিজ্ঞান ১ম পত্র',
    durationMinutes: 15,
    totalMarks: 25,
    passingMarks: 12,
    questions: [
      {
        id: 'newt-1',
        question: 'বলের ঘাত (Impulse) নিচের কোনটির সমান?',
        options: ['ভরবেগের পরিবর্তন', 'ত্বরণের পরিবর্তন', 'কাজের পরিমাণ', 'শক্তির পরিবর্তন'],
        correctIndex: 0,
        explanation: 'বলের ঘাত হলো বল ও সময়ের গুণফল, যা বস্তুটির ভরবেগের পরিবর্তনের সমান।',
      },
      {
        id: 'newt-2',
        question: 'কেন্দ্রমুখী বলের সমীকরণ কোনটি?',
        options: ['F = mv', 'F = mv²/r', 'F = mvr', 'F = m/r'],
        correctIndex: 1,
        explanation: 'বৃত্তাকার পথে ঘোরার জন্য প্রয়োজনীয় কেন্দ্রমুখী বল F = mv²/r।',
      },
      {
        id: 'newt-3',
        question: 'ঘর্ষণ গুণাক্রান্ত তলে বস্তুর গতি কোনটির ওপর নির্ভর করে না?',
        options: ['তলের ক্ষেত্রফল', 'অভিলম্ব প্রতিক্রিয়া', 'তলের প্রকৃতি', 'ঘর্ষণ গুণাঙ্ক'],
        correctIndex: 0,
        explanation: 'ঘর্ষণ বল ক্ষেত্রফলের ওপর নির্ভর করে না, এটি কেবল অভিলম্ব বল ও ঘর্ষণ গুণাঙ্কের ওপর নির্ভর করে।',
      },
      {
        id: 'newt-4',
        question: 'রকেটের গতি কোন সংরক্ষণ সূত্রের ওপর প্রতিষ্ঠিত?',
        options: ['শক্তির সংরক্ষণ', 'ভরবেগ সংরক্ষণ', 'কৌণিক ভরবেগ সংরক্ষণ', 'আধান সংরক্ষণ'],
        correctIndex: 1,
        explanation: 'রকেট চালনা ভরবেগের সংরক্ষণ সূত্রের (Conservation of Momentum) একটি উৎকৃষ্ট উদাহরণ।',
      },
    ],
  },
  {
    id: 'exam-current-electricity',
    title: 'চল তড়িৎ ও ওহমের সূত্র',
    subjectLabel: 'পদার্থবিজ্ঞান ২য় পত্র',
    durationMinutes: 15,
    totalMarks: 25,
    passingMarks: 12,
    questions: [
      {
        id: 'curr-1',
        question: 'ওহমের সূত্র অনুসারে নির্দিষ্ট তাপমাত্রায় পরিবাহীর মধ্য দিয়ে প্রবাহিত তড়িৎ প্রবাহ—',
        options: ['বিভব পার্থ্গের ব্যস্তানুপাতিক', 'বিভব পার্থক্যের সমানুপাতিক', 'রোধের সমানুপাতিক', 'তাপমাত্রার ওপর নির্ভরশীল নয়'],
        correctIndex: 1,
        explanation: 'নির্দিষ্ট তাপমাত্রায় পরিবাহীর প্রবাহ মাত্রা এর দুই প্রান্তের বিভব পার্থক্যের সমানুপাতিক (I ∝ V)।',
      },
      {
        id: 'curr-2',
        question: 'রোধের SI একক কী?',
        options: ['ভোল্ট', 'অ্যাম্পিয়ার', 'ওহম (Ω)', 'ওয়াট'],
        correctIndex: 2,
        explanation: 'বৈদ্যুতিক রোধের একক ওহম (Ω)।',
      },
      {
        id: 'curr-3',
        question: 'দুটি সমান মানের রোধ সমান্তরাল সমবায়ে যুক্ত করলে তুল্য রোধ কত হবে?',
        options: ['দ্বিগুণ', 'অর্ধেক', 'সমান', 'চারগুণ'],
        correctIndex: 1,
        explanation: 'দুটি R মানের রোধ সমান্তরালে যুক্ত হলে তুল্য রোধ R/2 বা অর্ধেক হয়।',
      },
      {
        id: 'curr-4',
        question: 'কোন যন্ত্রের সাহায্যে তড়িৎ প্রবাহ সরাসরি পরিমাপ করা হয়?',
        options: ['ভোল্টমিটার', 'অ্যামিটার', 'গ্যালভানোমিটার', 'ওয়াটমিটার'],
        correctIndex: 1,
        explanation: 'সার্কিটে তড়িৎ প্রবাহ মাপতে অ্যামিটার ব্যবহার করা হয়।',
      },
    ],
  },
  {
    id: 'exam-qualitative-chem',
    title: 'গুণগত রসায়ন ও পরমাণুর গঠন',
    subjectLabel: 'রসায়ন ১ম পত্র',
    durationMinutes: 15,
    totalMarks: 25,
    passingMarks: 12,
    questions: [
      {
        id: 'qc-1',
        question: 'প্রধান কোয়ান্টাম সংখ্যা (n) দ্বারা কী নির্দেশ করা হয়?',
        options: ['অরবিটালের আকৃতি', 'শক্তিস্তর বা প্রধান সেল', 'ইলেকট্রনের স্পিন', 'চৌম্বক কোয়ান্টাম সংখ্যা'],
        correctIndex: 1,
        explanation: 'প্রধান কোয়ান্টাম সংখ্যা n দ্বারা ইলেকট্রনের মূল শক্তিস্তর বা অরবিট নির্দেশ করা হয়।',
      },
      {
        id: 'qc-2',
        question: 'হাইড্রোজেন পরমাণুর বর্ণালীর কোন সিরিজে দৃশ্যমান আলো দেখা যায়?',
        options: ['লাইম্যান সিরিজ', 'বামার সিরিজ', 'প্যাসকেল সিরিজ', 'ব্র্যাকেট সিরিজ'],
        correctIndex: 1,
        explanation: 'বামার (Balmer) সিরিজের রেখাগুলো দৃশ্যমান অঞ্চলে পাওয়া যায়।',
      },
      {
        id: 'qc-3',
        question: 'd-অরবিটালের জন্য অ্যাসিমুথাল বা সহকারী কোয়ান্টাম সংখ্যা (l) এর মান কত?',
        options: ['০', '১', '২', '৩'],
        correctIndex: 2,
        explanation: 's এর জন্য l=0, p এর জন্য l=1, d এর জন্য l=2 এবং f এর জন্য l=3।',
      },
      {
        id: 'qc-4',
        question: 'হাইজেনবার্গের অনিশ্চয়তা নীতি অনুসারে একসাথে নিখুঁতভাবে নির্ণয় করা যায় না—',
        options: ['ভর ও বেগ', 'অবস্থান ও ভরবেগ', 'শক্তি ও সময়', 'চার্জ ও ভর'],
        correctIndex: 1,
        explanation: 'কোনো ক্ষুদ্র কণার একই সাথে নির্ভুল অবস্থান এবং ভরবেগ নির্ণয় করা অসম্ভব।',
      },
    ],
  },
  {
    id: 'exam-environmental-chem',
    title: 'পরিবেশ রসায়ন ও বায়ুমণ্ডল',
    subjectLabel: 'রসায়ন ২য় পত্র',
    durationMinutes: 15,
    totalMarks: 25,
    passingMarks: 12,
    questions: [
      {
        id: 'env-1',
        question: 'বায়ুমণ্ডলের কোন স্তরে ওজন স্তর (Ozone Layer) অবস্থিত?',
        options: ['ট্রপোস্ফিয়ার', 'স্ট্র্যাটোস্ফিয়ার', 'মেসোস্ফিয়ার', 'থার্মোস্ফিয়ার'],
        correctIndex: 1,
        explanation: 'স্ট্র্যাটোস্ফিয়ারের নিচের অংশে ওজন স্তর অবস্থিত যা ক্ষতিকর অতিবেগুনি রশ্মি শোষণ করে।',
      },
      {
        id: 'env-2',
        question: 'নিচের কোনটি গ্রিনহাউস গ্যাস নয়?',
        options: ['CO₂', 'CH₄', 'N₂', 'N₂O'],
        correctIndex: 2,
        explanation: 'নাইট্রোজেন (N₂) গ্যাস গ্রিনহাউস প্রভাব তৈরি করে না।',
      },
      {
        id: 'env-3',
        question: 'বিশুদ্ধ বৃষ্টির পানির pH সাধারণত কত হয়?',
        options: ['৫.৬', '৭.০', '৮.২', '৪.০'],
        correctIndex: 0,
        explanation: 'বায়ুর CO₂ দ্রবীভূত হয়ে কার্বনিক অ্যাসিড তৈরি করায় বিশুদ্ধ বৃষ্টির পানির pH প্রায় ৫.৬ হয়।',
      },
      {
        id: 'env-4',
        question: 'COD এর পূর্ণরূপ কী?',
        options: ['Chemical Oxygen Demand', 'Carbon Oxide Dioxide', 'Clean Oxygen Density', 'Common Organic Decay'],
        correctIndex: 0,
        explanation: 'COD হলো Chemical Oxygen Demand, যা পানির জৈব ও অজৈব দূষণ মাপতে ব্যবহৃত হয়।',
      },
    ],
  },
  {
    id: 'exam-stoichiometry',
    title: 'পরিমাণগত রসায়ন ও টাইট্রেশন',
    subjectLabel: 'রসায়ন ২য় পত্র',
    durationMinutes: 15,
    totalMarks: 25,
    passingMarks: 12,
    questions: [
      {
        id: 'stoic-1',
        question: 'স্বাভাবিক তাপমাত্রায় ১ মোল গ্যাসের মোলার আয়তন কত?',
        options: ['২২.৪ লিটার', '১১.২ লিটার', '২২.৪ মিলিমিটার', '২৪.৭৮ লিটার (STP)'],
        correctIndex: 3,
        explanation: 'আইইউপিএসি (IUPAC) আদর্শ তাপমাত্রা ও চাপে (298K, 1 bar) ১ মোল গ্যাসের মোলার আয়তন ২২.৪ L এর পরিবর্তে ২৪.৭৮ L।',
      },
      {
        id: 'stoic-2',
        question: 'স্ট্যান্ডার্ড দ্রবণের মোলারিটি বলতে কী বোঝায়?',
        options: ['প্রতি লিটারে দ্রবের গ্রাম সংখ্যা', 'প্রতি ১ লিটার দ্রবণে দ্রবীভূত মোলের সংখ্যা', 'দ্রবণের শতকরা মাত্রা', 'দ্রাবকের ভর'],
        correctIndex: 1,
        explanation: 'প্রতি ১ লিটার (1000 mL) দ্রবণে যত মোল দ্রাব্য দ্রবীভূত থাকে তাকে মোলারিটি (M) বলে।',
      },
      {
        id: 'stoic-3',
        question: 'পটাশিয়াম পারম্যাঙ্গানেট (KMnO₄) অম্লীয় মাধ্যমে কি রূপে কাজ করে?',
        options: ['জারক (Oxidizing Agent)', 'বিজারক', 'প্রব্তক', 'দ্রাবক'],
        correctIndex: 0,
        explanation: 'KMnO₄ একটি শক্তিশালী জারক পদার্থ।',
      },
      {
        id: 'stoic-4',
        question: 'প্রমাণ Na2CO3 দ্রবণ কী ধরনের পদার্থ?',
        options: ['প্রাথমিক প্রমাণ পদার্থ (Primary Standard)', 'গৌণ প্রমাণ পদার্থ', 'তীব্র অ্যাসিড', 'দুর্বল ক্ষার'],
        correctIndex: 0,
        explanation: 'সোডিয়াম কার্বনেট (Na₂CO₃) একটি খাঁটি ও প্রাথমিক প্রমাণ পদার্থ।',
      },
    ],
  },
];

function getTodayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function readStoredMinutes(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(STUDY_MINUTES_KEY + getTodayKey());
    const val = Number.parseInt(raw || '0', 10);
    return Number.isFinite(val) && val >= 0 ? val : 0;
  } catch {
    return 0;
  }
}

function writeStoredMinutes(mins: number) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STUDY_MINUTES_KEY + getTodayKey(), String(mins));
  } catch {
    // Ignore storage errors
  }
}

function readStoredDoubts(): any[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(DOUBTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStoredDoubts(list: any[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DOUBTS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage errors
  }
}

function readStoredExamResults(): Record<string, any> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(EXAMS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeStoredExamResults(results: Record<string, any>) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(EXAMS_STORAGE_KEY, JSON.stringify(results));
  } catch {
    // Ignore storage errors
  }
}

async function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve) => {
    if (!file || !file.type.startsWith('image/')) {
      resolve('');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 400;
        let w = img.width;
        let h = img.height;
        if (w > MAX_WIDTH) {
          h = Math.round((h * MAX_WIDTH) / w);
          w = MAX_WIDTH;
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve('');
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.65));
      };
      img.onerror = () => resolve('');
      const targetResult = e.target?.result;
      if (typeof targetResult === 'string') {
        img.src = targetResult;
      } else {
        resolve('');
      }
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

function getShieldBadge(percent: number) {
  if (percent >= 90) {
    return { label: 'সোনা (Gold)', color: 'text-amber-500 bg-amber-100/90 dark:bg-amber-500/20 dark:text-amber-300 border-amber-300' };
  } else if (percent >= 70) {
    return { label: 'হীরা (Emerald)', color: 'text-emerald-600 bg-emerald-100/90 dark:bg-emerald-500/20 dark:text-emerald-300 border-emerald-300' };
  } else if (percent >= 50) {
    return { label: 'রূপা (Silver)', color: 'text-sky-600 bg-sky-100/90 dark:bg-sky-500/20 dark:text-sky-300 border-sky-300' };
  }
  return { label: 'অংশগ্রহণ বাকি', color: 'text-slate-500 bg-slate-100/80 dark:bg-slate-800 dark:text-slate-400 border-slate-300' };
}

export function DoubtNotebook() {
  const [doubts, setDoubts] = useState<any[]>(() => readStoredDoubts());
  const [filterSubject, setFilterSubject] = useState<string>('all');
  const [questionText, setQuestionText] = useState<string>('');
  const [subjectId, setSubjectId] = useState<string>('physics-1');
  const [imageDataUrl, setImageDataUrl] = useState<string>('');
  const [savingToast, setSavingToast] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    writeStoredDoubts(doubts);
  }, [doubts]);

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageFile(file);
    setImageDataUrl(compressed);
  };

  const handleCreateDoubt = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = questionText.trim();
    if (!trimmed) return;

    const newDoubt = {
      id: 'doubt-' + Date.now(),
      subjectId,
      question: trimmed,
      answer: '',
      resolved: false,
      image: imageDataUrl || '',
      createdAt: new Date().toLocaleDateString('bn-BD', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
    };

    setDoubts((prev) => [newDoubt, ...prev]);
    setQuestionText('');
    setImageDataUrl('');
    setSavingToast(true);
    window.setTimeout(() => setSavingToast(false), 2000);
  };

  const handleToggleResolved = (id: string) => {
    setDoubts((prev) =>
      prev.map((d) => (d.id === id ? { ...d, resolved: !d.resolved } : d))
    );
  };

  const handleUpdateAnswer = (id: string, ans: string) => {
    setDoubts((prev) =>
      prev.map((d) => (d.id === id ? { ...d, answer: ans } : d))
    );
  };

  const handleDeleteDoubt = (id: string) => {
    setDoubts((prev) => prev.filter((d) => d.id !== id));
  };

  const handleShareDoubt = (doubt: any) => {
    const text = `আমার ডাউট নোট: ${doubt.question}${doubt.answer ? `\nসমাধান: ${doubt.answer}` : ''}`;
    if (navigator.share) {
      navigator.share({ title: 'আফিয়া সায়েন্স ল্যাব ডাউট', text }).catch(() => {});
    } else {
      window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
    }
  };

  const visibleDoubts =
    filterSubject === 'all'
      ? doubts
      : doubts.filter((d) => d.subjectId === filterSubject);

  return (
    <div className="space-y-4">
      <section className="glass-card rounded-2xl p-4 sm:rounded-3xl sm:p-6">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-sm">
            <HelpCircle className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white sm:text-xl">
              ডাউট নোটবুক
            </h2>
            <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
              পড়ার সময় যেখানেই আটকে যাবেন, লিখে রাখুন। পরে উত্তর ও ছবিসহ সংরক্ষণ করুন।
            </p>
          </div>
        </div>

        <form onSubmit={handleCreateDoubt} className="mt-4 space-y-3.5">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <label
              htmlFor="doubt-subject-select"
              className="text-xs font-bold text-slate-800 dark:text-slate-200"
            >
              বিষয় নির্বাচন:
            </label>
            <select
              id="doubt-subject-select"
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="h-10 rounded-xl border border-slate-300/80 bg-white/90 px-3 text-xs font-bold text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/25 dark:border-white/15 dark:bg-slate-800 dark:text-white"
            >
              <option value="physics-1">পদার্থবিজ্ঞান ১ম পত্র</option>
              <option value="physics-2">পদার্থবিজ্ঞান ২য় পত্র</option>
              <option value="chemistry-1">রসায়ন ১ম পত্র</option>
              <option value="chemistry-2">রসায়ন ২য় পত্র</option>
            </select>
          </div>

          <div>
            <textarea
              rows={3}
              value={questionText}
              onChange={(e) => setQuestionText(e.target.value)}
              placeholder="কোথায় আটকে গেছ? যেমন: প্রাসের সর্বোচ্চ উচ্চতার সূত্রে sin²θ কেন আসে?"
              aria-label="আপনার ডাউট লিখুন"
              className="w-full rounded-xl border border-slate-300/80 bg-white/90 p-3 text-sm font-medium text-slate-900 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/25 dark:border-white/15 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageSelect}
                className="hidden"
                id="doubt-image-upload"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="glass-pill inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-colors hover:bg-white dark:hover:bg-slate-800"
              >
                <Camera className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                <span>{imageDataUrl ? 'ছবি যুক্ত হয়েছে ✓' : 'বই বা খাতার ছবি দাও (ঐচ্ছিক)'}</span>
              </button>
              {imageDataUrl && (
                <button
                  type="button"
                  onClick={() => setImageDataUrl('')}
                  className="text-xs font-bold text-rose-600 hover:underline dark:text-rose-400"
                >
                  ছবি মুছুন
                </button>
              )}
            </div>

            <button
              type="submit"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 text-xs font-bold text-white shadow-xs transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
            >
              {savingToast ? (
                <>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>সেভ হয়েছে!</span>
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>নোটবুকে সেভ করো</span>
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      <section className="flex flex-wrap items-center gap-1.5">
        {DOUBT_SUBJECTS.map((sub) => {
          const active = filterSubject === sub.id;
          return (
            <button
              key={sub.id}
              type="button"
              onClick={() => setFilterSubject(sub.id)}
              className={`rounded-full px-3 py-1 text-xs font-bold transition-colors ${
                active
                  ? 'bg-indigo-600 text-white dark:bg-indigo-500'
                  : 'glass-pill hover:bg-white dark:hover:bg-slate-800'
              }`}
            >
              {sub.label}
            </button>
          );
        })}
      </section>

      <section className="space-y-3">
        {visibleDoubts.length === 0 ? (
          <div className="glass-card rounded-2xl p-8 text-center sm:rounded-3xl">
            <BookOpen className="mx-auto h-8 w-8 text-slate-400 dark:text-slate-500" aria-hidden="true" />
            <p className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
              এই বিষয়ে কোনো ডাউট নোট সেভ করা নেই
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              পড়ার সময় কোনো প্রশ্ন মনে এলে ওপরে লিখে রাখুন।
            </p>
          </div>
        ) : (
          visibleDoubts.map((doubt) => (
            <article
              key={doubt.id}
              className={`glass-card rounded-2xl p-4 transition-all sm:rounded-3xl sm:p-5 ${
                doubt.resolved ? 'border-emerald-300/80 bg-emerald-50/40 dark:border-emerald-400/30 dark:bg-emerald-950/20' : ''
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <span className="inline-flex items-center rounded-lg bg-indigo-100/90 px-2.5 py-0.5 text-[10.5px] font-bold text-indigo-900 dark:bg-indigo-500/25 dark:text-indigo-200">
                  {doubt.subjectId === 'physics-1'
                    ? 'পদার্থবিজ্ঞান ১ম পত্র'
                    : doubt.subjectId === 'physics-2'
                      ? 'পদার্থবিজ্ঞান ২য় পত্র'
                      : doubt.subjectId === 'chemistry-1'
                        ? 'রসায়ন ১ম পত্র'
                        : 'রসায়ন ২য় পত্র'}
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleResolved(doubt.id)}
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold transition-colors ${
                      doubt.resolved
                        ? 'bg-emerald-600 text-white dark:bg-emerald-500'
                        : 'glass-pill hover:bg-white dark:hover:bg-slate-800'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{doubt.resolved ? 'সমাধান হয়েছে' : 'সমাধান বাকি'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleShareDoubt(doubt)}
                    aria-label="ডাউট শেয়ার করুন"
                    className="glass-pill inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors hover:bg-white dark:hover:bg-slate-800"
                  >
                    <Share2 className="h-4 w-4 text-sky-600 dark:text-sky-300" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDeleteDoubt(doubt.id)}
                    aria-label="ডাউট মুছে ফেলুন"
                    className="glass-pill inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors hover:bg-white dark:hover:bg-slate-800"
                  >
                    <Trash2 className="h-4 w-4 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <p className="mt-3 text-sm font-bold leading-relaxed text-slate-900 dark:text-white sm:text-base">
                {doubt.question}
              </p>

              {doubt.image && (
                <div className="mt-3 overflow-hidden rounded-xl border border-slate-200/80 bg-white p-1 shadow-xs dark:border-white/15 dark:bg-slate-900 sm:max-w-xs">
                  <img src={doubt.image} alt="Doubt attachment" className="h-auto w-full rounded-lg object-contain" />
                </div>
              )}

              <div className="mt-3.5 border-t border-slate-200/70 pt-3 dark:border-white/10">
                <label
                  htmlFor={`answer-input-${doubt.id}`}
                  className="block text-xs font-bold text-slate-700 dark:text-slate-300"
                >
                  শিক্ষকের নোট বা সমাধান (নিজের জন্য):
                </label>
                <input
                  id={`answer-input-${doubt.id}`}
                  type="text"
                  value={doubt.answer}
                  onChange={(e) => handleUpdateAnswer(doubt.id, e.target.value)}
                  placeholder="এখানে সমাধান বা সূত্র লিখে রাখুন..."
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-300/80 bg-white/80 px-3 text-xs font-semibold text-slate-900 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/25 dark:border-white/15 dark:bg-slate-800/80 dark:text-white dark:placeholder:text-slate-400"
                />
              </div>

              <p className="mt-2 text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
                সংরক্ষণ তারিখ: {doubt.createdAt}
              </p>
            </article>
          ))
        )}
      </section>
    </div>
  );
}

export function StudyRoomView({ onSelectTopic, onOpenFormulaSheet }: { onSelectTopic: (id: string) => void; onOpenFormulaSheet: () => void }) {
  const { bookmarkedTopics, studentName, awardQuizXp } = useProgress();
  const [studySubTab, setStudySubTab] = useState<'timer' | 'doubts'>('timer');

  const [selectedMinutes, setSelectedMinutes] = useState<number>(25);
  const [secondsLeft, setSecondsLeft] = useState<number>(25 * 60);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [isStopwatch, setIsStopwatch] = useState<boolean>(false);
  const [studyTopic, setStudyTopic] = useState<string>('');
  const [dailyMinutes, setDailyMinutes] = useState<number>(() => readStoredMinutes());
  const [sessionSavedToast, setSessionSavedToast] = useState<boolean>(false);

  useEffect(() => {
    writeStoredMinutes(dailyMinutes);
  }, [dailyMinutes]);

  useEffect(() => {
    if (!isRunning) return;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (isStopwatch) {
          return prev + 1;
        }
        if (prev <= 1) {
          setIsRunning(false);
          handleSaveSession(selectedMinutes);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isRunning, isStopwatch, selectedMinutes]);

  const handleSelectPreset = (minutes: number) => {
    setIsRunning(false);
    if (minutes === 0) {
      setIsStopwatch(true);
      setSelectedMinutes(0);
      setSecondsLeft(0);
    } else {
      setIsStopwatch(false);
      setSelectedMinutes(minutes);
      setSecondsLeft(minutes * 60);
    }
  };

  const handleSaveSession = (minsToAdd: number) => {
    if (minsToAdd <= 0) return;
    const nextTotal = dailyMinutes + minsToAdd;
    setDailyMinutes(nextTotal);
    awardQuizXp();
    setSessionSavedToast(true);
    window.setTimeout(() => setSessionSavedToast(false), 2400);
  };

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const formattedTime = `${toBengaliNumber(String(mins).padStart(2, '0'))}:${toBengaliNumber(
    String(secs).padStart(2, '0')
  )}`;

  const timerPct =
    !isStopwatch && selectedMinutes > 0
      ? Math.round(((selectedMinutes * 60 - secondsLeft) / (selectedMinutes * 60)) * 100)
      : Math.min(100, Math.round((dailyMinutes / 120) * 100));

  const greetingName = studentName.trim() ? studentName.trim() : 'বিজ্ঞান শিক্ষার্থী';

  return (
    <div className="space-y-5">
      <section className="glass-card rounded-2xl p-4 sm:rounded-3xl sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-sky-600 p-2 shadow-md">
              <svg viewBox="0 0 64 64" className="h-full w-full drop-shadow-sm" aria-hidden="true">
                <path d="M24 12 h16 v8 l12 24 c2 4 -1 8 -5 8 H17 c-4 0 -7 -4 -5 -8 l12 -24 v-8 z" fill="rgba(255,255,255,0.9)" stroke="#0f172a" strokeWidth="3" />
                <path d="M15 36 c3 4 8 8 17 8 s14 -4 17 -8 l6 12 c1 2 -1 4 -3 4 H12 c-2 0 -4 -2 -3 -4 l6 -12 z" fill="#14b8a6" opacity="0.85" />
                <circle cx="27" cy="28" r="2.5" fill="#0f172a" />
                <circle cx="37" cy="28" r="2.5" fill="#0f172a" />
                <path d="M30 33 q2 3 4 0" fill="none" stroke="#0f172a" strokeWidth="2.5" strokeLinecap="round" />
                <circle cx="50" cy="14" r="3" fill="#f59e0b" />
                <path d="M47 14 h6 M50 11 v6" stroke="#f59e0b" strokeWidth="1.5" />
              </svg>
            </div>

            <div>
              <p className="text-xs font-bold text-teal-700 dark:text-teal-300">
                আসসালামু আলাইকুম! আজকের পড়া শুরু করি?
              </p>
              <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white sm:text-2xl">
                {greetingName}-এর পড়ার ঘর
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <ProgressRing
              percent={timerPct}
              size={64}
              strokeWidth={5.5}
              indicatorClassName="text-teal-600 dark:text-teal-400"
              textClassName="text-xs font-bold text-slate-900 dark:text-white"
              ariaLabel={`আজকের লক্ষ্য অগ্রগতি ${toBengaliNumber(dailyMinutes)} মিনিট`}
            />
            <div>
              <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">আজ পড়েছ</p>
              <p className="font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                {toBengaliNumber(dailyMinutes)} মিনিট
              </p>
            </div>
          </div>
        </div>

        <div className="mt-5 border-t border-slate-200/70 pt-4 dark:border-white/10">
          <div
            role="tablist"
            aria-label="পড়ার ঘর বিভাগ"
            className="glass-pill inline-flex w-full rounded-2xl p-1 sm:w-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={studySubTab === 'timer'}
              onClick={() => setStudySubTab('timer')}
              className={`flex-1 rounded-xl px-4 py-2 text-xs font-bold transition-all sm:flex-initial sm:text-sm ${
                studySubTab === 'timer'
                  ? 'bg-gradient-to-r from-teal-600 to-sky-600 text-white shadow-xs dark:from-teal-500 dark:to-sky-500'
                  : 'text-slate-700 hover:text-slate-950 dark:text-slate-200 dark:hover:text-white'
              }`}
            >
              পড়ার টাইমার
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={studySubTab === 'doubts'}
              onClick={() => setStudySubTab('doubts')}
              className={`flex-1 rounded-xl px-4 py-2 text-xs font-bold transition-all sm:flex-initial sm:text-sm ${
                studySubTab === 'doubts'
                  ? 'bg-gradient-to-r from-teal-600 to-sky-600 text-white shadow-xs dark:from-teal-500 dark:to-sky-500'
                  : 'text-slate-700 hover:text-slate-950 dark:text-slate-200 dark:hover:text-white'
              }`}
            >
              ডাউট নোটবুক
            </button>
          </div>
        </div>
      </section>

      {studySubTab === 'doubts' ? (
        <DoubtNotebook />
      ) : (
        <div className="space-y-5">
          <section className="glass-card rounded-2xl p-4 sm:rounded-3xl sm:p-6">
            <div className="flex flex-col items-center gap-4 text-center">
              <div className="w-full max-w-sm">
                <input
                  type="text"
                  value={studyTopic}
                  onChange={(e) => setStudyTopic(e.target.value)}
                  placeholder="কী পড়ছ? যেমন: পদার্থবিজ্ঞান — ভেক্টর"
                  aria-label="কী পড়ছ?"
                  className="h-11 w-full rounded-xl border border-slate-300/80 bg-white/90 px-3 text-center text-sm font-semibold text-slate-900 placeholder:text-slate-500 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/25 dark:border-white/15 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400"
                />
              </div>

              <div className="flex flex-wrap justify-center gap-2">
                {FOCUS_PRESETS.map((preset) => {
                  const active = isStopwatch ? preset.minutes === 0 : selectedMinutes === preset.minutes;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectPreset(preset.minutes)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                        active
                          ? 'bg-teal-600 text-white shadow-xs dark:bg-teal-500'
                          : 'glass-pill hover:bg-white dark:hover:bg-slate-800'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <div className="my-2 flex flex-col items-center gap-2">
                <ProgressRing
                  percent={timerPct}
                  size={144}
                  strokeWidth={8}
                  indicatorClassName="text-teal-600 dark:text-teal-400"
                  showLabel={false}
                  ariaLabel={`ফোকাস টাইমার ${formattedTime}`}
                />
                <p className="font-sans -mt-[92px] mb-[46px] text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {formattedTime}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsRunning((prev) => !prev)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-600 to-sky-600 px-6 text-sm font-bold text-white shadow-sm transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                >
                  {isRunning ? (
                    <>
                      <Pause className="h-4 w-4" aria-hidden="true" />
                      <span>বিরতি</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4" aria-hidden="true" />
                      <span>শুরু করো</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsRunning(false);
                    setSecondsLeft(isStopwatch ? 0 : selectedMinutes * 60);
                  }}
                  className="glass-pill inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold transition-colors hover:bg-white dark:hover:bg-slate-800"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>রিসেট</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSaveSession(isStopwatch ? Math.max(1, Math.floor(secondsLeft / 60)) : selectedMinutes)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-bold text-white shadow-sm transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                >
                  {sessionSavedToast ? (
                    <>
                      <Check className="h-4 w-4" aria-hidden="true" />
                      <span>সেশন সেভ (+১০ XP)!</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                      <span>সেশন সেভ করো</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={onOpenFormulaSheet}
                  className="glass-pill inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold transition-colors hover:bg-white dark:hover:bg-slate-800"
                >
                  <span>সূত্র ভান্ডার</span>
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export function CertificateCard({ studentName, scorePercent, examTitle, dateStr }: { studentName: string; scorePercent: number; examTitle: string; dateStr?: string }) {
  const name = studentName.trim() || 'বিজ্ঞান শিক্ষার্থী';
  const pctText = toBengaliNumber(Math.round(scorePercent || 0));

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="mx-auto w-full max-w-2xl rounded-3xl border-4 border-amber-400/90 bg-gradient-to-br from-amber-50/95 via-white to-sky-50/90 p-6 shadow-2xl dark:border-amber-500/60 dark:from-slate-900 dark:via-indigo-950 dark:to-slate-900 sm:p-10 text-center">
      <div className="flex flex-col items-center space-y-4">
        <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border-2 border-amber-300 bg-white p-1 shadow-md">
          <img
            src="/afia_science_lab_reduced.png"
            alt="Afia Science Lab"
            className="h-full w-full object-contain"
          />
        </div>

        <div>
          <p className="text-xs font-bold tracking-widest text-amber-800 uppercase dark:text-amber-300">
            আফিয়া সায়েন্স ল্যাব (Afia Science Lab)
          </p>
          <h2 className="font-display mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            সাফল্যের সনদপত্র (Certificate of Excellence)
          </h2>
        </div>

        <p className="text-sm text-slate-700 dark:text-slate-300">
          এই সনদপত্রটি সফলভাবে প্রদান করা হলো—
        </p>

        <h3 className="font-display text-3xl font-bold text-sky-800 dark:text-sky-300 sm:text-4xl">
          {name}
        </h3>

        <p className="max-w-md text-xs leading-relaxed text-slate-700 dark:text-slate-200 sm:text-sm">
          তিনি ‘<span className="font-bold text-slate-900 dark:text-white">{examTitle}</span>’ এক্সামে সাফল্যের সাথে অংশগ্রহণ করে{' '}
          <span className="font-bold text-emerald-700 dark:text-emerald-300">{pctText}%</span> নম্বর অর্জন করায় এই সম্মাননা প্রদান করা হলো।
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-between w-full border-t border-amber-300/70 pt-4 text-xs font-semibold text-slate-700 dark:border-white/15 dark:text-slate-300">
          <span>তারিখ: {dateStr || 'আজ'}</span>
          <span className="font-display font-bold text-amber-800 dark:text-amber-400">আফিয়া সায়েন্স ল্যাব অথরিটি</span>
        </div>

        <div className="pt-2">
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 px-6 text-sm font-bold text-white shadow-md transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>সার্টিফিকেট প্রিন্ট বা সেভ করো</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function ExamHubView({ onOpenQuiz, onOpenSolvedExamples }: { onOpenQuiz: () => void; onOpenSolvedExamples: (topicId?: string | null) => void }) {
  const { xp, dailyStreak, studentName, awardQuizXp } = useProgress();
  const [examSubTab, setExamSubTab] = useState<'all' | 'results' | 'certificate'>('all');
  const [examResults, setExamResults] = useState<Record<string, any>>(() => readStoredExamResults());

  const [activeExam, setActiveExam] = useState<any | null>(null);
  const [currentQIndex, setCurrentQIndex] = useState<number>(0);
  const [userAnswers, setUserAnswers] = useState<Record<string, number>>({});
  const [examFinished, setExamFinished] = useState<boolean>(false);
  const [timeLeft, setTimeLeft] = useState<number>(0);

  useEffect(() => {
    writeStoredExamResults(examResults);
  }, [examResults]);

  useEffect(() => {
    if (!activeExam || examFinished) return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          handleSubmitExam();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeExam, examFinished]);

  const handleStartExam = (exam: any) => {
    setActiveExam(exam);
    setCurrentQIndex(0);
    setUserAnswers({});
    setExamFinished(false);
    setTimeLeft(exam.durationMinutes * 60);
  };

  const handleSelectOption = (questionId: string, optionIdx: number) => {
    setUserAnswers((prev) => ({ ...prev, [questionId]: optionIdx }));
  };

  const handleSubmitExam = () => {
    if (!activeExam) return;
    let score = 0;
    for (const q of activeExam.questions) {
      if (userAnswers[q.id] === q.correctIndex) {
        score += Math.round(activeExam.totalMarks / activeExam.questions.length);
      }
    }
    const percent = Math.round((score / activeExam.totalMarks) * 100);

    const record = {
      examId: activeExam.id,
      examTitle: activeExam.title,
      score,
      totalMarks: activeExam.totalMarks,
      percent,
      date: new Date().toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' }),
    };

    setExamResults((prev) => {
      const best = prev[activeExam.id]?.percent ?? 0;
      if (percent >= best) {
        return { ...prev, [activeExam.id]: record };
      }
      return prev;
    });

    awardQuizXp();
    setExamFinished(true);
  };

  const resultsList = Object.values(examResults);
  const maxScore = resultsList.length > 0 ? Math.max(...resultsList.map((r: any) => r.percent)) : 0;

  if (activeExam) {
    const questions = activeExam.questions;
    const q = questions[currentQIndex];
    const isLast = currentQIndex === questions.length - 1;
    const mins = Math.floor(timeLeft / 60);
    const secs = timeLeft % 60;
    const timerStr = `${toBengaliNumber(String(mins).padStart(2, '0'))}:${toBengaliNumber(
      String(secs).padStart(2, '0')
    )}`;

    if (examFinished) {
      let correctCount = 0;
      for (const ques of questions) {
        if (userAnswers[ques.id] === ques.correctIndex) correctCount++;
      }
      const finalPct = Math.round((correctCount / questions.length) * 100);
      const shield = getShieldBadge(finalPct);

      return (
        <section className="space-y-5">
          <div className="glass-card rounded-2xl p-6 text-center sm:rounded-3xl sm:p-8">
            <span className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border shadow-sm ${shield.color}`}>
              <Trophy className="h-8 w-8" aria-hidden="true" />
            </span>
            <h1 className="font-display mt-4 text-2xl font-bold text-slate-900 dark:text-white">
              এক্সাম সম্পন্ন হয়েছে!
            </h1>
            <p className="mt-1 text-sm font-semibold text-slate-700 dark:text-slate-200">
              {activeExam.title} · ব্যাজ: {shield.label}
            </p>

            <div className="mx-auto mt-5 grid max-w-md grid-cols-3 divide-x divide-slate-300/60 border-t border-slate-200/70 pt-4 dark:divide-white/15 dark:border-white/12">
              <div>
                <dt className="text-xs font-semibold text-slate-600 dark:text-slate-300">সঠিক উত্তর</dt>
                <dd className="mt-0.5 font-mono text-xl font-bold text-slate-900 dark:text-white">
                  {toBengaliNumber(correctCount)}/{toBengaliNumber(questions.length)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-slate-600 dark:text-slate-300">সঠিকতা</dt>
                <dd className="mt-0.5 font-mono text-xl font-bold text-slate-900 dark:text-white">
                  {toBengaliNumber(finalPct)}%
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-slate-600 dark:text-slate-300">অর্জিত XP</dt>
                <dd className="mt-0.5 font-mono text-xl font-bold text-emerald-600 dark:text-emerald-400">
                  +২০ XP
                </dd>
              </div>
            </div>

            <div className="mt-6 text-left space-y-3">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                উত্তর ও ব্যাখ্যা পর্যালোচনা:
              </h3>
              {questions.map((ques: any, idx: number) => {
                const userChoice = userAnswers[ques.id];
                const isCorrect = userChoice === ques.correctIndex;
                return (
                  <div key={ques.id} className="glass-subtle rounded-xl p-3.5 space-y-1.5">
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      {toBengaliNumber(idx + 1)}. {ques.question}
                    </p>
                    <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      আপনার উত্তর:{' '}
                      <span className={isCorrect ? 'text-emerald-600 font-bold' : 'text-rose-600 font-bold'}>
                        {userChoice !== undefined ? ques.options[userChoice] : 'উত্তর দেননি'}
                      </span>{' '}
                      {!isCorrect && `(সঠিক: ${ques.options[ques.correctIndex]})`}
                    </p>
                    <p className="text-[11.5px] text-slate-600 dark:text-slate-400">
                      ব্যাখ্যা: {ques.explanation}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => setActiveExam(null)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 px-6 text-sm font-bold text-white shadow-sm transition-opacity hover:opacity-95"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>এক্সাম হাবে ফিরুন</span>
              </button>
            </div>
          </div>
        </section>
      );
    }

    return (
      <section className="space-y-4">
        <div className="glass-card flex items-center justify-between rounded-2xl p-4 sm:rounded-3xl sm:p-5">
          <div>
            <h1 className="font-display text-base font-bold text-slate-900 dark:text-white sm:text-xl">
              {activeExam.title}
            </h1>
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              প্রশ্ন {toBengaliNumber(currentQIndex + 1)} / {toBengaliNumber(questions.length)}
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-rose-100/90 px-3.5 py-1.5 text-xs font-bold text-rose-900 dark:bg-rose-500/20 dark:text-rose-200">
            <Clock className="h-4 w-4" aria-hidden="true" />
            <span className="font-mono tabular-nums">{timerStr}</span>
          </div>
        </div>

        <div className="glass-card rounded-2xl p-5 sm:rounded-3xl sm:p-7 space-y-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white sm:text-lg">
            {toBengaliNumber(currentQIndex + 1)}. {q.question}
          </h2>

          <div className="space-y-2.5">
            {q.options.map((opt: string, optIdx: number) => {
              const selected = userAnswers[q.id] === optIdx;
              return (
                <button
                  key={optIdx}
                  type="button"
                  onClick={() => handleSelectOption(q.id, optIdx)}
                  className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border p-3.5 text-left text-sm font-semibold transition-all ${
                    selected
                      ? 'border-sky-600 bg-sky-500/15 text-sky-950 dark:border-sky-400 dark:bg-sky-500/25 dark:text-sky-100'
                      : 'border-slate-300/80 bg-white/75 text-slate-800 hover:border-sky-300 hover:bg-white dark:border-white/12 dark:bg-slate-900/60 dark:text-slate-100'
                  }`}
                >
                  <span>{opt}</span>
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                      selected ? 'border-sky-600 bg-sky-600 text-white dark:border-sky-400 dark:bg-sky-400' : 'border-slate-400'
                    }`}
                  >
                    {selected && <Check className="h-3 w-3" />}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-4">
            <button
              type="button"
              disabled={currentQIndex === 0}
              onClick={() => setCurrentQIndex((prev) => prev - 1)}
              className="glass-pill inline-flex min-h-[40px] items-center rounded-xl px-4 text-xs font-bold disabled:opacity-40"
            >
              পূর্ববর্তী
            </button>

            {isLast ? (
              <button
                type="button"
                onClick={handleSubmitExam}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-600 px-6 text-xs font-bold text-white shadow-sm transition-opacity hover:opacity-95"
              >
                <span>এক্সাম জমা দিন</span>
                <Check className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setCurrentQIndex((prev) => prev + 1)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sky-600 px-6 text-xs font-bold text-white shadow-sm transition-opacity hover:opacity-95"
              >
                <span>পরবর্তী</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-5">
      <section className="glass-card rounded-2xl p-4 sm:rounded-3xl sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-600 to-amber-500 text-white shadow-sm">
              <Trophy className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <h1 className="font-display text-lg font-bold text-slate-900 dark:text-white sm:text-2xl">
                এক্সাম ও মূল্যায়ন কেন্দ্র
              </h1>
              <p className="text-xs font-medium text-slate-700 dark:text-slate-200 sm:text-sm">
                টাইমড এক্সাম দিয়ে শিল্ড ব্যাজ অর্জন করুন এবং সার্টিফিকেট প্রিন্ট করুন
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-amber-900 dark:text-amber-200">
              <Trophy className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
              <span>সর্বোচ্চ: {toBengaliNumber(maxScore)}%</span>
            </span>
            <span className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-sky-900 dark:text-sky-100">
              <Sparkles className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              <span>{toBengaliNumber(resultsList.length)}টি সম্পন্ন</span>
            </span>
          </div>
        </div>

        <div className="mt-4 border-t border-slate-200/70 pt-3 dark:border-white/10">
          <div
            role="tablist"
            aria-label="এক্সাম হলের বিভাগ"
            className="glass-pill inline-flex w-full rounded-2xl p-1 sm:w-auto"
          >
            {[
              { id: 'all', label: 'সব এক্সাম' },
              { id: 'results', label: 'আমার রেজাল্ট' },
              { id: 'certificate', label: 'অর্জন ও সার্টিফিকেট' },
            ].map((tab) => {
              const active = examSubTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setExamSubTab(tab.id as any)}
                  className={`flex-1 rounded-xl px-4 py-2 text-xs font-bold transition-all sm:flex-initial sm:text-sm ${
                    active
                      ? 'bg-gradient-to-r from-rose-600 to-amber-600 text-white shadow-xs dark:from-rose-500 dark:to-amber-500'
                      : 'text-slate-700 hover:text-slate-950 dark:text-slate-200 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {examSubTab === 'all' && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {EXAMS_DATA.map((exam) => {
            const res = examResults[exam.id];
            const bestPct = res?.percent ?? 0;
            const shield = getShieldBadge(bestPct);

            return (
              <div
                key={exam.id}
                className="glass-card flex flex-col justify-between rounded-2xl p-4 sm:rounded-3xl sm:p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center rounded-lg bg-rose-100/90 px-2.5 py-0.5 text-[10.5px] font-bold text-rose-900 dark:bg-rose-500/25 dark:text-rose-200">
                      {exam.subjectLabel}
                    </span>
                    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${shield.color}`}>
                      <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{shield.label}</span>
                    </span>
                  </div>

                  <h3 className="font-display mt-2.5 text-base font-bold text-slate-900 dark:text-white sm:text-lg">
                    {exam.title}
                  </h3>
                  <p className="mt-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                    সময়: {toBengaliNumber(exam.durationMinutes)} মিনিট · পূর্ণমান: {toBengaliNumber(exam.totalMarks)} · প্রশ্ন: {toBengaliNumber(exam.questions.length)}টি
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-900/10 pt-3 dark:border-white/12">
                  <span className="font-mono text-xs font-bold text-slate-700 dark:text-slate-200">
                    {res ? `সর্বোচ্চ স্কোর: ${toBengaliNumber(res.percent)}%` : 'এখনো দেওয়া হয়নি'}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleStartExam(exam)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-rose-600 to-amber-600 px-4 text-xs font-bold text-white shadow-xs transition-opacity hover:opacity-95"
                  >
                    <span>{res ? 'পুনরায় এক্সাম দিন' : 'এক্সাম শুরু করুন'}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {examSubTab === 'results' && (
        <div className="space-y-3">
          {resultsList.length === 0 ? (
            <div className="glass-card rounded-2xl p-8 text-center sm:rounded-3xl">
              <Trophy className="mx-auto h-8 w-8 text-slate-400 dark:text-slate-500" aria-hidden="true" />
              <p className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
                এখনো কোনো এক্সাম সম্পন্ন করা হয়নি
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                ওপরের ট্যাব থেকে যেকোনো এক্সামে অংশগ্রহণ করে স্কোর ও শিল্ড ব্যাজ অর্জন করুন।
              </p>
            </div>
          ) : (
            resultsList.map((rec: any) => {
              const shield = getShieldBadge(rec.percent);
              return (
                <article key={rec.examId} className="glass-card rounded-2xl p-4 sm:rounded-3xl sm:p-5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold ${shield.color}`}>
                      <Shield className="h-3 w-3" aria-hidden="true" />
                      <span>{shield.label}</span>
                    </span>
                    <h3 className="font-display mt-1.5 text-base font-bold text-slate-900 dark:text-white">
                      {rec.examTitle}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      তারিখ: {rec.date}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                      {toBengaliNumber(rec.percent)}%
                    </p>
                    <p className="text-[11px] font-medium text-slate-700 dark:text-slate-200">
                      {toBengaliNumber(rec.score)} / {toBengaliNumber(rec.totalMarks)} নম্বর
                    </p>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {examSubTab === 'certificate' && (
        <div className="space-y-5">
          {resultsList.length === 0 ? (
            <div className="glass-card rounded-2xl p-8 text-center sm:rounded-3xl">
              <Award className="mx-auto h-8 w-8 text-amber-500" aria-hidden="true" />
              <p className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
                সনদপত্র অর্জনের জন্য অন্তত একটি এক্সাম সম্পন্ন করুন
              </p>
            </div>
          ) : (
            <CertificateCard
              studentName={studentName}
              scorePercent={maxScore}
              examTitle={(resultsList[0] as any)?.examTitle ?? 'বিজ্ঞান পারদর্শিতা'}
              dateStr={(resultsList[0] as any)?.date}
            />
          )}
        </div>
      )}
    </div>
  );
}

export function ProfileView({ onOpenAuthModal, onSelectSubject }: { onOpenAuthModal: () => void; onSelectSubject: (id: SubjectId) => void }) {
  const {
    completedTopics,
    bookmarkedTopics,
    xp,
    dailyStreak,
    quizzesCompleted,
    studentName,
    setStudentName,
    isCompleted,
    user,
  } = useProgress();

  const [nameInput, setNameInput] = useState<string>(studentName);
  const [savedToast, setSavedToast] = useState<boolean>(false);
  const [examResults, setExamResults] = useState<Record<string, any>>(() => readStoredExamResults());

  useEffect(() => {
    setNameInput(studentName);
  }, [studentName]);

  const totals = getTotalSyllabusCounts();
  const completedCount = completedTopics.length;
  const overallPercent =
    totals.topicCount > 0 ? Math.round((completedCount / totals.topicCount) * 100) : 0;

  const displayStudentName = studentName.trim() || 'বিজ্ঞান শিক্ষার্থী';
  const resultsList = Object.values(examResults);
  const maxScore = resultsList.length > 0 ? Math.max(...resultsList.map((r: any) => r.percent)) : 0;

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    setStudentName(nameInput.trim());
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 2200);
  };

  return (
    <div className="space-y-5">
      <section className="glass-card rounded-2xl p-4 sm:rounded-3xl sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <ProgressRing
              percent={overallPercent}
              size={84}
              strokeWidth={7}
              indicatorClassName="text-sky-600 dark:text-sky-400"
              textClassName="text-base font-bold text-slate-900 dark:text-white"
              ariaLabel="সামগ্রিক পাঠ্যসূচি অগ্রগতি"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold text-sky-700 dark:text-sky-300">শিক্ষার্থী প্রোফাইল</p>
              <h1 className="font-display truncate text-xl font-bold text-slate-900 dark:text-white sm:text-2xl">
                {displayStudentName}
              </h1>
              <p className="mt-0.5 text-xs font-medium text-slate-700 dark:text-slate-200">
                {toBengaliNumber(completedCount)}/{toBengaliNumber(totals.topicCount)}টি পাঠ সম্পন্ন
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenAuthModal}
            className="glass-pill inline-flex min-h-[42px] w-fit items-center gap-2 rounded-xl px-4 text-xs font-bold transition-colors hover:bg-white dark:hover:bg-slate-800"
          >
            {user ? (
              <>
                <UserCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <span>ক্লাউডে সংরক্ষিত</span>
              </>
            ) : (
              <>
                <Cloud className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                <span>ক্লাউড সিঙ্ক / লগইন</span>
              </>
            )}
          </button>
        </div>

        <form onSubmit={handleSaveName} className="mt-5 border-t border-slate-200/70 pt-4 dark:border-white/10">
          <label
            htmlFor="student-profile-name"
            className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            <span>সার্টিফিকেট ও প্রোফাইলের জন্য আপনার নাম</span>
          </label>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <input
              id="student-profile-name"
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              maxLength={60}
              placeholder="আপনার নাম লিখুন (যেমন: আফিয়া আনজুম)"
              className="h-11 flex-1 rounded-xl border border-slate-300/80 bg-white/85 px-3.5 text-sm font-semibold text-slate-900 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/25 dark:border-white/15 dark:bg-slate-800/80 dark:text-white dark:placeholder:text-slate-400"
            />
            <button
              type="submit"
              className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 px-5 text-sm font-bold text-white shadow-xs transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
            >
              {savedToast ? (
                <>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>সংরক্ষিত হয়েছে</span>
                </>
              ) : (
                <span>নাম সংরক্ষণ</span>
              )}
            </button>
          </div>
        </form>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="glass-card rounded-2xl p-3.5">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-amber-300">
            <Flame className="h-4 w-4 text-amber-500" aria-hidden="true" />
            <span>দৈনিক স্ট্রিক</span>
          </div>
          <p className="mt-1.5 font-sans text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {toBengaliNumber(dailyStreak)} দিন
          </p>
        </div>

        <div className="glass-card rounded-2xl p-3.5">
          <div className="flex items-center gap-2 text-xs font-bold text-sky-800 dark:text-sky-300">
            <Sparkles className="h-4 w-4 text-sky-500" aria-hidden="true" />
            <span>মোট XP</span>
          </div>
          <p className="mt-1.5 font-sans text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {toBengaliNumber(xp)} XP
          </p>
        </div>

        <div className="glass-card rounded-2xl p-3.5">
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-hidden="true" />
            <span>সম্পন্ন পাঠ</span>
          </div>
          <p className="mt-1.5 font-sans text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {toBengaliNumber(completedCount)}টি
          </p>
        </div>

        <div className="glass-card rounded-2xl p-3.5">
          <div className="flex items-center gap-2 text-xs font-bold text-violet-800 dark:text-violet-300">
            <Award className="h-4 w-4 text-violet-500" aria-hidden="true" />
            <span>এক্সাম ও ব্যাজ</span>
          </div>
          <p className="mt-1.5 font-sans text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {toBengaliNumber(resultsList.length)}টি
          </p>
        </div>
      </section>

      <section className="glass-card rounded-2xl p-4 sm:rounded-3xl sm:p-5">
        <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
          বিষয়ভিত্তিক অগ্রগতি
        </h2>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {SUBJECTS.map((subject) => {
            const paper = getPaperById(subject.id);
            const counts = getPaperCounts(subject.id);
            const done = paper
              ? paper.chapters.reduce(
                  (sum, ch) => sum + ch.topics.filter((t) => isCompleted(t.id)).length,
                  0
                )
              : 0;
            const total = counts?.topicCount ?? 0;
            const pct = total > 0 ? Math.round((done / total) * 100) : 0;

            return (
              <button
                key={subject.id}
                type="button"
                onClick={() => onSelectSubject(subject.id)}
                className="glass-subtle flex flex-col items-center rounded-2xl p-3 text-center transition-colors hover:border-sky-400/75"
              >
                <ProgressRing
                  percent={pct}
                  size={54}
                  strokeWidth={5}
                  textClassName="text-xs font-bold text-slate-900 dark:text-white"
                />
                <p className="mt-2 text-xs font-bold text-slate-900 dark:text-white">
                  {subject.shortTitle}
                </p>
                <p className="text-[11px] font-medium text-slate-700 dark:text-slate-300">
                  {toBengaliNumber(done)}/{toBengaliNumber(total)} পাঠ
                </p>
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
          আপনার অর্জিত সার্টিফিকেট ও সম্মাননা
        </h2>
        {resultsList.length === 0 ? (
          <div className="glass-card rounded-2xl p-6 text-center sm:rounded-3xl">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              এক্সাম হলের যেকোনো টেস্ট সম্পন্ন করলেই আপনার সার্টিফিকেট এখানে চলে আসবে।
            </p>
          </div>
        ) : (
          <CertificateCard
            studentName={studentName}
            scorePercent={maxScore}
            examTitle={(resultsList[0] as any)?.examTitle ?? 'বিজ্ঞান পারদর্শিতা'}
            dateStr={(resultsList[0] as any)?.date}
          />
        )}
      </section>
    </div>
  );
}

export function LabsHubView({
  onSelectSubject,
  onSelectTopic,
  onOpenFormulaSheet,
  onOpenChemistryRef,
}: {
  onSelectSubject: (id: SubjectId) => void;
  onSelectTopic: (id: string) => void;
  onOpenFormulaSheet: () => void;
  onOpenChemistryRef: (tab: ChemistryRefTab) => void;
}) {
  const { isCompleted } = useProgress();
  const [paperFilter, setPaperFilter] = useState<'all' | SubjectId>('all');
  const totals = getTotalSyllabusCounts();

  const liveTopics = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      paperId: SubjectId;
      paperTitle: string;
      chapterTitle: string;
    }> = [];
    for (const paper of syllabusData) {
      for (const ch of paper.chapters) {
        for (const topic of ch.topics) {
          if (topic.hasLiveLab) {
            items.push({
              id: topic.id,
              title: topic.title,
              paperId: paper.id as SubjectId,
              paperTitle: paper.title,
              chapterTitle: ch.title,
            });
          }
        }
      }
    }
    return items;
  }, []);

  const visibleLabs = useMemo(
    () =>
      paperFilter === 'all'
        ? liveTopics
        : liveTopics.filter((item) => item.paperId === paperFilter),
    [liveTopics, paperFilter]
  );

  return (
    <div className="space-y-5">
      <section className="glass-card rounded-2xl p-4 sm:rounded-3xl sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-600 to-teal-500 text-white shadow-sm">
              <FlaskConical className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="font-display text-lg font-bold text-slate-900 dark:text-white sm:text-2xl">
                ইন্টার‍্যাক্টিভ লাইভ ল্যাব হাব
              </h1>
              <p className="text-xs font-medium text-slate-700 dark:text-slate-200 sm:text-sm">
                {toBengaliNumber(totals.liveLabCount)}টি সরাসরি ক্যানভাস সিমুলেশন ও অধ্যায়সমূহ
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onOpenFormulaSheet}
              className="glass-pill inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-colors hover:bg-white dark:hover:bg-slate-800"
            >
              <span>সূত্র ভান্ডার</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenChemistryRef('elements')}
              className="glass-pill inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-colors hover:bg-white dark:hover:bg-slate-800"
            >
              <span>১১৮টি মৌল</span>
            </button>
          </div>
        </div>
      </section>

      <section aria-label="বিষয়সমূহ">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {SUBJECTS.map((subject) => {
            const paper = getPaperById(subject.id);
            const counts = getPaperCounts(subject.id);
            const done = paper
              ? paper.chapters.reduce(
                  (sum, ch) => sum + ch.topics.filter((t) => isCompleted(t.id)).length,
                  0
                )
              : 0;
            const total = counts?.topicCount ?? 0;
            const pct = total > 0 ? Math.round((done / total) * 100) : 0;

            return (
              <button
                key={subject.id}
                type="button"
                aria-label={`${subject.title} — ${toBengaliNumber(counts?.chapterCount ?? 0)} অধ্যায়, ${toBengaliNumber(pct)}% সম্পন্ন`}
                onClick={() => onSelectSubject(subject.id)}
                className="group relative aspect-[3/4] w-full overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-0 text-left shadow-[0_8px_24px_rgba(15,23,42,0.09)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_32px_rgba(15,23,42,0.15)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 active:scale-[0.98] dark:border-white/20 dark:shadow-[0_10px_28px_rgba(0,0,0,0.45)]"
              >
                <img
                  src={subject.thumbnail}
                  alt={subject.title}
                  className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
                  loading="lazy"
                  decoding="async"
                />
                <div className="absolute inset-x-0 bottom-0 border-t border-slate-900/10 bg-white/88 px-2.5 py-1.5 backdrop-blur-md dark:border-white/15 dark:bg-slate-950/82">
                  <div className="flex items-center justify-between gap-1 text-[10.5px] font-bold tabular-nums text-slate-800 dark:text-slate-100">
                    <span className="truncate">
                      {toBengaliNumber(counts?.chapterCount ?? 0)} অধ্যায় ·{' '}
                      {toBengaliNumber(done)}/{toBengaliNumber(total)}
                    </span>
                    <span className={`shrink-0 font-mono ${subject.accentText}`}>
                      {toBengaliNumber(pct)}%
                    </span>
                  </div>
                  <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-900/12 dark:bg-white/20">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${subject.accentBar}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="glass-card rounded-2xl p-4 sm:rounded-3xl sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            সকল লাইভ সিমুলেশন ({toBengaliNumber(visibleLabs.length)})
          </h2>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setPaperFilter('all')}
              className={`rounded-full px-3 py-1 text-xs font-bold transition-colors ${
                paperFilter === 'all'
                  ? 'bg-sky-600 text-white dark:bg-sky-500'
                  : 'glass-pill hover:bg-white dark:hover:bg-slate-800'
              }`}
            >
              সবগুলো
            </button>
            {SUBJECTS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setPaperFilter(s.id)}
                className={`rounded-full px-3 py-1 text-xs font-bold transition-colors ${
                  paperFilter === s.id
                    ? 'bg-sky-600 text-white dark:bg-sky-500'
                    : 'glass-pill hover:bg-white dark:hover:bg-slate-800'
                }`}
              >
                {s.shortTitle}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleLabs.map((item) => {
            const done = isCompleted(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTopic(item.id)}
                className="group glass-subtle flex items-center justify-between gap-2.5 rounded-xl p-3 text-left transition-all hover:border-sky-400/75 hover:bg-white/90 dark:hover:border-sky-400/45 dark:hover:bg-slate-900/85"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    {done && (
                      <CheckCircle2
                        className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                        aria-label="সম্পন্ন"
                      />
                    )}
                    <span className="truncate text-sm font-bold text-slate-900 dark:text-white">
                      {item.title}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] font-medium text-slate-700 dark:text-slate-300">
                    {item.paperTitle} › {item.chapterTitle}
                  </p>
                </div>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-sky-700 transition-transform group-hover:translate-x-0.5 dark:text-sky-300"
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
