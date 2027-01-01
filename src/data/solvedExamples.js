/**
 * Bangladeshi Board-style worked numerical examples in natural Bengali.
 * Used by SolvedExamplesModal.jsx for textbook-style step-by-step reading.
 */

export const SOLVED_EXAMPLES = [
  {
    id: 'ex-vector-120',
    topicId: 'parallelogram-law-vectors',
    boardTag: 'ঢাকা ও কুমিল্লা বোর্ড মানের অঙ্ক',
    title: '১২০° কোণে দুটি বলের লব্ধি নির্ণয়',
    question:
      'কোনো বিন্দুতে 5 N এবং 8 N মানের দুটি বল পরস্পর 120° কোণে ক্রিয়া করছে। বল দুটির লব্ধির মান ও 5 N বলের সাথে উৎপন্ন কোণ নির্ণয় করো।',
    svgDiagram: 'vector-120',
    givenLines: [
      'প্রথম বল, P = 5 N',
      'দ্বিতীয় বল, Q = 8 N',
      'বলদ্বয়ের মধ্যবর্তী কোণ, α = 120°',
    ],
    solutionSteps: [
      {
        text: 'আমরা জানি, সামান্তরিক সূত্রানুসারে লব্ধির মান:',
        latex: 'R = \\sqrt{P^2 + Q^2 + 2PQ\\cos\\alpha}',
      },
      {
        text: 'মান বসিয়ে পাই:',
        latex: 'R = \\sqrt{5^2 + 8^2 + 2(5)(8)\\cos 120^\\circ}',
      },
      {
        text: 'যেহেতু cos 120° = −0.5:',
        latex: 'R = \\sqrt{25 + 64 + 80(-0.5)} = \\sqrt{89 - 40} = \\sqrt{49} = 7\\text{ N}',
      },
      {
        text: 'আবার, P বলের সাথে লব্ধির কোণ θ হলে:',
        latex: '\\tan\\theta = \\frac{Q\\sin\\alpha}{P + Q\\cos\\alpha} = \\frac{8\\sin 120^\\circ}{5 + 8\\cos 120^\\circ} = \\frac{8 \\times 0.866}{5 - 4} = 6.928',
      },
      {
        latex: '\\theta = \\tan^{-1}(6.928) \\approx 81.79^\\circ',
      },
    ],
    answer: 'লব্ধির মান 7 N এবং এটি 5 N বলের সাথে 81.79° কোণে ক্রিয়া করে।',
  },
  {
    id: 'ex-river-boat',
    topicId: 'river-boat-velocity',
    boardTag: 'রাজশাহী ও যশোর বোর্ড মানের অঙ্ক',
    title: 'সোজাসুজি নদী পারাপার ও ন্যূনতম সময়',
    question:
      'একটি 500 m চওড়া নদীতে স্রোতের বেগ 3 km/h। একজন মাঝি 6 km/h বেগে নৌকা চালিয়ে ঠিক বিপরীত পাড়ে পৌঁছাতে চাইলে কোন দিকে নৌকা চালাতে হবে এবং পার হতে কত সময় লাগবে?',
    svgDiagram: 'river-boat',
    givenLines: [
      'নদীর প্রস্থ, d = 500 m = 0.5 km',
      'স্রোতের বেগ, u = 3 km/h',
      'নৌকার বেগ, v = 6 km/h',
    ],
    solutionSteps: [
      {
        text: 'ঠিক বিপরীত পাড়ে পৌঁছাতে হলে স্রোতের দিকের লব্ধি উপাংশ শূন্য হতে হবে:',
        latex: 'u + v\\cos\\alpha = 0 \\implies \\cos\\alpha = -\\frac{u}{v} = -\\frac{3}{6} = -0.5',
      },
      {
        latex: '\\alpha = \\cos^{-1}(-0.5) = 120^\\circ \\text{ (স্রোতের সাথে)}',
      },
      {
        text: 'নদী পারাপারের সময়:',
        latex: 't = \\frac{d}{v\\sin\\alpha} = \\frac{0.5}{6\\sin 120^\\circ} = \\frac{0.5}{6 \\times 0.866} \\approx 0.0962\\text{ hr} \\approx 5.77\\text{ min}',
      },
    ],
    answer: 'স্রোতের সাথে 120° কোণে নৌকা চালাতে হবে এবং পার হতে প্রায় 5.77 মিনিট সময় লাগবে।',
  },
  {
    id: 'ex-rain-umbrella',
    topicId: 'rain-umbrella-relative-velocity',
    boardTag: 'বোর্ড পরীক্ষার আদর্শ অঙ্ক',
    title: 'চলন্ত সাইকেল আরোহীর ছাতা ধরার কোণ',
    question:
      'বৃষ্টির ফোঁটা খাড়া নিচের দিকে 8 m/s বেগে পড়ছে। একজন সাইকেল আরোহী অনুভূমিক রাস্তায় 6 m/s বেগে চললে বৃষ্টি থেকে বাঁচতে উল্লম্বের সাথে কত কোণে ছাতা ধরতে হবে?',
    svgDiagram: 'rain-umbrella',
    givenLines: [
      'বৃষ্টির বেগ, vᵣ = 8 m/s (খাড়া নিচের দিকে)',
      'আরোহীর বেগ, vₘ = 6 m/s (অনুভূমিক দিকে)',
    ],
    solutionSteps: [
      {
        text: 'আরোহীর সাপেক্ষে বৃষ্টির আপেক্ষিক বেগের মান:',
        latex: 'v_{rm} = \\sqrt{v_r^2 + v_m^2} = \\sqrt{8^2 + 6^2} = \\sqrt{64 + 36} = 10\\text{ m/s}',
      },
      {
        text: 'উল্লম্বের সাথে ছাতার কোণ θ হলে:',
        latex: '\\tan\\theta = \\frac{v_m}{v_r} = \\frac{6}{8} = 0.75',
      },
      {
        latex: '\\theta = \\tan^{-1}(0.75) \\approx 36.87^\\circ',
      },
    ],
    answer: 'গতির অভিমুখে উল্লম্বের সাথে প্রায় 36.87° কোণে ছাতা বাঁকিয়ে ধরতে হবে।',
  },
  {
    id: 'ex-projectile-range',
    topicId: 'projectile-motion',
    boardTag: 'চট্টগ্রাম ও সিলেট বোর্ড মানের অঙ্ক',
    title: 'প্রাসের সর্বাধিক উচ্চতা ও অনুভূমিক পাল্লা',
    question:
      'একটি ক্রিকেট বলকে অনুভূমিকের সাথে 30° কোণে 40 m/s বেগে আঘাত করা হলো। বলটির সর্বাধিক উচ্চতা, বিচরণকাল ও অনুভূমিক পাল্লা নির্ণয় করো। (g = 9.8 m/s²)',
    svgDiagram: 'projectile',
    givenLines: [
      'নিক্ষেপণ বেগ, v₀ = 40 m/s',
      'নিক্ষেপণ কোণ, θ = 30°',
      'অভিকর্ষজ ত্বরণ, g = 9.8 m/s²',
    ],
    solutionSteps: [
      {
        text: 'সর্বাধিক উচ্চতা:',
        latex: 'H = \\frac{v_0^2 \\sin^2\\theta}{2g} = \\frac{40^2 \\times (\\sin 30^\\circ)^2}{2 \\times 9.8} = \\frac{1600 \\times 0.25}{19.6} \\approx 20.41\\text{ m}',
      },
      {
        text: 'মোট বিচরণকাল:',
        latex: 'T = \\frac{2v_0 \\sin\\theta}{g} = \\frac{2 \\times 40 \\times 0.5}{9.8} \\approx 4.08\\text{ s}',
      },
      {
        text: 'অনুভূমিক পাল্লা:',
        latex: 'R = \\frac{v_0^2 \\sin 2\\theta}{g} = \\frac{1600 \\times \\sin 60^\\circ}{9.8} \\approx 141.39\\text{ m}',
      },
    ],
    answer: 'সর্বাধিক উচ্চতা 20.41 m, বিচরণকাল 4.08 s এবং পাল্লা 141.39 m।',
  },
  {
    id: 'ex-train-deceleration',
    topicId: 'equations-of-motion',
    boardTag: 'বোর্ড পরীক্ষার আদর্শ অঙ্ক',
    title: 'ট্রেনের মন্দন ও থামার দূরত্ব নির্ণয়',
    question:
      '72 km/h বেগে চলন্ত একটি ট্রেনে ব্রেক কষায় 2 m/s² সুষম মন্দন সৃষ্টি হলো। ট্রেনটি থামতে কত দূরত্ব অতিক্রম করবে এবং কত সময় লাগবে?',
    givenLines: [
      'আদি বেগ, u = 72 km/h = (72 × 1000) / 3600 = 20 m/s',
      'শেষ বেগ, v = 0 m/s',
      'ত্বরণ, a = −2 m/s² (মন্দন)',
    ],
    solutionSteps: [
      {
        text: 'আমরা জানি, v² = u² + 2as:',
        latex: '0 = 20^2 + 2(-2)s \\implies 4s = 400 \\implies s = 100\\text{ m}',
      },
      {
        text: 'আবার, v = u + at থেকে সময় t:',
        latex: '0 = 20 - 2t \\implies t = \\frac{20}{2} = 10\\text{ s}',
      },
    ],
    answer: 'ট্রেনটি 10 সেকেন্ডে 100 m দূরত্ব অতিক্রম করে থামবে।',
  },
  {
    id: 'ex-newtonian-banking',
    topicId: 'banking-of-roads',
    boardTag: 'দিনাজপুর ও বরিশাল বোর্ড মানের অঙ্ক',
    title: 'রেললাইন বা রাস্তার বাঁকে ব্যাংকিং কোণ',
    question:
      '100 m ব্যাসার্ধের একটি বাঁকা রাস্তায় কোনো গাড়ি নিরাপদে 20 m/s বেগে ঘুরতে চাইলে ঘর্ষণ ছাড়াই রাস্তাটি কত কোণে কাত (ব্যাংকিং) করে রাখতে হবে? (g = 9.8 m/s²)',
    svgDiagram: 'banking',
    givenLines: [
      'বাঁকের ব্যাসার্ধ, r = 100 m',
      'নিরাপদ বেগ, v = 20 m/s',
      'অভিকর্ষজ ত্বরণ, g = 9.8 m/s²',
    ],
    solutionSteps: [
      {
        text: 'রাস্তার ব্যাংকিং কোণের সূত্র:',
        latex: '\\tan\\theta = \\frac{v^2}{rg} = \\frac{20^2}{100 \\times 9.8} = \\frac{400}{980} \\approx 0.4082',
      },
      {
        latex: '\\theta = \\tan^{-1}(0.4082) \\approx 22.2^\\circ',
      },
    ],
    answer: 'রাস্তাটি প্রায় 22.2° কোণে ব্যাংকিং করতে হবে।',
  },
  {
    id: 'ex-work-energy',
    topicId: 'kinetic-and-potential-energy',
    boardTag: 'বোর্ড পরীক্ষার আদর্শ অঙ্ক',
    title: 'পতনশীল বস্তুর বিভব ও গতিশক্তি নির্ণয়',
    question:
      '4 kg ভরের একটি বস্তুকে ভূমি থেকে 45 m উচ্চতা থেকে মুক্তভাবে ছেড়ে দেওয়া হলো। ভূমি থেকে 15 m উচ্চতায় বস্তুটির গতিশক্তি ও বিভবশক্তি কত হবে? (g = 9.8 m/s²)',
    givenLines: [
      'বস্তুর ভর, m = 4 kg',
      'মোট উচ্চতা, H = 45 m',
      'নির্দিষ্ট উচ্চতা, h = 15 m',
      'অতিক্রান্ত পতন দূরত্ব, x = H − h = 30 m',
    ],
    solutionSteps: [
      {
        text: '15 m উচ্চতায় বিভবশক্তি:',
        latex: 'E_p = mgh = 4 \\times 9.8 \\times 15 = 588\\text{ J}',
      },
      {
        text: 'শক্তির সংরক্ষণশীলতা নীতি অনুসারে 15 m উচ্চতায় গতিশক্তি:',
        latex: 'E_k = mgx = 4 \\times 9.8 \\times 30 = 1176\\text{ J}',
      },
      {
        text: 'মোট যান্ত্রিক শক্তি যাচাই:',
        latex: 'E = E_p + E_k = 588 + 1176 = 1764\\text{ J} = mgH',
      },
    ],
    answer: '15 m উচ্চতায় বিভবশক্তি 588 J এবং গতিশক্তি 1176 J।',
  },
  {
    id: 'ex-escape-velocity',
    topicId: 'orbital-velocity-satellite',
    boardTag: 'ঢাকা বোর্ড মানের অঙ্ক',
    title: 'কৃত্রিম উপগ্রহের কক্ষীয় বেগ ও মুক্তিবেগ',
    question:
      'পৃথিবী পৃষ্ঠ হতে 600 km উচ্চতায় একটি কৃত্রিম উপগ্রহ ঘুরছে। পৃথিবীর ব্যাসার্ধ 6400 km এবং ভূপৃষ্ঠে g = 9.8 m/s² হলে উপগ্রহটির কক্ষীয় বেগ নির্ণয় করো।',
    svgDiagram: 'satellite',
    givenLines: [
      'পৃথিবীর ব্যাসার্ধ, R = 6400 km = 6.4 × 10⁶ m',
      'উচ্চতা, h = 600 km = 0.6 × 10⁶ m',
      'কক্ষপথের ব্যাসার্ধ, R + h = 7.0 × 10⁶ m',
      'ভূপৃষ্ঠে অভিকর্ষজ ত্বরণ, g = 9.8 m/s²',
    ],
    solutionSteps: [
      {
        text: 'আমরা জানি GM = gR²। তাই উপগ্রহের কক্ষীয় বেগ:',
        latex: 'v = \\sqrt{\\frac{GM}{R+h}} = \\sqrt{\\frac{gR^2}{R+h}}',
      },
      {
        latex: 'v = \\sqrt{\\frac{9.8 \\times (6.4\\times 10^6)^2}{7.0\\times 10^6}} \\approx 7570\\text{ m/s} \\approx 7.57\\text{ km/s}',
      },
    ],
    answer: 'উপগ্রহটির কক্ষীয় বেগ প্রায় 7.57 km/s।',
  },
  {
    id: 'ex-escape-only',
    topicId: 'escape-velocity',
    boardTag: 'বোর্ড পরীক্ষার আদর্শ অঙ্ক',
    title: 'পৃথিবী পৃষ্ঠ থেকে মুক্তিবেগ নির্ণয়',
    question:
      'পৃথিবীর ব্যাসার্ধ 6.4 × 10⁶ m এবং ভূপৃষ্ঠে অভিকর্ষজ ত্বরণ 9.8 m/s² হলে ভূপৃষ্ঠ থেকে কোনো রকেটের মুক্তিবেগ কত?',
    givenLines: [
      'পৃথিবীর ব্যাসার্ধ, R = 6.4 × 10⁶ m',
      'অভিকর্ষজ ত্বরণ, g = 9.8 m/s²',
    ],
    solutionSteps: [
      {
        text: 'মুক্তিবেগের সূত্র:',
        latex: 'v_e = \\sqrt{2gR} = \\sqrt{2 \\times 9.8 \\times 6.4\\times 10^6}',
      },
      {
        latex: 'v_e \\approx 11199\\text{ m/s} \\approx 11.2\\text{ km/s}',
      },
    ],
    answer: 'পৃথিবী পৃষ্ঠ থেকে মুক্তিবেগ প্রায় 11.2 km/s।',
  },
  {
    id: 'ex-wave-vflambda',
    topicId: 'wave-velocity-equation',
    boardTag: 'বোর্ড পরীক্ষার আদর্শ অঙ্ক',
    title: 'তরঙ্গের কম্পাঙ্ক ও তরঙ্গদৈর্ঘ্য নির্ণয়',
    question:
      'বায়ুতে শব্দের বেগ 340 m/s। একটি সুরশলাকার কম্পাঙ্ক 512 Hz হলে বায়ুতে সৃষ্ট শব্দতরঙ্গের তরঙ্গদৈর্ঘ্য ও পর্যায়কাল নির্ণয় করো।',
    givenLines: [
      'শব্দের বেগ, v = 340 m/s',
      'কম্পাঙ্ক, f = 512 Hz',
    ],
    solutionSteps: [
      {
        text: 'আমরা জানি, v = fλ:',
        latex: '\\lambda = \\frac{v}{f} = \\frac{340}{512} \\approx 0.664\\text{ m}',
      },
      {
        text: 'পর্যায়কাল T:',
        latex: 'T = \\frac{1}{f} = \\frac{1}{512} \\approx 1.95 \\times 10^{-3}\\text{ s}',
      },
    ],
    answer: 'তরঙ্গদৈর্ঘ্য প্রায় 0.664 m এবং পর্যায়কাল 0.00195 s।',
  },
  {
    id: 'ex-sound-db',
    topicId: 'sound-intensity-decibel',
    boardTag: 'ময়মনসিংহ ও ঢাকা বোর্ড মানের অঙ্ক',
    title: 'শব্দের তীব্রতা লেভেল (ডেসিবেল) নির্ণয়',
    question:
      'একটি শ্রেণিকক্ষের শব্দের তীব্রতা 10⁻⁶ W/m²। প্রমাণ তীব্রতা I₀ = 10⁻¹² W/m² হলে ওই শব্দের তীব্রতা লেভেল কত ডেসিবেল (dB)?',
    givenLines: [
      'শব্দের তীব্রতা, I = 10⁻⁶ W/m²',
      'প্রমাণ তীব্রতা, I₀ = 10⁻¹² W/m²',
    ],
    solutionSteps: [
      {
        text: 'তীব্রতা লেভেলের সূত্র:',
        latex: '\\beta = 10 \\log_{10}\\left(\\frac{I}{I_0}\\right)\\text{ dB}',
      },
      {
        latex: '\\beta = 10 \\log_{10}\\left(\\frac{10^{-6}}{10^{-12}}\\right) = 10 \\log_{10}(10^6) = 10 \\times 6 = 60\\text{ dB}',
      },
    ],
    answer: 'শব্দের তীব্রতা লেভেল 60 dB।',
  },
  {
    id: 'ex-carnot-efficiency',
    topicId: 'carnot-engine-efficiency',
    boardTag: 'চট্টগ্রাম ও রাজশাহী বোর্ড মানের অঙ্ক',
    title: 'কার্নো ইঞ্জিনের কর্মদক্ষতা ও তাপ বর্জন',
    question:
      'একটি কার্নো ইঞ্জিন 327°C তাপমাত্রার উৎস থেকে 800 J তাপ গ্রহণ করে 127°C তাপমাত্রার তাপগ্রাহকে বর্জন করে। ইঞ্জিনটির কর্মদক্ষতা ও কৃতকাজ নির্ণয় করো।',
    givenLines: [
      'উৎসের তাপমাত্রা, T₁ = 327 + 273 = 600 K',
      'তাপগ্রাহকের তাপমাত্রা, T₂ = 127 + 273 = 400 K',
      'গৃহীত তাপ, Q₁ = 800 J',
    ],
    solutionSteps: [
      {
        text: 'কার্নো ইঞ্জিনের কর্মদক্ষতা:',
        latex: '\\eta = \\left(1 - \\frac{T_2}{T_1}\\right)\\times 100\\% = \\left(1 - \\frac{400}{600}\\right)\\times 100\\% = 33.33\\%',
      },
      {
        text: 'ইঞ্জিন দ্বারা কৃতকাজ:',
        latex: 'W = \\eta \\cdot Q_1 = \\frac{1}{3} \\times 800 \\approx 266.67\\text{ J}',
      },
    ],
    answer: 'কর্মদক্ষতা 33.33% এবং কৃতকাজ প্রায় 266.67 J।',
  },
  {
    id: 'ex-coulomb-force',
    topicId: 'coulombs-law',
    boardTag: 'বোর্ড পরীক্ষার আদর্শ অঙ্ক',
    title: 'শূন্য মাধ্যমে দুটি চার্জের মধ্যবর্তী কুলম্ব বল',
    question:
      'শূন্যস্থানে 4 μC এবং 9 μC দুটি বিন্দু চার্জ পরস্পর থেকে 30 cm দূরে রাখা আছে। এদের মধ্যবর্তী বিকর্ষণ বল কত? (1/4πε₀ = 9 × 10⁹ N·m²/C²)',
    svgDiagram: 'coulomb',
    givenLines: [
      'প্রথম চার্জ, q₁ = 4 μC = 4 × 10⁻⁶ C',
      'দ্বিতীয় চার্জ, q₂ = 9 μC = 9 × 10⁻⁶ C',
      'দূরত্ব, r = 30 cm = 0.3 m',
    ],
    solutionSteps: [
      {
        text: 'কুলম্বের সূত্র:',
        latex: 'F = \\frac{1}{4\\pi\\varepsilon_0} \\frac{q_1 q_2}{r^2}',
      },
      {
        latex: 'F = 9\\times 10^9 \\times \\frac{(4\\times 10^{-6})(9\\times 10^{-6})}{(0.3)^2} = \\frac{0.324}{0.09} = 3.6\\text{ N}',
      },
    ],
    answer: 'চার্জ দুটির মধ্যবর্তী বিকর্ষণ বল 3.6 N।',
  },
  {
    id: 'ex-ohms-circuit',
    topicId: 'ohms-law',
    boardTag: 'বোর্ড পরীক্ষার আদর্শ অঙ্ক',
    title: 'বর্তনীর তড়িৎ প্রবাহ ও বৈদ্যুতিক ক্ষমতা',
    question:
      'একটি 12 V ব্যাটারির দুই প্রান্তে 4 Ω এবং 2 Ω দুটি রোধ শ্রেণিতে যুক্ত আছে। বর্তনীতে প্রবাহিত তড়িৎ প্রবাহ এবং 4 Ω রোধের দুই প্রান্তের বিভব পার্থক্য নির্ণয় করো।',
    svgDiagram: 'circuit',
    givenLines: [
      'ব্যাটারির ভোল্টেজ, V = 12 V',
      'শ্রেণি তুল্য রোধ, R = 4 Ω + 2 Ω = 6 Ω',
    ],
    solutionSteps: [
      {
        text: 'ওহমের সূত্রানুসারে মোট প্রবাহ:',
        latex: 'I = \\frac{V}{R} = \\frac{12}{6} = 2\\text{ A}',
      },
      {
        text: '4 Ω রোধের দুই প্রান্তের বিভব পার্থক্য:',
        latex: 'V_1 = I R_1 = 2 \\times 4 = 8\\text{ V}',
      },
    ],
    answer: 'বর্তনীর প্রবাহ 2 A এবং 4 Ω রোধের বিভব পার্থক্য 8 V।',
  },
  {
    id: 'ex-young-slits',
    topicId: 'youngs-double-slit',
    boardTag: 'ঢাকা ও যশোর বোর্ড মানের অঙ্ক',
    title: 'ইয়ংয়ের দ্বি-চিড় পরীক্ষায় ডোরার প্রস্থ',
    question:
      'ইয়ংয়ের দ্বি-চিড় পরীক্ষায় চিড় দুটির মধ্যবর্তী দূরত্ব 0.4 mm এবং চিড় থেকে পর্দার দূরত্ব 1.2 m। 600 nm তরঙ্গদৈর্ঘ্যের আলো ব্যবহার করলে পরপর দুটি উজ্জ্বল ডোরার ব্যবধান কত হবে?',
    svgDiagram: 'double-slit',
    givenLines: [
      'চিড়দ্বয়ের দূরত্ব, a = 0.4 mm = 4 × 10⁻⁴ m',
      'পর্দার দূরত্ব, D = 1.2 m',
      'তরঙ্গদৈর্ঘ্য, λ = 600 nm = 6 × 10⁻⁷ m',
    ],
    solutionSteps: [
      {
        text: 'পরপর দুটি উজ্জ্বল ডোরার ব্যবধান বা ডোরার প্রস্থ:',
        latex: '\\beta = \\frac{\\lambda D}{a}',
      },
      {
        latex: '\\beta = \\frac{6\\times 10^{-7} \\times 1.2}{4\\times 10^{-4}} = 1.8 \\times 10^{-3}\\text{ m} = 1.8\\text{ mm}',
      },
    ],
    answer: 'পরপর দুটি উজ্জ্বল ডোরার ব্যবধান 1.8 mm।',
  },
  {
    id: 'ex-prism-deviation',
    topicId: 'prism-minimum-deviation',
    boardTag: 'বোর্ড পরীক্ষার আদর্শ অঙ্ক',
    title: 'প্রিজমের প্রতিসরাঙ্ক নির্ণয়',
    question:
      'একটি সমবাহু কাচ প্রিজমের (A = 60°) ন্যূনতম বিচ্যুতি কোণ 38°। প্রিজমটির উপাদানের প্রতিসরাঙ্ক নির্ণয় করো।',
    svgDiagram: 'prism',
    givenLines: [
      'প্রিজম কোণ, A = 60°',
      'ন্যূনতম বিচ্যুতি কোণ, δₘ = 38°',
    ],
    solutionSteps: [
      {
        text: 'প্রিজমের প্রতিসরাঙ্কের সূত্র:',
        latex: '\\mu = \\frac{\\sin\\left(\\frac{A + \\delta_m}{2}\\right)}{\\sin\\left(\\frac{A}{2}\\right)}',
      },
      {
        latex: '\\mu = \\frac{\\sin\\left(\\frac{60^\\circ + 38^\\circ}{2}\\right)}{\\sin(30^\\circ)} = \\frac{\\sin 49^\\circ}{0.5} = \\frac{0.7547}{0.5} \\approx 1.51',
      },
    ],
    answer: 'প্রিজমের উপাদানের প্রতিসরাঙ্ক প্রায় 1.51।',
  },
  {
    id: 'ex-fish-circle',
    topicId: 'snells-law-refraction',
    boardTag: 'ভর্তি · BUTEX 08-09',
    title: 'মাছের দৃষ্টিবৃত্তের ব্যাসার্ধ নির্ণয়',
    question: 'পানির (μ = 4/3) পৃষ্ঠ থেকে 50 cm নিচে থাকা একটি মাছ আকাশের কত ব্যাসার্ধের বৃত্ত দেখতে পাবে?',
    givenLines: ['গভীরতা, h = 50 cm', 'পানির প্রতিসরাঙ্ক, μ = 4/3'],
    solutionSteps: [
      { text: 'সংকট কোণ নির্ণয়:', latex: '\\sin\\theta_c = \\frac{3}{4} \\implies \\theta_c = 48.59^\\circ' },
      { text: 'দৃষ্টিবৃত্তের ব্যাসার্ধ:', latex: 'r = h\\tan\\theta_c = 50\\times 1.1339 \\approx 56.7\\text{ cm}' },
    ],
    answer: 'ব্যাসার্ধ ≈ 56.7 cm (≈ 57 cm)।',
  },
  {
    id: 'ex-lens-water',
    topicId: 'thin-lens-equation',
    boardTag: 'ভর্তি · BUTEX 18-19',
    title: 'পানিতে ডোবালে লেন্সের ফোকাস দূরত্ব',
    question: 'বায়ুতে 20 cm ফোকাস দূরত্বের উত্তল লেন্স (μ_g = 3/2) পানিতে (μ_w = 4/3) ডোবালে ফোকাস দূরত্ব কত হবে?',
    givenLines: ['f_a = 20 cm', 'μ_g = 1.5, μ_w = 1.333'],
    solutionSteps: [
      { text: 'ফোকাস দূরত্বের অনুপাত:', latex: '\\frac{f_w}{f_a} = \\frac{1.5 - 1}{(1.5/1.333) - 1} = 4' },
      { latex: 'f_w = 4 \\times 20 = 80\\text{ cm}' },
    ],
    answer: 'পানিতে ফোকাস দূরত্ব 80 cm (বায়ুর ৪ গুণ)।',
  },
  {
    id: 'ex-eye-defect-buet',
    topicId: 'optics-eye-defects',
    boardTag: 'ভর্তি · BUET 11-12',
    title: 'চশমার ক্ষমতা থেকে নিকটবিন্দু নির্ণয়',
    question: '25 cm দূরে পড়ার জন্য প্রথমে +2.5 D ও পরে +3.5 D চশমা লাগলে উভয় ক্ষেত্রে নিকটবিন্দু কত?',
    givenLines: ['D = 25 cm = 0.25 m', 'P₁ = +2.5 D, P₂ = +3.5 D'],
    solutionSteps: [
      { text: 'প্রথম ক্ষেত্রে:', latex: '\\frac{1}{d_1} = 4 - 2.5 = 1.5 \\implies d_1 = 66.67\\text{ cm}' },
      { text: 'দ্বিতীয় ক্ষেত্রে:', latex: '\\frac{1}{d_2} = 4 - 3.5 = 0.5 \\implies d_2 = 200\\text{ cm}' },
    ],
    answer: 'প্রথমে 66.67 cm এবং পরে 2 m।',
  },
  {
    id: 'ex-photoelectric',
    topicId: 'einstein-photoelectric-effect',
    boardTag: 'কুমিল্লা ও ঢাকা বোর্ড মানের অঙ্ক',
    title: 'ফটোইলেকট্রনের সর্বোচ্চ গতিশক্তি ও নিবৃত্তি বিভব',
    question:
      'একটি ধাতব পাতের কার্য-অপেক্ষক 2.2 eV। পাতটিতে 4.0 × 10⁻⁷ m তরঙ্গদৈর্ঘ্যের আলো পড়লে নির্গত ইলেকট্রনের সর্বোচ্চ গতিশক্তি (eV এককে) কত হবে?',
    givenLines: [
      'কার্য-অপেক্ষক, φ₀ = 2.2 eV',
      'আপতিত আলোর তরঙ্গদৈর্ঘ্য, λ = 4 × 10⁻⁷ m = 400 nm',
      'hc ≈ 1240 eV·nm',
    ],
    solutionSteps: [
      {
        text: 'আপতিত ফোটনের শক্তি:',
        latex: 'E = \\frac{hc}{\\lambda} = \\frac{1240}{400} = 3.1\\text{ eV}',
      },
      {
        text: 'আইনস্টাইনের আলোক তড়িৎ সমীকরণ অনুসারে:',
        latex: 'K_{\\max} = E - \\phi_0 = 3.1 - 2.2 = 0.9\\text{ eV}',
      },
    ],
    answer: 'নির্গত ইলেকট্রনের সর্বোচ্চ গতিশক্তি 0.9 eV (অর্থাৎ নিবৃত্তি বিভব 0.9 V)।',
  },
  {
    id: 'ex-half-life',
    topicId: 'radioactive-decay-law',
    boardTag: 'বোর্ড পরীক্ষার আদর্শ অঙ্ক',
    title: 'তেজস্ক্রিয় ক্ষয় ও অবশিষ্ট পরমাণু নির্ণয়',
    question:
      'একটি তেজস্ক্রিয় মৌলের অর্ধায়ু 5 দিন। শুরুতে মৌলটির 80 g থাকলে 15 দিন পর কতটুকু অক্ষত থাকবে?',
    givenLines: [
      'প্রারম্ভিক ভর, N₀ = 80 g',
      'অর্ধায়ু, T₁/₂ = 5 দিন',
      'মোট সময়, t = 15 দিন',
    ],
    solutionSteps: [
      {
        text: 'অর্ধায়ুর সংখ্যা n:',
        latex: 'n = \\frac{t}{T_{1/2}} = \\frac{15}{5} = 3',
      },
      {
        text: 'অবশিষ্ট পরিমাণ:',
        latex: 'N = \\frac{N_0}{2^n} = \\frac{80}{2^3} = \\frac{80}{8} = 10\\text{ g}',
      },
    ],
    answer: '15 দিন পর মৌলটির 10 g অক্ষত থাকবে।',
  },
  {
    id: 'ex-bohr-rydberg',
    topicId: 'bohr-model',
    boardTag: 'রসায়ন ১ম পত্র — বোর্ড মানের অঙ্ক',
    title: 'হাইড্রোজেন বামার সিরিজের প্রথম রেখার তরঙ্গদৈর্ঘ্য',
    question:
      'হাইড্রোজেন পরমাণুতে একটি ইলেকট্রন n₂ = 3 শক্তিস্তর থেকে n₁ = 2 শক্তিস্তরে নেমে এলে বিকিরিত আলোর তরঙ্গদৈর্ঘ্য নির্ণয় করো। (R_H = 1.09678 × 10⁷ m⁻¹)',
    givenLines: [
      'নিম্ন শক্তিস্তর, n₁ = 2 (বামার সিরিজ)',
      'উচ্চ শক্তিস্তর, n₂ = 3',
      'রিডবার্গ ধ্রুবক, R_H = 1.09678 × 10⁷ m⁻¹',
    ],
    solutionSteps: [
      {
        text: 'রিডবার্গ সমীকরণ অনুসারে:',
        latex: '\\frac{1}{\\lambda} = R_H \\left(\\frac{1}{n_1^2} - \\frac{1}{n_2^2}\\right)',
      },
      {
        latex: '\\frac{1}{\\lambda} = 1.09678\\times 10^7 \\left(\\frac{1}{2^2} - \\frac{1}{3^2}\\right) = 1.09678\\times 10^7 \\times \\frac{5}{36}',
      },
      {
        latex: '\\lambda \\approx 6.564 \\times 10^{-7}\\text{ m} = 656.4\\text{ nm (লাল বর্ণের রেখা)}',
      },
    ],
    answer: 'বিকিরিত আলোর তরঙ্গদৈর্ঘ্য প্রায় 656.4 nm (দৃশ্যমান লাল Hα রেখা)।',
  },
  {
    id: 'ex-equilibrium-kp-kc',
    topicId: 'chemical-equilibrium-kp-kc',
    boardTag: 'রসায়ন ১ম পত্র — বোর্ড মানের অঙ্ক',
    title: 'সাম্যধ্রুবক Kc থেকে Kp নির্ণয়',
    question:
      '2SO₂(g) + O₂(g) ⇌ 2SO₃(g) বিক্রিয়ার 700 K তাপমাত্রায় Kc = 2.8 × 10² L·mol⁻¹ হলে ওই তাপমাত্রায় Kp কত? (R = 0.0821 L·atm·mol⁻¹·K⁻¹)',
    givenLines: [
      'Kc = 2.8 × 10² L·mol⁻¹',
      'তাপমাত্রা, T = 700 K',
      'গ্যাসীয় মোল সংখ্যার পরিবর্তন, Δn = 2 − (2 + 1) = −1',
    ],
    solutionSteps: [
      {
        text: 'আমরা জানি:',
        latex: 'K_p = K_c (RT)^{\\Delta n}',
      },
      {
        latex: 'K_p = 280 \\times (0.0821 \\times 700)^{-1} = \\frac{280}{57.47} \\approx 4.87\\text{ atm}^{-1}',
      },
    ],
    answer: '700 K তাপমাত্রায় Kp এর মান প্রায় 4.87 atm⁻¹।',
  },
  {
    id: 'ex-buffer-ph',
    topicId: 'ph-and-buffer-henderson',
    boardTag: 'রসায়ন ১ম পত্র — বোর্ড মানের অঙ্ক',
    title: 'অম্লীয় বাফার দ্রবণের pH নির্ণয়',
    question:
      '0.1 M ইথানোয়িক এসিড (CH₃COOH) ও 0.2 M সোডিয়াম ইথানোয়েট (CH₃COONa) মিশ্রিত বাফার দ্রবণের pH নির্ণয় করো। (CH₃COOH এর pKa = 4.74)',
    givenLines: [
      'অম্লের ঘনমাত্রা, [Acid] = 0.1 M',
      'লবণের ঘনমাত্রা, [Salt] = 0.2 M',
      'বিয়োজন ধ্রুবক, pKa = 4.74',
    ],
    solutionSteps: [
      {
        text: 'হেন্ডারসন-হ্যাসেলবাল্ক সমীকরণ অনুসারে:',
        latex: '\\text{pH} = \\text{p}K_a + \\log_{10}\\frac{[\\text{Salt}]}{[\\text{Acid}]}',
      },
      {
        latex: '\\text{pH} = 4.74 + \\log_{10}\\left(\\frac{0.2}{0.1}\\right) = 4.74 + \\log_{10}(2) = 4.74 + 0.301 = 5.041',
      },
    ],
    answer: 'বাফার দ্রবণটির pH মান 5.041।',
  },
  {
    id: 'ex-gas-laws',
    topicId: 'gas-laws',
    boardTag: 'রসায়ন ২য় পত্র — বোর্ড মানের অঙ্ক',
    title: 'গ্যাসের সমন্বয় সূত্রে আয়তন নির্ণয়',
    question:
      '27°C তাপমাত্রা ও 1 atm চাপে কোনো গ্যাসের আয়তন 3 L। তাপমাত্রা বাড়িয়ে 127°C এবং চাপ 2 atm করা হলে গ্যাসটির নতুন আয়তন কত হবে?',
    givenLines: [
      'আদি চাপ, P₁ = 1 atm; আদি আয়তন, V₁ = 3 L',
      'আদি তাপমাত্রা, T₁ = 27 + 273 = 300 K',
      'চূড়ান্ত চাপ, P₂ = 2 atm; তাপমাত্রা, T₂ = 127 + 273 = 400 K',
    ],
    solutionSteps: [
      {
        text: 'বয়েল ও চার্লসের সমন্বয় সূত্র অনুসারে:',
        latex: '\\frac{P_1 V_1}{T_1} = \\frac{P_2 V_2}{T_2} \\implies V_2 = \\frac{P_1 V_1 T_2}{P_2 T_1}',
      },
      {
        latex: 'V_2 = \\frac{1 \\times 3 \\times 400}{2 \\times 300} = \\frac{1200}{600} = 2\\text{ L}',
      },
    ],
    answer: 'নতুন অবস্থায় গ্যাসটির আয়তন হবে 2 লিটার।',
  },
  {
    id: 'ex-titration-calc',
    topicId: 'acid-base-titration',
    boardTag: 'রসায়ন ২য় পত্র — বোর্ড মানের অঙ্ক',
    title: 'অম্ল-ক্ষার টাইট্রেশনে অজানা মোলারিটি নির্ণয়',
    question:
      '25 mL 0.1 M Na₂CO₃ দ্রবণকে সম্পূর্ণ প্রশমিত করতে 20 mL HCl দ্রবণের প্রয়োজন হয়। ব্যবহৃত HCl দ্রবণের মোলারিটি নির্ণয় করো।',
    svgDiagram: 'titration',
    givenLines: [
      'ক্ষার (Na₂CO₃): V₁ = 25 mL, S₁ = 0.1 M, তুল্য সংখ্যা e₁ = 2',
      'অম্ল (HCl): V₂ = 20 mL, তুল্য সংখ্যা e₂ = 1',
    ],
    solutionSteps: [
      {
        text: 'প্রশমন সূত্র (V₁S₁e₁ = V₂S₂e₂) অনুসারে:',
        latex: 'S_2 = \\frac{V_1 S_1 e_1}{V_2 e_2} = \\frac{25 \\times 0.1 \\times 2}{20 \\times 1}',
      },
      {
        latex: 'S_2 = \\frac{5}{20} = 0.25\\text{ M}',
      },
    ],
    answer: 'ব্যবহৃত HCl দ্রবণের মোলারিটি 0.25 M।',
  },
  {
    id: 'ex-galvanic-nernst',
    topicId: 'nernst-equation',
    boardTag: 'রসায়ন ২য় পত্র — বোর্ড মানের অঙ্ক',
    title: '২৫°C-এ ড্যানিয়েল কোষের তড়িচ্চালক বল (EMF)',
    question:
      '25°C তাপমাত্রায় Zn | Zn²⁺(0.1 M) || Cu²⁺(0.5 M) | Cu কোষটির EMF নির্ণয় করো। দেওয়া আছে E°_cell = 1.10 V।',
    svgDiagram: 'galvanic',
    givenLines: [
      'প্রমাণ কোষ বিভব, E°_cell = 1.10 V',
      'স্থানান্তরিত ইলেকট্রন সংখ্যা, n = 2',
      '[Zn²⁺] = 0.1 M এবং [Cu²⁺] = 0.5 M',
    ],
    solutionSteps: [
      {
        text: '২৫°C তাপমাত্রায় নার্নস্ট সমীকরণ:',
        latex: 'E_{\\text{cell}} = E^\\circ_{\\text{cell}} - \\frac{0.0591}{n}\\log_{10}\\frac{[\\text{Zn}^{2+}]}{[\\text{Cu}^{2+}]}',
      },
      {
        latex: 'E_{\\text{cell}} = 1.10 - \\frac{0.0591}{2}\\log_{10}\\left(\\frac{0.1}{0.5}\\right) = 1.10 - 0.02955\\times (-0.699)',
      },
      {
        latex: 'E_{\\text{cell}} = 1.10 + 0.0207 \\approx 1.121\\text{ V}',
      },
    ],
    answer: '25°C তাপমাত্রায় কোষটির তড়িচ্চালক বল প্রায় 1.121 V।',
  },
];

export function getExamplesByTopicId(topicId) {
  return SOLVED_EXAMPLES.filter((ex) => ex.topicId === topicId);
}
