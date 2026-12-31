import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BatteryCharging,
  ChevronDown,
  ChevronRight,
  HeartPulse,
  Plus,
  Printer,
  Smartphone,
  Trash2,
  Zap,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { toBengaliNumber } from '../data/subjects';

const K_COULOMB = 8.98755e9; // N·m²/C²
const EPS_0 = 8.854e-12; // F/m

const DIELECTRICS = [
  { id: 'air', name: 'বায়ু', k: 1, fillLight: 'rgba(148, 163, 184, 0.08)', fillDark: 'rgba(148, 163, 184, 0.08)', border: '#94a3b8' },
  { id: 'paper', name: 'কাগজ', k: 3.5, fillLight: 'rgba(253, 230, 138, 0.5)', fillDark: 'rgba(217, 119, 6, 0.28)', border: '#d97706' },
  { id: 'glass', name: 'গ্লাস', k: 6, fillLight: 'rgba(125, 211, 252, 0.35)', fillDark: 'rgba(14, 165, 233, 0.26)', border: '#0284c7' },
  { id: 'water', name: 'বিশুদ্ধ পানি', k: 80, fillLight: 'rgba(34, 211, 238, 0.38)', fillDark: 'rgba(6, 182, 212, 0.32)', border: '#0891b2' },
];

function formatNum(value, decimals = 2) {
  if (!Number.isFinite(value)) return '0';
  return Number(value.toFixed(decimals)).toString();
}

function formatCap(farads) {
  if (farads >= 1e-6) return `${toBengaliNumber(formatNum(farads * 1e6, 2))} µF`;
  if (farads >= 1e-9) return `${toBengaliNumber(formatNum(farads * 1e9, 2))} nF`;
  return `${toBengaliNumber(formatNum(farads * 1e12, 1))} pF`;
}

function formatCharge(coulombs) {
  if (coulombs >= 1e-6) return `${toBengaliNumber(formatNum(coulombs * 1e6, 2))} µC`;
  if (coulombs >= 1e-9) return `${toBengaliNumber(formatNum(coulombs * 1e9, 2))} nC`;
  return `${toBengaliNumber(formatNum(coulombs * 1e12, 1))} pC`;
}

