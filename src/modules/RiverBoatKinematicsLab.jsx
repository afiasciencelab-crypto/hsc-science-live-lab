import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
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
  const resultantAngleDeg = w > 1e-5 ? Math.atan2(vy, vx) * RAD : 0;
  const straightPossible = v > u && u >= 0;
  const straightAlphaDeg = straightPossible ? Math.acos(-u / v) * RAD : null;
  return { vx, vy, w, canCross, time, drift, resultantAngleDeg, straightPossible, straightAlphaDeg };
}

function drawVectorArrow(ctx, x1, y1, x2, y2, color, width = 2.6, label = '', labelOffset = 13) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 4) return;
  const ang = Math.atan2(dy, dx);
  const head = Math.min(10, Math.max(6.5, len * 0.22));
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2 - Math.cos(ang) * head * 0.65, y2 - Math.sin(ang) * head * 0.65);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(ang - Math.PI / 6.5), y2 - head * Math.sin(ang - Math.PI / 6.5));
  ctx.lineTo(x2 - head * Math.cos(ang + Math.PI / 6.5), y2 - head * Math.sin(ang + Math.PI / 6.5));
  ctx.closePath();
  ctx.fill();

  if (label) {
    ctx.font = '700 10.5px "IBM Plex Mono", "Hind Siliguri", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const mx = (x1 + x2) * 0.5 - Math.sin(ang) * labelOffset;
    const my = (y1 + y2) * 0.5 + Math.cos(ang) * labelOffset;
    ctx.fillStyle = 'rgba(15,23,42,0.75)';
    const tw = ctx.measureText(label).width;
    ctx.beginPath();
    ctx.roundRect?.(mx - tw * 0.5 - 3, my - 7, tw + 6, 14, 4);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(label, mx, my);
  }
  ctx.restore();
}

