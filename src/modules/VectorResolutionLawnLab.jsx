import { useEffect, useRef, useState } from 'react';
import {
  Anchor,
  ChevronDown,
  ChevronRight,
  Compass,
  Luggage,
  Plane,
  Plus,
  Target,
  Trash2,
  Trophy,
  Bird,
  Ship,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { StickyCanvasShell } from '../components/StickyCanvasShell';
import { useProgress } from '../context/ProgressContext';
import { toBengaliNumber } from '../data/subjects';

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const ROLLER_WEIGHT = 200; // N (actual weight W = 200 N as specified in challenge)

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

// Mode A: 4-Quadrant Rectangular Components Canvas
function ResolutionCanvas({ R, thetaDeg, onDrag, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const draggingRef = useRef(false);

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
    const w = rect.width;
    const h = rect.height;
    const ox = w * 0.5;
    const oy = h * 0.5;
    const scale = Math.min(w, h) * 0.35 / 100;

    const dx = (px - ox) / scale;
    const dy = (oy - py) / scale;
    const nextR = Math.max(10, Math.min(100, Math.round(Math.hypot(dx, dy))));
    const nextTheta = Math.round(Math.atan2(dy, dx) * RAD);
    onDrag(nextR, (nextTheta + 360) % 360);
  };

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

      const ox = w * 0.5;
      const oy = h * 0.5;
      const scale = Math.min(w, h) * 0.35 / 100;

      ctx.save();
      ctx.scale(dpr, dpr);

      ctx.fillStyle = isDark ? '#0f172a' : '#f8fafc';
      ctx.fillRect(0, 0, w, h);

      // Grid lines
      const gridStep = 20 * scale;
      ctx.strokeStyle = isDark ? 'rgba(51,65,85,0.45)' : 'rgba(203,213,225,0.75)';
      ctx.lineWidth = 1;
      for (let x = ox % gridStep; x < w; x += gridStep) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = oy % gridStep; y < h; y += gridStep) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // X and Y Axes
      ctx.strokeStyle = isDark ? '#94a3b8' : '#334155';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, oy);
      ctx.lineTo(w, oy);
      ctx.moveTo(ox, 0);
      ctx.lineTo(ox, h);
      ctx.stroke();

      const rad = thetaDeg * DEG;
      const rx = R * Math.cos(rad);
      const ry = R * Math.sin(rad);
      const tipX = ox + rx * scale;
      const tipY = oy - ry * scale;

      // Dashed projection lines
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

      // Components on axes
      ctx.strokeStyle = '#0ea5e9';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(tipX, oy);
      ctx.stroke();

      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox, tipY);
      ctx.stroke();

      // Vector R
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

      ctx.fillStyle = isDark ? '#e2e8f0' : '#1e293b';
      ctx.font = '700 10px "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`R = ${R}, θ = ${thetaDeg}° (Rx: ${formatNum(rx, 1)}, Ry: ${formatNum(ry, 1)})`, 12, 18);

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
      className="glass-subtle sim-canvas-stage relative h-[190px] w-full overflow-hidden rounded-xl sm:h-[240px]"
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
        aria-label="লম্ব উপাংশ বিভাজন ৪-কোয়াড্র্যান্ট"
      />
    </div>
  );
}

