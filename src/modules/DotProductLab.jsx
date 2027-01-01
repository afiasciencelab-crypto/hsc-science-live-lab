import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Compass,
  Gauge,
  Hammer,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Sun,
  Target,
  Trash2,
  Trophy,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { StickyCanvasShell } from '../components/StickyCanvasShell';
import { useProgress } from '../context/ProgressContext';
import { toBengaliNumber } from '../data/subjects';

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;

function formatNum(value, decimals = 2) {
  if (!Number.isFinite(value)) return '0';
  const rounded = Number(value.toFixed(decimals));
  return Object.is(rounded, -0) ? '0' : rounded.toString();
}

function fmtBn(value, decimals = 2) {
  return toBengaliNumber(formatNum(value, decimals));
}

function parseSafeNumber(raw, fallback = 0) {
  if (raw === '' || raw === '-' || raw === '+') return fallback;
  const num = Number(raw);
  return Number.isFinite(num) ? Math.max(-50, Math.min(50, num)) : fallback;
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

function drawArrow(ctx, x1, y1, x2, y2, color, width = 3, label = '', lx = 0, ly = 0, textColor = null) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 3) return;
  const ang = Math.atan2(dy, dx);
  const head = Math.min(11, Math.max(7, len * 0.22));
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
    ctx.fillStyle = textColor || color;
    ctx.font = '700 11px "IBM Plex Mono", "Noto Sans Bengali", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, (x1 + x2) * 0.5 + lx, (y1 + y2) * 0.5 + ly);
  }
  ctx.restore();
}

function drawRightAngleMark(ctx, fx, fy, ux1, uy1, ux2, uy2, size, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(fx + ux1 * size, fy + uy1 * size);
  ctx.lineTo(fx + (ux1 + ux2) * size, fy + (uy1 + uy2) * size);
  ctx.lineTo(fx + ux2 * size, fy + uy2 * size);
  ctx.stroke();
  ctx.restore();
}

/* ========================================================
   MODE A: Dot Product & Orthogonal Projection Canvas
   ======================================================== */
function DotProductCanvas({ magA, magB, thetaDeg, projMode, onDragA, onDragB, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const dragRef = useRef(null);
  const geomRef = useRef({ ox: 180, oy: 175, scale: 8 });

  const getCoord = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handlePointerDown = (e) => {
    const pos = getCoord(e);
    if (!pos) return;
    const { ox, oy, scale } = geomRef.current;
    const ax = ox + magA * scale;
    const ay = oy;
    const bx = ox + magB * Math.cos(thetaDeg * DEG) * scale;
    const by = oy - magB * Math.sin(thetaDeg * DEG) * scale;

    if (Math.hypot(pos.x - bx, pos.y - by) < 30) {
      dragRef.current = 'B';
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } else if (Math.hypot(pos.x - ax, pos.y - ay) < 30) {
      dragRef.current = 'A';
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current) return;
    const pos = getCoord(e);
    if (!pos) return;
    const { ox, oy, scale } = geomRef.current;
    if (dragRef.current === 'A') {
      const nextA = Math.max(1, Math.min(20, Math.round((pos.x - ox) / scale)));
      onDragA(nextA);
    } else {
      const dx = (pos.x - ox) / scale;
      const dy = (oy - pos.y) / scale;
      const nextB = Math.max(1, Math.min(20, Math.round(Math.hypot(dx, dy))));
      const nextTheta = Math.max(0, Math.min(180, Math.round(Math.atan2(Math.max(0, dy), dx) * RAD)));
      onDragB(nextB, nextTheta);
    }
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return undefined;

    const draw = () => {
      const rect = wrapper.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(290, Math.round(rect.width));
      const h = Math.max(210, Math.round(rect.height));

      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Balanced origin so θ = 180° with |A| = 20, |B| = 20 stays comfortably inside view
      const scale = Math.min(w / 46, h / 28);
      const ox = w * 0.5;
      const oy = h * 0.78;
      geomRef.current = { ox, oy, scale };

      ctx.save();
      ctx.scale(dpr, dpr);

      ctx.fillStyle = isDark ? '#0f172a' : '#f8fafc';
      ctx.fillRect(0, 0, w, h);

      // Subtle Cartesian grid
      const step = Math.max(18, 4 * scale);
      ctx.strokeStyle = isDark ? 'rgba(51,65,85,0.42)' : 'rgba(203,213,225,0.65)';
      ctx.lineWidth = 1;
      for (let x = ox % step; x < w; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = oy % step; y < h; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Main horizontal axis reference
      ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.35)' : 'rgba(100,116,139,0.32)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(12, oy);
      ctx.lineTo(w - 12, oy);
      ctx.stroke();

      const theta = thetaDeg * DEG;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const aTip = { x: ox + magA * scale, y: oy };
      const bTip = { x: ox + magB * cosT * scale, y: oy - magB * sinT * scale };

      const isZero = Math.abs(thetaDeg - 90) <= 0.6;
      const isPos = thetaDeg < 90 - 0.6;
      const projColor = isZero ? '#f59e0b' : isPos ? '#10b981' : '#f43f5e';
      const projTextColor = isDark
        ? isZero
          ? '#fcd34d'
          : isPos
          ? '#6ee7b7'
          : '#fda4af'
        : isZero
        ? '#b45309'
        : isPos
        ? '#047857'
        : '#be123c';

      if (projMode === 'B_on_A') {
        const projVal = magB * cosT;
        const foot = { x: ox + projVal * scale, y: oy };

        // Dashed extension line when projection lands on negative side
        if (projVal < -0.2) {
          ctx.save();
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = isDark ? 'rgba(56,189,248,0.4)' : 'rgba(2,132,199,0.45)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(foot.x - 8, oy);
          ctx.stroke();
          ctx.restore();
        }

        // Highlighted signed projection bar
        if (Math.abs(projVal) > 0.1) {
          ctx.save();
          ctx.strokeStyle = projColor;
          ctx.lineWidth = 7;
          ctx.lineCap = 'round';
          ctx.globalAlpha = 0.34;
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(foot.x, foot.y);
          ctx.stroke();
          ctx.restore();
        }

        // Perpendicular drop line from B tip to A's line
        ctx.save();
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = projColor;
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.moveTo(bTip.x, bTip.y);
        ctx.lineTo(foot.x, foot.y);
        ctx.stroke();
        ctx.restore();

        // Right-angle corner mark at foot
        if (Math.abs(bTip.y - foot.y) > 12) {
          const signX = foot.x >= ox ? -1 : 1;
          drawRightAngleMark(ctx, foot.x, foot.y, signX, 0, 0, -1, 8, projColor);
        }

        if (Math.abs(projVal) > 1.0) {
          ctx.fillStyle = projTextColor;
          ctx.font = '700 10.5px "IBM Plex Mono", "Noto Sans Bengali", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`B cos θ = ${fmtBn(projVal, 1)}`, (ox + foot.x) * 0.5, oy + 20);
        } else if (isZero) {
          ctx.fillStyle = projTextColor;
          ctx.font = '700 10.5px "Noto Sans Bengali", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('অভিক্ষেপ = ০ (লম্ব)', ox, oy + 20);
        }
      } else {
        // Projection of A onto line of B
        const ux = cosT;
        const uy = -sinT;
        const projVal = magA * cosT;
        const foot = { x: ox + projVal * scale * ux, y: oy + projVal * scale * uy };

        if (projVal < -0.2) {
          ctx.save();
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = isDark ? 'rgba(52,211,153,0.4)' : 'rgba(5,150,105,0.45)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(foot.x - ux * 10, foot.y - uy * 10);
          ctx.stroke();
          ctx.restore();
        }

        if (Math.abs(projVal) > 0.1) {
          ctx.save();
          ctx.strokeStyle = '#8b5cf6';
          ctx.lineWidth = 7;
          ctx.lineCap = 'round';
          ctx.globalAlpha = 0.34;
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(foot.x, foot.y);
          ctx.stroke();
          ctx.restore();
        }

        ctx.save();
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = '#8b5cf6';
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.moveTo(aTip.x, aTip.y);
        ctx.lineTo(foot.x, foot.y);
        ctx.stroke();
        ctx.restore();

        const dropLen = Math.hypot(aTip.x - foot.x, aTip.y - foot.y);
        if (dropLen > 12 && Math.abs(sinT) > 0.12) {
          const dxN = (aTip.x - foot.x) / dropLen;
          const dyN = (aTip.y - foot.y) / dropLen;
          const signU = projVal >= 0 ? -1 : 1;
          drawRightAngleMark(ctx, foot.x, foot.y, ux * signU, uy * signU, dxN, dyN, 8, '#8b5cf6');
        }

        ctx.fillStyle = isDark ? '#c4b5fd' : '#6d28d9';
        ctx.font = '700 10.5px "IBM Plex Mono", "Noto Sans Bengali", sans-serif';
        ctx.textAlign = 'center';
        const labelX = (ox + foot.x) * 0.5 - uy * 16;
        const labelY = (oy + foot.y) * 0.5 + ux * 16;
        ctx.fillText(isZero ? 'A cos θ = ০' : `A cos θ = ${fmtBn(projVal, 1)}`, labelX, labelY);
      }

      // Angle arc θ
      if (thetaDeg > 3) {
        const arcR = Math.min(28, Math.max(18, Math.min(magA, magB) * scale * 0.45));
        ctx.save();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ox, oy, arcR, -theta, 0, false);
        ctx.stroke();
        ctx.fillStyle = isDark ? '#fcd34d' : '#b45309';
        ctx.font = '700 10.5px "IBM Plex Mono", "Noto Sans Bengali", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          `θ=${toBengaliNumber(thetaDeg)}°`,
          ox + (arcR + 20) * Math.cos(theta * 0.5),
          oy - (arcR + 14) * Math.sin(theta * 0.5)
        );
        ctx.restore();
      }

      // Main vectors A and B
      drawArrow(
        ctx,
        ox,
        oy,
        aTip.x,
        aTip.y,
        '#0ea5e9',
        3.2,
        `A (${toBengaliNumber(magA)})`,
        0,
        -15,
        isDark ? '#7dd3fc' : '#0369a1'
      );
      drawArrow(
        ctx,
        ox,
        oy,
        bTip.x,
        bTip.y,
        '#10b981',
        3.2,
        `B (${toBengaliNumber(magB)})`,
        thetaDeg < 90 ? -20 : 20,
        thetaDeg === 0 || thetaDeg === 180 ? -15 : -10,
        isDark ? '#6ee7b7' : '#047857'
      );

      // Interactive drag knobs
      const drawKnob = (pt, fill, r = 6.5) => {
        ctx.save();
        ctx.fillStyle = fill;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      };
      drawKnob({ x: ox, y: oy }, isDark ? '#94a3b8' : '#334155', 5);
      drawKnob(aTip, '#0284c7');
      drawKnob(bTip, '#059669');

      // Hint strip
      ctx.fillStyle = isDark ? '#cbd5e1' : '#334155';
      ctx.font = '700 10.5px "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('A বা B এর তীরের মাথা সরাসরি টেনে কোণ ও দৈর্ঘ্য বদলান', 12, 10);

      // Orthogonal badge
      if (isZero) {
        ctx.fillStyle = isDark ? 'rgba(245,158,11,0.2)' : 'rgba(254,243,199,0.95)';
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect?.(w - 118, 8, 106, 22, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = isDark ? '#fcd34d' : '#92400e';
        ctx.font = '700 10.5px "Noto Sans Bengali", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('পরস্পর লম্ব (⊥)', w - 65, 19);
      }

      ctx.restore();
    };

    draw();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(draw) : null;
    if (ro) ro.observe(wrapper);
    return () => {
      if (ro) ro.disconnect();
    };
  }, [magA, magB, thetaDeg, projMode, isDark]);

  return (
    <div
      ref={wrapperRef}
      className="glass-subtle sim-canvas-stage relative h-[215px] w-full overflow-hidden rounded-xl sm:h-[260px]"
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="block h-full w-full cursor-grab touch-none active:cursor-grabbing"
        aria-label="ভেক্টরের স্কেলার ডট গুণন ও লম্ব অভিক্ষেপ সিমুলেশন"
      />
    </div>
  );
}