function formatEnergy(joules) {
  if (joules >= 1e-3) return `${toBengaliNumber(formatNum(joules * 1e3, 2))} mJ`;
  if (joules >= 1e-6) return `${toBengaliNumber(formatNum(joules * 1e6, 2))} µJ`;
  return `${toBengaliNumber(formatNum(joules * 1e9, 1))} nJ`;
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

function drawArrow(ctx, x1, y1, x2, y2, color, width = 2.6) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 6) return;
  const ang = Math.atan2(dy, dx);
  const head = Math.min(10, Math.max(6, len * 0.35));

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(ang - Math.PI / 6), y2 - head * Math.sin(ang - Math.PI / 6));
  ctx.lineTo(x2 - head * Math.cos(ang + Math.PI / 6), y2 - head * Math.sin(ang + Math.PI / 6));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function CoulombCanvas({ q1, q2, distance, onDistanceChange }) {
  const isDark = useIsDarkMode();
  const canvasRef = useRef(null);
  const wrapperRef = useRef(null);
  const dragRef = useRef({ active: null, width: 600 });

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = () => {
      const rect = wrapper.getBoundingClientRect();
      const width = Math.max(280, Math.floor(rect.width));
      const height = width < 520 ? 300 : 350;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = '100%';
      canvas.style.height = `${height}px`;
      dragRef.current.width = width;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Background
      const bg = ctx.createLinearGradient(0, 0, 0, height);
      if (isDark) {
        bg.addColorStop(0, '#091224');
        bg.addColorStop(1, '#101d34');
      } else {
        bg.addColorStop(0, '#f8fafc');
        bg.addColorStop(1, '#eef4fb');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Subtle grid
      ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.09)' : 'rgba(15,23,42,0.06)';
      ctx.lineWidth = 1;
      for (let gx = 32; gx < width; gx += 32) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
        ctx.stroke();
      }
      for (let gy = 32; gy < height; gy += 32) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
        ctx.stroke();
      }

      const cx = width / 2;
      const cy = height / 2;
      const maxSpanPx = Math.min(width - 110, width * 0.72);
      const halfSpanPx = ((distance / 5.0) * maxSpanPx) / 2;
      const c1 = { x: cx - Math.max(36, halfSpanPx), y: cy, q: q1 };
      const c2 = { x: cx + Math.max(36, halfSpanPx), y: cy, q: q2 };
      const charges = [c1, c2];

      const fieldAt = (px, py) => {
        let ex = 0;
        let ey = 0;
        for (let i = 0; i < charges.length; i++) {
          const ch = charges[i];
          if (ch.q === 0) continue;
          const dx = px - ch.x;
          const dy = py - ch.y;
          const r2 = dx * dx + dy * dy + 1e-2;
          const r = Math.sqrt(r2);
          const mag = ch.q / r2;
          ex += mag * (dx / r);
          ey += mag * (dy / r);
        }
        return { ex, ey };
      };

      // Trace electric field streamlines (outward from + charges, inward to - if no + exists)
      const hasPos = charges.some((c) => c.q > 0);
      const traceFrom = (seedCharge, dir) => {
        const lineCount = Math.max(8, Math.min(16, Math.round(Math.abs(seedCharge.q) * 1.4 + 6)));
        const stepLen = 5.5;
        const maxSteps = 140;
        const rStart = 22;

        ctx.strokeStyle = isDark ? 'rgba(125, 211, 252, 0.42)' : 'rgba(2, 132, 199, 0.42)';
        ctx.fillStyle = isDark ? 'rgba(125, 211, 252, 0.75)' : 'rgba(2, 132, 199, 0.75)';
        ctx.lineWidth = 1.4;

        for (let i = 0; i < lineCount; i++) {
          const ang = (i / lineCount) * Math.PI * 2;
          let x = seedCharge.x + Math.cos(ang) * rStart;
          let y = seedCharge.y + Math.sin(ang) * rStart;

          ctx.beginPath();
          ctx.moveTo(x, y);

          let arrowDrawn = false;
          for (let s = 0; s < maxSteps; s++) {
            const f1 = fieldAt(x, y);
            const m1 = Math.hypot(f1.ex, f1.ey);
            if (m1 < 1e-7) break;
            const ux1 = (f1.ex / m1) * dir;
            const uy1 = (f1.ey / m1) * dir;

            // Midpoint RK2 step for smooth curves
            const mx = x + ux1 * stepLen * 0.5;
            const my = y + uy1 * stepLen * 0.5;
            const f2 = fieldAt(mx, my);
            const m2 = Math.hypot(f2.ex, f2.ey);
            if (m2 < 1e-7) break;
            const ux = (f2.ex / m2) * dir;
            const uy = (f2.ey / m2) * dir;

            x += ux * stepLen;
            y += uy * stepLen;
            ctx.lineTo(x, y);

            // Tiny arrowhead indicating true field direction (+ -> -)
            if (!arrowDrawn && s === 16) {
              arrowDrawn = true;
              const aAng = Math.atan2(uy * dir, ux * dir);
              ctx.save();
              ctx.stroke();
              ctx.beginPath();
              ctx.moveTo(x, y);
              ctx.lineTo(x - 6 * Math.cos(aAng - 0.5), y - 6 * Math.sin(aAng - 0.5));
              ctx.lineTo(x - 6 * Math.cos(aAng + 0.5), y - 6 * Math.sin(aAng + 0.5));
              ctx.closePath();
              ctx.fill();
              ctx.beginPath();
              ctx.moveTo(x, y);
              ctx.restore();
            }

            if (x < -15 || x > width + 15 || y < -15 || y > height + 15) break;
            // Stop when absorbed by opposite charge
            const hitOther = charges.some(
              (other) => other !== seedCharge && other.q !== 0 && Math.hypot(x - other.x, y - other.y) < 20
            );
            if (hitOther) break;
          }
          ctx.stroke();
        }
      };

      if (hasPos) {
        charges.filter((c) => c.q > 0).forEach((ch) => traceFrom(ch, 1));
      } else {
        charges.filter((c) => c.q < 0).forEach((ch) => traceFrom(ch, -1));
      }

      // Draw distance ruler line r between centers below charges
      const rulerY = cy + 48;
      ctx.save();
      ctx.strokeStyle = isDark ? '#94a3b8' : '#475569';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(c1.x, cy + 20);
      ctx.lineTo(c1.x, rulerY + 6);
      ctx.moveTo(c2.x, cy + 20);
      ctx.lineTo(c2.x, rulerY + 6);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(c1.x, rulerY);
      ctx.lineTo(c2.x, rulerY);
      ctx.stroke();
      ctx.fillStyle = isDark ? '#e2e8f0' : '#0f172a';
      ctx.font = '700 11px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`r = ${formatNum(distance, 1)} m`, cx, rulerY + 16);
      ctx.restore();

      // Attraction / Repulsion force arrows
      const product = q1 * q2;
      if (product !== 0) {
        const isAttract = product < 0;
        const fN = (K_COULOMB * Math.abs(q1 * 1e-6 * q2 * 1e-6)) / (distance * distance);
        const arrowLen = Math.min(54, Math.max(22, Math.log10(fN * 100 + 1) * 24));
        const fColor = isAttract ? '#10b981' : '#f59e0b';

        if (isAttract) {
          drawArrow(ctx, c1.x + 22, c1.y, c1.x + 22 + arrowLen, c1.y, fColor, 3);
          drawArrow(ctx, c2.x - 22, c2.y, c2.x - 22 - arrowLen, c2.y, fColor, 3);
        } else {
          drawArrow(ctx, c1.x - 22, c1.y, Math.max(12, c1.x - 22 - arrowLen), c1.y, fColor, 3);
          drawArrow(ctx, c2.x + 22, c2.y, Math.min(width - 12, c2.x + 22 + arrowLen), c2.y, fColor, 3);
        }

        // Bengali force label chip at top center
        const label = isAttract ? 'আকর্ষণ বল (বিপরীত চার্জ)' : 'বিকর্ষণ বল (সমধর্মী চার্জ)';
        ctx.save();
        ctx.font = '700 12px "Hind Siliguri", sans-serif';
        const tw = ctx.measureText(label).width + 20;
        ctx.fillStyle = isDark ? 'rgba(15, 23, 42, 0.88)' : 'rgba(255, 255, 255, 0.94)';
        ctx.strokeStyle = fColor;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(cx - tw / 2, 12, tw, 26, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = fColor;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, cx, 25.5);
        ctx.restore();
      }

      // Draw charge spheres
      const drawCharge = (ch, name) => {
        const radius = 19 + Math.min(6, Math.abs(ch.q) * 0.45);
        const color = ch.q > 0 ? '#ef4444' : ch.q < 0 ? '#2563eb' : '#64748b';
        const grad = ctx.createRadialGradient(
          ch.x - radius * 0.3,
          ch.y - radius * 0.3,
          3,
          ch.x,
          ch.y,
          radius
        );
        grad.addColorStop(0, ch.q > 0 ? '#fca5a5' : ch.q < 0 ? '#93c5fd' : '#cbd5e1');
        grad.addColorStop(1, color);

        ctx.save();
        ctx.shadowColor = color;
        ctx.shadowBlur = ch.q === 0 ? 0 : 12;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(ch.x, ch.y, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ch.x, ch.y, radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = '700 11px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const sign = ch.q > 0 ? '+' : '';
        ctx.fillText(`${sign}${ch.q}`, ch.x, ch.y + 0.5);

        ctx.fillStyle = isDark ? '#e2e8f0' : '#0f172a';
        ctx.font = '600 11px "Hind Siliguri", sans-serif';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`${name} (${sign}${ch.q} µC)`, ch.x, ch.y - radius - 8);
      };

      drawCharge(c1, 'q₁');
      drawCharge(c2, 'q₂');

      // Drag hint bottom
      ctx.fillStyle = isDark ? '#94a3b8' : '#64748b';
      ctx.font = '500 10px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('টিপস: চার্জ দুটি অনুভূমিকভাবে টেনে (Drag) দূরত্ব r পরিবর্তন করতে পারেন', cx, height - 10);
    };

    render();
    let resizeRaf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(render);
    });
    ro.observe(wrapper);
    return () => {
      cancelAnimationFrame(resizeRaf);
      ro.disconnect();
    };
  }, [q1, q2, distance, isDark]);

  // Pointer drag support for horizontal adjustment of distance r
  const handlePointerDown = (e) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const cx = rect.width / 2;
    if (Math.abs(x - cx) > 18) {
      dragRef.current.active = x < cx ? 'left' : 'right';
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current.active) return;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const cx = rect.width / 2;
    const maxSpanPx = Math.min(rect.width - 110, rect.width * 0.72);
    const halfDist = Math.abs(x - cx);
    const nextR = Math.max(0.5, Math.min(5.0, (halfDist * 2 * 5.0) / maxSpanPx));
    onDistanceChange(Number(nextR.toFixed(1)));
  };

  const handlePointerUp = () => {
    dragRef.current.active = null;
  };

  return (
    <div
      ref={wrapperRef}
      className="w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50 touch-none dark:border-slate-700 dark:bg-slate-900"
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="block w-full cursor-ew-resize"
        aria-label="কুলম্বের বল ও তড়িৎ বলরেখা সিমুলেশন"
      />
    </div>
  );
}

