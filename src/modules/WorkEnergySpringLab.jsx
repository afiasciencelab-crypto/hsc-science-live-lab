import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Car,
  ChevronDown,
  ChevronRight,
  Droplets,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { toBengaliNumber } from '../data/subjects';

const G = 9.8; // m/s²
const CART_MASS = 2.0; // kg
const TRACK_MAX_H = 20; // m
const TRACK_HALF_SPAN_M = 20; // horizontal half-span in meters

function formatNum(value, decimals = 2) {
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

// Smooth U-shaped roller coaster profile: u in [-1, 1] -> height in [0, 20 m]
function trackHeight(u) {
  return TRACK_MAX_H * (0.65 * u * u + 0.35 * u * u * u * u);
}

function trackSlope(u) {
  // dy/dx in real meters (x = u * TRACK_HALF_SPAN_M)
  const dHdu = TRACK_MAX_H * (1.3 * u + 1.4 * u * u * u);
  return dHdu / TRACK_HALF_SPAN_M;
}

function uFromHeightLeft(h) {
  const target = Math.max(0, Math.min(TRACK_MAX_H, h));
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) * 0.5;
    if (trackHeight(mid) < target) lo = mid;
    else hi = mid;
  }
  return -((lo + hi) * 0.5);
}

function drawEnergyBars(ctx, x, y, w, h, bars, maxEnergy, dark) {
  ctx.save();
  ctx.fillStyle = dark ? 'rgba(15,23,42,0.88)' : 'rgba(255,255,255,0.92)';
  ctx.strokeStyle = dark ? '#334155' : '#cbd5e1';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = dark ? '#e2e8f0' : '#0f172a';
  ctx.font = '700 9.5px "Hind Siliguri", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('শক্তি বার (J)', x + w * 0.5, y + 14);

  const count = bars.length;
  const barAreaTop = y + 22;
  const barAreaBottom = y + h - 22;
  const barMaxH = Math.max(24, barAreaBottom - barAreaTop);
  const gap = 6;
  const barW = Math.max(10, (w - 16 - gap * (count - 1)) / count);
  const safeMax = Math.max(1, maxEnergy);

  bars.forEach((b, idx) => {
    const bx = x + 8 + idx * (barW + gap);
    // Track background
    ctx.fillStyle = dark ? 'rgba(51,65,85,0.5)' : 'rgba(226,232,240,0.9)';
    ctx.beginPath();
    ctx.roundRect(bx, barAreaTop, barW, barMaxH, 4);
    ctx.fill();

    const frac = Math.max(0, Math.min(1, b.value / safeMax));
    const bh = frac * barMaxH;
    ctx.fillStyle = b.color;
    if (bh > 1) {
      ctx.beginPath();
      ctx.roundRect(bx, barAreaBottom - bh, barW, bh, 4);
      ctx.fill();
    }

    ctx.fillStyle = dark ? '#cbd5e1' : '#334155';
    ctx.font = '700 8.5px "IBM Plex Mono", "Hind Siliguri", sans-serif';
    ctx.fillText(b.label, bx + barW * 0.5, barAreaBottom + 12);
  });
  ctx.restore();
}

