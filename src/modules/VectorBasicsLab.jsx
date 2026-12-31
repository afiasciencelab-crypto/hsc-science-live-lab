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
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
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
    const nx = -Math.sin(ang) * 13;
    const ny = Math.cos(ang) * 13;
    ctx.font = '700 11px "IBM Plex Mono", "Hind Siliguri", sans-serif';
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
    desc: 'একই জাতীয় দুটি ভেক্টরের দিক একই কিন্তু মান ভিন্ন।',
    a: { x1: -4, y1: 1.5, x2: -0.5, y2: 3 },
    b: { x1: -2, y1: -2, x2: 4, y2: 0.57 },
  },
  {
    id: 'unlike',
    title: 'বিসদৃশ (Unlike)',
    desc: 'একই জাতীয় দুটি ভেক্টরের দিক ঠিক পরস্পর বিপরীত, মান ভিন্ন হতে পারে।',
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
    id: 'unit',
    title: 'একক ভেক্টর (Unit)',
    desc: 'কোনো ভেক্টরকে তার মান দিয়ে ভাগ করলে ১ একক মানের দিকনির্দেশক ভেক্টর â = A/|A| পাওয়া যায়।',
    a: { x1: -3, y1: -1, x2: 1, y2: 2 },
    b: { x1: -3, y1: -1, x2: -2.2, y2: -0.4 },
    isUnit: true,
  },
];

