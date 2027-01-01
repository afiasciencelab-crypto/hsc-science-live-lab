import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Atom,
  Box,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Droplets,
  LineChart,
  Pause,
  Play,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { toBengaliNumber } from '../data/subjects';

/* -------------------------------------------------------------------------- */
/* Elements Data: Periods 1–4 (Z = 1..36, H to Kr)                            */
/* radius: empirical/covalent pm | ie: kJ/mol | ea: kJ/mol released | en: Pauling */
/* -------------------------------------------------------------------------- */

const ELEMENTS = [
  // Period 1
  { z: 1, sym: 'H', name: 'হাইড্রোজেন', p: 1, c: 1, shells: [1], cfg: '1s¹', radius: 53, ie: 1312, ea: 73, en: 2.2 },
  { z: 2, sym: 'He', name: 'হিলিয়াম', p: 1, c: 18, shells: [2], cfg: '1s²', radius: 31, ie: 2372, ea: 0, en: null },

  // Period 2
  { z: 3, sym: 'Li', name: 'লিথিয়াম', p: 2, c: 1, shells: [2, 1], cfg: '[He] 2s¹', radius: 152, ie: 520, ea: 60, en: 0.98 },
  { z: 4, sym: 'Be', name: 'বেরিলিয়াম', p: 2, c: 2, shells: [2, 2], cfg: '[He] 2s²', radius: 112, ie: 900, ea: 0, en: 1.57 },
  { z: 5, sym: 'B', name: 'বোরন', p: 2, c: 13, shells: [2, 3], cfg: '[He] 2s² 2p¹', radius: 85, ie: 801, ea: 27, en: 2.04 },
  { z: 6, sym: 'C', name: 'কার্বন', p: 2, c: 14, shells: [2, 4], cfg: '[He] 2s² 2p²', radius: 77, ie: 1086, ea: 122, en: 2.55 },
  { z: 7, sym: 'N', name: 'নাইট্রোজেন', p: 2, c: 15, shells: [2, 5], cfg: '1s² 2s² 2p³', radius: 70, ie: 1402, ea: 7, en: 3.04 },
  { z: 8, sym: 'O', name: 'অক্সিজেন', p: 2, c: 16, shells: [2, 6], cfg: '1s² 2s² 2p⁴', radius: 66, ie: 1314, ea: 141, en: 3.44 },
  { z: 9, sym: 'F', name: 'ফ্লোরিন', p: 2, c: 17, shells: [2, 7], cfg: '1s² 2s² 2p⁵', radius: 64, ie: 1681, ea: 328, en: 3.98 },
  { z: 10, sym: 'Ne', name: 'নিয়ন', p: 2, c: 18, shells: [2, 8], cfg: '1s² 2s² 2p⁶', radius: 58, ie: 2081, ea: 0, en: null },

  // Period 3
  { z: 11, sym: 'Na', name: 'সোডিয়াম', p: 3, c: 1, shells: [2, 8, 1], cfg: '[Ne] 3s¹', radius: 186, ie: 496, ea: 53, en: 0.93 },
  { z: 12, sym: 'Mg', name: 'ম্যাগনেসিয়াম', p: 3, c: 2, shells: [2, 8, 2], cfg: '[Ne] 3s²', radius: 160, ie: 738, ea: 0, en: 1.31 },
  { z: 13, sym: 'Al', name: 'অ্যালুমিনিয়াম', p: 3, c: 13, shells: [2, 8, 3], cfg: '[Ne] 3s² 3p¹', radius: 143, ie: 578, ea: 43, en: 1.61 },
  { z: 14, sym: 'Si', name: 'সিলিকন', p: 3, c: 14, shells: [2, 8, 4], cfg: '[Ne] 3s² 3p²', radius: 117, ie: 787, ea: 134, en: 1.9 },
  { z: 15, sym: 'P', name: 'ফসফরাস', p: 3, c: 15, shells: [2, 8, 5], cfg: '[Ne] 3s² 3p³', radius: 110, ie: 1012, ea: 72, en: 2.19 },
  { z: 16, sym: 'S', name: 'সালফার', p: 3, c: 16, shells: [2, 8, 6], cfg: '[Ne] 3s² 3p⁴', radius: 104, ie: 1000, ea: 200, en: 2.58 },
  { z: 17, sym: 'Cl', name: 'ক্লোরিন', p: 3, c: 17, shells: [2, 8, 7], cfg: '[Ne] 3s² 3p⁵', radius: 99, ie: 1251, ea: 349, en: 3.16 },
  { z: 18, sym: 'Ar', name: 'আর্গন', p: 3, c: 18, shells: [2, 8, 8], cfg: '[Ne] 3s² 3p⁶', radius: 94, ie: 1521, ea: 0, en: null },

  // Period 4 (K to Kr)
  { z: 19, sym: 'K', name: 'পটাশিয়াম', p: 4, c: 1, shells: [2, 8, 8, 1], cfg: '[Ar] 4s¹', radius: 227, ie: 419, ea: 48, en: 0.82 },
  { z: 20, sym: 'Ca', name: 'ক্যালসিয়াম', p: 4, c: 2, shells: [2, 8, 8, 2], cfg: '[Ar] 4s²', radius: 197, ie: 590, ea: 2, en: 1.0 },
  { z: 21, sym: 'Sc', name: 'স্ক্যান্ডিয়াম', p: 4, c: 3, shells: [2, 8, 9, 2], cfg: '[Ar] 3d¹ 4s²', radius: 162, ie: 633, ea: 18, en: 1.36 },
  { z: 22, sym: 'Ti', name: 'টাইটেনিয়াম', p: 4, c: 4, shells: [2, 8, 10, 2], cfg: '[Ar] 3d² 4s²', radius: 147, ie: 659, ea: 8, en: 1.54 },
  { z: 23, sym: 'V', name: 'ভ্যানাডিয়াম', p: 4, c: 5, shells: [2, 8, 11, 2], cfg: '[Ar] 3d³ 4s²', radius: 134, ie: 651, ea: 51, en: 1.63 },
  { z: 24, sym: 'Cr', name: 'ক্রোমিয়াম', p: 4, c: 6, shells: [2, 8, 13, 1], cfg: '[Ar] 3d⁵ 4s¹', radius: 128, ie: 653, ea: 64, en: 1.66 },
  { z: 25, sym: 'Mn', name: 'ম্যাঙ্গানিজ', p: 4, c: 7, shells: [2, 8, 13, 2], cfg: '[Ar] 3d⁵ 4s²', radius: 127, ie: 717, ea: 0, en: 1.55 },
  { z: 26, sym: 'Fe', name: 'লোহা', p: 4, c: 8, shells: [2, 8, 14, 2], cfg: '[Ar] 3d⁶ 4s²', radius: 126, ie: 762, ea: 16, en: 1.83 },
  { z: 27, sym: 'Co', name: 'কোবাল্ট', p: 4, c: 9, shells: [2, 8, 15, 2], cfg: '[Ar] 3d⁷ 4s²', radius: 125, ie: 760, ea: 64, en: 1.88 },
  { z: 28, sym: 'Ni', name: 'নিকেল', p: 4, c: 10, shells: [2, 8, 16, 2], cfg: '[Ar] 3d⁸ 4s²', radius: 124, ie: 737, ea: 112, en: 1.91 },
  { z: 29, sym: 'Cu', name: 'তামা', p: 4, c: 11, shells: [2, 8, 18, 1], cfg: '[Ar] 3d¹⁰ 4s¹', radius: 128, ie: 745, ea: 119, en: 1.9 },
  { z: 30, sym: 'Zn', name: 'দস্তা', p: 4, c: 12, shells: [2, 8, 18, 2], cfg: '[Ar] 3d¹⁰ 4s²', radius: 134, ie: 906, ea: 0, en: 1.65 },
  { z: 31, sym: 'Ga', name: 'গ্যালিয়াম', p: 4, c: 13, shells: [2, 8, 18, 3], cfg: '[Ar] 3d¹⁰ 4s² 4p¹', radius: 135, ie: 579, ea: 29, en: 1.81 },
  { z: 32, sym: 'Ge', name: 'জার্মেনিয়াম', p: 4, c: 14, shells: [2, 8, 18, 4], cfg: '[Ar] 3d¹⁰ 4s² 4p²', radius: 122, ie: 762, ea: 119, en: 2.01 },
  { z: 33, sym: 'As', name: 'আর্সেনিক', p: 4, c: 15, shells: [2, 8, 18, 5], cfg: '[Ar] 3d¹⁰ 4s² 4p³', radius: 119, ie: 947, ea: 78, en: 2.18 },
  { z: 34, sym: 'Se', name: 'সেলেনিয়াম', p: 4, c: 16, shells: [2, 8, 18, 6], cfg: '[Ar] 3d¹⁰ 4s² 4p⁴', radius: 116, ie: 941, ea: 195, en: 2.55 },
  { z: 35, sym: 'Br', name: 'ব্রোমিন', p: 4, c: 17, shells: [2, 8, 18, 7], cfg: '[Ar] 3d¹⁰ 4s² 4p⁵', radius: 114, ie: 1140, ea: 325, en: 2.96 },
  { z: 36, sym: 'Kr', name: 'ক্রিপ্টন', p: 4, c: 18, shells: [2, 8, 18, 8], cfg: '[Ar] 3d¹⁰ 4s² 4p⁶', radius: 110, ie: 1351, ea: 0, en: null },
];

