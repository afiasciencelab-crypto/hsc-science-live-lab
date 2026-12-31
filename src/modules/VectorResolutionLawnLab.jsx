import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Anchor,
  ChevronDown,
  ChevronRight,
  Compass,
  Luggage,
  Plane,
  Plus,
  Trash2,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { toBengaliNumber } from '../data/subjects';

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const ROLLER_WEIGHT = 100; // N (actual weight W)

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

function ResolutionCanvas({ R, thetaDeg, onDrag, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const draggingRef = useRef(false);
  const geomRef = useRef({ ox: 80, oy: 200, scale: 3 });

  const handlePointer = (e, start = false) => {
    if (start) {
      draggingRef.current = true;
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    if (!draggingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const { ox, oy, scale } = geomRef.current;
    const dx = Math.max(0.5, (px - ox) / scale);
    const dy = Math.max(0.5, (oy - py) / scale);
    const nextR = Math.max(10, Math.min(100, Math.round(Math.hypot(dx, dy))));
    const nextTheta = Math.max(5, Math.min(85, Math.round(Math.atan2(dy, dx) * RAD)));
    onDrag(nextR, nextTheta);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return undefined;

    const draw = () => {
      const rect = wrapper.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(280, Math.round(rect.width));
      const h = Math.max(240, Math.round(rect.height));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const ox = Math.max(46, w * 0.14);
      const oy = h - 38;
      const scale = Math.min((w - ox - 34) / 100, (oy - 28) / 100);
      geomRef.current = { ox, oy, scale };

      ctx.save();
      ctx.scale(dpr, dpr);

      ctx.fillStyle = isDark ? '#0f172a' : '#f8fafc';
      ctx.fillRect(0, 0, w, h);

      // Grid
      const gridStep = 20 * scale;
      ctx.strokeStyle = isDark ? 'rgba(51,65,85,0.45)' : 'rgba(203,213,225,0.75)';
      ctx.lineWidth = 1;
      for (let x = ox; x < w - 16; x += gridStep) {
        ctx.beginPath();
        ctx.moveTo(x, 16);
        ctx.lineTo(x, oy);
        ctx.stroke();
      }
      for (let y = oy; y > 16; y -= gridStep) {
        ctx.beginPath();
        ctx.moveTo(ox, y);
        ctx.lineTo(w - 16, y);
        ctx.stroke();
      }

      // Axes
      ctx.strokeStyle = isDark ? '#94a3b8' : '#334155';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(ox - 10, oy);
      ctx.lineTo(w - 16, oy);
      ctx.moveTo(ox, oy + 10);
      ctx.lineTo(ox, 16);
      ctx.stroke();

      const rx = R * Math.cos(thetaDeg * DEG);
      const ry = R * Math.sin(thetaDeg * DEG);
      const tipX = ox + rx * scale;
      const tipY = oy - ry * scale;

      // Shadow projections dashed lines
      ctx.save();
      ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.6)' : 'rgba(71,85,105,0.55)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(tipX, oy);
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(ox, tipY);
      ctx.stroke();
      ctx.restore();

      // Right-angle square marker at X projection
      ctx.strokeStyle = isDark ? '#64748b' : '#94a3b8';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(tipX - 8, oy - 8, 8, 8);

      // Thick colored shadow components on X & Y axes
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#0ea5e9';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(tipX, oy);
      ctx.stroke();

      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox, tipY);
      ctx.stroke();

      // Angle arc
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(ox, oy, Math.min(34, rx * scale * 0.5 + 10), -thetaDeg * DEG, 0, false);
      ctx.stroke();
      ctx.fillStyle = isDark ? '#fcd34d' : '#b45309';
      ctx.font = '700 10.5px "IBM Plex Mono", sans-serif';
      ctx.fillText(`θ=${thetaDeg}°`, ox + 38, oy - 10);

      // Resultant vector R
      const ang = Math.atan2(tipY - oy, tipX - ox);
      ctx.strokeStyle = '#f43f5e';
      ctx.fillStyle = '#f43f5e';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(tipX - 11 * Math.cos(ang - 0.45), tipY - 11 * Math.sin(ang - 0.45));
      ctx.lineTo(tipX - 11 * Math.cos(ang + 0.45), tipY - 11 * Math.sin(ang + 0.45));
      ctx.closePath();
      ctx.fill();

      // Draggable knob
      ctx.fillStyle = '#f43f5e';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(tipX, tipY, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Labels
      ctx.font = '700 10.5px "IBM Plex Mono", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = isDark ? '#7dd3fc' : '#0369a1';
      ctx.fillText(`Rₓ = ${formatNum(rx, 1)}`, (ox + tipX) * 0.5, oy + 18);

      ctx.textAlign = 'left';
      ctx.fillStyle = isDark ? '#6ee7b7' : '#047857';
      ctx.fillText(`Rᵧ = ${formatNum(ry, 1)}`, ox + 8, (oy + tipY) * 0.5);

      ctx.fillStyle = isDark ? '#fda4af' : '#be123c';
      ctx.fillText(`R = ${R}`, (ox + tipX) * 0.5 - 12, (oy + tipY) * 0.5 - 10);

      ctx.fillStyle = isDark ? '#cbd5e1' : '#334155';
      ctx.font = '700 10px "Hind Siliguri", sans-serif';
      ctx.fillText('R এর শীর্ষ টেনে কোণ ও মান বদলান', 12, 16);

      ctx.restore();
    };

    draw();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(draw) : null;
    if (ro) ro.observe(wrapper);
    return () => {
      if (ro) ro.disconnect();
    };
  }, [R, thetaDeg, isDark]);

  return (
    <div
      ref={wrapperRef}
      className="relative h-[245px] w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-950 sm:h-[290px]"
    >
      <canvas
        ref={canvasRef}
        onPointerDown={(e) => handlePointer(e, true)}
        onPointerMove={(e) => handlePointer(e, false)}
        onPointerUp={() => {
          draggingRef.current = false;
        }}
        onPointerCancel={() => {
          draggingRef.current = false;
        }}
        className="block h-full w-full cursor-grab touch-none active:cursor-grabbing"
        aria-label="ভেক্টর লম্ব উপাংশ বিভাজন সিমুলেশন"
      />
    </div>
  );
}

function LawnRollerCanvas({ actionMode, forceF, angleDeg, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const wheelPhaseRef = useRef(0);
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
      const h = Math.max(245, Math.round(rect.height));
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

      const isPull = actionMode === 'pull';
      const theta = angleDeg * DEG;
      const fx = forceF * Math.cos(theta);
      const fy = forceF * Math.sin(theta);
      const apparentW = isPull ? Math.max(0, ROLLER_WEIGHT - fy) : ROLLER_WEIGHT + fy;

      // Wheel rolls forward faster when pulling (easier)
      const rollSpeed = (fx / 120) * (isPull ? 1.85 : 0.72);
      wheelPhaseRef.current += dt * rollSpeed;

      ctx.save();
      ctx.scale(dpr, dpr);

      // Sky background
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      if (isDark) {
        sky.addColorStop(0, '#0f172a');
        sky.addColorStop(0.75, '#1e293b');
        sky.addColorStop(1, '#14532d');
      } else {
        sky.addColorStop(0, '#e0f2fe');
        sky.addColorStop(0.75, '#f0f9ff');
        sky.addColorStop(1, '#bbf7d0');
      }
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Lush grass ground
      const groundY = h - 46;
      const grassGrad = ctx.createLinearGradient(0, groundY, 0, h);
      grassGrad.addColorStop(0, isDark ? '#15803d' : '#22c55e');
      grassGrad.addColorStop(1, isDark ? '#14532d' : '#15803d');
      ctx.fillStyle = grassGrad;
      ctx.fillRect(0, groundY, w, h - groundY);

      // Animated scrolling grass blades for sense of motion
      ctx.strokeStyle = isDark ? 'rgba(134,239,172,0.35)' : 'rgba(22,101,52,0.35)';
      ctx.lineWidth = 1.6;
      const bladeSpan = 26;
      const offset = ((wheelPhaseRef.current * 24) % bladeSpan + bladeSpan) % bladeSpan;
      for (let x = -offset; x < w * 0.72; x += bladeSpan) {
        ctx.beginPath();
        ctx.moveTo(x, groundY + 10);
        ctx.lineTo(x + 4, groundY + 2);
        ctx.stroke();
      }

      // Lawn roller wheel (positioned left-center leaving space for Apparent Weight Meter on right)
      const rollerCx = w * 0.34;
      const rollerR = Math.min(34, h * 0.14);
      const rollerCy = groundY - rollerR + 2;

      // Roller metal drum shadow
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(rollerCx, groundY + 3, rollerR * (isPull ? 0.8 : 1.05), 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Roller cylinder
      const drumGrad = ctx.createRadialGradient(rollerCx - 8, rollerCy - 8, 4, rollerCx, rollerCy, rollerR);
      drumGrad.addColorStop(0, '#94a3b8');
      drumGrad.addColorStop(0.65, '#475569');
      drumGrad.addColorStop(1, '#1e293b');
      ctx.fillStyle = drumGrad;
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rollerCx, rollerCy, rollerR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Rotating spokes on wheel
      ctx.save();
      ctx.translate(rollerCx, rollerCy);
      ctx.rotate(wheelPhaseRef.current);
      ctx.strokeStyle = 'rgba(226,232,240,0.5)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * (rollerR - 4), Math.sin(a) * (rollerR - 4));
        ctx.stroke();
      }
      ctx.restore();

      // Handle shaft & Applied Force vector F
      const handleLen = Math.min(72, w * 0.17);
      const hx = isPull
        ? rollerCx + handleLen * Math.cos(theta)
        : rollerCx - handleLen * Math.cos(theta);
      const hy = rollerCy - handleLen * Math.sin(theta);

      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(rollerCx, rollerCy);
      ctx.lineTo(hx, hy);
      ctx.stroke();

      const drawForceArrow = (x1, y1, x2, y2, color, label) => {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.hypot(dx, dy);
        if (len < 6) return;
        const a = Math.atan2(dy, dx);
        ctx.save();
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - 9 * Math.cos(a - 0.5), y2 - 9 * Math.sin(a - 0.5));
        ctx.lineTo(x2 - 9 * Math.cos(a + 0.5), y2 - 9 * Math.sin(a + 0.5));
        ctx.closePath();
        ctx.fill();
        if (label) {
          ctx.font = '700 10px "IBM Plex Mono", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(label, x2 + Math.cos(a) * 14, y2 + Math.sin(a) * 12);
        }
        ctx.restore();
      };

      const vScale = Math.min(62, 22 + forceF * 0.25);
      const fxLen = vScale * Math.cos(theta);
      const fyLen = vScale * Math.sin(theta);

      // Force F arrow
      drawForceArrow(
        rollerCx,
        rollerCy,
        rollerCx + fxLen,
        rollerCy + (isPull ? -fyLen : fyLen),
        '#f59e0b',
        'F'
      );

      // Horizontal component F cosθ (always forward right)
      drawForceArrow(rollerCx, rollerCy, rollerCx + fxLen, rollerCy, '#0ea5e9', 'F cosθ');

      // Vertical component F sinθ (UP for pull, DOWN for push!)
      drawForceArrow(
        rollerCx,
        rollerCy,
        rollerCx,
        rollerCy + (isPull ? -fyLen : fyLen),
        isPull ? '#10b981' : '#ef4444',
        isPull ? '↑ F sinθ' : '↓ F sinθ'
      );

      // Actual Weight W arrow pointing straight down
      drawForceArrow(rollerCx, rollerCy + rollerR * 0.4, rollerCx, groundY + 18, isDark ? '#e2e8f0' : '#0f172a', 'W');

      // --- Right Side: Animated Apparent Weight Meter ---
      const meterW = Math.min(118, w * 0.31);
      const meterX = w - meterW - 14;
      const meterY = 18;
      const meterH = groundY - 28;

      ctx.fillStyle = isDark ? 'rgba(15,23,42,0.88)' : 'rgba(255,255,255,0.94)';
      ctx.strokeStyle = isDark ? '#475569' : '#cbd5e1';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(meterX, meterY, meterW, meterH, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isDark ? '#e2e8f0' : '#0f172a';
      ctx.font = '700 10px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('আপাত ওজন মিটার', meterX + meterW * 0.5, meterY + 17);

      const barAreaTop = meterY + 28;
      const barAreaH = Math.max(40, meterH - 58);
      const maxMeter = 280;
      const barW = 22;
      const bx = meterX + meterW * 0.5 - barW * 0.5;

      // Bar background
      ctx.fillStyle = isDark ? '#1e293b' : '#e2e8f0';
      ctx.beginPath();
      ctx.roundRect(bx, barAreaTop, barW, barAreaH, 6);
      ctx.fill();

      // Actual weight W = 100 N reference notch
      const wNotchY = barAreaTop + barAreaH - (ROLLER_WEIGHT / maxMeter) * barAreaH;
      ctx.strokeStyle = isDark ? '#94a3b8' : '#475569';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([3, 2]);
      ctx.beginPath();
      ctx.moveTo(bx - 12, wNotchY);
      ctx.lineTo(bx + barW + 12, wNotchY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = isDark ? '#cbd5e1' : '#334155';
      ctx.font = '700 8px "IBM Plex Mono", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('W', bx - 14, wNotchY + 3);

      // Apparent weight bar fill
      const fillH = Math.min(1, apparentW / maxMeter) * barAreaH;
      ctx.fillStyle = isPull ? '#10b981' : '#ef4444';
      if (fillH > 2) {
        ctx.beginPath();
        ctx.roundRect(bx, barAreaTop + barAreaH - fillH, barW, fillH, 6);
        ctx.fill();
      }

      ctx.textAlign = 'center';
      ctx.fillStyle = isPull ? (isDark ? '#6ee7b7' : '#047857') : isDark ? '#fca5a5' : '#b91c1c';
      ctx.font = '800 11.5px "IBM Plex Mono", sans-serif';
      ctx.fillText(`${formatNum(apparentW, 1)} N`, meterX + meterW * 0.5, meterY + meterH - 12);

      // Bottom ground caption
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 10.5px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        isPull
          ? 'টানা (Pull): W′ = W − F sinθ → হালকা ও সহজ!'
          : 'ঠেলা (Push): W′ = W + F sinθ → ভারী ও কঠিন!',
        w * 0.44,
        h - 16
      );

      ctx.restore();
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
    };
  }, [actionMode, forceF, angleDeg, isDark]);

  return (
    <div
      ref={wrapperRef}
      className="relative h-[245px] w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-950 sm:h-[290px]"
    >
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="লন রোলার ঠেলা বনাম টানা সিমুলেশন" />
    </div>
  );
}

