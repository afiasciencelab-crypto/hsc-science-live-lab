import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  CloudRain,
  Droplets,
  PackageCheck,
  Plus,
  Snowflake,
  Trash2,
  Wind,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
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

// Magnus-Tetens saturation vapor pressure in mmHg (accurate 0°C..50°C)
function satVaporPressureMmHg(tempC) {
  return 4.584 * Math.exp((17.27 * tempC) / (tempC + 237.3));
}

// Stull (2011) accurate wet-bulb approximation (°C)
function computeWetBulb(tAir, rhPct) {
  const T = tAir;
  const RH = Math.max(5, Math.min(100, rhPct));
  const tw =
    T * Math.atan(0.151977 * Math.sqrt(RH + 8.313659)) +
    Math.atan(T + RH) -
    Math.atan(RH - 1.676331) +
    0.00391838 * Math.pow(RH, 1.5) * Math.atan(0.023101 * RH) -
    4.686035;
  return Math.min(T, tw);
}

function computePsychrometrics(tAir, rhPct) {
  const F = satVaporPressureMmHg(tAir);
  const f = (rhPct / 100) * F;
  const alpha = Math.log(Math.max(0.1, f) / 4.584);
  const dewPoint = (237.3 * alpha) / (17.27 - alpha);
  const tWet = computeWetBulb(tAir, rhPct);
  const depression = Math.max(0, tAir - tWet);

  let weather = {
    label: 'আরামদায়ক',
    tone: 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200',
  };
  if (rhPct >= 82) {
    weather = {
      label: 'বৃষ্টির সম্ভাবনা',
      tone: 'border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-200',
    };
  } else if (tAir >= 29 && rhPct >= 65) {
    weather = {
      label: 'ভ্যাপসা গরম',
      tone: 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200',
    };
  } else if (rhPct <= 35) {
    weather = {
      label: 'শুষ্ক আবহাওয়া',
      tone: 'border-orange-300 bg-orange-50 text-orange-800 dark:border-orange-800 dark:bg-orange-950/40 dark:text-orange-200',
    };
  }

  return { F, f, dewPoint, tWet, depression, weather };
}

// Pre-seeded droplet positions on the coolable cup exterior
const DROPLETS = Array.from({ length: 24 }, (_, i) => ({
  u: 0.08 + ((i * 0.37) % 0.84),
  v: 0.22 + ((i * 0.23) % 0.68),
  r: 1.8 + (i % 4) * 0.9,
  speed: 0.008 + (i % 5) * 0.004,
}));

