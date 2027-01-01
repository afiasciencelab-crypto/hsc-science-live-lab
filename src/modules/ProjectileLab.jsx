import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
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
  Sparkles,
  Target,
  Trash2,
  Trophy,
  Wind,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { StickyCanvasShell } from '../components/StickyCanvasShell';
import { useProgress } from '../context/ProgressContext';
import { toBengaliNumber } from '../data/subjects';

const PLANETS = [
  { id: 'earth', name: 'পৃথিবী', g: 9.8 },
  { id: 'moon', name: 'চাঁদ', g: 1.62 },
  { id: 'mars', name: 'মঙ্গল', g: 3.71 },
];

const HIT_TOLERANCE_M = 6;
const DEG = Math.PI / 180;

function fmtBn(value, decimals = 1) {
  if (!Number.isFinite(value)) return '০';
  const clean = Math.abs(value) < 1e-6 ? 0 : value;
  return toBengaliNumber(clean.toFixed(decimals));
}

function fmtLatex(value, decimals = 1) {
  if (!Number.isFinite(value)) return '0';
  const clean = Math.abs(value) < 1e-6 ? 0 : value;
  return clean.toFixed(decimals);
}

/** Exact projectile kinematics supporting elevated launch height y0 >= 0 */
function computeProjectile(v0, thetaDeg, g, y0 = 0) {
  const rad = thetaDeg * DEG;
  const v0x = v0 * Math.cos(rad);
  const v0y = v0 * Math.sin(rad);
  const disc = Math.max(0, v0y * v0y + 2 * g * y0);
  const flightTime = (v0y + Math.sqrt(disc)) / g;
  const peakTime = Math.max(0, v0y / g);
  const maxHeight = y0 + (v0y * v0y) / (2 * g);
  const peakX = v0x * peakTime;
  const range = v0x * flightTime;
  const impactVy = v0y - g * flightTime;
  const impactSpeed = Math.hypot(v0x, impactVy);
  return { v0x, v0y, flightTime, maxHeight, range, peakX, peakTime, impactSpeed };
}

/** Quadratic air drag numerical trajectory: a = -g j - k |v| v */
function computeDragProjectile(v0, thetaDeg, g, y0 = 0, dragK = 0) {
  if (dragK <= 1e-6) {
    const ideal = computeProjectile(v0, thetaDeg, g, y0);
    const pts = [];
    for (let i = 0; i <= 60; i += 1) {
      const t = (i / 60) * ideal.flightTime;
      pts.push({
        t,
        x: ideal.v0x * t,
        y: Math.max(0, y0 + ideal.v0y * t - 0.5 * g * t * t),
        vx: ideal.v0x,
        vy: ideal.v0y - g * t,
      });
    }
    return { ...ideal, pts };
  }

  const rad = thetaDeg * DEG;
  let vx = v0 * Math.cos(rad);
  let vy = v0 * Math.sin(rad);
  let x = 0;
  let y = y0;
  let t = 0;
  let maxHeight = y0;
  let peakX = 0;
  let peakTime = 0;
  const dt = 0.01;
  const pts = [{ t, x, y, vx, vy }];

  for (let step = 0; step < 3000; step += 1) {
    const spd = Math.hypot(vx, vy);
    const ax = -dragK * spd * vx;
    const ay = -g - dragK * spd * vy;
    vx += ax * dt;
    vy += ay * dt;
    const nextX = x + vx * dt;
    const nextY = y + vy * dt;
    t += dt;

    if (nextY > maxHeight) {
      maxHeight = nextY;
      peakX = nextX;
      peakTime = t;
    }

    if (nextY <= 0 && t > 0.02) {
      const frac = y / Math.max(1e-6, y - nextY);
      const landX = x + (nextX - x) * frac;
      const landT = t - dt + dt * frac;
      pts.push({ t: landT, x: landX, y: 0, vx, vy });
      return {
        v0x: v0 * Math.cos(rad),
        v0y: v0 * Math.sin(rad),
        flightTime: landT,
        maxHeight,
        range: landX,
        peakX,
        peakTime,
        impactSpeed: Math.hypot(vx, vy),
        pts,
      };
    }

    x = nextX;
    y = nextY;
    if (step % 3 === 0) pts.push({ t, x, y, vx, vy });
  }

  return {
    v0x: v0 * Math.cos(rad),
    v0y: v0 * Math.sin(rad),
    flightTime: t,
    maxHeight,
    range: x,
    peakX,
    peakTime,
    impactSpeed: Math.hypot(vx, vy),
    pts,
  };
}

function sampleDragAt(dragPhys, t) {
  const pts = dragPhys.pts;
  if (!pts || pts.length === 0) return { x: 0, y: 0, vx: 0, vy: 0 };
  if (t <= 0) return pts[0];
  const last = pts[pts.length - 1];
  if (t >= last.t) return last;
  let lo = 0;
  let hi = pts.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (pts[mid].t <= t) lo = mid;
    else hi = mid;
  }
  const a = pts[lo];
  const b = pts[hi];
  const frac = (t - a.t) / Math.max(1e-6, b.t - a.t);
  return {
    x: a.x + (b.x - a.x) * frac,
    y: a.y + (b.y - a.y) * frac,
    vx: a.vx + (b.vx - a.vx) * frac,
    vy: a.vy + (b.vy - a.vy) * frac,
  };
}

function useIsDarkMode() {
  const [isDark, setIsDark] = useState(
    () => typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const root = document.documentElement;
    const check = () => setIsDark(root.classList.contains('dark'));
    check();
    const observer = new MutationObserver(check);
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);
  return isDark;
}

