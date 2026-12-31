import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Crosshair,
  Flame,
  Footprints,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Target,
  Trash2,
  Trophy,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { toBengaliNumber } from '../data/subjects';

const PLANETS = [
  { id: 'earth', name: 'পৃথিবী', g: 9.8, label: 'পৃথিবী (g = 9.8 m/s²)' },
  { id: 'moon', name: 'চাঁদ', g: 1.62, label: 'চাঁদ (g = 1.62 m/s²)' },
  { id: 'mars', name: 'মঙ্গল', g: 3.71, label: 'মঙ্গল (g = 3.71 m/s²)' },
];

const HIT_TOLERANCE_M = 6;

function degToRad(deg) {
  return (deg * Math.PI) / 180;
}

function formatNum(value, decimals = 2) {
  if (!Number.isFinite(value)) return '0';
  return Number(value.toFixed(decimals)).toString();
}

function computeProjectile(v0, thetaDeg, g) {
  const rad = degToRad(thetaDeg);
  const v0x = v0 * Math.cos(rad);
  const v0y = v0 * Math.sin(rad);
  const flightTime = (2 * v0y) / g;
  const maxHeight = (v0y * v0y) / (2 * g);
  const range = (v0 * v0 * Math.sin(2 * rad)) / g;
  const peakX = range / 2;
  const peakTime = v0y / g;
  return { v0x, v0y, flightTime, maxHeight, range, peakX, peakTime };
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

function getPlanetPalette(planetId, isDark) {
  if (planetId === 'moon') {
    return isDark
      ? {
          skyTop: '#090d16',
          skyBottom: '#1e293b',
          ground: '#334155',
          groundLine: '#64748b',
          grid: 'rgba(203, 213, 225, 0.12)',
          text: '#e2e8f0',
          muted: '#94a3b8',
          trail: '#cbd5e1',
          ball: '#f8fafc',
        }
      : {
          skyTop: '#cbd5e1',
          skyBottom: '#e2e8f0',
          ground: '#94a3b8',
          groundLine: '#475569',
          grid: 'rgba(51, 65, 85, 0.12)',
          text: '#0f172a',
          muted: '#334155',
          trail: '#334155',
          ball: '#1e293b',
        };
  }
  if (planetId === 'mars') {
    return isDark
      ? {
          skyTop: '#2a1612',
          skyBottom: '#5a2b1d',
          ground: '#7c2d12',
          groundLine: '#ea580c',
          grid: 'rgba(254, 215, 170, 0.12)',
          text: '#ffedd5',
          muted: '#fdba74',
          trail: '#fdba74',
          ball: '#fb923c',
        }
      : {
          skyTop: '#fed7aa',
          skyBottom: '#ffedd5',
          ground: '#c2410c',
          groundLine: '#7c2d12',
          grid: 'rgba(124, 45, 18, 0.1)',
          text: '#431407',
          muted: '#7c2d12',
          trail: '#9a3412',
          ball: '#ea580c',
        };
  }
  // Earth
  return isDark
    ? {
        skyTop: '#0b192c',
        skyBottom: '#163554',
        ground: '#14532d',
        groundLine: '#22c55e',
        grid: 'rgba(148, 163, 184, 0.14)',
        text: '#e2e8f0',
        muted: '#94a3b8',
        trail: '#38bdf8',
        ball: '#f59e0b',
      }
    : {
        skyTop: '#bae6fd',
        skyBottom: '#f0f9ff',
        ground: '#86efac',
        groundLine: '#15803d',
        grid: 'rgba(15, 23, 42, 0.08)',
        text: '#0f172a',
        muted: '#334155',
        trail: '#0284c7',
        ball: '#ea580c',
      };
}

function niceStep(maxVal, targetTicks = 5) {
  if (maxVal <= 0) return 10;
  const raw = maxVal / targetTicks;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  if (norm <= 1) return mag;
  if (norm <= 2) return 2 * mag;
  if (norm <= 5) return 5 * mag;
  return 10 * mag;
}

function drawVectorArrow(ctx, x1, y1, x2, y2, color, lineWidth = 2.4, label = '', ox = 0, oy = -8) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 3) return;
  const angle = Math.atan2(dy, dx);
  const head = 9;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2 - Math.cos(angle) * 5, y2 - Math.sin(angle) * 5);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(angle - Math.PI / 6.5), y2 - head * Math.sin(angle - Math.PI / 6.5));
  ctx.lineTo(x2 - head * Math.cos(angle + Math.PI / 6.5), y2 - head * Math.sin(angle + Math.PI / 6.5));
  ctx.closePath();
  ctx.fill();

  if (label) {
    ctx.font = '700 11.5px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x2 + ox, y2 + oy);
  }
  ctx.restore();
}