// Mode B: Lawn Roller Canvas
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
      const h = Math.max(190, Math.round(rect.height));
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

      const rollSpeed = (fx / 120) * (isPull ? 1.85 : 0.72);
      wheelPhaseRef.current += dt * rollSpeed;

      ctx.save();
      ctx.scale(dpr, dpr);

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

      const groundY = h - 46;
      const grassGrad = ctx.createLinearGradient(0, groundY, 0, h);
      grassGrad.addColorStop(0, isDark ? '#15803d' : '#22c55e');
      grassGrad.addColorStop(1, isDark ? '#14532d' : '#15803d');
      ctx.fillStyle = grassGrad;
      ctx.fillRect(0, groundY, w, h - groundY);

      // Roller wheel
      const rollerCx = w * 0.34;
      const rollerR = Math.min(34, h * 0.14);
      const rollerCy = groundY - rollerR + 2;

      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(rollerCx, groundY + 3, rollerR * (isPull ? 0.8 : 1.05), 6, 0, 0, Math.PI * 2);
      ctx.fill();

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

      drawForceArrow(rollerCx, rollerCy, rollerCx + fxLen, rollerCy + (isPull ? -fyLen : fyLen), '#f59e0b', 'F');
      drawForceArrow(rollerCx, rollerCy, rollerCx + fxLen, rollerCy, '#0ea5e9', 'F cosθ');
      drawForceArrow(rollerCx, rollerCy, rollerCx, rollerCy + (isPull ? -fyLen : fyLen), isPull ? '#10b981' : '#ef4444', isPull ? '↑ F sinθ' : '↓ F sinθ');
      drawForceArrow(rollerCx, rollerCy + rollerR * 0.4, rollerCx, groundY + 18, isDark ? '#e2e8f0' : '#0f172a', 'W');

      // Apparent Weight Meter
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
      ctx.font = '700 10px "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('আপাত ওজন মিটার (W = 200 N)', meterX + meterW * 0.5, meterY + 17);

      const barAreaTop = meterY + 28;
      const barAreaH = Math.max(40, meterH - 58);
      const maxMeter = 320;
      const barW = 22;
      const bx = meterX + meterW * 0.5 - barW * 0.5;

      ctx.fillStyle = isDark ? '#1e293b' : '#e2e8f0';
      ctx.beginPath();
      ctx.roundRect(bx, barAreaTop, barW, barAreaH, 6);
      ctx.fill();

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
    <div ref={wrapperRef} className="glass-subtle sim-canvas-stage relative h-[190px] w-full overflow-hidden rounded-xl sm:h-[240px]">
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="লন রোলার সিমুলেশন" />
    </div>
  );
}

// Mode C: Boat Towing Canvas (নৌকার গুণ টানা)
function BoatTowingCanvas({ forceF, angleDeg, ropeLength, isDark }) {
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

      ctx.fillStyle = isDark ? '#0f172a' : '#f8fafc';
      ctx.fillRect(0, 0, w, h);

      // River bank & water
      ctx.fillStyle = isDark ? '#14532d' : '#bbf7d0';
      ctx.fillRect(0, 0, w, 44); // Bank
      ctx.fillStyle = isDark ? '#0c4a6e' : '#bae6fd';
      ctx.fillRect(0, 44, w, h - 44); // Water

      ctx.fillStyle = isDark ? '#86efac' : '#166534';
      ctx.font = '700 10px "Noto Sans Bengali", sans-serif';
      ctx.fillText('নদীর পাড় (লোক গুণ টানছে)', 12, 28);

      // Boat position on water
      const boatX = w * 0.35;
      const boatY = h * 0.65;

      // Person position on bank based on rope length & angle
      const theta = angleDeg * DEG;
      const manX = boatX + ropeLength * Math.cos(theta) * 1.4;
      const manY = 22;

      // Rope line
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(boatX, boatY - 10);
      ctx.lineTo(manX, manY);
      ctx.stroke();

      // Boat hull
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.moveTo(boatX - 35, boatY - 12);
      ctx.quadraticCurveTo(boatX, boatY + 12, boatX + 35, boatY - 12);
      ctx.lineTo(boatX + 26, boatY - 26);
      ctx.lineTo(boatX - 26, boatY - 26);
      ctx.closePath();
      ctx.fill();

      // Forward thrust component vector F cosθ
      const forwardLen = forceF * Math.cos(theta) * 0.7;
      ctx.strokeStyle = '#0284c7';
      ctx.fillStyle = '#0284c7';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(boatX, boatY - 18);
      ctx.lineTo(boatX + forwardLen + 20, boatY - 18);
      ctx.stroke();

      ctx.fillStyle = isDark ? '#e0f2fe' : '#0369a1';
      ctx.font = '700 10.5px "IBM Plex Mono", sans-serif';
      ctx.fillText(`F cosθ = ${formatNum(forceF * Math.cos(theta), 1)} N (সামনের বল)`, boatX, boatY + 22);

      ctx.restore();
    };

    draw();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(draw) : null;
    if (ro) ro.observe(wrapper);
    return () => {
      if (ro) ro.disconnect();
    };
  }, [forceF, angleDeg, ropeLength, isDark]);

  return (
    <div ref={wrapperRef} className="glass-subtle sim-canvas-stage relative h-[190px] w-full overflow-hidden rounded-xl sm:h-[240px]">
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="নৌকার গুণ টানা সিমুলেশন" />
    </div>
  );
}

