import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  ChevronDown,
  ChevronRight,
  Flag,
  Pause,
  Plane,
  Play,
  Plus,
  RotateCcw,
  Ship,
  Sparkles,
  Trash2,
  Waves,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { StickyCanvasShell } from '../components/StickyCanvasShell';
import { useProgress } from '../context/ProgressContext';
import { toBengaliNumber } from '../data/subjects';

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;

function fmtBn(value, decimals = 1) {
  if (!Number.isFinite(value)) return '∞';
  const clean = Math.abs(value) < 1e-6 ? 0 : value;
  return toBengaliNumber(clean.toFixed(decimals));
}

function fmtLatex(value, decimals = 1) {
  if (!Number.isFinite(value)) return '\\infty';
  const clean = Math.abs(value) < 1e-6 ? 0 : value;
  return clean.toFixed(decimals);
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

function calcRiverKinematics(d, u, v, alphaDeg) {
  const alpha = alphaDeg * DEG;
  const vx = u + v * Math.cos(alpha);
  const vy = v * Math.sin(alpha);
  const w = Math.hypot(vx, vy);
  const canCross = vy > 1e-3;
  const time = canCross ? d / vy : Infinity;
  const drift = canCross ? vx * time : Infinity;
  const straightPossible = v > u && u >= 0;
  const straightAlphaDeg = straightPossible ? Math.acos(-u / v) * RAD : null;
  const resultantAngleDeg = (Math.atan2(vy, vx) * RAD + 360) % 360;
  return {
    vx,
    vy,
    w,
    canCross,
    time,
    drift,
    straightPossible,
    straightAlphaDeg,
    resultantAngleDeg,
  };
}

function drawArrow(ctx, x1, y1, x2, y2, color, width = 2.6, label = '', labelColor = '') {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 3) return;
  const ang = Math.atan2(dy, dx);
  const head = Math.min(10, Math.max(5.5, len * 0.28));

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2 - Math.cos(ang) * head * 0.65, y2 - Math.sin(ang) * head * 0.65);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(ang - Math.PI / 6.5), y2 - head * Math.sin(ang - Math.PI / 6.5));
  ctx.lineTo(x2 - head * Math.cos(ang + Math.PI / 6.5), y2 - head * Math.sin(ang + Math.PI / 6.5));
  ctx.closePath();
  ctx.fill();

  if (label) {
    const lx = x2 + Math.cos(ang) * 12;
    const ly = y2 + Math.sin(ang) * 12;
    ctx.font = '800 11px "Noto Sans Bengali", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(15,23,42,0.78)';
    ctx.beginPath();
    ctx.roundRect?.(lx - 10, ly - 8, 20, 16, 4);
    ctx.fill();
    ctx.fillStyle = labelColor || color;
    ctx.fillText(label, lx, ly + 0.5);
  }
  ctx.restore();
}

