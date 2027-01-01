import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Columns2,
  Feather,
  Flame,
  Gauge,
  Globe,
  Pause,
  Play,
  Plus,
  Rocket,
  RotateCcw,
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

// Physical constants for iconic Iron Ball vs Bird Feather comparison
const BALL_SPEC = {
  mass: 2.0, // kg
  radius: 0.055, // m
  area: Math.PI * 0.055 * 0.055, // ~0.0095 m²
  cd: 0.47, // smooth sphere
};

const FEATHER_SPEC = {
  mass: 0.005, // 5 g
  area: 0.012, // effective flat area m²
  cd: 1.25, // bluff fluttering feather
};

const ENV_PRESETS = [
  { id: 'earth', label: 'পৃথিবী (বায়ু)', g: 9.8, rho: 1.225, hint: 'স্বাভাবিক বায়ুর চাপ (১.০০ atm)' },
  { id: 'vacuum', label: 'ভ্যাকুয়াম (শূন্যস্থান)', g: 9.8, rho: 0, hint: 'বায়ুশূন্য কাচের নল (০.০০ atm)' },
  { id: 'moon', label: 'চাঁদ (অ্যাপোলো ১৫)', g: 1.62, rho: 0, hint: 'বায়ুহীন ও কম অভিকর্ষ' },
  { id: 'mars', label: 'মঙ্গল গ্রহ', g: 3.72, rho: 0.02, hint: 'খুবই পাতলা বায়ুমণ্ডল' },
];

function formatNum(value, decimals = 2) {
  if (!Number.isFinite(value)) return '0';
  const rounded = Number(value.toFixed(decimals));
  return Object.is(rounded, -0) ? '0' : rounded.toString();
}

function fmtBn(value, decimals = 2) {
  return toBengaliNumber(formatNum(value, decimals));
}

function calcTerminalVelocity(spec, g, rho) {
  if (rho <= 1e-6) return Infinity;
  return Math.sqrt((2 * spec.mass * g) / (rho * spec.cd * spec.area));
}

function dragAccel(spec, v, rho) {
  if (rho <= 1e-6 || v === 0) return 0;
  const fd = 0.5 * rho * spec.cd * spec.area * v * v;
  return fd / spec.mass;
}

// Compute exact free-fall drop trajectory summary for analytical/practical tables
function simulateDropSummary(height, g, rho, spec) {
  if (rho <= 1e-6) {
    const t = Math.sqrt((2 * height) / g);
    return { t, vFinal: g * t, vt: Infinity };
  }
  const dt = 0.002;
  let y = 0;
  let v = 0;
  let t = 0;
  const vt = calcTerminalVelocity(spec, g, rho);
  while (y < height && t < 180) {
    const a = g - dragAccel(spec, v, rho);
    v += Math.max(0, a) * dt;
    y += v * dt;
    t += dt;
  }
  return { t, vFinal: v, vt };
}

function generateVTSeries(height, g, rho) {
  const dt = 0.02;
  const maxTime = Math.min(25, Math.max(3.5, Math.ceil(simulateDropSummary(height, g, rho, FEATHER_SPEC).t + 0.5)));
  const points = [];
  let yB = 0, vB = 0, landedB = false;
  let yF = 0, vF = 0, landedF = false;
  for (let t = 0; t <= maxTime; t += dt) {
    if (Math.round(t / dt) % 3 === 0 || t === 0) {
      points.push({ t, vB: landedB ? vB : vB, vF: landedF ? vF : vF, activeB: !landedB, activeF: !landedF });
    }
    if (!landedB) {
      const aB = g - dragAccel(BALL_SPEC, vB, rho);
      vB += Math.max(0, aB) * dt;
      yB += vB * dt;
      if (yB >= height) landedB = true;
    }
    if (!landedF) {
      const aF = g - dragAccel(FEATHER_SPEC, vF, rho);
      vF += Math.max(0, aF) * dt;
      yF += vF * dt;
      if (yF >= height) landedF = true;
    }
    if (landedB && landedF) {
      points.push({ t: t + dt, vB, vF, activeB: false, activeF: false });
      break;
    }
  }
  return points;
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

function createInitialSimState() {
  return {
    t: 0,
    ball: { y: 0, v: 0, a: 0, fd: 0, landed: false, landTime: null, impactV: 0, trail: [], ripple: 0 },
    feather: { y: 0, v: 0, a: 0, fd: 0, landed: false, landTime: null, impactV: 0, trail: [], ripple: 0 },
    lastTrailT: -1,
  };
}

function stepObject(obj, spec, height, g, rho, dt, tNow, recordTrail) {
  if (obj.landed) {
    obj.ripple = Math.min(1, obj.ripple + dt * 2.2);
    return;
  }
  const fDrag = 0.5 * rho * spec.cd * spec.area * obj.v * obj.v;
  const accel = Math.max(0, g - fDrag / spec.mass);
  obj.v += accel * dt;
  obj.y += obj.v * dt;
  obj.a = accel;
  obj.fd = fDrag;
  if (obj.y >= height) {
    obj.y = height;
    obj.landed = true;
    obj.landTime = tNow;
    obj.impactV = obj.v;
    obj.ripple = 0.01;
  }
  if (recordTrail) {
    obj.trail.push({ y: obj.y, t: tNow });
    if (obj.trail.length > 26) obj.trail.shift();
  }
}

function drawForceArrow(ctx, x, y, lenPx, down, color, label, isDark) {
  if (Math.abs(lenPx) < 4) return;
  const dir = down ? 1 : -1;
  const y2 = y + dir * Math.min(48, Math.max(10, lenPx));
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x, y2);
  ctx.lineTo(x - 4.5, y2 - dir * 7);
  ctx.lineTo(x + 4.5, y2 - dir * 7);
  ctx.closePath();
  ctx.fill();

  if (label) {
    ctx.font = '700 9.5px "IBM Plex Mono", "Noto Sans Bengali", sans-serif';
    ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 7, (y + y2) * 0.5);
  }
  ctx.restore();
}

function drawIronBall(ctx, cx, cy, r) {
  const grad = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.12, cx, cy, r);
  grad.addColorStop(0, '#94a3b8');
  grad.addColorStop(0.45, '#475569');
  grad.addColorStop(1, '#0f172a');
  ctx.save();
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(226,232,240,0.45)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

function drawFeather(ctx, cx, cy, tiltRad, size = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tiltRad);
  ctx.scale(size, size);

  // Soft plume body
  const plumeGrad = ctx.createLinearGradient(-16, -6, 16, 6);
  plumeGrad.addColorStop(0, '#f59e0b');
  plumeGrad.addColorStop(0.55, '#fef3c7');
  plumeGrad.addColorStop(1, '#e0f2fe');
  ctx.fillStyle = plumeGrad;
  ctx.beginPath();
  ctx.moveTo(-17, 1);
  ctx.quadraticCurveTo(-6, -11, 16, -1);
  ctx.quadraticCurveTo(-2, 10, -17, 1);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Central quill shaft
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-20, 2);
  ctx.quadraticCurveTo(-2, -1, 16, -1);
  ctx.stroke();

  ctx.restore();
}

