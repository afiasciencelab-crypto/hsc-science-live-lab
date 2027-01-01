import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Car,
  ChevronDown,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  Scissors,
  Target,
  Trophy,
  Waves,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { StickyCanvasShell } from '../components/StickyCanvasShell';
import { useProgress } from '../context/ProgressContext';
import { toBengaliNumber } from '../data/subjects';

const TWO_PI = Math.PI * 2;

const VISUAL_MODES = [
  { id: 'stone', label: 'সুতায় পাথর' },
  { id: 'car', label: 'বাঁকে গাড়ি' },
  { id: 'particle', label: 'কণা' },
];

function fmtNum(val, decimals = 2) {
  if (!Number.isFinite(val)) return '0';
  const r = Number(val.toFixed(decimals));
  return Object.is(r, -0) ? '0' : r.toString();
}

function fmtBn(val, decimals = 2) {
  return toBengaliNumber(fmtNum(val, decimals));
}

function useIsDarkMode() {
  const [isDark, setIsDark] = useState(
    () => typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );
  useEffect(() => {
    const root = document.documentElement;
    const obs = new MutationObserver(() => setIsDark(root.classList.contains('dark')));
    obs.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);
  return isDark;
}

function drawArrow2D(ctx, x1, y1, x2, y2, color, lineWidth = 2.6, label = '') {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 6) return;
  const ang = Math.atan2(dy, dx);
  const head = Math.min(11, Math.max(7, len * 0.28));

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2 - Math.cos(ang) * (head * 0.65), y2 - Math.sin(ang) * (head * 0.65));
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(ang - 0.42), y2 - head * Math.sin(ang - 0.42));
  ctx.lineTo(x2 - head * Math.cos(ang + 0.42), y2 - head * Math.sin(ang + 0.42));
  ctx.closePath();
  ctx.fill();

  if (label) {
    ctx.font = 'bold 12px IBM Plex Mono, Noto Sans Bengali, sans-serif';
    const nx = -Math.sin(ang) * 14;
    const ny = Math.cos(ang) * 14;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x1 + dx * 0.62 + nx, y1 + dy * 0.62 + ny);
  }
  ctx.restore();
}

