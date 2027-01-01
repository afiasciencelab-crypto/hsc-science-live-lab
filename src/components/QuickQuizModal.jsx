import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  FlaskConical,
  HelpCircle,
  RotateCcw,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { useProgress } from '../context/ProgressContext';
import { toBengaliNumber } from '../data/subjects';
import { FormulaRenderer } from './FormulaRenderer';

const OPTION_LABELS = ['ক', 'খ', 'গ', 'ঘ'];

export const QUIZ_QUESTIONS = [
  // ── Physics (15) ────────────────────────────────────────────────────────
  {
    id: 'q1',
    subject: 'physics',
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
    subject: 'physics',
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
    subject: 'physics',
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
    subject: 'physics',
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
    subject: 'physics',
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
    subject: 'physics',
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
    subject: 'physics',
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
    id: 'q16',
    subject: 'physics',
    topicId: 'vector-resolution-lawn-roller',
    paperLabel: 'পদার্থবিজ্ঞান ১ম · ভেক্টর',
    question: 'একটি লন রোলারকে ঠেলার চেয়ে টেনে নেওয়া সহজ কেন?',
    options: [
      'টানলে আপাত ওজন (W − F sinθ) কমে যায়',
      'ঠেললে ঘর্ষণ বল শূন্য হয়ে যায়',
      'টানলে আনুভূমিক বল থাকে না',
      'রোলারের প্রকৃত ভর কমে যায়',
    ],
    correctIndex: 0,
    formulaHtml: "W' = W ∓ F sin θ",
    explanation: 'টানার সময় প্রযুক্ত বলের উল্লম্ব উপাংশ (F sinθ) উপরের দিকে কাজ করে আপাত ওজন কমায়; কিন্তু ঠেলার সময় তা নিচের দিকে কাজ করে ওজন ও ঘর্ষণ উভয়ই বাড়ায়।',
  },
  {
    id: 'q17',
    subject: 'physics',
    topicId: 'rain-umbrella-relative-velocity',
    paperLabel: 'পদার্থবিজ্ঞান ১ম · ভেক্টর',
    question: 'বৃষ্টি খাড়া নিচে 8 m/s বেগে পড়ছে। একজন ব্যক্তি আনুভূমিকভাবে 8 m/s বেগে দৌড়ালে উল্লম্বের সাথে কত কোণে ছাতা ধরতে হবে?',
    options: ['৩০°', '৪৫°', '৬০°', '৯০°'],
    correctIndex: 1,
    formulaHtml: 'tan θ = v<sub>m</sub> / v<sub>r</sub>',
    explanation: 'tan θ = vₘ / vᵣ = 8 / 8 = 1 ⇒ θ = 45°। ব্যক্তি যেদিকে দৌড়াচ্ছে সেদিকেই উল্লম্বের সাথে ৪৫° কোণে ছাতা হেলিয়ে ধরতে হবে।',
  },
  {
    id: 'q18',
    subject: 'physics',
    topicId: 'vector-cross-product-3d',
    paperLabel: 'পদার্থবিজ্ঞান ১ম · ভেক্টর',
    question: 'A এবং B দুটি অশূন্য ভেক্টরের জন্য A × B এবং B × A এর সম্পর্ক কোনটি সঠিক?',
    options: [
      'A × B = B × A',
      'A × B = −(B × A)',
      'A × B সবসময় শূন্য',
      'দুটোর মান ভিন্ন হয়',
    ],
    correctIndex: 1,
    formulaHtml: 'B × A = −(A × B)',
    explanation: 'ডানহাতি স্ক্রু নিয়ম অনুযায়ী ক্রম বদলালে লব্ধি ভেক্টরের মান সমান থাকে কিন্তু দিক ঠিক বিপরীত (১৮০°) হয়ে যায়।',
  },
  {
    id: 'q19',
    subject: 'physics',
    topicId: 'vernier-calipers-measurement',
    paperLabel: 'পদার্থবিজ্ঞান ১ম · ভৌত জগৎ ও পরিমাপ',
    question: 'একটি স্ক্রু গজের পিচ 1 mm এবং বৃত্তাকার স্কেলের মোট ভাগসংখ্যা 100 হলে লঘিষ্ঠ গণন (LC) কত?',
    options: ['0.1 mm', '0.01 mm', '0.001 mm', '0.5 mm'],
    correctIndex: 1,
    formulaHtml: 'LC = পিচ / মোট ভাগসংখ্যা',
    explanation: 'LC = 1 mm / 100 = 0.01 mm। লঘিষ্ঠ গণন যত কম হয়, যন্ত্রটি তত বেশি সূক্ষ্মভাবে বেধ বা ব্যাস পরিমাপ করতে পারে।',
  },
  {
    id: 'q20',
    subject: 'physics',
    topicId: 'banking-of-roads',
    paperLabel: 'পদার্থবিজ্ঞান ১ম · নিউটোনিয়ান বলবিদ্যা',
    question: 'ঘর্ষণ উপেক্ষা করে r ব্যাসার্ধের বাঁকা রাস্তায় v বেগে নিরাপদ গাড়ি চালানোর ব্যাংকিং কোণ θ-এর সূত্র কোনটি?',
    options: ['tan θ = v² / (rg)', 'tan θ = rg / v²', 'sin θ = v / g', 'cos θ = rg / v'],
    correctIndex: 0,
    formulaHtml: 'tan θ = v<sup>2</sup> / (rg)',
    explanation: 'ব্যাংকিং তলের অভিলম্ব প্রতিক্রিয়ার আনুভূমিক উপাংশ প্রয়োজনীয় কেন্দ্রমুখী বল (mv²/r) সরবরাহ করে, ফলে tan θ = v²/(rg) পাওয়া যায়।',
  },
  {
    id: 'q21',
    subject: 'physics',
    topicId: 'prism-minimum-deviation',
    paperLabel: 'পদার্থবিজ্ঞান ২য় · জ্যামিতিক আলোকবিজ্ঞান',
    question: 'একটি উত্তল লেন্সের ফোকাস দূরত্ব f = 20 cm। বস্তু 40 cm দূরে (2f) রাখলে প্রতিবিম্ব কোথায় গঠিত হবে?',
    options: ['20 cm দূরে', '40 cm দূরে (সমান আকারের)', 'অসীমে', 'লেন্সের ঠিক পেছনে 10 cm দূরে'],
    correctIndex: 1,
    formulaHtml: '1/v + 1/u = 1/f',
    explanation: '1/v = 1/20 − 1/40 = 1/40 ⇒ v = 40 cm। উত্তল লেন্সে 2f দূরত্বে বস্তু রাখলে অপর পাশে 2f দূরত্বে বাস্তব, উল্টো ও সমান আকারের প্রতিবিম্ব তৈরি হয়।',
  },
  {
    id: 'q22',
    subject: 'physics',
    topicId: 'radioactive-decay-law',
    paperLabel: 'পদার্থবিজ্ঞান ২য় · পরমাণুর মডেল ও নিউক্লিয়ার',
    question: 'কোনো তেজস্ক্রিয় মৌলের অর্ধায়ু (T₁/₂) ১০ দিন হলে ৩০ দিন পর মৌলটির কত অংশ অক্ষত থাকবে?',
    options: ['১/২ অংশ', '১/৪ অংশ', '১/৮ অংশ', '১/১৬ অংশ'],
    correctIndex: 2,
    formulaHtml: 'N = N<sub>0</sub> / 2<sup>n</sup>',
    explanation: '৩০ দিনে মোট অর্ধায়ু সংখ্যা n = 30 / 10 = 3। তাই অক্ষত অংশ N/N₀ = 1 / 2³ = ১/৮ অংশ।',
  },
  {
    id: 'q23',
    subject: 'physics',
    topicId: 'kinetic-and-potential-energy',
    paperLabel: 'পদার্থবিজ্ঞান ১ম · কাজ, শক্তি ও ক্ষমতা',
    question: 'কোনো বস্তুর বেগ দ্বিগুণ করা হলে তার গতিশক্তি (E_k) কত গুণ বৃদ্ধি পাবে?',
    options: ['২ গুণ', '৩ গুণ', '৪ গুণ', 'অর্ধেক'],
    correctIndex: 2,
    formulaHtml: 'E<sub>k</sub> = ½mv<sup>2</sup>',
    explanation: 'গতিশক্তি বেগের বর্গের সমানুপাতিক (E_k ∝ v²)। তাই বেগ ২ গুণ করলে গতিশক্তি ২² = ৪ গুণ হয়।',
  },

  // ── Chemistry (15) ──────────────────────────────────────────────────────
  {
    id: 'q8',
    subject: 'chemistry',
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
    subject: 'chemistry',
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
    subject: 'chemistry',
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
    subject: 'chemistry',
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
    subject: 'chemistry',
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
    subject: 'chemistry',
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
    subject: 'chemistry',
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
    subject: 'chemistry',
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
  {
    id: 'q24',
    subject: 'chemistry',
    topicId: 'bohr-model',
    paperLabel: 'রসায়ন ১ম · গুণগত রসায়ন',
    question: 'শিখা পরীক্ষায় (Flame Test) পটাশিয়াম আয়ন (K⁺) খালি চোখে ও কোবাল্ট গ্লাসের মধ্য দিয়ে কোন রঙ দেখায়?',
    options: ['সোনালি হলুদ', 'হালকা বেগুনি / গোলাপি', 'ইটের মতো লাল', 'নীলাভ সবুজ'],
    correctIndex: 1,
    formulaHtml: 'ΔE = hν = hc / λ',
    explanation: 'পটাশিয়ামের উত্তেজিত ইলেকট্রন নিচে নামার সময় হালকা বেগুনি (Lilac) আলো বিকিরণ করে, যা নীল কোবাল্ট গ্লাসে গোলাপি-বেগুনি দেখায়।',
  },
  {
    id: 'q25',
    subject: 'chemistry',
    topicId: 'alkane-combustion-reaction',
    paperLabel: 'রসায়ন ২য় · জৈব রসায়ন',
    question: 'টলেন বিকারকের (AgNO₃ + NH₄OH) সাথে বিক্রিয়ায় অ্যালডিহাইড কোন বৈশিষ্ট্যপূর্ণ অধঃক্ষেপ দেয়?',
    options: ['লাল অধঃক্ষেপ', 'রুপালি দর্পণ (Silver Mirror)', 'নীল দ্রবণ', 'সাদা ধোঁয়া'],
    correctIndex: 1,
    formulaHtml: 'R-CHO + 2[Ag(NH<sub>3</sub>)<sub>2</sub>]<sup>+</sup> → 2Ag↓ (দর্পণ)',
    explanation: 'অ্যালডিহাইড একটি বিজারক হওয়ায় এটি টলেন বিকারকের Ag⁺ আয়নকে ধাতব রুপায় (Ag) বিজারিত করে টেস্টটিউবের গায়ে চকচকে রুপালি দর্পণ তৈরি করে।',
  },
  {
    id: 'q26',
    subject: 'chemistry',
    topicId: 'contact-process-sulfuric',
    paperLabel: 'রসায়ন ২য় · অর্থনৈতিক রসায়ন',
    question: 'স্পর্শ পদ্ধতিতে (Contact Process) SO₃ গ্যাসকে সরাসরি পানিতে শোষিত না করে গাঢ় H₂SO₄-এ শোষণ করে কী তৈরি করা হয়?',
    options: ['ওলিয়াম (H₂S₂O₇)', 'সালফিউরাস এসিড (H₂SO₃)', 'হাইড্রোজেন সালফাইড', 'পারঅক্সাইড'],
    correctIndex: 0,
    formulaHtml: 'SO<sub>3</sub> + H<sub>2</sub>SO<sub>4</sub> → H<sub>2</sub>S<sub>2</sub>O<sub>7</sub> (ওলিয়াম)',
    explanation: 'SO₃ পানিতে তীব্র তাপোৎপাদী বিক্রিয়া করে ঘন অ্যাসিড কুয়াশা সৃষ্টি করে। তাই নিরাপদ শোষণের জন্য গাঢ় H₂SO₄-এ শোষণ করে ওলিয়াম (H₂S₂O₇) তৈরি করা হয়।',
  },
  {
    id: 'q27',
    subject: 'chemistry',
    topicId: 'standard-solution-preparation',
    paperLabel: 'রসায়ন ১ম · ল্যাবরেটরির নিরাপদ ব্যবহার',
    question: '250 mL 0.1 M Na₂CO₃ (M = 106) প্রমাণ দ্রবণ তৈরি করতে কত গ্রাম কঠিন Na₂CO₃ লাগবে?',
    options: ['2.65 g', '10.6 g', '5.3 g', '1.06 g'],
    correctIndex: 0,
    formulaHtml: 'W = (S × V × M) / 1000',
    explanation: 'W = (0.1 × 250 × 106) / 1000 = 2.65 g। প্রমাণ দ্রবণ তৈরিতে সঠিক মোলারিটির জন্য ভলিউমেট্রিক ফ্লাস্ক ব্যবহার করা হয়।',
  },
  {
    id: 'q28',
    subject: 'chemistry',
    topicId: 'solubility-product-ksp',
    paperLabel: 'রসায়ন ১ম · গুণগত রসায়ন',
    question: 'AB₂ ধরনের একটি স্বল্পদ্রাব্য লবণের মোলার দ্রাব্যতা S হলে এর দ্রাব্যতা গুণফল (K_sp) কত হবে?',
    options: ['S²', '2S²', '4S³', '27S⁴'],
    correctIndex: 2,
    formulaHtml: 'K<sub>sp</sub> = S × (2S)<sup>2</sup> = 4S<sup>3</sup>',
    explanation: 'AB₂ বিয়োজিত হয়ে 1 মোল A²⁺ (S) ও 2 মোল B⁻ (2S) তৈরি করে; ফলে K_sp = [A²⁺][B⁻]² = S(2S)² = 4S³।',
  },
  {
    id: 'q29',
    subject: 'chemistry',
    topicId: 'faradays-electrolysis-law',
    paperLabel: 'রসায়ন ২য় · তড়িৎ রসায়ন',
    question: 'ফ্যারাডের প্রথম সূত্র অনুযায়ী ১ মোল Cu²⁺ আয়নকে ধাতব কপারে (Cu) জমা করতে কত ফ্যারাডে বিদ্যুৎ লাগবে?',
    options: ['০.৫ F', '১ F', '২ F', '৪ F'],
    correctIndex: 2,
    formulaHtml: 'Cu<sup>2+</sup> + 2e<sup>−</sup> → Cu',
    explanation: 'প্রতিটি Cu²⁺ আয়নকে বিজারিত করতে ২টি ইলেকট্রন লাগে; তাই ১ মোল কপার জমা করতে ২ মোল ইলেকট্রন অর্থাৎ ২ ফ্যারাডে (2 × 96485 C) চার্জ প্রয়োজন।',
  },
  {
    id: 'q30',
    subject: 'chemistry',
    topicId: 'urea-synthesis-reaction',
    paperLabel: 'রসায়ন ২য় · অর্থনৈতিক রসায়ন',
    question: 'শিল্পক্ষেত্রে ইউরিয়া সার [CO(NH₂)₂] তৈরির প্রধান দুটি কাঁচামাল কী কী?',
    options: ['N₂ ও O₂', 'অ্যামোনিয়া (NH₃) ও CO₂', 'H₂SO₄ ও NaOH', 'মিথেন ও ক্লোরিন'],
    correctIndex: 1,
    formulaHtml: '2NH<sub>3</sub> + CO<sub>2</sub> → CO(NH<sub>2</sub>)<sub>2</sub> + H<sub>2</sub>O',
    explanation: 'উচ্চ চাপ ও তাপমাত্রায় NH₃ এবং CO₂ বিক্রিয়া করে প্রথমে অ্যামোনিয়াম কার্বামেট এবং পরে পানিশোষণ হারিয়ে ইউরিয়া সার তৈরি করে।',
  },
];

export const QUIZ_QUESTION_COUNT = QUIZ_QUESTIONS.length;

function getScoreFeedback(score, total) {
  const pct = Math.round((score / total) * 100);
  if (pct >= 87) {
    return {
      title: 'অসাধারণ প্রস্তুতি!',
      subtitle: 'অনুশীলন কুইজের মৌলিক ধারণাগুলো আপনার দারুণভাবে আয়ত্তে আছে।',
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
  const { awardQuizXp } = useProgress();
  const [subjectFilter, setSubjectFilter] = useState('all'); // 'all' | 'physics' | 'chemistry'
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
  }, [currentIndex, isFinished, subjectFilter]);

  const physicsCount = useMemo(
    () => QUIZ_QUESTIONS.filter((q) => q.subject === 'physics').length,
    []
  );
  const chemistryCount = useMemo(
    () => QUIZ_QUESTIONS.filter((q) => q.subject === 'chemistry').length,
    []
  );
  const filteredQuestions = useMemo(
    () =>
      subjectFilter === 'all'
        ? QUIZ_QUESTIONS
        : QUIZ_QUESTIONS.filter((q) => q.subject === subjectFilter),
    [subjectFilter]
  );

  const totalQuestions = filteredQuestions.length;
  const currentQuestion = filteredQuestions[currentIndex] ?? filteredQuestions[0];
  const score = useMemo(
    () => answers.filter((entry) => entry.isCorrect).length,
    [answers]
  );

  if (!isOpen) return null;

  const hasAnswered = selectedOption !== null;
  const isLastQuestion = currentIndex === totalQuestions - 1;
  const progressPct = Math.round(((currentIndex + (hasAnswered ? 1 : 0)) / Math.max(1, totalQuestions)) * 100);
  const accuracyPct = Math.round((score / Math.max(1, totalQuestions)) * 100);
  const feedback = getScoreFeedback(score, totalQuestions);

  const handleFilterChange = (nextFilter) => {
    if (nextFilter === subjectFilter) return;
    setSubjectFilter(nextFilter);
    setCurrentIndex(0);
    setSelectedOption(null);
    setAnswers([]);
    setIsFinished(false);
  };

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
      if (!isFinished) {
        awardQuizXp();
      }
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
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-quiz-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="glass-modal flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl sm:max-h-[90vh] sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200/70 bg-white/45 px-3.5 py-3.5 dark:border-white/12 dark:bg-slate-900/40 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-emerald-600 text-white dark:from-teal-500 dark:to-emerald-500">
              <HelpCircle className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="quick-quiz-title"
                className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white"
              >
                কুইজ চ্যালেঞ্জ
              </h2>
              <p className="text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-200">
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
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-slate-700 transition-colors hover:bg-slate-200/60 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Subject filter tabs (wrapped so none hide off-screen) */}
        <div className="flex flex-wrap gap-1.5 border-b border-slate-200/70 bg-white/35 px-3.5 py-2.5 dark:border-white/12 dark:bg-slate-950/30 sm:px-6">
          {[
            { id: 'all', label: `সবগুলো (${toBengaliNumber(QUIZ_QUESTIONS.length)})` },
            { id: 'physics', label: `পদার্থবিজ্ঞান (${toBengaliNumber(physicsCount)})` },
            { id: 'chemistry', label: `রসায়ন (${toBengaliNumber(chemistryCount)})` },
          ].map((tab) => {
            const active = subjectFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleFilterChange(tab.id)}
                className={`min-h-[36px] rounded-xl px-3 text-xs font-bold whitespace-nowrap transition-all ${
                  active
                    ? 'border border-teal-600 bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-xs dark:border-teal-400 dark:from-teal-500 dark:to-emerald-500'
                    : 'glass-pill hover:bg-white dark:hover:bg-slate-800'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Progress Bar */}
        {!isFinished && (
          <div className="h-1.5 w-full bg-slate-900/10 dark:bg-white/12">
            <div
              className="h-full bg-gradient-to-r from-teal-600 to-emerald-500 transition-all duration-300 dark:from-teal-400 dark:to-emerald-400"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        )}

        {/* Body */}
        <div ref={bodyScrollRef} className="glass-scroll min-h-0 flex-1 overflow-y-auto px-3.5 py-4 sm:px-6 sm:py-5">
          {isFinished ? (
            <div className="space-y-5">
              <div className="glass-subtle rounded-2xl p-4 text-center sm:p-6">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-100/90 text-teal-700 dark:bg-teal-500/20 dark:text-teal-300">
                  <Award className="h-7 w-7" aria-hidden="true" />
                </span>
                <p className={`mt-4 font-display text-xl font-bold sm:text-2xl ${feedback.tone}`}>
                  {feedback.title}
                </p>
                <p className="mx-auto mt-1.5 max-w-md text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200">
                  {feedback.subtitle}
                </p>
                <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-amber-300/80 bg-amber-100/90 px-3 py-1 text-xs font-bold text-amber-900 dark:border-amber-400/30 dark:bg-amber-500/20 dark:text-amber-200">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>+২০ XP অর্জিত</span>
                </div>

                <dl className="mx-auto mt-5 grid max-w-md grid-cols-3 divide-x divide-slate-300/60 border-t border-slate-200/70 pt-4 dark:divide-white/15 dark:border-white/12">
                  <div className="pr-2">
                    <dt className="text-xs font-semibold text-slate-700 dark:text-slate-200">মোট স্কোর</dt>
                    <dd className="mt-0.5 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                      {toBengaliNumber(score)}/{toBengaliNumber(totalQuestions)}
                    </dd>
                  </div>
                  <div className="px-2">
                    <dt className="text-xs font-semibold text-slate-700 dark:text-slate-200">সঠিকতা</dt>
                    <dd className="mt-0.5 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                      {toBengaliNumber(accuracyPct)}%
                    </dd>
                  </div>
                  <div className="pl-2">
                    <dt className="text-xs font-semibold text-slate-700 dark:text-slate-200">ভুল উত্তর</dt>
                    <dd className="mt-0.5 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                      {toBengaliNumber(totalQuestions - score)}টি
                    </dd>
                  </div>
                </dl>

                <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleRestart}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 px-5 text-sm font-bold text-white shadow-xs transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    <span>আবার খেলুন</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="glass-pill inline-flex min-h-[44px] items-center justify-center rounded-xl px-5 text-sm font-bold transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:hover:bg-slate-800"
                  >
                    মূল পাতায় ফিরুন
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  সকল প্রশ্নের সংক্ষিপ্ত পর্যালোচনা
                </h3>
                <ul className="glass-subtle divide-y divide-slate-200/70 rounded-2xl dark:divide-white/10">
                  {filteredQuestions.map((q, idx) => {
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
                            <p className="mt-0.5 text-[11.5px] font-medium text-slate-700 dark:text-slate-200">
                              সঠিক উত্তর: <span className="font-bold text-slate-900 dark:text-white">{q.options[q.correctIndex]}</span>
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleOpenLab(q.topicId)}
                          className="glass-pill inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg px-2.5 text-[11.5px] font-semibold text-sky-700 hover:bg-white dark:text-sky-300 dark:hover:bg-slate-800"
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
            <div className="space-y-4 sm:space-y-5">
              <div>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {currentQuestion.paperLabel}
                </p>
                <h3 className="font-display mt-1.5 text-lg font-bold leading-snug text-slate-900 dark:text-white sm:text-xl">
                  {currentQuestion.question}
                </h3>
              </div>

              <div className="space-y-2.5">
                {currentQuestion.options.map((option, idx) => {
                  const isPicked = selectedOption === idx;
                  const isRight = idx === currentQuestion.correctIndex;

                  let styleClasses =
                    'border-white/75 bg-white/75 text-slate-900 hover:border-sky-400 hover:bg-white dark:border-white/15 dark:bg-slate-800/65 dark:text-slate-100 dark:hover:border-sky-400/70 dark:hover:bg-slate-800';

                  if (hasAnswered) {
                    if (isRight) {
                      styleClasses =
                        'border-emerald-500 bg-emerald-50/90 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-950/60 dark:text-emerald-100';
                    } else if (isPicked && !isRight) {
                      styleClasses =
                        'border-rose-500 bg-rose-50/90 text-rose-950 dark:border-rose-400 dark:bg-rose-950/60 dark:text-rose-100';
                    } else {
                      styleClasses =
                        'border-white/50 bg-white/40 text-slate-600 dark:border-white/10 dark:bg-slate-900/40 dark:text-slate-300';
                    }
                  }

                  return (
                    <button
                      key={`${currentQuestion.id}-opt-${idx}`}
                      type="button"
                      disabled={hasAnswered}
                      onClick={() => handleSelectOption(idx)}
                      className={`flex min-h-[50px] w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left text-[14.5px] font-semibold backdrop-blur-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 disabled:cursor-default ${styleClasses}`}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-900/8 font-mono text-xs font-bold text-slate-800 dark:bg-white/15 dark:text-white">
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
                <div className="glass-subtle space-y-3 rounded-2xl p-3.5 sm:p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p
                      className={`inline-flex items-center gap-1.5 text-sm font-bold ${
                        selectedOption === currentQuestion.correctIndex
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-rose-700 dark:text-rose-300'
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
                      className="glass-pill inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold text-sky-800 transition-colors hover:bg-white dark:text-sky-200 dark:hover:bg-slate-800"
                    >
                      <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="whitespace-nowrap">লাইভ ল্যাবে দেখুন</span>
                    </button>
                  </div>

                  <div className="glass-card w-full max-w-full rounded-xl px-2.5 py-2.5 text-center">
                    <FormulaRenderer
                      html={currentQuestion.formulaHtml}
                      inline
                      display
                      className="justify-center text-[13px] font-semibold text-slate-900 dark:text-white sm:text-sm"
                    />
                  </div>

                  <p className="text-sm font-normal leading-relaxed text-slate-800 dark:text-slate-100">
                    {currentQuestion.explanation}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer action bar while quiz is running */}
        {!isFinished && (
          <div className="flex items-center justify-between gap-3 border-t border-slate-200/70 bg-white/45 px-3.5 py-3 dark:border-white/12 dark:bg-slate-900/40 sm:px-6">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              {hasAnswered ? 'ব্যাখ্যা পড়ে পরের প্রশ্নে যান' : 'যেকোনো একটি অপশন নির্বাচন করুন'}
            </p>
            <button
              type="button"
              disabled={!hasAnswered}
              onClick={handleNext}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 px-5 text-sm font-bold text-white shadow-xs transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:from-slate-300 disabled:to-slate-300 disabled:text-slate-600 dark:disabled:from-slate-800 dark:disabled:to-slate-800 dark:disabled:text-slate-400"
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