function CapacitorCanvas({ voltage, areaM2, distMm, dielectric }) {
  const isDark = useIsDarkMode();
  const canvasRef = useRef(null);
  const wrapperRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = () => {
      const rect = wrapper.getBoundingClientRect();
      const width = Math.max(280, Math.floor(rect.width));
      const height = width < 520 ? 290 : 340;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = '100%';
      canvas.style.height = `${height}px`;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      ctx.fillStyle = isDark ? '#0b1426' : '#f8fafc';
      ctx.fillRect(0, 0, width, height);

      const cx = width / 2 + 22;
      const cy = height / 2;
      const plateH = Math.min(200, 100 + areaM2 * 950);
      const gapPx = Math.min(width * 0.44, 44 + distMm * 14);
      const plateW = 14;
      const leftPlateX = cx - gapPx / 2 - plateW;
      const rightPlateX = cx + gapPx / 2;
      const plateTop = cy - plateH / 2;
      const plateBot = cy + plateH / 2;

      // DC Battery loop on the left
      const batX = Math.max(26, leftPlateX - (width < 460 ? 52 : 95));
      ctx.strokeStyle = isDark ? '#94a3b8' : '#334155';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      // Top wire to positive plate
      ctx.moveTo(batX, cy - 16);
      ctx.lineTo(batX, plateTop + 18);
      ctx.lineTo(leftPlateX, plateTop + 18);
      // Bottom wire to negative plate
      ctx.moveTo(batX, cy + 16);
      ctx.lineTo(batX, plateBot - 18);
      ctx.lineTo(rightPlateX + plateW, plateBot - 18);
      ctx.stroke();

      // Battery symbol
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(batX - 18, cy - 16);
      ctx.lineTo(batX + 18, cy - 16);
      ctx.stroke();
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(batX - 10, cy + 16);
      ctx.lineTo(batX + 10, cy + 16);
      ctx.stroke();

      ctx.fillStyle = isDark ? '#e2e8f0' : '#0f172a';
      ctx.font = '700 11px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${voltage}V`, batX, cy + 4);
      ctx.fillStyle = '#ef4444';
      ctx.fillText('+', batX - 24, cy - 12);
      ctx.fillStyle = '#3b82f6';
      ctx.fillText('−', batX - 24, cy + 20);

      // Dielectric slab between plates
      ctx.fillStyle = isDark ? dielectric.fillDark : dielectric.fillLight;
      ctx.strokeStyle = dielectric.border;
      ctx.lineWidth = 1.2;
      ctx.setLineDash(dielectric.id === 'air' ? [4, 4] : []);
      ctx.fillRect(leftPlateX + plateW, plateTop + 6, gapPx, plateH - 12);
      ctx.strokeRect(leftPlateX + plateW, plateTop + 6, gapPx, plateH - 12);
      ctx.setLineDash([]);

      // Uniform Electric Field arrows between plates
      const fieldRows = 5;
      for (let i = 0; i < fieldRows; i++) {
        const fy = plateTop + 26 + ((plateH - 52) * i) / (fieldRows - 1);
        drawArrow(
          ctx,
          leftPlateX + plateW + 8,
          fy,
          rightPlateX - 8,
          fy,
          isDark ? 'rgba(251, 191, 36, 0.72)' : 'rgba(217, 119, 6, 0.7)',
          1.8
        );
      }

      // Plates
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.roundRect(leftPlateX, plateTop, plateW, plateH, 3);
      ctx.fill();

      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.roundRect(rightPlateX, plateTop, plateW, plateH, 3);
      ctx.fill();

      // Surface charge density symbols (+ / -) proportional to C*V
      const cap = (EPS_0 * dielectric.k * areaM2) / (distMm / 1000);
      const qVal = cap * voltage;
      const chargeMarks = Math.max(3, Math.min(9, Math.round(Math.log10(qVal * 1e12 + 1) * 2.2)));

      ctx.font = '700 13px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < chargeMarks; i++) {
        const cyMark = plateTop + 16 + ((plateH - 32) * i) / Math.max(1, chargeMarks - 1);
        ctx.fillStyle = '#ffffff';
        ctx.fillText('+', leftPlateX + plateW / 2, cyMark);
        ctx.fillText('−', rightPlateX + plateW / 2, cyMark);
      }

      // Dielectric label badge
      ctx.save();
      const dLabel = `${dielectric.name} (k = ${toBengaliNumber(dielectric.k)})`;
      ctx.font = '700 11px "Hind Siliguri", sans-serif';
      const tw = ctx.measureText(dLabel).width + 18;
      ctx.fillStyle = isDark ? 'rgba(15, 23, 42, 0.88)' : 'rgba(255, 255, 255, 0.92)';
      ctx.strokeStyle = dielectric.border;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(cx - tw / 2, 12, tw, 24, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
      ctx.fillText(dLabel, cx, 24.5);
      ctx.restore();

      // Gap d marker below plates
      const dimY = plateBot + 16;
      ctx.strokeStyle = isDark ? '#94a3b8' : '#475569';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(leftPlateX + plateW, dimY);
      ctx.lineTo(rightPlateX, dimY);
      ctx.stroke();
      ctx.fillStyle = isDark ? '#e2e8f0' : '#0f172a';
      ctx.font = '600 10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`d = ${formatNum(distMm, 1)} mm`, cx, dimY + 13);
    };

    render();
    let resizeRaf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(render);
    });
    ro.observe(wrapper);
    return () => {
      cancelAnimationFrame(resizeRaf);
      ro.disconnect();
    };
  }, [voltage, areaM2, distMm, dielectric, isDark]);

  return (
    <div
      ref={wrapperRef}
      className="w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
    >
      <canvas ref={canvasRef} className="block w-full" aria-label="সমান্তরাল পাত ধারক ও ডাই-ইলেকট্রিক সিমুলেশন" />
    </div>
  );
}