function RiverCanvas({ d, u, v, alphaDeg, playing, simTime, onTick, isDark }) {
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

    const renderFrame = (ts) => {
      const rect = wrapper.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(290, Math.round(rect.width));
      const h = Math.max(255, Math.round(rect.height));

      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      const lastTs = simRef.current.lastTs || ts;
      const dtReal = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
      simRef.current.lastTs = ts;

      // Advance ripple phase continuously based on current u
      simRef.current.ripplePhase += dtReal * (18 + u * 8.5);

      // Advance simulation time scaled so a typical crossing takes ~6–8s real time
      if (simRef.current.playing && kin.canCross) {
        const simSpeed = Math.max(1, d / 55);
        const nextT = simRef.current.simTime + dtReal * simSpeed;
        if (nextT >= kin.time) {
          simRef.current.simTime = kin.time;
          onTick(kin.time, true);
        } else {
          simRef.current.simTime = nextT;
          onTick(nextT, false);
        }
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);

      const bankH = 38;
      const riverTop = bankH;
      const riverBot = h - bankH;
      const riverH = riverBot - riverTop;
      const scaleY = riverH / d;
      // Keep horizontal world scale proportional to river width with generous view on both sides
      const worldSpanX = d * (w / Math.max(1, riverH));
      const originX = w * 0.42;
      const scaleX = w / worldSpanX;

      const worldToScreen = (wx, wy) => ({
        x: originX + wx * scaleX,
        y: riverBot - wy * scaleY,
      });

      // Banks (top & bottom grassy shore)
      const topBankGrad = ctx.createLinearGradient(0, 0, 0, riverTop);
      topBankGrad.addColorStop(0, isDark ? '#14532d' : '#15803d');
      topBankGrad.addColorStop(0.85, isDark ? '#166534' : '#22c55e');
      topBankGrad.addColorStop(1, isDark ? '#78350f' : '#d6b485');
      ctx.fillStyle = topBankGrad;
      ctx.fillRect(0, 0, w, riverTop);

      const botBankGrad = ctx.createLinearGradient(0, riverBot, 0, h);
      botBankGrad.addColorStop(0, isDark ? '#78350f' : '#d6b485');
      botBankGrad.addColorStop(0.15, isDark ? '#166534' : '#22c55e');
      botBankGrad.addColorStop(1, isDark ? '#14532d' : '#15803d');
      ctx.fillStyle = botBankGrad;
      ctx.fillRect(0, riverBot, w, bankH);

      // River water
      const waterGrad = ctx.createLinearGradient(0, riverTop, 0, riverBot);
      waterGrad.addColorStop(0, isDark ? '#0c4a6e' : '#0284c7');
      waterGrad.addColorStop(0.5, isDark ? '#075985' : '#0ea5e9');
      waterGrad.addColorStop(1, isDark ? '#0c4a6e' : '#0369a1');
      ctx.fillStyle = waterGrad;
      ctx.fillRect(0, riverTop, w, riverH);

      // Animated water ripples flowing left -> right
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, riverTop, w, riverH);
      ctx.clip();
      ctx.strokeStyle = isDark ? 'rgba(186,230,253,0.18)' : 'rgba(255,255,255,0.32)';
      ctx.lineWidth = 1.4;
      const rows = 7;
      for (let r = 0; r < rows; r += 1) {
        const ry = riverTop + ((r + 0.5) / rows) * riverH;
        const offset = (simRef.current.ripplePhase + r * 37) % 64;
        for (let rx = -64 + offset; rx < w + 64; rx += 64) {
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.quadraticCurveTo(rx + 12, ry - 2.5, rx + 24, ry);
          ctx.quadraticCurveTo(rx + 36, ry + 2.5, rx + 44, ry);
          ctx.stroke();
        }
      }

      // Faint current arrows on background
      if (u > 0.2) {
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 1.2;
        for (let row = 0; row < 2; row += 1) {
          const ay = riverTop + (row === 0 ? 0.3 : 0.72) * riverH;
          for (let ax = 30; ax < w - 20; ax += 110) {
            ctx.beginPath();
            ctx.moveTo(ax, ay);
            ctx.lineTo(ax + 24, ay);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(ax + 24, ay);
            ctx.lineTo(ax + 18, ay - 3.5);
            ctx.lineTo(ax + 18, ay + 3.5);
            ctx.closePath();
            ctx.fill();
          }
        }
      }
      ctx.restore();

      // Bank labels and points O & A
      const ptO = worldToScreen(0, 0);
      const ptA = worldToScreen(0, d);

      // Vertical reference line O -> A
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(ptO.x, ptO.y);
      ctx.lineTo(ptA.x, ptA.y);
      ctx.stroke();
      ctx.restore();

      // Width indicator d
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.font = '700 10px "IBM Plex Mono", "Hind Siliguri", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`d = ${d} m`, ptO.x + 6, (ptO.y + ptA.y) * 0.5);

      // Predicted landing point B & drift highlight
      if (kin.canCross) {
        const ptB = worldToScreen(kin.drift, d);
        const clampedBX = Math.max(12, Math.min(w - 12, ptB.x));

        // Full predicted trajectory dashed line
        ctx.save();
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = 'rgba(251,113,133,0.65)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(ptO.x, ptO.y);
        ctx.lineTo(ptB.x, ptB.y);
        ctx.stroke();
        ctx.restore();

        // Drift bracket along top bank between A and B
        if (Math.abs(ptB.x - ptA.x) > 4 && Math.abs(ptB.x - ptA.x) < w) {
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(ptA.x, riverTop - 4);
          ctx.lineTo(clampedBX, riverTop - 4);
          ctx.stroke();

          ctx.fillStyle = '#fef08a';
          ctx.font = '700 10px "IBM Plex Mono", "Hind Siliguri", sans-serif';
          ctx.textAlign = 'center';
          const midX = Math.max(38, Math.min(w - 38, (ptA.x + clampedBX) * 0.5));
          ctx.fillText(`x = ${formatNum(Math.abs(kin.drift), 1)}m`, midX, riverTop - 13);
        }

        // Landing flag B
        if (ptB.x > -20 && ptB.x < w + 20) {
          ctx.fillStyle = '#f43f5e';
          ctx.beginPath();
          ctx.arc(ptB.x, ptB.y, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.font = '700 10px "IBM Plex Mono", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('B', ptB.x, ptB.y - 11);
        }
      }

      // Draw O and A markers
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(ptO.x, ptO.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '700 11px "IBM Plex Mono", "Hind Siliguri", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('O (যাত্রা)', ptO.x, ptO.y + 18);

      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.arc(ptA.x, ptA.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillText('A (সোজাসুজি)', ptA.x, ptA.y - 23);

      // Boat current position
      const tCur = Math.min(simRef.current.simTime, kin.canCross ? kin.time : 8);
      const boatWx = kin.vx * tCur;
      const boatWy = kin.vy * tCur;
      const boatPtRaw = worldToScreen(boatWx, boatWy);
      const boatX = Math.max(18, Math.min(w - 18, boatPtRaw.x));
      const boatY = Math.max(riverTop + 8, Math.min(riverBot - 8, boatPtRaw.y));

      // Dotted trail behind boat
      if (tCur > 0.05) {
        ctx.save();
        ctx.setLineDash([3, 4]);
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(ptO.x, ptO.y);
        ctx.lineTo(boatPtRaw.x, boatPtRaw.y);
        ctx.stroke();
        ctx.restore();
      }

      // Draw boat hull rotated along heading angle α (pointing relative to river)
      ctx.save();
      ctx.translate(boatX, boatY);
      ctx.rotate(-alphaDeg * DEG);
      // Hull shape pointing along +X before rotation
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(15, 0);
      ctx.quadraticCurveTo(6, -8, -12, -7);
      ctx.lineTo(-14, 0);
      ctx.lineTo(-12, 7);
      ctx.quadraticCurveTo(6, 8, 15, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Boat cabin stripe
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.roundRect?.(-5, -3.5, 9, 7, 2);
      ctx.fill();
      ctx.restore();

      // Vector arrows from boat center
      const vScale = Math.min(4.2, Math.max(2.2, riverH / 52));
      if (u > 0.2) {
        drawVectorArrow(ctx, boatX, boatY, boatX + u * vScale, boatY, '#34d399', 2.4, `u=${u}`, -13);
      }
      drawVectorArrow(
        ctx,
        boatX,
        boatY,
        boatX + v * Math.cos(alphaDeg * DEG) * vScale,
        boatY - v * Math.sin(alphaDeg * DEG) * vScale,
        '#38bdf8',
        2.6,
        `v=${v}`,
        14
      );
      if (kin.w > 0.2) {
        drawVectorArrow(
          ctx,
          boatX,
          boatY,
          boatX + kin.vx * vScale,
          boatY - kin.vy * vScale,
          '#fb7185',
          3,
          `w=${formatNum(kin.w, 1)}`,
          -14
        );
      }

      // Current direction label top-left inside water
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.font = '700 10px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`স্রোত u = ${u} m/s →`, 10, riverTop + 15);

      ctx.restore();

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [d, u, v, alphaDeg, isDark, onTick]);

  return (
    <div
      ref={wrapperRef}
      className="relative h-[255px] w-full overflow-hidden rounded-2xl border border-slate-200 bg-sky-900 dark:border-slate-700 sm:h-[305px]"
    >
      <canvas
        ref={canvasRef}
        className="block h-full w-full"
        aria-label="নদী ও নৌকার আপেক্ষিক বেগ সিমুলেশন"
      />
    </div>
  );
}

function SimulationTab() {
  const isDark = useIsDarkMode();
  const [d, setD] = useState(400);
  const [u, setU] = useState(4);
  const [v, setV] = useState(10);
  const [alphaDeg, setAlphaDeg] = useState(90);
  const [playing, setPlaying] = useState(true);
  const [simTime, setSimTime] = useState(0);
  const [presetWarning, setPresetWarning] = useState('');

  const kin = useMemo(() => calcRiverKinematics(d, u, v, alphaDeg), [d, u, v, alphaDeg]);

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
      setPresetWarning(
        `সতর্কতা: এখানে স্রোতের বেগ (u = ${u} m/s) ≥ নৌকার বেগ (v = ${v} m/s)! তাই cos α = −u/v ≤ −1, কোনো বাস্তব কোণেই সোজাসুজি বিপরীত বিন্দু A-তে পৌঁছানো সম্ভব নয়। নৌকার বেগ u থেকে বাড়ান।`
      );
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
    setD(400);
    setU(6);
    setV(10);
    setAlphaDeg(90);
    resetCrossing(false);
  };

  const challengeSolved =
    Math.abs(u - 6) < 0.05 &&
    Math.abs(v - 10) < 0.05 &&
    kin.canCross &&
    Math.abs(kin.drift) <= 8;

  const driftLabel = !kin.canCross
    ? 'অসীম'
    : Math.abs(kin.drift) < 1
      ? '০ (সোজাসুজি)'
      : `${formatNum(Math.abs(kin.drift), 1)} (${kin.drift > 0 ? 'ডানে' : 'বামে'})`;

  const readouts = [
    {
      label: 'পারাপারের সময় (t)',
      value: kin.canCross ? formatNum(kin.time, 2) : '∞',
      unit: kin.canCross ? 's' : '',
      toneClass: 'text-sky-600 dark:text-sky-400',
    },
    {
      label: 'আনুভূমিক সরণ (x)',
      value: driftLabel,
      unit: kin.canCross && Math.abs(kin.drift) >= 1 ? 'm' : '',
      toneClass:
        kin.canCross && Math.abs(kin.drift) < 2
          ? 'text-emerald-600 dark:text-emerald-400'
          : 'text-amber-600 dark:text-amber-400',
    },
    {
      label: 'লব্ধি বেগ (w)',
      value: formatNum(kin.w, 2),
      unit: 'm/s',
      toneClass: 'text-rose-600 dark:text-rose-400',
    },
    {
      label: 'বর্তমান সময়',
      value: formatNum(simTime, 1),
      unit: 's',
      toneClass: 'text-indigo-600 dark:text-indigo-400',
    },
  ];

  return (
    <div className="space-y-4">
      <GuidedBanner text="নদীর প্রস্থ d, স্রোত u, নৌকার বেগ v ও কোণ α পরিবর্তন করে দেখুন নৌকা কীভাবে বিপরীত পাড়ে পৌঁছায়। 'কী হবে যদি...' বাটনে চাপ দিয়ে সোজাসুজি ও দ্রুততম পারাপার তুলনা করুন।" />

      <div className="space-y-3">
        <RiverCanvas
          d={d}
          u={u}
          v={v}
          alphaDeg={alphaDeg}
          playing={playing}
          simTime={simTime}
          onTick={handleTick}
          isDark={isDark}
        />

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {readouts.map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-center dark:border-slate-700 dark:bg-slate-800/80"
            >
              <p className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {item.label}
              </p>
              <p className={`mt-0.5 font-mono text-xs font-bold tabular-nums sm:text-sm ${item.toneClass}`}>
                {item.value}
                {item.unit ? (
                  <span className="ml-1 text-[10px] font-normal text-slate-500 dark:text-slate-400">
                    {item.unit}
                  </span>
                ) : null}
              </p>
            </div>
          ))}
        </div>
      </div>

      {!kin.canCross && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-900 dark:border-rose-800/70 dark:bg-rose-950/35 dark:text-rose-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
          <span>
            নৌকা স্রোতের সমান্তরালে (α = {alphaDeg}°) চলছে—উল্লম্ব উপাংশ v sinα = 0 হওয়ায় কখনোই অপর পাড়ে পৌঁছানো সম্ভব নয়!
          </span>
        </div>
      )}

      {presetWarning && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/35 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>{presetWarning}</span>
        </div>
      )}

      {/* Controls immediately below Canvas */}
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                if (!playing && kin.canCross && simTime >= kin.time - 0.05) {
                  setSimTime(0);
                }
                setPlaying((p) => !p);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-700"
            >
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{playing ? 'বিরতি' : 'চালান'}</span>
            </button>
            <button
              type="button"
              onClick={() => resetCrossing(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>রিসেট</span>
            </button>
          </div>
          <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-emerald-400" /> u (স্রোত)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-sky-400" /> v (নৌকা)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-rose-400" /> w (লব্ধি)
            </span>
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
            কী হবে যদি… (What-If Presets)
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={applyShortestDistance}
              className="min-h-[40px] rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-left text-xs font-bold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800/60 dark:bg-emerald-950/30 dark:text-emerald-200 dark:hover:bg-emerald-950/50"
            >
              ন্যূনতম দূরত্বে (সোজাসুজি) পারাপার
            </button>
            <button
              type="button"
              onClick={applyShortestTime}
              className="min-h-[40px] rounded-xl border border-sky-200 bg-sky-50/70 px-3 py-2 text-left text-xs font-bold text-sky-800 hover:bg-sky-100 dark:border-sky-800/60 dark:bg-sky-950/30 dark:text-sky-200 dark:hover:bg-sky-950/50"
            >
              ন্যূনতম সময়ে পারাপার (α = 90°)
            </button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>নদীর প্রস্থ (d)</span>
              <span className="font-mono text-indigo-600 dark:text-indigo-400">{d} m</span>
            </div>
            <input
              type="range"
              min={100}
              max={1000}
              step={20}
              value={d}
              onChange={(e) => applyParamChange(setD, Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-indigo-600"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>স্রোতের বেগ (u)</span>
              <span className="font-mono text-emerald-600 dark:text-emerald-400">{u} m/s</span>
            </div>
            <input
              type="range"
              min={0}
              max={15}
              step={0.5}
              value={u}
              onChange={(e) => applyParamChange(setU, Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-emerald-600"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>নৌকার বেগ (v)</span>
              <span className="font-mono text-sky-600 dark:text-sky-400">{v} m/s</span>
            </div>
            <input
              type="range"
              min={2}
              max={20}
              step={0.5}
              value={v}
              onChange={(e) => applyParamChange(setV, Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-sky-600"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>স্রোতের সাথে কোণ (α)</span>
              <span className="font-mono text-amber-600 dark:text-amber-400">{formatNum(alphaDeg, 1)}°</span>
            </div>
            <input
              type="range"
              min={0}
              max={180}
              step={0.5}
              value={alphaDeg}
              onChange={(e) => applyParamChange(setAlphaDeg, Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-amber-500"
            />
          </label>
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
              {challengeSolved
                ? `সাবাশ! সঠিক কোণ α ≈ ${formatNum(alphaDeg, 1)}° খুঁজে পেয়ে ঠিক A বিন্দুতে পৌঁছেছেন ✓`
                : 'মিনি ল্যাব চ্যালেঞ্জ:'}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed">
              স্রোতের বেগ <strong>6 m/s</strong> এবং নৌকার বেগ <strong>10 m/s</strong> হলে নৌকাটিকে ঠিক সোজাসুজি বিপরীত পাড়ে (<strong>A বিন্দুতে</strong>) পৌঁছে দাও।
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
    {
      num: '১',
      title: 'বেগের লব্ধি ও উপাংশ বিভাজন',
      desc: 'স্রোতের বেগ u কে আনুভূমিক (+X) অক্ষ এবং নদীর প্রস্থ d কে উল্লম্ব (+Y) অক্ষ ধরলে নৌকার লব্ধি বেগ w এর দুটি উপাংশ পাওয়া যায়।',
      latex: 'w_x = u + v\\cos\\alpha | w_y = v\\sin\\alpha',
    },
    {
      num: '২',
      title: 'নদী পারাপারের সময় (t)',
      desc: 'নদী পার হতে কেবল উল্লম্ব উপাংশ w_y ভূমিকা রাখে; তাই প্রস্থ d অতিক্রমের সময়:',
      latex: 't = \\frac{d}{v\\sin\\alpha}',
    },
    {
      num: '৩',
      title: 'ন্যূনতম সময়ে পারাপার',
      desc: 'sin α এর সর্বোচ্চ মান 1 (অর্থাৎ α = 90°) হলে পারাপারের সময় সর্বনিম্ন হয়।',
      latex: 't_{\\min} = \\frac{d}{v} | \\alpha = 90^\\circ',
    },
    {
      num: '৪',
      title: 'ন্যূনতম দূরত্বে (সোজাসুজি) পারাপার',
      desc: 'আনুভূমিক সরণ x = 0 হতে হলে w_x = 0 হতে হবে। এটি কেবল তখনই সম্ভব যখন v > u।',
      latex: 'u + v\\cos\\alpha = 0 \\implies \\cos\\alpha = -\\frac{u}{v} \\implies \\alpha = \\cos^{-1}\\left(-\\frac{u}{v}\\right)',
    },
    {
      num: '৫',
      title: 'আনুভূমিক সরণ ও লব্ধি বেগ',
      desc: 'অপর পাড়ে পৌঁছানোর পর A বিন্দু থেকে ডানে বা বামে সরণ x এবং লব্ধি বেগের মান w:',
      latex: 'x = (u + v\\cos\\alpha)\\cdot t | w = \\sqrt{u^2 + v^2 + 2uv\\cos\\alpha}',
    },
  ];

  return (
    <div className="space-y-3">
      <FormulaRenderer
        latex="t = \frac{d}{v\sin\alpha} | x = (u + v\cos\alpha)t | \cos\alpha = -\frac{u}{v}"
        label="নদী ও নৌকার মূল সূত্রসমূহ"
      />
      <div className="space-y-3">
        {steps.map((s) => (
          <div
            key={s.num}
            className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="mb-2 flex items-center gap-2">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-sky-100 text-xs font-bold text-sky-800 dark:bg-sky-500/20 dark:text-sky-200">
                {s.num}
              </span>
              <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 sm:text-sm">
                {s.title}
              </h4>
            </div>
            <p className="mb-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {s.desc}
            </p>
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
      q: 'সোজাসুজি পার হতে নৌকাকে স্রোতের বিপরীতে কোণ করে চালাতে হয় কেন?',
      a: 'স্রোত নৌকাকে সবসময় ভাটির দিকে (ডানে) ঠেলতে থাকে। তাই নৌকাকে উজানের দিকে (α > 90°) চালালে এর আনুভূমিক উপাংশ v cosα ঋণাত্মক হয়ে স্রোতের বেগ u কে বাতিল করে দেয়; ফলে লব্ধি বেগ ঠিক বিপরীত বিন্দু A বরাবর খাড়া থাকে।',
    },
    {
      q: 'স্রোতের বেগ নৌকার বেগের সমান বা বেশি (u ≥ v) হলে সোজাসুজি পার হওয়া অসম্ভব কেন?',
      a: 'সোজাসুজি পার হওয়ার শর্ত হলো cos α = −u/v। কিন্তু ত্রিকোণমিতিতে cos α এর মান কখনো −1 এর চেয়ে ছোট হতে পারে না। তাই u ≥ v হলে নৌকা যতই উজানে ঘোরানো হোক না কেন, স্রোতকে পুরোপুরি বাতিল করা যায় না।',
    },
    {
      q: 'ন্যূনতম সময়ে পারাপারের জন্য ঠিক α = 90° কোণই সেরা কেন?',
      a: 'পারাপারের সময় t = d / (v sinα)। এখানে d এবং v স্থির থাকলে t তখনই সর্বনিম্ন হবে যখন sin α সর্বোচ্চ (= 1) হয়। অর্থাৎ α = 90° কোণে চালালে নৌকার পুরো বেগ নদী পার হওয়ার কাজে ব্যয় হয়—যদিও স্রোত নৌকাকে ভাটিতে সরিয়ে নেবে।',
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
              aria-expanded={isOpen}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-xs font-bold text-slate-900 hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-slate-800/70 sm:text-sm"
            >
              <span>{item.q}</span>
              {isOpen ? (
                <ChevronDown className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
              ) : (
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              )}
            </button>
            {isOpen && (
              <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-3 text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-300 sm:text-sm">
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
  const dFixed = 400;
  const uFixed = 6;
  const vFixed = 10;
  const [alpha, setAlpha] = useState(90);
  const [rows, setRows] = useState(() =>
    [60, 90, 127].map((a, idx) => ({
      id: idx + 1,
      a,
      ...calcRiverKinematics(dFixed, uFixed, vFixed, a),
    }))
  );

  const cur = calcRiverKinematics(dFixed, uFixed, vFixed, alpha);

  const addReading = () => {
    setRows((prev) =>
      [...prev.filter((r) => r.a !== alpha), { id: Date.now(), a: alpha, ...cur }].sort(
        (x, y) => x.a - y.a
      )
    );
  };

  const svgW = 460;
  const svgH = 220;
  const padL = 48;
  const padR = 16;
  const padT = 18;
  const padB = 38;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const mapX = (a) => padL + ((a - 30) / 120) * plotW;
  const mapY = (t) => padT + plotH - (Math.min(100, t) / 100) * plotH;

  const theoryPts = Array.from({ length: 49 }, (_, i) => {
    const a = 30 + i * 2.5;
    const t = calcRiverKinematics(dFixed, uFixed, vFixed, a).time;
    return `${mapX(a)},${mapY(t)}`;
  }).join(' ');

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <PracticalStepHeader
          step={1}
          title="কোণ α পরিবর্তন করে সময় t ও সরণ x রেকর্ড করুন"
          hint={`স্থির মান: d = ${dFixed} m, u = ${uFixed} m/s, v = ${vFixed} m/s`}
        />
        <label className="block max-w-md space-y-1">
          <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
            <span>স্রোতের সাথে কোণ (α)</span>
            <span className="font-mono text-sky-600 dark:text-sky-400">
              {alpha}° → t = {formatNum(cur.time, 1)} s, x = {formatNum(cur.drift, 1)} m
            </span>
          </div>
          <input
            type="range"
            min={30}
            max={150}
            step={5}
            value={alpha}
            onChange={(e) => setAlpha(Number(e.target.value))}
            className="h-2.5 w-full cursor-pointer accent-sky-600"
          />
        </label>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={addReading}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-700"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>রিডিং নিন</span>
          </button>
          <button
            type="button"
            onClick={() => setRows([])}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 dark:border-rose-900/60 dark:bg-rose-500/10 dark:text-rose-300"
          >
            সব মুছুন
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <PracticalStepHeader
          step={2}
          title="পর্যবেক্ষণ ছক (α, t, x)"
          hint={`মোট ${toBengaliNumber(rows.length)}টি রিডিং সংরক্ষিত`}
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[330px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400">
                <th className="py-2 pr-2">#</th>
                <th className="py-2 pr-2">কোণ α (°)</th>
                <th className="py-2 pr-2">সময় t (s)</th>
                <th className="py-2 pr-2">সরণ x (m)</th>
                <th className="py-2 text-right">মুছুন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums dark:divide-slate-800">
              {rows.map((r, i) => (
                <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                  <td className="py-2 pr-2">{i + 1}</td>
                  <td className="py-2 pr-2 font-bold text-amber-600 dark:text-amber-400">{r.a}°</td>
                  <td className="py-2 pr-2 font-bold text-sky-600 dark:text-sky-400">
                    {formatNum(r.time, 2)}
                  </td>
                  <td className="py-2 pr-2">
                    {formatNum(r.drift, 1)} {Math.abs(r.drift) < 5 ? '(প্রায় ০)' : r.drift > 0 ? '(ডানে)' : '(বামে)'}
                  </td>
                  <td className="py-2 text-right">
                    <button
                      type="button"
                      aria-label="রিডিং মুছুন"
                      onClick={() => setRows((p) => p.filter((x) => x.id !== r.id))}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <PracticalStepHeader
          step={3}
          title="কোণ α বনাম পারাপারের সময় t লেখচিত্র"
          hint="α = 90° বিন্দুতে সময় সর্বনিম্ন (t_min = d/v = 40 s)।"
        />
        <div className="overflow-x-auto">
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="h-auto w-full min-w-[300px]">
            {[20, 40, 60, 80, 100].map((vTick) => (
              <g key={vTick}>
                <line
                  x1={padL}
                  y1={mapY(vTick)}
                  x2={svgW - padR}
                  y2={mapY(vTick)}
                  stroke={isDark ? '#334155' : '#e2e8f0'}
                />
                <text
                  x={padL - 6}
                  y={mapY(vTick) + 3}
                  textAnchor="end"
                  fontSize="9"
                  fill={isDark ? '#94a3b8' : '#64748b'}
                >
                  {vTick}s
                </text>
              </g>
            ))}
            {[30, 60, 90, 120, 150].map((aTick) => (
              <text
                key={aTick}
                x={mapX(aTick)}
                y={padT + plotH + 14}
                textAnchor="middle"
                fontSize="9"
                fill={isDark ? '#94a3b8' : '#64748b'}
              >
                {aTick}°
              </text>
            ))}
            <polyline
              fill="none"
              stroke="#0ea5e9"
              strokeWidth="2.2"
              strokeDasharray="5 4"
              points={theoryPts}
            />
            {rows.map((r) => (
              <circle
                key={r.id}
                cx={mapX(r.a)}
                cy={mapY(r.time)}
                r="4.5"
                fill="#f43f5e"
                stroke={isDark ? '#0f172a' : '#fff'}
                strokeWidth="1.5"
              />
            ))}
            <text
              x={padL + plotW / 2}
              y={svgH - 6}
              textAnchor="middle"
              fontSize="10"
              fontWeight="600"
              fill={isDark ? '#e2e8f0' : '#1e293b'}
            >
              স্রোতের সাথে কোণ α (°)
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
      icon: Ship,
      title: 'ফেরি ও নৌ-চলাচল নেভিগেশন',
      tag: 'সোজাসুজি পারাপার',
      accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'পদ্মা বা মেঘনার মতো খরস্রোতা নদীতে ফেরি চালকেরা স্রোতের বেগ হিসাব করে নৌকা উজানের দিকে নির্দিষ্ট কোণে ঘুরিয়ে চালান যাতে ঘাট মিস না হয়।',
    },
    {
      icon: Waves,
      title: 'উদ্ধার অভিযান ও সাঁতার কৌশল',
      tag: 'ন্যূনতম সময়',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'দ্রুত নদী পার হতে হলে সাঁতারুরা স্রোতের সাথে লম্বভাবে (৯০°) সাঁতার কাটেন এবং ভাটিতে সরণ মেনে নিয়ে সবচেয়ে কম সময়ে ওপারে পৌঁছান।',
    },
    {
      icon: Plane,
      title: 'বিমানের পার্শ্ববাতাস (Crosswind) সংশোধন',
      tag: 'আপেক্ষিক বেগ',
      accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      desc: 'নৌকা ও স্রোতের মতোই আকাশে বিমানকে পার্শ্ববাতাস ঠেলে সরিয়ে দেয়; পাইলটরা ক্র্যাব অ্যাঙ্গেল (Crab Angle) ব্যবহার করে ঠিক রানওয়ে বরাবর অবতরণ করেন।',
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
            <h3 className="font-display mt-0.5 flex items-center gap-1.5 text-base font-bold text-slate-900 dark:text-slate-50">
              <Navigation className="h-3.5 w-3.5 text-sky-500" aria-hidden="true" />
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

export function RiverBoatKinematicsLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