// Mode D: Bird Flight Canvas (পাখির উড্ডয়ন)
function BirdFlightCanvas({ wingAngleDeg, isDark }) {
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

      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, isDark ? '#0f172a' : '#bae6fd');
      sky.addColorStop(1, isDark ? '#1e293b' : '#e0f2fe');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      const bx = w * 0.5;
      const by = h * 0.45;

      // Bird body
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.ellipse(bx, by, 22, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      // Bird head
      ctx.beginPath();
      ctx.arc(bx + 18, by - 6, 8, 0, Math.PI * 2);
      ctx.fill();

      // Flapping wings based on wingAngleDeg
      const wingSpan = 50;
      const wingLift = Math.sin(wingAngleDeg * DEG) * 22;

      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      // Left wing
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx - wingSpan, by - wingLift);
      ctx.stroke();
      // Right wing
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + wingSpan, by - wingLift);
      ctx.stroke();

      // Reaction force vectors R1, R2 pointing up-forward
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(bx - 20, by - wingLift);
      ctx.lineTo(bx - 40, by - wingLift - 30);
      ctx.moveTo(bx + 20, by - wingLift);
      ctx.lineTo(bx + 40, by - wingLift - 30);
      ctx.stroke();

      ctx.fillStyle = isDark ? '#e2e8f0' : '#0f172a';
      ctx.font = '700 11px "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('পাখির ডানা ঝাপটানো ও লব্ধি প্রতিক্রিয়া বল (Lift & Thrust)', bx, h - 24);

      ctx.restore();
    };

    draw();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(draw) : null;
    if (ro) ro.observe(wrapper);
    return () => {
      if (ro) ro.disconnect();
    };
  }, [wingAngleDeg, isDark]);

  return (
    <div ref={wrapperRef} className="glass-subtle sim-canvas-stage relative h-[190px] w-full overflow-hidden rounded-xl sm:h-[240px]">
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="পাখির উড্ডয়ন সিমুলেশন" />
    </div>
  );
}