function SimulationTab() {
  const [mode, setMode] = useState('coulomb'); // coulomb | capacitor

  // Coulomb state
  const [q1, setQ1] = useState(5);
  const [q2, setQ2] = useState(-5);
  const [distance, setDistance] = useState(2.0);

  const forceN = (K_COULOMB * Math.abs(q1 * 1e-6 * q2 * 1e-6)) / (distance * distance);
  const fieldAtQ1 = (K_COULOMB * Math.abs(q2 * 1e-6)) / (distance * distance);

  // Capacitor state
  const [voltage, setVoltage] = useState(12);
  const [areaM2, setAreaM2] = useState(0.05);
  const [distMm, setDistMm] = useState(4.0);
  const [dielectricId, setDielectricId] = useState('paper');

  const dielectric = useMemo(
    () => DIELECTRICS.find((d) => d.id === dielectricId) || DIELECTRICS[0],
    [dielectricId]
  );

  const capacitance = (EPS_0 * dielectric.k * areaM2) / (distMm / 1000);
  const storedCharge = capacitance * voltage;
  const storedEnergy = 0.5 * capacitance * voltage * voltage;
  const plateField = voltage / (distMm / 1000);

  return (
    <div className="space-y-4">
      {/* 2-Mode Toggle */}
      <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-900/70">
        <button
          type="button"
          onClick={() => setMode('coulomb')}
          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors cursor-pointer ${
            mode === 'coulomb'
              ? 'bg-white text-blue-700 shadow-xs dark:bg-slate-800 dark:text-sky-400'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          <Zap className="h-4 w-4" />
          কুলম্বের বল ও তড়িৎ ক্ষেত্র
        </button>
        <button
          type="button"
          onClick={() => setMode('capacitor')}
          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors cursor-pointer ${
            mode === 'capacitor'
              ? 'bg-white text-emerald-700 shadow-xs dark:bg-slate-800 dark:text-emerald-400'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          <BatteryCharging className="h-4 w-4" />
          সমান্তরাল পাত ধারক
        </button>
      </div>

      <GuidedBanner
        text={
          mode === 'coulomb'
            ? 'আধানদ্বয়ের মান (q₁, q₂) ও দূরত্ব (r) পরিবর্তন করুন অথবা ক্যানভাসে আধান টেনে নিয়ে কুলম্বীয় বল ও তড়িৎ ক্ষেত্ররেখা দেখুন।'
            : 'পাতের ক্ষেত্রফল (A), দূরত্ব (d), বিভব (V) ও ডাইইলেকট্রিক মাধ্যম পাল্টে ধারকত্ব (C) ও সঞ্চিত শক্তি (U) পর্যবেক্ষণ করুন।'
        }
      />

      {mode === 'coulomb' ? (
        <>
          <CoulombCanvas q1={q1} q2={q2} distance={distance} onDistanceChange={setDistance} />

          {/* Live Readouts */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/80">
              <div className="text-xs text-slate-500 dark:text-slate-400">কুলম্বীয় বল (F)</div>
              <div className="mt-1 font-mono text-base sm:text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                {toBengaliNumber(formatNum(forceN, 3))} <span className="text-xs font-normal">N</span>
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/80">
              <div className="text-xs text-slate-500 dark:text-slate-400">প্রাবল্য (E = F/q₁)</div>
              <div className="mt-1 font-mono text-base sm:text-lg font-bold tabular-nums text-blue-700 dark:text-sky-400">
                {toBengaliNumber(formatNum(fieldAtQ1, 0))} <span className="text-xs font-normal">N/C</span>
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/80">
              <div className="text-xs text-slate-500 dark:text-slate-400">বলের প্রকৃতি</div>
              <div className="mt-1 text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                {q1 * q2 === 0 ? 'শূন্য বল' : q1 * q2 < 0 ? 'আকর্ষণ' : 'বিকর্ষণ'}
              </div>
            </div>
          </div>

          {/* Sliders */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800/70">
              <div className="mb-2 flex justify-between text-sm">
                <label htmlFor="q1-slider" className="font-medium text-slate-700 dark:text-slate-200">
                  চার্জ q₁
                </label>
                <span className="font-mono font-bold text-rose-700 dark:text-rose-400">
                  {q1 > 0 ? `+${toBengaliNumber(q1)}` : toBengaliNumber(q1)} µC
                </span>
              </div>
              <input
                id="q1-slider"
                type="range"
                min="-10"
                max="10"
                step="1"
                value={q1}
                onChange={(e) => setQ1(Number(e.target.value))}
                className="h-2 w-full cursor-pointer accent-rose-600"
              />
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800/70">
              <div className="mb-2 flex justify-between text-sm">
                <label htmlFor="q2-slider" className="font-medium text-slate-700 dark:text-slate-200">
                  চার্জ q₂
                </label>
                <span className="font-mono font-bold text-blue-700 dark:text-sky-400">
                  {q2 > 0 ? `+${toBengaliNumber(q2)}` : toBengaliNumber(q2)} µC
                </span>
              </div>
              <input
                id="q2-slider"
                type="range"
                min="-10"
                max="10"
                step="1"
                value={q2}
                onChange={(e) => setQ2(Number(e.target.value))}
                className="h-2 w-full cursor-pointer accent-blue-600"
              />
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800/70">
              <div className="mb-2 flex justify-between text-sm">
                <label htmlFor="r-slider" className="font-medium text-slate-700 dark:text-slate-200">
                  দূরত্ব r
                </label>
                <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                  {toBengaliNumber(formatNum(distance, 1))} m
                </span>
              </div>
              <input
                id="r-slider"
                type="range"
                min="0.5"
                max="5.0"
                step="0.1"
                value={distance}
                onChange={(e) => setDistance(Number(e.target.value))}
                className="h-2 w-full cursor-pointer accent-emerald-600"
              />
            </div>
          </div>
        </>
      ) : (
        <>
          <CapacitorCanvas
            voltage={voltage}
            areaM2={areaM2}
            distMm={distMm}
            dielectric={dielectric}
          />

          {/* Readouts */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/80">
              <div className="text-xs text-slate-500 dark:text-slate-400">ধারকত্ব (C = ε₀kA/d)</div>
              <div className="mt-1 font-mono text-base font-bold tabular-nums text-blue-700 dark:text-sky-400">
                {formatCap(capacitance)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/80">
              <div className="text-xs text-slate-500 dark:text-slate-400">সঞ্চিত চার্জ (Q = CV)</div>
              <div className="mt-1 font-mono text-base font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                {formatCharge(storedCharge)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/80">
              <div className="text-xs text-slate-500 dark:text-slate-400">সঞ্চিত শক্তি (U = ½CV²)</div>
              <div className="mt-1 font-mono text-base font-bold tabular-nums text-amber-700 dark:text-amber-400">
                {formatEnergy(storedEnergy)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/80">
              <div className="text-xs text-slate-500 dark:text-slate-400">তড়িৎ ক্ষেত্র (E = V/d)</div>
              <div className="mt-1 font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white">
                {toBengaliNumber(formatNum(plateField, 0))} <span className="text-xs font-normal">V/m</span>
              </div>
            </div>
          </div>

          {/* Dielectric Selector */}
          <div className="flex flex-wrap gap-2" role="group" aria-label="ডাই-ইলেকট্রিক মাধ্যম নির্বাচন">
            {DIELECTRICS.map((d) => {
              const active = d.id === dielectricId;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDielectricId(d.id)}
                  className={`min-h-[40px] rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'border-blue-600 bg-blue-600 text-white dark:border-sky-500 dark:bg-sky-500 dark:text-slate-950'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  {d.name} <span className="font-mono text-xs opacity-90">(k={d.k})</span>
                </button>
              );
            })}
          </div>

          {/* Sliders */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800/70">
              <div className="mb-2 flex justify-between text-sm">
                <label htmlFor="cap-v" className="font-medium text-slate-700 dark:text-slate-200">
                  বিভব পার্থক্য (V)
                </label>
                <span className="font-mono font-bold text-rose-700 dark:text-rose-400">
                  {toBengaliNumber(voltage)} V
                </span>
              </div>
              <input
                id="cap-v"
                type="range"
                min="2"
                max="24"
                step="1"
                value={voltage}
                onChange={(e) => setVoltage(Number(e.target.value))}
                className="h-2 w-full cursor-pointer accent-rose-600"
              />
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800/70">
              <div className="mb-2 flex justify-between text-sm">
                <label htmlFor="cap-a" className="font-medium text-slate-700 dark:text-slate-200">
                  পাতের ক্ষেত্রফল (A)
                </label>
                <span className="font-mono font-bold text-blue-700 dark:text-sky-400">
                  {toBengaliNumber(formatNum(areaM2 * 10000, 0))} cm²
                </span>
              </div>
              <input
                id="cap-a"
                type="range"
                min="0.01"
                max="0.10"
                step="0.01"
                value={areaM2}
                onChange={(e) => setAreaM2(Number(e.target.value))}
                className="h-2 w-full cursor-pointer accent-blue-600"
              />
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800/70">
              <div className="mb-2 flex justify-between text-sm">
                <label htmlFor="cap-d" className="font-medium text-slate-700 dark:text-slate-200">
                  পাতের দূরত্ব (d)
                </label>
                <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                  {toBengaliNumber(formatNum(distMm, 1))} mm
                </span>
              </div>
              <input
                id="cap-d"
                type="range"
                min="1"
                max="10"
                step="0.5"
                value={distMm}
                onChange={(e) => setDistMm(Number(e.target.value))}
                className="h-2 w-full cursor-pointer accent-emerald-600"
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}

const ELECTRO_DERIVATION = [
  {
    title: 'ধাপ ১: কুলম্বের স্থির তড়িৎ সূত্র',
    formula: 'F ∝ q<sub>1</sub>q<sub>2</sub> / r<sup>2</sup>   ⇒   F = (1 / 4πε<sub>0</sub>) · (q<sub>1</sub>q<sub>2</sub> / r<sup>2</sup>)',
    explanation:
      'দুটি বিন্দু চার্জের মধ্যবর্তী আকর্ষণ বা বিকর্ষণ বল চার্জদ্বয়ের গুণফলের সমানুপাতিক এবং মধ্যবর্তী দূরত্বের বর্গের ব্যস্তানুপাতিক। শূন্য মাধ্যমে 1/(4πε₀) ≈ 9 × 10⁹ N·m²/C²।',
  },
  {
    title: 'ধাপ ২: তড়িৎ ক্ষেত্র প্রাবল্য (E)',
    formula: 'E = F / q<sub>0</sub> = (1 / 4πε<sub>0</sub>) · (q / r<sup>2</sup>)',
    explanation:
      'তড়িৎ ক্ষেত্রের কোনো বিন্দুতে একটি একক ধনাত্মক পরীক্ষামূলক চার্জ (q₀) স্থাপন করলে সেটি যে বল অনুভব করে তাকেই ঐ বিন্দুর তড়িৎ প্রাবল্য বলে। এর একক N/C বা V/m।',
  },
  {
    title: 'ধাপ ৩: সমান্তরাল পাত ধারকের ধারকত্ব',
    formula: 'E = σ / ε<sub>0</sub>k = Q / (ε<sub>0</sub>kA)   ⇒   C = Q / V = ε<sub>0</sub>kA / d',
    explanation:
      'সমান্তরাল পাতদ্বয়ের মধ্যবর্তী বিভব পার্থক্য V = E·d। এতে E-এর মান বসালে ধারকত্ব পাওয়া যায় C = ε₀kA/d, যা পাতের ক্ষেত্রফল ও ডাই-ইলেকট্রিক ধ্রুবকের সমানুপাতিক এবং দূরত্বের ব্যস্তানুপাতিক।',
  },
  {
    title: 'ধাপ ৪: ধারকে চার্জ জমা করতে কৃতকাজ',
    formula: 'dW = v · dq = (q / C) dq',
    explanation:
      'কোনো ধারকে তাৎক্ষণিক চার্জ q থাকলে বিভব পার্থক্য হয় v = q/C। এই অবস্থায় অতি ক্ষুদ্র চার্জ dq স্থানান্তর করতে কৃতকাজ dW = (q/C)dq।',
  },
  {
    title: 'ধাপ ৫: ধারকে সঞ্চিত মোট স্থির তড়িৎ শক্তি',
    formula: 'U = ∫<sub>0</sub><sup>Q</sup> (q / C) dq = Q<sup>2</sup> / 2C = ½CV<sup>2</sup> = ½QV',
    explanation:
      '০ থেকে Q পর্যন্ত সমাকলন করে পাওয়া যায় U = Q²/2C। যেহেতু Q = CV, তাই সঞ্চিত শক্তির ব্যবহারিক রূপ U = ½CV²।',
  },
];

function DerivationTab() {
  const [visible, setVisible] = useState(1);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            কুলম্বের বল, তড়িৎ ক্ষেত্র ও ধারকের শক্তি প্রতিপাদন
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            ধাপ {toBengaliNumber(visible)} / {toBengaliNumber(ELECTRO_DERIVATION.length)}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setVisible(ELECTRO_DERIVATION.length)}
            disabled={visible >= ELECTRO_DERIVATION.length}
            className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            সবগুলো দেখুন
          </button>
          <button
            type="button"
            onClick={() => setVisible(1)}
            className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            রিসেট
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {ELECTRO_DERIVATION.slice(0, visible).map((step, i) => (
          <div
            key={step.title}
            className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70"
          >
            <div className="mb-2 flex items-center gap-2">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-blue-100 font-mono text-xs font-bold text-blue-700 dark:bg-sky-900/60 dark:text-sky-300">
                {toBengaliNumber(i + 1)}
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

      {visible < ELECTRO_DERIVATION.length && (
        <button
          type="button"
          onClick={() => setVisible((s) => Math.min(ELECTRO_DERIVATION.length, s + 1))}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer dark:bg-sky-500 dark:text-slate-950"
        >
          পরবর্তী ধাপ
          <ChevronRight className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

const ELECTRO_WHY = [
  {
    q: 'দুটি তড়িৎ বলরেখা কখনো পরস্পরকে ছেদ করে না কেন?',
    a: 'কোনো বিন্দুতে তড়িৎ বলরেখার স্পর্শক ঐ বিন্দুতে তড়িৎ প্রাবল্যের দিক নির্দেশ করে। যদি দুটি বলরেখা পরস্পরকে ছেদ করত, তবে ছেদবিন্দুতে দুটি ভিন্ন স্পর্শক ও দুটি ভিন্ন দিক পাওয়া যেত—যা একটি একক বিন্দুতে ভৌতভাবে অসম্ভব।',
    formula: 'প্রতিটি বিন্দুতে E⃗-এর দিক অনন্য',
  },
  {
    q: 'ধারকের পাতের মাঝে ডাই-ইলেকট্রিক দিলে ধারকত্ব বেড়ে যায় কেন?',
    a: 'বৈদ্যুতিক ক্ষেত্রে ডাই-ইলেকট্রিক অণুগুলো সমমেরুতা (Polarization) লাভ করে এবং পাতের মূল ক্ষেত্রের বিপরীতে একটি অভ্যন্তরীণ ক্ষেত্র সৃষ্টি করে। ফলে নীট তড়িৎ ক্ষেত্র E ও বিভব পার্থক্য V কমে যায় (V′ = V/k)। একই চার্জ Q-তে বিভব কমে যাওয়ায় ধারকত্ব C = Q/V′ k গুণ বৃদ্ধি পায়।',
    formula: 'C<sub>d</sub> = k · C<sub>0</sub> = ε<sub>0</sub>kA / d',
  },
  {
    q: 'উঁচু ভবনে বজ্রনিরোধক দণ্ড (Lightning Arrester) লাগানো হয় কেন?',
    a: 'বজ্রপাতের সময় মেঘের বিশাল চার্জ সরাসরি ভবনে পড়লে অগ্নিকাণ্ড ও কাঠামোগত ক্ষতি হতে পারে। সূঁচালো ধাতব দণ্ডের অগ্রভাগে আধানের তলমাত্রিক ঘনত্ব খুব বেশি থাকায় এটি আবেশের মাধ্যমে নিরাপদে বজ্রের বিপুল চার্জ সংগ্রহ করে মোটা তামার তার দিয়ে মাটিতে (আর্থিং) পাঠিয়ে দেয়।',
    formula: 'সূঁচালো প্রান্তে চার্জ ঘনত্ব σ সর্বোচ্চ',
  },
];

function WhyHowTab() {
  const [openIdx, setOpenIdx] = useState(0);

  return (
    <div className="space-y-3">
      {ELECTRO_WHY.map((item, idx) => {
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
              className="flex min-h-[54px] w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50 cursor-pointer dark:hover:bg-slate-800"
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
  const [fixedQ1, setFixedQ1] = useState(5);
  const [fixedQ2, setFixedQ2] = useState(5);
  const [varR, setVarR] = useState(1.0);
  const [rows, setRows] = useState([]);

  const curF = (K_COULOMB * Math.abs(fixedQ1 * 1e-6 * fixedQ2 * 1e-6)) / (varR * varR);
  const curInvR2 = 1 / (varR * varR);

  const recordReading = () => {
    setRows((prev) =>
      [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          r: varR,
          invR2: curInvR2,
          F: curF,
        },
      ].sort((a, b) => a.r - b.r)
    );
  };

  // Inverse square SVG graph: x = r (0.5..5.0 m), y = F (N)
  const svgW = 390;
  const svgH = 240;
  const padL = 50;
  const padR = 20;
  const padT = 18;
  const padB = 42;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const fAtMinR = (K_COULOMB * Math.abs(fixedQ1 * 1e-6 * fixedQ2 * 1e-6)) / (0.5 * 0.5);
  const maxF = Math.max(0.1, fAtMinR * 1.08);

  const mapX = (r) => padL + ((r - 0.4) / (5.2 - 0.4)) * plotW;
  const mapY = (f) => padT + plotH - (Math.min(f, maxF) / maxF) * plotH;

  const curvePts = [];
  for (let i = 0; i <= 60; i++) {
    const rVal = 0.5 + (i / 60) * 4.5;
    const fVal = (K_COULOMB * Math.abs(fixedQ1 * 1e-6 * fixedQ2 * 1e-6)) / (rVal * rVal);
    curvePts.push(`${mapX(rVal)},${mapY(fVal)}`);
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <PracticalStepHeader
          step={1}
          title="পরীক্ষার মান ঠিক করুন"
          hint="দুটি আধান (q₁, q₂) স্থির রেখে মধ্যবর্তী দূরত্ব (r) পরিবর্তন করুন।"
        />
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          ভার্চুয়াল ব্যবহারিক: ব্যস্তানুপাতিক বর্গ সূত্র যাচাই (F ∝ 1/r²)
        </h3>

        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <div>
            <div className="mb-1 flex justify-between text-xs">
              <label htmlFor="p-q1" className="text-slate-600 dark:text-slate-300">স্থির q₁</label>
              <span className="font-mono font-bold text-rose-600">{fixedQ1} µC</span>
            </div>
            <input
              id="p-q1"
              type="range"
              min="1"
              max="10"
              value={fixedQ1}
              onChange={(e) => {
                setFixedQ1(Number(e.target.value));
                setRows([]);
              }}
              className="h-2 w-full accent-rose-600 cursor-pointer"
            />
          </div>
          <div>
            <div className="mb-1 flex justify-between text-xs">
              <label htmlFor="p-q2" className="text-slate-600 dark:text-slate-300">স্থির q₂</label>
              <span className="font-mono font-bold text-blue-600">{fixedQ2} µC</span>
            </div>
            <input
              id="p-q2"
              type="range"
              min="1"
              max="10"
              value={fixedQ2}
              onChange={(e) => {
                setFixedQ2(Number(e.target.value));
                setRows([]);
              }}
              className="h-2 w-full accent-blue-600 cursor-pointer"
            />
          </div>
          <div>
            <div className="mb-1 flex justify-between text-xs">
              <label htmlFor="p-r" className="text-slate-600 dark:text-slate-300">দূরত্ব r</label>
              <span className="font-mono font-bold text-emerald-600">{formatNum(varR, 1)} m</span>
            </div>
            <input
              id="p-r"
              type="range"
              min="0.5"
              max="5.0"
              step="0.25"
              value={varR}
              onChange={(e) => setVarR(Number(e.target.value))}
              className="h-2 w-full accent-emerald-600 cursor-pointer"
            />
          </div>
        </div>

        <div className="mt-4 border-t border-slate-200/80 pt-3.5 dark:border-slate-700">
          <PracticalStepHeader
            step={2}
            title="রিডিং সংগ্রহ করুন"
            hint="প্রতিটি দূরত্বের জন্য তড়িৎ বল (F) ও 1/r² সারণিতে যোগ করুন।"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-900/60">
            <div className="flex flex-wrap gap-3 font-mono tabular-nums text-slate-700 dark:text-slate-200">
              <span>F = {formatNum(curF, 3)} N</span>
              <span>1/r² = {formatNum(curInvR2, 2)} m⁻²</span>
            </div>
            <button
              type="button"
              onClick={recordReading}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer dark:bg-sky-500 dark:text-slate-950"
            >
              <Plus className="h-3.5 w-3.5" />
              রিডিং নিন
            </button>
          </div>
        </div>
      </div>

      {/* Observation Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <PracticalStepHeader
          step={3}
          title="পর্যবেক্ষণ সারণি ও গ্রাফ"
          hint="r বনাম F ব্যস্তানুপাতিক বর্গ বক্ররেখা যাচাই করুন।"
        />
        <div className="mb-3 flex items-center justify-between">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">পর্যবেক্ষণ ছক</h4>
          {rows.length > 0 && (
            <button
              type="button"
              onClick={() => setRows([])}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 cursor-pointer dark:border-rose-800/60 dark:bg-rose-950/35 dark:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
              পরিষ্কার করুন
            </button>
          )}
        </div>

        {rows.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-400">
            দূরত্ব r পরিবর্তন করে (যেমন 0.5, 1.0, 1.5, 2.0, 3.0 m) <strong>“রিডিং নিন”</strong> ক্লিক করুন।
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[400px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  <th className="py-2 pr-2 font-semibold">ক্রম</th>
                  <th className="py-2 px-2 font-semibold">দূরত্ব r (m)</th>
                  <th className="py-2 px-2 font-semibold">1/r² (m⁻²)</th>
                  <th className="py-2 px-2 font-semibold">বল F (N)</th>
                  <th className="py-2 pl-2 text-right font-semibold">মুছুন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums dark:divide-slate-700/60">
                {rows.map((row, idx) => (
                  <tr key={row.id} className="text-slate-800 dark:text-slate-200">
                    <td className="py-2 pr-2">{toBengaliNumber(idx + 1)}</td>
                    <td className="py-2 px-2">{formatNum(row.r, 2)}</td>
                    <td className="py-2 px-2 text-blue-700 dark:text-sky-400">{formatNum(row.invR2, 2)}</td>
                    <td className="py-2 px-2 font-bold text-emerald-700 dark:text-emerald-400">
                      {formatNum(row.F, 3)}
                    </td>
                    <td className="py-2 pl-2 text-right">
                      <button
                        type="button"
                        onClick={() => setRows((prev) => prev.filter((item) => item.id !== row.id))}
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
      </div>

      {/* Live r vs F Inverse-Square SVG Curve */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <h4 className="mb-2 text-sm font-bold text-slate-900 dark:text-white">
          r বনাম F লেখচিত্র (ব্যস্তানুপাতিক বর্গ বক্ররেখা)
        </h4>
        <div className="overflow-x-auto">
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="mx-auto block w-full min-w-[320px] max-w-[480px]">
          {[1, 2, 3, 4, 5].map((rv) => (
            <g key={rv}>
              <line
                x1={mapX(rv)}
                y1={padT}
                x2={mapX(rv)}
                y2={padT + plotH}
                stroke={isDark ? '#334155' : '#e2e8f0'}
              />
              <text
                x={mapX(rv)}
                y={padT + plotH + 15}
                textAnchor="middle"
                fontSize="9"
                fill={isDark ? '#94a3b8' : '#64748b'}
              >
                {rv}
              </text>
            </g>
          ))}
          {[0.25, 0.5, 0.75, 1].map((fr) => (
            <g key={fr}>
              <line
                x1={padL}
                y1={padT + (1 - fr) * plotH}
                x2={padL + plotW}
                y2={padT + (1 - fr) * plotH}
                stroke={isDark ? '#334155' : '#e2e8f0'}
              />
              <text
                x={padL - 7}
                y={padT + (1 - fr) * plotH + 3}
                textAnchor="end"
                fontSize="9"
                fill={isDark ? '#94a3b8' : '#64748b'}
              >
                {formatNum(fr * maxF, 2)}
              </text>
            </g>
          ))}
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
          <polyline
            fill="none"
            stroke="#f59e0b"
            strokeWidth="2.2"
            strokeDasharray="5 4"
            points={curvePts.join(' ')}
          />
          {rows.map((row) => (
            <circle
              key={row.id}
              cx={mapX(row.r)}
              cy={mapY(row.F)}
              r="4.5"
              fill={isDark ? '#38bdf8' : '#2563eb'}
              stroke={isDark ? '#0f172a' : '#fff'}
              strokeWidth="1.5"
            />
          ))}
          <text
            x={padL + plotW / 2}
            y={svgH - 8}
            textAnchor="middle"
            fontSize="11"
            fontWeight="600"
            fill={isDark ? '#e2e8f0' : '#1e293b'}
          >
            দূরত্ব r (m)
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
            বল F (N)
          </text>
        </svg>
        </div>
      </div>
    </div>
  );
}

function ApplicationTab() {
  const [defibV, setDefibV] = useState(2000);
  const defibCap = 60e-6; // 60 µF typical defibrillator
  const defibEnergyJ = 0.5 * defibCap * defibV * defibV;

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <div className="mb-3 flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100 text-blue-700 dark:bg-sky-900/40 dark:text-sky-300">
            <Smartphone className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              টাচস্ক্রিন ও ক্যামেরা ফ্ল্যাশ
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">ক্যাপাসিটিভ প্রযুক্তি</p>
          </div>
        </div>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          আঙুল দিয়ে মোবাইলের স্ক্রিন স্পর্শ করলে ঐ বিন্দুর স্থানীয় ধারকত্ব (C) পরিবর্তিত হয়, যা সেন্সর দ্রুত শনাক্ত করে। আর ক্যামেরার ফ্ল্যাশলাইট একটি ধারকে সঞ্চিত শক্তি মুহূর্তেই নিঃসরণ করে উজ্জ্বল আলো তৈরি করে।
        </p>
        <div className="mt-auto pt-4">
          <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs font-semibold text-blue-700 dark:bg-slate-900/60 dark:text-sky-300">
            তাৎক্ষণিক ডিসচার্জ সময় ≈ কয়েক মিলিসেকেন্ড
          </div>
        </div>
      </div>

      <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <div className="mb-3 flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
            <Printer className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              ফটোকপি মেশিন (Xerography)
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">স্থির তড়িৎ আকর্ষণ</p>
          </div>
        </div>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          সেলেনিয়াম প্রলিপ্ত ধনাত্মক চার্জযুক্ত ড্রামের ওপর মূল পৃষ্ঠার ছায়া ফেললে অক্ষরের অংশে চার্জ থেকে যায়। বিপরীত চার্জের কালো টোনার কণাগুলো কুলম্বীয় আকর্ষণে কেবল ঐ অক্ষরগুলোতে আটকে গিয়ে কাগজে ছাপা হয়।
        </p>
        <div className="mt-auto pt-4">
          <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs font-semibold text-amber-700 dark:bg-slate-900/60 dark:text-amber-300">
            মূলনীতি: বিপরীত চার্জের আকর্ষণ বল
          </div>
        </div>
      </div>

      <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <div className="mb-3 flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300">
            <HeartPulse className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              হাসপাতালের ডিফিব্রিলেটর
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">জীবনরক্ষাকারী ধারক</p>
          </div>
        </div>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          হৃৎস্পন্দন অনিয়মিত বা বন্ধ হয়ে গেলে উচ্চ-ভোল্টেজ ধারকে সঞ্চিত বৈদ্যুতিক শক্তি (U = ½CV²) রোগীর বুকে প্রেরণ করে হৃৎপিণ্ডকে পুনরায় স্বাভাবিক ছন্দে ফিরিয়ে আনা হয়।
        </p>
        <div className="mt-auto pt-4">
          <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-900/60">
            <div className="mb-1 flex justify-between text-xs">
              <span className="text-slate-700 dark:text-slate-200">ভোল্টেজ (C = 60 µF)</span>
              <span className="font-mono font-bold text-rose-700 dark:text-rose-400">
                {toBengaliNumber(defibV)} V
              </span>
            </div>
            <input
              type="range"
              min="1000"
              max="3000"
              step="100"
              value={defibV}
              onChange={(e) => setDefibV(Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer accent-rose-600"
            />
            <div className="mt-1.5 font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-200">
              শক্তি U = ½CV² ≈ {toBengaliNumber(formatNum(defibEnergyJ, 1))} J
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ElectrostaticsLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