function ProjectileCanvas({
  v0,
  thetaDeg,
  planet,
  isPlaying,
  hasFired,
  resetSignal,
  targetX = null,
  showConfetti = false,
  onTickState,
  onLand,
  isDark,
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const [size, setSize] = useState({ width: 640, height: 370 });

  const animRef = useRef({
    t: 0,
    trail: [],
    rafId: 0,
    lastTs: 0,
    landed: false,
    confetti: [],
  });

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
    animRef.current.t = 0;
    animRef.current.trail = [];
    animRef.current.landed = false;
    animRef.current.confetti = [];
  }, [resetSignal, v0, thetaDeg, planet.id]);

  // Spawn celebratory confetti particles when target is hit
  useEffect(() => {
    if (!showConfetti || targetX === null) return;
    const colors = ['#f59e0b', '#10b981', '#0ea5e9', '#f43f5e', '#eab308'];
    animRef.current.confetti = Array.from({ length: 42 }, (_, i) => ({
      x: targetX,
      y: 2,
      vx: (Math.random() - 0.5) * 44,
      vy: 12 + Math.random() * 28,
      color: colors[i % colors.length],
      size: 4 + Math.random() * 4,
      life: 1,
    }));
  }, [showConfetti, targetX]);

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

    const phys = computeProjectile(v0, thetaDeg, planet.g);
    const palette = getPlanetPalette(planet.id, isDark);

    const drawFrame = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const w = size.width;
      const h = size.height;

      const padL = 48;
      const padR = 26;
      const padT = 30;
      const groundH = 44;
      const plotW = w - padL - padR;
      const plotH = h - padT - groundH;
      const groundY = h - groundH;

      // Keep scale responsive to trajectory and optional target
      const minXSpan = targetX !== null ? Math.max(240, targetX + 35) : 120;
      const maxXWorld = Math.max(minXSpan, phys.range * 1.15);
      const maxYWorld = Math.max(55, phys.maxHeight * 1.32);

      const scaleX = plotW / maxXWorld;
      const scaleY = plotH / maxYWorld;
      const toScreenX = (x) => padL + x * scaleX;
      const toScreenY = (y) => groundY - y * scaleY;

      // Sky gradient
      const skyGrad = ctx.createLinearGradient(0, 0, 0, groundY);
      skyGrad.addColorStop(0, palette.skyTop);
      skyGrad.addColorStop(1, palette.skyBottom);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, groundY);

      // Ground
      ctx.fillStyle = palette.ground;
      ctx.fillRect(0, groundY, w, groundH);
      ctx.strokeStyle = palette.groundLine;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      ctx.lineTo(w, groundY);
      ctx.stroke();

      // Grid & height/distance markers
      const xStep = niceStep(maxXWorld, w < 440 ? 4 : 6);
      const yStep = niceStep(maxYWorld, 4);

      ctx.strokeStyle = palette.grid;
      ctx.fillStyle = palette.muted;
      ctx.lineWidth = 1;
      ctx.font = '500 10.5px "IBM Plex Mono", monospace';

      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (let xm = 0; xm <= maxXWorld; xm += xStep) {
        const sx = toScreenX(xm);
        ctx.beginPath();
        ctx.moveTo(sx, padT);
        ctx.lineTo(sx, groundY);
        ctx.stroke();
        ctx.fillText(`${Math.round(xm)}m`, sx, groundY + 8);
      }

      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (let ym = yStep; ym <= maxYWorld; ym += yStep) {
        const sy = toScreenY(ym);
        ctx.beginPath();
        ctx.moveTo(padL, sy);
        ctx.lineTo(w - padR, sy);
        ctx.stroke();
        ctx.fillText(`${Math.round(ym)}m`, padL - 6, sy);
      }

      // Reference full parabolic preview curve (subtle dashed)
      ctx.save();
      ctx.strokeStyle = palette.trail;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      for (let i = 0; i <= 60; i++) {
        const tt = (i / 60) * phys.flightTime;
        const px = phys.v0x * tt;
        const py = Math.max(0, phys.v0y * tt - 0.5 * planet.g * tt * tt);
        if (i === 0) ctx.moveTo(toScreenX(px), toScreenY(py));
        else ctx.lineTo(toScreenX(px), toScreenY(py));
      }
      ctx.stroke();
      ctx.restore();

      // Target bullseye / flag (Practical tab)
      if (targetX !== null) {
        const tx = toScreenX(targetX);
        // Ground tolerance zone
        ctx.fillStyle = 'rgba(225, 29, 72, 0.18)';
        ctx.fillRect(
          toScreenX(targetX - HIT_TOLERANCE_M),
          groundY - 6,
          HIT_TOLERANCE_M * 2 * scaleX,
          12
        );
        // Flag pole
        ctx.strokeStyle = '#be123c';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(tx, groundY);
        ctx.lineTo(tx, groundY - 40);
        ctx.stroke();
        // Flag
        ctx.fillStyle = '#e11d48';
        ctx.beginPath();
        ctx.moveTo(tx, groundY - 40);
        ctx.lineTo(tx + 22, groundY - 32);
        ctx.lineTo(tx, groundY - 24);
        ctx.closePath();
        ctx.fill();
        // Bullseye disk
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#e11d48';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(tx, groundY, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e11d48';
        ctx.beginPath();
        ctx.arc(tx, groundY, 2.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = palette.text;
        ctx.font = '600 11px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`টার্গেট ${Math.round(targetX)}m`, tx, groundY - 48);
      }

      // Peak marker
      if (phys.maxHeight > 0.5) {
        const px = toScreenX(phys.peakX);
        const py = toScreenY(phys.maxHeight);
        ctx.save();
        ctx.strokeStyle = '#059669';
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px, groundY);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = '#059669';
        ctx.beginPath();
        ctx.arc(px, py, 4.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = isDark ? '#6ee7b7' : '#065f46';
        ctx.font = '600 11px "Hind Siliguri", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`সর্বোচ্চ H = ${formatNum(phys.maxHeight, 1)}m`, px, Math.max(14, py - 12));
      }

      // Angled cannon / launcher at origin
      const launchX = toScreenX(0);
      const launchY = groundY;
      ctx.save();
      ctx.translate(launchX, launchY);
      ctx.rotate(-degToRad(thetaDeg));
      ctx.fillStyle = isDark ? '#e2e8f0' : '#1e293b';
      ctx.fillRect(0, -6, 28, 12);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(22, -7, 6, 14);
      ctx.restore();

      // Cannon base wheel
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(launchX, launchY, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.arc(launchX, launchY, 3.5, 0, Math.PI * 2);
      ctx.fill();

      // Dotted traveled trajectory trail
      if (animRef.current.trail.length > 0) {
        ctx.save();
        ctx.fillStyle = palette.trail;
        animRef.current.trail.forEach((pt, idx) => {
          if (idx % 2 === 0) {
            ctx.beginPath();
            ctx.arc(toScreenX(pt.x), toScreenY(pt.y), 2.5, 0, Math.PI * 2);
            ctx.fill();
          }
        });
        ctx.restore();
      }

      // Ball current world coordinates & velocity
      const curT = animRef.current.t;
      const ballXWorld = phys.v0x * curT;
      const ballYWorld = Math.max(0, phys.v0y * curT - 0.5 * planet.g * curT * curT);
      const curVx = phys.v0x;
      const curVy = phys.v0y - planet.g * curT;
      const bx = toScreenX(ballXWorld);
      const by = toScreenY(ballYWorld);

      // Moving velocity vectors attached to the ball
      if (hasFired || curT > 0) {
        const vecScale = 1.4;
        drawVectorArrow(ctx, bx, by, bx + curVx * vecScale, by, '#0284c7', 2.2, 'vₓ', 10, 12);
        if (Math.abs(curVy) > 0.6) {
          drawVectorArrow(
            ctx,
            bx,
            by,
            bx,
            by - curVy * vecScale,
            '#059669',
            2.2,
            'vᵧ',
            -16,
            curVy > 0 ? -4 : 4
          );
        }
        drawVectorArrow(
          ctx,
          bx,
          by,
          bx + curVx * vecScale,
          by - curVy * vecScale,
          '#e11d48',
          2.6,
          'v',
          8,
          -10
        );
      }

      // Draw ball
      ctx.fillStyle = palette.ball;
      ctx.strokeStyle = isDark ? '#ffffff' : '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(bx, by, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Confetti particles on target hit
      if (animRef.current.confetti.length > 0) {
        animRef.current.confetti.forEach((p) => {
          ctx.save();
          ctx.globalAlpha = Math.max(0, p.life);
          ctx.fillStyle = p.color;
          ctx.fillRect(toScreenX(p.x), toScreenY(p.y), p.size, p.size * 0.7);
          ctx.restore();
        });
      }

      // Planet label top-right
      ctx.fillStyle = palette.text;
      ctx.font = '600 12px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillText(`${planet.name} · g = ${planet.g} m/s²`, w - 14, 10);
    };

    const tick = (ts) => {
      if (!animRef.current.lastTs) animRef.current.lastTs = ts;
      const dt = Math.min((ts - animRef.current.lastTs) / 1000, 0.05);
      animRef.current.lastTs = ts;

      if (isPlaying && !animRef.current.landed) {
        // Gentle time scale so long Moon flights don't take forever
        const speedFactor = planet.id === 'moon' ? 2.4 : planet.id === 'mars' ? 1.6 : 1.15;
        animRef.current.t = Math.min(phys.flightTime, animRef.current.t + dt * speedFactor);
        const bx = phys.v0x * animRef.current.t;
        const by = Math.max(
          0,
          phys.v0y * animRef.current.t - 0.5 * planet.g * animRef.current.t * animRef.current.t
        );
        animRef.current.trail.push({ x: bx, y: by });

        const curVy = phys.v0y - planet.g * animRef.current.t;
        onTickState?.({ t: animRef.current.t, vx: phys.v0x, vy: curVy, x: bx, y: by });

        if (animRef.current.t >= phys.flightTime) {
          animRef.current.landed = true;
          onLand?.(phys.range);
        }
      }

      // Animate confetti
      if (animRef.current.confetti.length > 0) {
        animRef.current.confetti = animRef.current.confetti
          .map((p) => ({
            ...p,
            x: p.x + p.vx * dt,
            y: p.y + p.vy * dt,
            vy: p.vy - 36 * dt,
            life: p.life - dt * 0.45,
          }))
          .filter((p) => p.life > 0 && p.y > -5);
      }

      drawFrame();
      animRef.current.rafId = window.requestAnimationFrame(tick);
    };

    animRef.current.lastTs = 0;
    animRef.current.rafId = window.requestAnimationFrame(tick);

    return () => window.cancelAnimationFrame(animRef.current.rafId);
  }, [v0, thetaDeg, planet, isPlaying, hasFired, targetX, isDark, size, onTickState, onLand]);

  return (
    <div ref={containerRef} className="w-full overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800">
      <canvas ref={canvasRef} className="block w-full" aria-label="প্রাসের গতি সিমুলেশন ক্যানভাস" />
    </div>
  );
}

