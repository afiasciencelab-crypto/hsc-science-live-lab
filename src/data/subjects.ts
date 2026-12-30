export type SubjectId = 'physics-1' | 'physics-2' | 'chemistry-1' | 'chemistry-2';

export type SubjectIconKey = 'orbit' | 'zap' | 'flask' | 'flame';

export interface SubjectItem {
  id: SubjectId;
  title: string;
  shortTitle: string;
  discipline: string;
  paperLabel: string;
  description: string;
  keywords: string[];
  icon: SubjectIconKey;
  /** Light and dark color classes tuned for contrast and 60-30-10 discipline */
  cardBg: string;
  cardBorder: string;
  iconBg: string;
  iconColor: string;
  accentText: string;
  accentBar: string;
  activeNavBg: string;
  activeNavText: string;
  hoverBorder: string;
}

export const SUBJECTS: SubjectItem[] = [
  {
    id: 'physics-1',
    title: 'পদার্থবিজ্ঞান ১ম পত্র',
    shortTitle: 'পদার্থ ১ম',
    discipline: 'পদার্থবিজ্ঞান',
    paperLabel: 'প্রথম পত্র',
    description: 'ভেক্টর, গতিবিদ্যা, নিউটনীয় বলবিদ্যা, কাজ-শক্তি, মহাকর্ষ ও তরঙ্গের ইন্টারেক্টিভ ল্যাব।',
    keywords: ['ভেক্টর', 'গতিবিদ্যা', 'বলবিদ্যা', 'মহাকর্ষ', 'তরঙ্গ', 'পদার্থবিজ্ঞান', 'physics', '1st'],
    icon: 'orbit',
    cardBg: 'bg-sky-50/70 dark:bg-sky-950/30',
    cardBorder: 'border-sky-200/80 dark:border-sky-900/70',
    iconBg: 'bg-sky-100 dark:bg-sky-900/60',
    iconColor: 'text-sky-700 dark:text-sky-300',
    accentText: 'text-sky-700 dark:text-sky-300',
    accentBar: 'bg-sky-600 dark:bg-sky-400',
    activeNavBg: 'bg-sky-50 dark:bg-sky-950/60',
    activeNavText: 'text-sky-800 dark:text-sky-200',
    hoverBorder: 'hover:border-sky-400 dark:hover:border-sky-700',
  },
  {
    id: 'physics-2',
    title: 'পদার্থবিজ্ঞান ২য় পত্র',
    shortTitle: 'পদার্থ ২য়',
    discipline: 'পদার্থবিজ্ঞান',
    paperLabel: 'দ্বিতীয় পত্র',
    description: 'তাপগতিবিদ্যা, স্থির ও চল তড়িৎ, চুম্বকত্ব, আলোকবিজ্ঞান ও আধুনিক পদার্থবিজ্ঞান।',
    keywords: ['তাপগতিবিদ্যা', 'তড়িৎ', 'চুম্বকত্ব', 'আলো', 'ভৌত আলোকবিজ্ঞান', 'পদার্থবিজ্ঞান', 'physics', '2nd'],
    icon: 'zap',
    cardBg: 'bg-indigo-50/70 dark:bg-indigo-950/30',
    cardBorder: 'border-indigo-200/80 dark:border-indigo-900/70',
    iconBg: 'bg-indigo-100 dark:bg-indigo-900/60',
    iconColor: 'text-indigo-700 dark:text-indigo-300',
    accentText: 'text-indigo-700 dark:text-indigo-300',
    accentBar: 'bg-indigo-600 dark:bg-indigo-400',
    activeNavBg: 'bg-indigo-50 dark:bg-indigo-950/60',
    activeNavText: 'text-indigo-800 dark:text-indigo-200',
    hoverBorder: 'hover:border-indigo-400 dark:hover:border-indigo-700',
  },
  {
    id: 'chemistry-1',
    title: 'রসায়ন ১ম পত্র',
    shortTitle: 'রসায়ন ১ম',
    discipline: 'রসায়ন',
    paperLabel: 'প্রথম পত্র',
    description: 'পরমাণুর গঠন, মৌলের পর্যায়বৃত্ত ধর্ম, রাসায়নিক বন্ধন, বিক্রিয়া ও অম্ল-ক্ষারক সাম্যাবস্থা।',
    keywords: ['পরমাণু', 'পর্যায় সারণি', 'বন্ধন', 'সাম্যাবস্থা', 'মোল', 'রসায়ন', 'chemistry', '1st'],
    icon: 'flask',
    cardBg: 'bg-teal-50/70 dark:bg-teal-950/30',
    cardBorder: 'border-teal-200/80 dark:border-teal-900/70',
    iconBg: 'bg-teal-100 dark:bg-teal-900/60',
    iconColor: 'text-teal-700 dark:text-teal-300',
    accentText: 'text-teal-700 dark:text-teal-300',
    accentBar: 'bg-teal-600 dark:bg-teal-400',
    activeNavBg: 'bg-teal-50 dark:bg-teal-950/60',
    activeNavText: 'text-teal-800 dark:text-teal-200',
    hoverBorder: 'hover:border-teal-400 dark:hover:border-teal-700',
  },
  {
    id: 'chemistry-2',
    title: 'রসায়ন ২য় পত্র',
    shortTitle: 'রসায়ন ২য়',
    discipline: 'রসায়ন',
    paperLabel: 'দ্বিতীয় পত্র',
    description: 'পরিবেশ রসায়ন, জৈব যৌগ, পরিমাণগত রসায়ন, টাইট্রেশন ও তড়িৎ রসায়নের পরীক্ষাগার।',
    keywords: ['পরিবেশ রসায়ন', 'জৈব যৌগ', 'টাইট্রেশন', 'তড়িৎ রসায়ন', 'গ্যাস', 'রসায়ন', 'chemistry', '2nd'],
    icon: 'flame',
    cardBg: 'bg-amber-50/70 dark:bg-amber-950/30',
    cardBorder: 'border-amber-200/80 dark:border-amber-900/70',
    iconBg: 'bg-amber-100 dark:bg-amber-900/60',
    iconColor: 'text-amber-700 dark:text-amber-300',
    accentText: 'text-amber-700 dark:text-amber-300',
    accentBar: 'bg-amber-600 dark:bg-amber-400',
    activeNavBg: 'bg-amber-50 dark:bg-amber-950/60',
    activeNavText: 'text-amber-800 dark:text-amber-200',
    hoverBorder: 'hover:border-amber-400 dark:hover:border-amber-700',
  },
];

const BENGALI_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBengaliNumber(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => BENGALI_DIGITS[Number(digit)] ?? digit);
}
