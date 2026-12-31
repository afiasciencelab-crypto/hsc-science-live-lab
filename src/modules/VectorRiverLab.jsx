import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Anchor,
  ChevronDown,
  ChevronRight,
  Compass,
  Navigation,
  Pause,
  Plane,
  Play,
  Plus,
  RotateCcw,
  Ship,
  Trash2,
  Waves,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { toBengaliNumber } from '../data/subjects';

const RIVER_WIDTH_M = 200;

function degToRad(deg) {
  return (deg * Math.PI) / 180;
}

function radToDeg(rad) {
  return (rad * 180) / Math.PI;
}

function formatNum(value, decimals = 2) {
  if (!Number.isFinite(value)) return '0';
  return Number(value.toFixed(decimals)).toString();
}

function computeParallelogram(P, Q, alphaDeg) {
  const alpha = degToRad(alphaDeg);
  const rx = P + Q * Math.cos(alpha);
  const ry = Q * Math.sin(alpha);
  const R = Math.hypot(rx, ry);
  const thetaDeg = R > 1e-9 ? radToDeg(Math.atan2(ry, rx)) : 0;
  return { R, rx, ry, thetaDeg };
}

function computeRiverBoat(u, v, alphaDeg) {
  const alpha = degToRad(alphaDeg);
  const vx = u + v * Math.cos(alpha);
  const vy = v * Math.sin(alpha);
  const resultantSpeed = Math.hypot(vx, vy);
  const timeSec = vy > 1e-6 ? RIVER_WIDTH_M / vy : Infinity;
  const driftM = Number.isFinite(timeSec) ? vx * timeSec : 0;
  const isMinTime = Math.abs(alphaDeg - 90) <= 1;
  const isShortestPath = Math.abs(vx) <= 0.25 && vy > 0;
  return { vx, vy, resultantSpeed, timeSec, driftM, isMinTime, isShortestPath };
}

/**
 * Observes dark mode class on <html> so HTML5 Canvas repaints seamlessly on theme toggle.
 */
function useIsDarkMode() {
  const [isDark, setIsDark] = useState(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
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

function drawArrow(ctx, x1, y1, x2, y2, color, lineWidth = 3, headLength = 12, label = '', labelOffset = { x: 0, y: -10 }) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 2) return;

  const angle = Math.atan2(dy, dx);
  const shaftEndX = x2 - Math.cos(angle) * Math.min(headLength * 0.65, len * 0.35);
  const shaftEndY = y2 - Math.sin(angle) * Math.min(headLength * 0.65, len * 0.35);

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';

  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(shaftEndX, shaftEndY);
  ctx.stroke();

  // Arrowhead
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(
    x2 - headLength * Math.cos(angle - Math.PI / 6.5),
    y2 - headLength * Math.sin(angle - Math.PI / 6.5)
  );
  ctx.lineTo(
    x2 - headLength * Math.cos(angle + Math.PI / 6.5),
    y2 - headLength * Math.sin(angle + Math.PI / 6.5)
  );
  ctx.closePath();
  ctx.fill();

  if (label) {
    ctx.font = '600 13px "IBM Plex Mono", "Hind Siliguri", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, (x1 + x2) / 2 + labelOffset.x, (y1 + y2) / 2 + labelOffset.y);
  }
  ctx.restore();
}

/**
 * Mode A Canvas: Parallelogram Law of Vector Addition
 */
