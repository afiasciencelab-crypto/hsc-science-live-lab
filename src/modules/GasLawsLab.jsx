import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Flame,
  Gauge,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Wind,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { toBengaliNumber } from '../data/subjects';

const R_ATM = 0.0821; // L·atm/(mol·K)
const N_MOLES = 1.0;
const MOLECULE_COUNT = 40;

function formatBn(val, digits = 2) {
  return toBengaliNumber(Number(val).toFixed(digits));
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

function makeMolecules(count = MOLECULE_COUNT) {
  return Array.from({ length: count }, () => {
    const ang = Math.random() * Math.PI * 2;
    const baseSpeed = 0.72 + Math.random() * 0.45;
    return {
      x: 0.08 + Math.random() * 0.84,
      y: 0.1 + Math.random() * 0.8,
      vx: Math.cos(ang) * baseSpeed,
      vy: Math.sin(ang) * baseSpeed,
    };
  });
}

/* -------------------------------------------------------------------------- */
/* Tab 1: Synchronized Cylinder + Gauge + P-V / V-T Canvas                    */
/* -------------------------------------------------------------------------- */

function GasLawsCanvas({ mode, P, T, V, isPlaying, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const stateRef = useRef({
    mode,
    P,
    T,
    V,
    displayV: V,
    isPlaying,
    isDark,
    molecules: makeMolecules(MOLECULE_COUNT),
    phase: 0,
  });

  useEffect(() => {
    stateRef.current.mode = mode;
    stateRef.current.P = P;
    stateRef.current.T = T;
    stateRef.current.V = V;
    stateRef.current.isPlaying = isPlaying;
    stateRef.current.isDark = isDark;
  }, [mode, P, T, V, isPlaying, isDark]);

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
      const nextHeight = nextWidth < 620 ? 255 : 290;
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

    const drawGauge = (cx, cy, r, pVal, dark) => {
      ctx.save();
      ctx.fillStyle = dark ? '#0f172a' : '#ffffff';
      ctx.strokeStyle = dark ? '#64748b' : '#475569';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Arc ticks 1..5 atm
      for (let i = 0; i <= 4; i++) {
        const ang = Math.PI * 0.75 + (i / 4) * Math.PI * 1.5;
        ctx.strokeStyle = i >= 3 ? '#ef4444' : dark ? '#94a3b8' : '#334155';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * (r - 6), cy + Math.sin(ang) * (r - 6));
        ctx.lineTo(cx + Math.cos(ang) * (r - 2), cy + Math.sin(ang) * (r - 2));
        ctx.stroke();
      }

      // Needle
      const pNorm = Math.max(0, Math.min(1, (pVal - 1) / 4));
      const needleAng = Math.PI * 0.75 + pNorm * Math.PI * 1.5;
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(needleAng) * (r - 8), cy + Math.sin(needleAng) * (r - 8));
      ctx.stroke();

      ctx.fillStyle = dark ? '#f8fafc' : '#0f172a';
      ctx.beginPath();
      ctx.arc(cx, cy, 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '700 8.5px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = dark ? '#cbd5e1' : '#334155';
      ctx.fillText(`${pVal.toFixed(1)}`, cx, cy + r * 0.56);
      ctx.restore();
    };

    const draw = (ts) => {
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;
      const st = stateRef.current;
      const dark = st.isDark;

      st.displayV += (st.V - st.displayV) * Math.min(1, dt * 8);
      if (st.isPlaying) {
        st.phase += dt;
        // Speed scales strictly with sqrt(T)
        const speedFactor = Math.sqrt(Math.max(150, st.T) / 300) * 1.05;
        for (const m of st.molecules) {
          m.x += m.vx * speedFactor * dt;
          m.y += m.vy * speedFactor * dt;
          if (m.x < 0.05) {
            m.x = 0.05;
            m.vx = Math.abs(m.vx);
          } else if (m.x > 0.95) {
            m.x = 0.95;
            m.vx = -Math.abs(m.vx);
          }
          if (m.y < 0.06) {
            m.y = 0.06;
            m.vy = Math.abs(m.vy);
          } else if (m.y > 0.94) {
            m.y = 0.94;
            m.vy = -Math.abs(m.vy);
          }
        }
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = dark ? '#0b1220' : '#f8fafc';
      ctx.fillRect(0, 0, width, height);

      const pad = 16;
      const cylW = Math.min(184, width * 0.46);
      const cylX = width * 0.5 - cylW * 0.5 - 16;
      const cylTop = 44;
      const cylMaxH = Math.max(115, height - 92);
      const cylBottom = cylTop + cylMaxH;

      // Volume fraction mapped visually (max ref ~ 49.3 L at 600K, 1 atm)
      const vFrac = Math.max(0.16, Math.min(0.96, st.displayV / 49.5));
      const gasH = cylMaxH * vFrac;
      const pistonY = cylBottom - gasH;

      // Title
      ctx.fillStyle = dark ? '#e2e8f0' : '#0f172a';
      ctx.font = '700 11px "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('গ্যাস সিলিন্ডার ও ৪০টি অণু', pad, 20);

      // Heat (flame) or Cold (ice) base glow
      const heatNorm = Math.max(-1, Math.min(1, (st.T - 300) / 260));
      if (heatNorm > 0.12) {
        const flicker = Math.sin(st.phase * 18) * 3;
        const glow = ctx.createRadialGradient(
          cylX + cylW * 0.5,
          cylBottom + 12,
          4,
          cylX + cylW * 0.5,
          cylBottom + 12,
          cylW * 0.65
        );
        glow.addColorStop(0, `rgba(249,115,22,${0.32 + heatNorm * 0.4})`);
        glow.addColorStop(1, 'rgba(249,115,22,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(cylX - 24, cylBottom - 16, cylW + 48, 48);

        // Mini flame tongues
        for (let i = 0; i < 4; i++) {
          const fx = cylX + cylW * (0.2 + i * 0.2);
          const fh = (10 + heatNorm * 14) + Math.sin(st.phase * 14 + i) * 3 + flicker * 0.3;
          ctx.fillStyle = '#f97316';
          ctx.beginPath();
          ctx.moveTo(fx - 7, cylBottom + 16);
          ctx.quadraticCurveTo(fx, cylBottom + 16 - fh, fx + 7, cylBottom + 16);
          ctx.closePath();
          ctx.fill();
        }
      } else if (heatNorm < -0.1) {
        const iceGlow = ctx.createRadialGradient(
          cylX + cylW * 0.5,
          cylBottom + 10,
          4,
          cylX + cylW * 0.5,
          cylBottom + 10,
          cylW * 0.6
        );
        iceGlow.addColorStop(0, `rgba(56,189,248,${0.25 + Math.abs(heatNorm) * 0.45})`);
        iceGlow.addColorStop(1, 'rgba(56,189,248,0)');
        ctx.fillStyle = iceGlow;
        ctx.fillRect(cylX - 20, cylBottom - 10, cylW + 40, 36);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(cylX + 2, cylBottom + 3, cylW - 4, 8);
      }

      // Cylinder chamber background
      ctx.fillStyle = dark ? '#0f172a' : '#e2e8f0';
      ctx.fillRect(cylX, cylTop, cylW, cylMaxH);

      // Gas tint shifts cool-blue -> neutral -> warm-amber with T
      const gasColor =
        st.T > 380
          ? `rgba(251,146,60,${0.12 + Math.min(0.24, (st.T - 380) / 1000)})`
          : st.T < 260
            ? 'rgba(56,189,248,0.2)'
            : 'rgba(56,189,248,0.08)';
      ctx.fillStyle = gasColor;
      ctx.fillRect(cylX + 2, pistonY, cylW - 4, cylBottom - pistonY - 1);

      // Draw 40 bouncing molecules
      const molColor = st.T > 420 ? '#f97316' : st.T < 260 ? '#0ea5e9' : '#38bdf8';
      for (const m of st.molecules) {
        const mx = cylX + 6 + m.x * (cylW - 12);
        const my = pistonY + 6 + m.y * Math.max(12, gasH - 12);
        ctx.fillStyle = molColor;
        ctx.beginPath();
        ctx.arc(mx, my, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Cylinder outer glass walls
      ctx.strokeStyle = dark ? '#94a3b8' : '#334155';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(cylX, cylTop);
      ctx.lineTo(cylX, cylBottom);
      ctx.lineTo(cylX + cylW, cylBottom);
      ctx.lineTo(cylX + cylW, cylTop);
      ctx.stroke();

      // Movable piston
      const pGrad = ctx.createLinearGradient(0, pistonY - 12, 0, pistonY);
      pGrad.addColorStop(0, '#cbd5e1');
      pGrad.addColorStop(1, '#475569');
      ctx.fillStyle = pGrad;
      ctx.fillRect(cylX + 2, pistonY - 12, cylW - 4, 12);

      // Piston rod
      ctx.fillStyle = '#64748b';
      ctx.fillRect(cylX + cylW * 0.5 - 5, cylTop - 22, 10, Math.max(6, pistonY - 12 - (cylTop - 22)));

      // Pressure weights stacked on piston (proportional to P)
      const weightCount = Math.max(1, Math.round(st.P));
      for (let w = 0; w < weightCount; w++) {
        const ww = 22;
        const wh = 10;
        const wx = cylX + 14 + (w % 3) * (ww + 4);
        const wy = pistonY - 12 - (Math.floor(w / 3) + 1) * (wh + 2);
        ctx.fillStyle = dark ? '#f59e0b' : '#b45309';
        ctx.beginPath();
        ctx.roundRect(wx, wy, ww, wh, 2);
        ctx.fill();
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Pressure gauge side pipe + dial
      const pipeY = cylBottom - 26;
      ctx.strokeStyle = dark ? '#64748b' : '#475569';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cylX + cylW, pipeY);
      ctx.lineTo(cylX + cylW + 20, pipeY);
      ctx.stroke();
      drawGauge(cylX + cylW + 42, pipeY, 24, st.P, dark);
      ctx.fillStyle = dark ? '#94a3b8' : '#475569';
      ctx.font = '600 9px "IBM Plex Mono", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('atm', cylX + cylW + 42, pipeY + 34);

      // Live V label under cylinder
      ctx.fillStyle = dark ? '#cbd5e1' : '#334155';
      ctx.font = '700 10.5px "IBM Plex Mono", "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        `V = ${st.displayV.toFixed(1)} L  |  T = ${Math.round(st.T)} K`,
        cylX + cylW * 0.5,
        cylBottom + 34
      );

      // Live graph is rendered as a crisp responsive SVG below controls in SimulationTab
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
      <canvas ref={canvasRef} className="block w-full" aria-label="বয়েল ও চার্লসের সূত্র সিমুলেশন" />
    </div>
  );
}

function SimulationTab() {
  const isDark = useIsDarkMode();
  const [mode, setMode] = useState('boyle'); // 'boyle' | 'charles' | 'combined'
  const [P, setP] = useState(1.5);
  const [T, setT] = useState(300);
  const [isPlaying, setIsPlaying] = useState(true);

  const V = (N_MOLES * R_ATM * T) / P;
  const PV = P * V;
  const tempC = T - 273.15;

  const handleMode = (nextMode) => {
    setMode(nextMode);
    if (nextMode === 'boyle') {
      setT(300);
      setP(1.5);
    } else if (nextMode === 'charles') {
      setP(1.5);
      setT(300);
    }
  };

  const handleReset = () => {
    setP(1.5);
    setT(300);
    setIsPlaying(true);
  };

  return (
    <div className="space-y-4">
      {/* Mode selector */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-white/60 bg-white/55 p-1.5 backdrop-blur-md dark:border-white/15 dark:bg-slate-900/55">
        {[
          { id: 'boyle', label: 'বয়েলের সূত্র (T স্থির)' },
          { id: 'charles', label: 'চার্লসের সূত্র (P স্থির)' },
          { id: 'combined', label: 'সমন্বিত গ্যাস (PV = nRT)' },
        ].map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => handleMode(m.id)}
            className={`min-h-[42px] flex-1 basis-[155px] rounded-xl px-3 text-xs font-bold transition-all ${
              mode === m.id
                ? 'bg-white/95 text-slate-900 shadow-sm dark:bg-slate-800/95 dark:text-white'
                : 'text-slate-700 hover:bg-white/50 dark:text-slate-300 dark:hover:bg-slate-800/50'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <GuidedBanner
        text={
          mode === 'boyle'
            ? 'তাপমাত্রা স্থির রেখে চাপ (P) বাড়িয়ে দেখুন পিস্টনে ওজন বাড়ে ও গ্যাসের আয়তন (V) কমে যায়—নিচের P-V লেখচিত্রে বিন্দুটির সরণ লক্ষ করুন।'
            : mode === 'charles'
              ? 'চাপ স্থির রেখে তাপমাত্রা (T) বাড়ালে বা কমালে অণুগুলোর ছোটাছুটি ও গ্যাসের আয়তন (V) সমানুপাতে কেমন বদলায়, তা দেখে নিন।'
              : 'চাপ (P) ও তাপমাত্রা (T) একসাথে বদলে PV = nRT সমীকরণ আর সমোষ্ণ বক্ররেখার পরিবর্তন পরীক্ষা করুন।'
        }
      />

      <GasLawsCanvas mode={mode} P={P} T={T} V={V} isPlaying={isPlaying} isDark={isDark} />

      {/* Live digital readouts right below Canvas */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="min-w-0 rounded-xl border border-white/60 bg-white/75 px-3 py-2.5 backdrop-blur-md shadow-xs dark:border-white/15 dark:bg-slate-900/70 sm:px-3.5 sm:py-3">
          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">চাপ (P)</p>
          <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-sky-700 dark:text-sky-300 sm:text-base">
            {formatBn(P, 2)} atm
          </p>
        </div>
        <div className="min-w-0 rounded-xl border border-white/60 bg-white/75 px-3 py-2.5 backdrop-blur-md shadow-xs dark:border-white/15 dark:bg-slate-900/70 sm:px-3.5 sm:py-3">
          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">আয়তন (V)</p>
          <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-300 sm:text-base">
            {formatBn(V, 2)} L
          </p>
        </div>
        <div className="min-w-0 rounded-xl border border-white/60 bg-white/75 px-3 py-2.5 backdrop-blur-md shadow-xs dark:border-white/15 dark:bg-slate-900/70 sm:px-3.5 sm:py-3">
          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">তাপমাত্রা (T)</p>
          <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-orange-700 dark:text-orange-300 sm:text-base">
            {toBengaliNumber(T)} K
          </p>
          <p className="text-[10px] text-slate-600 dark:text-slate-300">{formatBn(tempC, 1)} °C</p>
        </div>
        <div className="min-w-0 rounded-xl border border-white/60 bg-white/75 px-3 py-2.5 backdrop-blur-md shadow-xs dark:border-white/15 dark:bg-slate-900/70 sm:px-3.5 sm:py-3">
          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">গুণফল (P × V)</p>
          <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white sm:text-base">
            {formatBn(PV, 2)} L·atm
          </p>
        </div>
      </div>

      {/* Sliders & Play/Pause/Reset */}
      <div className="grid gap-3 md:grid-cols-[1fr_auto]">
        <div className="grid gap-3 rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:grid-cols-2 sm:p-5">
          <label className={mode === 'charles' ? 'opacity-50' : ''}>
            <div className="mb-1 flex justify-between text-xs font-semibold text-slate-800 dark:text-slate-100">
              <span>চাপ P {mode === 'charles' ? '(স্থির)' : ''}</span>
              <span className="font-mono">{P.toFixed(1)} atm</span>
            </div>
            <input
              type="range"
              min={1.0}
              max={5.0}
              step={0.1}
              value={P}
              disabled={mode === 'charles'}
              onChange={(e) => setP(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-sky-600 disabled:cursor-not-allowed"
            />
          </label>

          <label className={mode === 'boyle' ? 'opacity-50' : ''}>
            <div className="mb-1 flex justify-between text-xs font-semibold text-slate-800 dark:text-slate-100">
              <span>তাপমাত্রা T {mode === 'boyle' ? '(স্থির)' : ''}</span>
              <span className="font-mono">{T} K ({Math.round(tempC)} °C)</span>
            </div>
            <input
              type="range"
              min={200}
              max={600}
              step={5}
              value={T}
              disabled={mode === 'boyle'}
              onChange={(e) => setT(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-orange-500 disabled:cursor-not-allowed"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="inline-flex min-h-[46px] flex-1 basis-[115px] items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-4 text-xs font-bold text-white shadow-xs hover:bg-sky-700 dark:bg-sky-500 dark:text-slate-950"
          >
            {isPlaying ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
            <span>{isPlaying ? 'বিরতি' : 'চালান'}</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex min-h-[46px] flex-1 basis-[105px] items-center justify-center gap-1.5 rounded-xl border border-white/60 bg-white/75 px-4 text-xs font-bold text-slate-800 backdrop-blur-md hover:bg-white/95 dark:border-white/15 dark:bg-slate-800/75 dark:text-slate-100"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>রিসেট</span>
          </button>
        </div>
      </div>

      {/* Secondary Live SVG Graph placed neatly below controls */}
      <div className="overflow-x-auto rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <p className="mb-2 text-xs font-bold text-slate-900 dark:text-white">
          {mode === 'charles'
            ? 'চার্লসের রেখাচিত্র: আয়তন (V) বনাম তাপমাত্রা (°C) — পরম শূন্য (−২৭৩.১৫°C)'
            : `সমোষ্ণ বক্ররেখা (P বনাম V Isotherm, T = ${toBengaliNumber(T)} K)`}
        </p>
        <svg viewBox="0 0 540 200" className="w-full min-w-[300px]" role="img" aria-label="গ্যাস সূত্রের লাইভ লেখচিত্র">
          {[0, 0.25, 0.5, 0.75, 1].map((f) => {
            const y = 160 - f * 138;
            return (
              <line key={f} x1={48} y1={y} x2={516} y2={y} stroke="#94a3b8" strokeOpacity="0.22" strokeDasharray="3 3" />
            );
          })}
          <line x1={48} y1={22} x2={48} y2={160} stroke="#64748b" strokeWidth="1.4" />
          <line x1={48} y1={160} x2={516} y2={160} stroke="#64748b" strokeWidth="1.4" />
          {mode === 'charles' ? (
            (() => {
              const toX = (tc) => 48 + ((tc + 280) / 620) * 468;
              const toY = (vv) => 160 - (Math.min(40, vv) / 40) * 138;
              return (
                <>
                  <line x1={toX(-273.15)} y1={toY(0)} x2={toX(-73.15)} y2={toY((N_MOLES * R_ATM * 200) / P)} stroke="#94a3b8" strokeWidth="2" strokeDasharray="4 4" />
                  <line x1={toX(-73.15)} y1={toY((N_MOLES * R_ATM * 200) / P)} x2={toX(326.85)} y2={toY((N_MOLES * R_ATM * 600) / P)} stroke="#f97316" strokeWidth="2.8" />
                  <circle cx={toX(-273.15)} cy={toY(0)} r="4.5" fill="#38bdf8" />
                  <text x={toX(-273.15) + 6} y={toY(0) - 8} fontSize="10" fontWeight="700" fill="#0284c7">−273.15°C</text>
                  <circle cx={toX(tempC)} cy={toY(V)} r="6" fill="#ef4444" stroke="#ffffff" strokeWidth="2" />
                  <text x={282} y={188} textAnchor="middle" fontSize="11" fill="#64748b">তাপমাত্রা T (°C)</text>
                  <text x={40} y={28} textAnchor="end" fontSize="10" fill="#64748b">40 L</text>
                  <text x={40} y={162} textAnchor="end" fontSize="10" fill="#64748b">0</text>
                </>
              );
            })()
          ) : (
            (() => {
              const toX = (vv) => 48 + ((vv - 4) / 48) * 468;
              const toY = (pp) => 160 - (pp / 5.4) * 138;
              const pts = [];
              for (let pv = 0.85; pv <= 5.2; pv += 0.1) {
                const vv = (N_MOLES * R_ATM * T) / pv;
                if (vv >= 4 && vv <= 52) pts.push(`${toX(vv).toFixed(1)},${toY(pv).toFixed(1)}`);
              }
              return (
                <>
                  <polyline fill="none" stroke="#0284c7" strokeWidth="2.6" points={pts.join(' ')} />
                  <circle cx={toX(Math.min(52, Math.max(4, V)))} cy={toY(P)} r="6" fill="#ef4444" stroke="#ffffff" strokeWidth="2" />
                  <text x={282} y={188} textAnchor="middle" fontSize="11" fill="#64748b">আয়তন V (L)</text>
                  <text x={40} y={28} textAnchor="end" fontSize="10" fill="#64748b">5 atm</text>
                  <text x={40} y={162} textAnchor="end" fontSize="10" fill="#64748b">0</text>
                </>
              );
            })()
          )}
        </svg>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Tab 2: 5-Step Derivation                                                   */
/* -------------------------------------------------------------------------- */

const STEPS = [
  {
    step: 1,
    title: 'বয়েলের সূত্র (Boyle’s Law)',
    explanation: 'স্থির তাপমাত্রায় (T) নির্দিষ্ট ভরের (n) গ্যাসের আয়তন তার ওপর প্রযুক্ত চাপের ব্যস্তানুপাতিক।',
    formulaHtml: 'V ∝ 1 / P   (যখন T ও n স্থির)',
    formulaLatex: 'V \\propto \\frac{1}{P} \\quad (T, n\\;\\text{স্থির})',
    note: 'অর্থাৎ P × V = K (ধ্রুবক) বা P₁V₁ = P₂V₂।',
  },
  {
    step: 2,
    title: 'চার্লসের সূত্র (Charles’s Law)',
    explanation: 'স্থির চাপে (P) নির্দিষ্ট ভরের গ্যাসের আয়তন তার পরম (কেলভিন) তাপমাত্রার সমানুপাতিক।',
    formulaHtml: 'V ∝ T   (যখন P ও n স্থির)',
    formulaLatex: 'V \\propto T \\quad (P, n\\;\\text{স্থির})',
    note: 'এখানে T (K) = t (°C) + 273.15।',
  },
  {
    step: 3,
    title: 'অ্যাভোগাড্রোর সূত্র (Avogadro’s Law)',
    explanation: 'স্থির তাপমাত্রা ও চাপে যেকোনো গ্যাসের আয়তন তার মোল সংখ্যার (n) সমানুপাতিক।',
    formulaHtml: 'V ∝ n   (যখন T ও P স্থির)',
    formulaLatex: 'V \\propto n \\quad (T, P\\;\\text{স্থির})',
    note: 'আদর্শ অবস্থায় (STP) ১ মোল যেকোনো গ্যাসের আয়তন ২২.৪ L।',
  },
  {
    step: 4,
    title: 'তিনটি সূত্রের সমন্বয়',
    explanation: 'বয়েল, চার্লস ও অ্যাভোগাড্রোর সূত্র একত্রে যুক্ত করলে গ্যাসের আয়তনের সমন্বিত আনুপাতিকতা পাওয়া যায়।',
    formulaHtml: 'V ∝ (nT) / P',
    formulaLatex: 'V \\propto \\frac{nT}{P}',
    note: 'আনুপাতিক চিহ্ন তুলে দিলে একটি সার্বজনীন ধ্রুবক R যুক্ত হয়।',
  },
  {
    step: 5,
    title: 'আদর্শ গ্যাস সমীকরণ (Ideal Gas Equation)',
    explanation: 'সার্বজনীন গ্যাস ধ্রুবক R বসিয়ে উভয় পাশে P গুণ করলে আদর্শ গ্যাস সমীকরণ পাওয়া যায়।',
    formulaHtml: 'PV = nRT',
    formulaLatex: 'PV = nRT',
    note: 'R = 0.0821 L·atm·mol⁻¹·K⁻¹ = 8.314 J·mol⁻¹·K⁻¹।',
  },
];

function DerivationTab() {
  const [visible, setVisible] = useState(1);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/60 bg-white/75 px-3 py-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:px-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            বয়েল, চার্লস ও অ্যাভোগাড্রো থেকে PV = nRT প্রতিপাদন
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
    id: 'pressure-volume',
    q: 'চাপ বাড়ালে গ্যাসের আয়তন কমে যায় কেন (আণবিক সংঘর্ষের ব্যাখ্যা)?',
    a: 'গ্যাসের অণুগুলোর মাঝখানে প্রচুর ফাঁকা জায়গা থাকে। বাইরে থেকে পিস্টনে চাপ দিলে অণুগুলো কাছাকাছি চলে আসে ও ফাঁকা জায়গা ছোট হয়ে যায়। একই সংখ্যক অণু কম জায়গায় থাকায় প্রতি সেকেন্ডে পাত্রের দেয়ালে ধাক্কা খাওয়ার হার বেড়ে যায়—ফলে ভেতরের চাপও বেড়ে বাইরের চাপের সমান হয়।',
  },
  {
    id: 'temp-expand',
    q: 'তাপমাত্রা বাড়ালে পাত্রের ভেতরে গ্যাস প্রসারিত হয় কেন?',
    a: 'তাপমাত্রা বাড়ালে গ্যাসের অণুগুলোর গড় গতিশক্তি (½mc² = ³⁄₂kT) বেড়ে যায়। তখন অণুগুলো আরও জোরে ছুটতে থাকে আর পিস্টনে ঘনঘন ধাক্কা দেয়। ভেতরের চাপটা আগের মতো স্থির রাখতে হলে পিস্টন ওপরের দিকে উঠে গিয়ে আয়তন বাড়িয়ে দেয়—এটাই চার্লসের সূত্রের মূল কারণ।',
  },
  {
    id: 'absolute-zero',
    q: 'পরম শূন্য তাপমাত্রা (0 K বা −273.15°C)-এর নিচে তাপমাত্রা নামতে পারে না কেন?',
    a: 'তাপমাত্রা আসলে অণুগুলোর গড় গতিশক্তিরই প্রকাশ। তাত্ত্বিকভাবে 0 K বা −273.15°C তাপমাত্রায় গ্যাসের অণুর সমস্ত তাপীয় গতিশক্তি শূন্যে নেমে আসে এবং আয়তনও শূন্যের কাছাকাছি চলে যায়। গতিশক্তি যেহেতু কখনো ঋণাত্মক হতে পারে না, তাই 0 K-এর নিচে কোনো তাপমাত্রা পাওয়া সম্ভব নয়।',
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
/* Tab 4: Virtual Practical — Boyle's Law P vs V Hyperbola                    */
/* -------------------------------------------------------------------------- */

function PracticalTab() {
  const fixedT = 300;
  const kConst = N_MOLES * R_ATM * fixedT; // 24.63 L·atm
  const [P, setP] = useState(2.0);
  const V = kConst / P;

  const [readings, setReadings] = useState([
    { uid: 'b1', P: 1.0, V: kConst / 1.0, pv: kConst, invV: 1.0 / kConst },
    { uid: 'b2', P: 2.0, V: kConst / 2.0, pv: kConst, invV: 2.0 / kConst },
    { uid: 'b3', P: 4.0, V: kConst / 4.0, pv: kConst, invV: 4.0 / kConst },
  ]);

  const addReading = () => {
    setReadings((prev) => [
      ...prev,
      { uid: `${Date.now()}-${Math.random()}`, P, V, pv: P * V, invV: 1 / V },
    ]);
  };

  const fillSeries = () => {
    const pList = [1.0, 1.5, 2.0, 3.0, 4.0, 5.0];
    setReadings(
      pList.map((pv) => ({
        uid: `p-${pv}`,
        P: pv,
        V: kConst / pv,
        pv: kConst,
        invV: pv / kConst,
      }))
    );
  };

  const sorted = useMemo(() => [...readings].sort((a, b) => a.V - b.V), [readings]);

  const svgW = 540;
  const svgH = 230;
  const padL = 50;
  const padR = 24;
  const padT = 22;
  const padB = 40;
  const toX = (v) => padL + ((v - 3) / 24) * (svgW - padL - padR);
  const toY = (p) => svgH - padB - (p / 5.5) * (svgH - padT - padB);

  const curvePath = Array.from({ length: 45 }, (_, i) => {
    const pv = 0.95 + (i / 44) * 4.2;
    return `${toX(kConst / pv)},${toY(pv)}`;
  }).join(' ');

  return (
    <div className="space-y-4">
      <div className="space-y-4 rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <div>
          <PracticalStepHeader
            step={1}
            title="পরীক্ষার মান ঠিক করুন"
            hint="বয়েলের সূত্র যাচাই (স্থির T = ৩০০ K, n = ১ mol)"
          />
          <label className="block">
            <div className="mb-1 flex flex-wrap justify-between gap-1 text-xs font-semibold text-slate-800 dark:text-slate-100">
              <span>চাপ (P) পরিবর্তন করুন</span>
              <span className="font-mono">
                P = {P.toFixed(1)} atm → V = {V.toFixed(2)} L (P×V = {kConst.toFixed(2)})
              </span>
            </div>
            <input
              type="range"
              min={1.0}
              max={5.0}
              step={0.1}
              value={P}
              onChange={(e) => setP(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-sky-600"
            />
          </label>
        </div>

        <div className="border-t border-white/50 pt-3 dark:border-white/10">
          <PracticalStepHeader step={2} title="রিডিং সংগ্রহ করুন" />
          <div className="flex flex-wrap gap-1.5">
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
              onClick={fillSeries}
              className="min-h-[42px] rounded-xl border border-white/60 bg-white/75 px-3.5 text-xs font-semibold text-slate-800 hover:bg-white/95 dark:border-white/15 dark:bg-slate-800/75 dark:text-slate-100"
            >
              আদর্শ বক্ররেখা তৈরি করুন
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

      {/* Step 3: P vs V hyperbola SVG */}
      <div className="overflow-x-auto rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <PracticalStepHeader step={3} title="পর্যবেক্ষণ সারণি ও গ্রাফ" />
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full min-w-[300px]">
          {[1, 2, 3, 4, 5].map((pTick) => (
            <g key={pTick}>
              <line x1={padL} y1={toY(pTick)} x2={svgW - padR} y2={toY(pTick)} stroke="#94a3b8" strokeOpacity="0.22" strokeDasharray="3 3" />
              <text x={padL - 8} y={toY(pTick) + 4} textAnchor="end" fontSize="10" fill="#64748b" fontFamily="IBM Plex Mono, monospace">
                {pTick}
              </text>
            </g>
          ))}
          <line x1={padL} y1={padT} x2={padL} y2={svgH - padB} stroke="#64748b" strokeWidth="1.4" />
          <line x1={padL} y1={svgH - padB} x2={svgW - padR} y2={svgH - padB} stroke="#64748b" strokeWidth="1.4" />
          <text x={(padL + svgW - padR) / 2} y={svgH - 8} textAnchor="middle" fontSize="11" fill="#475569" fontFamily="Noto Sans Bengali, sans-serif">
            আয়তন V (L) — P বনাম V আয়তাকার পরাবৃত্ত
          </text>
          <polyline fill="none" stroke="#94a3b8" strokeWidth="1.8" strokeDasharray="4 4" points={curvePath} />
          {sorted.map((r) => (
            <circle key={r.uid} cx={toX(r.V)} cy={toY(r.P)} r="5.5" fill="#0284c7" stroke="#fff" strokeWidth="2" />
          ))}
        </svg>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border border-white/60 bg-white/75 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead className="bg-white/60 text-slate-700 dark:bg-slate-950/50 dark:text-slate-300">
            <tr>
              <th className="px-2 py-2 font-semibold sm:px-3">P (atm)</th>
              <th className="px-2 py-2 font-semibold sm:px-3">V (L)</th>
              <th className="px-2 py-2 font-semibold sm:px-3">P×V</th>
              <th className="px-2 py-2 font-semibold sm:px-3">1/V</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/60 dark:divide-slate-700/60">
            {sorted.map((row) => (
              <tr key={row.uid}>
                <td className="px-2 py-2 font-mono font-semibold text-slate-900 dark:text-white sm:px-3">{row.P.toFixed(2)}</td>
                <td className="px-2 py-2 font-mono tabular-nums text-slate-700 dark:text-slate-200 sm:px-3">{row.V.toFixed(2)}</td>
                <td className="px-2 py-2 font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-300 sm:px-3">{row.pv.toFixed(2)}</td>
                <td className="px-2 py-2 font-mono tabular-nums text-slate-700 dark:text-slate-200 sm:px-3">{row.invV.toFixed(3)}</td>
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
        <div className="mb-2 flex items-center gap-2 text-orange-600 dark:text-orange-400">
          <Flame className="h-5 w-5" aria-hidden="true" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">প্রেশার কুকারে রান্না</h4>
        </div>
        <p className="text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200">
          প্রেশার কুকারের আয়তন থাকে স্থির। চুলায় তাপ দিলে ভেতরে বাষ্পের চাপ বেড়ে যায় (P ∝ T), আর তাতে পানির স্ফুটনাঙ্ক ১০০°C ছাড়িয়ে প্রায় ১২০°C-এ ওঠে। বেশি তাপে রান্নাও তাই দ্রুত হয়ে যায়!
        </p>
      </div>

      <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <div className="mb-2 flex items-center gap-2 text-sky-600 dark:text-sky-400">
          <Gauge className="h-5 w-5" aria-hidden="true" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            সাইকেলের পাম্প ও গাড়ির টায়ারের চাপ
          </h4>
        </div>
        <p className="text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200">
          পাম্পের হাতলে চাপ দিলে ভেতরের বাতাস সংকুচিত হয়ে চাপে টায়ারে ঢোকে (বয়েলের সূত্র)। আবার গরম রোদে অনেকক্ষণ গাড়ি চালালে টায়ারের ভেতরের বাতাস তেতে ওঠে ও চাপ বাড়ায়—তাই আগে থেকে বাড়তি হাওয়া ভরলে টায়ার ফেটে যাওয়ার ভয় থাকে।
        </p>
      </div>

      <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <div className="mb-2 flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
          <Wind className="h-5 w-5" aria-hidden="true" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            গরম বাতাসের বেলুন ও স্কুবা ডাইভিং
          </h4>
        </div>
        <p className="text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200">
          বার্নারে বাতাস গরম করলে চার্লসের সূত্র মেনে বেলুনের বাতাস ফুলে হালকা হয়ে যায় ও বেলুন আকাশে ওড়ে। আর স্কুবা ডাইভাররা গভীর পানিতে উচ্চ চাপে শ্বাস নিয়ে হুট করে ওপরে উঠলে ফুসফুসের বাতাস প্রসারিত (বয়েলের সূত্র) হয়ে বিপদ ঘটাতে পারে।
        </p>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Main Export                                                                */
/* -------------------------------------------------------------------------- */

export function GasLawsLab({ topic, activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;

  return (
    <div className="space-y-3">
      {topic?.title && (
        <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
          <Gauge className="h-3.5 w-3.5 text-sky-500" aria-hidden="true" />
          <span>{topic.title} — আণবিক গ্যাস সিলিন্ডার ও লাইভ লেখচিত্র</span>
        </div>
      )}
      <SimulationTab />
    </div>
  );
}