/* ========================================================
   MODE B: Mechanical Work Track Canvas (W = F·s)
   ======================================================== */
function WorkTrackCanvas({ force, disp, thetaDeg, isPlaying, resetTick, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const progressRef = useRef(0);
  const propsRef = useRef({ force, disp, thetaDeg, isPlaying, isDark });

  useEffect(() => {
    propsRef.current = { force, disp, thetaDeg, isPlaying, isDark };
  }, [force, disp, thetaDeg, isPlaying, isDark]);

  useEffect(() => {
    progressRef.current = 0;
  }, [resetTick]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return undefined;

    let rafId = 0;
    let lastTs = 0;

    const renderFrame = (ts) => {
      const { force: f, disp: s, thetaDeg: th, isPlaying: playing, isDark: dark } = propsRef.current;
      const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0;
      lastTs = ts;

      if (playing) {
        progressRef.current = (progressRef.current + dt * 0.42) % 1;
      }

      const rect = wrapper.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(290, Math.round(rect.width));
      const h = Math.max(210, Math.round(rect.height));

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

        // Background sky/lab surface
        const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
        if (dark) {
          bgGrad.addColorStop(0, '#0f172a');
          bgGrad.addColorStop(1, '#1e293b');
        } else {
          bgGrad.addColorStop(0, '#f8fafc');
          bgGrad.addColorStop(1, '#e2e8f0');
        }
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);

        // Subtle floor track
        const floorY = h - 54;
        ctx.fillStyle = dark ? '#334155' : '#94a3b8';
        ctx.fillRect(0, floorY, w, 7);

        // Diagonal floor hatch lines
        ctx.strokeStyle = dark ? 'rgba(148,163,184,0.2)' : 'rgba(71,85,105,0.22)';
        ctx.lineWidth = 1.2;
        for (let x = -10; x < w + 20; x += 18) {
          ctx.beginPath();
          ctx.moveTo(x, floorY + 7);
          ctx.lineTo(x - 10, floorY + 18);
          ctx.stroke();
        }

        // Dynamic track mapping
        const blockW = 58;
        const blockH = 38;
        const startX = Math.max(58, w * 0.24);
        const maxTrackPx = Math.max(85, w - startX - blockW - 38);
        const trackLenPx = Math.min(maxTrackPx, Math.max(48, (s / 20) * maxTrackPx));
        const animOffset = playing ? progressRef.current * trackLenPx : 0;

        // Tick markers along displacement s
        const startCenterX = startX + blockW * 0.5;
        ctx.strokeStyle = dark ? 'rgba(16,185,129,0.45)' : 'rgba(5,150,105,0.45)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(startCenterX, floorY + 26);
        ctx.lineTo(startCenterX + trackLenPx, floorY + 26);
        ctx.stroke();
        for (let i = 0; i <= 4; i += 1) {
          const tx = startCenterX + (trackLenPx * i) / 4;
          ctx.beginPath();
          ctx.moveTo(tx, floorY + 22);
          ctx.lineTo(tx, floorY + 30);
          ctx.stroke();
        }

        // Ghost outline at starting position when animating
        const blockX = startX + animOffset;
        const blockY = floorY - blockH - 6;
        if (playing && animOffset > 4) {
          ctx.save();
          ctx.setLineDash([4, 3]);
          ctx.strokeStyle = dark ? 'rgba(56,189,248,0.45)' : 'rgba(2,132,199,0.45)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.roundRect?.(startX, blockY, blockW, blockH, 8);
          ctx.stroke();
          ctx.restore();
        }

        // Block body
        const blockGrad = ctx.createLinearGradient(blockX, blockY, blockX, blockY + blockH);
        blockGrad.addColorStop(0, '#0ea5e9');
        blockGrad.addColorStop(1, '#0369a1');
        ctx.fillStyle = blockGrad;
        ctx.beginPath();
        ctx.roundRect?.(blockX, blockY, blockW, blockH, 8);
        ctx.fill();
        ctx.strokeStyle = dark ? '#7dd3fc' : '#0c4a6e';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Mass label on block
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 12px "IBM Plex Mono", "Noto Sans Bengali", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('বস্তু', blockX + blockW * 0.5, blockY + blockH * 0.5);

        // Wheels
        [blockX + 15, blockX + blockW - 15].forEach((wx) => {
          ctx.fillStyle = dark ? '#0f172a' : '#1e293b';
          ctx.beginPath();
          ctx.arc(wx, floorY - 3, 6.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#94a3b8';
          ctx.beginPath();
          ctx.arc(wx, floorY - 3, 2.5, 0, Math.PI * 2);
          ctx.fill();
        });

        // Force vector calculations
        const centerX = blockX + blockW * 0.5;
        const centerY = blockY + blockH * 0.45;
        const rad = th * DEG;
        const maxArrowPx = Math.min(92, h * 0.42);
        const fLen = Math.max(30, (f / 50) * maxArrowPx);
        const fCos = f * Math.cos(rad);
        const fSin = f * Math.sin(rad);

        const fx2 = centerX + fLen * Math.cos(rad);
        const fy2 = centerY - fLen * Math.sin(rad);
        const fxProj = centerX + fLen * Math.cos(rad);

        const isZeroWork = Math.abs(th - 90) <= 0.6;
        const isPosWork = th < 90 - 0.6;
        const workCol = isZeroWork ? '#f59e0b' : isPosWork ? '#10b981' : '#f43f5e';
        const workTextCol = dark
          ? isZeroWork
            ? '#fcd34d'
            : isPosWork
            ? '#6ee7b7'
            : '#fda4af'
          : isZeroWork
          ? '#b45309'
          : isPosWork
          ? '#047857'
          : '#be123c';

        // Dashed horizontal baseline for angle arc
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = dark ? 'rgba(203,213,225,0.45)' : 'rgba(71,85,105,0.45)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.lineTo(centerX + 54, centerY);
        ctx.stroke();
        ctx.restore();

        // Effective horizontal component arrow (F cos θ)
        if (!isZeroWork && Math.abs(fxProj - centerX) > 4) {
          ctx.save();
          ctx.setLineDash([4, 3]);
          ctx.strokeStyle = workCol;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(fx2, fy2);
          ctx.lineTo(fxProj, centerY);
          ctx.stroke();
          ctx.restore();

          if (Math.abs(fy2 - centerY) > 10) {
            drawRightAngleMark(ctx, fxProj, centerY, fxProj >= centerX ? -1 : 1, 0, 0, -1, 7, workCol);
          }

          drawArrow(
            ctx,
            centerX,
            centerY,
            fxProj,
            centerY,
            workCol,
            2.6,
            `F cosθ = ${fmtBn(fCos, 1)} N`,
            0,
            -16,
            workTextCol
          );
        } else if (isZeroWork) {
          ctx.fillStyle = workTextCol;
          ctx.font = '700 10.5px "Noto Sans Bengali", sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText('F cos ৯০° = ০ (অকার্যকর)', centerX + 12, centerY - 10);
        }

        // Force arrow F
        drawArrow(
          ctx,
          centerX,
          centerY,
          fx2,
          fy2,
          '#f59e0b',
          3.2,
          `F = ${toBengaliNumber(f)} N`,
          Math.cos(rad) >= 0 ? 18 : -22,
          -14,
          dark ? '#fcd34d' : '#b45309'
        );

        // Angle arc θ
        if (th > 4) {
          ctx.save();
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(centerX, centerY, 22, -rad, 0, false);
          ctx.stroke();
          ctx.fillStyle = dark ? '#fcd34d' : '#b45309';
          ctx.font = '700 10px "IBM Plex Mono", "Noto Sans Bengali", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(
            `${toBengaliNumber(th)}°`,
            centerX + 34 * Math.cos(rad * 0.5),
            centerY - 30 * Math.sin(rad * 0.5)
          );
          ctx.restore();
        }

        // Displacement arrow s underneath floor
        drawArrow(
          ctx,
          startCenterX,
          floorY + 26,
          startCenterX + trackLenPx,
          floorY + 26,
          '#10b981',
          2.8,
          `সরণ s = ${toBengaliNumber(s)} m`,
          0,
          15,
          dark ? '#6ee7b7' : '#047857'
        );

        // Status pill top-right inside canvas
        const badgeText = isZeroWork ? 'শূন্য কাজ' : isPosWork ? 'ধনাত্মক কাজ' : 'ঋণাত্মক কাজ';
        ctx.fillStyle = dark ? 'rgba(15,23,42,0.85)' : 'rgba(255,255,255,0.92)';
        ctx.strokeStyle = workCol;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect?.(w - 114, 10, 102, 24, 7);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = workTextCol;
        ctx.font = '700 11px "Noto Sans Bengali", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(badgeText, w - 63, 22);

        // Vertical force hint top-left
        ctx.fillStyle = dark ? '#cbd5e1' : '#334155';
        ctx.font = '600 10.5px "Noto Sans Bengali", sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(`উল্লম্ব উপাংশ: F sin θ = ${fmtBn(fSin, 1)} N`, 12, 12);

        ctx.restore();
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => {}) : null;
    if (ro) ro.observe(wrapper);

    return () => {
      window.cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
    };
  }, []);

  return (
    <div
      ref={wrapperRef}
      className="glass-subtle sim-canvas-stage relative h-[215px] w-full overflow-hidden rounded-xl sm:h-[260px]"
    >
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="যান্ত্রিক কৃতকাজ সিমুলেশন" />
    </div>
  );
}

