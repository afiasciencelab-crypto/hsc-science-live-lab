import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bike,
  Car,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Layers,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  TrainFront,
  Trash2,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { toBengaliNumber } from '../data/subjects';

const G = 9.8;
const REF_CAR_MASS = 1000; // kg for centripetal force readout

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

function computeInclinedPlane(m, thetaDeg, mu) {
  const rad = degToRad(thetaDeg);
  const mg = m * G;
  const N = mg * Math.cos(rad);
  const mgSin = mg * Math.sin(rad);
  const fMax = mu * N;
  const isSliding = mgSin > fMax + 1e-6;
  const friction = isSliding ? fMax : mgSin;
  const a = isSliding ? G * (Math.sin(rad) - mu * Math.cos(rad)) : 0;
  const criticalAngleDeg = radToDeg(Math.atan(mu));
  return { mg, N, mgSin, fMax, friction, a, isSliding, criticalAngleDeg };
}

function computeBanking(v, r, thetaDeg) {
  const idealRad = Math.atan((v * v) / (r * G));
  const idealAngleDeg = radToDeg(idealRad);
  const centripetalForce = (REF_CAR_MASS * v * v) / r;
  const diff = thetaDeg - idealAngleDeg;

  let status = 'safe'; // safe | skid-out | skid-in
  if (diff < -2.5) status = 'skid-out';
  else if (diff > 2.5) status = 'skid-in';

  return { idealAngleDeg, centripetalForce, diff, status };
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

function drawArrow(ctx, x1, y1, x2, y2, color, lineWidth = 2.6, label = '', lx = 0, ly = 0, dashed = false) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 3) return;
  const ang = Math.atan2(dy, dx);
  const head = 9;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  if (dashed) ctx.setLineDash([5, 4]);

  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2 - Math.cos(ang) * 5, y2 - Math.sin(ang) * 5);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(ang - Math.PI / 6.5), y2 - head * Math.sin(ang - Math.PI / 6.5));
  ctx.lineTo(x2 - head * Math.cos(ang + Math.PI / 6.5), y2 - head * Math.sin(ang + Math.PI / 6.5));
  ctx.closePath();
  ctx.fill();

  if (label) {
    ctx.font = '700 11.5px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x2 + lx, y2 + ly);
  }
  ctx.restore();
}

/**
 * Mode A Canvas: Inclined Plane & Friction with live free-body force vectors
 */