function RollerCoasterCanvas({ startH, friction, isPlaying, resetKey, isDark, onTelemetry }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const onTelemetryRef = useRef(onTelemetry);
  onTelemetryRef.current = onTelemetry;

  const simRef = useRef({
    u: uFromHeightLeft(startH),
    v: 0,
    thermalJ: 0,
    totalJ: CART_MASS * G * startH,
    friction,
    startH,
    isPlaying,
    isDark,
    lastReport: 0,
  });

  simRef.current.friction = friction;
  simRef.current.isPlaying = isPlaying;
  simRef.current.isDark = isDark;
  simRef.current.startH = startH;

  useEffect(() => {
    simRef.current.u = uFromHeightLeft(startH);
    simRef.current.v = 0;
    simRef.current.thermalJ = 0;
    simRef.current.totalJ = CART_MASS * G * startH;
  }, [startH, resetKey]);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 640;
    let height = 280;
    let rafId = 0;
    let lastTs = performance.now();

    const resize = () => {
      const rect = wrapper.getBoundingClientRect();
      width = Math.max(300, Math.floor(rect.width));
      height = width < 480 ? 255 : 295;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrapper);

    const draw = (ts) => {
      const dt = Math.min(0.04, (ts - lastTs) / 1000);
      lastTs = ts;
      const st = simRef.current;
      const dark = st.isDark;

      if (st.isPlaying && dt > 0) {
        const sub = 8;
        const hDt = dt / sub;
        for (let i = 0; i < sub; i++) {
          const slope = trackSlope(st.u);
          const denom = Math.sqrt(1 + slope * slope);
          const sinT = slope / denom;
          const cosT = 1 / denom;

          let aT = -G * sinT;
          const maxFric = st.friction * G * cosT;

          if (Math.abs(st.v) > 0.02) {
            aT -= Math.sign(st.v) * maxFric;
          } else if (Math.abs(aT) <= maxFric) {
            aT = 0;
            st.v = 0;
          }

          const oldV = st.v;
          const newV = oldV + aT * hDt;
          // Prevent friction from reversing stationary cart
          if (Math.abs(oldV) > 0 && Math.sign(oldV) !== Math.sign(newV) && Math.abs(G * sinT) <= maxFric) {
            st.v = 0;
          } else {
            st.v = newV;
          }

          const dx = st.v * cosT * hDt;
          const ds = Math.abs(st.v * hDt);
          const dEth = CART_MASS * maxFric * ds;
          st.u += dx / TRACK_HALF_SPAN_M;

          if (st.u > 1) {
            st.u = 1;
            st.v = -Math.abs(st.v) * 0.9;
          }
          if (st.u < -1) {
            st.u = -1;
            st.v = Math.abs(st.v) * 0.9;
          }

          st.thermalJ = Math.min(st.totalJ, st.thermalJ + dEth);
          const hNow = trackHeight(st.u);
          const epNow = CART_MASS * G * hNow;
          const availK = Math.max(0, st.totalJ - st.thermalJ - epNow);
          const vCap = Math.sqrt((2 * availK) / CART_MASS);
          if (Math.abs(st.v) > vCap) {
            st.v = Math.sign(st.v) * vCap;
          }
        }
      }

      const hCur = trackHeight(st.u);
      const ep = CART_MASS * G * hCur;
      const ek = 0.5 * CART_MASS * st.v * st.v;
      const eth = Math.max(0, st.totalJ - ep - ek);

      if (ts - st.lastReport > 90) {
        st.lastReport = ts;
        onTelemetryRef.current?.({
          h: hCur,
          v: Math.abs(st.v),
          ep,
          ek,
          eth,
          total: st.totalJ,
        });
      }

      // Background
      const bg = ctx.createLinearGradient(0, 0, 0, height);
      bg.addColorStop(0, dark ? '#0f172a' : '#f0f9ff');
      bg.addColorStop(1, dark ? '#020617' : '#e2e8f0');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      const isCompact = width < 480;
      const barPanelW = isCompact ? 116 : 148;
      const trackPadL = 18;
      const trackRight = width - barPanelW - 18;
      const trackW = Math.max(150, trackRight - trackPadL);
      const baseY = height - 30;
      const topY = 34;
      const trackHpx = baseY - topY;

      const mapX = (u) => trackPadL + ((u + 1) * 0.5) * trackW;
      const mapY = (hm) => baseY - (hm / TRACK_MAX_H) * trackHpx;

      // Ground baseline
      ctx.fillStyle = dark ? '#1e293b' : '#cbd5e1';
      ctx.fillRect(0, baseY, trackRight + 8, height - baseY);

      // Trestle support pillars under track
      ctx.strokeStyle = dark ? 'rgba(148,163,184,0.22)' : 'rgba(71,85,105,0.22)';
      ctx.lineWidth = 1.4;
      for (let i = -8; i <= 8; i += 2) {
        const uu = i / 10;
        const px = mapX(uu);
        const py = mapY(trackHeight(uu));
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px, baseY);
        ctx.stroke();
      }

      // Starting height dashed reference
      const startY = mapY(st.startH);
      ctx.save();
      ctx.strokeStyle = dark ? 'rgba(251,191,36,0.45)' : 'rgba(217,119,6,0.5)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(trackPadL, startY);
      ctx.lineTo(trackRight, startY);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = dark ? '#fcd34d' : '#b45309';
      ctx.font = '700 9px "IBM Plex Mono", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`h₀ = ${st.startH.toFixed(1)}m`, trackPadL + 2, Math.max(14, startY - 4));

      // Main rail track
      ctx.strokeStyle = dark ? '#38bdf8' : '#0284c7';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i <= 80; i++) {
        const uu = -1 + (i / 80) * 2;
        const px = mapX(uu);
        const py = mapY(trackHeight(uu));
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Cart rotated tangent to track
      const cx = mapX(st.u);
      const cy = mapY(hCur);
      const dyPx = -trackSlope(st.u) * ((trackHpx * TRACK_HALF_SPAN_M) / (TRACK_MAX_H * trackW * 0.5));
      const angle = Math.atan(dyPx);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      // Wheels
      ctx.fillStyle = dark ? '#cbd5e1' : '#1e293b';
      ctx.beginPath();
      ctx.arc(-8, -4, 3.6, 0, Math.PI * 2);
      ctx.arc(8, -4, 3.6, 0, Math.PI * 2);
      ctx.fill();
      // Cart body
      ctx.fillStyle = '#f97316';
      ctx.strokeStyle = '#9a3412';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-14, -18, 28, 13, 4);
      ctx.fill();
      ctx.stroke();
      // Highlight
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(-10, -16, 12, 3);
      ctx.restore();

      // Velocity / Height pill inside bottom of canvas
      ctx.fillStyle = dark ? '#cbd5e1' : '#1e293b';
      ctx.font = '700 10px "IBM Plex Mono", "Hind Siliguri", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        `h = ${hCur.toFixed(1)} m   •   v = ${Math.abs(st.v).toFixed(1)} m/s`,
        trackPadL + trackW * 0.5,
        height - 11
      );

      // Synchronized live Energy Bars
      drawEnergyBars(
        ctx,
        width - barPanelW - 10,
        14,
        barPanelW,
        height - 28,
        [
          { label: 'Eₖ', value: ek, color: '#0284c7' },
          { label: 'Eₚ', value: ep, color: '#10b981' },
          { label: 'তাপ', value: eth, color: '#f97316' },
          { label: 'মোট', value: st.totalJ, color: '#6366f1' },
        ],
        Math.max(10, st.totalJ),
        dark
      );

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return (
    <div
      ref={wrapperRef}
      className="w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-xs dark:border-slate-700 dark:bg-slate-900"
    >
      <canvas ref={canvasRef} className="block w-full" aria-label="রোলার কোস্টার ও শক্তির সংরক্ষণ সিমুলেশন" />
    </div>
  );
}

