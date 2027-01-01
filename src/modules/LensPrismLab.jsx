import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Eye,
  Glasses,
  Microscope,
  Plus,
  Sparkles,
  Trash2,
  Triangle,
  Wifi,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { StickyCanvasShell } from '../components/StickyCanvasShell';
import { toBengaliNumber } from '../data/subjects';
import { Optics3DCanvas } from './optics/Optics3DCanvas';

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;

const SPECTRUM_COLORS = [
  { name: 'লাল', color: '#ef4444', deltaMu: -0.045 },
  { name: 'কমলা', color: '#f97316', deltaMu: -0.028 },
  { name: 'হলুদ', color: '#eab308', deltaMu: -0.012 },
  { name: 'সবুজ', color: '#22c55e', deltaMu: 0.0 },
  { name: 'নীল', color: '#0ea5e9', deltaMu: 0.018 },
  { name: 'আসমানি', color: '#6366f1', deltaMu: 0.036 },
  { name: 'বেগুনি', color: '#a855f7', deltaMu: 0.056 },
];

function formatNum(value, decimals = 2) {
  if (!Number.isFinite(value)) return '∞';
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

// Sign convention: 1/v + 1/u = 1/f_signed (u > 0 on left, f > 0 convex, f < 0 concave, v > 0 real on right, v < 0 virtual on left)
function solveLens(u, fAbs, lensType) {
  const f = lensType === 'convex' ? fAbs : -fAbs;
  const denom = 1 / f - 1 / u;
  if (Math.abs(denom) < 1e-4) {
    return { v: Infinity, m: Infinity, isReal: true, atInfinity: true, f };
  }
  const v = 1 / denom;
  const m = -v / u; // negative m = inverted real, positive m = erect virtual
  return { v, m, isReal: v > 0, atInfinity: false, f };
}

function tracePrismRay(A_deg, i1_deg, mu) {
  const A = A_deg * DEG;
  const i1 = i1_deg * DEG;
  const sinR1 = Math.sin(i1) / mu;
  if (Math.abs(sinR1) > 1) return { tir: true };
  const r1 = Math.asin(sinR1);
  const r2 = A - r1;
  const sinI2 = mu * Math.sin(r2);
  if (sinI2 > 1 || sinI2 < -1) {
    return { tir: true, r1Deg: r1 * RAD, r2Deg: r2 * RAD };
  }
  const i2 = Math.asin(sinI2);
  const deltaDeg = i1_deg + i2 * RAD - A_deg;
  return {
    tir: false,
    r1,
    r2,
    i2,
    r1Deg: r1 * RAD,
    r2Deg: r2 * RAD,
    i2Deg: i2 * RAD,
    deltaDeg,
  };
}

function LensRayCanvas({ lensType, u, f, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return undefined;

    const draw = () => {
      const rect = wrapper.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(280, Math.round(rect.width));
      const h = Math.max(185, Math.round(rect.height));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.save();
      ctx.scale(dpr, dpr);

      // Background
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      if (isDark) {
        bg.addColorStop(0, '#0f172a');
        bg.addColorStop(1, '#020617');
      } else {
        bg.addColorStop(0, '#f8fafc');
        bg.addColorStop(1, '#f1f5f9');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.54;
      const pxPerCm = Math.max(2.6, Math.min(5.2, w / 128));
      const objH = Math.min(46, h * 0.2);

      // Principal axis
      ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.45)' : 'rgba(71,85,105,0.4)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(14, cy);
      ctx.lineTo(w - 14, cy);
      ctx.stroke();

      // Draw vertical centerline
      ctx.save();
      ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.25)' : 'rgba(100,116,139,0.25)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(cx, 18);
      ctx.lineTo(cx, h - 18);
      ctx.stroke();
      ctx.restore();

      // Draw Lens silhouette
      const lensHalfH = Math.min(92, h * 0.39);
      const lensGrad = ctx.createLinearGradient(cx - 12, cy, cx + 12, cy);
      lensGrad.addColorStop(0, isDark ? 'rgba(56,189,248,0.16)' : 'rgba(14,165,233,0.14)');
      lensGrad.addColorStop(0.5, isDark ? 'rgba(125,211,252,0.32)' : 'rgba(125,211,252,0.32)');
      lensGrad.addColorStop(1, isDark ? 'rgba(56,189,248,0.16)' : 'rgba(14,165,233,0.14)');

      ctx.fillStyle = lensGrad;
      ctx.strokeStyle = isDark ? '#38bdf8' : '#0284c7';
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (lensType === 'convex') {
        ctx.moveTo(cx, cy - lensHalfH);
        ctx.quadraticCurveTo(cx + 18, cy, cx, cy + lensHalfH);
        ctx.quadraticCurveTo(cx - 18, cy, cx, cy - lensHalfH);
      } else {
        const edgeW = 12;
        const waistW = 3;
        ctx.moveTo(cx - edgeW, cy - lensHalfH);
        ctx.lineTo(cx + edgeW, cy - lensHalfH);
        ctx.quadraticCurveTo(cx + waistW, cy, cx + edgeW, cy + lensHalfH);
        ctx.lineTo(cx - edgeW, cy + lensHalfH);
        ctx.quadraticCurveTo(cx - waistW, cy, cx - edgeW, cy - lensHalfH);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Mark F, 2F on both sides
      const markPoint = (x, label, color) => {
        if (x < 18 || x > w - 18) return;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, cy, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '700 10px "IBM Plex Mono", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(label, x, cy + 14);
      };

      const dotColor = isDark ? '#94a3b8' : '#475569';
      markPoint(cx - f * pxPerCm, 'F', dotColor);
      markPoint(cx - 2 * f * pxPerCm, '2F', dotColor);
      markPoint(cx + f * pxPerCm, 'F′', dotColor);
      markPoint(cx + 2 * f * pxPerCm, '2F′', dotColor);
      ctx.fillStyle = isDark ? '#cbd5e1' : '#334155';
      ctx.font = '700 9.5px "IBM Plex Mono", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('O', cx + 8, cy + 13);

      // Compute solution
      const sol = solveLens(u, f, lensType);
      const objX = cx - u * pxPerCm;
      const objTopY = cy - objH;

      const drawArrow = (x, y1, y2, color, dashed = false, label = '') => {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = 2.6;
        if (dashed) ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(x, y1);
        ctx.lineTo(x, y2);
        ctx.stroke();
        ctx.setLineDash([]);

        const dir = y2 < y1 ? -1 : 1;
        ctx.beginPath();
        ctx.moveTo(x, y2);
        ctx.lineTo(x - 5, y2 - dir * 8);
        ctx.lineTo(x + 5, y2 - dir * 8);
        ctx.closePath();
        ctx.fill();

        if (label) {
          ctx.font = '700 10px "Noto Sans Bengali", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(label, x, dir < 0 ? y2 - 8 : y2 + 13);
        }
        ctx.restore();
      };

      // --- Principal Rays ---
      const ray1Color = '#f59e0b';
      const ray2Color = '#10b981';

      // Helper to extend a ray linearly from (x1,y1) in direction (dx,dy) to canvas boundary
      const drawRayLine = (x1, y1, dx, dy, color, dashed = false, maxX = w) => {
        const len = Math.hypot(dx, dy);
        if (len < 1e-4) return;
        const t = (maxX - x1) / dx;
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.65;
        if (dashed) ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x1 + dx * t, y1 + dy * t);
        ctx.stroke();
        ctx.restore();
      };

      // Ray 1: Parallel to principal axis -> refracts through focal point
      ctx.save();
      ctx.strokeStyle = ray1Color;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(objX, objTopY);
      ctx.lineTo(cx, objTopY);
      ctx.stroke();
      ctx.restore();

      if (lensType === 'convex') {
        const fx = cx + f * pxPerCm;
        drawRayLine(cx, objTopY, fx - cx, cy - objTopY, ray1Color, false, w - 6);
        if (!sol.isReal && !sol.atInfinity) {
          // Virtual back-extension
          drawRayLine(cx, objTopY, -(fx - cx), -(cy - objTopY), ray1Color, true, 6);
        }
      } else {
        // Concave: diverges as if coming from front focus F on left
        const frontFx = cx - f * pxPerCm;
        drawRayLine(cx, objTopY, cx - frontFx, objTopY - cy, ray1Color, false, w - 6);
        ctx.save();
        ctx.strokeStyle = ray1Color;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(frontFx, cy);
        ctx.lineTo(cx, objTopY);
        ctx.stroke();
        ctx.restore();
      }

      // Ray 2: Straight through optical center O
      drawRayLine(objX, objTopY, cx - objX, cy - objTopY, ray2Color, false, w - 6);
      if (!sol.isReal && !sol.atInfinity) {
        // Dashed back-extension toward left
        drawRayLine(objX, objTopY, -(cx - objX), -(cy - objTopY), ray2Color, true, 6);
      }

      // Object Arrow (upright rose/crimson)
      if (objX >= 10 && objX <= cx - 4) {
        drawArrow(objX, cy, objTopY, '#f43f5e', false, 'বস্তু');
      }

      // Image Arrow (solid blue if real, dashed purple if virtual)
      if (sol.atInfinity) {
        ctx.fillStyle = isDark ? '#fde68a' : '#b45309';
        ctx.font = '700 11px "Noto Sans Bengali", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('প্রতিবিম্ব অসীমে গঠিত হয়েছে (u = f)', cx, 22);
      } else {
        const imgX = cx + sol.v * pxPerCm;
        const rawImgH = -sol.m * objH; // positive points down (+y)
        const clampedImgH = Math.max(-h * 0.42, Math.min(h * 0.42, rawImgH));
        const imgTopY = cy + clampedImgH;
        const inView = imgX >= 12 && imgX <= w - 12;

        if (inView) {
          drawArrow(
            imgX,
            cy,
            imgTopY,
            sol.isReal ? '#0284c7' : '#8b5cf6',
            !sol.isReal,
            sol.isReal ? 'বাস্তব বিম্ব' : 'অবাস্তব বিম্ব'
          );
        } else {
          ctx.fillStyle = isDark ? '#cbd5e1' : '#334155';
          ctx.font = '700 10.5px "Noto Sans Bengali", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(
            `প্রতিবিম্ব ফ্রেমের বাইরে (v = ${formatNum(sol.v, 1)} cm)`,
            cx,
            22
          );
        }
      }

      // Top label
      ctx.fillStyle = isDark ? '#7dd3fc' : '#0369a1';
      ctx.font = '700 11px "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(lensType === 'convex' ? 'উত্তল লেন্স (Convex)' : 'অবতল লেন্স (Concave)', 14, 20);

      ctx.restore();
    };

    draw();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(draw) : null;
    if (ro) ro.observe(wrapper);
    return () => {
      if (ro) ro.disconnect();
    };
  }, [lensType, u, f, isDark]);

  return (
    <div
      ref={wrapperRef}
      className="glass-subtle sim-canvas-stage relative h-[190px] w-full overflow-hidden rounded-xl sm:h-[240px]"
    >
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="উত্তল ও অবতল লেন্স রশ্মিচিত্র সিমুলেশন" />
    </div>
  );
}

