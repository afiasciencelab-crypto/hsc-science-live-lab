import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronRight,
  Clock,
  Flame,
  Gauge,
  Music,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Thermometer,
  Timer,
  Trash2,
  Waves,
  Zap,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { toBengaliNumber } from '../data/subjects';

const PLANETS = [
  { id: 'earth', name: 'পৃথিবী', g: 9.8, shortLabel: 'পৃথিবী (9.8 m/s²)', badge: 'g = 9.8' },
  { id: 'moon', name: 'চাঁদ', g: 1.62, shortLabel: 'চাঁদ (1.62 m/s²)', badge: 'g = 1.62' },
  { id: 'jupiter', name: 'বৃহস্পতি', g: 24.8, shortLabel: 'বৃহস্পতি (24.8 m/s²)', badge: 'g = 24.8' },
];

const STANDARD_G = 9.8;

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

/**
 * RK4 integration step for exact nonlinear pendulum dynamics:
 * d²θ/dt² = -(g / L) * sin(θ)
 */
function rk4Step(theta, omega, g, L, dt) {
  const k = g / L;
  const f = (th) => -k * Math.sin(th);

  const k1Th = omega;
  const k1Om = f(theta);

  const k2Th = omega + 0.5 * dt * k1Om;
  const k2Om = f(theta + 0.5 * dt * k1Th);

  const k3Th = omega + 0.5 * dt * k2Om;
  const k3Om = f(theta + 0.5 * dt * k2Th);

  const k4Th = omega + dt * k3Om;
  const k4Om = f(theta + dt * k3Th);

  return {
    theta: theta + (dt / 6) * (k1Th + 2 * k2Th + 2 * k3Th + k4Th),
    omega: omega + (dt / 6) * (k1Om + 2 * k2Om + 2 * k3Om + k4Om),
  };
}

