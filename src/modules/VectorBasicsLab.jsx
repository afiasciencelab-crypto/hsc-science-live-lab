import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Compass,
  MoveRight,
  Navigation,
  Plus,
  RotateCcw,
  Shapes,
  Target,
  Trash2,
  Trophy,
  Box,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { StickyCanvasShell } from '../components/StickyCanvasShell';
import { useProgress } from '../context/ProgressContext';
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

function drawArrow(ctx, x1, y1, x2, y2, color, width = 2.8, label = '', dashed = false) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 3) return;
  const ang = Math.atan2(dy, dx);
  const head = Math.min(11, Math.max(7, len * 0.25));

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  if (dashed) ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2 - Math.cos(ang) * head * 0.65, y2 - Math.sin(ang) * head * 0.65);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(ang - Math.PI / 6.5), y2 - head * Math.sin(ang - Math.PI / 6.5));
  ctx.lineTo(x2 - head * Math.cos(ang + Math.PI / 6.5), y2 - head * Math.sin(ang + Math.PI / 6.5));
  ctx.closePath();
  ctx.fill();

  if (label) {
    const mx = (x1 + x2) * 0.5;
    const my = (y1 + y2) * 0.5;
    const nx = -Math.sin(ang) * 14;
    const ny = Math.cos(ang) * 14;
    ctx.font = '700 11px "IBM Plex Mono", "Noto Sans Bengali", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, mx + nx, my + ny);
  }
  ctx.restore();
}

const VECTOR_TYPES = [
  {
    id: 'like',
    title: 'সদৃশ (Like)',
    desc: 'একই জাতীয় দুটি ভেক্টরের দিক একই কিন্তু মান ভিন্ন হতে পারে।',
    a: { x1: -4, y1: 1.5, x2: -0.5, y2: 3 },
    b: { x1: -2, y1: -2, x2: 4, y2: 0.57 },
  },
  {
    id: 'unlike',
    title: 'বিসদৃশ (Unlike)',
    desc: 'একই জাতীয় দুটি ভেক্টরের দিক পরস্পর বিপরীত, মান ভিন্ন হতে পারে।',
    a: { x1: -4, y1: 1.5, x2: 1, y2: 1.5 },
    b: { x1: 3, y1: -1.5, x2: -0.5, y2: -1.5 },
  },
  {
    id: 'equal',
    title: 'সমান (Equal)',
    desc: 'মান ও দিক দুটিই হুবহু সমান (A = B)।',
    a: { x1: -4, y1: 0.5, x2: -0.5, y2: 2.5 },
    b: { x1: 0, y1: -2, x2: 3.5, y2: 0 },
  },
  {
    id: 'opposite',
    title: 'বিপরীত (Opposite)',
    desc: 'মান সমান কিন্তু দিক সম্পূর্ণ বিপরীত (B = −A)।',
    a: { x1: -3.5, y1: 1, x2: 1.5, y2: 2.5 },
    b: { x1: 3.5, y1: -1, x2: -1.5, y2: -2.5 },
  },
  {
    id: 'zero',
    title: 'নাল বা শূন্য ভেক্টর (Null)',
    desc: 'যে ভেক্টরের মান শূন্য এবং দিক অনিশ্চিত বা ইচ্ছামাফিক (A = 0)।',
    a: { x1: -2, y1: 0, x2: -2, y2: 0 },
    b: { x1: 2, y1: 0, x2: 2, y2: 0 },
    isZero: true,
  },
  {
    id: 'unit',
    title: 'একক ভেক্টর (Unit Vector)',
    desc: 'যে ভেক্টরের মান ১ একক, তা কেবল দিক নির্দেশ করে (â = A / |A|)।',
    a: { x1: -3, y1: -1, x2: 1, y2: 2 },
    b: { x1: -3, y1: -1, x2: -2.2, y2: -0.4 },
    isUnit: true,
  },
];

