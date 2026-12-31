import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  CloudLightning,
  Plus,
  Radio,
  Trash2,
  Waves,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { StickyCanvasShell } from '../components/StickyCanvasShell';
import { toBengaliNumber } from '../data/subjects';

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

/** Smooth scalar field φ(x, y) on normalized [-1, 1] × [-1, 1] */
function evalScalarPhi(nx, ny) {
  // Warm peak near (0.35, 0.25) and cool valley near (-0.45, -0.3)
  const peak = 100 * Math.exp(-((nx - 0.35) ** 2 + (ny - 0.25) ** 2) * 3.4);
  const valley = -45 * Math.exp(-((nx + 0.45) ** 2 + (ny + 0.3) ** 2) * 3.2);
  return 25 + peak + valley;
}

function evalGradient(nx, ny) {
  const e = 0.004;
  const dpdx = (evalScalarPhi(nx + e, ny) - evalScalarPhi(nx - e, ny)) / (2 * e);
  const dpdy = (evalScalarPhi(nx, ny + e) - evalScalarPhi(nx, ny - e)) / (2 * e);
  return { gx: dpdx, gy: dpdy, mag: Math.hypot(dpdx, dpdy) };
}

function drawArrow(ctx, x1, y1, x2, y2, color, width = 2.4) {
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
  ctx.restore();
}

function heatColor(t) {
  const c = Math.max(0, Math.min(1, t));
  // Cool indigo/blue -> teal -> warm amber -> hot crimson
  const r = Math.round(c < 0.5 ? 24 + c * 2 * 18 : 42 + (c - 0.5) * 2 * 204);
  const g = Math.round(c < 0.5 ? 60 + c * 2 * 145 : 205 - (c - 0.5) * 2 * 135);
  const b = Math.round(c < 0.5 ? 185 - c * 2 * 25 : 160 - (c - 0.5) * 2 * 125);
  return [r, g, b];
}

function GradientCanvas({ probe, onMoveProbe }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const draggingRef = useRef(false);
  const heatmapRef = useRef(null);

  const updateProbe = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = Math.max(-0.92, Math.min(0.92, ((e.clientX - rect.left) / rect.width) * 2 - 1));
    const ny = Math.max(-0.92, Math.min(0.92, 1 - ((e.clientY - rect.top) / rect.height) * 2));
    onMoveProbe({ x: nx, y: ny });
  };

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
        heatmapRef.current = null;
      }
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      if (!heatmapRef.current) {
        const off = document.createElement('canvas');
        const gw = 120;
        const gh = 90;
        off.width = gw;
        off.height = gh;
        const octx = off.getContext('2d');
        if (octx) {
          const img = octx.createImageData(gw, gh);
          for (let py = 0; py < gh; py += 1) {
            const ny = 1 - (py / (gh - 1)) * 2;
            for (let px = 0; px < gw; px += 1) {
              const nx = (px / (gw - 1)) * 2 - 1;
              const val = evalScalarPhi(nx, ny);
              const t = (val + 20) / 145;
              const [r, g, b] = heatColor(t);
              const idx = (py * gw + px) * 4;
              img.data[idx] = r;
              img.data[idx + 1] = g;
              img.data[idx + 2] = b;
              img.data[idx + 3] = 255;
            }
          }
          octx.putImageData(img, 0, 0);
        }
        heatmapRef.current = off;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);
      if (heatmapRef.current) {
        ctx.drawImage(heatmapRef.current, 0, 0, w, h);
      }

      // Faint gradient field preview arrows
      for (let gy = -0.7; gy <= 0.75; gy += 0.35) {
        for (let gx = -0.75; gx <= 0.8; gx += 0.38) {
          const g = evalGradient(gx, gy);
          const sx = ((gx + 1) * 0.5) * w;
          const sy = ((1 - gy) * 0.5) * h;
          const len = Math.min(20, g.mag * 0.085);
          if (len > 3) {
            drawArrow(
              ctx,
              sx,
              sy,
              sx + (g.gx / g.mag) * len,
              sy - (g.gy / g.mag) * len,
              'rgba(255,255,255,0.42)',
              1.4
            );
          }
        }
      }

      // Labels for Peak (উষ্ণ/উঁচু) & Valley (শীতল/নিচু)
      ctx.font = '700 10.5px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fillText('সর্বোচ্চ (উষ্ণ +)', ((0.35 + 1) * 0.5) * w, ((1 - 0.25) * 0.5) * h - 10);
      ctx.fillText('সর্বনিম্ন (শীতল −)', ((-0.45 + 1) * 0.5) * w, ((1 + 0.3) * 0.5) * h + 16);

      // Probe & Gradient Arrow
      const px = ((probe.x + 1) * 0.5) * w;
      const py = ((1 - probe.y) * 0.5) * h;
      const grad = evalGradient(probe.x, probe.y);
      const arrowLen = Math.min(68, grad.mag * 0.28);

      if (grad.mag > 1) {
        drawArrow(
          ctx,
          px,
          py,
          px + (grad.gx / grad.mag) * arrowLen,
          py - (grad.gy / grad.mag) * arrowLen,
          '#fef08a',
          3.4
        );
      }

      ctx.fillStyle = '#fff';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(px, py, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(15,23,42,0.72)';
      ctx.beginPath();
      ctx.roundRect?.(10, 10, 200, 22, 6);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '700 10px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('ট্যাপ বা ড্র্যাগ করে প্রোব সরান (∇φ দেখুন)', 18, 24);

      ctx.restore();
    };

    draw();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(draw) : null;
    if (ro) ro.observe(wrapper);
    return () => {
      if (ro) ro.disconnect();
    };
  }, [probe]);

  return (
    <div
      ref={wrapperRef}
      className="sim-canvas-stage relative h-[190px] w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 sm:h-[240px]"
    >
      <canvas
        ref={canvasRef}
        onPointerDown={(e) => {
          draggingRef.current = true;
          e.currentTarget.setPointerCapture?.(e.pointerId);
          updateProbe(e);
        }}
        onPointerMove={(e) => {
          if (draggingRef.current) updateProbe(e);
        }}
        onPointerUp={() => {
          draggingRef.current = false;
        }}
        onPointerCancel={() => {
          draggingRef.current = false;
        }}
        className="block h-full w-full cursor-crosshair touch-none"
        aria-label="গ্রেডিয়েন্ট হিটম্যাপ সিমুলেশন"
      />
    </div>
  );
}

