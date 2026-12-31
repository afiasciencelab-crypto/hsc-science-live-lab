/**
 * NCTB HSC Chemistry Syllabus Data Module (1st & 2nd Paper)
 * Contains 2 papers × 5 chapters × 3 core topics = 30 structured topics.
 * Formulas use clean HTML (<sup>, <sub>) and Unicode symbols (→, ⇌, Δ, λ) — zero raw LaTeX.
 */

export const chemistrySyllabus = [
  {
    id: 'chemistry-1',
    title: 'রসায়ন ১ম পত্র',
    chapters: [
      {
        id: 'c1-ch1',
        chapterNumber: 1,
        title: 'ল্যাবরেটরির নিরাপদ ব্যবহার',
        topics: [
          {
            id: 'solution-dilution-law',
            title: 'দ্রবণের লঘুকরণ সূত্র',
            formulaHtml: 'V<sub>1</sub>S<sub>1</sub> = V<sub>2</sub>S<sub>2</sub>',
        formulaLatex: "V_1 S_1 = V_2 S_2",
            shortDesc: 'গাঢ় অ্যাসিড বা ক্ষার দ্রবণকে নিরাপদে নির্দিষ্ট মোলারিটির লঘু দ্রবণে পরিণত করার হিসাব শেখায়।',
            variables: [
              { symbol: 'V₁', name: 'গাঢ় দ্রবণের আয়তন', unit: 'mL', min: 1, max: 100, defaultVal: 10 },
              { symbol: 'S₁', name: 'গাঢ় দ্রবণের ঘনমাত্রা', unit: 'M', min: 0.5, max: 12, defaultVal: 2 },
              { symbol: 'V₂', name: 'লঘু দ্রবণের মোট আয়তন', unit: 'mL', min: 10, max: 1000, defaultVal: 250 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'standard-solution-preparation',
            title: 'প্রমাণ দ্রবণ প্রস্তুতি ও মোলারিটি',
            formulaHtml: 'W = (SMV) / 1000  |  V<sub>1</sub>S<sub>1</sub> = V<sub>2</sub>S<sub>2</sub>',
        formulaLatex: "W = \\frac{SMV}{1000} | V_1 S_1 = V_2 S_2",
            shortDesc: 'আয়তনমিতিক ফ্লাস্ক ও ডিজিটাল ব্যালেন্সে নির্দিষ্ট মোলারিটির প্রমাণ দ্রবণ তৈরি ও লঘুকরণ সূত্র অনুশীলন করে।',
            variables: [
              { symbol: 'S', name: 'প্রয়োজনীয় মোলারিটি', unit: 'M', min: 0.01, max: 2, defaultVal: 0.1 },
              { symbol: 'M', name: 'দ্রবের মোলার ভর', unit: 'g/mol', min: 20, max: 250, defaultVal: 106 },
              { symbol: 'V', name: 'দ্রবণের আয়তন', unit: 'mL', min: 50, max: 1000, defaultVal: 250 },
            ],
            hasLiveLab: true,
          },
          {
            id: 'percentage-yield-lab',
            title: 'ল্যাব বিক্রিয়ার শতকরা উৎপাদ',
            formulaHtml: '% উৎপাদ = (প্রকৃত উৎপাদ / তাত্ত্বিক উৎপাদ) × 100%',
        formulaLatex: "\\%\\text{ উৎপাদ} = \\frac{\\text{প্রকৃত উৎপাদ}}{\\text{তাত্ত্বিক উৎপাদ}} \\times 100\\%",
            shortDesc: 'পরীক্ষাগারে প্রাপ্ত প্রকৃত উৎপাদের সাথে তাত্ত্বিক মানের তুলনা করে দক্ষতা মূল্যায়ন করে।',
            variables: [
              { symbol: 'W_act', name: 'প্রকৃত উৎপাদ', unit: 'g', min: 0.5, max: 50, defaultVal: 8.5 },
              { symbol: 'W_th', name: 'তাত্ত্বিক উৎপাদ', unit: 'g', min: 1, max: 50, defaultVal: 10 },
            ],
            hasLiveLab: false,
          },
        ],
      },
      {
        id: 'c1-ch2',
        chapterNumber: 2,
        title: 'গুণগত রসায়ন',
        topics: [
          {
            id: 'bohr-model',
            title: 'বোর পরমাণু মডেল ও হাইড্রোজেন বর্ণালি',
            formulaHtml: '1 / λ = R<sub>H</sub>(1 / n<sub>1</sub><sup>2</sup> − 1 / n<sub>2</sub><sup>2</sup>)',
        formulaLatex: "\\frac{1}{\\lambda} = R_H\\left(\\frac{1}{n_1^2} - \\frac{1}{n_2^2}\\right)",
            shortDesc: 'উচ্চ শক্তিস্তর থেকে নিম্ন শক্তিস্তরে ইলেকট্রন স্থানান্তরে বিকিরিত আলোর তরঙ্গদৈর্ঘ্য ও বর্ণালি রেখা নির্ণয় করে।',
            variables: [
              { symbol: 'n₁', name: 'নিম্ন শক্তিস্তর', unit: 'স্তর', min: 1, max: 4, defaultVal: 2 },
              { symbol: 'n₂', name: 'উচ্চ শক্তিস্তর', unit: 'স্তর', min: 2, max: 5, defaultVal: 3 },
            ],
            hasLiveLab: true,
          },
          {
            id: 'solubility-product-ksp',
            title: 'দ্রাব্যতা গুণফল (K<sub>sp</sub>)',
            formulaHtml: 'AB(s) ⇌ A<sup>+</sup>(aq) + B<sup>−</sup>(aq) ; K<sub>sp</sub> = [A<sup>+</sup>][B<sup>−</sup>]',
        formulaLatex: "\\text{AB}(s) \\rightleftharpoons \\text{A}^+(aq) + \\text{B}^-(aq) ; K_{sp} = [\\text{A}^+][\\text{B}^-]",
            shortDesc: 'স্বল্প দ্রবণীয় আয়নিক যৌগের সম্পৃক্ত দ্রবণে আয়নের ঘনমাত্রা ও অধঃক্ষেপণের শর্ত ব্যাখ্যা করে।',
            variables: [
              { symbol: 'S', name: 'মোলার দ্রাব্যতা', unit: 'mol/L', min: 1e-6, max: 1e-2, defaultVal: 1e-4 },
              { symbol: 'T', name: 'দ্রবণের তাপমাত্রা', unit: '°C', min: 10, max: 80, defaultVal: 25 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'quantum-numbers-orbitals',
            title: 'কোয়ান্টাম সংখ্যা ও ইলেকট্রন ধারণক্ষমতা',
            formulaHtml: 'N<sub>max</sub> = 2n<sup>2</sup> ; N<sub>sub</sub> = 2(2l + 1)',
        formulaLatex: "N_{\\text{max}} = 2n^2 ; N_{\\text{sub}} = 2(2l + 1)",
            shortDesc: 'প্রধান ও সহকারী কোয়ান্টাম সংখ্যার ভিত্তিতে শক্তিস্তর ও উপস্তরে সর্বোচ্চ ইলেকট্রন সংখ্যা দেখায়।',
            variables: [
              { symbol: 'n', name: 'প্রধান কোয়ান্টাম সংখ্যা', unit: 'স্তর', min: 1, max: 6, defaultVal: 3 },
              { symbol: 'l', name: 'সহকারী কোয়ান্টাম সংখ্যা', unit: 'উপস্তর', min: 0, max: 3, defaultVal: 2 },
            ],
            hasLiveLab: false,
          },
        ],
      },
      {
        id: 'c1-ch3',
        chapterNumber: 3,
        title: 'মৌলের পর্যায়বৃত্ত ধর্ম ও রাসায়নিক বন্ধন',
        topics: [
          {
            id: 'ionization-energy-trend',
            title: 'পর্যায়বৃত্ত ধর্ম ও অণুর আকৃতি',
            formulaHtml: 'Z<sub>eff</sub> = Z − σ  ;  lp–lp > lp–bp > bp–bp',
        formulaLatex: "Z_{\\text{eff}} = Z - \\sigma ; \\text{lp-lp} > \\text{lp-bp} > \\text{bp-bp}",
            shortDesc: 'পর্যায় সারণিতে পরমাণুর আকার, আয়নীকরণ শক্তি, ইলেকট্রন আসক্তি, তড়িৎ ঋণাত্মকতা ও সংকরায়ন-ভিত্তিক ৩D অণুর আকৃতি ব্যাখ্যা করে।',
            variables: [
              { symbol: 'Z', name: 'পারমাণবিক সংখ্যা', unit: 'প্রোটন', min: 1, max: 36, defaultVal: 7 },
              { symbol: 'n', name: 'যোজ্যতা স্তর', unit: 'স্তর', min: 1, max: 4, defaultVal: 2 },
            ],
            hasLiveLab: true,
          },
          {
            id: 'electronegativity-bond-polarity',
            title: 'তড়িৎ ঋণাত্মকতা ও বন্ধনের পোলারিটি',
            formulaHtml: 'ΔEN = |χ<sub>A</sub> − χ<sub>B</sub>|',
        formulaLatex: "\\Delta EN = |\\chi_A - \\chi_B|",
            shortDesc: 'দুটি পরমাণুর তড়িৎ ঋণাত্মকতার পার্থক্য থেকে সমযোজী ও আয়নিক চরিত্র নির্ণয় করতে শেখায়।',
            variables: [
              { symbol: 'χ_A', name: 'প্রথম মৌলের তড়িৎ ঋণাত্মকতা', unit: 'পলিং', min: 0.7, max: 4.0, defaultVal: 3.5 },
              { symbol: 'χ_B', name: 'দ্বিতীয় মৌলের তড়িৎ ঋণাত্মকতা', unit: 'পলিং', min: 0.7, max: 4.0, defaultVal: 2.1 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'vsepr-hybridization-angle',
            title: 'সংকরায়ন ও অণুর বন্ধন কোণ',
            formulaHtml: 'H = ½(V + M − C + A)',
        formulaLatex: "H = \\frac{1}{2}(V + M - C + A)",
            shortDesc: 'কেন্দ্রীয় পরমাণুর যোজ্যতা ইলেকট্রন ও একযোজী পরমাণু দিয়ে সংকরায়ন ও জ্যামিতি নির্ণয় করে।',
            variables: [
              { symbol: 'V', name: 'যোজ্যতা ইলেকট্রন', unit: 'টি', min: 2, max: 8, defaultVal: 4 },
              { symbol: 'M', name: 'একযোজী পার্শ্ব পরমাণু', unit: 'টি', min: 2, max: 6, defaultVal: 4 },
            ],
            hasLiveLab: false,
          },
        ],
      },
      {
        id: 'c1-ch4',
        chapterNumber: 4,
        title: 'রাসায়নিক পরিবর্তন',
        topics: [
          {
            id: 'chemical-equilibrium-kp-kc',
            title: 'রাসায়নিক সাম্যাবস্থা ও লা-শাতেলিয়ার নীতি',
            formulaHtml: 'aA + bB ⇌ cC + dD ; K<sub>p</sub> = K<sub>c</sub>(RT)<sup>Δn</sup>',
        formulaLatex: "aA + bB \\rightleftharpoons cC + dD ; K_p = K_c(RT)^{\\Delta n}",
            shortDesc: 'তাপমাত্রা, চাপ, ঘনমাত্রা ও প্রভাবকের পরিবর্তনে সাম্যাবস্থার সরণ (লা-শাতেলিয়ার নীতি) এবং K<sub>p</sub>–K<sub>c</sub> সম্পর্ক ব্যাখ্যা করে।',
            variables: [
              { symbol: 'T', name: 'পরম তাপমাত্রা', unit: 'K', min: 200, max: 800, defaultVal: 500 },
              { symbol: 'P', name: 'চাপ', unit: 'atm', min: 1, max: 200, defaultVal: 50 },
              { symbol: 'Δn', name: 'গ্যাসীয় মোল পার্থক্য', unit: 'mol', min: -2, max: 1, defaultVal: -2 },
            ],
            hasLiveLab: true,
          },
          {
            id: 'ph-and-buffer-henderson',
            title: 'pH, Kₐ/K_b ও বাফার দ্রবণ',
            formulaHtml: 'pH = pK<sub>a</sub> + log([A<sup>−</sup>] / [HA])',
        formulaLatex: "\\text{pH} = \\text{p}K_a + \\log\\frac{[\\text{A}^-]}{[\\text{HA}]}",
            shortDesc: 'দুর্বল অ্যাসিডের বিয়োজন (α = √(Kₐ/C)), নির্দেশকের বর্ণ পরিবর্তন এবং বিশুদ্ধ পানির তুলনায় বাফার দ্রবণের pH স্থিতিশীলতা ব্যাখ্যা করে।',
            variables: [
              { symbol: 'pKa', name: 'অ্যাসিডের pKₐ মান', unit: 'এককহীন', min: 2, max: 8, defaultVal: 4.74 },
              { symbol: 'C_salt', name: 'লবণের ঘনমাত্রা', unit: 'M', min: 0.01, max: 2, defaultVal: 0.1 },
              { symbol: 'C_acid', name: 'অ্যাসিডের ঘনমাত্রা', unit: 'M', min: 0.01, max: 2, defaultVal: 0.1 },
            ],
            hasLiveLab: true,
          },
          {
            id: 'arrhenius-activation-energy',
            title: 'বিক্রিয়ার হার ও আরহেনিয়াস সমীকরণ',
            formulaHtml: 'k = A · e<sup>−E<sub>a</sub> / (RT)</sup>',
        formulaLatex: "k = A \\cdot e^{-\\frac{E_a}{RT}}",
            shortDesc: 'তাপমাত্রা ও সক্রিয়ণ শক্তির ওপর রাসায়নিক বিক্রিয়ার হার ধ্রুবকের নির্ভরতা প্রদর্শন করে।',
            variables: [
              { symbol: 'Ea', name: 'সক্রিয়ণ শক্তি', unit: 'kJ/mol', min: 10, max: 150, defaultVal: 50 },
              { symbol: 'T', name: 'তাপমাত্রা', unit: 'K', min: 273, max: 700, defaultVal: 300 },
            ],
            hasLiveLab: false,
          },
        ],
      },
      {
        id: 'c1-ch5',
        chapterNumber: 5,
        title: 'কর্মমুখী রসায়ন',
        topics: [
          {
            id: 'vinegar-fermentation-reaction',
            title: 'ভিনেগার প্রস্তুতি ও গাঁজন বিক্রিয়া',
            formulaHtml: 'C<sub>2</sub>H<sub>5</sub>OH + O<sub>2</sub> → CH<sub>3</sub>COOH + H<sub>2</sub>O',
        formulaLatex: "\\text{C}_2\\text{H}_5\\text{OH} + \\text{O}_2 \\rightarrow \\text{CH}_3\\text{COOH} + \\text{H}_2\\text{O}",
            shortDesc: 'জাইমেজ ও অ্যাসিটোব্যাক্টর এনজাইমের মাধ্যমে ইথানল ও অ্যাসিটিক এসিড (ভিনেগার) গাঁজন এবং তাপমাত্রার প্রভাব বিশ্লেষণ করে।',
            variables: [
              { symbol: 'C', name: 'ইথানল ঘনমাত্রা', unit: '%', min: 4, max: 15, defaultVal: 8 },
              { symbol: 'T', name: 'গাঁজন তাপমাত্রা', unit: '°C', min: 20, max: 40, defaultVal: 30 },
            ],
            hasLiveLab: true,
          },
          {
            id: 'food-preservation-ph',
            title: 'খাদ্য সংরক্ষণে pH নিয়ন্ত্রণ',
            formulaHtml: 'pH = −log<sub>10</sub>[H<sup>+</sup>]',
        formulaLatex: "\\text{pH} = -\\log_{10}[\\text{H}^+]",
            shortDesc: 'অণুজীবের বংশবিস্তার রোধে প্রিজারভেটিভ ও অম্লীয় মাধ্যমের pH সীমার ভূমিকা বোঝায়।',
            variables: [
              { symbol: 'H⁺', name: 'হাইড্রোজেন আয়ন ঘনমাত্রা', unit: 'M', min: 1e-7, max: 1e-1, defaultVal: 1e-4 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'emulsion-milk-fat-percent',
            title: 'সাসপেনশন, কলয়েড ও দুধের চর্বি হার',
            formulaHtml: '% চর্বি = (চর্বির ভর / নমুনার মোট ভর) × 100%',
        formulaLatex: "\\%\\text{ চর্বি} = \\frac{\\text{চর্বির ভর}}{\\text{নমুনার মোট ভর}} \\times 100\\%",
            shortDesc: 'কলয়েডীয় ইমালশন হিসেবে দুধের গুণমান ও চর্বির শতকরা পরিমাণ নির্ণয়ের ধারণা দেয়।',
            variables: [
              { symbol: 'm_fat', name: 'চর্বির ভর', unit: 'g', min: 0.5, max: 10, defaultVal: 3.5 },
              { symbol: 'm_total', name: 'দুধের নমুনার ভর', unit: 'g', min: 50, max: 200, defaultVal: 100 },
            ],
            hasLiveLab: false,
          },
        ],
      },
    ],
  },
  {
    id: 'chemistry-2',
    title: 'রসায়ন ২য় পত্র',
    chapters: [
      {
        id: 'c2-ch1',
        chapterNumber: 1,
        title: 'পরিবেশ রসায়ন',
        topics: [
          {
            id: 'gas-laws',
            title: 'বয়েল ও চার্লসের সূত্র',
            formulaHtml: 'P<sub>1</sub>V<sub>1</sub> / T<sub>1</sub> = P<sub>2</sub>V<sub>2</sub> / T<sub>2</sub>  ;  PV = nRT',
        formulaLatex: "\\frac{P_1 V_1}{T_1} = \\frac{P_2 V_2}{T_2} ; PV = nRT",
            shortDesc: 'স্থির তাপমাত্রায় চাপ-আয়তন (বয়েল) ও স্থির চাপে তাপমাত্রা-আয়তন (চার্লস) এবং PV = nRT সম্পর্ক আণবিক সিমুলেশনে দেখায়।',
            variables: [
              { symbol: 'P', name: 'গ্যাসের চাপ', unit: 'atm', min: 1, max: 5, defaultVal: 1.5 },
              { symbol: 'T', name: 'পরম তাপমাত্রা', unit: 'K', min: 200, max: 600, defaultVal: 300 },
              { symbol: 'n', name: 'মোল সংখ্যা', unit: 'mol', min: 0.5, max: 2, defaultVal: 1 },
            ],
            hasLiveLab: true,
          },
          {
            id: 'daltons-partial-pressure',
            title: 'ডাল্টনের আংশিক চাপ সূত্র',
            formulaHtml: 'P<sub>i</sub> = X<sub>i</sub> × P<sub>total</sub>',
        formulaLatex: "P_i = X_i \\times P_{\\text{total}}",
            shortDesc: 'গ্যাস মিশ্রণে প্রতিটি উপাদান গ্যাসের মোল ভগ্নাংশ ও আংশিক চাপের সম্পর্ক নির্ণয় করে।',
            variables: [
              { symbol: 'X_i', name: 'মোল ভগ্নাংশ', unit: 'এককহীন', min: 0.05, max: 1, defaultVal: 0.4 },
              { symbol: 'P_total', name: 'মোট গ্যাসীয় চাপ', unit: 'atm', min: 0.5, max: 20, defaultVal: 5 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'grahams-law-diffusion',
            title: 'গ্রাহামের গ্যাস ব্যাপন সূত্র',
            formulaHtml: 'r<sub>1</sub> / r<sub>2</sub> = √(M<sub>2</sub> / M<sub>1</sub>)',
        formulaLatex: "\\frac{r_1}{r_2} = \\sqrt{\\frac{M_2}{M_1}}",
            shortDesc: 'আণবিক ভরের বিপরীত বর্গমূলের সাপেক্ষে দুটি গ্যাসের ব্যাপন হারের তুলনা দেখায়।',
            variables: [
              { symbol: 'M₁', name: 'প্রথম গ্যাসের মোলার ভর', unit: 'g/mol', min: 2, max: 80, defaultVal: 17 },
              { symbol: 'M₂', name: 'দ্বিতীয় গ্যাসের মোলার ভর', unit: 'g/mol', min: 2, max: 80, defaultVal: 36.5 },
            ],
            hasLiveLab: false,
          },
        ],
      },
      {
        id: 'c2-ch2',
        chapterNumber: 2,
        title: 'জৈব রসায়ন',
        topics: [
          {
            id: 'alkane-combustion-reaction',
            title: 'সমাণুতা ও কার্যকরী মূলক শনাক্তকরণ',
            formulaHtml: 'C<sub>2</sub>H<sub>6</sub>O  →  CH<sub>3</sub>CH<sub>2</sub>OH  |  CH<sub>3</sub>OCH<sub>3</sub>',
        formulaLatex: "\\text{C}_2\\text{H}_6\\text{O} \\rightarrow \\text{CH}_3\\text{CH}_2\\text{OH} | \\text{CH}_3\\text{OCH}_3",
            shortDesc: 'কার্যকরী মূলক, জ্যামিতিক (সিস-ট্রান্স), আলোক (কাইরাল কার্বন) ও চেইন সমাণুতা এবং বিকারক দিয়ে কার্যকরী মূলক শনাক্তকরণ দেখায়।',
            variables: [
              { symbol: 'n', name: 'কার্বন পরমাণুর সংখ্যা', unit: 'টি', min: 2, max: 6, defaultVal: 4 },
            ],
            hasLiveLab: true,
          },
          {
            id: 'markovnikov-addition',
            title: 'মার্কনিকভের নীতি ও অ্যালকিন সংযোজন',
            formulaHtml: 'CH<sub>3</sub>−CH=CH<sub>2</sub> + HBr → CH<sub>3</sub>−CHBr−CH<sub>3</sub>',
        formulaLatex: "\\text{CH}_3\\text{-CH=CH}_2 + \\text{HBr} \\rightarrow \\text{CH}_3\\text{-CHBr-CH}_3",
            shortDesc: 'অপ্রতিসম অ্যালকিনে হ্যালোজেন অ্যাসিড সংযোজনে প্রধান উৎপাদ গঠনের কৌশল বোঝায়।',
            variables: [
              { symbol: 'T', name: 'বিক্রিয়ার তাপমাত্রা', unit: '°C', min: 0, max: 100, defaultVal: 25 },
              { symbol: 't', name: 'বিক্রিয়ার সময়', unit: 'min', min: 1, max: 60, defaultVal: 15 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'esterification-equilibrium',
            title: 'এস্টারিফিকেশন ও জৈব সাম্যাবস্থা',
            formulaHtml: 'R−COOH + R′−OH ⇌ R−COOR′ + H<sub>2</sub>O',
        formulaLatex: "\\text{R-COOH} + \\text{R'-OH} \\rightleftharpoons \\text{R-COOR'} + \\text{H}_2\\text{O}",
            shortDesc: 'কার্বক্সিলিক অ্যাসিড ও অ্যালকোহলের বিক্রিয়ায় সুগন্ধী এস্টার ও পানি গঠনের ধাপ দেখায়।',
            variables: [
              { symbol: 'n_acid', name: 'অ্যাসিডের মোল', unit: 'mol', min: 0.1, max: 5, defaultVal: 1 },
              { symbol: 'n_alc', name: 'অ্যালকোহলের মোল', unit: 'mol', min: 0.1, max: 5, defaultVal: 1 },
              { symbol: 'T', name: 'তাপমাত্রা', unit: '°C', min: 40, max: 120, defaultVal: 70 },
            ],
            hasLiveLab: false,
          },
        ],
      },
      {
        id: 'c2-ch3',
        chapterNumber: 3,
        title: 'পরিমাণগত রসায়ন',
        topics: [
          {
            id: 'acid-base-titration',
            title: 'অম্ল-ক্ষার টাইট্রেশন ও প্রশমন বিন্দু',
            formulaHtml: 'V<sub>a</sub>S<sub>a</sub>e<sub>a</sub> = V<sub>b</sub>S<sub>b</sub>e<sub>b</sub>',
        formulaLatex: "V_a S_a e_a = V_b S_b e_b",
            shortDesc: 'বুরেট ও কনিক্যাল ফ্লাস্কে প্রমাণ NaOH দিয়ে অ্যাসিডের টাইট্রেশন, নির্দেশকের বর্ণ পরিবর্তন ও প্রশমন বক্ররেখা দেখায়।',
            variables: [
              { symbol: 'Va', name: 'অ্যাসিডের আয়তন', unit: 'mL', min: 10, max: 50, defaultVal: 25 },
              { symbol: 'Sa', name: 'অ্যাসিডের ঘনমাত্রা', unit: 'M', min: 0.05, max: 0.2, defaultVal: 0.1 },
              { symbol: 'Sb', name: 'ক্ষারের ঘনমাত্রা', unit: 'M', min: 0.05, max: 0.2, defaultVal: 0.1 },
            ],
            hasLiveLab: true,
          },
          {
            id: 'molarity-ppm-conversion',
            title: 'মোলারিটি ও পিপিএম (ppm) রূপান্তর',
            formulaHtml: 'ppm = S × M × 10<sup>3</sup>',
        formulaLatex: "\\text{ppm} = S \\times M \\times 10^3",
            shortDesc: 'পানি ও পরিবেশগত নমুনায় অতি সূক্ষ্ম ঘনমাত্রাকে মোলারিটি থেকে ppm এককে প্রকাশ করে।',
            variables: [
              { symbol: 'S', name: 'মোলার ঘনমাত্রা', unit: 'M', min: 1e-5, max: 0.1, defaultVal: 0.001 },
              { symbol: 'M', name: 'দ্রবের মোলার ভর', unit: 'g/mol', min: 18, max: 300, defaultVal: 58.5 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'beer-lambert-law',
            title: 'বিয়ার-ল্যাম্বার্ট সূত্র ও শোষণমাত্রা',
            formulaHtml: 'A = εcl',
        formulaLatex: "A = \\varepsilon c l",
            shortDesc: 'দ্রবণের মধ্য দিয়ে আলো শোষিত হওয়ার মাত্রা থেকে অজানা ঘনমাত্রা নির্ণয়ের পদ্ধতি শেখায়।',
            variables: [
              { symbol: 'ε', name: 'মোলার শোষণ গুণাঙ্ক', unit: 'L/mol·cm', min: 10, max: 5000, defaultVal: 500 },
              { symbol: 'c', name: 'দ্রবণের ঘনমাত্রা', unit: 'mM', min: 0.05, max: 2, defaultVal: 0.5 },
              { symbol: 'l', name: 'আলোক পথের দৈর্ঘ্য', unit: 'cm', min: 0.5, max: 5, defaultVal: 1 },
            ],
            hasLiveLab: false,
          },
        ],
      },
      {
        id: 'c2-ch4',
        chapterNumber: 4,
        title: 'তড়িৎ রসায়ন',
        topics: [
          {
            id: 'faradays-electrolysis-law',
            title: 'ফ্যারাডের তড়িৎ বিশ্লেষণের প্রথম সূত্র',
            formulaHtml: 'W = (MIt) / (eF)',
        formulaLatex: "W = \\frac{MIt}{eF}",
            shortDesc: 'প্রবাহিত তড়িৎ চার্জের পরিমাণের ওপর তড়িৎদ্বারে সঞ্চিত ধাতুর ভর নির্ণয় করে।',
            variables: [
              { symbol: 'I', name: 'তড়িৎ প্রবাহ', unit: 'A', min: 0.2, max: 15, defaultVal: 2 },
              { symbol: 't', name: 'সময়', unit: 's', min: 60, max: 3600, defaultVal: 600 },
              { symbol: 'e', name: 'ইলেকট্রন বিনিময় সংখ্যা', unit: 'টি', min: 1, max: 3, defaultVal: 2 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'nernst-equation',
            title: 'গ্যালভানিক কোষ ও নার্নস্ট সমীকরণ',
            formulaHtml: 'E<sub>cell</sub> = E°<sub>cell</sub> − (0.0592 / n) log Q',
        formulaLatex: "E_{\\text{cell}} = E^\\circ_{\\text{cell}} - \\frac{0.0592}{n}\\log Q",
            shortDesc: 'ড্যানিয়েল/গ্যালভানিক কোষে লবণ সেতু, ইলেকট্রন প্রবাহ ও আয়নের ঘনমাত্রা পরিবর্তনে নার্নস্ট কোষ বিভব প্রদর্শন করে।',
            variables: [
              { symbol: 'E°', name: 'প্রমাণ কোষ বিভব', unit: 'V', min: 0.1, max: 3.2, defaultVal: 1.1 },
              { symbol: 'T', name: 'তাপমাত্রা', unit: 'K', min: 273, max: 373, defaultVal: 298 },
              { symbol: 'Q', name: 'বিক্রিয়া কোশেন্ট', unit: 'এককহীন', min: 0.01, max: 100, defaultVal: 1 },
            ],
            hasLiveLab: true,
          },
          {
            id: 'galvanic-cell-emf',
            title: 'কোষের প্রমাণ তড়িচ্চালক বল (EMF)',
            formulaHtml: 'E°<sub>cell</sub> = E°<sub>cathode</sub> − E°<sub>anode</sub>',
        formulaLatex: "E^\\circ_{\\text{cell}} = E^\\circ_{\\text{cathode}} - E^\\circ_{\\text{anode}}",
            shortDesc: 'অ্যানোড ও ক্যাথোডের প্রমাণ বিজারণ বিভব দিয়ে স্বতঃস্ফূর্ত কোষ বিক্রিয়া যাচাই করে।',
            variables: [
              { symbol: 'E_cat', name: 'ক্যাথোড বিজারণ বিভব', unit: 'V', min: -1, max: 2, defaultVal: 0.34 },
              { symbol: 'E_ano', name: 'অ্যানোড বিজারণ বিভব', unit: 'V', min: -2.5, max: 1, defaultVal: -0.76 },
            ],
            hasLiveLab: false,
          },
        ],
      },
      {
        id: 'c2-ch5',
        chapterNumber: 5,
        title: 'অর্থনৈতিক রসায়ন',
        topics: [
          {
            id: 'haber-bosch-ammonia',
            title: 'হেবার-বশ পদ্ধতিতে অ্যামোনিয়া উৎপাদন',
            formulaHtml: 'N<sub>2</sub>(g) + 3H<sub>2</sub>(g) ⇌ 2NH<sub>3</sub>(g) ; ΔH = −92.4 kJ',
        formulaLatex: "\\text{N}_2(g) + 3\\text{H}_2(g) \\rightleftharpoons 2\\text{NH}_3(g) ; \\Delta H = -92.4\\text{ kJ}",
            shortDesc: 'চাপ, তাপমাত্রা ও আয়রন প্রভাবকের প্রভাবে শিল্পক্ষেত্রে অ্যামোনিয়া উৎপাদন ব্যাখ্যা করে।',
            variables: [
              { symbol: 'P', name: 'চাপ', unit: 'atm', min: 50, max: 400, defaultVal: 200 },
              { symbol: 'T', name: 'তাপমাত্রা', unit: '°C', min: 300, max: 600, defaultVal: 450 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'urea-synthesis-reaction',
            title: 'ইউরিয়া সার সংশ্লেষণ বিক্রিয়া',
            formulaHtml: '2NH<sub>3</sub> + CO<sub>2</sub> ⇌ NH<sub>2</sub>COONH<sub>4</sub> → CO(NH<sub>2</sub>)<sub>2</sub> + H<sub>2</sub>O',
        formulaLatex: "2\\text{NH}_3 + \\text{CO}_2 \\rightleftharpoons \\text{NH}_2\\text{COONH}_4 \\rightarrow \\text{CO(NH}_2)_2 + \\text{H}_2\\text{O}",
            shortDesc: 'অ্যামোনিয়া ও কার্বন ডাই-অক্সাইড থেকে শিল্প পর্যায়ে ইউরিয়া সার উৎপাদনের ধাপ শেখায়।',
            variables: [
              { symbol: 'P', name: 'বিক্রিয়ার চাপ', unit: 'atm', min: 100, max: 250, defaultVal: 150 },
              { symbol: 'T', name: 'তাপমাত্রা', unit: '°C', min: 150, max: 220, defaultVal: 185 },
            ],
            hasLiveLab: false,
          },
          {
            id: 'contact-process-sulfuric',
            title: 'স্পর্শ পদ্ধতিতে H₂SO₄ ও ইউরিয়া শিল্প উৎপাদন',
            formulaHtml: '2SO<sub>2</sub> + O<sub>2</sub> ⇌ 2SO<sub>3</sub>  |  CO(NH<sub>2</sub>)<sub>2</sub>',
        formulaLatex: "2\\text{SO}_2 + \\text{O}_2 \\rightleftharpoons 2\\text{SO}_3 | 2\\text{NH}_3 + \\text{CO}_2 \\rightarrow \\text{CO(NH}_2)_2 + \\text{H}_2\\text{O}",
            shortDesc: 'V₂O₅ প্রভাবকের মাধ্যমে স্পর্শ পদ্ধতিতে সালফিউরিক এসিড (ওলিয়ামসহ) এবং উচ্চ চাপে ইউরিয়া সার শিল্প উৎপাদন প্রবাহ দেখায়।',
            variables: [
              { symbol: 'T', name: 'বিক্রিয়ার তাপমাত্রা', unit: '°C', min: 250, max: 650, defaultVal: 450 },
              { symbol: 'P', name: 'চাপ', unit: 'atm', min: 1, max: 10, defaultVal: 2 },
            ],
            hasLiveLab: true,
          },
        ],
      },
    ],
  },
];

/**
 * Returns chapter and topic counts for a given Chemistry paper id.
 */
export function getChemistryCounts(paperId) {
  const paper = chemistrySyllabus.find((item) => item.id === paperId);
  if (!paper) return null;
  const chapterCount = paper.chapters.length;
  const topicCount = paper.chapters.reduce((sum, chapter) => sum + chapter.topics.length, 0);
  return { chapterCount, topicCount };
}