function getPlanetPalette(planetId, isDark) {
  if (planetId === 'moon') {
    return isDark
      ? {
          skyTop: '#070b14',
          skyBottom: '#1e293b',
          ground: '#334155',
          groundLine: '#64748b',
          grid: 'rgba(203,213,225,0.12)',
          text: '#e2e8f0',
          muted: '#94a3b8',
          trail: '#cbd5e1',
          compTrail: '#f59e0b',
          ball: '#f8fafc',
        }
      : {
          skyTop: '#cbd5e1',
          skyBottom: '#e2e8f0',
          ground: '#94a3b8',
          groundLine: '#475569',
          grid: 'rgba(51,65,85,0.12)',
          text: '#0f172a',
          muted: '#334155',
          trail: '#334155',
          compTrail: '#d97706',
          ball: '#1e293b',
        };
  }
  if (planetId === 'mars') {
    return isDark
      ? {
          skyTop: '#2a1410',
          skyBottom: '#5a2b1d',
          ground: '#7c2d12',
          groundLine: '#ea580c',
          grid: 'rgba(254,215,170,0.12)',
          text: '#ffedd5',
          muted: '#fdba74',
          trail: '#fdba74',
          compTrail: '#38bdf8',
          ball: '#fb923c',
        }
      : {
          skyTop: '#fed7aa',
          skyBottom: '#ffedd5',
          ground: '#c2410c',
          groundLine: '#7c2d12',
          grid: 'rgba(124,45,18,0.1)',
          text: '#431407',
          muted: '#7c2d12',
          trail: '#9a3412',
          compTrail: '#0284c7',
          ball: '#ea580c',
        };
  }
  return isDark
    ? {
        skyTop: '#081426',
        skyBottom: '#163554',
        ground: '#14532d',
        groundLine: '#22c55e',
        grid: 'rgba(148,163,184,0.14)',
        text: '#e2e8f0',
        muted: '#94a3b8',
        trail: '#38bdf8',
        compTrail: '#fbbf24',
        ball: '#f59e0b',
      }
    : {
        skyTop: '#bae6fd',
        skyBottom: '#f0f9ff',
        ground: '#86efac',
        groundLine: '#15803d',
        grid: 'rgba(15,23,42,0.08)',
        text: '#0f172a',
        muted: '#334155',
        trail: '#0284c7',
        compTrail: '#d97706',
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

function drawVectorArrow(ctx, x1, y1, x2, y2, color, lineWidth = 2.3, label = '', ox = 0, oy = -8) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 3) return;
  const angle = Math.atan2(dy, dx);
  const head = Math.min(9.5, Math.max(5.5, len * 0.28));

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2 - Math.cos(angle) * head * 0.6, y2 - Math.sin(angle) * head * 0.6);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(angle - Math.PI / 6.5), y2 - head * Math.sin(angle - Math.PI / 6.5));
  ctx.lineTo(x2 - head * Math.cos(angle + Math.PI / 6.5), y2 - head * Math.sin(angle + Math.PI / 6.5));
  ctx.closePath();
  ctx.fill();

  if (label) {
    ctx.font = '800 10.5px "Noto Sans Bengali", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(label, x2 + ox, y2 + oy);
  }
  ctx.restore();
}

