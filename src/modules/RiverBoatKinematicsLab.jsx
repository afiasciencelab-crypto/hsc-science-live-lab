import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Flag,
  Navigation,
  Pause,
  Plane,
  Play,
  Plus,
  RotateCcw,
  Ship,
  Target,
  Trash2,
  Trophy,
  Waves,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { StickyCanvasShell } from '../components/StickyCanvasShell';
import { useProgress } from '../context/ProgressContext';
import { toBengaliNumber } from '../data/subjects';

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;

function formatNum(value, decimals = 2) {
  if (!Number.isFinite(value)) return '∞';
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

function calcRiverKinematics(d, u, v, alphaDeg) {
  const alpha = alphaDeg * DEG;
  const vx = u + v * Math.cos(alpha);
  const vy = v * Math.sin(alpha);
  const w = Math.hypot(vx, vy);
  const canCross = vy > 1e-3;
  const time = canCross ? d / vy : Infinity;
  const drift = canCross ? vx * time : Infinity;
  const straightPossible = v > u && u >= 0;
  const straightAlphaDeg = straightPossible ? Math.acos(-u / v) * RAD : null;
  return { vx, vy, w, canCross, time, drift, straightPossible, straightAlphaDeg };
}

function RiverCanvas({
  mode, // 'single' | 'race'
  d,
  u,
  v,
  alphaDeg,
  playing,
  simTime,
  onTick,
  isDark,
}) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const simRef = useRef({ simTime, playing, lastTs: 0, ripplePhase: 0 });

  useEffect(() => {
    simRef.current.playing = playing;
  }, [playing]);

  useEffect(() => {
    simRef.current.simTime = simTime;
  }, [simTime]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return undefined;

    let rafId = 0;
    const kin = calcRiverKinematics(d, u, v, alphaDeg);
    const alpha2 = v > u ? Math.acos(-u / v) * RAD : 90;
    const kin2 = calcRiverKinematics(d, u, v, alpha2);

    const renderFrame = (ts) => {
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

      const lastTs = simRef.current.lastTs || ts;
      const dtReal = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
      simRef.current.lastTs = ts;

      simRef.current.ripplePhase += dtReal * (22 + u * 7);

      const maxTime = mode === 'single' ? (kin.canCross ? kin.time : 10) : Math.max(kin.time, kin2.time);

      if (simRef.current.playing) {
        const simSpeed = Math.max(0.6, d / 65);
        const nextT = simRef.current.simTime + dtReal * simSpeed;
        if (nextT >= maxTime) {
          // Loop smoothly back to 0
          simRef.current.simTime = 0;
          onTick(0, false);
        } else {
          simRef.current.simTime = nextT;
          onTick(nextT, false);
        }
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);

      const bankH = Math.min(42, Math.round(h * 0.17));
      const riverTop = bankH;
      const riverBot = h - bankH;
      const riverH = riverBot - riverTop;
      const scaleY = riverH / Math.max(100, d);
      const worldSpanX = Math.max(100, d) * (w / Math.max(1, riverH));
      const originX = w * 0.45;
      const scaleX = w / worldSpanX;

      const worldToScreen = (wx, wy) => ({
        x: originX + wx * scaleX,
        y: riverBot - wy * scaleY,
      });

      // Top bank (green field with trees)
      const topGrad = ctx.createLinearGradient(0, 0, 0, riverTop);
      topGrad.addColorStop(0, isDark ? '#14532d' : '#15803d');
      topGrad.addColorStop(1, isDark ? '#166534' : '#22c55e');
      ctx.fillStyle = topGrad;
      ctx.fillRect(0, 0, w, riverTop);

      // Bottom bank
      const botGrad = ctx.createLinearGradient(0, riverBot, 0, h);
      botGrad.addColorStop(0, isDark ? '#166534' : '#22c55e');
      botGrad.addColorStop(1, isDark ? '#14532d' : '#15803d');
      ctx.fillStyle = botGrad;
      ctx.fillRect(0, riverBot, w, bankH);

      // River water gradient
      const waterGrad = ctx.createLinearGradient(0, riverTop, 0, riverBot);
      waterGrad.addColorStop(0, isDark ? '#0369a1' : '#0284c7');
      waterGrad.addColorStop(1, isDark ? '#0c4a6e' : '#0369a1');
      ctx.fillStyle = waterGrad;
      ctx.fillRect(0, riverTop, w, riverH);

      // Water current ripples & flow lines
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, riverTop, w, riverH);
      ctx.clip();
      ctx.strokeStyle = isDark ? 'rgba(186,230,253,0.3)' : 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1.6;
      const rows = 8;
      for (let r = 0; r < rows; r += 1) {
        const ry = riverTop + ((r + 0.5) / rows) * riverH;
        const offset = (simRef.current.ripplePhase + r * 42) % 72;
        for (let rx = -72 + offset; rx < w + 72; rx += 72) {
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.quadraticCurveTo(rx + 16, ry - 3.5, rx + 32, ry);
          ctx.quadraticCurveTo(rx + 48, ry + 3.5, rx + 60, ry);
          ctx.stroke();
        }
      }
      ctx.restore();

      const ptO = worldToScreen(0, 0);
      const ptA = worldToScreen(0, d);

      // Dashed vertical reference line O -> A (Straight across)
      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(ptO.x, ptO.y);
      ctx.lineTo(ptA.x, ptA.y);
      ctx.stroke();
      ctx.restore();

      if (mode === 'single') {
        if (kin.canCross) {
          const ptB = worldToScreen(kin.drift, d);
          ctx.save();
          ctx.setLineDash([6, 6]);
          ctx.strokeStyle = 'rgba(251,113,133,0.85)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(ptO.x, ptO.y);
          ctx.lineTo(ptB.x, ptB.y);
          ctx.stroke();
          ctx.restore();
        }

        // Start point O
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(ptO.x, ptO.y, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = '750 11px "Hind Siliguri", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('O (যাত্রা)', ptO.x, ptO.y + 19);

        // Target point A
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.arc(ptA.x, ptA.y, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillText('A (সোজাসুজি)', ptA.x, ptA.y - 23);

        const tCur = Math.min(simRef.current.simTime, kin.canCross ? kin.time : 10);
        const boatWx = kin.vx * tCur;
        const boatWy = kin.vy * tCur;
        const boatPtRaw = worldToScreen(boatWx, boatWy);
        const boatX = Math.max(22, Math.min(w - 22, boatPtRaw.x));
        const boatY = Math.max(riverTop + 12, Math.min(riverBot - 12, boatPtRaw.y));

        // Trajectory trail
        if (tCur > 0.05) {
          ctx.save();
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.moveTo(ptO.x, ptO.y);
          ctx.lineTo(boatPtRaw.x, boatPtRaw.y);
          ctx.stroke();
          ctx.restore();
        }

        // Draw large, crisp Boat
        ctx.save();
        ctx.translate(boatX, boatY);
        ctx.rotate(-alphaDeg * DEG);

        // Glow aura
        const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 24);
        glow.addColorStop(0, 'rgba(245, 158, 11, 0.55)');
        glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, 24, 0, Math.PI * 2);
        ctx.fill();

        // Hull body
        ctx.fillStyle = '#fbbf24';
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(18, 0);
        ctx.quadraticCurveTo(8, -10, -14, -9);
        ctx.lineTo(-17, 0);
        ctx.lineTo(-14, 9);
        ctx.quadraticCurveTo(8, 10, 18, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Cabin / Flag
        ctx.fillStyle = '#0284c7';
        ctx.fillRect(-6, -5, 12, 10);
        ctx.strokeRect(-6, -5, 12, 10);

        ctx.restore();
      } else {
        // Mode B: Race
        const tCur = Math.min(simRef.current.simTime, Math.max(kin.time, kin2.time));
        const t1Cur = Math.min(tCur, kin.time);
        const b1Wx = kin2.vx * t1Cur;
        const b1Wy = kin2.vy * t1Cur;
        const b1Pt = worldToScreen(b1Wx, b1Wy);

        const t2Cur = Math.min(tCur, kin2.time);
        const b2Wx = (u + v * Math.cos(alpha2 * DEG)) * t2Cur;
        const b2Wy = v * Math.sin(alpha2 * DEG) * t2Cur;
        const b2Pt = worldToScreen(b2Wx, b2Wy);

        // Boat 1
        ctx.fillStyle = '#0284c7';
        ctx.beginPath();
        ctx.arc(b1Pt.x, b1Pt.y, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = '750 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('নৌকা ১', b1Pt.x, b1Pt.y - 15);

        // Boat 2
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(b2Pt.x, b2Pt.y, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.fillText('নৌকা ২', b2Pt.x, b2Pt.y - 15);
      }

      ctx.restore();
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [mode, d, u, v, alphaDeg, isDark, onTick]);

  return (
    <div
      ref={wrapperRef}
      className="sim-canvas-stage relative h-[210px] w-full overflow-hidden rounded-xl border border-slate-200 bg-sky-900 dark:border-slate-700 sm:h-[260px]"
    >
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="নদী ও নৌকা সিমুলেশন" />
    </div>
  );
}

function SimulationTab() {
  const isDark = useIsDarkMode();
  const { awardQuizXp } = useProgress();
  const [mode, setMode] = useState('single');
  const [d, setD] = useState(400);
  const [u, setU] = useState(4);
  const [v, setV] = useState(10);
  const [alphaDeg, setAlphaDeg] = useState(90);
  const [playing, setPlaying] = useState(true);
  const [simTime, setSimTime] = useState(0);
  const [presetWarning, setPresetWarning] = useState('');
  const [challengeClaimed, setChallengeClaimed] = useState(false);

  const kin = useMemo(() => calcRiverKinematics(d, u, v, alphaDeg), [d, u, v, alphaDeg]);
  const maxTime = kin.canCross ? kin.time : 10;

  const challengeSolved = mode === 'single' && Math.abs(u - 6) < 0.05 && Math.abs(v - 10) < 0.05 && kin.canCross && Math.abs(kin.drift) <= 10;

  useEffect(() => {
    if (challengeSolved && !challengeClaimed) {
      setChallengeClaimed(true);
      awardQuizXp();
    }
  }, [challengeSolved, challengeClaimed, awardQuizXp]);

  const handleTick = useMemo(
    () => (t, finished) => {
      setSimTime(t);
      if (finished) setPlaying(false);
    },
    []
  );

  const resetCrossing = (nextPlay = true) => {
    setSimTime(0);
    setPlaying(nextPlay);
  };

  const applyParamChange = (setter, val) => {
    setPresetWarning('');
    setter(val);
    setSimTime(0);
  };

  const applyShortestDistance = () => {
    if (v <= u) {
      setPresetWarning(`সতর্কতা: স্রোতের বেগ (u = ${u} m/s) ≥ নৌকার বেগ (v = ${v} m/s)! সোজাসুজি পৌঁছানো অসম্ভব।`);
      return;
    }
    setPresetWarning('');
    const exactAlpha = Math.acos(-u / v) * RAD;
    setAlphaDeg(Number(exactAlpha.toFixed(1)));
    resetCrossing(true);
  };

  const applyShortestTime = () => {
    setPresetWarning('');
    setAlphaDeg(90);
    resetCrossing(true);
  };

  const startChallenge = () => {
    setPresetWarning('');
    setMode('single');
    setD(400);
    setU(6);
    setV(10);
    setAlphaDeg(90);
    resetCrossing(false);
  };

  const readouts = [
    { label: 'পারাপারের সময় (t)', value: kin.canCross ? formatNum(kin.time, 2) : '∞', unit: kin.canCross ? 's' : '', toneClass: 'text-sky-600 dark:text-sky-400' },
    { label: 'আনুভূমিক সরণ (x)', value: !kin.canCross ? 'অসীম' : formatNum(Math.abs(kin.drift), 1), unit: 'm', toneClass: 'text-emerald-600 dark:text-emerald-400' },
    { label: 'লব্ধি বেগ (w)', value: formatNum(kin.w, 2), unit: 'm/s', toneClass: 'text-rose-600 dark:text-rose-400' },
    { label: 'বর্তমান সময়', value: formatNum(simTime, 1), unit: 's', toneClass: 'text-indigo-600 dark:text-indigo-400' },
  ];

  return (
    <div className="space-y-4">
      <div className="flex rounded-2xl bg-slate-200/80 p-1 dark:bg-slate-800/80">
        <button
          type="button"
          onClick={() => { setMode('single'); resetCrossing(true); }}
          className={`flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl text-xs font-bold transition-all ${
            mode === 'single' ? 'bg-white text-sky-700 shadow-sm dark:bg-slate-900 dark:text-sky-300' : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          <Ship className="h-4 w-4" />
          <span>Mode A: একক নৌকা (নিয়ন্ত্রণ ও চ্যালেঞ্জ)</span>
        </button>
        <button
          type="button"
          onClick={() => { setMode('race'); resetCrossing(true); }}
          className={`flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl text-xs font-bold transition-all ${
            mode === 'race' ? 'bg-white text-indigo-700 shadow-sm dark:bg-slate-900 dark:text-indigo-300' : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          <Flag className="h-4 w-4" />
          <span>Mode B: ২টি নৌকার রেস</span>
        </button>
      </div>

      <GuidedBanner
        text={
          mode === 'single'
            ? 'নদীর প্রস্থ, স্রোত ও নৌকার বেগ পরিবর্তন করে সোজাসুজি বা দ্রুততম পারাপার অনুশীলন করুন।'
            : 'নৌকা ১ (দ্রুততম সময় α=90°) এবং নৌকা ২ (সোজাসুজি α=cos⁻¹(−u/v)) একসাথে চালিয়ে রেস উপভোগ করুন!'
        }
      />

      <StickyCanvasShell title={mode === 'single' ? 'একক নৌকা ল্যাব' : '২টি নৌকার রেস ল্যাব'}>
        <RiverCanvas
          mode={mode}
          d={d}
          u={u}
          v={v}
          alphaDeg={alphaDeg}
          playing={playing}
          simTime={simTime}
          onTick={handleTick}
          isDark={isDark}
        />

        {/* Time scrubber slider */}
        <div className="mt-2 space-y-1">
          <div className="flex justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-300">
            <span>যাত্রা শুরু (0s)</span>
            <span>সময় স্ক্রাবার: {formatNum(simTime, 1)}s / {formatNum(maxTime, 1)}s</span>
            <span>ওপার (প্যারালাল)</span>
          </div>
          <input
            type="range"
            min={0}
            max={Math.max(1, maxTime)}
            step={0.1}
            value={simTime}
            onChange={(e) => {
              setPlaying(false);
              setSimTime(Number(e.target.value));
            }}
            className="h-2 w-full cursor-pointer accent-sky-600"
          />
        </div>

        <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2">
          {readouts.map((item) => (
            <div key={item.label} className="glass-subtle min-w-0 rounded-xl px-2 py-1.5 text-center sm:px-3 sm:py-2">
              <p className="truncate text-[10px] font-medium text-slate-700 dark:text-slate-200">{item.label}</p>
              <p className={`mt-0.5 font-mono text-xs font-bold tabular-nums sm:text-sm ${item.toneClass}`}>
                {item.value} <span className="text-[10px] font-normal text-slate-700 dark:text-slate-200">{item.unit}</span>
              </p>
            </div>
          ))}
        </div>
      </StickyCanvasShell>

      {presetWarning && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/35 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>{presetWarning}</span>
        </div>
      )}

      {/* Controls */}
      <div className="glass-card space-y-4 rounded-2xl p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-700"
            >
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{playing ? 'বিরতি' : 'চালান'}</span>
            </button>
            <button
              type="button"
              onClick={() => resetCrossing(true)}
              className="glass-subtle inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>রিসেট</span>
            </button>
          </div>
        </div>

        {mode === 'single' && (
          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={applyShortestDistance}
              className="min-h-[40px] rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-left text-xs font-bold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800/60 dark:bg-emerald-950/30 dark:text-emerald-200"
            >
              ন্যূনতম দূরত্বে (সোজাসুজি) পারাপার
            </button>
            <button
              type="button"
              onClick={applyShortestTime}
              className="min-h-[40px] rounded-xl border border-sky-200 bg-sky-50/70 px-3 py-2 text-left text-xs font-bold text-sky-800 hover:bg-sky-100 dark:border-sky-800/60 dark:bg-sky-950/30 dark:text-sky-200"
            >
              ন্যূনতম সময়ে পারাপার (α = 90°)
            </button>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">নদীর প্রস্থ (d): {d} m</span>
            <input type="range" min={100} max={1000} step={20} value={d} onChange={(e) => applyParamChange(setD, Number(e.target.value))} className="h-2.5 w-full cursor-pointer accent-indigo-600" />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">স্রোতের বেগ (u): {u} m/s</span>
            <input type="range" min={0} max={15} step={0.5} value={u} onChange={(e) => applyParamChange(setU, Number(e.target.value))} className="h-2.5 w-full cursor-pointer accent-emerald-600" />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">নৌকার বেগ (v): {v} m/s</span>
            <input type="range" min={2} max={20} step={0.5} value={v} onChange={(e) => applyParamChange(setV, Number(e.target.value))} className="h-2.5 w-full cursor-pointer accent-sky-600" />
          </label>
          {mode === 'single' && (
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">স্রোতের সাথে কোণ (α): {formatNum(alphaDeg, 1)}°</span>
              <input type="range" min={0} max={180} step={0.5} value={alphaDeg} onChange={(e) => applyParamChange(setAlphaDeg, Number(e.target.value))} className="h-2.5 w-full cursor-pointer accent-amber-500" />
            </label>
          )}
        </div>
      </div>

      {/* Mini Lab Challenge */}
      <div
        className={`flex flex-col gap-2.5 rounded-2xl border p-3.5 text-xs sm:flex-row sm:items-center sm:justify-between sm:text-sm ${
          challengeSolved
            ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/35 dark:text-emerald-200'
            : 'border-amber-200 bg-amber-50/75 text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/25 dark:text-amber-200'
        }`}
      >
        <div className="flex items-start gap-2.5">
          {challengeSolved ? (
            <Trophy className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <Target className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          )}
          <div>
            <p className="font-bold">
              {challengeSolved ? 'চ্যালেঞ্জ সফল! (+20 XP অর্জিত)' : 'মিনি ল্যাব চ্যালেঞ্জ (+10 XP):'}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed">
              স্রোতের বেগ <strong>6 m/s</strong> ও নৌকার বেগ <strong>10 m/s</strong> রেখে নৌকাটিকে ঠিক A বিন্দুতে পৌঁছে দাও!
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={startChallenge}
          className="min-h-[38px] shrink-0 rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-200"
        >
          চ্যালেঞ্জ লোড করুন
        </button>
      </div>
    </div>
  );
}

function DerivationTab() {
  const steps = [
    { num: '১', title: 'নদী পারাপারের সময় (t)', latex: 't = \\frac{d}{v\\sin\\alpha}' },
    { num: '২', title: 'ন্যূনতম সময়ে পারাপার', latex: 't_{\\min} = \\frac{d}{v} \\quad (\\alpha = 90^\\circ)' },
    { num: '৩', title: 'ন্যূনতম দূরত্বে সোজাসুজি পারাপার', latex: '\\cos\\alpha = -\\frac{u}{v}' },
  ];

  return (
    <div className="space-y-3">
      <FormulaRenderer latex="t = \frac{d}{v\sin\alpha} | \cos\alpha = -\frac{u}{v}" label="নদী ও নৌকা সূত্রাবলী" />
      <div className="space-y-3">
        {steps.map((s) => (
          <div key={s.num} className="glass-card rounded-2xl p-3.5">
            <h4 className="text-xs font-bold text-slate-900 dark:text-white mb-2">{s.title}</h4>
            <FormulaRenderer latex={s.latex} label="" className="py-2" />
          </div>
        ))}
      </div>
    </div>
  );
}

function WhyHowTab() {
  const [openIdx, setOpenIdx] = useState(0);
  const items = [
    { q: '৯০° কোণে চালালে সবচেয়ে কম সময়ে ওপারে পৌঁছানো যায় কেন?', a: 'vì sin α এর মান ৯০° তে সর্বোচ্চ (১) হয়, ফলে পারাপারের সময় সর্বনিম্ন হয়।' },
    { q: 'স্রোতের বেগ নৌকার চেয়ে বেশি হলে সোজা পার হওয়া যায় না কেন?', a: 'cos α = −u/v সমীকরণে u ≥ v হলে মানের অনুপাত ১ এর বেশি হয়, যা ত্রিকোণমিতিকভাবে অসম্ভব।' },
    { q: 'সাঁতার কেটে নদী পার হওয়ার সময় কোন কোণে যাওয়া বুদ্ধিমানের কাজ?', a: 'গন্তব্য সোজা রাখতে উজানের দিকে নির্দিষ্ট কোণে সাঁতার কাটতে হয়।' },
  ];

  return (
    <div className="space-y-3">
      {items.map((item, idx) => (
        <div key={item.q} className="glass-card overflow-hidden rounded-2xl">
          <button type="button" onClick={() => setOpenIdx(openIdx === idx ? -1 : idx)} className="flex w-full items-center justify-between p-4 text-xs font-bold text-slate-900 dark:text-white">
            <span>{item.q}</span>
            <ChevronDown className="h-4 w-4" />
          </button>
          {openIdx === idx && <div className="border-t border-slate-200 p-4 text-xs dark:border-white/10 dark:text-slate-300">{item.a}</div>}
        </div>
      ))}
    </div>
  );
}

function PracticalTab() {
  return (
    <div className="glass-card rounded-2xl p-4 text-xs text-slate-700 dark:text-slate-300">
      <PracticalStepHeader step={1} title="পরীক্ষামূলক নির্দেশিকা" hint="কোণ α পরিবর্তন করে সময় ও সরণ পর্যবেক্ষণ করুন।" />
      <p className="mt-2">সিমুলেশন মোড থেকে কোণ পরিবর্তন করে ছক পূরণ করুন।</p>
    </div>
  );
}

function ApplicationTab() {
  const apps = [
    { icon: Ship, title: 'ফেরি পারাপার ও নৌচালনা', tag: 'সোজাসুজি পারাপার', accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300', desc: 'খরস্রোতা নদীতে ফেরি চালকেরা সঠিক কোণ হিসাব করে ঘাট পার হন।' },
    { icon: Waves, title: 'উদ্ধার অভিযান', tag: 'ন্যূনতম সময়', accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300', desc: 'জরুরি উদ্ধার কাজে দ্রুততম সময়ে পৌঁছাতে লম্বভাবে চালনা করা হয়।' },
    { icon: Plane, title: 'জাহাজের কোর্স নির্ধারণ', tag: 'আপেক্ষিক বেগ', accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300', desc: 'সমুদ্রে স্রোত ও বাতাসের বিপরীতে সঠিক গন্তব্যে পৌঁছানো।' },
    { icon: Waves, title: 'উদ্ধার অভিযান', tag: 'ন্যূনতম সময়', accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300', desc: 'জরুরি উদ্ধার কাজে দ্রুততম সময়ে পৌঁছাতে লম্বভাবে চালনা করা হয়।' },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {apps.map((app) => {
        const Icon = app.icon;
        return (
          <div key={app.title} className="glass-card flex flex-col rounded-2xl p-3.5">
            <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${app.accent}`}>
              <Icon className="h-5 w-5" />
            </div>
            <h3 className="font-display mt-3 text-base font-bold text-slate-900 dark:text-white">{app.title}</h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">{app.desc}</p>
          </div>
        );
      })}
    </div>
  );
}

export function RiverBoatKinematicsLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