function PrismCanvas({ apexA, i1, mu, whiteLight, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return undefined;

    const draw = () => {
      const rect = wrapper.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(280, Math.round(rect.width));
      const h = Math.max(185, Math.round(rect.height));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.save();
      ctx.scale(dpr, dpr);

      // Dark optical bench look makes rainbow dispersion pop crisply
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      if (isDark || whiteLight) {
        bg.addColorStop(0, '#0b1120');
        bg.addColorStop(1, '#020617');
      } else {
        bg.addColorStop(0, '#f8fafc');
        bg.addColorStop(1, '#eef2f6');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const darkTone = isDark || whiteLight;
      const cx = w * 0.48;
      const sideH = Math.min(156, h * 0.68);
      const halfAngle = (apexA * 0.5) * DEG;
      const halfBase = sideH * Math.tan(halfAngle);
      const topY = h * 0.5 - sideH * 0.52;
      const botY = topY + sideH;

      const apex = { x: cx, y: topY };
      const leftB = { x: cx - halfBase, y: botY };
      const rightB = { x: cx + halfBase, y: botY };

      // Glass prism triangle
      const glassGrad = ctx.createLinearGradient(leftB.x, topY, rightB.x, botY);
      glassGrad.addColorStop(0, darkTone ? 'rgba(125,211,252,0.22)' : 'rgba(14,165,233,0.18)');
      glassGrad.addColorStop(0.5, darkTone ? 'rgba(56,189,248,0.09)' : 'rgba(186,230,253,0.34)');
      glassGrad.addColorStop(1, darkTone ? 'rgba(14,165,233,0.24)' : 'rgba(2,132,199,0.2)');
      ctx.fillStyle = glassGrad;
      ctx.strokeStyle = darkTone ? '#7dd3fc' : '#0284c7';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(apex.x, apex.y);
      ctx.lineTo(leftB.x, leftB.y);
      ctx.lineTo(rightB.x, rightB.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Label apex angle A
      ctx.fillStyle = darkTone ? '#e0f2fe' : '#0369a1';
      ctx.font = '700 10.5px "IBM Plex Mono", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`A=${apexA}°`, apex.x, apex.y + 24);

      // Left face entry point (48% down left edge)
      const entryFrac = 0.5;
      const P1 = {
        x: apex.x + (leftB.x - apex.x) * entryFrac,
        y: apex.y + (leftB.y - apex.y) * entryFrac,
      };

      // Left face outward normal angle
      const leftEdgeAngle = Math.atan2(leftB.y - apex.y, leftB.x - apex.x);
      const nLeftOut = leftEdgeAngle + Math.PI / 2; // points up-left out of prism
      const nLeftIn = nLeftOut + Math.PI; // points down-right into prism

      // Incident ray coming from bottom-left relative to normal
      const incDirOut = nLeftOut + i1 * DEG;
      const incLen = Math.min(130, w * 0.34);
      const src = {
        x: P1.x + Math.cos(incDirOut) * incLen,
        y: P1.y + Math.sin(incDirOut) * incLen,
      };

      // Normal dashed line at P1
      ctx.save();
      ctx.strokeStyle = darkTone ? 'rgba(148,163,184,0.45)' : 'rgba(100,116,139,0.5)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(P1.x + Math.cos(nLeftOut) * 34, P1.y + Math.sin(nLeftOut) * 34);
      ctx.lineTo(P1.x + Math.cos(nLeftIn) * 34, P1.y + Math.sin(nLeftIn) * 34);
      ctx.stroke();
      ctx.restore();

      // Right face vector (from apex to rightB)
      const rightVecX = rightB.x - apex.x;
      const rightVecY = rightB.y - apex.y;
      const rightEdgeAngle = Math.atan2(rightVecY, rightVecX);
      const nRightOut = rightEdgeAngle - Math.PI / 2; // points up-right out of prism

      // Helper: intersect ray P1 + t*dir with right face apex + s*(rightB - apex)
      const intersectRight = (dx, dy) => {
        const det = dx * (-rightVecY) - dy * (-rightVecX);
        if (Math.abs(det) < 1e-6) return null;
        const rhsX = apex.x - P1.x;
        const rhsY = apex.y - P1.y;
        const t = (rhsX * (-rightVecY) - rhsY * (-rightVecX)) / det;
        const s = (dx * rhsY - dy * rhsX) / det;
        if (t > 0.01 && s >= 0 && s <= 1) {
          return { x: P1.x + dx * t, y: P1.y + dy * t };
        }
        return null;
      };

      // Draw incoming ray
      ctx.save();
      ctx.strokeStyle = whiteLight ? '#f8fafc' : '#f59e0b';
      ctx.lineWidth = whiteLight ? 3.2 : 2.6;
      ctx.beginPath();
      ctx.moveTo(src.x, src.y);
      ctx.lineTo(P1.x, P1.y);
      ctx.stroke();
      ctx.restore();

      if (whiteLight) {
        // Draw 7 rainbow rays fanning out across right face
        SPECTRUM_COLORS.forEach((band) => {
          const effMu = Math.max(1.01, mu + band.deltaMu);
          const res = tracePrismRay(apexA, i1, effMu);
          if (res.tir) return;

          // Refracted ray inside prism goes at angle nLeftIn - r1
          const inAng = nLeftIn - res.r1;
          const P2 = intersectRight(Math.cos(inAng), Math.sin(inAng));
          if (!P2) return;

          // Emergent ray leaves at nRightOut + i2
          const outAng = nRightOut + res.i2;
          const outLen = w * 0.45;

          ctx.save();
          ctx.strokeStyle = band.color;
          ctx.lineWidth = 2.1;
          ctx.globalAlpha = 0.92;
          ctx.beginPath();
          ctx.moveTo(P1.x, P1.y);
          ctx.lineTo(P2.x, P2.y);
          ctx.lineTo(P2.x + Math.cos(outAng) * outLen, P2.y + Math.sin(outAng) * outLen);
          ctx.stroke();
          ctx.restore();
        });

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 10.5px "Noto Sans Bengali", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('সাদা আলো → বেনীআসহকলা (৭টি রঙ)', 14, 20);
      } else {
        const res = tracePrismRay(apexA, i1, mu);
        const inAng = nLeftIn - (res.r1 ?? Math.asin(Math.sin(i1 * DEG) / mu));
        const P2 = intersectRight(Math.cos(inAng), Math.sin(inAng));

        // Incident direction dashed extension showing deviation δ
        const incDirIn = incDirOut + Math.PI;
        ctx.save();
        ctx.strokeStyle = darkTone ? 'rgba(248,250,252,0.3)' : 'rgba(100,116,139,0.4)';
        ctx.lineWidth = 1.3;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(P1.x, P1.y);
        ctx.lineTo(P1.x + Math.cos(incDirIn) * 180, P1.y + Math.sin(incDirIn) * 180);
        ctx.stroke();
        ctx.restore();

        if (P2) {
          // Inside glass ray
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(P1.x, P1.y);
          ctx.lineTo(P2.x, P2.y);
          ctx.stroke();

          if (res.tir) {
            // Exact 2D vector reflection off right face: r = d - 2(d·n)n
            const dx = Math.cos(inAng);
            const dy = Math.sin(inAng);
            const nx = Math.cos(nRightOut);
            const ny = Math.sin(nRightOut);
            const dot = dx * nx + dy * ny;
            const reflAng = Math.atan2(dy - 2 * dot * ny, dx - 2 * dot * nx);
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(P2.x, P2.y);
            ctx.lineTo(P2.x + Math.cos(reflAng) * 90, P2.y + Math.sin(reflAng) * 90);
            ctx.stroke();
            ctx.fillStyle = '#f87171';
            ctx.font = '700 11px "Noto Sans Bengali", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('পূর্ণ অভ্যন্তরীণ প্রতিফলন (TIR) ঘটেছে!', w * 0.5, h - 10);
          } else {
            const outAng = nRightOut + res.i2;
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.moveTo(P2.x, P2.y);
            ctx.lineTo(P2.x + Math.cos(outAng) * 170, P2.y + Math.sin(outAng) * 170);
            ctx.stroke();

            ctx.fillStyle = darkTone ? '#fcd34d' : '#b45309';
            ctx.font = '700 11px "IBM Plex Mono", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(
              `δ = ${formatNum(res.deltaDeg, 1)}°  |  i₂ = ${formatNum(res.i2Deg, 1)}°`,
              w * 0.5,
              h - 10
            );
          }
        } else {
          ctx.fillStyle = '#f87171';
          ctx.font = '700 11px "Noto Sans Bengali", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('রশ্মিটি প্রিজমের ভূমি দিয়ে বেরিয়ে যাচ্ছে', w * 0.5, h - 10);
        }

        ctx.fillStyle = darkTone ? '#7dd3fc' : '#0369a1';
        ctx.font = '700 11px "Noto Sans Bengali", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`একবর্ণী রশ্মি (μ = ${formatNum(mu, 2)})`, 14, 20);
      }

      ctx.restore();
    };

    draw();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(draw) : null;
    if (ro) ro.observe(wrapper);
    return () => {
      if (ro) ro.disconnect();
    };
  }, [apexA, i1, mu, whiteLight, isDark]);

  return (
    <div
      ref={wrapperRef}
      className="sim-canvas-stage relative h-[190px] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-950 dark:border-slate-700 sm:h-[240px]"
    >
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="প্রিজম ও আলোর বিচ্ছুরণ সিমুলেশন" />
    </div>
  );
}