function drawChamber({
  ctx,
  x,
  y,
  w,
  h,
  heightM,
  rho,
  g,
  state,
  title,
  showForces,
  showStrobe,
  particles,
  isDark,
  compact,
}) {
  const capH = 16;
  const innerTop = y + capH + 14;
  const innerBottom = y + h - capH - 12;
  const dropSpan = Math.max(80, innerBottom - innerTop - 16);
  const startY = innerTop + 6;
  const floorY = startY + dropSpan;

  const isVacuum = rho <= 0.001;

  // Glass tube backdrop
  const tubeGrad = ctx.createLinearGradient(x, y, x + w, y);
  if (isDark) {
    tubeGrad.addColorStop(0, isVacuum ? 'rgba(15,23,42,0.96)' : 'rgba(12,74,110,0.42)');
    tubeGrad.addColorStop(0.5, isVacuum ? 'rgba(30,41,59,0.72)' : 'rgba(15,23,42,0.72)');
    tubeGrad.addColorStop(1, isVacuum ? 'rgba(15,23,42,0.96)' : 'rgba(12,74,110,0.42)');
  } else {
    tubeGrad.addColorStop(0, isVacuum ? 'rgba(241,245,249,0.95)' : 'rgba(186,230,253,0.45)');
    tubeGrad.addColorStop(0.5, isVacuum ? 'rgba(255,255,255,0.95)' : 'rgba(240,249,255,0.85)');
    tubeGrad.addColorStop(1, isVacuum ? 'rgba(241,245,249,0.95)' : 'rgba(186,230,253,0.45)');
  }

  ctx.save();
  ctx.fillStyle = tubeGrad;
  ctx.beginPath();
  ctx.roundRect?.(x, y, w, h, 14);
  ctx.fill();

  // Glass reflection stripe
  ctx.fillStyle = isDark ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.65)';
  ctx.fillRect(x + 8, y + capH, 6, h - capH * 2);

  // Air molecules when ρ > 0
  if (!isVacuum && particles.length > 0) {
    const visibleCount = Math.min(particles.length, Math.max(8, Math.round((rho / 1.5) * particles.length)));
    ctx.fillStyle = isDark ? 'rgba(125,211,252,0.38)' : 'rgba(2,132,199,0.28)';
    for (let i = 0; i < visibleCount; i += 1) {
      const p = particles[i];
      const px = x + 16 + p.nx * (w - 32);
      const py = innerTop + ((p.ny + state.t * p.speed * 0.08) % 1) * (dropSpan + 6);
      ctx.beginPath();
      ctx.arc(px, py, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Height ruler ticks on left side
  const ticks = 4;
  ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.32)' : 'rgba(100,116,139,0.35)';
  ctx.fillStyle = isDark ? '#94a3b8' : '#475569';
  ctx.font = '600 9.5px "IBM Plex Mono", "Noto Sans Bengali", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= ticks; i += 1) {
    const frac = i / ticks;
    const ty = startY + frac * dropSpan;
    ctx.lineWidth = i === 0 || i === ticks ? 1.4 : 1;
    ctx.beginPath();
    ctx.moveTo(x + 4, ty);
    ctx.lineTo(x + (compact ? 11 : 15), ty);
    ctx.stroke();
    if (!compact || i === 0 || i === ticks || i === 2) {
      const labelM = Math.round(heightM * (1 - frac));
      ctx.fillText(`${toBengaliNumber(labelM)}m`, x + (compact ? 13 : 18), ty);
    }
  }

  // Metal top & bottom chamber caps
  const capGrad = ctx.createLinearGradient(x, y, x, y + capH);
  capGrad.addColorStop(0, isDark ? '#475569' : '#64748b');
  capGrad.addColorStop(1, isDark ? '#1e293b' : '#334155');
  ctx.fillStyle = capGrad;
  ctx.beginPath();
  ctx.roundRect?.(x, y, w, capH, [12, 12, 3, 3]);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect?.(x, y + h - capH, w, capH, [3, 3, 12, 12]);
  ctx.fill();

  // Floor contact line
  ctx.strokeStyle = isVacuum ? '#8b5cf6' : '#0ea5e9';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 12, floorY + 10);
  ctx.lineTo(x + w - 12, floorY + 10);
  ctx.stroke();

  // Title & pressure readout inside top cap
  ctx.fillStyle = '#f8fafc';
  ctx.font = `700 ${compact ? '10' : '11'}px "Noto Sans Bengali", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, x + w * 0.5, y + capH * 0.5 + 0.5);

  // Subtle glass border
  ctx.strokeStyle = isVacuum
    ? isDark
      ? 'rgba(167,139,250,0.55)'
      : 'rgba(139,92,246,0.5)'
    : isDark
    ? 'rgba(56,189,248,0.45)'
    : 'rgba(14,165,233,0.45)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect?.(x, y, w, h, 14);
  ctx.stroke();

  // X columns for Ball & Feather
  const ballX = x + w * (compact ? 0.36 : 0.38);
  const featherXBase = x + w * (compact ? 0.69 : 0.68);
  const ballY = startY + (state.ball.y / heightM) * dropSpan;
  const featherY = startY + (state.feather.y / heightM) * dropSpan;

  // Fluttering sway ONLY in air (ρ > 0.05) and while falling
  const swayAmp = isVacuum || state.feather.landed ? 0 : Math.min(1, rho / 1.2) * (compact ? 7 : 12);
  const featherSway = Math.sin(state.t * 4.2) * swayAmp;
  const featherTilt = isVacuum || state.feather.landed ? -0.22 : Math.sin(state.t * 4.2) * 0.32 - 0.1;
  const featherX = featherXBase + featherSway;

  // Strobe multi-exposure dots
  if (showStrobe) {
    state.ball.trail.forEach((pt, idx) => {
      const alpha = 0.14 + (idx / Math.max(1, state.ball.trail.length)) * 0.4;
      const py = startY + (pt.y / heightM) * dropSpan;
      ctx.fillStyle = isDark ? `rgba(148,163,184,${alpha})` : `rgba(51,65,85,${alpha})`;
      ctx.beginPath();
      ctx.arc(ballX, py, compact ? 3 : 4, 0, Math.PI * 2);
      ctx.fill();
    });

    state.feather.trail.forEach((pt, idx) => {
      const alpha = 0.14 + (idx / Math.max(1, state.feather.trail.length)) * 0.45;
      const py = startY + (pt.y / heightM) * dropSpan;
      const sx = featherXBase + (isVacuum ? 0 : Math.sin(pt.t * 4.2) * swayAmp);
      ctx.fillStyle = isDark ? `rgba(251,191,36,${alpha})` : `rgba(217,119,6,${alpha})`;
      ctx.beginPath();
      ctx.arc(sx, py, compact ? 2.5 : 3.2, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // Landing shockwave ripples
  if (state.ball.landed && state.ball.ripple < 1) {
    ctx.strokeStyle = `rgba(56,189,248,${1 - state.ball.ripple})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(ballX, floorY + 10, 10 + state.ball.ripple * 24, 3 + state.ball.ripple * 5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (state.feather.landed && state.feather.ripple < 1) {
    ctx.strokeStyle = `rgba(245,158,11,${1 - state.feather.ripple})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(featherX, floorY + 10, 10 + state.feather.ripple * 22, 3 + state.feather.ripple * 4, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Draw the two iconic objects
  const ballR = compact ? 9 : 11;
  drawIronBall(ctx, ballX, ballY, ballR);
  drawFeather(ctx, featherX, featherY, featherTilt, compact ? 0.8 : 0.98);

  // Live force vectors (mg down vs F_d up)
  if (showForces && state.t > 0.02 && !compact) {
    if (!state.ball.landed) {
      drawForceArrow(ctx, ballX - 18, ballY, 26, true, '#38bdf8', 'mg', isDark);
      const bRatio = state.ball.fd / (BALL_SPEC.mass * Math.max(0.5, g));
      if (bRatio > 0.02) {
        drawForceArrow(ctx, ballX + 18, ballY, bRatio * 26, false, '#f43f5e', 'Fd', isDark);
      }
    }
    if (!state.feather.landed) {
      drawForceArrow(ctx, featherX - 20, featherY, 24, true, '#f59e0b', 'mg', isDark);
      const fRatio = state.feather.fd / (FEATHER_SPEC.mass * Math.max(0.5, g));
      if (fRatio > 0.02) {
        drawForceArrow(ctx, featherX + 20, featherY, fRatio * 24, false, '#10b981', 'Fd', isDark);
      }
    }
  }

  // Tiny landing time badge inside bottom cap
  const ballTimeStr = state.ball.landTime !== null ? `${fmtBn(state.ball.landTime, 2)}s` : '—';
  const feathTimeStr = state.feather.landTime !== null ? `${fmtBn(state.feather.landTime, 2)}s` : '—';
  ctx.fillStyle = '#e2e8f0';
  ctx.font = `700 ${compact ? '9.2' : '10'}px "IBM Plex Mono", "Noto Sans Bengali", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(`বল: ${ballTimeStr}  |  পালক: ${feathTimeStr}`, x + w * 0.5, y + h - capH * 0.5 + 0.5);

  ctx.restore();
}

/* ========================================================
   MAIN FREE FALL CANVAS (SINGLE OR TWIN SIDE-BY-SIDE)
   ======================================================== */
function FreeFallCanvas({
  mode,
  height,
  g,
  rho,
  isPlaying,
  timeScale,
  showForces,
  showStrobe,
  resetTick,
  onTelemetry,
  isDark,
}) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const stateSingleRef = useRef(createInitialSimState());
  const stateAirRef = useRef(createInitialSimState());
  const stateVacRef = useRef(createInitialSimState());
  const lastSyncRef = useRef(0);
  const propsRef = useRef({ mode, height, g, rho, isPlaying, timeScale, showForces, showStrobe, onTelemetry, isDark });

  useEffect(() => {
    propsRef.current = { mode, height, g, rho, isPlaying, timeScale, showForces, showStrobe, onTelemetry, isDark };
  }, [mode, height, g, rho, isPlaying, timeScale, showForces, showStrobe, onTelemetry, isDark]);

  // Deterministic pseudo-random air molecules
  const particles = useMemo(() => {
    const arr = [];
    let seed = 42;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let i = 0; i < 42; i += 1) {
      arr.push({ nx: rand(), ny: rand(), r: 1.4 + rand() * 1.4, speed: 0.4 + rand() * 0.9 });
    }
    return arr;
  }, []);

  useEffect(() => {
    stateSingleRef.current = createInitialSimState();
    stateAirRef.current = createInitialSimState();
    stateVacRef.current = createInitialSimState();
    lastSyncRef.current = 0;
  }, [resetTick, height, g, rho, mode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return undefined;

    let rafId = 0;
    let lastTs = 0;

    const frame = (ts) => {
      const p = propsRef.current;
      const rawDt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0;
      lastTs = ts;

      if (p.isPlaying && rawDt > 0) {
        const scaledDt = rawDt * p.timeScale;
        const subSteps = 6;
        const subDt = scaledDt / subSteps;

        const stepPair = (st, chamberRho) => {
          if (st.ball.landed && st.feather.landed && st.ball.ripple >= 1 && st.feather.ripple >= 1) return;
          for (let i = 0; i < subSteps; i += 1) {
            st.t += subDt;
            const record = st.t - st.lastTrailT >= Math.max(0.18, p.height / 160);
            stepObject(st.ball, BALL_SPEC, p.height, p.g, chamberRho, subDt, st.t, record);
            stepObject(st.feather, FEATHER_SPEC, p.height, p.g, chamberRho, subDt, st.t, record);
            if (record) st.lastTrailT = st.t;
          }
        };

        if (p.mode === 'single') {
          stepPair(stateSingleRef.current, p.rho);
        } else {
          stepPair(stateAirRef.current, Math.max(0.3, p.rho));
          stepPair(stateVacRef.current, 0);
        }
      }

      // Throttled React HUD sync (~12 Hz)
      if (ts - lastSyncRef.current > 80) {
        lastSyncRef.current = ts;
        const src = p.mode === 'single' ? stateSingleRef.current : stateAirRef.current;
        const vac = stateVacRef.current;
        p.onTelemetry({
          t: src.t,
          vBall: src.ball.v,
          vFeather: src.feather.v,
          ballLand: src.ball.landTime,
          featherLand: src.feather.landTime,
          bothLanded:
            p.mode === 'single'
              ? src.ball.landed && src.feather.landed
              : src.ball.landed && src.feather.landed && vac.ball.landed && vac.feather.landed,
          vacBallLand: vac.ball.landTime,
          vacFeatherLand: vac.feather.landTime,
        });
      }

      // Resize canvas cleanly to wrapper
      const rect = wrapper.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(290, Math.round(rect.width));
      const h = Math.max(290, Math.round(rect.height));

      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.scale(dpr, dpr);

        ctx.fillStyle = p.isDark ? '#020617' : '#e2e8f0';
        ctx.fillRect(0, 0, w, h);

        const pad = 12;
        if (p.mode === 'single') {
          const chamberW = Math.min(w - pad * 2, 390);
          const chamberX = (w - chamberW) * 0.5;
          const chamberTitle =
            p.rho <= 0.001
              ? `ভ্যাকুয়াম চেম্বার (ρ = ০, g = ${fmtBn(p.g, 2)})`
              : `বায়ুসহ চেম্বার (ρ = ${fmtBn(p.rho, 2)} kg/m³, g = ${fmtBn(p.g, 2)})`;
          drawChamber({
            ctx,
            x: chamberX,
            y: pad,
            w: chamberW,
            h: h - pad * 2,
            heightM: p.height,
            rho: p.rho,
            g: p.g,
            state: stateSingleRef.current,
            title: chamberTitle,
            showForces: p.showForces,
            showStrobe: p.showStrobe,
            particles,
            isDark: p.isDark,
            compact: false,
          });
        } else {
          const gap = 10;
          const eachW = (w - pad * 2 - gap) * 0.5;
          const airRho = Math.max(0.3, p.rho);
          drawChamber({
            ctx,
            x: pad,
            y: pad,
            w: eachW,
            h: h - pad * 2,
            heightM: p.height,
            rho: airRho,
            g: p.g,
            state: stateAirRef.current,
            title: `বায়ু (ρ=${fmtBn(airRho, 2)})`,
            showForces: false,
            showStrobe: p.showStrobe,
            particles,
            isDark: p.isDark,
            compact: true,
          });
          drawChamber({
            ctx,
            x: pad + eachW + gap,
            y: pad,
            w: eachW,
            h: h - pad * 2,
            heightM: p.height,
            rho: 0,
            g: p.g,
            state: stateVacRef.current,
            title: 'ভ্যাকুয়াম (ρ=০)',
            showForces: false,
            showStrobe: p.showStrobe,
            particles: [],
            isDark: p.isDark,
            compact: true,
          });
        }

        ctx.restore();
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [particles]);

  return (
    <div
      ref={wrapperRef}
      className="glass-subtle sim-canvas-stage relative h-[300px] w-full overflow-hidden rounded-xl sm:h-[360px]"
    >
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="পড়ন্ত বস্তু: বায়ু বনাম ভ্যাকুয়াম সিমুলেশন" />
    </div>
  );
}

/* ========================================================
   SIMULATION TAB
   ======================================================== */
function SimulationTab() {
  const isDark = useIsDarkMode();
  const { awardQuizXp } = useProgress();
  const awardedRef = useRef(false);

  const [mode, setMode] = useState('single'); // 'single' | 'compare'
  const [height, setHeight] = useState(40);
  const [g, setG] = useState(9.8);
  const [rho, setRho] = useState(1.225);
  const [timeScale, setTimeScale] = useState(1);
  const [showForces, setShowForces] = useState(true);
  const [showStrobe, setShowStrobe] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [resetTick, setResetTick] = useState(0);
  const [challengeWon, setChallengeWon] = useState(false);

  const [telemetry, setTelemetry] = useState({
    t: 0,
    vBall: 0,
    vFeather: 0,
    ballLand: null,
    featherLand: null,
    bothLanded: false,
    vacBallLand: null,
    vacFeatherLand: null,
  });

  const deltaT =
    telemetry.ballLand !== null && telemetry.featherLand !== null
      ? Math.abs(telemetry.featherLand - telemetry.ballLand)
      : null;

  const isVacuumNow = rho <= 0.001;
  const challengeSuccess =
    mode === 'single' &&
    isVacuumNow &&
    height >= 20 &&
    telemetry.ballLand !== null &&
    telemetry.featherLand !== null &&
    deltaT !== null &&
    deltaT <= 0.05;

  useEffect(() => {
    if (challengeSuccess && !awardedRef.current) {
      awardedRef.current = true;
      setChallengeWon(true);
      awardQuizXp();
    }
  }, [challengeSuccess, awardQuizXp]);

  const vtFeather = calcTerminalVelocity(FEATHER_SPEC, g, rho);
  const vacuumTime = Math.sqrt((2 * height) / g);

  const handleReset = () => {
    setIsPlaying(false);
    setResetTick((r) => r + 1);
    setTelemetry({
      t: 0,
      vBall: 0,
      vFeather: 0,
      ballLand: null,
      featherLand: null,
      bothLanded: false,
      vacBallLand: null,
      vacFeatherLand: null,
    });
  };

  const handleDrop = () => {
    if (telemetry.bothLanded || telemetry.t > 0.01) {
      setResetTick((r) => r + 1);
      setIsPlaying(true);
    } else {
      setIsPlaying((prev) => !prev);
    }
  };

  const applyEnvPreset = (preset) => {
    setG(preset.g);
    setRho(preset.rho);
    setIsPlaying(false);
    setResetTick((r) => r + 1);
  };

  const summaryLatex = isVacuumNow
    ? `t = \\sqrt{\\frac{2h}{g}} = \\sqrt{\\frac{2\\times ${height}}{${formatNum(g, 2)}}} = ${formatNum(vacuumTime, 2)}\\text{ s}`
    : `v_{t,\\text{feather}} = \\sqrt{\\frac{2mg}{\\rho C_d A}} = ${formatNum(vtFeather, 2)}\\text{ m/s}`;

  return (
    <div className="space-y-4">
      {/* Compact mode toggle */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            setMode('single');
            setIsPlaying(false);
          }}
          className={`flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
            mode === 'single'
              ? 'bg-sky-600 text-white shadow-md'
              : 'glass-subtle text-slate-700 hover:bg-sky-50 dark:text-slate-200 dark:hover:bg-slate-800'
          }`}
        >
          <Feather className="h-4 w-4 shrink-0" />
          <span>একক চেম্বার</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('compare');
            setIsPlaying(false);
          }}
          className={`flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
            mode === 'compare'
              ? 'bg-sky-600 text-white shadow-md'
              : 'glass-subtle text-slate-700 hover:bg-sky-50 dark:text-slate-200 dark:hover:bg-slate-800'
          }`}
        >
          <Columns2 className="h-4 w-4 shrink-0" />
          <span>বায়ু বনাম ভ্যাকুয়াম</span>
        </button>
      </div>

      <GuidedBanner
        text={
          mode === 'single'
            ? 'প্রথমে পৃথিবীর বায়ুমণ্ডলে ছেড়ে দিয়ে লোহার বল ও পালকের সময়ের পার্থক্য দেখুন; এরপর ভ্যাকুয়াম নির্বাচন করে একই পরীক্ষা করুন!'
            : 'বাম নলে বায়ু এবং ডান নলে শূন্যস্থান—একসাথে ছেড়ে দিয়ে ৪টি বস্তুর গতির তুলনা সরাসরি দেখুন।'
        }
      />

      <StickyCanvasShell title={mode === 'single' ? 'পড়ন্ত বস্তুর চেম্বার' : 'বায়ু বনাম ভ্যাকুয়াম তুলনা'}>
        <FreeFallCanvas
          mode={mode}
          height={height}
          g={g}
          rho={rho}
          isPlaying={isPlaying}
          timeScale={timeScale}
          showForces={showForces}
          showStrobe={showStrobe}
          resetTick={resetTick}
          onTelemetry={setTelemetry}
          isDark={isDark}
        />

        {/* Primary drop/pause/reset controls right below canvas */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDrop}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-emerald-700"
            >
              {isPlaying && !telemetry.bothLanded ? (
                <>
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>আবার ছাড়ুন</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  <span>{telemetry.t > 0.01 ? 'পুনরায় ছেড়ে দিন' : 'ছেড়ে দিন'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              disabled={telemetry.bothLanded}
              className="glass-subtle inline-flex min-h-[40px] items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-200 disabled:opacity-50 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isPlaying ? 'থামান' : 'চালু'}</span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="glass-subtle inline-flex min-h-[40px] items-center justify-center rounded-xl px-2.5 text-slate-700 hover:bg-slate-200 dark:text-slate-200 dark:hover:bg-slate-700"
              aria-label="রিসেট"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-1">
            {[0.25, 0.5, 1].map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => setTimeScale(spd)}
                className={`min-h-[34px] rounded-lg px-2.5 text-[11px] font-bold transition-colors ${
                  timeScale === spd
                    ? 'bg-sky-600 text-white'
                    : 'glass-subtle text-slate-700 dark:text-slate-200'
                }`}
              >
                {toBengaliNumber(spd)}×
              </button>
            ))}
          </div>
        </div>

        {/* 4 compact KPI readouts */}
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2">
          <div className="glass-subtle rounded-xl px-2.5 py-2 text-center">
            <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">অতিবাহিত সময় (t)</p>
            <p className="mt-0.5 font-mono text-xs font-bold text-slate-900 dark:text-white sm:text-sm">
              {fmtBn(telemetry.t, 2)} s
            </p>
          </div>
          <div className="glass-subtle rounded-xl px-2.5 py-2 text-center">
            <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">লোহার বলের বেগ</p>
            <p className="mt-0.5 font-mono text-xs font-bold text-sky-600 dark:text-sky-400 sm:text-sm">
              {fmtBn(telemetry.vBall, 1)} m/s
            </p>
          </div>
          <div className="glass-subtle rounded-xl px-2.5 py-2 text-center">
            <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">পালকের বেগ</p>
            <p className="mt-0.5 font-mono text-xs font-bold text-amber-600 dark:text-amber-400 sm:text-sm">
              {fmtBn(telemetry.vFeather, 1)} m/s
            </p>
          </div>
          <div className="glass-subtle rounded-xl px-2.5 py-2 text-center">
            <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">সময়ের পার্থক্য (Δt)</p>
            <p
              className={`mt-0.5 font-mono text-xs font-bold sm:text-sm ${
                deltaT === null
                  ? 'text-slate-500 dark:text-slate-400'
                  : deltaT <= 0.05
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {deltaT === null ? '—' : deltaT <= 0.05 ? '০ s (একসাথে!)' : `${fmtBn(deltaT, 2)} s`}
            </p>
          </div>
        </div>
      </StickyCanvasShell>

      {/* Environment Presets & Sliders */}
      <div className="glass-card space-y-4 rounded-2xl p-3.5">
        <div className="flex flex-wrap gap-1.5">
          {ENV_PRESETS.map((env) => {
            const active = Math.abs(g - env.g) < 0.05 && Math.abs(rho - env.rho) < 0.005;
            return (
              <button
                key={env.id}
                type="button"
                onClick={() => applyEnvPreset(env)}
                className={`min-h-[36px] rounded-lg px-3 py-1 text-[11px] font-bold transition-colors ${
                  active
                    ? 'bg-violet-600 text-white shadow-sm'
                    : 'glass-subtle text-slate-700 hover:bg-violet-50 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                {env.label}
              </button>
            );
          })}
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>নলের উচ্চতা (h)</span>
              <span className="font-mono text-sky-600 dark:text-sky-400">{toBengaliNumber(height)} m</span>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              step={5}
              value={height}
              onChange={(e) => setHeight(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-sky-600"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>অভিকর্ষজ ত্বরণ (g)</span>
              <span className="font-mono text-emerald-600 dark:text-emerald-400">{fmtBn(g, 2)} m/s²</span>
            </div>
            <input
              type="range"
              min={1.62}
              max={24.8}
              step={0.1}
              value={g}
              onChange={(e) => setG(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-emerald-600"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>বায়ুর ঘনত্ব (ρ)</span>
              <span className="font-mono text-amber-600 dark:text-amber-400">
                {rho <= 0.001 ? '০ (ভ্যাকুয়াম)' : `${fmtBn(rho, 2)} kg/m³`}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={2}
              step={0.05}
              value={rho}
              onChange={(e) => setRho(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-amber-500"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowStrobe((s) => !s)}
            className={`min-h-[34px] rounded-lg px-3 text-[11px] font-bold transition-colors ${
              showStrobe
                ? 'bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-200'
                : 'glass-subtle text-slate-600 dark:text-slate-300'
            }`}
          >
            গতিপথের ছাপ (স্ট্রোব): {showStrobe ? 'চালু' : 'বন্ধ'}
          </button>
          {mode === 'single' && (
            <button
              type="button"
              onClick={() => setShowForces((s) => !s)}
              className={`min-h-[34px] rounded-lg px-3 text-[11px] font-bold transition-colors ${
                showForces
                  ? 'bg-amber-100 text-amber-900 dark:bg-amber-900/50 dark:text-amber-200'
                  : 'glass-subtle text-slate-600 dark:text-slate-300'
              }`}
            >
              বল তীর (mg ও Fd): {showForces ? 'চালু' : 'বন্ধ'}
            </button>
          )}
        </div>

        <FormulaRenderer
          latex={summaryLatex}
          label={isVacuumNow ? 'ভ্যাকুয়ামে পতনের সময়' : 'পালকের প্রান্তিক বেগ (Terminal Velocity)'}
        />
      </div>

      {/* Mini Lab Challenge (+20 XP) */}
      <div
        className={`flex flex-col gap-2.5 rounded-2xl border p-3.5 text-xs sm:flex-row sm:items-center sm:justify-between sm:text-sm ${
          challengeSuccess || challengeWon
            ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/35 dark:text-emerald-200'
            : 'border-amber-200 bg-amber-50/80 text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/25 dark:text-amber-200'
        }`}
      >
        <div className="flex items-start gap-2.5">
          {challengeSuccess || challengeWon ? (
            <Trophy className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <Target className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          )}
          <div>
            <p className="font-bold">
              {challengeWon
                ? 'অভিনন্দন! গ্যালিলিওর মুক্তপতন প্রমাণিত (+20 XP অর্জিত)'
                : 'মিনি ল্যাব চ্যালেঞ্জ (+20 XP):'}
            </p>
            <p className="mt-0.5 text-xs">
              একক চেম্বারে বায়ুর ঘনত্ব <strong>ρ = ০</strong> (ভ্যাকুয়াম) করে বল ও পালক ছেড়ে দিন যেন দুটোই একই সময়ে মাটিতে পৌঁছায়!
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setMode('single');
            setRho(0);
            setIsPlaying(false);
            setResetTick((r) => r + 1);
          }}
          className="min-h-[38px] shrink-0 rounded-xl border border-amber-300 bg-white px-3.5 py-1.5 text-xs font-bold text-amber-900 transition-colors hover:bg-amber-100 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-200"
        >
          ভ্যাকুয়াম প্রস্তুত করুন
        </button>
      </div>
    </div>
  );
}

/* ========================================================
   DERIVATION TAB (FORMULA)
   ======================================================== */
function DerivationTab() {
  const steps = [
    {
      num: '১',
      title: 'ভ্যাকুয়ামে মুক্তপতনের সমীকরণ (আদিবেগ u = ০)',
      note: 'বায়ুর বাধা না থাকলে সকল বস্তুর ত্বরণ সমান (g) এবং তা বস্তুর ভরের ওপর নির্ভর করে না।',
      latex: 'v = gt, \\qquad h = \\frac{1}{2}gt^2, \\qquad v^2 = 2gh',
    },
    {
      num: '২',
      title: 'বায়ুর বাধা বা ড্র্যাগ বল ও লব্ধি ত্বরণ',
      note: 'বস্তুর বেগ বাড়ার সাথে সাথে বিপরীতমুখী বায়ুর ঘর্ষণ বল বর্গ হারে বৃদ্ধি পায়।',
      latex: 'F_d = \\frac{1}{2}\\rho C_d A v^2 \\implies a = g - \\frac{F_d}{m}',
    },
    {
      num: '৩',
      title: 'প্রান্তিক বেগ (Terminal Velocity)',
      note: 'যখন বায়ুর বাধা ওজনের সমান হয় (F_d = mg), তখন ত্বরণ শূন্য হয় এবং বস্তু সমবেগে পড়তে থাকে।',
      latex: '\\frac{1}{2}\\rho C_d A v_t^2 = mg \\implies v_t = \\sqrt{\\frac{2mg}{\\rho C_d A}}',
    },
    {
      num: '৪',
      title: 'পতনের সময় ও গ্যালিলিওর অনুপাত',
      note: 'শূন্যস্থানে পতনের সময় কেবল উচ্চতা ও অভিকর্ষজ ত্বরণের ওপর নির্ভর করে।',
      latex: 't = \\sqrt{\\frac{2h}{g}} \\quad \\text{এবং} \\quad \\frac{h_1}{t_1^2} = \\frac{h_2}{t_2^2} = \\frac{g}{2}',
    },
  ];

  return (
    <div className="space-y-3">
      <FormulaRenderer
        latex={'t = \\sqrt{\\frac{2h}{g}}, \\qquad v_t = \\sqrt{\\frac{2mg}{\\rho C_d A}}'}
        label="মুক্তপতন ও প্রান্তিক বেগের মূল সূত্র"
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
      q: 'শূন্যস্থানে ভারী লোহার বল ও হালকা পালক একসাথে মাটিতে পড়ে কেন?',
      a: 'নিউটনের দ্বিতীয় সূত্র অনুযায়ী ত্বরণ a = F/m = (mg)/m = g। লোহার বলের ওপর টান বেশি হলেও তার ভর (জড়তা) বেশি; আর পালকের ভর কম বলে টানও কম। তাই বায়ুর বাধা না থাকলে উভয়ের ত্বরণ ঠিক একই (g) হয়।',
    },
    {
      q: 'বাতাসে পালক দেরিতে পড়ে কেন এবং প্রান্তিক বেগ কী?',
      a: 'পালকের ভর খুবই কম কিন্তু ক্ষেত্রফল তুলনামূলক বেশি। ফলে সামান্য বেগেই বায়ুর ঊর্ধ্বমুখী বাধা বল পালকের ওজনের সমান হয়ে যায়। এরপর আর ত্বরণ থাকে না—পালক ধীর সমবেগে (প্রান্তিক বেগে) নিচে নেমে আসে।',
    },
    {
      q: 'প্যারাসুট খুলে দিলে আরোহীর বেগ হঠাৎ কমে যায় কেন?',
      a: 'প্যারাসুট খুললে ক্ষেত্রফল (A) বহুগুণ বেড়ে যায়, ফলে বায়ুর ড্র্যাগ বল (F_d) মুহূর্তেই ওজনের চেয়ে বেশি হয়ে ঊর্ধ্বমুখী মন্দন সৃষ্টি করে। এতে প্রান্তিক বেগ নিরাপদ মাত্রায় নেমে আসে।',
    },
    {
      q: 'চাঁদে অ্যাপোলো ১৫ অভিযানে কী প্রমাণিত হয়েছিল?',
      a: '১৯৭১ সালে মহাকাশচারী ডেভিড স্কট চাঁদের বায়ুহীন পৃষ্ঠে একটি হাতুড়ি ও একটি বাজপাখির পালক একসাথে ছেড়ে দেন। পৃথিবীর চেয়ে ৬ গুণ কম অভিকর্ষে ধীরগতিতে হলেও দুটি বস্তু ঠিক একই মুহূর্তে মাটি স্পর্শ করে।',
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
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-slate-500 transition-transform duration-200 dark:text-slate-400 ${
                  isOpen ? 'rotate-180' : ''
                }`}
              />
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
   PRACTICAL TAB — INTERACTIVE v-t & h-t² GRAPH LAB
   ======================================================== */
const INITIAL_HEIGHT_SAMPLES = [10, 20, 30, 40, 60];

function FreeFallGraphSvg({ chartMode, height, g, rho, rows, isDark }) {
  const w = 520;
  const h = 235;
  const padL = 56;
  const padR = 20;
  const padT = 22;
  const padB = 42;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const axisCol = isDark ? '#94a3b8' : '#475569';
  const gridCol = isDark ? 'rgba(148,163,184,0.18)' : 'rgba(148,163,184,0.36)';
  const labelCol = isDark ? '#cbd5e1' : '#334155';

  const vtSeries = useMemo(() => generateVTSeries(height, g, rho), [height, g, rho]);

  if (chartMode === 'vt') {
    const maxT = Math.max(2, vtSeries[vtSeries.length - 1]?.t || 4);
    const maxV = Math.max(10, ...vtSeries.map((p) => Math.max(p.vB, p.vF))) * 1.12;
    const xOf = (t) => padL + (t / maxT) * plotW;
    const yOf = (v) => padT + ((maxV - v) / maxV) * plotH;

    const ballPath = vtSeries
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xOf(pt.t).toFixed(1)} ${yOf(pt.vB).toFixed(1)}`)
      .join(' ');
    const featherPath = vtSeries
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xOf(pt.t).toFixed(1)} ${yOf(pt.vF).toFixed(1)}`)
      .join(' ');

    return (
      <div className="glass-subtle overflow-hidden rounded-xl p-2 sm:p-3">
        <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full" role="img" aria-label="বেগ বনাম সময় লেখচিত্র">
          <rect x={padL} y={padT} width={plotW} height={plotH} rx={6} fill={isDark ? '#0f172a' : '#ffffff'} />

          {[0, 0.25, 0.5, 0.75, 1].map((f) => {
            const v = maxV * f;
            const y = yOf(v);
            return (
              <g key={f}>
                <line x1={padL} x2={w - padR} y1={y} y2={y} stroke={f === 0 ? axisCol : gridCol} strokeWidth={f === 0 ? 1.5 : 1} />
                <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill={labelCol} fontFamily="IBM Plex Mono, Noto Sans Bengali, sans-serif">
                  {fmtBn(v, 0)}
                </text>
              </g>
            );
          })}

          {[0, 0.25, 0.5, 0.75, 1].map((f) => {
            const t = maxT * f;
            const x = xOf(t);
            return (
              <g key={f}>
                <line x1={x} x2={x} y1={padT} y2={h - padB} stroke={f === 0 ? axisCol : gridCol} strokeWidth={f === 0 ? 1.5 : 1} />
                <text x={x} y={h - padB + 16} textAnchor="middle" fontSize="10" fill={labelCol} fontFamily="IBM Plex Mono, Noto Sans Bengali, sans-serif">
                  {fmtBn(t, 1)}
                </text>
              </g>
            );
          })}

          <path d={ballPath} fill="none" stroke={isDark ? '#38bdf8' : '#0284c7'} strokeWidth={2.6} />
          <path d={featherPath} fill="none" stroke="#f59e0b" strokeWidth={2.6} strokeDasharray={rho <= 0.001 ? '6 4' : undefined} />

          {/* Legend */}
          <rect x={padL + 10} y={padT + 8} width={150} height={38} rx={6} fill={isDark ? 'rgba(15,23,42,0.88)' : 'rgba(248,250,252,0.92)'} stroke={gridCol} />
          <line x1={padL + 18} x2={padL + 38} y1={padT + 20} y2={padT + 20} stroke={isDark ? '#38bdf8' : '#0284c7'} strokeWidth={2.5} />
          <text x={padL + 44} y={padT + 23} fontSize="10" fontWeight="700" fill={labelCol} fontFamily="Noto Sans Bengali, sans-serif">লোহার বল</text>
          <line x1={padL + 18} x2={padL + 38} y1={padT + 35} y2={padT + 35} stroke="#f59e0b" strokeWidth={2.5} />
          <text x={padL + 44} y={padT + 38} fontSize="10" fontWeight="700" fill={labelCol} fontFamily="Noto Sans Bengali, sans-serif">
            {rho <= 0.001 ? 'পালক (একই রেখা!)' : 'পালক (প্রান্তিক বেগ)'}
          </text>

          <text x={padL + plotW * 0.5} y={h - 6} textAnchor="middle" fontSize="11" fontWeight="700" fill={labelCol} fontFamily="Noto Sans Bengali, sans-serif">
            সময় t (সেকেন্ড)
          </text>
          <text x={15} y={padT + plotH * 0.5} textAnchor="middle" fontSize="11" fontWeight="700" fill={labelCol} transform={`rotate(-90 15 ${padT + plotH * 0.5})`} fontFamily="Noto Sans Bengali, sans-serif">
            বেগ v (m/s)
          </text>
        </svg>
      </div>
    );
  }

  // h vs t² linear verification graph (slope = g/2)
  const maxH = Math.max(20, height, ...rows.map((r) => r.h)) * 1.1;
  const maxT2 = Math.max(4, (2 * maxH) / Math.max(1, g));
  const xOf = (t2) => padL + (t2 / maxT2) * plotW;
  const yOf = (hVal) => padT + ((maxH - hVal) / maxH) * plotH;

  return (
    <div className="glass-subtle overflow-hidden rounded-xl p-2 sm:p-3">
      <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full" role="img" aria-label="উচ্চতা বনাম সময়ের বর্গ লেখচিত্র">
        <rect x={padL} y={padT} width={plotW} height={plotH} rx={6} fill={isDark ? '#0f172a' : '#ffffff'} />

        {[0, 0.25, 0.5, 0.75, 1].map((f) => {
          const val = maxH * f;
          const y = yOf(val);
          return (
            <g key={f}>
              <line x1={padL} x2={w - padR} y1={y} y2={y} stroke={f === 0 ? axisCol : gridCol} strokeWidth={f === 0 ? 1.5 : 1} />
              <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill={labelCol} fontFamily="IBM Plex Mono, Noto Sans Bengali, sans-serif">
                {fmtBn(val, 0)}
              </text>
            </g>
          );
        })}

        {[0, 0.25, 0.5, 0.75, 1].map((f) => {
          const val = maxT2 * f;
          const x = xOf(val);
          return (
            <g key={f}>
              <line x1={x} x2={x} y1={padT} y2={h - padB} stroke={f === 0 ? axisCol : gridCol} strokeWidth={f === 0 ? 1.5 : 1} />
              <text x={x} y={h - padB + 16} textAnchor="middle" fontSize="10" fill={labelCol} fontFamily="IBM Plex Mono, Noto Sans Bengali, sans-serif">
                {fmtBn(val, 1)}
              </text>
            </g>
          );
        })}

        {/* Theoretical vacuum straight line h = (g/2) t² */}
        <line
          x1={xOf(0)}
          y1={yOf(0)}
          x2={xOf(Math.min(maxT2, (2 * maxH) / g))}
          y2={yOf(Math.min(maxH, 0.5 * g * maxT2))}
          stroke={isDark ? '#38bdf8' : '#0284c7'}
          strokeWidth={2.2}
          strokeDasharray="6 4"
        />

        {/* Recorded data points */}
        {rows.map((r) => (
          <circle
            key={r.id}
            cx={xOf(Math.min(maxT2, r.tBall * r.tBall))}
            cy={yOf(r.h)}
            r={5}
            fill="#10b981"
            stroke="#ffffff"
            strokeWidth={1.6}
          />
        ))}

        <text x={padL + plotW * 0.5} y={h - 6} textAnchor="middle" fontSize="11" fontWeight="700" fill={labelCol} fontFamily="Noto Sans Bengali, sans-serif">
          সময়ের বর্গ t² (s²)
        </text>
        <text x={15} y={padT + plotH * 0.5} textAnchor="middle" fontSize="11" fontWeight="700" fill={labelCol} transform={`rotate(-90 15 ${padT + plotH * 0.5})`} fontFamily="Noto Sans Bengali, sans-serif">
          উচ্চতা h (m)
        </text>
      </svg>
    </div>
  );
}

function PracticalTab() {
  const isDark = useIsDarkMode();
  const [height, setHeight] = useState(40);
  const [g, setG] = useState(9.8);
  const [rho, setRho] = useState(1.225);
  const [chartMode, setChartMode] = useState('vt'); // 'vt' | 'ht2'
  const [rows, setRows] = useState(() =>
    INITIAL_HEIGHT_SAMPLES.slice(0, 3).map((hVal, i) => {
      const b = simulateDropSummary(hVal, 9.8, 1.225, BALL_SPEC);
      const f = simulateDropSummary(hVal, 9.8, 1.225, FEATHER_SPEC);
      return { id: `init-${i}`, h: hVal, rho: 1.225, tBall: b.t, tFeather: f.t, gEst: (2 * hVal) / (b.t * b.t) };
    })
  );

  const addReading = () => {
    const b = simulateDropSummary(height, g, rho, BALL_SPEC);
    const f = simulateDropSummary(height, g, rho, FEATHER_SPEC);
    setRows((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random()}`, h: height, rho, tBall: b.t, tFeather: f.t, gEst: (2 * height) / (b.t * b.t) },
    ]);
  };

  const loadFullSample = () => {
    setRows(
      INITIAL_HEIGHT_SAMPLES.map((hVal, i) => {
        const b = simulateDropSummary(hVal, g, rho, BALL_SPEC);
        const f = simulateDropSummary(hVal, g, rho, FEATHER_SPEC);
        return { id: `full-${i}-${Date.now()}`, h: hVal, rho, tBall: b.t, tFeather: f.t, gEst: (2 * hVal) / (b.t * b.t) };
      })
    );
  };

  return (
    <div className="space-y-4">
      <div className="glass-card space-y-4 rounded-2xl p-4">
        <PracticalStepHeader
          step={1}
          title="বিভিন্ন উচ্চতায় পড়ার সময় রেকর্ড করুন"
          hint="উচ্চতা, অভিকর্ষজ ত্বরণ ও বায়ুর ঘনত্ব বদলে পাঠ যোগ করুন এবং g = 2h/t² যাচাই করুন।"
        />

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>উচ্চতা (h)</span>
              <span className="font-mono text-sky-600 dark:text-sky-400">{toBengaliNumber(height)} m</span>
            </div>
            <input type="range" min={10} max={100} step={5} value={height} onChange={(e) => setHeight(Number(e.target.value))} className="h-2.5 w-full cursor-pointer accent-sky-600" />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>ত্বরণ (g)</span>
              <span className="font-mono text-emerald-600 dark:text-emerald-400">{fmtBn(g, 2)} m/s²</span>
            </div>
            <input type="range" min={1.62} max={24.8} step={0.1} value={g} onChange={(e) => setG(Number(e.target.value))} className="h-2.5 w-full cursor-pointer accent-emerald-600" />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>বায়ুর ঘনত্ব (ρ)</span>
              <span className="font-mono text-amber-600 dark:text-amber-400">{rho <= 0.001 ? '০' : fmtBn(rho, 2)}</span>
            </div>
            <input type="range" min={0} max={2} step={0.05} value={rho} onChange={(e) => setRho(Number(e.target.value))} className="h-2.5 w-full cursor-pointer accent-amber-500" />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setRho(0)}
              className={`min-h-[34px] rounded-lg px-2.5 text-[11px] font-bold ${
                rho <= 0.001 ? 'bg-violet-600 text-white' : 'glass-subtle text-slate-700 dark:text-slate-200'
              }`}
            >
              ভ্যাকুয়াম
            </button>
            <button
              type="button"
              onClick={() => setRho(1.225)}
              className={`min-h-[34px] rounded-lg px-2.5 text-[11px] font-bold ${
                rho > 0.001 ? 'bg-sky-600 text-white' : 'glass-subtle text-slate-700 dark:text-slate-200'
              }`}
            >
              পৃথিবীর বায়ু
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={addReading}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>পাঠ যোগ করুন</span>
            </button>
            <button
              type="button"
              onClick={loadFullSample}
              className="glass-subtle min-h-[36px] rounded-xl px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              পূর্ণ নমুনা
            </button>
            <button
              type="button"
              onClick={() => setRows([])}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/30 dark:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>মুছুন</span>
            </button>
          </div>
        </div>
      </div>

      <div className="glass-card space-y-3 rounded-2xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <PracticalStepHeader
            step={2}
            title={chartMode === 'vt' ? 'বেগ বনাম সময় (v–t) লেখচিত্র' : 'উচ্চতা বনাম সময়ের বর্গ (h–t²) লেখচিত্র'}
            hint={
              chartMode === 'vt'
                ? 'বায়ুতে পালকের রেখাটি প্রান্তিক বেগে এসে সমতল হয়ে যায়, কিন্তু ভ্যাকুয়ামে দুটি রেখাই একসাথে বাড়ে।'
                : 'ভ্যাকুয়ামে h বনাম t² লেখচিত্র একটি মূলবিন্দুগামী সরলরেখা, যার ঢাল g/2।'
            }
          />
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setChartMode('vt')}
              className={`min-h-[34px] rounded-lg px-3 text-[11px] font-bold ${
                chartMode === 'vt' ? 'bg-sky-600 text-white' : 'glass-subtle text-slate-700 dark:text-slate-200'
              }`}
            >
              v–t কার্ভ
            </button>
            <button
              type="button"
              onClick={() => setChartMode('ht2')}
              className={`min-h-[34px] rounded-lg px-3 text-[11px] font-bold ${
                chartMode === 'ht2' ? 'bg-emerald-600 text-white' : 'glass-subtle text-slate-700 dark:text-slate-200'
              }`}
            >
              h–t² রেখা
            </button>
          </div>
        </div>

        <FreeFallGraphSvg chartMode={chartMode} height={height} g={g} rho={rho} rows={rows} isDark={isDark} />

        <div className="overflow-x-auto rounded-xl border border-slate-200/80 dark:border-white/10">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100/90 text-[11px] font-bold text-slate-700 dark:bg-slate-800/80 dark:text-slate-200">
              <tr>
                <th className="px-2.5 py-2">ক্রম</th>
                <th className="px-2.5 py-2">উচ্চতা (m)</th>
                <th className="px-2.5 py-2">পরিবেশ</th>
                <th className="px-2.5 py-2">বল (s)</th>
                <th className="px-2.5 py-2">পালক (s)</th>
                <th className="px-2.5 py-2">নির্ণীত g</th>
                <th className="px-2.5 py-2 text-right">মুছুন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-5 text-center text-slate-500 dark:text-slate-400">
                    এখনও কোনো পাঠ নেই। উপরের বোতামে ক্লিক করে পাঠ যোগ করুন।
                  </td>
                </tr>
              ) : (
                rows.map((r, idx) => (
                  <tr key={r.id} className="bg-white/60 dark:bg-slate-900/40">
                    <td className="px-2.5 py-2 font-mono">{toBengaliNumber(idx + 1)}</td>
                    <td className="px-2.5 py-2 font-mono">{toBengaliNumber(r.h)}</td>
                    <td className="px-2.5 py-2">{r.rho <= 0.001 ? 'ভ্যাকুয়াম' : 'বায়ুসহ'}</td>
                    <td className="px-2.5 py-2 font-mono font-bold text-sky-600 dark:text-sky-400">{fmtBn(r.tBall, 2)}</td>
                    <td className="px-2.5 py-2 font-mono font-bold text-amber-600 dark:text-amber-400">{fmtBn(r.tFeather, 2)}</td>
                    <td className="px-2.5 py-2 font-mono">{fmtBn(r.gEst, 2)}</td>
                    <td className="px-2.5 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => setRows((prev) => prev.filter((item) => item.id !== r.id))}
                        className="inline-flex rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                        aria-label="পাঠ মুছুন"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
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
      icon: Globe,
      title: 'অ্যাপোলো ১৫ ও ভ্যাকুয়াম পরীক্ষা',
      latex: 'a_{\\text{ball}} = a_{\\text{feather}} = g',
      accent: 'bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300',
      desc: 'চাঁদের বায়ুশূন্য পরিবেশে হাতুড়ি ও পালক একসাথে ছেড়ে গ্যালিলিওর সূত্রটি সরাসরি মানুষের চোখে প্রমাণ করা হয়।',
    },
    {
      icon: Wind,
      title: 'প্যারাসুট ও প্রান্তিক বেগ',
      latex: 'v_t = \\sqrt{\\frac{2mg}{\\rho C_d A}}',
      accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'স্কাইডাইভারের প্যারাসুট বড় ক্ষেত্রফল তৈরি করে বায়ুর বাধা বাড়ায়, ফলে নামার গতি নিরাপদ সীমায় নেমে আসে।',
    },
    {
      icon: Flame,
      title: 'উল্কাপিণ্ড ও মহাকাশযান পুনঃপ্রবেশ',
      latex: 'F_d = \\frac{1}{2}\\rho C_d A v^2',
      accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      desc: 'পৃথিবীর বায়ুমণ্ডলে তীব্র গতিতে প্রবেশ করলে প্রচণ্ড ড্র্যাগ বল ও ঘর্ষণে প্রচুর তাপ উৎপন্ন হয়।',
    },
  ];

  return (
    <div className="space-y-4">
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

      <div className="glass-card flex items-start gap-3 rounded-2xl p-4 text-xs text-slate-700 dark:text-slate-300">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
          <Rocket className="h-4 w-4" />
        </div>
        <div>
          <p className="font-bold text-slate-900 dark:text-white">মজার তথ্য: বৃষ্টির ফোঁটা কেন বুলেট হয় না?</p>
          <p className="mt-1 leading-relaxed">
            কয়েক কিলোমিটার উপর থেকে পড়া বৃষ্টির ফোঁটা বায়ুশূন্য স্থানে থাকলে ভয়াবহ গতিতে আঘাত করত। কিন্তু বায়ুর বাধা থাকায় প্রতিটি ফোঁটা মাত্র ৭–৯ m/s প্রান্তিক বেগে নিরীহভাবে মাটিতে পড়ে।
          </p>
        </div>
      </div>
    </div>
  );
}

export function FreeFallLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