function SimulationTab() {
  const isDark = useIsDarkMode();
  const [mode, setMode] = useState('lawn'); // 'resolution' | 'lawn'

  // Resolution state
  const [R, setR] = useState(60);
  const [thetaDeg, setThetaDeg] = useState(37);

  // Lawn roller state
  const [actionMode, setActionMode] = useState('pull'); // 'push' | 'pull'
  const [forceF, setForceF] = useState(60);
  const [angleDeg, setAngleDeg] = useState(35);

  const rx = R * Math.cos(thetaDeg * DEG);
  const ry = R * Math.sin(thetaDeg * DEG);

  const fx = forceF * Math.cos(angleDeg * DEG);
  const fy = forceF * Math.sin(angleDeg * DEG);
  const pushW = ROLLER_WEIGHT + fy;
  const pullW = Math.max(0, ROLLER_WEIGHT - fy);
  const currentApparentW = actionMode === 'pull' ? pullW : pushW;

  const resReadouts = [
    { label: 'অনুভূমিক Rₓ (cos)', value: formatNum(rx, 1), unit: 'N', toneClass: 'text-sky-600 dark:text-sky-400' },
    { label: 'উল্লম্ব Rᵧ (sin)', value: formatNum(ry, 1), unit: 'N', toneClass: 'text-emerald-600 dark:text-emerald-400' },
    { label: 'লব্ধি √(Rₓ²+Rᵧ²)', value: formatNum(Math.hypot(rx, ry), 1), unit: 'N', toneClass: 'text-rose-600 dark:text-rose-400' },
    { label: 'কোণ (θ)', value: `${thetaDeg}`, unit: '°', toneClass: 'text-amber-600 dark:text-amber-400' },
  ];

  const lawnReadouts = [
    {
      label: actionMode === 'pull' ? 'আপাত ওজন (টানা)' : 'আপাত ওজন (ঠেলা)',
      value: formatNum(currentApparentW, 1),
      unit: 'N',
      toneClass: actionMode === 'pull' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400',
    },
    { label: 'প্রকৃত ওজন (W)', value: `${ROLLER_WEIGHT}`, unit: 'N', toneClass: 'text-slate-800 dark:text-slate-200' },
    { label: 'সামনের বল (F cosθ)', value: formatNum(fx, 1), unit: 'N', toneClass: 'text-sky-600 dark:text-sky-400' },
    { label: 'উল্লম্ব বল (F sinθ)', value: formatNum(fy, 1), unit: 'N', toneClass: 'text-amber-600 dark:text-amber-400' },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-slate-100/80 p-1.5 dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setMode('resolution')}
          className={`flex min-h-[42px] items-center justify-center rounded-xl px-3 py-2 text-xs font-bold transition-colors sm:text-sm ${
            mode === 'resolution'
              ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-800 dark:text-sky-300'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          লম্ব উপাংশ বিভাজন
        </button>
        <button
          type="button"
          onClick={() => setMode('lawn')}
          className={`flex min-h-[42px] items-center justify-center rounded-xl px-3 py-2 text-xs font-bold transition-colors sm:text-sm ${
            mode === 'lawn'
              ? 'bg-white text-emerald-700 shadow-xs dark:bg-slate-800 dark:text-emerald-300'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          লন রোলার ঠেলা বনাম টানা
        </button>
      </div>

      <GuidedBanner
        text={
          mode === 'resolution'
            ? 'লাল ভেক্টর R এর শীর্ষ আঙুল বা মাউস দিয়ে টেনে দেখুন X ও Y অক্ষে তার ছায়া উপাংশ Rₓ = R cosθ এবং Rᵧ = R sinθ কীভাবে বদলায়।'
            : '"ঠেলা" ও "টানা" বাটনে ক্লিক করে ডান পাশের আপাত ওজন মিটারটি লক্ষ্য করুন—টানলে F sinθ ওজন কমিয়ে রোলারকে হালকা করে!'
        }
      />

      <div className="space-y-3">
        {mode === 'resolution' ? (
          <>
            <ResolutionCanvas
              R={R}
              thetaDeg={thetaDeg}
              onDrag={(nr, nt) => {
                setR(nr);
                setThetaDeg(nt);
              }}
              isDark={isDark}
            />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {resReadouts.map((item) => (
                <div key={item.label} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-center dark:border-slate-700 dark:bg-slate-800/80">
                  <p className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">{item.label}</p>
                  <p className={`mt-0.5 font-mono text-sm font-bold tabular-nums sm:text-base ${item.toneClass}`}>
                    {item.value}
                    <span className="ml-1 text-[11px] font-normal text-slate-500 dark:text-slate-400">{item.unit}</span>
                  </p>
                </div>
              ))}
            </div>
          </>
        ) : (
          <>
            <LawnRollerCanvas
              actionMode={actionMode}
              forceF={forceF}
              angleDeg={angleDeg}
              isDark={isDark}
            />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {lawnReadouts.map((item) => (
                <div key={item.label} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-center dark:border-slate-700 dark:bg-slate-800/80">
                  <p className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">{item.label}</p>
                  <p className={`mt-0.5 font-mono text-sm font-bold tabular-nums sm:text-base ${item.toneClass}`}>
                    {item.value}
                    <span className="ml-1 text-[11px] font-normal text-slate-500 dark:text-slate-400">{item.unit}</span>
                  </p>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Controls immediately below Canvas */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        {mode === 'resolution' ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1">
              <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                <span>মূল ভেক্টরের মান (R)</span>
                <span className="font-mono text-rose-600 dark:text-rose-400">{R} N</span>
              </div>
              <input type="range" min={10} max={100} step={1} value={R} onChange={(e) => setR(parseInt(e.target.value, 10))} className="h-2.5 w-full cursor-pointer accent-rose-600" />
            </label>
            <label className="block space-y-1">
              <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                <span>কোণ (θ)</span>
                <span className="font-mono text-amber-600 dark:text-amber-400">{thetaDeg}°</span>
              </div>
              <input type="range" min={5} max={85} step={1} value={thetaDeg} onChange={(e) => setThetaDeg(parseInt(e.target.value, 10))} className="h-2.5 w-full cursor-pointer accent-amber-500" />
            </label>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setActionMode('pull')}
                className={`min-h-[42px] rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                  actionMode === 'pull'
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:border-emerald-500/80 dark:bg-emerald-500/20 dark:text-emerald-200'
                    : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                টানা (Pull) — W − F sinθ
              </button>
              <button
                type="button"
                onClick={() => setActionMode('push')}
                className={`min-h-[42px] rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                  actionMode === 'push'
                    ? 'border-rose-500 bg-rose-50 text-rose-800 dark:border-rose-500/80 dark:bg-rose-500/20 dark:text-rose-200'
                    : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                ঠেলা (Push) — W + F sinθ
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>প্রযুক্ত বল (F)</span>
                  <span className="font-mono text-amber-600 dark:text-amber-400">{forceF} N</span>
                </div>
                <input type="range" min={10} max={140} step={5} value={forceF} onChange={(e) => setForceF(parseInt(e.target.value, 10))} className="h-2.5 w-full cursor-pointer accent-amber-500" />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>হাতলের কোণ (θ)</span>
                  <span className="font-mono text-sky-600 dark:text-sky-400">{angleDeg}°</span>
                </div>
                <input type="range" min={10} max={70} step={1} value={angleDeg} onChange={(e) => setAngleDeg(parseInt(e.target.value, 10))} className="h-2.5 w-full cursor-pointer accent-sky-600" />
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Mini Diagram: Towing a Boat (নৌকার গুণ টানা) */}
      {mode === 'lawn' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-2 flex items-center gap-2">
            <Anchor className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
              মিনি ডায়াগ্রাম: নৌকার গুণ টানা (লম্বা রশি কেন ভালো?)
            </h4>
          </div>
          <div className="overflow-x-auto">
            <svg viewBox="0 0 420 96" className="h-auto w-full min-w-[290px]">
              <rect x="0" y="0" width="420" height="28" fill={isDark ? '#14532d' : '#bbf7d0'} rx="6" />
              <rect x="0" y="28" width="420" height="68" fill={isDark ? '#0c4a6e' : '#bae6fd'} rx="6" />
              <text x="12" y="18" fontSize="9.5" fontWeight="700" fill={isDark ? '#bbf7d0' : '#166534'}>নদীর পাড়</text>
              {/* Boat */}
              <path d="M 60 66 Q 90 54 120 66 L 112 78 Q 90 82 68 78 Z" fill="#92400e" />
              {/* Long rope (small θ = large F cosθ) */}
              <line x1="114" y1="64" x2="310" y2="26" stroke="#f59e0b" strokeWidth="2.4" />
              <circle cx="310" cy="26" r="4" fill="#ef4444" />
              <text x="220" y="34" fontSize="9" fontWeight="700" fill={isDark ? '#fef3c7' : '#92400e'}>লম্বা রশি (θ ছোট → F cosθ বড়!)</text>
              {/* Forward motion arrow */}
              <line x1="120" y1="66" x2="210" y2="66" stroke="#0284c7" strokeWidth="2.5" markerEnd="url(#boatArrow)" />
              <defs>
                <marker id="boatArrow" markerWidth="7" markerHeight="7" refX="5" refY="3.5" orient="auto">
                  <polygon points="0 0, 7 3.5, 0 7" fill="#0284c7" />
                </marker>
              </defs>
              <text x="165" y="82" textAnchor="middle" fontSize="9" fontWeight="700" fill={isDark ? '#e0f2fe' : '#0369a1'}>সামনের উপাংশ F cosθ</text>
            </svg>
          </div>
        </div>
      )}
    </div>
  );
}

function DerivationTab() {
  const steps = [
    {
      num: '১',
      title: 'লম্ব উপাংশ বিভাজন (X ও Y অক্ষ)',
      desc: 'X অক্ষের সাথে θ কোণে ক্রিয়াশীল R ভেক্টরকে দুটি পরস্পর লম্ব উপাংশে ভাগ করলে:',
      latex: 'R_x = R\\cos\\theta | R_y = R\\sin\\theta',
    },
    {
      num: '২',
      title: 'উপাংশ থেকে মূল ভেক্টর পুনর্গঠন',
      desc: 'পিথাগোরাসের উপপাদ্য অনুযায়ী লম্ব উপাংশদ্বয় থেকে পুনরায় R এর মান ও দিক পাওয়া যায়:',
      latex: 'R = \\sqrt{R_x^2 + R_y^2} | \\tan\\theta = \\frac{R_y}{R_x}',
    },
    {
      num: '৩',
      title: 'লন রোলার ঠেলার ক্ষেত্রে আপাত ওজন',
      desc: 'θ কোণে নিচের দিকে F বল দিলে উল্লম্ব উপাংশ F sinθ প্রকৃত ওজন W-এর সাথে যুক্ত হয়:',
      latex: "W'_{\\text{push}} = W + F\\sin\\theta",
    },
    {
      num: '৪',
      title: 'লন রোলার টানার ক্ষেত্রে আপাত ওজন',
      desc: 'θ কোণে উপরের দিকে F বল দিলে উল্লম্ব উপাংশ F sinθ ওজনের বিপরীতে কাজ করে:',
      latex: "W'_{\\text{pull}} = W - F\\sin\\theta",
    },
    {
      num: '৫',
      title: 'নৌকার গুণ টানার শর্ত',
      desc: 'রশি যত লম্বা হয় কোণ θ তত ছোট হয়; ফলে সামনের কার্যকর বল F cosθ সর্বোচ্চ হয় এবং পাড়ের দিকে টান F sinθ কমে।',
      latex: 'F_{\\text{forward}} = F\\cos\\theta | F_{\\text{bank}} = F\\sin\\theta',
    },
  ];

  return (
    <div className="space-y-3">
      <FormulaRenderer
        latex="R_x = R\cos\theta | R_y = R\sin\theta | W'_{\text{pull}} = W - F\sin\theta"
        label="মূল সূত্রসমূহ"
      />
      <div className="space-y-3">
        {steps.map((s) => (
          <div key={s.num} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-2 flex items-center gap-2">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-sky-100 text-xs font-bold text-sky-800 dark:bg-sky-500/20 dark:text-sky-200">{s.num}</span>
              <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 sm:text-sm">{s.title}</h4>
            </div>
            <p className="mb-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{s.desc}</p>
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
      q: 'লন রোলার ঠেলার চেয়ে টানা সহজ কেন?',
      a: 'ঠেলার সময় প্রযুক্ত বল F-এর উল্লম্ব উপাংশ F sinθ নিচের দিকে কাজ করে, ফলে আপাত ওজন বেড়ে W + F sinθ হয় এবং ঘর্ষণও বাড়ে। কিন্তু টানার সময় F sinθ উপরের দিকে কাজ করে প্রকৃত ওজন কমিয়ে W − F sinθ করে—তাই রোলার হালকা মনে হয় এবং সহজে এগিয়ে চলে।',
    },
    {
      q: 'নৌকার গুণ লম্বা রশি দিয়ে টানা হয় কেন?',
      a: 'গুণ টানার রশি যত লম্বা হয়, পাড়ের সাথে উৎপন্ন কোণ θ তত ছোট হয়। cosθ এর মান ছোট কোণে বড় (≈1) হওয়ায় সামনের দিকে নৌকা টানার কার্যকর বল F cosθ অনেক বেড়ে যায় এবং নৌকা পাড়ে ধাক্কা খাওয়ার প্রবণতা (F sinθ) কমে।',
    },
    {
      q: 'পাখি আকাশে কীভাবে ডানা ঝাপটে ওড়ে?',
      a: 'পাখি ডানা দিয়ে তির্যকভাবে বাতাসে ধাক্কা দিলে বাতাসের প্রতিক্রিয়া বল (নিউটনের ৩য় সূত্র) দুটি উপাংশে ভাগ হয়—উল্লম্ব উপাংশ পাখিকে ওজনকে ব্যালান্স করে আকাশে ভাসিয়ে রাখে এবং অনুভূমিক উপাংশ পাখিকে সামনে এগিয়ে নিয়ে যায়।',
    },
  ];

  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div key={item.q} className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <button type="button" onClick={() => setOpenIdx(isOpen ? -1 : idx)} aria-expanded={isOpen} className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-xs font-bold text-slate-900 hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-slate-800/70 sm:text-sm">
              <span>{item.q}</span>
              {isOpen ? <ChevronDown className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" /> : <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />}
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
  const [fVal] = useState(60);
  const [theta, setTheta] = useState(30);
  const [rows, setRows] = useState(() => [
    { id: 1, th: 15, f: 60, push: ROLLER_WEIGHT + 60 * Math.sin(15 * DEG), pull: ROLLER_WEIGHT - 60 * Math.sin(15 * DEG) },
    { id: 2, th: 35, f: 60, push: ROLLER_WEIGHT + 60 * Math.sin(35 * DEG), pull: ROLLER_WEIGHT - 60 * Math.sin(35 * DEG) },
    { id: 3, th: 60, f: 60, push: ROLLER_WEIGHT + 60 * Math.sin(60 * DEG), pull: ROLLER_WEIGHT - 60 * Math.sin(60 * DEG) },
  ]);

  const addReading = () => {
    const fy = fVal * Math.sin(theta * DEG);
    setRows((prev) =>
      [...prev.filter((r) => r.th !== theta), { id: Date.now(), th: theta, f: fVal, push: ROLLER_WEIGHT + fy, pull: Math.max(0, ROLLER_WEIGHT - fy) }].sort((a, b) => a.th - b.th)
    );
  };

  const svgW = 460;
  const svgH = 215;
  const padL = 46;
  const padR = 16;
  const padT = 18;
  const padB = 36;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const mapX = (t) => padL + ((t - 10) / 60) * plotW;
  const mapY = (wVal) => padT + plotH - (wVal / 170) * plotH;

  const pushPts = Array.from({ length: 13 }, (_, i) => {
    const t = 10 + i * 5;
    return `${mapX(t)},${mapY(ROLLER_WEIGHT + fVal * Math.sin(t * DEG))}`;
  }).join(' ');
  const pullPts = Array.from({ length: 13 }, (_, i) => {
    const t = 10 + i * 5;
    return `${mapX(t)},${mapY(ROLLER_WEIGHT - fVal * Math.sin(t * DEG))}`;
  }).join(' ');

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <PracticalStepHeader step={1} title="কোণ θ পরিবর্তন করে আপাত ওজন তুলনা করুন" hint={`স্থির বল F = ${fVal} N, প্রকৃত ওজন W = ${ROLLER_WEIGHT} N`} />
        <label className="block max-w-md space-y-1">
          <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
            <span>হাতলের কোণ (θ)</span>
            <span className="font-mono text-sky-600 dark:text-sky-400">{theta}°</span>
          </div>
          <input type="range" min={10} max={70} step={5} value={theta} onChange={(e) => setTheta(parseInt(e.target.value, 10))} className="h-2.5 w-full cursor-pointer accent-sky-600" />
        </label>
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={addReading} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-700">
            <Plus className="h-3.5 w-3.5" />
            <span>রিডিং নিন</span>
          </button>
          <button type="button" onClick={() => setRows([])} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 dark:border-rose-900/60 dark:bg-rose-500/10 dark:text-rose-300">
            সব মুছুন
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <PracticalStepHeader step={2} title="পর্যবেক্ষণ ছক (θ, F, ঠেলা ও টানার আপাত ওজন)" hint={`মোট ${toBengaliNumber(rows.length)}টি রিডিং`} />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[360px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400">
                <th className="py-2 pr-2">কোণ θ</th>
                <th className="py-2 pr-2">F (N)</th>
                <th className="py-2 pr-2">ঠেলা W′ (N)</th>
                <th className="py-2 pr-2">টানা W′ (N)</th>
                <th className="py-2 text-right">মুছুন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums dark:divide-slate-800">
              {rows.map((r) => (
                <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                  <td className="py-2 pr-2 font-bold text-sky-600 dark:text-sky-400">{r.th}°</td>
                  <td className="py-2 pr-2">{r.f}</td>
                  <td className="py-2 pr-2 font-bold text-rose-600 dark:text-rose-400">{formatNum(r.push, 1)}</td>
                  <td className="py-2 pr-2 font-bold text-emerald-600 dark:text-emerald-400">{formatNum(r.pull, 1)}</td>
                  <td className="py-2 text-right">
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

      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <PracticalStepHeader step={3} title="θ বনাম আপাত ওজন (লাল = ঠেলা, সবুজ = টানা)" hint="মাঝের ড্যাশড রেখাটি প্রকৃত ওজন W = 100 N।" />
        <div className="overflow-x-auto">
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="h-auto w-full min-w-[300px]">
            <line x1={padL} y1={mapY(ROLLER_WEIGHT)} x2={svgW - padR} y2={mapY(ROLLER_WEIGHT)} stroke="#94a3b8" strokeDasharray="4 4" strokeWidth="1.2" />
            <polyline fill="none" stroke="#ef4444" strokeWidth="2" points={pushPts} />
            <polyline fill="none" stroke="#10b981" strokeWidth="2" points={pullPts} />
            {rows.map((r) => (
              <g key={r.id}>
                <circle cx={mapX(r.th)} cy={mapY(r.push)} r="4" fill="#ef4444" />
                <circle cx={mapX(r.th)} cy={mapY(r.pull)} r="4" fill="#10b981" />
              </g>
            ))}
            {[10, 25, 40, 55, 70].map((t) => (
              <text key={t} x={mapX(t)} y={padT + plotH + 14} textAnchor="middle" fontSize="9" fill={isDark ? '#94a3b8' : '#64748b'}>{t}°</text>
            ))}
            <text x={padL + plotW / 2} y={svgH - 4} textAnchor="middle" fontSize="10" fontWeight="600" fill={isDark ? '#e2e8f0' : '#1e293b'}>হাতলের কোণ θ (°)</text>
          </svg>
        </div>
      </div>
    </div>
  );
}

function ApplicationTab() {
  const apps = [
    {
      icon: Luggage,
      title: 'ট্রলি ব্যাগ ও শপিং কার্ট টানা',
      tag: 'W − F sinθ প্রভাব',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'বিমানবন্দরে ভারী ট্রলি ব্যাগ ঠেলার বদলে হাতল দিয়ে কোণ করে টেনে নিলে এর আপাত ওজন কমে যায় এবং সহজেই বহন করা যায়।',
    },
    {
      icon: Anchor,
      title: 'নৌকার গুণ টানা',
      tag: 'অনুভূমিক উপাংশ F cosθ',
      accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'গ্রামের নদীতে মাঝিরা লম্বা রশি দিয়ে পাড় থেকে নৌকা টানলে কোণ ছোট থাকে বলে কম কষ্টে বেশি সামনের বল পাওয়া যায়।',
    },
    {
      icon: Plane,
      title: 'বিমানের ডানার লিফট ও পাখির ওড়া',
      tag: 'লম্ব উপাংশ বিভাজন',
      accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      desc: 'বাতাসের প্রতিক্রিয়া বলকে অনুভূমিক ও উল্লম্ব উপাংশে বিভাজিত করে পাখি ও বিমান উভয়ই অভিকর্ষকে জয় করে আকাশে উড়ে চলে।',
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {apps.map((app) => {
        const Icon = app.icon;
        return (
          <div key={app.title} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${app.accent}`}>
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400">{app.tag}</p>
            <h3 className="font-display mt-0.5 text-base font-bold text-slate-900 dark:text-slate-50">{app.title}</h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-sm">{app.desc}</p>
          </div>
        );
      })}
    </div>
  );
}

export function VectorResolutionLawnLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