/* ========================================================
   MAIN SIMULATION TAB CONTAINER
   ======================================================== */
function SimulationTab() {
  const isDark = useIsDarkMode();
  const { awardQuizXp } = useProgress();
  const awardedRef = useRef(false);

  const [subMode, setSubMode] = useState('dot'); // 'dot' | 'work' | 'components'

  // Mode A state
  const [magA, setMagA] = useState(12);
  const [magB, setMagB] = useState(10);
  const [thetaDeg, setThetaDeg] = useState(50);
  const [projMode, setProjMode] = useState('B_on_A'); // 'B_on_A' | 'A_on_B'
  const [challengeWon, setChallengeWon] = useState(false);

  // Mode B state (Work)
  const [force, setForce] = useState(25);
  const [disp, setDisp] = useState(12);
  const [workTheta, setWorkTheta] = useState(35);
  const [isPlaying, setIsPlaying] = useState(true);
  const [resetTick, setResetTick] = useState(0);

  // Mode C state (Components)
  const [ax, setAx] = useState(2);
  const [ay, setAy] = useState(3);
  const [az, setAz] = useState(1);
  const [bx, setBx] = useState(1);
  const [by, setBy] = useState(-2);
  const [bz, setBz] = useState(4);

  const cosVal = Math.cos(thetaDeg * DEG);
  const dot = magA * magB * cosVal;
  const isZero = Math.abs(thetaDeg - 90) <= 0.6;
  const isPos = thetaDeg < 90 - 0.6;
  const challengeSolved = magA === 10 && magB === 8 && isZero;

  useEffect(() => {
    if (challengeSolved && !awardedRef.current) {
      awardedRef.current = true;
      setChallengeWon(true);
      awardQuizXp();
    }
  }, [challengeSolved, awardQuizXp]);

  const workCos = Math.cos(workTheta * DEG);
  const workSin = Math.sin(workTheta * DEG);
  const workVal = force * disp * workCos;
  const isZeroWork = Math.abs(workTheta - 90) <= 0.6;
  const isPosWork = workTheta < 90 - 0.6;

  // Component calculations
  const termX = ax * bx;
  const termY = ay * by;
  const termZ = az * bz;
  const compDot = termX + termY + termZ;
  const magAVec = Math.hypot(ax, ay, az);
  const magBVec = Math.hypot(bx, by, bz);
  const compCos = magAVec > 0 && magBVec > 0 ? Math.max(-1, Math.min(1, compDot / (magAVec * magBVec))) : 0;
  const compTheta = magAVec > 0 && magBVec > 0 ? Math.acos(compCos) * RAD : 0;
  const projBOnA = magAVec > 0 ? compDot / magAVec : 0;
  const isOrthogonalComp = magAVec > 0 && magBVec > 0 && Math.abs(compDot) < 1e-4;
  const isParallelComp = magAVec > 0 && magBVec > 0 && Math.abs(compTheta) < 0.2;
  const isAntiParallelComp = magAVec > 0 && magBVec > 0 && Math.abs(compTheta - 180) < 0.2;

  const compStatus =
    magAVec === 0 || magBVec === 0
      ? { text: 'শূন্য ভেক্টর', cls: 'text-slate-500 dark:text-slate-400' }
      : isOrthogonalComp
      ? { text: 'পরস্পর লম্ব (⊥)', cls: 'text-amber-600 dark:text-amber-400' }
      : isParallelComp
      ? { text: 'সমান্তরাল', cls: 'text-emerald-600 dark:text-emerald-400' }
      : isAntiParallelComp
      ? { text: 'বিপরীতমুখী', cls: 'text-rose-600 dark:text-rose-400' }
      : compDot > 0
      ? { text: 'সূক্ষ্মকোণ', cls: 'text-sky-600 dark:text-sky-400' }
      : { text: 'স্থূলকোণ', cls: 'text-rose-600 dark:text-rose-400' };

  const loadChallenge = () => {
    setSubMode('dot');
    setMagA(10);
    setMagB(8);
    // Do NOT pre-solve at 90° — let the learner adjust θ to discover orthogonality!
    setThetaDeg(45);
  };

  const applyOrthogonalPreset = () => {
    setAx(2);
    setAy(3);
    setAz(1);
    setBx(1);
    setBy(-2);
    setBz(4);
  };

  const applyParallelPreset = () => {
    setAx(2);
    setAy(3);
    setAz(-1);
    setBx(4);
    setBy(6);
    setBz(-2);
  };

  const applyOppositePreset = () => {
    setAx(3);
    setAy(-2);
    setAz(1);
    setBx(-3);
    setBy(2);
    setBz(-1);
  };

  const loadMChallengePreset = () => {
    // 2(1) + m(-2) + 1(4) = 0 => m = 3 solves it!
    setAx(2);
    setAy(0);
    setAz(1);
    setBx(1);
    setBy(-2);
    setBz(4);
  };

  const dotFormulaLatex = `\\vec{A}\\cdot\\vec{B} = (${magA})(${magB})\\cos(${thetaDeg}^\\circ) = ${isZero ? '0' : formatNum(dot, 2)}`;
  const workFormulaLatex = `W = Fs\\cos\\theta = (${force})(${disp})\\cos(${workTheta}^\\circ) = ${isZeroWork ? '0' : formatNum(workVal, 2)}\\text{ J}`;
  const compFormulaLatex = `\\vec{A}\\cdot\\vec{B} = (${ax})(${bx}) + (${ay})(${by}) + (${az})(${bz}) = (${termX}) + (${termY}) + (${termZ}) = ${formatNum(compDot, 2)}`;

  const maxTermAbs = Math.max(1, Math.abs(termX), Math.abs(termY), Math.abs(termZ));

  return (
    <div className="space-y-4">
      {/* Compact mobile-first 3-column mode switch */}
      <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
        {[
          { id: 'dot', icon: Target, label: 'ডট ও অভিক্ষেপ' },
          { id: 'work', icon: Hammer, label: 'কৃতকাজ W=F·s' },
          { id: 'components', icon: Compass, label: 'î, ĵ, k̂ উপাংশ' },
        ].map((m) => {
          const Icon = m.icon;
          const active = subMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setSubMode(m.id)}
              className={`flex min-h-[42px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1.5 text-[11px] font-bold transition-colors sm:flex-row sm:gap-2 sm:text-xs ${
                active
                  ? 'bg-sky-600 text-white shadow-md'
                  : 'glass-subtle text-slate-700 hover:bg-sky-50 hover:text-sky-700 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
              <span className="truncate">{m.label}</span>
            </button>
          );
        })}
      </div>

      <GuidedBanner
        text={
          subMode === 'dot'
            ? 'ক্যানভাসে A বা B এর তীরের মাথা টেনে কোণ পরিবর্তন করুন এবং লম্ব অভিক্ষেপ ও ডট গুণফল পর্যবেক্ষণ করুন।'
            : subMode === 'work'
            ? 'বল ও সরণের মধ্যবর্তী কোণ পরিবর্তন করে ধনাত্মক, শূন্য ও ঋণাত্মক কাজের বাস্তব প্রভাব সরাসরি দেখুন।'
            : 'ত্রিমাত্রিক উপাংশ দিয়ে ডট গুণফল, মধ্যবর্তী কোণ এবং দুটি ভেক্টর পরস্পর লম্ব কি না তা যাচাই করুন।'
        }
      />

      {subMode === 'dot' && (
        <>
          <StickyCanvasShell title="স্কেলার (ডট) গুণন ও লম্ব অভিক্ষেপ">
            <DotProductCanvas
              magA={magA}
              magB={magB}
              thetaDeg={thetaDeg}
              projMode={projMode}
              onDragA={setMagA}
              onDragB={(b, th) => {
                setMagB(b);
                setThetaDeg(th);
              }}
              isDark={isDark}
            />

            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2">
              <div className="glass-subtle rounded-xl px-2.5 py-2 text-center">
                <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">ডট গুণন (A·B)</p>
                <p
                  className={`mt-0.5 font-mono text-xs font-bold sm:text-sm ${
                    isZero
                      ? 'text-amber-600 dark:text-amber-400'
                      : isPos
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {isZero ? '০' : fmtBn(dot, 2)}
                </p>
              </div>
              <div className="glass-subtle rounded-xl px-2.5 py-2 text-center">
                <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">B cos θ অভিক্ষেপ</p>
                <p className="mt-0.5 font-mono text-xs font-bold text-sky-600 dark:text-sky-400 sm:text-sm">
                  {isZero ? '০' : fmtBn(magB * cosVal, 2)}
                </p>
              </div>
              <div className="glass-subtle rounded-xl px-2.5 py-2 text-center">
                <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">A cos θ অভিক্ষেপ</p>
                <p className="mt-0.5 font-mono text-xs font-bold text-violet-600 dark:text-violet-400 sm:text-sm">
                  {isZero ? '০' : fmtBn(magA * cosVal, 2)}
                </p>
              </div>
              <div className="glass-subtle rounded-xl px-2.5 py-2 text-center">
                <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">মধ্যবর্তী কোণ θ</p>
                <p className="mt-0.5 font-mono text-xs font-bold text-amber-600 dark:text-amber-400 sm:text-sm">
                  {toBengaliNumber(thetaDeg)}°
                </p>
              </div>
            </div>
          </StickyCanvasShell>

          <div className="glass-card space-y-4 rounded-2xl p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: '০° সমান্তরাল', th: 0 },
                  { label: '৬০°', th: 60 },
                  { label: '৯০° লম্ব', th: 90 },
                  { label: '১৮০° বিপরীত', th: 180 },
                ].map((pr) => (
                  <button
                    key={pr.label}
                    type="button"
                    onClick={() => setThetaDeg(pr.th)}
                    className={`min-h-[36px] rounded-lg px-3 py-1 text-[11px] font-bold transition-colors ${
                      thetaDeg === pr.th
                        ? 'bg-amber-500 text-white shadow-sm'
                        : 'glass-subtle text-slate-700 hover:bg-sky-50 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    {pr.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setProjMode((p) => (p === 'B_on_A' ? 'A_on_B' : 'B_on_A'))}
                className="min-h-[36px] rounded-lg border border-violet-300 bg-violet-50 px-3 py-1 text-[11px] font-bold text-violet-800 transition-colors hover:bg-violet-100 dark:border-violet-800 dark:bg-violet-950/40 dark:text-violet-200"
              >
                {projMode === 'B_on_A' ? 'দেখানো হচ্ছে: B → A অভিক্ষেপ' : 'দেখানো হচ্ছে: A → B অভিক্ষেপ'}
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block space-y-1">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>ভেক্টর A এর মান |A|</span>
                  <span className="font-mono text-sky-600 dark:text-sky-400">{toBengaliNumber(magA)}</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={20}
                  step={1}
                  value={magA}
                  onChange={(e) => setMagA(Number(e.target.value))}
                  className="h-2.5 w-full cursor-pointer accent-sky-600"
                />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>ভেক্টর B এর মান |B|</span>
                  <span className="font-mono text-emerald-600 dark:text-emerald-400">{toBengaliNumber(magB)}</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={20}
                  step={1}
                  value={magB}
                  onChange={(e) => setMagB(Number(e.target.value))}
                  className="h-2.5 w-full cursor-pointer accent-emerald-600"
                />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>মধ্যবর্তী কোণ θ</span>
                  <span className="font-mono text-amber-600 dark:text-amber-400">{toBengaliNumber(thetaDeg)}°</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={180}
                  step={1}
                  value={thetaDeg}
                  onChange={(e) => setThetaDeg(Number(e.target.value))}
                  className="h-2.5 w-full cursor-pointer accent-amber-500"
                />
              </label>
            </div>

            <FormulaRenderer latex={dotFormulaLatex} label="লাইভ ডট গুণফল সমীকরণ" />
          </div>

          <div
            className={`flex flex-col gap-2.5 rounded-2xl border p-3.5 text-xs sm:flex-row sm:items-center sm:justify-between sm:text-sm ${
              challengeSolved || challengeWon
                ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/35 dark:text-emerald-200'
                : 'border-amber-200 bg-amber-50/80 text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/25 dark:text-amber-200'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {challengeSolved || challengeWon ? (
                <Trophy className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Target className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              )}
              <div>
                <p className="font-bold">
                  {challengeSolved
                    ? 'অভিনন্দন! লম্ব শর্ত প্রমাণিত (A·B = ০) (+20 XP অর্জিত)'
                    : challengeWon
                    ? 'চ্যালেঞ্জ সম্পন্ন! (+20 XP অর্জিত)'
                    : 'মিনি ল্যাব চ্যালেঞ্জ (+20 XP):'}
                </p>
                <p className="mt-0.5 text-xs">
                  |A| = ১০ এবং |B| = ৮ রেখে স্লাইডার বা তীর ঘুরিয়ে এমন কোণ বের করুন যেন A·B = ০ হয়!
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={loadChallenge}
              className="min-h-[38px] shrink-0 rounded-xl border border-amber-300 bg-white px-3.5 py-1.5 text-xs font-bold text-amber-900 transition-colors hover:bg-amber-100 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-200"
            >
              চ্যালেঞ্জ শুরু করুন
            </button>
          </div>
        </>
      )}

      {subMode === 'work' && (
        <>
          <StickyCanvasShell title="বাস্তব কৃতকাজ সিমুলেশন">
            <WorkTrackCanvas
              force={force}
              disp={disp}
              thetaDeg={workTheta}
              isPlaying={isPlaying}
              resetTick={resetTick}
              isDark={isDark}
            />

            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2">
              <div className="glass-subtle rounded-xl px-2.5 py-2 text-center">
                <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">কৃতকাজ (W)</p>
                <p
                  className={`mt-0.5 font-mono text-xs font-bold sm:text-sm ${
                    isZeroWork
                      ? 'text-amber-600 dark:text-amber-400'
                      : isPosWork
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {isZeroWork ? '০ J' : `${fmtBn(workVal, 2)} J`}
                </p>
              </div>
              <div className="glass-subtle rounded-xl px-2.5 py-2 text-center">
                <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">কার্যকর বল F cos θ</p>
                <p className="mt-0.5 font-mono text-xs font-bold text-sky-600 dark:text-sky-400 sm:text-sm">
                  {isZeroWork ? '০ N' : `${fmtBn(force * workCos, 2)} N`}
                </p>
              </div>
              <div className="glass-subtle rounded-xl px-2.5 py-2 text-center">
                <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">উল্লম্ব বল F sin θ</p>
                <p className="mt-0.5 font-mono text-xs font-bold text-violet-600 dark:text-violet-400 sm:text-sm">
                  {fmtBn(force * workSin, 2)} N
                </p>
              </div>
              <div className="glass-subtle rounded-xl px-2.5 py-2 text-center">
                <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">কাজের প্রকৃতি</p>
                <p
                  className={`mt-0.5 text-xs font-bold sm:text-sm ${
                    isZeroWork
                      ? 'text-amber-600 dark:text-amber-400'
                      : isPosWork
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {isZeroWork ? 'শূন্য কাজ' : isPosWork ? 'ধনাত্মক কাজ' : 'ঋণাত্মক কাজ'}
                </p>
              </div>
            </div>
          </StickyCanvasShell>

          <div className="glass-card space-y-4 rounded-2xl p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: '০° সর্বোচ্চ', th: 0 },
                  { label: '৬০°', th: 60 },
                  { label: '৯০° শূন্য', th: 90 },
                  { label: '১৮০° ঋণাত্মক', th: 180 },
                ].map((pr) => (
                  <button
                    key={pr.label}
                    type="button"
                    onClick={() => setWorkTheta(pr.th)}
                    className={`min-h-[36px] rounded-lg px-3 py-1 text-[11px] font-bold transition-colors ${
                      workTheta === pr.th
                        ? 'bg-sky-600 text-white shadow-sm'
                        : 'glass-subtle text-slate-700 hover:bg-sky-50 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    {pr.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1 text-[11px] font-bold text-white transition-colors hover:bg-emerald-700"
                >
                  {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  <span>{isPlaying ? 'থামান' : 'চালান'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setResetTick((t) => t + 1)}
                  className="glass-subtle inline-flex min-h-[36px] items-center justify-center rounded-lg px-2.5 text-slate-700 transition-colors hover:bg-slate-200 dark:text-slate-200 dark:hover:bg-slate-700"
                  aria-label="পুনরায় শুরু"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block space-y-1">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>প্রযুক্ত বল (F)</span>
                  <span className="font-mono text-sky-600 dark:text-sky-400">{toBengaliNumber(force)} N</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={50}
                  step={1}
                  value={force}
                  onChange={(e) => setForce(Number(e.target.value))}
                  className="h-2.5 w-full cursor-pointer accent-sky-600"
                />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>সরণ (s)</span>
                  <span className="font-mono text-emerald-600 dark:text-emerald-400">{toBengaliNumber(disp)} m</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={20}
                  step={1}
                  value={disp}
                  onChange={(e) => setDisp(Number(e.target.value))}
                  className="h-2.5 w-full cursor-pointer accent-emerald-600"
                />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>কোণ (θ)</span>
                  <span className="font-mono text-amber-600 dark:text-amber-400">{toBengaliNumber(workTheta)}°</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={180}
                  step={1}
                  value={workTheta}
                  onChange={(e) => setWorkTheta(Number(e.target.value))}
                  className="h-2.5 w-full cursor-pointer accent-amber-500"
                />
              </label>
            </div>

            <FormulaRenderer latex={workFormulaLatex} label="কৃতকাজ হিসাব" />
          </div>
        </>
      )}

      {subMode === 'components' && (
        <div className="space-y-4">
          <div className="glass-card space-y-4 rounded-2xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                উপাংশ দিয়ে ডট গুণফল ও লম্বতা যাচাই
              </h3>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={applyOrthogonalPreset}
                  className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-900 transition-colors hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
                >
                  লম্ব উদাহরণ
                </button>
                <button
                  type="button"
                  onClick={applyParallelPreset}
                  className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-900 transition-colors hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
                >
                  সমান্তরাল
                </button>
                <button
                  type="button"
                  onClick={applyOppositePreset}
                  className="rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-900 transition-colors hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
                >
                  বিপরীত
                </button>
              </div>
            </div>

            {/* Interactive m-solver hint banner */}
            <div className="flex flex-col gap-2 rounded-xl border border-sky-200 bg-sky-50/75 p-3 text-xs text-sky-950 sm:flex-row sm:items-center sm:justify-between dark:border-sky-800/60 dark:bg-sky-950/30 dark:text-sky-200">
              <div className="flex items-start gap-2">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
                <p>
                  <strong>অনুশীলন:</strong> A = (২, m, ১) এবং B = (১, −২, ৪) পরস্পর লম্ব হতে <strong>m</strong> এর মান কত? উত্তর যাচাই করতে নিচের <strong>Ay</strong> ঘরে <strong>৩</strong> বসান।
                </p>
              </div>
              <button
                type="button"
                onClick={loadMChallengePreset}
                className="shrink-0 rounded-lg border border-sky-300 bg-white px-2.5 py-1 text-[11px] font-bold text-sky-800 hover:bg-sky-100 dark:border-sky-700 dark:bg-slate-900 dark:text-sky-200"
              >
                সমস্যা লোড
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="glass-subtle space-y-2.5 rounded-xl p-3">
                <p className="text-xs font-bold text-sky-700 dark:text-sky-300">ভেক্টর A = (Ax î + Ay ĵ + Az k̂)</p>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: 'Ax', val: ax, set: setAx },
                    { label: 'Ay (m)', val: ay, set: setAy },
                    { label: 'Az', val: az, set: setAz },
                  ].map((item) => (
                    <label key={item.label} className="block space-y-1">
                      <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">{item.label}</span>
                      <input
                        type="number"
                        step="any"
                        value={item.val}
                        onChange={(e) => item.set(parseSafeNumber(e.target.value, 0))}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                    </label>
                  ))}
                </div>
              </div>

              <div className="glass-subtle space-y-2.5 rounded-xl p-3">
                <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">ভেক্টর B = (Bx î + By ĵ + Bz k̂)</p>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: 'Bx', val: bx, set: setBx },
                    { label: 'By', val: by, set: setBy },
                    { label: 'Bz', val: bz, set: setBz },
                  ].map((item) => (
                    <label key={item.label} className="block space-y-1">
                      <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">{item.label}</span>
                      <input
                        type="number"
                        step="any"
                        value={item.val}
                        onChange={(e) => item.set(parseSafeNumber(e.target.value, 0))}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-5">
              <div className="glass-subtle rounded-xl p-2.5">
                <p className="text-[10px] text-slate-600 dark:text-slate-300">ডট গুণফল (A·B)</p>
                <p className={`mt-0.5 font-mono text-sm font-bold ${isOrthogonalComp ? 'text-amber-600 dark:text-amber-400' : compDot > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                  {fmtBn(compDot, 2)}
                </p>
              </div>
              <div className="glass-subtle rounded-xl p-2.5">
                <p className="text-[10px] text-slate-600 dark:text-slate-300">|A|</p>
                <p className="mt-0.5 font-mono text-sm font-bold text-sky-600 dark:text-sky-400">{fmtBn(magAVec, 2)}</p>
              </div>
              <div className="glass-subtle rounded-xl p-2.5">
                <p className="text-[10px] text-slate-600 dark:text-slate-300">|B|</p>
                <p className="mt-0.5 font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400">{fmtBn(magBVec, 2)}</p>
              </div>
              <div className="glass-subtle rounded-xl p-2.5">
                <p className="text-[10px] text-slate-600 dark:text-slate-300">কোণ (θ)</p>
                <p className="mt-0.5 font-mono text-sm font-bold text-violet-600 dark:text-violet-400">{fmtBn(compTheta, 1)}°</p>
              </div>
              <div className="glass-subtle col-span-2 rounded-xl p-2.5 sm:col-span-1">
                <p className="text-[10px] text-slate-600 dark:text-slate-300">অবস্থা</p>
                <p className={`mt-0.5 text-xs font-bold ${compStatus.cls}`}>{compStatus.text}</p>
              </div>
            </div>

            {/* Visual contribution bar chart for each axis */}
            <div className="glass-subtle space-y-2 rounded-xl p-3">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 dark:text-slate-200">
                <span>প্রতিটি অক্ষের অবদান</span>
                <span className="font-mono text-sky-600 dark:text-sky-400">
                  A এর ওপর B এর অভিক্ষেপ: {fmtBn(projBOnA, 2)}
                </span>
              </div>
              {[
                { label: 'Ax·Bx (î)', value: termX },
                { label: 'Ay·By (ĵ)', value: termY },
                { label: 'Az·Bz (k̂)', value: termZ },
              ].map((bar) => {
                const pct = Math.min(100, (Math.abs(bar.value) / maxTermAbs) * 100);
                const pos = bar.value >= 0;
                return (
                  <div key={bar.label} className="grid grid-cols-[74px_1fr_52px] items-center gap-2 text-xs">
                    <span className="font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                      {bar.label}
                    </span>
                    <div className="h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          bar.value === 0 ? 'bg-amber-400' : pos ? 'bg-emerald-500' : 'bg-rose-500'
                        }`}
                        style={{ width: `${Math.max(bar.value === 0 ? 0 : 4, pct)}%` }}
                      />
                    </div>
                    <span
                      className={`text-right font-mono text-[11px] font-bold ${
                        bar.value === 0
                          ? 'text-amber-600 dark:text-amber-400'
                          : pos
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {bar.value > 0 ? `+${fmtBn(bar.value, 1)}` : fmtBn(bar.value, 1)}
                    </span>
                  </div>
                );
              })}
            </div>

            <FormulaRenderer latex={compFormulaLatex} label="উপাংশের মাধ্যমে ডট গুণফল" />
          </div>
        </div>
      )}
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
      title: 'ডট গুণনের সংজ্ঞা ও জ্যামিতিক অভিক্ষেপ',
      note: 'প্রথম ভেক্টরের মান এবং তার দিকে দ্বিতীয় ভেক্টরের লম্ব অভিক্ষেপের গুণফলই ডট গুণন।',
      latex: '\\vec{A}\\cdot\\vec{B} = A(B\\cos\\theta) = B(A\\cos\\theta) = AB\\cos\\theta',
    },
    {
      num: '২',
      title: 'আয়ত একক ভেক্টরের ডট গুণন নিয়ম',
      note: 'একই অক্ষের একক ভেক্টরের মধ্যবর্তী কোণ ০°, কিন্তু ভিন্ন অক্ষের মধ্যবর্তী কোণ ৯০°।',
      latex: '\\hat{i}\\cdot\\hat{i} = \\hat{j}\\cdot\\hat{j} = \\hat{k}\\cdot\\hat{k} = 1, \\qquad \\hat{i}\\cdot\\hat{j} = \\hat{j}\\cdot\\hat{k} = \\hat{k}\\cdot\\hat{i} = 0',
    },
    {
      num: '৩',
      title: 'ত্রিমাত্রিক উপাংশ আকারে প্রকাশ',
      note: 'উপাংশগুলোর গুণন বিস্তৃত করলে ভিন্ন একক ভেক্টরের সকল পদ শূন্য হয়ে যায়।',
      latex: '\\vec{A}\\cdot\\vec{B} = A_xB_x + A_yB_y + A_zB_z',
    },
    {
      num: '৪',
      title: 'মধ্যবর্তী কোণ ও পরস্পর লম্ব হওয়ার শর্ত',
      note: 'অশূন্য দুটি ভেক্টরের ডট গুণফল শূন্য হলে তারা অবশ্যই পরস্পর লম্ব হবে।',
      latex: '\\cos\\theta = \\frac{\\vec{A}\\cdot\\vec{B}}{AB} \\qquad \\text{এবং} \\qquad \\vec{A}\\perp\\vec{B} \\iff \\vec{A}\\cdot\\vec{B} = 0',
    },
  ];

  return (
    <div className="space-y-3">
      <FormulaRenderer
        latex={'\\vec{A}\\cdot\\vec{B} = AB\\cos\\theta = A_xB_x + A_yB_y + A_zB_z'}
        label="স্কেলার (ডট) গুণনের মূল সূত্র"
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
      q: 'বল ও সরণ ভেক্টর হলেও কৃতকাজ স্কেলার রাশি কেন?',
      a: 'কৃতকাজ হলো বলের মান এবং সরণের দিকে বলের কার্যকর অংশ (F cos θ) এর গুণফল। এখানে কেবল শক্তির স্থানান্তরের পরিমাণ হিসাব করা হয়, কোনো নির্দিষ্ট দিক থাকে না; তাই ডট গুণফল একটি স্কেলার রাশি।',
    },
    {
      q: 'ডট গুণন ঋণাত্মক হলে বাস্তবে কী বোঝায়?',
      a: 'মধ্যবর্তী কোণ ৯০° এর বেশি হলে cos θ ঋণাত্মক হয়। এর অর্থ বলটি বস্তুর গতির বিপরীত দিকে কাজ করছে—যেমন ঘর্ষণ বল বা ব্রেকের বল গতিশীল বস্তুর শক্তি কমিয়ে ঋণাত্মক কাজ করে।',
    },
    {
      q: 'দুটি ভেক্টর লম্ব হলে ডট গুণন শূন্য হয় কেন?',
      a: 'θ = ৯০° হলে cos ৯০° = ০। অর্থাৎ একটি ভেক্টরের কোনো অংশই অন্য ভেক্টরের বরাবর কাজ করে না। যেমন: সমতলে হাঁটার সময় অভিকর্ষ বল সরণের সাথে লম্ব হওয়ায় অভিকর্ষজ কাজ শূন্য।',
    },
    {
      q: 'B cos θ এবং A cos θ অভিক্ষেপের মধ্যে পার্থক্য কী?',
      a: 'B cos θ হলো A ভেক্টরের দিকে B এর ছায়া বা উপাংশ, আর A cos θ হলো B ভেক্টরের দিকে A এর উপাংশ। কিন্তু মজার বিষয় হলো, A × (B cos θ) এবং B × (A cos θ) উভয়ের গুণফল সর্বদা সমান—একেই বিনিময় বিধি বলে।',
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
   PRACTICAL TAB — INTERACTIVE COSINE CURVE LAB
   ======================================================== */
const INITIAL_SAMPLE_ROWS = [
  { id: 's1', a: 10, b: 8, theta: 0 },
  { id: 's2', a: 10, b: 8, theta: 30 },
  { id: 's3', a: 10, b: 8, theta: 60 },
  { id: 's4', a: 10, b: 8, theta: 90 },
  { id: 's5', a: 10, b: 8, theta: 120 },
  { id: 's6', a: 10, b: 8, theta: 150 },
  { id: 's7', a: 10, b: 8, theta: 180 },
];

function CosineCurveSvg({ magA, magB, currentTheta, rows, isDark }) {
  const w = 520;
  const h = 235;
  const padL = 56;
  const padR = 20;
  const padT = 22;
  const padB = 40;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const maxVal = Math.max(10, magA * magB);

  const xOf = (deg) => padL + (deg / 180) * plotW;
  const yOf = (val) => padT + ((maxVal - val) / (2 * maxVal)) * plotH;
  const zeroY = yOf(0);

  const curvePts = useMemo(() => {
    const pts = [];
    for (let deg = 0; deg <= 180; deg += 3) {
      pts.push({ deg, val: magA * magB * Math.cos(deg * DEG) });
    }
    return pts;
  }, [magA, magB]);

  const curvePath = curvePts
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${xOf(p.deg).toFixed(1)} ${yOf(p.val).toFixed(1)}`)
    .join(' ');

  const posPts = curvePts.filter((p) => p.deg <= 90);
  const posFill = `${posPts
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${xOf(p.deg).toFixed(1)} ${yOf(p.val).toFixed(1)}`)
    .join(' ')} L ${xOf(90).toFixed(1)} ${zeroY.toFixed(1)} L ${xOf(0).toFixed(1)} ${zeroY.toFixed(1)} Z`;

  const negPts = curvePts.filter((p) => p.deg >= 90);
  const negFill = `M ${xOf(90).toFixed(1)} ${zeroY.toFixed(1)} ${negPts
    .map((p) => `L ${xOf(p.deg).toFixed(1)} ${yOf(p.val).toFixed(1)}`)
    .join(' ')} L ${xOf(180).toFixed(1)} ${zeroY.toFixed(1)} Z`;

  const liveVal = magA * magB * Math.cos(currentTheta * DEG);
  const liveX = xOf(currentTheta);
  const liveY = yOf(liveVal);
  const isZero = Math.abs(currentTheta - 90) <= 0.6;
  const liveColor = isZero ? '#f59e0b' : currentTheta < 90 ? '#10b981' : '#f43f5e';

  const axisCol = isDark ? '#94a3b8' : '#475569';
  const gridCol = isDark ? 'rgba(148,163,184,0.18)' : 'rgba(148,163,184,0.38)';
  const labelCol = isDark ? '#cbd5e1' : '#334155';

  return (
    <div className="glass-subtle overflow-hidden rounded-xl p-2 sm:p-3">
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="h-auto w-full"
        role="img"
        aria-label="কোণ বনাম ডট গুণফলের কোসাইন লেখচিত্র"
      >
        {/* Background */}
        <rect x={padL} y={padT} width={plotW} height={plotH} rx={6} fill={isDark ? '#0f172a' : '#ffffff'} />

        {/* Horizontal grid lines */}
        {[-1, -0.5, 0, 0.5, 1].map((frac) => {
          const val = maxVal * frac;
          const y = yOf(val);
          return (
            <g key={frac}>
              <line
                x1={padL}
                x2={w - padR}
                y1={y}
                y2={y}
                stroke={frac === 0 ? axisCol : gridCol}
                strokeWidth={frac === 0 ? 1.5 : 1}
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="10.5"
                fill={labelCol}
                fontFamily="IBM Plex Mono, Noto Sans Bengali, sans-serif"
              >
                {frac === 0 ? '০' : fmtBn(val, 0)}
              </text>
            </g>
          );
        })}

        {/* Vertical grid lines */}
        {[0, 45, 90, 135, 180].map((deg) => {
          const x = xOf(deg);
          return (
            <g key={deg}>
              <line
                x1={x}
                x2={x}
                y1={padT}
                y2={h - padB}
                stroke={deg === 90 ? '#f59e0b' : gridCol}
                strokeWidth={deg === 90 ? 1.4 : 1}
                strokeDasharray={deg === 90 ? '4 3' : undefined}
              />
              <text
                x={x}
                y={h - padB + 16}
                textAnchor="middle"
                fontSize="10.5"
                fill={deg === 90 ? (isDark ? '#fcd34d' : '#b45309') : labelCol}
                fontWeight={deg === 90 ? '700' : '500'}
                fontFamily="IBM Plex Mono, Noto Sans Bengali, sans-serif"
              >
                {toBengaliNumber(deg)}°
              </text>
            </g>
          );
        })}

        {/* Shaded positive & negative areas */}
        <path d={posFill} fill={isDark ? 'rgba(16,185,129,0.22)' : 'rgba(16,185,129,0.16)'} />
        <path d={negFill} fill={isDark ? 'rgba(244,63,94,0.22)' : 'rgba(244,63,94,0.15)'} />

        {/* Theoretical cosine curve */}
        <path d={curvePath} fill="none" stroke={isDark ? '#38bdf8' : '#0284c7'} strokeWidth={2.5} />

        {/* Recorded observation dots */}
        {rows.map((row) => {
          const val = row.a * row.b * Math.cos(row.theta * DEG);
          const rx = xOf(row.theta);
          const ry = yOf(Math.max(-maxVal, Math.min(maxVal, val)));
          return (
            <circle
              key={row.id}
              cx={rx}
              cy={ry}
              r={4}
              fill="#6366f1"
              stroke={isDark ? '#0f172a' : '#ffffff'}
              strokeWidth={1.5}
            />
          );
        })}

        {/* Live active point */}
        <line x1={liveX} x2={liveX} y1={zeroY} y2={liveY} stroke={liveColor} strokeWidth={1.4} strokeDasharray="3 3" />
        <circle cx={liveX} cy={liveY} r={6} fill={liveColor} stroke="#ffffff" strokeWidth={2} />

        {/* Region labels */}
        <text
          x={xOf(32)}
          y={padT + 16}
          fontSize="10"
          fontWeight="700"
          fill={isDark ? '#6ee7b7' : '#047857'}
          fontFamily="Noto Sans Bengali, sans-serif"
        >
          ধনাত্মক (+)
        </text>
        <text
          x={xOf(138)}
          y={h - padB - 10}
          fontSize="10"
          fontWeight="700"
          fill={isDark ? '#fda4af' : '#be123c'}
          fontFamily="Noto Sans Bengali, sans-serif"
        >
          ঋণাত্মক (−)
        </text>

        {/* Axis Titles */}
        <text
          x={padL + plotW * 0.5}
          y={h - 6}
          textAnchor="middle"
          fontSize="11"
          fontWeight="700"
          fill={labelCol}
          fontFamily="Noto Sans Bengali, sans-serif"
        >
          মধ্যবর্তী কোণ θ (ডিগ্রি)
        </text>
        <text
          x={14}
          y={padT + plotH * 0.5}
          textAnchor="middle"
          fontSize="11"
          fontWeight="700"
          fill={labelCol}
          transform={`rotate(-90 14 ${padT + plotH * 0.5})`}
          fontFamily="Noto Sans Bengali, sans-serif"
        >
          ডট গুণফল (A·B)
        </text>
      </svg>
    </div>
  );
}

function PracticalTab() {
  const isDark = useIsDarkMode();
  const [magA, setMagA] = useState(10);
  const [magB, setMagB] = useState(8);
  const [theta, setTheta] = useState(60);
  const [rows, setRows] = useState(INITIAL_SAMPLE_ROWS.slice(0, 4));

  const currentDot = magA * magB * Math.cos(theta * DEG);

  const addReading = () => {
    setRows((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random()}`, a: magA, b: magB, theta },
    ]);
  };

  const loadFullSample = () => {
    setMagA(10);
    setMagB(8);
    setRows(INITIAL_SAMPLE_ROWS.map((r, i) => ({ ...r, id: `full-${i}-${Date.now()}` })));
  };

  const removeRow = (id) => {
    setRows((prev) => prev.filter((r) => r.id !== id));
  };

  return (
    <div className="space-y-4">
      <div className="glass-card space-y-4 rounded-2xl p-4">
        <PracticalStepHeader
          step={1}
          title="কোণ পরিবর্তন করে ডট গুণফলের পাঠ সংগ্রহ করুন"
          hint="স্লাইডার দিয়ে |A|, |B| ও θ নির্ধারণ করে পাঠ টেবিলে যোগ করুন এবং নিচের কোসাইন কার্ভের সাথে মিলিয়ে দেখুন।"
        />

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>|A|</span>
              <span className="font-mono text-sky-600 dark:text-sky-400">{toBengaliNumber(magA)}</span>
            </div>
            <input
              type="range"
              min={1}
              max={20}
              step={1}
              value={magA}
              onChange={(e) => setMagA(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-sky-600"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>|B|</span>
              <span className="font-mono text-emerald-600 dark:text-emerald-400">{toBengaliNumber(magB)}</span>
            </div>
            <input
              type="range"
              min={1}
              max={20}
              step={1}
              value={magB}
              onChange={(e) => setMagB(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-emerald-600"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>কোণ θ</span>
              <span className="font-mono text-amber-600 dark:text-amber-400">{toBengaliNumber(theta)}°</span>
            </div>
            <input
              type="range"
              min={0}
              max={180}
              step={1}
              value={theta}
              onChange={(e) => setTheta(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-amber-500"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="glass-subtle rounded-xl px-3 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
            বর্তমান পাঠ: A·B ={' '}
            <span
              className={`font-mono ${
                Math.abs(theta - 90) <= 0.6
                  ? 'text-amber-600 dark:text-amber-400'
                  : theta < 90
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {Math.abs(theta - 90) <= 0.6 ? '০' : fmtBn(currentDot, 2)}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={addReading}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-sky-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>পাঠ যোগ করুন</span>
            </button>
            <button
              type="button"
              onClick={loadFullSample}
              className="glass-subtle min-h-[36px] rounded-xl px-3 py-1.5 text-xs font-bold text-slate-700 transition-colors hover:bg-sky-50 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              পূর্ণ নমুনা
            </button>
            <button
              type="button"
              onClick={() => setRows([])}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-800/60 dark:bg-rose-950/30 dark:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>মুছুন</span>
            </button>
          </div>
        </div>
      </div>

      <div className="glass-card space-y-3 rounded-2xl p-4">
        <PracticalStepHeader
          step={2}
          title="কোণ বনাম ডট গুণফলের কোসাইন লেখচিত্র"
          hint="লক্ষ্য করুন: ৯০° কোণে লেখচিত্রটি শূন্য অক্ষ অতিক্রম করে ধনাত্মক থেকে ঋণাত্মকে যায়।"
        />
        <CosineCurveSvg magA={magA} magB={magB} currentTheta={theta} rows={rows} isDark={isDark} />

        {/* Observation table */}
        <div className="overflow-x-auto rounded-xl border border-slate-200/80 dark:border-white/10">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100/90 text-[11px] font-bold text-slate-700 dark:bg-slate-800/80 dark:text-slate-200">
              <tr>
                <th className="px-2.5 py-2">ক্রম</th>
                <th className="px-2.5 py-2">|A|</th>
                <th className="px-2.5 py-2">|B|</th>
                <th className="px-2.5 py-2">কোণ θ</th>
                <th className="px-2.5 py-2">cos θ</th>
                <th className="px-2.5 py-2">A·B</th>
                <th className="px-2.5 py-2">প্রকৃতি</th>
                <th className="px-2 py-2 text-right">মুছুন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-3 py-5 text-center text-slate-500 dark:text-slate-400">
                    এখনও কোনো পাঠ যোগ করা হয়নি। উপরের বোতামে ক্লিক করে পাঠ যোগ করুন।
                  </td>
                </tr>
              ) : (
                rows.map((r, idx) => {
                  const c = Math.cos(r.theta * DEG);
                  const d = r.a * r.b * c;
                  const zero = Math.abs(r.theta - 90) <= 0.6;
                  const pos = r.theta < 90 - 0.6;
                  return (
                    <tr key={r.id} className="bg-white/60 dark:bg-slate-900/40">
                      <td className="px-2.5 py-2 font-mono">{toBengaliNumber(idx + 1)}</td>
                      <td className="px-2.5 py-2 font-mono">{toBengaliNumber(r.a)}</td>
                      <td className="px-2.5 py-2 font-mono">{toBengaliNumber(r.b)}</td>
                      <td className="px-2.5 py-2 font-mono">{toBengaliNumber(r.theta)}°</td>
                      <td className="px-2.5 py-2 font-mono">{zero ? '০' : fmtBn(c, 3)}</td>
                      <td className="px-2.5 py-2 font-mono font-bold">{zero ? '০' : fmtBn(d, 2)}</td>
                      <td
                        className={`px-2.5 py-2 font-bold ${
                          zero
                            ? 'text-amber-600 dark:text-amber-400'
                            : pos
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {zero ? 'শূন্য' : pos ? 'ধনাত্মক' : 'ঋণাত্মক'}
                      </td>
                      <td className="px-2 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => removeRow(r.id)}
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
      icon: Hammer,
      title: 'যান্ত্রিক কৃতকাজ',
      latex: 'W = \\vec{F}\\cdot\\vec{s} = Fs\\cos\\theta',
      accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'ট্রলি বা বাক্সকে কোণাকুণি টানলে কেবল সরণের দিকের বলের উপাংশটিই বাস্তব কাজ সম্পাদন করে।',
    },
    {
      icon: Sun,
      title: 'তড়িৎ ও আলোক ফ্লাক্স',
      latex: '\\Phi = \\vec{E}\\cdot\\vec{A} = EA\\cos\\theta',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'সৌর প্যানেল সূর্যের রশ্মির সাথে লম্বভাবে স্থাপন করলে ফ্লাক্স এবং বিদ্যুৎ উৎপাদন সর্বোচ্চ হয়।',
    },
    {
      icon: Gauge,
      title: 'তাৎক্ষণিক ক্ষমতা',
      latex: 'P = \\vec{F}\\cdot\\vec{v} = Fv\\cos\\theta',
      accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      desc: 'ইঞ্জিন বা মোটরের তাৎক্ষণিক ক্ষমতা বের করতে প্রযুক্ত বল ও বেগের ডট গুণন ব্যবহৃত হয়।',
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

export function DotProductLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