function HygrometerDewCanvas({ tAir, rhPct, tCup, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const stateRef = useRef({
    tAir,
    rhPct,
    tCup,
    isDark,
    t: 0,
    condensation: 0,
  });

  stateRef.current.tAir = tAir;
  stateRef.current.rhPct = rhPct;
  stateRef.current.tCup = tCup;
  stateRef.current.isDark = isDark;

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 640;
    let height = 280;
    let rafId = 0;

    const resize = () => {
      const rect = wrapper.getBoundingClientRect();
      width = Math.max(300, Math.floor(rect.width));
      height = width < 480 ? 255 : 295;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrapper);

    const drawThermometer = (cx, topY, tubeH, tempC, color, label, wetWick, dark) => {
      const bulbR = 9;
      const bulbY = topY + tubeH;
      const tubeW = 8;

      // Glass body
      ctx.fillStyle = dark ? '#0f172a' : '#f8fafc';
      ctx.strokeStyle = dark ? '#64748b' : '#475569';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(cx - tubeW / 2, topY, tubeW, tubeH, 4);
      ctx.fill();
      ctx.stroke();

      // Temperature mapping (-5°C .. 45°C)
      const frac = Math.max(0.05, Math.min(1, (tempC + 5) / 50));
      const fillH = frac * (tubeH - 8);
      ctx.fillStyle = color;
      ctx.fillRect(cx - 2.3, bulbY - fillH, 4.6, fillH);

      // Tick marks
      ctx.strokeStyle = dark ? '#475569' : '#94a3b8';
      ctx.lineWidth = 0.9;
      for (let i = 1; i <= 5; i++) {
        const ty = topY + (i / 6) * (tubeH - 6);
        ctx.beginPath();
        ctx.moveTo(cx + tubeW / 2, ty);
        ctx.lineTo(cx + tubeW / 2 + 4, ty);
        ctx.stroke();
      }

      // Bulb
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(cx, bulbY + 3, bulbR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = dark ? '#cbd5e1' : '#334155';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Wet muslin cloth wick dipping into reservoir
      if (wetWick) {
        ctx.fillStyle = 'rgba(56,189,248,0.45)';
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(cx, bulbY + 3, bulbR + 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Wick ribbon down to cistern
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(cx - 3, bulbY + 11, 6, 20);
      }

      // Reading & label
      ctx.fillStyle = dark ? '#f8fafc' : '#0f172a';
      ctx.font = '700 9.5px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${tempC.toFixed(1)}°`, cx, topY - 6);

      ctx.fillStyle = dark ? '#94a3b8' : '#475569';
      ctx.font = '600 9px "Hind Siliguri", sans-serif';
      ctx.fillText(label, cx, bulbY + (wetWick ? 42 : 26));
    };

    const draw = () => {
      const st = stateRef.current;
      st.t += 0.03;
      const dark = st.isDark;
      const psy = computePsychrometrics(st.tAir, st.rhPct);
      const isDewing = st.tCup <= psy.dewPoint;
      const targetCond = isDewing
        ? Math.min(1, 0.35 + (psy.dewPoint - st.tCup) / 8)
        : 0;
      st.condensation += (targetCond - st.condensation) * 0.08;

      // Background
      const bg = ctx.createLinearGradient(0, 0, 0, height);
      bg.addColorStop(0, dark ? '#0f172a' : '#f0f9ff');
      bg.addColorStop(1, dark ? '#020617' : '#e2e8f0');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      const isCompact = width < 480;
      const midX = width * 0.5;

      // Divider
      ctx.strokeStyle = dark ? 'rgba(148,163,184,0.16)' : 'rgba(100,116,139,0.2)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(midX, 20);
      ctx.lineTo(midX, height - 16);
      ctx.stroke();
      ctx.setLineDash([]);

      // ---- LEFT HALF: Wet-and-Dry Bulb Hygrometer ----
      const boardW = Math.min(156, midX - 24);
      const boardX = midX * 0.5 - boardW * 0.5;
      const boardY = 30;
      const boardH = height - 48;

      ctx.fillStyle = dark ? '#1e293b' : '#fef3c7';
      ctx.strokeStyle = dark ? '#475569' : '#d97706';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(boardX, boardY, boardW, boardH, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = dark ? '#e2e8f0' : '#78350f';
      ctx.font = `700 ${isCompact ? 9.5 : 11}px "Hind Siliguri", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('হাইগ্রোমিটার (শুষ্ক-সিক্ত)', boardX + boardW / 2, boardY - 8);

      const dryX = boardX + boardW * 0.3;
      const wetX = boardX + boardW * 0.7;
      const tubeTop = boardY + 26;
      const tubeH = boardH - 86;

      drawThermometer(dryX, tubeTop, tubeH, st.tAir, '#ef4444', 'শুষ্ক বাল্ব', false, dark);
      drawThermometer(wetX, tubeTop, tubeH, psy.tWet, '#0284c7', 'সিক্ত বাল্ব', true, dark);

      // Tiny water reservoir cistern under wet bulb
      const cistY = tubeTop + tubeH + 22;
      ctx.fillStyle = 'rgba(56,189,248,0.55)';
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(wetX - 18, cistY, 36, 13, 4);
      ctx.fill();
      ctx.stroke();

      // Evaporation wisps rising from wet bulb when air is dry
      if (psy.depression > 1.2) {
        const wispAlpha = Math.min(0.65, psy.depression / 14);
        ctx.strokeStyle = dark
          ? `rgba(125,211,252,${wispAlpha})`
          : `rgba(2,132,199,${wispAlpha})`;
        ctx.lineWidth = 1.3;
        for (let w = 0; w < 3; w++) {
          const drift = ((st.t * 14 + w * 10) % 24);
          const wx = wetX + (w - 1) * 9 + Math.sin(st.t * 3 + w) * 2.5;
          const wy = tubeTop + tubeH + 4 - drift;
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.lineTo(wx + 2, wy - 6);
          ctx.stroke();
        }
      }

      // ---- RIGHT HALF: Coolable Cup + Condensation Droplets ----
      const rightCx = midX + midX * 0.5;
      ctx.fillStyle = dark ? '#e2e8f0' : '#0f172a';
      ctx.font = `700 ${isCompact ? 9.5 : 11}px "Hind Siliguri", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('শিশিরাঙ্ক পরীক্ষা পাত্র', rightCx, boardY - 8);

      const cupW = isCompact ? 86 : 108;
      const cupH = isCompact ? 118 : 138;
      const cupX = rightCx - cupW / 2;
      const cupY = height * 0.5 - cupH * 0.48;

      // Subtle cool mist halo if dewing strongly
      if (st.condensation > 0.1) {
        const halo = ctx.createRadialGradient(
          rightCx,
          cupY + cupH * 0.5,
          cupW * 0.3,
          rightCx,
          cupY + cupH * 0.5,
          cupW * 0.92
        );
        halo.addColorStop(0, `rgba(56,189,248,${0.26 * st.condensation})`);
        halo.addColorStop(1, 'rgba(56,189,248,0)');
        ctx.fillStyle = halo;
        ctx.fillRect(midX + 6, 20, midX - 12, height - 30);
      }

      // Shiny metallic/glass cup body
      const cupGrad = ctx.createLinearGradient(cupX, 0, cupX + cupW, 0);
      if (isDewing) {
        cupGrad.addColorStop(0, '#0284c7');
        cupGrad.addColorStop(0.32, '#bae6fd');
        cupGrad.addColorStop(0.68, '#7dd3fc');
        cupGrad.addColorStop(1, '#0369a1');
      } else if (dark) {
        cupGrad.addColorStop(0, '#475569');
        cupGrad.addColorStop(0.35, '#94a3b8');
        cupGrad.addColorStop(0.7, '#64748b');
        cupGrad.addColorStop(1, '#334155');
      } else {
        cupGrad.addColorStop(0, '#94a3b8');
        cupGrad.addColorStop(0.35, '#f8fafc');
        cupGrad.addColorStop(0.7, '#e2e8f0');
        cupGrad.addColorStop(1, '#64748b');
      }
      ctx.fillStyle = cupGrad;
      ctx.strokeStyle = isDewing ? '#0284c7' : dark ? '#94a3b8' : '#475569';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(cupX, cupY, cupW, cupH, 10);
      ctx.fill();
      ctx.stroke();

      // Cup top ellipse rim
      ctx.fillStyle = isDewing ? '#e0f2fe' : dark ? '#334155' : '#cbd5e1';
      ctx.beginPath();
      ctx.ellipse(rightCx, cupY + 4, cupW / 2 - 2, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Cup liquid temperature label
      ctx.fillStyle = dark && !isDewing ? '#f8fafc' : '#0c4a6e';
      ctx.font = '700 13px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${st.tCup.toFixed(1)}°C`, rightCx, cupY + cupH * 0.54);

      ctx.font = '600 9px "Hind Siliguri", sans-serif';
      ctx.fillText(
        `শিশিরাঙ্ক θd = ${psy.dewPoint.toFixed(1)}°C`,
        rightCx,
        cupY + cupH * 0.69
      );

      // Animated water droplets / condensation beads (শিশির!)
      if (st.condensation > 0.04) {
        const count = Math.ceil(DROPLETS.length * st.condensation);
        for (let i = 0; i < count; i++) {
          const d = DROPLETS[i];
          const dripOffset = st.condensation > 0.65 ? ((st.t * d.speed * 40) % 14) : 0;
          const dx = cupX + d.u * cupW;
          const dy = cupY + d.v * cupH + dripOffset;
          if (dy > cupY + cupH - 6) continue;
          const rr = d.r * (0.55 + 0.55 * st.condensation);
          ctx.fillStyle = 'rgba(224,242,254,0.92)';
          ctx.strokeStyle = '#0284c7';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.arc(dx, dy, rr, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(dx - rr * 0.3, dy - rr * 0.3, rr * 0.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Status pill under cup
      const statusText = isDewing
        ? 'শিশির জমছে! (T_cup ≤ θd)'
        : 'এখনো শিশির জমেনি';
      ctx.fillStyle = isDewing ? '#0284c7' : dark ? '#475569' : '#64748b';
      ctx.beginPath();
      ctx.roundRect(rightCx - 70, cupY + cupH + 14, 140, 22, 8);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 9.5px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(statusText, rightCx, cupY + cupH + 28);

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return (
    <div
      ref={wrapperRef}
      className="w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-xs dark:border-slate-700 dark:bg-slate-900"
    >
      <canvas ref={canvasRef} className="block w-full" aria-label="হাইগ্রোমিটার ও শিশিরাঙ্ক সিমুলেশন" />
    </div>
  );
}

function SimulationTab() {
  const isDark = useIsDarkMode();
  const [tAir, setTAir] = useState(30);
  const [rhPct, setRhPct] = useState(60);
  const [tCup, setTCup] = useState(26);

  const psy = useMemo(() => computePsychrometrics(tAir, rhPct), [tAir, rhPct]);

  return (
    <div className="space-y-4">
      <GuidedBanner text="বায়ুর তাপমাত্রা ও আর্দ্রতা বদলে সিক্ত বাল্বের শীতলীকরণ দেখুন, এবং “গ্লাস ঠান্ডা করুন” স্লাইডার দিয়ে শিশিরাঙ্কে (θd) পানি জমার মুহূর্ত পর্যবেক্ষণ করুন।" />

      {/* Compact Canvas */}
      <HygrometerDewCanvas tAir={tAir} rhPct={rhPct} tCup={tCup} isDark={isDark} />

      {/* Weather Status Strip */}
      <div className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold sm:text-sm ${psy.weather.tone}`}>
        <span>আবহাওয়ার অবস্থা: {psy.weather.label}</span>
        <span className="font-mono text-xs font-semibold">
          শুষ্ক-সিক্ত পার্থক্য: ΔT = {formatNum(psy.depression, 1)}°C
        </span>
      </div>

      {/* 4 Live Readout Pills directly below Canvas */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-center dark:border-slate-700 dark:bg-slate-800/80">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">সিক্ত বাল্ব (T_wet)</p>
          <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-sky-700 dark:text-sky-300">
            {formatNum(psy.tWet, 1)}°C
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-center dark:border-slate-700 dark:bg-slate-800/80">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">শিশিরাঙ্ক (θd)</p>
          <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-indigo-700 dark:text-indigo-300">
            {formatNum(psy.dewPoint, 1)}°C
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-center dark:border-slate-700 dark:bg-slate-800/80">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">আপেক্ষিক আর্দ্রতা (R)</p>
          <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
            {rhPct}%
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-center dark:border-slate-700 dark:bg-slate-800/80">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">বাষ্পচাপ (f / F)</p>
          <p className="mt-0.5 font-mono text-xs font-bold tabular-nums text-slate-900 dark:text-slate-50 sm:text-sm">
            {formatNum(psy.f, 1)}/{formatNum(psy.F, 1)}
          </p>
        </div>
      </div>

      {/* Controls immediately below readouts */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-semibold">
              <label htmlFor="hd-tair" className="text-slate-700 dark:text-slate-200">
                বায়ুর তাপমাত্রা (T_air)
              </label>
              <span className="font-mono font-bold text-rose-600 dark:text-rose-400">{tAir}°C</span>
            </div>
            <input
              id="hd-tair"
              type="range"
              min="15"
              max="42"
              step="1"
              value={tAir}
              onChange={(e) => setTAir(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-rose-500"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-semibold">
              <label htmlFor="hd-rh" className="text-slate-700 dark:text-slate-200">
                আপেক্ষিক আর্দ্রতা (R)
              </label>
              <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">{rhPct}%</span>
            </div>
            <input
              id="hd-rh"
              type="range"
              min="20"
              max="100"
              step="1"
              value={rhPct}
              onChange={(e) => setRhPct(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-emerald-600"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-semibold">
              <label htmlFor="hd-tcup" className="text-slate-700 dark:text-slate-200">
                গ্লাস ঠান্ডা করুন (T_cup)
              </label>
              <span className="font-mono font-bold text-sky-700 dark:text-sky-300">
                {formatNum(tCup, 1)}°C
              </span>
            </div>
            <input
              id="hd-tcup"
              type="range"
              min="0"
              max="40"
              step="0.5"
              value={tCup}
              onChange={(e) => setTCup(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-sky-600"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTCup(Number(Math.max(0, psy.dewPoint - 0.5).toFixed(1)))}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
          >
            <Droplets className="h-4 w-4" aria-hidden="true" />
            <span>শিশিরাঙ্কে নামান ({formatNum(psy.dewPoint, 1)}°C)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTAir(30);
              setRhPct(60);
              setTCup(28);
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <span>স্বাভাবিক আবহাওয়া</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function DerivationTab() {
  const steps = [
    {
      title: '১. আপেক্ষিক আর্দ্রতা (Relative Humidity, R)',
      desc: 'কোনো তাপমাত্রায় বায়ুতে উপস্থিত জলীয়বাষ্পের চাপ (f, যা শিশিরাঙ্কে সম্পৃক্ত বাষ্পচাপের সমান) এবং ওই তাপমাত্রায় সম্পৃক্ত বাষ্পচাপের (F) অনুপাতকে শতকরায় প্রকাশ করলে আপেক্ষিক আর্দ্রতা পাওয়া যায়।',
      latex: 'R = \\frac{f}{F} \\times 100\\%',
      html: 'R = (f / F) × 100%',
    },
    {
      title: '২. গ্লেইসারের সূত্র (Glaisher’s Formula)',
      desc: 'শুষ্ক বাল্ব তাপমাত্রা θ₁ ও সিক্ত বাল্ব তাপমাত্রা θ₂ জানা থাকলে গ্লেইসার উৎপাদক (G) ব্যবহার করে শিশিরাঙ্ক θ নির্ণয় করা যায়।',
      latex: '\\theta = \\theta_1 - G(\\theta_1 - \\theta_2)',
      html: 'θ = θ₁ − G(θ₁ − θ₂)',
    },
    {
      title: '৩. সম্পৃক্ত বাষ্পচাপ ও তাপমাত্রা (ম্যাগনাস সূত্র)',
      desc: 'তাপমাত্রা বৃদ্ধির সাথে সাথে বায়ুর জলীয়বাষ্প ধারণক্ষমতা (সম্পৃক্ত বাষ্পচাপ F) সূচকীয়ভাবে বৃদ্ধি পায়:',
      latex: 'F(T) = 4.584 \\times \\exp\\!\\left(\\frac{17.27\\,T}{T + 237.3}\\right)\\text{ mmHg}',
      html: 'F(T) = 4.584 exp(17.27T / (T+237.3))',
    },
    {
      title: '৪. গ্যাস অণুর মূল গড় বর্গবেগ (RMS Speed)',
      desc: 'আদর্শ গ্যাসের গতিতত্ত্ব অনুসারে T পরম তাপমাত্রায় M মোলার ভরের গ্যাস অণুর RMS বেগ:',
      latex: 'c_{\\text{rms}} = \\sqrt{\\frac{3RT}{M}} = \\sqrt{\\frac{3PV}{m}} = \\sqrt{\\frac{3P}{\\rho}}',
      html: 'c_rms = √(3RT / M)',
    },
    {
      title: '৫. গ্যাসের গড় গতিশক্তি ও তাপমাত্রার সম্পর্ক',
      desc: 'এক মোল আদর্শ গ্যাসের গড় রৈখিক গতিশক্তি কেবল এর পরম তাপমাত্রার (T) সমানুপাতিক:',
      latex: 'E_k = \\frac{1}{2}Mc_{\\text{rms}}^2 = \\frac{3}{2}RT \\implies c_{\\text{rms}} \\propto \\sqrt{T}',
      html: 'E_k = (3/2)RT',
    },
  ];

  return (
    <div className="space-y-4">
      {steps.map((step) => (
        <div
          key={step.title}
          className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5"
        >
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-50 sm:text-base">
            {step.title}
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-sm">
            {step.desc}
          </p>
          <div className="mt-3">
            <FormulaRenderer latex={step.latex} formulaHtml={step.html} />
          </div>
        </div>
      ))}
    </div>
  );
}

function WhyHowTab() {
  const [openIdx, setOpenIdx] = useState(0);
  const items = [
    {
      q: 'শীতের সকালে ঘাস বা পাতায় শিশির জমে কেন?',
      a: 'শীতের রাতে ভূপৃষ্ঠ দ্রুত তাপ বিকিরণ করে ঠান্ডা হয়ে যায়। ফলে ঘাসের সংলগ্ন বায়ুর তাপমাত্রা কমে শিশিরাঙ্কের (θd) নিচে নেমে যায়। তখন বায়ু অতিরিক্ত জলীয়বাষ্প ধরে রাখতে না পেরে ঘনীভূত হয়ে ক্ষুদ্র পানির ফোঁটা বা শিশির হিসেবে ঘাসের ওপর জমে থাকে।',
    },
    {
      q: 'বর্ষাকালে ভ্যাপসা গরম লাগে ও ভেজা কাপড় দেরিতে শুকায় কেন?',
      a: 'বর্ষাকালে বাতাসে আপেক্ষিক আর্দ্রতা (R) অনেক বেশি (৮০–৯৫%) থাকে। ফলে বাতাস প্রায় সম্পৃক্ত অবস্থায় থাকে বলে শরীরের ঘাম বা ভেজা কাপড়ের পানি সহজে বাষ্পীভূত হতে পারে না। ঘাম না শুকানোয় শরীর ঠান্ডা হয় না এবং আমাদের ভ্যাপসা বা অস্বস্তিকর গরম লাগে।',
    },
    {
      q: 'শুষ্ক ও সিক্ত বাল্বের পাঠের পার্থক্য বেশি হলে আবহাওয়া শুষ্ক বোঝায় কেন?',
      a: 'বাতাস যত শুষ্ক (আপেক্ষিক আর্দ্রতা কম) হয়, সিক্ত বাল্বের ভেজা মসলিন কাপড় থেকে পানি তত দ্রুত বাষ্পীভূত হয়। বাষ্পায়নের জন্য প্রয়োজনীয় সুপ্ততাপ বাল্ব থেকে নেওয়ায় সিক্ত বাল্বের তাপমাত্রা অনেক কমে যায়। তাই ΔT = θ₁ − θ₂ যত বেশি, বাতাস তত শুষ্ক; আর ΔT = 0 হলে বাতাস সম্পূর্ণ সম্পৃক্ত (R = 100%)।',
    },
  ];

  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div
            key={item.q}
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
          >
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? -1 : idx)}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-bold text-slate-900 hover:bg-slate-50 cursor-pointer dark:text-slate-100 dark:hover:bg-slate-800/60 sm:px-5"
            >
              <span>{item.q}</span>
              {isOpen ? (
                <ChevronDown className="h-4 w-4 shrink-0 text-sky-600" />
              ) : (
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              )}
            </button>
            {isOpen && (
              <div className="border-t border-slate-100 px-4 py-3.5 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-300 sm:px-5 sm:text-sm">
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
  const [tAir, setTAir] = useState(28);
  const [rhPct, setRhPct] = useState(60);
  const [rows, setRows] = useState([]);

  const psy = useMemo(() => computePsychrometrics(tAir, rhPct), [tAir, rhPct]);

  const handleRecord = () => {
    setRows((prev) =>
      [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          tAir,
          tWet: psy.tWet,
          dewPoint: psy.dewPoint,
          rhPct,
          F: psy.F,
          f: psy.f,
        },
      ].sort((a, b) => a.tAir - b.tAir)
    );
  };

  // Saturation vapor pressure curve F(T) from 0°C to 45°C
  const svgW = 400;
  const svgH = 235;
  const padL = 48;
  const padR = 20;
  const padT = 18;
  const padB = 40;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const maxT = 45;
  const maxF = 75;

  const mapX = (t) => padL + (t / maxT) * plotW;
  const mapY = (p) => padT + plotH - (Math.min(maxF, p) / maxF) * plotH;

  const curvePts = [];
  for (let tt = 0; tt <= 45; tt += 1) {
    curvePts.push(`${mapX(tt).toFixed(1)},${mapY(satVaporPressureMmHg(tt)).toFixed(1)}`);
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <PracticalStepHeader
          step={1}
          title="পরীক্ষার মান ঠিক করুন"
          hint="ভিন্ন ভিন্ন বায়ুর তাপমাত্রা (T_air) ও আর্দ্রতা (R%) সেট করুন।"
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <div className="mb-1 flex justify-between text-xs font-semibold">
              <label htmlFor="prac-hd-t" className="text-slate-700 dark:text-slate-200">তাপমাত্রা (T_air)</label>
              <span className="font-mono font-bold text-rose-600">{tAir}°C</span>
            </div>
            <input
              id="prac-hd-t"
              type="range"
              min="10"
              max="42"
              step="1"
              value={tAir}
              onChange={(e) => setTAir(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-rose-500"
            />
          </div>
          <div>
            <div className="mb-1 flex justify-between text-xs font-semibold">
              <label htmlFor="prac-hd-r" className="text-slate-700 dark:text-slate-200">আর্দ্রতা (R%)</label>
              <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">{rhPct}%</span>
            </div>
            <input
              id="prac-hd-r"
              type="range"
              min="20"
              max="100"
              step="5"
              value={rhPct}
              onChange={(e) => setRhPct(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-emerald-600"
            />
          </div>
        </div>

        <div className="mt-4 border-t border-slate-200/80 pt-3.5 dark:border-slate-800">
          <PracticalStepHeader
            step={2}
            title="রিডিং সংগ্রহ করুন"
            hint="সিক্ত বাল্ব, শিশিরাঙ্ক ও বাষ্পচাপের মান পর্যবেক্ষণ সারণিতে যোগ করুন।"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/60">
            <div className="flex flex-wrap gap-3 font-mono tabular-nums text-slate-700 dark:text-slate-200">
              <span>T_wet = {formatNum(psy.tWet, 1)}°C</span>
              <span>θd = {formatNum(psy.dewPoint, 1)}°C</span>
              <span>F = {formatNum(psy.F, 1)} mmHg</span>
            </div>
            <button
              type="button"
              onClick={handleRecord}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-sky-600 px-4 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>রিডিং নিন</span>
            </button>
          </div>
        </div>
      </div>

      {/* Step 3 */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <PracticalStepHeader
          step={3}
          title="পর্যবেক্ষণ সারণি ও গ্রাফ"
          hint="তাপমাত্রা বনাম সম্পৃক্ত জলীয়বাষ্প চাপ (F) সূচকীয় বক্ররেখা যাচাই করুন।"
        />
        <div className="mb-3 flex items-center justify-between">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">পর্যবেক্ষণ ছক</h4>
          {rows.length > 0 && (
            <button
              type="button"
              onClick={() => setRows([])}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-xs font-medium text-rose-700 cursor-pointer dark:border-rose-800/60 dark:bg-rose-950/35 dark:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>পরিষ্কার</span>
            </button>
          )}
        </div>

        {rows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-400">
            ভিন্ন তাপমাত্রায় (যেমন 15, 22, 30, 38°C) <strong>“রিডিং নিন”</strong> ক্লিক করে F বনাম T বক্ররেখায় বিন্দু যোগ করুন।
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[460px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  <th className="py-2 pr-2 font-semibold">ক্রম</th>
                  <th className="py-2 px-2 font-semibold">T_air (°C)</th>
                  <th className="py-2 px-2 font-semibold">T_wet (°C)</th>
                  <th className="py-2 px-2 font-semibold">θd (°C)</th>
                  <th className="py-2 px-2 font-semibold">R (%)</th>
                  <th className="py-2 px-2 font-semibold">F (mmHg)</th>
                  <th className="py-2 pl-2 text-right font-semibold">মুছুন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums dark:divide-slate-800">
                {rows.map((r, i) => (
                  <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                    <td className="py-2 pr-2">{toBengaliNumber(i + 1)}</td>
                    <td className="py-2 px-2 font-semibold text-rose-600 dark:text-rose-400">{r.tAir}</td>
                    <td className="py-2 px-2">{formatNum(r.tWet, 1)}</td>
                    <td className="py-2 px-2">{formatNum(r.dewPoint, 1)}</td>
                    <td className="py-2 px-2 font-semibold text-emerald-700 dark:text-emerald-300">{r.rhPct}%</td>
                    <td className="py-2 px-2 font-semibold text-sky-700 dark:text-sky-300">{formatNum(r.F, 1)}</td>
                    <td className="py-2 pl-2 text-right">
                      <button
                        type="button"
                        onClick={() => setRows((prev) => prev.filter((it) => it.id !== r.id))}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        aria-label="মুছুন"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Saturation Vapor Pressure SVG Curve */}
        <div className="mt-4 overflow-x-auto">
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="mx-auto block w-full min-w-[320px] max-w-[480px]">
            {[0, 10, 20, 30, 40].map((tv) => (
              <g key={tv}>
                <line x1={mapX(tv)} y1={padT} x2={mapX(tv)} y2={padT + plotH} stroke={isDark ? '#334155' : '#e2e8f0'} />
                <text x={mapX(tv)} y={padT + plotH + 14} textAnchor="middle" fontSize="9" fill={isDark ? '#94a3b8' : '#64748b'}>
                  {tv}°
                </text>
              </g>
            ))}
            {[0, 20, 40, 60].map((pv) => (
              <g key={pv}>
                <line x1={padL} y1={mapY(pv)} x2={padL + plotW} y2={mapY(pv)} stroke={isDark ? '#334155' : '#e2e8f0'} />
                <text x={padL - 7} y={mapY(pv) + 3} textAnchor="end" fontSize="9" fill={isDark ? '#94a3b8' : '#64748b'}>
                  {pv}
                </text>
              </g>
            ))}
            <line x1={padL} y1={padT + plotH} x2={padL + plotW} y2={padT + plotH} stroke={isDark ? '#94a3b8' : '#334155'} strokeWidth="1.5" />
            <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke={isDark ? '#94a3b8' : '#334155'} strokeWidth="1.5" />

            {/* Exponential saturation vapor pressure curve */}
            <polyline fill="none" stroke="#0284c7" strokeWidth="2.4" points={curvePts.join(' ')} />
            {rows.map((r) => (
              <circle
                key={r.id}
                cx={mapX(r.tAir)}
                cy={mapY(r.F)}
                r="4.5"
                fill="#f97316"
                stroke={isDark ? '#0f172a' : '#fff'}
                strokeWidth="1.5"
              />
            ))}
            <text x={padL + plotW / 2} y={svgH - 8} textAnchor="middle" fontSize="10.5" fontWeight="600" fill={isDark ? '#e2e8f0' : '#1e293b'}>
              বায়ুর তাপমাত্রা T (°C)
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
              সম্পৃক্ত চাপ F (mmHg)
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
      icon: CloudRain,
      title: 'আবহাওয়া পূর্বাভাস ও বৃষ্টি',
      tag: 'আবহাওয়া বিজ্ঞান',
      accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'বায়ুর আপেক্ষিক আর্দ্রতা ৮৫% এর বেশি হলে এবং শিশিরাঙ্ক বায়ুর তাপমাত্রার কাছাকাছি চলে এলে ঘনীভবনের ফলে কুয়াশা বা বৃষ্টির সম্ভাবনা তৈরি হয়। আবহাওয়া অফিস প্রতিদিন হাইগ্রোমিটার দিয়ে এই মান পর্যবেক্ষণ করে।',
    },
    {
      icon: Snowflake,
      title: 'এয়ার কন্ডিশনার ও ডিহিউমিডিফায়ার',
      tag: 'আরামদায়ক পরিবেশ',
      accent: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300',
      desc: 'এসি শুধু ঘরের তাপমাত্রা কমায় না—ভেতরের ঠান্ডা কয়েলের তাপমাত্রা শিশিরাঙ্কের নিচে রেখে বাতাসের অতিরিক্ত জলীয়বাষ্পকে পানি হিসেবে বের করে দেয়। ফলে আর্দ্রতা ৫০–৫৫%-এ নেমে এসে ঘর আরামদায়ক হয়।',
    },
    {
      icon: PackageCheck,
      title: 'খাদ্য, বীজ ও ওষুধ সংরক্ষণ',
      tag: 'শিল্প ও কৃষি প্রযুক্তি',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'আর্দ্রতা বেশি থাকলে খাদ্যশস্য, ওষুধ ও ইলেকট্রনিক চিপে ছত্রাক জমে বা মরিচা পড়ে। তাই গুদামঘর ও ফার্মাসিউটিক্যাল ল্যাবে সেন্সর দিয়ে আপেক্ষিক আর্দ্রতা নিয়ন্ত্রণ করে পণ্য দীর্ঘদিন ভালো রাখা হয়।',
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {apps.map((app) => {
        const Icon = app.icon;
        return (
          <div
            key={app.title}
            className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${app.accent}`}>
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {app.tag}
            </p>
            <h3 className="font-display mt-0.5 text-base font-bold text-slate-900 dark:text-slate-50">
              {app.title}
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-sm">
              {app.desc}
            </p>
          </div>
        );
      })}
    </div>
  );
}

export function HumidityDewPointLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