function VectorSimulationCanvas({
  viewMode, // '2d' | '3d'
  subMode, // 'position' | 'types' | 'law'
  ptA,
  ptB,
  onChangeA,
  onChangeB,
  typeId,
  lawKind,
  lawStep,
  pos3D,
  rot3D,
  onRotate3D,
  isDark,
}) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const dragRef = useRef(null);
  const isDragging3DRef = useRef(false);
  const lastMousePosRef = useRef({ x: 0, y: 0 });
  const metricsRef = useRef({ cx: 200, cy: 140, unit: 24 });

  const getPointerCoord = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handlePointerDown = (e) => {
    const pos = getPointerCoord(e);
    if (!pos) return;

    if (viewMode === '2d' && subMode === 'position') {
      const { cx, cy, unit } = metricsRef.current;
      const ax = cx + ptA.x * unit;
      const ay = cy - ptA.y * unit;
      const bx = cx + ptB.x * unit;
      const by = cy - ptB.y * unit;

      const dA = Math.hypot(pos.x - ax, pos.y - ay);
      const dB = Math.hypot(pos.x - bx, pos.y - by);
      if (dA < 28 && dA <= dB) {
        dragRef.current = 'A';
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } else if (dB < 28) {
        dragRef.current = 'B';
        e.currentTarget.setPointerCapture?.(e.pointerId);
      }
    } else if (viewMode === '3d') {
      isDragging3DRef.current = true;
      lastMousePosRef.current = { x: e.clientX, y: e.clientY };
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
  };

  const handlePointerMove = (e) => {
    const pos = getPointerCoord(e);
    if (!pos) return;

    if (viewMode === '2d' && subMode === 'position' && dragRef.current) {
      const { cx, cy, unit } = metricsRef.current;
      const gx = Math.max(-5, Math.min(5, Math.round((pos.x - cx) / unit)));
      const gy = Math.max(-4, Math.min(4, Math.round((cy - pos.y) / unit)));
      if (dragRef.current === 'A') onChangeA({ x: gx, y: gy });
      else onChangeB({ x: gx, y: gy });
    } else if (viewMode === '3d' && isDragging3DRef.current) {
      const dx = e.clientX - lastMousePosRef.current.x;
      const dy = e.clientY - lastMousePosRef.current.y;
      lastMousePosRef.current = { x: e.clientX, y: e.clientY };
      onRotate3D((prev) => ({
        yaw: prev.yaw + dx * 0.012,
        pitch: Math.max(-Math.PI * 0.45, Math.min(Math.PI * 0.45, prev.pitch - dy * 0.012)),
      }));
    }
  };

  const handlePointerUp = () => {
    dragRef.current = null;
    isDragging3DRef.current = false;
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return undefined;

    const draw = () => {
      const rect = wrapper.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(280, Math.round(rect.width));
      const h = Math.max(200, Math.round(rect.height));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const cx = w * 0.5;
      const cy = h * 0.55;
      const unit = Math.min(w / 12, h / 9);
      metricsRef.current = { cx, cy, unit };

      ctx.save();
      ctx.scale(dpr, dpr);

      // Background
      ctx.fillStyle = isDark ? '#0f172a' : '#f8fafc';
      ctx.fillRect(0, 0, w, h);

      if (viewMode === '2d') {
        // Cartesian grid
        ctx.strokeStyle = isDark ? 'rgba(51,65,85,0.5)' : 'rgba(203,213,225,0.75)';
        ctx.lineWidth = 1;
        for (let gx = -6; gx <= 6; gx++) {
          const x = cx + gx * unit;
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
          ctx.stroke();
        }
        for (let gy = -5; gy <= 5; gy++) {
          const y = cy - gy * unit;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }

        // Axes
        ctx.strokeStyle = isDark ? '#64748b' : '#475569';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, cy);
        ctx.lineTo(w, cy);
        ctx.moveTo(cx, 0);
        ctx.lineTo(cx, h);
        ctx.stroke();

        ctx.fillStyle = isDark ? '#94a3b8' : '#64748b';
        ctx.font = '600 10px "IBM Plex Mono", sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText('O', cx - 5, cy + 12);
        ctx.fillText('+x', w - 8, cy - 6);
        ctx.textAlign = 'left';
        ctx.fillText('+y', cx + 6, 14);

        const toPx = (gx, gy) => ({ x: cx + gx * unit, y: cy - gy * unit });

        if (subMode === 'position') {
          const O = toPx(0, 0);
          const A = toPx(ptA.x, ptA.y);
          const B = toPx(ptB.x, ptB.y);

          // Component helper
          ctx.save();
          ctx.strokeStyle = isDark ? 'rgba(244,63,94,0.3)' : 'rgba(225,29,72,0.3)';
          ctx.lineWidth = 1.3;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(A.x, A.y);
          ctx.lineTo(B.x, A.y);
          ctx.lineTo(B.x, B.y);
          ctx.stroke();
          ctx.restore();

          drawArrow(ctx, O.x, O.y, A.x, A.y, '#0ea5e9', 2.6, 'r₁');
          drawArrow(ctx, O.x, O.y, B.x, B.y, '#10b981', 2.6, 'r₂');
          drawArrow(ctx, A.x, A.y, B.x, B.y, '#f43f5e', 3.2, 'Δr');

          const drawHandle = (p, label, color) => {
            ctx.fillStyle = color;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.font = '700 10px "IBM Plex Mono", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, p.x, p.y + 0.5);
            ctx.textBaseline = 'alphabetic';
          };
          drawHandle(A, 'A', '#0284c7');
          drawHandle(B, 'B', '#059669');

          ctx.fillStyle = isDark ? '#e2e8f0' : '#1e293b';
          ctx.font = '700 11px "Noto Sans Bengali", sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText('A ও B বিন্দু টেনে সরান', 12, 18);
        } else if (subMode === 'types') {
          const preset = VECTOR_TYPES.find((t) => t.id === typeId) ?? VECTOR_TYPES[0];
          const a1 = toPx(preset.a.x1, preset.a.y1);
          const a2 = toPx(preset.a.x2, preset.a.y2);
          const b1 = toPx(preset.b.x1, preset.b.y1);
          const b2 = toPx(preset.b.x2, preset.b.y2);

          if (preset.isZero) {
            ctx.fillStyle = '#f59e0b';
            ctx.beginPath();
            ctx.arc(a1.x, a1.y, 7, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = isDark ? '#fde68a' : '#b45309';
            ctx.font = '700 11px "Noto Sans Bengali", sans-serif';
            ctx.fillText('শূন্য বিন্দু (মান ০)', a1.x + 12, a1.y + 4);
          } else {
            drawArrow(ctx, a1.x, a1.y, a2.x, a2.y, '#0ea5e9', 3.0, 'A');
            drawArrow(
              ctx,
              b1.x,
              b1.y,
              b2.x,
              b2.y,
              preset.isUnit ? '#f59e0b' : '#10b981',
              preset.isUnit ? 3.8 : 3.0,
              preset.isUnit ? 'â' : 'B'
            );
          }

          ctx.fillStyle = isDark ? '#7dd3fc' : '#0369a1';
          ctx.font = '700 11px "Noto Sans Bengali", sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(preset.title, 12, 18);
        } else {
          // Law step-by-step
          const triPts = [
            { x: -3.5, y: -1.5 },
            { x: 0.5, y: -1.5 },
            { x: 3.0, y: 2.2 },
          ];
          const polyPts = [
            { x: -4, y: -2 },
            { x: -1, y: -2.2 },
            { x: 1.5, y: -0.5 },
            { x: 3.2, y: 1.8 },
            { x: 1.0, y: 3.2 },
          ];
          const pts = lawKind === 'triangle' ? triPts : polyPts;
          const labels = ['A', 'B', 'C', 'D'];
          const colors = ['#0ea5e9', '#10b981', '#8b5cf6', '#f59e0b'];
          const shownEdges = lawStep === 1 ? 1 : lawStep === 2 ? pts.length - 1 : pts.length - 1;

          for (let i = 0; i < shownEdges; i++) {
            const p1 = toPx(pts[i].x, pts[i].y);
            const p2 = toPx(pts[i + 1].x, pts[i + 1].y);
            drawArrow(ctx, p1.x, p1.y, p2.x, p2.y, colors[i % colors.length], 2.8, labels[i]);
          }

          if (lawStep >= 3) {
            const start = toPx(pts[0].x, pts[0].y);
            const end = toPx(pts[pts.length - 1].x, pts[pts.length - 1].y);
            drawArrow(ctx, start.x, start.y, end.x, end.y, '#f43f5e', 3.4, 'R = Σ');
          }

          ctx.fillStyle = isDark ? '#fde68a' : '#b45309';
          ctx.font = '700 11px "Noto Sans Bengali", sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(
            `${lawKind === 'triangle' ? 'ত্রিভুজ সূত্র' : 'বহুভুজ সূত্র'} — ধাপ ${toBengaliNumber(lawStep)}/৩`,
            12,
            18
          );
        }
      } else {
        // --- 3D Projection Canvas ---
        const scale3D = Math.min(w, h) * 0.14;
        const yaw = rot3D.yaw;
        const pitch = rot3D.pitch;

        const project3D = (x, y, z) => {
          // Rotate around Y axis (yaw)
          const x1 = x * Math.cos(yaw) + z * Math.sin(yaw);
          const y1 = y;
          const z1 = -x * Math.sin(yaw) + z * Math.cos(yaw);

          // Rotate around X axis (pitch)
          const x2 = x1;
          const y2 = y1 * Math.cos(pitch) - z1 * Math.sin(pitch);
          const z2 = y1 * Math.sin(pitch) + z1 * Math.cos(pitch);

          // Perspective
          const distance = 8;
          const factor = scale3D / (distance + z2 * 0.35);
          return {
            x: cx + x2 * factor,
            y: cy - y2 * factor,
            depth: z2,
          };
        };

        const origin = project3D(0, 0, 0);
        const XEnd = project3D(6, 0, 0);
        const YEnd = project3D(0, 6, 0);
        const ZEnd = project3D(0, 0, 6);

        // Draw Axes X (Red), Y (Green), Z (Blue)
        drawArrow(ctx, origin.x, origin.y, XEnd.x, XEnd.y, '#ef4444', 2.2, 'X (î)');
        drawArrow(ctx, origin.x, origin.y, YEnd.x, YEnd.y, '#10b981', 2.2, 'Y (ĵ)');
        drawArrow(ctx, origin.x, origin.y, ZEnd.x, ZEnd.y, '#3b82f6', 2.2, 'Z (k̂)');

        // Point P(x, y, z)
        const px = pos3D.x;
        const py = pos3D.y;
        const pz = pos3D.z;

        const P = project3D(px, py, pz);
        const P_xy = project3D(px, py, 0); // projection on XY plane

        // Dashed box
        ctx.save();
        ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.18)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 4]);

        const XProj = project3D(px, 0, 0);
        const YProj = project3D(0, py, 0);
        const ZProj = project3D(0, 0, pz);

        ctx.beginPath();
        ctx.moveTo(origin.x, origin.y);
        ctx.lineTo(XProj.x, XProj.y);
        ctx.lineTo(P_xy.x, P_xy.y);
        ctx.lineTo(YProj.x, YProj.y);
        ctx.closePath();
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(P_xy.x, P_xy.y);
        ctx.lineTo(P.x, P.y);
        ctx.lineTo(ZProj.x, ZProj.y);
        ctx.stroke();
        ctx.restore();

        // Position Vector r⃗
        drawArrow(ctx, origin.x, origin.y, P.x, P.y, '#8b5cf6', 3.2, 'r⃗');

        // Draw Point P sphere
        ctx.fillStyle = '#8b5cf6';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(P.x, P.y, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
        ctx.font = '700 11px "IBM Plex Mono", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`P(${px}, ${py}, ${pz})`, P.x + 12, P.y - 4);

        ctx.fillStyle = isDark ? '#cbd5e1' : '#475569';
        ctx.font = '700 11px "Noto Sans Bengali", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('মাউস বা আঙুল টেনে ৩D অক্ষ ঘুরিয়ে দেখুন (360° Rotate)', 12, 18);
      }

      ctx.restore();
    };

    draw();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(draw) : null;
    if (ro) ro.observe(wrapper);
    return () => {
      if (ro) ro.disconnect();
    };
  }, [viewMode, subMode, ptA, ptB, typeId, lawKind, lawStep, pos3D, rot3D, isDark]);

  return (
    <div
      ref={wrapperRef}
      className="glass-subtle sim-canvas-stage relative h-[210px] w-full overflow-hidden rounded-xl sm:h-[260px]"
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="block h-full w-full cursor-grab touch-none active:cursor-grabbing"
        aria-label="ভেক্টর সিমুলেশন ক্যানভাস"
      />
    </div>
  );
}

