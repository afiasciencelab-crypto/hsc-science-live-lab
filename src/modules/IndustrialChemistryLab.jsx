import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BatteryCharging,
  Building2,
  ChevronDown,
  ChevronRight,
  Factory,
  FlaskConical,
  Pause,
  Play,
  Plus,
  Sprout,
  Trash2,
  Zap,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { StickyCanvasShell } from '../components/StickyCanvasShell';
import { toBengaliNumber } from '../data/subjects';

function formatNum(value, decimals = 1) {
  if (!Number.isFinite(value)) return '0';
  return value.toFixed(decimals);
}

function useIsDarkMode() {
  const [isDark, setIsDark] = useState(
    () => typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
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

// Industrial kinetics + Le Chatelier model for Contact Process (2SO2 + O2 <=> 2SO3, ΔH = -196 kJ)
function calcContactMetrics(tempC, pressureAtm, catalystOn) {
  // Forward rate factor peaks smoothly with temperature; catalyst lowers Ea dramatically
  const rateBase = catalystOn
    ? Math.min(100, Math.round(100 / (1 + Math.exp(-(tempC - 340) / 36))))
    : Math.min(100, Math.round(35 / (1 + Math.exp(-(tempC - 490) / 48))));

  // Equilibrium conversion drops at high T (exothermic), rises modestly with P (Δn = -1)
  const eqBase = 99 - Math.max(0, tempC - 400) * 0.145;
  const pressureBoost = Math.min(4.5, (pressureAtm - 1) * 0.58);
  const eqMax = Math.max(32, Math.min(99.5, eqBase + pressureBoost));

  // Practical plant yield = equilibrium ceiling × kinetic attainment
  const kineticEff = Math.min(1, rateBase / 82);
  const yieldPct = Math.max(4, Math.min(99.2, eqMax * kineticEff * (catalystOn ? 1 : 0.42)));

  return {
    ratePct: rateBase,
    eqPct: eqMax,
    yieldPct,
  };
}

// Urea synthesis model (2NH3 + CO2 <=> NH2COONH4 -> CO(NH2)2 + H2O), optimum ~190°C, 140 atm
function calcUreaYield(tempC, pressureAtm) {
  const tFactor = Math.exp(-Math.pow((tempC - 190) / 42, 2));
  const pFactor = Math.min(1, 0.35 + (pressureAtm / 150) * 0.65);
  return Math.max(12, Math.min(94, 92 * tFactor * pFactor));
}

function ContactProcessCanvas({ tempC, pressureAtm, catalystOn, isPlaying, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const flowRef = useRef(0);
  const lastRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return undefined;

    let rafId = 0;

    const resize = () => {
      const rect = wrapper.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(280, Math.round(rect.width));
      const h = Math.max(185, Math.round(rect.height));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    };

    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(wrapper);

    const draw = (now) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;

      const dt = lastRef.current ? Math.min(0.05, (now - lastRef.current) / 1000) : 0.016;
      lastRef.current = now;

      const metrics = calcContactMetrics(tempC, pressureAtm, catalystOn);
      if (isPlaying) {
        flowRef.current += dt * (0.45 + (metrics.ratePct / 100) * 1.45);
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const bg = ctx.createLinearGradient(0, 0, 0, h);
      if (isDark) {
        bg.addColorStop(0, '#0f172a');
        bg.addColorStop(1, '#020617');
      } else {
        bg.addColorStop(0, '#f8fafc');
        bg.addColorStop(1, '#f1f5f9');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // 3 industrial towers evenly laid out horizontally
      const unitW = Math.min(104, w * 0.24);
      const unitH = Math.min(128, h * 0.54);
      const midY = h * 0.48;
      const topY = midY - unitH / 2;

      const x1 = w * 0.17; // Burner
      const x2 = w * 0.5; // V2O5 Converter
      const x3 = w * 0.83; // Absorption Tower

      // Connecting pipes
      const drawPipe = (ax, bx, y, color, dotColor) => {
        ctx.strokeStyle = isDark ? '#475569' : '#94a3b8';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(ax, y);
        ctx.lineTo(bx, y);
        ctx.stroke();

        ctx.strokeStyle = color;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(ax, y);
        ctx.lineTo(bx, y);
        ctx.stroke();

        // Moving gas dots
        for (let i = 0; i < 4; i++) {
          const t = ((flowRef.current + i * 0.25) % 1 + 1) % 1;
          const px = ax + t * (bx - ax);
          ctx.fillStyle = dotColor;
          ctx.beginPath();
          ctx.arc(px, y, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      };

      drawPipe(x1 + unitW * 0.48, x2 - unitW * 0.48, midY, isDark ? '#1e293b' : '#e2e8f0', '#fbbf24');
      drawPipe(x2 + unitW * 0.48, x3 - unitW * 0.48, midY, isDark ? '#1e293b' : '#e2e8f0', '#38bdf8');

      // Pipe gas labels
      ctx.font = '700 9px "IBM Plex Mono", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = isDark ? '#fde68a' : '#b45309';
      ctx.fillText('SO₂+O₂', (x1 + x2) * 0.5, midY - 12);
      ctx.fillStyle = isDark ? '#7dd3fc' : '#0369a1';
      ctx.fillText('SO₃', (x2 + x3) * 0.5, midY - 12);

      // --- Stage 1: Sulfur Burner ---
      ctx.fillStyle = isDark ? '#1e293b' : '#ffffff';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x1 - unitW / 2, topY, unitW, unitH, 10);
      ctx.fill();
      ctx.stroke();

      // Glowing sulfur flame inside burner
      const flameH = 26 + Math.sin(now * 0.012) * 5;
      const flameGrad = ctx.createRadialGradient(x1, midY + 26, 2, x1, midY + 14, 34);
      flameGrad.addColorStop(0, '#fef08a');
      flameGrad.addColorStop(0.5, '#f97316');
      flameGrad.addColorStop(1, 'rgba(249,115,22,0)');
      ctx.fillStyle = flameGrad;
      ctx.beginPath();
      ctx.ellipse(x1, midY + 18, 22, flameH, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isDark ? '#fde68a' : '#9a3412';
      ctx.font = '700 10px "Noto Sans Bengali", sans-serif';
      ctx.fillText('১. বার্নার', x1, topY + 16);
      ctx.font = '700 9px "IBM Plex Mono", sans-serif';
      ctx.fillStyle = isDark ? '#cbd5e1' : '#334155';
      ctx.fillText('S + O₂ → SO₂', x1, topY + unitH - 10);

      // --- Stage 2: Catalytic Converter (V₂O₅) ---
      ctx.fillStyle = isDark ? '#1e293b' : '#ffffff';
      ctx.strokeStyle = catalystOn ? '#10b981' : '#64748b';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(x2 - unitW / 2, topY, unitW, unitH, 10);
      ctx.fill();
      ctx.stroke();

      // 3 horizontal V2O5 catalyst beds inside
      for (let b = 0; b < 3; b++) {
        const by = topY + 34 + b * 24;
        ctx.fillStyle = catalystOn
          ? tempC > 520
            ? 'rgba(239,68,68,0.45)'
            : 'rgba(16,185,129,0.45)'
          : 'rgba(100,116,139,0.25)';
        ctx.beginPath();
        ctx.roundRect(x2 - unitW * 0.36, by, unitW * 0.72, 12, 4);
        ctx.fill();
      }

      ctx.fillStyle = isDark ? '#6ee7b7' : '#047857';
      ctx.font = '700 10px "Noto Sans Bengali", sans-serif';
      ctx.fillText('২. প্রভাবক চুল্লি', x2, topY + 16);
      ctx.font = '700 9px "IBM Plex Mono", sans-serif';
      ctx.fillStyle = catalystOn ? (isDark ? '#a7f3d0' : '#065f46') : '#ef4444';
      ctx.fillText(catalystOn ? `V₂O₅ (${tempC}°C)` : 'প্রভাবক বন্ধ', x2, topY + unitH - 10);

      // --- Stage 3: Absorption Tower (Oleum -> H2SO4) ---
      ctx.fillStyle = isDark ? '#1e293b' : '#ffffff';
      ctx.strokeStyle = '#0ea5e9';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x3 - unitW / 2, topY, unitW, unitH, 10);
      ctx.fill();
      ctx.stroke();

      // Falling concentrated H2SO4 spray + oleum pool at bottom
      const poolH = 20 + (metrics.yieldPct / 100) * 38;
      ctx.fillStyle = 'rgba(14, 165, 233, 0.35)';
      ctx.beginPath();
      ctx.roundRect(x3 - unitW * 0.44, topY + unitH - poolH - 3, unitW * 0.88, poolH, [0, 0, 7, 7]);
      ctx.fill();

      // Spray droplets from top
      for (let d = 0; d < 6; d++) {
        const dropT = ((flowRef.current * 1.4 + d * 0.17) % 1 + 1) % 1;
        const dx = x3 - unitW * 0.28 + (d % 3) * (unitW * 0.28);
        const dy = topY + 26 + dropT * (unitH - poolH - 28);
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(dx, dy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = isDark ? '#7dd3fc' : '#0369a1';
      ctx.font = '700 10px "Noto Sans Bengali", sans-serif';
      ctx.fillText('৩. শোষণ স্তম্ভ', x3, topY + 16);
      ctx.font = '700 8.5px "IBM Plex Mono", sans-serif';
      ctx.fillStyle = isDark ? '#e0f2fe' : '#0c4a6e';
      ctx.fillText('ওলিয়াম → H₂SO₄', x3, topY + unitH - 10);

      // Optimal status footer
      ctx.textAlign = 'center';
      ctx.font = '700 11px "Noto Sans Bengali", sans-serif';
      const isSweet = catalystOn && tempC >= 420 && tempC <= 480;
      ctx.fillStyle = isSweet
        ? isDark ? '#6ee7b7' : '#047857'
        : isDark ? '#fde68a' : '#b45309';
      ctx.fillText(
        isSweet
          ? `★ আদর্শ শিল্প শর্ত (~450°C): উৎপাদ ${formatNum(metrics.yieldPct, 1)}%`
          : `উৎপাদ: ${formatNum(metrics.yieldPct, 1)}%  |  সর্বোচ্চ ফলনের জন্য V₂O₅ চালু ও T ≈ 450°C রাখুন`,
        w * 0.5,
        h - 12
      );

      // Top pressure/temp summary
      ctx.textAlign = 'left';
      ctx.font = '700 10px "IBM Plex Mono", sans-serif';
      ctx.fillStyle = isDark ? '#94a3b8' : '#475569';
      ctx.fillText(`T = ${tempC}°C  |  P = ${pressureAtm} atm`, 14, 18);

      ctx.restore();
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
    };
  }, [tempC, pressureAtm, catalystOn, isPlaying, isDark]);

  return (
    <div
      ref={wrapperRef}
      className="sim-canvas-stage relative h-[190px] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-950 sm:h-[240px]"
    >
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="স্পর্শ পদ্ধতিতে সালফিউরিক এসিড প্ল্যান্ট সিমুলেশন" />
    </div>
  );
}

function UreaPlantCanvas({ ureaTemp, ureaPress, isPlaying, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const phaseRef = useRef(0);
  const lastRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return undefined;

    let rafId = 0;

    const resize = () => {
      const rect = wrapper.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(280, Math.round(rect.width));
      const h = Math.max(185, Math.round(rect.height));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    };

    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(wrapper);

    const draw = (now) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;

      const dt = lastRef.current ? Math.min(0.05, (now - lastRef.current) / 1000) : 0.016;
      lastRef.current = now;
      const yieldPct = calcUreaYield(ureaTemp, ureaPress);
      if (isPlaying) {
        phaseRef.current += dt * (0.45 + (yieldPct / 100) * 1.25);
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const bg = ctx.createLinearGradient(0, 0, 0, h);
      if (isDark) {
        bg.addColorStop(0, '#0f172a');
        bg.addColorStop(1, '#020617');
      } else {
        bg.addColorStop(0, '#f8fafc');
        bg.addColorStop(1, '#f1f5f9');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Left reactor (Ammonia + CO2 -> Carbamate -> Urea)
      const rCx = w * 0.36;
      const rCy = h * 0.49;
      const rW = Math.min(138, w * 0.34);
      const rH = Math.min(132, h * 0.56);

      // Inlet pipes from left
      ctx.strokeStyle = '#0ea5e9';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(18, rCy - 24);
      ctx.lineTo(rCx - rW / 2, rCy - 24);
      ctx.stroke();

      ctx.strokeStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(18, rCy + 24);
      ctx.lineTo(rCx - rW / 2, rCy + 24);
      ctx.stroke();

      ctx.font = '700 9.5px "IBM Plex Mono", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = isDark ? '#7dd3fc' : '#0369a1';
      ctx.fillText('2NH₃', 16, rCy - 30);
      ctx.fillStyle = isDark ? '#fde68a' : '#b45309';
      ctx.fillText('CO₂', 16, rCy + 18);

      // Reactor vessel
      ctx.fillStyle = isDark ? '#1e293b' : '#ffffff';
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(rCx - rW / 2, rCy - rH / 2, rW, rH, 16);
      ctx.fill();
      ctx.stroke();

      // Liquid agitation molecules inside reactor
      for (let i = 0; i < 14; i++) {
        const mx = rCx - rW * 0.34 + ((i * 23) % Math.max(20, rW * 0.68)) + Math.sin(phaseRef.current * 2 + i) * 5;
        const my = rCy - rH * 0.16 + ((i * 19) % Math.max(20, rH * 0.44)) + Math.cos(phaseRef.current * 1.8 + i) * 4;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(16,185,129,0.7)' : 'rgba(56,189,248,0.65)';
        ctx.beginPath();
        ctx.arc(mx, my, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.textAlign = 'center';
      ctx.fillStyle = isDark ? '#6ee7b7' : '#047857';
      ctx.font = '700 10px "Noto Sans Bengali", sans-serif';
      ctx.fillText('উচ্চ চাপ রিয়েক্টর', rCx, rCy - rH / 2 + 18);
      ctx.font = '700 8.5px "IBM Plex Mono", sans-serif';
      ctx.fillStyle = isDark ? '#e2e8f0' : '#1e293b';
      ctx.fillText('NH₂COONH₄ → ইউরিয়া', rCx, rCy + rH / 2 - 12);

      // Connecting pipe to Prilling Tower
      const tCx = w * 0.77;
      const tW = Math.min(104, w * 0.25);
      const tH = Math.min(144, h * 0.6);
      const tTop = h * 0.5 - tH * 0.5;

      ctx.strokeStyle = isDark ? '#64748b' : '#94a3b8';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(rCx + rW / 2, rCy - 20);
      ctx.lineTo(tCx - tW / 2, tTop + 26);
      ctx.stroke();

      // Prilling Tower
      ctx.fillStyle = isDark ? '#1e293b' : '#ffffff';
      ctx.strokeStyle = '#6366f1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(tCx - tW / 2, tTop, tW, tH, 10);
      ctx.fill();
      ctx.stroke();

      // Falling white urea prills (granules)
      const count = Math.max(4, Math.round((yieldPct / 100) * 18));
      for (let i = 0; i < count; i++) {
        const dropT = ((phaseRef.current * 0.9 + i * 0.13) % 1 + 1) % 1;
        const px = tCx - tW * 0.34 + ((i * 19) % Math.max(18, tW * 0.68));
        const py = tTop + 24 + dropT * (tH - 42);
        ctx.fillStyle = isDark ? '#f8fafc' : '#cbd5e1';
        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = isDark ? '#a5b4fc' : '#4338ca';
      ctx.font = '700 10px "Noto Sans Bengali", sans-serif';
      ctx.fillText('প্রিলিং টাওয়ার', tCx, tTop + 16);
      ctx.font = '700 9px "IBM Plex Mono", sans-serif';
      ctx.fillStyle = isDark ? '#e2e8f0' : '#334155';
      ctx.fillText('CO(NH₂)₂ দানা', tCx, tTop + tH - 10);

      // Footer
      ctx.fillStyle = yieldPct >= 75 ? (isDark ? '#6ee7b7' : '#047857') : isDark ? '#fde68a' : '#b45309';
      ctx.font = '700 11px "Noto Sans Bengali", sans-serif';
      ctx.fillText(
        `ইউরিয়া উৎপাদন হার: ${formatNum(yieldPct, 1)}%  (আদর্শ: ~190°C, 140 atm)`,
        w * 0.5,
        h - 10
      );

      ctx.restore();
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
    };
  }, [ureaTemp, ureaPress, isPlaying, isDark]);

  return (
    <div
      ref={wrapperRef}
      className="sim-canvas-stage relative h-[190px] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-950 sm:h-[240px]"
    >
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="ইউরিয়া সার কারখানা সিমুলেশন" />
    </div>
  );
}

function SimulationTab() {
  const isDark = useIsDarkMode();
  const [mode, setMode] = useState('contact'); // 'contact' | 'urea'

  // Contact process controls
  const [tempC, setTempC] = useState(450);
  const [pressureAtm, setPressureAtm] = useState(2);
  const [catalystOn, setCatalystOn] = useState(true);
  const [isPlaying, setIsPlaying] = useState(true);

  // Urea controls
  const [ureaTemp, setUreaTemp] = useState(190);
  const [ureaPress, setUreaPress] = useState(140);

  const contactMetrics = useMemo(
    () => calcContactMetrics(tempC, pressureAtm, catalystOn),
    [tempC, pressureAtm, catalystOn]
  );
  const ureaYield = useMemo(() => calcUreaYield(ureaTemp, ureaPress), [ureaTemp, ureaPress]);

  const contactReadouts = [
    {
      label: 'SO₃ / H₂SO₄ উৎপাদ',
      value: formatNum(contactMetrics.yieldPct, 1),
      unit: '%',
      toneClass: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      label: 'বিক্রিয়ার হার',
      value: `${contactMetrics.ratePct}`,
      unit: '%',
      toneClass: 'text-sky-600 dark:text-sky-400',
    },
    {
      label: 'প্রভাবক (V₂O₅)',
      value: catalystOn ? 'চালু' : 'বন্ধ',
      toneClass: catalystOn ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400',
    },
    {
      label: 'সাম্যাবস্থা সীমা',
      value: formatNum(contactMetrics.eqPct, 1),
      unit: '%',
      toneClass: 'text-amber-600 dark:text-amber-400',
    },
  ];

  const ureaReadouts = [
    {
      label: 'ইউরিয়া উৎপাদ',
      value: formatNum(ureaYield, 1),
      unit: '%',
      toneClass: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      label: 'তাপমাত্রা (T)',
      value: `${ureaTemp}`,
      unit: '°C',
      toneClass: 'text-amber-600 dark:text-amber-400',
    },
    {
      label: 'চাপ (P)',
      value: `${ureaPress}`,
      unit: 'atm',
      toneClass: 'text-sky-600 dark:text-sky-400',
    },
    {
      label: 'নাইট্রোজেন মাত্রা',
      value: '46',
      unit: '% N',
      toneClass: 'text-indigo-600 dark:text-indigo-400',
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-white/60 bg-white/55 p-1.5 backdrop-blur-md dark:border-white/15 dark:bg-slate-900/55">
        <button
          type="button"
          onClick={() => setMode('contact')}
          className={`flex min-h-[42px] flex-1 basis-[150px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-all sm:text-sm ${
            mode === 'contact'
              ? 'bg-white/95 text-slate-900 shadow-sm dark:bg-slate-800/95 dark:text-white'
              : 'text-slate-700 hover:bg-white/50 dark:text-slate-300 dark:hover:bg-slate-800/50'
          }`}
        >
          <FlaskConical className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>স্পর্শ পদ্ধতি (H₂SO₄)</span>
        </button>
        <button
          type="button"
          onClick={() => setMode('urea')}
          className={`flex min-h-[42px] flex-1 basis-[150px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-all sm:text-sm ${
            mode === 'urea'
              ? 'bg-white/95 text-slate-900 shadow-sm dark:bg-slate-800/95 dark:text-white'
              : 'text-slate-700 hover:bg-white/50 dark:text-slate-300 dark:hover:bg-slate-800/50'
          }`}
        >
          <Sprout className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>ইউরিয়া সার কারখানা</span>
        </button>
      </div>

      <GuidedBanner
        text={
          mode === 'contact'
            ? 'V₂O₅ প্রভাবক চালু রেখে তাপমাত্রা ৪৫০°C ও চাপ বাড়িয়ে দেখুন কীভাবে প্রায় ৯৮% সালফিউরিক এসিড উৎপাদ পাওয়া যায়!'
            : 'ইউরিয়া রিয়েক্টরের আদর্শ শিল্প শর্ত (১৯০°C ও ১৪০–১৫০ atm) সেট করে দেখুন প্রিলিং টাওয়ারে সাদা ইউরিয়া দানার উৎপাদন কত বাড়ে।'
        }
      />

      <StickyCanvasShell title={mode === 'contact' ? 'স্পর্শ পদ্ধতি (H₂SO₄)' : 'ইউরিয়া সার কারখানা'}>
        {mode === 'contact' ? (
          <>
            <ContactProcessCanvas
              tempC={tempC}
              pressureAtm={pressureAtm}
              catalystOn={catalystOn}
              isPlaying={isPlaying}
              isDark={isDark}
            />
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2">
              {contactReadouts.map((item) => (
                <div
                  key={item.label}
                  className="min-w-0 rounded-xl border border-white/60 bg-white/75 px-2 py-1.5 text-center backdrop-blur-md shadow-xs dark:border-white/15 dark:bg-slate-900/70 sm:p-2.5"
                >
                  <p className="truncate text-[10px] font-medium text-slate-600 dark:text-slate-300 sm:text-[11px]">
                    {item.label}
                  </p>
                  <p className={`mt-0.5 font-mono text-xs font-semibold tabular-nums sm:text-sm ${item.toneClass}`}>
                    {item.value}
                    {item.unit ? (
                      <span className="ml-1 text-[10px] font-normal text-slate-600 dark:text-slate-300">
                        {item.unit}
                      </span>
                    ) : null}
                  </p>
                </div>
              ))}
            </div>
          </>
        ) : (
          <>
            <UreaPlantCanvas
              ureaTemp={ureaTemp}
              ureaPress={ureaPress}
              isPlaying={isPlaying}
              isDark={isDark}
            />
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2">
              {ureaReadouts.map((item) => (
                <div
                  key={item.label}
                  className="min-w-0 rounded-xl border border-white/60 bg-white/75 px-2 py-1.5 text-center backdrop-blur-md shadow-xs dark:border-white/15 dark:bg-slate-900/70 sm:p-2.5"
                >
                  <p className="truncate text-[10px] font-medium text-slate-600 dark:text-slate-300 sm:text-[11px]">
                    {item.label}
                  </p>
                  <p className={`mt-0.5 font-mono text-xs font-semibold tabular-nums sm:text-sm ${item.toneClass}`}>
                    {item.value}
                    {item.unit ? (
                      <span className="ml-1 text-[10px] font-normal text-slate-600 dark:text-slate-300">
                        {item.unit}
                      </span>
                    ) : null}
                  </p>
                </div>
              ))}
            </div>
          </>
        )}
      </StickyCanvasShell>

      {/* Controls immediately below Canvas */}
      <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        {mode === 'contact' ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setCatalystOn((v) => !v)}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-all ${
                  catalystOn
                    ? 'border-emerald-500 bg-emerald-50/90 text-emerald-900 shadow-xs dark:border-emerald-500/80 dark:bg-emerald-500/20 dark:text-emerald-100'
                    : 'border-rose-300/80 bg-rose-50/80 text-rose-800 dark:border-rose-700/80 dark:bg-rose-500/15 dark:text-rose-200'
                }`}
              >
                <Zap className="h-3.5 w-3.5" />
                <span>V₂O₅ প্রভাবক: {catalystOn ? 'চালু' : 'বন্ধ'}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-sky-700"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{isPlaying ? 'থামান' : 'প্ল্যান্ট চালু'}</span>
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-slate-800 dark:text-slate-100">
                  <span>চুল্লির তাপমাত্রা (T)</span>
                  <span className="font-mono tabular-nums text-amber-700 dark:text-amber-300">
                    {tempC}°C
                  </span>
                </div>
                <input
                  type="range"
                  min={250}
                  max={650}
                  step={10}
                  value={tempC}
                  onChange={(e) => setTempC(parseInt(e.target.value, 10))}
                  className="h-2.5 w-full cursor-pointer accent-amber-500"
                />
                <div className="flex justify-between text-[10px] text-slate-500 dark:text-slate-400">
                  <span>250°C</span>
                  <span>450°C (আদর্শ)</span>
                  <span>650°C</span>
                </div>
              </label>

              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-slate-800 dark:text-slate-100">
                  <span>চাপ (P)</span>
                  <span className="font-mono tabular-nums text-sky-700 dark:text-sky-300">
                    {pressureAtm} atm
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={10}
                  step={1}
                  value={pressureAtm}
                  onChange={(e) => setPressureAtm(parseInt(e.target.value, 10))}
                  className="h-2.5 w-full cursor-pointer accent-sky-600"
                />
                <div className="flex justify-between text-[10px] text-slate-500 dark:text-slate-400">
                  <span>1 atm</span>
                  <span>10 atm</span>
                </div>
              </label>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-sky-700"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{isPlaying ? 'থামান' : 'প্ল্যান্ট চালু'}</span>
              </button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-slate-800 dark:text-slate-100">
                  <span>রিয়েক্টর তাপমাত্রা (T)</span>
                  <span className="font-mono tabular-nums text-amber-700 dark:text-amber-300">
                    {ureaTemp}°C
                  </span>
                </div>
                <input
                  type="range"
                  min={120}
                  max={240}
                  step={5}
                  value={ureaTemp}
                  onChange={(e) => setUreaTemp(parseInt(e.target.value, 10))}
                  className="h-2.5 w-full cursor-pointer accent-amber-500"
                />
                <div className="flex justify-between text-[10px] text-slate-500 dark:text-slate-400">
                  <span>120°C</span>
                  <span>190°C (আদর্শ)</span>
                  <span>240°C</span>
                </div>
              </label>

              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-slate-800 dark:text-slate-100">
                  <span>রিয়েক্টর চাপ (P)</span>
                  <span className="font-mono tabular-nums text-sky-700 dark:text-sky-300">
                    {ureaPress} atm
                  </span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={200}
                  step={10}
                  value={ureaPress}
                  onChange={(e) => setUreaPress(parseInt(e.target.value, 10))}
                  className="h-2.5 w-full cursor-pointer accent-sky-600"
                />
                <div className="flex justify-between text-[10px] text-slate-500 dark:text-slate-400">
                  <span>50 atm</span>
                  <span>140 atm (আদর্শ)</span>
                  <span>200 atm</span>
                </div>
              </label>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function DerivationTab() {
  const steps = [
    {
      num: '১',
      title: 'স্পর্শ পদ্ধতি — ধাপ ১: সালফার দহন (বার্নার)',
      desc: 'শুদ্ধ সালফার বা সালফাইড আকরিককে পর্যাপ্ত বাতাসে পুড়িয়ে প্রথমে সালফার ডাই-অক্সাইড (SO₂) গ্যাস তৈরি করা হয়।',
      latex: '\\text{S}(s) + \\text{O}_2(g) \\rightarrow \\text{SO}_2(g)',
    },
    {
      num: '২',
      title: 'ধাপ ২: প্রভাবকীয় জারণ (মূল তাপোৎপাদী বিক্রিয়া)',
      desc: 'ভ্যানাডিয়াম পেন্টোক্সাইড (V₂O₅) প্রভাবক, ৪৫০°C তাপমাত্রা ও ২ atm চাপে SO₂ জারিত হয়ে SO₃ গ্যাস তৈরি করে।',
      latex: '2\\text{SO}_2(g) + \\text{O}_2(g) ; \\xrightleftharpoons[\\text{450}^\\circ\\text{C, 2 atm}]{\\text{V}_2\\text{O}_5} 2\\text{SO}_3(g) | \\Delta H = -196\\text{ kJ}',
    },
    {
      num: '৩',
      title: 'ধাপ ৩: ওলিয়াম গঠন (নিরাপদ শোষণ)',
      desc: 'SO₃ গ্যাসকে সরাসরি পানিতে না দিয়ে ৯৮% গাঢ় H₂SO₄ এ শোষণ করলে ঘন ধূমায়মান ওলিয়াম (H₂S₂O₇) তৈরি হয়।',
      latex: '\\text{SO}_3(g) + \\text{H}_2\\text{SO}_4(l) ; \\rightarrow \\text{H}_2\\text{S}_2\\text{O}_7(l)\\text{ (ওলিয়াম)}',
    },
    {
      num: '৪',
      title: 'ধাপ ৪: ওলিয়ামের লঘুকরণ',
      desc: 'এই ওলিয়ামে হিসাবমতো পানি মেশালেই আমরা বিশুদ্ধ ৯৮% সালফিউরিক এসিড পাই।',
      latex: '\\text{H}_2\\text{S}_2\\text{O}_7(l) + \\text{H}_2\\text{O}(l) \\rightarrow 2\\text{H}_2\\text{SO}_4(l)',
    },
    {
      num: '৫',
      title: 'ইউরিয়া সার সংশ্লেষণ (দুই ধাপ)',
      desc: '১৯০°C ও ১৪০ atm চাপে অ্যামোনিয়া ও CO₂ মিলে প্রথমে অ্যামোনিয়াম কার্বামেট বানায়, এরপর তাপে সেটা ভেঙে ইউরিয়া (৪৬% N) ও পানি দেয়।',
      latex: '2\\text{NH}_3 + \\text{CO}_2 \\rightleftharpoons \\text{NH}_2\\text{COONH}_4 ; \\rightarrow \\text{NH}_2\\text{CONH}_2 + \\text{H}_2\\text{O}',
    },
  ];

  return (
    <div className="space-y-3">
      <FormulaRenderer
        latex="2\text{SO}_2 + \text{O}_2 \rightleftharpoons 2\text{SO}_3 | 2\text{NH}_3 + \text{CO}_2 ; \rightarrow \text{CO(NH}_2)_2 + \text{H}_2\text{O}"
        label="মূল শিল্প সমীকরণসমূহ"
        className="py-2.5 text-[13px] sm:text-base"
      />
      <div className="space-y-3">
        {steps.map((s) => (
          <div
            key={s.num}
            className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5"
          >
            <div className="mb-2 flex items-center gap-2">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-sky-100/90 text-xs font-bold text-sky-800 dark:bg-sky-500/20 dark:text-sky-200">
                {s.num}
              </span>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                {s.title}
              </h4>
            </div>
            <p className="mb-2.5 text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200">
              {s.desc}
            </p>
            <FormulaRenderer latex={s.latex} label="" className="py-2.5 text-[13px] sm:py-3 sm:text-base" />
          </div>
        ))}
      </div>
    </div>
  );
}

function WhyHowTab() {
  const [openIdx, setOpenIdx] = useState(0);
  const items = [
    {
      q: 'SO₃-কে সরাসরি পানিতে না মিশিয়ে গাঢ় H₂SO₄-এ শোষণ করে ওলিয়াম বানানো হয় কেন?',
      a: 'SO₃ আর পানির বিক্রিয়ায় প্রচুর তাপ বের হয়। সরাসরি পানিতে দিলে সেই তাপে সালফিউরিক এসিডের ঘন কুয়াশা (acid mist) তৈরি হয়, যা পাইপ ও টাওয়ারে জমে ক্ষয় করে এবং সহজে তরল করা যায় না। তাই নিরাপদে ৯৮% গাঢ় H₂SO₄-এ শোষণ করে আগে ওলিয়াম (H₂S₂O₇) বানানো হয়, পরে তাতে হিসাবমতো পানি মিশিয়ে বিশুদ্ধ এসিড পাওয়া যায়।',
    },
    {
      q: 'প্লাটিনামের বদলে V₂O₅ প্রভাবক ব্যবহার করা হয় কেন?',
      a: 'প্লাটিনাম (Pt) খুব দামি ধাতু, আর সামান্য আর্সেনিক বা ধুলোবালি মিশলেই এর কার্যক্ষমতা নষ্ট হয়ে যায় (প্রভাবক বিষ)। অন্যদিকে ভ্যানাডিয়াম পেন্টোক্সাইড (V₂O₅) দামে সস্তা, টেকসই এবং ভেজালে সহজে নষ্ট হয় না—তাই আধুনিক সব কারখানায় V₂O₅ ব্যবহার করা হয়।',
    },
    {
      q: 'প্রাকৃতিক গ্যাস থেকে কীভাবে ইউরিয়া সার তৈরি হয়?',
      a: 'বাংলাদেশের সার কারখানায় প্রাকৃতিক গ্যাসের মিথেন (CH₄) থেকে স্টিম রিফরমিংয়ের মাধ্যমে হাইড্রোজেন (H₂) ও CO₂ তৈরি হয়। এরপর বাতাসের নাইট্রোজেনের সাথে হেবার-বশ পদ্ধতিতে NH₃ বানিয়ে, সেই NH₃ আর CO₂-কে ১৪০ atm চাপে ও ১৯০°C তাপমাত্রায় বিক্রিয়া করিয়ে ইউরিয়া সার [CO(NH₂)₂] উৎপাদন করা হয়।',
    },
  ];

  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div
            key={item.q}
            className="overflow-hidden rounded-2xl border border-white/60 bg-white/75 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70"
          >
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? -1 : idx)}
              aria-expanded={isOpen}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 px-3 py-3 text-left text-sm font-bold text-slate-900 transition-colors hover:bg-white/60 dark:text-white dark:hover:bg-slate-800/60 sm:px-4"
            >
              <span>{item.q}</span>
              {isOpen ? (
                <ChevronDown className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
              ) : (
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              )}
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

function PracticalTab() {
  const isDark = useIsDarkMode();
  const [tVal, setTVal] = useState(450);
  const [rows, setRows] = useState(() => [
    { id: 1, t: 300, ...calcContactMetrics(300, 2, true) },
    { id: 2, t: 450, ...calcContactMetrics(450, 2, true) },
    { id: 3, t: 600, ...calcContactMetrics(600, 2, true) },
  ]);

  const addReading = () => {
    const m = calcContactMetrics(tVal, 2, true);
    setRows((prev) =>
      [...prev.filter((r) => r.t !== tVal), { id: Date.now(), t: tVal, ...m }].sort(
        (a, b) => a.t - b.t
      )
    );
  };

  const loadSample = () => {
    const list = [250, 320, 380, 450, 520, 580, 650];
    setRows(list.map((temp, i) => ({ id: i + 100, t: temp, ...calcContactMetrics(temp, 2, true) })));
  };

  const svgW = 460;
  const svgH = 225;
  const padL = 48;
  const padR = 18;
  const padT = 20;
  const padB = 38;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const mapX = (t) => padL + ((t - 250) / 400) * plotW;
  const mapY = (y) => padT + plotH - (y / 105) * plotH;

  const yieldCurve = Array.from({ length: 41 }, (_, i) => {
    const t = 250 + i * 10;
    return `${mapX(t)},${mapY(calcContactMetrics(t, 2, true).yieldPct)}`;
  }).join(' ');

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <PracticalStepHeader
          step={1}
          title="চুল্লির তাপমাত্রা (T) পরিবর্তন করে রিডিং নিন"
          hint="V₂O₅ চালু ও P = 2 atm স্থির রেখে 250°C–650°C এর মধ্যে ৪৫০°C আদর্শ বিন্দু খুঁজে বের করুন।"
        />
        <label className="block max-w-md space-y-1">
          <div className="flex flex-wrap justify-between gap-1 text-xs font-semibold text-slate-800 dark:text-slate-100">
            <span>চুল্লির তাপমাত্রা (T)</span>
            <span className="font-mono tabular-nums text-amber-700 dark:text-amber-300">
              {tVal}°C → উৎপাদ {formatNum(calcContactMetrics(tVal, 2, true).yieldPct, 1)}%
            </span>
          </div>
          <input
            type="range"
            min={250}
            max={650}
            step={10}
            value={tVal}
            onChange={(e) => setTVal(parseInt(e.target.value, 10))}
            className="h-2.5 w-full cursor-pointer accent-amber-500"
          />
        </label>

        <div className="mt-3 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={addReading}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-sky-700"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>রিডিং নিন</span>
          </button>
          <button
            type="button"
            onClick={loadSample}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/60 bg-white/75 px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-white/95 dark:border-white/15 dark:bg-slate-800/75 dark:text-slate-100"
          >
            নমুনা ৭টি রিডিং
          </button>
          <button
            type="button"
            onClick={() => setRows([])}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-300/70 bg-rose-50/80 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-800/60 dark:bg-rose-500/15 dark:text-rose-300"
          >
            সব মুছুন
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <PracticalStepHeader
          step={2}
          title="পর্যবেক্ষণ ছক (T, বিক্রিয়ার হার, SO₃ উৎপাদন %)"
          hint={`মোট ${toBengaliNumber(rows.length)}টি রিডিং সংরক্ষিত আছে।`}
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200/70 text-slate-600 dark:border-slate-700/70 dark:text-slate-300">
                <th className="px-2 py-2 font-semibold">#</th>
                <th className="px-2 py-2 font-semibold">T (°C)</th>
                <th className="px-2 py-2 font-semibold">হার (%)</th>
                <th className="px-2 py-2 font-semibold">SO₃ উৎপাদ</th>
                <th className="px-2 py-2 text-right font-semibold">মুছুন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 font-mono tabular-nums dark:divide-slate-800/70">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-2 py-4 text-center font-sans text-slate-500 dark:text-slate-400">
                    কোনো রিডিং নেই — উপরের &quot;রিডিং নিন&quot; বাটনে ক্লিক করুন।
                  </td>
                </tr>
              ) : (
                rows.map((r, idx) => (
                  <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                    <td className="px-2 py-2">{idx + 1}</td>
                    <td className="px-2 py-2 font-semibold text-amber-700 dark:text-amber-300">
                      {r.t}°C {r.t >= 430 && r.t <= 470 ? '★' : ''}
                    </td>
                    <td className="px-2 py-2 text-sky-700 dark:text-sky-300">{r.ratePct}%</td>
                    <td className="px-2 py-2 font-semibold text-emerald-700 dark:text-emerald-300">
                      {formatNum(r.yieldPct, 1)}%
                    </td>
                    <td className="px-2 py-2 text-right">
                      <button
                        type="button"
                        aria-label="রিডিং মুছুন"
                        onClick={() => setRows((prev) => prev.filter((item) => item.id !== r.id))}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <PracticalStepHeader
          step={3}
          title="T বনাম SO₃ উৎপাদন (%) — ৪৫০°C আদর্শ শিল্প বিন্দু"
          hint="সবুজ চিহ্নিত অঞ্চলটি (৪৫০°C) সর্বোচ্চ হার ও সাম্যাবস্থা উৎপাদের সর্বোত্তম সমন্বয়।"
        />
        <div className="overflow-x-auto">
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="h-auto w-full min-w-[300px]">
            {/* Optimal 450°C vertical highlight zone */}
            <rect
              x={mapX(430)}
              y={padT}
              width={mapX(470) - mapX(430)}
              height={plotH}
              fill={isDark ? 'rgba(16,185,129,0.16)' : 'rgba(16,185,129,0.14)'}
            />
            <line
              x1={mapX(450)}
              y1={padT}
              x2={mapX(450)}
              y2={padT + plotH}
              stroke="#10b981"
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
            <text x={mapX(450)} y={padT + 11} textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#10b981">
              আদর্শ 450°C
            </text>

            {[0, 25, 50, 75, 100].map((val) => {
              const y = mapY(val);
              return (
                <g key={val}>
                  <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke={isDark ? '#334155' : '#e2e8f0'} strokeWidth="1" />
                  <text x={padL - 6} y={y + 3} textAnchor="end" fontSize="9" fill={isDark ? '#94a3b8' : '#64748b'}>
                    {val}%
                  </text>
                </g>
              );
            })}
            {[250, 350, 450, 550, 650].map((tv) => (
              <text key={tv} x={mapX(tv)} y={padT + plotH + 14} textAnchor="middle" fontSize="9" fill={isDark ? '#94a3b8' : '#64748b'}>
                {tv}°C
              </text>
            ))}
            <line x1={padL} y1={padT + plotH} x2={svgW - padR} y2={padT + plotH} stroke={isDark ? '#64748b' : '#475569'} strokeWidth="1.4" />
            <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke={isDark ? '#64748b' : '#475569'} strokeWidth="1.4" />
            <polyline fill="none" stroke="#f59e0b" strokeWidth="2" strokeDasharray="5 4" points={yieldCurve} />
            {rows.length >= 2 && (
              <polyline fill="none" stroke="#10b981" strokeWidth="2.2" points={rows.map((r) => `${mapX(r.t)},${mapY(r.yieldPct)}`).join(' ')} />
            )}
            {rows.map((r) => (
              <circle
                key={r.id}
                cx={mapX(r.t)}
                cy={mapY(r.yieldPct)}
                r="4.5"
                fill="#10b981"
                stroke={isDark ? '#0f172a' : '#fff'}
                strokeWidth="1.5"
              />
            ))}
            <text x={padL + plotW / 2} y={svgH - 6} textAnchor="middle" fontSize="10.5" fontWeight="600" fill={isDark ? '#e2e8f0' : '#1e293b'}>
              তাপমাত্রা T (°C)
            </text>
            <text
              x={14}
              y={padT + plotH / 2}
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="600"
              fill={isDark ? '#e2e8f0' : '#1e293b'}
              transform={`rotate(-90 14 ${padT + plotH / 2})`}
            >
              উৎপাদ (%)
            </text>
          </svg>
        </div>
      </div>
    </div>
  );
}

function ApplicationTab() {
  const apps = [
    {
      icon: Factory,
      title: 'ঘোড়াশাল ও যমুনা ইউরিয়া সার কারখানা',
      tag: 'বাংলাদেশের কৃষি অর্থনীতি',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'প্রাকৃতিক গ্যাস থেকে ইউরিয়া সার তৈরি করে ঘোড়াশাল-পলাশ ও যমুনা ফার্টিলাইজার কারখানা দেশের ধান ও ফসল উৎপাদনে বড় ভূমিকা রাখছে।',
    },
    {
      icon: Building2,
      title: 'কাচ ও সিমেন্ট শিল্প',
      tag: 'অবকাঠামো ও নির্মাণ',
      accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'সিলিকা, চুনাপাথর ও সোডা অ্যাশ গলিয়ে তৈরি হয় কাচ; আর ক্লিঙ্কার ও জিপসাম মিশিয়ে বানানো হয় সেতু ও ভবনের মজবুত সিমেন্ট।',
    },
    {
      icon: BatteryCharging,
      title: 'চামড়া ও ব্যাটারি শিল্প',
      tag: 'রসায়নের রাজা H₂SO₄',
      accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      desc: 'গাড়ি ও আইপিএস-এর লেড-অ্যাসিড ব্যাটারিতে তড়িৎ বিশ্লেষ্য হিসেবে এবং ট্যানারি, রঙ ও সার কারখানায় কাঁচামাল হিসেবে বিপুল পরিমাণ H₂SO₄ লাগে।',
    },
  ];

  return (
    <div className="grid gap-3 md:grid-cols-3">
      {apps.map((app) => {
        const Icon = app.icon;
        return (
          <div
            key={app.title}
            className="flex flex-col rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5"
          >
            <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${app.accent}`}>
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-3 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              {app.tag}
            </p>
            <h3 className="font-display mt-0.5 text-base font-bold text-slate-900 dark:text-white">
              {app.title}
            </h3>
            <p className="mt-2 text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200">
              {app.desc}
            </p>
          </div>
        );
      })}
    </div>
  );
}

export function IndustrialChemistryLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
