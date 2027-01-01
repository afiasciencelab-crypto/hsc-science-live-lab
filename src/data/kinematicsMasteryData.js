/**
 * Kinematics Master Exam Hub data:
 * - 20 verified board & admission style numerical problems (bullet-plank, bounce, bridge/well, projectile/incline, chase/circular)
 * - 15 timed MCQ exam questions
 * - Cheat-sheet summary formulas
 * - 4 achievement badges
 */

export const KINEMATICS_PROBLEM_CATEGORIES = [
  { id: 'all', label: 'সবগুলো (২০)' },
  { id: 'bullet', label: 'বুলেট ও তক্তা' },
  { id: 'bounce', label: 'বাউন্সিং বল' },
  { id: 'bridge', label: 'সেতু ও কূপ' },
  { id: 'projectile', label: 'প্রাস ও আনত' },
  { id: 'circular', label: 'সাক্ষাৎ ও বৃত্ত' },
];

export const KINEMATICS_PROBLEMS = [
  {
    id: 'km-01',
    num: 1,
    category: 'bullet',
    tag: 'বুলেট-তক্তা',
    title: 'বেগ অর্ধেক হওয়ার পর বুলেটের বাকি দূরত্ব',
    question:
      'একটি বুলেট 200 m/s বেগে একটি কাঠের তক্তায় প্রবেশ করে 4 cm ভেদ করার পর বেগ অর্ধেক হয়ে যায়। বুলেটটি তক্তার ভেতর আর কত দূর প্রবেশ করবে?',
    steps: [
      { text: 'প্রথম অংশে মন্দন নির্ণয় (u = 200 m/s, v = 100 m/s, s₁ = 0.04 m):', latex: 'a = \\frac{v^2 - u^2}{2s_1} = \\frac{100^2 - 200^2}{2 \\times 0.04} = -3.75 \\times 10^5\\text{ m/s}^2' },
      { text: 'বাকি দূরত্ব s₂ (v₂ = 0):', latex: 's_2 = \\frac{0 - 100^2}{2(-3.75 \\times 10^5)} = 0.0133\\text{ m} = 1.33\\text{ cm}' },
      { text: 'শর্টকাট সূত্র:', latex: 's_2 = \\frac{s_1}{3} = \\frac{4}{3} \\approx 1.33\\text{ cm}' },
    ],
    answer: 'আরও প্রায় 1.33 cm প্রবেশ করবে।',
  },
  {
    id: 'km-02',
    num: 2,
    category: 'bullet',
    tag: 'বুলেট-তক্তা',
    title: 'বেগের ১/৩ অংশ হারালে মোট কয়টি তক্তা লাগবে?',
    question:
      'একটি বুলেট একটি তক্তা ভেদ করতে তার আদিবেগের 1/3 অংশ হারায়। বুলেটটিকে সম্পূর্ণ থামাতে একই পুরুত্বের মোট কয়টি তক্তা লাগবে?',
    steps: [
      { text: '১টি তক্তার পর বেগ v = (2/3)u। শক্তি হ্রাস:', latex: '\\Delta E = \\frac{1}{2}mu^2 - \\frac{1}{2}m\\left(\\frac{2u}{3}\\right)^2 = \\frac{5}{9}\\left(\\frac{1}{2}mu^2\\right)' },
      { text: 'শর্টকাট সূত্র (n = 3):', latex: 'N = \\frac{n^2}{2n - 1} = \\frac{3^2}{2(3)-1} = \\frac{9}{5} = 1.8\\text{ টি}' },
    ],
    answer: '1.8টি (অর্থাৎ ২টি তক্তার মধ্যে সম্পূর্ণ থামবে)।',
  },
  {
    id: 'km-03',
    num: 3,
    category: 'bullet',
    tag: 'বুলেট-তক্তা',
    title: 'দেয়ালে বুলেটের গড় বাধাদানকারী বল',
    question:
      '20 g ভরের একটি বুলেট 400 m/s বেগে একটি দেয়ালে আঘাত করে 10 cm ভেতরে ঢুকে থেমে গেল। দেয়ালের গড় বাধাদানকারী বল কত?',
    steps: [
      { text: 'SI এককে: m = 0.02 kg, u = 400 m/s, s = 0.10 m। কাজ-শক্তি উপপাদ্য:', latex: 'F \\cdot s = \\frac{1}{2}mu^2' },
      { text: 'মান বসিয়ে:', latex: 'F = \\frac{0.5 \\times 0.02 \\times 400^2}{0.10} = \\frac{1600}{0.10} = 16000\\text{ N}' },
    ],
    answer: '16,000 N (বা 16 kN)।',
  },
  {
    id: 'km-04',
    num: 4,
    category: 'bullet',
    tag: 'বুলেট-তক্তা',
    title: 'বেগ দ্বিগুণ করলে কতটি তক্তা ভেদ করবে?',
    question:
      'একটি বুলেট নির্দিষ্ট বেগে একটি তক্তা ভেদ করে বেগ অর্ধেক হারায়। যদি বুলেটটি দ্বিগুণ বেগে ছোড়া হয়, তবে এটি একই রকম কয়টি তক্তা ভেদ করতে পারবে?',
    steps: [
      { text: '১টি তক্তা ভেদ করতে ব্যয়িত শক্তি:', latex: '\\Delta E = \\frac{1}{2}mu^2 - \\frac{1}{2}m\\left(\\frac{u}{2}\\right)^2 = \\frac{3}{8}mu^2' },
      { text: 'দ্বিগুণ বেগে মোট গতিশক্তি:', latex: 'E_2 = \\frac{1}{2}m(2u)^2 = 2mu^2' },
      { text: 'মোট তক্তার সংখ্যা:', latex: 'N = \\frac{2mu^2}{\\frac{3}{8}mu^2} = \\frac{16}{3} \\approx 5.33\\text{ টি}' },
    ],
    answer: '৫টি সম্পূর্ণ তক্তা ভেদ করে ৬ষ্ঠ তক্তায় ঢুকে থামবে।',
  },
  {
    id: 'km-05',
    num: 5,
    category: 'bounce',
    tag: 'বাউন্সিং বল',
    title: 'প্রথম ও দ্বিতীয় বাউন্সের উচ্চতা',
    question:
      '20 m উচ্চতা থেকে একটি রাবারের বল মেঝেতে ফেলা হলো। প্রত্যাবর্তন গুণাঙ্ক e = 0.5 হলে প্রথম ও দ্বিতীয় বাউন্সের উচ্চতা কত?',
    steps: [
      { text: 'প্রথম বাউন্সের উচ্চতা:', latex: 'h_1 = e^2 h = (0.5)^2 \\times 20 = 5\\text{ m}' },
      { text: 'দ্বিতীয় বাউন্সের উচ্চতা:', latex: 'h_2 = e^4 h = (0.5)^4 \\times 20 = 1.25\\text{ m}' },
    ],
    answer: 'প্রথম বাউন্স 5 m এবং দ্বিতীয় বাউন্স 1.25 m।',
  },
  {
    id: 'km-06',
    num: 6,
    category: 'bounce',
    tag: 'বাউন্সিং বল',
    title: 'থামার আগে বাউন্সিং বলের মোট দূরত্ব',
    question:
      '10 m উচ্চতা থেকে ছেড়ে দেওয়া একটি বলের প্রত্যাবর্তন গুণাঙ্ক e = 0.6। স্থির হওয়ার আগে বলটি মোট কত দূরত্ব অতিক্রম করবে?',
    steps: [
      { text: 'অসীম গুণোত্তর ধারার সূত্র:', latex: 'S = h\\left(\\frac{1 + e^2}{1 - e^2}\\right)' },
      { text: 'মান বসিয়ে:', latex: 'S = 10 \\times \\frac{1 + 0.36}{1 - 0.36} = 10 \\times \\frac{1.36}{0.64} = 21.25\\text{ m}' },
    ],
    answer: 'মোট অতিক্রান্ত দূরত্ব 21.25 m।',
  },
  {
    id: 'km-07',
    num: 7,
    category: 'bounce',
    tag: 'বাউন্সিং বল',
    title: 'থামার আগে বাউন্সিং বলের মোট সময়',
    question:
      '19.6 m উচ্চতা থেকে একটি বল ফেলা হলো যার প্রত্যাবর্তন গুণাঙ্ক e = 0.5। বলটি সম্পূর্ণ থামতে মোট কত সময় লাগবে? (g = 9.8 m/s²)',
    steps: [
      { text: 'প্রথম পতনের সময়:', latex: 't_0 = \\sqrt{\\frac{2h}{g}} = \\sqrt{\\frac{2 \\times 19.6}{9.8}} = 2\\text{ s}' },
      { text: 'মোট সময়:', latex: 'T = t_0\\left(\\frac{1 + e}{1 - e}\\right) = 2 \\times \\frac{1.5}{0.5} = 6\\text{ s}' },
    ],
    answer: 'মোট সময় 6 সেকেন্ড।',
  },
  {
    id: 'km-08',
    num: 8,
    category: 'bounce',
    tag: 'বাউন্সিং বল',
    title: 'বাউন্স উচ্চতা থেকে প্রত্যাবর্তন গুণাঙ্ক নির্ণয়',
    question:
      '16 m উচ্চতা থেকে মেঝেতে ফেলা একটি বল প্রথম বাউন্সে 9 m উপরে ওঠে। বল ও মেঝের প্রত্যাবর্তন গুণাঙ্ক (e) কত?',
    steps: [
      { text: 'প্রত্যাবর্তন গুণাঙ্কের সূত্র:', latex: 'e = \\sqrt{\\frac{h_1}{h}} = \\sqrt{\\frac{9}{16}} = \\frac{3}{4} = 0.75' },
    ],
    answer: 'প্রত্যাবর্তন গুণাঙ্ক e = 0.75।',
  },
  {
    id: 'km-09',
    num: 9,
    category: 'bridge',
    tag: 'সেতু ও কূপ',
    title: 'সেতু থেকে ফেলা পাথরের উচ্চতা ও বেগ',
    question:
      'একটি সেতু থেকে একটি পাথর স্থির অবস্থা থেকে ছেড়ে দিলে 3 s পর নদীর পানিতে পড়ে। সেতুর উচ্চতা ও পানিতে আঘাতের বেগ কত? (g = 9.8 m/s²)',
    steps: [
      { text: 'সেতুর উচ্চতা:', latex: 'h = \\frac{1}{2}gt^2 = 0.5 \\times 9.8 \\times 3^2 = 44.1\\text{ m}' },
      { text: 'আঘাতের বেগ:', latex: 'v = gt = 9.8 \\times 3 = 29.4\\text{ m/s}' },
    ],
    answer: 'উচ্চতা 44.1 m এবং বেগ 29.4 m/s।',
  },
  {
    id: 'km-10',
    num: 10,
    category: 'bridge',
    tag: 'সেতু ও কূপ',
    title: 'গভীর কূপে পাথর পড়ার শব্দ শোনার সময়',
    question:
      '44.1 m গভীর একটি কূপে পাথর ছেড়ে দেওয়ার কত সময় পর পানিতে পড়ার শব্দ শোনা যাবে? (শব্দের বেগ 340 m/s, g = 9.8 m/s²)',
    steps: [
      { text: 'পাথর পানিতে পৌঁছাতে সময়:', latex: 't_1 = \\sqrt{\\frac{2h}{g}} = \\sqrt{\\frac{2 \\times 44.1}{9.8}} = 3\\text{ s}' },
      { text: 'শব্দ উপরে উঠতে সময়:', latex: 't_2 = \\frac{h}{v_s} = \\frac{44.1}{340} \\approx 0.13\\text{ s}' },
      { text: 'মোট সময়:', latex: 'T = t_1 + t_2 = 3 + 0.13 = 3.13\\text{ s}' },
    ],
    answer: 'প্রায় 3.13 সেকেন্ড পর শব্দ শোনা যাবে।',
  },
  {
    id: 'km-11',
    num: 11,
    category: 'bridge',
    tag: 'সেতু ও কূপ',
    title: 'সেতু থেকে খাড়া উপরে ছোড়া বল',
    question:
      'একটি সেতুর ওপর থেকে 19.6 m/s বেগে একটি বল খাড়া উপরে ছোড়া হলো। বলটি 5 s পর নিচের নদীতে পড়লে সেতুর উচ্চতা কত? (g = 9.8 m/s²)',
    steps: [
      { text: 'নিচের দিক ঋণাত্মক ধরে সরণের সমীকরণ:', latex: '-h = ut - \\frac{1}{2}gt^2' },
      { text: 'মান বসিয়ে:', latex: '-h = 19.6(5) - 4.9(25) = 98 - 122.5 = -24.5\\text{ m}' },
    ],
    answer: 'সেতুর উচ্চতা 24.5 m।',
  },
  {
    id: 'km-12',
    num: 12,
    category: 'bridge',
    tag: 'সেতু ও কূপ',
    title: 'শেষ ১ সেকেন্ডে অতিক্রান্ত দূরত্ব',
    question:
      'স্থির অবস্থা থেকে মুক্তভাবে পড়ন্ত একটি বস্তু পতনের শেষ 1 s-এ 24.5 m দূরত্ব অতিক্রম করে। মোট পতনের সময় ও উচ্চতা কত? (g = 9.8 m/s²)',
    steps: [
      { text: 'n-তম সেকেন্ডে অতিক্রান্ত দূরত্ব:', latex: 's_n = \\frac{1}{2}g(2n - 1) \\implies 24.5 = 4.9(2n - 1)' },
      { text: 'সময় নির্ণয়:', latex: '2n - 1 = 5 \\implies n = 3\\text{ s}' },
      { text: 'মোট উচ্চতা:', latex: 'H = \\frac{1}{2}gn^2 = 4.9 \\times 9 = 44.1\\text{ m}' },
    ],
    answer: 'মোট সময় 3 s এবং মোট উচ্চতা 44.1 m।',
  },
  {
    id: 'km-13',
    num: 13,
    category: 'projectile',
    tag: 'প্রাস',
    title: 'প্রাসের উচ্চতা, বিচরণকাল ও পাল্লা',
    question:
      'একটি বলকে অনুভূমিকের সাথে 30° কোণে 20 m/s বেগে নিক্ষেপ করা হলো। H, T ও R এর মান নির্ণয় করো। (g = 9.8 m/s²)',
    steps: [
      { text: 'সর্বোচ্চ উচ্চতা:', latex: 'H = \\frac{20^2 \\sin^2 30^\\circ}{2 \\times 9.8} = \\frac{100}{19.6} \\approx 5.10\\text{ m}' },
      { text: 'বিচরণকাল ও পাল্লা:', latex: 'T = \\frac{2(20)\\sin 30^\\circ}{9.8} \\approx 2.04\\text{ s}, \\quad R = \\frac{20^2\\sin 60^\\circ}{9.8} \\approx 35.35\\text{ m}' },
    ],
    answer: 'H = 5.10 m, T = 2.04 s, R = 35.35 m।',
  },
  {
    id: 'km-14',
    num: 14,
    category: 'projectile',
    tag: 'প্রাস',
    title: 'যখন সর্বোচ্চ উচ্চতা ও পাল্লা সমান',
    question:
      'কোনো প্রাসের সর্বাধিক উচ্চতা (H) ও আনুভূমিক পাল্লা (R) সমান হলে নিক্ষেপণ কোণ θ কত?',
    steps: [
      { text: 'সর্বোচ্চ উচ্চতা ও পাল্লার অনুপাত:', latex: '\\tan\\theta = \\frac{4H}{R}' },
      { text: 'H = R বসালে:', latex: '\\tan\\theta = 4 \\implies \\theta = \\tan^{-1}(4) \\approx 75.96^\\circ' },
    ],
    answer: 'নিক্ষেপণ কোণ প্রায় 75.96°।',
  },
  {
    id: 'km-15',
    num: 15,
    category: 'projectile',
    tag: 'আনত তল',
    title: '৩০° পাহাড়ি ঢালে প্রাসের বিচরণকাল',
    question:
      '30° ঢালু একটি আনত তলের গোড়া থেকে তলের সাথে 30° কোণে 20 m/s বেগে একটি পাথর উপরে ছোড়া হলো। বিচরণকাল কত? (g = 9.8 m/s²)',
    steps: [
      { text: 'আনত তলে বিচরণকালের সূত্র:', latex: 'T = \\frac{2v_0\\sin\\theta}{g\\cos\\beta}' },
      { text: 'মান বসিয়ে:', latex: 'T = \\frac{2(20)\\sin 30^\\circ}{9.8\\cos 30^\\circ} = \\frac{20}{8.487} \\approx 2.36\\text{ s}' },
    ],
    answer: 'বিচরণকাল প্রায় 2.36 সেকেন্ড।',
  },
  {
    id: 'km-16',
    num: 16,
    category: 'projectile',
    tag: 'আনত তল',
    title: 'আনত তলে সর্বোচ্চ পাল্লার কোণ',
    question:
      'একটি পাহাড়ের ঢাল অনুভূমিকের সাথে 20°। পাহাড়ের উপরে এবং নিচে সর্বোচ্চ পাল্লা পেতে তলের সাথে কত কোণে নিক্ষেপ করতে হবে?',
    steps: [
      { text: 'উপরে নিক্ষেপের সর্বোত্তম কোণ:', latex: '\\theta_{\\text{up}} = 45^\\circ - \\frac{\\beta}{2} = 45^\\circ - 10^\\circ = 35^\\circ' },
      { text: 'নিচে নিক্ষেপের সর্বোত্তম কোণ:', latex: '\\theta_{\\text{down}} = 45^\\circ + \\frac{\\beta}{2} = 45^\\circ + 10^\\circ = 55^\\circ' },
    ],
    answer: 'উপরে 35° এবং নিচে 55° কোণে।',
  },
  {
    id: 'km-17',
    num: 17,
    category: 'circular',
    tag: 'চোর-পুলিশ',
    title: 'চোর ধরতে পুলিশের সময় ও দূরত্ব',
    question:
      'একটি চোর 6 m/s সমবেগে দৌড়াচ্ছে। 40 m পেছন থেকে পুলিশ স্থির অবস্থা থেকে 2 m/s² ত্বরণে ধাওয়া করলে কত সময় ও দূরত্বে চোরকে ধরবে?',
    steps: [
      { text: 'সাক্ষাতের শর্ত:', latex: '\\frac{1}{2}(2)t^2 = 40 + 6t \\implies t^2 - 6t - 40 = 0' },
      { text: 'উৎপাদক:', latex: '(t - 10)(t + 4) = 0 \\implies t = 10\\text{ s}' },
      { text: 'পুলিশের অতিক্রান্ত দূরত্ব:', latex: 's = t^2 = 10^2 = 100\\text{ m}' },
    ],
    answer: '10 সেকেন্ড পর 100 m দূরত্বে ধরবে।',
  },
  {
    id: 'km-18',
    num: 18,
    category: 'circular',
    tag: 'ব্রেকিং',
    title: '৭২ km/h গাড়ির নিরাপদ ব্রেকিং দূরত্ব',
    question:
      '72 km/h বেগে চলমান একটি গাড়ি ব্রেক চাপার পর 4 m/s² মন্দন সৃষ্টি হলে থামতে কত সময় ও দূরত্ব লাগবে?',
    steps: [
      { text: 'একক রূপান্তর:', latex: 'u = \\frac{72}{3.6} = 20\\text{ m/s}' },
      { text: 'সময় ও দূরত্ব:', latex: 't = \\frac{u}{a} = \\frac{20}{4} = 5\\text{ s}, \\quad s = \\frac{u^2}{2a} = \\frac{400}{8} = 50\\text{ m}' },
    ],
    answer: 'সময় 5 s এবং থামার দূরত্ব 50 m।',
  },
  {
    id: 'km-19',
    num: 19,
    category: 'circular',
    tag: 'বৃত্তাকার গতি',
    title: 'কেন্দ্রমুখী ত্বরণ ও কেন্দ্রমুখী বল',
    question:
      '2 kg ভরের একটি বস্তু 4 m ব্যাসার্ধের বৃত্তাকার পথে 10 m/s সমদ্রুতিতে ঘুরছে। কেন্দ্রমুখী ত্বরণ ও বল নির্ণয় করো।',
    steps: [
      { text: 'কেন্দ্রমুখী ত্বরণ:', latex: 'a_c = \\frac{v^2}{r} = \\frac{10^2}{4} = 25\\text{ m/s}^2' },
      { text: 'কেন্দ্রমুখী বল:', latex: 'F_c = m a_c = 2 \\times 25 = 50\\text{ N}' },
    ],
    answer: 'aᶜ = 25 m/s² এবং Fᶜ = 50 N।',
  },
  {
    id: 'km-20',
    num: 20,
    category: 'circular',
    tag: 'উল্লম্ব লুপ',
    title: 'রোলার কোস্টার লুপে ন্যূনতম বেগ ও G-বল',
    question:
      '4.0 m ব্যাসার্ধের একটি উল্লম্ব রোলার কোস্টার লুপ নিরাপদে পূর্ণ করতে নিচের বিন্দুতে ন্যূনতম বেগ কত হতে হবে এবং ওই সময় যাত্রী কত g অনুভব করবেন? (g = 9.8 m/s²)',
    steps: [
      { text: 'সংকট ন্যূনতম বেগ:', latex: 'v_{\\min} = \\sqrt{5gR} = \\sqrt{5 \\times 9.8 \\times 4} = \\sqrt{196} = 14\\text{ m/s}' },
      { text: 'নিচের বিন্দুতে অভিলম্ব বল:', latex: 'N = m\\left(\\frac{5gR}{R} + g\\right) = 6mg \\implies 6g' },
    ],
    answer: 'ন্যূনতম বেগ 14 m/s এবং নিচে 6g অনুভব হবে।',
  },
];

