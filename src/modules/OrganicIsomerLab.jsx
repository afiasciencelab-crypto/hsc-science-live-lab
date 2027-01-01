import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FlipHorizontal2,
  FlaskConical,
  Layers,
  Pill,
  Plus,
  Salad,
  Shapes,
  Trash2,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { toBengaliNumber } from '../data/subjects';

const ISOMER_PAIRS = [
  {
    id: 'functional',
    tabLabel: 'কার্যকরী মূলক (C₂H₆O)',
    formula: 'C₂H₆O',
    type: 'কার্যকরী মূলক সমাণুতা',
    left: {
      name: 'ইথানল',
      struct: 'CH₃−CH₂−OH',
      bp: '78.4 °C',
      polarity: 'তীব্র পোলার (H-বন্ধন আছে)',
      group: '−OH (অ্যালকোহল)',
    },
    right: {
      name: 'ডাইমিথাইল ইথার',
      struct: 'CH₃−O−CH₃',
      bp: '−24.0 °C',
      polarity: 'অল্প পোলার (H-বন্ধন নেই)',
      group: '−O− (ইথার)',
    },
    note: 'একই আণবিক সংকেত (C₂H₆O) হওয়া সত্ত্বেও কার্যকরী মূলক ভিন্ন হওয়ায় স্ফুটনাঙ্কের পার্থক্য প্রায় ১০২°C!',
  },
  {
    id: 'geometric',
    tabLabel: 'জ্যামিতিক (C₄H₈)',
    formula: 'C₄H₈',
    type: 'সিস–ট্রান্স জ্যামিতিক সমাণুতা',
    left: {
      name: 'সিস-বিউট-২-ইন',
      struct: 'একই পাশে দুটি −CH₃',
      bp: '3.7 °C',
      polarity: 'পোলার (μ ≠ 0)',
      group: 'সীমাবদ্ধ C=C π-বন্ধন',
    },
    right: {
      name: 'ট্রান্স-বিউট-২-ইন',
      struct: 'বিপরীত পাশে দুটি −CH₃',
      bp: '0.9 °C',
      polarity: 'অপোলার (μ ≈ 0)',
      group: 'সীমাবদ্ধ C=C π-বন্ধন',
    },
    note: 'C=C দ্বিবন্ধনের π-বন্ধনের কারণে মুক্ত ঘূর্ণন বন্ধ থাকে, তাই দুটি −CH₃ একই বা বিপরীত পাশে স্থির থাকে।',
  },
  {
    id: 'optical',
    tabLabel: 'আলোক (ল্যাকটিক এসিড)',
    formula: 'CH₃−CH(OH)−COOH',
    type: 'আলোক সমাণুতা (এনানশিওমার)',
    left: {
      name: 'd-(+)-ল্যাকটিক এসিড',
      struct: 'দক্ষিণাবর্তী (*C কাইরাল)',
      bp: '122 °C',
      polarity: 'সমতল পোলারিত আলো ডানে ঘোরায়',
      group: '৪টি ভিন্ন মূলক যুক্ত *C',
    },
    right: {
      name: 'l-(−)-ল্যাকটিক এসিড',
      struct: 'বামাবর্তী (*C দর্পণ প্রতিবিম্ব)',
      bp: '122 °C',
      polarity: 'সমতল পোলারিত আলো বামে ঘোরায়',
      group: 'অসমাপতিত দর্পণ প্রতিবিম্ব',
    },
    note: 'কাইরাল কার্বন (*C) থাকায় দুটি প্রতিবিম্ব একে অপরের ওপর কখনোই হুবহু মিলে যায় না (অসমাপতিত)।',
  },
  {
    id: 'chain',
    tabLabel: 'চেইন (C₄H₁₀)',
    formula: 'C₄H₁₀',
    type: 'শিকল / চেইন সমাণুতা',
    left: {
      name: 'n-বিউটেন',
      struct: 'CH₃−CH₂−CH₂−CH₃',
      bp: '−0.5 °C',
      polarity: 'অপোলার (লম্বা শিকল)',
      group: 'সরল ৪-কার্বন শিকল',
    },
    right: {
      name: 'আইসো-বিউটেন',
      struct: 'CH₃−CH(CH₃)−CH₃',
      bp: '−11.7 °C',
      polarity: 'অপোলার (শাখাযুক্ত)',
      group: '৩-কার্বন শিকল + শাখা',
    },
    note: 'লম্বা শিকলের ক্ষেত্রফল বেশি হওয়ায় ভ্যান ডার ওয়ালস আকর্ষণ বেশি; তাই n-বিউটেনের স্ফুটনাঙ্ক বেশি।',
  },
];