/**
 * Tab 1: Interactive Projectile Motion Simulator
 */
function SimulationTab({ isDark }) {
  const [v0, setV0] = useState(30);
  const [theta, setTheta] = useState(45);
  const [planetId, setPlanetId] = useState('earth');
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasFired, setHasFired] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const [liveState, setLiveState] = useState({ t: 0, vx: 21.2, vy: 21.2 });

  const planet = PLANETS.find((p) => p.id === planetId) ?? PLANETS[0];
  const phys = useMemo(() => computeProjectile(v0, theta, planet.g), [v0, theta, planet.g]);

  const handleReset = () => {
    setIsPlaying(false);
    setHasFired(false);
    setResetSignal((n) => n + 1);
    setLiveState({ t: 0, vx: phys.v0x, vy: phys.v0y });
  };

  const handleFire = () => {
    if (!hasFired || liveState.t >= phys.flightTime - 0.01) {
      setResetSignal((n) => n + 1);
      setHasFired(true);
      setIsPlaying(true);
    } else {
      setIsPlaying((prev) => !prev);
    }
  };

  return (
    <div className="space-y-4">
      <GuidedBanner text="আদিবেগ (v₀), নিক্ষেপণ কোণ (θ) ও গ্রহ নির্বাচন করে “নিক্ষেপ করুন” চাপুন — ৪৫° কোণে পাল্লা (R) সর্বোচ্চ হয়।" />
      <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-7">
        <ProjectileCanvas
          v0={v0}
          thetaDeg={theta}
          planet={planet}
          isPlaying={isPlaying}
          hasFired={hasFired}
          resetSignal={resetSignal}
          onTickState={(s) => setLiveState(s)}
          onLand={() => setIsPlaying(false)}
          isDark={isDark}
        />

        {/* Digital Readouts: H, T, R */}
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-3.5 text-center dark:border-emerald-900/60 dark:bg-emerald-950/30">
            <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
              সর্বোচ্চ উচ্চতা (H)
            </p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-slate-50">
              {formatNum(phys.maxHeight, 2)} m
            </p>
          </div>
          <div className="rounded-2xl border border-sky-200/80 bg-sky-50/70 p-3.5 text-center dark:border-sky-900/60 dark:bg-sky-950/30">
            <p className="text-[11px] font-medium text-sky-700 dark:text-sky-300">
              বিচরণকাল (T)
            </p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-slate-50">
              {formatNum(phys.flightTime, 2)} s
            </p>
          </div>
          <div className="rounded-2xl border border-rose-200/80 bg-rose-50/70 p-3.5 text-center dark:border-rose-900/60 dark:bg-rose-950/30">
            <p className="text-[11px] font-medium text-rose-700 dark:text-rose-300">
              পাল্লা (R)
            </p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-slate-50">
              {formatNum(phys.range, 2)} m
            </p>
          </div>
        </div>

        {/* Live vector components legend */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 font-mono text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
          <span>
            <strong className="text-sky-600 dark:text-sky-400">vₓ</strong> = {formatNum(phys.v0x, 1)} m/s
          </span>
          <span>
            <strong className="text-emerald-600 dark:text-emerald-400">vᵧ</strong> = {formatNum(hasFired ? liveState.vy : phys.v0y, 1)} m/s
          </span>
          <span>
            <strong className="text-rose-600 dark:text-rose-400">|v|</strong> ={' '}
            {formatNum(Math.hypot(phys.v0x, hasFired ? liveState.vy : phys.v0y), 1)} m/s
          </span>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
            <button
              type="button"
              onClick={handleFire}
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
                  <span>নিক্ষেপ করুন</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>রিসেট</span>
            </button>
          </div>

          {/* Gravity selector */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              গ্রহ ও অভিকর্ষজ ত্বরণ (g)
            </p>
            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              {PLANETS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setPlanetId(item.id);
                    setIsPlaying(false);
                    setHasFired(false);
                    setResetSignal((n) => n + 1);
                  }}
                  className={`min-h-[40px] rounded-lg px-2 py-1 text-xs font-semibold transition-colors ${
                    planetId === item.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {item.name}
                  <span className="block font-mono text-[10px] font-normal opacity-80">
                    {item.g} m/s²
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* v0 slider */}
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <label htmlFor="proj-v0" className="font-medium text-slate-800 dark:text-slate-200">
                আদিবেগ <span className="font-mono font-bold text-sky-600 dark:text-sky-400">v₀</span>
              </label>
              <span className="font-mono font-semibold tabular-nums">{v0} m/s</span>
            </div>
            <input
              id="proj-v0"
              type="range"
              min={10}
              max={50}
              step={1}
              value={v0}
              onChange={(e) => {
                setV0(Number(e.target.value));
                setIsPlaying(false);
                setHasFired(false);
              }}
              className="h-2.5 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-sky-600 dark:bg-slate-700 dark:accent-sky-400"
            />
          </div>

          {/* θ slider */}
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <label htmlFor="proj-theta" className="font-medium text-slate-800 dark:text-slate-200">
                নিক্ষেপণ কোণ <span className="font-mono font-bold text-rose-600 dark:text-rose-400">θ</span>
              </label>
              <span className="font-mono font-semibold tabular-nums">{theta}°</span>
            </div>
            <input
              id="proj-theta"
              type="range"
              min={15}
              max={85}
              step={1}
              value={theta}
              onChange={(e) => {
                setTheta(Number(e.target.value));
                setIsPlaying(false);
                setHasFired(false);
              }}
              className="h-2.5 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-rose-600 dark:bg-slate-700 dark:accent-rose-400"
            />
            <div className="flex gap-1.5 pt-1">
              {[30, 45, 60, 75].map((ang) => (
                <button
                  key={ang}
                  type="button"
                  onClick={() => {
                    setTheta(ang);
                    setIsPlaying(false);
                    setHasFired(false);
                  }}
                  className={`min-h-[34px] flex-1 rounded-lg font-mono text-xs font-semibold ${
                    theta === ang
                      ? 'bg-slate-900 text-white dark:bg-sky-600'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {ang}°
                </button>
              ))}
            </div>
          </div>
        </div>

        <p className="mt-5 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
          টিপস: ৩০° ও ৬০° কোণে একই বেগে নিক্ষেপ করে দেখুন—দুটি ক্ষেত্রেই পাল্লা (R) সমান হয়!
        </p>
      </div>
      </div>
    </div>
  );
}