function BasicsGridCanvas({ subMode, ptA, ptB, onChangeA, onChangeB, typeId, lawKind, lawStep, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const dragRef = useRef(null);
  const metricsRef = useRef({ cx: 200, cy: 140, unit: 24 });

  const getPointerCoord = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handlePointerDown = (e) => {
    if (subMode !== 'position') return;
    const pos = getPointerCoord(e);
    if (!pos) return;
    const { cx, cy, unit } = metricsRef.current;
    const ax = cx + ptA.x * unit;
    const ay = cy - ptA.y * unit;
    const bx = cx + ptB.x * unit;
    const by = cy - ptB.y * unit;

    const dA = Math.hypot(pos.x - ax, pos.y - ay);
    const dB = Math.hypot(pos.x - bx, pos.y - by);
    if (dA < 26 && dA <= dB) {
      dragRef.current = 'A';
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } else if (dB < 26) {
      dragRef.current = 'B';
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current || subMode !== 'position') return;
    const pos = getPointerCoord(e);
    if (!pos) return;
    const { cx, cy, unit } = metricsRef.current;
    const gx = Math.max(-5, Math.min(5, Math.round((pos.x - cx) / unit)));
    const gy = Math.max(-4, Math.min(4, Math.round((cy - pos.y) / unit)));
    if (dragRef.current === 'A') onChangeA({ x: gx, y: gy });
    else onChangeB({ x: gx, y: gy });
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
      const w = Math.max(280, Math.round(rect.width));
      const h = Math.max(240, Math.round(rect.height));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const cx = w * 0.5;
      const cy = h * 0.54;
      const unit = Math.min(w / 12.2, h / 9.4);
      metricsRef.current = { cx, cy, unit };

      ctx.save();
      ctx.scale(dpr, dpr);

      // Background
      ctx.fillStyle = isDark ? '#0f172a' : '#f8fafc';
      ctx.fillRect(0, 0, w, h);

      // Subtle Cartesian grid
      ctx.strokeStyle = isDark ? 'rgba(51,65,85,0.55)' : 'rgba(203,213,225,0.8)';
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

      // Main Axes
      ctx.strokeStyle = isDark ? '#64748b' : '#475569';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.lineTo(w, cy);
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, h);
      ctx.stroke();

      ctx.fillStyle = isDark ? '#94a3b8' : '#64748b';
      ctx.font = '600 9.5px "IBM Plex Mono", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('O', cx - 5, cy + 12);
      ctx.fillText('+x', w - 6, cy - 5);
      ctx.textAlign = 'left';
      ctx.fillText('+y', cx + 5, 12);

      const toPx = (gx, gy) => ({ x: cx + gx * unit, y: cy - gy * unit });

      if (subMode === 'position') {
        const O = toPx(0, 0);
        const A = toPx(ptA.x, ptA.y);
        const B = toPx(ptB.x, ptB.y);

        // Component dashed helper for displacement Δr
        ctx.save();
        ctx.strokeStyle = isDark ? 'rgba(244,63,94,0.35)' : 'rgba(225,29,72,0.35)';
        ctx.lineWidth = 1.3;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(A.x, A.y);
        ctx.lineTo(B.x, A.y);
        ctx.lineTo(B.x, B.y);
        ctx.stroke();
        ctx.restore();

        // Position vectors r1, r2 and Displacement Δr
        drawArrow(ctx, O.x, O.y, A.x, A.y, '#0ea5e9', 2.6, 'r₁');
        drawArrow(ctx, O.x, O.y, B.x, B.y, '#10b981', 2.6, 'r₂');
        drawArrow(ctx, A.x, A.y, B.x, B.y, '#f43f5e', 3.0, 'Δr');

        // Draggable Handles A and B
        const drawHandle = (p, label, color) => {
          ctx.fillStyle = color;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 8.5, 0, Math.PI * 2);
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
        ctx.font = '700 10px "Hind Siliguri", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('A ও B বিন্দু টেনে সরান (Drag)', 10, 16);
      } else if (subMode === 'types') {
        const preset = VECTOR_TYPES.find((t) => t.id === typeId) ?? VECTOR_TYPES[0];
        const a1 = toPx(preset.a.x1, preset.a.y1);
        const a2 = toPx(preset.a.x2, preset.a.y2);
        const b1 = toPx(preset.b.x1, preset.b.y1);
        const b2 = toPx(preset.b.x2, preset.b.y2);

        drawArrow(ctx, a1.x, a1.y, a2.x, a2.y, '#0ea5e9', 3.0, 'A');
        drawArrow(ctx, b1.x, b1.y, b2.x, b2.y, preset.isUnit ? '#f59e0b' : '#10b981', preset.isUnit ? 3.8 : 3.0, preset.isUnit ? 'â' : 'B');

        ctx.fillStyle = isDark ? '#7dd3fc' : '#0369a1';
        ctx.font = '700 11px "Hind Siliguri", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(preset.title, 10, 18);
      } else {
        // Triangle or Polygon Law step-by-step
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

        const maxEdges = pts.length - 1;
        const shownEdges = lawStep === 1 ? 1 : lawStep === 2 ? maxEdges : maxEdges;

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
        ctx.font = '700 10.5px "Hind Siliguri", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(
          `${lawKind === 'triangle' ? 'ত্রিভুজ সূত্র' : 'বহুভুজ সূত্র'} — ধাপ ${toBengaliNumber(lawStep)}/৩`,
          10,
          18
        );
      }

      ctx.restore();
    };

    draw();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(draw) : null;
    if (ro) ro.observe(wrapper);
    return () => {
      if (ro) ro.disconnect();
    };
  }, [subMode, ptA, ptB, typeId, lawKind, lawStep, isDark]);

  return (
    <div
      ref={wrapperRef}
      className="relative h-[250px] w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-950 sm:h-[295px]"
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`block h-full w-full ${subMode === 'position' ? 'cursor-grab touch-none active:cursor-grabbing' : ''}`}
        aria-label="ভেক্টরের মৌলিক ধারণা ও প্রকারভেদ সিমুলেশন"
      />
    </div>
  );
}