function drawBoatHull(ctx, x, y, headingRad, hullColor, strokeColor, cabinColor, wakeStrength = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(headingRad);

  // Subtle V-shaped water wake behind boat
  if (wakeStrength > 0.1) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.48)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-12, -3);
    ctx.lineTo(-28 - wakeStrength * 8, -12 - wakeStrength * 3);
    ctx.moveTo(-12, 3);
    ctx.lineTo(-28 - wakeStrength * 8, 12 + wakeStrength * 3);
    ctx.stroke();
    ctx.restore();
  }

  // Soft drop shadow on water
  ctx.fillStyle = 'rgba(2, 6, 23, 0.25)';
  ctx.beginPath();
  ctx.ellipse(-1, 4, 17, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Outer hull
  ctx.fillStyle = hullColor;
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(19, 0);
  ctx.quadraticCurveTo(9, -10.5, -14, -8.5);
  ctx.lineTo(-17, 0);
  ctx.lineTo(-14, 8.5);
  ctx.quadraticCurveTo(9, 10.5, 19, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner deck plank line
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-11, -5);
  ctx.lineTo(10, -3.2);
  ctx.moveTo(-11, 5);
  ctx.lineTo(10, 3.2);
  ctx.stroke();

  // Cabin canopy
  ctx.fillStyle = cabinColor;
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect?.(-7, -4.8, 12, 9.6, 2.5);
  ctx.fill();
  ctx.stroke();

  // Bow pointer highlight
  ctx.fillStyle = '#fef9c3';
  ctx.beginPath();
  ctx.arc(12, 0, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawTree(ctx, x, y, r, dark) {
  ctx.fillStyle = 'rgba(2, 6, 23, 0.18)';
  ctx.beginPath();
  ctx.ellipse(x + 2, y + 3, r * 1.05, r * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = dark ? '#166534' : '#15803d';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = dark ? '#22c55e55' : '#4ade8077';
  ctx.beginPath();
  ctx.arc(x - r * 0.25, y - r * 0.25, r * 0.55, 0, Math.PI * 2);
  ctx.fill();
}

function RiverCanvas({
  mode,
  d,
  u,
  v,
  alphaDeg,
  showVectors,
  playing,
  simTimeRef,
  onSyncTime,
  isDark,
}) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const propsRef = useRef({ mode, d, u, v, alphaDeg, showVectors, playing, isDark, onSyncTime });
  propsRef.current = { mode, d, u, v, alphaDeg, showVectors, playing, isDark, onSyncTime };

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return undefined;

    let rafId = 0;
    let lastTs = 0;
    let ripplePhase = 0;
    let syncAccum = 0;
    let width = 320;
    let height = 250;

    const resize = () => {
      const rect = wrapper.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(260, Math.round(rect.width || 320));
      height = Math.max(210, Math.round(rect.height || 250));
      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };

    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(wrapper);
    window.addEventListener('resize', resize);

    const drawFrame = (ts) => {
      const p = propsRef.current;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const dt = Math.min(0.05, Math.max(0, lastTs ? (ts - lastTs) / 1000 : 0.016));
      lastTs = ts;

      const kin = calcRiverKinematics(p.d, p.u, p.v, p.alphaDeg);
      const kinFast = calcRiverKinematics(p.d, p.u, p.v, 90);
      const alphaStraight = p.v > p.u ? Math.acos(-p.u / p.v) * RAD : 90;
      const kinStraight = calcRiverKinematics(p.d, p.u, p.v, alphaStraight);

      const maxTime =
        p.mode === 'single'
          ? kin.canCross
            ? kin.time
            : Math.max(12, p.d / Math.max(2, p.v))
          : p.v > p.u
          ? Math.max(kinFast.time, kinStraight.time)
          : kinFast.time;

      if (p.playing) {
        ripplePhase += dt * (20 + p.u * 9);
        const speedFactor = Math.max(0.75, maxTime / 5.5);
        let nextT = simTimeRef.current + dt * speedFactor;
        if (nextT >= maxTime) {
          nextT = 0;
        }
        simTimeRef.current = nextT;
        syncAccum += dt;
        if (syncAccum >= 0.085) {
          syncAccum = 0;
          p.onSyncTime(nextT);
        }
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = window.requestAnimationFrame(drawFrame);
        return;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const bankH = Math.min(44, Math.max(36, Math.round(height * 0.16)));
      const riverTop = bankH;
      const riverBot = height - bankH;
      const riverH = riverBot - riverTop;

      // Dynamic horizontal span so drifts fit comfortably inside mobile viewport
      const driftAbs =
        p.mode === 'single'
          ? kin.canCross
            ? Math.abs(kin.drift)
            : p.d * 0.65
          : kinFast.canCross
          ? Math.abs(kinFast.drift)
          : p.d * 0.5;
      const minSpanX = Math.max(p.d * 1.15, driftAbs * 1.45 + p.d * 0.45);
      const scaleY = riverH / Math.max(1, p.d);
      const idealScaleX = (width * 0.86) / minSpanX;
      const scaleX = Math.min(scaleY * 1.05, Math.max(0.18, idealScaleX));

      const originX =
        p.mode === 'single' && kin.canCross && kin.drift < -p.d * 0.15
          ? width * 0.62
          : width * 0.38;

      const toScreen = (wx, wy) => ({
        x: originX + wx * scaleX,
        y: riverBot - wy * scaleY,
      });

      // Top green shore & subtle sandy edge
      const topGrad = ctx.createLinearGradient(0, 0, 0, riverTop);
      topGrad.addColorStop(0, p.isDark ? '#14532d' : '#15803d');
      topGrad.addColorStop(0.82, p.isDark ? '#166534' : '#22c55e');
      topGrad.addColorStop(1, p.isDark ? '#92400e' : '#eab308');
      ctx.fillStyle = topGrad;
      ctx.fillRect(0, 0, width, riverTop);

      // Bottom shore
      const botGrad = ctx.createLinearGradient(0, riverBot, 0, height);
      botGrad.addColorStop(0, p.isDark ? '#92400e' : '#eab308');
      botGrad.addColorStop(0.18, p.isDark ? '#166534' : '#22c55e');
      botGrad.addColorStop(1, p.isDark ? '#14532d' : '#15803d');
      ctx.fillStyle = botGrad;
      ctx.fillRect(0, riverBot, width, bankH);

      // Scenic bank trees
      const treeSpots = [0.08, 0.19, 0.78, 0.91];
      for (const s of treeSpots) {
        drawTree(ctx, width * s, bankH * 0.42, 9.5, p.isDark);
        drawTree(ctx, width * (1 - s * 0.9), riverBot + bankH * 0.58, 9, p.isDark);
      }

      // Rich river water gradient
      const waterGrad = ctx.createLinearGradient(0, riverTop, 0, riverBot);
      if (p.isDark) {
        waterGrad.addColorStop(0, '#0c4a6e');
        waterGrad.addColorStop(0.5, '#075985');
        waterGrad.addColorStop(1, '#082f49');
      } else {
        waterGrad.addColorStop(0, '#0284c7');
        waterGrad.addColorStop(0.5, '#0369a1');
        waterGrad.addColorStop(1, '#075985');
      }
      ctx.fillStyle = waterGrad;
      ctx.fillRect(0, riverTop, width, riverH);

      // Animated water current wave crests
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, riverTop, width, riverH);
      ctx.clip();

      ctx.strokeStyle = p.isDark ? 'rgba(186,230,253,0.22)' : 'rgba(255,255,255,0.34)';
      ctx.lineWidth = 1.5;
      const rows = 7;
      for (let r = 0; r < rows; r += 1) {
        const ry = riverTop + ((r + 0.5) / rows) * riverH;
        const offset = (ripplePhase + r * 37) % 80;
        for (let rx = -80 + offset; rx < width + 80; rx += 80) {
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.quadraticCurveTo(rx + 18, ry - 3.2, rx + 36, ry);
          ctx.quadraticCurveTo(rx + 54, ry + 3.2, rx + 66, ry);
          ctx.stroke();
        }
      }

      // Small stream direction chevrons when u > 0
      if (p.u > 0.2) {
        ctx.fillStyle = 'rgba(224,242,254,0.32)';
        ctx.font = '700 11px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`স্রোত u = ${fmtBn(p.u, 1)} m/s →`, 10, riverTop + 16);
      }
      ctx.restore();

      const ptO = toScreen(0, 0);
      const ptA = toScreen(0, p.d);

      // Dashed vertical reference line O -> A (straight across)
      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = 'rgba(255,255,255,0.72)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(ptO.x, ptO.y);
      ctx.lineTo(ptA.x, ptA.y);
      ctx.stroke();
      ctx.restore();

      // Start Ghat / Pier at O
      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.5;
      ctx.fillRect(ptO.x - 10, riverBot - 3, 20, 8);
      ctx.strokeRect(ptO.x - 10, riverBot - 3, 20, 8);

      // Target Flag at A (straight across)
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.arc(ptA.x, ptA.y, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 10.5px "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('A (সোজাসুজি)', ptA.x, Math.max(14, ptA.y - 16));
      ctx.fillText('O (ঘাট)', ptO.x, Math.min(height - 8, ptO.y + 22));

      // Width indicator on right edge
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1.2;
      const wxLine = width - 16;
      ctx.beginPath();
      ctx.moveTo(wxLine, riverTop + 4);
      ctx.lineTo(wxLine, riverBot - 4);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.font = '700 10px "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`d=${fmtBn(p.d, 0)}m`, wxLine - 5, riverTop + riverH * 0.52);
      ctx.restore();

      const tCur = Math.min(simTimeRef.current, maxTime);

      if (p.mode === 'single') {
        // Predicted landing pin B & drift bracket
        if (kin.canCross) {
          const ptBRaw = toScreen(kin.drift, p.d);
          const ptBX = Math.max(18, Math.min(width - 18, ptBRaw.x));

          ctx.save();
          ctx.setLineDash([6, 5]);
          ctx.strokeStyle = 'rgba(251,113,133,0.85)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(ptO.x, ptO.y);
          ctx.lineTo(ptBRaw.x, ptBRaw.y);
          ctx.stroke();
          ctx.restore();

          // Drift distance bracket on top bank when |drift| > 12m
          if (Math.abs(kin.drift) > 12) {
            ctx.save();
            ctx.strokeStyle = '#fda4af';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(ptA.x, riverTop - 4);
            ctx.lineTo(ptBX, riverTop - 4);
            ctx.stroke();
            ctx.fillStyle = '#fef2f2';
            ctx.font = '700 10px "Noto Sans Bengali", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(`x=${fmtBn(Math.abs(kin.drift), 0)}m`, (ptA.x + ptBX) / 2, riverTop - 9);
            ctx.restore();
          }

          ctx.fillStyle = Math.abs(kin.drift) <= 10 ? '#4ade80' : '#fb7185';
          ctx.beginPath();
          ctx.arc(ptBX, ptA.y, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }

        // Boat live position
        const boatWx = kin.vx * tCur;
        const boatWy = kin.vy * tCur;
        const boatRaw = toScreen(boatWx, boatWy);
        const boatX = Math.max(22, Math.min(width - 22, boatRaw.x));
        const boatY = Math.max(riverTop + 14, Math.min(riverBot - 14, boatRaw.y));

        // Actual travelled path
        if (tCur > 0.05) {
          ctx.save();
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(ptO.x, ptO.y);
          ctx.lineTo(boatRaw.x, boatRaw.y);
          ctx.stroke();
          ctx.restore();
        }

        // Boat hull heading along α
        drawBoatHull(ctx, boatX, boatY, -p.alphaDeg * DEG, '#fbbf24', '#78350f', '#0284c7', 1);

        // Live velocity vector triangle anchored at the boat
        if (p.showVectors) {
          const vScale = Math.min(4.6, Math.max(2.6, Math.min(width, riverH) / 55));
          const uLen = p.u * vScale;
          const vDx = Math.cos(-p.alphaDeg * DEG) * p.v * vScale;
          const vDy = Math.sin(-p.alphaDeg * DEG) * p.v * vScale;

          // v (boat's own velocity)
          drawArrow(ctx, boatX, boatY, boatX + vDx, boatY + vDy, '#38bdf8', 2.6, 'v', '#7dd3fc');
          // u (current added tip-to-tail)
          if (p.u > 0.2) {
            drawArrow(
              ctx,
              boatX + vDx,
              boatY + vDy,
              boatX + vDx + uLen,
              boatY + vDy,
              '#34d399',
              2.4,
              'u',
              '#6ee7b7'
            );
          }
          // w (resultant velocity)
          drawArrow(
            ctx,
            boatX,
            boatY,
            boatX + vDx + uLen,
            boatY + vDy,
            '#fb7185',
            2.9,
            'w',
            '#fda4af'
          );

          // Steering angle arc α
          ctx.save();
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(boatX, boatY, 22, -p.alphaDeg * DEG, 0, false);
          ctx.stroke();
          ctx.restore();
        }

        // Off-course warning badge if boat can't cross (α = 0° or 180°)
        if (!kin.canCross) {
          ctx.fillStyle = 'rgba(190,18,60,0.9)';
          ctx.beginPath();
          ctx.roundRect?.(width * 0.5 - 108, riverTop + 26, 216, 26, 8);
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.font = '700 11px "Noto Sans Bengali", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('α = ০° বা ১৮০° হলে ওপারে পৌঁছানো অসম্ভব!', width * 0.5, riverTop + 43);
        }
      } else {
        // Mode B: Race — Boat 1 (α=90° Fastest Time) vs Boat 2 (Straight Across, FIXED kin2 bug!)
        const t1 = Math.min(tCur, kinFast.time);
        const b1Raw = toScreen(kinFast.vx * t1, kinFast.vy * t1);
        const b1X = Math.max(20, Math.min(width - 20, b1Raw.x));
        const b1Y = Math.max(riverTop + 14, Math.min(riverBot - 14, b1Raw.y));

        // Boat 1 predicted & travelled paths
        if (kinFast.canCross) {
          const b1End = toScreen(kinFast.drift, p.d);
          ctx.save();
          ctx.setLineDash([5, 5]);
          ctx.strokeStyle = 'rgba(56,189,248,0.65)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(ptO.x, ptO.y);
          ctx.lineTo(b1End.x, b1End.y);
          ctx.stroke();
          ctx.restore();
        }
        if (t1 > 0.05) {
          ctx.save();
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.moveTo(ptO.x, ptO.y);
          ctx.lineTo(b1X, b1Y);
          ctx.stroke();
          ctx.restore();
        }
        drawBoatHull(ctx, b1X, b1Y, -Math.PI / 2, '#38bdf8', '#0c4a6e', '#fef08a', 1);
        ctx.fillStyle = '#e0f2fe';
        ctx.font = '800 10.5px "Noto Sans Bengali", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('১ (দ্রুততম)', b1X, b1Y - 19);

        // Boat 2: Straight across (only possible if v > u)
        if (p.v > p.u) {
          const t2 = Math.min(tCur, kinStraight.time);
          const b2Raw = toScreen(kinStraight.vx * t2, kinStraight.vy * t2);
          const b2X = Math.max(20, Math.min(width - 20, b2Raw.x));
          const b2Y = Math.max(riverTop + 14, Math.min(riverBot - 14, b2Raw.y));

          if (t2 > 0.05) {
            ctx.save();
            ctx.strokeStyle = '#fb923c';
            ctx.lineWidth = 2.8;
            ctx.beginPath();
            ctx.moveTo(ptO.x, ptO.y);
            ctx.lineTo(b2X, b2Y);
            ctx.stroke();
            ctx.restore();
          }
          drawBoatHull(
            ctx,
            b2X,
            b2Y,
            -alphaStraight * DEG,
            '#fb923c',
            '#7c2d12',
            '#ffffff',
            0.9
          );
          ctx.fillStyle = '#ffedd5';
          ctx.font = '800 10.5px "Noto Sans Bengali", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('২ (সোজাসুজি)', b2X, b2Y + 24);
        } else {
          ctx.fillStyle = 'rgba(180,83,9,0.92)';
          ctx.beginPath();
          ctx.roundRect?.(width * 0.5 - 125, riverTop + 26, 250, 26, 8);
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.font = '700 10.5px "Noto Sans Bengali", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('স্রোত বেশি (u ≥ v): নৌকা ২ সোজাসুজি যেতে পারবে না!', width * 0.5, riverTop + 43);
        }
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(drawFrame);
    };

    rafId = window.requestAnimationFrame(drawFrame);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, [simTimeRef]);

  return (
    <div
      ref={wrapperRef}
      className="relative h-[230px] w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 sm:h-[285px]"
    >
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="নদী ও নৌকা সিমুলেশন" />
    </div>
  );
}

// ---------- Simulation Tab ----------
function SimulationTab() {
  const isDark = useIsDarkMode();
  const { awardQuizXp } = useProgress();

  const [mode, setMode] = useState('single'); // 'single' | 'race'
  const [d, setD] = useState(400);
  const [u, setU] = useState(4);
  const [v, setV] = useState(10);
  const [alphaDeg, setAlphaDeg] = useState(90);
  const [showVectors, setShowVectors] = useState(true);
  const [playing, setPlaying] = useState(true);
  const [displayTime, setDisplayTime] = useState(0);
  const simTimeRef = useRef(0);
  const [presetWarning, setPresetWarning] = useState('');
  const [challengeSolved, setChallengeSolved] = useState(false);
  const awardedRef = useRef(false);

  const kin = useMemo(() => calcRiverKinematics(d, u, v, alphaDeg), [d, u, v, alphaDeg]);
  const kinFast = useMemo(() => calcRiverKinematics(d, u, v, 90), [d, u, v]);
  const kinStraight = useMemo(
    () => calcRiverKinematics(d, u, v, v > u ? Math.acos(-u / v) * RAD : 90),
    [d, u, v]
  );

  const maxTime =
    mode === 'single'
      ? kin.canCross
        ? kin.time
        : Math.max(12, d / Math.max(2, v))
      : v > u
      ? Math.max(kinFast.time, kinStraight.time)
      : kinFast.time;

  // Mini Lab Challenge (+20 XP): u = 6, v = 10, hit point A (|drift| <= 10m)
  useEffect(() => {
    if (awardedRef.current) return;
    if (
      mode === 'single' &&
      Math.abs(u - 6) < 0.05 &&
      Math.abs(v - 10) < 0.05 &&
      kin.canCross &&
      Math.abs(kin.drift) <= 10
    ) {
      awardedRef.current = true;
      setChallengeSolved(true);
      if (typeof awardQuizXp === 'function') {
        awardQuizXp();
      }
    }
  }, [mode, u, v, kin.canCross, kin.drift, awardQuizXp]);

  const handleSyncTime = useCallback((t) => {
    setDisplayTime(t);
  }, []);

  const resetCrossing = (nextPlay = true) => {
    simTimeRef.current = 0;
    setDisplayTime(0);
    setPlaying(nextPlay);
  };

  const applyParam = (setter, val) => {
    setPresetWarning('');
    setter(val);
    simTimeRef.current = 0;
    setDisplayTime(0);
  };

  const applyShortestDistance = () => {
    if (v <= u) {
      setPresetWarning(
        `সতর্কতা: স্রোতের বেগ (u = ${fmtBn(u, 1)} m/s) ≥ নৌকার বেগ (v = ${fmtBn(
          v,
          1
        )} m/s)! সোজাসুজি ওপারে পৌঁছানো অসম্ভব।`
      );
      return;
    }
    setPresetWarning('');
    const exactAlpha = Math.acos(-u / v) * RAD;
    setAlphaDeg(Number(exactAlpha.toFixed(1)));
    resetCrossing(true);
  };

  const applyShortestTime = () => {
    setPresetWarning('');
    setAlphaDeg(90);
    resetCrossing(true);
  };

  const startChallenge = () => {
    setPresetWarning('');
    setMode('single');
    setD(400);
    setU(6);
    setV(10);
    setAlphaDeg(90);
    resetCrossing(true);
  };

  const liveLatex =
    mode === 'single'
      ? `t = \\frac{${d}}{${v}\\sin(${alphaDeg.toFixed(1)}^\\circ)} = ${fmtLatex(
          kin.time,
          1
        )}\\text{ s}, \\qquad x = (${u} + ${v}\\cos ${alphaDeg.toFixed(1)}^\\circ)t = ${fmtLatex(
          kin.drift,
          1
        )}\\text{ m}`
      : `t_{\\text{১}} = \\frac{${d}}{${v}} = ${fmtLatex(kinFast.time, 1)}\\text{ s} \\;\\text{বনাম}\\; t_{\\text{২}} = ${
          v > u ? `${fmtLatex(kinStraight.time, 1)}\\text{ s}` : '\\text{অসম্ভব}'
        }`;

  return (
    <div className="space-y-3.5 pb-4">
      {/* Compact Mobile-First Mode Toggle */}
      <div className="glass-card grid grid-cols-2 gap-1.5 rounded-2xl p-1.5">
        <button
          type="button"
          onClick={() => {
            setMode('single');
            resetCrossing(true);
          }}
          className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-bold transition-colors sm:text-sm ${
            mode === 'single'
              ? 'bg-sky-600 text-white shadow-xs dark:bg-sky-500 dark:text-slate-950'
              : 'text-slate-700 hover:bg-white/70 dark:text-slate-200 dark:hover:bg-slate-800'
          }`}
        >
          <Ship className="h-4 w-4 shrink-0" />
          <span>একক নৌকা</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('race');
            resetCrossing(true);
          }}
          className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-bold transition-colors sm:text-sm ${
            mode === 'race'
              ? 'bg-indigo-600 text-white shadow-xs dark:bg-indigo-500 dark:text-slate-950'
              : 'text-slate-700 hover:bg-white/70 dark:text-slate-200 dark:hover:bg-slate-800'
          }`}
        >
          <Flag className="h-4 w-4 shrink-0" />
          <span>২টি নৌকার রেস</span>
        </button>
      </div>

      <GuidedBanner
        title={mode === 'single' ? 'নদী ও নৌকার আপেক্ষিক বেগ' : 'ন্যূনতম সময় বনাম সোজাসুজি রেস'}
        text={
          mode === 'single'
            ? 'নৌকার কোণ α বদলে দেখুন কীভাবে v, u ও লব্ধি বেগ w পরিবর্তিত হয় এবং কখন ঠিক A বিন্দুতে পৌঁছানো যায়।'
            : 'নৌকা ১ (α = ৯০° দ্রুততম সময়) এবং নৌকা ২ (সোজাসুজি পথ)—দুটিকে একসাথে চালিয়ে দেখুন কে আগে ওপারে পৌঁছে!'
        }
        readouts={
          mode === 'single'
            ? [
                {
                  label: 'সময় t',
                  value: kin.canCross ? fmtBn(kin.time, 1) : '∞',
                  unit: kin.canCross ? 's' : '',
                  toneClass: 'text-sky-700 dark:text-sky-300',
                },
                {
                  label: 'সরণ x',
                  value: kin.canCross ? fmtBn(Math.abs(kin.drift), 1) : '∞',
                  unit: kin.canCross ? 'm' : '',
                  toneClass:
                    kin.canCross && Math.abs(kin.drift) <= 10
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-rose-700 dark:text-rose-300',
                },
                {
                  label: 'লব্ধি বেগ w',
                  value: fmtBn(kin.w, 2),
                  unit: 'm/s',
                  toneClass: 'text-amber-700 dark:text-amber-300',
                },
              ]
            : [
                {
                  label: 'নৌকা ১ (৯০°)',
                  value: fmtBn(kinFast.time, 1),
                  unit: 's',
                  toneClass: 'text-sky-700 dark:text-sky-300',
                },
                {
                  label: 'নৌকা ২ (সোজা)',
                  value: v > u ? fmtBn(kinStraight.time, 1) : 'অসম্ভব',
                  unit: v > u ? 's' : '',
                  toneClass: 'text-amber-700 dark:text-amber-300',
                },
                {
                  label: 'সময়ের পার্থক্য',
                  value: v > u ? fmtBn(kinStraight.time - kinFast.time, 1) : '—',
                  unit: v > u ? 's' : '',
                  toneClass: 'text-emerald-700 dark:text-emerald-300',
                },
              ]
        }
      />

      <StickyCanvasShell title={mode === 'single' ? 'একক নৌকা সিমুলেশন' : '২টি নৌকার রেস মঞ্চ'}>
        <RiverCanvas
          mode={mode}
          d={d}
          u={u}
          v={v}
          alphaDeg={alphaDeg}
          showVectors={showVectors}
          playing={playing}
          simTimeRef={simTimeRef}
          onSyncTime={handleSyncTime}
          isDark={isDark}
        />

        {/* Scrubber & Quick Play Bar */}
        <div className="space-y-1.5 px-0.5 pt-1">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            <span>শুরু (০ s)</span>
            <span className="font-bold text-slate-900 dark:text-white">
              সময়: {fmtBn(displayTime, 1)} s / {fmtBn(maxTime, 1)} s
            </span>
            <span>ওপার</span>
          </div>
          <input
            type="range"
            min={0}
            max={Math.max(1, maxTime)}
            step={0.1}
            value={Math.min(displayTime, maxTime)}
            onChange={(e) => {
              const t = Number(e.target.value);
              setPlaying(false);
              simTimeRef.current = t;
              setDisplayTime(t);
            }}
            className="h-2 w-full cursor-pointer rounded-lg bg-slate-200 accent-sky-600 dark:bg-slate-700 dark:accent-sky-400"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPlaying((prev) => !prev)}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1 text-xs font-bold text-white hover:bg-sky-700 dark:bg-sky-500 dark:text-slate-950"
              >
                {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{playing ? 'বিরতি' : 'চালান'}</span>
              </button>
              <button
                type="button"
                onClick={() => resetCrossing(true)}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>রিসেট</span>
              </button>
            </div>
            {mode === 'single' && (
              <button
                type="button"
                onClick={() => setShowVectors((s) => !s)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  showVectors
                    ? 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-500/40 dark:bg-rose-500/20 dark:text-rose-200'
                    : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                ভেক্টর তীর: {showVectors ? 'চালু' : 'বন্ধ'}
              </button>
            )}
          </div>
        </div>
      </StickyCanvasShell>

      {presetWarning && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-950 dark:border-amber-700/70 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>{presetWarning}</span>
        </div>
      )}

      {/* Live Equation */}
      <div className="glass-card rounded-2xl p-3">
        <div className="mb-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
          লাইভ গতিবিদ্যার সমীকরণ
        </div>
        <div className="overflow-x-auto rounded-xl bg-white/80 px-3 py-2 dark:bg-slate-900/75">
          <FormulaRenderer latex={liveLatex} display />
        </div>
      </div>

      {/* Controls Card */}
      <div className="glass-card space-y-3.5 rounded-2xl p-3.5">
        <PracticalStepHeader
          step={1}
          title="নদী, স্রোত ও নৌকার মান নিয়ন্ত্রণ করুন"
          hint="দ্রুত বাটনে চাপ দিয়ে বিশেষ দুটি অবস্থা তুলনা করুন"
        />

        {mode === 'single' && (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={applyShortestDistance}
              className="min-h-[40px] rounded-xl border border-emerald-300/80 bg-emerald-50/80 px-2.5 py-2 text-[11px] font-bold text-emerald-900 hover:bg-emerald-100 dark:border-emerald-700/60 dark:bg-emerald-950/40 dark:text-emerald-200 sm:text-xs"
            >
              ন্যূনতম দূরত্ব (সোজাসুজি)
            </button>
            <button
              type="button"
              onClick={applyShortestTime}
              className="min-h-[40px] rounded-xl border border-sky-300/80 bg-sky-50/80 px-2.5 py-2 text-[11px] font-bold text-sky-900 hover:bg-sky-100 dark:border-sky-700/60 dark:bg-sky-950/40 dark:text-sky-200 sm:text-xs"
            >
              ন্যূনতম সময় (α = ৯০°)
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <SliderRow
            label="নদীর প্রস্থ d"
            value={d}
            min={100}
            max={1000}
            step={20}
            display={`${fmtBn(d, 0)} m`}
            accent="violet"
            onChange={(val) => applyParam(setD, val)}
          />
          <SliderRow
            label="স্রোতের বেগ u"
            value={u}
            min={0}
            max={15}
            step={0.5}
            display={`${fmtBn(u, 1)} m/s`}
            accent="emerald"
            onChange={(val) => applyParam(setU, val)}
          />
          <SliderRow
            label="নৌকার বেগ v"
            value={v}
            min={2}
            max={20}
            step={0.5}
            display={`${fmtBn(v, 1)} m/s`}
            accent="sky"
            onChange={(val) => applyParam(setV, val)}
          />
          {mode === 'single' && (
            <SliderRow
              label="স্রোতের সাথে কোণ α"
              value={alphaDeg}
              min={0}
              max={180}
              step={0.5}
              display={`${fmtBn(alphaDeg, 1)}°`}
              accent="amber"
              onChange={(val) => applyParam(setAlphaDeg, val)}
            />
          )}
        </div>
      </div>

      {/* Mini Lab Challenge (+20 XP) */}
      <div
        className={`glass-card rounded-2xl border p-3.5 ${
          challengeSolved
            ? 'border-emerald-400/70 bg-emerald-50/70 dark:border-emerald-500/40 dark:bg-emerald-950/30'
            : 'border-amber-300/70 bg-amber-50/60 dark:border-amber-500/35 dark:bg-amber-950/25'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <div
              className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                challengeSolved ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-white'
              }`}
            >
              {challengeSolved ? <Award className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
            </div>
            <div>
              <p className="text-xs font-extrabold text-slate-900 dark:text-white sm:text-sm">
                {challengeSolved
                  ? 'চ্যালেঞ্জ সম্পন্ন হয়েছে! (+20 XP)'
                  : 'মিনি ল্যাব চ্যালেঞ্জ (+20 XP)'}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                {challengeSolved
                  ? 'সঠিক! cos α = −৬/১০ = −০.৬ হওয়ায় α ≈ ১২৬.৯° কোণে চালালে নৌকা ঠিক সোজাসুজি A বিন্দুতে পৌঁছে।'
                  : 'স্রোতের বেগ u = ৬ m/s ও নৌকার বেগ v = ১০ m/s রেখে এমন কোণ α বেছে নিন যাতে নৌকা ঠিক A বিন্দুতে (|x| ≤ ১০ m) পৌঁছায়!'}
              </p>
            </div>
          </div>
          {!challengeSolved && (
            <button
              type="button"
              onClick={startChallenge}
              className="shrink-0 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700 dark:bg-amber-500 dark:text-slate-950"
            >
              চ্যালেঞ্জ লোড
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function SliderRow({ label, value, min, max, step, display, accent, onChange }) {
  const accentMap = {
    sky: 'accent-sky-600 dark:accent-sky-400',
    emerald: 'accent-emerald-600 dark:accent-emerald-400',
    amber: 'accent-amber-500 dark:accent-amber-400',
    violet: 'accent-indigo-600 dark:accent-indigo-400',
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

// ---------- Tab 2: Derivation ----------
function DerivationTab() {
  const steps = [
    {
      num: '১',
      title: 'বেগের উপাংশ ও লব্ধি বেগ',
      desc: 'স্রোতের সাথে α কোণে v বেগে নৌকা চালালে x ও y অক্ষ বরাবর মোট বেগ ও লব্ধি মান:',
      latex: 'v_x = u + v\\cos\\alpha, \\quad v_y = v\\sin\\alpha, \\quad w = \\sqrt{u^2 + v^2 + 2uv\\cos\\alpha}',
    },
    {
      num: '২',
      title: 'নদী পারাপারের সময় (t)',
      desc: 'নদী পার হওয়ার জন্য শুধু প্রস্থ বরাবর বেগ (v sin α) দায়ী:',
      latex: 't = \\frac{d}{v\\sin\\alpha}',
    },
    {
      num: '৩',
      title: 'ন্যূনতম সময়ে পারাপার',
      desc: 'sin α-এর সর্বোচ্চ মান ১ (যখন α = ৯০°), তাই সোজা আড়াআড়ি রওনা দিলে সময় সবচেয়ে কম লাগে:',
      latex: 't_{\\min} = \\frac{d}{v} \\qquad (\\alpha = 90^\\circ)',
    },
    {
      num: '৪',
      title: 'ন্যূনতম দূরত্বে (সোজাসুজি) পারাপার',
      desc: 'স্রোতের দিকে সরণ শূন্য রাখতে (v_x = 0) উজানের দিকে চালনা করতে হয়, যা কেবল v > u হলেই সম্ভব:',
      latex: 'u + v\\cos\\alpha = 0 \\implies \\cos\\alpha = -\\frac{u}{v}',
    },
  ];

  return (
    <div className="space-y-3 pb-4">
      <div className="glass-card rounded-2xl p-3.5">
        <div className="mb-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
          নদী ও নৌকার মূল সূত্রাবলি
        </div>
        <div className="overflow-x-auto rounded-xl bg-white/80 px-3 py-2 dark:bg-slate-900/75">
          <FormulaRenderer latex={'t = \\frac{d}{v\\sin\\alpha} \\;|\\; \\cos\\alpha = -\\frac{u}{v}'} display />
        </div>
      </div>

      {steps.map((s) => (
        <div key={s.num} className="glass-card rounded-2xl p-3.5">
          <div className="mb-1.5 flex items-center gap-2">
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-sky-100 text-xs font-bold text-sky-800 dark:bg-sky-500/20 dark:text-sky-200">
              {s.num}
            </span>
            <h4 className="text-xs font-bold text-slate-900 dark:text-white sm:text-sm">
              {s.title}
            </h4>
          </div>
          <p className="mb-2 text-xs leading-relaxed text-slate-700 dark:text-slate-200">{s.desc}</p>
          <div className="overflow-x-auto rounded-xl bg-white/80 px-3 py-2 dark:bg-slate-900/75">
            <FormulaRenderer latex={s.latex} display />
          </div>
        </div>
      ))}
    </div>
  );
}

// ---------- Tab 3: Why & How ----------
function WhyHowTab() {
  const [openIdx, setOpenIdx] = useState(0);
  const items = [
    {
      q: '৯০° কোণে চালালে সবচেয়ে কম সময়ে ওপারে পৌঁছানো যায় কেন?',
      a: 'পারাপারের সময় t = d / (v sin α)। যেহেতু α = ৯০° হলে sin α-এর মান সর্বোচ্চ (১) হয়, তাই নৌকার পুরো বেগই নদী পার হওয়ার কাজে ব্যয় হয় এবং সময় সর্বনিম্ন হয়। তবে স্রোতের কারণে নৌকাটি কিছুটা ভাটিতে নেমে যায়।',
    },
    {
      q: 'স্রোতের বেগ নৌকার চেয়ে বেশি হলে সোজা পার হওয়া যায় না কেন?',
      a: 'সোজাসুজি পার হতে হলে cos α = −u/v শর্ত মানতে হয়। কিন্তু u ≥ v হলে |cos α| ≥ 1 হয়ে যায়—যা বাস্তবে কোনো কোণের জন্য সম্ভব নয়। তখন স্রোত নৌকাটিকে সবসময় ভাটিতে ভাসিয়ে নেবে।',
    },
    {
      q: 'সোজাসুজি পারাপার আর দ্রুততম পারাপার—কোনটি কখন ব্যবহার করবেন?',
      a: 'নদীতে কেউ ডুবে গেলে বা জরুরি উদ্ধার কাজে সময় বাঁচাতে ৯০° কোণে চালানো উচিত। আর ঠিক ওপারের নির্ধারিত ঘাটে (যেমন ফেরিঘাটে) নামতে চাইলে উজানের দিকে α = cos⁻¹(−u/v) কোণে চালাতে হবে।',
    },
  ];

  return (
    <div className="space-y-2.5 pb-4">
      <div className="glass-card rounded-2xl p-4">
        <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
          কেন এবং কীভাবে কাজ করে?
        </h3>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
          প্রতিটি প্রশ্নে ট্যাপ করে সহজ বাংলায় ব্যাখ্যা পড়ুন।
        </p>
      </div>
      {items.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div key={item.q} className="glass-card overflow-hidden rounded-2xl">
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? -1 : idx)}
              aria-expanded={isOpen}
              className="flex min-h-[50px] w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs font-bold text-slate-900 hover:bg-white/50 dark:text-white dark:hover:bg-white/5 sm:text-sm"
            >
              <span>{item.q}</span>
              {isOpen ? (
                <ChevronDown className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
              ) : (
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-300" />
              )}
            </button>
            {isOpen && (
              <div className="border-t border-slate-200/70 px-4 py-3 text-xs leading-relaxed text-slate-700 dark:border-white/10 dark:text-slate-200">
                {item.a}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ---------- Tab 4: Practical Table + Theme-Aware SVG Graph ----------
function PracticalTab() {
  const isDark = useIsDarkMode();
  const sampleD = 400;
  const sampleU = 5;
  const sampleV = 10;
  const [angle, setAngle] = useState(90);
  const [rows, setRows] = useState(() =>
    [45, 60, 90, 120, 135].map((a, i) => {
      const k = calcRiverKinematics(sampleD, sampleU, sampleV, a);
      return { id: i + 1, a, t: k.time, x: k.drift };
    })
  );

  const curK = calcRiverKinematics(sampleD, sampleU, sampleV, angle);

  const addReading = () => {
    setRows((prev) =>
      [
        ...prev.filter((r) => Math.abs(r.a - angle) > 0.5),
        { id: Date.now(), a: angle, t: curK.time, x: curK.drift },
      ].sort((a, b) => a.a - b.a)
    );
  };

  const svgW = 520;
  const svgH = 250;
  const padL = 52;
  const padR = 22;
  const padT = 22;
  const padB = 46;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const maxT = 120;

  const mapX = (deg) => padL + ((deg - 20) / 140) * plotW;
  const mapY = (t) => padT + plotH - (Math.min(maxT, t) / maxT) * plotH;

  const curvePts = Array.from({ length: 71 }, (_, i) => {
    const a = 20 + i * 2;
    const t = Math.min(maxT, calcRiverKinematics(sampleD, sampleU, sampleV, a).time);
    return `${mapX(a).toFixed(1)},${mapY(t).toFixed(1)}`;
  }).join(' ');

  const axisColor = isDark ? '#cbd5e1' : '#334155';
  const gridColor = isDark ? '#334155' : '#cbd5e1';
  const labelColor = isDark ? '#e2e8f0' : '#1e293b';
  const mutedColor = isDark ? '#94a3b8' : '#475569';

  return (
    <div className="space-y-3.5 pb-4">
      <div className="glass-card rounded-2xl p-3.5">
        <PracticalStepHeader
          step={1}
          title="কোণ α বদলে সময় ও সরণ রেকর্ড করুন"
          hint="স্থির মান: d = ৪০০ m, u = ৫ m/s, v = ১০ m/s"
        />
        <div className="max-w-md">
          <SliderRow
            label={`কোণ α (সময় t = ${fmtBn(curK.time, 1)} s, সরণ x = ${fmtBn(curK.drift, 1)} m)`}
            value={angle}
            min={20}
            max={160}
            step={5}
            display={`${fmtBn(angle, 0)}°`}
            accent="sky"
            onChange={setAngle}
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={addReading}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-sky-700"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>রিডিং নিন</span>
          </button>
          <button
            type="button"
            onClick={() => setRows([])}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 dark:border-rose-900/60 dark:bg-rose-500/10 dark:text-rose-300"
          >
            সব মুছুন
          </button>
        </div>
      </div>

      <div className="glass-card rounded-2xl p-3.5">
        <PracticalStepHeader
          step={2}
          title="পর্যবেক্ষণ ছক"
          hint={`মোট ${toBengaliNumber(rows.length)}টি রিডিং`}
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[310px] text-center text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300">
                <th className="py-2 font-bold">কোণ α</th>
                <th className="py-2 font-bold">সময় t (s)</th>
                <th className="py-2 font-bold">সরণ x (m)</th>
                <th className="py-2 font-bold">মুছুন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
              {rows.map((r) => (
                <tr
                  key={r.id}
                  className={
                    r.a === 90
                      ? 'bg-sky-50/70 font-bold text-sky-900 dark:bg-sky-950/35 dark:text-sky-200'
                      : 'text-slate-800 dark:text-slate-200'
                  }
                >
                  <td className="py-2">{fmtBn(r.a, 0)}°</td>
                  <td className="py-2 text-sky-700 dark:text-sky-300">{fmtBn(r.t, 1)}</td>
                  <td className="py-2 text-emerald-700 dark:text-emerald-300">{fmtBn(r.x, 1)}</td>
                  <td className="py-2">
                    <button
                      type="button"
                      aria-label="রিডিং মুছুন"
                      onClick={() => setRows((p) => p.filter((item) => item.id !== r.id))}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:text-rose-600 dark:text-slate-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="glass-card rounded-2xl p-3.5">
        <PracticalStepHeader
          step={3}
          title="কোণ α বনাম পারাপারের সময় t লেখচিত্র"
          hint="ঠিক ৯০° কোণে সময় সর্বনিম্ন (৪০ সেকেন্ড)"
        />
        <div className="mt-2 overflow-hidden rounded-xl border border-slate-200/80 bg-white/85 p-2 dark:border-slate-700/80 dark:bg-slate-900/90">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="h-auto w-full"
            role="img"
            aria-label="কোণ বনাম পারাপারের সময় লেখচিত্র"
          >
            {[0, 30, 60, 90, 120].map((v) => (
              <g key={`gy-${v}`}>
                <line
                  x1={padL}
                  y1={mapY(v)}
                  x2={padL + plotW}
                  y2={mapY(v)}
                  stroke={gridColor}
                  strokeWidth={v === 0 ? 1.4 : 1}
                  strokeDasharray={v === 0 ? undefined : '4 4'}
                />
                <text
                  x={padL - 8}
                  y={mapY(v) + 4}
                  textAnchor="end"
                  fontSize="11"
                  fontWeight="600"
                  fill={mutedColor}
                >
                  {toBengaliNumber(v)}
                </text>
              </g>
            ))}

            {[20, 45, 60, 90, 120, 135, 160].map((a) => (
              <g key={`gx-${a}`}>
                <line
                  x1={mapX(a)}
                  y1={padT}
                  x2={mapX(a)}
                  y2={padT + plotH}
                  stroke={gridColor}
                  strokeWidth={1}
                  strokeDasharray="4 4"
                />
                <text
                  x={mapX(a)}
                  y={padT + plotH + 17}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="600"
                  fill={mutedColor}
                >
                  {toBengaliNumber(a)}°
                </text>
              </g>
            ))}

            <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke={axisColor} strokeWidth="2" />
            <line
              x1={padL}
              y1={padT + plotH}
              x2={padL + plotW}
              y2={padT + plotH}
              stroke={axisColor}
              strokeWidth="2"
            />

            <polyline
              fill="none"
              stroke={isDark ? '#38bdf8' : '#0284c7'}
              strokeWidth="3"
              strokeLinejoin="round"
              points={curvePts}
            />

            {rows.map((r) => (
              <circle
                key={r.id}
                cx={mapX(r.a)}
                cy={mapY(r.t)}
                r="4.8"
                fill="#f43f5e"
                stroke={isDark ? '#0f172a' : '#ffffff'}
                strokeWidth="1.8"
              />
            ))}

            <circle
              cx={mapX(angle)}
              cy={mapY(curK.time)}
              r="5.5"
              fill={isDark ? '#fbbf24' : '#d97706'}
              stroke={isDark ? '#0f172a' : '#ffffff'}
              strokeWidth="2"
            />

            <text
              x={padL + plotW / 2}
              y={svgH - 8}
              textAnchor="middle"
              fontSize="12"
              fontWeight="700"
              fill={labelColor}
            >
              নৌকার কোণ α (ডিগ্রি)
            </text>
            <text
              x={15}
              y={padT + plotH / 2}
              textAnchor="middle"
              fontSize="12"
              fontWeight="700"
              fill={labelColor}
              transform={`rotate(-90 15 ${padT + plotH / 2})`}
            >
              পারাপারের সময় t (s)
            </text>
          </svg>
        </div>
      </div>
    </div>
  );
}

// ---------- Tab 5: Real-World Applications (3 Unique Cards!) ----------
function ApplicationTab() {
  const apps = [
    {
      icon: Ship,
      title: 'ফেরি পারাপার ও নৌচালনা',
      tag: 'সোজাসুজি পারাপার',
      latex: '\\cos\\alpha = -\\frac{u}{v}',
      accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'খরস্রোতা নদীতে ফেরি চালকেরা স্রোতের বেগ হিসাব করে উজানের দিকে নির্দিষ্ট কোণে চালান যেন ঠিক ওপারের ঘাটেই ভিড়তে পারেন।',
    },
    {
      icon: Waves,
      title: 'জরুরি উদ্ধার অভিযান',
      tag: 'ন্যূনতম সময়',
      latex: 't_{\\min} = \\frac{d}{v}',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'বন্যা বা নদী দুর্ঘটনায় দ্রুততম সময়ে ওপারে পৌঁছানোর জন্য উদ্ধারকারী বোট সরাসরি ৯০° কোণে আড়াআড়ি রওনা দেয়।',
    },
    {
      icon: Plane,
      title: 'বিমান ও জাহাজের কোর্স নির্ধারণ',
      tag: 'আপেক্ষিক বেগ',
      latex: '\\vec{w} = \\vec{v} + \\vec{u}',
      accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      desc: 'আকাশে পার্শ্ব-বাতাস (crosswind) ও সমুদ্রস্রোতের বিপরীতে ঠিক গন্তব্যে পৌঁছাতে পাইলট ও নাবিকরা ঠিক একই ভেক্টর সূত্র ব্যবহার করেন।',
    },
  ];

  return (
    <div className="grid gap-3 pb-4 md:grid-cols-3">
      {apps.map((app) => {
        const Icon = app.icon;
        return (
          <div key={app.title} className="glass-card flex flex-col rounded-2xl p-4">
            <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${app.accent}`}>
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-3 text-[11px] font-bold text-slate-600 dark:text-slate-300">
              {app.tag}
            </p>
            <h3 className="mt-0.5 text-sm font-extrabold text-slate-900 dark:text-white">
              {app.title}
            </h3>
            <div className="my-2 overflow-x-auto rounded-lg bg-white/80 px-2 py-1.5 dark:bg-slate-900/75">
              <FormulaRenderer latex={app.latex} display />
            </div>
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">{app.desc}</p>
          </div>
        );
      })}
    </div>
  );
}

export function RiverBoatKinematicsLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