function ProjectileCanvas({
  v0,
  thetaDeg,
  y0 = 0,
  dragK = 0,
  planet,
  isPlaying,
  hasFired,
  showVectors = true,
  showComplementary = false,
  resetSignal,
  targetX = null,
  showConfetti = false,
  onTickState,
  onLand,
  isDark,
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);

  const propsRef = useRef({
    v0,
    thetaDeg,
    y0,
    dragK,
    planet,
    isPlaying,
    hasFired,
    showVectors,
    showComplementary,
    targetX,
    isDark,
    onTickState,
    onLand,
  });
  propsRef.current = {
    v0,
    thetaDeg,
    y0,
    dragK,
    planet,
    isPlaying,
    hasFired,
    showVectors,
    showComplementary,
    targetX,
    isDark,
    onTickState,
    onLand,
  };

  const animRef = useRef({
    t: 0,
    trail: [],
    landed: false,
    confetti: [],
    lastTs: 0,
    syncAccum: 0,
  });

  useEffect(() => {
    animRef.current.t = 0;
    animRef.current.trail = [];
    animRef.current.landed = false;
    animRef.current.syncAccum = 0;
  }, [resetSignal, v0, thetaDeg, y0, dragK, planet.id]);

  useEffect(() => {
    if (!showConfetti || targetX === null) return;
    const colors = ['#f59e0b', '#10b981', '#0ea5e9', '#f43f5e', '#eab308'];
    animRef.current.confetti = Array.from({ length: 42 }, (_, i) => ({
      x: targetX,
      y: 2,
      vx: (Math.random() - 0.5) * 44,
      vy: 14 + Math.random() * 28,
      color: colors[i % colors.length],
      size: 4 + Math.random() * 4,
      life: 1,
    }));
  }, [showConfetti, targetX]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return undefined;

    let rafId = 0;
    let w = 320;
    let h = 250;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(260, Math.round(rect.width || 320));
      h = Math.max(225, Math.min(340, Math.round(w * 0.56)));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    };
    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(container);
    window.addEventListener('resize', resize);

    const tick = (ts) => {
      const p = propsRef.current;
      const phys = computeProjectile(p.v0, p.thetaDeg, p.planet.g, p.y0);
      const dragPhys = p.dragK > 1e-6 ? computeDragProjectile(p.v0, p.thetaDeg, p.planet.g, p.y0, p.dragK) : null;
      const activePhys = dragPhys || phys;
      const compTheta = 90 - p.thetaDeg;
      const showComp =
        p.showComplementary && p.y0 === 0 && compTheta >= 10 && compTheta <= 85 && Math.abs(compTheta - p.thetaDeg) >= 2;
      const compPhys = showComp ? computeProjectile(p.v0, compTheta, p.planet.g, 0) : null;

      const dt = Math.min(0.05, Math.max(0, animRef.current.lastTs ? (ts - animRef.current.lastTs) / 1000 : 0.016));
      animRef.current.lastTs = ts;

      if (p.isPlaying && !animRef.current.landed) {
        const speedFactor = Math.max(1.0, activePhys.flightTime / 3.8);
        animRef.current.t = Math.min(activePhys.flightTime, animRef.current.t + dt * speedFactor);
        const cur = dragPhys
          ? sampleDragAt(dragPhys, animRef.current.t)
          : {
              x: phys.v0x * animRef.current.t,
              y: Math.max(0, p.y0 + phys.v0y * animRef.current.t - 0.5 * p.planet.g * animRef.current.t ** 2),
              vx: phys.v0x,
              vy: phys.v0y - p.planet.g * animRef.current.t,
            };
        animRef.current.trail.push({ x: cur.x, y: cur.y });

        animRef.current.syncAccum += dt;
        if (animRef.current.syncAccum >= 0.065) {
          animRef.current.syncAccum = 0;
          p.onTickState?.({ t: animRef.current.t, vx: cur.vx, vy: cur.vy, x: cur.x, y: cur.y });
        }

        if (animRef.current.t >= activePhys.flightTime) {
          animRef.current.landed = true;
          const endPt = dragPhys
            ? sampleDragAt(dragPhys, activePhys.flightTime)
            : { x: phys.range, y: 0, vx: phys.v0x, vy: phys.v0y - p.planet.g * phys.flightTime };
          p.onTickState?.({
            t: activePhys.flightTime,
            vx: endPt.vx,
            vy: endPt.vy,
            x: endPt.x,
            y: 0,
          });
          p.onLand?.(endPt.x);
        }
      }

      if (animRef.current.confetti.length > 0) {
        animRef.current.confetti = animRef.current.confetti
          .map((c) => ({
            ...c,
            x: c.x + c.vx * dt,
            y: c.y + c.vy * dt,
            vy: c.vy - 36 * dt,
            life: c.life - dt * 0.45,
          }))
          .filter((c) => c.life > 0 && c.y > -5);
      }

      const ctx = canvas.getContext('2d');
      if (ctx) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const palette = getPlanetPalette(p.planet.id, p.isDark);

        const padL = 44;
        const padR = 20;
        const padT = 28;
        const groundH = 40;
        const plotW = w - padL - padR;
        const plotH = h - padT - groundH;
        const groundY = h - groundH;

        const maxCompR = compPhys ? compPhys.range : 0;
        const maxCompH = compPhys ? compPhys.maxHeight : 0;
        const minXSpan = p.targetX !== null ? Math.max(220, p.targetX + 35) : 110;
        const maxXWorld = Math.max(minXSpan, phys.range * 1.14, maxCompR * 1.14);
        const maxYWorld = Math.max(55, phys.maxHeight * 1.32, maxCompH * 1.25, p.y0 * 1.5 + 20);

        const scaleX = plotW / maxXWorld;
        const scaleY = plotH / maxYWorld;
        const toX = (x) => padL + x * scaleX;
        const toY = (y) => groundY - y * scaleY;

        // Sky
        const skyGrad = ctx.createLinearGradient(0, 0, 0, groundY);
        skyGrad.addColorStop(0, palette.skyTop);
        skyGrad.addColorStop(1, palette.skyBottom);
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, w, groundY);

        // Ground
        ctx.fillStyle = palette.ground;
        ctx.fillRect(0, groundY, w, groundH);
        ctx.strokeStyle = palette.groundLine;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(0, groundY);
        ctx.lineTo(w, groundY);
        ctx.stroke();

        // Grid & Bengali axis ticks
        const xStep = niceStep(maxXWorld, w < 420 ? 4 : 6);
        const yStep = niceStep(maxYWorld, 4);
        ctx.strokeStyle = palette.grid;
        ctx.fillStyle = palette.muted;
        ctx.lineWidth = 1;
        ctx.font = '600 10px "Noto Sans Bengali", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        for (let xm = 0; xm <= maxXWorld; xm += xStep) {
          const sx = toX(xm);
          ctx.beginPath();
          ctx.moveTo(sx, padT);
          ctx.lineTo(sx, groundY);
          ctx.stroke();
          ctx.fillText(`${fmtBn(xm, 0)}m`, sx, groundY + 7);
        }
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        for (let ym = yStep; ym <= maxYWorld; ym += yStep) {
          const sy = toY(ym);
          ctx.beginPath();
          ctx.moveTo(padL, sy);
          ctx.lineTo(w - padR, sy);
          ctx.stroke();
          ctx.fillText(`${fmtBn(ym, 0)}m`, padL - 5, sy);
        }

        // Complementary angle preview curve (90° − θ)
        if (compPhys) {
          ctx.save();
          ctx.strokeStyle = palette.compTrail;
          ctx.globalAlpha = 0.72;
          ctx.lineWidth = 1.9;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          for (let i = 0; i <= 56; i += 1) {
            const tt = (i / 56) * compPhys.flightTime;
            const px = compPhys.v0x * tt;
            const py = Math.max(0, compPhys.v0y * tt - 0.5 * p.planet.g * tt * tt);
            if (i === 0) ctx.moveTo(toX(px), toY(py));
            else ctx.lineTo(toX(px), toY(py));
          }
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = palette.compTrail;
          ctx.font = '700 10.5px "Noto Sans Bengali", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(
            `পূরক কোণ ${fmtBn(compTheta, 0)}°`,
            toX(compPhys.peakX),
            Math.max(16, toY(compPhys.maxHeight) - 10)
          );
          ctx.restore();
        }

        // Primary predicted dashed parabola (ideal vacuum y = bx - cx²)
        ctx.save();
        ctx.strokeStyle = palette.trail;
        ctx.globalAlpha = dragPhys ? 0.58 : 0.45;
        ctx.lineWidth = 1.9;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        for (let i = 0; i <= 60; i += 1) {
          const tt = (i / 60) * phys.flightTime;
          const px = phys.v0x * tt;
          const py = Math.max(0, p.y0 + phys.v0y * tt - 0.5 * p.planet.g * tt * tt);
          if (i === 0) ctx.moveTo(toX(px), toY(py));
          else ctx.lineTo(toX(px), toY(py));
        }
        ctx.stroke();
        ctx.restore();

        // Real asymmetric air-drag curve overlaid for direct comparison
        if (dragPhys && dragPhys.pts.length > 1) {
          ctx.save();
          ctx.strokeStyle = '#f43f5e';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          dragPhys.pts.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(toX(pt.x), toY(pt.y));
            else ctx.lineTo(toX(pt.x), toY(pt.y));
          });
          ctx.stroke();
          ctx.fillStyle = p.isDark ? '#fda4af' : '#be123c';
          ctx.font = '700 10.5px "Noto Sans Bengali", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(
            'বায়ুর বাধাসহ',
            toX(dragPhys.peakX),
            Math.min(groundY - 12, toY(dragPhys.maxHeight) + 14)
          );
          ctx.restore();
        }

        // Elevated launch platform tower when y0 > 0
        const launchX = toX(0);
        const launchY = toY(p.y0);
        if (p.y0 > 0) {
          ctx.fillStyle = p.isDark ? '#475569' : '#64748b';
          ctx.fillRect(launchX - 16, launchY, 32, groundY - launchY);
          ctx.strokeStyle = p.isDark ? '#94a3b8' : '#334155';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(launchX - 16, launchY, 32, groundY - launchY);
        }

        // Target bullseye flag (Practical tab)
        if (p.targetX !== null) {
          const tx = toX(p.targetX);
          ctx.fillStyle = 'rgba(225,29,72,0.22)';
          ctx.fillRect(toX(p.targetX - HIT_TOLERANCE_M), groundY - 5, HIT_TOLERANCE_M * 2 * scaleX, 10);
          ctx.strokeStyle = '#be123c';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(tx, groundY);
          ctx.lineTo(tx, groundY - 38);
          ctx.stroke();
          ctx.fillStyle = '#e11d48';
          ctx.beginPath();
          ctx.moveTo(tx, groundY - 38);
          ctx.lineTo(tx + 20, groundY - 31);
          ctx.lineTo(tx, groundY - 24);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.strokeStyle = '#e11d48';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(tx, groundY, 6.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = palette.text;
          ctx.font = '700 10.5px "Noto Sans Bengali", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`টার্গেট ${fmtBn(p.targetX, 0)}m`, tx, groundY - 46);
        }

        // Peak marker
        if (phys.maxHeight > 1) {
          const px = toX(phys.peakX);
          const py = toY(phys.maxHeight);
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
          ctx.fillStyle = '#10b981';
          ctx.beginPath();
          ctx.arc(px, py, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = p.isDark ? '#6ee7b7' : '#065f46';
          ctx.font = '700 10.5px "Noto Sans Bengali", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`H=${fmtBn(phys.maxHeight, 1)}m`, px, Math.max(12, py - 10));
        }

        // Cannon barrel
        ctx.save();
        ctx.translate(launchX, launchY);
        ctx.rotate(-p.thetaDeg * DEG);
        ctx.fillStyle = p.isDark ? '#e2e8f0' : '#1e293b';
        ctx.fillRect(0, -5.5, 26, 11);
        ctx.fillStyle = '#0284c7';
        ctx.fillRect(20, -6.5, 6, 13);
        ctx.restore();
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(launchX, launchY, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.arc(launchX, launchY, 3.2, 0, Math.PI * 2);
        ctx.fill();

        // Traveled stroboscopic dotted trail
        if (animRef.current.trail.length > 0) {
          ctx.fillStyle = palette.trail;
          for (let i = 0; i < animRef.current.trail.length; i += 2) {
            const pt = animRef.current.trail[i];
            ctx.beginPath();
            ctx.arc(toX(pt.x), toY(pt.y), 2.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Live ball & velocity vectors
        const curT = animRef.current.t;
        const curPt = dragPhys
          ? sampleDragAt(dragPhys, curT)
          : {
              x: phys.v0x * curT,
              y: Math.max(0, p.y0 + phys.v0y * curT - 0.5 * p.planet.g * curT * curT),
              vx: phys.v0x,
              vy: phys.v0y - p.planet.g * curT,
            };
        const bx = toX(curPt.x);
        const by = toY(curPt.y);

        if (p.showVectors && (p.hasFired || curT > 0)) {
          const vs = 1.25;
          drawVectorArrow(ctx, bx, by, bx + curPt.vx * vs, by, '#0284c7', 2.2, 'vₓ', 10, 12);
          if (Math.abs(curPt.vy) > 0.6) {
            drawVectorArrow(
              ctx,
              bx,
              by,
              bx,
              by - curPt.vy * vs,
              '#10b981',
              2.2,
              'vᵧ',
              -14,
              curPt.vy > 0 ? -4 : 4
            );
          }
          drawVectorArrow(ctx, bx, by, bx + curPt.vx * vs, by - curPt.vy * vs, '#e11d48', 2.6, 'v', 8, -10);
        }

        ctx.fillStyle = palette.ball;
        ctx.strokeStyle = p.isDark ? '#ffffff' : '#0f172a';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(bx, by, 7.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Confetti burst
        for (const c of animRef.current.confetti) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, c.life);
          ctx.fillStyle = c.color;
          ctx.fillRect(toX(c.x), toY(c.y), c.size, c.size * 0.7);
          ctx.restore();
        }

        // Planet label
        ctx.fillStyle = palette.text;
        ctx.font = '700 11px "Noto Sans Bengali", sans-serif';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'top';
        ctx.fillText(`${p.planet.name} · g = ${fmtBn(p.planet.g, 2)} m/s²`, w - 12, 8);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    animRef.current.lastTs = 0;
    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700"
    >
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
  const [y0, setY0] = useState(0);
  const [dragK, setDragK] = useState(0.01);
  const [planetId, setPlanetId] = useState('earth');
  const [showVectors, setShowVectors] = useState(true);
  const [showComp, setShowComp] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasFired, setHasFired] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const [liveState, setLiveState] = useState({ t: 0, vx: 21.2, vy: 21.2 });

  const planet = PLANETS.find((p) => p.id === planetId) ?? PLANETS[0];
  const phys = useMemo(() => computeProjectile(v0, theta, planet.g, y0), [v0, theta, planet.g, y0]);
  const dragPhys = useMemo(() => computeDragProjectile(v0, theta, planet.g, y0, dragK), [v0, theta, planet.g, y0, dragK]);

  // Exact y = bx - cx² coefficients
  const bCoeff = Math.tan(theta * DEG);
  const cosT = Math.cos(theta * DEG);
  const cCoeff = planet.g / Math.max(1e-6, 2 * v0 * v0 * cosT * cosT);
  const halfX = phys.range * 0.5;
  const checkPeakY = y0 + bCoeff * halfX - cCoeff * halfX * halfX;
  const rangeLossPct = phys.range > 0 ? ((phys.range - dragPhys.range) / phys.range) * 100 : 0;

  const handleTick = useCallback((s) => setLiveState(s), []);
  const handleLand = useCallback(() => setIsPlaying(false), []);

  const handleReset = () => {
    setIsPlaying(false);
    setHasFired(false);
    setResetSignal((n) => n + 1);
    setLiveState({ t: 0, vx: phys.v0x, vy: phys.v0y });
  };

  const handleFire = () => {
    if (!hasFired || liveState.t >= dragPhys.flightTime - 0.05) {
      setResetSignal((n) => n + 1);
      setHasFired(true);
      setIsPlaying(true);
    } else {
      setIsPlaying((prev) => !prev);
    }
  };

  return (
    <div className="space-y-3.5 pb-4">
      <GuidedBanner
        title="প্রাসের গতি ও পাল্লা বিশ্লেষণ"
        text="আদিবেগ, কোণ, উচ্চতা ও গ্রহ বদলে নিক্ষেপ করুন। পূরক কোণ (৯০° − θ) চালু রেখে ৩০° ও ৬০° কোণের সমান পাল্লা মিলিয়ে দেখুন!"
        readouts={[
          {
            label: 'উচ্চতা H',
            value: fmtBn(phys.maxHeight, 1),
            unit: 'm',
            toneClass: 'text-emerald-700 dark:text-emerald-300',
          },
          {
            label: 'বিচরণকাল T',
            value: fmtBn(phys.flightTime, 2),
            unit: 's',
            toneClass: 'text-sky-700 dark:text-sky-300',
          },
          {
            label: 'পাল্লা R',
            value: fmtBn(phys.range, 1),
            unit: 'm',
            toneClass: 'text-rose-700 dark:text-rose-300',
          },
        ]}
      />

      <StickyCanvasShell title="প্রাসের গতি সিমুলেশন মঞ্চ">
        <ProjectileCanvas
          v0={v0}
          thetaDeg={theta}
          y0={y0}
          dragK={dragK}
          planet={planet}
          isPlaying={isPlaying}
          hasFired={hasFired}
          showVectors={showVectors}
          showComplementary={showComp}
          resetSignal={resetSignal}
          onTickState={handleTick}
          onLand={handleLand}
          isDark={isDark}
        />

        {/* Quick Play / Toggles Row */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleFire}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-sky-700 dark:bg-sky-500 dark:text-slate-950"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isPlaying ? 'থামান' : 'নিক্ষেপ করুন'}</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>রিসেট</span>
            </button>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowVectors((s) => !s)}
              className={`rounded-lg border px-2 py-1 text-[10.5px] font-bold ${
                showVectors
                  ? 'border-sky-400 bg-sky-50 text-sky-800 dark:border-sky-500/40 dark:bg-sky-500/20 dark:text-sky-200'
                  : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              বেগ তীর
            </button>
            <button
              type="button"
              onClick={() => setShowComp((s) => !s)}
              className={`rounded-lg border px-2 py-1 text-[10.5px] font-bold ${
                showComp
                  ? 'border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/20 dark:text-amber-200'
                  : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              পূরক কোণ
            </button>
          </div>
        </div>

        {/* Live vector components bar */}
        <div className="glass-subtle flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200">
          <span className="text-sky-700 dark:text-sky-300">vₓ = {fmtBn(phys.v0x, 1)} m/s</span>
          <span className="text-emerald-700 dark:text-emerald-300">
            vᵧ = {fmtBn(hasFired ? liveState.vy : phys.v0y, 1)} m/s
          </span>
          <span className="text-rose-700 dark:text-rose-300">
            |v| = {fmtBn(Math.hypot(phys.v0x, hasFired ? liveState.vy : phys.v0y), 1)} m/s
          </span>
          <span className="text-slate-600 dark:text-slate-300">
            সময় = {fmtBn(liveState.t, 2)} s
          </span>
        </div>
      </StickyCanvasShell>

      {/* Controls */}
      <div className="glass-card space-y-3.5 rounded-2xl p-3.5">
        <div className="space-y-1.5">
          <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
            গ্রহ ও অভিকর্ষজ ত্বরণ (g)
          </p>
          <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80">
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
                className={`min-h-[40px] rounded-lg px-2 py-1 text-xs font-bold transition-colors ${
                  planetId === item.id
                    ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-900 dark:text-sky-300'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {item.name}
                <span className="block text-[10px] font-medium opacity-80">
                  {fmtBn(item.g, 2)} m/s²
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <SliderRow
            label="আদিবেগ v₀"
            value={v0}
            min={10}
            max={50}
            step={1}
            display={`${fmtBn(v0, 0)} m/s`}
            accent="sky"
            onChange={(val) => {
              setV0(val);
              setIsPlaying(false);
              setHasFired(false);
            }}
          />
          <SliderRow
            label="নিক্ষেপণ কোণ θ"
            value={theta}
            min={15}
            max={85}
            step={1}
            display={`${fmtBn(theta, 0)}°`}
            accent="rose"
            onChange={(val) => {
              setTheta(val);
              setIsPlaying(false);
              setHasFired(false);
            }}
          />
          <SliderRow
            label="নিক্ষেপণ উচ্চতা y₀"
            value={y0}
            min={0}
            max={40}
            step={2}
            display={`${fmtBn(y0, 0)} m`}
            accent="emerald"
            onChange={(val) => {
              setY0(val);
              setIsPlaying(false);
              setHasFired(false);
            }}
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[30, 45, 60, 75].map((ang) => (
            <button
              key={ang}
              type="button"
              onClick={() => {
                setTheta(ang);
                setIsPlaying(false);
                setHasFired(false);
              }}
              className={`min-h-[34px] flex-1 rounded-lg text-xs font-bold transition-colors ${
                theta === ang
                  ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              {fmtBn(ang, 0)}°
            </button>
          ))}
        </div>
        {/* Air Drag Slider (বায়ুর বাধা) */}
        <div className="glass-subtle space-y-2 rounded-xl p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
              <Wind className="h-4 w-4 text-rose-500" />
              <span>বায়ুর বাধা (ড্র্যাগ সহগ k)</span>
            </span>
            <div className="flex items-center gap-1.5">
              <span className="rounded-md bg-white/90 px-2 py-0.5 font-mono text-[11px] font-bold text-rose-600 dark:bg-slate-800 dark:text-rose-300">
                {dragK <= 0.0001 ? '০ (বায়ুশূন্য)' : `${fmtBn(dragK, 3)} /m`}
              </span>
              <button
                type="button"
                onClick={() => {
                  setDragK((k) => (k > 0 ? 0 : 0.012));
                  setIsPlaying(false);
                  setHasFired(false);
                }}
                className="rounded-lg bg-rose-600 px-2.5 py-0.5 text-[10.5px] font-bold text-white hover:bg-rose-700"
              >
                {dragK > 0 ? 'বায়ুশূন্য করুন' : 'বায়ু চালু'}
              </button>
            </div>
          </div>
          <input
            type="range"
            min={0}
            max={0.025}
            step={0.001}
            value={dragK}
            onChange={(e) => {
              setDragK(parseFloat(e.target.value));
              setIsPlaying(false);
              setHasFired(false);
            }}
            className="h-2 w-full cursor-pointer accent-rose-500"
          />
          {dragK > 0.0001 && (
            <div className="flex flex-wrap justify-between gap-2 text-[11px] font-bold">
              <span className="text-sky-700 dark:text-sky-300">
                আদর্শ পাল্লা: {fmtBn(phys.range, 1)} m
              </span>
              <span className="text-rose-700 dark:text-rose-300">
                বায়ুসহ পাল্লা: {fmtBn(dragPhys.range, 1)} m (−{fmtBn(rangeLossPct, 1)}%)
              </span>
              <span className="text-emerald-700 dark:text-emerald-300">
                বায়ুসহ উচ্চতা: {fmtBn(dragPhys.maxHeight, 1)} m
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Live Equation + y = bx - cx² Trajectory Proof Card */}
      <div className="glass-card space-y-2.5 rounded-2xl p-3.5">
        <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
          লাইভ গতিপথ প্রমাণ (y = bx − cx²)
        </div>
        <div className="overflow-x-auto rounded-xl bg-white/80 px-3 py-2 dark:bg-slate-900/75">
          <FormulaRenderer
            latex={
              y0 > 0
                ? `y = ${y0} + ${fmtLatex(bCoeff, 3)}x - ${fmtLatex(cCoeff, 4)}x^2`
                : `y = ${fmtLatex(bCoeff, 3)}x - ${fmtLatex(cCoeff, 4)}x^2`
            }
            display
          />
        </div>
        <div className="grid gap-1.5 text-[11px] sm:grid-cols-3">
          <div className="glass-subtle rounded-lg px-2.5 py-1.5 text-center font-bold text-slate-700 dark:text-slate-200">
            b = tan({fmtBn(theta, 0)}°) = <span className="font-mono text-sky-600 dark:text-sky-400">{fmtBn(bCoeff, 3)}</span>
          </div>
          <div className="glass-subtle rounded-lg px-2.5 py-1.5 text-center font-bold text-slate-700 dark:text-slate-200">
            c = g/(2v₀²cos²θ) = <span className="font-mono text-rose-600 dark:text-rose-400">{fmtBn(cCoeff, 4)}</span>
          </div>
          <div className="glass-subtle rounded-lg px-2.5 py-1.5 text-center font-bold text-emerald-700 dark:text-emerald-300">
            {y0 === 0
              ? `যাচাই y(R/2) = ${fmtBn(checkPeakY, 1)} m = H`
              : `আদর্শ পাল্লা R = ${fmtBn(phys.range, 1)} m`}
          </div>
        </div>
      </div>
    </div>
  );
}

function SliderRow({ label, value, min, max, step, display, accent, onChange }) {
  const accentMap = {
    sky: 'accent-sky-600 dark:accent-sky-400',
    emerald: 'accent-emerald-600 dark:accent-emerald-400',
    rose: 'accent-rose-600 dark:accent-rose-400',
  };
  return (
    <label className="block space-y-1">
      <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
        <span>{label}</span>
        <span className="rounded-md bg-white/80 px-2 py-0.5 font-bold text-slate-900 dark:bg-slate-800 dark:text-white">
          {display}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className={`h-2 w-full cursor-pointer rounded-lg bg-slate-200 dark:bg-slate-700 ${
          accentMap[accent] || accentMap.sky
        }`}
      />
    </label>
  );
}

/**
 * Tab 2: 5-step KaTeX derivation.
 */
function DerivationTab() {
  const steps = [
    {
      title: 'আদিবেগের আনুভূমিক ও উল্লম্ব উপাংশ',
      desc: 'ভূপৃষ্ঠের সাথে θ কোণে v₀ বেগে কোনো বস্তু নিক্ষেপ করলে তার আনুভূমিক উপাংশ সর্বদা স্থির থাকে এবং উল্লম্ব উপাংশ অভিকর্ষের প্রভাবে পরিবর্তিত হয়।',
      latex: 'v_{0x} = v_0\\cos\\theta, \\qquad v_{0y} = v_0\\sin\\theta',
    },
    {
      title: 'যেকোনো সময় t-তে বস্তুর অবস্থান (x, y)',
      desc: 'বায়ুর বাধা উপেক্ষা করলে আনুভূমিক দিকে ত্বরণ শূন্য এবং উল্লম্ব দিকে ত্বরণ −g।',
      latex: 'x = (v_0\\cos\\theta)t, \\qquad y = y_0 + (v_0\\sin\\theta)t - \\tfrac{1}{2}gt^2',
    },
    {
      title: 'প্রাসের অধিবৃত্তাকার গতিপথের সমীকরণ',
      desc: 'প্রথম সমীকরণ থেকে সময় t অপসারণ করলে y = ax − bx² আকৃতির অধিবৃত্তের সমীকরণ পাওয়া যায়।',
      latex: 'y = x\\tan\\theta - \\frac{gx^2}{2v_0^2\\cos^2\\theta}',
    },
    {
      title: 'সর্বোচ্চ উচ্চতা (H) ও বিচরণকাল (T)',
      desc: 'সর্বোচ্চ উচ্চতায় উল্লম্ব বেগ vᵧ = ০ হয়। ওঠা ও নামার মোট সময়ই বিচরণকাল।',
      latex: 'H = \\frac{v_0^2\\sin^2\\theta}{2g}, \\qquad T = \\frac{2v_0\\sin\\theta}{g}',
    },
    {
      title: 'আনুভূমিক পাল্লা (R) ও সর্বোচ্চ পাল্লার শর্ত',
      desc: 'মোট বিচরণকালে আনুভূমিক দূরত্বই পাল্লা R। θ = ৪৫° হলে sin 2θ = ১ হওয়ায় পাল্লা সর্বোচ্চ হয়।',
      latex: 'R = \\frac{v_0^2\\sin 2\\theta}{g}, \\qquad R_{\\max} = \\frac{v_0^2}{g}',
    },
  ];

  const [count, setCount] = useState(5);

  return (
    <div className="space-y-3 pb-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
          প্রকাশিত ধাপ: {toBengaliNumber(count)} / {toBengaliNumber(steps.length)}
        </p>
        <div className="flex gap-2">
          {count > 1 && (
            <button
              type="button"
              onClick={() => setCount(1)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              ধাপে ধাপে
            </button>
          )}
          {count < steps.length && (
            <button
              type="button"
              onClick={() => setCount(steps.length)}
              className="rounded-lg bg-sky-600 px-2.5 py-1 text-xs font-bold text-white"
            >
              সব ধাপ দেখুন
            </button>
          )}
        </div>
      </div>

      {steps.slice(0, count).map((step, idx) => (
        <div key={step.title} className="glass-card rounded-2xl p-3.5">
          <p className="text-[11px] font-bold text-sky-700 dark:text-sky-300">
            ধাপ {toBengaliNumber(idx + 1)}
          </p>
          <h3 className="mt-0.5 text-sm font-extrabold text-slate-900 dark:text-white">
            {step.title}
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
            {step.desc}
          </p>
          <div className="mt-2.5 overflow-x-auto rounded-xl bg-white/80 px-3 py-2 dark:bg-slate-900/75">
            <FormulaRenderer latex={step.latex} display />
          </div>
        </div>
      ))}

      {count < steps.length && (
        <button
          type="button"
          onClick={() => setCount((c) => Math.min(steps.length, c + 1))}
          className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-5 py-2 text-xs font-bold text-white hover:bg-sky-700"
        >
          <span>পরবর্তী ধাপ</span>
          <ChevronRight className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

/**
 * Tab 3: Conceptual Accordion Cards.
 */
function WhyHowTab() {
  const [openIndex, setOpenIndex] = useState(0);
  const items = [
    {
      q: '৪৫° কোণে নিক্ষেপ করলে পাল্লা সর্বোচ্চ হয় কেন?',
      a: 'আনুভূমিক পাল্লার সূত্র R = (v₀² sin 2θ) / g। আদিবেগ v₀ এবং অভিকর্ষজ ত্বরণ g নির্দিষ্ট থাকলে R-এর মান নির্ভর করে কেবল sin 2θ-এর ওপর। sin-এর সর্বোচ্চ মান ১, যা ঘটে যখন 2θ = ৯০° অর্থাৎ θ = ৪৫°।',
    },
    {
      q: 'সর্বোচ্চ উচ্চতায় বেগ শূন্য হয় না কেন?',
      a: 'অভিকর্ষজ ত্বরণ কেবল উল্লম্ব দিকে নিচের দিকে কাজ করে, আনুভূমিক দিকে কোনো ত্বরণ নেই। তাই সর্বোচ্চ বিন্দুতে উল্লম্ব বেগ vᵧ শূন্য হলেও আনুভূমিক বেগ vₓ = v₀ cos θ অপরিবর্তিত থাকে।',
    },
    {
      q: '৩০° ও ৬০° কোণে পাল্লা সমান হয় কেন?',
      a: 'যেহেতু sin(২ × ৩০°) = sin ৬০° এবং sin(২ × ৬০°) = sin ১২০° = sin ৬০°, তাই যেকোনো দুটি পূরক কোণ (θ এবং ৯০° − θ) একই বেগে সমতল ভূমিতে একই পাল্লা দেয়!',
    },
    {
      q: 'প্রাসের গতিপথ অধিবৃত্তাকার হয় কেন?',
      a: 'সময় t অপসারণ করলে অবস্থান সমীকরণটি y = ax − bx² রূপ নেয়, যা গণিতের আদর্শ অধিবৃত্তের সমীকরণ। আনুভূমিক সমবেগ ও উল্লম্ব সমত্বরণের সম্মিলিত ফলেই পথটি অধিবৃত্তাকার হয়।',
    },
  ];

  return (
    <div className="space-y-2.5 pb-4">
      {items.map((item, idx) => {
        const isOpen = openIndex === idx;
        return (
          <div key={item.q} className="glass-card overflow-hidden rounded-2xl">
            <button
              type="button"
              onClick={() => setOpenIndex(isOpen ? -1 : idx)}
              aria-expanded={isOpen}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-white/50 dark:hover:bg-white/5"
            >
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-xs font-bold text-sky-700 dark:bg-sky-900/50 dark:text-sky-300">
                  {toBengaliNumber(idx + 1)}
                </span>
                <span className="text-xs font-bold text-slate-900 dark:text-white sm:text-sm">
                  {item.q}
                </span>
              </div>
              {isOpen ? (
                <ChevronDown className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
              ) : (
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-300" />
              )}
            </button>
            {isOpen && (
              <div className="border-t border-slate-200/70 px-4 py-3 text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:text-slate-200">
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
 * Tab 4: Target-Hitting Practical Lab (+20 XP on first hit!)
 */
function randomTarget() {
  return Math.round(45 + Math.random() * 140);
}

function PracticalTargetTab({ isDark }) {
  const { awardQuizXp } = useProgress();
  const earth = PLANETS[0];
  const [targetX, setTargetX] = useState(110);
  const [v0, setV0] = useState(35);
  const [theta, setTheta] = useState(35);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasFired, setHasFired] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const [feedback, setFeedback] = useState(null);
  const [readings, setReadings] = useState([]);
  const [xpAwarded, setXpAwarded] = useState(false);
  const awardedRef = useRef(false);

  const phys = useMemo(() => computeProjectile(v0, theta, earth.g, 0), [v0, theta, earth.g]);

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

  const handleLand = useCallback(
    (landedRange) => {
      setIsPlaying(false);
      const diff = landedRange - targetX;
      const hit = Math.abs(diff) <= HIT_TOLERANCE_M;
      setFeedback({ hit, diff, range: landedRange });
      if (hit && !awardedRef.current) {
        awardedRef.current = true;
        setXpAwarded(true);
        if (typeof awardQuizXp === 'function') {
          awardQuizXp();
        }
      }
    },
    [targetX, awardQuizXp]
  );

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

  // θ vs R SVG graph
  const svgW = 520;
  const svgH = 240;
  const padL = 50;
  const padR = 20;
  const padT = 20;
  const padB = 44;
  const innerW = svgW - padL - padR;
  const innerH = svgH - padT - padB;
  const maxR = Math.max((v0 * v0) / earth.g * 1.12, targetX + 20, 120);

  const toX = (deg) => padL + ((deg - 15) / 70) * innerW;
  const toY = (r) => padT + innerH - (r / maxR) * innerH;

  const theoryPts = [];
  for (let a = 15; a <= 85; a += 1.5) {
    const r = (v0 * v0 * Math.sin(2 * a * DEG)) / earth.g;
    theoryPts.push(`${toX(a).toFixed(1)},${toY(r).toFixed(1)}`);
  }

  const axisColor = isDark ? '#cbd5e1' : '#334155';
  const gridColor = isDark ? '#334155' : '#cbd5e1';
  const labelColor = isDark ? '#e2e8f0' : '#1e293b';
  const mutedColor = isDark ? '#94a3b8' : '#475569';

  return (
    <div className="space-y-3.5 pb-4">
      <div className="glass-card flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-white sm:text-sm">
          <Target className="h-4 w-4 text-rose-600 dark:text-rose-400" />
          <span>
            টার্গেট: {fmtBn(targetX, 0)} m (±{fmtBn(HIT_TOLERANCE_M, 0)} m)
          </span>
        </div>
        <button
          type="button"
          onClick={handleNewTarget}
          className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>নতুন টার্গেট</span>
        </button>
      </div>

      <StickyCanvasShell title="টার্গেট ভেদ অনুশীলন">
        <ProjectileCanvas
          v0={v0}
          thetaDeg={theta}
          y0={0}
          planet={earth}
          isPlaying={isPlaying}
          hasFired={hasFired}
          resetSignal={resetSignal}
          targetX={targetX}
          showConfetti={Boolean(feedback?.hit)}
          onLand={handleLand}
          isDark={isDark}
        />
      </StickyCanvasShell>

      {feedback && (
        <div
          className={`flex items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-xs font-bold sm:text-sm ${
            feedback.hit
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
              : 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200'
          }`}
        >
          {feedback.hit ? <Award className="h-5 w-5 shrink-0" /> : <Sparkles className="h-5 w-5 shrink-0" />}
          <span>
            {feedback.hit
              ? `সফল হিট! মাত্র ${fmtBn(Math.abs(feedback.diff), 1)} m ব্যবধানে টার্গেটে লেগেছে${
                  xpAwarded ? ' (+20 XP অর্জিত)' : ''
                }!`
              : feedback.diff > 0
              ? `টার্গেট থেকে ${fmtBn(Math.abs(feedback.diff), 1)} m দূরে পড়েছে। কোণ বা বেগ কমিয়ে চেষ্টা করুন।`
              : `টার্গেট থেকে ${fmtBn(Math.abs(feedback.diff), 1)} m আগে পড়েছে। বেগ বাড়িয়ে চেষ্টা করুন।`}
          </span>
        </div>
      )}

      <div className="glass-card space-y-3 rounded-2xl p-3.5">
        <PracticalStepHeader
          step={1}
          title="মান ঠিক করে টার্গেটে নিক্ষেপ করুন (+20 XP)"
          hint={`প্রথমবার সফল হিটে +20 XP পাওয়া যাবে`}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <SliderRow
            label="আদিবেগ v₀"
            value={v0}
            min={10}
            max={50}
            step={1}
            display={`${fmtBn(v0, 0)} m/s`}
            accent="sky"
            onChange={(val) => {
              setV0(val);
              setFeedback(null);
              setIsPlaying(false);
            }}
          />
          <SliderRow
            label="নিক্ষেপণ কোণ θ"
            value={theta}
            min={15}
            max={85}
            step={1}
            display={`${fmtBn(theta, 0)}°`}
            accent="rose"
            onChange={(val) => {
              setTheta(val);
              setFeedback(null);
              setIsPlaying(false);
            }}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleFire}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-500"
          >
            <Crosshair className="h-4 w-4" />
            <span>টার্গেটে নিক্ষেপ</span>
          </button>
          <button
            type="button"
            onClick={handleRecord}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-500"
          >
            <Plus className="h-4 w-4" />
            <span>রিডিং নিন</span>
          </button>
          {readings.length > 0 && (
            <button
              type="button"
              onClick={() => setReadings([])}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>মুছুন</span>
            </button>
          )}
        </div>
      </div>

      {/* Live θ vs R SVG Graph */}
      <div className="glass-card rounded-2xl p-3.5">
        <PracticalStepHeader
          step={2}
          title="কোণ θ বনাম পাল্লা R লেখচিত্র"
          hint={`স্থির v₀ = ${fmtBn(v0, 0)} m/s-এর তাত্ত্বিক বক্ররেখা`}
        />
        <div className="mt-2 overflow-hidden rounded-xl border border-slate-200/80 bg-white/85 p-2 dark:border-slate-700/80 dark:bg-slate-900/90">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="h-auto w-full"
            role="img"
            aria-label="কোণ বনাম পাল্লা লেখচিত্র"
          >
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = padT + innerH * (1 - t);
              return (
                <g key={t}>
                  <line
                    x1={padL}
                    x2={padL + innerW}
                    y1={y}
                    y2={y}
                    stroke={gridColor}
                    strokeDasharray={t === 0 ? undefined : '4 4'}
                  />
                  <text
                    x={padL - 8}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="10.5"
                    fontWeight="600"
                    fill={mutedColor}
                  >
                    {fmtBn(maxR * t, 0)}
                  </text>
                </g>
              );
            })}

            {[15, 30, 45, 60, 75, 85].map((deg) => (
              <g key={deg}>
                <line
                  x1={toX(deg)}
                  x2={toX(deg)}
                  y1={padT}
                  y2={padT + innerH}
                  stroke={gridColor}
                  strokeDasharray="4 4"
                />
                <text
                  x={toX(deg)}
                  y={padT + innerH + 17}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="600"
                  fill={mutedColor}
                >
                  {toBengaliNumber(deg)}°
                </text>
              </g>
            ))}

            <line x1={padL} y1={padT} x2={padL} y2={padT + innerH} stroke={axisColor} strokeWidth="2" />
            <line
              x1={padL}
              y1={padT + innerH}
              x2={padL + innerW}
              y2={padT + innerH}
              stroke={axisColor}
              strokeWidth="2"
            />

            {/* Target horizontal line */}
            <line
              x1={padL}
              x2={padL + innerW}
              y1={toY(targetX)}
              y2={toY(targetX)}
              stroke="#e11d48"
              strokeWidth="1.5"
              strokeDasharray="6 4"
            />

            <polyline
              fill="none"
              stroke={isDark ? '#38bdf8' : '#0284c7'}
              strokeWidth="3"
              strokeLinejoin="round"
              points={theoryPts.join(' ')}
            />

            {readings.map((pt) => (
              <circle
                key={pt.id}
                cx={toX(pt.theta)}
                cy={toY(pt.range)}
                r="5"
                fill={pt.hit ? '#10b981' : '#f43f5e'}
                stroke={isDark ? '#0f172a' : '#fff'}
                strokeWidth="1.8"
              />
            ))}

            <circle
              cx={toX(theta)}
              cy={toY(phys.range)}
              r="5.5"
              fill={isDark ? '#fbbf24' : '#d97706'}
              stroke={isDark ? '#0f172a' : '#fff'}
              strokeWidth="2"
            />

            <text
              x={padL + innerW / 2}
              y={svgH - 7}
              textAnchor="middle"
              fontSize="12"
              fontWeight="700"
              fill={labelColor}
            >
              নিক্ষেপণ কোণ θ (ডিগ্রি)
            </text>
            <text
              x={15}
              y={padT + innerH / 2}
              textAnchor="middle"
              fontSize="12"
              fontWeight="700"
              fill={labelColor}
              transform={`rotate(-90 15 ${padT + innerH / 2})`}
            >
              পাল্লা R (m)
            </text>
          </svg>
        </div>
      </div>

      {/* Table */}
      {readings.length > 0 && (
        <div className="glass-card overflow-hidden rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-center text-xs">
              <thead className="border-b border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300">
                <tr>
                  <th className="py-2.5 font-bold">ক্রম</th>
                  <th className="py-2.5 font-bold">কোণ θ</th>
                  <th className="py-2.5 font-bold">আদিবেগ v₀</th>
                  <th className="py-2.5 font-bold">পাল্লা R (m)</th>
                  <th className="py-2.5 font-bold">ফলাফল</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-white/10">
                {readings.map((row, idx) => (
                  <tr key={row.id} className="text-slate-800 dark:text-slate-200">
                    <td className="py-2">#{toBengaliNumber(idx + 1)}</td>
                    <td className="py-2">{fmtBn(row.theta, 0)}°</td>
                    <td className="py-2">{fmtBn(row.v0, 0)} m/s</td>
                    <td className="py-2 font-bold">{fmtBn(row.range, 1)}</td>
                    <td className="py-2 font-bold">
                      {row.hit ? (
                        <span className="text-emerald-700 dark:text-emerald-300">সফল হিট</span>
                      ) : (
                        <span className="text-slate-500 dark:text-slate-400">মিস</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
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
        'ব্যাটসম্যান যখন ছক্কা মারার জন্য বল হিট করেন বা ফিল্ডার বাউন্ডারি লাইন থেকে স্টাম্পে থ্রো করেন, বলটি একটি অধিবৃত্তাকার প্রাসের পথ অনুসরণ করে। বাতাসের বাধা না থাকলে ৪৫° কোণে বল সবচেয়ে দূরে যায়, তবে বাস্তবে বায়ুর বাধার কারণে প্রায় ৩৮°–৪২° কোণ সবচেয়ে কার্যকর হয়।',
      example: 'বলটি ৩০ m/s বেগে ৪৫° কোণে হিট করলে বায়ুর বাধা ছাড়া পাল্লা হয় প্রায় ৯১.৮ m।',
    },
    {
      icon: Flame,
      title: 'ফায়ার সার্ভিসের পানির নল',
      summary:
        'অগ্নিনির্বাপণ কর্মীরা বহুতল ভবনের নির্দিষ্ট তলায় আগুন নেভাতে নলের কোণ এবং পানির চাপ সমন্বয় করেন। প্রাসের গতিপথের সমীকরণ অনুসরণ করেই পানির ধারা সরাসরি নির্দিষ্ট জানালা বা ছাদে পৌঁছায়।',
      example: 'পানির বেগ দ্বিগুণ করলে একই কোণে পানি ৪ গুণ বেশি দূরত্ব ও উচ্চতায় পৌঁছাতে পারে।',
    },
    {
      icon: Footprints,
      title: 'অলিম্পিক লং জাম্প',
      summary:
        'লং জাম্পাররা সর্বোচ্চ দূরত্ব অতিক্রম করতে রানওয়ে থেকে নির্দিষ্ট বেগ ও কোণে লাফ দেন। দৌড়ানোর বেগ ও শরীরের ভরের কারণে বাস্তবে অ্যাথলেটরা প্রায় ২০°–২৫° কোণে লাফ দেন।',
      example: 'উড়ন্ত অবস্থায় অ্যাথলেটের ভরকেন্দ্র একটি নিখুঁত অধিবৃত্তাকার পথ অনুসরণ করে।',
    },
  ];

  const active = examples[selected];

  return (
    <div className="space-y-3.5 pb-4">
      <div className="grid gap-3 md:grid-cols-3">
        {examples.map((item, idx) => {
          const Icon = item.icon;
          const isSelected = selected === idx;
          return (
            <button
              key={item.title}
              type="button"
              onClick={() => setSelected(idx)}
              className={`glass-card rounded-2xl border p-4 text-left transition-colors ${
                isSelected
                  ? 'border-sky-500 bg-sky-50/70 dark:border-sky-400 dark:bg-sky-950/35'
                  : 'border-slate-200/70 dark:border-slate-700/60'
              }`}
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-sky-700 dark:bg-sky-900/60 dark:text-sky-300">
                <Icon className="h-5 w-5" />
              </span>
              <h3 className="mt-3 text-sm font-extrabold text-slate-900 dark:text-white">
                {item.title}
              </h3>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                বিস্তারিত দেখতে ট্যাপ করুন
              </p>
            </button>
          );
        })}
      </div>

      <div className="glass-card rounded-2xl p-4">
        <h4 className="text-base font-extrabold text-slate-900 dark:text-white">{active.title}</h4>
        <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-200 sm:text-sm">
          {active.summary}
        </p>
        <p className="glass-subtle mt-3 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-800 dark:text-slate-100">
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