const PROPERTIES = [
  { id: 'radius', label: 'পারমাণবিক ব্যাসার্ধ', unit: 'pm', min: 30, max: 227, hue: [195, 220], desc: 'বাম থেকে ডানে কমে, উপর থেকে নিচে বাড়ে' },
  { id: 'ie', label: 'আয়নিকরণ শক্তি', unit: 'kJ/mol', min: 400, max: 2372, hue: [35, 10], desc: 'বাম থেকে ডানে বাড়ে (Be>B, N>O ব্যতিক্রম)' },
  { id: 'ea', label: 'ইলেকট্রন আসক্তি', unit: 'kJ/mol', min: 0, max: 349, hue: [155, 175], desc: 'হ্যালোজেনে সর্বাধিক, Cl (349) > F (328)' },
  { id: 'en', label: 'তড়িৎ ঋণাত্মকতা', unit: 'Pauling', min: 0.8, max: 3.98, hue: [265, 290], desc: 'বাম থেকে ডানে বাড়ে, F (3.98) সর্বোচ্চ' },
];

const SHELL_NAMES = ['K', 'L', 'M', 'N'];

function getHeatmapStyle(el, propId, isDark) {
  const val = el[propId];
  if (val === null || val === undefined) {
    return isDark
      ? { backgroundColor: '#1e293b', color: '#94a3b8', borderColor: 'rgba(148,163,184,0.22)' }
      : { backgroundColor: '#f1f5f9', color: '#64748b' };
  }
  const prop = PROPERTIES.find((p) => p.id === propId) || PROPERTIES[0];
  const norm = Math.max(0, Math.min(1, (val - prop.min) / (prop.max - prop.min)));

  if (propId === 'radius') {
    const light = isDark ? 19 + norm * 22 : 94 - norm * 42;
    const text = isDark || light < 52 ? '#f8fafc' : '#0f172a';
    return {
      backgroundColor: `hsl(204, ${isDark ? 72 : 82}%, ${light}%)`,
      color: text,
      borderColor: isDark ? 'rgba(56,189,248,0.28)' : undefined,
    };
  }
  if (propId === 'ie') {
    const light = isDark ? 19 + norm * 21 : 95 - norm * 44;
    const text = isDark || light < 52 ? '#f8fafc' : '#0f172a';
    return {
      backgroundColor: `hsl(24, ${isDark ? 76 : 90}%, ${light}%)`,
      color: text,
      borderColor: isDark ? 'rgba(251,146,60,0.3)' : undefined,
    };
  }
  if (propId === 'ea') {
    const light = isDark ? 18 + norm * 20 : 95 - norm * 46;
    const text = isDark || light < 52 ? '#f8fafc' : '#0f172a';
    return {
      backgroundColor: `hsl(162, ${isDark ? 64 : 74}%, ${light}%)`,
      color: text,
      borderColor: isDark ? 'rgba(52,211,153,0.28)' : undefined,
    };
  }
  const light = isDark ? 20 + norm * 21 : 95 - norm * 44;
  const text = isDark || light < 52 ? '#f8fafc' : '#0f172a';
  return {
    backgroundColor: `hsl(268, ${isDark ? 68 : 76}%, ${light}%)`,
    color: text,
    borderColor: isDark ? 'rgba(192,132,252,0.28)' : undefined,
  };
}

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
/* Tab 1 Mode A: Atom Shell Canvas                                            */
/* -------------------------------------------------------------------------- */