function SimulationTab() {
  const isDark = useIsDarkMode();
  const [viewDim, setViewDim] = useState('3d'); // '3d' | '2d'
  const [mode, setMode] = useState('lens'); // 'lens' | 'prism'

  // Lens controls
  const [lensType, setLensType] = useState('convex');
  const [u, setU] = useState(30);
  const [f, setF] = useState(15);

  // Prism controls
  const [apexA, setApexA] = useState(60);
  const [i1, setI1] = useState(48);
  const [mu, setMu] = useState(1.52);
  const [muEnv, setMuEnv] = useState(1.0);
  const [whiteLight, setWhiteLight] = useState(true);

  const effMu = mu / muEnv;
  const lensSol = useMemo(() => solveLens(u, f, lensType), [u, f, lensType]);
  const prismSol = useMemo(() => tracePrismRay(apexA, i1, effMu), [apexA, i1, effMu]);
  const minDev = useMemo(() => {
    const s = effMu * Math.sin((apexA * 0.5) * DEG);
    if (s > 1) return null;
    return 2 * Math.asin(s) * RAD - apexA;
  }, [apexA, effMu]);

  const lensReadouts = [
    {
      label: 'বিম্ব দূরত্ব (v)',
      value: lensSol.atInfinity ? '∞' : formatNum(Math.abs(lensSol.v), 1),
      unit: lensSol.atInfinity ? '' : 'cm',
      toneClass: lensSol.isReal ? 'text-sky-600 dark:text-sky-400' : 'text-violet-600 dark:text-violet-400',
    },
    {
      label: 'বিবর্ধন (m)',
      value: lensSol.atInfinity ? '∞' : formatNum(Math.abs(lensSol.m), 2),
      unit: lensSol.atInfinity ? '' : '×',
      toneClass: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      label: 'বিম্বের প্রকৃতি',
      value: lensSol.atInfinity ? 'অসীম' : lensSol.isReal ? 'বাস্তব, উল্টো' : 'অবাস্তব, সোজা',
      toneClass: lensSol.isReal ? 'text-amber-600 dark:text-amber-400' : 'text-violet-600 dark:text-violet-400',
    },
    {
      label: 'ফোকাস (f)',
      value: `${lensType === 'convex' ? '+' : '−'}${f}`,
      unit: 'cm',
      toneClass: 'text-slate-900 dark:text-slate-100',
    },
  ];

  const prismReadouts = [
    {
      label: 'বিচ্যুতি কোণ (δ)',
      value: prismSol.tir ? 'TIR' : formatNum(prismSol.deltaDeg, 1),
      unit: prismSol.tir ? '' : '°',
      toneClass: prismSol.tir ? 'text-rose-600 dark:text-rose-400' : 'text-amber-600 dark:text-amber-400',
    },
    {
      label: 'ন্যূনতম δₘ',
      value: minDev === null ? '—' : formatNum(minDev, 1),
      unit: minDev === null ? '' : '°',
      toneClass: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      label: 'নির্গমন কোণ (i₂)',
      value: prismSol.tir ? 'TIR' : formatNum(prismSol.i2Deg, 1),
      unit: prismSol.tir ? '' : '°',
      toneClass: 'text-sky-600 dark:text-sky-400',
    },
    {
      label: muEnv > 1.01 ? 'আপেক্ষিক (μ_eff)' : 'প্রতিসরাঙ্ক (μ)',
      value: formatNum(effMu, 2),
      toneClass: 'text-indigo-600 dark:text-indigo-400',
    },
  ];

  return (
    <div className="space-y-4">
      {/* Mode Toggle */}
      <div className="glass-subtle grid grid-cols-2 gap-2 rounded-2xl p-1.5 dark:">
        <button
          type="button"
          onClick={() => setMode('lens')}
          className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors sm:text-sm ${
            mode === 'lens'
              ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-800 dark:text-sky-300'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-200 dark:hover:text-slate-100'
          }`}
        >
          <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>লেন্স রশ্মিচিত্র</span>
        </button>
        <button
          type="button"
          onClick={() => setMode('prism')}
          className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors sm:text-sm ${
            mode === 'prism'
              ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-800 dark:text-sky-300'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-200 dark:hover:text-slate-100'
          }`}
        >
          <Triangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>প্রিজম ও বর্ণালি</span>
        </button>
      </div>

      {/* Guided Banner */}
      <GuidedBanner
        text={
          mode === 'lens'
            ? 'উত্তল লেন্সে লক্ষ্যবস্তুকে ফোকাসের (F) ভেতরে এনে দেখুন—উল্টো বাস্তব বিম্ব কীভাবে সোজা ও বড় অবাস্তব (ড্যাশড) বিম্বে বদলে যায়!'
            : '"সাদা আলো" চালু করলে সাতটি রঙের বর্ণালি দেখা যাবে; আর প্রিজম কোণ A ও আপতন কোণ i₁ ঘুরিয়ে ন্যূনতম বিচ্যুতি ও পূর্ণ অভ্যন্তরীণ প্রতিফলন পর্যবেক্ষণ করুন।'
        }
      />

      {/* 3D / 2D Switch */}
      <div className="flex items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={() => setViewDim('3d')}
          className={`rounded-lg px-3 py-1 text-[11px] font-bold transition-colors ${
            viewDim === '3d'
              ? 'bg-sky-600 text-white'
              : 'bg-slate-200/80 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
          }`}
        >
          3D ল্যাব
        </button>
        <button
          type="button"
          onClick={() => setViewDim('2d')}
          className={`rounded-lg px-3 py-1 text-[11px] font-bold transition-colors ${
            viewDim === '2d'
              ? 'bg-sky-600 text-white'
              : 'bg-slate-200/80 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
          }`}
        >
          2D ডায়াগ্রাম
        </button>
      </div>

      {/* Canvas + Readout pills */}
      <StickyCanvasShell title={mode === 'lens' ? 'লেন্স রশ্মিচিত্র' : 'প্রিজম ও আলোর বিচ্ছুরণ'}>
        {mode === 'lens' ? (
          <>
            {viewDim === '3d' ? (
              <Optics3DCanvas
                mode="lens"
                title="3D লেন্স রশ্মিচিত্র"
                params={{ lensType, f: f / 10, u: u / 10, muLens: 1.5, muMedium: 1.0, secondLens: false }}
              />
            ) : (
              <LensRayCanvas lensType={lensType} u={u} f={f} isDark={isDark} />
            )}
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2">
              {lensReadouts.map((item) => (
                <div
                  key={item.label}
                  className="glass-subtle min-w-0 rounded-xl px-2 py-1.5 text-center sm:px-3 sm:py-2"
                >
                  <p className="truncate text-[10px] font-medium text-slate-700 dark:text-slate-200 sm:text-[11px]">
                    {item.label}
                  </p>
                  <p className={`mt-0.5 font-mono text-xs font-bold tabular-nums sm:text-sm ${item.toneClass}`}>
                    {item.value}
                    {item.unit ? (
                      <span className="ml-1 text-[10px] font-normal text-slate-700 dark:text-slate-200">
                        {item.unit}
                      </span>
                    ) : null}
                  </p>
                </div>
              ))}
            </div>
          </>
        ) : (
          <>
            {viewDim === '3d' ? (
              <Optics3DCanvas
                mode="prism"
                title="3D প্রিজম ও বর্ণালি"
                params={{ apexA, i1, mu, muEnv, whiteLight }}
              />
            ) : (
              <PrismCanvas apexA={apexA} i1={i1} mu={effMu} whiteLight={whiteLight} isDark={isDark} />
            )}
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2">
              {prismReadouts.map((item) => (
                <div
                  key={item.label}
                  className="glass-subtle min-w-0 rounded-xl px-2 py-1.5 text-center sm:px-3 sm:py-2"
                >
                  <p className="truncate text-[10px] font-medium text-slate-700 dark:text-slate-200 sm:text-[11px]">
                    {item.label}
                  </p>
                  <p className={`mt-0.5 font-mono text-xs font-bold tabular-nums sm:text-sm ${item.toneClass}`}>
                    {item.value}
                    {item.unit ? (
                      <span className="ml-1 text-[10px] font-normal text-slate-700 dark:text-slate-200">
                        {item.unit}
                      </span>
                    ) : null}
                  </p>
                </div>
              ))}
            </div>
          </>
        )}
      </StickyCanvasShell>

      {/* Controls immediately below Canvas */}
      <div className="glass-card rounded-2xl p-3 sm:p-3 dark:">
        {mode === 'lens' ? (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setLensType('convex')}
                className={`min-h-[40px] rounded-xl border px-3.5 py-1.5 text-xs font-bold transition-colors ${
                  lensType === 'convex'
                    ? 'border-sky-500 bg-sky-50 text-sky-700 dark:border-sky-500/80 dark:bg-sky-500/20 dark:text-sky-200'
                    : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-white/15 dark:bg-white/10 dark:text-slate-300'
                }`}
              >
                উত্তল লেন্স (Convex)
              </button>
              <button
                type="button"
                onClick={() => setLensType('concave')}
                className={`min-h-[40px] rounded-xl border px-3.5 py-1.5 text-xs font-bold transition-colors ${
                  lensType === 'concave'
                    ? 'border-violet-500 bg-violet-50 text-violet-700 dark:border-violet-500/80 dark:bg-violet-500/20 dark:text-violet-200'
                    : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-white/15 dark:bg-white/10 dark:text-slate-300'
                }`}
              >
                অবতল লেন্স (Concave)
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>লক্ষ্যবস্তুর দূরত্ব (u)</span>
                  <span className="font-mono tabular-nums text-rose-600 dark:text-rose-400">{u} cm</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={60}
                  step={1}
                  value={u}
                  onChange={(e) => setU(parseInt(e.target.value, 10))}
                  className="h-2.5 w-full cursor-pointer accent-rose-600"
                />
                <div className="flex justify-between text-[10px] text-slate-600 dark:text-slate-300">
                  <span>5 cm</span>
                  <span>60 cm</span>
                </div>
              </label>

              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>ফোকাস দূরত্ব (f)</span>
                  <span className="font-mono tabular-nums text-sky-600 dark:text-sky-400">{f} cm</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={25}
                  step={1}
                  value={f}
                  onChange={(e) => setF(parseInt(e.target.value, 10))}
                  className="h-2.5 w-full cursor-pointer accent-sky-600"
                />
                <div className="flex justify-between text-[10px] text-slate-600 dark:text-slate-300">
                  <span>10 cm</span>
                  <span>25 cm</span>
                </div>
              </label>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setWhiteLight(false)}
                className={`min-h-[40px] rounded-xl border px-3.5 py-1.5 text-xs font-bold transition-colors ${
                  !whiteLight
                    ? 'border-amber-500 bg-amber-50 text-amber-800 dark:border-amber-500/80 dark:bg-amber-500/20 dark:text-amber-200'
                    : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-white/15 dark:bg-white/10 dark:text-slate-300'
                }`}
              >
                একবর্ণী রশ্মি (δ দেখাবে)
              </button>
              <button
                type="button"
                onClick={() => setWhiteLight(true)}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-bold transition-colors ${
                  whiteLight
                    ? 'border-sky-500 bg-sky-50 text-sky-800 dark:border-sky-500/80 dark:bg-sky-500/20 dark:text-sky-200'
                    : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-white/15 dark:bg-white/10 dark:text-slate-300'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>সাদা আলো (৭ রঙের বর্ণালি)</span>
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>প্রিজম কোণ (A)</span>
                  <span className="font-mono tabular-nums text-sky-600 dark:text-sky-400">{apexA}°</span>
                </div>
                <input
                  type="range"
                  min={30}
                  max={75}
                  step={1}
                  value={apexA}
                  onChange={(e) => setApexA(parseInt(e.target.value, 10))}
                  className="h-2.5 w-full cursor-pointer accent-sky-600"
                />
              </label>

              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>আপতন কোণ (i₁)</span>
                  <span className="font-mono tabular-nums text-amber-600 dark:text-amber-400">{i1}°</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={80}
                  step={1}
                  value={i1}
                  onChange={(e) => setI1(parseInt(e.target.value, 10))}
                  className="h-2.5 w-full cursor-pointer accent-amber-500"
                />
              </label>

              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>প্রতিসরাঙ্ক (μ)</span>
                  <span className="font-mono tabular-nums text-indigo-600 dark:text-indigo-400">
                    {formatNum(mu, 2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={1.3}
                  max={1.8}
                  step={0.02}
                  value={mu}
                  onChange={(e) => setMu(parseFloat(e.target.value))}
                  className="h-2.5 w-full cursor-pointer accent-indigo-600"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <label className="block w-full space-y-1.5 sm:w-1/2">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>পারিপার্শ্বিক মাধ্যম (μ_env · তরল)</span>
                  <span className="font-mono tabular-nums text-cyan-600 dark:text-cyan-400">
                    {formatNum(muEnv, 2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={1.0}
                  max={1.45}
                  step={0.01}
                  value={muEnv}
                  onChange={(e) => setMuEnv(parseFloat(e.target.value))}
                  className="h-2.5 w-full cursor-pointer accent-cyan-600"
                />
              </label>
              <button
                type="button"
                onClick={() => setMuEnv(muEnv > 1.1 ? 1.0 : 1.33)}
                className={`min-h-[36px] rounded-xl border px-3 text-xs font-bold ${
                  muEnv > 1.1
                    ? 'border-cyan-500 bg-cyan-50 text-cyan-700 dark:bg-cyan-500/20 dark:text-cyan-200'
                    : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-white/15 dark:bg-white/10 dark:text-slate-300'
                }`}
              >
                {muEnv > 1.1 ? 'পানি থেকে তুলুন (μ=1.0)' : 'পানিতে ডোবান (μ=1.33)'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function DerivationTab() {
  const steps = [
    {
      num: '১',
      title: 'লেন্সের সাধারণ সমীকরণ ও বিবর্ধন',
      desc: 'বস্তুর দূরত্ব u, প্রতিবিম্বের দূরত্ব v এবং ফোকাস দূরত্ব f হলে সদৃশ ত্রিভুজের অনুপাত থেকে লেন্সের মূল সমীকরণ পাওয়া যায়।',
      latex: '\\frac{1}{v} + \\frac{1}{u} = \\frac{1}{f} | m = -\\frac{v}{u}',
    },
    {
      num: '২',
      title: 'লেন্স প্রস্তুতকারকের সূত্র',
      desc: 'μ প্রতিসরাঙ্কের কাচ ও দুটি বক্রতলের ব্যাসার্ধ r₁, r₂ দিয়ে তৈরি পাতলা লেন্সের ফোকাস দূরত্ব ও ক্ষমতা (P) এই সূত্র দিয়ে নির্ণয় হয়। μ_m প্রতিসরাঙ্কের তরলে ডোবালে (μ − 1) এর বদলে (μ_L / μ_m − 1) ব্যবহৃত হয়।',
      latex: '\\frac{1}{f} = (\\mu - 1)\\left(\\frac{1}{r_1} - \\frac{1}{r_2}\\right) | P = \\frac{1}{f\\text{ (m)}}',
    },
    {
      num: '৩',
      title: 'প্রিজমের জ্যামিতিক সম্পর্ক',
      desc: 'প্রিজমের প্রথম ও দ্বিতীয় তলে প্রতিসরণ কোণ r₁ ও r₂ হলে প্রিজম কোণ A এবং মোট বিচ্যুতি কোণ δ নিম্নরূপ:',
      latex: 'A = r_1 + r_2 | \\delta = i_1 + i_2 - A',
    },
    {
      num: '৪',
      title: 'ন্যূনতম বিচ্যুতির শর্ত (δ = δₘ)',
      desc: 'প্রতিসম পথে রশ্মি অতিক্রম করলে বিচ্যুতি সর্বনিম্ন হয়—তখন আপতন ও নির্গমন কোণ সমান হয়।',
      latex: 'i_1 = i_2 = \\frac{A + \\delta_m}{2} | r_1 = r_2 = \\frac{A}{2}',
    },
    {
      num: '৫',
      title: 'প্রিজমের প্রতিসরাঙ্ক সূত্র',
      desc: 'স্নেলের সূত্র μ = sin i₁ / sin r₁ এ ন্যূনতম বিচ্যুতির মান বসালেই প্রিজমের কাচের প্রতিসরাঙ্ক বের হয়ে আসে।',
      latex: '\\mu = \\frac{\\sin\\left(\\frac{A + \\delta_m}{2}\\right)}{\\sin\\left(\\frac{A}{2}\\right)}',
    },
  ];

  return (
    <div className="space-y-3">
      <FormulaRenderer
        latex="\frac{1}{v} + \frac{1}{u} = \frac{1}{f} | \mu = \frac{\sin\left(\frac{A + \delta_m}{2}\right)}{\sin\left(\frac{A}{2}\right)}"
        label="মূল সূত্রসমূহ"
      />
      <div className="space-y-3">
        {steps.map((s) => (
          <div
            key={s.num}
            className="glass-card rounded-2xl p-3 sm:p-3 dark:"
          >
            <div className="mb-2 flex items-center gap-2">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-sky-100 text-xs font-bold text-sky-800 dark:bg-sky-500/20 dark:text-sky-200">
                {s.num}
              </span>
              <h4 className="text-xs font-bold text-slate-900 dark:text-white sm:text-sm">
                {s.title}
              </h4>
            </div>
            <p className="mb-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
              {s.desc}
            </p>
            <FormulaRenderer latex={s.latex} label="" className="py-2.5 sm:py-3" />
          </div>
        ))}
      </div>
    </div>
  );
}

function WhyHowTab() {
  const [openIdx, setOpenIdx] = useState(0);
  const items = [
    {
      q: 'উত্তল লেন্সে লক্ষ্যবস্তু ফোকাসের ভেতরে রাখলে সোজা ও বড় অবাস্তব প্রতিবিম্ব হয় কেন?',
      a: 'বস্তু ফোকাসের (u < f) ভেতরে থাকলে লেন্স দিয়ে প্রতিসৃত রশ্মিদ্বয় ডান দিকে অপসারী (diverging) হয়ে ছড়িয়ে পড়ে; ফলে তারা বাস্তবে কখনো মিলিত হয় না। কিন্তু রশ্মিদ্বয়কে পেছনের দিকে বাড়ালে বস্তুর একই পাশে সোজা ও অনেক বড় একটি বিন্দুতে মিলিত হয়েছে বলে মনে হয়—এই কারণেই আতস কাঁচ (Magnifying Glass) লেখা বড় করে দেখায়।',
    },
    {
      q: 'প্রিজমে সাদা আলো সাত রঙে ভেঙে যায় কেন?',
      a: 'সাদা আলো সাতটি ভিন্ন তরঙ্গদৈর্ঘ্যের রঙের সমষ্টি। কাচের ভেতর প্রতিটি রঙের আলোর বেগ ও প্রতিসরাঙ্ক (μ) আলাদা—বেগুনি আলোর তরঙ্গদৈর্ঘ্য ছোট হওয়ায় তার প্রতিসরাঙ্ক বেশি এবং এটি সবচেয়ে বেশি বেঁকে যায়; অন্যদিকে লাল আলোর প্রতিসরাঙ্ক কম হওয়ায় এটি সবচেয়ে কম বাঁকে। তাই প্রিজম থেকে বের হওয়ার সময় রঙগুলো আলাদা হয়ে বর্ণালি সৃষ্টি করে।',
    },
    {
      q: 'অপটিক্যাল ফাইবারে পূর্ণ অভ্যন্তরীণ প্রতিফলন কীভাবে কাজ করে?',
      a: 'অপটিক্যাল ফাইবারের ভেতরের কোর (Core)-এর প্রতিসরাঙ্ক বাইরের ক্ল্যাডিং (Cladding)-এর চেয়ে বেশি। লেজার আলো যখন সংকট কোণের (θc) চেয়ে বড় কোণে কোর-ক্ল্যাডিং বিভেদতলে আপতিত হয়, তখন তা বাইরে না গিয়ে বারবার ভেতরেই পূর্ণ অভ্যন্তরীণ প্রতিফলিত হয়ে প্রায় শূন্য অপচয়ে হাজার কিলোমিটার দূরে ডেটা পৌঁছে দেয়।',
    },
  ];

  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div
            key={item.q}
            className="glass-card overflow-hidden rounded-2xl dark:"
          >
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? -1 : idx)}
              aria-expanded={isOpen}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-xs font-bold text-slate-900 transition-colors hover:bg-white/50 dark:text-slate-100 dark:hover:bg-white/10 sm:text-sm"
            >
              <span>{item.q}</span>
              {isOpen ? (
                <ChevronDown className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
              ) : (
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-600 dark:text-slate-300" />
              )}
            </button>
            {isOpen && (
              <div className="border-t border-slate-200/70 bg-white/45 px-4 py-3 text-xs leading-relaxed text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 sm:text-sm">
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
  const [fFixed, setFFixed] = useState(15);
  const [uVal, setUVal] = useState(30);
  const [rows, setRows] = useState(() => [
    { id: 1, u: 25, v: 37.5 },
    { id: 2, u: 30, v: 30.0 },
    { id: 3, u: 45, v: 22.5 },
  ]);

  const addReading = () => {
    if (uVal <= fFixed + 2) return;
    const v = Number(((uVal * fFixed) / (uVal - fFixed)).toFixed(2));
    setRows((prev) =>
      [...prev.filter((r) => r.u !== uVal), { id: Date.now(), u: uVal, v }].sort(
        (a, b) => a.u - b.u
      )
    );
  };

  const loadSample = () => {
    const us = [20, 25, 30, 40, 50, 60];
    setRows(
      us
        .filter((uv) => uv > fFixed + 1)
        .map((uv, idx) => ({
          id: idx + 100,
          u: uv,
          v: Number(((uv * fFixed) / (uv - fFixed)).toFixed(2)),
        }))
    );
  };

  // SVG 1/u vs 1/v straight line: 1/v = -1/u + 1/f
  const svgW = 460;
  const svgH = 220;
  const padL = 52;
  const padR = 18;
  const padT = 18;
  const padB = 38;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const maxAxis = Math.max(0.08, 1 / fFixed * 1.12);
  const mapX = (val) => padL + (val / maxAxis) * plotW;
  const mapY = (val) => padT + plotH - (val / maxAxis) * plotH;

  return (
    <div className="space-y-4">
      <div className="glass-card rounded-2xl p-3 sm:p-3 dark:">
        <PracticalStepHeader
          step={1}
          title="উত্তল লেন্সে u পরিবর্তন করে রিডিং নিন (u > f)"
          hint="ফোকাস দূরত্ব f স্থির রেখে বস্তুর দূরত্ব u বদলান এবং (u, v, 1/u, 1/v) সংগ্রহ করুন।"
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>স্থির ফোকাস (f)</span>
              <span className="font-mono tabular-nums text-sky-600 dark:text-sky-400">{fFixed} cm</span>
            </div>
            <input
              type="range"
              min={10}
              max={20}
              step={1}
              value={fFixed}
              onChange={(e) => {
                const nextF = parseInt(e.target.value, 10);
                setFFixed(nextF);
                if (uVal <= nextF + 2) setUVal(nextF + 5);
              }}
              className="h-2.5 w-full cursor-pointer accent-sky-600"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>বস্তুর দূরত্ব (u)</span>
              <span className="font-mono tabular-nums text-rose-600 dark:text-rose-400">{uVal} cm</span>
            </div>
            <input
              type="range"
              min={fFixed + 3}
              max={60}
              step={1}
              value={Math.max(fFixed + 3, uVal)}
              onChange={(e) => setUVal(parseInt(e.target.value, 10))}
              className="h-2.5 w-full cursor-pointer accent-rose-600"
            />
          </label>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={addReading}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-700"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>রিডিং নিন</span>
          </button>
          <button
            type="button"
            onClick={loadSample}
            className="glass-subtle inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover: dark: dark:text-slate-200"
          >
            নমুনা রিডিং
          </button>
          <button
            type="button"
            onClick={() => setRows([])}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-500/10 dark:text-rose-300"
          >
            সব মুছুন
          </button>
        </div>
      </div>

      <div className="glass-card rounded-2xl p-3 sm:p-3 dark:">
        <PracticalStepHeader
          step={2}
          title="পর্যবেক্ষণ ছক (u, v, 1/u, 1/v)"
          hint={`মোট ${toBengaliNumber(rows.length)}টি রিডিং সংরক্ষিত আছে।`}
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[11px] sm:text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-700 dark:text-slate-200 dark:border-slate-700">
                <th className="px-1.5 py-2 sm:px-2.5">#</th>
                <th className="px-1.5 py-2 sm:px-2.5">u (cm)</th>
                <th className="px-1.5 py-2 sm:px-2.5">v (cm)</th>
                <th className="px-1.5 py-2 sm:px-2.5">1/u (cm⁻¹)</th>
                <th className="px-1.5 py-2 sm:px-2.5">1/v (cm⁻¹)</th>
                <th className="px-1.5 py-2 text-right">মুছুন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 font-mono tabular-nums dark:divide-white/10">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-4 text-center font-sans text-slate-600 dark:text-slate-300">
                    কোনো রিডিং নেই — উপরের &quot;রিডিং নিন&quot; বাটনে ক্লিক করুন।
                  </td>
                </tr>
              ) : (
                rows.map((r, idx) => (
                  <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                    <td className="px-1.5 py-2 sm:px-2.5">{idx + 1}</td>
                    <td className="px-1.5 py-2 sm:px-2.5 font-bold text-rose-600 dark:text-rose-400">{r.u}</td>
                    <td className="px-1.5 py-2 sm:px-2.5 font-bold text-sky-600 dark:text-sky-400">{formatNum(r.v, 1)}</td>
                    <td className="px-1.5 py-2 sm:px-2.5">{formatNum(1 / r.u, 4)}</td>
                    <td className="px-1.5 py-2 sm:px-2.5">{formatNum(1 / r.v, 4)}</td>
                    <td className="px-1.5 py-2 text-right">
                      <button
                        type="button"
                        aria-label="রিডিং মুছুন"
                        onClick={() => setRows((prev) => prev.filter((item) => item.id !== r.id))}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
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

      <div className="glass-card rounded-2xl p-3 sm:p-3 dark:">
        <PracticalStepHeader
          step={3}
          title="1/u বনাম 1/v সরলরেখা লেখচিত্র"
          hint="অক্ষদ্বয়ের ছেদক 1/f এর মান নির্দেশ করে; ড্যাশড রেখা তাত্ত্বিক সম্পর্ক।"
        />
        <div className="overflow-x-auto">
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="h-auto w-full min-w-[300px]">
            {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
              const val = frac * maxAxis;
              const y = mapY(val);
              const x = mapX(val);
              return (
                <g key={frac}>
                  <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke={isDark ? '#334155' : '#e2e8f0'} strokeWidth="1" />
                  <text x={padL - 6} y={y + 3} textAnchor="end" fontSize="9" fill={isDark ? '#94a3b8' : '#64748b'}>
                    {val.toFixed(3)}
                  </text>
                  <text x={x} y={padT + plotH + 14} textAnchor="middle" fontSize="9" fill={isDark ? '#94a3b8' : '#64748b'}>
                    {val.toFixed(3)}
                  </text>
                </g>
              );
            })}
            <line x1={padL} y1={padT + plotH} x2={svgW - padR} y2={padT + plotH} stroke={isDark ? '#64748b' : '#475569'} strokeWidth="1.4" />
            <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke={isDark ? '#64748b' : '#475569'} strokeWidth="1.4" />
            <line
              x1={mapX(0)}
              y1={mapY(1 / fFixed)}
              x2={mapX(1 / fFixed)}
              y2={mapY(0)}
              stroke="#f59e0b"
              strokeWidth="2"
              strokeDasharray="5 4"
            />
            {rows.map((r) => (
              <circle
                key={r.id}
                cx={mapX(1 / r.u)}
                cy={mapY(1 / r.v)}
                r="4.5"
                fill="#0284c7"
                stroke={isDark ? '#0f172a' : '#fff'}
                strokeWidth="1.5"
              />
            ))}
            <text x={padL + plotW / 2} y={svgH - 6} textAnchor="middle" fontSize="10.5" fontWeight="600" fill={isDark ? '#e2e8f0' : '#1e293b'}>
              1/u (cm⁻¹)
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
              1/v (cm⁻¹)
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
      icon: Glasses,
      title: 'চোখের চশমা ও ক্যামেরা',
      tag: 'লেন্সের ক্ষমতা ও ফোকাসিং',
      accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'ক্ষীণদৃষ্টি (মায়োপিয়া) দূর করতে অবতল লেন্স এবং দীর্ঘদৃষ্টি (হাইপারমেট্রোপিয়া) সারাতে উত্তল লেন্স ব্যবহৃত হয়। ক্যামেরার উত্তল লেন্স সেন্সরে বাস্তব ও স্পষ্ট উল্টো বিম্ব তৈরি করে।',
    },
    {
      icon: Microscope,
      title: 'অণুবীক্ষণ ও দূরবীক্ষণ যন্ত্র',
      tag: 'যৌগিক বিবর্ধন',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'একাধিক উত্তল লেন্সের সমন্বয়ে তৈরি অণুবীক্ষণ যন্ত্র জীবাণু ও কোষকে শত শত গুণ বড় করে দেখায়, আর টেলিস্কোপ কোটি আলোকবর্ষ দূরের নক্ষত্রকে চোখে স্পষ্ট করে তোলে।',
    },
    {
      icon: Wifi,
      title: 'অপটিক্যাল ফাইবার ইন্টারনেট',
      tag: 'পূর্ণ অভ্যন্তরীণ প্রতিফলন',
      accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      desc: 'বিশ্বজুড়ে সমুদ্রের তলদেশ দিয়ে বিছানো কাচের সরু ফাইবারে লেজার আলোকরশ্মি পূর্ণ অভ্যন্তরীণ প্রতিফলনের মাধ্যমে আলোর বেগের কাছাকাছি গতিতে ইন্টারনেট ও ফোন সংকেত পৌঁছে দেয়।',
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {apps.map((app) => {
        const Icon = app.icon;
        return (
          <div
            key={app.title}
            className="glass-card flex flex-col rounded-2xl p-3 sm:p-3 dark:"
          >
            <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${app.accent}`}>
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-3 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
              {app.tag}
            </p>
            <h3 className="font-display mt-0.5 text-base font-bold text-slate-900 dark:text-white">
              {app.title}
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-200 sm:text-sm">
              {app.desc}
            </p>
          </div>
        );
      })}
    </div>
  );
}

export function LensPrismLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