export const KINEMATICS_MASTER_EXAM = {
  id: 'exam-kinematics-master',
  title: 'গতিবিদ্যা মাস্টার এক্সাম',
  subjectLabel: 'পদার্থবিজ্ঞান ১ম পত্র · গতিবিদ্যা',
  durationMinutes: 15,
  totalMarks: 30,
  passingMarks: 15,
  questions: [
    {
      id: 'kme-1',
      question: 'একটি বুলেট কাঠের তক্তায় প্রবেশ করে 4 cm যাওয়ার পর বেগ অর্ধেক হয়। এটি আরও কত দূর যাবে?',
      options: ['1.33 cm', '2.00 cm', '4.00 cm', '0.67 cm'],
      correctIndex: 0,
      explanation: 'বেগ অর্ধেক হলে s₂ = s₁/3 = 4/3 = 1.33 cm।',
    },
    {
      id: 'kme-2',
      question: 'প্রত্যাবর্তন গুণাঙ্ক e = 0.5 হলে 20 m উচ্চতা থেকে ফেলা বল প্রথম বাউন্সে কত উপরে উঠবে?',
      options: ['10 m', '5 m', '2.5 m', '1.25 m'],
      correctIndex: 1,
      explanation: 'h₁ = e²h = 0.25 × 20 = 5 m।',
    },
    {
      id: 'kme-3',
      question: 'প্রাসের গতিপথের সর্বোচ্চ বিন্দুতে নিচের কোন রাশিটি শূন্য হয়?',
      options: ['আনুভূমিক বেগ', 'অভিকর্ষজ ত্বরণ', 'উল্লম্ব বেগ', 'মোট শক্তি'],
      correctIndex: 2,
      explanation: 'সর্বোচ্চ বিন্দুতে কেবল উল্লম্ব বেগ উপাংশ v_y = 0 হয়।',
    },
    {
      id: 'kme-4',
      question: 'কোনো প্রাসের H = R হলে নিক্ষেপণ কোণ কত?',
      options: ['45°', '60°', '75.96°', '30°'],
      correctIndex: 2,
      explanation: 'tan θ = 4H/R = 4 ⇒ θ ≈ 75.96°।',
    },
    {
      id: 'kme-5',
      question: 'আনত তলের ঢাল β = 20° হলে উপরে নিক্ষেপের সর্বোচ্চ পাল্লার কোণ কত?',
      options: ['45°', '35°', '55°', '25°'],
      correctIndex: 1,
      explanation: 'θ_opt,up = 45° − β/2 = 45° − 10° = 35°।',
    },
    {
      id: 'kme-6',
      question: 'বায়ুশূন্য স্থানে একই উচ্চতা থেকে একটি লোহার বল ও পালক একসাথে ছাড়লে—',
      options: ['লোহার বল আগে পড়ে', 'পালক আগে পড়ে', 'একসাথে ভূমিতে পড়ে', 'পালক ভেসে থাকে'],
      correctIndex: 2,
      explanation: 'বায়ুর বাধা না থাকলে সবার ত্বরণ সমান (g), তাই একসাথে পড়ে।',
    },
    {
      id: 'kme-7',
      question: '72 km/h বেগের গাড়ি 4 m/s² মন্দনে থামতে কত দূরত্ব অতিক্রম করবে?',
      options: ['25 m', '50 m', '100 m', '18 m'],
      correctIndex: 1,
      explanation: 'u = 20 m/s ⇒ s = u²/(2a) = 400/8 = 50 m।',
    },
    {
      id: 'kme-8',
      question: 'সুষম বৃত্তাকার গতিতে বেগ ও ত্বরণ ভেক্টরের মধ্যবর্তী কোণ সর্বদা কত?',
      options: ['0°', '45°', '90°', '180°'],
      correctIndex: 2,
      explanation: 'স্পর্শক বেগ ও কেন্দ্রমুখী ত্বরণ সর্বদা পরস্পর লম্ব (90°)।',
    },
    {
      id: 'kme-9',
      question: 'বৃত্তাকার পথে ঘূর্ণায়মান পাথরের সুতা হঠাৎ ছিঁড়ে গেলে এটি কোন পথে যাবে?',
      options: ['কেন্দ্রের দিকে', 'ব্যাসার্ধ বরাবর বাইরে', 'স্পর্শক বরাবর সরলপথে', 'সর্পিল পথে'],
      correctIndex: 2,
      explanation: 'কেন্দ্রমুখী বল শূন্য হলে জড়তার কারণে স্পর্শক বরাবর সরলপথে ছুটে যায়।',
    },
    {
      id: 'kme-10',
      question: 'উল্লম্ব বৃত্তাকার লুপ পূর্ণ করতে নিচের বিন্দুতে ন্যূনতম বেগ কত?',
      options: ['√(gR)', '√(2gR)', '√(3gR)', '√(5gR)'],
      correctIndex: 3,
      explanation: 'শীর্ষে v_top ≥ √(gR) বজায় রাখতে নিচে v₀ ≥ √(5gR) হতে হয়।',
    },
    {
      id: 'kme-11',
      question: 'সংকট বেগে উল্লম্ব লুপের নিচের বিন্দুতে যাত্রী কত G-বল অনুভব করেন?',
      options: ['2g', '4g', '5g', '6g'],
      correctIndex: 3,
      explanation: 'N_bottom = m(5gR/R + g) = 6mg ⇒ 6g।',
    },
    {
      id: 'kme-12',
      question: 'কোনো বস্তুর বেগ v⃗ ও ত্বরণ a⃗ পরস্পর লম্ব হলে কী পরিবর্তিত হয় না?',
      options: ['দিক', 'দ্রুতি', 'সরণ', 'কোণ'],
      correctIndex: 1,
      explanation: 'স্পর্শক ত্বরণ শূন্য হওয়ায় দ্রুতির মান স্থির থাকে।',
    },
    {
      id: 'kme-13',
      question: 'স্থির অবস্থা থেকে মুক্তভাবে পড়া বস্তু প্রথম 3 s-এ কত দূরত্ব পড়বে? (g = 9.8 m/s²)',
      options: ['29.4 m', '44.1 m', '88.2 m', '19.6 m'],
      correctIndex: 1,
      explanation: 'h = ½ × 9.8 × 9 = 44.1 m।',
    },
    {
      id: 'kme-14',
      question: 'কৌণিক বেগ (ω) স্থির রেখে ব্যাসার্ধ দ্বিগুণ করলে কেন্দ্রমুখী ত্বরণ—',
      options: ['অর্ধেক হবে', 'সমান থাকবে', 'দ্বিগুণ হবে', 'চারগুণ হবে'],
      correctIndex: 2,
      explanation: 'aᶜ = ω²r হওয়ায় ω স্থির থাকলে aᶜ ∝ r।',
    },
    {
      id: 'kme-15',
      question: 'প্রাসের গতিতে বায়ুর বাধা থাকলে গতিপথটি কেমন হয়?',
      options: ['সম্পূর্ণ প্রতিসম প্যারাবোলা', 'অপ্রতিসম ও পাল্লা কম', 'বৃত্তাকার', 'সরলরেখা'],
      correctIndex: 1,
      explanation: 'ড্র্যাগ বলের কারণে অবরোহী অংশ বেশি খাড়া ও পাল্লা হ্রাস পায়।',
    },
  ],
};