function DivergenceCanvas({ divMode, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const particlesRef = useRef([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return undefined;

    if (particlesRef.current.length === 0) {
      particlesRef.current = Array.from({ length: 65 }, () => ({
        x: Math.random() * 2 - 1,
        y: Math.random() * 2 - 1,
        life: Math.random(),
      }));
    }

    let rafId = 0;
    let lastTs = 0;

    const render = (ts) => {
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

      const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
      lastTs = ts;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.fillStyle = isDark ? '#0f172a' : '#f8fafc';
      ctx.fillRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.5;
      const rad = Math.min(w, h) * 0.42;

      // Dashed Gaussian test boundary
      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle =
        divMode === 'source' ? '#10b981' : divMode === 'sink' ? '#f43f5e' : '#0ea5e9';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, rad * 0.62, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Static vector field arrows
      const arrowColor =
        divMode === 'source'
          ? 'rgba(16,185,129,0.52)'
          : divMode === 'sink'
            ? 'rgba(244,63,94,0.52)'
            : 'rgba(14,165,233,0.52)';
      for (let gx = -0.8; gx <= 0.85; gx += 0.4) {
        for (let gy = -0.7; gy <= 0.75; gy += 0.45) {
          let fx = 0;
          let fy = 0;
          if (divMode === 'source') {
            fx = gx;
            fy = gy;
          } else if (divMode === 'sink') {
            fx = -gx;
            fy = -gy;
          } else {
            fx = 0.85;
            fy = 0;
          }
          const mag = Math.hypot(fx, fy);
          if (mag < 0.08) continue;
          const sx = cx + gx * (w * 0.44);
          const sy = cy - gy * (h * 0.42);
          const len = Math.min(22, 10 + mag * 14);
          drawArrow(ctx, sx, sy, sx + (fx / mag) * len, sy - (fy / mag) * len, arrowColor, 1.8);
        }
      }

      // Animated particles
      const pColor = divMode === 'source' ? '#10b981' : divMode === 'sink' ? '#f43f5e' : '#0ea5e9';
      ctx.fillStyle = pColor;
      for (const p of particlesRef.current) {
        if (divMode === 'source') {
          const mag = Math.hypot(p.x, p.y) || 0.05;
          p.x += (p.x / mag) * dt * 0.65;
          p.y += (p.y / mag) * dt * 0.65;
          if (Math.abs(p.x) > 1.05 || Math.abs(p.y) > 1.05) {
            const ang = Math.random() * Math.PI * 2;
            p.x = Math.cos(ang) * 0.04;
            p.y = Math.sin(ang) * 0.04;
          }
        } else if (divMode === 'sink') {
          const mag = Math.hypot(p.x, p.y) || 0.05;
          p.x -= (p.x / mag) * dt * 0.65;
          p.y -= (p.y / mag) * dt * 0.65;
          if (mag < 0.07) {
            const ang = Math.random() * Math.PI * 2;
            p.x = Math.cos(ang) * 1.02;
            p.y = Math.sin(ang) * 1.02;
          }
        } else {
          p.x += dt * 0.65;
          if (p.x > 1.05) {
            p.x = -1.05;
            p.y = Math.random() * 1.8 - 0.9;
          }
        }

        const sx = cx + p.x * (w * 0.48);
        const sy = cy - p.y * (h * 0.48);
        ctx.beginPath();
        ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Center indicator
      ctx.fillStyle = pColor;
      ctx.beginPath();
      ctx.arc(cx, cy, divMode === 'solenoidal' ? 0 : 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [divMode, isDark]);

  return (
    <div
      ref={wrapperRef}
      className="glass-subtle sim-canvas-stage relative h-[190px] w-full overflow-hidden rounded-xl sm:h-[240px]"
    >
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="ডাইভার্জেন্স প্রবাহ সিমুলেশন" />
    </div>
  );
}

function CurlCanvas({ curlMode, wheelPos, onMoveWheel, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const draggingRef = useRef(false);
  const spinRef = useRef(0);

  const updateWheel = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = Math.max(-0.85, Math.min(0.85, ((e.clientX - rect.left) / rect.width) * 2 - 1));
    const ny = Math.max(-0.85, Math.min(0.85, 1 - ((e.clientY - rect.top) / rect.height) * 2));
    onMoveWheel({ x: nx, y: ny });
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return undefined;

    let rafId = 0;
    let lastTs = 0;

    const render = (ts) => {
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

      const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
      lastTs = ts;

      // Angular velocity proportional to analytical curl
      const omega = curlMode === 'ccw' ? -2.8 : curlMode === 'cw' ? 2.8 : 0;
      spinRef.current += omega * dt;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.fillStyle = isDark ? '#0f172a' : '#f8fafc';
      ctx.fillRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.5;

      // Vector field arrows
      const arrowColor =
        curlMode === 'ccw'
          ? 'rgba(16,185,129,0.58)'
          : curlMode === 'cw'
            ? 'rgba(244,63,94,0.58)'
            : 'rgba(14,165,233,0.52)';
      for (let gx = -0.82; gx <= 0.85; gx += 0.33) {
        for (let gy = -0.75; gy <= 0.78; gy += 0.37) {
          let fx = 0;
          let fy = 0;
          if (curlMode === 'ccw') {
            fx = -gy;
            fy = gx;
          } else if (curlMode === 'cw') {
            fx = gy;
            fy = -gx;
          } else {
            fx = 0.8;
            fy = 0;
          }
          const mag = Math.hypot(fx, fy);
          if (mag < 0.08) continue;
          const sx = cx + gx * (w * 0.45);
          const sy = cy - gy * (h * 0.42);
          const len = Math.min(24, 9 + mag * 15);
          drawArrow(ctx, sx, sy, sx + (fx / mag) * len, sy - (fy / mag) * len, arrowColor, 1.8);
        }
      }

      // Draggable Paddle Wheel
      const wx = ((wheelPos.x + 1) * 0.5) * w;
      const wy = ((1 - wheelPos.y) * 0.5) * h;

      ctx.save();
      ctx.translate(wx, wy);
      ctx.rotate(spinRef.current);

      // Outer rim
      ctx.strokeStyle =
        curlMode === 'ccw' ? '#10b981' : curlMode === 'cw' ? '#f43f5e' : '#0ea5e9';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.stroke();

      // 6 paddles
      for (let i = 0; i < 6; i += 1) {
        const ang = (i * Math.PI) / 3;
        ctx.strokeStyle = isDark ? '#e2e8f0' : '#1e293b';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(ang) * 26, Math.sin(ang) * 26);
        ctx.stroke();

        ctx.fillStyle = i === 0 ? '#f59e0b' : curlMode === 'ccw' ? '#10b981' : curlMode === 'cw' ? '#f43f5e' : '#38bdf8';
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * 24, Math.sin(ang) * 24, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      // Hub
      ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = isDark ? '#cbd5e1' : '#334155';
      ctx.font = '700 10px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('প্যাডেল চাকাটি যেকোনো জায়গায় টেনে সরান (Drag)', 10, 16);

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [curlMode, wheelPos, isDark]);

  return (
    <div
      ref={wrapperRef}
      className="glass-subtle sim-canvas-stage relative h-[190px] w-full overflow-hidden rounded-xl sm:h-[240px]"
    >
      <canvas
        ref={canvasRef}
        onPointerDown={(e) => {
          draggingRef.current = true;
          e.currentTarget.setPointerCapture?.(e.pointerId);
          updateWheel(e);
        }}
        onPointerMove={(e) => {
          if (draggingRef.current) updateWheel(e);
        }}
        onPointerUp={() => {
          draggingRef.current = false;
        }}
        onPointerCancel={() => {
          draggingRef.current = false;
        }}
        className="block h-full w-full cursor-grab touch-none active:cursor-grabbing"
        aria-label="কার্ল প্যাডেল চাকা সিমুলেশন"
      />
    </div>
  );
}

function SimulationTab() {
  const isDark = useIsDarkMode();
  const [subTab, setSubTab] = useState('grad'); // 'grad' | 'div' | 'curl'
  const [probe, setProbe] = useState({ x: -0.1, y: -0.05 });
  const [divMode, setDivMode] = useState('source'); // 'source' | 'sink' | 'solenoidal'
  const [curlMode, setCurlMode] = useState('ccw'); // 'ccw' | 'cw' | 'zero'
  const [wheelPos, setWheelPos] = useState({ x: 0, y: 0 });

  const phi = useMemo(() => evalScalarPhi(probe.x, probe.y), [probe]);
  const grad = useMemo(() => evalGradient(probe.x, probe.y), [probe]);

  return (
    <div className="space-y-4">
      {/* 3 Sub-tabs inside Tab 1 */}
      <div className="glass-subtle grid grid-cols-3 gap-1.5 rounded-2xl p-1.5 dark:">
        {[
          { id: 'grad', label: 'গ্রেডিয়েন্ট (∇φ)' },
          { id: 'div', label: 'ডাইভার্জেন্স (∇·F)' },
          { id: 'curl', label: 'কার্ল (∇×F)' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`min-h-[40px] rounded-xl px-2 py-1.5 text-[11px] font-bold transition-colors sm:text-xs ${
              subTab === t.id
                ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-800 dark:text-sky-300'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-200 dark:hover:text-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === 'grad' && (
        <>
          <GuidedBanner text="তাপমাত্রা/উচ্চতার হিটম্যাপে যেকোনো জায়গায় ট্যাপ বা ড্র্যাগ করুন। হলুদ তীরটি (∇φ) দেখাবে কোন দিকে স্কেলার মান সবচেয়ে দ্রুত বাড়ছে!" />
          <StickyCanvasShell title="গ্রেডিয়েন্ট হিটম্যাপ (∇φ)">
            <GradientCanvas probe={probe} onMoveProbe={setProbe} />
            <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
              <div className="glass-subtle min-w-0 rounded-xl px-2 py-1.5 text-center sm:px-3 sm:py-2">
                <p className="truncate text-[10px] text-slate-700 dark:text-slate-200 sm:text-[11px]">মান φ(x,y)</p>
                <p className="font-mono text-xs font-bold text-amber-600 dark:text-amber-400 sm:text-sm">{formatNum(phi, 1)}°C</p>
              </div>
              <div className="glass-subtle min-w-0 rounded-xl px-2 py-1.5 text-center sm:px-3 sm:py-2">
                <p className="truncate text-[10px] text-slate-700 dark:text-slate-200 sm:text-[11px]">বৃদ্ধির হার |∇φ|</p>
                <p className="font-mono text-xs font-bold text-rose-600 dark:text-rose-400 sm:text-sm">{formatNum(grad.mag, 1)}</p>
              </div>
              <div className="glass-subtle min-w-0 rounded-xl px-2 py-1.5 text-center sm:px-3 sm:py-2">
                <p className="truncate text-[10px] text-slate-700 dark:text-slate-200 sm:text-[11px]">অবস্থান (x, y)</p>
                <p className="truncate font-mono text-[11px] font-bold text-sky-600 dark:text-sky-400 sm:text-xs">({formatNum(probe.x, 2)}, {formatNum(probe.y, 2)})</p>
              </div>
            </div>
          </StickyCanvasShell>
          <FormulaRenderer
            latex={`\\nabla\\phi = (${formatNum(grad.gx, 1)})\\,\\hat{i} + (${formatNum(grad.gy, 1)})\\,\\hat{j}`}
            label="তাৎক্ষণিক গ্রেডিয়েন্ট ভেক্টর"
            className="py-2"
          />
        </>
      )}

      {subTab === 'div' && (
        <>
          <GuidedBanner text="উৎস (+Div), সিঙ্ক (−Div) ও সলিডাল (০ Div) বাটনে চাপ দিয়ে কণার প্রবাহ দেখুন—কোনো বদ্ধ অঞ্চল থেকে নেট প্রবাহ বের হলে ডাইভার্জেন্স ধনাত্মক হয়।" />
          <StickyCanvasShell title="ডাইভার্জেন্স প্রবাহ (∇·F)">
            <DivergenceCanvas divMode={divMode} isDark={isDark} />
          </StickyCanvasShell>
          <div className="grid gap-2 sm:grid-cols-3">
            {[
              { id: 'source', label: 'উৎস (+Divergence — কণা ছড়িয়ে পড়ছে)', active: 'bg-emerald-600 text-white border-emerald-600' },
              { id: 'sink', label: 'সিঙ্ক (−Divergence — কণা জমা হচ্ছে)', active: 'bg-rose-600 text-white border-rose-600' },
              { id: 'solenoidal', label: 'সলিডাল (০ Divergence — সমপ্রবাহ)', active: 'bg-sky-600 text-white border-sky-600' },
            ].map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setDivMode(b.id)}
                className={`min-h-[42px] rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                  divMode === b.id
                    ? b.active
                    : 'border-white/60 bg-white/70 backdrop-blur-md text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>
          <FormulaRenderer
            latex={
              divMode === 'source'
                ? '\\vec{F} = x\\hat{i} + y\\hat{j} \\implies \\nabla\\cdot\\vec{F} = 1 + 1 = +2 > 0'
                : divMode === 'sink'
                  ? '\\vec{F} = -x\\hat{i} - y\\hat{j} \\implies \\nabla\\cdot\\vec{F} = -1 - 1 = -2 < 0'
                  : '\\vec{F} = c\\hat{i} \\implies \\nabla\\cdot\\vec{F} = 0\\text{ (সলিডাল)}'
            }
            label="ডাইভার্জেন্সের হিসাব"
            className="py-2"
          />
        </>
      )}

      {subTab === 'curl' && (
        <>
          <GuidedBanner text="প্যাডেল চাকাটি প্রবাহ ক্ষেত্রের ওপর যেকোনো জায়গায় টেনে সরান। ঘূর্ণি প্রবাহে চাকাটি ঘুরলে বুঝতে পারবেন ওই বিন্দুতে কার্ল অশূন্য!" />
          <StickyCanvasShell title="কার্ল প্যাডেল চাকা (∇×F)">
            <CurlCanvas curlMode={curlMode} wheelPos={wheelPos} onMoveWheel={setWheelPos} isDark={isDark} />
          </StickyCanvasShell>
          <div className="grid gap-2 sm:grid-cols-3">
            {[
              { id: 'ccw', label: 'ধনাত্মক কার্ল (+Curl — বামাবর্ত ঘূর্ণন)', active: 'bg-emerald-600 text-white border-emerald-600' },
              { id: 'cw', label: 'ঋণাত্মক কার্ল (−Curl — দক্ষিণাবর্ত ঘূর্ণন)', active: 'bg-rose-600 text-white border-rose-600' },
              { id: 'zero', label: 'শূন্য কার্ল (অঘূর্ণনশীল প্রবাহ)', active: 'bg-sky-600 text-white border-sky-600' },
            ].map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setCurlMode(b.id)}
                className={`min-h-[42px] rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                  curlMode === b.id
                    ? b.active
                    : 'border-white/60 bg-white/70 backdrop-blur-md text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>
          <FormulaRenderer
            latex={
              curlMode === 'ccw'
                ? '\\vec{F} = -y\\hat{i} + x\\hat{j} \\implies \\nabla\\times\\vec{F} = +2\\,\\hat{k}'
                : curlMode === 'cw'
                  ? '\\vec{F} = y\\hat{i} - x\\hat{j} \\implies \\nabla\\times\\vec{F} = -2\\,\\hat{k}'
                  : '\\vec{F} = c\\hat{i} \\implies \\nabla\\times\\vec{F} = \\vec{0}\\text{ (অঘূর্ণনশীল)}'
            }
            label="কার্লের মান ও দিক"
            className="py-2"
          />
        </>
      )}
    </div>
  );
}

function DerivationTab() {
  const steps = [
    {
      num: '১',
      title: 'ভেক্টর অপারেটর ন্যাবলা (∇)',
      desc: 'ত্রিমাত্রিক কার্তেসীয় স্থানাঙ্কে আংশিক অন্তরজ অপারেটর ন্যাবলা:',
      latex: '\\vec{\\nabla} = \\hat{i}\\frac{\\partial}{\\partial x} + \\hat{j}\\frac{\\partial}{\\partial y} + \\hat{k}\\frac{\\partial}{\\partial z}',
    },
    {
      num: '২',
      title: 'গ্রেডিয়েন্ট (∇φ)',
      desc: 'একটি স্কেলার ক্ষেত্রকে ভেক্টর ক্ষেত্রে রূপান্তর করে এবং সর্বাধিক পরিবর্তনের দিক ও হার নির্দেশ করে।',
      latex: '\\nabla\\phi = \\hat{i}\\frac{\\partial\\phi}{\\partial x} + \\hat{j}\\frac{\\partial\\phi}{\\partial y} + \\hat{k}\\frac{\\partial\\phi}{\\partial z}',
    },
    {
      num: '৩',
      title: 'ডাইভার্জেন্স (∇·F)',
      desc: 'ভেক্টর ক্ষেত্রের সাথে ন্যাবলার ডট গুণফল একটি স্কেলার রাশি; কোনো বিন্দু উৎস (+), সিঙ্ক (−) নাকি সলিডাল (0) তা বোঝায়।',
      latex: '\\nabla\\cdot\\vec{F} = \\frac{\\partial F_x}{\\partial x} + \\frac{\\partial F_y}{\\partial y} + \\frac{\\partial F_z}{\\partial z}',
    },
    {
      num: '৪',
      title: 'কার্ল (∇×F)',
      desc: 'ভেক্টর ক্ষেত্রের সাথে ন্যাবলার ক্রস গুণফল; কোনো বিন্দুতে প্রবাহের ঘূর্ণন প্রবণতা নির্দেশ করে (0 হলে অঘূর্ণনশীল)।',
      latex: '\\nabla\\times\\vec{F} = \\begin{vmatrix} \\hat{i} & \\hat{j} & \\hat{k} \\\\ \\frac{\\partial}{\\partial x} & \\frac{\\partial}{\\partial y} & \\frac{\\partial}{\\partial z} \\\\ F_x & F_y & F_z \\end{vmatrix}',
    },
  ];

  return (
    <div className="space-y-3">
      <FormulaRenderer latex="\nabla\phi | \nabla\cdot\vec{F} | \nabla\times\vec{F}" label="ভেক্টর ক্যালকুলাসের ৩ স্তম্ভ" />
      <div className="space-y-3">
        {steps.map((s) => (
          <div key={s.num} className="glass-card rounded-2xl p-3 sm:p-3 dark:">
            <div className="mb-2 flex items-center gap-2">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-sky-100 text-xs font-bold text-sky-800 dark:bg-sky-500/20 dark:text-sky-200">{s.num}</span>
              <h4 className="text-xs font-bold text-slate-900 dark:text-white sm:text-sm">{s.title}</h4>
            </div>
            <p className="mb-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200">{s.desc}</p>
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
      q: 'গ্রেডিয়েন্ট ভেক্টর সবসময় সমোষ্ণ বা সমউচ্চতা রেখার ওপর লম্ব হয় কেন?',
      a: 'সমোষ্ণ রেখা বরাবর তাপমাত্রার পরিবর্তন শূন্য। আর যেহেতু গ্রেডিয়েন্ট সর্বাধিক পরিবর্তনের দিক দেখায়, তাই শূন্য পরিবর্তনের দিকের সাথে এর কোণ অবশ্যই ৯০° (লম্ব) হয়।',
    },
    {
      q: 'চৌম্বক ক্ষেত্রকে সলিডাল (∇·B = 0) বলা হয় কেন?',
      a: 'প্রকৃতিতে একক চৌম্বক মেরু (monopole) পাওয়া যায় না; চৌম্বক বলরেখা সবসময় বদ্ধ লুপ তৈরি করে। কোনো বদ্ধ তলে যত বলরেখা ঢোকে ঠিক ততটাই বেরিয়ে যায়, তাই ডাইভার্জেন্স শূন্য হয়।',
    },
    {
      q: 'সংরক্ষণশীল বলের কার্ল শূন্য (∇×F = 0) হয় কেন?',
      a: 'মহাকর্ষ বা স্থির তড়িৎ বলের মতো সংরক্ষণশীল ক্ষেত্রে কোনো বদ্ধ পথে ঘুরলে মোট কৃতকাজ শূন্য হয়; অর্থাৎ ক্ষেত্রটির কোনো ঘূর্ণি প্রবণতা নেই।',
    },
  ];

  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div key={item.q} className="glass-card overflow-hidden rounded-2xl dark:">
            <button type="button" onClick={() => setOpenIdx(isOpen ? -1 : idx)} aria-expanded={isOpen} className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-xs font-bold text-slate-900 hover:bg-white/50 dark:text-slate-100 dark:hover:bg-white/10 sm:text-sm">
              <span>{item.q}</span>
              {isOpen ? <ChevronDown className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" /> : <ChevronRight className="h-4 w-4 shrink-0 text-slate-600 dark:text-slate-300" />}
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
  const [xCoord, setXCoord] = useState(0.2);
  const [rows, setRows] = useState(() =>
    [-0.6, -0.2, 0.2, 0.6].map((x, idx) => ({
      id: idx + 1,
      x,
      phi: evalScalarPhi(x, 0.25),
      gmag: evalGradient(x, 0.25).mag,
    }))
  );

  const curPhi = evalScalarPhi(xCoord, 0.25);
  const curG = evalGradient(xCoord, 0.25).mag;

  const addReading = () => {
    setRows((prev) =>
      [...prev.filter((r) => Math.abs(r.x - xCoord) > 0.01), { id: Date.now(), x: xCoord, phi: curPhi, gmag: curG }].sort(
        (a, b) => a.x - b.x
      )
    );
  };

  const svgW = 460;
  const svgH = 210;
  const padL = 46;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const mapX = (x) => padL + ((x + 1) / 2) * plotW;
  const mapY = (v) => padT + plotH - ((v + 25) / 160) * plotH;

  const curvePts = Array.from({ length: 41 }, (_, i) => {
    const x = -1 + i * 0.05;
    return `${mapX(x)},${mapY(evalScalarPhi(x, 0.25))}`;
  }).join(' ');

  return (
    <div className="space-y-4">
      <div className="glass-card rounded-2xl p-3 sm:p-3 dark:">
        <PracticalStepHeader step={1} title="x অক্ষ বরাবর প্রোব সরিয়ে φ ও |∇φ| রেকর্ড করুন" hint="স্থির y = 0.25 (উষ্ণ চূড়ার বরাবর অনুপ্রস্থ)" />
        <label className="block max-w-md space-y-1">
          <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
            <span>অবস্থান x</span>
            <span className="font-mono text-sky-600 dark:text-sky-400">
              x={formatNum(xCoord, 2)} → φ={formatNum(curPhi, 1)}, |∇φ|={formatNum(curG, 1)}
            </span>
          </div>
          <input type="range" min={-0.9} max={0.9} step={0.1} value={xCoord} onChange={(e) => setXCoord(Number(e.target.value))} className="h-2.5 w-full cursor-pointer accent-sky-600" />
        </label>
        <div className="mt-3 flex gap-2 flex-wrap">
          <button type="button" onClick={addReading} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-700">
            <Plus className="h-3.5 w-3.5" />
            <span>রিডিং নিন</span>
          </button>
          <button type="button" onClick={() => setRows([])} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 dark:border-rose-900/60 dark:bg-rose-500/10 dark:text-rose-300">
            সব মুছুন
          </button>
        </div>
      </div>

      <div className="glass-card rounded-2xl p-3 sm:p-3 dark:">
        <PracticalStepHeader step={2} title="পর্যবেক্ষণ ছক (x, φ, |∇φ|)" hint={`মোট ${toBengaliNumber(rows.length)}টি রিডিং`} />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[11px] sm:text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-700 dark:text-slate-200 dark:border-slate-700">
                <th className="px-1.5 py-2 sm:px-2.5">#</th>
                <th className="px-1.5 py-2 sm:px-2.5">x</th>
                <th className="px-1.5 py-2 sm:px-2.5">তাপমাত্রা φ</th>
                <th className="px-1.5 py-2 sm:px-2.5">|∇φ|</th>
                <th className="px-1.5 py-2 text-right">মুছুন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 font-mono tabular-nums dark:divide-white/10">
              {rows.map((r, i) => (
                <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                  <td className="px-1.5 py-2 sm:px-2.5">{i + 1}</td>
                  <td className="px-1.5 py-2 sm:px-2.5">{formatNum(r.x, 2)}</td>
                  <td className="px-1.5 py-2 sm:px-2.5 font-bold text-amber-600 dark:text-amber-400">{formatNum(r.phi, 1)}</td>
                  <td className="px-1.5 py-2 sm:px-2.5 font-bold text-rose-600 dark:text-rose-400">{formatNum(r.gmag, 1)}</td>
                  <td className="px-1.5 py-2 text-right">
                    <button type="button" aria-label="রিডিং মুছুন" onClick={() => setRows((p) => p.filter((x) => x.id !== r.id))} className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:text-rose-600">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="glass-card rounded-2xl p-3 sm:p-3 dark:">
        <PracticalStepHeader step={3} title="x বনাম φ(x, 0.25) প্রোফাইল লেখচিত্র" hint="ঢাল সবচেয়ে বেশি যেখানে, গ্রেডিয়েন্টের মানও সেখানে সর্বোচ্চ!" />
        <div className="overflow-x-auto">
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="h-auto w-full min-w-[300px]">
            {[0, 40, 80, 120].map((v) => (
              <g key={v}>
                <line x1={padL} y1={mapY(v)} x2={svgW - padR} y2={mapY(v)} stroke={isDark ? '#334155' : '#e2e8f0'} />
                <text x={padL - 5} y={mapY(v) + 3} textAnchor="end" fontSize="9" fill={isDark ? '#94a3b8' : '#64748b'}>{v}</text>
              </g>
            ))}
            {[-1, -0.5, 0, 0.5, 1].map((x) => (
              <text key={x} x={mapX(x)} y={padT + plotH + 14} textAnchor="middle" fontSize="9" fill={isDark ? '#94a3b8' : '#64748b'}>{x}</text>
            ))}
            <polyline fill="none" stroke="#f59e0b" strokeWidth="2.2" points={curvePts} />
            {rows.map((r) => (
              <circle key={r.id} cx={mapX(r.x)} cy={mapY(r.phi)} r="4.5" fill="#f43f5e" stroke={isDark ? '#0f172a' : '#fff'} strokeWidth="1.5" />
            ))}
            <text x={padL + plotW / 2} y={svgH - 4} textAnchor="middle" fontSize="10" fontWeight="600" fill={isDark ? '#e2e8f0' : '#1e293b'}>অবস্থান x</text>
          </svg>
        </div>
      </div>
    </div>
  );
}

function ApplicationTab() {
  const apps = [
    {
      icon: CloudLightning,
      title: 'আবহাওয়া পূর্বাভাস ও বায়ুচাপ',
      tag: 'গ্রেডিয়েন্ট (∇P)',
      accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'বায়ুমণ্ডলের চাপের গ্রেডিয়েন্ট দেখে আবহাওয়াবিদরা ঝড়, নিম্নচাপ ও বায়ুপ্রবাহের দিক ও তীব্রতা পূর্বাভাস দেন।',
    },
    {
      icon: Waves,
      title: 'তরল গতিবিদ্যা ও ঘূর্ণিঝড়',
      tag: 'ডাইভার্জেন্স ও কার্ল',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'নদীর স্রোত, ঘূর্ণিঝড়ের কেন্দ্র এবং বিমানের ডানার চারপাশে বাতাসের ঘূর্ণন বিশ্লেষণে কার্ল ও ডাইভার্জেন্স ব্যবহৃত হয়।',
    },
    {
      icon: Radio,
      title: 'ম্যাক্সওয়েলের সমীকরণ ও ৫জি',
      tag: 'তড়িৎচৌম্বক তরঙ্গ',
      accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      desc: 'রেডিও, ওয়াইফাই, ৫জি ও আলো—সব তড়িৎচৌম্বক তরঙ্গের প্রচার ব্যাখ্যা করা হয় ম্যাক্সওয়েলের ডাইভার্জেন্স ও কার্ল সমীকরণের মাধ্যমে।',
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {apps.map((app) => {
        const Icon = app.icon;
        return (
          <div key={app.title} className="glass-card flex flex-col rounded-2xl p-3 sm:p-3 dark:">
            <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${app.accent}`}>
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-3 text-[11px] font-semibold text-slate-700 dark:text-slate-200">{app.tag}</p>
            <h3 className="font-display mt-0.5 text-base font-bold text-slate-900 dark:text-white">{app.title}</h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-200 sm:text-sm">{app.desc}</p>
          </div>
        );
      })}
    </div>
  );
}

export function VectorCalculusLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