/**
 * Tab 2: 5-step derivation.
 */
function DerivationTab() {
  const steps = [
    {
      title: 'আদিবেগের আনুভূমিক ও উল্লম্ব উপাংশ',
      desc: 'ভূপৃষ্ঠের সাথে θ কোণে v₀ বেগে কোনো বস্তু নিক্ষেপ করলে তার আনুভূমিক উপাংশ v₀ₓ সর্বদা স্থির থাকে এবং উল্লম্ব উপাংশ v₀ᵧ অভিকর্ষের প্রভাবে পরিবর্তিত হয়।',
      formula: 'v<sub>0x</sub> = v<sub>0</sub> cos θ  ;  v<sub>0y</sub> = v<sub>0</sub> sin θ',
    },
    {
      title: 'যেকোনো সময় t-তে বস্তুর অবস্থান (x, y)',
      desc: 'বায়ুর বাধা উপেক্ষা করলে আনুভূমিক দিকে ত্বরণ শূন্য এবং উল্লম্ব দিকে ত্বরণ −g।',
      formula: 'x = (v<sub>0</sub> cos θ) t  ;  y = (v<sub>0</sub> sin θ) t − ½gt<sup>2</sup>',
    },
    {
      title: 'প্রাসের অধিবৃত্তাকার গতিপথের সমীকরণ',
      desc: 'প্রথম সমীকরণ থেকে t = x / (v₀ cos θ) দ্বিতীয় সমীকরণে বসালে প্রাসের গতিপথের সমীকরণ পাওয়া যায় (যা y = ax − bx² আকৃতির অধিবৃত্ত)।',
      formula: 'y = x tan θ − (gx<sup>2</sup>) / (2v<sub>0</sub><sup>2</sup> cos<sup>2</sup>θ)',
    },
    {
      title: 'সর্বোচ্চ উচ্চতা (H) ও বিচরণকাল (T)',
      desc: 'সর্বোচ্চ উচ্চতায় উল্লম্ব বেগ vᵧ = 0 হয়। ওঠা ও নামার মোট সময়ই বিচরণকাল।',
      formula: 'H = (v<sub>0</sub><sup>2</sup> sin<sup>2</sup>θ) / (2g)  ;  T = (2v<sub>0</sub> sin θ) / g',
    },
    {
      title: 'আনুভূমিক পাল্লা (R) ও সর্বোচ্চ পাল্লার শর্ত',
      desc: 'মোট বিচরণকালে আনুভূমিক দূরত্বই পাল্লা R। sin 2θ = 1 অর্থাৎ θ = ৪৫° হলে পাল্লা সর্বোচ্চ হয়।',
      formula: 'R = (v<sub>0</sub><sup>2</sup> sin 2θ) / g  ;  R<sub>max</sub> = v<sub>0</sub><sup>2</sup> / g',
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
 * Tab 3: 3 Conceptual Accordion Cards.
 */
function WhyHowTab() {
  const [openIndex, setOpenIndex] = useState(0);
  const items = [
    {
      q: '৪৫° কোণে নিক্ষেপ করলে পাল্লা সর্বোচ্চ হয় কেন?',
      a: 'আনুভূমিক পাল্লার সূত্র R = (v₀² sin 2θ) / g। এখানে আদিবেগ v₀ এবং অভিকর্ষজ ত্বরণ g নির্দিষ্ট থাকলে R-এর মান নির্ভর করে কেবল sin 2θ এর ওপর। sin-এর সর্বোচ্চ মান +1, যা ঘটে যখন 2θ = 90° অর্থাৎ θ = 45°। তাই বায়ুর বাধা না থাকলে ৪৫° কোণে বস্তুটি সবচেয়ে দূরে গিয়ে পড়ে।',
    },
    {
      q: 'সর্বোচ্চ উচ্চতায় বেগ শূন্য হয় না কেন (vₓ স্থির থাকে)?',
      a: 'অভিকর্ষজ ত্বরণ কেবল উল্লম্ব (y-অক্ষ) বরাবর নিচের দিকে কাজ করে, আনুভূমিক (x-অক্ষ) বরাবর কোনো ত্বরণ নেই। তাই সর্বোচ্চ উচ্চতায় পৌঁছানোর পর কেবল উল্লম্ব বেগ vᵧ শূন্য হয়, কিন্তু আনুভূমিক বেগ vₓ = v₀ cos θ তখনো অপরিবর্তিত থাকে। ফলে সর্বোচ্চ বিন্দুতে মোট বেগ শূন্য নয় বরং v = v₀ cos θ।',
    },
    {
      q: 'প্রাসের গতিপথ অধিবৃত্তাকার হয় কেন?',
      a: 'সময় t অপসারণ করলে অবস্থান সমীকরণটি দাঁড়ায় y = x tan θ − [g / (2v₀² cos² θ)] x², যা গণিতের আদর্শ অধিবৃত্ত (Parabola) সমীকরণ y = ax − bx²-এর হুবহু অনুরূপ। আনুভূমিক সমবেগ ও উল্লম্ব সমত্বরণের সম্মিলিত প্রভাবের কারণেই গতিপথটি সবসময় অধিবৃত্তাকার হয়।',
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
 * Tab 4: Target-Hitting Practical Lab with Random Bullseye, Reading Table & θ vs R Graph.
 */
function randomTarget() {
  return Math.round(40 + Math.random() * 145);
}

function PracticalTargetTab({ isDark }) {
  const earth = PLANETS[0];
  const [targetX, setTargetX] = useState(110);
  const [v0, setV0] = useState(35);
  const [theta, setTheta] = useState(40);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasFired, setHasFired] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const [feedback, setFeedback] = useState(null); // { hit, diff }
  const [readings, setReadings] = useState([]);

  const phys = useMemo(() => computeProjectile(v0, theta, earth.g), [v0, theta, earth.g]);

  const handleNewTarget = () => {
    setTargetX(randomTarget());
    setIsPlaying(false);
    setHasFired(false);
    setFeedback(null);
    setResetSignal((n) => n + 1);
  };

  const handleFire = () => {
    setFeedback(null);
    setResetSignal((n) => n + 1);
    setHasFired(true);
    setIsPlaying(true);
  };

  const handleLand = (landedRange) => {
    setIsPlaying(false);
    const diff = landedRange - targetX;
    setFeedback({
      hit: Math.abs(diff) <= HIT_TOLERANCE_M,
      diff,
      range: landedRange,
    });
  };

  const handleRecord = () => {
    setReadings((prev) => [
      ...prev,
      {
        id: Date.now(),
        theta,
        v0,
        range: phys.range,
        hit: Math.abs(phys.range - targetX) <= HIT_TOLERANCE_M,
      },
    ]);
  };

  // θ vs R SVG graph for current v0
  const w = 560;
  const h = 230;
  const padL = 48;
  const padR = 20;
  const padT = 20;
  const padB = 34;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;
  const maxR = Math.max((50 * 50) / earth.g, ...readings.map((r) => r.range), 120);

  const toX = (deg) => padL + ((deg - 15) / 70) * innerW;
  const toY = (r) => padT + innerH - (r / maxR) * innerH;

  const theoryPath = [];
  for (let a = 15; a <= 85; a += 2) {
    const r = (v0 * v0 * Math.sin(2 * degToRad(a))) / earth.g;
    theoryPath.push(`${a === 15 ? 'M' : 'L'} ${toX(a).toFixed(1)} ${toY(r).toFixed(1)}`);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/60">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
          <Target className="h-5 w-5 text-rose-600 dark:text-rose-400" aria-hidden="true" />
          <span>টার্গেট দূরত্ব: {targetX} m (±{HIT_TOLERANCE_M} m)</span>
        </div>
        <button
          type="button"
          onClick={handleNewTarget}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>নতুন টার্গেট</span>
        </button>
      </div>

      <ProjectileCanvas
        v0={v0}
        thetaDeg={theta}
        planet={earth}
        isPlaying={isPlaying}
        hasFired={hasFired}
        resetSignal={resetSignal}
        targetX={targetX}
        showConfetti={Boolean(feedback?.hit)}
        onLand={handleLand}
        isDark={isDark}
      />

      {feedback && (
        <div
          className={`flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-semibold ${
            feedback.hit
              ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
              : 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200'
          }`}
        >
          <Trophy className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>
            {feedback.hit
              ? `সফল হিট! মাত্র ${formatNum(Math.abs(feedback.diff), 1)} m ব্যবধানে টার্গেটে লেগেছে।`
              : feedback.diff > 0
                ? `টার্গেট থেকে ${formatNum(Math.abs(feedback.diff), 1)} m দূরে পড়েছে। কোণ বা বেগ কমিয়ে আবার চেষ্টা করুন।`
                : `টার্গেট থেকে ${formatNum(Math.abs(feedback.diff), 1)} m আগে পড়েছে। বেগ বাড়িয়ে আবার চেষ্টা করুন।`}
          </span>
        </div>
      )}

      {/* Controls & Record */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <PracticalStepHeader
          step={1}
          title="পরীক্ষার মান ঠিক করুন"
          hint="আদিবেগ (v₀) ও নিক্ষেপণ কোণ (θ) ঠিক করে টার্গেট ভেদের চেষ্টা করুন।"
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <div className="flex justify-between text-sm">
              <label htmlFor="tgt-v0" className="font-medium">আদিবেগ v₀</label>
              <span className="font-mono font-semibold tabular-nums">{v0} m/s</span>
            </div>
            <input
              id="tgt-v0"
              type="range"
              min={10}
              max={50}
              step={1}
              value={v0}
              onChange={(e) => {
                setV0(Number(e.target.value));
                setFeedback(null);
                setIsPlaying(false);
              }}
              className="h-2.5 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-sky-600 dark:bg-slate-700 dark:accent-sky-400"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-sm">
              <label htmlFor="tgt-theta" className="font-medium">নিক্ষেপণ কোণ θ</label>
              <span className="font-mono font-semibold tabular-nums">{theta}°</span>
            </div>
            <input
              id="tgt-theta"
              type="range"
              min={15}
              max={85}
              step={1}
              value={theta}
              onChange={(e) => {
                setTheta(Number(e.target.value));
                setFeedback(null);
                setIsPlaying(false);
              }}
              className="h-2.5 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-rose-600 dark:bg-slate-700 dark:accent-rose-400"
            />
          </div>
        </div>

        <div className="mt-5 border-t border-slate-200/80 pt-4 dark:border-slate-800">
          <PracticalStepHeader
            step={2}
            title="রিডিং সংগ্রহ করুন"
            hint="নিক্ষেপ করে ফলাফল দেখুন এবং মানগুলো সারণিতে রেকর্ড করুন।"
          />
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleFire}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-rose-600 px-5 py-2 text-sm font-semibold text-white hover:bg-rose-500"
            >
              <Crosshair className="h-4 w-4" aria-hidden="true" />
              <span>টার্গেটে নিক্ষেপ</span>
            </button>
            <button
              type="button"
              onClick={handleRecord}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-sky-600 px-5 py-2 text-sm font-semibold text-white hover:bg-sky-500"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>রিডিং নিন</span>
            </button>
            {readings.length > 0 && (
              <button
                type="button"
                onClick={() => setReadings([])}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>টেবিল পরিষ্কার</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Live θ vs R Graph */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <PracticalStepHeader
          step={3}
          title="পর্যবেক্ষণ সারণি ও গ্রাফ"
          hint="কোণ (θ) বনাম পাল্লা (R) লেখচিত্র ও পর্যবেক্ষণ ছক।"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
            θ বনাম পাল্লা (R) লেখচিত্র
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            ড্যাশ রেখা: v₀ = {v0} m/s এর তাত্ত্বিক বক্ররেখা
          </span>
        </div>

        <div className="mt-3 overflow-x-auto">
          <svg viewBox={`0 0 ${w} ${h}`} className="h-56 w-full min-w-[320px]" role="img" aria-label="কোণ বনাম পাল্লা লেখচিত্র">
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = padT + innerH * (1 - t);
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
                    {Math.round(maxR * t)}
                  </text>
                </g>
              );
            })}
            {[15, 30, 45, 60, 75, 85].map((deg) => (
              <text key={deg} x={toX(deg)} y={h - 12} textAnchor="middle" className="fill-slate-500 font-mono text-[10px] dark:fill-slate-400">
                {deg}°
              </text>
            ))}
            <path d={theoryPath.join(' ')} fill="none" stroke="#0284c7" strokeWidth="2" strokeDasharray="6 5" opacity="0.7" />
            {readings.map((pt) => (
              <circle
                key={pt.id}
                cx={toX(pt.theta)}
                cy={toY(pt.range)}
                r="5.5"
                className={
                  pt.hit
                    ? 'fill-emerald-500 stroke-white dark:stroke-slate-900'
                    : 'fill-rose-500 stroke-white dark:stroke-slate-900'
                }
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
            পর্যবেক্ষণ ছক (θ, v₀, R)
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
                  <th className="px-4 py-3 font-mono">θ (°)</th>
                  <th className="px-4 py-3 font-mono">v₀ (m/s)</th>
                  <th className="px-4 py-3 font-mono">পাল্লা R (m)</th>
                  <th className="px-4 py-3">ফলাফল</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {readings.map((row, idx) => (
                  <tr key={row.id}>
                    <td className="px-4 py-2.5 font-mono tabular-nums">#{toBengaliNumber(idx + 1)}</td>
                    <td className="px-4 py-2.5 font-mono tabular-nums">{row.theta}°</td>
                    <td className="px-4 py-2.5 font-mono tabular-nums">{row.v0}</td>
                    <td className="px-4 py-2.5 font-mono font-semibold tabular-nums">{formatNum(row.range, 1)}</td>
                    <td className="px-4 py-2.5 text-xs font-semibold">
                      {row.hit ? (
                        <span className="text-emerald-700 dark:text-emerald-400">সফল হিট</span>
                      ) : (
                        <span className="text-slate-500 dark:text-slate-400">মিস</span>
                      )}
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
      icon: Trophy,
      title: 'ক্রিকেট বাউন্ডারি ও ফিল্ডিং থ্রো',
      summary:
        'ব্যাটসম্যান যখন ছক্কা মারার জন্য বল হিট করেন বা ফিল্ডার বাউন্ডারি লাইন থেকে সরাসরি স্টাম্পে থ্রো করেন, বলটি একটি আদিবৃত্তাকার প্রাসের পথ অনুসরণ করে। বাতাসের বাধা না থাকলে ৪৫° কোণে বল সবচেয়ে দূরে যায়, তবে বাস্তবে বায়ুর বাধার কারণে প্রায় ৩৮°–৪২° কোণ সবচেয়ে কার্যকর হয়।',
      example: 'বলটি 30 m/s বেগে 45° কোণে হিট করলে বায়ুর বাধা ছাড়া পাল্লা হয় প্রায় 91.8 m।',
    },
    {
      icon: Flame,
      title: 'ফায়ার সার্ভিসের পানির নল',
      summary:
        'অগ্নিনির্বাপণ কর্মীরা বহুতল ভবনের নির্দিষ্ট তলায় আগুন নেভাতে নলের কোণ এবং পানির চাপ (বেগ v₀) সমন্বয় করেন। প্রাসের গতিপথের সমীকরণ অনুসরণ করেই পানির ধারা সরাসরি নির্দিষ্ট জানালা বা ছাদে পৌঁছায়।',
      example: 'পানির বেগ দ্বিগুণ করলে একই কোণে পানি ৪ গুণ বেশি দূরত্ব ও উচ্চতায় পৌঁছাতে পারে।',
    },
    {
      icon: Footprints,
      title: 'অলিম্পিক লং জাম্প',
      summary:
        'লং জাম্পাররা সর্বোচ্চ দূরত্ব অতিক্রম করতে রানওয়ে থেকে নির্দিষ্ট বেগ ও কোণে লাফ দেন। যদিও আদর্শ সমীকরণে ৪৫° সর্বোচ্চ, কিন্তু দৌড়ানোর বেগ ও শরীরের ভরের কারণে বাস্তবে অ্যাথলেটরা প্রায় ২০°–২৫° কোণে লাফ দেন।',
      example: 'উড়ন্ত অবস্থায় অ্যাথলেটের ভরকেন্দ্র একটি নিখুঁত অধিবৃত্তাকার (parabolic) পথ অনুসরণ করে।',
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

export function ProjectileLab({ activeTab }) {
  const isDark = useIsDarkMode();

  switch (activeTab) {
    case 'simulation':
      return <SimulationTab isDark={isDark} />;
    case 'formula':
      return <DerivationTab />;
    case 'why':
      return <WhyHowTab />;
    case 'practical':
      return <PracticalTargetTab isDark={isDark} />;
    case 'application':
      return <ApplicationTab />;
    default:
      return <SimulationTab isDark={isDark} />;
  }
}
