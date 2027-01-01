import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Compass,
  MoveRight,
  Navigation,
  Plus,
  RotateCcw,
  Shapes,
  Target,
  Trash2,
  Trophy,
  Play,
  Pause,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { StickyCanvasShell } from '../components/StickyCanvasShell';
import { useProgress } from '../context/ProgressContext';
import { toBengaliNumber } from '../data/subjects';

function formatNum(value, decimals = 2) {
  if (!Number.isFinite(value)) return '0';
  return Number(value.toFixed(decimals)).toString();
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

function drawArrow(ctx, x1, y1, x2, y2, color, width = 2.8, label = '', dashed = false) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 3) return;
  const ang = Math.atan2(dy, dx);
  const head = Math.min(11, Math.max(7, len * 0.25));

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  if (dashed) ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2 - Math.cos(ang) * head * 0.65, y2 - Math.sin(ang) * head * 0.65);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(ang - Math.PI / 6.5), y2 - head * Math.sin(ang - Math.PI / 6.5));
  ctx.lineTo(x2 - head * Math.cos(ang + Math.PI / 6.5), y2 - head * Math.sin(ang + Math.PI / 6.5));
  ctx.closePath();
  ctx.fill();

  if (label) {
    const mx = (x1 + x2) * 0.5;
    const my = (y1 + y2) * 0.5;
    const nx = -Math.sin(ang) * 14;
    const ny = Math.cos(ang) * 14;
    ctx.font = '700 11px "IBM Plex Mono", "Noto Sans Bengali", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, mx + nx, my + ny);
  }
  ctx.restore();
}

function PolygonSimulationCanvas({
  mode, // 'triangle' | 'polygon'
  triParams, // { magA, angA, magB, angB }
  triStep, // 1, 2, 3
  polygonVectors, // array of { mag, ang }
  isDark,
}) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return undefined;

    const draw = () => {
      const rect = wrapper.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(280, Math.round(rect.width));
      const h = Math.max(200, Math.round(rect.height));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const cx = w * 0.42;
      const cy = h * 0.58;
      const unit = Math.min(w / 14, h / 10);

      ctx.save();
      ctx.scale(dpr, dpr);

      // Background
      ctx.fillStyle = isDark ? '#0f172a' : '#f8fafc';
      ctx.fillRect(0, 0, w, h);

      // Cartesian grid
      ctx.strokeStyle = isDark ? 'rgba(51,65,85,0.45)' : 'rgba(203,213,225,0.7)';
      ctx.lineWidth = 1;
      for (let gx = -6; gx <= 8; gx++) {
        const x = cx + gx * unit;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let gy = -6; gy <= 6; gy++) {
        const y = cy - gy * unit;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Axes
      ctx.strokeStyle = isDark ? '#64748b' : '#475569';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.lineTo(w, cy);
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, h);
      ctx.stroke();

      ctx.fillStyle = isDark ? '#94a3b8' : '#64748b';
      ctx.font = '600 10px "IBM Plex Mono", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('O', cx - 6, cy + 12);

      const toPx = (x, y) => ({ x: cx + x * unit, y: cy - y * unit });

      if (mode === 'triangle') {
        const radA = (triParams.angA * Math.PI) / 180;
        const radB = (triParams.angB * Math.PI) / 180;

        const ax = triParams.magA * Math.cos(radA);
        const ay = triParams.magA * Math.sin(radA);
        const bx = triParams.magB * Math.cos(radB);
        const by = triParams.magB * Math.sin(radB);

        const O = toPx(0, 0);
        const A_tip = toPx(ax, ay);

        // Step 1: Vector A
        if (triStep >= 1) {
          drawArrow(ctx, O.x, O.y, A_tip.x, A_tip.y, '#0ea5e9', 3.0, 'A⃗');
        }

        // Step 2: Vector B shifted to tip of A
        if (triStep >= 2) {
          const B_tip = toPx(ax + bx, ay + by);
          drawArrow(ctx, A_tip.x, A_tip.y, B_tip.x, B_tip.y, '#10b981', 3.0, 'B⃗');
        }

        // Step 3: Resultant R = A + B
        if (triStep >= 3) {
          const R_tip = toPx(ax + bx, ay + by);
          drawArrow(ctx, O.x, O.y, R_tip.x, R_tip.y, '#f43f5e', 3.6, 'R⃗ = A⃗ + B⃗');
        }

        ctx.fillStyle = isDark ? '#7dd3fc' : '#0369a1';
        ctx.font = '700 11px "Noto Sans Bengali", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`ত্রিভুজ সূত্র — ধাপ ${toBengaliNumber(triStep)}/৩`, 12, 18);
      } else {
        // Polygon Law
        let currX = 0;
        let currY = 0;
        const start = toPx(0, 0);
        const colors = ['#0ea5e9', '#10b981', '#8b5cf6', '#f59e0b', '#ec4899'];

        let sumX = 0;
        let sumY = 0;

        polygonVectors.forEach((v, idx) => {
          const rad = (v.ang * Math.PI) / 180;
          const dx = v.mag * Math.cos(rad);
          const dy = v.mag * Math.sin(rad);

          const p1 = toPx(currX, currY);
          currX += dx;
          currY += dy;
          const p2 = toPx(currX, currY);

          sumX += dx;
          sumY += dy;

          drawArrow(ctx, p1.x, p1.y, p2.x, p2.y, colors[idx % colors.length], 2.8, `V${idx + 1}`);
        });

        // Resultant R from origin to final head
        const finalP = toPx(currX, currY);
        const rMag = Math.hypot(sumX, sumY);

        if (rMag > 0.4) {
          drawArrow(ctx, start.x, start.y, finalP.x, finalP.y, '#f43f5e', 3.4, 'R⃗ = ΣV');
        } else {
          // Closed polygon / equilibrium highlight
          ctx.save();
          ctx.fillStyle = '#10b981';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(finalP.x, finalP.y, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        ctx.fillStyle = isDark ? '#fde68a' : '#b45309';
        ctx.font = '700 11px "Noto Sans Bengali", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(
          rMag < 0.5 ? 'বন্ধ বহুভুজ! লব্ধি R⃗ = ০ (সাম্যাবস্থা)' : `বহুভুজ সূত্র (লব্ধি মান: ${formatNum(rMag, 2)})`,
          12,
          18
        );
      }

      ctx.restore();
    };

    draw();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(draw) : null;
    if (ro) ro.observe(wrapper);
    return () => {
      if (ro) ro.disconnect();
    };
  }, [mode, triParams, triStep, polygonVectors, isDark]);

  return (
    <div
      ref={wrapperRef}
      className="glass-subtle sim-canvas-stage relative h-[210px] w-full overflow-hidden rounded-xl sm:h-[260px]"
    >
      <canvas
        ref={canvasRef}
        className="block h-full w-full"
        aria-label="ত্রিভুজ ও বহুভুজ সূত্র সিমুলেশন ক্যানভাস"
      />
    </div>
  );
}