export const KINEMATICS_SUMMARY_SECTIONS = [
  {
    title: 'সমত্বরণে গতির মূল ৫টি সমীকরণ',
    latex: 'v = u + at, \\quad s = ut + \\frac{1}{2}at^2, \\quad v^2 = u^2 + 2as, \\quad s_n = u + \\frac{a}{2}(2n-1)',
    note: 'যে কোনো ৩টি রাশি জানা থাকলে বাকি ২টি নির্ণয় করা যায়। SI একক (m, s, m/s, m/s²) নিশ্চিত করুন।',
  },
  {
    title: 'বুলেট ও তক্তার শর্টকাট সূত্র',
    latex: 'N = \\frac{n^2}{2n - 1}, \\qquad s_2 = \\frac{s_1}{3} \\text{ (বেগ অর্ধেক হলে)}',
    note: '১টি তক্তা ভেদ করতে বেগের 1/n অংশ হারালে সম্পূর্ণ থামতে মোট N সংখ্যক তক্তা লাগে।',
  },
  {
    title: 'বাউন্সিং বল (প্রত্যাবর্তন গুণাঙ্ক e)',
    latex: 'h_n = e^{2n}h, \\qquad S = h\\frac{1+e^2}{1-e^2}, \\qquad T = \\sqrt{\\frac{2h}{g}}\\left(\\frac{1+e}{1-e}\\right)',
    note: 'প্রথম বাউন্সের উচ্চতা থেকে সরাসরি e = √(h₁/h) বের করা যায়।',
  },
  {
    title: 'সেতু, কূপ ও শব্দের সময়',
    latex: 'T = \\sqrt{\\frac{2h}{g}} + \\frac{h}{v_s}, \\qquad -h = ut - \\frac{1}{2}gt^2',
    note: 'সেতু থেকে খাড়া উপরে ছুড়লে নিচের দিক ঋণাত্মক (−h) ধরে সমাধান করলে ভুল হয় না।',
  },
  {
    title: 'প্রাস ও আনত তলে প্রাসের গতি',
    latex: 'y = bx - cx^2, \\qquad \\theta_{\\text{opt}} = 45^\\circ \\mp \\frac{\\beta}{2}, \\qquad T = \\frac{2v_0\\sin\\theta}{g\\cos\\beta}',
    note: 'উপরে ছুড়লে 45° − β/2 এবং নিচে ছুড়লে 45° + β/2 কোণে সর্বোচ্চ পাল্লা পাওয়া যায়।',
  },
  {
    title: 'সুষম বৃত্তাকার গতি ও উল্লম্ব লুপ',
    latex: 'a_c = \\frac{v^2}{r} = \\omega^2 r, \\qquad v_{\\min} = \\sqrt{5gR}, \\qquad N_{\\text{bottom}} = 6mg',
    note: 'লুপে v₀ < √(5gR) হলে N = 0 অবস্থায় কার্ট ট্র্যাক ছেড়ে প্যারাবোলিক পথে পড়ে যায়।',
  },
];