function CircularMotionCanvas({
  radius,
  speed,
  omega,
  ac,
  fc,
  visualMode,
  showVel,
  showAcc,
  showForce,
  isPlaying,
  released,
  resetTick,
  isDark,
  onAngleTick,
}) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const stateRef = useRef({
    theta: 0.6,
    trail: [],
    relTime: 0,
    relX: 0,
    relY: 0,
    relVx: 0,
    relVy: 0,
    relTheta: 0,
    wasReleased: false,
    uiAccum: 0,
  });
  const propsRef = useRef({ radius, speed, omega, ac, fc, visualMode, showVel, showAcc, showForce, isPlaying, released, isDark, onAngleTick });

  useEffect(() => {
    propsRef.current = { radius, speed, omega, ac, fc, visualMode, showVel, showAcc, showForce, isPlaying, released, isDark, onAngleTick };
  }, [radius, speed, omega, ac, fc, visualMode, showVel, showAcc, showForce, isPlaying, released, isDark, onAngleTick]);

  useEffect(() => {
    stateRef.current = {
      theta: 0.6,
      trail: [],
      relTime: 0,
      relX: 0,
      relY: 0,
      relVx: 0,
      relVy: 0,
      relTheta: 0,
      wasReleased: false,
      uiAccum: 0,
    };
  }, [resetTick]);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let cssW = Math.max(280, wrapper.clientWidth || 360);
    let cssH = Math.max(280, wrapper.clientHeight || 330);

    const resize = () => {
      cssW = Math.max(280, wrapper.clientWidth || 360);
      cssH = Math.max(280, wrapper.clientHeight || 330);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(wrapper);

    let rafId = 0;
    let lastTs = 0;

    const render = (ts) => {
      const p = propsRef.current;
      const st = stateRef.current;
      const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
      lastTs = ts;

      // Capture exact release position & tangent velocity the instant string is cut
      if (p.released && !st.wasReleased) {
        st.wasReleased = true;
        st.relTime = 0;
        st.relTheta = st.theta;
        st.relX = p.radius * Math.cos(st.theta);
        st.relY = p.radius * Math.sin(st.theta);
        // Counter-clockwise tangent velocity in math coordinates (x right, y up)
        st.relVx = -p.speed * Math.sin(st.theta);
        st.relVy = p.speed * Math.cos(st.theta);
        st.trail = [{ x: st.relX, y: st.relY }];
      } else if (!p.released && st.wasReleased) {
        st.wasReleased = false;
        st.trail = [];
      }

      if (p.isPlaying) {
        if (!st.wasReleased) {
          st.theta = (st.theta + p.omega * dt) % TWO_PI;
          st.trail.push({ x: p.radius * Math.cos(st.theta), y: p.radius * Math.sin(st.theta) });
          if (st.trail.length > 36) st.trail.shift();
        } else {
          st.relTime = Math.min(4.0, st.relTime + dt);
          const nx = st.relX + st.relVx * st.relTime;
          const ny = st.relY + st.relVy * st.relTime;
          st.trail.push({ x: nx, y: ny });
          if (st.trail.length > 52) st.trail.shift();
        }
      }

      st.uiAccum += dt;
      if (st.uiAccum >= 0.08) {
        st.uiAccum = 0;
        p.onAngleTick?.(st.theta);
      }

      const bg = p.isDark ? '#0b1220' : '#f8fafc';
      const gridCol = p.isDark ? 'rgba(148,163,184,0.12)' : 'rgba(148,163,184,0.28)';
      const axisCol = p.isDark ? 'rgba(148,163,184,0.42)' : 'rgba(71,85,105,0.42)';
      const trackCol = p.isDark ? 'rgba(56,189,248,0.45)' : 'rgba(2,132,199,0.42)';
      const textCol = p.isDark ? '#e2e8f0' : '#1e293b';

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, cssW, cssH);

      const cx = cssW * 0.5;
      const cy = cssH * 0.52;
      const maxPixR = Math.min(cssW, cssH) * 0.36;
      const pxPerM = maxPixR / 10.5;
      const drawR = Math.max(24, p.radius * pxPerM);

      // Subtle Cartesian grid
      const gridStep = Math.max(24, Math.round(pxPerM * 2));
      ctx.strokeStyle = gridCol;
      ctx.lineWidth = 1;
      for (let gx = cx % gridStep; gx < cssW; gx += gridStep) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, cssH);
        ctx.stroke();
      }
      for (let gy = cy % gridStep; gy < cssH; gy += gridStep) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(cssW, gy);
        ctx.stroke();
      }

      // Axes through center O
      ctx.strokeStyle = axisCol;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(16, cy);
      ctx.lineTo(cssW - 16, cy);
      ctx.moveTo(cx, 16);
      ctx.lineTo(cx, cssH - 16);
      ctx.stroke();

      // Road track styling when in 'car' mode
      if (p.visualMode === 'car') {
        ctx.save();
        ctx.strokeStyle = p.isDark ? '#1e293b' : '#cbd5e1';
        ctx.lineWidth = 24;
        ctx.beginPath();
        ctx.arc(cx, cy, drawR, 0, TWO_PI);
        ctx.stroke();
        ctx.restore();
      }

      // Circular orbit guide ring
      ctx.save();
      ctx.strokeStyle = trackCol;
      ctx.lineWidth = 2;
      ctx.setLineDash(p.visualMode === 'car' ? [8, 6] : []);
      ctx.beginPath();
      ctx.arc(cx, cy, drawR, 0, TWO_PI);
      ctx.stroke();
      ctx.restore();

      // Center O angular displacement sector arc
      if (!st.wasReleased) {
        ctx.save();
        ctx.fillStyle = p.isDark ? 'rgba(56,189,248,0.12)' : 'rgba(14,165,233,0.11)';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, Math.min(34, drawR * 0.48), 0, -st.theta, true);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.min(34, drawR * 0.48), 0, -st.theta, true);
        ctx.stroke();
        ctx.restore();
      }

      // Convert math (x right, y up) to canvas screen coords
      const toScreenX = (mx) => cx + mx * pxPerM;
      const toScreenY = (my) => cy - my * pxPerM;

      // Motion strobe trail
      if (st.trail.length > 1) {
        ctx.save();
        for (let i = 1; i < st.trail.length; i += 1) {
          const frac = i / st.trail.length;
          ctx.strokeStyle = st.wasReleased
            ? `rgba(249,115,22,${(frac * 0.85).toFixed(2)})`
            : `rgba(16,185,129,${(frac * 0.6).toFixed(2)})`;
          ctx.lineWidth = 1.5 + frac * 2.2;
          ctx.beginPath();
          ctx.moveTo(toScreenX(st.trail[i - 1].x), toScreenY(st.trail[i - 1].y));
          ctx.lineTo(toScreenX(st.trail[i].x), toScreenY(st.trail[i].y));
          ctx.stroke();
        }
        ctx.restore();
      }

      // Active object math position
      const curX = st.wasReleased ? st.relX + st.relVx * st.relTime : p.radius * Math.cos(st.theta);
      const curY = st.wasReleased ? st.relY + st.relVy * st.relTime : p.radius * Math.sin(st.theta);
      const bx = toScreenX(curX);
      const by = toScreenY(curY);

      // Dashed straight tangent reference line if string was cut
      if (st.wasReleased) {
        const rsx = toScreenX(st.relX);
        const rsy = toScreenY(st.relY);
        const vNorm = Math.max(1e-4, Math.hypot(st.relVx, st.relVy));
        const ux = st.relVx / vNorm;
        const uy = -st.relVy / vNorm;
        ctx.save();
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(rsx - ux * 20, rsy - uy * 20);
        ctx.lineTo(rsx + ux * 180, rsy + uy * 180);
        ctx.stroke();
        ctx.restore();

        // Release point marker dot
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(rsx, rsy, 4.5, 0, TWO_PI);
        ctx.fill();
      } else {
        // Tether string / radius line
        ctx.save();
        ctx.strokeStyle = p.fc > 60 ? '#e11d48' : p.isDark ? '#cbd5e1' : '#334155';
        ctx.lineWidth = p.fc > 60 ? 2.6 : 2.1;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(bx, by);
        ctx.stroke();
        ctx.restore();

        // Radius label
        const midX = (cx + bx) * 0.5;
        const midY = (cy + by) * 0.5;
        ctx.fillStyle = textCol;
        ctx.font = 'bold 11px IBM Plex Mono, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`r = ${fmtBn(p.radius, 1)}m`, midX + Math.sin(st.theta) * 14, midY + Math.cos(st.theta) * 14);
      }

      // Draw right-angle square indicator between v and a_c when orbiting
      if (!st.wasReleased && p.showVel && p.showAcc) {
        const sq = 11;
        const rx = -Math.cos(st.theta);
        const ry = Math.sin(st.theta); // inward screen dir
        const tx = -Math.sin(st.theta);
        const ty = -Math.cos(st.theta); // ccw tangent screen dir
        ctx.save();
        ctx.strokeStyle = p.isDark ? '#fbbf24' : '#d97706';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(bx + rx * sq, by + ry * sq);
        ctx.lineTo(bx + (rx + tx) * sq, by + (ry + ty) * sq);
        ctx.lineTo(bx + tx * sq, by + ty * sq);
        ctx.stroke();
        ctx.restore();
      }

      // Center pivot hub
      ctx.fillStyle = p.isDark ? '#38bdf8' : '#0284c7';
      ctx.beginPath();
      ctx.arc(cx, cy, 5.5, 0, TWO_PI);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx, cy, 2, 0, TWO_PI);
      ctx.fill();
      ctx.fillStyle = textCol;
      ctx.font = 'bold 11px IBM Plex Mono, sans-serif';
      ctx.fillText('O', cx - 12, cy + 14);

      // Moving body sprite (stone / car / particle)
      ctx.save();
      ctx.translate(bx, by);
      const headingAngle = st.wasReleased
        ? Math.atan2(-st.relVy, st.relVx)
        : -(st.theta + Math.PI * 0.5);
      ctx.rotate(headingAngle);
      if (p.visualMode === 'car') {
        ctx.fillStyle = '#0284c7';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(-13, -7.5, 26, 15, 5);
        ctx.fill();
        ctx.stroke();
        // Windshield
        ctx.fillStyle = '#bae6fd';
        ctx.fillRect(3, -5, 5, 10);
      } else {
        ctx.fillStyle = st.wasReleased ? '#f97316' : p.visualMode === 'stone' ? '#475569' : '#0ea5e9';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, p.visualMode === 'stone' ? 10 : 8.5, 0, TWO_PI);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      // Vector arrows emanating from the moving body
      const vLen = Math.min(72, Math.max(22, p.speed * 3.1));
      const aLen = Math.min(68, Math.max(18, Math.sqrt(Math.max(0.1, p.ac)) * 9.5));
      const fLen = Math.min(62, Math.max(16, Math.sqrt(Math.max(0.1, p.fc)) * 6.2));

      if (p.showVel) {
        const vxU = st.wasReleased ? st.relVx / Math.max(1e-4, Math.hypot(st.relVx, st.relVy)) : -Math.sin(st.theta);
        const vyU = st.wasReleased ? -st.relVy / Math.max(1e-4, Math.hypot(st.relVx, st.relVy)) : -Math.cos(st.theta);
        drawArrow2D(ctx, bx, by, bx + vxU * vLen, by + vyU * vLen, '#10b981', 2.8, 'v⃗');
      }

      if (!st.wasReleased && p.showAcc) {
        const axU = -Math.cos(st.theta);
        const ayU = Math.sin(st.theta);
        drawArrow2D(ctx, bx, by, bx + axU * aLen, by + ayU * aLen, '#f43f5e', 2.6, 'aᶜ');
      }

      if (!st.wasReleased && p.showForce) {
        const fxU = -Math.cos(st.theta);
        const fyU = Math.sin(st.theta);
        drawArrow2D(ctx, bx, by, bx + fxU * fLen, by + fyU * fLen, '#f59e0b', 1.9, '');
      }

      // Top corner badge
      ctx.fillStyle = p.isDark ? 'rgba(15,23,42,0.88)' : 'rgba(255,255,255,0.92)';
      ctx.strokeStyle = p.isDark ? 'rgba(148,163,184,0.28)' : 'rgba(148,163,184,0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(10, 10, st.wasReleased ? 196 : 148, 28, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = st.wasReleased ? '#ea580c' : p.isDark ? '#38bdf8' : '#0369a1';
      ctx.font = 'bold 11.5px Noto Sans Bengali, IBM Plex Mono, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        st.wasReleased ? 'স্পর্শক বরাবর সরলরৈখিক গতি!' : `θ = ${fmtBn((st.theta * 180) / Math.PI, 0)}°  (∠v⃗, aᶜ = ৯০°)`,
        18,
        24
      );

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, []);

  return (
    <div ref={wrapperRef} className="relative h-[290px] w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 sm:h-[360px]">
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="২ডি সুষম বৃত্তাকার গতি সিমুলেশন" />
    </div>
  );
}