function ParallelogramCanvas({ P, Q, alphaDeg, isDark }) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const [size, setSize] = useState({ width: 640, height: 360 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let resizeRaf = 0;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect) return;
      const w = Math.max(280, Math.round(rect.width));
      const h = w < 440 ? 290 : 360;
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        setSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
      });
    });
    observer.observe(el);
    return () => {
      cancelAnimationFrame(resizeRaf);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size.width * dpr;
    canvas.height = size.height * dpr;
    canvas.style.width = '100%';
    canvas.style.height = `${size.height}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const w = size.width;
    const h = size.height;

    const palette = isDark
      ? {
          bg: '#0b1220',
          grid: 'rgba(148, 163, 184, 0.12)',
          axis: 'rgba(148, 163, 184, 0.35)',
          text: '#e2e8f0',
          muted: '#94a3b8',
          vecP: '#38bdf8',
          vecQ: '#34d399',
          vecR: '#fb7185',
          dash: 'rgba(148, 163, 184, 0.55)',
          arcAlpha: 'rgba(52, 211, 153, 0.75)',
          arcTheta: 'rgba(251, 113, 133, 0.9)',
          fillPara: 'rgba(56, 189, 248, 0.08)',
        }
      : {
          bg: '#f8fafc',
          grid: 'rgba(100, 116, 139, 0.12)',
          axis: 'rgba(71, 85, 105, 0.35)',
          text: '#0f172a',
          muted: '#475569',
          vecP: '#0284c7',
          vecQ: '#059669',
          vecR: '#e11d48',
          dash: 'rgba(71, 85, 105, 0.48)',
          arcAlpha: 'rgba(5, 150, 105, 0.85)',
          arcTheta: 'rgba(225, 29, 72, 0.9)',
          fillPara: 'rgba(2, 132, 199, 0.07)',
        };

    // Clear background
    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle coordinate grid
    const gridStep = 28;
    ctx.strokeStyle = palette.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = gridStep; x < w; x += gridStep) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = gridStep; y < h; y += gridStep) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    const alpha = degToRad(alphaDeg);
    const { R, rx, ry, thetaDeg } = computeParallelogram(P, Q, alphaDeg);

    // Compute dynamic bounding box so vectors always fit cleanly inside viewport
    const xs = [0, P, Q * Math.cos(alpha), rx];
    const ys = [0, 0, Q * Math.sin(alpha), ry];
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);

    const spanX = Math.max(maxX - minX, 12);
    const spanY = Math.max(maxY - minY, 8);
    const padX = 56;
    const padY = 58;
    const scale = Math.min((w - padX * 2) / spanX, (h - padY * 2) / spanY, 13);

    const ox = (w - (minX + maxX) * scale) / 2;
    const oy = h - 48 - ((h - 96 - spanY * scale) / 2) + minY * scale;

    const toScreen = (vx, vy) => ({ x: ox + vx * scale, y: oy - vy * scale });

    const O = toScreen(0, 0);
    const A = toScreen(P, 0);
    const B = toScreen(Q * Math.cos(alpha), Q * Math.sin(alpha));
    const C = toScreen(rx, ry);

    // Subtle baseline axis
    ctx.strokeStyle = palette.axis;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(20, O.y);
    ctx.lineTo(w - 20, O.y);
    ctx.stroke();

    // Filled parallelogram tint
    ctx.fillStyle = palette.fillPara;
    ctx.beginPath();
    ctx.moveTo(O.x, O.y);
    ctx.lineTo(A.x, A.y);
    ctx.lineTo(C.x, C.y);
    ctx.lineTo(B.x, B.y);
    ctx.closePath();
    ctx.fill();

    // Dashed parallelogram completion lines
    ctx.save();
    ctx.strokeStyle = palette.dash;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(A.x, A.y);
    ctx.lineTo(C.x, C.y);
    ctx.lineTo(B.x, B.y);
    ctx.stroke();
    ctx.restore();

    // Angle α arc (between P and Q)
    if (alphaDeg > 4 && Math.hypot(B.x - O.x, B.y - O.y) > 25) {
      const arcR = Math.min(44, Math.hypot(A.x - O.x, A.y - O.y) * 0.48, Math.hypot(B.x - O.x, B.y - O.y) * 0.48);
      ctx.save();
      ctx.strokeStyle = palette.arcAlpha;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(O.x, O.y, arcR, -alpha, 0, false);
      ctx.stroke();

      const midA = alpha / 2;
      ctx.fillStyle = palette.arcAlpha;
      ctx.font = '600 12px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`α=${alphaDeg}°`, O.x + (arcR + 22) * Math.cos(midA), O.y - (arcR + 20) * Math.sin(midA));
      ctx.restore();
    }

    // Angle θ arc (between P and R)
    if (thetaDeg > 4 && R > 0.5) {
      const thetaRad = degToRad(thetaDeg);
      const arcR = Math.min(28, Math.hypot(C.x - O.x, C.y - O.y) * 0.35);
      ctx.save();
      ctx.strokeStyle = palette.arcTheta;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(O.x, O.y, arcR, -thetaRad, 0, false);
      ctx.stroke();
      ctx.restore();
    }

    // Draw Vector P (Blue), Vector Q (Green), Resultant R (Red/Rose)
    drawArrow(ctx, O.x, O.y, A.x, A.y, palette.vecP, 3.2, 12, `P = ${P}N`, { x: 0, y: 18 });
    drawArrow(ctx, O.x, O.y, B.x, B.y, palette.vecQ, 3.2, 12, `Q = ${Q}N`, {
      x: alphaDeg > 90 ? -24 : -18,
      y: -12,
    });
    if (R > 0.1) {
      drawArrow(ctx, O.x, O.y, C.x, C.y, palette.vecR, 3.6, 13, `R = ${formatNum(R, 1)}N`, {
        x: alphaDeg > 110 ? -20 : 12,
        y: -16,
      });
    }

    // Origin point O
    ctx.fillStyle = palette.text;
    ctx.beginPath();
    ctx.arc(O.x, O.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '700 13px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText('O', O.x - 8, O.y + 15);

    // Compact legend in top-left corner
    ctx.font = '500 11.5px "Hind Siliguri", sans-serif';
    ctx.textAlign = 'left';
    const items = [
      { label: 'P ভেক্টর', color: palette.vecP },
      { label: 'Q ভেক্টর', color: palette.vecQ },
      { label: 'লব্ধি R', color: palette.vecR },
    ];
    let lx = 14;
    items.forEach((item) => {
      ctx.fillStyle = item.color;
      ctx.fillRect(lx, 14, 12, 4);
      ctx.fillStyle = palette.muted;
      ctx.fillText(item.label, lx + 17, 16);
      lx += w < 420 ? 78 : 88;
    });
  }, [P, Q, alphaDeg, isDark, size]);

  return (
    <div ref={containerRef} className="w-full overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800">
      <canvas ref={canvasRef} className="block w-full" aria-label="সামান্তরিক সূত্র ভেক্টর চিত্র" />
    </div>
  );
}

/**
 * Mode B Canvas: Animated River & Boat Crossing Simulation
 */
function RiverBoatCanvas({ u, v, alphaDeg, isPlaying, resetSignal, onFinished, isDark }) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const [size, setSize] = useState({ width: 640, height: 360 });

  const animRef = useRef({
    progressY: 0, // 0 to 1 across river
    simTime: 0,
    flowOffset: 0,
    rafId: 0,
    lastTs: 0,
    finished: false,
  });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let resizeRaf = 0;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect) return;
      const w = Math.max(280, Math.round(rect.width));
      const h = w < 440 ? 300 : 360;
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        setSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
      });
    });
    observer.observe(el);
    return () => {
      cancelAnimationFrame(resizeRaf);
      observer.disconnect();
    };
  }, []);

  // Reset boat position when parameters or reset signal change
  useEffect(() => {
    animRef.current.progressY = 0;
    animRef.current.simTime = 0;
    animRef.current.finished = false;
  }, [resetSignal, u, v, alphaDeg]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size.width * dpr;
    canvas.height = size.height * dpr;
    canvas.style.width = '100%';
    canvas.style.height = `${size.height}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const physics = computeRiverBoat(u, v, alphaDeg);
    const alphaRad = degToRad(alphaDeg);

    const drawFrame = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const w = size.width;
      const h = size.height;

      const bankH = 44;
      const riverTop = bankH;
      const riverBottom = h - bankH;
      const riverH = riverBottom - riverTop;
      const pixelsPerMeter = riverH / RIVER_WIDTH_M;

      // Water & bank palette
      const palette = isDark
        ? {
            bank: '#1e293b',
            bankEdge: '#475569',
            waterTop: '#0c2d48',
            waterBottom: '#082f49',
            currentArrow: 'rgba(125, 211, 252, 0.32)',
            refLine: 'rgba(226, 232, 240, 0.32)',
            trail: 'rgba(251, 113, 133, 0.85)',
            boatFill: '#f59e0b',
            boatStroke: '#fef3c7',
            label: '#e2e8f0',
            muted: '#94a3b8',
            vecU: '#38bdf8',
            vecV: '#34d399',
            vecR: '#fb7185',
          }
        : {
            bank: '#e2e8f0',
            bankEdge: '#94a3b8',
            waterTop: '#bae6fd',
            waterBottom: '#7dd3fc',
            currentArrow: 'rgba(2, 132, 199, 0.32)',
            refLine: 'rgba(15, 23, 42, 0.28)',
            trail: 'rgba(225, 29, 72, 0.85)',
            boatFill: '#f59e0b',
            boatStroke: '#78350f',
            label: '#0f172a',
            muted: '#334155',
            vecU: '#0284c7',
            vecV: '#059669',
            vecR: '#e11d48',
          };

      // Top and bottom river banks
      ctx.fillStyle = palette.bank;
      ctx.fillRect(0, 0, w, bankH);
      ctx.fillRect(0, riverBottom, w, bankH);

      // River water gradient
      const waterGrad = ctx.createLinearGradient(0, riverTop, 0, riverBottom);
      waterGrad.addColorStop(0, palette.waterTop);
      waterGrad.addColorStop(1, palette.waterBottom);
      ctx.fillStyle = waterGrad;
      ctx.fillRect(0, riverTop, w, riverH);

      // Bank borders
      ctx.strokeStyle = palette.bankEdge;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, riverTop);
      ctx.lineTo(w, riverTop);
      ctx.moveTo(0, riverBottom);
      ctx.lineTo(w, riverBottom);
      ctx.stroke();

      // Bank labels
      ctx.fillStyle = palette.label;
      ctx.font = '600 12px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('ওপার (গন্তব্য তীর)', 14, bankH / 2);
      ctx.fillText(`এপার (শুরু তীর) · নদীর প্রস্থ d = ${toBengaliNumber(RIVER_WIDTH_M)} m`, 14, riverBottom + bankH / 2);

      // Animated current streamlines
      const rows = 5;
      const spacing = 82;
      const flowShift = animRef.current.flowOffset % spacing;
      ctx.save();
      ctx.strokeStyle = palette.currentArrow;
      ctx.fillStyle = palette.currentArrow;
      ctx.lineWidth = 1.8;
      for (let r = 0; r < rows; r++) {
        const y = riverTop + ((r + 0.5) * riverH) / rows;
        for (let x = -spacing + flowShift; x < w + spacing; x += spacing) {
          const lineLen = u > 0 ? Math.min(34, 14 + u * 2.2) : 12;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + lineLen, y);
          ctx.stroke();
          if (u > 0) {
            ctx.beginPath();
            ctx.moveTo(x + lineLen + 5, y);
            ctx.lineTo(x + lineLen - 2, y - 4);
            ctx.lineTo(x + lineLen - 2, y + 4);
            ctx.closePath();
            ctx.fill();
          }
        }
      }
      ctx.restore();

      // Starting dock position (shifted slightly left so downstream drift fits nicely)
      const startX = w * 0.42;
      const startY = riverBottom;

      // Vertical straight-across reference line ("সোজা ওপার")
      ctx.save();
      ctx.strokeStyle = palette.refLine;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(startX, riverTop);
      ctx.lineTo(startX, riverBottom);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = palette.muted;
      ctx.font = '500 11px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('সোজা ওপার', startX, riverTop - 10);

      // Boat current position mapped inside viewport horizontally with graceful clamp
      const rawBoatX = startX + physics.driftM * animRef.current.progressY * pixelsPerMeter * 0.9;
      const boatX = Math.max(26, Math.min(w - 26, rawBoatX));
      const boatY = riverBottom - animRef.current.progressY * riverH;

      // Predicted landing dot on opposite bank
      const targetRawX = startX + physics.driftM * pixelsPerMeter * 0.9;
      const targetX = Math.max(26, Math.min(w - 26, targetRawX));

      // Dashed predicted resultant path
      ctx.save();
      ctx.strokeStyle = palette.vecR;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(targetX, riverTop);
      ctx.stroke();
      ctx.restore();

      // Solid traveled trail
      ctx.save();
      ctx.strokeStyle = palette.trail;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(boatX, boatY);
      ctx.stroke();
      ctx.restore();

      // Target marker on opposite bank
      ctx.fillStyle = palette.vecR;
      ctx.beginPath();
      ctx.arc(targetX, riverTop, 5, 0, Math.PI * 2);
      ctx.fill();

      // Velocity arrows attached to boat
      const arrowScale = 5.2;
      if (u > 0.05) {
        drawArrow(ctx, boatX, boatY, boatX + u * arrowScale, boatY, palette.vecU, 2.2, 8, 'u', { x: 4, y: 12 });
      }
      drawArrow(
        ctx,
        boatX,
        boatY,
        boatX + v * Math.cos(alphaRad) * arrowScale,
        boatY - v * Math.sin(alphaRad) * arrowScale,
        palette.vecV,
        2.2,
        8,
        'v',
        { x: -10, y: -6 }
      );
      drawArrow(
        ctx,
        boatX,
        boatY,
        boatX + physics.vx * arrowScale,
        boatY - physics.vy * arrowScale,
        palette.vecR,
        2.5,
        9,
        'R',
        { x: 10, y: -8 }
      );

      // Boat hull rotated along its heading angle α
      ctx.save();
      ctx.translate(boatX, boatY);
      ctx.rotate(-alphaRad);
      ctx.fillStyle = palette.boatFill;
      ctx.strokeStyle = palette.boatStroke;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(15, 0);
      ctx.quadraticCurveTo(4, -8, -13, -7);
      ctx.lineTo(-13, 7);
      ctx.quadraticCurveTo(4, 8, 15, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Start marker
      ctx.fillStyle = palette.vecV;
      ctx.beginPath();
      ctx.arc(startX, startY, 5, 0, Math.PI * 2);
      ctx.fill();

      // Top-right legend
      ctx.font = '600 11px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillStyle = palette.muted;
      ctx.fillText(
        `সময়: ${formatNum(animRef.current.simTime, 1)} s`,
        w - 14,
        bankH / 2
      );
    };

    const tick = (ts) => {
      if (!animRef.current.lastTs) animRef.current.lastTs = ts;
      const dt = Math.min((ts - animRef.current.lastTs) / 1000, 0.05);
      animRef.current.lastTs = ts;

      // Water always flows subtly for visual liveliness
      animRef.current.flowOffset += dt * (u * 14);

      if (isPlaying && !animRef.current.finished && Number.isFinite(physics.timeSec)) {
        // Compress simulation time by ~6x so crossings take a crisp 3–10 seconds visually
        const speedFactor = 6;
        const stepProgress = (dt * speedFactor) / physics.timeSec;
        animRef.current.progressY = Math.min(1, animRef.current.progressY + stepProgress);
        animRef.current.simTime = animRef.current.progressY * physics.timeSec;

        if (animRef.current.progressY >= 1) {
          animRef.current.finished = true;
          onFinished?.();
        }
      }

      drawFrame();
      animRef.current.rafId = window.requestAnimationFrame(tick);
    };

    animRef.current.lastTs = 0;
    animRef.current.rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(animRef.current.rafId);
    };
  }, [u, v, alphaDeg, isPlaying, isDark, size, onFinished]);

  return (
    <div ref={containerRef} className="w-full overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800">
      <canvas ref={canvasRef} className="block w-full" aria-label="নদী ও নৌকা অ্যানিমেশন ক্যানভাস" />
    </div>
  );
}

