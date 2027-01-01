import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Car,
  ChevronDown,
  ChevronRight,
  CloudRain,
  Compass,
  Navigation,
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
import { StickyCanvasShell } from '../components/StickyCanvasShell';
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

function calcRainPhysics(vr, vm, vWind) {
  const relX = vWind - vm;
  const vrm = Math.hypot(vr, relX);
  const idealAngleDeg = Math.atan2(relX, vr) * RAD;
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

/* ========================================================
   MODE A: Rain & Umbrella with Wind
   ======================================================== */
function ModeACanvas({ vr, vm, vWind, umbrellaAngleDeg, playing, isProtected, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const stateRef = useRef({
    drops: [],
    splashes: [],
    roadOffset: 0,
    walkPhase: 0,
    lastTs: 0,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return undefined;

    if (stateRef.current.drops.length === 0) {
      stateRef.current.drops = Array.from({ length: 90 }, () => ({
        x: Math.random() * 700,
        y: Math.random() * 320,
        len: 12 + Math.random() * 10,
      }));
    }

    let rafId = 0;

    const renderFrame = (ts) => {
      const rect = wrapper.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(280, Math.round(rect.width));
      const h = Math.max(190, Math.round(rect.height));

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

      const roadY = h - Math.min(42, Math.round(h * 0.18));
      const personX = w * 0.45;
      const personFootY = roadY;
      const shoulderY = personFootY - 46;
      const headY = personFootY - 64;
      const handX = personX + (vm >= 0 ? 10 : -10);
      const handY = shoulderY + 4;
      const relX = vWind - vm;
      const idealRad = Math.atan2(relX, vr);
      const umbRad = umbrellaAngleDeg * DEG;

      if (playing) {
        stateRef.current.roadOffset = (stateRef.current.roadOffset - vm * dt * 11) % 64;
        stateRef.current.walkPhase += dt * Math.abs(vm) * 0.9;

        const vxRain = (-relX) * 22;
        const vyRain = vr * 26;
        const vMag = Math.hypot(vxRain, vyRain) || 1;

        for (const drop of stateRef.current.drops) {
          drop.x += vxRain * dt;
          drop.y += vyRain * dt;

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

      // Sky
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

      // Road
      ctx.fillStyle = isDark ? '#1e293b' : '#334155';
      ctx.fillRect(0, roadY, w, h - roadY);
      ctx.fillStyle = isDark ? '#475569' : '#94a3b8';
      ctx.fillRect(0, roadY, w, 3);

      const markOffset = ((stateRef.current.roadOffset % 64) + 64) % 64;
      ctx.fillStyle = '#fde047';
      for (let mx = -64 + markOffset; mx < w + 64; mx += 64) {
        ctx.fillRect(mx, roadY + 18, 30, 3.5);
      }

      // Rain streaks
      ctx.save();
      ctx.strokeStyle = isDark ? 'rgba(125,211,252,0.7)' : 'rgba(14,116,144,0.65)';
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

      // Umbrella & shield
      const umbPivotX = handX;
      const umbPivotY = handY;
      ctx.save();
      ctx.translate(umbPivotX, umbPivotY);
      ctx.rotate(umbRad);
      if (isProtected) {
        const glow = ctx.createRadialGradient(0, -40, 12, 0, -40, 56);
        glow.addColorStop(0, 'rgba(16,185,129,0.3)');
        glow.addColorStop(1, 'rgba(16,185,129,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, -30, 56, Math.PI, 0, false);
        ctx.fill();
      }
      ctx.strokeStyle = isDark ? '#e2e8f0' : '#0f172a';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.lineTo(0, -46);
      ctx.stroke();
      ctx.fillStyle = isProtected ? '#10b981' : '#ef4444';
      ctx.strokeStyle = isProtected ? '#047857' : '#991b1b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, -34, 32, Math.PI, 0, false);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Person
      const swing = Math.sin(stateRef.current.walkPhase) * (Math.abs(vm) > 0.2 ? 9 : 0);
      ctx.save();
      ctx.strokeStyle = isDark ? '#f8fafc' : '#0f172a';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(personX, personFootY - 24);
      ctx.lineTo(personX + swing, personFootY - 2);
      ctx.moveTo(personX, personFootY - 24);
      ctx.lineTo(personX - swing, personFootY - 2);
      ctx.stroke();
      ctx.strokeStyle = isProtected ? '#0284c7' : '#e11d48';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(personX, shoulderY);
      ctx.lineTo(personX, personFootY - 22);
      ctx.stroke();
      ctx.strokeStyle = isDark ? '#f8fafc' : '#0f172a';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(personX, shoulderY + 2);
      ctx.lineTo(handX, handY);
      ctx.stroke();
      ctx.fillStyle = isDark ? '#fde68a' : '#fcd34d';
      ctx.strokeStyle = isDark ? '#f8fafc' : '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(personX, headY, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Splashes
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

      // Wind indicator vector arrow if wind != 0
      if (Math.abs(vWind) > 0.2) {
        drawArrow(ctx, w * 0.15, roadY - 55, w * 0.15 + vWind * 4, roadY - 55, '#f59e0b', 2.4, `v_w=${vWind}`, 0, -10);
      }

      ctx.restore();
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [vr, vm, vWind, umbrellaAngleDeg, playing, isProtected, isDark]);

  return (
    <div
      ref={wrapperRef}
      className="sim-canvas-stage relative h-[210px] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-200 dark:border-slate-700 dark:bg-slate-900 sm:h-[250px]"
    >
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="বৃষ্টি ও ছাতা বাতাসসহ সিমুলেশন" />
    </div>
  );
}


/* ========================================================
   MODE B: Car Windshield (Front vs Rear)
   ======================================================== */
function ModeBCanvas({ vCar, vr, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const stateRef = useRef({ drops: [], roadOffset: 0, lastTs: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return undefined;

    if (stateRef.current.drops.length === 0) {
      stateRef.current.drops = Array.from({ length: 70 }, () => ({
        x: Math.random() * 700,
        y: Math.random() * 300,
        len: 12 + Math.random() * 10,
      }));
    }

    let rafId = 0;
    const renderFrame = (ts) => {
      const rect = wrapper.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(280, Math.round(rect.width));
      const h = Math.max(190, Math.round(rect.height));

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

      const roadY = h - Math.min(42, Math.round(h * 0.18));
      stateRef.current.roadOffset = (stateRef.current.roadOffset - vCar * dt * 14) % 64;

      ctx.save();
      ctx.scale(dpr, dpr);

      // Background sky
      ctx.fillStyle = isDark ? '#0f172a' : '#64748b';
      ctx.fillRect(0, 0, w, roadY);

      // Road
      ctx.fillStyle = isDark ? '#1e293b' : '#334155';
      ctx.fillRect(0, roadY, w, h - roadY);
      ctx.fillStyle = '#fde047';
      const markOffset = ((stateRef.current.roadOffset % 64) + 64) % 64;
      for (let mx = -64 + markOffset; mx < w + 64; mx += 64) {
        ctx.fillRect(mx, roadY + 18, 28, 3.5);
      }

      // Rain relative to car (vx = -vCar, vy = vr)
      const vxRain = -vCar * 20;
      const vyRain = vr * 25;
      const vMag = Math.hypot(vxRain, vyRain) || 1;

      ctx.strokeStyle = isDark ? 'rgba(125,211,252,0.75)' : 'rgba(14,116,144,0.7)';
      ctx.lineWidth = 1.5;
      for (const drop of stateRef.current.drops) {
        drop.x += vxRain * dt;
        drop.y += vyRain * dt;
        if (drop.y > roadY + 2) {
          drop.y = -20;
          drop.x = Math.random() * (w + 160) - 80;
        } else if (drop.x < -100) {
          drop.x = w + 80;
        }
        const dx = (vxRain / vMag) * drop.len;
        const dy = (vyRain / vMag) * drop.len;
        ctx.beginPath();
        ctx.moveTo(drop.x, drop.y);
        ctx.lineTo(drop.x + dx, drop.y + dy);
        ctx.stroke();
      }

      // Draw stylized Car in center
      const carX = w * 0.42;
      const carY = roadY - 38;
      const carW = 140;
      const carH = 34;

      ctx.save();
      ctx.translate(carX, carY);
      // Car body
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.roundRect?.(0, 10, carW, carH, 8);
      ctx.fill();

      // Front windshield (slanted right) & Rear windshield (slanted left)
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(95, 10);
      ctx.lineTo(122, -18);
      ctx.lineTo(135, 10);
      ctx.closePath();
      ctx.fill(); // Front windshield getting slammed by rain

      ctx.fillStyle = 'rgba(148, 163, 184, 0.6)';
      ctx.beginPath();
      ctx.moveTo(18, 10);
      ctx.lineTo(42, -16);
      ctx.lineTo(65, 10);
      ctx.closePath();
      ctx.fill(); // Rear windshield dry shadow pocket

      // Wheels
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(32, 44, 11, 0, Math.PI * 2);
      ctx.arc(110, 44, 11, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // Annotations
      ctx.fillStyle = '#f43f5e';
      ctx.font = '750 11px "Hind Siliguri", sans-serif';
      ctx.fillText('⚡ সামনের কাচ (ভিজে যাচ্ছে!)', carX + 85, carY - 26);

      ctx.fillStyle = '#10b981';
      ctx.fillText('🛡 পেছনের কাচ (ছায়ায় শুকনো)', carX - 10, carY - 26);

      ctx.restore();
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [vCar, vr, isDark]);

  return (
    <div
      ref={wrapperRef}
      className="sim-canvas-stage relative h-[210px] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-200 dark:border-slate-700 dark:bg-slate-900 sm:h-[250px]"
    >
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="চলন্ত গাড়ি উইন্ডশিল্ড সিমুলেশন" />
    </div>
  );
}


/* ========================================================
   MODE C: Airplane & Crosswind Navigation
   ======================================================== */
function ModeCCanvas({ vAir, vCross, crabAngleDeg, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return undefined;

    const rect = wrapper.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(280, Math.round(rect.width));
    const h = Math.max(190, Math.round(rect.height));

    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    // Ground / Grass
    ctx.fillStyle = isDark ? '#064e3b' : '#15803d';
    ctx.fillRect(0, 0, w, h);

    // Runway straight up in center
    const runwayX = w * 0.5;
    ctx.fillStyle = isDark ? '#1e293b' : '#334155';
    ctx.fillRect(runwayX - 32, 0, 64, h);

    // Runway center dashed line
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 12]);
    ctx.beginPath();
    ctx.moveTo(runwayX, 0);
    ctx.lineTo(runwayX, h);
    ctx.stroke();
    ctx.setLineDash([]);

    // Crosswind arrows
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    for (let wy = 30; wy < h; wy += 55) {
      drawArrow(ctx, 30, wy, 30 + vCross * 3.5, wy, '#f59e0b', 2, vCross !== 0 ? `v_w=${vCross}` : '', 0, -12);
    }

    // Airplane position
    const planeX = runwayX + vCross * 2.2 - crabAngleDeg * 1.5;
    const planeY = h * 0.65;

    ctx.save();
    ctx.translate(planeX, planeY);
    ctx.rotate((crabAngleDeg * DEG));

    // Plane fuselage
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 8, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Wings
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-24, -5, 48, 10);
    ctx.strokeRect(-24, -5, 48, 10);

    ctx.restore();

    // Status text
    ctx.fillStyle = '#fff';
    ctx.font = '700 11px "Hind Siliguri", sans-serif';
    ctx.fillText(`ক্র্যাব অ্যাঙ্গেল: ${crabAngleDeg > 0 ? '+' : ''}${crabAngleDeg}° | ক্রসউইন্ড: ${vCross} m/s`, 12, 24);

    ctx.restore();
  }, [vAir, vCross, crabAngleDeg, isDark]);

  return (
    <div
      ref={wrapperRef}
      className="sim-canvas-stage relative h-[210px] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-200 dark:border-slate-700 dark:bg-slate-900 sm:h-[250px]"
    >
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="বিমান ও ক্রসউইন্ড সিমুলেশন" />
    </div>
  );
}


/* ========================================================
   MAIN SIMULATION TAB CONTAINER
   ======================================================== */
function SimulationTab() {
  const isDark = useIsDarkMode();
  const [subMode, setSubMode] = useState('rain'); // 'rain' | 'car' | 'plane'

  // Mode A state
  const [vr, setVr] = useState(10);
  const [vm, setVm] = useState(6);
  const [vWind, setVWind] = useState(0);
  const [manualAngle, setManualAngle] = useState(31);
  const [autoAlign, setAutoAlign] = useState(false);
  const [playing, setPlaying] = useState(true);

  // Mode B state
  const [vCar, setVCar] = useState(12);

  // Mode C state
  const [vAir, setVAir] = useState(20);
  const [vCross, setVCross] = useState(6);
  const [crabAngle, setCrabAngle] = useState(15);

  const phys = useMemo(() => calcRainPhysics(vr, vm, vWind), [vr, vm, vWind]);
  const activeAngle = autoAlign
    ? Math.max(-60, Math.min(60, Math.round(phys.idealAngleDeg)))
    : manualAngle;
  const angleErr = Math.abs(activeAngle - phys.idealAngleDeg);
  const isProtected = angleErr <= 2;

  const challengeSolved =
    Math.abs(vr - 10) < 0.05 &&
    Math.abs(vm - 10) < 0.05 &&
    Math.abs(vWind - 0) < 0.05 &&
    !autoAlign &&
    Math.abs(manualAngle - 45) <= 2;

  const loadChallenge = () => {
    setSubMode('rain');
    setAutoAlign(false);
    setVr(10);
    setVm(10);
    setVWind(0);
    setManualAngle(0);
    setPlaying(true);
  };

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
      {/* 3 Wrapped Mode Pills */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSubMode('rain')}
          className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
            subMode === 'rain'
              ? 'bg-sky-600 text-white shadow-md'
              : 'glass-subtle text-slate-700 hover:bg-sky-50 hover:text-sky-700 dark:text-slate-200'
          }`}
        >
          <CloudRain className="h-4 w-4" />
          <span>বৃষ্টি ও ছাতা (বাতাসসহ)</span>
        </button>
        <button
          type="button"
          onClick={() => setSubMode('car')}
          className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
            subMode === 'car'
              ? 'bg-sky-600 text-white shadow-md'
              : 'glass-subtle text-slate-700 hover:bg-sky-50 hover:text-sky-700 dark:text-slate-200'
          }`}
        >
          <Car className="h-4 w-4" />
          <span>চলন্ত গাড়ির কাচ</span>
        </button>
        <button
          type="button"
          onClick={() => setSubMode('plane')}
          className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
            subMode === 'plane'
              ? 'bg-sky-600 text-white shadow-md'
              : 'glass-subtle text-slate-700 hover:bg-sky-50 hover:text-sky-700 dark:text-slate-200'
          }`}
        >
          <Navigation className="h-4 w-4" />
          <span>বিমান ও ক্রসউইন্ড</span>
        </button>
      </div>

      <GuidedBanner
        text={
          subMode === 'rain'
            ? 'বাতাস, বৃষ্টির বেগ ও ব্যক্তির গতি পরিবর্তন করে লাইভ সিমুলেশন দেখুন। সঠিক কোণে ছাতা ধরে সম্পূর্ণ সুরক্ষিত থাকুন!'
            : subMode === 'car'
            ? 'চলন্ত গাড়ির গতি বাড়িয়ে সামনের কাচে বৃষ্টির আঘাত এবং পেছনের কাচের শুকনো ছায়া অঞ্চল পর্যবেক্ষণ করুন।'
            : 'ক্রসউইন্ড ও ক্র্যাব অ্যাঙ্গেল সামঞ্জস্য করে রানওয়ের সেন্টারে বিমান নিরাপদে অবতরণ করান।'
        }
      />

      {subMode === 'rain' && (
        <>
          <StickyCanvasShell title="বৃষ্টি ও ছাতা (বাতাসসহ আপেক্ষিক বেগ)">
            <ModeACanvas
              vr={vr}
              vm={vm}
              vWind={vWind}
              umbrellaAngleDeg={activeAngle}
              playing={playing}
              isProtected={isProtected}
              isDark={isDark}
            />
            <div
              className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-bold ${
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
                {isProtected ? 'নিরাপদ! সম্পূর্ণ সুরক্ষিত।' : 'ভিজে যাচ্ছেন! ছাতা সঠিক কোণে ধরুন।'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2">
              {readouts.map((item) => (
                <div key={item.label} className="glass-subtle min-w-0 rounded-xl px-2 py-1.5 text-center">
                  <p className="truncate text-[10px] font-medium text-slate-700 dark:text-slate-200">{item.label}</p>
                  <p className={`mt-0.5 font-mono text-xs font-bold tabular-nums sm:text-sm ${item.toneClass}`}>
                    {item.value}
                    <span className="ml-0.5 text-[10px] font-normal text-slate-700 dark:text-slate-200">{item.unit}</span>
                  </p>
                </div>
              ))}
            </div>
          </StickyCanvasShell>

          <div className="glass-card space-y-4 rounded-2xl p-3 sm:p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setAutoAlign((prev) => !prev)}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors ${
                  autoAlign
                    ? 'border-emerald-400 bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 dark:border-white/15 dark:bg-white/10 dark:text-slate-200'
                }`}
              >
                <Umbrella className="h-3.5 w-3.5" />
                <span>স্বয়ংক্রিয় সঠিক কোণ: {autoAlign ? 'চালু' : 'বন্ধ'}</span>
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

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <label className="block space-y-1">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>বৃষ্টির বেগ (v_r)</span>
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
                  <span className="font-mono text-emerald-600 dark:text-emerald-400">{vm > 0 ? `+${vm}` : vm} m/s</span>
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
                  <span>বাতাসের বেগ (v_wind)</span>
                  <span className="font-mono text-amber-600 dark:text-amber-400">{vWind > 0 ? `+${vWind}` : vWind} m/s</span>
                </div>
                <input
                  type="range"
                  min={-10}
                  max={10}
                  step={0.5}
                  value={vWind}
                  onChange={(e) => setVWind(Number(e.target.value))}
                  className="h-2.5 w-full cursor-pointer accent-amber-500"
                />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>ছাতার কোণ (θ)</span>
                  <span className="font-mono text-amber-600 dark:text-amber-400">{activeAngle > 0 ? `+${activeAngle}` : activeAngle}°</span>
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
              latex={`\\theta = \\tan^{-1}\\left(\\frac{${vWind} - (${vm})}{${vr}}\\right) = ${formatNum(phys.idealAngleDeg, 1)}^\\circ | v_{rm} = \\sqrt{${vr}^2 + (${vWind} - (${vm}))^2} = ${formatNum(phys.vrm, 2)}\\text{ m/s}`}
              label="বাতাসসহ আপেক্ষিক হিসাব"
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
                  {challengeSolved ? 'অভিনন্দন! mini lab challenge (+10 XP) সফলভাবে সম্পন্ন হয়েছে!' : 'মিনি ল্যাব চ্যালেঞ্জ (+10 XP):'}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed">
                  বাতাস 0 m/s, বৃষ্টি 10 m/s এবং তুমি 10 m/s বেগে ডানে দৌড়ালে ছাতা ঠিক কত ডিগ্রিতে ধরবে? (৪৫°)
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
        </>
      )}

      {subMode === 'car' && (
        <StickyCanvasShell title="চলন্ত গাড়ির সামনের ও পেছনের কাচ">
          <ModeBCanvas vCar={vCar} vr={vr} isDark={isDark} />
          <div className="glass-card mt-3 space-y-3 rounded-2xl p-3">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>গাড়ির বেগ (v_car)</span>
              <span className="font-mono text-sky-600 dark:text-sky-400">{vCar} m/s</span>
            </div>
            <input
              type="range"
              min={0}
              max={25}
              step={1}
              value={vCar}
              onChange={(e) => setVCar(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-sky-600"
            />
          </div>
        </StickyCanvasShell>
      )}

      {subMode === 'plane' && (
        <StickyCanvasShell title="বিমান ও ক্রসউইন্ড নেভিগেশন">
          <ModeCCanvas vAir={vAir} vCross={vCross} crabAngleDeg={crabAngle} isDark={isDark} />
          <div className="glass-card mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                <span>ক্রসউইন্ড (v_cross)</span>
                <span className="font-mono text-amber-600 dark:text-amber-400">{vCross} m/s</span>
              </div>
              <input
                type="range"
                min={-15}
                max={15}
                step={1}
                value={vCross}
                onChange={(e) => setVCross(Number(e.target.value))}
                className="h-2.5 w-full cursor-pointer accent-amber-500"
              />
            </label>
            <label className="block space-y-1">
              <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                <span>ক্র্যাব অ্যাঙ্গেল (θ_crab)</span>
                <span className="font-mono text-sky-600 dark:text-sky-400">{crabAngle}°</span>
              </div>
              <input
                type="range"
                min={-45}
                max={45}
                step={1}
                value={crabAngle}
                onChange={(e) => setCrabAngle(Number(e.target.value))}
                className="h-2.5 w-full cursor-pointer accent-sky-600"
              />
            </label>
          </div>
        </StickyCanvasShell>
      )}
    </div>
  );
}

function DerivationTab() {
  const steps = [
    {
      num: '১',
      title: 'বাতাসসহ আপেক্ষিক বেগের মূল ভেক্টর সমীকরণ',
      desc: 'বাতাসের বেগ v_w এবং ব্যক্তির বেগ v_m বিবেচনা করলে বৃষ্টির আপেক্ষিক বেগ:',
      latex: '\\vec{v}_{rm} = \\vec{v}_r + \\vec{v}_w - \\vec{v}_m',
    },
    {
      num: '২',
      title: 'আপেক্ষিক বেগের মান',
      desc: 'পিথাগোরাসের উপপাদ্য অনুসারে লব্ধি আপেক্ষিক বেগের মান:',
      latex: 'v_{rm} = \\sqrt{v_r^2 + (v_m - v_w)^2}',
    },
    {
      num: '৩',
      title: 'বাতাসসহ ছাতা বাঁকানোর কোণ (θ)',
      desc: 'উল্লম্বের সাথে ছাতা হেলাবার সঠিক কোণ:',
      latex: '\\tan\\theta = \\frac{v_m - v_w}{v_r} \\implies \\theta = \\tan^{-1}\\left(\\frac{v_m - v_w}{v_r}\\right)',
    },
  ];

  return (
    <div className="space-y-3">
      <FormulaRenderer
        latex="\vec{v}_{rm} = \vec{v}_r + \vec{v}_w - \vec{v}_m | \tan\theta = \frac{v_m - v_w}{v_r}"
        label="বাতাস ও বৃষ্টির আপেক্ষিক বেগ সূত্রাবলী"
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
            <p className="mb-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200">{s.desc}</p>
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
      q: 'দৌড়ালে বৃষ্টি সামনে থেকে তির্যকভাবে লাগে কেন?',
      a: 'স্থির অবস্থায় বৃষ্টি খাড়া নিচে পড়ে। কিন্তু আপনি যখন সামনের দিকে দৌড়ান, তখন আপেক্ষিক বেগের কারণে বৃষ্টির গতিমুখ আপনার মুখের দিকে ঝুঁকে যায়।',
    },
    {
      q: 'চলন্ত গাড়ির পেছনের কাচ শুকনো থাকে কেন?',
      a: 'গাড়ির উচ্চগতির কারণে বৃষ্টির ফোঁটাগুলো তির্যকভাবে কেবল সামনের উইন্ডশিল্ডে সজোরে আঘাত করে, ফলে পেছনের কাচে বৃষ্টির আড়াল (Rain Shadow) তৈরি হয়।',
    },
    {
      q: 'পাইলটরা ঝড়ো বাতাসে বিমান বাঁকা করে চালান কেন?',
      a: 'ক্রসউইন্ড বা পাশের বাতাসের ধাক্কা মোকাবেলা করে রানওয়ের সেন্টারে সোজাসুজি অবতরণ নিশ্চিত করতে পাইলটরা বিমানকে সামান্য বাঁকা বা ক্র্যাব অ্যাঙ্গেলে রাখেন।',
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
              className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-xs font-bold text-slate-900 hover:bg-white/50 dark:text-slate-100 dark:hover:bg-white/10 sm:text-sm"
            >
              <span>{item.q}</span>
              {isOpen ? (
                <ChevronDown className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
              ) : (
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-600 dark:text-slate-300" />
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
      ...calcRainPhysics(item.vr, item.vm, 0),
    }))
  );

  const cur = calcRainPhysics(vr, vm, 0);

  const addReading = () => {
    setRows((prev) => [...prev, { id: Date.now(), vr, vm, ...cur }].sort((a, b) => a.vm - b.vm));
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
    const th = calcRainPhysics(vr, m, 0).idealAngleDeg;
    return `${mapX(m)},${mapY(Math.max(-60, Math.min(60, th)))}`;
  }).join(' ');

  return (
    <div className="space-y-4">
      <div className="glass-card rounded-2xl p-3 sm:p-3">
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
        <div className="mt-3 flex flex-wrap gap-2">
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

      <div className="glass-card rounded-2xl p-3 sm:p-3">
        <PracticalStepHeader step={2} title="পর্যবেক্ষণ ছক (v_m, v_r, θ, v_rm)" hint={`মোট ${toBengaliNumber(rows.length)}টি রিডিং`} />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[11px] sm:text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200">
                <th className="px-1.5 py-2 sm:px-2.5">#</th>
                <th className="px-1.5 py-2 sm:px-2.5">v_m (m/s)</th>
                <th className="px-1.5 py-2 sm:px-2.5">v_r (m/s)</th>
                <th className="px-1.5 py-2 sm:px-2.5">কোণ θ (°)</th>
                <th className="px-1.5 py-2 sm:px-2.5">v_rm (m/s)</th>
                <th className="px-1.5 py-2 text-right">মুছুন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 font-mono tabular-nums dark:divide-white/10">
              {rows.map((r, i) => (
                <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                  <td className="px-1.5 py-2 sm:px-2.5">{i + 1}</td>
                  <td className="px-1.5 py-2 sm:px-2.5 font-bold text-emerald-600 dark:text-emerald-400">{r.vm}</td>
                  <td className="px-1.5 py-2 sm:px-2.5 font-bold text-sky-600 dark:text-sky-400">{r.vr}</td>
                  <td className="px-1.5 py-2 sm:px-2.5 font-bold text-amber-600 dark:text-amber-400">{formatNum(r.idealAngleDeg, 1)}°</td>
                  <td className="px-1.5 py-2 sm:px-2.5 font-bold text-rose-600 dark:text-rose-400">{formatNum(r.vrm, 2)}</td>
                  <td className="px-1.5 py-2 text-right">
                    <button
                      type="button"
                      aria-label="রিডিং মুছুন"
                      onClick={() => setRows((p) => p.filter((x) => x.id !== r.id))}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 hover:text-rose-600 dark:text-slate-300"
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

      <div className="glass-card rounded-2xl p-3 sm:p-3">
        <PracticalStepHeader step={3} title="ব্যক্তির বেগ v_m বনাম ছাতার কোণ θ লেখচিত্র" hint={`স্থির v_r = ${vr} m/s এর তাত্ত্বিক বক্ররেখা`} />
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
                <text x={padL - 5} y={mapY(deg) + 3} textAnchor="end" fontSize="9" fill={isDark ? '#94a3b8' : '#64748b'}>
                  {deg}°
                </text>
              </g>
            ))}
            {[-15, -10, -5, 0, 5, 10, 15].map((m) => (
              <text key={m} x={mapX(m)} y={padT + plotH + 14} textAnchor="middle" fontSize="9" fill={isDark ? '#94a3b8' : '#64748b'}>
                {m}
              </text>
            ))}
            <polyline fill="none" stroke="#10b981" strokeWidth="2.2" strokeDasharray="5 4" points={theoryPts} />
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
            <text x={padL + plotW / 2} y={svgH - 4} textAnchor="middle" fontSize="10" fontWeight="600" fill={isDark ? '#e2e8f0' : '#1e293b'}>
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
      title: 'বৃষ্টিতে সাইক্লিং ও মোটরবাইক',
      tag: 'আপেক্ষিক বেগ',
      accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'বাইক বা সাইকেল দ্রুত চালালে বৃষ্টির আপেক্ষিক বেগ ও কোণ তীব্র হয়, যা হেলমেট ভাইজর ও উইন্ডস্ক্রিন ডিজাইনে বিশেষভাবে বিবেচনায় নেওয়া হয়।',
    },
    {
      icon: Wind,
      title: 'গাড়ির ওয়াইপার ডিজাইন',
      tag: 'উইন্ডশিল্ড ফিজিক্স',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'গাড়ির গতির সাথে বৃষ্টির তির্যক আঘাতের কারণে সামনের কাচের ওয়াইপার দ্বিগুণ গতিতে কাজ করাতে হয়।',
    },
    {
      icon: Compass,
      title: 'এভিয়েশন নেভিগেশন',
      tag: 'ক্রসউইন্ড ও ল্যান্ডিং',
      accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      desc: 'ঝড়ো বাতাসে বিমান অবতরণের সময় আপেক্ষিক বেগ ও ক্রসউইন্ড ভেক্টর হিসাব করে ক্র্যাব অ্যাঙ্গেলে বিমান নামানো হয়।',
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {apps.map((app) => {
        const Icon = app.icon;
        return (
          <div key={app.title} className="glass-card flex flex-col rounded-2xl p-3 sm:p-3">
            <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${app.accent}`}>
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-3 text-[11px] font-semibold text-slate-700 dark:text-slate-200">{app.tag}</p>
            <h3 className="font-display mt-0.5 text-base font-bold text-slate-900 dark:text-white">{app.title}</h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-200 sm:text-sm">{app.desc}</p>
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
