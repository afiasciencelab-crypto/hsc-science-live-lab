import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CarFront,
  ChevronDown,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  Siren,
  Target,
  Trash2,
  Trophy,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { StickyCanvasShell } from '../components/StickyCanvasShell';
import { useProgress } from '../context/ProgressContext';
import { toBengaliNumber } from '../data/subjects';

function formatNum(value, decimals = 2) {
  if (!Number.isFinite(value)) return '0';
  const rounded = Number(value.toFixed(decimals));
  return Object.is(rounded, -0) ? '0' : rounded.toString();
}

function fmtBn(value, decimals = 2) {
  return toBengaliNumber(formatNum(value, decimals));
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

/* ========================================================
   ANALYTICAL KINEMATICS SOLVERS
   ======================================================== */
function solvePoliceChase({ d, up, ap, vt, at }) {
  // x_p(t) = up*t + 0.5*ap*t^2
  // x_t(t) = d + vt*t + 0.5*at*t^2
  // Diff: 0.5*(ap-at)*t^2 + (up-vt)*t - d = 0
  const A = 0.5 * (ap - at);
  const B = up - vt;
  const C = -d;

  if (Math.abs(A) < 1e-6) {
    if (B > 1e-6) {
      const t = d / B;
      return {
        canCatch: true,
        roots: [t],
        tCatch: t,
        xCatch: up * t + 0.5 * ap * t * t,
        minGap: 0,
        tMinGap: t,
      };
    }
    return {
      canCatch: false,
      roots: [],
      tCatch: null,
      xCatch: null,
      minGap: d,
      tMinGap: 0,
    };
  }

  const disc = B * B - 4 * A * C;
  if (disc < 0) {
    // Closest approach happens when relative velocity = 0: 2At + B = 0
    const tCrit = Math.max(0, -B / (2 * A));
    const gapCrit = d + vt * tCrit + 0.5 * at * tCrit * tCrit - (up * tCrit + 0.5 * ap * tCrit * tCrit);
    return {
      canCatch: false,
      roots: [],
      tCatch: null,
      xCatch: null,
      minGap: Math.max(0, gapCrit),
      tMinGap: tCrit,
    };
  }

  const sqrtD = Math.sqrt(disc);
  const r1 = (-B - sqrtD) / (2 * A);
  const r2 = (-B + sqrtD) / (2 * A);
  const roots = [r1, r2].filter((r) => r >= 0.001).sort((x, y) => x - y);

  if (roots.length === 0) {
    return {
      canCatch: false,
      roots: [],
      tCatch: null,
      xCatch: null,
      minGap: d,
      tMinGap: 0,
    };
  }

  const tCatch = roots[0];
  return {
    canCatch: true,
    roots,
    tCatch,
    xCatch: up * tCatch + 0.5 * ap * tCatch * tCatch,
    minGap: 0,
    tMinGap: tCatch,
  };
}

// Position of a car moving in a single forward direction with optional braking stop
function posWithStop(u, a, t) {
  if (a < 0) {
    const tStop = u / Math.abs(a);
    const tc = Math.min(t, tStop);
    const x = Math.max(0, u * tc + 0.5 * a * tc * tc);
    const v = t >= tStop ? 0 : Math.max(0, u + a * t);
    return { x, v, stopped: t >= tStop, tStop };
  }
  return { x: u * t + 0.5 * a * t * t, v: u + a * t, stopped: false, tStop: Infinity };
}

function solveHeadOn({ d, u1, a1, u2, a2 }) {
  const stop1 = a1 < 0 ? (u1 * u1) / (2 * Math.abs(a1)) : Infinity;
  const stop2 = a2 < 0 ? (u2 * u2) / (2 * Math.abs(a2)) : Infinity;
  const tStop1 = a1 < 0 ? u1 / Math.abs(a1) : Infinity;
  const tStop2 = a2 < 0 ? u2 / Math.abs(a2) : Infinity;

  if (stop1 + stop2 < d - 1e-4) {
    return {
      collides: false,
      tMeet: null,
      xMeet: null,
      stop1,
      stop2,
      finalGap: Math.max(0, d - stop1 - stop2),
      tEnd: Math.max(tStop1, tStop2),
    };
  }

  // Numerical high-precision search for exact meeting instant with stop clamping
  const dt = 0.005;
  for (let t = 0; t <= 120; t += dt) {
    const s1 = posWithStop(u1, a1, t);
    const s2 = posWithStop(u2, a2, t);
    if (s1.x + s2.x >= d) {
      return {
        collides: true,
        tMeet: t,
        xMeet: Math.min(d, s1.x),
        stop1,
        stop2,
        finalGap: 0,
        tEnd: t,
      };
    }
    if (s1.stopped && s2.stopped) break;
  }

  return {
    collides: false,
    tMeet: null,
    xMeet: null,
    stop1,
    stop2,
    finalGap: Math.max(0, d - (Number.isFinite(stop1) ? stop1 : 0) - (Number.isFinite(stop2) ? stop2 : 0)),
    tEnd: 15,
  };
}

/* ========================================================
   CANVAS VEHICLE DRAWING HELPERS
   ======================================================== */
function drawVehicle(ctx, x, y, facingRight, color, type, sirenPhase, braking) {
  ctx.save();
  ctx.translate(x, y);
  if (!facingRight) ctx.scale(-1, 1);

  const w = 48;
  const h = 16;

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 10, 22, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Headlight beam
  const beam = ctx.createLinearGradient(w * 0.5, -2, w * 0.5 + 32, -2);
  beam.addColorStop(0, type === 'police' ? 'rgba(254,249,195,0.45)' : 'rgba(254,243,199,0.28)');
  beam.addColorStop(1, 'rgba(254,249,195,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(w * 0.5 - 2, -6);
  ctx.lineTo(w * 0.5 + 32, -14);
  ctx.lineTo(w * 0.5 + 32, 6);
  ctx.lineTo(w * 0.5 - 2, 2);
  ctx.closePath();
  ctx.fill();

  // Body chassis
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect?.(-w * 0.5, -h * 0.5, w, h, [5, 7, 3, 3]);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Roof cabin
  ctx.fillStyle = type === 'police' ? '#f8fafc' : color;
  ctx.beginPath();
  ctx.moveTo(-14, -h * 0.5);
  ctx.lineTo(-9, -h * 0.5 - 10);
  ctx.lineTo(9, -h * 0.5 - 10);
  ctx.lineTo(15, -h * 0.5);
  ctx.closePath();
  ctx.fill();

  // Windshield glass
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(-11, -h * 0.5 - 1);
  ctx.lineTo(-7, -h * 0.5 - 8);
  ctx.lineTo(7, -h * 0.5 - 8);
  ctx.lineTo(12, -h * 0.5 - 1);
  ctx.closePath();
  ctx.fill();

  // Police stripe & alternating siren beacon
  if (type === 'police') {
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(-w * 0.48, -2, w * 0.96, 4);

    const isRed = Math.floor(sirenPhase * 8) % 2 === 0;
    ctx.fillStyle = isRed ? '#ef4444' : '#3b82f6';
    ctx.beginPath();
    ctx.roundRect?.(-4, -h * 0.5 - 14, 8, 4.5, 2);
    ctx.fill();

    // Subtle siren glow halo
    const glow = ctx.createRadialGradient(0, -h * 0.5 - 12, 1, 0, -h * 0.5 - 12, 18);
    glow.addColorStop(0, isRed ? 'rgba(239,68,68,0.55)' : 'rgba(59,130,246,0.55)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -h * 0.5 - 12, 18, 0, Math.PI * 2);
    ctx.fill();
  }

  // Brake light glow when decelerating
  if (braking) {
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-w * 0.5 - 2, -5, 4, 6);
    const bGlow = ctx.createRadialGradient(-w * 0.5 - 2, -2, 1, -w * 0.5 - 2, -2, 14);
    bGlow.addColorStop(0, 'rgba(239,68,68,0.65)');
    bGlow.addColorStop(1, 'rgba(239,68,68,0)');
    ctx.fillStyle = bGlow;
    ctx.beginPath();
    ctx.arc(-w * 0.5 - 2, -2, 14, 0, Math.PI * 2);
    ctx.fill();
  }

  // Wheels
  [-14, 14].forEach((wx) => {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(wx, h * 0.5 - 1, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(wx, h * 0.5 - 1, 2.5, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.restore();
}

function drawSpeedPill(ctx, cx, cy, text, bg, border, textColor) {
  ctx.save();
  ctx.font = '700 10px "IBM Plex Mono", "Noto Sans Bengali", sans-serif';
  const tw = ctx.measureText(text).width + 12;
  ctx.fillStyle = bg;
  ctx.strokeStyle = border;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect?.(cx - tw * 0.5, cy - 10, tw, 20, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, cy + 0.5);
  ctx.restore();
}

/* ========================================================
   INTERACTIVE HIGHWAY CHASE CANVAS
   ======================================================== */
function ChaseRoadCanvas({
  mode,
  policeParams,
  headOnParams,
  policeSol,
  headOnSol,
  isPlaying,
  timeScale,
  resetTick,
  onTelemetry,
  isDark,
}) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const simTimeRef = useRef(0);
  const lastSyncRef = useRef(0);
  const propsRef = useRef({ mode, policeParams, headOnParams, policeSol, headOnSol, isPlaying, timeScale, onTelemetry, isDark });

  useEffect(() => {
    propsRef.current = { mode, policeParams, headOnParams, policeSol, headOnSol, isPlaying, timeScale, onTelemetry, isDark };
  }, [mode, policeParams, headOnParams, policeSol, headOnSol, isPlaying, timeScale, onTelemetry, isDark]);

  useEffect(() => {
    simTimeRef.current = 0;
    lastSyncRef.current = 0;
  }, [resetTick, mode, policeParams, headOnParams]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return undefined;

    let rafId = 0;
    let lastTs = 0;

    const render = (ts) => {
      const p = propsRef.current;
      const rawDt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0;
      lastTs = ts;

      const tMax =
        p.mode === 'police'
          ? p.policeSol.canCatch
            ? p.policeSol.tCatch
            : Math.max(12, p.policeSol.tMinGap + 4)
          : p.headOnSol.tEnd;

      if (p.isPlaying && rawDt > 0) {
        simTimeRef.current = Math.min(tMax, simTimeRef.current + rawDt * p.timeScale);
      }

      const t = simTimeRef.current;

      // Compute instantaneous positions & velocities
      let x1 = 0, v1 = 0, x2 = 0, v2 = 0, finished = false, eventType = '';
      if (p.mode === 'police') {
        const { d, up, ap, vt, at } = p.policeParams;
        x1 = up * t + 0.5 * ap * t * t;
        v1 = up + ap * t;
        x2 = d + vt * t + 0.5 * at * t * t;
        v2 = vt + at * t;
        if (t >= tMax - 0.001) {
          finished = true;
          eventType = p.policeSol.canCatch ? 'caught' : 'escaped';
        }
      } else {
        const { d, u1, a1, u2, a2 } = p.headOnParams;
        const s1 = posWithStop(u1, a1, t);
        const s2 = posWithStop(u2, a2, t);
        x1 = s1.x;
        v1 = s1.v;
        x2 = Math.max(0, d - s2.x);
        v2 = s2.v;
        if (t >= tMax - 0.001) {
          finished = true;
          eventType = p.headOnSol.collides ? 'collision' : 'safe';
        }
      }

      const gap = p.mode === 'police' ? Math.max(0, x2 - x1) : Math.max(0, x2 - x1);

      if (ts - lastSyncRef.current > 75) {
        lastSyncRef.current = ts;
        p.onTelemetry({ t, x1, v1, x2, v2, gap, finished, eventType });
      }

      // Draw crisp responsive canvas
      const rect = wrapper.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(290, Math.round(rect.width));
      const h = Math.max(220, Math.round(rect.height));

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

        const roadTop = h * 0.44;
        const roadH = h * 0.36;
        const roadY = roadTop + roadH * 0.54;

        // Sky background
        const sky = ctx.createLinearGradient(0, 0, 0, roadTop);
        if (p.isDark) {
          sky.addColorStop(0, '#0f172a');
          sky.addColorStop(1, '#1e293b');
        } else {
          sky.addColorStop(0, '#bae6fd');
          sky.addColorStop(1, '#e0f2fe');
        }
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, roadTop);

        // Ground strip
        ctx.fillStyle = p.isDark ? '#14532d' : '#bbf7d0';
        ctx.fillRect(0, roadTop + roadH, w, h - (roadTop + roadH));

        // Asphalt road
        ctx.fillStyle = p.isDark ? '#1e293b' : '#475569';
        ctx.fillRect(0, roadTop, w, roadH);

        // Shoulder edges
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(0, roadTop + 3, w, 3);
        ctx.fillRect(0, roadTop + roadH - 6, w, 3);

        // Dashed center divider
        ctx.save();
        ctx.setLineDash([16, 14]);
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(0, roadTop + roadH * 0.5);
        ctx.lineTo(w, roadTop + roadH * 0.5);
        ctx.stroke();
        ctx.restore();

        // Dynamic world X range so both cars stay in frame cleanly
        const padX = 44;
        const worldMax =
          p.mode === 'police'
            ? Math.max(
                p.policeParams.d * 1.6,
                p.policeSol.canCatch ? p.policeSol.xCatch * 1.12 : x2 * 1.18 + 30
              )
            : p.headOnParams.d * 1.04;
        const toPx = (xm) => padX + (Math.min(worldMax, Math.max(0, xm)) / worldMax) * (w - padX * 2);

        // Distance ruler ticks underneath road
        const tickCount = 5;
        ctx.fillStyle = p.isDark ? '#e2e8f0' : '#0f172a';
        ctx.strokeStyle = p.isDark ? 'rgba(226,232,240,0.45)' : 'rgba(15,23,42,0.35)';
        ctx.font = '600 9.5px "IBM Plex Mono", "Noto Sans Bengali", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        for (let i = 0; i <= tickCount; i += 1) {
          const xm = (worldMax * i) / tickCount;
          const tx = toPx(xm);
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(tx, roadTop + roadH);
          ctx.lineTo(tx, roadTop + roadH + 7);
          ctx.stroke();
          ctx.fillText(`${fmtBn(xm, 0)}m`, tx, roadTop + roadH + 9);
        }

        // Catch-up target flag / marker if known
        if (p.mode === 'police' && p.policeSol.canCatch) {
          const fx = toPx(p.policeSol.xCatch);
          ctx.save();
          ctx.setLineDash([4, 3]);
          ctx.strokeStyle = '#10b981';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(fx, roadTop - 26);
          ctx.lineTo(fx, roadTop + roadH);
          ctx.stroke();
          ctx.restore();
          drawSpeedPill(
            ctx,
            Math.max(46, Math.min(w - 46, fx)),
            roadTop - 36,
            `ধরার স্থান: ${fmtBn(p.policeSol.xCatch, 1)}m`,
            p.isDark ? 'rgba(6,78,59,0.92)' : 'rgba(236,253,245,0.95)',
            '#10b981',
            p.isDark ? '#6ee7b7' : '#047857'
          );
        }

        // Draw vehicles
        const px1 = toPx(x1);
        const px2 = toPx(x2);

        if (p.mode === 'police') {
          // Slight vertical lane offset when very close or overtaken
          drawVehicle(ctx, px1, roadY - 4, true, '#0284c7', 'police', t, p.policeParams.ap < 0);
          drawVehicle(ctx, px2, roadY - 4, true, '#f59e0b', 'thief', t, p.policeParams.at < 0);

          drawSpeedPill(
            ctx,
            px1,
            roadTop - 12,
            `পুলিশ ${fmtBn(v1, 1)} m/s`,
            p.isDark ? 'rgba(12,74,110,0.9)' : 'rgba(224,242,254,0.96)',
            '#0284c7',
            p.isDark ? '#7dd3fc' : '#0369a1'
          );
          drawSpeedPill(
            ctx,
            px2,
            roadTop - 60,
            `চোর ${fmtBn(v2, 1)} m/s`,
            p.isDark ? 'rgba(120,53,15,0.9)' : 'rgba(254,243,199,0.96)',
            '#f59e0b',
            p.isDark ? '#fcd34d' : '#92400e'
          );
        } else {
          drawVehicle(ctx, px1, roadY - 4, true, '#0284c7', 'car1', t, p.headOnParams.a1 < 0 && v1 > 0);
          drawVehicle(ctx, px2, roadY - 4, false, '#e11d48', 'car2', t, p.headOnParams.a2 < 0 && v2 > 0);

          drawSpeedPill(
            ctx,
            px1,
            roadTop - 14,
            `গাড়ি-১: ${fmtBn(v1, 1)} m/s`,
            p.isDark ? 'rgba(12,74,110,0.9)' : 'rgba(224,242,254,0.96)',
            '#0284c7',
            p.isDark ? '#7dd3fc' : '#0369a1'
          );
          drawSpeedPill(
            ctx,
            px2,
            roadTop - 42,
            `গাড়ি-২: ${fmtBn(v2, 1)} m/s`,
            p.isDark ? 'rgba(136,19,55,0.9)' : 'rgba(255,228,230,0.96)',
            '#e11d48',
            p.isDark ? '#fda4af' : '#be123c'
          );
        }

        // Dynamic gap bracket between vehicles
        if (Math.abs(px2 - px1) > 46 && gap > 0.3) {
          const midX = (px1 + px2) * 0.5;
          const by = roadTop + roadH + 28;
          ctx.strokeStyle = p.isDark ? '#cbd5e1' : '#334155';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(px1, by - 4);
          ctx.lineTo(px1, by + 4);
          ctx.moveTo(px1, by);
          ctx.lineTo(px2, by);
          ctx.moveTo(px2, by - 4);
          ctx.lineTo(px2, by + 4);
          ctx.stroke();
          drawSpeedPill(
            ctx,
            midX,
            by,
            `ব্যবধান: ${fmtBn(gap, 1)} m`,
            p.isDark ? '#0f172a' : '#f8fafc',
            '#64748b',
            p.isDark ? '#f8fafc' : '#0f172a'
          );
        }

        // Event flare / banner when simulation ends
        if (finished) {
          const mid = (px1 + px2) * 0.5;
          if (eventType === 'caught' || eventType === 'collision') {
            const flashCol = eventType === 'caught' ? 'rgba(16,185,129,0.55)' : 'rgba(244,63,94,0.65)';
            const rad = ctx.createRadialGradient(mid, roadY, 4, mid, roadY, 42);
            rad.addColorStop(0, flashCol);
            rad.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = rad;
            ctx.beginPath();
            ctx.arc(mid, roadY, 42, 0, Math.PI * 2);
            ctx.fill();
          }

          const bannerText =
            eventType === 'caught'
              ? `চোর ধরা পড়েছে! (t = ${fmtBn(p.policeSol.tCatch, 2)} s)`
              : eventType === 'escaped'
              ? 'পুলিশ ধরতে পারেনি!'
              : eventType === 'collision'
              ? `মুখোমুখি সাক্ষাৎ / সংঘর্ষ! (t = ${fmtBn(p.headOnSol.tMeet, 2)} s)`
              : `নিরাপদে থেমে গেছে! ফাঁকা: ${fmtBn(p.headOnSol.finalGap, 1)} m`;

          const bannerBorder =
            eventType === 'caught' || eventType === 'safe' ? '#10b981' : '#f43f5e';
          drawSpeedPill(
            ctx,
            w * 0.5,
            22,
            bannerText,
            p.isDark ? 'rgba(15,23,42,0.92)' : 'rgba(255,255,255,0.95)',
            bannerBorder,
            eventType === 'caught' || eventType === 'safe'
              ? p.isDark
                ? '#6ee7b7'
                : '#047857'
              : p.isDark
              ? '#fda4af'
              : '#be123c'
          );
        } else {
          ctx.fillStyle = p.isDark ? '#cbd5e1' : '#334155';
          ctx.font = '700 10.5px "Noto Sans Bengali", sans-serif';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillText(`সময়: ${fmtBn(t, 2)} s`, 12, 10);
        }

        ctx.restore();
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <div
      ref={wrapperRef}
      className="glass-subtle sim-canvas-stage relative h-[230px] w-full overflow-hidden rounded-xl sm:h-[280px]"
    >
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="চোর-পুলিশ ও দুই গাড়ির ধাওয়া সিমুলেশন" />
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

  const [mode, setMode] = useState('police'); // 'police' | 'headon'
  const [isPlaying, setIsPlaying] = useState(false);
  const [timeScale, setTimeScale] = useState(1);
  const [resetTick, setResetTick] = useState(0);
  const [challengeWon, setChallengeWon] = useState(false);

  // Police chase params (starts on slow acceleration so student solves challenge)
  const [dPolice, setDPolice] = useState(40);
  const [up, setUp] = useState(0);
  const [ap, setAp] = useState(2);
  const [vt, setVt] = useState(6);
  const [at, setAt] = useState(0);

  // Head-on params
  const [dHead, setDHead] = useState(150);
  const [u1, setU1] = useState(20);
  const [a1, setA1] = useState(-2);
  const [u2, setU2] = useState(18);
  const [a2, setA2] = useState(-2);

  const [telemetry, setTelemetry] = useState({
    t: 0,
    x1: 0,
    v1: 0,
    x2: 40,
    v2: 6,
    gap: 40,
    finished: false,
    eventType: '',
  });

  const policeParams = useMemo(() => ({ d: dPolice, up, ap, vt, at }), [dPolice, up, ap, vt, at]);
  const headOnParams = useMemo(() => ({ d: dHead, u1, a1, u2, a2 }), [dHead, u1, a1, u2, a2]);

  const policeSol = useMemo(() => solvePoliceChase(policeParams), [policeParams]);
  const headOnSol = useMemo(() => solveHeadOn(headOnParams), [headOnParams]);

  // Challenge: catch the thief (d=50, up=0, vt=15, at=0) in <= 10.0 seconds!
  const challengeSuccess =
    mode === 'police' &&
    dPolice === 50 &&
    up === 0 &&
    vt === 15 &&
    at === 0 &&
    policeSol.canCatch &&
    policeSol.tCatch <= 10.0 &&
    telemetry.finished &&
    telemetry.eventType === 'caught';

  useEffect(() => {
    if (challengeSuccess && !awardedRef.current) {
      awardedRef.current = true;
      setChallengeWon(true);
      awardQuizXp();
    }
  }, [challengeSuccess, awardQuizXp]);

  const handleRestart = () => {
    setResetTick((r) => r + 1);
    setIsPlaying(true);
  };

  const handleReset = () => {
    setIsPlaying(false);
    setResetTick((r) => r + 1);
  };

  const loadPoliceChallenge = () => {
    setMode('police');
    setDPolice(50);
    setUp(0);
    setVt(15);
    setAt(0);
    setAp(1.2); // Catches at ~28 s — NOT solved yet!
    setIsPlaying(false);
    setResetTick((r) => r + 1);
  };

  const formulaLatex =
    mode === 'police'
      ? `\\frac{1}{2}(${formatNum(ap - at, 1)})t^2 + (${formatNum(up - vt, 1)})t - ${dPolice} = 0 ${
          policeSol.canCatch ? `\\implies t = ${formatNum(policeSol.tCatch, 2)}\\text{ s}` : '\\implies \\text{ধরা অসম্ভব}'
        }`
      : headOnSol.collides
      ? `x_1 + x_2 = ${dHead}\\text{ m} \\implies t_{\\text{meet}} = ${formatNum(headOnSol.tMeet, 2)}\\text{ s}, \\; x_1 = ${formatNum(headOnSol.xMeet, 1)}\\text{ m}`
      : `d_1 + d_2 = ${formatNum(headOnSol.stop1 + headOnSol.stop2, 1)}\\text{ m} < ${dHead}\\text{ m} \\; (\\text{ফাঁকা } ${formatNum(headOnSol.finalGap, 1)}\\text{ m})`;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            setMode('police');
            setIsPlaying(false);
          }}
          className={`flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
            mode === 'police'
              ? 'bg-sky-600 text-white shadow-md'
              : 'glass-subtle text-slate-700 hover:bg-sky-50 dark:text-slate-200 dark:hover:bg-slate-800'
          }`}
        >
          <Siren className="h-4 w-4 shrink-0" />
          <span>চোর-পুলিশ ধাওয়া</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('headon');
            setIsPlaying(false);
          }}
          className={`flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
            mode === 'headon'
              ? 'bg-sky-600 text-white shadow-md'
              : 'glass-subtle text-slate-700 hover:bg-sky-50 dark:text-slate-200 dark:hover:bg-slate-800'
          }`}
        >
          <CarFront className="h-4 w-4 shrink-0" />
          <span>মুখোমুখি দুই গাড়ি</span>
        </button>
      </div>

      <GuidedBanner
        text={
          mode === 'police'
            ? 'ত্বরণ ও আদি দূরত্ব পরিবর্তন করে দেখুন কখন পুলিশ চোরকে ধরে ফেলবে, আর কখন ব্যবধান বেড়েই চলবে।'
            : 'ব্রেকিং মন্দন পরিবর্তন করে যাচাই করুন গাড়ি দুটি নিরাপদে থামবে নাকি মুখোমুখি সাক্ষাৎ/সংঘর্ষ হবে!'
        }
      />

      <StickyCanvasShell title={mode === 'police' ? 'চোর-পুলিশ ধাওয়া ট্র্যাক' : 'মুখোমুখি দুই গাড়ির ট্র্যাক'}>
        <ChaseRoadCanvas
          mode={mode}
          policeParams={policeParams}
          headOnParams={headOnParams}
          policeSol={policeSol}
          headOnSol={headOnSol}
          isPlaying={isPlaying}
          timeScale={timeScale}
          resetTick={resetTick}
          onTelemetry={setTelemetry}
          isDark={isDark}
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={telemetry.finished ? handleRestart : () => setIsPlaying((p) => !p)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
            >
              {telemetry.finished ? (
                <>
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>আবার চালান</span>
                </>
              ) : isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  <span>থামান</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  <span>{telemetry.t > 0.05 ? 'চালিয়ে যান' : 'শুরু করুন'}</span>
                </>
              )}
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
            {[0.5, 1, 2].map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => setTimeScale(spd)}
                className={`min-h-[34px] rounded-lg px-2.5 text-[11px] font-bold ${
                  timeScale === spd ? 'bg-sky-600 text-white' : 'glass-subtle text-slate-700 dark:text-slate-200'
                }`}
              >
                {toBengaliNumber(spd)}×
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2">
          <div className="glass-subtle rounded-xl px-2.5 py-2 text-center">
            <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">অতিবাহিত সময়</p>
            <p className="mt-0.5 font-mono text-xs font-bold text-slate-900 dark:text-white sm:text-sm">
              {fmtBn(telemetry.t, 2)} s
            </p>
          </div>
          <div className="glass-subtle rounded-xl px-2.5 py-2 text-center">
            <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">বর্তমান ব্যবধান</p>
            <p className="mt-0.5 font-mono text-xs font-bold text-sky-600 dark:text-sky-400 sm:text-sm">
              {fmtBn(telemetry.gap, 1)} m
            </p>
          </div>
          <div className="glass-subtle rounded-xl px-2.5 py-2 text-center">
            <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">
              {mode === 'police' ? 'পুলিশের দূরত্ব' : 'গাড়ি-১ দূরত্ব'}
            </p>
            <p className="mt-0.5 font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400 sm:text-sm">
              {fmtBn(telemetry.x1, 1)} m
            </p>
          </div>
          <div className="glass-subtle rounded-xl px-2.5 py-2 text-center">
            <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">সম্ভাব্য ফলাফল</p>
            <p
              className={`mt-0.5 font-mono text-xs font-bold sm:text-sm ${
                mode === 'police'
                  ? policeSol.canCatch
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                  : headOnSol.collides
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {mode === 'police'
                ? policeSol.canCatch
                  ? `ধরবে ${fmtBn(policeSol.tCatch, 1)}s`
                  : 'ধরা অসম্ভব'
                : headOnSol.collides
                ? `সাক্ষাৎ ${fmtBn(headOnSol.tMeet, 1)}s`
                : 'নিরাপদ থামা'}
            </p>
          </div>
        </div>
      </StickyCanvasShell>

      {/* Sliders & Presets */}
      <div className="glass-card space-y-4 rounded-2xl p-3.5">
        {mode === 'police' ? (
          <>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setDPolice(40);
                  setUp(0);
                  setAp(2);
                  setVt(6);
                  setAt(0);
                  setIsPlaying(false);
                }}
                className="glass-subtle min-h-[34px] rounded-lg px-3 text-[11px] font-bold text-slate-700 hover:bg-sky-50 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                ক্লাসিক অঙ্ক (t = ১০s)
              </button>
              <button
                type="button"
                onClick={() => {
                  setDPolice(100);
                  setUp(8);
                  setAp(1);
                  setVt(20);
                  setAt(2);
                  setIsPlaying(false);
                }}
                className="glass-subtle min-h-[34px] rounded-lg px-3 text-[11px] font-bold text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/30"
              >
                ধরতে ব্যর্থ
              </button>
              <button
                type="button"
                onClick={() => {
                  setDPolice(30);
                  setUp(18);
                  setAp(1);
                  setVt(8);
                  setAt(3);
                  setIsPlaying(false);
                }}
                className="glass-subtle min-h-[34px] rounded-lg px-3 text-[11px] font-bold text-amber-800 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-950/30"
              >
                দুইবার সাক্ষাৎ
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <label className="block space-y-1">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>আদি দূরত্ব (d)</span>
                  <span className="font-mono text-sky-600 dark:text-sky-400">{toBengaliNumber(dPolice)} m</span>
                </div>
                <input type="range" min={10} max={200} step={5} value={dPolice} onChange={(e) => setDPolice(Number(e.target.value))} className="h-2.5 w-full cursor-pointer accent-sky-600" />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>পুলিশের আদিবেগ (uₚ)</span>
                  <span className="font-mono text-sky-600 dark:text-sky-400">{toBengaliNumber(up)} m/s</span>
                </div>
                <input type="range" min={0} max={25} step={1} value={up} onChange={(e) => setUp(Number(e.target.value))} className="h-2.5 w-full cursor-pointer accent-sky-600" />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>পুলিশের ত্বরণ (aₚ)</span>
                  <span className="font-mono text-emerald-600 dark:text-emerald-400">{fmtBn(ap, 1)} m/s²</span>
                </div>
                <input type="range" min={0} max={8} step={0.1} value={ap} onChange={(e) => setAp(Number(e.target.value))} className="h-2.5 w-full cursor-pointer accent-emerald-600" />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>চোরের বেগ (vₜ)</span>
                  <span className="font-mono text-amber-600 dark:text-amber-400">{toBengaliNumber(vt)} m/s</span>
                </div>
                <input type="range" min={4} max={35} step={1} value={vt} onChange={(e) => setVt(Number(e.target.value))} className="h-2.5 w-full cursor-pointer accent-amber-500" />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>চোরের ত্বরণ (aₜ)</span>
                  <span className="font-mono text-rose-600 dark:text-rose-400">{fmtBn(at, 1)} m/s²</span>
                </div>
                <input type="range" min={0} max={5} step={0.5} value={at} onChange={(e) => setAt(Number(e.target.value))} className="h-2.5 w-full cursor-pointer accent-rose-500" />
              </label>
            </div>

            {policeSol.roots.length === 2 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/75 p-2.5 text-xs text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200">
                মজার ঘটনা: চোরের ত্বরণ বেশি থাকায় দুইবার সাক্ষাৎ হবে — <strong>t₁ = {fmtBn(policeSol.roots[0], 2)} s</strong> (পুলিশ সামনে যাবে) এবং <strong>t₂ = {fmtBn(policeSol.roots[1], 2)} s</strong> (চোর আবার ছাড়িয়ে যাবে)!
              </div>
            )}
          </>
        ) : (
          <>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setDHead(150);
                  setU1(15);
                  setA1(0);
                  setU2(15);
                  setA2(0);
                  setIsPlaying(false);
                }}
                className="glass-subtle min-h-[34px] rounded-lg px-3 text-[11px] font-bold text-slate-700 dark:text-slate-200"
              >
                সমবেগে সাক্ষাৎ (৫ s)
              </button>
              <button
                type="button"
                onClick={() => {
                  setDHead(160);
                  setU1(20);
                  setA1(-3);
                  setU2(20);
                  setA2(-3);
                  setIsPlaying(false);
                }}
                className="glass-subtle min-h-[34px] rounded-lg px-3 text-[11px] font-bold text-emerald-700 dark:text-emerald-300"
              >
                নিরাপদ ব্রেকিং
              </button>
              <button
                type="button"
                onClick={() => {
                  setDHead(95);
                  setU1(22);
                  setA1(-2);
                  setU2(20);
                  setA2(-2);
                  setIsPlaying(false);
                }}
                className="glass-subtle min-h-[34px] rounded-lg px-3 text-[11px] font-bold text-rose-700 dark:text-rose-300"
              >
                সংঘর্ষের ঝুঁকি
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <label className="block space-y-1">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>মধ্যবর্তী দূরত্ব (d)</span>
                  <span className="font-mono text-sky-600 dark:text-sky-400">{toBengaliNumber(dHead)} m</span>
                </div>
                <input type="range" min={30} max={300} step={5} value={dHead} onChange={(e) => setDHead(Number(e.target.value))} className="h-2.5 w-full cursor-pointer accent-sky-600" />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>গাড়ি-১ বেগ (u₁)</span>
                  <span className="font-mono text-sky-600 dark:text-sky-400">{toBengaliNumber(u1)} m/s</span>
                </div>
                <input type="range" min={5} max={40} step={1} value={u1} onChange={(e) => setU1(Number(e.target.value))} className="h-2.5 w-full cursor-pointer accent-sky-600" />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>গাড়ি-১ ত্বরণ (a₁)</span>
                  <span className="font-mono text-emerald-600 dark:text-emerald-400">{fmtBn(a1, 1)} m/s²</span>
                </div>
                <input type="range" min={-8} max={4} step={0.5} value={a1} onChange={(e) => setA1(Number(e.target.value))} className="h-2.5 w-full cursor-pointer accent-emerald-600" />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>গাড়ি-২ বেগ (u₂)</span>
                  <span className="font-mono text-rose-600 dark:text-rose-400">{toBengaliNumber(u2)} m/s</span>
                </div>
                <input type="range" min={5} max={40} step={1} value={u2} onChange={(e) => setU2(Number(e.target.value))} className="h-2.5 w-full cursor-pointer accent-rose-500" />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>গাড়ি-২ ত্বরণ (a₂)</span>
                  <span className="font-mono text-amber-600 dark:text-amber-400">{fmtBn(a2, 1)} m/s²</span>
                </div>
                <input type="range" min={-8} max={4} step={0.5} value={a2} onChange={(e) => setA2(Number(e.target.value))} className="h-2.5 w-full cursor-pointer accent-amber-500" />
              </label>
            </div>
          </>
        )}

        <FormulaRenderer latex={formulaLatex} label={mode === 'police' ? 'সাক্ষাতের দ্বিঘাত সমীকরণ' : 'মুখোমুখি সাক্ষাৎ ও থামার শর্ত'} />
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
                ? 'অভিনন্দন! চোরকে ১০ সেকেন্ডের আগেই ধরেছেন (+20 XP অর্জিত)'
                : 'মিনি ল্যাব চ্যালেঞ্জ (+20 XP):'}
            </p>
            <p className="mt-0.5 text-xs">
              চোর <strong>৫০ m</strong> সামনে <strong>১৫ m/s</strong> সমবেগে পালাচ্ছে। পুলিশের ত্বরণ (<strong>aₚ</strong>) বাড়িয়ে <strong>১০ সেকেন্ড বা তার আগেই</strong> চোরকে ধরুন!
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={loadPoliceChallenge}
          className="min-h-[38px] shrink-0 rounded-xl border border-amber-300 bg-white px-3.5 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-200"
        >
          মিশন লোড করুন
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
      title: 'দুটি গাড়ির অবস্থান সমীকরণ',
      note: 'মূলবিন্দু থেকে পুলিশের অবস্থান এবং d দূরত্ব সামনে থেকে চোরের অবস্থান লিখুন।',
      latex: 'x_p(t) = u_p t + \\frac{1}{2}a_p t^2, \\qquad x_t(t) = d + v_t t + \\frac{1}{2}a_t t^2',
    },
    {
      num: '২',
      title: 'সাক্ষাৎ বা ধরার শর্ত (xₚ = xₜ)',
      note: 'উভয়ের অবস্থান সমান বসালে একটি দ্বিঘাত সমীকরণ পাওয়া যায়।',
      latex: '\\frac{1}{2}(a_p - a_t)t^2 + (u_p - v_t)t - d = 0',
    },
    {
      num: '৩',
      title: 'মুখোমুখি সাক্ষাতের শর্ত (x₁ + x₂ = d)',
      note: 'দুটি গাড়ি বিপরীত দিক থেকে আসলে তাদের অতিক্রান্ত মোট দূরত্ব আদি ব্যবধানের সমান হবে।',
      latex: '\\left(u_1 t + \\frac{1}{2}a_1 t^2\\right) + \\left(u_2 t + \\frac{1}{2}a_2 t^2\\right) = d',
    },
    {
      num: '৪',
      title: 'সংঘর্ষ এড়ানোর ব্রেকিং দূরত্ব শর্ত',
      note: 'দুটি গাড়ি থামার আগে অতিক্রান্ত দূরত্বের যোগফল d এর চেয়ে কম হলে সংঘর্ষ হবে না।',
      latex: 'd_1 + d_2 = \\frac{u_1^2}{2|a_1|} + \\frac{u_2^2}{2|a_2|} < d',
    },
  ];

  return (
    <div className="space-y-3">
      <FormulaRenderer
        latex={'x_p(t) = x_t(t) \\quad | \\quad x_1(t) + x_2(t) = d'}
        label="সাক্ষাৎ ও ধাওয়ার মূল সমীকরণ"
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
      q: 'শুরুতে পুলিশ ত্বরণে চলা সত্ত্বেও চোরের দূরত্ব আরও বাড়ে কেন?',
      a: 'কারণ শুরুতে পুলিশের বেগ চোরের সমবেগের চেয়ে কম থাকে। যতক্ষণ পর্যন্ত পুলিশের বেগ চোরের বেগের সমান না হয়, ততক্ষণ প্রতি সেকেন্ডে চোর একটু বেশি পথ এগিয়ে যায়। এরপর পুলিশের বেগ বেশি হতেই ব্যবধান দ্রুত কমতে শুরু করে।',
    },
    {
      q: 'দ্বিঘাত সমীকরণে দুটি ধনাত্মক সময় (t₁ ও t₂) পাওয়া গেলে কী বোঝায়?',
      a: 'এর অর্থ দুটি বস্তু দুইবার একই অবস্থানে মিলিত হবে! সাধারণত প্রথমবার t₁ সময়ে একটি গাড়ি অন্যটিকে ওভারটেক করে সামনে চলে যায়, আর পরে বেশি ত্বরণের কারণে দ্বিতীয় গাড়িটি t₂ সময়ে আবার তাকে ছাড়িয়ে যায়।',
    },
    {
      q: 'মুখোমুখি গাড়ির ক্ষেত্রে আপেক্ষিক বেগ কীভাবে হিসাব সহজ করে?',
      a: 'উভয় গাড়ি সমবেগে পরস্পরের দিকে এলে তাদের আপেক্ষিক বেগ হয় (u₁ + u₂)। ফলে সরাসরি t = d / (u₁ + u₂) সূত্র দিয়েই কয়েক সেকেন্ডে সাক্ষাতের সময় বের করা যায়।',
    },
    {
      q: 'ব্রেক কষার পর গাড়ি থেমে গেলে পেছনের দিকে চলে যায় না কেন?',
      a: 'মন্দন (ঋণাত্মক ত্বরণ) কেবল বেগ শূন্য হওয়া পর্যন্ত কাজ করে। বেগ শূন্যে পৌঁছালেই গাড়িটি স্থির হয়ে যায়; বাস্তবে ব্রেক কখনো গাড়িকে উল্টো দিকে চালায় না।',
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
   PRACTICAL TAB — INTERACTIVE x-t INTERSECTION GRAPH
   ======================================================== */
function ChaseXTGraphSvg({ d, ap, vt, sol, isDark }) {
  const w = 520;
  const h = 235;
  const padL = 56;
  const padR = 20;
  const padT = 22;
  const padB = 42;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const maxT = sol.canCatch ? Math.max(8, sol.tCatch * 1.25) : 16;
  const maxX = Math.max(
    60,
    0.5 * ap * maxT * maxT,
    d + vt * maxT
  ) * 1.08;

  const xOf = (t) => padL + (t / maxT) * plotW;
  const yOf = (x) => padT + ((maxX - x) / maxX) * plotH;

  const policePts = [];
  const thiefPts = [];
  for (let i = 0; i <= 40; i += 1) {
    const t = (maxT * i) / 40;
    policePts.push(`${i === 0 ? 'M' : 'L'} ${xOf(t).toFixed(1)} ${yOf(0.5 * ap * t * t).toFixed(1)}`);
    thiefPts.push(`${i === 0 ? 'M' : 'L'} ${xOf(t).toFixed(1)} ${yOf(d + vt * t).toFixed(1)}`);
  }

  const axisCol = isDark ? '#94a3b8' : '#475569';
  const gridCol = isDark ? 'rgba(148,163,184,0.18)' : 'rgba(148,163,184,0.36)';
  const labelCol = isDark ? '#cbd5e1' : '#334155';

  return (
    <div className="glass-subtle overflow-hidden rounded-xl p-2 sm:p-3">
      <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full" role="img" aria-label="অবস্থান বনাম সময় সাক্ষাৎ লেখচিত্র">
        <rect x={padL} y={padT} width={plotW} height={plotH} rx={6} fill={isDark ? '#0f172a' : '#ffffff'} />

        {[0, 0.25, 0.5, 0.75, 1].map((f) => {
          const xv = maxX * f;
          const y = yOf(xv);
          return (
            <g key={f}>
              <line x1={padL} x2={w - padR} y1={y} y2={y} stroke={f === 0 ? axisCol : gridCol} strokeWidth={f === 0 ? 1.5 : 1} />
              <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill={labelCol} fontFamily="IBM Plex Mono, Noto Sans Bengali, sans-serif">
                {fmtBn(xv, 0)}
              </text>
            </g>
          );
        })}

        {[0, 0.25, 0.5, 0.75, 1].map((f) => {
          const tv = maxT * f;
          const x = xOf(tv);
          return (
            <g key={f}>
              <line x1={x} x2={x} y1={padT} y2={h - padB} stroke={f === 0 ? axisCol : gridCol} strokeWidth={f === 0 ? 1.5 : 1} />
              <text x={x} y={h - padB + 16} textAnchor="middle" fontSize="10" fill={labelCol} fontFamily="IBM Plex Mono, Noto Sans Bengali, sans-serif">
                {fmtBn(tv, 1)}
              </text>
            </g>
          );
        })}

        <path d={policePts.join(' ')} fill="none" stroke={isDark ? '#38bdf8' : '#0284c7'} strokeWidth={2.5} />
        <path d={thiefPts.join(' ')} fill="none" stroke="#f59e0b" strokeWidth={2.5} />

        {sol.canCatch && (
          <g>
            <line x1={xOf(sol.tCatch)} x2={xOf(sol.tCatch)} y1={yOf(0)} y2={yOf(sol.xCatch)} stroke="#10b981" strokeDasharray="4 3" strokeWidth={1.5} />
            <circle cx={xOf(sol.tCatch)} cy={yOf(sol.xCatch)} r={6} fill="#10b981" stroke="#ffffff" strokeWidth={2} />
            <text
              x={xOf(sol.tCatch)}
              y={Math.max(padT + 14, yOf(sol.xCatch) - 12)}
              textAnchor="middle"
              fontSize="10"
              fontWeight="700"
              fill={isDark ? '#6ee7b7' : '#047857'}
              fontFamily="Noto Sans Bengali, sans-serif"
            >
              ({fmtBn(sol.tCatch, 1)}s, {fmtBn(sol.xCatch, 0)}m)
            </text>
          </g>
        )}

        <rect x={padL + 10} y={padT + 8} width={118} height={38} rx={6} fill={isDark ? 'rgba(15,23,42,0.88)' : 'rgba(248,250,252,0.92)'} stroke={gridCol} />
        <line x1={padL + 18} x2={padL + 36} y1={padT + 20} y2={padT + 20} stroke={isDark ? '#38bdf8' : '#0284c7'} strokeWidth={2.5} />
        <text x={padL + 42} y={padT + 23} fontSize="10" fontWeight="700" fill={labelCol} fontFamily="Noto Sans Bengali, sans-serif">পুলিশ (বক্ররেখা)</text>
        <line x1={padL + 18} x2={padL + 36} y1={padT + 35} y2={padT + 35} stroke="#f59e0b" strokeWidth={2.5} />
        <text x={padL + 42} y={padT + 38} fontSize="10" fontWeight="700" fill={labelCol} fontFamily="Noto Sans Bengali, sans-serif">চোর (সরলরেখা)</text>

        <text x={padL + plotW * 0.5} y={h - 6} textAnchor="middle" fontSize="11" fontWeight="700" fill={labelCol} fontFamily="Noto Sans Bengali, sans-serif">
          সময় t (সেকেন্ড)
        </text>
        <text x={15} y={padT + plotH * 0.5} textAnchor="middle" fontSize="11" fontWeight="700" fill={labelCol} transform={`rotate(-90 15 ${padT + plotH * 0.5})`} fontFamily="Noto Sans Bengali, sans-serif">
          অবস্থান x (মিটার)
        </text>
      </svg>
    </div>
  );
}

function PracticalTab() {
  const isDark = useIsDarkMode();
  const [d, setD] = useState(40);
  const [ap, setAp] = useState(2);
  const [vt, setVt] = useState(6);
  const [rows, setRows] = useState([
    { id: 'r1', d: 40, ap: 2, vt: 6 },
    { id: 'r2', d: 50, ap: 4, vt: 15 },
    { id: 'r3', d: 60, ap: 3, vt: 12 },
  ]);

  const sol = useMemo(() => solvePoliceChase({ d, up: 0, ap, vt, at: 0 }), [d, ap, vt]);

  const addRow = () => {
    setRows((prev) => [...prev, { id: `${Date.now()}-${Math.random()}`, d, ap, vt }]);
  };

  return (
    <div className="space-y-4">
      <div className="glass-card space-y-4 rounded-2xl p-4">
        <PracticalStepHeader
          step={1}
          title="চোর-পুলিশের অবস্থান–সময় (x–t) লেখচিত্র বিশ্লেষণ"
          hint="পুলিশের পরাবৃত্ত রেখা এবং চোরের সরলরেখা যে বিন্দুতে ছেদ করে সেটিই ধরার সময় ও স্থান।"
        />

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>আদি দূরত্ব (d)</span>
              <span className="font-mono text-sky-600 dark:text-sky-400">{toBengaliNumber(d)} m</span>
            </div>
            <input type="range" min={10} max={150} step={5} value={d} onChange={(e) => setD(Number(e.target.value))} className="h-2.5 w-full cursor-pointer accent-sky-600" />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>পুলিশের ত্বরণ (aₚ)</span>
              <span className="font-mono text-emerald-600 dark:text-emerald-400">{fmtBn(ap, 1)} m/s²</span>
            </div>
            <input type="range" min={0.5} max={8} step={0.5} value={ap} onChange={(e) => setAp(Number(e.target.value))} className="h-2.5 w-full cursor-pointer accent-emerald-600" />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>চোরের বেগ (vₜ)</span>
              <span className="font-mono text-amber-600 dark:text-amber-400">{toBengaliNumber(vt)} m/s</span>
            </div>
            <input type="range" min={4} max={30} step={1} value={vt} onChange={(e) => setVt(Number(e.target.value))} className="h-2.5 w-full cursor-pointer accent-amber-500" />
          </label>
        </div>

        <ChaseXTGraphSvg d={d} ap={ap} vt={vt} sol={sol} isDark={isDark} />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
            ছেদবিন্দু:{' '}
            <span className="font-mono text-emerald-600 dark:text-emerald-400">
              {sol.canCatch ? `t = ${fmtBn(sol.tCatch, 2)} s, x = ${fmtBn(sol.xCatch, 1)} m` : 'নেই'}
            </span>
          </p>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={addRow}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>পাঠ যোগ করুন</span>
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

      <div className="glass-card overflow-hidden rounded-2xl p-4">
        <PracticalStepHeader step={2} title="পর্যবেক্ষণ ছক" hint="বিভিন্ন ত্বরণ ও আদি দূরত্বে ধরার সময় ও স্থান তুলনা করুন।" />
        <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200/80 dark:border-white/10">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100/90 text-[11px] font-bold text-slate-700 dark:bg-slate-800/80 dark:text-slate-200">
              <tr>
                <th className="px-2.5 py-2">ক্রম</th>
                <th className="px-2.5 py-2">d (m)</th>
                <th className="px-2.5 py-2">aₚ (m/s²)</th>
                <th className="px-2.5 py-2">vₜ (m/s)</th>
                <th className="px-2.5 py-2">সময় (s)</th>
                <th className="px-2.5 py-2">স্থান (m)</th>
                <th className="px-2.5 py-2 text-right">মুছুন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-5 text-center text-slate-500 dark:text-slate-400">
                    কোনো পাঠ নেই। উপরের বোতামে ক্লিক করে পাঠ যোগ করুন।
                  </td>
                </tr>
              ) : (
                rows.map((r, idx) => {
                  const s = solvePoliceChase({ d: r.d, up: 0, ap: r.ap, vt: r.vt, at: 0 });
                  return (
                    <tr key={r.id} className="bg-white/60 dark:bg-slate-900/40">
                      <td className="px-2.5 py-2 font-mono">{toBengaliNumber(idx + 1)}</td>
                      <td className="px-2.5 py-2 font-mono">{toBengaliNumber(r.d)}</td>
                      <td className="px-2.5 py-2 font-mono">{fmtBn(r.ap, 1)}</td>
                      <td className="px-2.5 py-2 font-mono">{toBengaliNumber(r.vt)}</td>
                      <td className="px-2.5 py-2 font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {s.canCatch ? fmtBn(s.tCatch, 2) : '—'}
                      </td>
                      <td className="px-2.5 py-2 font-mono">
                        {s.canCatch ? fmtBn(s.xCatch, 1) : '—'}
                      </td>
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
                  );
                })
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
      icon: Siren,
      title: 'হাইওয়ে ট্রাফিক ও ধাওয়া বিশ্লেষণ',
      latex: 't = \\frac{v_t + \\sqrt{v_t^2 + 2a_p d}}{a_p}',
      accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'ট্রাফিক নিয়ন্ত্রণে ও জরুরি উদ্ধারে ন্যূনতম কত ত্বরণে চললে নিরাপদে গন্তব্যে বা সামনে থাকা গাড়িকে ধরা যাবে তা হিসাব করা হয়।',
    },
    {
      icon: ShieldAlert,
      title: 'স্বয়ংক্রিয় জরুরি ব্রেকিং (AEB)',
      latex: 'd_{\\text{stop}} = \\frac{u^2}{2|a|} < d_{\\text{gap}}',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'আধুনিক গাড়ির রাডার সেন্সর সামনের গাড়ির দূরত্ব ও বেগ মেপে সংঘর্ষ এড়াতে স্বয়ংক্রিয়ভাবে ব্রেক প্রয়োগ করে।',
    },
    {
      icon: AlertTriangle,
      title: 'রেল ও সড়ক নিরাপত্তা সিগন্যাল',
      latex: 't_{\\text{meet}} = \\frac{d}{u_1 + u_2}',
      accent: 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300',
      desc: 'একই লাইনে দুটি ট্রেনের সম্ভাব্য সাক্ষাৎ সময় হিসাব করে আগেভাগেই নিরাপদ ক্রসিং ও সিগন্যাল নিয়ন্ত্রণ করা হয়।',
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

export function ChaseKinematicsLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
