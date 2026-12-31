import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Car,
  ChevronDown,
  ChevronRight,
  CloudRain,
  Pause,
  Play,
  Plus,
  ShieldCheck,
  Target,
  Trash2,
  Trophy,
  Umbrella,
  Wind,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { toBengaliNumber } from '../data/subjects';

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;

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

function calcRainPhysics(vr, vm) {
  const vrm = Math.hypot(vr, vm);
  const idealAngleDeg = Math.atan2(vm, vr) * RAD; // + means tilt right (when walking right)
  return { vrm, idealAngleDeg };
}

function drawArrow(ctx, x1, y1, x2, y2, color, width = 2.4, label = '', lxOff = 0, lyOff = 0) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 3) return;
  const ang = Math.atan2(dy, dx);
  const head = Math.min(9, Math.max(6, len * 0.24));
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
    ctx.font = '700 10px "IBM Plex Mono", "Hind Siliguri", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(label, (x1 + x2) * 0.5 + lxOff, (y1 + y2) * 0.5 + lyOff);
  }
  ctx.restore();
}

function RainCanvas({ vr, vm, umbrellaAngleDeg, playing, isProtected, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const stateRef = useRef({
    drops: [],
    splashes: [],
    roadOffset: 0,
    walkPhase: 0,
    lastTs: 0,
    playing,
  });

  useEffect(() => {
    stateRef.current.playing = playing;
  }, [playing]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return undefined;

    if (stateRef.current.drops.length === 0) {
      stateRef.current.drops = Array.from({ length: 85 }, () => ({
        x: Math.random() * 680,
        y: Math.random() * 320,
        len: 12 + Math.random() * 10,
      }));
    }

    let rafId = 0;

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

      const lastTs = stateRef.current.lastTs || ts;
      const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
      stateRef.current.lastTs = ts;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const roadY = h - 42;
      const personX = w * 0.46;
      const personFootY = roadY;
      const shoulderY = personFootY - 46;
      const headY = personFootY - 64;
      const handX = personX + (vm >= 0 ? 10 : -10);
      const handY = shoulderY + 4;
      const idealRad = Math.atan2(vm, vr);
      const umbRad = umbrellaAngleDeg * DEG;

      // Update motion
      if (stateRef.current.playing) {
        stateRef.current.roadOffset = (stateRef.current.roadOffset - vm * dt * 11) % 64;
        stateRef.current.walkPhase += dt * Math.abs(vm) * 0.9;

        const vxRain = -vm * 22; // relative horizontal velocity (px/s)
        const vyRain = vr * 26;  // vertical rain speed (px/s)
        const vMag = Math.hypot(vxRain, vyRain) || 1;

        for (const drop of stateRef.current.drops) {
          drop.x += vxRain * dt;
          drop.y += vyRain * dt;

          // Check collision with person body when unprotected
          if (
            !isProtected &&
            Math.abs(drop.x - personX) < 16 &&
            drop.y > headY - 4 &&
            drop.y < personFootY - 4 &&
            Math.random() < 0.25
          ) {
            stateRef.current.splashes.push({
              x: drop.x,
              y: drop.y,
              vx: (Math.random() - 0.5) * 55,
              vy: -25 - Math.random() * 35,
              life: 0.35,
            });
            drop.y = -Math.random() * 30;
            drop.x = Math.random() * (w + 180) - 90;
            continue;
          }

          if (drop.y > roadY + 2) {
            drop.y = -Math.random() * 35;
            drop.x = Math.random() * (w + 220) - 110;
          } else if (drop.x < -120) {
            drop.x = w + Math.random() * 80;
          } else if (drop.x > w + 120) {
            drop.x = -Math.random() * 80;
          }
          drop.dx = (vxRain / vMag) * drop.len;
          drop.dy = (vyRain / vMag) * drop.len;
        }

        stateRef.current.splashes = stateRef.current.splashes
          .map((sp) => ({
            ...sp,
            x: sp.x + sp.vx * dt,
            y: sp.y + sp.vy * dt,
            vy: sp.vy + 140 * dt,
            life: sp.life - dt,
          }))
          .filter((sp) => sp.life > 0);
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, roadY);
      if (isDark) {
        sky.addColorStop(0, '#0f172a');
        sky.addColorStop(1, '#1e293b');
      } else {
        sky.addColorStop(0, '#64748b');
        sky.addColorStop(1, '#cbd5e1');
      }
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, roadY);

      // Subtle distant buildings silhouette scrolling gently
      const bldOffset = ((stateRef.current.roadOffset * 0.35) % 120 + 120) % 120;
      ctx.fillStyle = isDark ? 'rgba(15,23,42,0.55)' : 'rgba(100,116,139,0.28)';
      for (let bx = -120 + bldOffset; bx < w + 120; bx += 120) {
        ctx.fillRect(bx, roadY - 58, 42, 58);
        ctx.fillRect(bx + 48, roadY - 82, 54, 82);
      }

      // Road surface
      ctx.fillStyle = isDark ? '#1e293b' : '#334155';
      ctx.fillRect(0, roadY, w, h - roadY);
      ctx.fillStyle = isDark ? '#475569' : '#94a3b8';
      ctx.fillRect(0, roadY, w, 3);

      // Road dashed markings
      const markOffset = ((stateRef.current.roadOffset % 64) + 64) % 64;
      ctx.fillStyle = '#fde047';
      for (let mx = -64 + markOffset; mx < w + 64; mx += 64) {
        ctx.fillRect(mx, roadY + 18, 30, 3.5);
      }

      // Rain streaks (slanted at relative velocity)
      ctx.save();
      ctx.strokeStyle = isDark ? 'rgba(125,211,252,0.68)' : 'rgba(14,116,144,0.62)';
      ctx.lineWidth = 1.5;
      ctx.lineCap = 'round';
      for (const drop of stateRef.current.drops) {
        const dx = drop.dx ?? -Math.sin(idealRad) * drop.len;
        const dy = drop.dy ?? Math.cos(idealRad) * drop.len;
        ctx.beginPath();
        ctx.moveTo(drop.x, drop.y);
        ctx.lineTo(drop.x + dx, drop.y + dy);
        ctx.stroke();
      }
      ctx.restore();

      // Protected shield glow OR unprotected warning aura
      const umbPivotX = handX;
      const umbPivotY = handY;
      ctx.save();
      ctx.translate(umbPivotX, umbPivotY);
      ctx.rotate(umbRad);
      if (isProtected) {
        const glow = ctx.createRadialGradient(0, -40, 12, 0, -40, 56);
        glow.addColorStop(0, 'rgba(16,185,129,0.28)');
        glow.addColorStop(1, 'rgba(16,185,129,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, -30, 56, Math.PI, 0, false);
        ctx.fill();
      }
      // Umbrella shaft
      ctx.strokeStyle = isDark ? '#e2e8f0' : '#0f172a';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.lineTo(0, -46);
      ctx.stroke();
      // Umbrella dome
      ctx.fillStyle = isProtected ? '#10b981' : '#ef4444';
      ctx.strokeStyle = isProtected ? '#047857' : '#991b1b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, -34, 32, Math.PI, 0, false);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Stylized walking person
      const swing = Math.sin(stateRef.current.walkPhase) * (Math.abs(vm) > 0.2 ? 9 : 0);
      ctx.save();
      ctx.strokeStyle = isDark ? '#f8fafc' : '#0f172a';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      // Legs
      ctx.beginPath();
      ctx.moveTo(personX, personFootY - 24);
      ctx.lineTo(personX + swing, personFootY - 2);
      ctx.moveTo(personX, personFootY - 24);
      ctx.lineTo(personX - swing, personFootY - 2);
      ctx.stroke();
      // Torso jacket
      ctx.strokeStyle = isProtected ? '#0284c7' : '#e11d48';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(personX, shoulderY);
      ctx.lineTo(personX, personFootY - 22);
      ctx.stroke();
      // Arm holding umbrella
      ctx.strokeStyle = isDark ? '#f8fafc' : '#0f172a';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(personX, shoulderY + 2);
      ctx.lineTo(handX, handY);
      ctx.stroke();
      // Head
      ctx.fillStyle = isDark ? '#fde68a' : '#fcd34d';
      ctx.strokeStyle = isDark ? '#f8fafc' : '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(personX, headY, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Splash droplets when unprotected
      if (stateRef.current.splashes.length > 0) {
        ctx.fillStyle = '#38bdf8';
        for (const sp of stateRef.current.splashes) {
          ctx.globalAlpha = Math.max(0, sp.life / 0.35);
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      // Person velocity arrow v_m near feet
      if (Math.abs(vm) > 0.3) {
        drawArrow(
          ctx,
          personX,
          roadY - 10,
          personX + vm * 3.8,
          roadY - 10,
          '#10b981',
          2.6,
          `vₘ=${vm > 0 ? '+' : ''}${vm}`,
          0,
          -12
        );
      }

      // Corner Vector Triangle Diagram: v_rm = v_r + (-v_m)
      const boxW = Math.min(132, w * 0.4);
      const boxH = 104;
      const boxX = w - boxW - 10;
      const boxY = 10;
      ctx.save();
      ctx.fillStyle = isDark ? 'rgba(15,23,42,0.82)' : 'rgba(255,255,255,0.86)';
      ctx.strokeStyle = isDark ? '#334155' : '#cbd5e1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect?.(boxX, boxY, boxW, boxH, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isDark ? '#cbd5e1' : '#334155';
      ctx.font = '700 9.5px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ভেক্টর ত্রিভুজ (v_r − v_m)', boxX + boxW * 0.5, boxY + 13);

      const cx = boxX + boxW * 0.5 + (vm > 0 ? 12 : vm < 0 ? -12 : 0);
      const cy = boxY + 24;
      const sc = 2.6;
      const vrTipY = cy + Math.min(62, Math.max(18, vr * sc));
      const vmShiftX = Math.max(-44, Math.min(44, -vm * sc));
      // v_r straight down
      drawArrow(ctx, cx, cy, cx, vrTipY, '#0284c7', 2.2, 'vᵣ', vm >= 0 ? 10 : -10, 0);
      // -v_m horizontal
      if (Math.abs(vm) > 0.3) {
        drawArrow(ctx, cx, vrTipY, cx + vmShiftX, vrTipY, '#f59e0b', 2.2, '−vₘ', 0, 10);
      }
      // Resultant v_rm
      drawArrow(ctx, cx, cy, cx + vmShiftX, vrTipY, '#f43f5e', 2.5, 'vᵣₘ', vm >= 0 ? -14 : 14, -4);
      ctx.restore();

      // Status pill top-left inside Canvas
      ctx.save();
      ctx.fillStyle = isProtected ? 'rgba(5,150,105,0.9)' : 'rgba(225,29,72,0.9)';
      ctx.beginPath();
      ctx.roundRect?.(10, 10, isProtected ? 116 : 124, 24, 7);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '700 10.5px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(isProtected ? '✓ ছাতা সঠিক কোণে' : '⚠ বৃষ্টি গায়ে লাগছে!', 18, 25);
      ctx.restore();

      ctx.restore();

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [vr, vm, umbrellaAngleDeg, isProtected, isDark]);

  return (
    <div
      ref={wrapperRef}
      className="relative h-[255px] w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-200 dark:border-slate-700 dark:bg-slate-900 sm:h-[305px]"
    >
      <canvas
        ref={canvasRef}
        className="block h-full w-full"
        aria-label="বৃষ্টি ও ছাতা আপেক্ষিক বেগ সিমুলেশন"
      />
    </div>
  );
}

function SimulationTab() {
  const isDark = useIsDarkMode();
  const [vr, setVr] = useState(10);
  const [vm, setVm] = useState(6);
  const [manualAngle, setManualAngle] = useState(31);
  const [autoAlign, setAutoAlign] = useState(false);
  const [playing, setPlaying] = useState(true);

  const phys = useMemo(() => calcRainPhysics(vr, vm), [vr, vm]);
  const activeAngle = autoAlign
    ? Math.max(-60, Math.min(60, Math.round(phys.idealAngleDeg)))
    : manualAngle;
  const angleErr = Math.abs(activeAngle - phys.idealAngleDeg);
  const isProtected = angleErr <= 2;

  const challengeSolved =
    Math.abs(vr - 8) < 0.05 && Math.abs(vm - 8) < 0.05 && !autoAlign && Math.abs(manualAngle - 45) <= 2;

  const loadChallenge = () => {
    setAutoAlign(false);
    setVr(8);
    setVm(8);
    setManualAngle(0);
    setPlaying(true);
  };

  const presets = [
    { label: 'স্থির ব্যক্তি', vr: 10, vm: 0 },
    { label: 'ধীরে হাঁটা (+4 m/s)', vr: 10, vm: 4 },
    { label: 'দৌড়ানো (+10 m/s)', vr: 10, vm: 10 },
    { label: 'বামে সাইকেল (−8 m/s)', vr: 10, vm: -8 },
  ];

  const readouts = [
    {
      label: 'আপেক্ষিক বেগ (v_rm)',
      value: formatNum(phys.vrm, 2),
      unit: 'm/s',
      toneClass: 'text-rose-600 dark:text-rose-400',
    },
    {
      label: 'সঠিক কোণ (θ_ideal)',
      value: `${phys.idealAngleDeg > 0 ? '+' : ''}${formatNum(phys.idealAngleDeg, 1)}`,
      unit: '°',
      toneClass: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      label: 'ছাতার কোণ (θ)',
      value: `${activeAngle > 0 ? '+' : ''}${activeAngle}`,
      unit: '°',
      toneClass: isProtected ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400',
    },
    {
      label: 'কোণ ত্রুটি (Δθ)',
      value: formatNum(angleErr, 1),
      unit: '°',
      toneClass: isProtected ? 'text-sky-600 dark:text-sky-400' : 'text-rose-600 dark:text-rose-400',
    },
  ];

  return (
    <div className="space-y-4">
      <GuidedBanner text="ব্যক্তির বেগ v_m (ডানে +, বামে −) বদলে দেখুন বৃষ্টির ফোঁটা কীভাবে তির্যক হয়ে পড়ে। এরপর ছাতার কোণ θ ঘুরিয়ে সঠিক কোণের (±2°) মধ্যে এনে নিজেকে বৃষ্টি থেকে রক্ষা করুন!" />

      <div className="space-y-3">
        <RainCanvas
          vr={vr}
          vm={vm}
          umbrellaAngleDeg={activeAngle}
          playing={playing}
          isProtected={isProtected}
          isDark={isDark}
        />

        {/* Real-time shield/warning status strip */}
        <div
          className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-bold sm:text-sm ${
            isProtected
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/35 dark:text-emerald-200'
              : 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800/70 dark:bg-rose-950/35 dark:text-rose-200'
          }`}
        >
          {isProtected ? (
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
          )}
          <span>
            {isProtected
              ? 'নিরাপদ! বৃষ্টি থেকে সম্পূর্ণ সুরক্ষিত।'
              : 'সতর্কতা: ছাতা সঠিক কোণে না থাকায় ভিজে যাচ্ছেন!'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {readouts.map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-center dark:border-slate-700 dark:bg-slate-800/80"
            >
              <p className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {item.label}
              </p>
              <p className={`mt-0.5 font-mono text-sm font-bold tabular-nums sm:text-base ${item.toneClass}`}>
                {item.value}
                <span className="ml-0.5 text-[11px] font-normal text-slate-500 dark:text-slate-400">
                  {item.unit}
                </span>
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Controls immediately below Canvas */}
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setAutoAlign((prev) => !prev)}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors ${
              autoAlign
                ? 'border-emerald-400 bg-emerald-600 text-white hover:bg-emerald-700'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            <Umbrella className="h-3.5 w-3.5" />
            <span>স্বয়ংক্রিয় সঠিক কোণ (Auto-Align): {autoAlign ? 'চালু' : 'বন্ধ'}</span>
          </button>

          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-sky-700"
          >
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{playing ? 'বিরতি' : 'চালান'}</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {presets.map((pr) => (
            <button
              key={pr.label}
              type="button"
              onClick={() => {
                setVr(pr.vr);
                setVm(pr.vm);
              }}
              className="min-h-[36px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-sky-50 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-sky-900/30"
            >
              {pr.label}
            </button>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>বৃষ্টির খাড়া বেগ (v_r)</span>
              <span className="font-mono text-sky-600 dark:text-sky-400">{vr} m/s</span>
            </div>
            <input
              type="range"
              min={2}
              max={20}
              step={0.5}
              value={vr}
              onChange={(e) => setVr(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-sky-600"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>ব্যক্তির বেগ (v_m)</span>
              <span className="font-mono text-emerald-600 dark:text-emerald-400">
                {vm > 0 ? `+${vm}` : vm} m/s
              </span>
            </div>
            <input
              type="range"
              min={-15}
              max={15}
              step={0.5}
              value={vm}
              onChange={(e) => setVm(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-emerald-600"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>ছাতার কোণ (θ)</span>
              <span className="font-mono text-amber-600 dark:text-amber-400">
                {activeAngle > 0 ? `+${activeAngle}` : activeAngle}°
              </span>
            </div>
            <input
              type="range"
              min={-60}
              max={60}
              step={1}
              value={activeAngle}
              disabled={autoAlign}
              onChange={(e) => setManualAngle(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-amber-500 disabled:opacity-50"
            />
          </label>
        </div>

        <FormulaRenderer
          latex={`\\theta = \\tan^{-1}\\left(\\frac{${vm}}{${vr}}\\right) = ${formatNum(phys.idealAngleDeg, 1)}^\\circ | v_{rm} = \\sqrt{${vr}^2 + (${vm})^2} = ${formatNum(phys.vrm, 2)}\\text{ m/s}`}
          label="তাৎক্ষণিক হিসাব"
          className="py-2"
        />
      </div>

      {/* Mini Challenge */}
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
                ? 'অভিনন্দন! θ = +45° সঠিক কোণে ছাতা ধরে সম্পূর্ণ নিরাপদ ✓'
                : 'মিনি ল্যাব চ্যালেঞ্জ:'}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed">
              বৃষ্টির খাড়া বেগ <strong>8 m/s</strong> এবং আপনি ডানদিকে <strong>+8 m/s</strong> বেগে দৌড়াচ্ছেন—Auto-Align বন্ধ রেখে ম্যানুয়ালি ছাতার সঠিক কোণ খুঁজে বের করুন!
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={loadChallenge}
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
      title: 'আপেক্ষিক বেগের মূল ভেক্টর সমীকরণ',
      desc: 'ব্যক্তির সাপেক্ষে বৃষ্টির আপেক্ষিক বেগ হলো বৃষ্টির প্রকৃত বেগ থেকে ব্যক্তির বেগের ভেক্টর বিয়োগফল।',
      latex: '\\vec{v}_{rm} = \\vec{v}_r - \\vec{v}_m = \\vec{v}_r + (-\\vec{v}_m)',
    },
    {
      num: '২',
      title: 'আপেক্ষিক বেগের মান',
      desc: 'বৃষ্টি খাড়া নিচে (v_r) এবং ব্যক্তি আনুভূমিকভাবে (v_m) চলায় ভেক্টর দুটি পরস্পর লম্ব (90°)। তাই পিথাগোরাস থেকে:',
      latex: 'v_{rm} = \\sqrt{v_r^2 + v_m^2}',
    },
    {
      num: '৩',
      title: 'ছাতা বাঁকানোর কোণ (উল্লম্বের সাথে θ)',
      desc: 'বৃষ্টির ফোঁটা উল্লম্বের সাথে যে কোণে তির্যক হয়ে পড়বে, ঠিক সেই কোণেই গতির দিকে ছাতা হেলাতে হবে:',
      latex: '\\tan\\theta = \\frac{v_m}{v_r} \\implies \\theta = \\tan^{-1}\\left(\\frac{v_m}{v_r}\\right)',
    },
    {
      num: '৪',
      title: 'উদাহরণ (দৌড়ানোর সময় সমকোণী ক্ষেত্র)',
      desc: 'যদি v_r = 8 m/s এবং v_m = 8 m/s হয়, তবে tan θ = 1 অর্থাৎ ঠিক 45° কোণে ছাতা ধরতে হবে।',
      latex: 'v_{rm} = \\sqrt{8^2 + 8^2} \\approx 11.31\\text{ m/s} | \\theta = 45^\\circ',
    },
  ];

  return (
    <div className="space-y-3">
      <FormulaRenderer
        latex="\vec{v}_{rm} = \vec{v}_r - \vec{v}_m | \theta = \tan^{-1}\left(\frac{v_m}{v_r}\right)"
        label="বৃষ্টি ও ছাতার মূল সূত্র"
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
      q: 'দৌড়ালে বৃষ্টি সামনে থেকে লাগে কেন?',
      a: 'স্থির অবস্থায় বৃষ্টি খাড়া নিচে পড়ে। কিন্তু আপনি যখন সামনের দিকে v_m বেগে দৌড়ান, তখন আপনার সাপেক্ষে বৃষ্টির বেগ হয় v_rm = v_r + (−v_m)। অর্থাৎ উল্টানো বেগ (−v_m) আপনার মুখের দিকে কাজ করায় মনে হয় বৃষ্টি সামনে থেকে তির্যকভাবে মুখের ওপর আসছে।',
    },
    {
      q: 'চলন্ত গাড়ির পেছনের কাচ প্রায় শুকনো থাকে কেন?',
      a: 'গাড়ি দ্রুত সামনে চললে গাড়ির সাপেক্ষে বৃষ্টির ফোঁটাগুলো পেছনের দিকে তীব্র কোণে (θ = tan⁻¹(v_car/v_r)) আছড়ে পড়ে। এই তির্যক গতিপথ গাড়ির সামনের কাচে সরাসরি আঘাত করে, কিন্তু গাড়ির ছাদ ঢালু হওয়ায় পেছনের কাচ ছায়ার মতো আড়াল (Rain Shadow) হয়ে থাকে এবং প্রায় শুকনো থাকে।',
    },
    {
      q: 'বৃষ্টি জোরে (বেশি বেগে) পড়লে ছাতা কম বাঁকালেও চলে কেন?',
      a: 'ছাতা বাঁকানোর কোণ tan θ = v_m / v_r। এখানে হরে বৃষ্টির বেগ v_r থাকায় বৃষ্টির বেগ যত বাড়ে, একই দৌড়ানোর বেগ v_m এর জন্য অনুপাত v_m / v_r তত ছোট হয়—ফলে ছাতা তুলনামূলক কম বাঁকাতে হয়।',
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
  const [vr, setVr] = useState(10);
  const [vm, setVm] = useState(6);
  const [rows, setRows] = useState(() =>
    [
      { vr: 10, vm: 0 },
      { vr: 10, vm: 5 },
      { vr: 10, vm: 10 },
    ].map((item, idx) => ({
      id: idx + 1,
      ...item,
      ...calcRainPhysics(item.vr, item.vm),
    }))
  );

  const cur = calcRainPhysics(vr, vm);

  const addReading = () => {
    setRows((prev) =>
      [...prev, { id: Date.now(), vr, vm, ...cur }].sort((a, b) => a.vm - b.vm)
    );
  };

  const svgW = 460;
  const svgH = 215;
  const padL = 48;
  const padR = 16;
  const padT = 18;
  const padB = 36;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const mapX = (x) => padL + ((x + 15) / 30) * plotW;
  const mapY = (y) => padT + plotH - ((y + 60) / 120) * plotH;

  const theoryPts = Array.from({ length: 31 }, (_, i) => {
    const m = -15 + i;
    const th = calcRainPhysics(vr, m).idealAngleDeg;
    return `${mapX(m)},${mapY(Math.max(-60, Math.min(60, th)))}`;
  }).join(' ');

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <PracticalStepHeader
          step={1}
          title="v_m ও v_r পরিবর্তন করে θ ও v_rm রেকর্ড করুন"
          hint={`বর্তমান হিসাব: θ = ${formatNum(cur.idealAngleDeg, 1)}°, v_rm = ${formatNum(cur.vrm, 2)} m/s`}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>বৃষ্টির বেগ (v_r)</span>
              <span className="font-mono text-sky-600 dark:text-sky-400">{vr} m/s</span>
            </div>
            <input
              type="range"
              min={4}
              max={20}
              step={1}
              value={vr}
              onChange={(e) => setVr(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-sky-600"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>ব্যক্তির বেগ (v_m)</span>
              <span className="font-mono text-emerald-600 dark:text-emerald-400">{vm} m/s</span>
            </div>
            <input
              type="range"
              min={-15}
              max={15}
              step={1}
              value={vm}
              onChange={(e) => setVm(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-emerald-600"
            />
          </label>
        </div>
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
          title="পর্যবেক্ষণ ছক (v_m, v_r, θ, v_rm)"
          hint={`মোট ${toBengaliNumber(rows.length)}টি রিডিং`}
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[350px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400">
                <th className="py-2 pr-2">#</th>
                <th className="py-2 pr-2">v_m (m/s)</th>
                <th className="py-2 pr-2">v_r (m/s)</th>
                <th className="py-2 pr-2">কোণ θ (°)</th>
                <th className="py-2 pr-2">v_rm (m/s)</th>
                <th className="py-2 text-right">মুছুন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums dark:divide-slate-800">
              {rows.map((r, i) => (
                <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                  <td className="py-2 pr-2">{i + 1}</td>
                  <td className="py-2 pr-2 font-bold text-emerald-600 dark:text-emerald-400">{r.vm}</td>
                  <td className="py-2 pr-2 font-bold text-sky-600 dark:text-sky-400">{r.vr}</td>
                  <td className="py-2 pr-2 font-bold text-amber-600 dark:text-amber-400">
                    {formatNum(r.idealAngleDeg, 1)}°
                  </td>
                  <td className="py-2 pr-2 font-bold text-rose-600 dark:text-rose-400">
                    {formatNum(r.vrm, 2)}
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
          title="ব্যক্তির বেগ v_m বনাম ছাতার কোণ θ লেখচিত্র"
          hint={`স্থির v_r = ${vr} m/s এর তাত্ত্বিক বক্ররেখা ও আপনার রিডিংসমূহ`}
        />
        <div className="overflow-x-auto">
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="h-auto w-full min-w-[300px]">
            {[-60, -30, 0, 30, 60].map((deg) => (
              <g key={deg}>
                <line
                  x1={padL}
                  y1={mapY(deg)}
                  x2={svgW - padR}
                  y2={mapY(deg)}
                  stroke={deg === 0 ? (isDark ? '#64748b' : '#94a3b8') : isDark ? '#334155' : '#e2e8f0'}
                />
                <text
                  x={padL - 5}
                  y={mapY(deg) + 3}
                  textAnchor="end"
                  fontSize="9"
                  fill={isDark ? '#94a3b8' : '#64748b'}
                >
                  {deg}°
                </text>
              </g>
            ))}
            {[-15, -10, -5, 0, 5, 10, 15].map((m) => (
              <text
                key={m}
                x={mapX(m)}
                y={padT + plotH + 14}
                textAnchor="middle"
                fontSize="9"
                fill={isDark ? '#94a3b8' : '#64748b'}
              >
                {m}
              </text>
            ))}
            <polyline
              fill="none"
              stroke="#10b981"
              strokeWidth="2.2"
              strokeDasharray="5 4"
              points={theoryPts}
            />
            {rows.map((r) => (
              <circle
                key={r.id}
                cx={mapX(r.vm)}
                cy={mapY(Math.max(-60, Math.min(60, r.idealAngleDeg)))}
                r="4.5"
                fill="#f43f5e"
                stroke={isDark ? '#0f172a' : '#fff'}
                strokeWidth="1.5"
              />
            ))}
            <text
              x={padL + plotW / 2}
              y={svgH - 4}
              textAnchor="middle"
              fontSize="10"
              fontWeight="600"
              fill={isDark ? '#e2e8f0' : '#1e293b'}
            >
              ব্যক্তির বেগ v_m (m/s)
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
      icon: Car,
      title: 'গাড়ির উইন্ডশিল্ড ওয়াইপার ডিজাইন',
      tag: 'আপেক্ষিক বেগ',
      accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'গাড়ির গতি যত বাড়ে সামনের কাচে বৃষ্টির আপেক্ষিক বেগ ও আঘাত তত তীব্র হয়; এজন্য আধুনিক গাড়িতে গতির সাথে ওয়াইপারের গতি স্বয়ংক্রিয়ভাবে বাড়ে।',
    },
    {
      icon: Wind,
      title: 'বাইক ও সাইকেল আরোহীর ভাইজর সুরক্ষা',
      tag: 'কোণ ও দৃশ্যমানতা',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'মোটরসাইকেলের হেলমেট ও উইন্ডস্ক্রিন তির্যকভাবে তৈরি করা হয় যেন উচ্চগতিতে বৃষ্টির ফোঁটা সহজেই পিছলে পাশে সরে যায় এবং দৃষ্টি পরিষ্কার থাকে।',
    },
    {
      icon: CloudRain,
      title: 'আবহাওয়া রাডার ও বিমান অবতরণ',
      tag: 'বাতাস ও বৃষ্টি',
      accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      desc: 'উড্ডয়ন ও অবতরণের সময় বৃষ্টির প্রকৃত গতি ও বিমানের গতির ভেক্টর বিয়োগ হিসাব করে পাইলটরা রানওয়ের দৃশ্যমানতা ও বাতাসের প্রভাব মূল্যায়ন করেন।',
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

export function RainUmbrellaLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
