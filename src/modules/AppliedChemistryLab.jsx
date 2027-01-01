import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Droplets,
  FlaskConical,
  Milk,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Utensils,
  Wind,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { StickyCanvasShell } from '../components/StickyCanvasShell';
import { toBengaliNumber } from '../data/subjects';

function formatNum(value, decimals = 2) {
  if (!Number.isFinite(value)) return '0';
  return value.toFixed(decimals);
}

// Asymmetric bell-shaped enzyme activity (%) peaking around 32°C, collapsing sharply above 45°C
function enzymeActivity(tempC) {
  if (tempC <= 10 || tempC >= 60) return 0;
  if (tempC <= 32) {
    const z = (tempC - 32) / 11;
    return Math.max(4, Math.min(100, Math.round(100 * Math.exp(-z * z))));
  }
  // Steep thermal denaturation past optimal 32°C
  const z = (tempC - 32) / 8.2;
  const denaturePenalty = tempC > 45 ? Math.max(0.05, 1 - (tempC - 45) * 0.085) : 1;
  return Math.max(2, Math.min(100, Math.round(100 * Math.exp(-z * z) * denaturePenalty)));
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

function BioreactorCanvas({ tempC, sugarPct, oxygenOn, isPlaying, resetKey, isDark, onTelemetry }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const simRef = useRef({
    ethanolPct: 0,
    vinegarPct: 0,
    ph: 7.0,
    elapsed: 0,
    lastTime: 0,
    lastReport: 0,
    co2Bubbles: Array.from({ length: 24 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 2 + Math.random() * 3.5,
      sp: 0.25 + Math.random() * 0.45,
    })),
    o2Bubbles: Array.from({ length: 14 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 1.5 + Math.random() * 2.2,
      sp: 0.4 + Math.random() * 0.5,
    })),
  });

  const tempRef = useRef(tempC);
  tempRef.current = tempC;
  const sugarRef = useRef(sugarPct);
  sugarRef.current = sugarPct;
  const o2Ref = useRef(oxygenOn);
  o2Ref.current = oxygenOn;
  const playRef = useRef(isPlaying);
  playRef.current = isPlaying;
  const onTelemetryRef = useRef(onTelemetry);
  onTelemetryRef.current = onTelemetry;

  useEffect(() => {
    simRef.current.ethanolPct = 0;
    simRef.current.vinegarPct = 0;
    simRef.current.ph = 7.0;
    simRef.current.elapsed = 0;
    if (onTelemetryRef.current) {
      onTelemetryRef.current({ ethanolPct: 0, vinegarPct: 0, ph: 7.0 });
    }
  }, [resetKey]);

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

      const s = simRef.current;
      const dt = s.lastTime ? Math.min(0.05, Math.max(0.004, (now - s.lastTime) / 1000)) : 0.016;
      s.lastTime = now;

      const T = tempRef.current;
      const activity = enzymeActivity(T) / 100;
      const maxYield = Math.min(10, sugarRef.current * 0.58);

      if (playRef.current && activity > 0.02) {
        s.elapsed += dt;
        // Stage 1: Sugar -> Ethanol + CO2
        const ethanolRate = activity * (sugarRef.current / 12) * 0.65;
        if (s.ethanolPct + s.vinegarPct < maxYield * 1.15) {
          s.ethanolPct = Math.min(maxYield * 1.1, s.ethanolPct + ethanolRate * dt);
        }
        // Stage 2: Ethanol + O2 -> Acetic Acid (Vinegar)
        if (o2Ref.current && s.ethanolPct > 0.08 && s.vinegarPct < maxYield) {
          const oxRate = Math.min(s.ethanolPct, activity * 0.55 * dt);
          s.ethanolPct = Math.max(0, s.ethanolPct - oxRate * 0.45);
          s.vinegarPct = Math.min(maxYield, s.vinegarPct + oxRate * 0.92);
        }
        // pH drops from 7.0 toward 2.8 as vinegar % builds up
        s.ph = Math.max(2.7, 7.0 - (s.vinegarPct / 10) * 4.25);
      }

      if (now - s.lastReport > 100 && onTelemetryRef.current) {
        s.lastReport = now;
        onTelemetryRef.current({
          ethanolPct: s.ethanolPct,
          vinegarPct: s.vinegarPct,
          ph: s.ph,
        });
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

      // Bioreactor vessel dimensions
      const tankW = Math.min(185, w * 0.46);
      const tankH = Math.min(168, h * 0.68);
      const tankX = w * 0.46 - tankW * 0.5;
      const tankY = h * 0.5 - tankH * 0.48;
      const liqTop = tankY + tankH * 0.24;
      const liqH = tankY + tankH - liqTop;

      // Liquid color smoothly shifts from amber sugar broth -> crisp acetic golden-green
      const progress = Math.min(1, s.vinegarPct / Math.max(1, maxYield));
      const liqGrad = ctx.createLinearGradient(tankX, liqTop, tankX, tankY + tankH);
      if (T > 45) {
        liqGrad.addColorStop(0, 'rgba(248, 113, 113, 0.55)');
        liqGrad.addColorStop(1, 'rgba(185, 28, 28, 0.42)');
      } else {
        liqGrad.addColorStop(
          0,
          `rgba(${Math.round(251 - progress * 55)}, ${Math.round(191 + progress * 20)}, ${Math.round(36 + progress * 40)}, 0.55)`
        );
        liqGrad.addColorStop(
          1,
          `rgba(${Math.round(217 - progress * 85)}, ${Math.round(119 + progress * 65)}, ${Math.round(6 + progress * 55)}, 0.62)`
        );
      }

      // Liquid fill inside rounded tank
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(tankX + 3, liqTop, tankW - 6, liqH - 3, [0, 0, 18, 18]);
      ctx.fillStyle = liqGrad;
      ctx.fill();
      ctx.clip();

      // Rising CO2 bubbles (Stage 1: Zymase)
      const co2SpeedMult = playRef.current ? 0.35 + activity * 1.9 : 0;
      s.co2Bubbles.forEach((b) => {
        b.y -= b.sp * co2SpeedMult * dt;
        if (b.y < 0) {
          b.y = 1;
          b.x = Math.random();
        }
        if (activity > 0.06) {
          ctx.fillStyle = isDark ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.75)';
          ctx.beginPath();
          ctx.arc(tankX + 12 + b.x * (tankW - 24), liqTop + b.y * liqH, b.r, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // Oxygen sparger bubbles (Stage 2: Acetobacter)
      if (o2Ref.current) {
        const o2SpeedMult = playRef.current ? 1.2 : 0;
        s.o2Bubbles.forEach((b) => {
          b.y -= b.sp * o2SpeedMult * dt;
          if (b.y < 0) {
            b.y = 1;
            b.x = 0.25 + Math.random() * 0.5;
          }
          ctx.fillStyle = 'rgba(56, 189, 248, 0.78)';
          ctx.beginPath();
          ctx.arc(tankX + 12 + b.x * (tankW - 24), liqTop + b.y * liqH, b.r, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      // Micro-enzyme icons floating gently
      ctx.fillStyle = T > 45 ? 'rgba(239,68,68,0.6)' : 'rgba(16,185,129,0.55)';
      for (let i = 0; i < 6; i++) {
        const mx = tankX + 26 + ((i * 29) % (tankW - 50)) + Math.sin(now * 0.002 + i) * 6;
        const my = liqTop + 26 + ((i * 23) % Math.max(20, liqH - 42)) + Math.cos(now * 0.0018 + i) * 5;
        ctx.beginPath();
        ctx.ellipse(mx, my, 7, 3.5, Math.sin(now * 0.001 + i), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Tank glass wall
      ctx.strokeStyle = isDark ? '#94a3b8' : '#475569';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(tankX, tankY, tankW, tankH, [8, 8, 20, 20]);
      ctx.stroke();

      // Reactor lid
      ctx.fillStyle = isDark ? '#334155' : '#cbd5e1';
      ctx.beginPath();
      ctx.roundRect(tankX - 6, tankY - 8, tankW + 12, 12, 5);
      ctx.fill();
      ctx.stroke();

      // O2 sparger pipe entering from left
      ctx.strokeStyle = o2Ref.current ? '#0ea5e9' : '#64748b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(tankX - 28, tankY + tankH - 18);
      ctx.lineTo(tankX + 18, tankY + tankH - 18);
      ctx.stroke();
      ctx.fillStyle = o2Ref.current ? (isDark ? '#7dd3fc' : '#0369a1') : '#64748b';
      ctx.font = '700 9.5px "IBM Plex Mono", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(o2Ref.current ? 'O₂ ON' : 'O₂ OFF', tankX - 32, tankY + tankH - 15);

      // CO2 exhaust vent top right
      ctx.strokeStyle = isDark ? '#94a3b8' : '#475569';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(tankX + tankW * 0.72, tankY - 8);
      ctx.lineTo(tankX + tankW * 0.72, tankY - 24);
      ctx.lineTo(tankX + tankW * 0.88, tankY - 24);
      ctx.stroke();
      ctx.fillStyle = isDark ? '#cbd5e1' : '#334155';
      ctx.font = '700 9px "IBM Plex Mono", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('CO₂↑', tankX + tankW * 0.9, tankY - 21);

      // Right Side: Food Preservation / pH gauge card drawn cleanly inside Canvas
      const cardX = tankX + tankW + 18;
      const cardW = w - cardX - 14;
      if (cardW >= 80) {
        ctx.fillStyle = isDark ? 'rgba(30,41,59,0.85)' : 'rgba(255,255,255,0.92)';
        ctx.strokeStyle = isDark ? '#475569' : '#cbd5e1';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(cardX, tankY + 6, cardW, tankH - 12, 12);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isDark ? '#e2e8f0' : '#0f172a';
        ctx.font = '700 10px "Noto Sans Bengali", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('পচনরোধী মিটার', cardX + cardW * 0.5, tankY + 24);

        const barH = tankH - 68;
        const barW = 16;
        const barX = cardX + cardW * 0.5 - barW * 0.5;
        const barY = tankY + 34;
        ctx.fillStyle = isDark ? '#0f172a' : '#e2e8f0';
        ctx.beginPath();
        ctx.roundRect(barX, barY, barW, barH, 6);
        ctx.fill();

        const safeScore = Math.max(0, Math.min(1, (7.0 - s.ph) / 3.8));
        const fillH = safeScore * barH;
        ctx.fillStyle = safeScore > 0.65 ? '#10b981' : safeScore > 0.3 ? '#f59e0b' : '#ef4444';
        if (fillH > 2) {
          ctx.beginPath();
          ctx.roundRect(barX, barY + barH - fillH, barW, fillH, 6);
          ctx.fill();
        }

        ctx.fillStyle = isDark ? '#cbd5e1' : '#334155';
        ctx.font = '700 9px "IBM Plex Mono", sans-serif';
        ctx.fillText(`pH ${formatNum(s.ph, 1)}`, cardX + cardW * 0.5, tankY + tankH - 16);
      }

      // Stage text header inside canvas
      ctx.textAlign = 'center';
      ctx.font = '700 10.5px "Noto Sans Bengali", sans-serif';
      if (T > 45) {
        ctx.fillStyle = '#f87171';
        ctx.fillText('⚠ উচ্চ তাপে এনজাইম নষ্ট হচ্ছে!', w * 0.46, h - 10);
      } else if (!o2Ref.current) {
        ctx.fillStyle = isDark ? '#fde68a' : '#b45309';
        ctx.fillText('ধাপ ১ চলছে: ইথানল + CO₂ (ভিনেগারের জন্য O₂ চালু করুন)', w * 0.46, h - 10);
      } else {
        ctx.fillStyle = isDark ? '#6ee7b7' : '#047857';
        ctx.fillText('ধাপ ১ ও ২ সক্রিয়: গ্লুকোজ → ইথানল → ভিনেগার (CH₃COOH)', w * 0.46, h - 10);
      }

      // Temp readout badge top-left
      ctx.textAlign = 'left';
      ctx.font = '700 10.5px "IBM Plex Mono", sans-serif';
      ctx.fillStyle = T > 45 ? '#ef4444' : T >= 28 && T <= 36 ? '#10b981' : '#0ea5e9';
      ctx.fillText(`T = ${T}°C  |  সক্রিয়তা ${enzymeActivity(T)}%`, 14, 18);

      ctx.restore();
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
    };
  }, [isDark]);

  return (
    <div
      ref={wrapperRef}
      className="sim-canvas-stage relative h-[190px] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-950 sm:h-[240px]"
    >
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="ভিনেগার গাঁজন বায়োরিয়েক্টর সিমুলেশন" />
    </div>
  );
}

function SimulationTab() {
  const isDark = useIsDarkMode();
  const [tempC, setTempC] = useState(32);
  const [sugarPct, setSugarPct] = useState(12);
  const [oxygenOn, setOxygenOn] = useState(true);
  const [isPlaying, setIsPlaying] = useState(true);
  const [resetKey, setResetKey] = useState(0);
  const [telemetry, setTelemetry] = useState({ ethanolPct: 0, vinegarPct: 0, ph: 7.0 });

  const activity = useMemo(() => enzymeActivity(tempC), [tempC]);
  const preservationLabel =
    telemetry.ph <= 3.8 ? 'উচ্চ সুরক্ষা' : telemetry.ph <= 5.2 ? 'মাঝারি' : 'কম সুরক্ষা';

  const readouts = [
    {
      label: 'ভিনেগার (CH₃COOH)',
      value: formatNum(telemetry.vinegarPct, 1),
      unit: '%',
      toneClass: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      label: 'দ্রবণের pH',
      value: formatNum(telemetry.ph, 2),
      toneClass: telemetry.ph <= 4 ? 'text-rose-600 dark:text-rose-400' : 'text-amber-600 dark:text-amber-400',
    },
    {
      label: 'এনজাইম সক্রিয়তা',
      value: `${activity}`,
      unit: '%',
      toneClass: tempC > 45 ? 'text-rose-600 dark:text-rose-400' : 'text-sky-600 dark:text-sky-400',
    },
    {
      label: 'সংরক্ষণ ক্ষমতা',
      value: preservationLabel,
      toneClass:
        telemetry.ph <= 3.8
          ? 'text-emerald-600 dark:text-emerald-400'
          : 'text-slate-600 dark:text-slate-300',
    },
  ];

  return (
    <div className="space-y-4">
      <GuidedBanner
        text="তাপমাত্রা ৩০–৩৫°C এবং অক্সিজেন (O₂) চালু রাখলে জাইমেজ ও অ্যাসিটোব্যাক্টর দ্রুত ভিনেগার তৈরি করে। তাপমাত্রা ৪৫°C এর উপরে তুলে দেখুন এনজাইম কীভাবে নষ্ট হয়!"
      />

      <StickyCanvasShell title="ভিনেগার গাঁজন বায়োরিয়েক্টর">
        <BioreactorCanvas
          tempC={tempC}
          sugarPct={sugarPct}
          oxygenOn={oxygenOn}
          isPlaying={isPlaying}
          resetKey={resetKey}
          isDark={isDark}
          onTelemetry={setTelemetry}
        />

        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2">
          {readouts.map((item) => (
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
      </StickyCanvasShell>

      {tempC > 45 && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-800 dark:border-rose-800/70 dark:bg-rose-500/15 dark:text-rose-200">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>সতর্কতা: উচ্চ তাপে ({tempC}°C) এনজাইম নষ্ট হচ্ছে — গাঁজন বিক্রিয়া প্রায় থেমে গেছে!</span>
        </div>
      )}

      {/* Controls immediately below Canvas */}
      <div className="space-y-4 rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setOxygenOn((v) => !v)}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-all ${
              oxygenOn
                ? 'border-sky-500 bg-sky-50/90 text-sky-900 shadow-xs dark:border-sky-500/80 dark:bg-sky-500/20 dark:text-sky-100'
                : 'border-white/60 bg-white/60 text-slate-700 dark:border-white/15 dark:bg-slate-800/60 dark:text-slate-200'
            }`}
          >
            <Wind className="h-4 w-4" />
            <span>অক্সিজেন প্রবাহ (O₂): {oxygenOn ? 'চালু' : 'বন্ধ'}</span>
          </button>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-sky-700"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isPlaying ? 'থামান' : 'চালু করুন'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setResetKey((k) => k + 1);
                setIsPlaying(true);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/60 bg-white/75 px-3 py-2 text-xs font-bold text-slate-800 hover:bg-white/95 dark:border-white/15 dark:bg-slate-800/75 dark:text-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>রিসেট</span>
            </button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <div className="flex justify-between text-xs font-semibold text-slate-800 dark:text-slate-100">
              <span>গাঁজন তাপমাত্রা (T)</span>
              <span
                className={`font-mono tabular-nums ${
                  tempC > 45
                    ? 'text-rose-700 dark:text-rose-300'
                    : tempC >= 28 && tempC <= 36
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-sky-700 dark:text-sky-300'
                }`}
              >
                {tempC}°C
              </span>
            </div>
            <input
              type="range"
              min={15}
              max={55}
              step={1}
              value={tempC}
              onChange={(e) => setTempC(parseInt(e.target.value, 10))}
              className="h-2.5 w-full cursor-pointer accent-amber-500"
            />
            <div className="flex justify-between text-[10px] text-slate-500 dark:text-slate-400">
              <span>15°C (ধীর)</span>
              <span>32°C (সর্বোত্তম)</span>
              <span>55°C (নষ্ট)</span>
            </div>
          </label>

          <label className="block space-y-1.5">
            <div className="flex justify-between text-xs font-semibold text-slate-800 dark:text-slate-100">
              <span>শর্করার ঘনমাত্রা</span>
              <span className="font-mono tabular-nums text-indigo-700 dark:text-indigo-300">
                {sugarPct}%
              </span>
            </div>
            <input
              type="range"
              min={5}
              max={20}
              step={1}
              value={sugarPct}
              onChange={(e) => setSugarPct(parseInt(e.target.value, 10))}
              className="h-2.5 w-full cursor-pointer accent-indigo-600"
            />
            <div className="flex justify-between text-[10px] text-slate-500 dark:text-slate-400">
              <span>5%</span>
              <span>20%</span>
            </div>
          </label>
        </div>
      </div>
    </div>
  );
}

function DerivationTab() {
  const steps = [
    {
      num: '১',
      title: 'ধাপ ১: সুক্রোজের আর্দ্র বিশ্লেষণ (Invertase)',
      desc: 'ইস্ট থেকে বের হওয়া ইনভার্টেজ এনজাইম আখের চিনিকে (সুক্রোজ) ভেঙে গ্লুকোজ ও ফ্রুক্টোজে পরিণত করে।',
      latex: '\\text{C}_{12}\\text{H}_{22}\\text{O}_{11} + \\text{H}_2\\text{O} ; \\xrightarrow{\\text{Invertase}} \\text{C}_6\\text{H}_{12}\\text{O}_6 + \\text{C}_6\\text{H}_{12}\\text{O}_6',
    },
    {
      num: '২',
      title: 'ধাপ ২: অ্যালকোহলীয় গাঁজন (Zymase)',
      desc: 'অক্সিজেন ছাড়া জাইমেজ এনজাইম গ্লুকোজকে ভেঙে ইথানল আর কার্বন ডাই-অক্সাইড গ্যাসের বুদবুদ তৈরি করে।',
      latex: '\\text{C}_6\\text{H}_{12}\\text{O}_6 ; \\xrightarrow{\\text{Zymase, 30}^\\circ\\text{C}} 2\\text{C}_2\\text{H}_5\\text{OH} + 2\\text{CO}_2\\uparrow',
    },
    {
      num: '৩',
      title: 'ধাপ ৩: অ্যাসিটিক জারণ বা ভিনেগার গঠন (Acetobacter)',
      desc: 'বায়ুর অক্সিজেনের (O₂) উপস্থিতিতে অ্যাসিটোব্যাক্টর ব্যাকটেরিয়া ইথানলকে জারিত করে ৬–১০% ইথানয়িক এসিড বা ভিনেগার বানায়।',
      latex: '\\text{C}_2\\text{H}_5\\text{OH} + \\text{O}_2 ; \\xrightarrow{\\text{Acetobacter}} \\text{CH}_3\\text{COOH} + \\text{H}_2\\text{O}',
    },
    {
      num: '৪',
      title: 'ভিনেগারের অম্লীয় বিয়োজন',
      desc: 'দুর্বল জৈব এসিড বলে ভিনেগার পানিতে আংশিক বিয়োজিত হয়ে H⁺ আয়ন দেয় ও দ্রবণের pH কমিয়ে ~২.৮–৩.৫ এ নামায়।',
      latex: '\\text{CH}_3\\text{COOH} \\rightleftharpoons \\text{CH}_3\\text{COO}^- + \\text{H}^+',
    },
    {
      num: '৫',
      title: 'pH ও জীবাণুর বৃদ্ধি রোধ',
      desc: 'খাবারের pH ৪.৬-এর নিচে নামলেই পচন ধরানো ব্যাকটেরিয়া আর ছত্রাকের এনজাইম অকেজো হয়ে পড়ে, ফলে খাবার দীর্ঘদিন তাজা থাকে।',
      latex: '\\text{pH} = -\\log_{10}[\\text{H}^+] < 4.6',
    },
  ];

  return (
    <div className="space-y-3">
      <FormulaRenderer
        latex="\text{C}_2\text{H}_5\text{OH} + \text{O}_2 ; \xrightarrow{\text{Acetobacter}} \text{CH}_3\text{COOH} + \text{H}_2\text{O}"
        label="মূল ভিনেগার বিক্রিয়া"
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
      q: 'ভিনেগার আচার বা খাবার পচা থেকে কীভাবে বাঁচায়?',
      a: 'ভিনেগারের আসল উপাদান হলো ৬–১০% ইথানয়িক এসিড (CH₃COOH)। এটা খাবারের pH কমিয়ে ৩.৫–৪.০ এর নিচে নামিয়ে আনে। এত অম্লীয় পরিবেশে পচন ধরানো ব্যাকটেরিয়া ও ছত্রাকের কোষপর্দা ক্ষতিগ্রস্ত হয় ও বংশবৃদ্ধি পুরোপুরি থেমে যায়—তাই আচার অনেকদিন ভালো থাকে।',
    },
    {
      q: 'গাঁজন প্রক্রিয়ায় তাপমাত্রা ২৫–৩৫°C রাখতে হয় কেন?',
      a: 'গাঁজন বিক্রিয়া পুরোটাই এনজাইম-নির্ভর (ইনভার্টেজ, জাইমেজ, অ্যাসিটোব্যাক্টর)। তাপমাত্রা ২০°C-এর নিচে নামলে অণুর গতি কমে বিক্রিয়া খুব ধীরে চলে; আবার ৪৫°C ছাড়ালে প্রোটিন দিয়ে গড়া এনজাইমের গঠন ভেঙে (ডিন্যাচুরেশন) চিরতরে অকেজো হয়ে পড়ে। তাই সবচেয়ে ভালো ফলনের জন্য তাপমাত্রা ৩০–৩৫°C রাখা হয়।',
    },
    {
      q: 'প্রাকৃতিক ও কৃত্রিম প্রিজারভেটিভের পার্থক্য কী?',
      a: 'প্রাকৃতিক প্রিজারভেটিভ (যেমন লবণ, চিনি, সরিষার তেল, ভিনেগার) প্রকৃতি থেকেই আসে এবং পরিমাণমতো ব্যবহারে শরীরের জন্য নিরাপদ। অন্যদিকে কৃত্রিম প্রিজারভেটিভ (যেমন সোডিয়াম বেনজোয়েট, পটাশিয়াম সরবেট, সালফাইট) কারখানায় রাসায়নিকভাবে তৈরি—অনুমোদিত মাত্রার চেয়ে বেশি হলে স্বাস্থ্যের ক্ষতি হতে পারে।',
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
  const [tVal, setTVal] = useState(32);
  const [rows, setRows] = useState(() => [
    { id: 1, t: 20, rate: enzymeActivity(20) },
    { id: 2, t: 32, rate: enzymeActivity(32) },
    { id: 3, t: 48, rate: enzymeActivity(48) },
  ]);

  const addReading = () => {
    const rate = enzymeActivity(tVal);
    setRows((prev) =>
      [...prev.filter((r) => r.t !== tVal), { id: Date.now(), t: tVal, rate }].sort((a, b) => a.t - b.t)
    );
  };

  const loadSample = () => {
    const list = [15, 22, 28, 32, 38, 45, 52];
    setRows(list.map((temp, i) => ({ id: i + 100, t: temp, rate: enzymeActivity(temp) })));
  };

  const svgW = 460;
  const svgH = 220;
  const padL = 48;
  const padR = 18;
  const padT = 18;
  const padB = 38;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const mapX = (t) => padL + ((t - 15) / 40) * plotW;
  const mapY = (r) => padT + plotH - (r / 105) * plotH;

  const theoryPts = Array.from({ length: 41 }, (_, i) => {
    const t = 15 + i;
    return `${mapX(t)},${mapY(enzymeActivity(t))}`;
  }).join(' ');

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <PracticalStepHeader
          step={1}
          title="তাপমাত্রা (T) পরিবর্তন করে এনজাইম বিক্রিয়ার হার মাপুন"
          hint="15°C থেকে 55°C পর্যন্ত ভিন্ন তাপমাত্রায় রিডিং নিয়ে ঘণ্টাকৃতির গ্রাফটি যাচাই করুন।"
        />
        <label className="block max-w-md space-y-1">
          <div className="flex flex-wrap justify-between gap-1 text-xs font-semibold text-slate-800 dark:text-slate-100">
            <span>গাঁজন তাপমাত্রা (T)</span>
            <span className="font-mono tabular-nums text-amber-700 dark:text-amber-300">
              {tVal}°C → হার = {enzymeActivity(tVal)}%
            </span>
          </div>
          <input
            type="range"
            min={15}
            max={55}
            step={1}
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
          title="পর্যবেক্ষণ ছক (T, বিক্রিয়ার হার %)"
          hint={`মোট ${toBengaliNumber(rows.length)}টি রিডিং সংরক্ষিত আছে।`}
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200/70 text-slate-600 dark:border-slate-700/70 dark:text-slate-300">
                <th className="px-2 py-2 font-semibold">#</th>
                <th className="px-2 py-2 font-semibold">T (°C)</th>
                <th className="px-2 py-2 font-semibold">হার (%)</th>
                <th className="px-2 py-2 font-semibold">অবস্থা</th>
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
                    <td className="px-2 py-2 font-semibold text-amber-700 dark:text-amber-300">{r.t}°C</td>
                    <td className="px-2 py-2 font-semibold text-emerald-700 dark:text-emerald-300">{r.rate}%</td>
                    <td className="px-2 py-2 font-sans text-[11px]">
                      {r.t > 45 ? 'ডিন্যাচারড' : r.t >= 28 && r.t <= 36 ? 'সর্বোত্তম' : 'ধীর'}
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
          title="এনজাইম সক্রিয়তা বনাম তাপমাত্রা (ঘণ্টাকৃতি লেখচিত্র)"
          hint="৩০–৩৫°C এর মধ্যে সর্বোচ্চ চূড়া এবং ৪৫°C এর পর দ্রুত পতন লক্ষ করুন।"
        />
        <div className="overflow-x-auto">
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="h-auto w-full min-w-[300px]">
            {[0, 25, 50, 75, 100].map((rv) => {
              const y = mapY(rv);
              return (
                <g key={rv}>
                  <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke={isDark ? '#334155' : '#e2e8f0'} strokeWidth="1" />
                  <text x={padL - 6} y={y + 3} textAnchor="end" fontSize="9" fill={isDark ? '#94a3b8' : '#64748b'}>
                    {rv}%
                  </text>
                </g>
              );
            })}
            {[15, 25, 35, 45, 55].map((tv) => (
              <text key={tv} x={mapX(tv)} y={padT + plotH + 14} textAnchor="middle" fontSize="9" fill={isDark ? '#94a3b8' : '#64748b'}>
                {tv}°C
              </text>
            ))}
            <line x1={padL} y1={padT + plotH} x2={svgW - padR} y2={padT + plotH} stroke={isDark ? '#64748b' : '#475569'} strokeWidth="1.4" />
            <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke={isDark ? '#64748b' : '#475569'} strokeWidth="1.4" />
            <polyline fill="none" stroke="#f59e0b" strokeWidth="2" strokeDasharray="5 4" points={theoryPts} />
            {rows.length >= 2 && (
              <polyline fill="none" stroke="#10b981" strokeWidth="2.2" points={rows.map((r) => `${mapX(r.t)},${mapY(r.rate)}`).join(' ')} />
            )}
            {rows.map((r) => (
              <circle
                key={r.id}
                cx={mapX(r.t)}
                cy={mapY(r.rate)}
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
              সক্রিয়তা (%)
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
      icon: Utensils,
      title: 'আচার ও খাদ্য সংরক্ষণ',
      tag: 'ভিনেগার (CH₃COOH)',
      accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      desc: 'আম, জলপাই ও রসুনের আচারে ৬–১০% ভিনেগার মেশালে খাবারের pH কমে জীবাণুর বৃদ্ধি থামে এবং মাসব্যাপী স্বাদ ও পুষ্টিগুণ অক্ষুণ্ণ থাকে।',
    },
    {
      icon: Milk,
      title: 'দুধ পাস্তুরাইজেশন ও মাখন তৈরি',
      tag: 'কলয়েড ও জীবাণুনাশ',
      accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'নির্দিষ্ট তাপমাত্রায় (৭২°C এ ১৫ সেকেন্ড) দুধ গরম করে দ্রুত ঠান্ডা করলে ক্ষতিকর ব্যাকটেরিয়া ধ্বংস হয় কিন্তু ভিটামিন ও স্বাদ ঠিক থাকে।',
    },
    {
      icon: Sparkles,
      title: 'টয়লেট্রিজ ও গ্লাস ক্লিনার',
      tag: 'পরিবেশবান্ধব পরিষ্কারক',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'অ্যাসিটিক এসিডের মৃদু অম্লীয় ধর্মের কারণে ভিনেগার পানির ক্যালসিয়াম দাগ, চর্বি ও জীবাণু পরিষ্কারে গ্লাস ক্লিনার ও প্রাকৃতিক ডিটারজেন্ট হিসেবে ব্যবহৃত হয়।',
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

export function AppliedChemistryLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