function SimulationTab() {
  const isDark = useIsDarkMode();
  const { awardQuizXp } = useProgress();
  const [mode, setMode] = useState('resolution'); // 'resolution' | 'lawn' | 'boat' | 'bird'

  // Resolution state
  const [R, setR] = useState(60);
  const [thetaDeg, setThetaDeg] = useState(37);

  // Lawn roller state
  const [actionMode, setActionMode] = useState('pull'); // 'push' | 'pull'
  const [forceF, setForceF] = useState(100); // 100 N as per challenge
  const [angleDeg, setAngleDeg] = useState(30); // 30° as per challenge

  // Boat towing state
  const [boatForce, setBoatForce] = useState(80);
  const [boatAngle, setBoatAngle] = useState(25);
  const [ropeLen, setRopeLen] = useState(80);

  // Bird flight state
  const [wingAngle, setWingAngle] = useState(45);

  const rx = R * Math.cos(thetaDeg * DEG);
  const ry = R * Math.sin(thetaDeg * DEG);

  const fx = forceF * Math.cos(angleDeg * DEG);
  const fy = forceF * Math.sin(angleDeg * DEG);
  const pushW = ROLLER_WEIGHT + fy;
  const pullW = Math.max(0, ROLLER_WEIGHT - fy);
  const currentApparentW = actionMode === 'pull' ? pullW : pushW;

  // Challenge: W = 200 N, F = 100 N, Pull mode, apparent weight = 150 N -> W - F sinθ = 150 => 100 sinθ = 50 => sinθ = 0.5 => θ = 30°
  const challengeSolved = mode === 'lawn' && actionMode === 'pull' && ROLLER_WEIGHT === 200 && forceF === 100 && Math.abs(angleDeg - 30) <= 1 && Math.abs(currentApparentW - 150) <= 0.5;
  const [challengeClaimed, setChallengeClaimed] = useState(false);

  useEffect(() => {
    if (challengeSolved && !challengeClaimed) {
      setChallengeClaimed(true);
      awardQuizXp(); // +20 XP reward
    }
  }, [challengeSolved, challengeClaimed, awardQuizXp]);

  const resReadouts = [
    { label: 'অনুভূমিক Rₓ', value: formatNum(rx, 1), unit: 'N', toneClass: 'text-sky-600 dark:text-sky-400' },
    { label: 'উল্লম্ব Rᵧ', value: formatNum(ry, 1), unit: 'N', toneClass: 'text-emerald-600 dark:text-emerald-400' },
    { label: 'লব্ধি |R|', value: formatNum(Math.hypot(rx, ry), 1), unit: 'N', toneClass: 'text-rose-600 dark:text-rose-400' },
    { label: 'কোণ θ', value: `${thetaDeg}`, unit: '°', toneClass: 'text-amber-600 dark:text-amber-400' },
  ];

  const lawnReadouts = [
    { label: 'আপাত ওজন W′', value: formatNum(currentApparentW, 1), unit: 'N', toneClass: 'text-emerald-600 dark:text-emerald-400' },
    { label: 'প্রকৃত ওজন W', value: `${ROLLER_WEIGHT}`, unit: 'N', toneClass: 'text-slate-800 dark:text-slate-200' },
    { label: 'সামনের বল F cosθ', value: formatNum(fx, 1), unit: 'N', toneClass: 'text-sky-600 dark:text-sky-400' },
    { label: 'উল্লম্ব বল F sinθ', value: formatNum(fy, 1), unit: 'N', toneClass: 'text-amber-600 dark:text-amber-400' },
  ];

  return (
    <div className="space-y-4">
      {/* 4 Mode Pills */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl bg-slate-200/80 p-1.5 dark:bg-slate-800/80">
        {[
          { id: 'resolution', label: 'লম্ব উপাংশ' },
          { id: 'lawn', label: 'লন রোলার' },
          { id: 'boat', label: 'নৌকার গুণ' },
          { id: 'bird', label: 'পাখির উড্ডয়ন' },
        ].map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMode(m.id)}
            className={`flex min-h-[38px] flex-1 items-center justify-center rounded-xl px-2 py-1.5 text-xs font-bold transition-colors ${
              mode === m.id
                ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-900 dark:text-sky-300'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <GuidedBanner
        text={
          mode === 'resolution'
            ? 'ভেক্টর R এর শীর্ষ টেনে ৪টি কোয়াড্রেন্টে উপাংশ Rₓ ও Rᵧ এর চিহ্ন (+ / −) পর্যবেক্ষণ করুন।'
            : mode === 'lawn'
              ? 'লন রোলারের আসল ওজন 200 N ও বল 100 N রেখে টানা মোডে কোণ 30° সেট করে আপাত ওজন 150 N নিশ্চিত করুন!'
              : mode === 'boat'
                ? 'নৌকার গুণ টানার সময় রশির কোণ ও বল পরিবর্তন করে সামনের কার্যকর বল F cosθ বিশ্লেষণ করুন।'
                : 'পাখির ডানা ঝাপটানোর কোণ পরিবর্তন করে লিফট ও থ্রাস্ট বল পর্যবেক্ষণ করুন।'
        }
      />

      <StickyCanvasShell
        title={
          mode === 'resolution'
            ? 'লম্ব উপাংশ বিভাজন (৪ কোয়াড্র্যান্ট)'
            : mode === 'lawn'
              ? 'লন রোলার ঠেলা বনাম টানা (W = 200 N)'
              : mode === 'boat'
                ? 'নৌকার গুণ টানা ফিজিক্স'
                : 'পাখির উড্ডয়ন ও রিঅ্যাকশন ফোর্স'
        }
      >
        {mode === 'resolution' && (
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
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2">
              {resReadouts.map((item) => (
                <div key={item.label} className="glass-subtle min-w-0 rounded-xl px-2 py-1.5 text-center sm:p-2.5">
                  <p className="truncate text-[10px] font-medium text-slate-700 dark:text-slate-200">{item.label}</p>
                  <p className={`mt-0.5 font-mono text-xs font-bold tabular-nums sm:text-sm ${item.toneClass}`}>
                    {item.value} <span className="text-[10px] font-normal text-slate-700 dark:text-slate-200">{item.unit}</span>
                  </p>
                </div>
              ))}
            </div>
          </>
        )}

        {mode === 'lawn' && (
          <>
            <LawnRollerCanvas
              actionMode={actionMode}
              forceF={forceF}
              angleDeg={angleDeg}
              isDark={isDark}
            />
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2">
              {lawnReadouts.map((item) => (
                <div key={item.label} className="glass-subtle min-w-0 rounded-xl px-2 py-1.5 text-center sm:p-2.5">
                  <p className="truncate text-[10px] font-medium text-slate-700 dark:text-slate-200">{item.label}</p>
                  <p className={`mt-0.5 font-mono text-xs font-bold tabular-nums sm:text-sm ${item.toneClass}`}>
                    {item.value} <span className="text-[10px] font-normal text-slate-700 dark:text-slate-200">{item.unit}</span>
                  </p>
                </div>
              ))}
            </div>
          </>
        )}

        {mode === 'boat' && <BoatTowingCanvas forceF={boatForce} angleDeg={boatAngle} ropeLength={ropeLen} isDark={isDark} />}
        {mode === 'bird' && <BirdFlightCanvas wingAngleDeg={wingAngle} isDark={isDark} />}
      </StickyCanvasShell>

      {/* Controls */}
      <div className="glass-card rounded-2xl p-3.5">
        {mode === 'resolution' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">ভেক্টরের মান (R): {R} N</span>
              <input type="range" min={10} max={100} step={1} value={R} onChange={(e) => setR(parseInt(e.target.value, 10))} className="h-2.5 w-full cursor-pointer accent-rose-600" />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">কোণ (θ): {thetaDeg}°</span>
              <input type="range" min={0} max={360} step={1} value={thetaDeg} onChange={(e) => setThetaDeg(parseInt(e.target.value, 10))} className="h-2.5 w-full cursor-pointer accent-amber-500" />
            </label>
          </div>
        )}

        {mode === 'lawn' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setActionMode('pull')}
                className={`min-h-[40px] rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                  actionMode === 'pull'
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200'
                    : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-white/15 dark:bg-white/10 dark:text-slate-300'
                }`}
              >
                টানা (Pull) — W − F sinθ
              </button>
              <button
                type="button"
                onClick={() => setActionMode('push')}
                className={`min-h-[40px] rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                  actionMode === 'push'
                    ? 'border-rose-500 bg-rose-50 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200'
                    : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-white/15 dark:bg-white/10 dark:text-slate-300'
                }`}
              >
                ঠেলা (Push) — W + F sinθ
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">প্রযুক্ত বল (F): {forceF} N</span>
                <input type="range" min={20} max={180} step={5} value={forceF} onChange={(e) => setForceF(parseInt(e.target.value, 10))} className="h-2.5 w-full cursor-pointer accent-amber-500" />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">হাতলের কোণ (θ): {angleDeg}°</span>
                <input type="range" min={10} max={75} step={1} value={angleDeg} onChange={(e) => setAngleDeg(parseInt(e.target.value, 10))} className="h-2.5 w-full cursor-pointer accent-sky-600" />
              </label>
            </div>
          </div>
        )}

        {mode === 'boat' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">টানার বল (F): {boatForce} N</span>
              <input type="range" min={20} max={150} step={5} value={boatForce} onChange={(e) => setBoatForce(parseInt(e.target.value, 10))} className="h-2.5 w-full cursor-pointer accent-sky-600" />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">রশির কোণ (θ): {boatAngle}°</span>
              <input type="range" min={10} max={75} step={1} value={boatAngle} onChange={(e) => setBoatAngle(parseInt(e.target.value, 10))} className="h-2.5 w-full cursor-pointer accent-amber-500" />
            </label>
          </div>
        )}

        {mode === 'bird' && (
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">ডানা ঝাপটানোর কোণ: {wingAngle}°</span>
            <input type="range" min={15} max={75} step={1} value={wingAngle} onChange={(e) => setWingAngle(parseInt(e.target.value, 10))} className="h-2.5 w-full cursor-pointer accent-emerald-600" />
          </label>
        )}
      </div>

      {/* Mini Lab Challenge */}
      <div
        className={`flex items-start gap-2.5 rounded-2xl border p-3.5 text-xs sm:text-sm ${
          challengeSolved
            ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/35 dark:text-emerald-200'
            : 'border-amber-200 bg-amber-50/75 text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/25 dark:text-amber-200'
        }`}
      >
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
            লন রোলারের আসল ওজন <strong>200 N</strong> ও বল <strong>100 N</strong> হলে টানা মোডে কোণ <strong>30°</strong> সেট করো যেন আপাত ওজন ঠিক <strong>150 N</strong> হয়! বর্তমান আপাত ওজন: <strong>{formatNum(currentApparentW, 1)} N</strong>।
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
      title: 'লম্ব উপাংশ বিভাজন',
      desc: 'R ভেক্টরকে দুটি লম্ব উপাংশে ভাগ করা:',
      latex: 'R_x = R\\cos\\theta | R_y = R\\sin\\theta',
    },
    {
      num: '২',
      title: 'লন রোলার ঠেলা (Push)',
      desc: 'F বলের উল্লম্ব উপাংশ নিচে কাজ করায় আপাত ওজন বৃদ্ধি পায়:',
      latex: "W'_{\\text{push}} = W + F\\sin\\theta",
    },
    {
      num: '৩',
      title: 'লন রোলার টানা (Pull)',
      desc: 'F বলের উল্লম্ব উপাংশ উপরে কাজ করায় আপাত ওজন হ্রাস পায়:',
      latex: "W'_{\\text{pull}} = W - F\\sin\\theta",
    },
  ];

  return (
    <div className="space-y-3">
      <FormulaRenderer latex="R_x = R\cos\theta | W'_{\text{pull}} = W - F\sin\theta" label="উপাংশ ও লন রোলার সূত্র" />
      <div className="space-y-3">
        {steps.map((s) => (
          <div key={s.num} className="glass-card rounded-2xl p-3 sm:p-3">
            <div className="mb-2 flex items-center gap-2">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-sky-100 text-xs font-bold text-sky-800 dark:bg-sky-500/20 dark:text-sky-200">{s.num}</span>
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
      q: 'লন রোলার ঠেলার চেয়ে টানা সহজ কেন?',
      a: 'ঠেলার সময় F sinθ ওজন বাড়ায় (W + F sinθ), আর টানার সময় ওজন কমায় (W − F sinθ)। ওজন কম হওয়ায় টানলে ঘর্ষণ কম হয় এবং রোলার সহজে চলে।',
    },
    {
      q: 'গুণের রশি লম্বা রাখা হয় কেন?',
      a: 'রশি লম্বা হলে কোণ θ ছোট হয়, ফলে কার্যকর সামনের বল F cosθ সর্বোচ্চ হয় এবং পাড়ের দিকে টান কমে যায়।',
    },
    {
      q: 'পাখি কীভাবে আকাশে ভেসে থাকে ও সামনে এগোয়?',
      a: 'ডানা ঝাপটানোর মাধ্যমে বায়ুর প্রতিক্রিয়া বলের উল্লম্ব অংশ ওজন সামলায় এবং অনুভূমিক অংশ সামনে এগিয়ে নেয়।',
    },
    {
      q: 'ট্রলি ব্যাগের হাতল বাঁকা করে টানলে কী সুবিধা হয়?',
      a: 'হাতল ধরে কোণ করে টানলে উল্লম্ব উপাংশ হাতের ওপর বা ব্যাগের মেঝের ওপর চাপ কমিয়ে এটিকে অনেক হালকা করে তোলে।',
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
              {isOpen ? <ChevronDown className="h-4 w-4 text-sky-600" /> : <ChevronRight className="h-4 w-4 text-slate-400" />}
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
  const [theta, setTheta] = useState(30);
  const [rows, setRows] = useState(() => [
    { id: 1, th: 30, f: 100, push: 250, pull: 150 },
    { id: 2, th: 45, f: 100, push: 270.7, pull: 129.3 },
  ]);

  const addReading = () => {
    const fy = 100 * Math.sin(theta * DEG);
    setRows((prev) => [...prev.filter((r) => r.th !== theta), { id: Date.now(), th: theta, f: 100, push: 200 + fy, pull: 200 - fy }].sort((a, b) => a.th - b.th));
  };

  return (
    <div className="space-y-4">
      <div className="glass-card rounded-2xl p-3.5">
        <PracticalStepHeader step={1} title="কোণ পরিবর্তন করে পরিমাপ করুন" hint="W = 200 N, F = 100 N" />
        <label className="block max-w-md space-y-1">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">কোণ θ: {theta}°</span>
          <input type="range" min={10} max={60} step={5} value={theta} onChange={(e) => setTheta(parseInt(e.target.value, 10))} className="h-2.5 w-full cursor-pointer accent-sky-600" />
        </label>
        <button type="button" onClick={addReading} className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white">
          <Plus className="h-3.5 w-3.5" />
          <span>রিডিং নিন</span>
        </button>
      </div>

      <div className="glass-card rounded-2xl p-3.5">
        <PracticalStepHeader step={2} title="পর্যবেক্ষণ ছক" hint={`মোট ${toBengaliNumber(rows.length)}টি রিডিং`} />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[11px] sm:text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-700 dark:text-slate-300 dark:border-slate-700">
                <th className="px-2 py-2">কোণ θ</th>
                <th className="px-2 py-2">বল F</th>
                <th className="px-2 py-2">ঠেলা W′</th>
                <th className="px-2 py-2">টানা W′</th>
                <th className="px-2 py-2 text-right">মুছুন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 font-mono tabular-nums dark:divide-white/10">
              {rows.map((r) => (
                <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                  <td className="px-2 py-2 font-bold text-sky-600">{r.th}°</td>
                  <td className="px-2 py-2">{r.f} N</td>
                  <td className="px-2 py-2 font-bold text-rose-600">{formatNum(r.push, 1)} N</td>
                  <td className="px-2 py-2 font-bold text-emerald-600">{formatNum(r.pull, 1)} N</td>
                  <td className="px-2 py-2 text-right">
                    <button type="button" aria-label="রিডিং মুছুন" onClick={() => setRows((p) => p.filter((x) => x.id !== r.id))} className="text-slate-400 hover:text-rose-600">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function ApplicationTab() {
  const apps = [
    { icon: Luggage, title: 'ট্রলি ব্যাগ ও কার্ট টানা', tag: 'W − F sinθ', accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300', desc: 'ভ্রমণে ভারী ট্রলি ব্যাগ টেনে নিলে আপাত ওজন কমে যায়।' },
    { icon: Anchor, title: 'নৌকার গুণ টানা', tag: 'F cosθ', accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300', desc: 'লম্বা রশি ব্যবহার করে সহজে নৌকা টানা হয়।' },
    { icon: Plane, title: 'বিমান ও পাখির ওড়া', tag: 'লিফট ও থ্রাস্ট', accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300', desc: 'উপাংশ বিভাজনের মাধ্যমে আকাশে ভাসমান থাকা।' },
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

export function VectorResolutionLawnLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
