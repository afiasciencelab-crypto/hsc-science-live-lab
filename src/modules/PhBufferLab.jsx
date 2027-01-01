import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Beaker,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Droplets,
  HeartPulse,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sprout,
  Trash2,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { toBengaliNumber } from '../data/subjects';

const KA_ACETIC = 1.8e-5;
const PKA_ACETIC = 4.74;

const PRESETS = [
  { id: 'lemon', label: 'লেবুর রস', pH: 2.3, note: 'সাইট্রিক অ্যাসিড সমৃদ্ধ (অম্লীয়)' },
  { id: 'water', label: 'বিশুদ্ধ পানি', pH: 7.0, note: '[H⁺] = [OH⁻] = 10⁻⁷ M (নিরপেক্ষ)' },
  { id: 'soap', label: 'সাবান পানি', pH: 9.5, note: 'ক্ষারীয় দ্রবণ' },
  { id: 'naoh', label: 'NaOH দ্রবণ', pH: 13.0, note: 'তীব্র ক্ষার (0.1 M)' },
];

const INDICATORS = [
  { id: 'universal', label: 'ইউনিভার্সাল পেপার' },
  { id: 'litmus', label: 'লিটমাস' },
  { id: 'phenolphthalein', label: 'ফেনলফথ্যালিন' },
  { id: 'methyl-orange', label: 'মিথাইল অরেঞ্জ' },
];

function formatBn(val, digits = 2) {
  return toBengaliNumber(Number(val).toFixed(digits));
}

function formatSci(val) {
  if (val <= 0) return '0';
  const exp = Math.floor(Math.log10(val));
  const mant = val / Math.pow(10, exp);
  const supDigits = {
    '-': '⁻',
    0: '⁰',
    1: '¹',
    2: '²',
    3: '³',
    4: '⁴',
    5: '⁵',
    6: '⁶',
    7: '⁷',
    8: '⁸',
    9: '⁹',
  };
  const expStr = String(exp)
    .split('')
    .map((ch) => supDigits[ch] || ch)
    .join('');
  return `${mant.toFixed(2)}×10${expStr}`;
}

function getPhColor(pH) {
  const stops = [
    [0, [220, 38, 38]],
    [2, [239, 68, 68]],
    [4, [249, 115, 22]],
    [6, [234, 179, 8]],
    [7, [34, 197, 94]],
    [9, [14, 165, 233]],
    [11, [59, 130, 246]],
    [14, [126, 34, 206]],
  ];
  const clamped = Math.max(0, Math.min(14, pH));
  for (let i = 0; i < stops.length - 1; i++) {
    const [p0, c0] = stops[i];
    const [p1, c1] = stops[i + 1];
    if (clamped >= p0 && clamped <= p1) {
      const t = (clamped - p0) / (p1 - p0);
      const r = Math.round(c0[0] + (c1[0] - c0[0]) * t);
      const g = Math.round(c0[1] + (c1[1] - c0[1]) * t);
      const b = Math.round(c0[2] + (c1[2] - c0[2]) * t);
      return `rgb(${r},${g},${b})`;
    }
  }
  return 'rgb(34,197,94)';
}