function SpringMassCanvas({ massKg, kVal, stretchX, isPlaying, resetKey, isDark, onTelemetry }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const onTelemetryRef = useRef(onTelemetry);
  onTelemetryRef.current = onTelemetry;

  const simRef = useRef({
    t: 0,
    massKg,
    kVal,
    stretchX,
    isPlaying,
    isDark,
    lastReport: 0,
  });

  simRef.current.massKg = massKg;
  simRef.current.kVal = kVal;
  simRef.current.stretchX = stretchX;
  simRef.current.isPlaying = isPlaying;
  simRef.current.isDark = isDark;

  useEffect(() => {
    simRef.current.t = 0;
  }, [stretchX, resetKey]);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 640;
    let height = 280;
    let rafId = 0;
    let lastTs = performance.now();

    const resize = () => {
      const rect = wrapper.getBoundingClientRect();
      width = Math.max(300, Math.floor(rect.width));
      height = width < 480 ? 250 : 285;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrapper);

    const draw = (ts) => {
      const dt = Math.min(0.04, (ts - lastTs) / 1000);
      lastTs = ts;
      const st = simRef.current;
      const dark = st.isDark;

      if (st.isPlaying) {
        st.t += dt;
      }

      const omega = Math.sqrt(st.kVal / st.massKg);
      const x = st.stretchX * Math.cos(omega * st.t);
      const v = -st.stretchX * omega * Math.sin(omega * st.t);
      const ep = 0.5 * st.kVal * x * x;
      const ek = 0.5 * st.massKg * v * v;
      const total = 0.5 * st.kVal * st.stretchX * st.stretchX;

      if (ts - st.lastReport > 90) {
        st.lastReport = ts;
        onTelemetryRef.current?.({
          x,
          v: Math.abs(v),
          ep,
          ek,
          total,
          period: (2 * Math.PI) / omega,
        });
      }

      // Background
      const bg = ctx.createLinearGradient(0, 0, 0, height);
      bg.addColorStop(0, dark ? '#0f172a' : '#f8fafc');
      bg.addColorStop(1, dark ? '#020617' : '#e2e8f0');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      const isCompact = width < 480;
      const barPanelW = isCompact ? 102 : 126;
      const sceneW = width - barPanelW - 18;
      const wallX = 24;
      const floorY = height * 0.68;
      const eqX = wallX + sceneW * 0.54;
      const maxDispPx = Math.min(sceneW * 0.28, 72);
      const blockW = isCompact ? 38 : 48;
      const blockH = isCompact ? 38 : 46;
      const blockX = eqX + (x / 1.5) * maxDispPx;

      // Floor
      ctx.fillStyle = dark ? '#1e293b' : '#cbd5e1';
      ctx.fillRect(0, floorY, sceneW + 8, height - floorY);

      // Left rigid wall
      ctx.fillStyle = dark ? '#334155' : '#64748b';
      ctx.fillRect(wallX - 14, floorY - 96, 14, 96);

      // Equilibrium dashed line
      ctx.save();
      ctx.strokeStyle = dark ? 'rgba(56,189,248,0.55)' : 'rgba(2,132,199,0.55)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(eqX, floorY - 98);
      ctx.lineTo(eqX, floorY + 20);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = dark ? '#38bdf8' : '#0369a1';
      ctx.font = '700 9.5px "IBM Plex Mono", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('x = 0', eqX, floorY + 34);

      // Horizontal coiled spring
      const springY = floorY - blockH * 0.5;
      const springEndX = blockX - blockW * 0.5;
      const sLen = Math.max(24, springEndX - wallX);
      const coils = 10;
      ctx.strokeStyle = dark ? '#38bdf8' : '#0284c7';
      ctx.lineWidth = 2.6;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(wallX, springY);
      ctx.lineTo(wallX + 10, springY);
      const innerLen = sLen - 20;
      for (let i = 1; i < coils * 2; i++) {
        const px = wallX + 10 + (i / (coils * 2)) * innerLen;
        const py = springY + (i % 2 === 1 ? -11 : 11);
        ctx.lineTo(px, py);
      }
      ctx.lineTo(springEndX - 10, springY);
      ctx.lineTo(springEndX, springY);
      ctx.stroke();

      // Gliding mass block
      const bGrad = ctx.createLinearGradient(blockX - blockW / 2, 0, blockX + blockW / 2, 0);
      bGrad.addColorStop(0, '#0284c7');
      bGrad.addColorStop(0.5, '#38bdf8');
      bGrad.addColorStop(1, '#0369a1');
      ctx.fillStyle = bGrad;
      ctx.strokeStyle = dark ? '#bae6fd' : '#0c4a6e';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(blockX - blockW / 2, floorY - blockH, blockW, blockH, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 11px "IBM Plex Mono", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${st.massKg}kg`, blockX, floorY - blockH * 0.44);

      // Velocity vector arrow above block
      if (Math.abs(v) > 0.1) {
        const arrowLen = Math.min(48, Math.abs(v) * 6.5);
        const dir = Math.sign(v);
        const ay = floorY - blockH - 16;
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(blockX, ay);
        ctx.lineTo(blockX + dir * arrowLen, ay);
        ctx.stroke();
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.moveTo(blockX + dir * arrowLen, ay);
        ctx.lineTo(blockX + dir * (arrowLen - 7), ay - 4);
        ctx.lineTo(blockX + dir * (arrowLen - 7), ay + 4);
        ctx.closePath();
        ctx.fill();
      }

      // Header text
      ctx.fillStyle = dark ? '#e2e8f0' : '#0f172a';
      ctx.font = `700 ${isCompact ? 11 : 12.5}px "Hind Siliguri", sans-serif`;
      ctx.textAlign = 'left';
      ctx.fillText('স্প্রিং-ভর স্পন্দন (হুকের সূত্র)', 14, 24);
      ctx.fillStyle = dark ? '#94a3b8' : '#475569';
      ctx.font = '600 10px "IBM Plex Mono", sans-serif';
      ctx.fillText(`x = ${x.toFixed(2)} m  •  T = ${((2 * Math.PI) / omega).toFixed(2)} s`, 14, 42);

      // Energy Bars
      drawEnergyBars(
        ctx,
        width - barPanelW - 10,
        14,
        barPanelW,
        height - 28,
        [
          { label: 'Eₖ', value: ek, color: '#0284c7' },
          { label: 'Eₚ', value: ep, color: '#10b981' },
          { label: 'মোট', value: total, color: '#6366f1' },
        ],
        Math.max(5, total),
        dark
      );

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return (
    <div
      ref={wrapperRef}
      className="w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-xs dark:border-slate-700 dark:bg-slate-900"
    >
      <canvas ref={canvasRef} className="block w-full" aria-label="স্প্রিং-ভর স্পন্দন সিমুলেশন" />
    </div>
  );
}

function SimulationTab() {
  const isDark = useIsDarkMode();
  const [mode, setMode] = useState('coaster'); // 'coaster' | 'spring'
  const [isPlaying, setIsPlaying] = useState(true);
  const [resetKey, setResetKey] = useState(0);

  // Coaster state
  const [startH, setStartH] = useState(14);
  const [friction, setFriction] = useState(0);
  const [coasterTel, setCoasterTel] = useState({
    h: 14,
    v: 0,
    ep: CART_MASS * G * 14,
    ek: 0,
    eth: 0,
    total: CART_MASS * G * 14,
  });

  // Spring state
  const [massKg, setMassKg] = useState(2.0);
  const [kVal, setKVal] = useState(80);
  const [stretchX, setStretchX] = useState(1.0);
  const [springTel, setSpringTel] = useState({
    x: 1.0,
    v: 0,
    ep: 40,
    ek: 0,
    total: 40,
    period: 0.99,
  });

  const handleReset = () => {
    setResetKey((n) => n + 1);
    setIsPlaying(true);
  };

  return (
    <div className="space-y-4">
      {/* Mode Toggle */}
      <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-700 dark:bg-slate-800/80">
        <button
          type="button"
          onClick={() => {
            setMode('coaster');
            setIsPlaying(true);
          }}
          className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-bold transition-all cursor-pointer sm:text-sm ${
            mode === 'coaster'
              ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-900 dark:text-sky-300'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">রোলার কোস্টার</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('spring');
            setIsPlaying(true);
          }}
          className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-bold transition-all cursor-pointer sm:text-sm ${
            mode === 'spring'
              ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-900 dark:text-sky-300'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          <Activity className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">স্প্রিং-ভর স্পন্দন</span>
        </button>
      </div>

      {/* Guided Instruction */}
      <GuidedBanner
        text={
          mode === 'coaster'
            ? 'উচ্চতা (h) ও ঘর্ষণ (μ) পরিবর্তন করে দেখুন — ঘর্ষণ শূন্য হলে Eₖ + Eₚ সর্বদা ধ্রুব থাকে, আর ঘর্ষণ বাড়লে শক্তি তাপে রূপান্তরিত হয়।'
            : 'ভর (m), স্প্রিং ধ্রুবক (k) ও আদি সরণ (x₀) বদলে বিভব শক্তি (½kx²) এবং গতিশক্তির (½mv²) পারস্পরিক রূপান্তর দেখুন।'
        }
      />

      {/* Compact Canvas */}
      {mode === 'coaster' ? (
        <RollerCoasterCanvas
          startH={startH}
          friction={friction}
          isPlaying={isPlaying}
          resetKey={resetKey}
          isDark={isDark}
          onTelemetry={setCoasterTel}
        />
      ) : (
        <SpringMassCanvas
          massKg={massKg}
          kVal={kVal}
          stretchX={stretchX}
          isPlaying={isPlaying}
          resetKey={resetKey}
          isDark={isDark}
          onTelemetry={setSpringTel}
        />
      )}

      {/* 4 Live Readout Pills right below Canvas */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {mode === 'coaster' ? (
          <>
            <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-center dark:border-slate-700 dark:bg-slate-800/80">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">গতিশক্তি (Eₖ)</p>
              <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-sky-700 dark:text-sky-300">
                {formatNum(coasterTel.ek, 1)} <span className="text-[10px] font-normal">J</span>
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-center dark:border-slate-700 dark:bg-slate-800/80">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">বিভব শক্তি (Eₚ)</p>
              <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                {formatNum(coasterTel.ep, 1)} <span className="text-[10px] font-normal">J</span>
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-center dark:border-slate-700 dark:bg-slate-800/80">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">ঘর্ষণ তাপ (E_th)</p>
              <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-orange-600 dark:text-orange-300">
                {formatNum(coasterTel.eth, 1)} <span className="text-[10px] font-normal">J</span>
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-center dark:border-slate-700 dark:bg-slate-800/80">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">মোট শক্তি (E)</p>
              <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-indigo-700 dark:text-indigo-300">
                {formatNum(coasterTel.total, 1)} <span className="text-[10px] font-normal">J</span>
              </p>
            </div>
          </>
        ) : (
          <>
            <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-center dark:border-slate-700 dark:bg-slate-800/80">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">গতিশক্তি (Eₖ)</p>
              <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-sky-700 dark:text-sky-300">
                {formatNum(springTel.ek, 1)} <span className="text-[10px] font-normal">J</span>
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-center dark:border-slate-700 dark:bg-slate-800/80">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">বিভব শক্তি (Eₚ)</p>
              <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                {formatNum(springTel.ep, 1)} <span className="text-[10px] font-normal">J</span>
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-center dark:border-slate-700 dark:bg-slate-800/80">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">মোট শক্তি (E)</p>
              <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-indigo-700 dark:text-indigo-300">
                {formatNum(springTel.total, 1)} <span className="text-[10px] font-normal">J</span>
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-center dark:border-slate-700 dark:bg-slate-800/80">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">দোলনকাল (T)</p>
              <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-slate-50">
                {formatNum(springTel.period, 2)} <span className="text-[10px] font-normal">s</span>
              </p>
            </div>
          </>
        )}
      </div>

      {/* Controls immediately below readouts */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        {mode === 'coaster' ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold sm:text-sm">
                <label htmlFor="rc-h" className="text-slate-700 dark:text-slate-200">
                  প্রারম্ভিক উচ্চতা (h)
                </label>
                <span className="font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                  {formatNum(startH, 1)} m
                </span>
              </div>
              <input
                id="rc-h"
                type="range"
                min="2"
                max="20"
                step="0.5"
                value={startH}
                onChange={(e) => setStartH(Number(e.target.value))}
                className="h-2.5 w-full cursor-pointer accent-emerald-600"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold sm:text-sm">
                <label htmlFor="rc-mu" className="text-slate-700 dark:text-slate-200">
                  ঘর্ষণ গুণাঙ্ক (μ)
                </label>
                <span className="font-mono font-bold tabular-nums text-orange-600 dark:text-orange-300">
                  {formatNum(friction, 2)}
                </span>
              </div>
              <input
                id="rc-mu"
                type="range"
                min="0"
                max="0.25"
                step="0.01"
                value={friction}
                onChange={(e) => setFriction(Number(e.target.value))}
                className="h-2.5 w-full cursor-pointer accent-orange-500"
              />
            </div>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold">
                <label htmlFor="sp-m" className="text-slate-700 dark:text-slate-200">ভর (m)</label>
                <span className="font-mono font-bold text-sky-700 dark:text-sky-300">{formatNum(massKg, 1)} kg</span>
              </div>
              <input
                id="sp-m"
                type="range"
                min="0.5"
                max="5"
                step="0.1"
                value={massKg}
                onChange={(e) => setMassKg(Number(e.target.value))}
                className="h-2.5 w-full cursor-pointer accent-sky-600"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold">
                <label htmlFor="sp-k" className="text-slate-700 dark:text-slate-200">ধ্রুবক (k)</label>
                <span className="font-mono font-bold text-indigo-700 dark:text-indigo-300">{kVal} N/m</span>
              </div>
              <input
                id="sp-k"
                type="range"
                min="20"
                max="200"
                step="5"
                value={kVal}
                onChange={(e) => setKVal(Number(e.target.value))}
                className="h-2.5 w-full cursor-pointer accent-indigo-600"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold">
                <label htmlFor="sp-x" className="text-slate-700 dark:text-slate-200">আদি টান (x₀)</label>
                <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">{formatNum(stretchX, 2)} m</span>
              </div>
              <input
                id="sp-x"
                type="range"
                min="0.2"
                max="1.5"
                step="0.05"
                value={stretchX}
                onChange={(e) => setStretchX(Number(e.target.value))}
                className="h-2.5 w-full cursor-pointer accent-emerald-600"
              />
            </div>
          </div>
        )}

        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            <span>{isPlaying ? 'বিরতি' : 'চালান'}</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <RotateCcw className="h-4 w-4" />
            <span>রিসেট</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function DerivationTab() {
  const steps = [
    {
      title: '১. কাজ-শক্তি উপপাদ্য (Work-Energy Theorem)',
      desc: 'কোনো বস্তুর ওপর প্রযুক্ত লব্ধি বল দ্বারা কৃত কাজ (W) বস্তুটির গতিশক্তির পরিবর্তনের (ΔK) সমান।',
      latex: 'W = Fs = mas = m\\left(\\frac{v^2 - u^2}{2}\\right) = \\frac{1}{2}mv^2 - \\frac{1}{2}mu^2 = \\Delta K',
      html: 'W = ΔK = ½mv² − ½mu²',
    },
    {
      title: '২. অভিকর্ষীয় বিভব শক্তি (Potential Energy)',
      desc: 'm ভরের বস্তুকে অভিকর্ষের বিরুদ্ধে h উচ্চতায় তুলতে কৃত কাজই এর বিভব শক্তি হিসেবে জমা থাকে।',
      latex: 'E_p = W = F \\cdot h = mgh',
      html: 'E_p = mgh',
    },
    {
      title: '৩. যান্ত্রিক শক্তির সংরক্ষণশীলতা',
      desc: 'ঘর্ষণ না থাকলে যেকোনো বিন্দুতে বিভব শক্তি ও গতিশক্তির যোগফল সর্বদা ধ্রুবক থাকে।',
      latex: 'E_{\\text{total}} = E_p + E_k = mgh + \\frac{1}{2}mv^2 = \\text{ধ্রুবক}',
      html: 'E_p + E_k = ধ্রুবক',
    },
    {
      title: '৪. সর্বনিম্ন বিন্দুতে বেগ (v)',
      desc: 'স্থির অবস্থা থেকে h উচ্চতা নামলে সম্পূর্ণ বিভব শক্তি গতিশক্তিতে পরিণত হয়:',
      latex: 'mgh = \\frac{1}{2}mv^2 \\implies v = \\sqrt{2gh} \\implies v^2 \\propto h',
      html: 'v = √(2gh)',
    },
    {
      title: '৫. স্প্রিংয়ে সঞ্চিত বিভব শক্তি',
      desc: 'হুকের সূত্র F = kx অনুযায়ী স্প্রিংকে x পরিমাণ সংকুচিত বা প্রসারিত করতে কৃত কাজ (বল-সরণ গ্রাফের ত্রিভুজের ক্ষেত্রফল):',
      latex: 'E_s = \\int_0^x kx\\,dx = \\frac{1}{2}kx^2 = \\frac{1}{2}mv_{\\max}^2',
      html: 'E_s = ½kx²',
    },
  ];

  return (
    <div className="space-y-4">
      {steps.map((step) => (
        <div
          key={step.title}
          className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5"
        >
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-50 sm:text-base">
            {step.title}
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-sm">
            {step.desc}
          </p>
          <div className="mt-3">
            <FormulaRenderer latex={step.latex} formulaHtml={step.html} />
          </div>
        </div>
      ))}
    </div>
  );
}

function WhyHowTab() {
  const [openIdx, setOpenIdx] = useState(0);
  const items = [
    {
      q: 'শক্তি নিত্য হলেও ঘর্ষণ থাকলে গাড়ি বা রোলার কোস্টার থেমে যায় কেন?',
      a: 'শক্তি কখনো ধ্বংস হয় না, শুধু রূপ বদলায়। ঘর্ষণ বলের কারণে যান্ত্রিক শক্তি (Eₖ + Eₚ) ধীরে ধীরে তাপ ও শব্দ শক্তিতে রূপান্তরিত হয়ে চারপাশে ছড়িয়ে পড়ে। তাই মোট শক্তি (যান্ত্রিক + তাপ + শব্দ) ঠিকই ধ্রুব থাকে, কিন্তু গতিশক্তি শূন্য হয়ে যাওয়ায় গাড়ি থেমে যায়।',
    },
    {
      q: 'পাহাড়ের ঢাল বেয়ে নিচে নামার সময় বেগ ক্রমে বাড়ে কেন?',
      a: 'উপরে থাকা অবস্থায় বস্তুতে সর্বোচ্চ বিভব শক্তি (mgh) জমা থাকে। নিচে নামার সাথে সাথে উচ্চতা (h) কমে যায়, তাই বিভব শক্তি কমতে থাকে এবং সেই শক্তি সরাসরি গতিশক্তিতে (½mv²) পরিণত হয়। ফলে ত্বরণ সৃষ্টি হয়ে নিচের দিকে বেগ বাড়তে থাকে।',
    },
    {
      q: 'বল-সরণ (F vs s) লেখচিত্রের ক্ষেত্রফল কী নির্দেশ করে?',
      a: 'পরিবর্তনশীল বলের (যেমন স্প্রিং বল F = kx) জন্য বল বনাম সরণ লেখচিত্রের নিচের মোট ক্ষেত্রফলই প্রযুক্ত বল দ্বারা কৃত মোট কাজ (W) নির্দেশ করে। স্প্রিংয়ের ক্ষেত্রে এটি একটি সমকোণী ত্রিভুজ, যার ক্ষেত্রফল = ½ × ভূমি (x) × উচ্চতা (kx) = ½kx²।',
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
              className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-bold text-slate-900 hover:bg-slate-50 cursor-pointer dark:text-slate-100 dark:hover:bg-slate-800/60 sm:px-5"
            >
              <span>{item.q}</span>
              {isOpen ? (
                <ChevronDown className="h-4 w-4 shrink-0 text-sky-600" />
              ) : (
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              )}
            </button>
            {isOpen && (
              <div className="border-t border-slate-100 px-4 py-3.5 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-300 sm:px-5 sm:text-sm">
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
  const [hVal, setHVal] = useState(6);
  const [rows, setRows] = useState([]);

  const ep = CART_MASS * G * hVal;
  const vBottom = Math.sqrt(2 * G * hVal);
  const vSq = vBottom * vBottom;
  const ekBottom = 0.5 * CART_MASS * vSq;

  const handleRecord = () => {
    setRows((prev) =>
      [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          h: hVal,
          v: vBottom,
          v2: vSq,
          ep,
          ek: ekBottom,
        },
      ].sort((a, b) => a.h - b.h)
    );
  };

  // h vs v² straight line graph
  const svgW = 400;
  const svgH = 235;
  const padL = 50;
  const padR = 20;
  const padT = 18;
  const padB = 40;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const maxH = 22;
  const maxV2 = 440;

  const mapX = (hh) => padL + (hh / maxH) * plotW;
  const mapY = (vv2) => padT + plotH - (vv2 / maxV2) * plotH;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <PracticalStepHeader
          step={1}
          title="পরীক্ষার মান ঠিক করুন"
          hint="ঘর্ষণমুক্ত ট্র্যাকে প্রারম্ভিক উচ্চতা (h) পরিবর্তন করুন (ভর m = 2.0 kg স্থির)।"
        />
        <div className="mb-1.5 flex items-center justify-between text-xs font-semibold sm:text-sm">
          <label htmlFor="prac-we-h" className="text-slate-700 dark:text-slate-200">
            প্রারম্ভিক উচ্চতা (h)
          </label>
          <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
            {hVal} m
          </span>
        </div>
        <input
          id="prac-we-h"
          type="range"
          min="2"
          max="20"
          step="1"
          value={hVal}
          onChange={(e) => setHVal(Number(e.target.value))}
          className="h-2.5 w-full cursor-pointer accent-emerald-600"
        />

        <div className="mt-4 border-t border-slate-200/80 pt-3.5 dark:border-slate-800">
          <PracticalStepHeader
            step={2}
            title="রিডিং সংগ্রহ করুন"
            hint="প্রতিটি উচ্চতার জন্য সর্বনিম্ন বিন্দুতে বেগ (v), Eₚ ও Eₖ সারণিতে যোগ করুন।"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/60">
            <div className="flex flex-wrap gap-3 font-mono tabular-nums text-slate-700 dark:text-slate-200">
              <span>v = {formatNum(vBottom, 2)} m/s</span>
              <span>Eₚ = {formatNum(ep, 1)} J</span>
              <span>Eₖ = {formatNum(ekBottom, 1)} J</span>
            </div>
            <button
              type="button"
              onClick={handleRecord}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-sky-600 px-4 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>রিডিং নিন</span>
            </button>
          </div>
        </div>
      </div>

      {/* Step 3 */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <PracticalStepHeader
          step={3}
          title="পর্যবেক্ষণ সারণি ও গ্রাফ"
          hint="h বনাম v² মূলবিন্দুগামী সরলরেখার ঢাল = 2g ≈ 19.6 m/s² যাচাই করুন।"
        />
        <div className="mb-3 flex items-center justify-between">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">পর্যবেক্ষণ ছক</h4>
          {rows.length > 0 && (
            <button
              type="button"
              onClick={() => setRows([])}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-xs font-medium text-rose-700 cursor-pointer dark:border-rose-800/60 dark:bg-rose-950/35 dark:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>পরিষ্কার</span>
            </button>
          )}
        </div>

        {rows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-400">
            ভিন্ন ভিন্ন উচ্চতা (যেমন 4, 8, 12, 16, 20 m) বেছে <strong>“রিডিং নিন”</strong> বাটনে ক্লিক করুন।
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[440px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  <th className="py-2 pr-2 font-semibold">ক্রম</th>
                  <th className="py-2 px-2 font-semibold">h (m)</th>
                  <th className="py-2 px-2 font-semibold">v (m/s)</th>
                  <th className="py-2 px-2 font-semibold">v² (m²/s²)</th>
                  <th className="py-2 px-2 font-semibold">Eₚ = Eₖ (J)</th>
                  <th className="py-2 pl-2 text-right font-semibold">মুছুন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums dark:divide-slate-800">
                {rows.map((r, i) => (
                  <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                    <td className="py-2 pr-2">{toBengaliNumber(i + 1)}</td>
                    <td className="py-2 px-2 font-semibold text-emerald-700 dark:text-emerald-300">{r.h}</td>
                    <td className="py-2 px-2">{formatNum(r.v, 2)}</td>
                    <td className="py-2 px-2 font-semibold text-sky-700 dark:text-sky-300">{formatNum(r.v2, 1)}</td>
                    <td className="py-2 px-2">{formatNum(r.ep, 1)}</td>
                    <td className="py-2 pl-2 text-right">
                      <button
                        type="button"
                        onClick={() => setRows((prev) => prev.filter((it) => it.id !== r.id))}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        aria-label="মুছুন"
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

        {/* h vs v² SVG graph */}
        <div className="mt-4 overflow-x-auto">
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="mx-auto block w-full min-w-[320px] max-w-[480px]">
            {[0, 5, 10, 15, 20].map((hv) => (
              <g key={hv}>
                <line x1={mapX(hv)} y1={padT} x2={mapX(hv)} y2={padT + plotH} stroke={isDark ? '#334155' : '#e2e8f0'} />
                <text x={mapX(hv)} y={padT + plotH + 14} textAnchor="middle" fontSize="9" fill={isDark ? '#94a3b8' : '#64748b'}>
                  {hv}
                </text>
              </g>
            ))}
            {[0, 100, 200, 300, 400].map((vv) => (
              <g key={vv}>
                <line x1={padL} y1={mapY(vv)} x2={padL + plotW} y2={mapY(vv)} stroke={isDark ? '#334155' : '#e2e8f0'} />
                <text x={padL - 7} y={mapY(vv) + 3} textAnchor="end" fontSize="9" fill={isDark ? '#94a3b8' : '#64748b'}>
                  {vv}
                </text>
              </g>
            ))}
            <line x1={padL} y1={padT + plotH} x2={padL + plotW} y2={padT + plotH} stroke={isDark ? '#94a3b8' : '#334155'} strokeWidth="1.5" />
            <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke={isDark ? '#94a3b8' : '#334155'} strokeWidth="1.5" />

            {/* Theoretical v² = 2gh */}
            <line
              x1={mapX(0)}
              y1={mapY(0)}
              x2={mapX(20)}
              y2={mapY(2 * G * 20)}
              stroke="#f59e0b"
              strokeWidth="2"
              strokeDasharray="5 4"
            />
            {rows.length >= 2 && (
              <polyline
                fill="none"
                stroke="#0284c7"
                strokeWidth="2"
                points={rows.map((r) => `${mapX(r.h)},${mapY(r.v2)}`).join(' ')}
              />
            )}
            {rows.map((r) => (
              <circle
                key={r.id}
                cx={mapX(r.h)}
                cy={mapY(r.v2)}
                r="4.5"
                fill="#0284c7"
                stroke={isDark ? '#0f172a' : '#fff'}
                strokeWidth="1.5"
              />
            ))}
            <text x={padL + plotW / 2} y={svgH - 8} textAnchor="middle" fontSize="10.5" fontWeight="600" fill={isDark ? '#e2e8f0' : '#1e293b'}>
              উচ্চতা h (m)
            </text>
            <text
              x={14}
              y={padT + plotH / 2}
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="600"
              fill={isDark ? '#e2e8f0' : '#1e293b'}
              transform={`rotate(-90 14 ${padT + plotH / 2})`}
            >
              v² (m²/s²)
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
      icon: Sparkles,
      title: 'রোলার কোস্টার ইঞ্জিনিয়ারিং',
      tag: 'যান্ত্রিক শক্তির সংরক্ষণ',
      accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'রোলার কোস্টারে শুধু প্রথম পাহাড়ে উঠতে মোটর লাগে। এরপর পুরো রাইড জুড়ে ইঞ্জিন ছাড়াই বিভব শক্তি গতিশক্তিতে রূপান্তরিত হয়ে রোমাঞ্চকর গতি দেয়—ঘর্ষণের ক্ষতি ধরেই পরের পাহাড়গুলো প্রথমটির চেয়ে ছোট রাখা হয়।',
    },
    {
      icon: Droplets,
      title: 'কাপ্তাই জলবিদ্যুৎ কেন্দ্র',
      tag: 'নবায়নযোগ্য শক্তি উৎপাদন',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'বাঁধে জমানো পানির বিপুল বিভব শক্তি (mgh) পাইপ দিয়ে নিচে নামার সময় গতিশক্তিতে রূপান্তরিত হয়ে টারবাইন ঘোরায়, আর জেনারেটর সেই যান্ত্রিক শক্তিকে সরাসরি বিদ্যুৎ শক্তিতে বদলে দেয়।',
    },
    {
      icon: Car,
      title: 'গাড়ির সাসপেনশন স্প্রিং',
      tag: 'হুকের সূত্র ও শক শোষণ',
      accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      desc: 'রাস্তার গর্ত বা স্পিডব্রেকারে গাড়ির চাকা ধাক্কা খেলে কয়েল স্প্রিং সংকুচিত হয়ে গতিশক্তিকে বিভব শক্তিতে (½kx²) সঞ্চয় করে এবং শক অ্যাবজর্বার তা ধীরে ধীরে তাপে রূপান্তরিত করে আরামদায়ক যাত্রা দেয়।',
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

export function WorkEnergySpringLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