/* ========================================================
   SIMULATION TAB
   ======================================================== */
function SimulationTab({ controlMode, setControlMode, radius, setRadius, vInput, setVInput, wInput, setWInput, mass, setMass }) {
  const isDark = useIsDarkMode();
  const { awardQuizXp } = useProgress();
  const awardedRef = useRef(false);

  const [visualMode, setVisualMode] = useState('stone');
  const [showVel, setShowVel] = useState(true);
  const [showAcc, setShowAcc] = useState(true);
  const [showForce, setShowForce] = useState(false);
  const [isPlaying, setIsPlaying] = useState(true);
  const [released, setReleased] = useState(false);
  const [resetTick, setResetTick] = useState(0);
  const [angleRad, setAngleRad] = useState(0.6);
  const [xpWon, setXpWon] = useState(false);
  const [note, setNote] = useState('');

  const metrics = useMemo(() => {
    const speed = controlMode === 'v' ? vInput : wInput * radius;
    const omega = controlMode === 'v' ? vInput / radius : wInput;
    const ac = controlMode === 'v' ? (vInput * vInput) / radius : wInput * wInput * radius;
    const fc = mass * ac;
    const period = omega > 1e-4 ? TWO_PI / omega : 0;
    const freq = period > 1e-4 ? 1 / period : 0;
    return { speed, omega, ac, fc, period, freq };
  }, [controlMode, vInput, wInput, radius, mass]);

  const isChallengeHit = Math.abs(metrics.speed - 10) <= 0.35 && Math.abs(metrics.ac - 25) <= 0.9;

  const verifyChallenge = () => {
    if (isChallengeHit) {
      if (!awardedRef.current) {
        awardedRef.current = true;
        setXpWon(true);
        awardQuizXp();
      }
      setNote(`চমৎকার! v = ${fmtBn(metrics.speed, 1)} m/s ও r = ${fmtBn(radius, 1)} m এর জন্য aᶜ = ${fmtBn(metrics.ac, 1)} m/s²!`);
    } else {
      setNote(
        `বর্তমান v = ${fmtBn(metrics.speed, 1)} m/s এবং aᶜ = ${fmtBn(metrics.ac, 1)} m/s²। v = ১০ m/s ও r = ৪.০ m সাজিয়ে আবার যাচাই করুন!`
      );
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
        {VISUAL_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setVisualMode(m.id)}
            className={`min-h-[40px] rounded-xl px-2 py-1.5 text-xs font-bold transition-colors ${
              visualMode === m.id
                ? 'bg-sky-600 text-white shadow-md'
                : 'glass-subtle text-slate-700 hover:bg-sky-50 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <GuidedBanner text="সুষম বৃত্তাকার পথে দ্রুতি স্থির থাকলেও প্রতি মুহূর্তে বেগের দিক পাল্টায়, তাই সব সময় কেন্দ্রমুখী ত্বরণ (aᶜ) থাকে। 'সুতা ছিঁড়ে দিন!' চেপে দেখুন বস্তুটি কোন পথে ছুটে যায়!" />

      <StickyCanvasShell title="২ডি সুষম বৃত্তাকার গতি ও কেন্দ্রমুখী ত্বরণ">
        <CircularMotionCanvas
          radius={radius}
          speed={metrics.speed}
          omega={metrics.omega}
          ac={metrics.ac}
          fc={metrics.fc}
          visualMode={visualMode}
          showVel={showVel}
          showAcc={showAcc}
          showForce={showForce}
          isPlaying={isPlaying}
          released={released}
          resetTick={resetTick}
          isDark={isDark}
          onAngleTick={setAngleRad}
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white hover:bg-emerald-700"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isPlaying ? 'থামান' : 'চালান'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (released) {
                  setReleased(false);
                  setResetTick((r) => r + 1);
                  setIsPlaying(true);
                } else {
                  setReleased(true);
                  setIsPlaying(true);
                }
              }}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold text-white transition-colors ${
                released ? 'bg-sky-600 hover:bg-sky-700' : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              <Scissors className="h-3.5 w-3.5" />
              <span>{released ? 'পুনরায় বাঁধুন' : 'সুতা ছিঁড়ে দিন!'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setReleased(false);
                setResetTick((r) => r + 1);
                setIsPlaying(true);
              }}
              className="glass-subtle inline-flex min-h-[38px] items-center justify-center rounded-xl px-2.5 text-slate-700 dark:text-slate-200"
              aria-label="রিসেট"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setShowVel((v) => !v)}
              className={`min-h-[32px] rounded-lg px-2.5 ${showVel ? 'bg-emerald-600 text-white' : 'glass-subtle text-slate-600 dark:text-slate-300'}`}
            >
              বেগ (v⃗)
            </button>
            <button
              type="button"
              onClick={() => setShowAcc((v) => !v)}
              className={`min-h-[32px] rounded-lg px-2.5 ${showAcc ? 'bg-rose-600 text-white' : 'glass-subtle text-slate-600 dark:text-slate-300'}`}
            >
              ত্বরণ (aᶜ)
            </button>
            <button
              type="button"
              onClick={() => setShowForce((v) => !v)}
              className={`min-h-[32px] rounded-lg px-2.5 ${showForce ? 'bg-amber-500 text-white' : 'glass-subtle text-slate-600 dark:text-slate-300'}`}
            >
              বল (Fᶜ)
            </button>
          </div>
        </div>

        {released && (
          <div className="rounded-xl border border-orange-300 bg-orange-50 px-3 py-2 text-xs font-medium text-orange-900 dark:border-orange-800/70 dark:bg-orange-950/35 dark:text-orange-200">
            কেন্দ্রমুখী বল হঠাৎ শূন্য হওয়ায় বস্তুটি কেন্দ্রের বাইরে না গিয়ে, ঠিক ছেঁড়ার মুহূর্তের <strong>স্পর্শক বরাবর সরলপথে</strong> ছুটে গেছে!
          </div>
        )}

        {!released && metrics.fc > 80 && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/35 dark:text-rose-200">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>উচ্চ কেন্দ্রমুখী টান ({fmtBn(metrics.fc, 1)} N)! সুতা যেকোনো সময় ছিঁড়ে যেতে পারে।</span>
          </div>
        )}

        {/* 6 Live Metric Cards */}
        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6 sm:gap-2">
          <div className="glass-subtle rounded-xl px-2 py-2 text-center">
            <p className="text-[10px] text-slate-500 dark:text-slate-400">দ্রুতি (v)</p>
            <p className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">{fmtBn(metrics.speed, 1)} m/s</p>
          </div>
          <div className="glass-subtle rounded-xl px-2 py-2 text-center">
            <p className="text-[10px] text-slate-500 dark:text-slate-400">কৌণিক বেগ (ω)</p>
            <p className="font-mono text-xs font-bold text-sky-600 dark:text-sky-400">{fmtBn(metrics.omega, 2)} rad/s</p>
          </div>
          <div className="glass-subtle rounded-xl px-2 py-2 text-center">
            <p className="text-[10px] text-slate-500 dark:text-slate-400">ত্বরণ (aᶜ)</p>
            <p className="font-mono text-xs font-bold text-rose-600 dark:text-rose-400">{fmtBn(metrics.ac, 1)} m/s²</p>
          </div>
          <div className="glass-subtle rounded-xl px-2 py-2 text-center">
            <p className="text-[10px] text-slate-500 dark:text-slate-400">বল (Fᶜ)</p>
            <p className="font-mono text-xs font-bold text-amber-600 dark:text-amber-400">{fmtBn(metrics.fc, 1)} N</p>
          </div>
          <div className="glass-subtle rounded-xl px-2 py-2 text-center">
            <p className="text-[10px] text-slate-500 dark:text-slate-400">পর্যায়কাল (T)</p>
            <p className="font-mono text-xs font-bold text-violet-600 dark:text-violet-400">{fmtBn(metrics.period, 2)} s</p>
          </div>
          <div className="glass-subtle rounded-xl px-2 py-2 text-center">
            <p className="text-[10px] text-slate-500 dark:text-slate-400">কম্পাঙ্ক (f)</p>
            <p className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">{fmtBn(metrics.freq, 2)} Hz</p>
          </div>
        </div>
      </StickyCanvasShell>

      {/* Sliders & v/w Control Switcher */}
      <div className="glass-card space-y-4 rounded-2xl p-3.5">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setVInput(Number(Math.min(24, Math.max(2, metrics.speed)).toFixed(1)));
              setControlMode('v');
            }}
            className={`min-h-[38px] rounded-xl px-3 text-xs font-bold ${
              controlMode === 'v' ? 'bg-emerald-600 text-white shadow-sm' : 'glass-subtle text-slate-700 dark:text-slate-200'
            }`}
          >
            স্থির দ্রুতি (v) দিয়ে নিয়ন্ত্রণ
          </button>
          <button
            type="button"
            onClick={() => {
              setWInput(Number(Math.min(5, Math.max(0.5, metrics.omega)).toFixed(1)));
              setControlMode('w');
            }}
            className={`min-h-[38px] rounded-xl px-3 text-xs font-bold ${
              controlMode === 'w' ? 'bg-sky-600 text-white shadow-sm' : 'glass-subtle text-slate-700 dark:text-slate-200'
            }`}
          >
            স্থির কৌণিক বেগ (ω) দিয়ে নিয়ন্ত্রণ
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {controlMode === 'v' ? (
            <label className="block space-y-1">
              <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                <span>রৈখিক দ্রুতি (v)</span>
                <span className="font-mono text-emerald-600 dark:text-emerald-400">{fmtBn(vInput, 1)} m/s</span>
              </div>
              <input
                type="range"
                min={2}
                max={24}
                step={0.5}
                value={vInput}
                onChange={(e) => setVInput(Number(e.target.value))}
                className="h-2.5 w-full cursor-pointer accent-emerald-600"
              />
            </label>
          ) : (
            <label className="block space-y-1">
              <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                <span>কৌণিক বেগ (ω)</span>
                <span className="font-mono text-sky-600 dark:text-sky-400">{fmtBn(wInput, 1)} rad/s</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={5}
                step={0.1}
                value={wInput}
                onChange={(e) => setWInput(Number(e.target.value))}
                className="h-2.5 w-full cursor-pointer accent-sky-600"
              />
            </label>
          )}

          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>ব্যাসার্ধ (r)</span>
              <span className="font-mono text-rose-600 dark:text-rose-400">{fmtBn(radius, 1)} m</span>
            </div>
            <input
              type="range"
              min={1.0}
              max={10.0}
              step={0.5}
              value={radius}
              onChange={(e) => setRadius(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-rose-600"
            />
          </label>

          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>বস্তুর ভর (m)</span>
              <span className="font-mono text-amber-600 dark:text-amber-400">{fmtBn(mass, 1)} kg</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={10.0}
              step={0.5}
              value={mass}
              onChange={(e) => setMass(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-amber-500"
            />
          </label>
        </div>

        <FormulaRenderer
          latex={
            controlMode === 'v'
              ? `a_c = \\frac{v^2}{r} = \\frac{(${fmtNum(metrics.speed, 1)})^2}{${fmtNum(radius, 1)}} = ${fmtNum(metrics.ac, 2)}\\text{ m/s}^2`
              : `a_c = \\omega^2 r = (${fmtNum(metrics.omega, 2)})^2 \\times ${fmtNum(radius, 1)} = ${fmtNum(metrics.ac, 2)}\\text{ m/s}^2`
          }
          label={`বর্তমান কৌণিক সরণ θ = ${fmtBn((angleRad * 180) / Math.PI, 0)}°`}
        />
      </div>

      {/* Mini Lab Challenge (+20 XP) */}
      <div
        className={`flex flex-col gap-2.5 rounded-2xl border p-3.5 text-xs sm:flex-row sm:items-center sm:justify-between sm:text-sm ${
          xpWon || isChallengeHit
            ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/35 dark:text-emerald-200'
            : 'border-amber-200 bg-amber-50/80 text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/25 dark:text-amber-200'
        }`}
      >
        <div className="flex items-start gap-2.5">
          {xpWon ? <Trophy className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> : <Target className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />}
          <div>
            <p className="font-bold">
              {xpWon ? 'সাবাশ! কেন্দ্রমুখী ত্বরণ নির্ভুলভাবে মিলেছে (+20 XP অর্জিত)' : 'মিনি ল্যাব চ্যালেঞ্জ (+20 XP):'}
            </p>
            <p className="mt-0.5 text-xs">
              রৈখিক দ্রুতি <strong>v = ১০ m/s</strong> রেখে ব্যাসার্ধ <strong>r</strong> সাজান যাতে কেন্দ্রমুখী ত্বরণ ঠিক <strong>aᶜ = ২৫ m/s²</strong> হয়!
            </p>
            {note && <p className="mt-1 text-xs font-semibold text-sky-700 dark:text-sky-300">{note}</p>}
          </div>
        </div>
        <button
          type="button"
          onClick={verifyChallenge}
          className="min-h-[38px] shrink-0 rounded-xl border border-amber-300 bg-white px-3.5 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-200"
        >
          যাচাই করুন
        </button>
      </div>
    </div>
  );
}

/* ========================================================
   DERIVATION TAB
   ======================================================== */
function DerivationTab() {
  const steps = [
    {
      num: '১',
      title: 'কৌণিক বেগ ও রৈখিক দ্রুতি',
      note: 'এক পূর্ণ বৃত্তে (২π রেডিয়ান) ঘুরতে পর্যায়কাল T সময় লাগে, তাই পরিধি বরাবর রৈখিক দ্রুতি:',
      latex: '\\omega = \\frac{2\\pi}{T} = 2\\pi f, \\qquad v = \\frac{2\\pi r}{T} = \\omega r',
    },
    {
      num: '২',
      title: 'সদৃশ ত্রিভুজ থেকে কেন্দ্রমুখী ত্বরণ',
      note: 'ক্ষুদ্র কোণ Δθ এর জন্য বেগ পরিবর্তনের মান |Δv⃗| ≈ v Δθ এবং Δs ≈ r Δθ হওয়ায়:',
      latex: 'a_c = \\lim_{\\Delta t \\to 0} \\frac{|\\Delta\\vec{v}|}{\\Delta t} = v \\frac{d\\theta}{dt} = v\\omega',
    },
    {
      num: '৩',
      title: 'দুটি বিকল্প রূপ',
      note: 'v = ωr প্রতিস্থাপন করলে r ও v অথবা r ও ω অনুযায়ী ত্বরণের দুটি সমীকরণ পাওয়া যায়।',
      latex: 'a_c = \\frac{v^2}{r} = \\omega^2 r = 4\\pi^2 f^2 r',
    },
    {
      num: '৪',
      title: 'কেন্দ্রমুখী বল',
      note: 'নিউটনের দ্বিতীয় সূত্র অনুযায়ী কেন্দ্রমুখী ত্বরণ সৃষ্টি করতে কেন্দ্রের দিকে প্রয়োজনীয় বল:',
      latex: 'F_c = m a_c = \\frac{mv^2}{r} = m\\omega^2 r',
    },
  ];

  return (
    <div className="space-y-3">
      <FormulaRenderer
        latex={'a_c = \\frac{v^2}{r} = \\omega^2 r, \\qquad T = \\frac{1}{f} = \\frac{2\\pi}{\\omega}, \\qquad F_c = \\frac{mv^2}{r}'}
        label="সুষম বৃত্তাকার গতির মূল সূত্রাবলি"
      />
      <div className="space-y-3">
        {steps.map((s) => (
          <div key={s.num} className="glass-card rounded-2xl p-3.5">
            <div className="mb-1.5 flex items-center gap-2">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100 text-xs font-bold text-sky-700 dark:bg-sky-900/50 dark:text-sky-300">
                {s.num}
              </span>
              <h4 className="text-xs font-bold text-slate-900 dark:text-white sm:text-sm">{s.title}</h4>
            </div>
            <p className="mb-2 text-xs text-slate-600 dark:text-slate-300">{s.note}</p>
            <FormulaRenderer latex={s.latex} label="" className="py-2" />
          </div>
        ))}
      </div>
    </div>
  );
}

/* ========================================================
   WHY & HOW TAB
   ======================================================== */
function WhyHowTab() {
  const [openIdx, setOpenIdx] = useState(0);
  const items = [
    {
      q: 'সুষম দ্রুতিতে ঘোরার পরও বস্তুর ত্বরণ থাকে কেন?',
      a: 'বেগ একটি ভেক্টর রাশি — এর মান ও দিক উভয়ই আছে। সমদ্রুতিতে ঘুরলেও বৃত্তাকার পথের প্রতিটি বিন্দুতে বেগের দিক পাল্টে যায়। বেগের এই দিক পরিবর্তনের হারই হলো কেন্দ্রমুখী ত্বরণ।',
    },
    {
      q: 'সুতা হঠাৎ ছিঁড়ে গেলে পাথর কেন্দ্রের বাইরে না গিয়ে স্পর্শক বরাবর ছুটে যায় কেন?',
      a: 'বাইরের দিকে কোনো বাস্তব বল পাথরটিকে ঠেলে না! সুতা ছিঁড়ে গেলে কেন্দ্রমুখী বল শূন্য হয়ে যায় এবং নিউটনের প্রথম সূত্র (জড়তা) অনুযায়ী পাথরটি সেই মুহূর্তের স্পর্শক বেগে সরলপথে চলতে থাকে।',
    },
    {
      q: 'ব্যাসার্ধ (r) দ্বিগুণ করলে কেন্দ্রমুখী ত্বরণ বাড়ে নাকি কমে?',
      a: 'এটি কোন রাশি স্থির আছে তার ওপর নির্ভর করে! রৈখিক দ্রুতি (v) স্থির রাখলে aᶜ = v²/r অনুযায়ী ত্বরণ অর্ধেক হয়; আবার কৌণিক বেগ (ω) স্থির রাখলে aᶜ = ω²r অনুযায়ী ত্বরণ দ্বিগুণ হয়।',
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
              className="flex w-full items-center justify-between gap-3 p-4 text-left text-xs font-bold text-slate-900 dark:text-white sm:text-sm"
            >
              <span>{item.q}</span>
              <ChevronDown className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </button>
            {isOpen && (
              <div className="border-t border-slate-200/80 px-4 py-3 text-xs leading-relaxed text-slate-700 dark:border-white/10 dark:text-slate-300 sm:text-sm">
                {item.a}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ========================================================
   PRACTICAL TAB — a_c vs r (FIXED v vs FIXED ω) & a_c vs v
   ======================================================== */
function PracticalTab({ radius, vInput, wInput }) {
  const isDark = useIsDarkMode();
  const [graphMode, setGraphMode] = useState('radius');
  const w = 520;
  const h = 235;
  const padL = 54;
  const padR = 20;
  const padT = 22;
  const padB = 42;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const labelCol = isDark ? '#cbd5e1' : '#334155';
  const gridCol = isDark ? 'rgba(148,163,184,0.18)' : 'rgba(148,163,184,0.36)';

  const data = useMemo(() => {
    if (graphMode === 'radius') {
      const pts = [];
      for (let r = 1; r <= 10; r += 0.25) {
        pts.push({ x: r, acV: (vInput * vInput) / r, acW: wInput * wInput * r });
      }
      return { pts, maxX: 10, minX: 1 };
    }
    const pts = [];
    for (let v = 0; v <= 24; v += 1) {
      pts.push({ x: v, acV: (v * v) / radius, acW: 0 });
    }
    return { pts, maxX: 24, minX: 0 };
  }, [graphMode, radius, vInput, wInput]);

  const maxY = useMemo(() => {
    const raw = Math.max(
      10,
      ...data.pts.map((p) => (graphMode === 'radius' ? Math.max(p.acV, p.acW) : p.acV))
    );
    return Math.min(220, raw * 1.12);
  }, [data, graphMode]);

  const xOf = (val) => padL + ((val - data.minX) / (data.maxX - data.minX)) * plotW;
  const yOf = (val) => padT + ((maxY - Math.min(maxY, val)) / maxY) * plotH;

  const pathA = data.pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(p.x).toFixed(1)} ${yOf(p.acV).toFixed(1)}`).join(' ');
  const pathB =
    graphMode === 'radius'
      ? data.pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(p.x).toFixed(1)} ${yOf(p.acW).toFixed(1)}`).join(' ')
      : '';

  const tableRows = [1, 2, 4, 6, 8, 10].map((r) => ({
    r,
    acV: (vInput * vInput) / r,
    acW: wInput * wInput * r,
    tV: (TWO_PI * r) / vInput,
  }));

  return (
    <div className="space-y-4">
      <div className="glass-card space-y-3 rounded-2xl p-4">
        <PracticalStepHeader
          step={1}
          title={graphMode === 'radius' ? 'ব্যাসার্ধ (r) বনাম কেন্দ্রমুখী ত্বরণ (aᶜ)' : 'রৈখিক দ্রুতি (v) বনাম কেন্দ্রমুখী ত্বরণ (aᶜ)'}
          hint={
            graphMode === 'radius'
              ? 'স্থির v হলে ব্যাসার্ধ বাড়লে aᶜ কমে (ব্যস্তানুপাতিক), আর স্থির ω হলে aᶜ সমানুপাতে বাড়ে!'
              : 'দ্রুতি দ্বিগুণ করলে কেন্দ্রমুখী ত্বরণ চারগুণ (প্যারাবোলা) হয়ে যায়।'
          }
        />

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setGraphMode('radius')}
            className={`min-h-[36px] rounded-lg px-3 text-xs font-bold ${
              graphMode === 'radius' ? 'bg-sky-600 text-white' : 'glass-subtle text-slate-700 dark:text-slate-200'
            }`}
          >
            aᶜ বনাম r (তুলনা)
          </button>
          <button
            type="button"
            onClick={() => setGraphMode('speed')}
            className={`min-h-[36px] rounded-lg px-3 text-xs font-bold ${
              graphMode === 'speed' ? 'bg-emerald-600 text-white' : 'glass-subtle text-slate-700 dark:text-slate-200'
            }`}
          >
            aᶜ বনাম v (প্যারাবোলা)
          </button>
        </div>

        <div className="glass-subtle overflow-hidden rounded-xl p-2">
          <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full" role="img" aria-label="কেন্দ্রমুখী ত্বরণ লেখচিত্র">
            <rect x={padL} y={padT} width={plotW} height={plotH} rx={6} fill={isDark ? '#0f172a' : '#ffffff'} />
            {[0, 0.25, 0.5, 0.75, 1].map((f) => {
              const val = maxY * f;
              const y = yOf(val);
              return (
                <g key={f}>
                  <line x1={padL} x2={w - padR} y1={y} y2={y} stroke={gridCol} strokeWidth={1} />
                  <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill={labelCol} fontFamily="IBM Plex Mono, Noto Sans Bengali, sans-serif">
                    {fmtBn(val, 0)}
                  </text>
                </g>
              );
            })}
            {[0, 0.25, 0.5, 0.75, 1].map((f) => {
              const xv = data.minX + (data.maxX - data.minX) * f;
              return (
                <text key={f} x={xOf(xv)} y={h - padB + 16} textAnchor="middle" fontSize="10" fill={labelCol} fontFamily="IBM Plex Mono, Noto Sans Bengali, sans-serif">
                  {fmtBn(xv, 1)}
                </text>
              );
            })}

            <path d={pathA} fill="none" stroke="#10b981" strokeWidth={2.6} />
            {graphMode === 'radius' && <path d={pathB} fill="none" stroke="#0284c7" strokeWidth={2.6} strokeDasharray="6 3" />}

            <text x={padL + 10} y={padT + 14} fontSize="10" fontWeight="700" fill="#10b981">
              {graphMode === 'radius' ? `— স্থির v = ${fmtBn(vInput, 1)} m/s` : `— স্থির r = ${fmtBn(radius, 1)} m`}
            </text>
            {graphMode === 'radius' && (
              <text x={padL + 150} y={padT + 14} fontSize="10" fontWeight="700" fill="#0284c7">
                -- স্থির ω = {fmtBn(wInput, 1)} rad/s
              </text>
            )}

            <text x={padL + plotW * 0.5} y={h - 6} textAnchor="middle" fontSize="11" fontWeight="700" fill={labelCol} fontFamily="Noto Sans Bengali, sans-serif">
              {graphMode === 'radius' ? 'ব্যাসার্ধ r (m)' : 'রৈখিক দ্রুতি v (m/s)'}
            </text>
            <text
              x={15}
              y={padT + plotH * 0.5}
              textAnchor="middle"
              fontSize="11"
              fontWeight="700"
              fill={labelCol}
              transform={`rotate(-90 15 ${padT + plotH * 0.5})`}
              fontFamily="Noto Sans Bengali, sans-serif"
            >
              ত্বরণ aᶜ (m/s²)
            </text>
          </svg>
        </div>

        <PracticalStepHeader step={2} title="ব্যাসার্ধ ভেদে ত্বরণ ও পর্যায়কালের তুলনা" hint="v ও ω এর বর্তমান মান ব্যবহার করে গণনা করা হয়েছে।" />
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
          <table className="w-full min-w-[400px] border-collapse text-center text-xs">
            <thead className="bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              <tr>
                <th className="px-2 py-2 font-bold">r (m)</th>
                <th className="px-2 py-2 font-bold">aᶜ = v²/r</th>
                <th className="px-2 py-2 font-bold">aᶜ = ω²r</th>
                <th className="px-2 py-2 font-bold">পর্যায়কাল T (স্থির v)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 bg-white dark:divide-slate-700/70 dark:bg-slate-900">
              {tableRows.map((row) => (
                <tr key={row.r}>
                  <td className="px-2 py-2 font-mono text-slate-700 dark:text-slate-200">{fmtBn(row.r, 1)}</td>
                  <td className="px-2 py-2 font-mono text-emerald-600 dark:text-emerald-400">{fmtBn(row.acV, 2)} m/s²</td>
                  <td className="px-2 py-2 font-mono text-sky-600 dark:text-sky-400">{fmtBn(row.acW, 2)} m/s²</td>
                  <td className="px-2 py-2 font-mono text-violet-600 dark:text-violet-400">{fmtBn(row.tV, 2)} s</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ========================================================
   APPLICATION TAB
   ======================================================== */
function ApplicationTab() {
  const apps = [
    {
      icon: Car,
      title: 'সড়কের বাঁকে গাড়ির নিরাপদ ঘূর্ণন',
      latex: '\\frac{mv^2}{r} \\le \\mu mg',
      accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'রাস্তার বাঁকে ঘর্ষণ বল ও ব্যাংকিং কোণ গাড়িকে প্রয়োজনীয় কেন্দ্রমুখী বল জোগায় যাতে গাড়ি স্পর্শক বরাবর ছিটকে না পড়ে।',
    },
    {
      icon: Orbit,
      title: 'কৃত্রিম উপগ্রহের কক্ষপথ',
      latex: '\\frac{mv^2}{r} = \\frac{GMm}{r^2}',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'পৃথিবীর মহাকর্ষ বল উপগ্রহকে কেন্দ্রমুখী বল দেয়, যার ফলে উপগ্রহটি নিরবচ্ছিন্নভাবে সুষম বৃত্তাকার কক্ষপথে ঘুরতে থাকে।',
    },
    {
      icon: Waves,
      title: 'ওয়াশিং মেশিন ও সেন্ট্রিফিউজ',
      latex: 'F_c = 4\\pi^2 m f^2 r',
      accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      desc: 'অধিক কম্পাঙ্কে ঘোরানোর সময় ড্রামের ছিদ্র দিয়ে পানির ফোঁটাগুলো প্রয়োজনীয় কেন্দ্রমুখী বল না পেয়ে স্পর্শক বরাবর বেরিয়ে যায়।',
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {apps.map((app) => {
        const Icon = app.icon;
        return (
          <div key={app.title} className="glass-card flex flex-col gap-3 rounded-2xl p-4">
            <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${app.accent}`}>
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">{app.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">{app.desc}</p>
            </div>
            <div className="mt-auto">
              <FormulaRenderer latex={app.latex} label="" className="py-2" />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function UniformCircularMotionLab({ activeTab }) {
  const [controlMode, setControlMode] = useState('v');
  const [radius, setRadius] = useState(4.0);
  const [vInput, setVInput] = useState(8.0);
  const [wInput, setWInput] = useState(2.0);
  const [mass, setMass] = useState(2.0);

  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab radius={radius} vInput={vInput} wInput={wInput} />;
  if (activeTab === 'application') return <ApplicationTab />;
  return (
    <SimulationTab
      controlMode={controlMode}
      setControlMode={setControlMode}
      radius={radius}
      setRadius={setRadius}
      vInput={vInput}
      setVInput={setVInput}
      wInput={wInput}
      setWInput={setWInput}
      mass={mass}
      setMass={setMass}
    />
  );
}