function SimulationTab() {
  const { awardQuizXp } = useProgress();
  const [mode, setMode] = useState('triangle'); // 'triangle' | 'polygon'

  // Triangle mode state
  const [magA, setMagA] = useState(4);
  const [angA, setAngA] = useState(0);
  const [magB, setMagB] = useState(3);
  const [angB, setAngB] = useState(60);
  const [triStep, setTriStep] = useState(3);
  const [isPlaying, setIsPlaying] = useState(false);

  // Polygon mode state
  const [polygonVectors, setPolygonVectors] = useState([
    { mag: 4, ang: 0 },
    { mag: 3, ang: 90 },
    { mag: 5, ang: 217 },
  ]);
  const [challengeClaimed, setChallengeClaimed] = useState(false);

  // Auto-play animation for Triangle step
  useEffect(() => {
    if (!isPlaying || mode !== 'triangle') return undefined;
    const timer = setInterval(() => {
      setTriStep((prev) => {
        if (prev >= 3) {
          setIsPlaying(false);
          return 3;
        }
        return prev + 1;
      });
    }, 1200);
    return () => clearInterval(timer);
  }, [isPlaying, mode]);

  // Polygon Resultant Calculation
  const sumX = polygonVectors.reduce((acc, v) => acc + v.mag * Math.cos((v.ang * Math.PI) / 180), 0);
  const sumY = polygonVectors.reduce((acc, v) => acc + v.mag * Math.sin((v.ang * Math.PI) / 180), 0);
  const polygonR = Math.hypot(sumX, sumY);
  const polygonClosed = polygonR < 0.5;

  useEffect(() => {
    if (mode === 'polygon' && polygonClosed && !challengeClaimed) {
      setChallengeClaimed(true);
      awardQuizXp(); // +20 XP reward
    }
  }, [mode, polygonClosed, challengeClaimed, awardQuizXp]);

  const applyPreset = (presetName) => {
    if (presetName === 'right-tri') {
      setMode('triangle');
      setMagA(4);
      setAngA(0);
      setMagB(3);
      setAngB(90);
      setTriStep(3);
    } else if (presetName === 'closed-tri') {
      setMode('polygon');
      setPolygonVectors([
        { mag: 4, ang: 0 },
        { mag: 4, ang: 120 },
        { mag: 4, ang: 240 },
      ]);
    } else if (presetName === 'closed-square') {
      setMode('polygon');
      setPolygonVectors([
        { mag: 4, ang: 0 },
        { mag: 4, ang: 90 },
        { mag: 4, ang: 180 },
        { mag: 4, ang: 270 },
      ]);
    }
  };

  return (
    <div className="space-y-4">
      {/* Mode Switcher */}
      <div className="flex rounded-2xl bg-slate-200/80 p-1 dark:bg-slate-800/80">
        <button
          type="button"
          onClick={() => setMode('triangle')}
          className={`flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl text-xs font-bold transition-all ${
            mode === 'triangle'
              ? 'bg-white text-sky-700 shadow-sm dark:bg-slate-900 dark:text-sky-300'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          <Shapes className="h-4 w-4" />
          <span>Mode A: ত্রিভুজ সূত্র (Triangle Law)</span>
        </button>
        <button
          type="button"
          onClick={() => setMode('polygon')}
          className={`flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl text-xs font-bold transition-all ${
            mode === 'polygon'
              ? 'bg-white text-indigo-700 shadow-sm dark:bg-slate-900 dark:text-indigo-300'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          <Compass className="h-4 w-4" />
          <span>Mode B: বহুভুজ সূত্র ও বন্ধ বহুভুজ</span>
        </button>
      </div>

      <GuidedBanner
        text={
          mode === 'triangle'
            ? 'ধাপ ১, ২, ৩ বা অ্যানিমেশন প্লে করে দেখুন কীভাবে প্রথম ভেক্টরের শীর্ষবিন্দুতে দ্বিতীয়টির পাদবিন্দু বসিয়ে লব্ধি R⃗ তৈরি হয়।'
            : 'একাধিক ভেক্টরের মান ও কোণ পরিবর্তন করে বহুভুজ গঠন করুন। লব্ধি শূন্য (|R⃗| < 0.5) হলে এটি বন্ধ বহুভুজ বা সাম্যাবস্থা নির্দেশ করে।'
        }
      />

      <StickyCanvasShell title={mode === 'triangle' ? 'ত্রিভুজ সূত্র অ্যানিমেশন ল্যাব' : 'বহুভুজ সূত্র ও সাম্যাবস্থা ল্যাব'}>
        <PolygonSimulationCanvas
          mode={mode}
          triParams={{ magA, angA, magB, angB }}
          triStep={triStep}
          polygonVectors={polygonVectors}
          isDark={useIsDarkMode()}
        />

        {mode === 'triangle' ? (
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 sm:gap-2">
            <div className="glass-subtle rounded-xl p-2 text-center">
              <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">ভেক্টর |A⃗|</p>
              <p className="mt-0.5 font-mono text-xs font-bold text-sky-600 dark:text-sky-400 sm:text-sm">{magA} একক</p>
            </div>
            <div className="glass-subtle rounded-xl p-2 text-center">
              <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">ভেক্টর |B⃗|</p>
              <p className="mt-0.5 font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400 sm:text-sm">{magB} একক</p>
            </div>
            <div className="glass-subtle col-span-2 sm:col-span-1 rounded-xl p-2 text-center">
              <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">লব্ধি |R⃗|</p>
              <p className="mt-0.5 font-mono text-xs font-bold text-rose-600 dark:text-rose-400 sm:text-sm">
                {formatNum(Math.hypot(magA * Math.cos((angA * Math.PI) / 180) + magB * Math.cos((angB * Math.PI) / 180), magA * Math.sin((angA * Math.PI) / 180) + magB * Math.sin((angB * Math.PI) / 180)), 2)} একক
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
            <div className="glass-subtle rounded-xl p-2 text-center">
              <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">উপাংশ যোগ ΣFx</p>
              <p className="mt-0.5 font-mono text-xs font-bold text-sky-600 dark:text-sky-400 sm:text-sm">{formatNum(sumX, 2)}</p>
            </div>
            <div className="glass-subtle rounded-xl p-2 text-center">
              <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">উপাংশ যোগ ΣFy</p>
              <p className="mt-0.5 font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400 sm:text-sm">{formatNum(sumY, 2)}</p>
            </div>
            <div className="glass-subtle rounded-xl p-2 text-center">
              <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">লব্ধি মান |R⃗|</p>
              <p className={`mt-0.5 font-mono text-xs font-bold sm:text-sm ${polygonClosed ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {formatNum(polygonR, 2)} একক
              </p>
            </div>
          </div>
        )}
      </StickyCanvasShell>

      {/* Controls & What-If Presets */}
      <div className="glass-card space-y-3 rounded-2xl p-3.5">
        <div className="flex flex-wrap gap-2 pb-2 border-b border-slate-200 dark:border-white/10">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-300 self-center">প্রিসেট:</span>
          <button type="button" onClick={() => applyPreset('right-tri')} className="min-h-[34px] rounded-xl border border-sky-200 bg-sky-50 px-3 text-xs font-bold text-sky-800 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-200">
            সমকোণী ত্রিভুজ (৩-৪-৫)
          </button>
          <button type="button" onClick={() => applyPreset('closed-tri')} className="min-h-[34px] rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
            বন্ধ সমবাহু ত্রিভুজ (R=0)
          </button>
          <button type="button" onClick={() => applyPreset('closed-square')} className="min-h-[34px] rounded-xl border border-indigo-200 bg-indigo-50 px-3 text-xs font-bold text-indigo-800 dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-200">
            বন্ধ বর্গক্ষেত্র (R=0)
          </button>
        </div>

        {mode === 'triangle' ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-sky-700 dark:text-sky-300">|A⃗|: {magA}</span>
                <input type="range" min={1} max={8} step={1} value={magA} onChange={(e) => setMagA(parseInt(e.target.value, 10))} className="h-2.5 w-full cursor-pointer accent-sky-600" />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-sky-700 dark:text-sky-300">কোণ θ_A: {angA}°</span>
                <input type="range" min={0} max={180} step={15} value={angA} onChange={(e) => setAngA(parseInt(e.target.value, 10))} className="h-2.5 w-full cursor-pointer accent-sky-600" />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">|B⃗|: {magB}</span>
                <input type="range" min={1} max={8} step={1} value={magB} onChange={(e) => setMagB(parseInt(e.target.value, 10))} className="h-2.5 w-full cursor-pointer accent-emerald-600" />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">কোণ θ_B: {angB}°</span>
                <input type="range" min={0} max={360} step={15} value={angB} onChange={(e) => setAngB(parseInt(e.target.value, 10))} className="h-2.5 w-full cursor-pointer accent-emerald-600" />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex gap-1.5">
                {[1, 2, 3].map((st) => (
                  <button key={st} type="button" onClick={() => setTriStep(st)} className={`min-h-[36px] rounded-xl border px-3 text-xs font-bold ${triStep === st ? 'border-amber-500 bg-amber-500 text-slate-950' : 'border-slate-200 bg-white/70 text-slate-700 dark:border-white/15 dark:bg-white/10 dark:text-slate-300'}`}>
                    {st === 1 ? 'ধাপ ১' : st === 2 ? 'ধাপ ২' : 'ধাপ ৩ (লব্ধি)'}
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => setIsPlaying((prev) => !prev)} className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-600 to-sky-600 px-4 text-xs font-bold text-white shadow-sm">
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{isPlaying ? 'বিরতি' : 'অটো প্লে'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="space-y-2">
              {polygonVectors.map((v, idx) => (
                <div key={idx} className="flex items-center gap-2 rounded-xl bg-white/60 p-2 dark:bg-white/5">
                  <span className="w-12 text-xs font-bold text-slate-700 dark:text-slate-300">V{idx + 1}</span>
                  <label className="flex-1 space-y-0.5">
                    <span className="text-[10px] text-slate-500">মান: {v.mag}</span>
                    <input type="range" min={1} max={7} step={1} value={v.mag} onChange={(e) => { const val = parseInt(e.target.value, 10); setPolygonVectors((prev) => prev.map((item, i) => i === idx ? { ...item, mag: val } : item)); }} className="h-2 w-full accent-indigo-600" />
                  </label>
                  <label className="flex-1 space-y-0.5">
                    <span className="text-[10px] text-slate-500">কোণ: {v.ang}°</span>
                    <input type="range" min={0} max={360} step={15} value={v.ang} onChange={(e) => { const val = parseInt(e.target.value, 10); setPolygonVectors((prev) => prev.map((item, i) => i === idx ? { ...item, ang: val } : item)); }} className="h-2 w-full accent-indigo-600" />
                  </label>
                  {polygonVectors.length > 3 && (
                    <button type="button" aria-label="ভেক্টর মুছুন" onClick={() => setPolygonVectors((prev) => prev.filter((_, i) => i !== idx))} className="text-rose-500 hover:text-rose-700 p-1">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              {polygonVectors.length < 5 && (
                <button type="button" onClick={() => setPolygonVectors((prev) => [...prev, { mag: 3, ang: 45 }])} className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-indigo-600 px-3 text-xs font-bold text-white hover:bg-indigo-700">
                  <Plus className="h-3.5 w-3.5" />
                  <span>+ ভেক্টর যোগ</span>
                </button>
              )}
              <button type="button" onClick={() => setPolygonVectors([{ mag: 4, ang: 0 }, { mag: 3, ang: 90 }, { mag: 5, ang: 217 }])} className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <RotateCcw className="h-3.5 w-3.5" />
                <span>রিসেট</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Mini Lab Challenge */}
      <div
        className={`flex items-start gap-2.5 rounded-2xl border p-3.5 text-xs sm:text-sm ${
          polygonClosed
            ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/35 dark:text-emerald-200'
            : 'border-amber-200 bg-amber-50/75 text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/25 dark:text-amber-200'
        }`}
      >
        {polygonClosed ? (
          <Trophy className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
        ) : (
          <Target className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
        )}
        <div className="min-w-0">
          <p className="font-bold">
            {polygonClosed ? 'বন্ধ বহুভুজ চ্যালেঞ্জ সফল! (+20 XP অর্জিত)' : 'মিনি ল্যাব চ্যালেঞ্জ:'}
          </p>
          <p className="mt-0.5 text-xs leading-relaxed">
            বহুভুজ মোডে ৩ বা ৪টি ভেক্টর সাজিয়ে একটি বন্ধ বহুভুজ (|R⃗| &lt; 0.5) তৈরি করো যাতে লব্ধি শূন্য (সাম্যাবস্থা) হয়! বর্তমান লব্ধি: <strong>{formatNum(polygonR, 2)} একক</strong>।
          </p>
        </div>
      </div>
    </div>
  );
}

function DerivationTab() {
  const steps = [
    {
      num: '১',
      title: 'ভেক্টরের ত্রিভুজ সূত্র (Triangle Law)',
      desc: 'কোনো ত্রিভুজের দুটি বাহু যদি একই ক্রমে দুটি ভেক্টর A⃗ ও B⃗ নির্দেশ করে, তবে বিপরীত ক্রমে ত্রিভুজের তৃতীয় বাহুটি তাদের লব্ধি R⃗ = A⃗ + B⃗ নির্দেশ করে।',
      latex: '\\vec{R} = \\vec{A} + \\vec{B}',
    },
    {
      num: '২',
      title: 'বহুভুজ সূত্র (Polygon Law)',
      desc: 'কোনো বহুভুজের বাহুগুলো যদি ক্রমান্বয়ে একাধিক ভেক্টর নির্দেশ করে, তবে বহুভুজের বিপরীত ক্রমে অঙ্কিত শেষ বাহুটিই তাদের লব্ধি R⃗ নির্দেশ করে।',
      latex: '\\vec{R} = \\vec{A} + \\vec{B} + \\vec{C} + \\vec{D}',
    },
    {
      num: '৩',
      title: 'বন্ধ বহুভুজে সাম্যাবস্থা (Equilibrium)',
      desc: 'একাধিক ভেক্টর যুক্ত হয়ে যদি একটি বন্ধ বহুভুজ তৈরি করে, তবে তাদের আদি বিন্দু ও শেষ বিন্দু একই বিন্দুতে মিলে যাওয়ায় লব্ধি শূন্য হয়:',
      latex: '\\sum \\vec{F} = 0 \\implies \\sum F_x = 0, \\quad \\sum F_y = 0',
    },
  ];

  return (
    <div className="space-y-3">
      <FormulaRenderer
        latex="\vec{R} = \vec{A} + \vec{B} | \sum F_x = 0, \sum F_y = 0"
        label="ত্রিভুজ ও বহুভুজ সূত্রাবলী"
      />
      <div className="space-y-3">
        {steps.map((s) => (
          <div key={s.num} className="glass-card rounded-2xl p-3 sm:p-3">
            <div className="mb-2 flex items-center gap-2">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-sky-100 text-xs font-bold text-sky-800 dark:bg-sky-500/20 dark:text-sky-200">
                {s.num}
              </span>
              <h4 className="text-xs font-bold text-slate-900 dark:text-white sm:text-sm">{s.title}</h4>
            </div>
            <p className="mb-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">{s.desc}</p>
            <FormulaRenderer latex={s.latex} label="" className="py-2.5 sm:py-3" />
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
      q: 'ত্রিভুজ সূত্রে দ্বিতীয় ভেক্টরের পাদবিন্দু প্রথমটির শীর্ষে কেন বসাতে হয়?',
      a: 'ভেক্টরের জ্যামিতিক যোগ বা সংযোজন হলো ক্রমান্বয়ে পথ চলা। প্রথম ভেক্টরের শেষ প্রান্ত থেকে যাত্রা শুরু করে দ্বিতীয় ভেক্টরটি আঁকলে মোট সরণ বা লব্ধি পাওয়া যায়, যা ত্রিভুজ সূত্রের মূল ভিত্তি।',
    },
    {
      q: 'বন্ধ বহুভুজে মোট লব্ধি শূন্য হয় কেন?',
      a: 'যেহেতু বহুভুজটি বন্ধ থাকে, তাই যে বিন্দু থেকে যাত্রা শুরু হয়েছিল শেষ ভেক্টরটি ঠিক সেই বিন্দুতেই ফিরিয়ে আনে। অর্থাৎ আদি ও শেষ বিন্দুর দূরত্ব বা সরণ শূন্য হয় (R = 0)।',
    },
    {
      q: 'জ্যামিতিক যোগের চেয়ে উপাংশ যোগ কখন সহজ হয়?',
      a: 'যখন দুইয়ের অধিক ভেক্টর (যেমন ৩টি বা ৪টি বল) বিভিন্ন দিকে কাজ করে, তখন জ্যামিতিকভাবে ত্রিভুজ বা বহুভুজ আঁকা জটিল হয়। কিন্তু উপাংশে ভেঙে (ΣFx ও ΣFy) যোগ করা অত্যন্ত সহজ ও নির্ভুল।',
    },
  ];

  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div key={item.q} className="glass-card overflow-hidden rounded-2xl">
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? -1 : idx)}
              aria-expanded={isOpen}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-xs font-bold text-slate-900 transition-colors hover:bg-white/50 dark:text-slate-100 dark:hover:bg-white/10 sm:text-sm"
            >
              <span>{item.q}</span>
              {isOpen ? (
                <ChevronDown className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
              ) : (
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              )}
            </button>
            {isOpen && (
              <div className="border-t border-slate-200/70 bg-white/45 px-4 py-3 text-xs leading-relaxed text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 sm:text-sm">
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
  const [rows, setRows] = useState(() => [
    { id: 1, set: 'সমকোণী ত্রিভুজ', fx: 4, fy: 3, r: 5 },
    { id: 2, set: 'বন্ধ ত্রিভুজ', fx: 0, fy: 0, r: 0 },
  ]);

  return (
    <div className="space-y-4">
      <div className="glass-card rounded-2xl p-3.5">
        <PracticalStepHeader
          step={1}
          title="পরীক্ষামূলক নির্দেশিকা"
          hint="ল্যাব সিমুলেশন থেকে বিভিন্ন ভেক্টর সেট তৈরি করে উপাংশ ও লব্ধি মান লিপিবদ্ধ করুন।"
        />
        <div className="rounded-xl border border-sky-200 bg-sky-50/75 p-3 text-xs text-sky-900 dark:border-sky-800/70 dark:bg-sky-950/35 dark:text-sky-200">
          <p className="font-bold">ধাপসমূহ:</p>
          <ol className="mt-1 list-decimal list-inside space-y-1">
            <li>সিমুলেশনে বহুভুজ বা ত্রিভুজ মোড নির্বাচন করুন।</li>
            <li>ভেক্টরের মান ও কোণ পরিবর্তন করে ΣFx, ΣFy ও লব্ধি R হিসাব করুন।</li>
            <li>নিচের টেবিলে ফলাফল যাচাই করুন।</li>
          </ol>
        </div>
      </div>

      <div className="glass-card rounded-2xl p-3.5">
        <PracticalStepHeader
          step={2}
          title="পর্যবেক্ষণ ছক (ΣFx, ΣFy, |R|)"
          hint={`মোট ${toBengaliNumber(rows.length)}টি রিডিং সংরক্ষিত আছে।`}
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[11px] sm:text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-700 dark:text-slate-300 dark:border-slate-700">
                <th className="px-2 py-2">#</th>
                <th className="px-2 py-2">সেট বিবরণ</th>
                <th className="px-2 py-2">ΣFx</th>
                <th className="px-2 py-2">ΣFy</th>
                <th className="px-2 py-2">লব্ধি |R|</th>
                <th className="px-2 py-2 text-right">মুছুন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 font-mono tabular-nums dark:divide-white/10">
              {rows.map((r, i) => (
                <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                  <td className="px-2 py-2">{i + 1}</td>
                  <td className="px-2 py-2 font-bold text-sky-600 dark:text-sky-400">{r.set}</td>
                  <td className="px-2 py-2">{formatNum(r.fx, 2)}</td>
                  <td className="px-2 py-2">{formatNum(r.fy, 2)}</td>
                  <td className="px-2 py-2 font-bold text-emerald-600 dark:text-emerald-400">{formatNum(r.r, 2)}</td>
                  <td className="px-2 py-2 text-right">
                    <button type="button" aria-label="রিডিং মুছুন" onClick={() => setRows((p) => p.filter((x) => x.id !== r.id))} className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:text-rose-600">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="glass-card rounded-2xl p-3.5">
        <PracticalStepHeader
          step={3}
          title="ফলাফল ও যাচাই"
          hint="বহুভুজ সূত্রে ভেক্টরগুলোর লব্ধি শূন্য হওয়া মানে বস্তু সাম্যাবস্থায় থাকা।"
        />
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/75 px-3.5 py-2.5 text-xs text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/35 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>পরীক্ষামূলকভাবে ΣFx = 0 এবং ΣFy = 0 নিশ্চিত হওয়ায় বহুভুজ সূত্র প্রমাণিত।</span>
        </div>
      </div>
    </div>
  );
}

function ApplicationTab() {
  const apps = [
    {
      icon: Navigation,
      title: 'জাহাজ ও বিমানের একাধিক ধাপের পথচলা',
      tag: 'ত্রিভুজ ও বহুভুজ সূত্র',
      accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'জাহাজ বা বিমান যখন একাধিক দিক পরিবর্তন করে বিভিন্ন গন্তব্যে যায়, তখন বহুভুজ সূত্র ব্যবহার করে তাদের প্রকৃত লব্ধি সরণ ও মূল অবস্থান নির্ণয় করা হয়।',
    },
    {
      icon: Compass,
      title: 'স্টিল ব্রিজ ও ট্রাসে বলের সাম্যাবস্থা',
      tag: 'বহুভুজ ও সাম্যাবস্থা (R=0)',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'ব্রীজ বা ছাদের ট্রাসে বিভিন্ন সদস্যের বলগুলোর লব্ধি শূন্য (সাম্যাবস্থা) রেখে গঠন মজবুত রাখা হয়।',
    },
    {
      icon: MoveRight,
      title: 'রোবোটিক্স ও মেকানিকাল আর্ম ডিজাইন',
      tag: 'সদস্য ভেক্টর যোগ',
      accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      desc: 'একাধিক জয়েন্টযুক্ত রোবট বাহুর নির্দিষ্ট লক্ষ্যবস্তুতে পৌঁছানোর হিসাব ত্রিভুজ ও বহুভুজ সূত্রের মাধ্যমে করা হয়।',
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {apps.map((app) => {
        const Icon = app.icon;
        return (
          <div key={app.title} className="glass-card flex flex-col rounded-2xl p-3.5">
            <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${app.accent}`}>
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-3 text-[11px] font-semibold text-slate-600 dark:text-slate-400">{app.tag}</p>
            <h3 className="font-display mt-0.5 text-base font-bold text-slate-900 dark:text-white">{app.title}</h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300 sm:text-sm">{app.desc}</p>
          </div>
        );
      })}
    </div>
  );
}

export function VectorPolygonLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