function getPendulumPalette(planetId, isDark) {
  if (planetId === 'moon') {
    return isDark
      ? {
          bgTop: '#0b1120',
          bgBottom: '#1e293b',
          grid: 'rgba(148, 163, 184, 0.12)',
          panelBg: 'rgba(15, 23, 42, 0.88)',
          panelBorder: 'rgba(148, 163, 184, 0.25)',
          pivot: '#cbd5e1',
          string: '#e2e8f0',
          arc: 'rgba(203, 213, 225, 0.3)',
          trail: '#94a3b8',
          text: '#f1f5f9',
          muted: '#94a3b8',
        }
      : {
          bgTop: '#e2e8f0',
          bgBottom: '#f8fafc',
          grid: 'rgba(71, 85, 105, 0.1)',
          panelBg: 'rgba(255, 255, 255, 0.9)',
          panelBorder: 'rgba(100, 116, 139, 0.25)',
          pivot: '#334155',
          string: '#1e293b',
          arc: 'rgba(51, 65, 85, 0.25)',
          trail: '#64748b',
          text: '#0f172a',
          muted: '#475569',
        };
  }
  if (planetId === 'jupiter') {
    return isDark
      ? {
          bgTop: '#241610',
          bgBottom: '#3c2117',
          grid: 'rgba(251, 191, 36, 0.1)',
          panelBg: 'rgba(30, 18, 14, 0.88)',
          panelBorder: 'rgba(251, 146, 60, 0.28)',
          pivot: '#fdba74',
          string: '#fed7aa',
          arc: 'rgba(253, 186, 116, 0.28)',
          trail: '#fb923c',
          text: '#fff7ed',
          muted: '#fdba74',
        }
      : {
          bgTop: '#ffedd5',
          bgBottom: '#fff7ed',
          grid: 'rgba(194, 65, 12, 0.08)',
          panelBg: 'rgba(255, 255, 255, 0.92)',
          panelBorder: 'rgba(234, 88, 12, 0.24)',
          pivot: '#9a3412',
          string: '#7c2d12',
          arc: 'rgba(194, 65, 12, 0.22)',
          trail: '#ea580c',
          text: '#431407',
          muted: '#9a3412',
        };
  }
  // Earth
  return isDark
    ? {
        bgTop: '#0b1628',
        bgBottom: '#132238',
        grid: 'rgba(56, 189, 248, 0.09)',
        panelBg: 'rgba(15, 23, 42, 0.86)',
        panelBorder: 'rgba(71, 85, 105, 0.45)',
        pivot: '#cbd5e1',
        string: '#e2e8f0',
        arc: 'rgba(56, 189, 248, 0.28)',
        trail: '#38bdf8',
        text: '#f8fafc',
        muted: '#94a3b8',
      }
    : {
        bgTop: '#eef6ff',
        bgBottom: '#f8fafc',
        grid: 'rgba(14, 116, 144, 0.08)',
        panelBg: 'rgba(255, 255, 255, 0.94)',
        panelBorder: 'rgba(148, 163, 184, 0.35)',
        pivot: '#334155',
        string: '#1e293b',
        arc: 'rgba(2, 132, 199, 0.25)',
        trail: '#0284c7',
        text: '#0f172a',
        muted: '#475569',
      };
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawArrow(ctx, x1, y1, x2, y2, color, lineWidth = 2.5) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 6) return;
  const angle = Math.atan2(dy, dx);
  const head = Math.min(9, len * 0.4);

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';

  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(angle - Math.PI / 6), y2 - head * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(x2 - head * Math.cos(angle + Math.PI / 6), y2 - head * Math.sin(angle + Math.PI / 6));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function SimulationTab() {
  const isDark = useIsDarkMode();
  const canvasRef = useRef(null);
  const wrapperRef = useRef(null);

  const [length, setLength] = useState(1.5);
  const [mass, setMass] = useState(2.0);
  const [theta0Deg, setTheta0Deg] = useState(30);
  const [planetId, setPlanetId] = useState('earth');
  const [isPlaying, setIsPlaying] = useState(true);
  const [isSlowMo, setIsSlowMo] = useState(false);

  const planet = useMemo(() => PLANETS.find((p) => p.id === planetId) || PLANETS[0], [planetId]);
  const g = planet.g;

  const period = 2 * Math.PI * Math.sqrt(length / g);
  const frequency = 1 / period;
  const theta0Rad = degToRad(theta0Deg);
  const maxEnergy = mass * g * length * (1 - Math.cos(theta0Rad));

  const [readout, setReadout] = useState({
    thetaDeg: 30,
    speed: 0,
    ep: maxEnergy,
    ek: 0,
    eTotal: maxEnergy,
  });

  // Mutable simulation physics state (avoids React re-render per animation frame)
  const simRef = useRef({
    theta: degToRad(30),
    omega: 0,
    elapsed: 0,
    trail: [],
    lastUiUpdate: 0,
  });

  // Keep latest parameters accessible inside the animation loop
  const paramsRef = useRef({ length, mass, theta0Deg, g, planetId, isPlaying, isSlowMo, isDark });
  paramsRef.current = { length, mass, theta0Deg, g, planetId, isPlaying, isSlowMo, isDark };

  // Reset amplitude cleanly when user adjusts initial angle slider
  const handleTheta0Change = (val) => {
    setTheta0Deg(val);
    const rad = degToRad(val);
    simRef.current.theta = rad;
    simRef.current.omega = 0;
    simRef.current.trail = [];
    const eTot = mass * g * length * (1 - Math.cos(rad));
    setReadout({
      thetaDeg: val,
      speed: 0,
      ep: eTot,
      ek: 0,
      eTotal: eTot,
    });
  };

  const handleReset = () => {
    const rad = degToRad(theta0Deg);
    simRef.current.theta = rad;
    simRef.current.omega = 0;
    simRef.current.elapsed = 0;
    simRef.current.trail = [];
    const eTot = mass * g * length * (1 - Math.cos(rad));
    setReadout({
      thetaDeg: theta0Deg,
      speed: 0,
      ep: eTot,
      ek: 0,
      eTotal: eTot,
    });
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = wrapper.getBoundingClientRect();
      const nextWidth = Math.max(280, Math.floor(rect.width));
      const nextHeight = nextWidth < 520 ? 330 : 390;
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      if (nextWidth === width && nextHeight === height && nextDpr === dpr) return;
      width = nextWidth;
      height = nextHeight;
      dpr = nextDpr;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = '100%';
      canvas.style.height = `${height}px`;
    };

    resize();
    let resizeRaf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(resize);
    });
    ro.observe(wrapper);

    let rafId = 0;
    let lastTs = performance.now();

    const draw = (ts) => {
      const rawDt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;

      const p = paramsRef.current;
      const sim = simRef.current;
      const th0 = degToRad(p.theta0Deg);
      const eTotal = p.mass * p.g * p.length * (1 - Math.cos(th0));

      if (p.isPlaying && rawDt > 0) {
        const simDt = rawDt * (p.isSlowMo ? 0.5 : 1.0);
        const subSteps = 8;
        const h = simDt / subSteps;
        for (let i = 0; i < subSteps; i++) {
          const next = rk4Step(sim.theta, sim.omega, p.g, p.length, h);
          sim.theta = next.theta;
          sim.omega = next.omega;
        }
        // Gently clamp angle to initial amplitude to avoid float drift
        if (Math.abs(sim.theta) > th0) {
          sim.theta = Math.sign(sim.theta) * th0;
          sim.omega = 0;
        }
        sim.elapsed += simDt;
      }

      // Compute exact energy conservation from current angle
      const heightAboveLowest = p.length * (1 - Math.cos(sim.theta));
      const ep = Math.min(eTotal, Math.max(0, p.mass * p.g * heightAboveLowest));
      const ek = Math.max(0, eTotal - ep);
      const speed = p.mass > 0 ? Math.sqrt((2 * ek) / p.mass) : 0;

      // Keep UI readouts smooth without re-rendering React 60 times/sec or spamming while paused
      const nextThetaDeg = radToDeg(sim.theta);
      if (p.isPlaying && ts - sim.lastUiUpdate > 45) {
        sim.lastUiUpdate = ts;
        setReadout({
          thetaDeg: nextThetaDeg,
          speed,
          ep,
          ek,
          eTotal,
        });
      } else if (!p.isPlaying) {
        const prevKey = `${p.length}|${p.mass}|${p.g}|${p.theta0Deg}|${nextThetaDeg.toFixed(2)}`;
        if (sim.lastPausedKey !== prevKey) {
          sim.lastPausedKey = prevKey;
          setReadout({
            thetaDeg: nextThetaDeg,
            speed,
            ep,
            ek,
            eTotal,
          });
        }
      }

      // Drawing phase
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const pal = getPendulumPalette(p.planetId, p.isDark);

      // Background gradient
      const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
      bgGrad.addColorStop(0, pal.bgTop);
      bgGrad.addColorStop(1, pal.bgBottom);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Subtle lab grid
      ctx.strokeStyle = pal.grid;
      ctx.lineWidth = 1;
      const gridStep = width < 520 ? 28 : 34;
      for (let gx = gridStep; gx < width; gx += gridStep) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
        ctx.stroke();
      }
      for (let gy = gridStep; gy < height; gy += gridStep) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
        ctx.stroke();
      }

      // Layout: pendulum zone on left, energy bars panel on right
      const isCompact = width < 540;
      const energyPanelW = isCompact ? 118 : 178;
      const energyPanelMargin = isCompact ? 10 : 16;
      const energyPanelX = width - energyPanelW - energyPanelMargin;
      const energyPanelY = isCompact ? 14 : 18;
      const energyPanelH = height - energyPanelY * 2;

      const pendulumZoneW = energyPanelX - (isCompact ? 8 : 16);
      const pivotX = pendulumZoneW / 2;
      const pivotY = isCompact ? 48 : 54;

      // Scale string length (0.5m - 3.0m) nicely inside vertical space
      const maxStrPx = height - pivotY - 56;
      const pxPerMeter = maxStrPx / 3.0;
      const strLenPx = Math.max(52, p.length * pxPerMeter);

      const bobX = pivotX + strLenPx * Math.sin(sim.theta);
      const bobY = pivotY + strLenPx * Math.cos(sim.theta);
      const bobRadius = isCompact
        ? 11 + (p.mass - 0.5) * 1.4
        : 13 + (p.mass - 0.5) * 1.9;

      // Record motion trail while moving
      if (p.isPlaying) {
        sim.trail.push({ x: bobX, y: bobY, norm: sim.theta });
        if (sim.trail.length > 26) sim.trail.shift();
      }

      // Draw ceiling support beam & hatching
      const beamW = Math.min(180, pendulumZoneW - 24);
      ctx.fillStyle = p.isDark ? '#334155' : '#cbd5e1';
      drawRoundedRect(ctx, pivotX - beamW / 2, pivotY - 18, beamW, 12, 4);
      ctx.fill();
      ctx.strokeStyle = pal.pivot;
      ctx.lineWidth = 1.6;
      for (let hx = pivotX - beamW / 2 + 8; hx < pivotX + beamW / 2 - 4; hx += 12) {
        ctx.beginPath();
        ctx.moveTo(hx, pivotY - 18);
        ctx.lineTo(hx + 6, pivotY - 26);
        ctx.stroke();
      }

      // Reference equilibrium vertical dashed line
      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = pal.arc;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(pivotX, pivotY + Math.min(maxStrPx + 14, strLenPx + 32));
      ctx.stroke();
      ctx.restore();

      // Draw faint lowest-level horizontal datum line (h = 0)
      const lowestY = pivotY + strLenPx;
      ctx.save();
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = p.isDark ? 'rgba(56, 189, 248, 0.25)' : 'rgba(2, 132, 199, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(Math.max(12, pivotX - strLenPx * Math.sin(th0) - 18), lowestY);
      ctx.lineTo(Math.min(pendulumZoneW - 8, pivotX + strLenPx * Math.sin(th0) + 18), lowestY);
      ctx.stroke();
      ctx.restore();

      // Draw initial amplitude swing arc
      ctx.save();
      ctx.strokeStyle = pal.arc;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(pivotX, pivotY, strLenPx, Math.PI / 2 - th0, Math.PI / 2 + th0);
      ctx.stroke();
      ctx.restore();

      // Protractor arc near pivot for current θ
      const protR = Math.min(44, strLenPx * 0.48);
      if (Math.abs(sim.theta) > 0.015) {
        ctx.save();
        ctx.fillStyle = p.isDark ? 'rgba(56, 189, 248, 0.16)' : 'rgba(2, 132, 199, 0.12)';
        ctx.beginPath();
        ctx.moveTo(pivotX, pivotY);
        const startA = Math.PI / 2;
        const endA = Math.PI / 2 - sim.theta;
        ctx.arc(pivotX, pivotY, protR, Math.min(startA, endA), Math.max(startA, endA));
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = p.isDark ? '#38bdf8' : '#0284c7';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(pivotX, pivotY, protR, Math.min(startA, endA), Math.max(startA, endA));
        ctx.stroke();

        ctx.fillStyle = pal.text;
        ctx.font = '600 11px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        const midA = (startA + endA) / 2;
        ctx.fillText(
          `${toBengaliNumber(formatNum(Math.abs(radToDeg(sim.theta)), 1))}°`,
          pivotX + (protR + 14) * Math.cos(midA),
          pivotY + (protR + 14) * Math.sin(midA) + 4
        );
        ctx.restore();
      }

      // Vertical height marker h (from lowest point to bob)
      if (heightAboveLowest > 0.005) {
        ctx.save();
        ctx.strokeStyle = '#3b82f6';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(bobX, bobY);
        ctx.lineTo(bobX, lowestY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#3b82f6';
        ctx.font = '600 10px "IBM Plex Mono", monospace';
        ctx.textAlign = bobX >= pivotX ? 'left' : 'right';
        ctx.fillText(
          `h=${formatNum(heightAboveLowest, 2)}m`,
          bobX + (bobX >= pivotX ? 6 : -6),
          (bobY + lowestY) / 2 + 3
        );
        ctx.restore();
      }

      // Draw motion trail dots
      for (let i = 0; i < sim.trail.length; i++) {
        const pt = sim.trail[i];
        const ratio = (i + 1) / sim.trail.length;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(2, bobRadius * 0.25 * ratio), 0, Math.PI * 2);
        ctx.fillStyle = pal.trail;
        ctx.globalAlpha = ratio * 0.32;
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Draw pendulum string
      ctx.strokeStyle = pal.string;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(bobX, bobY);
      ctx.stroke();

      // Label length L along midpoint of string
      const midX = (pivotX + bobX) / 2;
      const midY = (pivotY + bobY) / 2;
      ctx.save();
      ctx.fillStyle = pal.muted;
      ctx.font = '600 11px "IBM Plex Mono", monospace';
      ctx.textAlign = bobX >= pivotX ? 'left' : 'right';
      ctx.fillText(`L=${formatNum(p.length, 1)}m`, midX + (bobX >= pivotX ? 8 : -8), midY);
      ctx.restore();

      // Draw pivot hinge
      ctx.fillStyle = pal.pivot;
      ctx.beginPath();
      ctx.arc(pivotX, pivotY, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.isDark ? '#0f172a' : '#ffffff';
      ctx.beginPath();
      ctx.arc(pivotX, pivotY, 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Tangential velocity vector arrow
      const tangentX = Math.cos(sim.theta);
      const tangentY = -Math.sin(sim.theta);
      const signedSpeed = p.length * sim.omega;
      const vArrowLen = Math.min(58, Math.abs(signedSpeed) * 14);
      if (vArrowLen > 7) {
        const dir = signedSpeed >= 0 ? 1 : -1;
        drawArrow(
          ctx,
          bobX,
          bobY,
          bobX + tangentX * vArrowLen * dir,
          bobY + tangentY * vArrowLen * dir,
          '#10b981',
          2.6
        );
      }

      // Draw metallic bob
      const bobGrad = ctx.createRadialGradient(
        bobX - bobRadius * 0.35,
        bobY - bobRadius * 0.35,
        bobRadius * 0.12,
        bobX,
        bobY,
        bobRadius
      );
      bobGrad.addColorStop(0, '#f8fafc');
      bobGrad.addColorStop(0.35, '#94a3b8');
      bobGrad.addColorStop(0.85, '#334155');
      bobGrad.addColorStop(1, '#0f172a');

      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.28)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = bobGrad;
      ctx.beginPath();
      ctx.arc(bobX, bobY, bobRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = p.isDark ? '#cbd5e1' : '#1e293b';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(bobX, bobY, bobRadius, 0, Math.PI * 2);
      ctx.stroke();

      // Mass label on bob
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${isCompact ? 9 : 10}px "IBM Plex Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${formatNum(p.mass, 1)}kg`, bobX, bobY + 0.5);

      // Planet indicator chip inside top-left of pendulum canvas
      ctx.save();
      const chipText = `${planet.name} • g = ${formatNum(p.g, 2)}`;
      ctx.font = `600 ${isCompact ? 10 : 11}px "Hind Siliguri", sans-serif`;
      const chipW = ctx.measureText(chipText).width + 18;
      ctx.fillStyle = pal.panelBg;
      ctx.strokeStyle = pal.panelBorder;
      ctx.lineWidth = 1;
      drawRoundedRect(ctx, 12, 12, chipW, 24, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = pal.text;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(chipText, 21, 24.5);
      ctx.restore();

      // Right-hand synchronized Energy Bars Panel inside Canvas
      ctx.save();
      ctx.fillStyle = pal.panelBg;
      ctx.strokeStyle = pal.panelBorder;
      ctx.lineWidth = 1;
      drawRoundedRect(ctx, energyPanelX, energyPanelY, energyPanelW, energyPanelH, 12);
      ctx.fill();
      ctx.stroke();

      // Title
      ctx.fillStyle = pal.text;
      ctx.font = `700 ${isCompact ? 11 : 12}px "Hind Siliguri", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText('যান্ত্রিক শক্তি (J)', energyPanelX + energyPanelW / 2, energyPanelY + 12);

      const barAreaTop = energyPanelY + 42;
      const barAreaBottom = energyPanelY + energyPanelH - 52;
      const barMaxH = Math.max(80, barAreaBottom - barAreaTop);

      const bars = [
        { label: 'Eₚ', sub: 'বিভব', value: ep, color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.16)' },
        { label: 'Eₖ', sub: 'গতি', value: ek, color: '#10b981', bg: 'rgba(16, 185, 129, 0.16)' },
        { label: 'মোট', sub: 'E', value: eTotal, color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.16)' },
      ];

      const colW = energyPanelW / 3;
      const barW = isCompact ? 20 : 28;
      const safeMax = Math.max(eTotal, 0.0001);

      bars.forEach((bar, idx) => {
        const cx = energyPanelX + colW * idx + colW / 2;
        const bx = cx - barW / 2;
        const ratio = Math.min(1, Math.max(0, bar.value / safeMax));
        const fillH = ratio * barMaxH;

        // Track
        ctx.fillStyle = bar.bg;
        drawRoundedRect(ctx, bx, barAreaTop, barW, barMaxH, 5);
        ctx.fill();

        // Active fill
        if (fillH > 1) {
          ctx.fillStyle = bar.color;
          drawRoundedRect(ctx, bx, barAreaBottom - fillH, barW, fillH, 5);
          ctx.fill();
        }

        // Value label above bar
        ctx.fillStyle = pal.text;
        ctx.font = `600 ${isCompact ? 9 : 10}px "IBM Plex Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(formatNum(bar.value, 2), cx, barAreaTop - 3);

        // Bar label below track
        ctx.fillStyle = bar.color;
        ctx.font = `700 ${isCompact ? 11 : 12}px "Hind Siliguri", sans-serif`;
        ctx.textBaseline = 'top';
        ctx.fillText(bar.label, cx, barAreaBottom + 8);

        ctx.fillStyle = pal.muted;
        ctx.font = `500 ${isCompact ? 9 : 10}px "Hind Siliguri", sans-serif`;
        ctx.fillText(bar.sub, cx, barAreaBottom + 24);
      });
      ctx.restore();

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      cancelAnimationFrame(resizeRaf);
      ro.disconnect();
    };
  }, [planet.name]);

  return (
    <div className="space-y-4">
      <GuidedBanner text="গ্রহ, দৈর্ঘ্য (L) ও আদি কোণ (θ₀) পরিবর্তন করে দোলনকাল (T) ও বিভব/গতিশক্তির পারস্পরিক রূপান্তর দেখুন।" />
      {/* Top Toolbar: Planet Gravity selector + Playback Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2" role="group" aria-label="গ্রহের অভিকর্ষজ ত্বরণ নির্বাচন">
          {PLANETS.map((p) => {
            const active = p.id === planetId;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setPlanetId(p.id)}
                className={`min-h-[40px] rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'border-blue-600 bg-blue-600 text-white shadow-xs dark:border-sky-500 dark:bg-sky-500 dark:text-slate-950'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {p.name}{' '}
                <span className="font-mono text-xs opacity-90">({p.badge})</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPlaying((v) => !v)}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 cursor-pointer dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {isPlaying ? 'বিরতি' : 'চালু করুন'}
          </button>

          <button
            type="button"
            onClick={() => setIsSlowMo((v) => !v)}
            aria-pressed={isSlowMo}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition-colors cursor-pointer ${
              isSlowMo
                ? 'border-amber-500 bg-amber-500/15 text-amber-800 dark:border-amber-400 dark:bg-amber-400/20 dark:text-amber-200'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <Gauge className="h-4 w-4" />
            ০.৫× ধীরগতি
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <RotateCcw className="h-4 w-4" />
            রিসেট
          </button>
        </div>
      </div>

      {/* Responsive DPR Canvas */}
      <div
        ref={wrapperRef}
        className="w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
      >
        <canvas ref={canvasRef} className="block w-full" aria-label="সরল দোলক ও যান্ত্রিক শক্তির সংরক্ষণশীলতা সিমুলেশন" />
      </div>

      {/* Live Digital Readouts */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/80">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">দোলনকাল (T = 2π√(L/g))</div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-blue-700 dark:text-sky-400">
            {toBengaliNumber(formatNum(period, 2))} <span className="text-xs font-normal">s</span>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/80">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">কম্পাঙ্ক (f = 1/T)</div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
            {toBengaliNumber(formatNum(frequency, 2))} <span className="text-xs font-normal">Hz</span>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/80">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">তাৎক্ষণিক বেগ (v)</div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
            {toBengaliNumber(formatNum(readout.speed, 2))} <span className="text-xs font-normal">m/s</span>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/80">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">বর্তমান কোণ (θ)</div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-amber-700 dark:text-amber-400">
            {toBengaliNumber(formatNum(readout.thetaDeg, 1))}°
          </div>
        </div>
      </div>

      {/* Synchronized Energy Conservation Summary Bar */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-700 dark:bg-slate-800/50">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
          <span className="font-semibold text-slate-800 dark:text-slate-100">শক্তির সংরক্ষণশীলতা যাচাই:</span>
          <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
            <span className="text-blue-700 dark:text-blue-400">
              Eₚ = {toBengaliNumber(formatNum(readout.ep, 2))} J
            </span>
            <span className="text-slate-400">+</span>
            <span className="text-emerald-700 dark:text-emerald-400">
              Eₖ = {toBengaliNumber(formatNum(readout.ek, 2))} J
            </span>
            <span className="text-slate-400">=</span>
            <span className="font-bold text-amber-700 dark:text-amber-400">
              E_total = {toBengaliNumber(formatNum(readout.eTotal, 2))} J
            </span>
          </div>
        </div>
      </div>

      {/* Interactive Controls Grid */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800/70">
          <div className="mb-2 flex items-center justify-between">
            <label htmlFor="pendulum-length" className="text-sm font-medium text-slate-700 dark:text-slate-200">
              কার্যকর দৈর্ঘ্য (L)
            </label>
            <span className="font-mono text-sm font-bold tabular-nums text-blue-700 dark:text-sky-400">
              {toBengaliNumber(formatNum(length, 1))} m
            </span>
          </div>
          <input
            id="pendulum-length"
            type="range"
            min="0.5"
            max="3.0"
            step="0.1"
            value={length}
            onChange={(e) => setLength(Number(e.target.value))}
            className="h-2 w-full cursor-pointer accent-blue-600 dark:accent-sky-400"
          />
          <div className="mt-1 flex justify-between font-mono text-[11px] text-slate-400">
            <span>0.5 m</span>
            <span>3.0 m</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800/70">
          <div className="mb-2 flex items-center justify-between">
            <label htmlFor="pendulum-mass" className="text-sm font-medium text-slate-700 dark:text-slate-200">
              ববের ভর (m)
            </label>
            <span className="font-mono text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
              {toBengaliNumber(formatNum(mass, 1))} kg
            </span>
          </div>
          <input
            id="pendulum-mass"
            type="range"
            min="0.5"
            max="5.0"
            step="0.1"
            value={mass}
            onChange={(e) => setMass(Number(e.target.value))}
            className="h-2 w-full cursor-pointer accent-emerald-600 dark:accent-emerald-400"
          />
          <div className="mt-1 flex justify-between font-mono text-[11px] text-slate-400">
            <span>0.5 kg</span>
            <span>5.0 kg</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800/70">
          <div className="mb-2 flex items-center justify-between">
            <label htmlFor="pendulum-angle" className="text-sm font-medium text-slate-700 dark:text-slate-200">
              আদি কোণ (θ₀)
            </label>
            <span className="font-mono text-sm font-bold tabular-nums text-amber-700 dark:text-amber-400">
              {toBengaliNumber(theta0Deg)}°
            </span>
          </div>
          <input
            id="pendulum-angle"
            type="range"
            min="5"
            max="45"
            step="1"
            value={theta0Deg}
            onChange={(e) => handleTheta0Change(Number(e.target.value))}
            className="h-2 w-full cursor-pointer accent-amber-500 dark:accent-amber-400"
          />
          <div className="mt-1 flex justify-between font-mono text-[11px] text-slate-400">
            <span>5°</span>
            <span>45°</span>
          </div>
        </div>
      </div>

      {theta0Deg > 15 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/35 dark:text-amber-200">
          <strong>নোট:</strong> আদি কোণ {toBengaliNumber(theta0Deg)}° হওয়ায় এটি ক্ষুদ্র কোণের (θ ≤ 4°–15°) বাইরে চলে গেছে। সিমুলেশনটি প্রকৃত অরৈখিক বলবিদ্যা (α = −(g/L)sinθ) অনুযায়ী চলছে, আর রিডআউটে আদর্শ HSC সূত্র T = 2π√(L/g) দেখানো হচ্ছে।
        </div>
      )}
    </div>
  );
}

const DERIVATION_STEPS = [
  {
    title: 'ধাপ ১: প্রত্যায়নী বলের বিশ্লেষণ',
    formula: 'F = −mg sinθ',
    explanation:
      'ববকে সাম্যাবস্থান থেকে θ কোণে সরালে এর ওজন mg দুটি উপাংশে বিভক্ত হয়: সুতা বরাবর mg cosθ (যা সুতার টান T প্রশমিত করে) এবং স্পর্শক বরাবর প্রত্যায়নী বল F = −mg sinθ। ঋণাত্মক চিহ্ন বোঝায় বলটি সর্বদা সাম্যাবস্থানের দিকে কাজ করে।',
  },
  {
    title: 'ধাপ ২: ক্ষুদ্র কোণে সরল ছন্দিত স্পন্দন',
    formula: 'sinθ ≈ θ = x / L  ⇒  a = −(g / L)x',
    explanation:
      'কৌণিক সরণ θ খুব ক্ষুদ্র (সাধারণত ≤ 4°) হলে রেডিয়ান এককে sinθ ≈ θ লেখা যায়। বৃত্তচাপ x = Lθ হলে, প্রত্যায়নী বল F = −mg(x/L)। নিউটনের দ্বিতীয় সূত্র F = ma প্রয়োগ করে পাই ত্বরণ a = −(g/L)x, যা সরল ছন্দিত স্পন্দনের শর্ত a = −ω²x মেনে চলে।',
  },
  {
    title: 'ধাপ ৩: দোলনকালের সমীকরণ নির্ণয়',
    formula: 'ω = √(g / L)  ⇒  T = 2π / ω = 2π√(L / g)',
    explanation:
      'তুলনা করে পাই কৌণিক কম্পাঙ্ক ω² = g / L বা ω = √(g/L)। যেহেতু একবার পূর্ণ দোলনের সময় বা দোলনকাল T = 2π/ω, তাই সরল দোলকের দোলনকাল T = 2π√(L/g)। লক্ষণীয়, এই সমীকরণে ববের ভর m অনুপস্থিত।',
  },
  {
    title: 'ধাপ ৪: বিভব শক্তি ও গতিশক্তির রাশিমালা',
    formula: 'Eₚ = mgL(1 − cosθ)   |   Eₖ = ½mv²',
    explanation:
      'সাম্যাবস্থান থেকে বব θ কোণে উঠলে এর উল্লম্ব উচ্চতা বৃদ্ধি পায় h = L − L cosθ = L(1 − cosθ)। তাই বিভব শক্তি Eₚ = mgh = mgL(1 − cosθ)। আবার যেকোনো মুহূর্তে ববের বেগ v হলে গতিশক্তি Eₖ = ½mv²।',
  },
  {
    title: 'ধাপ ৫: যান্ত্রিক শক্তির নিত্যতা প্রমাণ',
    formula: 'E_total = Eₚ + Eₖ = mgL(1 − cosθ₀) = ধ্রুবক',
    explanation:
      'প্রান্তবিন্দুতে (θ = θ₀) বেগ v = 0, তাই Eₖ = 0 এবং মোট শক্তি পুরোটাই বিভব শক্তি: mgL(1 − cosθ₀)। সাম্যাবস্থানে (θ = 0) উচ্চতা h = 0, তাই Eₚ = 0 এবং মোট শক্তি পুরোটাই গতিশক্তি: ½mv_max² = mgL(1 − cosθ₀)। যেকোনো অবস্থানে Eₚ + Eₖ সর্বদা সমান থাকে।',
  },
];

function DerivationTab() {
  const [visibleSteps, setVisibleSteps] = useState(1);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            সরল দোলকের দোলনকাল ও শক্তির নিত্যতা প্রতিপাদন
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            ধাপে ধাপে সূত্রের গাণিতিক প্রমাণ দেখুন ({toBengaliNumber(visibleSteps)} / {toBengaliNumber(DERIVATION_STEPS.length)})
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setVisibleSteps(DERIVATION_STEPS.length)}
            disabled={visibleSteps >= DERIVATION_STEPS.length}
            className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            সবগুলো দেখুন
          </button>
          <button
            type="button"
            onClick={() => setVisibleSteps(1)}
            className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            রিসেট
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {DERIVATION_STEPS.slice(0, visibleSteps).map((step, index) => (
          <div
            key={step.title}
            className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70"
          >
            <div className="mb-2 flex items-center gap-2">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-blue-100 font-mono text-xs font-bold text-blue-700 dark:bg-sky-900/60 dark:text-sky-300">
                {toBengaliNumber(index + 1)}
              </span>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">{step.title}</h4>
            </div>
            <FormulaRenderer html={step.formula} label="" />
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {step.explanation}
            </p>
          </div>
        ))}
      </div>

      {visibleSteps < DERIVATION_STEPS.length && (
        <button
          type="button"
          onClick={() => setVisibleSteps((s) => Math.min(DERIVATION_STEPS.length, s + 1))}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 cursor-pointer dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
        >
          পরবর্তী ধাপ
          <ChevronRight className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

const WHY_ITEMS = [
  {
    q: 'ববের ভর বাড়ালে বা কমালেও দোলনকাল T পরিবর্তিত হয় না কেন?',
    a: 'প্রত্যায়নী বল F = −mg sinθ ববের ভরের সমানুপাতিক। আবার নিউটনের দ্বিতীয় সূত্র অনুযায়ী জড়তার কারণে ত্বরণ a = F / m। ফলে ত্বরণ নির্ণয়ের সময় উপরের ও নিচের m পরস্পর কেটে যায়: a = −g sinθ। তাই ভারী ও হালকা বব সমান কার্যকর দৈর্ঘ্যে একই সময়ে দোলন সম্পন্ন করে। তবে ববের ভর বাড়লে তার মোট যান্ত্রিক শক্তি (E = mgL(1 − cosθ₀)) ঠিকই আনুপাতিক হারে বৃদ্ধি পায়।',
    formula: 'a = F / m = (−mg sinθ) / m = −g sinθ',
  },
  {
    q: 'গ্রীষ্মকালে পেন্ডুলাম ঘড়ি ধীরে চলে এবং শীতকালে দ্রুত চলে কেন?',
    a: 'পেন্ডুলাম ঘড়ির দণ্ড সাধারণত ধাতব (যেমন পিতল) হয়। গ্রীষ্মকালে তাপমাত্রা বৃদ্ধির ফলে তাপীয় প্রসারণের কারণে কার্যকর দৈর্ঘ্য L বেড়ে যায়। সূত্র T ∝ √L অনুযায়ী দোলনকাল T বৃদ্ধি পায়—অর্থাৎ প্রতিটি দোলনে বেশি সময় লাগে, ফলে ঘড়ি ধীরে চলে (সময় হারায়)। বিপরীতে শীতকালে দণ্ড সংকুচিত হয়ে L কমে যায়, T হ্রাস পায় এবং ঘড়ি দ্রুত চলে (সময় লাভ করে)।',
    formula: 'Lₜ = L₀(1 + αΔθ)   এবং   T ∝ √L',
  },
  {
    q: 'সাম্যাবস্থানে গতিশক্তি সর্বোচ্চ এবং প্রান্তবিন্দুতে বিভব শক্তি সর্বোচ্চ হয় কেন?',
    a: 'প্রান্তবিন্দুতে (θ = ±θ₀) ববটি সর্বাধিক উচ্চতায় পৌঁছায় এবং দিক পরিবর্তনের ঠিক মুহূর্তে এর বেগ শূন্য হয়ে যায়। তাই সেখানে Eₖ = 0 ও বিভব শক্তি Eₚ সর্বোচ্চ। এরপর নিচে নামার সময় বিভব শক্তি ক্রমাগত গতিশক্তিতে রূপান্তরিত হয়। ঠিক সাম্যাবস্থানে (θ = 0) উচ্চতা সর্বনিম্ন (h = 0), তাই Eₚ = 0 এবং পুরো যান্ত্রিক শক্তিই গতিশক্তি (Eₖ) হিসেবে সর্বোচ্চ বেগে অবস্থান করে।',
    formula: 'Eₚ(max) = mgL(1 − cosθ₀) = Eₖ(max) = ½mv_max²',
  },
];

function WhyHowTab() {
  const [openIdx, setOpenIdx] = useState(0);

  return (
    <div className="space-y-3">
      {WHY_ITEMS.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div
            key={item.q}
            className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800/70"
          >
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? -1 : idx)}
              aria-expanded={isOpen}
              className="flex min-h-[54px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 cursor-pointer dark:hover:bg-slate-800"
            >
              <span className="flex items-center gap-2.5 text-sm font-bold text-slate-900 dark:text-white">
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-emerald-100 font-mono text-xs font-bold text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300">
                  {toBengaliNumber(idx + 1)}
                </span>
                {item.q}
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                  isOpen ? 'rotate-180 text-blue-600 dark:text-sky-400' : ''
                }`}
              />
            </button>
            {isOpen && (
              <div className="border-t border-slate-100 px-4 pb-4 pt-3 dark:border-slate-700/70">
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{item.a}</p>
                <div className="mt-3">
                  <FormulaRenderer html={item.formula} label="" />
                </div>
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
  const canvasRef = useRef(null);
  const [length, setLength] = useState(1.0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [oscCount, setOscCount] = useState(0);
  const [readings, setReadings] = useState([]);
  const [statusMsg, setStatusMsg] = useState('');

  const animRef = useRef({
    theta: degToRad(12),
    omega: 0,
    prevTheta: degToRad(12),
    timerStartMs: 0,
    baseElapsed: 0,
    oscillations: 0,
    running: false,
    length: 1.0,
    isDark: false,
  });

  animRef.current.length = length;
  animRef.current.isDark = isDark;
  animRef.current.running = timerRunning;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 220;
    const h = 190;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;

    let rafId = 0;
    let lastTs = performance.now();

    const step = (ts) => {
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;
      const st = animRef.current;

      if (st.running && dt > 0) {
        const sub = 6;
        const subDt = dt / sub;
        for (let i = 0; i < sub; i++) {
          const prev = st.theta;
          const next = rk4Step(st.theta, st.omega, STANDARD_G, st.length, subDt);
          st.theta = next.theta;
          st.omega = next.omega;
          // Count full oscillations when bob crosses equilibrium going rightward (omega > 0)
          if (prev < 0 && st.theta >= 0 && st.omega > 0) {
            st.oscillations += 1;
            setOscCount(st.oscillations);
          }
        }
        const totalElapsed = st.baseElapsed + (ts - st.timerStartMs) / 1000;
        setElapsedSec(totalElapsed);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = st.isDark ? '#0f172a' : '#f1f5f9';
      ctx.fillRect(0, 0, w, h);

      const pivotX = w / 2;
      const pivotY = 22;
      const strPx = 38 + (st.length / 2.5) * 106;
      const bx = pivotX + strPx * Math.sin(st.theta);
      const by = pivotY + strPx * Math.cos(st.theta);

      // Stand bar
      ctx.fillStyle = st.isDark ? '#334155' : '#94a3b8';
      ctx.fillRect(pivotX - 42, 12, 84, 7);

      // Equilibrium line
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = st.isDark ? 'rgba(148,163,184,0.3)' : 'rgba(71,85,105,0.3)';
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(pivotX, pivotY + strPx + 14);
      ctx.stroke();
      ctx.restore();

      // String
      ctx.strokeStyle = st.isDark ? '#e2e8f0' : '#1e293b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(bx, by);
      ctx.stroke();

      // Pivot
      ctx.fillStyle = st.isDark ? '#cbd5e1' : '#334155';
      ctx.beginPath();
      ctx.arc(pivotX, pivotY, 4, 0, Math.PI * 2);
      ctx.fill();

      // Bob
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.arc(bx, by, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = st.isDark ? '#bae6fd' : '#0c4a6e';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Length label
      ctx.fillStyle = st.isDark ? '#cbd5e1' : '#334155';
      ctx.font = '600 10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`L = ${formatNum(st.length, 2)} m`, w / 2, h - 10);

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const toggleStopwatch = () => {
    if (timerRunning) {
      animRef.current.baseElapsed = elapsedSec;
      setTimerRunning(false);
    } else {
      animRef.current.timerStartMs = performance.now();
      setTimerRunning(true);
      setStatusMsg('স্টপওয়াচ চলছে... ১০টি পূর্ণ দোলন হলে থামান অথবা সরাসরি "রিডিং নিন" চাপুন।');
    }
  };

  const resetStopwatch = () => {
    setTimerRunning(false);
    animRef.current.baseElapsed = 0;
    animRef.current.oscillations = 0;
    animRef.current.theta = degToRad(12);
    animRef.current.omega = 0;
    setElapsedSec(0);
    setOscCount(0);
    setStatusMsg('');
  };

  const handleLengthChange = (val) => {
    setLength(val);
    resetStopwatch();
  };

  const handleRecordReading = (autoMeasure = false) => {
    let t10 = 0;
    let usedOsc = 10;

    if (!autoMeasure && oscCount >= 1 && elapsedSec > 0.4) {
      usedOsc = oscCount;
      const measuredT = elapsedSec / oscCount;
      t10 = measuredT * 10;
    } else {
      // Simulate clean virtual 10-oscillation measurement with realistic tiny stopwatch jitter
      const trueT = 2 * Math.PI * Math.sqrt(length / STANDARD_G);
      const jitter = (Math.random() - 0.5) * 0.14;
      t10 = Math.max(2, trueT * 10 + jitter);
      usedOsc = 10;
      setTimerRunning(false);
      animRef.current.baseElapsed = t10;
      animRef.current.oscillations = 10;
      setElapsedSec(t10);
      setOscCount(10);
    }

    const T = t10 / 10;
    const T2 = T * T;
    const gMeasured = (4 * Math.PI * Math.PI * length) / T2;

    setReadings((prev) => {
      const next = [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          L: length,
          n: usedOsc,
          t10,
          T,
          T2,
          gMeasured,
        },
      ].sort((a, b) => a.L - b.L);
      return next;
    });
    setStatusMsg(
      `L = ${toBengaliNumber(formatNum(length, 2))} m এর জন্য T = ${toBengaliNumber(formatNum(T, 2))} s ও g = ${toBengaliNumber(formatNum(gMeasured, 2))} m/s² রেকর্ড হয়েছে।`
    );
  };

  const avgG = useMemo(() => {
    if (readings.length === 0) return null;
    return readings.reduce((sum, r) => sum + r.gMeasured, 0) / readings.length;
  }, [readings]);

  const errorPct = avgG !== null ? (Math.abs(avgG - STANDARD_G) / STANDARD_G) * 100 : null;

  // SVG Graph scaling for L vs T²
  const svgW = 380;
  const svgH = 240;
  const padL = 48;
  const padR = 20;
  const padT = 18;
  const padB = 42;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const maxL = Math.max(2.6, ...readings.map((r) => r.L + 0.2));
  const maxT2 = Math.max(10.8, ...readings.map((r) => r.T2 + 0.8));

  const mapX = (lVal) => padL + (lVal / maxL) * plotW;
  const mapY = (t2Val) => padT + plotH - (t2Val / maxT2) * plotH;

  const idealEndL = maxL;
  const idealEndT2 = ((4 * Math.PI * Math.PI) / STANDARD_G) * idealEndL;
  const idealScale = idealEndT2 > maxT2 ? maxT2 / idealEndT2 : 1;

  return (
    <div className="space-y-4">
      {/* Top Virtual Apparatus + Stopwatch */}
      <div className="grid gap-4 md:grid-cols-[240px_1fr]">
        <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-700 dark:bg-slate-900">
          <canvas ref={canvasRef} className="block max-w-full rounded-lg" aria-label="ভার্চুয়াল ব্যবহারিক সরল দোলক" />
        </div>

        <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
          <div>
            <PracticalStepHeader
              step={1}
              title="পরীক্ষার মান ঠিক করুন"
              hint="সুতার কার্যকর দৈর্ঘ্য (L) সেট করে দোলকের পরীক্ষা শুরু করুন।"
            />
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                ভার্চুয়াল ব্যবহারিক: সরল দোলকের সাহায্যে g নির্ণয়
              </h3>
              <span className="font-mono text-xs font-semibold text-blue-700 dark:text-sky-400">
                g = 4π²L / T²
              </span>
            </div>

            <div className="mt-3">
              <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-200">
                <label htmlFor="practical-length">কার্যকর দৈর্ঘ্য নির্বাচন (L)</label>
                <span className="font-mono font-bold text-blue-700 dark:text-sky-400">
                  {toBengaliNumber(formatNum(length, 2))} m
                </span>
              </div>
              <input
                id="practical-length"
                type="range"
                min="0.5"
                max="2.5"
                step="0.1"
                value={length}
                onChange={(e) => handleLengthChange(Number(e.target.value))}
                className="h-2 w-full cursor-pointer accent-blue-600 dark:accent-sky-400"
              />
            </div>

            {/* Stopwatch Display */}
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-900/70">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <Timer className="h-3.5 w-3.5" />
                  স্টপওয়াচ সময়
                </div>
                <div className="font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {toBengaliNumber(formatNum(elapsedSec, 2))} <span className="text-xs font-normal">s</span>
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-900/70">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <Activity className="h-3.5 w-3.5" />
                  পূর্ণ দোলন সংখ্যা (n)
                </div>
                <div className="font-mono text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {toBengaliNumber(oscCount)} <span className="text-xs font-normal">/ ১০</span>
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200/80 pt-3 dark:border-slate-700">
            <PracticalStepHeader
              step={2}
              title="রিডিং সংগ্রহ করুন"
              hint="স্টপওয়াচ চালিয়ে দোলন গণনা করুন বা সরাসরি “রিডিং নিন” চাপুন।"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={toggleStopwatch}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 cursor-pointer dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
              >
                {timerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {timerRunning ? 'স্টপওয়াচ থামান' : 'স্টপওয়াচ শুরু'}
              </button>
              <button
                type="button"
                onClick={resetStopwatch}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                রিসেট
              </button>
              <button
                type="button"
                onClick={() => handleRecordReading(false)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 cursor-pointer dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
              >
                <Plus className="h-3.5 w-3.5" />
                রিডিং নিন
              </button>
            </div>
          </div>

          {statusMsg && (
            <p className="text-xs text-slate-600 dark:text-slate-300">{statusMsg}</p>
          )}
        </div>
      </div>

      {/* Observation Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <PracticalStepHeader
          step={3}
          title="পর্যবেক্ষণ সারণি ও গ্রাফ"
          hint="গড় g ও L বনাম T² মূলবিন্দুগামী সরলরেখা যাচাই করুন।"
        />
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            পর্যবেক্ষণ ছক (Observation Table)
          </h4>
          {readings.length > 0 && (
            <button
              type="button"
              onClick={() => setReadings([])}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100 cursor-pointer dark:border-rose-800/60 dark:bg-rose-950/35 dark:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
              টেবিল পরিষ্কার করুন
            </button>
          )}
        </div>

        {readings.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-400">
            এখনো কোনো রিডিং নেওয়া হয়নি। ভিন্ন ভিন্ন দৈর্ঘ্য (যেমন 0.6 m, 1.0 m, 1.4 m, 1.8 m, 2.2 m) বেছে নিয়ে <strong>“রিডিং নিন”</strong> বাটনে ক্লিক করুন।
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  <th className="py-2 pr-2 font-semibold">ক্রম</th>
                  <th className="py-2 px-2 font-semibold">দৈর্ঘ্য L (m)</th>
                  <th className="py-2 px-2 font-semibold">১০টি দোলন t₁₀ (s)</th>
                  <th className="py-2 px-2 font-semibold">দোলনকাল T (s)</th>
                  <th className="py-2 px-2 font-semibold">T² (s²)</th>
                  <th className="py-2 px-2 font-semibold">g (m/s²)</th>
                  <th className="py-2 pl-2 text-right font-semibold">মুছুন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums dark:divide-slate-700/60">
                {readings.map((row, idx) => (
                  <tr key={row.id} className="text-slate-800 dark:text-slate-200">
                    <td className="py-2 pr-2">{toBengaliNumber(idx + 1)}</td>
                    <td className="py-2 px-2">{formatNum(row.L, 2)}</td>
                    <td className="py-2 px-2">{formatNum(row.t10, 2)}</td>
                    <td className="py-2 px-2">{formatNum(row.T, 2)}</td>
                    <td className="py-2 px-2 font-semibold text-blue-700 dark:text-sky-400">
                      {formatNum(row.T2, 2)}
                    </td>
                    <td className="py-2 px-2 font-bold text-emerald-700 dark:text-emerald-400">
                      {formatNum(row.gMeasured, 2)}
                    </td>
                    <td className="py-2 pl-2 text-right">
                      <button
                        type="button"
                        onClick={() => setReadings((prev) => prev.filter((item) => item.id !== row.id))}
                        aria-label="সারি মুছুন"
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Calculated average g summary */}
        {avgG !== null && (
          <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-3 dark:bg-slate-900/60">
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">গড় নির্ণীত g</div>
              <div className="font-mono text-base font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                {toBengaliNumber(formatNum(avgG, 2))} m/s²
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">আদর্শ মান</div>
              <div className="font-mono text-base font-bold tabular-nums text-slate-800 dark:text-slate-100">
                ৯.৮০ m/s²
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">শতকরা ত্রুটি</div>
              <div className="font-mono text-base font-bold tabular-nums text-amber-700 dark:text-amber-400">
                {toBengaliNumber(formatNum(errorPct ?? 0, 2))}%
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Live L vs T² SVG Graph */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            L বনাম T² লেখচিত্র (মূলবিন্দুগামী সরলরেখা)
          </h4>
          <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1">
              <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-amber-500" />
              তাত্ত্বিক রেখা (g=9.8)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-blue-600 dark:bg-sky-400" />
              পরীক্ষিত বিন্দু
            </span>
          </div>
        </div>

        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="mx-auto block w-full min-w-[320px] max-w-[480px]"
            role="img"
            aria-label="L বনাম T স্কয়ার সরলরৈখিক লেখচিত্র"
          >
            {/* Grid lines */}
            {[0.25, 0.5, 0.75, 1].map((f) => {
              const gx = padL + f * plotW;
              const gy = padT + (1 - f) * plotH;
              return (
                <g key={f}>
                  <line
                    x1={gx}
                    y1={padT}
                    x2={gx}
                    y2={padT + plotH}
                    stroke={isDark ? '#334155' : '#e2e8f0'}
                    strokeWidth="1"
                  />
                  <line
                    x1={padL}
                    y1={gy}
                    x2={padL + plotW}
                    y2={gy}
                    stroke={isDark ? '#334155' : '#e2e8f0'}
                    strokeWidth="1"
                  />
                  <text
                    x={gx}
                    y={padT + plotH + 15}
                    textAnchor="middle"
                    fontSize="9"
                    fill={isDark ? '#94a3b8' : '#64748b'}
                  >
                    {formatNum(f * maxL, 1)}
                  </text>
                  <text
                    x={padL - 7}
                    y={gy + 3}
                    textAnchor="end"
                    fontSize="9"
                    fill={isDark ? '#94a3b8' : '#64748b'}
                  >
                    {formatNum(f * maxT2, 1)}
                  </text>
                </g>
              );
            })}

            {/* Axes */}
            <line
              x1={padL}
              y1={padT + plotH}
              x2={padL + plotW}
              y2={padT + plotH}
              stroke={isDark ? '#94a3b8' : '#334155'}
              strokeWidth="1.5"
            />
            <line
              x1={padL}
              y1={padT}
              x2={padL}
              y2={padT + plotH}
              stroke={isDark ? '#94a3b8' : '#334155'}
              strokeWidth="1.5"
            />

            {/* Theoretical ideal reference line */}
            <line
              x1={mapX(0)}
              y1={mapY(0)}
              x2={mapX(idealEndL * idealScale)}
              y2={mapY(idealEndT2 * idealScale)}
              stroke="#f59e0b"
              strokeWidth="2"
              strokeDasharray="5 4"
            />

            {/* Plotted measured points */}
            {readings.length >= 2 && (
              <polyline
                fill="none"
                stroke={isDark ? '#38bdf8' : '#2563eb'}
                strokeWidth="2"
                points={readings.map((r) => `${mapX(r.L)},${mapY(r.T2)}`).join(' ')}
              />
            )}
            {readings.map((r) => (
              <g key={r.id}>
                <circle
                  cx={mapX(r.L)}
                  cy={mapY(r.T2)}
                  r="4.5"
                  fill={isDark ? '#38bdf8' : '#2563eb'}
                  stroke={isDark ? '#0f172a' : '#ffffff'}
                  strokeWidth="1.5"
                />
                <text
                  x={mapX(r.L) + 6}
                  y={mapY(r.T2) - 6}
                  fontSize="9"
                  fontWeight="600"
                  fill={isDark ? '#e2e8f0' : '#0f172a'}
                >
                  ({formatNum(r.L, 1)}, {formatNum(r.T2, 1)})
                </text>
              </g>
            ))}

            {/* Axis Labels */}
            <text
              x={padL + plotW / 2}
              y={svgH - 8}
              textAnchor="middle"
              fontSize="11"
              fontWeight="600"
              fill={isDark ? '#e2e8f0' : '#1e293b'}
            >
              কার্যকর দৈর্ঘ্য L (m)
            </text>
            <text
              x={14}
              y={padT + plotH / 2}
              textAnchor="middle"
              fontSize="11"
              fontWeight="600"
              fill={isDark ? '#e2e8f0' : '#1e293b'}
              transform={`rotate(-90 14 ${padT + plotH / 2})`}
            >
              T² (s²)
            </text>
          </svg>
        </div>
      </div>
    </div>
  );
}

function ApplicationTab() {
  // Interactive mini-calculators inside the 3 real-world cards
  const [deltaTemp, setDeltaTemp] = useState(15); // °C change relative to calibration
  const [bpm, setBpm] = useState(60);

  // Brass linear expansion coefficient α ≈ 1.9e-5 / °C
  const alphaBrass = 1.9e-5;
  const secondsPerDay = 86400;
  // Δt ≈ 0.5 * α * Δθ * 86400 (lost if Δθ > 0, gained if Δθ < 0)
  const driftSecPerDay = -0.5 * alphaBrass * deltaTemp * secondsPerDay;

  // Required length for metronome ticking once per half-oscillation (beat = T/2)
  const beatT = 60 / bpm; // seconds per beat
  const fullT = beatT * 2;
  const metroLengthM = (STANDARD_G * fullT * fullT) / (4 * Math.PI * Math.PI);

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {/* Card 1: Pendulum Clock & Seasons */}
      <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <div className="mb-3 flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              পেন্ডুলাম ঘড়ি ও ঋতু পরিবর্তন
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">তাপীয় প্রসারণ প্রভাব</p>
          </div>
        </div>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          সেকেন্ড দোলকের দোলনকাল ২ সেকেন্ড (L ≈ ০.৯৯৩ m)। পিতলের দণ্ড তাপমাত্রা বাড়লে লম্বা হয় বলে গ্রীষ্মকালে ঘড়ি ধীরে চলে এবং শীতকালে দ্রুত চলে।
        </p>

        <div className="mt-auto pt-4">
          <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-900/60">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-200">
                <Thermometer className="h-3.5 w-3.5 text-amber-600" />
                তাপমাত্রার পরিবর্তন (Δθ)
              </span>
              <span className="font-mono font-bold tabular-nums text-amber-700 dark:text-amber-400">
                {deltaTemp > 0 ? `+${toBengaliNumber(deltaTemp)}` : toBengaliNumber(deltaTemp)}°C
              </span>
            </div>
            <input
              type="range"
              min="-20"
              max="25"
              step="1"
              value={deltaTemp}
              onChange={(e) => setDeltaTemp(Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer accent-amber-500"
            />
            <div className="mt-2 text-xs font-semibold">
              {driftSecPerDay < 0 ? (
                <span className="text-rose-700 dark:text-rose-400">
                  দিনে {toBengaliNumber(formatNum(Math.abs(driftSecPerDay), 1))} সেকেন্ড ধীরে চলবে
                </span>
              ) : driftSecPerDay > 0 ? (
                <span className="text-emerald-700 dark:text-emerald-400">
                  দিনে {toBengaliNumber(formatNum(driftSecPerDay, 1))} সেকেন্ড দ্রুত চলবে
                </span>
              ) : (
                <span className="text-slate-600 dark:text-slate-300">সঠিক সময় দেবে (ΔL = 0)</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Card 2: Musical Metronome */}
      <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <div className="mb-3 flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100 text-blue-700 dark:bg-sky-900/40 dark:text-sky-300">
            <Music className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              সঙ্গীতের মেট্রোনোম
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">তাল ও লয় নিয়ন্ত্রণ</p>
          </div>
        </div>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          মেট্রোনোম একটি উল্টানো পেন্ডুলাম। এর ভরটি উপরে সরালে কার্যকর দৈর্ঘ্য বাড়ে (তাল ধীরে হয়), আর নিচে নামালে দৈর্ঘ্য কমে (তাল দ্রুত হয়)।
        </p>

        <div className="mt-auto pt-4">
          <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-900/60">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-200">টেম্পো (BPM)</span>
              <span className="font-mono font-bold tabular-nums text-blue-700 dark:text-sky-400">
                {toBengaliNumber(bpm)} BPM
              </span>
            </div>
            <input
              type="range"
              min="40"
              max="180"
              step="4"
              value={bpm}
              onChange={(e) => setBpm(Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer accent-blue-600"
            />
            <div className="mt-2 flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">সমতুল্য সরল দোলকের দৈর্ঘ্য:</span>
              <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                {toBengaliNumber(formatNum(metroLengthM * 100, 1))} cm
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Card 3: Playground Swing & Seismograph */}
      <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <div className="mb-3 flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
            <Waves className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              খেলার দোলনা ও সিসমোগ্রাফ
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">অনুনাদ ও ভূকম্পন পরিমাপ</p>
          </div>
        </div>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          দোলনার নিজস্ব দোলনকালের সাথে মিল রেখে ঠিক সময়ে ঠেলা দিলে <strong>অনুনাদের</strong> মাধ্যমে বিস্তার ও শক্তি ক্রমশ বাড়ে। অন্যদিকে ভারী ভরের পেন্ডুলাম-ভিত্তিক <strong>সিসমোগ্রাফ</strong> জড়তার কারণে ভূমিকম্পে মাটির কম্পন নিখুঁতভাবে লিপিবদ্ধ করে।
        </p>

        <div className="mt-auto pt-4">
          <div className="space-y-2 rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-900/60">
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
              <Zap className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>দাঁড়িয়ে দোল খেলে ভরকেন্দ্র উপরে উঠে L কমে ও দ্রুত দোলে।</span>
            </div>
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
              <Flame className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>সিসমোগ্রাফের পেন্ডুলাম স্থির থাকে, নিচে কাগজের রোল কেঁপে ওঠে।</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PendulumEnergyLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