function SimulationTab() {
  const isDark = useIsDarkMode();
  const [subMode, setSubMode] = useState('position'); // 'position' | 'types' | 'law'
  const [ptA, setPtA] = useState({ x: -2, y: 1 });
  const [ptB, setPtB] = useState({ x: 3, y: 2 });
  const [typeId, setTypeId] = useState('like');
  const [lawKind, setLawKind] = useState('triangle');
  const [lawStep, setLawStep] = useState(3);

  const dx = ptB.x - ptA.x;
  const dy = ptB.y - ptA.y;
  const r1Mag = Math.hypot(ptA.x, ptA.y);
  const r2Mag = Math.hypot(ptB.x, ptB.y);
  const drMag = Math.hypot(dx, dy);

  const challengeSolved = Math.abs(drMag - 5) < 0.05;

  const activeType = useMemo(
    () => VECTOR_TYPES.find((t) => t.id === typeId) ?? VECTOR_TYPES[0],
    [typeId]
  );

  const readouts = [
    { label: 'অবস্থান |r₁| (A)', value: formatNum(r1Mag, 2), unit: 'একক', toneClass: 'text-sky-600 dark:text-sky-400' },
    { label: 'অবস্থান |r₂| (B)', value: formatNum(r2Mag, 2), unit: 'একক', toneClass: 'text-emerald-600 dark:text-emerald-400' },
    { label: 'সরণ |Δr| (AB)', value: formatNum(drMag, 2), unit: 'একক', toneClass: 'text-rose-600 dark:text-rose-400' },
    {
      label: 'ভেক্টর Δr',
      value: `${dx >= 0 ? '' : '−'}${Math.abs(dx)}î ${dy >= 0 ? '+' : '−'} ${Math.abs(dy)}ĵ`,
      toneClass: 'text-indigo-600 dark:text-indigo-400',
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-slate-200 bg-slate-100/80 p-1.5 dark:border-slate-800 dark:bg-slate-900">
        {[
          { id: 'position', label: 'অবস্থান ও সরণ', icon: MoveRight },
          { id: 'types', label: 'প্রকারভেদ', icon: Shapes },
          { id: 'law', label: 'ত্রিভুজ / বহুভুজ', icon: Compass },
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
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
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
            ? 'গ্রিডের ওপর A ও B বিন্দু দুটি সরাসরি আঙুল বা মাউস দিয়ে টেনে সরিয়ে অবস্থান ভেক্টর (r₁, r₂) ও সরণ ভেক্টর (Δr) পরিবর্তন হতে দেখুন।'
            : subMode === 'types'
              ? activeType.desc
              : 'ধাপ ১ → ২ → ৩ বাটনে ক্লিক করে দেখুন কীভাবে ক্রমান্বয়ে ভেক্টরগুলোর শীর্ষ-পাদদেশ যুক্ত হয়ে লব্ধি R তৈরি হয়!'
        }
      />

      <div className="space-y-3">
        <BasicsGridCanvas
          subMode={subMode}
          ptA={ptA}
          ptB={ptB}
          onChangeA={setPtA}
          onChangeB={setPtB}
          typeId={typeId}
          lawKind={lawKind}
          lawStep={lawStep}
          isDark={isDark}
        />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {readouts.map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-center dark:border-slate-700 dark:bg-slate-800/80"
            >
              <p className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {item.label}
              </p>
              <p className={`mt-0.5 font-mono text-sm font-bold tabular-nums sm:text-base ${item.toneClass}`}>
                {item.value}
                {item.unit ? (
                  <span className="ml-1 text-[11px] font-normal text-slate-500 dark:text-slate-400">
                    {item.unit}
                  </span>
                ) : null}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Controls immediately below Canvas */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        {subMode === 'position' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                  Aₓ: {ptA.x}
                </span>
                <input
                  type="range"
                  min={-5}
                  max={5}
                  step={1}
                  value={ptA.x}
                  onChange={(e) => setPtA((p) => ({ ...p, x: parseInt(e.target.value, 10) }))}
                  className="h-2.5 w-full cursor-pointer accent-sky-600"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                  Aᵧ: {ptA.y}
                </span>
                <input
                  type="range"
                  min={-4}
                  max={4}
                  step={1}
                  value={ptA.y}
                  onChange={(e) => setPtA((p) => ({ ...p, y: parseInt(e.target.value, 10) }))}
                  className="h-2.5 w-full cursor-pointer accent-sky-600"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  Bₓ: {ptB.x}
                </span>
                <input
                  type="range"
                  min={-5}
                  max={5}
                  step={1}
                  value={ptB.x}
                  onChange={(e) => setPtB((p) => ({ ...p, x: parseInt(e.target.value, 10) }))}
                  className="h-2.5 w-full cursor-pointer accent-emerald-600"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  Bᵧ: {ptB.y}
                </span>
                <input
                  type="range"
                  min={-4}
                  max={4}
                  step={1}
                  value={ptB.y}
                  onChange={(e) => setPtB((p) => ({ ...p, y: parseInt(e.target.value, 10) }))}
                  className="h-2.5 w-full cursor-pointer accent-emerald-600"
                />
              </label>
            </div>
            <button
              type="button"
              onClick={() => {
                setPtA({ x: -2, y: 1 });
                setPtB({ x: 3, y: 2 });
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>রিসেট</span>
            </button>
          </div>
        )}

        {subMode === 'types' && (
          <div className="flex flex-wrap gap-2">
            {VECTOR_TYPES.map((vt) => (
              <button
                key={vt.id}
                type="button"
                onClick={() => setTypeId(vt.id)}
                className={`min-h-[40px] rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                  typeId === vt.id
                    ? 'border-sky-500 bg-sky-50 text-sky-800 dark:border-sky-500/80 dark:bg-sky-500/20 dark:text-sky-200'
                    : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {vt.title}
              </button>
            ))}
          </div>
        )}

        {subMode === 'law' && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setLawKind('triangle');
                  setLawStep(1);
                }}
                className={`min-h-[40px] rounded-xl border px-3.5 py-1.5 text-xs font-bold ${
                  lawKind === 'triangle'
                    ? 'border-sky-500 bg-sky-50 text-sky-800 dark:border-sky-500/80 dark:bg-sky-500/20 dark:text-sky-200'
                    : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                ত্রিভুজ সূত্র (A + B = R)
              </button>
              <button
                type="button"
                onClick={() => {
                  setLawKind('polygon');
                  setLawStep(1);
                }}
                className={`min-h-[40px] rounded-xl border px-3.5 py-1.5 text-xs font-bold ${
                  lawKind === 'polygon'
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-800 dark:border-indigo-500/80 dark:bg-indigo-500/20 dark:text-indigo-200'
                    : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                বহুভুজ সূত্র (A+B+C+D = R)
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {[1, 2, 3].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setLawStep(st)}
                  className={`min-h-[38px] rounded-xl border px-3.5 py-1.5 text-xs font-bold ${
                    lawStep === st
                      ? 'border-amber-500 bg-amber-500 text-slate-950'
                      : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {st === 1 ? 'ধাপ ১: প্রথম ভেক্টর' : st === 2 ? 'ধাপ ২: বাকিগুলো যোগ' : 'ধাপ ৩: লব্ধি R'}
                </button>
              ))}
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
            {challengeSolved ? 'অভিনন্দন! মিনি ল্যাব চ্যালেঞ্জ সম্পন্ন হয়েছে ✓' : 'মিনি ল্যাব চ্যালেঞ্জ:'}
          </p>
          <p className="mt-0.5 text-xs leading-relaxed">
            A ও B বিন্দু সরিয়ে সরণ ভেক্টরের মান ঠিক <strong>|Δr| = 5.00 একক</strong> তৈরি করুন (ইঙ্গিত: পিথাগোরিয়ান ৩–৪–৫ ত্রিভুজ, যেমন A(0,0) ও B(3,4))।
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
      title: 'অবস্থান ভেক্টর (Position Vector)',
      desc: 'মূলবিন্দু O(0,0) এর সাপেক্ষে সমতলে যেকোনো বিন্দু P(x,y) এর অবস্থান নির্দেশকারী ভেক্টর:',
      latex: '\\vec{r} = x\\hat{i} + y\\hat{j} | |\\vec{r}| = \\sqrt{x^2 + y^2}',
    },
    {
      num: '২',
      title: 'সরণ ভেক্টর (Displacement Vector)',
      desc: 'কোনো কণা A(x₁, y₁) অবস্থান থেকে B(x₂, y₂) অবস্থানে গেলে সরণ ভেক্টর Δr হয় শেষ অবস্থান বিয়োগ আদি অবস্থান:',
      latex: '\\Delta\\vec{r} = \\vec{r}_2 - \\vec{r}_1 = (x_2 - x_1)\\hat{i} + (y_2 - y_1)\\hat{j}',
    },
    {
      num: '৩',
      title: 'সরণ ভেক্টরের মান ও দিক',
      desc: 'দুটি বিন্দুর মধ্যবর্তী সরলরৈখিক দূরত্বই সরণ ভেক্টরের মান:',
      latex: '|\\Delta\\vec{r}| = \\sqrt{(x_2 - x_1)^2 + (y_2 - y_1)^2}',
    },
    {
      num: '৪',
      title: 'একক ভেক্টর (Unit Vector)',
      desc: 'মান শূন্য নয় এমন যেকোনো ভেক্টরকে তার মান দিয়ে ভাগ করলে ওই দিকের একক ভেক্টর পাওয়া যায়:',
      latex: '\\hat{a} = \\frac{\\vec{A}}{|\\vec{A}|} | |\\hat{a}| = 1',
    },
    {
      num: '৫',
      title: 'ত্রিভুজ ও বহুভুজ সূত্র',
      desc: 'ক্রমান্বয়ে সাজানো ভেক্টরগুলোর প্রথমটির আদি ও শেষটির শীর্ষ যুক্ত করলে লব্ধি ভেক্টর R পাওয়া যায়:',
      latex: '\\vec{R} = \\vec{A} + \\vec{B} | \\vec{R} = \\vec{A} + \\vec{B} + \\vec{C} + \\vec{D}',
    },
  ];

  return (
    <div className="space-y-3">
      <FormulaRenderer
        latex="\Delta\vec{r} = \vec{r}_2 - \vec{r}_1 | \hat{a} = \frac{\vec{A}}{|\vec{A}|}"
        label="মূল সূত্রসমূহ"
      />
      <div className="space-y-3">
        {steps.map((s) => (
          <div key={s.num} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-2 flex items-center gap-2">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-sky-100 text-xs font-bold text-sky-800 dark:bg-sky-500/20 dark:text-sky-200">
                {s.num}
              </span>
              <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 sm:text-sm">{s.title}</h4>
            </div>
            <p className="mb-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{s.desc}</p>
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
      q: 'সরণ এবং অতিক্রান্ত দূরত্বের মধ্যে মূল পার্থক্য কী?',
      a: 'অতিক্রান্ত দূরত্ব একটি স্কেলার রাশি যা যাত্রাপথের মোট দৈর্ঘ্য মাপে (সর্বদা ধনাত্মক)। অপরদিকে সরণ (Δr) একটি ভেক্টর রাশি যা কেবল আদি ও শেষ বিন্দুর মধ্যকার সরলরৈখিক দূরত্ব ও দিক নির্দেশ করে। কোনো বস্তু বৃত্তাকার পথে ঘুরে আগের বিন্দুতে ফিরে এলে দূরত্ব 2πr হলেও সরণ শূন্য হয়।',
    },
    {
      q: 'একক ভেক্টর (Unit Vector) পদার্থবিজ্ঞানে কেন এত গুরুত্বপূর্ণ?',
      a: 'একক ভেক্টরের মান ঠিক ১ হওয়ায় এটি কোনো রাশির মান পরিবর্তন করে না, কেবল নির্ভুল দিক নির্দেশ করে। x, y ও z অক্ষ বরাবর যথাক্রমে î, ĵ এবং k̂ একক ভেক্টর ব্যবহার করে ত্রিমাত্রিক জায়গার যেকোনো বল, বেগ বা ক্ষেত্রকে সহজেই গাণিতিক সমীকরণে লেখা যায়।',
    },
    {
      q: 'সমান ভেক্টরের জন্য কেবল মান সমান হওয়াই যথেষ্ট নয় কেন?',
      a: 'দুটি ভেক্টরকে সমান (A = B) হতে হলে তাদের মান, একক (সমজাতীয়তা) এবং দিক—তিনটিই অভিন্ন হতে হবে। দুটি গাড়ি সমান ৬০ km/h বেগে চললেও একটি উত্তরে ও অন্যটি পূর্বে গেলে তাদের বেগ ভেক্টর মোটেও সমান নয়।',
    },
  ];

  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div key={item.q} className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? -1 : idx)}
              aria-expanded={isOpen}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-xs font-bold text-slate-900 transition-colors hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-slate-800/70 sm:text-sm"
            >
              <span>{item.q}</span>
              {isOpen ? (
                <ChevronDown className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
              ) : (
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              )}
            </button>
            {isOpen && (
              <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-3 text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-300 sm:text-sm">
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
  const [bx, setBx] = useState(3);
  const [by, setBy] = useState(4);
  const [rows, setRows] = useState(() => [
    { id: 1, ax: 0, ay: 0, bx: 3, by: 4, dr: 5 },
    { id: 2, ax: 0, ay: 0, bx: 6, by: 8, dr: 10 },
  ]);

  const addReading = () => {
    const dr = Math.hypot(bx, by);
    setRows((prev) => [...prev, { id: Date.now(), ax: 0, ay: 0, bx, by, dr }]);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <PracticalStepHeader
          step={1}
          title="স্থানাঙ্ক পরিবর্তন করে সরণ ভেক্টর |Δr| মাপুন"
          hint="মূলবিন্দু A(0,0) সাপেক্ষে B(Bₓ, Bᵧ) বদলান এবং রিডিং নিন।"
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>Bₓ মান</span>
              <span className="font-mono text-sky-600 dark:text-sky-400">{bx}</span>
            </div>
            <input type="range" min={-10} max={10} step={1} value={bx} onChange={(e) => setBx(parseInt(e.target.value, 10))} className="h-2.5 w-full cursor-pointer accent-sky-600" />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>Bᵧ মান</span>
              <span className="font-mono text-emerald-600 dark:text-emerald-400">{by}</span>
            </div>
            <input type="range" min={-10} max={10} step={1} value={by} onChange={(e) => setBy(parseInt(e.target.value, 10))} className="h-2.5 w-full cursor-pointer accent-emerald-600" />
          </label>
        </div>
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={addReading} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-700">
            <Plus className="h-3.5 w-3.5" />
            <span>রিডিং নিন</span>
          </button>
          <button type="button" onClick={() => setRows([])} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 dark:border-rose-900/60 dark:bg-rose-500/10 dark:text-rose-300">
            সব মুছুন
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <PracticalStepHeader
          step={2}
          title="পর্যবেক্ষণ ছক (Bₓ, Bᵧ, |Δr|)"
          hint={`মোট ${toBengaliNumber(rows.length)}টি রিডিং সংরক্ষিত আছে।`}
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[340px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400">
                <th className="py-2 pr-2">#</th>
                <th className="py-2 pr-2">A(x,y)</th>
                <th className="py-2 pr-2">B(x,y)</th>
                <th className="py-2 pr-2">|Δr| = √(x²+y²)</th>
                <th className="py-2 text-right">মুছুন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums dark:divide-slate-800">
              {rows.map((r, i) => (
                <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                  <td className="py-2 pr-2">{i + 1}</td>
                  <td className="py-2 pr-2">({r.ax},{r.ay})</td>
                  <td className="py-2 pr-2 font-bold text-sky-600 dark:text-sky-400">({r.bx},{r.by})</td>
                  <td className="py-2 pr-2 font-bold text-rose-600 dark:text-rose-400">{formatNum(r.dr, 2)}</td>
                  <td className="py-2 text-right">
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

      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <PracticalStepHeader
          step={3}
          title="ফলাফল ও একক ভেক্টর যাচাই"
          hint={`বর্তমান একক ভেক্টর â = (${formatNum(bx / Math.max(0.01, Math.hypot(bx, by)), 2)})î + (${formatNum(by / Math.max(0.01, Math.hypot(bx, by)), 2)})ĵ`}
        />
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/75 px-3.5 py-2.5 text-xs text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/35 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>যেকোনো সরণ ভেক্টরের উপাংশদ্বয়ের বর্গের যোগফলের বর্গমূল সর্বদা তার দৈর্ঘ্যের সমান হয় এবং |â| = 1।</span>
        </div>
      </div>
    </div>
  );
}

function ApplicationTab() {
  const apps = [
    {
      icon: Navigation,
      title: 'GPS ও গুগল ম্যাপস নেভিগেশন',
      tag: 'অবস্থান ও সরণ ভেক্টর',
      accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'আপনার বর্তমান অবস্থান (r₁) এবং গন্তব্যের অবস্থান (r₂) থেকে GPS মুহূর্তেই সরণ ভেক্টর (Δr) ও সঠিক দিক হিসাব করে পথ নির্দেশ করে।',
    },
    {
      icon: Compass,
      title: 'গেম ডেভেলপমেন্ট ও রোবোটিক্স',
      tag: 'একক ভেক্টর â',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'ভিডিও গেমের ক্যারেক্টার চলাচল এবং রোবটিক হাতকে নির্দিষ্ট কোণে ঘোরানোর জন্য প্রতি ফ্রেমে একক দিকনির্দেশক ভেক্টর ও স্থানাঙ্ক হিসাব করা হয়।',
    },
    {
      icon: MoveRight,
      title: 'ক্রীড়া ও বলের গতিপথ বিশ্লেষণ',
      tag: 'ত্রিভুজ ও বহুভুজ সূত্র',
      accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      desc: 'ক্রিকেটে ফিল্ডারের থ্রো বা ফুটবলের পাসিংয়ে একাধিক গতির ভেক্টর যোগ করে বলটি ঠিক কোথায় নামবে তা বিশ্লেষণ করা হয়।',
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {apps.map((app) => {
        const Icon = app.icon;
        return (
          <div key={app.title} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${app.accent}`}>
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400">{app.tag}</p>
            <h3 className="font-display mt-0.5 text-base font-bold text-slate-900 dark:text-slate-50">{app.title}</h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-sm">{app.desc}</p>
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