function getIndicatorColor(indicatorId, pH) {
  if (indicatorId === 'litmus') {
    if (pH < 6.4) return { hex: '#ef4444', name: 'লাল (অম্লীয়)' };
    if (pH > 7.6) return { hex: '#2563eb', name: 'নীল (ক্ষারীয়)' };
    return { hex: '#9333ea', name: 'বেগুনি (নিরপেক্ষ)' };
  }
  if (indicatorId === 'phenolphthalein') {
    if (pH < 8.2) return { hex: '#f1f5f9', name: 'বর্ণহীন' };
    if (pH < 9.8) return { hex: '#f9a8d4', name: 'হালকা গোলাপি' };
    return { hex: '#ec4899', name: 'গাঢ় গোলাপি (ম্যাজেন্টা)' };
  }
  if (indicatorId === 'methyl-orange') {
    if (pH < 3.1) return { hex: '#ef4444', name: 'লাল' };
    if (pH < 4.4) return { hex: '#f97316', name: 'কমলা' };
    return { hex: '#facc15', name: 'হলুদ' };
  }
  const color = getPhColor(pH);
  const name =
    pH < 3
      ? 'গাঢ় লাল (তীব্র অম্ল)'
      : pH < 6
        ? 'কমলা-হলুদ (দুর্বল অম্ল)'
        : pH < 7.8
          ? 'সবুজ (নিরপেক্ষ)'
          : pH < 11
            ? 'নীলাভ (দুর্বল ক্ষার)'
            : 'বেগুনি (তীব্র ক্ষার)';
  return { hex: color, name };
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
/* Mode A Canvas: Beaker with H+ / OH- Ions & Dipped Indicator Strip          */
/* -------------------------------------------------------------------------- */

function PhBeakerCanvas({ pH, indicatorId, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const stateRef = useRef({
    pH,
    indicatorId,
    isDark,
    ions: Array.from({ length: 34 }, (_, i) => ({
      x: 0.1 + Math.random() * 0.8,
      y: 0.12 + Math.random() * 0.78,
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.35,
      isH: i % 2 === 0,
    })),
  });

  useEffect(() => {
    stateRef.current.pH = pH;
    stateRef.current.indicatorId = indicatorId;
    stateRef.current.isDark = isDark;
  }, [pH, indicatorId, isDark]);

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

    let rafId = 0;
    let lastTs = performance.now();

    const draw = (ts) => {
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;
      const st = stateRef.current;
      const dark = st.isDark;

      // Target fraction of red H+ ions based on pH (pH=0 -> 96% H+, pH=7 -> 50%, pH=14 -> 4% H+)
      const hFraction = Math.max(0.05, Math.min(0.95, 1 - st.pH / 14));
      const targetHCount = Math.round(st.ions.length * hFraction);
      st.ions.forEach((ion, i) => {
        ion.isH = i < targetHCount;
        ion.x += ion.vx * dt;
        ion.y += ion.vy * dt;
        if (ion.x < 0.07 || ion.x > 0.93) ion.vx *= -1;
        if (ion.y < 0.09 || ion.y > 0.92) ion.vy *= -1;
        ion.x = Math.max(0.07, Math.min(0.93, ion.x));
        ion.y = Math.max(0.09, Math.min(0.92, ion.y));
      });

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = dark ? '#0b1220' : '#f8fafc';
      ctx.fillRect(0, 0, width, height);

      const bx = width * 0.18;
      const bw = Math.min(280, width * 0.56);
      const by = 48;
      const bh = height - 86;
      const liqTop = by + bh * 0.24;
      const liqH = by + bh - liqTop;

      // Soft solution liquid tint matching pH subtly
      const phCol = getPhColor(st.pH);
      ctx.save();
      ctx.fillStyle = dark ? 'rgba(30,41,59,0.75)' : 'rgba(226,232,240,0.45)';
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, [0, 0, 18, 18]);
      ctx.fill();

      // Liquid body
      ctx.fillStyle = phCol;
      ctx.globalAlpha = dark ? 0.22 : 0.18;
      ctx.beginPath();
      ctx.roundRect(bx + 3, liqTop, bw - 6, liqH - 3, [0, 0, 15, 15]);
      ctx.fill();
      ctx.globalAlpha = 1;

      // Top liquid surface highlight
      ctx.strokeStyle = phCol;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx + 3, liqTop);
      ctx.lineTo(bx + bw - 3, liqTop);
      ctx.stroke();

      // Ions bouncing inside liquid
      for (const ion of st.ions) {
        const ix = bx + 12 + ion.x * (bw - 24);
        const iy = liqTop + 10 + ion.y * (liqH - 22);
        ctx.fillStyle = ion.isH ? '#ef4444' : '#3b82f6';
        ctx.beginPath();
        ctx.arc(ix, iy, ion.isH ? 6.2 : 6.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.font = '800 7.5px "IBM Plex Mono", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ion.isH ? 'H⁺' : 'OH⁻', ix, iy + 0.5);
      }
      ctx.textBaseline = 'alphabetic';

      // Beaker glass walls & graduations
      ctx.strokeStyle = dark ? '#94a3b8' : '#475569';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(bx - 6, by);
      ctx.lineTo(bx, by + 6);
      ctx.lineTo(bx, by + bh - 16);
      ctx.quadraticCurveTo(bx, by + bh, bx + 16, by + bh);
      ctx.lineTo(bx + bw - 16, by + bh);
      ctx.quadraticCurveTo(bx + bw, by + bh, bx + bw, by + bh - 16);
      ctx.lineTo(bx + bw, by + 6);
      ctx.lineTo(bx + bw + 6, by);
      ctx.stroke();

      // Indicator Strip dipped inside the beaker
      const ind = getIndicatorColor(st.indicatorId, st.pH);
      const stripX = bx + bw * 0.68;
      const stripW = 24;
      const stripTop = 18;
      const stripBottom = liqTop + liqH * 0.56;
      // Dry paper top
      ctx.fillStyle = '#fefce8';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(stripX, stripTop, stripW, liqTop - stripTop, [4, 4, 0, 0]);
      ctx.fill();
      ctx.stroke();
      // Wet colored bottom
      ctx.fillStyle = ind.hex;
      ctx.beginPath();
      ctx.roundRect(stripX, liqTop, stripW, stripBottom - liqTop, [0, 0, 4, 4]);
      ctx.fill();
      ctx.stroke();

      // Indicator label callout on right
      const infoX = bx + bw + 14;
      if (width - infoX > 90) {
        ctx.fillStyle = dark ? '#cbd5e1' : '#334155';
        ctx.font = '700 10.5px "Noto Sans Bengali", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('নির্দেশক বর্ণ:', infoX, liqTop + 14);

        ctx.fillStyle = ind.hex === '#f1f5f9' ? (dark ? '#e2e8f0' : '#475569') : ind.hex;
        ctx.font = '700 11.5px "Noto Sans Bengali", sans-serif';
        ctx.fillText(ind.name, infoX, liqTop + 32);

        ctx.fillStyle = '#ef4444';
        ctx.font = '600 10px "Noto Sans Bengali", sans-serif';
        ctx.fillText(`● H⁺ (${targetHCount})`, infoX, liqTop + 62);
        ctx.fillStyle = '#3b82f6';
        ctx.fillText(`● OH⁻ (${st.ions.length - targetHCount})`, infoX, liqTop + 79);
      }

      // Top-left pH tag
      ctx.fillStyle = dark ? '#f8fafc' : '#0f172a';
      ctx.font = '700 12px "IBM Plex Mono", "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`pH = ${st.pH.toFixed(2)}`, 14, 24);
      ctx.restore();

      // Bench line
      ctx.fillStyle = dark ? '#334155' : '#cbd5e1';
      ctx.fillRect(0, by + bh + 2, width, 4);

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
      className="w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
    >
      <canvas ref={canvasRef} className="block w-full" aria-label="pH বিকার ও নির্দেশক সিমুলেশন" />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Mode B Canvas: Side-by-side Buffer vs Pure Water Beakers                   */
/* -------------------------------------------------------------------------- */

function BufferCompareCanvas({ waterPh, bufferPh, dropAnim, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const stateRef = useRef({
    waterPh,
    bufferPh,
    isDark,
    drops: [],
    note: '',
    noteTimer: 0,
    lastAnimId: 0,
  });

  useEffect(() => {
    stateRef.current.waterPh = waterPh;
    stateRef.current.bufferPh = bufferPh;
    stateRef.current.isDark = isDark;
  }, [waterPh, bufferPh, isDark]);

  useEffect(() => {
    if (!dropAnim || dropAnim.id === stateRef.current.lastAnimId) return;
    stateRef.current.lastAnimId = dropAnim.id;
    stateRef.current.drops.push(
      { side: 'left', y: 0.08, type: dropAnim.type },
      { side: 'right', y: 0.08, type: dropAnim.type }
    );
    stateRef.current.note =
      dropAnim.type === 'acid'
        ? 'CH₃COO⁻ + H⁺ → CH₃COOH (বাফারে প্রশমিত!)'
        : 'CH₃COOH + OH⁻ → CH₃COO⁻ + H₂O (প্রশমিত!)';
    stateRef.current.noteTimer = 3.2;
  }, [dropAnim]);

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
      const nextHeight = nextWidth < 500 ? 245 : 310;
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
    let lastTs = performance.now();

    const drawBeaker = (cx, topY, bw, bh, title, pHVal, subtitle, dark) => {
      const bx = cx - bw / 2;
      const liqTop = topY + bh * 0.25;
      const liqH = bh * 0.75;
      const phCol = getPhColor(pHVal);

      // Glass interior
      ctx.fillStyle = dark ? 'rgba(30,41,59,0.65)' : 'rgba(226,232,240,0.45)';
      ctx.beginPath();
      ctx.roundRect(bx, topY, bw, bh, [0, 0, 14, 14]);
      ctx.fill();

      // Liquid
      ctx.fillStyle = phCol;
      ctx.globalAlpha = 0.42;
      ctx.beginPath();
      ctx.roundRect(bx + 2, liqTop, bw - 4, liqH - 2, [0, 0, 12, 12]);
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.strokeStyle = phCol;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(bx + 2, liqTop);
      ctx.lineTo(bx + bw - 2, liqTop);
      ctx.stroke();

      // Glass wall
      ctx.strokeStyle = dark ? '#94a3b8' : '#475569';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(bx - 5, topY);
      ctx.lineTo(bx, topY + 5);
      ctx.lineTo(bx, topY + bh - 12);
      ctx.quadraticCurveTo(bx, topY + bh, bx + 12, topY + bh);
      ctx.lineTo(bx + bw - 12, topY + bh);
      ctx.quadraticCurveTo(bx + bw, topY + bh, bx + bw, topY + bh - 12);
      ctx.lineTo(bx + bw, topY + 5);
      ctx.lineTo(bx + bw + 5, topY);
      ctx.stroke();

      // Digital pH readout inside liquid
      ctx.fillStyle = dark ? '#f8fafc' : '#0f172a';
      ctx.font = '800 18px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`pH ${pHVal.toFixed(2)}`, cx, liqTop + liqH * 0.56);

      // Pipette above beaker
      ctx.fillStyle = dark ? '#64748b' : '#475569';
      ctx.beginPath();
      ctx.moveTo(cx - 5, topY - 46);
      ctx.lineTo(cx + 5, topY - 46);
      ctx.lineTo(cx + 2.5, topY - 22);
      ctx.lineTo(cx - 2.5, topY - 22);
      ctx.closePath();
      ctx.fill();

      // Labels below beaker
      ctx.fillStyle = dark ? '#f8fafc' : '#0f172a';
      ctx.font = '700 11.5px "Noto Sans Bengali", sans-serif';
      ctx.fillText(title, cx, topY + bh + 18);
      ctx.fillStyle = dark ? '#94a3b8' : '#64748b';
      ctx.font = '500 10px "Noto Sans Bengali", sans-serif';
      ctx.fillText(subtitle, cx, topY + bh + 33);
    };

    const draw = (ts) => {
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;
      const st = stateRef.current;
      const dark = st.isDark;

      if (st.noteTimer > 0) st.noteTimer = Math.max(0, st.noteTimer - dt);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = dark ? '#0b1220' : '#f8fafc';
      ctx.fillRect(0, 0, width, height);

      const leftCx = width * 0.27;
      const rightCx = width * 0.73;
      const bw = Math.min(165, width * 0.36);
      const bh = height - 135;
      const topY = 66;

      drawBeaker(leftCx, topY, bw, bh, 'বিশুদ্ধ পানি', st.waterPh, 'pH হঠাৎ ব্যাপক বদলায়!', dark);
      drawBeaker(
        rightCx,
        topY,
        bw,
        bh,
        'অ্যাসিটেট বাফার',
        st.bufferPh,
        'CH₃COOH + CH₃COONa',
        dark
      );

      // Animate falling drops
      for (let i = st.drops.length - 1; i >= 0; i--) {
        const d = st.drops[i];
        d.y += dt * 1.45;
        const dx = d.side === 'left' ? leftCx : rightCx;
        const dy = topY - 18 + d.y * (bh * 0.55);
        ctx.fillStyle = d.type === 'acid' ? '#ef4444' : '#3b82f6';
        ctx.beginPath();
        ctx.arc(dx, dy, 5.5, 0, Math.PI * 2);
        ctx.fill();
        if (d.y >= 1) st.drops.splice(i, 1);
      }

      // Bench surface
      ctx.fillStyle = dark ? '#334155' : '#cbd5e1';
      ctx.fillRect(0, topY + bh + 2, width, 3);

      // Neutralization banner inside canvas when active
      if (st.noteTimer > 0 && st.note) {
        ctx.fillStyle = dark ? 'rgba(16,185,129,0.22)' : 'rgba(16,185,129,0.14)';
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(width * 0.1, 10, width * 0.8, 26, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = dark ? '#6ee7b7' : '#065f46';
        ctx.font = '700 10.5px "IBM Plex Mono", "Noto Sans Bengali", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(st.note, width * 0.5, 27);
      }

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
      className="w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
    >
      <canvas ref={canvasRef} className="block w-full" aria-label="বাফার বনাম বিশুদ্ধ পানি তুলনা" />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Tab 1: Combined 2-Mode Simulation                                          */
/* -------------------------------------------------------------------------- */

function SimulationTab() {
  const isDark = useIsDarkMode();
  const [mode, setMode] = useState('ph'); // 'ph' | 'buffer'

  // Mode A state
  const [concSlider, setConcSlider] = useState(66); // maps log-scale 0..100 -> 0.001..1.0 M
  const [presetId, setPresetId] = useState(null);
  const [indicatorId, setIndicatorId] = useState('universal');

  // Mode B state
  const [waterAcidMoles, setWaterAcidMoles] = useState(0); // + for HCl, - for NaOH
  const [bufAcid, setBufAcid] = useState(0.1);
  const [bufSalt, setBufSalt] = useState(0.1);
  const [dropAnim, setDropAnim] = useState(null);

  const acidC = Math.pow(10, -3 + (concSlider / 100) * 3); // 0.001 .. 1.0 M
  // Exact weak acid quadratic for accuracy at low C (Ostwald still shown!)
  const hConcAcid = (-KA_ACETIC + Math.sqrt(KA_ACETIC * KA_ACETIC + 4 * KA_ACETIC * acidC)) / 2;
  const alphaPct = Math.min(100, (hConcAcid / acidC) * 100);
  const acidPh = Math.max(0, Math.min(14, -Math.log10(hConcAcid)));

  const activePreset = PRESETS.find((p) => p.id === presetId);
  const currentPh = activePreset ? activePreset.pH : acidPh;
  const currentPoh = 14 - currentPh;
  const currentH = Math.pow(10, -currentPh);
  const indMeta = getIndicatorColor(indicatorId, currentPh);

  // Mode B pH calculations
  const waterPh = useMemo(() => {
    if (Math.abs(waterAcidMoles) < 1e-9) return 7.0;
    if (waterAcidMoles > 0) return Math.max(0.8, -Math.log10(waterAcidMoles));
    const pOH = Math.max(0.8, -Math.log10(Math.abs(waterAcidMoles)));
    return Math.min(13.4, 14 - pOH);
  }, [waterAcidMoles]);

  const bufferPh = useMemo(() => {
    const safeAcid = Math.max(0.005, bufAcid);
    const safeSalt = Math.max(0.005, bufSalt);
    return Math.max(1.5, Math.min(12.5, PKA_ACETIC + Math.log10(safeSalt / safeAcid)));
  }, [bufAcid, bufSalt]);

  const addDrop = (type) => {
    setDropAnim({ id: Date.now() + Math.random(), type });
    if (type === 'acid') {
      setWaterAcidMoles((m) => m + 0.01);
      setBufAcid((a) => a + 0.006);
      setBufSalt((s) => Math.max(0.01, s - 0.006));
    } else {
      setWaterAcidMoles((m) => m - 0.01);
      setBufSalt((s) => s + 0.006);
      setBufAcid((a) => Math.max(0.01, a - 0.006));
    }
  };

  const resetBuffer = () => {
    setWaterAcidMoles(0);
    setBufAcid(0.1);
    setBufSalt(0.1);
    setDropAnim(null);
  };

  return (
    <div className="space-y-4">
      {/* 2-Mode Toggle */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-white/60 bg-white/55 p-1.5 backdrop-blur-md dark:border-white/15 dark:bg-slate-900/55">
        <button
          type="button"
          onClick={() => setMode('ph')}
          className={`flex min-h-[42px] flex-1 basis-[170px] items-center justify-center gap-2 rounded-xl px-3 text-xs font-bold transition-all sm:text-sm ${
            mode === 'ph'
              ? 'bg-white/95 text-slate-900 shadow-sm dark:bg-slate-800/95 dark:text-white'
              : 'text-slate-700 hover:bg-white/50 dark:text-slate-300 dark:hover:bg-slate-800/50'
          }`}
        >
          <Droplets className="h-4 w-4 text-sky-500" aria-hidden="true" />
          <span>pH স্কেল, নির্দেশক ও লঘুকরণ</span>
        </button>
        <button
          type="button"
          onClick={() => setMode('buffer')}
          className={`flex min-h-[42px] flex-1 basis-[170px] items-center justify-center gap-2 rounded-xl px-3 text-xs font-bold transition-all sm:text-sm ${
            mode === 'buffer'
              ? 'bg-white/95 text-slate-900 shadow-sm dark:bg-slate-800/95 dark:text-white'
              : 'text-slate-700 hover:bg-white/50 dark:text-slate-300 dark:hover:bg-slate-800/50'
          }`}
        >
          <ShieldCheck className="h-4 w-4 text-emerald-500" aria-hidden="true" />
          <span>বাফার দ্রবণের জাদু</span>
        </button>
      </div>

      <GuidedBanner
        text={
          mode === 'ph'
            ? 'অম্লের ঘনমাত্রা (C) স্লাইডার বা দ্রুত প্রিসেট আর নির্দেশক বদলে দেখুন, pH, pOH ও আয়নের অনুপাত কীভাবে বদলে যায়।'
            : 'এবার কয়েক ফোঁটা তীব্র এসিড (HCl) বা ক্ষার (NaOH) যোগ করে দেখুন—বিশুদ্ধ পানির তুলনায় বাফার দ্রবণ নিজের pH কতটা স্থির ধরে রাখে!'
        }
      />

      {mode === 'ph' ? (
        <div className="space-y-4">
          <PhBeakerCanvas pH={currentPh} indicatorId={indicatorId} isDark={isDark} />

          {/* Readouts */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl border border-white/60 bg-white/75 p-2.5 backdrop-blur-md shadow-xs dark:border-white/15 dark:bg-slate-900/70 sm:p-3.5">
              <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">দ্রবণের pH</p>
              <p className="font-mono text-lg font-semibold tabular-nums" style={{ color: getPhColor(currentPh) }}>
                {formatBn(currentPh, 2)}
              </p>
            </div>
            <div className="rounded-xl border border-white/60 bg-white/75 p-2.5 backdrop-blur-md shadow-xs dark:border-white/15 dark:bg-slate-900/70 sm:p-3.5">
              <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">pOH (14 − pH)</p>
              <p className="font-mono text-lg font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                {formatBn(currentPoh, 2)}
              </p>
            </div>
            <div className="rounded-xl border border-white/60 bg-white/75 p-2.5 backdrop-blur-md shadow-xs dark:border-white/15 dark:bg-slate-900/70 sm:p-3.5">
              <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">[H⁺] ঘনমাত্রা</p>
              <p className="font-mono text-sm font-semibold tabular-nums text-rose-700 dark:text-rose-300">
                {formatSci(currentH)} M
              </p>
            </div>
            <div className="rounded-xl border border-white/60 bg-white/75 p-2.5 backdrop-blur-md shadow-xs dark:border-white/15 dark:bg-slate-900/70 sm:p-3.5">
              <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">বিয়োজন মাত্রা (α)</p>
              <p className="font-mono text-base font-semibold tabular-nums text-sky-700 dark:text-sky-300">
                {activePreset ? '—' : `${formatBn(alphaPct, 2)}%`}
              </p>
              <p className="text-[10px] text-slate-600 dark:text-slate-300">
                {activePreset ? activePreset.label : '√(Kₐ / C)'}
              </p>
            </div>
          </div>

          {/* Visual pH 0-14 rainbow scale */}
          <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-4">
            <div className="relative h-5 rounded-full" style={{ background: 'linear-gradient(90deg, #dc2626 0%, #f97316 25%, #eab308 42%, #22c55e 50%, #0ea5e9 70%, #3b82f6 82%, #7e22ce 100%)' }}>
              <div
                style={{ left: `${(currentPh / 14) * 100}%` }}
                className="absolute top-1/2 h-7 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-slate-900 bg-white shadow"
              />
            </div>
            <div className="mt-1.5 flex justify-between font-mono text-[10px] font-bold text-slate-600 dark:text-slate-300">
              <span>0 (তীব্র অম্ল)</span>
              <span>7 (নিরপেক্ষ)</span>
              <span>14 (তীব্র ক্ষার)</span>
            </div>
          </div>

          {/* Controls */}
          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-3 rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
              <label className="block">
                <div className="mb-1 flex flex-wrap justify-between gap-1 text-xs font-semibold text-slate-800 dark:text-slate-100">
                  <span>দুর্বল অম্ল CH₃COOH ঘনমাত্রা (C)</span>
                  <span className="font-mono tabular-nums">{acidC.toFixed(3)} M</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={concSlider}
                  onChange={(e) => {
                    setPresetId(null);
                    setConcSlider(Number(e.target.value));
                  }}
                  className="h-2.5 w-full cursor-pointer accent-rose-500"
                />
                <div className="mt-1 flex justify-between font-mono text-[10px] text-slate-500 dark:text-slate-400">
                  <span>0.001 M (লঘু)</span>
                  <span>0.1 M</span>
                  <span>1.0 M (গাঢ়)</span>
                </div>
              </label>

              <div>
                <p className="mb-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                  দ্রবণের দ্রুত প্রিসেট:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPresetId(p.id)}
                      className={`min-h-[38px] flex-1 basis-[120px] rounded-xl border px-2.5 text-xs font-semibold transition-all ${
                        presetId === p.id
                          ? 'border-slate-900 bg-slate-900 text-white shadow-xs dark:border-white/80 dark:bg-slate-100 dark:text-slate-900'
                          : 'border-white/60 bg-white/60 text-slate-800 hover:bg-white/90 dark:border-white/15 dark:bg-slate-800/60 dark:text-slate-200'
                      }`}
                    >
                      {p.label} ({p.pH})
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
              <p className="mb-2 text-xs font-bold text-slate-900 dark:text-white">
                নির্দেশক (Indicator) নির্বাচন করুন
              </p>
              <div className="flex flex-wrap gap-1.5">
                {INDICATORS.map((ind) => (
                  <button
                    key={ind.id}
                    type="button"
                    onClick={() => setIndicatorId(ind.id)}
                    className={`min-h-[40px] flex-1 basis-[130px] rounded-xl border px-3 text-xs font-bold transition-all ${
                      indicatorId === ind.id
                        ? 'border-sky-600 bg-sky-50/90 text-sky-900 shadow-xs dark:border-sky-400 dark:bg-sky-950/70 dark:text-sky-100'
                        : 'border-white/60 bg-white/60 text-slate-700 hover:bg-white/90 dark:border-white/15 dark:bg-slate-800/60 dark:text-slate-200'
                    }`}
                  >
                    {ind.label}
                  </button>
                ))}
              </div>
              <div className="mt-3 flex items-center gap-2.5 rounded-xl border border-white/60 bg-white/65 px-3 py-2 text-xs backdrop-blur-sm dark:border-white/15 dark:bg-slate-800/60">
                <span
                  className="h-5 w-5 shrink-0 rounded-full ring-1 ring-black/20"
                  style={{ backgroundColor: indMeta.hex }}
                />
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  বর্তমান নির্দেশক বর্ণ: {indMeta.name}
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <BufferCompareCanvas
            waterPh={waterPh}
            bufferPh={bufferPh}
            dropAnim={dropAnim}
            isDark={isDark}
          />

          {/* Buffer Readouts */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-white/60 bg-white/75 p-2.5 backdrop-blur-md shadow-xs dark:border-white/15 dark:bg-slate-900/70 sm:p-3.5">
              <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">বিশুদ্ধ পানির pH</p>
              <p className="font-mono text-2xl font-semibold tabular-nums" style={{ color: getPhColor(waterPh) }}>
                {formatBn(waterPh, 2)}
              </p>
              <p className="text-[10.5px] text-slate-600 dark:text-slate-300">
                পরিবর্তন: {waterPh >= 7 ? '+' : ''}{formatBn(waterPh - 7, 2)} একক
              </p>
            </div>
            <div className="rounded-xl border border-white/60 bg-white/75 p-2.5 backdrop-blur-md shadow-xs dark:border-white/15 dark:bg-slate-900/70 sm:p-3.5">
              <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">অ্যাসিটেট বাফারের pH</p>
              <p className="font-mono text-2xl font-semibold tabular-nums" style={{ color: getPhColor(bufferPh) }}>
                {formatBn(bufferPh, 2)}
              </p>
              <p className="text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300">
                পরিবর্তন: {bufferPh >= 4.74 ? '+' : ''}{formatBn(bufferPh - 4.74, 2)} একক (প্রায় স্থির!)
              </p>
            </div>
          </div>

          {/* Dropper buttons */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => addDrop('acid')}
              className="inline-flex min-h-[44px] flex-1 basis-[150px] items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 text-xs font-bold text-white shadow-xs hover:bg-rose-700"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>তীব্র এসিড (HCl)</span>
            </button>
            <button
              type="button"
              onClick={() => addDrop('base')}
              className="inline-flex min-h-[44px] flex-1 basis-[150px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-bold text-white shadow-xs hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>তীব্র ক্ষার (NaOH)</span>
            </button>
            <button
              type="button"
              onClick={resetBuffer}
              className="inline-flex min-h-[44px] flex-1 basis-[130px] items-center justify-center gap-2 rounded-xl border border-white/60 bg-white/75 px-4 text-xs font-bold text-slate-800 backdrop-blur-md hover:bg-white/95 dark:border-white/15 dark:bg-slate-800/75 dark:text-slate-100"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>রিসেট করুন</span>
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
    title: 'pH-এর সংজ্ঞা',
    explanation:
      'কোনো দ্রবণে হাইড্রোজেন আয়ন (H⁺)-এর মোলার ঘনমাত্রার ঋণাত্মক ভিত্তি-১০ লগারিদমকে সেই দ্রবণের pH বলে।',
    formulaHtml: 'pH = −log<sub>10</sub>[H<sup>+</sup>]',
    formulaLatex: '\\text{pH} = -\\log_{10}[\\text{H}^+]',
    note: '[H⁺] ১০ গুণ বাড়লে pH ১ একক কমে যায়।',
  },
  {
    step: 2,
    title: 'পানির আয়নিক গুণফল ও pH + pOH = 14',
    explanation:
      '২৫°C তাপমাত্রায় বিশুদ্ধ পানির আয়নিক গুণফল K_w = [H⁺][OH⁻] = 10⁻¹⁴। উভয় পাশে −log₁₀ নিলে pH ও pOH-এর মৌলিক সম্পর্ক পাওয়া যায়।',
    formulaHtml: 'pH + pOH = pK<sub>w</sub> = 14  (২৫°C তাপমাত্রায়)',
    formulaLatex: '\\text{pH} + \\text{pOH} = \\text{p}K_w = 14',
    note: 'নিরপেক্ষ পানিতে pH = pOH = 7.0।',
  },
  {
    step: 3,
    title: 'অসওয়াল্ডের লঘুকরণ সূত্র (Ostwald Dilution Law)',
    explanation:
      'C মোলার ঘনমাত্রার একটি দুর্বল অম্ল HA-এর বিয়োজন মাত্রা α হলে সাম্যাবস্থায় [HA] = C(1−α) এবং [H⁺] = [A⁻] = αC হয়।',
    formulaHtml: 'K<sub>a</sub> = (α<sup>2</sup>C) / (1 − α) ≈ α<sup>2</sup>C  (যখন α ≪ 1)',
    formulaLatex: 'K_a = \\frac{\\alpha^2 C}{1 - \\alpha} ; K_a \\approx \\alpha^2 C',
    note: 'এখান থেকেই বিয়োজন মাত্রা α = √(Kₐ / C) পাওয়া যায়।',
  },
  {
    step: 4,
    title: 'দুর্বল অম্লের বিয়োজন ধ্রুবক থেকে [H⁺]',
    explanation:
      'বাফার দ্রবণে দুর্বল অম্ল HA এবং এর লবণ NaA থাকে। সাম্যধ্রুবকের সমীকরণটা একটু সাজিয়ে নিলেই সরাসরি [H⁺] বের হয়ে আসে।',
    formulaHtml: '[H<sup>+</sup>] = K<sub>a</sub> · ([HA] / [A<sup>−</sup>])',
    formulaLatex: '[\\text{H}^+] = K_a \\cdot \\frac{[\\text{HA}]}{[\\text{A}^-]}',
    note: 'এখানে [HA] হলো অম্লের ঘনমাত্রা এবং [A⁻] হলো লবণের ঘনমাত্রা।',
  },
  {
    step: 5,
    title: 'হেন্ডারসন-হ্যাসেলবাল্ক সমীকরণ',
    explanation:
      'উভয় পাশে −log₁₀ নিয়ে pKₐ = −log₁₀(Kₐ) বসিয়ে দিলে অম্লীয় বাফার দ্রবণের pH বের করার বিখ্যাত সমীকরণটি পাওয়া যায়।',
    formulaHtml: 'pH = pK<sub>a</sub> + log<sub>10</sub>([লবণ] / [অম্ল])',
    formulaLatex: '\\text{pH} = \\text{p}K_a + \\log_{10}\\!\\left(\\frac{[\\text{লবণ}]}{[\\text{অম্ল}]}\\right)',
    note: 'যখন [লবণ] = [অম্ল], তখন log₁₀(1) = 0, অর্থাৎ pH = pKₐ—এটাই সর্বোত্তম বাফার ক্ষমতা!',
  },
];

function DerivationTab() {
  const [visible, setVisible] = useState(1);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/60 bg-white/75 px-3 py-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:px-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            pH, অসওয়াল্ড লঘুকরণ ও হেন্ডারসন সমীকরণের প্রতিপাদন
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
    id: 'buffer-steady',
    q: 'বাফার দ্রবণে এসিড বা ক্ষার যোগ করলেও pH প্রায় স্থির থাকে কেন?',
    a: 'অ্যাসিটেট বাফারে একই সাথে দুর্বল অম্ল CH₃COOH ও এর অনুবন্ধী ক্ষার CH₃COO⁻ (লবণ থেকে) পর্যাপ্ত পরিমাণে থাকে। বাইরে থেকে তীব্র এসিড (H⁺) যোগ করলে CH₃COO⁻ সাথে সাথে তাকে গ্রহণ করে দুর্বল অবিয়োজিত CH₃COOH তৈরি করে। আবার তীব্র ক্ষার (OH⁻) যোগ করলে CH₃COOH তাকে প্রশমিত করে পানি ও CH₃COO⁻ উৎপন্ন করে। ফলে মুক্ত [H⁺]-এর মান তেমন বদলায় না এবং pH প্রায় স্থির থাকে।',
  },
  {
    id: 'dilution-alpha',
    q: 'দুর্বল এসিডের দ্রবণে পানি মিশালে বিয়োজন মাত্রা α বেড়ে যায় কেন?',
    a: 'অসওয়াল্ডের লঘুকরণ সূত্র অনুযায়ী α = √(Kₐ / C)। এখানে Kₐ নির্দিষ্ট তাপমাত্রায় ধ্রুবক। পানি মেশালে ঘনমাত্রা C কমে যায় এবং আয়তন বাড়ে—ফলে আয়নগুলোর মধ্যে দূরত্ব বেড়ে পুনর্মিলন (recombination) কমে যায়। লা-শাতেলিয়ার নীতি অনুসারে সাম্যাবস্থা ডানে সরে আরও বেশি অণু ভেঙে আয়ন সৃষ্টি করে, তাই α বৃদ্ধি পায়।',
  },
  {
    id: 'blood-ph',
    q: 'মানবদেহের রক্তের pH ৭.৪ বজায় থাকা এত গুরুত্বপূর্ণ কেন?',
    a: 'আমাদের শরীরের প্রতিটি এনজাইম ও প্রোটিন কেবল ৭.৩৫ থেকে ৭.৪৫ pH সীমার মধ্যেই সঠিকভাবে কাজ করে। রক্তের pH মাত্র ০.৪ একক কমে (৭.০) গেলে অ্যাসিডোসিস বা বেড়ে (৭.৮) গেলে অ্যালকালোসিস ঘটে—যাতে এনজাইম বিকৃত (denature) হয়ে মানুষ মারা যেতে পারে। রক্তের বাইকার্বোনেট বাফার (H₂CO₃ / HCO₃⁻) প্রতিনিয়ত এই সূক্ষ্ম ভারসাম্য রক্ষা করে।',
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
/* Tab 4: Virtual Practical — Henderson-Hasselbalch Ratio vs pH Curve         */
/* -------------------------------------------------------------------------- */

function PracticalTab() {
  // Log slider -1..+1 maps cleanly to ratio 0.1 .. 10
  const [logSlider, setLogSlider] = useState(0);
  const ratio = Math.pow(10, logSlider);
  const logRatio = Math.log10(ratio);
  const calcPh = PKA_ACETIC + logRatio;

  const [readings, setReadings] = useState([
    { uid: 'i1', ratio: 0.1, logR: -1, pH: 3.74 },
    { uid: 'i2', ratio: 1, logR: 0, pH: 4.74 },
    { uid: 'i3', ratio: 10, logR: 1, pH: 5.74 },
  ]);

  const addReading = () => {
    setReadings((prev) => [
      ...prev,
      { uid: `${Date.now()}-${Math.random()}`, ratio, logR: logRatio, pH: calcPh },
    ]);
  };

  const fillIdeal = () => {
    const vals = [0.1, 0.25, 0.5, 1, 2, 4, 10];
    setReadings(
      vals.map((r) => ({
        uid: `r-${r}`,
        ratio: r,
        logR: Math.log10(r),
        pH: PKA_ACETIC + Math.log10(r),
      }))
    );
  };

  const sorted = useMemo(() => [...readings].sort((a, b) => a.ratio - b.ratio), [readings]);

  const svgW = 540;
  const svgH = 230;
  const padL = 50;
  const padR = 24;
  const padT = 22;
  const padB = 42;
  const toX = (logR) => padL + ((logR + 1) / 2) * (svgW - padL - padR);
  const toY = (ph) => svgH - padB - ((ph - 3.4) / 2.6) * (svgH - padT - padB);
  const poly = sorted.map((r) => `${toX(r.logR)},${toY(r.pH)}`).join(' ');

  return (
    <div className="space-y-4">
      <div className="space-y-4 rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <div>
          <PracticalStepHeader
            step={1}
            title="পরীক্ষার মান ঠিক করুন"
            hint="অ্যাসিটেট বাফার (pKₐ = ৪.৭৪): [লবণ]/[অম্ল] অনুপাত নির্ধারণ করুন"
          />
          <label className="block">
            <div className="mb-1 flex flex-wrap justify-between gap-1 text-xs font-semibold text-slate-800 dark:text-slate-100">
              <span>অনুপাত [লবণ] / [অম্ল]</span>
              <span className="font-mono tabular-nums">
                {ratio.toFixed(2)} (log₁₀ = {logRatio.toFixed(2)}) → pH = {calcPh.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min={-1}
              max={1}
              step={0.02}
              value={logSlider}
              onChange={(e) => setLogSlider(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-emerald-600"
            />
            <div className="mt-1 flex justify-between font-mono text-[10px] text-slate-500 dark:text-slate-400">
              <span>0.1</span>
              <span>1.0 (pH = pKₐ)</span>
              <span>10.0</span>
            </div>
          </label>
        </div>

        <div className="border-t border-white/50 pt-3 dark:border-white/10">
          <PracticalStepHeader step={2} title="রিডিং সংগ্রহ করুন" />
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={addReading}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>রিডিং নিন</span>
            </button>
            <button
              type="button"
              onClick={fillIdeal}
              className="min-h-[42px] rounded-xl border border-white/60 bg-white/75 px-3.5 text-xs font-semibold text-slate-800 hover:bg-white/95 dark:border-white/15 dark:bg-slate-800/75 dark:text-slate-100"
            >
              আদর্শ বক্ররেখা প্লট করুন
            </button>
            <button
              type="button"
              onClick={() => setReadings([])}
              className="inline-flex min-h-[42px] items-center gap-1 rounded-xl border border-white/60 bg-white/60 px-3 text-xs font-semibold text-slate-600 hover:bg-white/90 dark:border-white/15 dark:bg-slate-800/60 dark:text-slate-300"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>রিসেট</span>
            </button>
          </div>
        </div>
      </div>

      {/* Step 3: SVG Plot */}
      <div className="overflow-x-auto rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <PracticalStepHeader step={3} title="পর্যবেক্ষণ সারণি ও গ্রাফ" />
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full min-w-[300px]">
          {[3.74, 4.24, 4.74, 5.24, 5.74].map((phVal) => {
            const y = toY(phVal);
            return (
              <g key={phVal}>
                <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke="#94a3b8" strokeOpacity="0.24" strokeDasharray="3 3" />
                <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#64748b" fontFamily="IBM Plex Mono, monospace">
                  {phVal.toFixed(2)}
                </text>
              </g>
            );
          })}
          {[0.1, 0.25, 0.5, 1, 2, 5, 10].map((rVal) => {
            const x = toX(Math.log10(rVal));
            return (
              <text key={rVal} x={x} y={svgH - padB + 15} textAnchor="middle" fontSize="9.5" fill="#64748b" fontFamily="IBM Plex Mono, monospace">
                {rVal}
              </text>
            );
          })}
          <line x1={padL} y1={padT} x2={padL} y2={svgH - padB} stroke="#64748b" strokeWidth="1.4" />
          <line x1={padL} y1={svgH - padB} x2={svgW - padR} y2={svgH - padB} stroke="#64748b" strokeWidth="1.4" />
          <text x={(padL + svgW - padR) / 2} y={svgH - 8} textAnchor="middle" fontSize="11" fill="#475569" fontFamily="Noto Sans Bengali, sans-serif">
            [লবণ] / [অম্ল] অনুপাত (লগ স্কেল)
          </text>
          {sorted.length >= 2 && (
            <polyline fill="none" stroke="#10b981" strokeWidth="2.8" points={poly} />
          )}
          {sorted.map((r) => (
            <g key={r.uid}>
              <circle
                cx={toX(r.logR)}
                cy={toY(r.pH)}
                r={Math.abs(r.ratio - 1) < 0.05 ? 6.5 : 4.8}
                fill={Math.abs(r.ratio - 1) < 0.05 ? '#f59e0b' : '#10b981'}
                stroke="#fff"
                strokeWidth="2"
              />
            </g>
          ))}
        </svg>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border border-white/60 bg-white/75 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead className="bg-white/60 text-slate-700 dark:bg-slate-950/50 dark:text-slate-300">
            <tr>
              <th className="px-2 py-2 font-semibold sm:px-3">[লবণ]/[অম্ল]</th>
              <th className="px-2 py-2 font-semibold sm:px-3">log₁₀(অনুপাত)</th>
              <th className="px-2 py-2 font-semibold sm:px-3">হিসাবকৃত pH</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/60 dark:divide-slate-700/60">
            {sorted.map((row) => (
              <tr key={row.uid}>
                <td className="px-2 py-2 font-mono font-semibold text-slate-900 dark:text-white sm:px-3">
                  {row.ratio.toFixed(2)}
                </td>
                <td className="px-2 py-2 font-mono tabular-nums text-slate-700 dark:text-slate-200 sm:px-3">
                  {row.logR.toFixed(2)}
                </td>
                <td className="px-2 py-2 font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-300 sm:px-3">
                  {row.pH.toFixed(2)}
                </td>
              </tr>
            ))}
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
          <HeartPulse className="h-5 w-5" aria-hidden="true" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            রক্তের বাইকার্বোনেট বাফার
          </h4>
        </div>
        <p className="text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200">
          আমাদের রক্তে H₂CO₃ (দুর্বল অম্ল) ও HCO₃⁻ (বাইকার্বোনেট আয়ন) মিলে একটি দারুণ বাফার ব্যবস্থা গড়ে তোলে, যা রক্তের pH সবসময় ৭.৩৫–৭.৪৫ এর ভেতর ধরে রাখে। বাড়তি CO₂ ফুসফুস হয়ে বেরিয়ে যায় আর কিডনি সামলে নেয় HCO₃⁻।
        </p>
        <div className="mt-3 rounded-xl border border-white/60 bg-white/65 px-3 py-2 font-mono text-[11px] font-semibold text-slate-800 dark:border-white/15 dark:bg-slate-800/70 dark:text-slate-200">
          CO₂ + H₂O ⇌ H₂CO₃ ⇌ H⁺ + HCO₃⁻
        </div>
      </div>

      <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <div className="mb-2 flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
          <Sprout className="h-5 w-5" aria-hidden="true" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            কৃষি জমির মাটির pH ও চুন প্রয়োগ
          </h4>
        </div>
        <p className="text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200">
          বেশির ভাগ ফসল ভালোভাবে বেড়ে ওঠার জন্য মাটির pH ৬.০–৭.৫ থাকা দরকার। মাটি বেশি অম্লীয় হয়ে পড়লে গাছ পুষ্টি নিতে পারে না; তখন কৃষকেরা জমিতে চুন (CaCO₃ / CaO) ছিটিয়ে অম্লত্ব কমিয়ে মাটির উর্বরতা ফিরিয়ে আনেন।
        </p>
        <div className="mt-3 rounded-xl border border-white/60 bg-white/65 px-3 py-2 font-mono text-[11px] font-semibold text-slate-800 dark:border-white/15 dark:bg-slate-800/70 dark:text-slate-200">
          CaCO₃ + 2H⁺ → Ca²⁺ + H₂O + CO₂↑
        </div>
      </div>

      <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <div className="mb-2 flex items-center gap-2 text-sky-600 dark:text-sky-400">
          <Sparkles className="h-5 w-5" aria-hidden="true" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            শ্যাম্পু-কসমেটিকস ও ওষুধ শিল্প
          </h4>
        </div>
        <p className="text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200">
          আমাদের ত্বকের স্বাভাবিক pH প্রায় ৫.৫ (হালকা অম্লীয়)। তাই শ্যাম্পু ও ফেসওয়াশে বাফার মিলিয়ে pH ঠিক রাখা হয়, যাতে ত্বক বা চুল রুক্ষ না হয়। একইভাবে চোখের ড্রপ ও ইনজেকশনের ওষুধও শরীরের pH-এর সাথে মিলিয়ে তৈরি করা হয়।
        </p>
        <div className="mt-3 rounded-xl border border-white/60 bg-white/65 px-3 py-2 font-mono text-[11px] font-semibold text-slate-800 dark:border-white/15 dark:bg-slate-800/70 dark:text-slate-200">
          ত্বক: pH ~5.5 · চোখের ড্রপ: pH ~7.4
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Main Export                                                                */
/* -------------------------------------------------------------------------- */

export function PhBufferLab({ topic, activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;

  return (
    <div className="space-y-3">
      {topic?.title && (
        <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
          <Beaker className="h-3.5 w-3.5 text-sky-500" aria-hidden="true" />
          <span>{topic.title} — pH নির্দেশক, অসওয়াল্ড লঘুকরণ ও বাফার তুলনা</span>
        </div>
      )}
      <SimulationTab />
    </div>
  );
}