function SimulationTab() {
  const isDark = useIsDarkMode();
  const { xp, awardQuizXp } = useProgress();
  const [viewMode, setViewMode] = useState('2d'); // '2d' | '3d'
  const [subMode, setSubMode] = useState('position'); // 'position' | 'types' | 'law'
  const [ptA, setPtA] = useState({ x: -2, y: 1 });
  const [ptB, setPtB] = useState({ x: 3, y: 2 });
  const [typeId, setTypeId] = useState('like');
  const [lawKind, setLawKind] = useState('triangle');
  const [lawStep, setLawStep] = useState(3);

  // 3D Mode state
  const [pos3D, setPos3D] = useState({ x: 3, y: 4, z: 0 });
  const [rot3D, setRot3D] = useState({ yaw: 0.6, pitch: -0.4 });
  const [challengeClaimed, setChallengeClaimed] = useState(false);

  const dx = ptB.x - ptA.x;
  const dy = ptB.y - ptA.y;
  const r1Mag = Math.hypot(ptA.x, ptA.y);
  const r2Mag = Math.hypot(ptB.x, ptB.y);
  const drMag = Math.hypot(dx, dy);

  // 3D calculations
  const mag3D = Math.hypot(pos3D.x, pos3D.y, pos3D.z);
  const safeMag3D = Math.max(0.001, mag3D);
  const cosX = pos3D.x / safeMag3D;
  const cosY = pos3D.y / safeMag3D;
  const cosZ = pos3D.z / safeMag3D;
  const sumCosSq = cosX * cosX + cosY * cosY + cosZ * cosZ;

  const challengeSolved = Math.abs(mag3D - 5) < 0.05;

  useEffect(() => {
    if (challengeSolved && !challengeClaimed) {
      setChallengeClaimed(true);
      awardQuizXp(); // +20 XP reward
    }
  }, [challengeSolved, challengeClaimed, awardQuizXp]);

  const activeType = useMemo(
    () => VECTOR_TYPES.find((t) => t.id === typeId) ?? VECTOR_TYPES[0],
    [typeId]
  );

  return (
    <div className="space-y-4">
      {/* Top 2D / 3D Mode Toggle */}
      <div className="flex rounded-2xl bg-slate-200/80 p-1 dark:bg-slate-800/80">
        <button
          type="button"
          onClick={() => setViewMode('2d')}
          className={`flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl text-xs font-bold transition-all ${
            viewMode === '2d'
              ? 'bg-white text-sky-700 shadow-sm dark:bg-slate-900 dark:text-sky-300'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          <Shapes className="h-4 w-4" />
          <span>Mode A: 2D ভেক্টর প্রকারভেদ ও সরণ</span>
        </button>
        <button
          type="button"
          onClick={() => setViewMode('3d')}
          className={`flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl text-xs font-bold transition-all ${
            viewMode === '3d'
              ? 'bg-white text-indigo-700 shadow-sm dark:bg-slate-900 dark:text-indigo-300'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          <Box className="h-4 w-4" />
          <span>Mode B: 3D স্থানাঙ্ক ও দিক কোসাইন</span>
        </button>
      </div>

      {viewMode === '2d' && (
        <>
          <div className="glass-subtle grid grid-cols-3 gap-1.5 rounded-2xl p-1.5">
            {[
              { id: 'position', label: 'অবস্থান ও সরণ', icon: MoveRight },
              { id: 'types', label: 'প্রকারভেদ', icon: Shapes },
              { id: 'law', label: 'ত্রিভুজ ও বহুভুজ', icon: Compass },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = subMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSubMode(tab.id)}
                  className={`flex min-h-[40px] items-center justify-center gap-1 rounded-xl px-2 py-1.5 text-[11px] font-bold transition-colors sm:text-xs ${
                    active
                      ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-800 dark:text-sky-300'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <GuidedBanner
            text={
              subMode === 'position'
                ? 'গ্রিডের ওপর A ও B বিন্দু সরাসরি টেনে অবস্থান ভেক্টর (r₁, r₂) ও সরণ ভেক্টর (Δr) পর্যবেক্ষণ করুন।'
                : subMode === 'types'
                  ? activeType.desc
                  : 'ধাপ ১ → ২ → ৩ বাটনে ক্লিক করে লব্ধি R তৈরি হওয়ার প্রক্রিয়া দেখুন।'
            }
          />
        </>
      )}

      {viewMode === '3d' && (
        <GuidedBanner text="স্লাইডার দিয়ে x, y, z মান পরিবর্তন করুন এবং ক্যানভাস মাউস দিয়ে ঘুরিয়ে ৩D স্থানাঙ্ক ও দিক কোসাইন যাচাই করুন।" />
      )}

      <StickyCanvasShell title={viewMode === '2d' ? '2D ভেক্টর ল্যাব' : '3D দিক কোসাইন ল্যাব'}>
        <VectorSimulationCanvas
          viewMode={viewMode}
          subMode={subMode}
          ptA={ptA}
          ptB={ptB}
          onChangeA={setPtA}
          onChangeB={setPtB}
          typeId={typeId}
          lawKind={lawKind}
          lawStep={lawStep}
          pos3D={pos3D}
          rot3D={rot3D}
          onRotate3D={setRot3D}
          isDark={isDark}
        />

        {viewMode === '2d' ? (
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2">
            {[
              { label: 'অবস্থান |r₁|', value: formatNum(r1Mag, 2), unit: 'একক', tone: 'text-sky-600 dark:text-sky-400' },
              { label: 'অবস্থান |r₂|', value: formatNum(r2Mag, 2), unit: 'একক', tone: 'text-emerald-600 dark:text-emerald-400' },
              { label: 'সরণ |Δr|', value: formatNum(drMag, 2), unit: 'একক', tone: 'text-rose-600 dark:text-rose-400' },
              { label: 'ভেক্টর Δr', value: `${dx >= 0 ? '' : '−'}${Math.abs(dx)}î ${dy >= 0 ? '+' : '−'} ${Math.abs(dy)}ĵ`, tone: 'text-indigo-600 dark:text-indigo-400' },
            ].map((item) => (
              <div key={item.label} className="glass-subtle rounded-xl p-2 text-center">
                <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">{item.label}</p>
                <p className={`mt-0.5 font-mono text-xs font-bold tabular-nums sm:text-sm ${item.tone}`}>
                  {item.value} <span className="text-[10px] font-normal text-slate-500">{item.unit}</span>
                </p>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2">
            {[
              { label: 'ভেক্টর |r⃗|', value: formatNum(mag3D, 2), unit: 'একক', tone: 'text-indigo-600 dark:text-indigo-400' },
              { label: 'দিক কোসাইন cos α', value: formatNum(cosX, 2), tone: 'text-red-600 dark:text-red-400' },
              { label: 'দিক কোসাইন cos β', value: formatNum(cosY, 2), tone: 'text-emerald-600 dark:text-emerald-400' },
              { label: 'cos²α+cos²β+cos²γ', value: formatNum(sumCosSq, 2), tone: 'text-amber-600 dark:text-amber-400' },
            ].map((item) => (
              <div key={item.label} className="glass-subtle rounded-xl p-2 text-center">
                <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">{item.label}</p>
                <p className={`mt-0.5 font-mono text-xs font-bold tabular-nums sm:text-sm ${item.tone}`}>
                  {item.value} {item.unit}
                </p>
              </div>
            ))}
          </div>
        )}
      </StickyCanvasShell>

      {/* Controls below canvas */}
      <div className="glass-card rounded-2xl p-3.5">
        {viewMode === '2d' && subMode === 'position' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-sky-700 dark:text-sky-300">Aₓ: {ptA.x}</span>
                <input type="range" min={-5} max={5} step={1} value={ptA.x} onChange={(e) => setPtA((p) => ({ ...p, x: parseInt(e.target.value, 10) }))} className="h-2.5 w-full cursor-pointer accent-sky-600" />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-sky-700 dark:text-sky-300">Aᵧ: {ptA.y}</span>
                <input type="range" min={-4} max={4} step={1} value={ptA.y} onChange={(e) => setPtA((p) => ({ ...p, y: parseInt(e.target.value, 10) }))} className="h-2.5 w-full cursor-pointer accent-sky-600" />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">Bₓ: {ptB.x}</span>
                <input type="range" min={-5} max={5} step={1} value={ptB.x} onChange={(e) => setPtB((p) => ({ ...p, x: parseInt(e.target.value, 10) }))} className="h-2.5 w-full cursor-pointer accent-emerald-600" />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">Bᵧ: {ptB.y}</span>
                <input type="range" min={-4} max={4} step={1} value={ptB.y} onChange={(e) => setPtB((p) => ({ ...p, y: parseInt(e.target.value, 10) }))} className="h-2.5 w-full cursor-pointer accent-emerald-600" />
              </label>
            </div>
            <button type="button" onClick={() => { setPtA({ x: -2, y: 1 }); setPtB({ x: 3, y: 2 }); }} className="glass-subtle inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              <RotateCcw className="h-3.5 w-3.5" />
              <span>রিসেট</span>
            </button>
          </div>
        )}

        {viewMode === '2d' && subMode === 'types' && (
          <div className="flex flex-wrap gap-2">
            {VECTOR_TYPES.map((vt) => (
              <button
                key={vt.id}
                type="button"
                onClick={() => setTypeId(vt.id)}
                className={`min-h-[40px] rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                  typeId === vt.id
                    ? 'border-sky-500 bg-sky-50 text-sky-800 dark:bg-sky-500/20 dark:text-sky-200'
                    : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-white/15 dark:bg-white/10 dark:text-slate-300'
                }`}
              >
                {vt.title}
              </button>
            ))}
          </div>
        )}

        {viewMode === '2d' && subMode === 'law' && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => { setLawKind('triangle'); setLawStep(1); }} className={`min-h-[40px] rounded-xl border px-3.5 py-1.5 text-xs font-bold ${lawKind === 'triangle' ? 'border-sky-500 bg-sky-50 text-sky-800 dark:bg-sky-500/20 dark:text-sky-200' : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-white/15 dark:bg-white/10 dark:text-slate-300'}`}>
                ত্রিভুজ সূত্র
              </button>
              <button type="button" onClick={() => { setLawKind('polygon'); setLawStep(1); }} className={`min-h-[40px] rounded-xl border px-3.5 py-1.5 text-xs font-bold ${lawKind === 'polygon' ? 'border-indigo-500 bg-indigo-50 text-indigo-800 dark:bg-indigo-500/20 dark:text-indigo-200' : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-white/15 dark:bg-white/10 dark:text-slate-300'}`}>
                বহুভুজ সূত্র
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {[1, 2, 3].map((st) => (
                <button key={st} type="button" onClick={() => setLawStep(st)} className={`min-h-[38px] rounded-xl border px-3 py-1.5 text-xs font-bold ${lawStep === st ? 'border-amber-500 bg-amber-500 text-slate-950' : 'border-slate-200 bg-white/70 text-slate-700 dark:border-white/15 dark:bg-white/10 dark:text-slate-300'}`}>
                  {st === 1 ? 'ধাপ ১' : st === 2 ? 'ধাপ ২' : 'ধাপ ৩ (লব্ধি R)'}
                </button>
              ))}
            </div>
          </div>
        )}

        {viewMode === '3d' && (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-red-600 dark:text-red-400">X স্থানাঙ্ক: {pos3D.x}</span>
                <input type="range" min={-5} max={5} step={1} value={pos3D.x} onChange={(e) => setPos3D((p) => ({ ...p, x: parseInt(e.target.value, 10) }))} className="h-2.5 w-full cursor-pointer accent-red-500" />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">Y স্থানাঙ্ক: {pos3D.y}</span>
                <input type="range" min={-5} max={5} step={1} value={pos3D.y} onChange={(e) => setPos3D((p) => ({ ...p, y: parseInt(e.target.value, 10) }))} className="h-2.5 w-full cursor-pointer accent-emerald-500" />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400">Z স্থানাঙ্ক: {pos3D.z}</span>
                <input type="range" min={-5} max={5} step={1} value={pos3D.z} onChange={(e) => setPos3D((p) => ({ ...p, z: parseInt(e.target.value, 10) }))} className="h-2.5 w-full cursor-pointer accent-blue-500" />
              </label>
            </div>
            <div className="flex justify-between items-center pt-1">
              <button type="button" onClick={() => { setPos3D({ x: 3, y: 4, z: 0 }); setRot3D({ yaw: 0.6, pitch: -0.4 }); }} className="glass-subtle inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-white px-3 py-1 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <RotateCcw className="h-3.5 w-3.5" />
                <span>রিসেট 3D</span>
              </button>
              <span className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400">মোট XP: {xp}</span>
            </div>
          </div>
        )}
      </div>

      {/* Mini Lab Challenge */}
      <div
        className={`flex items-start gap-2.5 rounded-2xl border p-3.5 text-xs sm:text-sm ${
          challengeSolved
            ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/35 dark:text-emerald-200'
            : 'border-amber-200 bg-amber-50/75 text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/25 dark:text-amber-200'
        }`}
      >
        {challengeSolved ? (
          <Trophy className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
        ) : (
          <Target className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
        )}
        <div className="min-w-0">
          <p className="font-bold">
            {challengeSolved ? 'চ্যালেঞ্জ সফল! (+20 XP অর্জিত)' : 'মিনি ল্যাব চ্যালেঞ্জ:'}
          </p>
          <p className="mt-0.5 text-xs leading-relaxed">
            3D বিন্দু P কে এমনভাবে সেট করো যেন ভেক্টরের মান ঠিক <strong>5 একক</strong> হয় (যেমন x=3, y=4, z=0 বা x=0, y=3, z=4)! বর্তমান মান: <strong>{formatNum(mag3D, 2)} একক</strong>।
          </p>
        </div>
      </div>
    </div>
  );
}

function DerivationTab() {
  const steps = [
    {
      num: '১',
      title: 'ত্রিমাত্রিক অবস্থান ভেক্টর (3D Position Vector)',
      desc: 'মূলবিন্দু O(0,0,0) এর সাপেক্ষে যেকোনো বিন্দু P(x, y, z) এর অবস্থান ভেক্টর:',
      latex: '\\vec{r} = x\\hat{i} + y\\hat{j} + z\\hat{k} | |\\vec{r}| = \\sqrt{x^2 + y^2 + z^2}',
    },
    {
      num: '২',
      title: 'দিক কোসাইনসমূহ (Direction Cosines)',
      desc: 'ভেক্টরটি x, y ও z অক্ষের সাথে যথাক্রমে α, β ও γ কোণ উৎপন্ন করলে:',
      latex: '\\cos\\alpha = \\frac{x}{|\\vec{r}|}, \\quad \\cos\\beta = \\frac{y}{|\\vec{r}|}, \\quad \\cos\\gamma = \\frac{z}{|\\vec{r}|}',
    },
    {
      num: '৩',
      title: 'দিক কোসাইনের মৌলিক উপপাদ্য',
      desc: 'যেকোনো ভেক্টরের দিক কোসাইনগুলোর বর্গের যোগফল সর্বদা ১ এর সমান:',
      latex: '\\cos^2\\alpha + \\cos^2\\beta + \\cos^2\\gamma = \\frac{x^2+y^2+z^2}{|\\vec{r}|^2} = 1',
    },
    {
      num: '৪',
      title: 'একক ভেক্টর (Unit Vector)',
      desc: 'কোনো ভেক্টরকে তার মান দিয়ে ভাগ করলে ওই দিকের একক ভেক্টর পাওয়া যায়:',
      latex: '\\hat{r} = \\frac{\\vec{r}}{|\\vec{r}|} = \\cos\\alpha\\hat{i} + \\cos\\beta\\hat{j} + \\cos\\gamma\\hat{k}',
    },
  ];

  return (
    <div className="space-y-3">
      <FormulaRenderer
        latex="\vec{r} = x\hat{i} + y\hat{j} + z\hat{k} | \cos^2\alpha + \cos^2\beta + \cos^2\gamma = 1"
        label="দিক কোসাইন ও 3D সূত্রাবলী"
      />
      <div className="space-y-3">
        {steps.map((s) => (
          <div key={s.num} className="glass-card rounded-2xl p-3 sm:p-3">
            <div className="mb-2 flex items-center gap-2">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-sky-100 text-xs font-bold text-sky-800 dark:bg-sky-500/20 dark:text-sky-200">
                {s.num}
              </span>
              <h4 className="text-xs font-bold text-slate-900 dark:text-white sm:text-sm">{s.title}</h4>
            </div>
            <p className="mb-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">{s.desc}</p>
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
      q: 'শূন্য ভেক্টরের দিক অনিশ্চিত বা অনির্ধারিত কেন?',
      a: 'শূন্য ভেক্টরের মান যেহেতু শূন্য, তাই নির্দিষ্ট কোনো অভিমুখ বা দিক নির্দেশ করার মতো কোনো মাত্রা বা দৈর্ঘ্য তার নেই। তাই গাণিতিকভাবে শূন্য ভেক্টরের দিক যেকোনো দিকে হতে পারে বলে একে অনির্ধারিত ধরা হয়।',
    },
    {
      q: 'একক ভেক্টরের মান সবসময় ১ একক হয় কীভাবে?',
      a: 'যেকোনো ভেক্টর রাশিকে তার নিজস্ব স্কেলার মান দিয়ে ভাগ করলেই কেবল দিক অবশিষ্ট থাকে যার দৈর্ঘ্য বা মান সমানুপাতিকভাবে ঠিক ১ হয়। পদার্থবিজ্ঞানে দিক বোঝাতে এটি অত্যন্ত শক্তিশালী হাতিয়ার।',
    },
    {
      q: 'অবস্থান ভেক্টর ও সরণ ভেক্টরের মধ্যে মূল পার্থক্য কী?',
      a: 'অবস্থান ভেক্টর সর্বদা মূলবিন্দু O এর সাপেক্ষে কোনো বিন্দুর নির্দিষ্ট স্থানাঙ্ক নির্দেশ করে। অপরদিকে সরণ ভেক্টর হলো দুটি ভিন্ন অবস্থানের মধ্যকার সরলরৈখিক দূরত্বের পরিবর্তন (শেষ অবস্থান বিয়োগ আদি অবস্থান)।',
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
              aria-expanded={isOpen}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-xs font-bold text-slate-900 transition-colors hover:bg-white/50 dark:text-slate-100 dark:hover:bg-white/10 sm:text-sm"
            >
              <span>{item.q}</span>
              {isOpen ? (
                <ChevronDown className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
              ) : (
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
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
  const [x, setX] = useState(3);
  const [y, setY] = useState(4);
  const [z, setZ] = useState(0);
  const [rows, setRows] = useState(() => [
    { id: 1, x: 3, y: 4, z: 0, mag: 5, cosAlpha: 0.6 },
    { id: 2, x: 2, y: 3, z: 6, mag: 7, cosAlpha: 0.28 },
  ]);

  const mag = Math.hypot(x, y, z);
  const cosAlpha = x / Math.max(0.001, mag);

  const addReading = () => {
    setRows((prev) => [
      ...prev,
      { id: Date.now(), x, y, z, mag, cosAlpha },
    ]);
  };

  return (
    <div className="space-y-4">
      <div className="glass-card rounded-2xl p-3.5">
        <PracticalStepHeader
          step={1}
          title="3D স্থানাঙ্ক (x, y, z) পরিবর্তন করে মান ও দিক কোসাইন মাপুন"
          hint="স্লাইডার দিয়ে মান পরিবর্তন করুন এবং পরিমাপ সংরক্ষণ করুন।"
        />
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-red-600 dark:text-red-400">X: {x}</span>
            <input type="range" min={-5} max={5} step={1} value={x} onChange={(e) => setX(parseInt(e.target.value, 10))} className="h-2.5 w-full cursor-pointer accent-red-500" />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">Y: {y}</span>
            <input type="range" min={-5} max={5} step={1} value={y} onChange={(e) => setY(parseInt(e.target.value, 10))} className="h-2.5 w-full cursor-pointer accent-emerald-500" />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">Z: {z}</span>
            <input type="range" min={-5} max={5} step={1} value={z} onChange={(e) => setZ(parseInt(e.target.value, 10))} className="h-2.5 w-full cursor-pointer accent-blue-500" />
          </label>
        </div>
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

      <div className="glass-card rounded-2xl p-3.5">
        <PracticalStepHeader
          step={2}
          title="পর্যবেক্ষণ ছক (x, y, z, |r⃗|, cos α)"
          hint={`মোট ${toBengaliNumber(rows.length)}টি রিডিং সংরক্ষিত আছে।`}
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[11px] sm:text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-700 dark:text-slate-300 dark:border-slate-700">
                <th className="px-2 py-2">#</th>
                <th className="px-2 py-2">P(x,y,z)</th>
                <th className="px-2 py-2">|r⃗|</th>
                <th className="px-2 py-2">cos α</th>
                <th className="px-2 py-2 text-right">মুছুন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 font-mono tabular-nums dark:divide-white/10">
              {rows.map((r, i) => (
                <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                  <td className="px-2 py-2">{i + 1}</td>
                  <td className="px-2 py-2 font-bold text-sky-600 dark:text-sky-400">({r.x},{r.y},{r.z})</td>
                  <td className="px-2 py-2 font-bold text-indigo-600 dark:text-indigo-400">{formatNum(r.mag, 2)}</td>
                  <td className="px-2 py-2">{formatNum(r.cosAlpha, 2)}</td>
                  <td className="px-2 py-2 text-right">
                    <button type="button" aria-label="রিডিং মুছুন" onClick={() => setRows((p) => p.filter((x) => x.id !== r.id))} className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:text-rose-600">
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
          title="ফলাফল ও যাচাই"
          hint={`বর্তমান মান |r⃗| = ${formatNum(mag, 2)} একক`}
        />
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/75 px-3.5 py-2.5 text-xs text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/35 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>ত্রিমাত্রিক স্থানাঙ্কে দিক কোসাইনের বর্গের সমষ্টি সর্বদা ১ এর সমান হয়।</span>
        </div>
      </div>
    </div>
  );
}

function ApplicationTab() {
  const apps = [
    {
      icon: Navigation,
      title: 'GPS লোকেশন ও স্যাটেলাইট নেভিগেশন',
      tag: 'অবস্থান ভেক্টর r⃗',
      accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'পৃথিবীর চারপাশে প্রদক্ষিণরত স্যাটেলাইট থেকে জিপিএস রিসিভারের ত্রিমাত্রিক অবস্থান (x,y,z) ভেক্টরের সাহায্যে নিখুঁতভাবে মাপা হয়।',
    },
    {
      icon: Compass,
      title: 'থ্রি-ডি গেম ডিজাইন ও অ্যানিমেশন',
      tag: 'দিক কোসাইন ও একক ভেক্টর',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'ত্রিমাত্রিক গ্রাফিক্স ইঞ্জিনে ক্যামেরার দিক এবং অবজেক্টের ঘূর্ণন হিসাব করার জন্য î, ĵ, k̂ ভেক্টর এবং দিক কোসাইন অপরিহার্য।',
    },
    {
      icon: MoveRight,
      title: 'ড্রোন কো-অর্ডিনেট ও ফ্লাইট কন্ট্রোল',
      tag: '3D সরণ ও বেগ ভেক্টর',
      accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      desc: 'আকাশে ড্রোন ও স্বয়ংক্রিয় রোবটের সুনির্দিষ্ট উচ্চতা ও দিক বজায় রেখে চলাচল নিশ্চিত করতে 3D ভেক্টর সমীকরণ ব্যবহৃত হয়।',
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {apps.map((app) => {
        const Icon = app.icon;
        return (
          <div key={app.title} className="glass-card flex flex-col rounded-2xl p-3.5">
            <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${app.accent}`}>
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-3 text-[11px] font-semibold text-slate-600 dark:text-slate-400">{app.tag}</p>
            <h3 className="font-display mt-0.5 text-base font-bold text-slate-900 dark:text-white">{app.title}</h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300 sm:text-sm">{app.desc}</p>
          </div>
        );
      })}
    </div>
  );
}

export function VectorBasicsLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