function useIsDarkMode() {
  const [isDark, setIsDark] = useState(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : false
  );
  useEffect(() => {
    const root = document.documentElement;
    const observer = new MutationObserver(() => {
      setIsDark(root.classList.contains('dark'));
    });
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);
  return isDark;
}

/* -------------------------------------------------------------------------- */
/* Ball-and-Stick Isomer Canvas                                               */
/* -------------------------------------------------------------------------- */

function IsomerCanvas({ pairId, showMirror, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const propsRef = useRef({ pairId, showMirror, isDark });

  useEffect(() => {
    propsRef.current = { pairId, showMirror, isDark };
  }, [pairId, showMirror, isDark]);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = wrapper.getBoundingClientRect();
      const nextWidth = Math.max(280, Math.floor(rect.width));
      const nextHeight = nextWidth < 500 ? 240 : 300;
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      if (nextWidth === width && nextHeight === height && nextDpr === dpr) return;
      width = nextWidth;
      height = nextHeight;
      dpr = nextDpr;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = '100%';
      canvas.style.height = `${height}px`;
    };

    resize();
    let resizeRaf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(resize);
    });
    ro.observe(wrapper);

    const drawAtom = (x, y, r, color, label, textCol = '#ffffff') => {
      const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, color);
      g.addColorStop(1, '#0f172a');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = textCol;
      ctx.font = `800 ${Math.max(8.5, Math.round(r * 0.72))}px "IBM Plex Mono", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, x, y + 0.5);
      ctx.textBaseline = 'alphabetic';
    };

    const drawBond = (x1, y1, x2, y2, doubleBond = false, highlight = false, dark = false) => {
      ctx.save();
      ctx.strokeStyle = highlight ? '#f59e0b' : dark ? '#cbd5e1' : '#475569';
      ctx.lineCap = 'round';
      if (doubleBond) {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.hypot(dx, dy) || 1;
        const nx = (-dy / len) * 4;
        const ny = (dx / len) * 4;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(x1 + nx, y1 + ny);
        ctx.lineTo(x2 + nx, y2 + ny);
        ctx.stroke();
        ctx.strokeStyle = '#f59e0b';
        ctx.beginPath();
        ctx.moveTo(x1 - nx, y1 - ny);
        ctx.lineTo(x2 - nx, y2 - ny);
        ctx.stroke();
      } else {
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      ctx.restore();
    };

    let rafId = 0;
    let phase = 0;
    let lastTs = performance.now();

    const draw = (ts) => {
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;
      phase += dt;
      const { pairId: pid, showMirror: mirror, isDark: dark } = propsRef.current;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = dark ? '#0b1220' : '#f8fafc';
      ctx.fillRect(0, 0, width, height);

      const bob = Math.sin(phase * 1.8) * 3.5;
      const lx = width * 0.25;
      const rx = width * 0.75;
      const cy = height * 0.5 + bob;
      const s = Math.min(1, width / 560);

      // Center mirror / comparison divider
      ctx.save();
      ctx.strokeStyle = mirror || pid === 'optical' ? '#38bdf8' : dark ? '#334155' : '#cbd5e1';
      ctx.lineWidth = mirror || pid === 'optical' ? 2.5 : 1.5;
      ctx.setLineDash(mirror || pid === 'optical' ? [6, 4] : [3, 5]);
      ctx.beginPath();
      ctx.moveTo(width * 0.5, 28);
      ctx.lineTo(width * 0.5, height - 26);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = mirror || pid === 'optical' ? '#0284c7' : dark ? '#94a3b8' : '#64748b';
      ctx.font = '700 10px "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        mirror || pid === 'optical' ? 'দর্পণ তল (Mirror)' : 'বনাম (VS)',
        width * 0.5,
        20
      );

      if (pid === 'functional') {
        // Left: Ethanol CH3-CH2-OH
        const c1 = [lx - 48 * s, cy + 12 * s];
        const c2 = [lx, cy - 12 * s];
        const o = [lx + 46 * s, cy + 12 * s];
        const h = [lx + 72 * s, cy - 14 * s];
        drawBond(...c1, ...c2, false, false, dark);
        drawBond(...c2, ...o, false, false, dark);
        drawBond(...o, ...h, false, true, dark);
        drawAtom(...c1, 18 * s, '#475569', 'CH₃');
        drawAtom(...c2, 17 * s, '#475569', 'CH₂');
        drawAtom(...o, 16 * s, '#ef4444', 'O');
        drawAtom(...h, 12 * s, '#e2e8f0', 'H', '#0f172a');

        // Right: Dimethyl Ether CH3-O-CH3
        const e1 = [rx - 48 * s, cy + 12 * s];
        const eo = [rx, cy - 12 * s];
        const e2 = [rx + 48 * s, cy + 12 * s];
        drawBond(...e1, ...eo, false, false, dark);
        drawBond(...eo, ...e2, false, false, dark);
        drawAtom(...e1, 18 * s, '#475569', 'CH₃');
        drawAtom(...eo, 17 * s, '#ef4444', 'O');
        drawAtom(...e2, 18 * s, '#475569', 'CH₃');
      } else if (pid === 'geometric') {
        // Left: cis-but-2-ene (both CH3 on top)
        const c1 = [lx - 26 * s, cy + 8 * s];
        const c2 = [lx + 26 * s, cy + 8 * s];
        drawBond(...c1, ...c2, true, true, dark);
        drawBond(...c1, lx - 54 * s, cy - 30 * s, false, false, dark);
        drawBond(...c2, lx + 54 * s, cy - 30 * s, false, false, dark);
        drawBond(...c1, lx - 48 * s, cy + 40 * s, false, false, dark);
        drawBond(...c2, lx + 48 * s, cy + 40 * s, false, false, dark);
        drawAtom(...c1, 14 * s, '#334155', 'C');
        drawAtom(...c2, 14 * s, '#334155', 'C');
        drawAtom(lx - 54 * s, cy - 30 * s, 16 * s, '#10b981', 'CH₃');
        drawAtom(lx + 54 * s, cy - 30 * s, 16 * s, '#10b981', 'CH₃');
        drawAtom(lx - 48 * s, cy + 40 * s, 11 * s, '#e2e8f0', 'H', '#0f172a');
        drawAtom(lx + 48 * s, cy + 40 * s, 11 * s, '#e2e8f0', 'H', '#0f172a');

        // Right: trans-but-2-ene (CH3 opposite sides)
        const t1 = [rx - 26 * s, cy + 4 * s];
        const t2 = [rx + 26 * s, cy + 4 * s];
        drawBond(...t1, ...t2, true, true, dark);
        drawBond(...t1, rx - 54 * s, cy - 34 * s, false, false, dark);
        drawBond(...t2, rx + 54 * s, cy + 40 * s, false, false, dark);
        drawBond(...t1, rx - 48 * s, cy + 40 * s, false, false, dark);
        drawBond(...t2, rx + 48 * s, cy - 34 * s, false, false, dark);
        drawAtom(...t1, 14 * s, '#334155', 'C');
        drawAtom(...t2, 14 * s, '#334155', 'C');
        drawAtom(rx - 54 * s, cy - 34 * s, 16 * s, '#10b981', 'CH₃');
        drawAtom(rx + 54 * s, cy + 40 * s, 16 * s, '#10b981', 'CH₃');
        drawAtom(rx - 48 * s, cy + 40 * s, 11 * s, '#e2e8f0', 'H', '#0f172a');
        drawAtom(rx + 48 * s, cy - 34 * s, 11 * s, '#e2e8f0', 'H', '#0f172a');
      } else if (pid === 'optical') {
        // Left: d-lactic acid (*C center)
        const gTop = [lx, cy - 52 * s];
        const gLeft = [lx - 52 * s, cy + 20 * s];
        const gRight = [lx + 42 * s, cy + 36 * s];
        const gBack = [lx + 40 * s, cy - 22 * s];
        drawBond(lx, cy, ...gTop, false, false, dark);
        drawBond(lx, cy, ...gLeft, false, false, dark);
        drawBond(lx, cy, ...gRight, false, false, dark);
        drawBond(lx, cy, ...gBack, false, false, dark);
        drawAtom(lx, cy, 17 * s, '#f59e0b', '*C', '#0f172a');
        drawAtom(...gTop, 16 * s, '#ef4444', 'OH');
        drawAtom(...gLeft, 18 * s, '#3b82f6', 'COOH');
        drawAtom(...gRight, 16 * s, '#10b981', 'CH₃');
        drawAtom(...gBack, 12 * s, '#e2e8f0', 'H', '#0f172a');

        // Right: l-lactic acid exact mirror image
        const mTop = [rx, cy - 52 * s];
        const mRight = [rx + 52 * s, cy + 20 * s];
        const mLeft = [rx - 42 * s, cy + 36 * s];
        const mBack = [rx - 40 * s, cy - 22 * s];
        drawBond(rx, cy, ...mTop, false, false, dark);
        drawBond(rx, cy, ...mRight, false, false, dark);
        drawBond(rx, cy, ...mLeft, false, false, dark);
        drawBond(rx, cy, ...mBack, false, false, dark);
        drawAtom(rx, cy, 17 * s, '#f59e0b', '*C', '#0f172a');
        drawAtom(...mTop, 16 * s, '#ef4444', 'OH');
        drawAtom(...mRight, 18 * s, '#3b82f6', 'COOH');
        drawAtom(...mLeft, 16 * s, '#10b981', 'CH₃');
        drawAtom(...mBack, 12 * s, '#e2e8f0', 'H', '#0f172a');
      } else {
        // Chain: n-butane vs isobutane
        const b1 = [lx - 66 * s, cy + 14 * s];
        const b2 = [lx - 22 * s, cy - 16 * s];
        const b3 = [lx + 22 * s, cy + 14 * s];
        const b4 = [lx + 66 * s, cy - 16 * s];
        drawBond(...b1, ...b2, false, false, dark);
        drawBond(...b2, ...b3, false, false, dark);
        drawBond(...b3, ...b4, false, false, dark);
        drawAtom(...b1, 16 * s, '#475569', 'CH₃');
        drawAtom(...b2, 15 * s, '#475569', 'CH₂');
        drawAtom(...b3, 15 * s, '#475569', 'CH₂');
        drawAtom(...b4, 16 * s, '#475569', 'CH₃');

        const ic = [rx, cy + 4 * s];
        const i1 = [rx, cy - 48 * s];
        const i2 = [rx - 48 * s, cy + 32 * s];
        const i3 = [rx + 48 * s, cy + 32 * s];
        drawBond(...ic, ...i1, false, false, dark);
        drawBond(...ic, ...i2, false, false, dark);
        drawBond(...ic, ...i3, false, false, dark);
        drawAtom(...ic, 16 * s, '#6366f1', 'CH');
        drawAtom(...i1, 16 * s, '#475569', 'CH₃');
        drawAtom(...i2, 16 * s, '#475569', 'CH₃');
        drawAtom(...i3, 16 * s, '#475569', 'CH₃');
      }

      const pair = ISOMER_PAIRS.find((p) => p.id === pid) || ISOMER_PAIRS[0];
      ctx.fillStyle = dark ? '#e2e8f0' : '#0f172a';
      ctx.font = '700 11.5px "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(pair.left.name, lx, height - 18);
      ctx.fillText(pair.right.name, rx, height - 18);

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      cancelAnimationFrame(resizeRaf);
      ro.disconnect();
    };
  }, []);

  return (
    <div
      ref={wrapperRef}
      className="w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-xs dark:border-slate-700 dark:bg-slate-900"
    >
      <canvas ref={canvasRef} className="block w-full" aria-label="জৈব সমাণুতা বল-অ্যান্ড-স্টিক চিত্র" />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Tab 1: Simulation                                                          */
/* -------------------------------------------------------------------------- */

function SimulationTab() {
  const isDark = useIsDarkMode();
  const [pairId, setPairId] = useState('functional');
  const [showMirror, setShowMirror] = useState(false);

  const pair = ISOMER_PAIRS.find((p) => p.id === pairId) || ISOMER_PAIRS[0];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-white/60 bg-white/55 p-1.5 backdrop-blur-md dark:border-white/15 dark:bg-slate-900/55">
        {ISOMER_PAIRS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              setPairId(p.id);
              setShowMirror(p.id === 'optical');
            }}
            className={`min-h-[42px] flex-1 basis-[135px] rounded-xl px-2.5 py-2 text-center text-xs font-bold transition-all ${
              pairId === p.id
                ? 'bg-white/95 text-slate-900 shadow-sm dark:bg-slate-800/95 dark:text-white'
                : 'text-slate-700 hover:bg-white/50 dark:text-slate-300 dark:hover:bg-slate-800/50'
            }`}
          >
            {p.tabLabel}
          </button>
        ))}
      </div>

      <GuidedBanner text="উপরের যেকোনো সমাণু জোড়া বেছে নিয়ে পাশাপাশি গাঠনিক সংকেত, স্ফুটনাঙ্ক (BP), পোলারিটি আর দর্পণ প্রতিবিম্বের তফাৎ দেখে নিন।" />

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/60 bg-white/75 px-3 py-2.5 backdrop-blur-md shadow-xs dark:border-white/15 dark:bg-slate-900/70 sm:px-4">
        <div className="text-xs">
          <span className="font-bold text-slate-900 dark:text-white">{pair.type}</span>
          <span className="ml-2 font-mono font-semibold text-sky-700 dark:text-sky-300">({pair.formula})</span>
        </div>
        <button
          type="button"
          onClick={() => setShowMirror((m) => !m)}
          className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-all ${
            showMirror
              ? 'border-sky-500 bg-sky-50/90 text-sky-800 dark:bg-sky-950/60 dark:text-sky-200'
              : 'border-white/60 bg-white/65 text-slate-700 hover:bg-white/90 dark:border-white/15 dark:bg-slate-800/65 dark:text-slate-200'
          }`}
        >
          <FlipHorizontal2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{showMirror ? 'দর্পণ চালু' : 'তুলনা / দর্পণ'}</span>
        </button>
      </div>

      <IsomerCanvas pairId={pairId} showMirror={showMirror} isDark={isDark} />

      <div className="grid gap-3 sm:grid-cols-2">
        {[pair.left, pair.right].map((item) => (
          <div
            key={item.name}
            className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5"
          >
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">{item.name}</h4>
            <p className="mt-1 font-mono text-xs font-semibold text-sky-700 dark:text-sky-300">
              {item.struct}
            </p>
            <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px]">
              <div className="rounded-xl border border-white/60 bg-white/65 p-2.5 dark:border-white/15 dark:bg-slate-800/60">
                <span className="block text-slate-600 dark:text-slate-300">স্ফুটনাঙ্ক (BP)</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-white">{item.bp}</span>
              </div>
              <div className="rounded-xl border border-white/60 bg-white/65 p-2.5 dark:border-white/15 dark:bg-slate-800/60">
                <span className="block text-slate-600 dark:text-slate-300">বৈশিষ্ট্য</span>
                <span className="font-semibold text-slate-800 dark:text-slate-100">{item.polarity}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      <p className="rounded-xl border border-sky-200/80 bg-sky-50/75 px-3.5 py-2.5 text-xs leading-relaxed text-sky-950 backdrop-blur-md dark:border-sky-800/60 dark:bg-sky-950/35 dark:text-sky-100">
        <strong>মূল পর্যবেক্ষণ:</strong> {pair.note}
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Tab 2: 5-Step Guide                                                        */
/* -------------------------------------------------------------------------- */

const STEPS = [
  {
    step: 1,
    title: 'সমাণুতার সংজ্ঞা ও শ্রেণিবিভাগ',
    explanation:
      'যেসব জৈব যৌগের আণবিক সংকেত একই, কিন্তু গঠন বা ত্রিমাত্রিক সাজানোর ধরন আলাদা হওয়ায় ভৌত ও রাসায়নিক ধর্মে পার্থক্য দেখা যায়, তাদের পরস্পরের সমাণু বলে। এটি প্রধানত ২ প্রকার: গাঠনিক ও স্টেরিও (ত্রিমাত্রিক)।',
    formulaHtml: 'সমাণুতা → গাঠনিক (চেইন, অবস্থান, কার্যকরী) | স্টেরিও (জ্যামিতিক, আলোক)',
    formulaLatex: '\\text{সমাণুতা} \\rightarrow \\text{গাঠনিক (চেইন, অবস্থান, কার্যকরী)} ; \\text{স্টেরিও (জ্যামিতিক, আলোক)}',
    note: 'জৈব যৌগের এত বিশাল বৈচিত্র্যের পেছনে বড় ভূমিকা রাখে এই সমাণুতা।',
  },
  {
    step: 2,
    title: 'কার্যকরী মূলক ও চেইন সমাণুতা',
    explanation:
      'কার্যকরী মূলক আলাদা হলে কার্যকরী মূলক সমাণুতা (যেমন −OH বনাম −O−), আর কার্বন শিকলের শাখা-বিন্যাস বদলে গেলে চেইন সমাণুতা তৈরি হয়।',
    formulaHtml: 'C<sub>2</sub>H<sub>6</sub>O : CH<sub>3</sub>CH<sub>2</sub>OH (−OH)  vs  CH<sub>3</sub>OCH<sub>3</sub> (−O−)',
    formulaLatex: '\\text{C}_2\\text{H}_6\\text{O}:\\; \\text{CH}_3\\text{CH}_2\\text{OH}\\;(-\\text{OH}) ; \\text{vs}\\; \\text{CH}_3\\text{OCH}_3\\;(-\\text{O}-)',
    note: 'দুই যৌগেরই আণবিক ভর ৪৬, অথচ এদের রাসায়নিক বিক্রিয়া সম্পূর্ণ আলাদা।',
  },
  {
    step: 3,
    title: 'IUPAC নামকরণের মূল নিয়ম',
    explanation:
      'সর্বোচ্চ সংখ্যক কার্বন আর প্রধান কার্যকরী মূলকওয়ালা দীর্ঘতম শিকল বেছে নিয়ে কার্যকরী মূলককে সবচেয়ে ছোট অবস্থান নম্বর দিয়ে নামকরণ করা হয়।',
    formulaHtml: 'উপসর্গ (শাখা) + মূলশব্দ (কার্বন সংখ্যা) + প্রত্যয় (কার্যকরী মূলক)',
    formulaLatex: '\\text{উপসর্গ (শাখা)} + \\text{মূলশব্দ (কার্বন)} ; + \\text{প্রত্যয় (কার্যকরী মূলক)}',
    note: 'অগ্রাধিকার ক্রম: −COOH > −CHO > −CO− > −OH > C=C।',
  },
  {
    step: 4,
    title: 'জ্যামিতিক (সিস–ট্রান্স) সমাণুতার শর্ত',
    explanation:
      'কার্বন-কার্বন দ্বিবন্ধন (C=C) বা চক্রের কারণে মুক্ত ঘূর্ণন বন্ধ থাকতে হবে এবং দ্বিবন্ধনের প্রতিটি কার্বনে দুটি ভিন্ন মূলক যুক্ত থাকতে হবে।',
    formulaHtml: 'abC = Cab  →  সিস (একই পাশে)  |  ট্রান্স (বিপরীত পাশে)',
    formulaLatex: 'ab\\text{C}=\\text{C}ab ; \\text{সিস (একই পাশে)} \\mid \\text{ট্রান্স (বিপরীত পাশে)}',
    note: 'সিস-সমাণু সাধারণত পোলার হয়, আর ট্রান্স-সমাণু প্রায় অপোলার।',
  },
  {
    step: 5,
    title: 'আলোক সমাণুতা ও কাইরাল কার্বন (*C)',
    explanation:
      'কোনো কার্বনের চারটি হাতে চারটি সম্পূর্ণ ভিন্ন পরমাণু বা মূলক যুক্ত থাকলে তাকে কাইরাল বা অপ্রতিসম কার্বন (*C) বলে। এর দর্পণ প্রতিবিম্ব পরস্পর মিলে যায় না এবং সমতল পোলারিত আলোকে ডানে (d) বা বামে (l) ঘুরিয়ে দেয়।',
    formulaHtml: 'অসমাপতিত দর্পণ প্রতিবিম্ব = এনানশিওমার (d ও l সমাণু)',
    formulaLatex: '\\text{অসমাপতিত দর্পণ প্রতিবিম্ব} ; = \\text{এনানশিওমার}\\;(d, l)',
    note: 'সমমোলার d ও l মিশ্রণকে রেসিমিক মিশ্রণ বলে, যা আলোক নিষ্ক্রিয়।',
  },
];

function DerivationTab() {
  const [visible, setVisible] = useState(1);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/60 bg-white/75 px-3 py-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:px-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            সমাণুতার শ্রেণিবিভাগ, IUPAC ও আলোক সক্রিয়তার শর্ত
          </h3>
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
            ধাপ {toBengaliNumber(visible)} / {toBengaliNumber(STEPS.length)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={visible <= 1}
            onClick={() => setVisible((s) => Math.max(1, s - 1))}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-white/60 bg-white/65 px-3 text-xs font-semibold text-slate-800 disabled:opacity-45 dark:border-white/15 dark:bg-slate-800/65 dark:text-slate-100"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>পূর্ববর্তী</span>
          </button>
          <button
            type="button"
            disabled={visible >= STEPS.length}
            onClick={() => setVisible((s) => Math.min(STEPS.length, s + 1))}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-sky-600 px-3.5 text-xs font-bold text-white shadow-xs disabled:opacity-45 dark:bg-sky-500 dark:text-slate-950"
          >
            <span>পরবর্তী ধাপ</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="h-2 overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700/80">
        <div
          className="h-full rounded-full bg-sky-600 transition-all duration-300 dark:bg-sky-400"
          style={{ width: `${(visible / STEPS.length) * 100}%` }}
        />
      </div>

      <div className="space-y-3">
        {STEPS.slice(0, visible).map((item) => (
          <div
            key={item.step}
            className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5"
          >
            <div className="mb-2 flex items-center gap-2.5">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sky-600 font-mono text-xs font-bold text-white dark:bg-sky-500 dark:text-slate-950">
                {toBengaliNumber(item.step)}
              </span>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">{item.title}</h4>
            </div>
            <p className="mb-3 text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200">
              {item.explanation}
            </p>
            <FormulaRenderer latex={item.formulaLatex} html={item.formulaHtml} label="" className="py-3 text-[13px] sm:text-base" />
            <p className="mt-2.5 text-xs font-medium text-slate-600 dark:text-slate-300">{item.note}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Tab 3: Why & How Accordions                                                */
/* -------------------------------------------------------------------------- */

const WHY_ITEMS = [
  {
    id: 'h-bond',
    q: 'ইথানল ও ডাইমিথাইল ইথারের সংকেত এক হলেও ইথানলের স্ফুটনাঙ্ক এত বেশি কেন (হাইড্রোজেন বন্ধন)?',
    a: 'ইথানলে (CH₃CH₂OH) তীব্র তড়িৎ ঋণাত্মক অক্সিজেনের সাথে সরাসরি যুক্ত হাইড্রোজেন (−O−H) থাকায় অণুগুলোর মধ্যে শক্তিশালী আন্তঃআণবিক হাইড্রোজেন বন্ধন গড়ে ওঠে। এটা ভাঙতে অনেক বেশি তাপশক্তি লাগে (স্ফুটনাঙ্ক ৭৮.৪°C)। কিন্তু ডাইমিথাইল ইথারে (CH₃OCH₃) কোনো −O−H বন্ধন না থাকায় দুর্বল ডাইপোল-ডাইপোল আকর্ষণ কাজ করে; তাই এটি ঘরের তাপমাত্রায়ই গ্যাস হয়ে থাকে (স্ফুটনাঙ্ক −২৪°C)।',
  },
  {
    id: 'cis-trans-alkene',
    q: 'অ্যালকিনে সিস-ট্রান্স সমাণুতা হয় কিন্তু অ্যালকেনে হয় না কেন?',
    a: 'অ্যালকেনে কার্বন-কার্বন কেবল একক σ-বন্ধন থাকে, যার অক্ষ ঘিরে অণুগুলো কক্ষ তাপমাত্রায় অবাধে ঘুরতে পারে। ফলে কোনো নির্দিষ্ট অবস্থান স্থির থাকে না। অন্যদিকে অ্যালকিনে একটি σ ও একটি π-বন্ধন থাকে—এই π-বন্ধন না ভেঙে ঘূর্ণন সম্ভব নয়। তাই মূলকগুলো একই বা বিপরীত পাশে আটকে থেকে সিস ও ট্রান্স সমাণু তৈরি করে।',
  },
  {
    id: 'chiral-active',
    q: 'কাইরাল কার্বন থাকলেই কি যৌগ আলোক সক্রিয় হয়?',
    a: 'না, সবসময় নয়! কোনো যৌগে যদি ২টি কাইরাল কার্বন থাকে কিন্তু ভেতরে প্রতিসাম্য তল (Plane of Symmetry) থাকে—যেমন মেসো-টারটারিক এসিড—তাহলে অর্ধেক অণুর ঘূর্ণন বাকি অর্ধেককে বাতিল করে দেয় এবং যৌগটি আলোক নিষ্ক্রিয় হয়ে পড়ে। একইভাবে d ও l সমাণুর সমমোলার রেসিমিক মিশ্রণও আলোক নিষ্ক্রিয়।',
  },
];

function WhyHowTab() {
  const [openId, setOpenId] = useState(WHY_ITEMS[0].id);

  return (
    <div className="space-y-3">
      {WHY_ITEMS.map((item, idx) => {
        const isOpen = openId === item.id;
        return (
          <div
            key={item.id}
            className="overflow-hidden rounded-2xl border border-white/60 bg-white/75 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70"
          >
            <button
              type="button"
              onClick={() => setOpenId(isOpen ? '' : item.id)}
              aria-expanded={isOpen}
              className="flex min-h-[54px] w-full items-center justify-between gap-3 px-3 py-3 text-left transition-colors hover:bg-white/60 dark:hover:bg-slate-800/60 sm:px-4"
            >
              <div className="flex items-center gap-3">
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-100/90 font-mono text-xs font-bold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                  {toBengaliNumber(idx + 1)}
                </span>
                <span className="text-sm font-bold text-slate-900 dark:text-white">{item.q}</span>
              </div>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${
                  isOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>
            {isOpen && (
              <div className="border-t border-white/50 bg-white/50 px-3 py-3 text-sm font-normal leading-relaxed text-slate-700 dark:border-white/10 dark:bg-slate-950/35 dark:text-slate-200 sm:px-4">
                {item.a}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Tab 4: Virtual Practical — Functional Group Test Tube Lab                  */
/* -------------------------------------------------------------------------- */

const SAMPLES = [
  { id: 'alcohol', label: 'নমুনা A (অ্যালকোহল −OH)' },
  { id: 'aldehyde', label: 'নমুনা B (অ্যালডিহাইড −CHO)' },
  { id: 'ketone', label: 'নমুনা C (কিটোন −CO−)' },
  { id: 'alkene', label: 'নমুনা D (অ্যালকিন C=C)' },
];

const REAGENTS = [
  { id: 'na', label: 'Na ধাতু' },
  { id: 'dnp', label: '2,4-DNP বিকারক' },
  { id: 'tollens', label: 'টলেন বিকারক' },
  { id: 'br2', label: 'Br₂ পানি' },
];

function getTestOutcome(sampleId, reagentId) {
  if (reagentId === 'na') {
    return sampleId === 'alcohol'
      ? { positive: true, color: '#e0f2fe', effect: 'bubbles', text: 'তীব্র H₂ গ্যাস বুদবুদ নির্গত! (−OH নিশ্চিত)' }
      : { positive: false, color: '#e2e8f0', effect: 'none', text: 'কোনো বিক্রিয়া হয়নি' };
  }
  if (reagentId === 'dnp') {
    return sampleId === 'aldehyde' || sampleId === 'ketone'
      ? { positive: true, color: '#f97316', effect: 'ppt', text: 'হলুদ-কমলা অধঃক্ষেপ! (কার্বনিল >C=O নিশ্চিত)' }
      : { positive: false, color: '#fef08a', effect: 'none', text: 'কোনো অধঃক্ষেপ নেই' };
  }
  if (reagentId === 'tollens') {
    return sampleId === 'aldehyde'
      ? { positive: true, color: '#cbd5e1', effect: 'mirror', text: 'রৌপ্য দর্পণ (Silver Mirror!) গঠিত (−CHO নিশ্চিত)' }
      : { positive: false, color: '#e2e8f0', effect: 'none', text: 'রৌপ্য দর্পণ গঠিত হয়নি' };
  }
  return sampleId === 'alkene'
    ? { positive: true, color: '#f8fafc', effect: 'clear', text: 'লাল-বাদামী Br₂ পানি বর্ণহীন হলো! (C=C নিশ্চিত)' }
    : { positive: false, color: '#b45309', effect: 'none', text: 'Br₂ পানির বাদামী বর্ণ অপরিবর্তিত' };
}

function PracticalTab() {
  const [sampleId, setSampleId] = useState('aldehyde');
  const [reagentId, setReagentId] = useState('tollens');
  const [logs, setLogs] = useState([]);

  const sample = SAMPLES.find((s) => s.id === sampleId) || SAMPLES[0];
  const reagent = REAGENTS.find((r) => r.id === reagentId) || REAGENTS[0];
  const outcome = getTestOutcome(sampleId, reagentId);

  const recordLog = () => {
    setLogs((prev) => [
      {
        uid: `${Date.now()}`,
        sample: sample.label,
        reagent: reagent.label,
        result: outcome.text,
        positive: outcome.positive,
      },
      ...prev,
    ]);
  };

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <PracticalStepHeader
          step={1}
          title="পরীক্ষার মান ঠিক করুন"
          hint="একটি জৈব নমুনা এবং কার্যকরী মূলক শনাক্তকরণ বিকারক নির্বাচন করুন"
        />
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <p className="mb-2 text-xs font-bold text-slate-900 dark:text-white">
              জৈব নমুনা
            </p>
          <div className="flex flex-wrap gap-1.5">
            {SAMPLES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSampleId(s.id)}
                className={`min-h-[42px] flex-1 basis-[150px] rounded-xl border px-3 text-xs font-bold transition-all ${
                  sampleId === s.id
                    ? 'border-slate-900 bg-slate-900 text-white shadow-xs dark:border-white/80 dark:bg-slate-100 dark:text-slate-900'
                    : 'border-white/60 bg-white/60 text-slate-700 hover:bg-white/90 dark:border-white/15 dark:bg-slate-800/60 dark:text-slate-200'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs font-bold text-slate-900 dark:text-white">
            বিকারক
          </p>
          <div className="flex flex-wrap gap-1.5">
            {REAGENTS.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setReagentId(r.id)}
                className={`min-h-[42px] flex-1 basis-[125px] rounded-xl border px-3 text-xs font-bold transition-all ${
                  reagentId === r.id
                    ? 'border-sky-600 bg-sky-50/90 text-sky-900 shadow-xs dark:border-sky-400 dark:bg-sky-950/60 dark:text-sky-100'
                    : 'border-white/60 bg-white/60 text-slate-700 hover:bg-white/90 dark:border-white/15 dark:bg-slate-800/60 dark:text-slate-200'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
        </div>
      </div>

      <PracticalStepHeader step={2} title="রিডিং সংগ্রহ করুন" className="mb-0" />

      {/* Animated Test Tube Visual Card */}
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-white/20 bg-slate-950/90 p-5 text-white backdrop-blur-md shadow-sm sm:flex-row sm:justify-around">
        <div className="relative h-44 w-16 overflow-hidden rounded-b-full border-x-2 border-b-2 border-slate-300 bg-slate-900/70">
          <div
            className="absolute inset-x-0 bottom-0 h-24 transition-all duration-500"
            style={{
              background:
                outcome.effect === 'mirror'
                  ? 'linear-gradient(135deg, #f8fafc 0%, #94a3b8 45%, #e2e8f0 70%, #64748b 100%)'
                  : outcome.color,
            }}
          />
          {outcome.effect === 'bubbles' && (
            <>
              <span className="absolute bottom-6 left-3 h-2.5 w-2.5 animate-bounce rounded-full bg-white/80" />
              <span className="absolute bottom-10 right-3 h-2 w-2 animate-bounce rounded-full bg-white/80" />
              <span className="absolute bottom-16 left-6 h-3 w-3 animate-bounce rounded-full bg-white/80" />
            </>
          )}
          {outcome.effect === 'ppt' && (
            <div className="absolute inset-x-0 bottom-0 h-7 rounded-b-full bg-orange-600/95" />
          )}
        </div>

        <div className="max-w-sm space-y-2.5 text-center sm:text-left">
          <span
            className={`inline-block rounded-lg px-2.5 py-1 text-xs font-bold ${
              outcome.positive
                ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/40'
                : 'bg-slate-800 text-slate-300'
            }`}
          >
            {outcome.positive ? 'ইতিবাচক পরীক্ষা ✓' : 'নেতিবাচক পরীক্ষা'}
          </span>
          <p className="text-sm font-bold text-white">{outcome.text}</p>
          <p className="text-xs text-slate-300">
            নমুনা: {sample.label} + বিকারক: {reagent.label}
          </p>
          <button
            type="button"
            onClick={recordLog}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-500 px-4 text-xs font-bold text-slate-950 hover:bg-emerald-400"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>রিডিং নিন</span>
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border border-white/60 bg-white/75 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/50 px-3 py-2.5 dark:border-white/10 sm:px-4">
          <PracticalStepHeader step={3} title="পর্যবেক্ষণ সারণি ও গ্রাফ" className="mb-0" />
          {logs.length > 0 && (
            <button
              type="button"
              onClick={() => setLogs([])}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> মুছুন
            </button>
          )}
        </div>
        <table className="w-full text-left text-xs sm:text-sm">
          <thead className="bg-white/60 text-slate-700 dark:bg-slate-950/50 dark:text-slate-300">
            <tr>
              <th className="px-2 py-2 font-semibold sm:px-3">নমুনা</th>
              <th className="px-2 py-2 font-semibold sm:px-3">বিকারক</th>
              <th className="px-2 py-2 font-semibold sm:px-3">ফলাফল</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/60 dark:divide-slate-700/60">
            {logs.length === 0 ? (
              <tr>
                <td colSpan={3} className="px-3 py-4 text-center text-slate-600 dark:text-slate-300">
                  বিকারক প্রয়োগ করে <strong>“রিডিং নিন”</strong> বাটনে চাপ দিন।
                </td>
              </tr>
            ) : (
              logs.map((row) => (
                <tr key={row.uid}>
                  <td className="px-2 py-2 font-semibold text-slate-900 dark:text-white sm:px-3">{row.sample}</td>
                  <td className="px-2 py-2 font-mono text-slate-700 dark:text-slate-200 sm:px-3">{row.reagent}</td>
                  <td
                    className={`px-2 py-2 font-semibold sm:px-3 ${
                      row.positive ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {row.result}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Tab 5: Real-World Applications                                             */
/* -------------------------------------------------------------------------- */

function ApplicationTab() {
  return (
    <div className="grid gap-3 md:grid-cols-3">
      <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <div className="mb-2 flex items-center gap-2 text-rose-600 dark:text-rose-400">
          <Pill className="h-5 w-5" aria-hidden="true" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            ওষুধ শিল্পে আলোক সমাণুতা
          </h4>
        </div>
        <p className="text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200">
          একটি ওষুধের দুটি এনানশিওমারের একটি হয়তো রোগ সারায়, কিন্তু অন্যটি মারাত্মক পার্শ্বপ্রতিক্রিয়া ঘটাতে পারে—যেমন থ্যালিডোমাইড! তাই আধুনিক ফার্মাসিউটিক্যালস কেবল নিরাপদ একক সমাণুটুকুই আলাদা করে ওষুধ বানায়।
        </p>
      </div>

      <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <div className="mb-2 flex items-center gap-2 text-amber-600 dark:text-amber-400">
          <Salad className="h-5 w-5" aria-hidden="true" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            খাদ্যে সিস-ফ্যাট বনাম ট্রান্স-ফ্যাট
          </h4>
        </div>
        <p className="text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200">
          প্রাকৃতিক উদ্ভিজ্জ তেলে থাকে স্বাস্থ্যকর সিস-অসম্পৃক্ত ফ্যাট, যা ঘরের তাপমাত্রায় তরল থাকে। কিন্তু কৃত্রিমভাবে তৈরি ট্রান্স-ফ্যাট (সোজা গড়নের) রক্তনালীতে জমে হৃদরোগের ঝুঁকি বাড়িয়ে দেয়।
        </p>
      </div>

      <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <div className="mb-2 flex items-center gap-2 text-sky-600 dark:text-sky-400">
          <Layers className="h-5 w-5" aria-hidden="true" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">জৈব পলিমার ও উপাদান</h4>
        </div>
        <p className="text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200">
          শাখাবিহীন আর শাখাযুক্ত চেইন বিন্যাসই ঠিক করে দেয় পলিথিন কতটা মজবুত হবে—যেমন HDPE দিয়ে তৈরি হয় শক্ত বোতল আর LDPE দিয়ে নমনীয় ব্যাগ।
        </p>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Main Export                                                                */
/* -------------------------------------------------------------------------- */

export function OrganicIsomerLab({ topic, activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;

  return (
    <div className="space-y-3">
      {topic?.title && (
        <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
          {topic.id === 'alkane-combustion-reaction' ? (
            <Shapes className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
          ) : (
            <FlaskConical className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
          )}
          <span>{topic.title} — বল-অ্যান্ড-স্টিক সমাণুতা ও বিকারক পরীক্ষাগার</span>
        </div>
      )}
      <SimulationTab />
    </div>
  );
}
