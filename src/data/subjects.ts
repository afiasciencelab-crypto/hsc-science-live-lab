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
  thumbnail: string;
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
    thumbnail: '/assets/aistudio/IMG_0123d499-c59f-49c6-b7d8-30a31835fd82_ab7bf634.jpg',
    cardBg: 'backdrop-blur-xl bg-sky-50/75 dark:bg-sky-950/45 shadow-[0_8px_30px_rgba(2,132,199,0.08)] dark:shadow-[0_8px_32px_rgba(0,0,0,0.42)]',
    cardBorder: 'border-white/75 dark:border-sky-400/20',
    iconBg: 'bg-sky-100/90 dark:bg-sky-500/20 border border-sky-200/80 dark:border-sky-400/25',
    iconColor: 'text-sky-700 dark:text-sky-200',
    accentText: 'text-sky-800 dark:text-sky-300',
    accentBar: 'bg-sky-600 dark:bg-sky-400',
    activeNavBg: 'bg-sky-100/80 dark:bg-sky-500/20',
    activeNavText: 'text-sky-900 dark:text-sky-100',
    hoverBorder: 'hover:border-sky-400/80 dark:hover:border-sky-400/50',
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
    thumbnail: '/assets/aistudio/IMG_ab3561bd-57fe-4724-8fa3-43662beb2bbe_4fffbe1b.jpg',
    cardBg: 'backdrop-blur-xl bg-indigo-50/75 dark:bg-indigo-950/45 shadow-[0_8px_30px_rgba(79,70,229,0.08)] dark:shadow-[0_8px_32px_rgba(0,0,0,0.42)]',
    cardBorder: 'border-white/75 dark:border-indigo-400/20',
    iconBg: 'bg-indigo-100/90 dark:bg-indigo-500/20 border border-indigo-200/80 dark:border-indigo-400/25',
    iconColor: 'text-indigo-700 dark:text-indigo-200',
    accentText: 'text-indigo-800 dark:text-indigo-300',
    accentBar: 'bg-indigo-600 dark:bg-indigo-400',
    activeNavBg: 'bg-indigo-100/80 dark:bg-indigo-500/20',
    activeNavText: 'text-indigo-900 dark:text-indigo-100',
    hoverBorder: 'hover:border-indigo-400/80 dark:hover:border-indigo-400/50',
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
    thumbnail: '/assets/aistudio/IMG_71d74452-3259-45d6-8286-dd78db6291ca_13342c52.jpg',
    cardBg: 'backdrop-blur-xl bg-teal-50/75 dark:bg-teal-950/45 shadow-[0_8px_30px_rgba(13,148,136,0.08)] dark:shadow-[0_8px_32px_rgba(0,0,0,0.42)]',
    cardBorder: 'border-white/75 dark:border-teal-400/20',
    iconBg: 'bg-teal-100/90 dark:bg-teal-500/20 border border-teal-200/80 dark:border-teal-400/25',
    iconColor: 'text-teal-700 dark:text-teal-200',
    accentText: 'text-teal-800 dark:text-teal-300',
    accentBar: 'bg-teal-600 dark:bg-teal-400',
    activeNavBg: 'bg-teal-100/80 dark:bg-teal-500/20',
    activeNavText: 'text-teal-900 dark:text-teal-100',
    hoverBorder: 'hover:border-teal-400/80 dark:hover:border-teal-400/50',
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
    thumbnail: '/assets/aistudio/IMG_1728d9a6-789e-46bb-85fb-124fd0218627_22a5fe4e.jpg',
    cardBg: 'backdrop-blur-xl bg-amber-50/75 dark:bg-amber-950/40 shadow-[0_8px_30px_rgba(217,119,6,0.08)] dark:shadow-[0_8px_32px_rgba(0,0,0,0.42)]',
    cardBorder: 'border-white/75 dark:border-amber-400/20',
    iconBg: 'bg-amber-100/90 dark:bg-amber-500/20 border border-amber-200/80 dark:border-amber-400/25',
    iconColor: 'text-amber-700 dark:text-amber-200',
    accentText: 'text-amber-800 dark:text-amber-300',
    accentBar: 'bg-amber-600 dark:bg-amber-400',
    activeNavBg: 'bg-amber-100/80 dark:bg-amber-500/20',
    activeNavText: 'text-amber-900 dark:text-amber-100',
    hoverBorder: 'hover:border-amber-400/80 dark:hover:border-amber-400/50',
  },
];

const BENGALI_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBengaliNumber(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => BENGALI_DIGITS[Number(digit)] ?? digit);
}
