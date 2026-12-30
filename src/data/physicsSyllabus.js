/**
 * NCTB HSC Physics Syllabus Data Module (1st & 2nd Paper)
 * Contains 2 papers × 10 chapters × 3 core topics = 60 structured topics.
 * Formulas use clean HTML (<sup>, <sub>) and Unicode math symbols — zero raw LaTeX.
 */

export const physicsSyllabus = [
  {
    id: 'physics-1',
    title: 'পদার্থবিজ্ঞান ১ম পত্র',
    chapters: [
      {
        id: 'p1-ch1',
        chapterNumber: 1,
        title: 'ভৌত জগৎ ও পরিমাপ',
        topics: [
          {
            id: 'vernier-calipers-measurement',
            title: 'ভার্নিয়ার স্কেলে দৈর্ঘ্য পরিমাপ',
            formulaHtml: 'L = M + V × VC',
            shortDesc: 'প্রধান স্কেল ও ভার্নিয়ার সমপাতন ব্যবহার করে সূক্ষ্ম দৈর্ঘ্য নির্ণয়ের পদ্ধতি শেখায়।',
            variables: [
              { symbol: 'M', name: 'প্রধান স্কেল পাঠ', unit: 'mm', min: 0, max: 100, defaultVal: 24 },
              { symbol: 'V', name: 'ভার্নিয়ার সমপাতন', unit: 'ঘর', min: 0, max: 10, defaultVal: 6 },
              { symbol: 'VC', name: 'ভার্নিয়ার ধ্রুবক', unit: 'mm', min: 0.01, max: 0.1, defaultVal: 0.05 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'screw-gauge-thickness',
            title: 'স্ক্রু গজ দিয়ে বেধ নির্ণয়',
            formulaHtml: 'd = L + C × LC − e',
            shortDesc: 'তার বা পাতলা পাতের অতি সূক্ষ্ম ব্যাস ও যান্ত্রিক ত্রুটি সংশোধন করার নিয়ম বোঝায়।',
            variables: [
              { symbol: 'L', name: 'রৈখিক স্কেল পাঠ', unit: 'mm', min: 0, max: 20, defaultVal: 2 },
              { symbol: 'C', name: 'বৃত্তাকার স্কেল পাঠ', unit: 'ঘর', min: 0, max: 100, defaultVal: 35 },
              { symbol: 'LC', name: 'লঘিষ্ঠ গণন', unit: 'mm', min: 0.005, max: 0.02, defaultVal: 0.01 },
              { symbol: 'e', name: 'শূন্য ত্রুটি', unit: 'mm', min: -0.05, max: 0.05, defaultVal: 0 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'percentage-error-analysis',
            title: 'পরিমাপে শতকরা ত্রুটি',
            formulaHtml: 'ε = (Δx / x) × 100%',
            shortDesc: 'কোনো পরীক্ষামূলক পরিমাপের আপেক্ষিক ও শতকরা অনিশ্চয়তা মূল্যায়ন করতে শেখায়।',
            variables: [
              { symbol: 'Δx', name: 'পরম ত্রুটি', unit: 'm', min: 0.001, max: 1, defaultVal: 0.05 },
              { symbol: 'x', name: 'পরিমাপকৃত মান', unit: 'm', min: 0.5, max: 100, defaultVal: 10 },
            ],
            hasLiveLab: false,
          },
        ],
      },
      {
        id: 'p1-ch2',
        chapterNumber: 2,
        title: 'ভেক্টর',
        topics: [
          {
            id: 'parallelogram-law-vectors',
            title: 'ভেক্টরের লব্ধি ও নদী-নৌকা',
            formulaHtml: 'R = √(P<sup>2</sup> + Q<sup>2</sup> + 2PQ cos α)',
            shortDesc: 'সামান্তরিক সূত্রের মাধ্যমে ভেক্টর লব্ধি ও নদী-নৌকার আপেক্ষিক বেগ বিশ্লেষণ শেখায়।',
            variables: [
              { symbol: 'P', name: 'প্রথম ভেক্টরের মান', unit: 'N', min: 1, max: 20, defaultVal: 10 },
              { symbol: 'Q', name: 'দ্বিতীয় ভেক্টরের মান', unit: 'N', min: 1, max: 20, defaultVal: 12 },
              { symbol: 'α', name: 'মধ্যবর্তী কোণ', unit: '°', min: 0, max: 180, defaultVal: 60 },
            ],
            hasLiveLab: true,
          },
          {
            id: 'vector-dot-product',
            title: 'ভেক্টরের স্কেলার (ডট) গুণন',
            formulaHtml: 'A·B = AB cos θ',
            shortDesc: 'দুটি ভেক্টরের ডট গুণফলের মাধ্যমে মধ্যবর্তী কোণ ও অভিক্ষেপ নির্ণয়ের ধারণা দেয়।',
            variables: [
              { symbol: 'A', name: 'প্রথম ভেক্টরের মান', unit: 'একক', min: 1, max: 40, defaultVal: 8 },
              { symbol: 'B', name: 'দ্বিতীয় ভেক্টরের মান', unit: 'একক', min: 1, max: 40, defaultVal: 6 },
              { symbol: 'θ', name: 'মধ্যবর্তী কোণ', unit: '°', min: 0, max: 180, defaultVal: 45 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'river-boat-velocity',
            title: 'নদী ও নৌকার আপেক্ষিক বেগ',
            formulaHtml: 't = d / (v sin α)',
            shortDesc: 'স্রোতের বিপরীতে বা কোণ করে নৌকা চালিয়ে সর্বনিম্ন সময়ে ও সোজাসুজি নদী পারাপার ব্যাখ্যা করে।',
            variables: [
              { symbol: 'd', name: 'নদীর প্রস্থ', unit: 'm', min: 50, max: 2000, defaultVal: 400 },
              { symbol: 'v', name: 'নৌকার বেগ', unit: 'm/s', min: 2, max: 25, defaultVal: 8 },
              { symbol: 'α', name: 'স্রোতের সাথে কোণ', unit: '°', min: 15, max: 165, defaultVal: 90 },
            ],
            hasLiveLab: false,
          },
        ],
      },
      {
        id: 'p1-ch3',
        chapterNumber: 3,
        title: 'গতিবিদ্যা',
        topics: [
          {
            id: 'equations-of-motion',
            title: 'সমত্বরণে গতির সমীকরণ',
            formulaHtml: 's = ut + ½at<sup>2</sup>',
            shortDesc: 'আদিবেগ, ত্বরণ ও সময়ের সাথে সরলরৈখিক অতিক্রান্ত দূরত্বের সম্পর্ক বিশ্লেষণ করে।',
            variables: [
              { symbol: 'u', name: 'আদিবেগ', unit: 'm/s', min: 0, max: 40, defaultVal: 5 },
              { symbol: 'a', name: 'ত্বরণ', unit: 'm/s²', min: -10, max: 20, defaultVal: 4 },
              { symbol: 't', name: 'সময়', unit: 's', min: 1, max: 30, defaultVal: 6 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'projectile-motion',
            title: 'প্রাসের গতি ও পাল্লা',
            formulaHtml: 'R = (v<sub>0</sub><sup>2</sup> sin 2θ<sub>0</sub>) / g',
            shortDesc: 'নিক্ষেপণ কোণ ও আদিবেগের ওপর প্রাসের সর্বাধিক উচ্চতা ও আনুভূমিক পাল্লার নির্ভরতা শেখায়।',
            variables: [
              { symbol: 'v₀', name: 'নিক্ষেপণ বেগ', unit: 'm/s', min: 10, max: 50, defaultVal: 30 },
              { symbol: 'θ₀', name: 'নিক্ষেপণ কোণ', unit: '°', min: 15, max: 85, defaultVal: 45 },
              { symbol: 'g', name: 'অভিকর্ষজ ত্বরণ', unit: 'm/s²', min: 1.62, max: 9.8, defaultVal: 9.8 },
            ],
            hasLiveLab: true,
          },
          {
            id: 'circular-centripetal-acceleration',
            title: 'বৃত্তীয় গতি ও কেন্দ্রমুখী ত্বরণ',
            formulaHtml: 'a<sub>c</sub> = v<sup>2</sup> / r = ω<sup>2</sup>r',
            shortDesc: 'সমদ্রুতিতে বৃত্তাকার পথে ঘূর্ণায়মান বস্তুর কেন্দ্রমুখী ত্বরণের মান নির্ণয় করে।',
            variables: [
              { symbol: 'v', name: 'রৈখিক দ্রুতি', unit: 'm/s', min: 1, max: 50, defaultVal: 12 },
              { symbol: 'r', name: 'বৃত্তাকার পথের ব্যাসার্ধ', unit: 'm', min: 0.5, max: 25, defaultVal: 4 },
            ],
            hasLiveLab: false,
          },
        ],
      },
      {
        id: 'p1-ch4',
        chapterNumber: 4,
        title: 'নিউটোনিয়ান বলবিদ্যা',
        topics: [
          {
            id: 'newtons-second-law',
            title: 'নিউটনের গতির দ্বিতীয় সূত্র',
            formulaHtml: 'F = ma = Δp / Δt',
            shortDesc: 'প্রযুক্ত বল, ভর এবং ভরবেগের পরিবর্তনের হারের মধ্যকার মৌলিক সম্পর্ক বোঝায়।',
            variables: [
              { symbol: 'm', name: 'বস্তুর ভর', unit: 'kg', min: 0.5, max: 100, defaultVal: 10 },
              { symbol: 'a', name: 'সৃষ্ট ত্বরণ', unit: 'm/s²', min: 0.5, max: 30, defaultVal: 5 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'conservation-of-momentum',
            title: 'রৈখিক ভরবেগের সংরক্ষণ সূত্র',
            formulaHtml: 'm<sub>1</sub>u<sub>1</sub> + m<sub>2</sub>u<sub>2</sub> = m<sub>1</sub>v<sub>1</sub> + m<sub>2</sub>v<sub>2</sub>',
            shortDesc: 'দুটি বস্তুর সংঘর্ষের আগে ও পরে মোট ভরবেগ অপরিবর্তিত থাকার নীতি দেখায়।',
            variables: [
              { symbol: 'm₁', name: 'প্রথম বস্তুর ভর', unit: 'kg', min: 1, max: 20, defaultVal: 5 },
              { symbol: 'u₁', name: 'প্রথম বস্তুর আদিবেগ', unit: 'm/s', min: 0, max: 20, defaultVal: 8 },
              { symbol: 'm₂', name: 'দ্বিতীয় বস্তুর ভর', unit: 'kg', min: 1, max: 20, defaultVal: 4 },
              { symbol: 'u₂', name: 'দ্বিতীয় বস্তুর আদিবেগ', unit: 'm/s', min: -10, max: 10, defaultVal: 0 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'banking-of-roads',
            title: 'ঘর্ষণ, আনত তল ও রাস্তার ব্যাংকিং',
            formulaHtml: 'tan θ = v<sup>2</sup> / (rg)  ;  a = g(sin θ − μ cos θ)',
            shortDesc: 'আনত তলে ঘর্ষণ বল, স্থির সাম্যাবস্থা এবং বাঁকা রাস্তায় নিরাপদ ব্যাংকিং কোণ বিশ্লেষণ শেখায়।',
            variables: [
              { symbol: 'θ', name: 'আনত কোণ / ব্যাংকিং কোণ', unit: '°', min: 0, max: 60, defaultVal: 30 },
              { symbol: 'μ', name: 'ঘর্ষণ গুণাঙ্ক', unit: 'এককহীন', min: 0, max: 0.8, defaultVal: 0.3 },
              { symbol: 'v', name: 'গাড়ির বেগ', unit: 'm/s', min: 5, max: 40, defaultVal: 18 },
              { symbol: 'r', name: 'বাঁকের ব্যাসার্ধ', unit: 'm', min: 20, max: 150, defaultVal: 80 },
            ],
            hasLiveLab: true,
          },
        ],
      },
      {
        id: 'p1-ch5',
        chapterNumber: 5,
        title: 'কাজ, শক্তি ও ক্ষমতা',
        topics: [
          {
            id: 'work-done-by-force',
            title: 'বল দ্বারা কৃতকাজ',
            formulaHtml: 'W = Fs cos θ',
            shortDesc: 'বল ও সরণের মধ্যবর্তী কোণ অনুযায়ী ধনাত্মক, ঋণাত্মক ও শূন্য কাজের ধারণা দেয়।',
            variables: [
              { symbol: 'F', name: 'প্রযুক্ত বল', unit: 'N', min: 1, max: 200, defaultVal: 40 },
              { symbol: 's', name: 'সরণ', unit: 'm', min: 1, max: 50, defaultVal: 10 },
              { symbol: 'θ', name: 'বল ও সরণের কোণ', unit: '°', min: 0, max: 180, defaultVal: 30 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'kinetic-and-potential-energy',
            title: 'গতিশক্তি ও বিভবশক্তির সংরক্ষণ',
            formulaHtml: 'E = ½mv<sup>2</sup> + mgh',
            shortDesc: 'মুক্তভাবে পড়ন্ত বস্তুর ক্ষেত্রে বিভবশক্তি ও গতিশক্তির পারস্পরিক রূপান্তর প্রদর্শন করে।',
            variables: [
              { symbol: 'm', name: 'বস্তুর ভর', unit: 'kg', min: 1, max: 50, defaultVal: 5 },
              { symbol: 'v', name: 'বস্তুর বেগ', unit: 'm/s', min: 0, max: 40, defaultVal: 10 },
              { symbol: 'h', name: 'ভূমি থেকে উচ্চতা', unit: 'm', min: 0, max: 100, defaultVal: 20 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'power-and-efficiency',
            title: 'ক্ষমতা ও যন্ত্রের কর্মদক্ষতা',
            formulaHtml: 'η = (P<sub>out</sub> / P<sub>in</sub>) × 100%',
            shortDesc: 'প্রদত্ত ক্ষমতার বিপরীতে কার্যকর ক্ষমতা ও কর্মদক্ষতার শতকরা হিসাব শেখায়।',
            variables: [
              { symbol: 'P_out', name: 'লভ্য কার্যকর ক্ষমতা', unit: 'W', min: 10, max: 5000, defaultVal: 750 },
              { symbol: 'P_in', name: 'মোট প্রদত্ত ক্ষমতা', unit: 'W', min: 50, max: 5000, defaultVal: 1000 },
            ],
            hasLiveLab: false,
          },
        ],
      },
      {
        id: 'p1-ch6',
        chapterNumber: 6,
        title: 'মহাকর্ষ ও অভিকর্ষ',
        topics: [
          {
            id: 'newtons-law-of-gravitation',
            title: 'নিউটনের মহাকর্ষ সূত্র',
            formulaHtml: 'F = G (m<sub>1</sub>m<sub>2</sub> / r<sup>2</sup>)',
            shortDesc: 'দুটি ভরযুক্ত বস্তুর মধ্যবর্তী মহাকর্ষীয় আকর্ষণ বল ও দূরত্বের ব্যস্তানুপাতিক সম্পর্ক দেখায়।',
            variables: [
              { symbol: 'm₁', name: 'প্রথম ভর', unit: 'kg', min: 10, max: 1000, defaultVal: 100 },
              { symbol: 'm₂', name: 'দ্বিতীয় ভর', unit: 'kg', min: 10, max: 1000, defaultVal: 200 },
              { symbol: 'r', name: 'কেন্দ্রদ্বয়ের দূরত্ব', unit: 'm', min: 1, max: 50, defaultVal: 5 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'escape-velocity',
            title: 'মুক্তিবেগ',
            formulaHtml: 'v<sub>e</sub> = √(2GM / R) = √(2gR)',
            shortDesc: 'কোনো গ্রহ বা পৃথিবীর অভিকর্ষ ক্ষেত্র ছেড়ে বের হয়ে যাওয়ার ন্যূনতম বেগ নির্ণয় করে।',
            variables: [
              { symbol: 'g', name: 'অভিকর্ষজ ত্বরণ', unit: 'm/s²', min: 1.6, max: 25, defaultVal: 9.8 },
              { symbol: 'R', name: 'গ্রহের ব্যাসার্ধ', unit: 'km', min: 1000, max: 70000, defaultVal: 6400 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'orbital-velocity-satellite',
            title: 'মুক্তিবেগ ও কৃত্রিম উপগ্রহ',
            formulaHtml: 'v<sub>e</sub> = √(2GM / R)  |  T = 2π√((R + h)<sup>3</sup> / GM)',
            shortDesc: 'উৎক্ষেপণ বেগ ও উচ্চতা পরিবর্তনের সাথে মুক্তিবেগ, কক্ষীয় বেগ, ভূ-স্থির কক্ষপথ ও পর্যায়কাল বিশ্লেষণ করে।',
            variables: [
              { symbol: 'v', name: 'উৎক্ষেপণ বেগ', unit: 'km/s', min: 3, max: 12.5, defaultVal: 7.6 },
              { symbol: 'h', name: 'ভূপৃষ্ঠ থেকে উচ্চতা', unit: 'km', min: 200, max: 36000, defaultVal: 500 },
            ],
            hasLiveLab: true,
          },
        ],
      },
      {
        id: 'p1-ch7',
        chapterNumber: 7,
        title: 'পদার্থের গাঠনিক ধর্ম',
        topics: [
          {
            id: 'youngs-modulus',
            title: 'ইয়ংয়ের গুণাঙ্ক ও স্থিতিস্থাপকতা',
            formulaHtml: 'Y = (F / A) / (ΔL / L) = FL / (AΔL)',
            shortDesc: 'পীড়ন ও দৈর্ঘ্য বিকৃতির অনুপাত দিয়ে কঠিন পদার্থের স্থিতিস্থাপকতা পরিমাপ শেখায়।',
            variables: [
              { symbol: 'F', name: 'প্রযুক্ত বল', unit: 'N', min: 10, max: 500, defaultVal: 100 },
              { symbol: 'L', name: 'আদি দৈর্ঘ্য', unit: 'm', min: 0.5, max: 5, defaultVal: 2 },
              { symbol: 'ΔL', name: 'দৈর্ঘ্য বৃদ্ধি', unit: 'mm', min: 0.1, max: 10, defaultVal: 1 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'surface-tension-capillarity',
            title: 'পৃষ্ঠটান ও কৈশিক নলে তরলের উচ্চতা',
            formulaHtml: 'T = (hrρg) / (2 cos θ)',
            shortDesc: 'সরু কৈশিক নলে তরল উঠে আসা বা নেমে যাওয়ার সাথে পৃষ্ঠটানের সম্পর্ক দেখায়।',
            variables: [
              { symbol: 'h', name: 'তরলের উচ্চতা', unit: 'mm', min: 1, max: 100, defaultVal: 30 },
              { symbol: 'r', name: 'নলের ব্যাসার্ধ', unit: 'mm', min: 0.1, max: 2, defaultVal: 0.5 },
              { symbol: 'θ', name: 'স্পর্শ কোণ', unit: '°', min: 0, max: 80, defaultVal: 0 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'stokes-law-viscosity',
            title: 'স্টোকসের সূত্র ও প্রান্তিক বেগ',
            formulaHtml: 'F = 6πηrv',
            shortDesc: 'সান্দ্র তরলের ভেতর দিয়ে গতিশীল গোলকাকার বস্তুর ওপর বাধাদানকারী বল নির্ণয় করে।',
            variables: [
              { symbol: 'η', name: 'সান্দ্রতা গুণাঙ্ক', unit: 'Pa·s', min: 0.001, max: 2, defaultVal: 0.9 },
              { symbol: 'r', name: 'গোলকের ব্যাসার্ধ', unit: 'mm', min: 0.5, max: 15, defaultVal: 2 },
              { symbol: 'v', name: 'প্রান্তিক বেগ', unit: 'm/s', min: 0.05, max: 5, defaultVal: 0.5 },
            ],
            hasLiveLab: false,
          },
        ],
      },
      {
        id: 'p1-ch8',
        chapterNumber: 8,
        title: 'পর্যাবৃত্ত গতি',
        topics: [
          {
            id: 'simple-harmonic-motion',
            title: 'সরল ছন্দিত স্পন্দনের সমীকরণ',
            formulaHtml: 'x = A sin(ωt + δ)',
            shortDesc: 'বিস্তার, কৌণিক কম্পাঙ্ক ও দশা কোণের ওপর স্পন্দনরত কণার সরণ নির্ণয় বোঝায়।',
            variables: [
              { symbol: 'A', name: 'বিস্তার', unit: 'cm', min: 1, max: 30, defaultVal: 10 },
              { symbol: 'ω', name: 'কৌণিক কম্পাঙ্ক', unit: 'rad/s', min: 0.5, max: 15, defaultVal: 3.14 },
              { symbol: 'δ', name: 'আদি দশা কোণ', unit: '°', min: 0, max: 360, defaultVal: 0 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'simple-pendulum',
            title: 'সরল দোলকের দোলনকাল',
            formulaHtml: 'T = 2π√(L / g)',
            shortDesc: 'কার্যকর দৈর্ঘ্য, ভর, আদি কোণ ও অভিকর্ষজ ত্বরণের পরিবর্তনে সরল দোলকের দোলনকাল ও শক্তির সংরক্ষণশীলতা দেখায়।',
            variables: [
              { symbol: 'L', name: 'কার্যকর দৈর্ঘ্য', unit: 'm', min: 0.5, max: 3, defaultVal: 1.5 },
              { symbol: 'm', name: 'ববের ভর', unit: 'kg', min: 0.5, max: 5, defaultVal: 2 },
              { symbol: 'θ₀', name: 'আদি কোণ', unit: '°', min: 5, max: 45, defaultVal: 30 },
              { symbol: 'g', name: 'অভিকর্ষজ ত্বরণ', unit: 'm/s²', min: 1.62, max: 24.8, defaultVal: 9.8 },
            ],
            hasLiveLab: true,
          },
          {
            id: 'spring-mass-oscillation',
            title: 'স্প্রিং-ভর সিস্টেমের কম্পন',
            formulaHtml: 'T = 2π√(m / k)',
            shortDesc: 'স্প্রিং ধ্রুবক ও ঝুলন্ত ভরের ওপর উল্লম্ব বা আনুভূমিক স্প্রিংয়ের দোলনকাল ব্যাখ্যা করে।',
            variables: [
              { symbol: 'm', name: 'ঝুলন্ত ভর', unit: 'kg', min: 0.1, max: 20, defaultVal: 2 },
              { symbol: 'k', name: 'স্প্রিং ধ্রুবক', unit: 'N/m', min: 10, max: 500, defaultVal: 100 },
            ],
            hasLiveLab: false,
          },
        ],
      },
      {
        id: 'p1-ch9',
        chapterNumber: 9,
        title: 'তরঙ্গ',
        topics: [
          {
            id: 'wave-velocity-equation',
            title: 'তরঙ্গ বেগ, কম্পাঙ্ক ও তরঙ্গদৈর্ঘ্য',
            formulaHtml: 'v = fλ',
            shortDesc: 'মাধ্যমের তরঙ্গ বেগের সাথে কম্পাঙ্ক ও তরঙ্গদৈর্ঘ্যের মৌলিক সম্পর্ক প্রদর্শন করে।',
            variables: [
              { symbol: 'f', name: 'কম্পাঙ্ক', unit: 'Hz', min: 20, max: 2000, defaultVal: 440 },
              { symbol: 'λ', name: 'তরঙ্গদৈর্ঘ্য', unit: 'm', min: 0.1, max: 20, defaultVal: 0.78 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'sound-intensity-decibel',
            title: 'শব্দের তীব্রতা লেভেল (ডেসিবেল)',
            formulaHtml: 'β = 10 log<sub>10</sub>(I / I<sub>0</sub>)',
            shortDesc: 'শব্দের প্রকৃত তীব্রতাকে লগারিদমিক ডেসিবেল স্কেলে পরিমাপ করার পদ্ধতি শেখায়।',
            variables: [
              { symbol: 'I', name: 'শব্দের তীব্রতা', unit: 'W/m²', min: 1e-12, max: 1, defaultVal: 1e-6 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'beats-frequency',
            title: 'স্থির তরঙ্গ ও ডপলার ক্রিয়া',
            formulaHtml: 'y = 2A sin(kx) cos(ωt)  |  f′ = f(v ± v<sub>0</sub>) / (v ∓ v<sub>s</sub>)',
            shortDesc: 'স্থির তরঙ্গের নিস্পন্দ-সুস্পন্দ বিন্দু, বীট ও গতিশীল উৎসের ডপলার ক্রিয়ার কম্পাঙ্ক পরিবর্তন প্রদর্শন করে।',
            variables: [
              { symbol: 'n', name: 'হারমোনিক সংখ্যা', unit: '', min: 1, max: 4, defaultVal: 2 },
              { symbol: 'vₛ', name: 'উৎসের বেগ', unit: 'm/s', min: 0, max: 250, defaultVal: 110 },
            ],
            hasLiveLab: true,
          },
        ],
      },
      {
        id: 'p1-ch10',
        chapterNumber: 10,
        title: 'আদর্শ গ্যাস ও গ্যাসের গতিতত্ত্ব',
        topics: [
          {
            id: 'ideal-gas-law',
            title: 'আদর্শ গ্যাসের সমন্বয় সূত্র',
            formulaHtml: 'PV = nRT',
            shortDesc: 'গ্যাসের চাপ, আয়তন, মোল সংখ্যা ও পরম তাপমাত্রার আন্তঃসম্পর্ক বিশ্লেষণ করে।',
            variables: [
              { symbol: 'n', name: 'মোল সংখ্যা', unit: 'mol', min: 0.5, max: 10, defaultVal: 1 },
              { symbol: 'T', name: 'পরম তাপমাত্রা', unit: 'K', min: 100, max: 800, defaultVal: 300 },
              { symbol: 'V', name: 'আয়তন', unit: 'L', min: 1, max: 100, defaultVal: 22.4 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'rms-gas-velocity',
            title: 'গ্যাস অণুর মূল গড় বর্গবেগ (RMS)',
            formulaHtml: 'c = √(3RT / M)',
            shortDesc: 'তাপমাত্রা ও মোলার ভরের সাপেক্ষে গ্যাস অণুসমূহের গড় গতিবেগ নির্ণয় করতে শেখায়।',
            variables: [
              { symbol: 'T', name: 'তাপমাত্রা', unit: 'K', min: 100, max: 1000, defaultVal: 300 },
              { symbol: 'M', name: 'মোলার ভর', unit: 'g/mol', min: 2, max: 64, defaultVal: 32 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'relative-humidity-dewpoint',
            title: 'আপেক্ষিক আর্দ্রতা',
            formulaHtml: 'R = (f / F) × 100%',
            shortDesc: 'শিশিরাঙ্ক ও বায়ুর তাপমাত্রায় সম্পৃক্ত জলীয়বাষ্প চাপ থেকে আর্দ্রতা নির্ণয়ের নিয়ম বোঝায়।',
            variables: [
              { symbol: 'f', name: 'শিশিরাঙ্কে বাষ্পচাপ', unit: 'mmHg', min: 1, max: 50, defaultVal: 15 },
              { symbol: 'F', name: 'বায়ুর তাপমাত্রায় সম্পৃক্ত চাপ', unit: 'mmHg', min: 5, max: 60, defaultVal: 25 },
            ],
            hasLiveLab: false,
          },
        ],
      },
    ],
  },
  {
    id: 'physics-2',
    title: 'পদার্থবিজ্ঞান ২য় পত্র',
    chapters: [
      {
        id: 'p2-ch1',
        chapterNumber: 1,
        title: 'তাপগতিবিদ্যা',
        topics: [
          {
            id: 'first-law-thermodynamics',
            title: 'তাপগতিবিদ্যার প্রথম সূত্র',
            formulaHtml: 'ΔQ = ΔU + ΔW',
            shortDesc: 'প্রদত্ত তাপ কীভাবে অভ্যন্তরীণ শক্তি বৃদ্ধি এবং বাহ্যিক কাজে ব্যয় হয় তা ব্যাখ্যা করে।',
            variables: [
              { symbol: 'ΔU', name: 'অভ্যন্তরীণ শক্তির পরিবর্তন', unit: 'J', min: -500, max: 2000, defaultVal: 600 },
              { symbol: 'ΔW', name: 'কৃতকাজ', unit: 'J', min: -500, max: 2000, defaultVal: 400 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'carnot-engine-efficiency',
            title: 'কার্নো ইঞ্জিন ও এনট্রপি',
            formulaHtml: 'η = (1 − T<sub>2</sub> / T<sub>1</sub>) × 100%  |  ΔS = ΔQ / T',
            shortDesc: 'তাপ উৎস ও গ্রাহকের তাপমাত্রা পরিবর্তনে কার্নো চক্রের ৪টি ধাপ, P–V লেখচিত্র, কর্মদক্ষতা ও এনট্রপির পরিবর্তন দেখায়।',
            variables: [
              { symbol: 'T₁', name: 'তাপ উৎসের তাপমাত্রা', unit: 'K', min: 400, max: 1000, defaultVal: 700 },
              { symbol: 'T₂', name: 'তাপ গ্রাহকের তাপমাত্রা', unit: 'K', min: 150, max: 380, defaultVal: 300 },
            ],
            hasLiveLab: true,
          },
          {
            id: 'entropy-change',
            title: 'এনট্রপির পরিবর্তন',
            formulaHtml: 'ΔS = ΔQ / T',
            shortDesc: 'সমোষ্ণ বা অবস্থার পরিবর্তনের সময় তাপগতীয় বিশৃঙ্খলার পরিমাপ নির্ণয় করে।',
            variables: [
              { symbol: 'ΔQ', name: 'শোষিত বা বর্জিত তাপ', unit: 'J', min: 100, max: 50000, defaultVal: 3360 },
              { symbol: 'T', name: 'পরম তাপমাত্রা', unit: 'K', min: 200, max: 600, defaultVal: 273 },
            ],
            hasLiveLab: false,
          },
        ],
      },
      {
        id: 'p2-ch2',
        chapterNumber: 2,
        title: 'স্থির তড়িৎ',
        topics: [
          {
            id: 'coulombs-law',
            title: 'কুলম্বের বল, তড়িৎ ক্ষেত্র ও ধারক',
            formulaHtml: 'F = (1 / 4πε<sub>0</sub>) · (q<sub>1</sub>q<sub>2</sub> / r<sup>2</sup>)  |  U = ½CV<sup>2</sup>',
            shortDesc: 'দুটি চার্জের বলরেখা ও কুলম্বের বল এবং ডাই-ইলেকট্রিকসহ সমান্তরাল পাত ধারকের ধারকত্ব ও শক্তি বিশ্লেষণ করে।',
            variables: [
              { symbol: 'q₁', name: 'প্রথম চার্জ', unit: 'μC', min: -10, max: 10, defaultVal: 5 },
              { symbol: 'q₂', name: 'দ্বিতীয় চার্জ', unit: 'μC', min: -10, max: 10, defaultVal: -5 },
              { symbol: 'r', name: 'মধ্যবর্তী দূরত্ব', unit: 'm', min: 0.5, max: 5, defaultVal: 2 },
            ],
            hasLiveLab: true,
          },
          {
            id: 'electric-potential-point-charge',
            title: 'বিন্দু চার্জের তড়িৎ বিভব',
            formulaHtml: 'V = (1 / 4πε<sub>0</sub>) · (q / r)',
            shortDesc: 'তড়িৎ ক্ষেত্রের কোনো বিন্দুতে একক ধনাত্মক চার্জ আনতে কৃতকাজ বা বিভব নির্ণয় করে।',
            variables: [
              { symbol: 'q', name: 'উৎস চার্জ', unit: 'μC', min: -50, max: 50, defaultVal: 10 },
              { symbol: 'r', name: 'বিন্দুর দূরত্ব', unit: 'm', min: 0.1, max: 10, defaultVal: 1 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'capacitor-stored-energy',
            title: 'ধারকের সঞ্চিত শক্তি',
            formulaHtml: 'U = ½CV<sup>2</sup>',
            shortDesc: 'ধারকত্ব ও বিভব পার্থক্যের ওপর ধারকে সঞ্চিত তড়িৎ স্থিতিশক্তির নির্ভরতা শেখায়।',
            variables: [
              { symbol: 'C', name: 'ধারকত্ব', unit: 'μF', min: 1, max: 1000, defaultVal: 100 },
              { symbol: 'V', name: 'বিভব পার্থক্য', unit: 'V', min: 1, max: 100, defaultVal: 12 },
            ],
            hasLiveLab: false,
          },
        ],
      },
      {
        id: 'p2-ch3',
        chapterNumber: 3,
        title: 'চলতড়িৎ',
        topics: [
          {
            id: 'ohms-law',
            title: 'ওহমের সূত্র ও রোধের প্রভাব',
            formulaHtml: 'I = V / R  |  P = I<sup>2</sup>R',
            shortDesc: 'বিভব পার্থক্য ও রোধের পরিবর্তনে ইলেকট্রনের তাড়ন বেগ, রোধকের তাপীয় উষ্ণতা, বাল্বের উজ্জ্বলতা ও ক্ষমতা বিশ্লেষণ করে।',
            variables: [
              { symbol: 'V', name: 'বিভব পার্থক্য', unit: 'V', min: 1, max: 24, defaultVal: 12 },
              { symbol: 'R', name: 'বৈদ্যুতিক রোধ', unit: 'Ω', min: 1, max: 50, defaultVal: 10 },
            ],
            hasLiveLab: true,
          },
          {
            id: 'joules-heating-law',
            title: 'জুলের তাপীয় ক্রিয়া সূত্র',
            formulaHtml: 'H = I<sup>2</sup>Rt',
            shortDesc: 'পরিবাহীর ভেতর দিয়ে তড়িৎ প্রবাহের ফলে উৎপন্ন তাপশক্তির পরিমাণ নির্ণয় করে।',
            variables: [
              { symbol: 'I', name: 'তড়িৎ প্রবাহ', unit: 'A', min: 0.5, max: 15, defaultVal: 2 },
              { symbol: 'R', name: 'রোধ', unit: 'Ω', min: 1, max: 100, defaultVal: 10 },
              { symbol: 't', name: 'সময়', unit: 's', min: 1, max: 300, defaultVal: 60 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'wheatstone-bridge-balance',
            title: 'হুইটস্টোন ব্রিজের সাম্যাবস্থা',
            formulaHtml: 'P / Q = R / S',
            shortDesc: 'চারটি রোধের অনুপাত মিলিয়ে অজানা রোধ সূক্ষ্মভাবে পরিমাপ করার পদ্ধতি বোঝায়।',
            variables: [
              { symbol: 'P', name: 'প্রথম বাহুর রোধ', unit: 'Ω', min: 1, max: 100, defaultVal: 10 },
              { symbol: 'Q', name: 'দ্বিতীয় বাহুর রোধ', unit: 'Ω', min: 1, max: 100, defaultVal: 20 },
              { symbol: 'R', name: 'তৃতীয় বাহুর রোধ', unit: 'Ω', min: 1, max: 100, defaultVal: 15 },
            ],
            hasLiveLab: false,
          },
        ],
      },
      {
        id: 'p2-ch4',
        chapterNumber: 4,
        title: 'তড়িৎ প্রবাহের চৌম্বক ক্রিয়া ও চুম্বকত্ব',
        topics: [
          {
            id: 'biot-savart-straight-wire',
            title: 'সোজা তারে সৃষ্ট চৌম্বক ক্ষেত্র',
            formulaHtml: 'B = (μ<sub>0</sub>I) / (2πr)',
            shortDesc: 'তড়িৎবাহী অসীম দীর্ঘ সোজা পরিবাহীর চারপাশে চৌম্বক ক্ষেত্রের মান নির্ণয় করে।',
            variables: [
              { symbol: 'I', name: 'তড়িৎ প্রবাহ', unit: 'A', min: 0.5, max: 30, defaultVal: 5 },
              { symbol: 'r', name: 'তার থেকে লম্ব দূরত্ব', unit: 'm', min: 0.01, max: 1, defaultVal: 0.1 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'lorentz-magnetic-force',
            title: 'চৌম্বক ক্ষেত্রে চার্জের ওপর বল',
            formulaHtml: 'F = qvB sin θ',
            shortDesc: 'চৌম্বক ক্ষেত্রের ভেতর দিয়ে গতিশীল চার্জিত কণার ওপর ক্রিয়াশীল লরেঞ্জ বল দেখায়।',
            variables: [
              { symbol: 'q', name: 'চার্জের মান', unit: 'C', min: 1e-6, max: 1e-2, defaultVal: 1e-4 },
              { symbol: 'v', name: 'কণার বেগ', unit: 'm/s', min: 10, max: 1000, defaultVal: 200 },
              { symbol: 'B', name: 'চৌম্বক ক্ষেত্র', unit: 'T', min: 0.1, max: 5, defaultVal: 1 },
              { symbol: 'θ', name: 'বেগ ও ক্ষেত্রের কোণ', unit: '°', min: 0, max: 180, defaultVal: 90 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'solenoid-magnetic-field',
            title: 'সলেনয়েডের অভ্যন্তরে চৌম্বক ক্ষেত্র',
            formulaHtml: 'B = μ<sub>0</sub>nI',
            shortDesc: 'একক দৈর্ঘ্যে পাকসংখ্যা ও প্রবাহের ওপর সলেনয়েডের সুষম চৌম্বক ক্ষেত্রের নির্ভরতা শেখায়।',
            variables: [
              { symbol: 'n', name: 'একক দৈর্ঘ্যে পাকসংখ্যা', unit: 'm⁻¹', min: 100, max: 5000, defaultVal: 1000 },
              { symbol: 'I', name: 'তড়িৎ প্রবাহ', unit: 'A', min: 0.5, max: 20, defaultVal: 4 },
            ],
            hasLiveLab: false,
          },
        ],
      },
      {
        id: 'p2-ch5',
        chapterNumber: 5,
        title: 'তড়িৎচৌম্বক আবেশ ও পরিবর্তী প্রবাহ',
        topics: [
          {
            id: 'faradays-law-induction',
            title: 'ফ্যারাডের তড়িৎচৌম্বক আবেশ সূত্র',
            formulaHtml: 'ε = −N (ΔΦ<sub>B</sub> / Δt)',
            shortDesc: 'চৌম্বক ফ্লাক্স পরিবর্তনের হার কীভাবে কুণ্ডলীতে আবিষ্ট তড়িচ্চালক শক্তি তৈরি করে তা দেখায়।',
            variables: [
              { symbol: 'N', name: 'কুণ্ডলীর পাকসংখ্যা', unit: 'টি', min: 10, max: 1000, defaultVal: 200 },
              { symbol: 'ΔΦ_B', name: 'চৌম্বক ফ্লাক্স পরিবর্তন', unit: 'Wb', min: 0.01, max: 2, defaultVal: 0.2 },
              { symbol: 'Δt', name: 'সময়ের ব্যবধান', unit: 's', min: 0.05, max: 5, defaultVal: 0.5 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'transformer-turns-ratio',
            title: 'ট্রান্সফরমারের ভোল্টেজ ও পাকসংখ্যা',
            formulaHtml: 'V<sub>s</sub> / V<sub>p</sub> = N<sub>s</sub> / N<sub>p</sub>',
            shortDesc: 'স্টেপ-আপ ও স্টেপ-ডাউন ট্রান্সফরমারে ভোল্টেজ রূপান্তরের অনুপাত বিশ্লেষণ করে।',
            variables: [
              { symbol: 'V_p', name: 'মুখ্য কুণ্ডলীর ভোল্টেজ', unit: 'V', min: 10, max: 440, defaultVal: 220 },
              { symbol: 'N_p', name: 'মুখ্য কুণ্ডলীর পাক', unit: 'টি', min: 50, max: 2000, defaultVal: 500 },
              { symbol: 'N_s', name: 'গৌণ কুণ্ডলীর পাক', unit: 'টি', min: 50, max: 2000, defaultVal: 100 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'ac-rms-value',
            title: 'পরিবর্তী প্রবাহের কার্যকর (RMS) মান',
            formulaHtml: 'I<sub>rms</sub> = I<sub>0</sub> / √2',
            shortDesc: 'AC প্রবাহের শীর্ষ মান ও কার্যকর বা গড় বর্গমূল মানের মধ্যকার সম্পর্ক বোঝায়।',
            variables: [
              { symbol: 'I₀', name: 'প্রবাহের শীর্ষ মান', unit: 'A', min: 1, max: 50, defaultVal: 10 },
            ],
            hasLiveLab: false,
          },
        ],
      },
      {
        id: 'p2-ch6',
        chapterNumber: 6,
        title: 'জ্যামিতিক আলোকবিজ্ঞান',
        topics: [
          {
            id: 'snells-law-refraction',
            title: 'স্নেলের সূত্র ও আলোর প্রতিসরণ',
            formulaHtml: 'n<sub>1</sub> sin θ<sub>1</sub> = n<sub>2</sub> sin θ<sub>2</sub>',
            shortDesc: 'এক মাধ্যম থেকে অন্য মাধ্যমে আলো প্রবেশের সময় প্রতিসরণ কোণের পরিবর্তন প্রদর্শন করে।',
            variables: [
              { symbol: 'n₁', name: 'প্রথম মাধ্যমের প্রতিসরাঙ্ক', unit: 'এককহীন', min: 1, max: 2.5, defaultVal: 1 },
              { symbol: 'n₂', name: 'দ্বিতীয় মাধ্যমের প্রতিসরাঙ্ক', unit: 'এককহীন', min: 1, max: 2.5, defaultVal: 1.5 },
              { symbol: 'θ₁', name: 'আপতন কোণ', unit: '°', min: 0, max: 85, defaultVal: 30 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'thin-lens-equation',
            title: 'লেন্সের সাধারণ সমীকরণ',
            formulaHtml: '1/v + 1/u = 1/f',
            shortDesc: 'উত্তল ও অবতল লেন্সে লক্ষ্যবস্তুর অবস্থান অনুযায়ী বিম্বের দূরত্ব ও প্রকৃতি নির্ণয় করে।',
            variables: [
              { symbol: 'f', name: 'ফোকাস দূরত্ব', unit: 'cm', min: 5, max: 50, defaultVal: 15 },
              { symbol: 'u', name: 'বস্তুর দূরত্ব', unit: 'cm', min: 5, max: 120, defaultVal: 30 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'prism-minimum-deviation',
            title: 'প্রিজমের ন্যূনতম বিচ্যুতি কোণ',
            formulaHtml: 'μ = sin((A + δ<sub>m</sub>) / 2) / sin(A / 2)',
            shortDesc: 'প্রিজম কোণ ও ন্যূনতম বিচ্যুতি থেকে প্রিজমের উপাদানের প্রতিসরাঙ্ক নির্ণয়ের নিয়ম শেখায়।',
            variables: [
              { symbol: 'A', name: 'প্রিজম কোণ', unit: '°', min: 30, max: 75, defaultVal: 60 },
              { symbol: 'δ_m', name: 'ন্যূনতম বিচ্যুতি কোণ', unit: '°', min: 15, max: 60, defaultVal: 37 },
            ],
            hasLiveLab: false,
          },
        ],
      },
      {
        id: 'p2-ch7',
        chapterNumber: 7,
        title: 'ভৌত আলোকবিজ্ঞান',
        topics: [
          {
            id: 'youngs-double-slit',
            title: 'ইয়ংয়ের দ্বি-চিড় ব্যতিচার',
            formulaHtml: 'β = (λD) / a',
            shortDesc: 'আলোর তরঙ্গদৈর্ঘ্য, চিড়দ্বয়ের ব্যবধান ও পর্দার দূরত্বের সাথে ব্যতিচার ডোরার প্রস্থ ও তীব্রতা বণ্টন দেখায়।',
            variables: [
              { symbol: 'λ', name: 'আলোর তরঙ্গদৈর্ঘ্য', unit: 'nm', min: 380, max: 700, defaultVal: 550 },
              { symbol: 'a', name: 'চিড়দ্বয়ের ব্যবধান', unit: 'mm', min: 0.1, max: 1.0, defaultVal: 0.35 },
              { symbol: 'D', name: 'পর্দার দূরত্ব', unit: 'm', min: 0.5, max: 3.0, defaultVal: 1.5 },
            ],
            hasLiveLab: true,
          },
          {
            id: 'single-slit-diffraction',
            title: 'একক চিরের অপবর্তন',
            formulaHtml: 'a sin θ = nλ',
            shortDesc: 'সরু চিরের মধ্য দিয়ে আলো বেঁকে যাওয়ার শর্ত ও অন্ধকার পট্টির অবস্থান নির্ণয় করে।',
            variables: [
              { symbol: 'a', name: 'চিরের প্রস্থ', unit: 'μm', min: 1, max: 50, defaultVal: 10 },
              { symbol: 'λ', name: 'তরঙ্গদৈর্ঘ্য', unit: 'nm', min: 400, max: 750, defaultVal: 600 },
              { symbol: 'n', name: 'ক্রমের সংখ্যা', unit: 'ক্রম', min: 1, max: 5, defaultVal: 1 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'malus-law-polarization',
            title: 'ম্যালাসের সূত্র ও আলোর সমবর্তন',
            formulaHtml: 'I = I<sub>0</sub> cos<sup>2</sup>θ',
            shortDesc: 'সমবর্তক ও বিশ্লেষকের মধ্যবর্তী কোণের ওপর নিঃসৃত আলোর তীব্রতার নির্ভরতা দেখায়।',
            variables: [
              { symbol: 'I₀', name: 'আপতিত সমবর্তিত তীব্রতা', unit: 'W/m²', min: 10, max: 200, defaultVal: 100 },
              { symbol: 'θ', name: 'অক্ষদ্বয়ের মধ্যবর্তী কোণ', unit: '°', min: 0, max: 180, defaultVal: 45 },
            ],
            hasLiveLab: false,
          },
        ],
      },
      {
        id: 'p2-ch8',
        chapterNumber: 8,
        title: 'আধুনিক পদার্থবিজ্ঞানের সূচনা',
        topics: [
          {
            id: 'einstein-photoelectric-effect',
            title: 'আলোক তড়িৎ ক্রিয়া',
            formulaHtml: 'hν = φ<sub>0</sub> + K<sub>max</sub> = hν<sub>0</sub> + eV<sub>0</sub>',
            shortDesc: 'আলোর তরঙ্গদৈর্ঘ্য, তীব্রতা, ধাতুর কার্য-অপেক্ষক ও নিবৃত্তি বিভবের সাপেক্ষে ফটোইলেকট্রন নিঃসরণ বিশ্লেষণ করে।',
            variables: [
              { symbol: 'λ', name: 'আলোর তরঙ্গদৈর্ঘ্য', unit: 'nm', min: 150, max: 700, defaultVal: 360 },
              { symbol: 'φ₀', name: 'কার্য-অপেক্ষক', unit: 'eV', min: 2.14, max: 4.7, defaultVal: 2.28 },
            ],
            hasLiveLab: true,
          },
          {
            id: 'time-dilation-relativity',
            title: 'আপেক্ষিক তত্ত্ব ও কাল দীর্ঘায়ন',
            formulaHtml: 't = t<sub>0</sub> / √(1 − v<sup>2</sup>/c<sup>2</sup>)',
            shortDesc: 'আলোর বেগের কাছাকাছি গতিতে চলমান কাঠামোয় সময়ের প্রসারণ ব্যাখ্যা করে।',
            variables: [
              { symbol: 't₀', name: 'প্রকৃত সময়', unit: 's', min: 1, max: 100, defaultVal: 10 },
              { symbol: 'v', name: 'আপেক্ষিক বেগ (c এর ভগ্নাংশ)', unit: 'c', min: 0.1, max: 0.99, defaultVal: 0.8 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'de-broglie-wavelength',
            title: 'ডি-ব্রগলি তরঙ্গদৈর্ঘ্য',
            formulaHtml: 'λ = h / (mv)',
            shortDesc: 'গতিশীল কণার ভর ও বেগের সাথে তার সংশ্লিষ্ট পদার্থ-তরঙ্গদৈর্ঘ্যের সম্পর্ক শেখায়।',
            variables: [
              { symbol: 'm', name: 'কণার ভর', unit: 'kg', min: 9.11e-31, max: 1.67e-27, defaultVal: 9.11e-31 },
              { symbol: 'v', name: 'কণার বেগ', unit: 'm/s', min: 1e5, max: 1e7, defaultVal: 2e6 },
            ],
            hasLiveLab: false,
          },
        ],
      },
      {
        id: 'p2-ch9',
        chapterNumber: 9,
        title: 'পরমাণুর মডেল ও নিউক্লিয়ার পদার্থবিজ্ঞান',
        topics: [
          {
            id: 'bohr-hydrogen-energy',
            title: 'বোর পরমাণু মডেলের শক্তিস্তর',
            formulaHtml: 'E<sub>n</sub> = −13.6 / n<sup>2</sup> eV',
            shortDesc: 'হাইড্রোজেন পরমাণুর বিভিন্ন কক্ষপথে ইলেকট্রনের কোয়ান্টাইজড শক্তি নির্ণয় করে।',
            variables: [
              { symbol: 'n', name: 'প্রধান কোয়ান্টাম সংখ্যা', unit: 'স্তর', min: 1, max: 7, defaultVal: 1 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'radioactive-decay-law',
            title: 'তেজস্ক্রিয় ক্ষয় সূত্র ও অর্ধায়ু',
            formulaHtml: 'N = N<sub>0</sub> e<sup>−λt</sup>',
            shortDesc: 'সময়ের সাথে তেজস্ক্রিয় নিউক্লিয়াসের সংখ্যা হ্রাস ও অর্ধায়ুর ধারণা স্পষ্ট করে।',
            variables: [
              { symbol: 'N₀', name: 'আদি নিউক্লিয়াস সংখ্যা', unit: 'টি', min: 100, max: 10000, defaultVal: 1000 },
              { symbol: 'λ', name: 'ক্ষয় ধ্রুবক', unit: 's⁻¹', min: 0.01, max: 1, defaultVal: 0.1 },
              { symbol: 't', name: 'অতিবাহিত সময়', unit: 's', min: 0, max: 50, defaultVal: 10 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'nuclear-binding-energy',
            title: 'ভর-ত্রুটি ও বন্ধন শক্তি',
            formulaHtml: 'E = Δm · c<sup>2</sup>',
            shortDesc: 'নিউক্লিয়াস গঠনে হারানো ভর কীভাবে বিপুল বন্ধন শক্তিতে রূপান্তরিত হয় তা দেখায়।',
            variables: [
              { symbol: 'Δm', name: 'ভর-ত্রুটি', unit: 'u', min: 0.001, max: 2, defaultVal: 0.03 },
            ],
            hasLiveLab: false,
          },
        ],
      },
      {
        id: 'p2-ch10',
        chapterNumber: 10,
        title: 'সেমিকন্ডাক্টর ও ইলেকট্রনিক্স',
        topics: [
          {
            id: 'pn-junction-diode',
            title: 'পি-এন জাংশন ডায়োডের প্রবাহ',
            formulaHtml: 'I = I<sub>s</sub>(e<sup>V / nV<sub>T</sub></sup> − 1)',
            shortDesc: 'সম্মুখী ও বিমুখী ঝোঁকে ডায়োডের ভোল্টেজ-প্রবাহ বৈশিষ্ট্য লেখচিত্রের ধারণা দেয়।',
            variables: [
              { symbol: 'V', name: 'প্রযুক্ত বিভব', unit: 'V', min: -1, max: 0.9, defaultVal: 0.6 },
              { symbol: 'n', name: 'আইডিয়ালিটি ফ্যাক্টর', unit: 'এককহীন', min: 1, max: 2, defaultVal: 1.5 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'transistor-current-gain',
            title: 'ট্রানজিস্টরের প্রবাহ বিবর্ধন গুণাঙ্ক',
            formulaHtml: 'β = I<sub>C</sub> / I<sub>B</sub> = α / (1 − α)',
            shortDesc: 'বেস ও কালেক্টর প্রবাহের অনুপাতে ট্রানজিস্টরের প্রবাহ বিবর্ধন ক্ষমতা নির্ণয় করে।',
            variables: [
              { symbol: 'I_C', name: 'কালেক্টর প্রবাহ', unit: 'mA', min: 1, max: 50, defaultVal: 10 },
              { symbol: 'I_B', name: 'বেস প্রবাহ', unit: 'μA', min: 10, max: 500, defaultVal: 100 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'logic-gates-boolean',
            title: 'ডিজিটাল লজিক গেট',
            formulaHtml: 'Y = (A · B)′ = A′ + B′',
            shortDesc: 'AND, OR, NOT, NAND, NOR, XOR গেটের সার্কিট সিমুলেশন, বুলিয়ান সমীকরণ ও সত্যক সারণি যাচাই করে।',
            variables: [
              { symbol: 'A', name: 'ইনপুট A', unit: 'বিট', min: 0, max: 1, defaultVal: 1 },
              { symbol: 'B', name: 'ইনপুট B', unit: 'বিট', min: 0, max: 1, defaultVal: 0 },
            ],
            hasLiveLab: true,
          },
        ],
      },
    ],
  },
];

/**
 * Returns chapter and topic counts for a given Physics paper id.
 */
export function getPhysicsCounts(paperId) {
  const paper = physicsSyllabus.find((item) => item.id === paperId);
  if (!paper) return null;
  const chapterCount = paper.chapters.length;
  const topicCount = paper.chapters.reduce((sum, chapter) => sum + chapter.topics.length, 0);
  return { chapterCount, topicCount };
}