function InclinedPlaneCanvas({ m, thetaDeg, mu, isPlaying, resetSignal, onSpeedUpdate, onEnd, isDark }) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const [size, setSize] = useState({ width: 640, height: 370 });

  const animRef = useRef({
    s: 0.12, // normalized position along slope from top (0.12) to bottom (0.86)
    v: 0,
    rafId: 0,
    lastTs: 0,
    ended: false,
  });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let resizeRaf = 0;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect) return;
      const w = Math.max(280, Math.round(rect.width));
      const h = w < 440 ? 300 : 370;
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
    animRef.current.s = 0.14;
    animRef.current.v = 0;
    animRef.current.ended = false;
    onSpeedUpdate?.(0);
  }, [resetSignal, thetaDeg, mu, m]);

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

    const phys = computeInclinedPlane(m, thetaDeg, mu);
    const rad = degToRad(thetaDeg);

    const drawFrame = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const w = size.width;
      const h = size.height;

      const palette = isDark
        ? {
            bg: '#0b1220',
            grid: 'rgba(148, 163, 184, 0.10)',
            ground: '#334155',
            rampFill: '#1e293b',
            rampStroke: '#64748b',
            blockFill: '#0284c7',
            blockStroke: '#e0f2fe',
            text: '#e2e8f0',
            muted: '#94a3b8',
            vecMG: '#fb7185',
            vecN: '#34d399',
            vecSin: '#f59e0b',
            vecCos: '#94a3b8',
            vecF: '#a78bfa',
          }
        : {
            bg: '#f8fafc',
            grid: 'rgba(100, 116, 139, 0.10)',
            ground: '#94a3b8',
            rampFill: '#e2e8f0',
            rampStroke: '#475569',
            blockFill: '#0284c7',
            blockStroke: '#0c4a6e',
            text: '#0f172a',
            muted: '#475569',
            vecMG: '#e11d48',
            vecN: '#059669',
            vecSin: '#d97706',
            vecCos: '#64748b',
            vecF: '#7c3aed',
          };

      ctx.fillStyle = palette.bg;
      ctx.fillRect(0, 0, w, h);

      // Subtle grid
      ctx.strokeStyle = palette.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 28; x < w; x += 28) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      for (let y = 28; y < h; y += 28) {
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();

      // Ramp geometry
      const groundY = h - 42;
      const baseRightX = w - 64;
      const maxRampLen = Math.min(w - 150, 390);
      const maxRampH = h - 135;
      const rampLen = Math.min(maxRampLen, maxRampH / Math.max(0.08, Math.sin(rad)));
      const baseW = rampLen * Math.cos(rad);
      const rampH = rampLen * Math.sin(rad);
      const baseLeftX = baseRightX - baseW;
      const topX = baseLeftX;
      const topY = groundY - rampH;

      // Ground line
      ctx.fillStyle = palette.ground;
      ctx.fillRect(0, groundY, w, 42);

      // Ramp triangle
      ctx.fillStyle = palette.rampFill;
      ctx.strokeStyle = palette.rampStroke;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(baseLeftX, groundY);
      ctx.lineTo(baseRightX, groundY);
      ctx.lineTo(topX, topY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Angle θ arc at bottom-right vertex
      const arcR = Math.min(48, baseW * 0.25);
      ctx.save();
      ctx.strokeStyle = palette.vecSin;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(baseRightX, groundY, arcR, Math.PI, Math.PI + rad, false);
      ctx.stroke();
      ctx.fillStyle = palette.vecSin;
      ctx.font = '700 12px "IBM Plex Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`θ=${thetaDeg}°`, baseRightX - arcR - 6, groundY - 12);
      ctx.restore();

      // Block position along slope (s=0 top, s=1 bottom)
      const dirX = Math.cos(rad);
      const dirY = Math.sin(rad);
      const normX = Math.sin(rad);
      const normY = -Math.cos(rad);

      const blockW = 48;
      const blockH = 32;
      const sPos = animRef.current.s;
      const footX = topX + dirX * (rampLen * sPos);
      const footY = topY + dirY * (rampLen * sPos);
      const cx = footX + normX * (blockH / 2);
      const cy = footY + normY * (blockH / 2);

      // Draw block rotated to match slope
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rad);
      ctx.fillStyle = palette.blockFill;
      ctx.strokeStyle = palette.blockStroke;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-blockW / 2, -blockH / 2, blockW, blockH, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 11.5px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${m}kg`, 0, 0);
      ctx.restore();

      // Force vector lengths normalized cleanly to fit screen
      const maxForce = Math.max(phys.mg, 10);
      const fScale = 76 / maxForce;

      // mg (straight down)
      drawArrow(ctx, cx, cy, cx, cy + phys.mg * fScale, palette.vecMG, 2.5, 'mg', 18, 2);

      // Normal N (perpendicular outward)
      drawArrow(
        ctx,
        cx,
        cy,
        cx + normX * (phys.N * fScale),
        cy + normY * (phys.N * fScale),
        palette.vecN,
        2.5,
        'N',
        12,
        -8
      );

      // mg cosθ (dashed perpendicular into slope)
      drawArrow(
        ctx,
        cx,
        cy,
        cx - normX * (phys.N * fScale),
        cy - normY * (phys.N * fScale),
        palette.vecCos,
        2,
        'mg cosθ',
        -24,
        12,
        true
      );

      // mg sinθ (down slope)
      drawArrow(
        ctx,
        cx,
        cy,
        cx + dirX * (phys.mgSin * fScale),
        cy + dirY * (phys.mgSin * fScale),
        palette.vecSin,
        2.5,
        'mg sinθ',
        26,
        -8
      );

      // Friction f (up slope)
      if (phys.friction > 0.05) {
        drawArrow(
          ctx,
          cx,
          cy,
          cx - dirX * (phys.friction * fScale),
          cy - dirY * (phys.friction * fScale),
          palette.vecF,
          2.5,
          'f',
          -10,
          -10
        );
      }

      // Status text inside canvas top-left
      ctx.fillStyle = phys.isSliding ? palette.vecSin : palette.vecN;
      ctx.font = '700 12.5px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(
        phys.isSliding
          ? `● ত্বরণসহ নিচে নামছে (a = ${formatNum(phys.a, 2)} m/s²)`
          : '● স্থির সাম্যাবস্থায় আছে (a = 0 m/s²)',
        16,
        22
      );
      ctx.fillStyle = palette.muted;
      ctx.font = '500 11px "IBM Plex Mono", monospace';
      ctx.fillText(`সীমান্ত কোণ tan⁻¹(μ) = ${formatNum(phys.criticalAngleDeg, 1)}°`, 16, 40);
    };

    const tick = (ts) => {
      if (!animRef.current.lastTs) animRef.current.lastTs = ts;
      const dt = Math.min((ts - animRef.current.lastTs) / 1000, 0.05);
      animRef.current.lastTs = ts;

      if (isPlaying && phys.isSliding && !animRef.current.ended) {
        animRef.current.v += phys.a * dt;
        // Map 5m virtual ramp length to normalized s
        animRef.current.s += (animRef.current.v * dt) / 8;
        onSpeedUpdate?.(animRef.current.v);
        if (animRef.current.s >= 0.85) {
          animRef.current.s = 0.85;
          animRef.current.ended = true;
          onEnd?.();
        }
      }

      drawFrame();
      animRef.current.rafId = window.requestAnimationFrame(tick);
    };

    animRef.current.lastTs = 0;
    animRef.current.rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(animRef.current.rafId);
  }, [m, thetaDeg, mu, isPlaying, isDark, size, onSpeedUpdate, onEnd]);

  return (
    <div ref={containerRef} className="w-full overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800">
      <canvas ref={canvasRef} className="block w-full" aria-label="আনত তল ও ঘর্ষণ ক্যানভাস" />
    </div>
  );
}

/**
 * Mode B Canvas: Road Banking Cross-Section
 */
function RoadBankingCanvas({ v, r, thetaDeg, isDark }) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const [size, setSize] = useState({ width: 640, height: 370 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let resizeRaf = 0;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect) return;
      const w = Math.max(280, Math.round(rect.width));
      const h = w < 440 ? 290 : 370;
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
    const bank = computeBanking(v, r, thetaDeg);
    const rad = degToRad(thetaDeg);

    const palette = isDark
      ? {
          bg: '#0b1220',
          grid: 'rgba(148, 163, 184, 0.10)',
          road: '#334155',
          roadEdge: '#94a3b8',
          fillUnder: '#1e293b',
          text: '#e2e8f0',
          muted: '#94a3b8',
          carBody: '#0ea5e9',
          carTop: '#e0f2fe',
          vecMG: '#fb7185',
          vecN: '#34d399',
          vecCentripetal: '#f59e0b',
          warn: '#fb7185',
        }
      : {
          bg: '#f8fafc',
          grid: 'rgba(100, 116, 139, 0.10)',
          road: '#475569',
          roadEdge: '#1e293b',
          fillUnder: '#e2e8f0',
          text: '#0f172a',
          muted: '#475569',
          carBody: '#0284c7',
          carTop: '#e0f2fe',
          vecMG: '#e11d48',
          vecN: '#059669',
          vecCentripetal: '#d97706',
          warn: '#e11d48',
        };

    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle grid
    ctx.strokeStyle = palette.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 28; x < w; x += 28) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = 28; y < h; y += 28) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    // Horizontal ground baseline
    const groundY = h - 54;
    const leftX = w * 0.18;
    const roadLen = Math.min(w * 0.64, 380);
    const rightX = leftX + roadLen * Math.cos(rad);
    const rightY = groundY - roadLen * Math.sin(rad);

    // Soil wedge underneath banked road
    ctx.fillStyle = palette.fillUnder;
    ctx.beginPath();
    ctx.moveTo(leftX, groundY);
    ctx.lineTo(rightX, groundY);
    ctx.lineTo(rightX, rightY);
    ctx.closePath();
    ctx.fill();

    // Ground dashed horizontal line
    ctx.save();
    ctx.strokeStyle = palette.muted;
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(20, groundY);
    ctx.lineTo(w - 20, groundY);
    ctx.stroke();
    ctx.restore();

    // Banked road surface
    ctx.strokeStyle = palette.road;
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(leftX, groundY);
    ctx.lineTo(rightX, rightY);
    ctx.stroke();

    // Angle θ arc
    if (thetaDeg > 1) {
      const arcR = 52;
      ctx.strokeStyle = palette.vecCentripetal;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(leftX, groundY, arcR, -rad, 0, false);
      ctx.stroke();
      ctx.fillStyle = palette.vecCentripetal;
      ctx.font = '700 12px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`θ=${thetaDeg}°`, leftX + arcR + 8, groundY - 12);
    }

    // Car center positioned midpoint along road
    const midX = (leftX + rightX) / 2;
    const midY = (groundY + rightY) / 2;
    const normX = -Math.sin(rad);
    const normY = -Math.cos(rad);
    const carCx = midX + normX * 26;
    const carCy = midY + normY * 26;

    // Draw car rear cross-section tilted at -rad
    ctx.save();
    ctx.translate(carCx, carCy);
    ctx.rotate(-rad);
    // Wheels
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-30, 8, 12, 12);
    ctx.fillRect(18, 8, 12, 12);
    // Body
    ctx.fillStyle = palette.carBody;
    ctx.beginPath();
    ctx.roundRect(-34, -8, 68, 22, 6);
    ctx.fill();
    // Cabin
    ctx.fillStyle = palette.carTop;
    ctx.beginPath();
    ctx.roundRect(-22, -24, 44, 18, 5);
    ctx.fill();
    // Taillights
    ctx.fillStyle = '#e11d48';
    ctx.fillRect(-30, -2, 8, 5);
    ctx.fillRect(22, -2, 8, 5);
    ctx.restore();

    // Force vectors on car
    const vecNLen = 84;
    const nEndX = carCx + normX * vecNLen;
    const nEndY = carCy + normY * vecNLen;
    drawArrow(ctx, carCx, carCy, nEndX, nEndY, palette.vecN, 2.8, 'N', 10, -8);

    // mg downward
    drawArrow(ctx, carCx, carCy, carCx, carCy + 78, palette.vecMG, 2.8, 'mg', 20, 2);

    // N cosθ (vertical component dashed)
    if (thetaDeg > 1) {
      drawArrow(ctx, carCx, carCy, carCx, nEndY, palette.vecN, 1.8, 'N cosθ', 26, 0, true);
    }

    // N sinθ / centripetal direction toward curve center (left)
    const centLen = Math.max(30, Math.min(95, (v * v) / (r * 0.25) + 18));
    drawArrow(
      ctx,
      carCx,
      carCy,
      carCx - centLen,
      carCy,
      palette.vecCentripetal,
      2.6,
      'mv²/r',
      -20,
      -12
    );

    // Skid indicator arrow if unsafe
    if (bank.status === 'skid-out') {
      drawArrow(ctx, carCx + 42, carCy - 18, carCx + 94, carCy - 18, palette.warn, 2.6, 'বাইরে ছিটকে!', 0, -14);
    } else if (bank.status === 'skid-in') {
      drawArrow(ctx, carCx - 42, carCy - 18, carCx - 88, carCy - 18, palette.vecCentripetal, 2.2, 'ভেতরে ঝুঁকি', 0, -14, true);
    }

    // Curve center label
    ctx.fillStyle = palette.muted;
    ctx.font = '600 12px "Hind Siliguri", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('← বৃত্তাকার বাঁকের কেন্দ্র', 16, 24);
    ctx.textAlign = 'right';
    ctx.fillText(`আদর্শ ব্যাংকিং কোণ: ${formatNum(bank.idealAngleDeg, 1)}°`, w - 16, 24);
  }, [v, r, thetaDeg, isDark, size]);

  return (
    <div ref={containerRef} className="w-full overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800">
      <canvas ref={canvasRef} className="block w-full" aria-label="রাস্তার ব্যাংকিং প্রস্থচ্ছেদ ক্যানভাস" />
    </div>
  );
}

/**
 * Tab 1: 2-Mode Simulation (Inclined Plane + Road Banking)
 */
function SimulationTab({ isDark }) {
  const [mode, setMode] = useState('inclined');

  // Mode A state
  const [m, setM] = useState(5);
  const [thetaI, setThetaI] = useState(30);
  const [mu, setMu] = useState(0.3);
  const [isPlaying, setIsPlaying] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const [liveSpeed, setLiveSpeed] = useState(0);

  // Mode B state
  const [v, setV] = useState(18);
  const [r, setR] = useState(80);
  const [thetaB, setThetaB] = useState(18);

  const incl = useMemo(() => computeInclinedPlane(m, thetaI, mu), [m, thetaI, mu]);
  const bank = useMemo(() => computeBanking(v, r, thetaB), [v, r, thetaB]);

  return (
    <div className="space-y-5">
      <div className="inline-flex w-full flex-wrap gap-1 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800 sm:w-auto">
        <button
          type="button"
          onClick={() => setMode('inclined')}
          className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold transition-colors sm:flex-none ${
            mode === 'inclined'
              ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          <Layers className="h-4 w-4" aria-hidden="true" />
          <span>আনত তল ও ঘর্ষণ</span>
        </button>
        <button
          type="button"
          onClick={() => setMode('banking')}
          className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold transition-colors sm:flex-none ${
            mode === 'banking'
              ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          <Car className="h-4 w-4" aria-hidden="true" />
          <span>রাস্তার ব্যাংকিং</span>
        </button>
      </div>

      <GuidedBanner
        text={
          mode === 'inclined'
            ? 'আনত কোণ (θ), ভর (m) ও ঘর্ষণ গুণাঙ্ক (μ) পরিবর্তন করে “চালান” বাটনে চাপ দিয়ে ব্লকের গতি ও বলগুলো দেখুন।'
            : 'গাড়ির বেগ (v), বাঁকের ব্যাসার্ধ (r) ও ব্যাংকিং কোণ (θ) বদলে নিরাপদ বাঁক নেওয়ার শর্ত যাচাই করুন।'
        }
      />

      {mode === 'inclined' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <InclinedPlaneCanvas
              m={m}
              thetaDeg={thetaI}
              mu={mu}
              isPlaying={isPlaying}
              resetSignal={resetSignal}
              onSpeedUpdate={(spd) => setLiveSpeed(spd)}
              onEnd={() => setIsPlaying(false)}
              isDark={isDark}
            />

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-amber-200/80 bg-amber-50/70 p-3 text-center dark:border-amber-900/60 dark:bg-amber-950/30">
                <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">ত্বরণ (a)</p>
                <p className="mt-1 font-mono text-base font-bold tabular-nums">{formatNum(incl.a, 2)} m/s²</p>
              </div>
              <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-3 text-center dark:border-emerald-900/60 dark:bg-emerald-950/30">
                <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">প্রতিক্রিয়া (N)</p>
                <p className="mt-1 font-mono text-base font-bold tabular-nums">{formatNum(incl.N, 1)} N</p>
              </div>
              <div className="rounded-2xl border border-violet-200/80 bg-violet-50/70 p-3 text-center dark:border-violet-900/60 dark:bg-violet-950/30">
                <p className="text-[11px] font-medium text-violet-700 dark:text-violet-300">ঘর্ষণ বল (f)</p>
                <p className="mt-1 font-mono text-base font-bold tabular-nums">{formatNum(incl.friction, 1)} N</p>
              </div>
              <div className="rounded-2xl border border-sky-200/80 bg-sky-50/70 p-3 text-center dark:border-sky-900/60 dark:bg-sky-950/30">
                <p className="text-[11px] font-medium text-sky-700 dark:text-sky-300">বেগ (v)</p>
                <p className="mt-1 font-mono text-base font-bold tabular-nums">{formatNum(liveSpeed, 2)} m/s</p>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
            <div className="space-y-5">
              <div className="flex gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500"
                >
                  {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  <span>{isPlaying ? 'থামান' : 'চালান'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setResetSignal((n) => n + 1);
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <RotateCcw className="h-4 w-4" />
                  রিসেট
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <label htmlFor="inc-theta" className="font-medium">আনত কোণ θ</label>
                  <span className="font-mono font-semibold tabular-nums">{thetaI}°</span>
                </div>
                <input
                  id="inc-theta"
                  type="range"
                  min={5}
                  max={60}
                  step={1}
                  value={thetaI}
                  onChange={(e) => {
                    setThetaI(Number(e.target.value));
                    setIsPlaying(false);
                  }}
                  className="h-2.5 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-amber-600 dark:bg-slate-700 dark:accent-amber-400"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <label htmlFor="inc-m" className="font-medium">ব্লকের ভর m</label>
                  <span className="font-mono font-semibold tabular-nums">{m} kg</span>
                </div>
                <input
                  id="inc-m"
                  type="range"
                  min={1}
                  max={20}
                  step={1}
                  value={m}
                  onChange={(e) => {
                    setM(Number(e.target.value));
                    setIsPlaying(false);
                  }}
                  className="h-2.5 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-sky-600 dark:bg-slate-700 dark:accent-sky-400"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <label htmlFor="inc-mu" className="font-medium">ঘর্ষণ গুণাঙ্ক μ</label>
                  <span className="font-mono font-semibold tabular-nums">{mu.toFixed(2)}</span>
                </div>
                <input
                  id="inc-mu"
                  type="range"
                  min={0}
                  max={0.8}
                  step={0.02}
                  value={mu}
                  onChange={(e) => {
                    setMu(Number(e.target.value));
                    setIsPlaying(false);
                  }}
                  className="h-2.5 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-violet-600 dark:bg-slate-700 dark:accent-violet-400"
                />
              </div>
            </div>

            <div className="mt-5 rounded-xl bg-slate-50 px-3.5 py-3 text-xs leading-relaxed text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
              {incl.isSliding
                ? `mg sinθ (${formatNum(incl.mgSin, 1)} N) > μmg cosθ (${formatNum(incl.fMax, 1)} N) — তাই ব্লকটি ত্বরণসহ নিচে নামছে।`
                : `mg sinθ (${formatNum(incl.mgSin, 1)} N) ≤ μmg cosθ (${formatNum(incl.fMax, 1)} N) — তাই ব্লকটি স্থির সাম্যাবস্থায় আছে।`}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <RoadBankingCanvas v={v} r={r} thetaDeg={thetaB} isDark={isDark} />

            {/* Safety Warning Banner */}
            <div
              className={`flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-semibold ${
                bank.status === 'safe'
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                  : bank.status === 'skid-out'
                    ? 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200'
                    : 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200'
              }`}
            >
              {bank.status === 'safe' ? (
                <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
              )}
              <span>
                {bank.status === 'safe'
                  ? 'নিরাপদ বাঁক — ঘর্ষণ ছাড়াই গাড়িটি নিরাপদে মোড় নিতে পারবে।'
                  : bank.status === 'skid-out'
                    ? 'বেগ বেশি — বাইরে ছিটকে যাওয়ার ঝুঁকি!'
                    : 'বেগ কম — গাড়িটি ভেতরের দিকে সরে আসার প্রবণতা দেখাবে।'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-3.5 text-center dark:border-emerald-900/60 dark:bg-emerald-950/30">
                <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">আদর্শ কোণ θ_ideal</p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums">{formatNum(bank.idealAngleDeg, 1)}°</p>
              </div>
              <div className="rounded-2xl border border-amber-200/80 bg-amber-50/70 p-3.5 text-center dark:border-amber-900/60 dark:bg-amber-950/30">
                <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">কেন্দ্রমুখী বল (1000kg)</p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums">{formatNum(bank.centripetalForce / 1000, 2)} kN</p>
              </div>
              <div className="rounded-2xl border border-sky-200/80 bg-sky-50/70 p-3.5 text-center dark:border-sky-900/60 dark:bg-sky-950/30">
                <p className="text-[11px] font-medium text-sky-700 dark:text-sky-300">বর্তমান ঢাল θ</p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums">{thetaB}°</p>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
                <h3 className="font-display text-base font-bold">ব্যাংকিং নিয়ন্ত্রণ</h3>
                <button
                  type="button"
                  onClick={() => setThetaB(Math.min(35, Math.round(bank.idealAngleDeg)))}
                  className="inline-flex min-h-[36px] items-center rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  আদর্শ কোণ সেট করুন
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <label htmlFor="bnk-theta" className="font-medium">রাস্তার ঢাল θ</label>
                  <span className="font-mono font-semibold tabular-nums">{thetaB}°</span>
                </div>
                <input
                  id="bnk-theta"
                  type="range"
                  min={0}
                  max={35}
                  step={1}
                  value={thetaB}
                  onChange={(e) => setThetaB(Number(e.target.value))}
                  className="h-2.5 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-amber-600 dark:bg-slate-700 dark:accent-amber-400"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <label htmlFor="bnk-r" className="font-medium">বাঁকের ব্যাসার্ধ r</label>
                  <span className="font-mono font-semibold tabular-nums">{r} m</span>
                </div>
                <input
                  id="bnk-r"
                  type="range"
                  min={20}
                  max={150}
                  step={5}
                  value={r}
                  onChange={(e) => setR(Number(e.target.value))}
                  className="h-2.5 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-sky-600 dark:bg-slate-700 dark:accent-sky-400"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <label htmlFor="bnk-v" className="font-medium">গাড়ির বেগ v</label>
                  <span className="font-mono font-semibold tabular-nums">{v} m/s ({Math.round(v * 3.6)} km/h)</span>
                </div>
                <input
                  id="bnk-v"
                  type="range"
                  min={5}
                  max={40}
                  step={1}
                  value={v}
                  onChange={(e) => setV(Number(e.target.value))}
                  className="h-2.5 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-rose-600 dark:bg-slate-700 dark:accent-rose-400"
                />
              </div>
            </div>

            <div className="mt-5 rounded-xl bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
              θ<sub>ideal</sub> = tan<sup>−1</sup>({v}² / ({r} × 9.8)) ={' '}
              <strong className="text-slate-900 dark:text-white">
                {formatNum(bank.idealAngleDeg, 1)}°
              </strong>
            </div>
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
      title: 'আনত তলে ওজনের উপাংশ বিভাজন',
      desc: 'θ কোণে আনত তলের ওপর m ভরের ব্লকের ওজন mg উল্লম্বভাবে নিচে কাজ করে। এর তল বরাবর উপাংশ mg sinθ এবং তলের লম্ব উপাংশ mg cosθ।',
      formula: 'N = mg cos θ  ;  F<sub>down</sub> = mg sin θ',
    },
    {
      title: 'ঘর্ষণ বল ও নিট বলের সমীকরণ',
      desc: 'ব্লকটি নিচে নামার চেষ্টা করলে ঘর্ষণ বল f = μN = μmg cosθ বিপরীত দিকে (উপরের দিকে) বাধা দেয়।',
      formula: 'F<sub>net</sub> = mg sin θ − μmg cos θ',
    },
    {
      title: 'আনত তলে ত্বরণের সূত্র',
      desc: 'নিউটনের দ্বিতীয় সূত্র F_net = ma প্রয়োগ করে উভয় পক্ষকে ভর m দিয়ে ভাগ করলে ত্বরণের সমীকরণ পাওয়া যায় (ভর মুক্ত)।',
      formula: 'a = g(sin θ − μ cos θ)',
    },
    {
      title: 'সীমান্ত ঘর্ষণ কোণ (Angle of Repose)',
      desc: 'ঠিক যে কোণে ব্লকটি সবেমাত্র পিছলে পড়া শুরু করে সেখানে a = 0 অর্থাৎ mg sinθ = μmg cosθ।',
      formula: 'μ = tan θ<sub>critical</sub>',
    },
    {
      title: 'রাস্তার ব্যাংকিং কোণের সূত্র',
      desc: 'বাঁকা রাস্তায় লম্ব প্রতিক্রিয়ার উল্লম্ব উপাংশ N cosθ = mg এবং আনুভূমিক উপাংশ N sinθ = mv²/r। দুটি সমীকরণ ভাগ করলে ব্যাংকিং সূত্র পাওয়া যায়।',
      formula: 'tan θ = v<sup>2</sup> / (rg)',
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
              className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              আবার শুরু
            </button>
          )}
          {count < steps.length && (
            <button
              type="button"
              onClick={() => setCount(steps.length)}
              className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              সব ধাপ দেখুন
            </button>
          )}
        </div>
      </div>

      {steps.slice(0, count).map((step, idx) => (
        <div key={step.title} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold text-sky-700 dark:text-sky-300">
            ধাপ {toBengaliNumber(idx + 1)}
          </p>
          <h3 className="font-display mt-0.5 text-base font-bold text-slate-900 dark:text-slate-50">
            {step.title}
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
 * Tab 3: 3 Interactive conceptual accordions.
 */
function WhyHowTab() {
  const [openIndex, setOpenIndex] = useState(0);
  const items = [
    {
      q: 'আনত তলের কোণ নির্দিষ্ট সীমা ছাড়ালে ব্লকটি হঠাৎ পিছলে পড়ে কেন?',
      a: 'কোণ θ বাড়ালে নিচে নামার বল mg sinθ বাড়তে থাকে, কিন্তু লম্ব প্রতিক্রিয়া N = mg cosθ কমতে থাকায় সর্বোচ্চ স্থিতি ঘর্ষণ μmg cosθ কমে যায়। একটি নির্দিষ্ট সীমান্ত কোণে (tan θ = μ) এই দুটি বল সমান হয়। তার চেয়ে সামান্য বেশি কোণ হলেই নিচের বল ঘর্ষণকে অতিক্রম করে এবং ব্লকটি ত্বরণসহ পিছলে পড়ে।',
    },
    {
      q: 'রাস্তার বাঁকে বাইরের দিক উঁচু (ব্যাংকিং) করা হয় কেন?',
      a: 'সমতল বাঁকা রাস্তায় গাড়িকে ঘোরানোর জন্য প্রয়োজনীয় কেন্দ্রমুখী বল আসে কেবল টায়ার ও রাস্তার ঘর্ষণ থেকে, যা বৃষ্টি বা অতিরিক্ত বেগে পর্যাপ্ত নাও হতে পারে। রাস্তার বাইরের প্রান্ত কিছুটা উঁচু করে দিলে লম্ব প্রতিক্রিয়া বলের আনুভূমিক উপাংশ N sinθ সরাসরি কেন্দ্রমুখী বল জোগায় এবং গাড়ি উল্টে যাওয়া বা ছিটকে পড়ার ঝুঁকি কমে।',
    },
    {
      q: 'ঘর্ষণকে কেন "প্রয়োজনীয় উপদ্রব" বলা হয়?',
      a: 'ঘর্ষণের কারণে যন্ত্রের শক্তি তাপ হয়ে অপচয় হয় এবং যন্ত্রাংশ ক্ষয়প্রাপ্ত হয়—এটি এর "উপদ্রব" দিক। কিন্তু ঘর্ষণ না থাকলে আমরা হাঁটতে পারতাম না, গাড়ি ব্রেক করতে পারত না, পেরেক বা গিঁট টিকে থাকত না। তাই দৈনন্দিন জীবনের নিরাপত্তার জন্য ঘর্ষণ অপরিহার্য হওয়ায় একে "প্রয়োজনীয় উপদ্রব" বলা হয়।',
    },
  ];

  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const isOpen = openIndex === idx;
        return (
          <div key={item.q} className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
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
 * Tab 4: Virtual Practical — Critical Sliding Angle & μ vs tanθ Verification Graph.
 */
function PracticalTab() {
  const [muSet, setMuSet] = useState(0.4);
  const [theta, setTheta] = useState(15);
  const [readings, setReadings] = useState([
    { id: 1, muSet: 0.2, thetaCritical: 11.5, tanTheta: Math.tan(degToRad(11.5)) },
    { id: 2, muSet: 0.5, thetaCritical: 26.5, tanTheta: Math.tan(degToRad(26.5)) },
  ]);

  const incl = computeInclinedPlane(5, theta, muSet);
  const currentTan = Math.tan(degToRad(theta));

  const handleRecord = () => {
    setReadings((prev) => [
      ...prev,
      {
        id: Date.now(),
        muSet,
        thetaCritical: theta,
        tanTheta: currentTan,
      },
    ]);
  };

  // SVG chart: μ_set vs tan(θ_critical)
  const w = 560;
  const h = 240;
  const padL = 50;
  const padR = 20;
  const padT = 20;
  const padB = 34;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;
  const maxAxis = 0.9;

  const toX = (val) => padL + (val / maxAxis) * innerW;
  const toY = (val) => padT + innerH - (val / maxAxis) * innerH;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60 sm:p-5">
        <PracticalStepHeader
          step={1}
          title="পরীক্ষার মান ঠিক করুন"
          hint="ঘর্ষণ গুণাঙ্ক (μ_set) ও আনত কোণ (θ) বদলে পিছলে পড়ার সীমা বের করুন।"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold">
            {incl.isSliding ? (
              <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                পিছলে পড়া শুরু হয়েছে! (θ ≥ {formatNum(incl.criticalAngleDeg, 1)}°)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                ব্লকটি স্থির আছে — কোণ আরও বাড়ান
              </span>
            )}
          </div>
          <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-400">
            tan({theta}°) = {formatNum(currentTan, 3)}
          </span>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <div className="flex justify-between text-sm">
              <label htmlFor="prac-mu" className="font-medium">সেটকৃত ঘর্ষণ গুণাঙ্ক μ_set</label>
              <span className="font-mono font-semibold tabular-nums">{muSet.toFixed(2)}</span>
            </div>
            <input
              id="prac-mu"
              type="range"
              min={0.1}
              max={0.8}
              step={0.05}
              value={muSet}
              onChange={(e) => setMuSet(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-violet-600 dark:bg-slate-700 dark:accent-violet-400"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-sm">
              <label htmlFor="prac-theta" className="font-medium">আনত কোণ θ</label>
              <span className="font-mono font-semibold tabular-nums">{theta}°</span>
            </div>
            <input
              id="prac-theta"
              type="range"
              min={0}
              max={42}
              step={0.5}
              value={theta}
              onChange={(e) => setTheta(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-amber-600 dark:bg-slate-700 dark:accent-amber-400"
            />
          </div>
        </div>

        <div className="mt-5 border-t border-slate-200/80 pt-4 dark:border-slate-800">
          <PracticalStepHeader
            step={2}
            title="রিডিং সংগ্রহ করুন"
            hint="বর্তমান μ ও θ এর মান পর্যবেক্ষণ ছকে যোগ করুন।"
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
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                টেবিল পরিষ্কার
              </button>
            )}
          </div>
        </div>
      </div>

      {/* μ vs tanθ graph */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <PracticalStepHeader
          step={3}
          title="পর্যবেক্ষণ সারণি ও গ্রাফ"
          hint="tan θ বনাম μ সরলরেখা যাচাই করুন।"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
            μ বনাম tan θ যাচাই লেখচিত্র
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            ড্যাশ রেখা: আদর্শ সরলরেখা (tan θ = μ)
          </span>
        </div>

        <div className="mt-3 overflow-x-auto">
          <svg viewBox={`0 0 ${w} ${h}`} className="h-60 w-full min-w-[320px]" role="img" aria-label="ঘর্ষণ গুণাঙ্ক বনাম tan theta লেখচিত্র">
            {[0, 0.2, 0.4, 0.6, 0.8].map((val) => {
              const x = toX(val);
              const y = toY(val);
              return (
                <g key={val}>
                  <line x1={padL} x2={w - padR} y1={y} y2={y} className="stroke-slate-200 dark:stroke-slate-800" strokeDasharray={val === 0 ? undefined : '4 4'} />
                  <text x={padL - 8} y={y + 4} textAnchor="end" className="fill-slate-500 font-mono text-[10px] dark:fill-slate-400">
                    {val.toFixed(1)}
                  </text>
                  <text x={x} y={h - 12} textAnchor="middle" className="fill-slate-500 font-mono text-[10px] dark:fill-slate-400">
                    {val.toFixed(1)}
                  </text>
                </g>
              );
            })}
            <line
              x1={toX(0)}
              y1={toY(0)}
              x2={toX(0.88)}
              y2={toY(0.88)}
              stroke="#0284c7"
              strokeWidth="2"
              strokeDasharray="6 5"
              opacity="0.7"
            />
            {readings.map((pt) => (
              <circle
                key={pt.id}
                cx={toX(pt.muSet)}
                cy={toY(Math.min(maxAxis, pt.tanTheta))}
                r="5.5"
                className="fill-violet-600 stroke-white dark:fill-violet-400 dark:stroke-slate-900"
                strokeWidth="2"
              />
            ))}
          </svg>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 px-5 py-3 dark:border-slate-800">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
            পর্যবেক্ষণ ছক (μ_set, θ_critical, tan θ)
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
                  <th className="px-4 py-3 font-mono">μ_set</th>
                  <th className="px-4 py-3 font-mono">θ_critical</th>
                  <th className="px-4 py-3 font-mono">tan θ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {readings.map((row, idx) => (
                  <tr key={row.id}>
                    <td className="px-4 py-2.5 font-mono tabular-nums">#{toBengaliNumber(idx + 1)}</td>
                    <td className="px-4 py-2.5 font-mono tabular-nums">{row.muSet.toFixed(2)}</td>
                    <td className="px-4 py-2.5 font-mono tabular-nums">{formatNum(row.thetaCritical, 1)}°</td>
                    <td className="px-4 py-2.5 font-mono font-semibold tabular-nums text-violet-700 dark:text-violet-300">
                      {formatNum(row.tanTheta, 3)}
                    </td>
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
 * Tab 5: Real-world applications.
 */
function ApplicationTab() {
  const [selected, setSelected] = useState(0);
  const examples = [
    {
      icon: TrainFront,
      title: 'রেললাইনের বাঁকে ব্যাংকিং (ক্যান্ট)',
      summary:
        'ভারী রেলগাড়ি বাঁকা পথে ঘোরার সময় চাকার ফ্ল্যাঞ্জের ওপর প্রচণ্ড পার্শ্বচাপ পড়ে। তাই রেললাইনের বাঁকের বাইরের পাতটি ভেতরের পাতের চেয়ে কিছুটা উঁচু রাখা হয় (সুপার এলিভেশন বা ক্যান্ট), যাতে নিরাপদ কেন্দ্রমুখী বল পাওয়া যায়।',
      example: 'রেলপথের প্রস্থ ১.৬৭৬ m (ব্রডগেজ) হলে বাঁকে কয়েক সেন্টিমিটার উঁচু করে দেওয়া হয়।',
    },
    {
      icon: Car,
      title: 'গাড়ির টায়ারের খাঁজ ও ব্রেকিং দূরত্ব',
      summary:
        'গাড়ির টায়ারের খাঁজগুলো ভেজা রাস্তায় পানি সরিয়ে দিয়ে ঘর্ষণ গুণাঙ্ক μ বজায় রাখে। ব্রেক চাপলে গাড়ির থামার দূরত্ব s = v² / (2μg)—অর্থাৎ টায়ার মসৃণ হয়ে গেলে μ কমে গিয়ে ব্রেকিং দূরত্ব বিপজ্জনকভাবে বেড়ে যায়।',
      example: 'বৃষ্টিতে μ যদি ০.৮ থেকে ০.৪ হয়ে যায়, তবে গাড়ি থামতে ঠিক দ্বিগুণ দূরত্ব লাগবে।',
    },
    {
      icon: Bike,
      title: 'সাইক্লিস্টের বাঁকে ঝুঁকে পড়া',
      summary:
        'সাইকেল বা মোটরসাইকেল আরোহীরা দ্রুত মোড় নেওয়ার সময় উল্লম্বের সাথে θ = tan⁻¹(v²/rg) কোণে ভেতরের দিকে ঝুঁকে পড়েন। এতে রাস্তার লম্ব প্রতিক্রিয়ার উপাংশ কেন্দ্রমুখী বল জোগায় এবং আরোহী পড়ে যাওয়া থেকে রক্ষা পান।',
      example: 'মোটোজিপি রেসাররা তীব্র বাঁকে প্রায় ৬০° পর্যন্ত ঝুঁকে নিরাপদে মোড় নেন।',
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
                  : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900'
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
        <h4 className="font-display text-xl font-bold text-slate-900 dark:text-slate-50">
          {active.title}
        </h4>
        <p className="mt-2 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
          {active.summary}
        </p>
        <p className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-800 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-200">
          উদাহরণ: {active.example}
        </p>
      </div>
    </div>
  );
}

export function NewtonianLab({ activeTab }) {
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