export const KINEMATICS_BADGES = [
  {
    id: 'badge-solver-5',
    title: 'অঙ্ক সাধক',
    desc: 'কমপক্ষে ৫টি গতিবিদ্যা অঙ্ক সমাধান বুঝে চিহ্নিত করুন।',
    color: 'from-sky-500 to-cyan-500',
  },
  {
    id: 'badge-solver-20',
    title: '২০ অঙ্ক বিজয়ী',
    desc: '২০টি বোর্ড ও ভর্তি মানের গতিবিদ্যা অঙ্ক সম্পন্ন করুন।',
    color: 'from-emerald-500 to-teal-500',
  },
  {
    id: 'badge-exam-pass',
    title: 'গতিবিদ্যা যোদ্ধা',
    desc: 'গতিবিদ্যা মাস্টার এক্সামে ৭০%+ নম্বর অর্জন করুন।',
    color: 'from-amber-500 to-orange-500',
  },
  {
    id: 'badge-exam-gold',
    title: 'গতিবিদ্যা চ্যাম্পিয়ন',
    desc: 'মাস্টার এক্সামে ৯০%+ পেয়ে গোল্ড শিল্ড অর্জন করুন।',
    color: 'from-violet-500 to-rose-500',
  },
];

export const KINEMATICS_CHAPTER_LAB_IDS = [
  'equations-of-motion',
  'free-fall-air-vacuum',
  'chase-meeting-kinematics',
  'projectile-motion',
  'projectile-3d-arena',
  'inclined-projectile-3d',
  'indoor-drone-3d-kinematics',
  'circular-centripetal-acceleration',
  'vertical-loop-coaster-3d',
];