function AtomShellCanvas({ element, propId, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const dataRef = useRef({ element, propId, isDark });

  useEffect(() => {
    dataRef.current = { element, propId, isDark };
  }, [element, propId, isDark]);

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
      const nextWidth = Math.max(260, Math.floor(rect.width));
      const nextHeight = nextWidth < 420 ? 250 : 285;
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

    let rafId = 0;
    let t = 0;
    let lastTs = performance.now();

    const draw = (ts) => {
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;
      t += dt;
      const { element: el, isDark: dark } = dataRef.current;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = dark ? '#0b1220' : '#0f172a';
      ctx.fillRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.52;

      // Scaled outer atomic radius visual reference
      const maxVisualR = Math.min(width, height) * 0.41;
      const outerR = Math.max(38, Math.min(maxVisualR, (el.radius / 227) * maxVisualR * 1.08 + 18));
      const shellCount = el.shells.length;

      // Subtle shaded atomic sphere representing scaled size
      const sphereGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, outerR);
      sphereGrad.addColorStop(0, 'rgba(56,189,248,0.22)');
      sphereGrad.addColorStop(0.75, 'rgba(56,189,248,0.06)');
      sphereGrad.addColorStop(1, 'rgba(56,189,248,0.01)');
      ctx.fillStyle = sphereGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
      ctx.fill();

      // Draw concentric shells with orbiting electrons
      for (let s = 0; s < shellCount; s++) {
        const r = shellCount === 1 ? outerR : 28 + ((outerR - 28) * (s + 1)) / shellCount;
        const count = el.shells[s];

        ctx.strokeStyle =
          s === shellCount - 1 ? 'rgba(56,189,248,0.75)' : 'rgba(148,163,184,0.35)';
        ctx.lineWidth = s === shellCount - 1 ? 1.8 : 1.1;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();

        // Electrons evenly spaced on shell
        const speed = (s % 2 === 0 ? 1 : -1) * (0.95 / (s * 0.45 + 1));
        for (let e = 0; e < count; e++) {
          const ang = t * speed + (e * Math.PI * 2) / count;
          const ex = cx + Math.cos(ang) * r;
          const ey = cy + Math.sin(ang) * r;
          ctx.fillStyle = s === shellCount - 1 ? '#38bdf8' : '#cbd5e1';
          ctx.beginPath();
          ctx.arc(ex, ey, s === shellCount - 1 ? 4.2 : 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Nucleus
      const nucR = Math.min(20, 14 + shellCount * 1.4);
      const nucGrad = ctx.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, nucR);
      nucGrad.addColorStop(0, '#fde047');
      nucGrad.addColorStop(0.6, '#f97316');
      nucGrad.addColorStop(1, '#c2410c');
      ctx.fillStyle = nucGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, nucR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0f172a';
      ctx.font = '800 12px "IBM Plex Mono", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(el.sym, cx, cy);
      ctx.textBaseline = 'alphabetic';

      // Top badge
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 11px "IBM Plex Mono", "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`Z = ${toBengaliNumber(el.z)} · ${el.name} (${el.sym})`, 12, 20);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#7dd3fc';
      ctx.font = '600 10.5px "IBM Plex Mono", sans-serif';
      ctx.fillText(`r ≈ ${toBengaliNumber(el.radius)} pm`, width - 12, 20);

      // Shell counts bottom footer
      ctx.textAlign = 'center';
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 10px "IBM Plex Mono", sans-serif';
      const shellStr = el.shells
        .map((n, i) => `${SHELL_NAMES[i]}=${toBengaliNumber(n)}`)
        .join('  ·  ');
      ctx.fillText(shellStr, cx, height - 10);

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
      className="w-full overflow-hidden rounded-2xl border border-slate-800 bg-slate-950"
    >
      <canvas ref={canvasRef} className="block w-full" aria-label={`${element.name} পরমাণুর ইলেকট্রন বিন্যাস`} />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Tab 1 Mode B: 3D-Projected VSEPR Molecular Geometry                        */
/* -------------------------------------------------------------------------- */

const MOLECULES = [
  {
    id: 'becl2',
    formula: 'BeCl₂',
    name: 'বেরিলিয়াম ক্লোরাইড',
    hyb: 'sp',
    angle: '180°',
    angleRad: Math.PI,
    shape: 'সরলরৈখিক (Linear)',
    bp: 2,
    lp: 0,
    repulsion: 'মুক্তজোড় নেই; দুটি বন্ধনজোড় সর্বোচ্চ ১৮০° দূরত্বে অবস্থান করে।',
    center: { label: 'Be', color: '#84cc16', r: 19 },
    atoms: [
      { label: 'Cl', pos: [-1.45, 0, 0], color: '#22c55e', r: 17 },
      { label: 'Cl', pos: [1.45, 0, 0], color: '#22c55e', r: 17 },
    ],
    lonePairs: [],
    arcPair: [0, 1],
  },
  {
    id: 'bf3',
    formula: 'BF₃',
    name: 'বোরন ট্রাইফ্লোরাইড',
    hyb: 'sp²',
    angle: '120°',
    angleRad: (120 * Math.PI) / 180,
    shape: 'সমতলীয় ত্রিভুজাকার (Trigonal Planar)',
    bp: 3,
    lp: 0,
    repulsion: 'মুক্তজোড় নেই; ৩টি বন্ধনজোড় সমতলে ঠিক ১২০° কোণে সুষমভাবে থাকে।',
    center: { label: 'B', color: '#f59e0b', r: 19 },
    atoms: [
      { label: 'F', pos: [0, -1.35, 0], color: '#10b981', r: 15 },
      { label: 'F', pos: [1.17, 0.675, 0], color: '#10b981', r: 15 },
      { label: 'F', pos: [-1.17, 0.675, 0], color: '#10b981', r: 15 },
    ],
    lonePairs: [],
    arcPair: [0, 1],
  },
  {
    id: 'ch4',
    formula: 'CH₄',
    name: 'মিথেন',
    hyb: 'sp³',
    angle: '109.5°',
    angleRad: (109.5 * Math.PI) / 180,
    shape: 'চতুস্তলকীয় (Tetrahedral)',
    bp: 4,
    lp: 0,
    repulsion: '৪টি সমান bp–bp বিকর্ষণ; আদর্শ sp³ বন্ধন কোণ ১০৯.৫°।',
    center: { label: 'C', color: '#64748b', r: 20 },
    atoms: [
      { label: 'H', pos: [0, -1.3, 0], color: '#e2e8f0', r: 13 },
      { label: 'H', pos: [1.22, 0.44, 0], color: '#e2e8f0', r: 13 },
      { label: 'H', pos: [-0.61, 0.44, 1.06], color: '#e2e8f0', r: 13 },
      { label: 'H', pos: [-0.61, 0.44, -1.06], color: '#e2e8f0', r: 13 },
    ],
    lonePairs: [],
    arcPair: [0, 1],
  },
  {
    id: 'nh3',
    formula: 'NH₃',
    name: 'অ্যামোনিয়া',
    hyb: 'sp³',
    angle: '107°',
    angleRad: (107 * Math.PI) / 180,
    shape: 'ত্রিকোণাকার পিরামিডাল (Trigonal Pyramidal)',
    bp: 3,
    lp: 1,
    repulsion: '১টি মুক্তজোড়ের প্রবল lp–bp বিকর্ষণের ফলে বন্ধন কোণ ১০৯.৫° থেকে কমে ১০৭° হয়।',
    center: { label: 'N', color: '#3b82f6', r: 20 },
    atoms: [
      { label: 'H', pos: [1.18, 0.56, 0], color: '#e2e8f0', r: 13 },
      { label: 'H', pos: [-0.59, 0.56, 1.02], color: '#e2e8f0', r: 13 },
      { label: 'H', pos: [-0.59, 0.56, -1.02], color: '#e2e8f0', r: 13 },
    ],
    lonePairs: [{ dir: [0, -1, 0] }],
    arcPair: [0, 1],
  },
  {
    id: 'h2o',
    formula: 'H₂O',
    name: 'পানি',
    hyb: 'sp³',
    angle: '104.5°',
    angleRad: (104.5 * Math.PI) / 180,
    shape: 'কৌণিক / V-আকৃতি (Bent)',
    bp: 2,
    lp: 2,
    repulsion: '২টি মুক্তজোড়ের তীব্র lp–lp ও lp–bp বিকর্ষণে বন্ধন কোণ সংকুচিত হয়ে ১০৪.৫° হয়।',
    center: { label: 'O', color: '#ef4444', r: 21 },
    atoms: [
      { label: 'H', pos: [1.02, 0.8, 0], color: '#e2e8f0', r: 13 },
      { label: 'H', pos: [-1.02, 0.8, 0], color: '#e2e8f0', r: 13 },
    ],
    lonePairs: [
      { dir: [0, -0.58, 0.81] },
      { dir: [0, -0.58, -0.81] },
    ],
    arcPair: [0, 1],
  },
];

function VseprCanvas({ molecule, autoRotate }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const viewRef = useRef({
    rotY: 0.45,
    rotX: 0.25,
    dragging: false,
    lastX: 0,
    lastY: 0,
    molecule,
    autoRotate,
  });

  useEffect(() => {
    viewRef.current.molecule = molecule;
    viewRef.current.autoRotate = autoRotate;
  }, [molecule, autoRotate]);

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
      const nextHeight = nextWidth < 500 ? 250 : 340;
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

    const project = (v, rotX, rotY, cx, cy, scale) => {
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const x1 = v[0] * cosY + v[2] * sinY;
      const z1 = -v[0] * sinY + v[2] * cosY;

      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);
      const y2 = v[1] * cosX - z1 * sinX;
      const z2 = v[1] * sinX + z1 * cosX;

      const persp = 4.6 / (4.6 - z2);
      return { x: cx + x1 * scale * persp, y: cy + y2 * scale * persp, z: z2, s: persp };
    };

    let rafId = 0;
    let lastTs = performance.now();

    const draw = (ts) => {
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;
      const vr = viewRef.current;
      const mol = vr.molecule;

      if (vr.autoRotate && !vr.dragging) {
        vr.rotY += dt * 0.55;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const bg = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        15,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.65
      );
      bg.addColorStop(0, '#1e293b');
      bg.addColorStop(1, '#020617');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.53;
      const scale = Math.min(width, height) * 0.27;

      const centerP = project([0, 0, 0], vr.rotX, vr.rotY, cx, cy, scale);
      const drawList = [];

      // Atoms & bond sticks
      mol.atoms.forEach((a) => {
        const p = project(a.pos, vr.rotX, vr.rotY, cx, cy, scale);
        drawList.push({ type: 'bond', z: p.z * 0.45, from: centerP, to: p });
        drawList.push({ type: 'atom', z: p.z, p, label: a.label, color: a.color, r: a.r * p.s });
      });

      // Lone pair translucent lobes
      mol.lonePairs.forEach((lp) => {
        const tipVec = [lp.dir[0] * 1.18, lp.dir[1] * 1.18, lp.dir[2] * 1.18];
        const midVec = [lp.dir[0] * 0.72, lp.dir[1] * 0.72, lp.dir[2] * 0.72];
        const pTip = project(tipVec, vr.rotX, vr.rotY, cx, cy, scale);
        const pMid = project(midVec, vr.rotX, vr.rotY, cx, cy, scale);
        drawList.push({ type: 'lp', z: pMid.z, center: centerP, mid: pMid, tip: pTip });
      });

      // Central atom
      drawList.push({
        type: 'atom',
        z: 0,
        p: centerP,
        label: mol.center.label,
        color: mol.center.color,
        r: mol.center.r * centerP.s,
        isCenter: true,
      });

      drawList.sort((a, b) => a.z - b.z);

      // Draw angle arc between first two bonds
      const a0 = mol.atoms[mol.arcPair[0]];
      const a1 = mol.atoms[mol.arcPair[1]];
      if (a0 && a1) {
        const len0 = Math.hypot(...a0.pos);
        const len1 = Math.hypot(...a1.pos);
        const u0 = a0.pos.map((v) => v / len0);
        const u1 = a1.pos.map((v) => v / len1);
        ctx.save();
        ctx.strokeStyle = 'rgba(250,204,21,0.85)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        const steps = 18;
        for (let i = 0; i <= steps; i++) {
          const f = i / steps;
          let vx = u0[0] * (1 - f) + u1[0] * f;
          let vy = u0[1] * (1 - f) + u1[1] * f;
          let vz = u0[2] * (1 - f) + u1[2] * f;
          const l = Math.hypot(vx, vy, vz);
          if (l < 0.01) {
            vx = 0;
            vy = -1;
            vz = 0;
          } else {
            vx /= l;
            vy /= l;
            vz /= l;
          }
          const pt = project([vx * 0.56, vy * 0.56, vz * 0.56], vr.rotX, vr.rotY, cx, cy, scale);
          if (i === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Draw depth-sorted elements
      for (const item of drawList) {
        if (item.type === 'bond') {
          ctx.strokeStyle = 'rgba(226,232,240,0.72)';
          ctx.lineWidth = 5.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(item.from.x, item.from.y);
          ctx.lineTo(item.to.x, item.to.y);
          ctx.stroke();
        } else if (item.type === 'lp') {
          const dx = item.tip.x - item.center.x;
          const dy = item.tip.y - item.center.y;
          const ang = Math.atan2(dy, dx);
          const dist = Math.hypot(dx, dy);

          ctx.save();
          ctx.translate(item.center.x, item.center.y);
          ctx.rotate(ang);

          const lpGrad = ctx.createRadialGradient(dist * 0.72, 0, 2, dist * 0.65, 0, dist * 0.6);
          lpGrad.addColorStop(0, 'rgba(250,204,21,0.58)');
          lpGrad.addColorStop(0.65, 'rgba(245,158,11,0.28)');
          lpGrad.addColorStop(1, 'rgba(245,158,11,0.03)');
          ctx.fillStyle = lpGrad;
          ctx.strokeStyle = 'rgba(253,224,71,0.65)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(dist * 0.64, 0, dist * 0.48, 22, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Two paired lone electrons
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(dist * 0.74, -6, 3.6, 0, Math.PI * 2);
          ctx.arc(dist * 0.74, 6, 3.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (item.type === 'atom') {
          const { x, y } = item.p;
          const r = item.r;
          const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.15, x, y, r);
          grad.addColorStop(0, '#ffffff');
          grad.addColorStop(0.32, item.color);
          grad.addColorStop(1, '#0f172a');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();

          if (item.isCenter) {
            ctx.strokeStyle = 'rgba(255,255,255,0.4)';
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }

          ctx.fillStyle = item.color === '#e2e8f0' ? '#0f172a' : '#ffffff';
          ctx.font = `800 ${Math.max(10, Math.round(r * 0.68))}px "IBM Plex Mono", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(item.label, x, y + 0.5);
          ctx.textBaseline = 'alphabetic';
        }
      }

      // Overlay labels
      ctx.fillStyle = 'rgba(15,23,42,0.8)';
      ctx.strokeStyle = 'rgba(148,163,184,0.3)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(12, 12, 168, 28, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 11.5px "IBM Plex Mono", "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${mol.formula} · ${mol.hyb} · ${mol.angle}`, 20, 30);

      if (mol.lp > 0) {
        ctx.fillStyle = '#fde047';
        ctx.font = '600 10.5px "Noto Sans Bengali", sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(`মুক্তজোড়: ${toBengaliNumber(mol.lp)}টি (হলুদ লোব)`, width - 12, 30);
      }

      ctx.fillStyle = 'rgba(148,163,184,0.85)';
      ctx.font = '500 10px "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('টিপস: আঙুল বা মাউস দিয়ে ঘুরিয়ে ৩D আকৃতি দেখুন', width * 0.5, height - 10);

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      cancelAnimationFrame(resizeRaf);
      ro.disconnect();
    };
  }, []);

  const onPointerDown = (e) => {
    viewRef.current.dragging = true;
    viewRef.current.lastX = e.clientX;
    viewRef.current.lastY = e.clientY;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e) => {
    if (!viewRef.current.dragging) return;
    const dx = e.clientX - viewRef.current.lastX;
    const dy = e.clientY - viewRef.current.lastY;
    viewRef.current.rotY += dx * 0.012;
    viewRef.current.rotX = Math.max(-1.2, Math.min(1.2, viewRef.current.rotX + dy * 0.012));
    viewRef.current.lastX = e.clientX;
    viewRef.current.lastY = e.clientY;
  };
  const onPointerUp = () => {
    viewRef.current.dragging = false;
  };

  return (
    <div
      ref={wrapperRef}
      className="w-full touch-none overflow-hidden rounded-2xl border border-slate-800 bg-slate-950"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <canvas ref={canvasRef} className="block w-full cursor-grab active:cursor-grabbing" aria-label={`${molecule.formula} ৩D অণুর আকৃতি`} />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Tab 1: Combined 2-Mode Simulation                                          */
/* -------------------------------------------------------------------------- */

function SimulationTab() {
  const isDark = useIsDarkMode();
  const [mode, setMode] = useState('trends'); // 'trends' | 'vsepr'
  const [propId, setPropId] = useState('ie');
  const [selectedZ, setSelectedZ] = useState(7); // Nitrogen default
  const [molId, setMolId] = useState('h2o');
  const [autoRotate, setAutoRotate] = useState(true);

  const selectedEl = useMemo(
    () => ELEMENTS.find((e) => e.z === selectedZ) || ELEMENTS[6],
    [selectedZ]
  );
  const selectedProp = useMemo(
    () => PROPERTIES.find((p) => p.id === propId) || PROPERTIES[1],
    [propId]
  );
  const selectedMol = useMemo(
    () => MOLECULES.find((m) => m.id === molId) || MOLECULES[4],
    [molId]
  );

  const gridMap = useMemo(() => {
    const map = {};
    ELEMENTS.forEach((e) => {
      map[`${e.p}-${e.c}`] = e;
    });
    return map;
  }, []);

  return (
    <div className="space-y-4">
      {/* 2-Mode Toggle */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-white/60 bg-white/55 p-1.5 backdrop-blur-md dark:border-white/15 dark:bg-slate-900/55">
        <button
          type="button"
          onClick={() => setMode('trends')}
          className={`flex min-h-[44px] flex-1 min-w-[200px] items-center justify-center gap-2 rounded-xl px-3 text-xs font-bold transition-colors sm:text-sm ${
            mode === 'trends'
              ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
              : 'text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
          }`}
        >
          <Atom className="h-4 w-4 text-sky-500" aria-hidden="true" />
          <span>পর্যায় সারণি ও ধর্মের পরিবর্তন</span>
        </button>
        <button
          type="button"
          onClick={() => setMode('vsepr')}
          className={`flex min-h-[44px] flex-1 min-w-[200px] items-center justify-center gap-2 rounded-xl px-3 text-xs font-bold transition-colors sm:text-sm ${
            mode === 'vsepr'
              ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
              : 'text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
          }`}
        >
          <Box className="h-4 w-4 text-amber-500" aria-hidden="true" />
          <span>সংকরায়ন ও অণুর আকৃতি (VSEPR)</span>
        </button>
      </div>

      <GuidedBanner
        text={
          mode === 'trends'
            ? 'একটি ধর্ম (ব্যাসার্ধ, আয়নিকরণ শক্তি, ইলেকট্রন আসক্তি বা তড়িৎ ঋণাত্মকতা) বেছে নিয়ে পর্যায় সারণির যেকোনো মৌলে ট্যাপ করুন।'
            : 'নিচের অণুগুলো বেছে নিয়ে ত্রিমাত্রিক আকৃতি ও মুক্তজোড় বিকর্ষণের কারণে বন্ধন কোণ কীভাবে বদলায় তা ঘুরিয়ে ফিরিয়ে দেখুন।'
        }
      />

      {mode === 'trends' ? (
        <div className="space-y-4">
          {/* Property Heatmap Selector */}
          <div className="flex flex-wrap gap-1.5">
            {PROPERTIES.map((prop) => {
              const active = prop.id === propId;
              return (
                <button
                  key={prop.id}
                  type="button"
                  onClick={() => setPropId(prop.id)}
                  className={`min-h-[44px] flex-1 min-w-[130px] rounded-xl border px-3 py-2 text-left transition-colors ${
                    active
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-slate-100 dark:text-slate-900'
                      : 'border-white/60 bg-white/75 text-slate-800 backdrop-blur-md hover:bg-white/95 dark:border-white/15 dark:bg-slate-900/70 dark:text-slate-200'
                  }`}
                >
                  <span className="block text-xs font-bold">{prop.label}</span>
                  <span
                    className={`block text-[10px] ${
                      active ? 'text-slate-300 dark:text-slate-600' : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    একক: {prop.unit}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Scrollable Compact Periodic Table (Periods 1–4) */}
          <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-900 dark:text-white">
                সংক্ষিপ্ত পর্যায় সারণি (পর্যায় ১–৪: H থেকে Kr)
              </span>
              <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">{selectedProp.desc}</span>
            </div>

            <div className="overflow-x-auto pb-1">
              <div className="grid min-w-[680px] grid-cols-18 gap-1">
                {[1, 2, 3, 4].flatMap((period) =>
                  Array.from({ length: 18 }, (_, i) => i + 1).map((col) => {
                    const el = gridMap[`${period}-${col}`];
                    if (!el) return <div key={`empty-${period}-${col}`} className="h-[46px]" />;
                    const active = el.z === selectedZ;
                    const style = getHeatmapStyle(el, propId, isDark);
                    const valText = el[propId] === null ? '—' : el[propId];
                    return (
                      <button
                        key={el.z}
                        type="button"
                        onClick={() => setSelectedZ(el.z)}
                        style={style}
                        className={`flex h-[46px] flex-col items-center justify-center rounded-md border text-center leading-none transition-transform active:scale-95 ${
                          active
                            ? 'z-10 scale-105 border-sky-400 ring-2 ring-sky-400'
                            : 'border-black/10 dark:border-white/10'
                        }`}
                        title={`${el.name} (${el.sym})`}
                      >
                        <span className="font-mono text-[8px] opacity-80">{el.z}</span>
                        <span className="font-mono text-[11px] font-extrabold">{el.sym}</span>
                        <span className="mt-0.5 font-mono text-[7.5px] opacity-90">{valText}</span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Atom Canvas + Readouts */}
          <div className="grid gap-4 md:grid-cols-[1.15fr_1fr]">
            <AtomShellCanvas element={selectedEl} propId={propId} isDark={isDark} />

            <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <h4 className="text-base font-bold text-slate-900 dark:text-white">
                    {selectedEl.name}{' '}
                    <span className="font-mono text-sky-600 dark:text-sky-400">({selectedEl.sym})</span>
                  </h4>
                  <span className="rounded-lg bg-white/80 px-2 py-0.5 font-mono text-xs font-bold text-slate-800 dark:bg-slate-800 dark:text-slate-100">
                    Z = {toBengaliNumber(selectedEl.z)}
                  </span>
                </div>
                <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                  পর্যায় {toBengaliNumber(selectedEl.p)} · গ্রুপ {toBengaliNumber(selectedEl.c)}
                </p>

                <div className="mt-3 rounded-xl border border-white/60 bg-white/60 px-3 py-2 dark:border-white/10 dark:bg-slate-800/60">
                  <p className="text-[10.5px] font-medium text-slate-600 dark:text-slate-300">
                    ইলেকট্রন বিন্যাস
                  </p>
                  <p className="font-mono text-sm font-semibold text-slate-800 dark:text-slate-100">
                    {selectedEl.cfg}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-white/50 bg-white/60 p-2.5 dark:border-white/10 dark:bg-slate-800/60 sm:p-3.5">
                  <p className="text-[10.5px] text-slate-600 dark:text-slate-300">পারমাণবিক ব্যাসার্ধ</p>
                  <p className="font-mono text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                    {toBengaliNumber(selectedEl.radius)} pm
                  </p>
                </div>
                <div className="rounded-xl border border-white/50 bg-white/60 p-2.5 dark:border-white/10 dark:bg-slate-800/60 sm:p-3.5">
                  <p className="text-[10.5px] text-slate-600 dark:text-slate-300">আয়নিকরণ শক্তি</p>
                  <p className="font-mono text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                    {toBengaliNumber(selectedEl.ie)} kJ/mol
                  </p>
                </div>
                <div className="rounded-xl border border-white/50 bg-white/60 p-2.5 dark:border-white/10 dark:bg-slate-800/60 sm:p-3.5">
                  <p className="text-[10.5px] text-slate-600 dark:text-slate-300">ইলেকট্রন আসক্তি</p>
                  <p className="font-mono text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                    {toBengaliNumber(selectedEl.ea)} kJ/mol
                  </p>
                </div>
                <div className="rounded-xl border border-white/50 bg-white/60 p-2.5 dark:border-white/10 dark:bg-slate-800/60 sm:p-3.5">
                  <p className="text-[10.5px] text-slate-600 dark:text-slate-300">তড়িৎ ঋণাত্মকতা</p>
                  <p className="font-mono text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                    {selectedEl.en === null ? '—' : toBengaliNumber(selectedEl.en)}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <VseprCanvas molecule={selectedMol} autoRotate={autoRotate} />

          {/* Readout pills right below Canvas */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-xl border border-white/60 bg-white/75 p-2.5 text-center backdrop-blur-md shadow-xs dark:border-white/15 dark:bg-slate-900/70 sm:p-3.5">
              <p className="text-[10.5px] text-slate-600 dark:text-slate-300">সংকরায়ন</p>
              <p className="font-mono text-sm font-semibold text-sky-700 dark:text-sky-300">{selectedMol.hyb}</p>
            </div>
            <div className="rounded-xl border border-white/60 bg-white/75 p-2.5 text-center backdrop-blur-md shadow-xs dark:border-white/15 dark:bg-slate-900/70 sm:p-3.5">
              <p className="text-[10.5px] text-slate-600 dark:text-slate-300">বন্ধন কোণ</p>
              <p className="font-mono text-sm font-semibold text-amber-700 dark:text-amber-300">{selectedMol.angle}</p>
            </div>
            <div className="rounded-xl border border-white/60 bg-white/75 p-2.5 text-center backdrop-blur-md shadow-xs dark:border-white/15 dark:bg-slate-900/70 sm:p-3.5">
              <p className="text-[10.5px] text-slate-600 dark:text-slate-300">আকৃতি</p>
              <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">{selectedMol.shape}</p>
            </div>
            <div className="rounded-xl border border-white/60 bg-white/75 p-2.5 text-center backdrop-blur-md shadow-xs dark:border-white/15 dark:bg-slate-900/70 sm:p-3.5">
              <p className="text-[10.5px] text-slate-600 dark:text-slate-300">bp / lp</p>
              <p className="font-mono text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                {toBengaliNumber(selectedMol.bp)} / {toBengaliNumber(selectedMol.lp)}
              </p>
            </div>
          </div>

          {/* Molecule selector */}
          <div className="flex flex-wrap gap-1.5">
            {MOLECULES.map((m) => {
              const active = m.id === molId;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMolId(m.id)}
                  className={`min-h-[48px] flex-1 min-w-[96px] rounded-xl border px-3 py-2 text-center transition-colors ${
                    active
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-slate-100 dark:text-slate-900'
                      : 'border-white/60 bg-white/75 text-slate-800 backdrop-blur-md hover:bg-white/95 dark:border-white/15 dark:bg-slate-900/70 dark:text-slate-200'
                  }`}
                >
                  <span className="block font-mono text-sm font-extrabold">{m.formula}</span>
                  <span
                    className={`block font-mono text-[10.5px] ${
                      active ? 'text-slate-300 dark:text-slate-600' : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {m.hyb} · {m.angle}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Molecule info + rotation toggle */}
          <div className="grid gap-3 md:grid-cols-[1fr_auto]">
            <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                {selectedMol.name} ({selectedMol.formula})
              </h4>
              <p className="mt-1 text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200">
                {selectedMol.repulsion}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setAutoRotate((r) => !r)}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 self-center rounded-xl border border-white/60 bg-white/75 px-4 text-xs font-bold text-slate-800 backdrop-blur-md transition-colors hover:bg-white dark:border-white/15 dark:bg-slate-900/70 dark:text-slate-100"
            >
              {autoRotate ? (
                <>
                  <Pause className="h-4 w-4" aria-hidden="true" />
                  <span>ঘূর্ণন থামান</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" aria-hidden="true" />
                  <span>স্বয়ংক্রিয় ঘূর্ণন</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Tab 2: 5-Step Derivation                                                   */
/* -------------------------------------------------------------------------- */

const STEPS = [
  {
    step: 1,
    title: 'কার্যকর নিউক্লীয় চার্জ (Effective Nuclear Charge)',
    explanation:
      'পরমাণুর ভেতরের শক্তিস্তরের ইলেকট্রনগুলো বাইরের ইলেকট্রনকে আংশিকভাবে আড়াল (shield) করে। ফলে যোজ্যতা ইলেকট্রন যে প্রকৃত আকর্ষণ অনুভব করে তা মোট প্রোটন সংখ্যা Z-এর চেয়ে কিছুটা কম হয়।',
    formulaHtml: 'Z<sub>eff</sub> = Z − σ',
    formulaLatex: 'Z_{\\text{eff}} = Z - \\sigma',
    note: 'এখানে Z = পারমাণবিক সংখ্যা এবং σ = আবরণ বা শিল্ডিং ধ্রুবক (Shielding Constant)।',
  },
  {
    step: 2,
    title: 'একই পর্যায়ে বাম থেকে ডানে পরিবর্তন',
    explanation:
      'একই পর্যায়ে নতুন কোনো শক্তিস্তর যোগ হয় না, অথচ নিউক্লিয়াসে প্রোটন সংখ্যা ১ করে বাড়তে থাকে। ফলে কার্যকর আকর্ষণ Z_eff বেড়ে যায় এবং ইলেকট্রনগুলো ভেতরের দিকে টেনে আসে।',
    formulaHtml: 'পর্যায়ে (→): r ↓ , IE ↑ , EA ↑ , EN ↑',
    formulaLatex: '\\text{পর্যায়ে } (\\rightarrow):\\; r\\downarrow,\\; \\text{IE}\\uparrow ; \\text{EA}\\uparrow,\\; \\text{EN}\\uparrow',
    note: 'এই কারণেই লিথিয়াম থেকে ফ্লোরিনের দিকে আকার ছোট হয় আর তড়িৎ ঋণাত্মকতা বাড়ে।',
  },
  {
    step: 3,
    title: 'একই গ্রুপে উপর থেকে নিচে পরিবর্তন',
    explanation:
      'গ্রুপের নিচে নামলেই প্রতি ধাপে নতুন একটি করে শক্তিস্তর যুক্ত হয় এবং ভেতরের শিল্ডিং (σ) বাড়ে। ফলে নিউক্লিয়াস থেকে শেষ স্তরের দূরত্ব বাড়ে ও আকর্ষণ কমে যায়।',
    formulaHtml: 'গ্রুপে (↓): r ↑ , IE ↓ , EA ↓ , EN ↓',
    formulaLatex: '\\text{গ্রুপে } (\\downarrow):\\; r\\uparrow,\\; \\text{IE}\\downarrow ; \\text{EA}\\downarrow,\\; \\text{EN}\\downarrow',
    note: 'তাই K-এর ব্যাসার্ধ (227 pm) Na (186 pm) ও Li (152 pm)-এর চেয়ে বড়।',
  },
  {
    step: 4,
    title: 'সংকরায়ন সংখ্যা নির্ণয় (Steric Number)',
    explanation:
      'কেন্দ্রীয় পরমাণুর চারপাশে থাকা বন্ধনজোড় (bp) ও মুক্তজোড় (lp) ইলেকট্রন জোড় যোগ করলেই অণুটির সংকরায়ন ও মূল জ্যামিতি চেনা যায়।',
    formulaHtml: 'H = ½ (V + M − C + A) = σ-বন্ধন + মুক্তজোড় (lp)',
    formulaLatex: 'H = \\frac{1}{2}(V + M - C + A) ; H = \\sigma + \\text{lp}',
    note: 'H = 2 → sp (180°), H = 3 → sp² (120°), H = 4 → sp³ (109.5° আদর্শ)।',
  },
  {
    step: 5,
    title: 'VSEPR বিকর্ষণ ক্রম ও বন্ধন কোণ সংকোচন',
    explanation:
      'মুক্তজোড় ইলেকট্রন কেবল একটি নিউক্লিয়াসের দখলে থাকে বলে বেশি জায়গা জুড়ে ছড়িয়ে পড়ে এবং বন্ধনজোড়কে জোরালোভাবে ধাক্কা দেয়।',
    formulaHtml: 'lp–lp > lp–bp > bp–bp',
    formulaLatex: '\\text{lp}\\text{--}\\text{lp} > \\text{lp}\\text{--}\\text{bp} > \\text{bp}\\text{--}\\text{bp}',
    note: 'প্রতিটি মুক্তজোড় বাড়লে sp³ বন্ধন কোণ প্রায় ২.৫° করে কমে যায় (109.5° → 107° → 104.5°)।',
  },
];

function DerivationTab() {
  const [visible, setVisible] = useState(1);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/60 bg-white/75 px-3 py-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:px-5">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            পর্যায়বৃত্ত সূত্র ও VSEPR তত্ত্বের ৫-ধাপ ব্যাখ্যা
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
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-white/60 bg-white/70 px-3 text-xs font-semibold text-slate-800 disabled:opacity-45 dark:border-white/15 dark:bg-slate-800/70 dark:text-slate-100"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>পূর্ববর্তী</span>
          </button>
          <button
            type="button"
            disabled={visible >= STEPS.length}
            onClick={() => setVisible((s) => Math.min(STEPS.length, s + 1))}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-sky-600 px-3.5 text-xs font-bold text-white disabled:opacity-45 dark:bg-sky-500 dark:text-slate-950"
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
            <FormulaRenderer
              latex={item.formulaLatex}
              html={item.formulaHtml}
              label=""
              className="py-3 text-[13px] sm:text-base"
            />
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

const WHY_CARDS = [
  {
    id: 'n-o-ie',
    q: 'নাইট্রোজেনের (N) আয়নিকরণ শক্তি অক্সিজেনের (O) চেয়ে বেশি কেন (অর্ধপূর্ণ 2p³ স্থিতিশীলতা)?',
    a: 'নাইট্রোজেনের (Z=7) ইলেকট্রন বিন্যাস 1s² 2s² 2pₓ¹ 2pᵧ¹ 2p_z¹—অর্থাৎ তিনটি 2p অরবিটাল ঠিক অর্ধপূর্ণ ও প্রতিসম হওয়ায় বাড়তি স্থিতিশীলতা পায়। এই সুষম অবস্থা থেকে ইলেকট্রন সরাতে বেশি শক্তি (1402 kJ/mol) লাগে। অন্যদিকে অক্সিজেনের (Z=8) বিন্যাস 1s² 2s² 2pₓ² 2pᵧ¹ 2p_z¹; এখানে একটি 2p অরবিটালে জোড়া ইলেকট্রনের মধ্যে বিকর্ষণ থাকে বলে একটু কম শক্তিতেই (1314 kJ/mol) ইলেকট্রন বেরিয়ে অর্ধপূর্ণ 2p³ স্থিতিশীলতা অর্জন করে।',
  },
  {
    id: 'cl-f-ea',
    q: 'ফ্লোরিনের (F) চেয়ে ক্লোরিনের (Cl) ইলেকট্রন আসক্তি বেশি কেন?',
    a: 'তড়িৎ ঋণাত্মকতায় ফ্লোরিন (3.98) সবার ওপরে হলেও ইলেকট্রন আসক্তিতে ক্লোরিন (349 kJ/mol) ফ্লোরিনকে (328 kJ/mol) ছাড়িয়ে যায়। কারণ ফ্লোরিনের 2p উপস্তরটি আকারে এতই ছোট যে সেখানে ৭টি ইলেকট্রন গাদাগাদি করে থাকে—নতুন একটি ইলেকট্রন ঢুকতে গেলে প্রবল বিকর্ষণের মুখে পড়ে। বড় 3p উপস্তরের কারণে ক্লোরিনে জায়গা বেশি থাকায় নতুন ইলেকট্রন সহজে যুক্ত হয়ে বেশি শক্তি ছাড়ে।',
  },
  {
    id: 'sp3-angles',
    q: 'CH₄, NH₃ ও H₂O তিনটিই sp³ সংকরিত হলেও বন্ধন কোণ ১০৯.৫°, ১০৭° ও ১০৪.৫° হয় কেন?',
    a: 'তিনটি অণুর কেন্দ্রীয় পরমাণুতে (C, N, O) মোট ইলেকট্রন জোড় ৪টি (sp³ সংকরায়ন), কিন্তু মুক্তজোড়ের সংখ্যা আলাদা। CH₄-এ কোনো মুক্তজোড় নেই (4 bp, 0 lp), তাই সমান বিকর্ষণে কোণ ঠিক ১০৯.৫°। NH₃-তে ১টি মুক্তজোড় থাকায় lp–bp বিকর্ষণে কোণ কিছুটা চেপে ১০৭° হয়। আর H₂O-তে ২টি মুক্তজোড়ের তীব্র বিকর্ষণে দুটি O–H বন্ধন আরও কাছে এসে ১০৪.৫° হয়ে যায়।',
  },
];

function WhyHowTab() {
  const [openId, setOpenId] = useState(WHY_CARDS[0].id);

  return (
    <div className="space-y-3">
      {WHY_CARDS.map((item, idx) => {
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
              className="flex min-h-[56px] w-full items-center justify-between gap-3 px-3.5 py-3.5 text-left hover:bg-white/60 dark:hover:bg-slate-800/60 sm:px-4"
            >
              <div className="flex items-center gap-3">
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-100 font-mono text-xs font-bold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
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
              <div className="border-t border-white/50 bg-white/45 px-3.5 py-3.5 text-sm font-normal leading-relaxed text-slate-700 dark:border-white/10 dark:bg-slate-950/35 dark:text-slate-200 sm:px-4">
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
/* Tab 4: Virtual Practical — Periodic Trend Graph Lab                        */
/* -------------------------------------------------------------------------- */

function PracticalTab() {
  const [period, setPeriod] = useState(2); // 2 or 3
  const [pickedZ, setPickedZ] = useState(3);
  const [recorded, setRecorded] = useState(() =>
    ELEMENTS.filter((e) => e.p === 2 && [3, 4, 5, 7, 8].includes(e.z))
  );

  const periodElements = useMemo(() => ELEMENTS.filter((e) => e.p === period), [period]);

  const switchPeriod = (p) => {
    setPeriod(p);
    const list = ELEMENTS.filter((e) => e.p === p);
    setPickedZ(list[0].z);
    setRecorded([]);
  };

  const addReading = (el) => {
    setPickedZ(el.z);
    setRecorded((prev) => {
      if (prev.some((r) => r.z === el.z)) return prev;
      return [...prev, el].sort((a, b) => a.z - b.z);
    });
  };

  const recordAll = () => {
    setRecorded(periodElements);
  };

  // SVG plot geometry
  const svgW = 540;
  const svgH = 240;
  const padL = 52;
  const padR = 24;
  const padT = 26;
  const padB = 42;
  const zMin = periodElements[0].z;
  const zMax = periodElements[periodElements.length - 1].z;
  const ieMin = period === 2 ? 400 : 400;
  const ieMax = period === 2 ? 2200 : 1650;

  const toX = (z) => padL + ((z - zMin) / (zMax - zMin)) * (svgW - padL - padR);
  const toY = (ie) => svgH - padB - ((ie - ieMin) / (ieMax - ieMin)) * (svgH - padT - padB);

  const polylinePoints = recorded.map((e) => `${toX(e.z)},${toY(e.ie)}`).join(' ');
  const peakSet = period === 2 ? new Set([4, 7]) : new Set([12, 15]);

  const currentEl = periodElements.find((e) => e.z === pickedZ) || periodElements[0];

  return (
    <div className="space-y-4">
      {/* Step 1 & Step 2 */}
      <div className="space-y-4 rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <div>
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <PracticalStepHeader
              step={1}
              title="পরীক্ষার মান ঠিক করুন"
              hint="পর্যায় ও একটি মৌল বেছে নিন"
              className="mb-0"
            />
            <div className="flex flex-wrap gap-1.5">
              {[2, 3].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => switchPeriod(p)}
                  className={`min-h-[36px] rounded-xl px-3 text-xs font-bold transition-colors ${
                    period === p
                      ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950'
                      : 'bg-white/70 text-slate-800 dark:bg-slate-800/70 dark:text-slate-200'
                  }`}
                >
                  {p === 2 ? 'পর্যায় ২ (Li → Ne)' : 'পর্যায় ৩ (Na → Ar)'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
            {periodElements.map((el) => {
              const isRec = recorded.some((r) => r.z === el.z);
              const isSel = el.z === pickedZ;
              return (
                <button
                  key={el.z}
                  type="button"
                  onClick={() => setPickedZ(el.z)}
                  className={`flex min-h-[46px] flex-col items-center justify-center rounded-xl border px-1 py-1.5 transition-colors ${
                    isSel
                      ? 'border-sky-500 bg-sky-50 text-sky-900 dark:bg-sky-950/60 dark:text-sky-100'
                      : isRec
                        ? 'border-emerald-300 bg-emerald-50/70 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-200'
                        : 'border-white/60 bg-white/60 text-slate-800 dark:border-white/10 dark:bg-slate-800/60 dark:text-slate-200'
                  }`}
                >
                  <span className="font-mono text-[9.5px] opacity-80">Z={el.z}</span>
                  <span className="font-mono text-sm font-extrabold">{el.sym}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="border-t border-white/50 pt-3 dark:border-white/10">
          <PracticalStepHeader step={2} title="রিডিং সংগ্রহ করুন" />
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => addReading(currentEl)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>রিডিং নিন ({currentEl.sym})</span>
            </button>
            <button
              type="button"
              onClick={recordAll}
              className="min-h-[42px] rounded-xl border border-white/60 bg-white/70 px-3.5 text-xs font-semibold text-slate-800 hover:bg-white dark:border-white/15 dark:bg-slate-800/70 dark:text-slate-100"
            >
              সবগুলো মৌল প্লট করুন
            </button>
            <button
              type="button"
              onClick={() => setRecorded([])}
              className="inline-flex min-h-[42px] items-center gap-1 rounded-xl border border-white/60 bg-white/55 px-3 text-xs font-semibold text-slate-700 hover:bg-white dark:border-white/15 dark:bg-slate-800/60 dark:text-slate-200"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>রিসেট</span>
            </button>
          </div>
        </div>
      </div>

      {/* Step 3: Auto-plotted Zigzag SVG Graph */}
      <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <PracticalStepHeader
          step={3}
          title="পর্যবেক্ষণ সারণি ও গ্রাফ"
          hint={`Z বনাম প্রথম আয়নিকরণ শক্তি (kJ/mol) — ${period === 2 ? 'Be > B ও N > O শীর্ষ চিহ্নিত' : 'Mg > Al ও P > S শীর্ষ চিহ্নিত'}`}
        />
        <div className="overflow-x-auto">
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full min-w-[320px]">
            {/* Gridlines */}
            {[0, 0.25, 0.5, 0.75, 1].map((f) => {
              const y = svgH - padB - f * (svgH - padT - padB);
              const val = Math.round(ieMin + f * (ieMax - ieMin));
              return (
                <g key={f}>
                  <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke="#94a3b8" strokeOpacity="0.22" strokeDasharray="3 3" />
                  <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#64748b" fontFamily="IBM Plex Mono, monospace">
                    {val}
                  </text>
                </g>
              );
            })}

            {/* Axes */}
            <line x1={padL} y1={padT} x2={padL} y2={svgH - padB} stroke="#64748b" strokeWidth="1.4" />
            <line x1={padL} y1={svgH - padB} x2={svgW - padR} y2={svgH - padB} stroke="#64748b" strokeWidth="1.4" />

            {/* Axis labels */}
            <text x={(padL + svgW - padR) / 2} y={svgH - 8} textAnchor="middle" fontSize="11" fill="#475569" fontFamily="Noto Sans Bengali, sans-serif">
              পারমাণবিক সংখ্যা (Z)
            </text>

            {/* Polyline */}
            {recorded.length >= 2 && (
              <polyline fill="none" stroke="#0284c7" strokeWidth="2.8" strokeLinejoin="round" points={polylinePoints} />
            )}

            {/* Data points */}
            {recorded.map((el) => {
              const x = toX(el.z);
              const y = toY(el.ie);
              const isPeak = peakSet.has(el.z);
              return (
                <g key={el.z}>
                  <circle
                    cx={x}
                    cy={y}
                    r={isPeak ? 6.5 : 5}
                    fill={isPeak ? '#f59e0b' : '#0284c7'}
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                  <text
                    x={x}
                    y={y - 11}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="700"
                    fill={isPeak ? '#d97706' : '#0f172a'}
                    fontFamily="IBM Plex Mono, sans-serif"
                  >
                    {el.sym}{isPeak ? ' ★' : ''}
                  </text>
                  <text x={x} y={svgH - padB + 15} textAnchor="middle" fontSize="9.5" fill="#64748b" fontFamily="IBM Plex Mono, sans-serif">
                    {el.z}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-white/60 bg-white/75 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70">
        <div className="w-full overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-white/60 text-slate-700 dark:bg-slate-950/40 dark:text-slate-200">
              <tr>
                <th className="px-2 py-2 font-semibold">Z</th>
                <th className="px-2 py-2 font-semibold">মৌল</th>
                <th className="px-2 py-2 font-semibold">IE (kJ/mol)</th>
                <th className="px-2 py-2 font-semibold">EN</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-white/10">
              {recorded.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-5 text-center text-slate-600 dark:text-slate-300">
                    মৌল বেছে <strong>“রিডিং নিন”</strong> ক্লিক করুন অথবা <strong>“সবগুলো মৌল প্লট করুন”</strong> চাপুন।
                  </td>
                </tr>
              ) : (
                recorded.map((el) => (
                  <tr key={el.z}>
                    <td className="px-2 py-2 font-mono font-bold text-slate-900 dark:text-white">
                      {toBengaliNumber(el.z)}
                    </td>
                    <td className="px-2 py-2 font-semibold text-slate-800 dark:text-slate-100">
                      {el.name} ({el.sym})
                      {peakSet.has(el.z) && (
                        <span className="ml-1 inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                          শীর্ষ
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-2 font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-100">
                      {toBengaliNumber(el.ie)}
                    </td>
                    <td className="px-2 py-2 font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-100">
                      {el.en === null ? '—' : toBengaliNumber(el.en)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Tab 5: Real-World Applications                                             */
/* -------------------------------------------------------------------------- */

function ApplicationTab() {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <div className="mb-2 flex items-center gap-2 text-sky-600 dark:text-sky-400">
          <Cpu className="h-5 w-5" aria-hidden="true" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            সিলিকন ও জার্মেনিয়াম চিপ/সেমিকন্ডাক্টর
          </h4>
        </div>
        <p className="text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200">
          গ্রুপ ১৪-এর সিলিকন (Si) ও জার্মেনিয়াম (Ge) মাঝারি আয়নিকরণ শক্তি ও ৪টি যোজ্যতা ইলেকট্রন থাকার কারণে উপধাতু হিসেবে কাজ করে। সামান্য P বা B ডোপিং করে এদের পরিবাহিতা নিয়ন্ত্রণ করা যায়—যার ওপর দাঁড়িয়ে আছে আজকের স্মার্টফোন ও প্রসেসর।
        </p>
        <div className="mt-3 rounded-xl border border-white/50 bg-white/60 px-3 py-2 font-mono text-[11px] font-semibold text-slate-800 dark:border-white/10 dark:bg-slate-800/60 dark:text-slate-100">
          Si (Z=14): IE = 787 kJ/mol · Ge (Z=32): IE = 762 kJ/mol
        </div>
      </div>

      <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <div className="mb-2 flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
          <Sparkles className="h-5 w-5" aria-hidden="true" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            ফ্লোরাইড টুথপেস্ট ও হ্যালোজেন বাতি
          </h4>
        </div>
        <p className="text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200">
          ফ্লোরিনের সর্বোচ্চ তড়িৎ ঋণাত্মকতা (3.98) দাঁতের এনামেলের সাথে শক্তিশালী ফ্লোরঅ্যাপাটাইট আবরণ গড়ে ক্ষয় ঠেকায়। আর হ্যালোজেন বাতিতে সামান্য আয়োডিন বা ব্রোমিন বাষ্প টাংস্টেনকে আবার ফিলামেন্টে ফিরিয়ে এনে বাতির আয়ু বাড়িয়ে দেয়।
        </p>
        <div className="mt-3 rounded-xl border border-white/50 bg-white/60 px-3 py-2 font-mono text-[11px] font-semibold text-slate-800 dark:border-white/10 dark:bg-slate-800/60 dark:text-slate-100">
          EN: F (3.98) &gt; Cl (3.16) &gt; Br (2.96)
        </div>
      </div>

      <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <div className="mb-2 flex items-center gap-2 text-blue-600 dark:text-blue-400">
          <Droplets className="h-5 w-5" aria-hidden="true" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            পানির ১০৪.৫° আকৃতি ও প্রাণের অস্তিত্ব
          </h4>
        </div>
        <p className="text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200">
          পানির অণু যদি ১৮০° সরলরৈখিক হতো, তবে O–H বন্ধনের মেরুতা একে অপরকে নাকচ করে দিত। কিন্তু দুটি মুক্তজোড়ের ধাক্কায় ১০৪.৫° কৌণিক আকৃতি তৈরি হওয়ায় পানি হাইড্রোজেন বন্ধন গড়ে তোলে এবং বরফ ভেসে থেকে জলজ প্রাণ বাঁচিয়ে রাখে।
        </p>
        <div className="mt-3 rounded-xl border border-white/50 bg-white/60 px-3 py-2 font-mono text-[11px] font-semibold text-slate-800 dark:border-white/10 dark:bg-slate-800/60 dark:text-slate-100">
          H₂O: sp³ · 2 bp + 2 lp · 104.5° (Polar)
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Main Export                                                                */
/* -------------------------------------------------------------------------- */

export function PeriodicTrendsLab({ topic, activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;

  return (
    <div className="space-y-3">
      {topic?.title && (
        <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
          <Atom className="h-3.5 w-3.5 text-sky-500" aria-hidden="true" />
          <span>{topic.title} — পর্যায়বৃত্ত প্রবণতা ও ৩D VSEPR অণু সিমুলেশন</span>
        </div>
      )}
      <SimulationTab />
    </div>
  );
}