/**
 * Tab 1: Two-mode Live Simulation (Parallelogram Law + River & Boat).
 */
function SimulationTab({ isDark }) {
  const [mode, setMode] = useState('parallelogram');

  // Parallelogram mode state
  const [P, setP] = useState(10);
  const [Q, setQ] = useState(12);
  const [alphaP, setAlphaP] = useState(60);

  // River & Boat mode state
  const [u, setU] = useState(4);
  const [v, setV] = useState(8);
  const [alphaR, setAlphaR] = useState(90);
  const [isPlaying, setIsPlaying] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);

  const paraResult = useMemo(() => computeParallelogram(P, Q, alphaP), [P, Q, alphaP]);
  const riverResult = useMemo(() => computeRiverBoat(u, v, alphaR), [u, v, alphaR]);

  const canGoStraight = v > u;
  const shortestPathAngle = canGoStraight ? Math.round(radToDeg(Math.acos(-u / v))) : null;

  const specialStateLabel =
    alphaP === 0
      ? 'সর্বোচ্চ লব্ধি (P + Q)'
      : alphaP === 180
        ? 'সর্বনিম্ন লব্ধি |P − Q|'
        : alphaP === 90
          ? 'সমকোণী অবস্থা'
          : 'সাধারণ অবস্থা';

  const handleRiverReset = () => {
    setIsPlaying(false);
    setResetSignal((n) => n + 1);
  };

  const handleApplyShortestPath = () => {
    if (shortestPathAngle === null) return;
    setAlphaR(shortestPathAngle);
    setIsPlaying(false);
    setResetSignal((n) => n + 1);
  };

  return (
    <div className="space-y-5">
      {/* 2-Mode Toggle */}
      <div className="inline-flex w-full flex-wrap gap-1 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800 sm:w-auto">
        <button
          type="button"
          onClick={() => setMode('parallelogram')}
          className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold transition-colors sm:flex-none ${
            mode === 'parallelogram'
              ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          <Compass className="h-4 w-4" aria-hidden="true" />
          <span>সামান্তরিক সূত্র</span>
        </button>

        <button
          type="button"
          onClick={() => setMode('river')}
          className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold transition-colors sm:flex-none ${
            mode === 'river'
              ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          <Waves className="h-4 w-4" aria-hidden="true" />
          <span>নদী ও নৌকা</span>
        </button>
      </div>

      <GuidedBanner
        text={
          mode === 'parallelogram'
            ? 'স্লাইডার দিয়ে বল P, Q ও মধ্যবর্তী কোণ α বদলে লব্ধি R এবং কোণ θ-এর পরিবর্তন সরাসরি চিত্রে দেখুন।'
            : 'নৌকার বেগ, স্রোতের বেগ ও কোণ α পরিবর্তন করে ন্যূনতম সময়ে বা সোজাসুজি নদী পারাপারের পথ পর্যবেক্ষণ করুন।'
        }
      />

      {mode === 'parallelogram' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <ParallelogramCanvas P={P} Q={Q} alphaDeg={alphaP} isDark={isDark} />

            {/* Live Readout Strip */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-2xl border border-rose-200/80 bg-rose-50/70 p-3.5 text-center dark:border-rose-900/60 dark:bg-rose-950/30">
                <p className="text-[11px] font-medium text-rose-700 dark:text-rose-300">লব্ধি মান (R)</p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-slate-50 sm:text-xl">
                  {formatNum(paraResult.R, 2)} N
                </p>
              </div>
              <div className="rounded-2xl border border-sky-200/80 bg-sky-50/70 p-3.5 text-center dark:border-sky-900/60 dark:bg-sky-950/30">
                <p className="text-[11px] font-medium text-sky-700 dark:text-sky-300">লব্ধির কোণ (θ)</p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-slate-50 sm:text-xl">
                  {formatNum(paraResult.thetaDeg, 1)}°
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-center dark:border-slate-800 dark:bg-slate-800/60">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">অবস্থা</p>
                <p className="mt-1 text-xs font-semibold text-slate-900 dark:text-slate-100 sm:text-sm">
                  {specialStateLabel}
                </p>
              </div>
            </div>
          </div>

          {/* Sliders Control Deck */}
          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
                  মান পরিবর্তন করুন
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setP(10);
                    setQ(12);
                    setAlphaP(60);
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  রিসেট
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <label htmlFor="vec-p" className="font-medium text-slate-800 dark:text-slate-200">
                    ভেক্টর <span className="font-mono font-bold text-sky-600 dark:text-sky-400">P</span>
                  </label>
                  <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {P} N
                  </span>
                </div>
                <input
                  id="vec-p"
                  type="range"
                  min={1}
                  max={20}
                  step={1}
                  value={P}
                  onChange={(e) => setP(Number(e.target.value))}
                  className="h-2.5 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-sky-600 dark:bg-slate-700 dark:accent-sky-400"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <label htmlFor="vec-q" className="font-medium text-slate-800 dark:text-slate-200">
                    ভেক্টর <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">Q</span>
                  </label>
                  <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {Q} N
                  </span>
                </div>
                <input
                  id="vec-q"
                  type="range"
                  min={1}
                  max={20}
                  step={1}
                  value={Q}
                  onChange={(e) => setQ(Number(e.target.value))}
                  className="h-2.5 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-emerald-600 dark:bg-slate-700 dark:accent-emerald-400"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <label htmlFor="vec-alpha" className="font-medium text-slate-800 dark:text-slate-200">
                    মধ্যবর্তী কোণ <span className="font-mono font-bold text-rose-600 dark:text-rose-400">α</span>
                  </label>
                  <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {alphaP}°
                  </span>
                </div>
                <input
                  id="vec-alpha"
                  type="range"
                  min={0}
                  max={180}
                  step={1}
                  value={alphaP}
                  onChange={(e) => setAlphaP(Number(e.target.value))}
                  className="h-2.5 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-rose-600 dark:bg-slate-700 dark:accent-rose-400"
                />
                <div className="flex gap-2 pt-1">
                  {[0, 60, 90, 120, 180].map((angle) => (
                    <button
                      key={angle}
                      type="button"
                      onClick={() => setAlphaP(angle)}
                      className={`min-h-[34px] flex-1 rounded-lg text-xs font-mono font-semibold transition-colors ${
                        alphaP === angle
                          ? 'bg-slate-900 text-white dark:bg-sky-600'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {angle}°
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-5 rounded-xl bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
              R = √({P}² + {Q}² + 2·{P}·{Q}·cos {alphaP}°) ={' '}
              <span className="font-bold text-slate-900 dark:text-white">
                {formatNum(paraResult.R, 2)} N
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <RiverBoatCanvas
              u={u}
              v={v}
              alphaDeg={alphaR}
              isPlaying={isPlaying}
              resetSignal={resetSignal}
              onFinished={() => setIsPlaying(false)}
              isDark={isDark}
            />

            {/* Status Banner */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-800/50">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {riverResult.isShortestPath
                  ? '✓ সোজা ওপার (Shortest Path): v cos α + u = 0'
                  : riverResult.isMinTime
                    ? '✓ ন্যূনতম সময় (Minimum Time): ৯০° কোণ'
                    : riverResult.driftM > 0
                      ? '→ ভাটির দিকে বিচ্যুতি হচ্ছে'
                      : '← উজানের দিকে বিচ্যুতি হচ্ছে'}
              </span>
              <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
                লব্ধি বেগ: {formatNum(riverResult.resultantSpeed, 2)} m/s
              </span>
            </div>

            {/* Live Crossing Readouts */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-2xl border border-sky-200/80 bg-sky-50/70 p-3.5 text-center dark:border-sky-900/60 dark:bg-sky-950/30">
                <p className="text-[11px] font-medium text-sky-700 dark:text-sky-300">পারাপারের সময় (t)</p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-slate-50">
                  {Number.isFinite(riverResult.timeSec) ? `${formatNum(riverResult.timeSec, 1)} s` : '∞'}
                </p>
              </div>
              <div className="rounded-2xl border border-amber-200/80 bg-amber-50/70 p-3.5 text-center dark:border-amber-900/60 dark:bg-amber-950/30">
                <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">বিচ্যুতি (x)</p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-slate-50">
                  {formatNum(Math.abs(riverResult.driftM), 1)} m
                </p>
              </div>
              <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-3.5 text-center dark:border-emerald-900/60 dark:bg-emerald-950/30">
                <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">লম্ব বেগ (vᵧ)</p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-slate-50">
                  {formatNum(riverResult.vy, 2)} m/s
                </p>
              </div>
            </div>
          </div>

          {/* River & Boat Controls */}
          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsPlaying((prev) => !prev)}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-sky-500 active:scale-[0.98]"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="h-4 w-4" aria-hidden="true" />
                      <span>থামান</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4" aria-hidden="true" />
                      <span>নৌকা চালান</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleRiverReset}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>রিসেট</span>
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <label htmlFor="river-u" className="font-medium text-slate-800 dark:text-slate-200">
                    স্রোতের বেগ <span className="font-mono font-bold text-sky-600 dark:text-sky-400">u</span>
                  </label>
                  <span className="font-mono font-semibold tabular-nums">{u} m/s</span>
                </div>
                <input
                  id="river-u"
                  type="range"
                  min={0}
                  max={10}
                  step={0.5}
                  value={u}
                  onChange={(e) => {
                    setU(Number(e.target.value));
                    setIsPlaying(false);
                  }}
                  className="h-2.5 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-sky-600 dark:bg-slate-700 dark:accent-sky-400"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <label htmlFor="river-v" className="font-medium text-slate-800 dark:text-slate-200">
                    নৌকার বেগ <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">v</span>
                  </label>
                  <span className="font-mono font-semibold tabular-nums">{v} m/s</span>
                </div>
                <input
                  id="river-v"
                  type="range"
                  min={2}
                  max={15}
                  step={0.5}
                  value={v}
                  onChange={(e) => {
                    setV(Number(e.target.value));
                    setIsPlaying(false);
                  }}
                  className="h-2.5 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-emerald-600 dark:bg-slate-700 dark:accent-emerald-400"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <label htmlFor="river-alpha" className="font-medium text-slate-800 dark:text-slate-200">
                    চালানোর কোণ <span className="font-mono font-bold text-rose-600 dark:text-rose-400">α</span>
                  </label>
                  <span className="font-mono font-semibold tabular-nums">{alphaR}°</span>
                </div>
                <input
                  id="river-alpha"
                  type="range"
                  min={15}
                  max={165}
                  step={1}
                  value={alphaR}
                  onChange={(e) => {
                    setAlphaR(Number(e.target.value));
                    setIsPlaying(false);
                  }}
                  className="h-2.5 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-rose-600 dark:bg-slate-700 dark:accent-rose-400"
                />
              </div>

              {/* Quick preset buttons */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setAlphaR(90);
                    setIsPlaying(false);
                    setResetSignal((n) => n + 1);
                  }}
                  className="min-h-[40px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  ন্যূনতম সময় (90°)
                </button>
                <button
                  type="button"
                  onClick={handleApplyShortestPath}
                  disabled={!canGoStraight}
                  className="min-h-[40px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  {canGoStraight ? `সোজা ওপার (${shortestPathAngle}°)` : 'সোজা ওপার সম্ভব নয়'}
                </button>
              </div>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {canGoStraight
                ? 'স্রোতের বিপরীতে উপাংশ v cos α = −u হলে নৌকা ঠিক সোজা ওপারে পৌঁছাবে।'
                : 'সোজা ওপারে যেতে হলে নৌকার বেগ (v) অবশ্যই স্রোতের বেগ (u) অপেক্ষা বেশি হতে হবে।'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Tab 2: 5-step interactive derivation.
 */
function DerivationTab() {
  const steps = [
    {
      title: 'ধাপ ১: সামান্তরিক গঠন ও উপাংশ বিভাজন',
      desc: 'একই বিন্দু O থেকে α কোণে ক্রিয়াশীল দুটি ভেক্টর P ও Q দিয়ে OACB সামান্তরিক আঁকা হলে এর কর্ণ OC লব্ধি ভেক্টর R নির্দেশ করে। Q ভেক্টরের আনুভূমিক উপাংশ Q cos α এবং উল্লম্ব উপাংশ Q sin α।',
      formula: 'Q<sub>x</sub> = Q cos α  ;  Q<sub>y</sub> = Q sin α',
    },
    {
      title: 'ধাপ ২: সমকোণী ত্রিভুজে পিথাগোরাস প্রয়োগ',
      desc: 'কর্ণের শেষ বিন্দু C থেকে P-এর বর্ধিত রেখার ওপর লম্ব CD টানলে OCD সমকোণী ত্রিভুজ তৈরি হয়।',
      formula: 'OC<sup>2</sup> = (P + Q cos α)<sup>2</sup> + (Q sin α)<sup>2</sup>',
    },
    {
      title: 'ধাপ ৩: লব্ধি ভেক্টরের মান (সামান্তরিক সূত্র)',
      desc: 'বর্গ সম্প্রসারণ করে cos²α + sin²α = 1 বসালে দুটি ভেক্টরের লব্ধির চূড়ান্ত মান পাওয়া যায়।',
      formula: 'R = √(P<sup>2</sup> + Q<sup>2</sup> + 2PQ cos α)',
    },
    {
      title: 'ধাপ ৪: লব্ধি ভেক্টরের দিক (কোণ θ)',
      desc: 'P ভেক্টরের সাথে লব্ধি R যে θ কোণ তৈরি করে তা OCD ত্রিভুজের লম্ব ও ভূমির অনুপাত থেকে নির্ণয় করা হয়।',
      formula: 'tan θ = (Q sin α) / (P + Q cos α)',
    },
    {
      title: 'ধাপ ৫: নদী ও নৌকার বেগ উপাংশ',
      desc: 'নদীর প্রস্থ d, স্রোতের বেগ u ও নৌকার বেগ v হলে পারাপারের সময় নির্ভর করে কেবল উল্লম্ব উপাংশ v sin α এর ওপর, আর বিচ্যুতি নির্ভর করে অনুভূমিক উপাংশ (u + v cos α) এর ওপর।',
      formula: 't = d / (v sin α)  ;  x = (u + v cos α) × t',
    },
  ];

  const [count, setCount] = useState(1);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
          প্রকাশিত ধাপ: {toBengaliNumber(count)} / {toBengaliNumber(steps.length)}
        </p>
        <div className="flex gap-2">
          {count > 1 && (
            <button
              type="button"
              onClick={() => setCount(1)}
              className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              আবার শুরু
            </button>
          )}
          {count < steps.length && (
            <button
              type="button"
              onClick={() => setCount(steps.length)}
              className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              সব ধাপ দেখুন
            </button>
          )}
        </div>
      </div>

      {steps.slice(0, count).map((step, idx) => (
        <div
          key={step.title}
          className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <p className="text-xs font-semibold text-sky-700 dark:text-sky-300">
            ধাপ {toBengaliNumber(idx + 1)}
          </p>
          <h3 className="font-display mt-0.5 text-base font-bold text-slate-900 dark:text-slate-50">
            {step.title.replace(/^ধাপ \S+:\s*/, '')}
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            {step.desc}
          </p>
          <div className="mt-3">
            <FormulaRenderer html={step.formula} label="" />
          </div>
        </div>
      ))}

      {count < steps.length && (
        <button
          type="button"
          onClick={() => setCount((c) => Math.min(steps.length, c + 1))}
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-6 py-3 text-sm font-semibold text-white hover:bg-sky-500 sm:w-auto"
        >
          <span>পরবর্তী ধাপ</span>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/**
 * Tab 3: 3 Interactive conceptual accordion cards.
 */
function WhyHowTab() {
  const [openIndex, setOpenIndex] = useState(0);
  const items = [
    {
      q: 'সোজা ওপারে যেতে নৌকা বাঁকা করে চালাতে হয় কেন?',
      a: 'স্রোত সবসময় নৌকাকে ভাটির দিকে (+x অক্ষ) টেনে নিয়ে যায়। নৌকা যদি সোজা ৯০° কোণে চালানো হয়, তাহলে স্রোতের বেগ u-এর কারণে নৌকা ওপারে পৌঁছানোর আগেই ভাটিতে সরে যাবে। তাই স্রোতের প্রভাব বাতিল করতে নৌকাকে উজানের দিকে এমন কোণে (α > 90°) চালাতে হয় যেন v cos α + u = 0 হয়। তখন কেবল উল্লম্ব বেগ v sin α অবশিষ্ট থাকে এবং নৌকা ঠিক সোজা ওপারে পৌঁছায়।',
    },
    {
      q: '৯০° কোণে চালালে সময় সবচেয়ে কম লাগে কেন?',
      a: 'নদী পারাপারের সময় t = d / (v sin α)। এখানে নদীর প্রস্থ d ও নৌকার নিজস্ব বেগ v নির্দিষ্ট থাকলে সময় সবচেয়ে কম হবে যখন sin α-এর মান সর্বোচ্চ হবে। আমরা জানি sin α-এর সর্বোচ্চ মান ১, যা ঘটে α = ৯০° কোণে। তাই স্রোতের সাথে সমকোণে নৌকা চালালে সবচেয়ে কম সময়ে ওপারে পৌঁছানো যায়।',
    },
    {
      q: 'কোণ ০° ও ১৮০° হলে লব্ধি সর্বোচ্চ ও সর্বনিম্ন হয় কেন?',
      a: 'সামান্তরিক সূত্রে cos α-এর মান +১ থেকে −১ এর মধ্যে পরিবর্তিত হয়। α = ০° হলে দুটি ভেক্টর একই দিকে কাজ করে এবং cos 0° = +1 হওয়ায় লব্ধি R = P + Q (সর্বোচ্চ)। আবার α = ১৮০° হলে দুটি ভেক্টর পরস্পর বিপরীত দিকে কাজ করে এবং cos 180° = −1 হওয়ায় লব্ধি R = |P − Q| (সর্বনিম্ন)।',
    },
  ];

  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const isOpen = openIndex === idx;
        return (
          <div
            key={item.q}
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
          >
            <button
              type="button"
              onClick={() => setOpenIndex(isOpen ? -1 : idx)}
              aria-expanded={isOpen}
              className="flex min-h-[60px] w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-50 font-mono text-sm font-semibold text-sky-700 dark:bg-sky-950/70 dark:text-sky-300">
                  {toBengaliNumber(idx + 1)}
                </span>
                <span className="font-display text-[15.5px] font-bold text-slate-900 dark:text-slate-50">
                  {item.q}
                </span>
              </div>
              {isOpen ? (
                <ChevronDown className="h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
              ) : (
                <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
              )}
            </button>
            {isOpen && (
              <div className="border-t border-slate-100 px-5 pb-5 pt-4 text-[15px] leading-relaxed text-slate-700 dark:border-slate-800 dark:text-slate-300">
                {item.a}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/**
 * Tab 4: Virtual Practical — Fixed P & Q, vary α, record (α, R) table & live SVG curve.
 */
function PracticalTab() {
  const [P] = useState(10);
  const [Q] = useState(12);
  const [alpha, setAlpha] = useState(60);
  const [readings, setReadings] = useState([
    { alpha: 0, ...computeParallelogram(10, 12, 0) },
    { alpha: 90, ...computeParallelogram(10, 12, 90) },
    { alpha: 180, ...computeParallelogram(10, 12, 180) },
  ]);

  const current = computeParallelogram(P, Q, alpha);

  const handleRecord = () => {
    setReadings((prev) => {
      const filtered = prev.filter((item) => item.alpha !== alpha);
      return [...filtered, { alpha, ...current }].sort((a, b) => a.alpha - b.alpha);
    });
  };

  // SVG chart dimensions
  const w = 560;
  const h = 240;
  const padL = 48;
  const padR = 20;
  const padT = 20;
  const padB = 36;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;
  const maxR = P + Q + 2;

  const toX = (a) => padL + (a / 180) * innerW;
  const toY = (r) => padT + innerH - (r / maxR) * innerH;

  // Theoretical reference curve
  const theoryPoints = [];
  for (let a = 0; a <= 180; a += 5) {
    const res = computeParallelogram(P, Q, a);
    theoryPoints.push(`${a === 0 ? 'M' : 'L'} ${toX(a).toFixed(1)} ${toY(res.R).toFixed(1)}`);
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60 sm:p-5">
        <PracticalStepHeader
          step={1}
          title="পরীক্ষার মান ঠিক করুন"
          hint="কোণ α পরিবর্তন করে P ও Q বলের মধ্যবর্তী কোণ নির্ধারণ করুন।"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-slate-700 dark:text-slate-300">
            স্থির মান: <span className="font-mono font-bold text-sky-700 dark:text-sky-300">P = {P} N</span>{' '}
            এবং <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">Q = {Q} N</span>
          </div>
          <div className="font-mono text-sm font-bold text-rose-600 dark:text-rose-400">
            α = {alpha}° → R = {formatNum(current.R, 2)} N
          </div>
        </div>

        <div className="mt-4">
          <label htmlFor="prac-alpha" className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
            কোণ α পরিবর্তন করুন (০° – ১৮০°)
          </label>
          <input
            id="prac-alpha"
            type="range"
            min={0}
            max={180}
            step={5}
            value={alpha}
            onChange={(e) => setAlpha(Number(e.target.value))}
            className="h-2.5 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-sky-600 dark:bg-slate-700 dark:accent-sky-400"
          />
        </div>

        <div className="mt-5 border-t border-slate-200/80 pt-4 dark:border-slate-800">
          <PracticalStepHeader
            step={2}
            title="রিডিং সংগ্রহ করুন"
            hint="প্রতিটি কোণের জন্য লব্ধি R সারণিতে যোগ করুন।"
          />
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleRecord}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-sky-600 px-5 py-2 text-sm font-semibold text-white hover:bg-sky-500"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              রিডিং নিন
            </button>
            {readings.length > 0 && (
              <button
                type="button"
                onClick={() => setReadings([])}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                টেবিল পরিষ্কার করুন
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Live α vs R curve */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <PracticalStepHeader
          step={3}
          title="পর্যবেক্ষণ সারণি ও গ্রাফ"
          hint="তাত্ত্বিক বক্ররেখার সাথে সংগৃহীত রিডিংগুলো মিলিয়ে দেখুন।"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
            α বনাম R লেখচিত্র
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            ড্যাশ রেখা: তাত্ত্বিক মান · বিন্দু: রেকর্ডকৃত রিডিং
          </span>
        </div>

        <div className="mt-3 overflow-x-auto">
          <svg viewBox={`0 0 ${w} ${h}`} className="h-60 w-full min-w-[320px]" role="img" aria-label="কোণ বনাম লব্ধি R লেখচিত্র">
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = padT + innerH * (1 - t);
              const val = Math.round(maxR * t);
              return (
                <g key={t}>
                  <line
                    x1={padL}
                    x2={w - padR}
                    y1={y}
                    y2={y}
                    className="stroke-slate-200 dark:stroke-slate-800"
                    strokeDasharray={t === 0 ? undefined : '4 4'}
                  />
                  <text x={padL - 8} y={y + 4} textAnchor="end" className="fill-slate-500 font-mono text-[10px] dark:fill-slate-400">
                    {val}
                  </text>
                </g>
              );
            })}

            {[0, 45, 90, 135, 180].map((deg) => (
              <text
                key={deg}
                x={toX(deg)}
                y={h - 14}
                textAnchor="middle"
                className="fill-slate-500 font-mono text-[10px] dark:fill-slate-400"
              >
                {deg}°
              </text>
            ))}

            {/* Theoretical dashed curve */}
            <path
              d={theoryPoints.join(' ')}
              fill="none"
              stroke="#0284c7"
              strokeWidth="2"
              strokeDasharray="6 5"
              opacity="0.7"
            />

            {/* Plotted readings */}
            {readings.map((pt) => (
              <circle
                key={pt.alpha}
                cx={toX(pt.alpha)}
                cy={toY(pt.R)}
                r="5.5"
                className="fill-rose-600 stroke-white dark:fill-rose-400 dark:stroke-slate-900"
                strokeWidth="2"
              />
            ))}
          </svg>
        </div>
      </div>

      {/* Observation Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 px-5 py-3 dark:border-slate-800">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
            পর্যবেক্ষণ ছক (α, R)
          </h3>
        </div>
        {readings.length === 0 ? (
          <p className="px-5 py-6 text-center text-sm text-slate-500 dark:text-slate-400">
            এখনো কোনো রিডিং নেওয়া হয়নি।
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[360px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
                <tr>
                  <th className="px-4 py-3">ক্রম</th>
                  <th className="px-4 py-3 font-mono">কোণ α (°)</th>
                  <th className="px-4 py-3 font-mono">লব্ধি R (N)</th>
                  <th className="px-4 py-3 font-mono">লব্ধির কোণ θ (°)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {readings.map((row, idx) => (
                  <tr key={row.alpha}>
                    <td className="px-4 py-2.5 font-mono tabular-nums">#{toBengaliNumber(idx + 1)}</td>
                    <td className="px-4 py-2.5 font-mono tabular-nums">{row.alpha}°</td>
                    <td className="px-4 py-2.5 font-mono font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                      {formatNum(row.R, 2)}
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums">{formatNum(row.thetaDeg, 1)}°</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Tab 5: Real-world interactive cards.
 */
function ApplicationTab() {
  const [selected, setSelected] = useState(0);
  const examples = [
    {
      icon: Plane,
      title: 'ঝড়ো বাতাসে বিমানের দিক নিয়ন্ত্রণ (Crosswind)',
      vectorP: 'বাতাসের বেগ (Crosswind)',
      vectorQ: 'বিমানের ইঞ্জিন বেগ',
      summary:
        'পাশ দিয়ে প্রবল বাতাস বইলে পাইলট বিমানটিকে রানওয়ে বরাবর সোজা না রেখে কিছুটা বাতাসের বিপরীত দিকে বাঁকিয়ে চালান। এতে বিমান ও বাতাসের লব্ধি বেগ ঠিক রানওয়ে বরাবর থাকে।',
      example: 'বিমানের বেগ 250 km/h এবং পাশের বাতাস 50 km/h হলে প্রায় 11.5° উজানে মুখ করে উড়তে হয়।',
    },
    {
      icon: Navigation,
      title: 'মাঝির নদী পারাপার',
      vectorP: 'নদীর স্রোতের বেগ (u)',
      vectorQ: 'নৌকার দাঁড় বা ইঞ্জিন বেগ (v)',
      summary:
        'প্রমত্তা পদ্মা বা মেঘনায় মাঝিরা সোজা ওপারের ঘাটে পৌঁছাতে স্রোতের বিপরীতে কোণ করে নৌকা চালান। আর জরুরি অবস্থায় সবচেয়ে কম সময়ে ওপারে যেতে ঠিক ৯০° কোণে নৌকা চালান।',
      example: 'স্রোত 4 m/s ও নৌকা 8 m/s হলে ঠিক 120° কোণে চালালে নৌকা সোজা ওপারের ঘাটে পৌঁছায়।',
    },
    {
      icon: Ship,
      title: 'দুটি টাগবোট দিয়ে জাহাজ টানা',
      vectorP: 'প্রথম টাগবোটের টান বল (P)',
      vectorQ: 'দ্বিতীয় টাগবোটের টান বল (Q)',
      summary:
        'বন্দরে বিশাল পণ্যবাহী জাহাজকে নিরাপদে ভিড়াতে দুটি টাগবোট দুপাশ থেকে দড়ি দিয়ে নির্দিষ্ট কোণে টান দেয়। দুটি বলের মধ্যবর্তী কোণ যত ছোট হয়, সামনে টানার লব্ধি বল তত বেশি হয়।',
      example: 'দুটি টাগবোট 10 kN করে 60° কোণে টানলে লব্ধি বল হয় প্রায় 17.32 kN।',
    },
  ];

  const active = examples[selected];

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-3">
        {examples.map((item, idx) => {
          const Icon = item.icon;
          const isSelected = selected === idx;
          return (
            <button
              key={item.title}
              type="button"
              onClick={() => setSelected(idx)}
              className={`rounded-2xl border p-5 text-left transition-all ${
                isSelected
                  ? 'border-sky-500 bg-sky-50/70 shadow-xs dark:border-sky-500 dark:bg-sky-950/30'
                  : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
              }`}
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-sky-700 dark:bg-sky-900/60 dark:text-sky-300">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="font-display mt-3 text-[15.5px] font-bold text-slate-900 dark:text-slate-50">
                {item.title}
              </h3>
              <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                বিস্তারিত দেখতে ক্লিক করুন
              </p>
            </button>
          );
        })}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="flex items-center gap-2 text-xs font-semibold text-sky-700 dark:text-sky-300">
          <Anchor className="h-4 w-4" aria-hidden="true" />
          <span>বাস্তব বিশ্লেষণ</span>
        </div>
        <h4 className="font-display mt-1.5 text-xl font-bold text-slate-900 dark:text-slate-50">
          {active.title}
        </h4>
        <p className="mt-2 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
          {active.summary}
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-sky-50/70 px-4 py-3 text-sm dark:bg-sky-950/30">
            <span className="font-mono font-bold text-sky-700 dark:text-sky-300">P</span> —{' '}
            {active.vectorP}
          </div>
          <div className="rounded-xl bg-emerald-50/70 px-4 py-3 text-sm dark:bg-emerald-950/30">
            <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">Q</span> —{' '}
            {active.vectorQ}
          </div>
        </div>

        <p className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-800 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-200">
          উদাহরণ: {active.example}
        </p>
      </div>
    </div>
  );
}

export function VectorRiverLab({ activeTab }) {
  const isDark = useIsDarkMode();

  switch (activeTab) {
    case 'simulation':
      return <SimulationTab isDark={isDark} />;
    case 'formula':
      return <DerivationTab />;
    case 'why':
      return <WhyHowTab />;
    case 'practical':
      return <PracticalTab />;
    case 'application':
      return <ApplicationTab />;
    default:
      return <SimulationTab isDark={isDark} />;
  }
}
