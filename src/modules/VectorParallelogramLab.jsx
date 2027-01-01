import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  CloudRain,
  Compass,
  Plane,
  Plus,
  Ship,
  Target,
  Trash2,
  Trophy,
  Wand2,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { StickyCanvasShell } from '../components/StickyCanvasShell';
import { ReverseSolverModal } from '../components/ReverseSolverModal';
import { useProgress } from '../context/ProgressContext';
import { toBengaliNumber } from '../data/subjects';

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;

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

function calcParallelogram(P, Q, alphaDeg, mode) {
  const alpha = alphaDeg * DEG;
  const effQ = mode === 'sub' ? -Q : Q;
  const rx = P + effQ * Math.cos(alpha);
  const ry = effQ * Math.sin(alpha);
  const R = Math.hypot(rx, ry);
  const thetaDeg = R > 1e-6 ? Math.atan2(ry, rx) * RAD : 0;
  return { R, rx, ry, thetaDeg };
}

function ParallelogramCanvas({ P, Q, alphaDeg, mode, onDragQ, onDragP, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const dragRef = useRef(null);
  const geomRef = useRef({ ox: 120, oy: 180, scale: 3.2 });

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
    const px = ox + P * scale;
    const py = oy;
    const qx = ox + Q * Math.cos(alphaDeg * DEG) * scale;
    const qy = oy - Q * Math.sin(alphaDeg * DEG) * scale;

    if (Math.hypot(pos.x - qx, pos.y - qy) < 28) {
      dragRef.current = 'Q';
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } else if (Math.hypot(pos.x - px, pos.y - py) < 28) {
      dragRef.current = 'P';
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current) return;
    const pos = getCoord(e);
    if (!pos) return;
    const { ox, oy, scale } = geomRef.current;
    if (dragRef.current === 'P') {
      const nextP = Math.max(1, Math.min(50, Math.round((pos.x - ox) / scale)));
      onDragP(nextP);
    } else {
      const dx = (pos.x - ox) / scale;
      const dy = (oy - pos.y) / scale;
      const nextQ = Math.max(1, Math.min(50, Math.round(Math.hypot(dx, dy))));
      let nextAlpha = Math.round(Math.atan2(Math.max(0, dy), dx) * RAD);
      nextAlpha = Math.max(0, Math.min(180, nextAlpha));
      onDragQ(nextQ, nextAlpha);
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
      const w = Math.max(280, Math.round(rect.width));
      const h = Math.max(190, Math.round(rect.height));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const alpha = alphaDeg * DEG;
      const effCos = (mode === 'sub' ? -Q : Q) * Math.cos(alpha);
      const effSin = (mode === 'sub' ? -Q : Q) * Math.sin(alpha);
      const samplePts = [
        { x: 0, y: 0 },
        { x: P, y: 0 },
        { x: Q * Math.cos(alpha), y: -Q * Math.sin(alpha) },
        { x: P + effCos, y: -effSin },
      ];
      if (mode === 'sub') {
        samplePts.push({ x: -Q * Math.cos(alpha), y: Q * Math.sin(alpha) });
      }
      const minVX = Math.min(...samplePts.map((pt) => pt.x));
      const maxVX = Math.max(...samplePts.map((pt) => pt.x));
      const minVY = Math.min(...samplePts.map((pt) => pt.y));
      const maxVY = Math.max(...samplePts.map((pt) => pt.y));
      const padX = 28;
      const padTop = 28;
      const padBot = 22;
      const usableW = Math.max(180, w - padX * 2);
      const usableH = Math.max(110, h - padTop - padBot);
      const spanX = Math.max(58, maxVX - minVX);
      const spanY = Math.max(44, maxVY - minVY);
      const scale = Math.min(usableW / spanX, usableH / spanY);
      const ox = padX + usableW * 0.5 - ((minVX + maxVX) * 0.5) * scale;
      const oy = padTop + usableH * 0.5 - ((minVY + maxVY) * 0.5) * scale;
      geomRef.current = { ox, oy, scale };

      const drawArrow = (targetCtx, x1, y1, x2, y2, color, width = 3, dashed = false, label = '') => {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.hypot(dx, dy);
        if (len < 3) return;
        const ang = Math.atan2(dy, dx);
        const head = Math.min(11, Math.max(7, len * 0.22));
        targetCtx.save();
        targetCtx.strokeStyle = color;
        targetCtx.fillStyle = color;
        targetCtx.lineWidth = width;
        targetCtx.lineCap = 'round';
        if (dashed) targetCtx.setLineDash([5, 4]);
        targetCtx.beginPath();
        targetCtx.moveTo(x1, y1);
        targetCtx.lineTo(x2 - Math.cos(ang) * head * 0.65, y2 - Math.sin(ang) * head * 0.65);
        targetCtx.stroke();
        targetCtx.setLineDash([]);

        targetCtx.beginPath();
        targetCtx.moveTo(x2, y2);
        targetCtx.lineTo(x2 - head * Math.cos(ang - Math.PI / 6.5), y2 - head * Math.sin(ang - Math.PI / 6.5));
        targetCtx.lineTo(x2 - head * Math.cos(ang + Math.PI / 6.5), y2 - head * Math.sin(ang + Math.PI / 6.5));
        targetCtx.closePath();
        targetCtx.fill();

        if (label) {
          targetCtx.font = '700 11px "IBM Plex Mono", "Noto Sans Bengali", sans-serif';
          targetCtx.textAlign = 'center';
          targetCtx.textBaseline = 'middle';
          targetCtx.fillText(label, (x1 + x2) * 0.5 - Math.sin(ang) * 14, (y1 + y2) * 0.5 + Math.cos(ang) * 14);
        }
        targetCtx.restore();
      };

      ctx.save();
      ctx.scale(dpr, dpr);

      ctx.fillStyle = isDark ? '#0f172a' : '#f8fafc';
      ctx.fillRect(0, 0, w, h);

      // Grid lines
      const step = 10 * scale;
      ctx.strokeStyle = isDark ? 'rgba(51,65,85,0.45)' : 'rgba(203,213,225,0.7)';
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

      const pTip = { x: ox + P * scale, y: oy };
      const qTip = { x: ox + Q * Math.cos(alpha) * scale, y: oy - Q * Math.sin(alpha) * scale };
      const negQTip = { x: ox - Q * Math.cos(alpha) * scale, y: oy + Q * Math.sin(alpha) * scale };
      const activeQTip = mode === 'sub' ? negQTip : qTip;
      const rTip = {
        x: ox + (P + effCos) * scale,
        y: oy - effSin * scale,
      };

      // Parallelogram shaded region
      ctx.save();
      ctx.fillStyle = mode === 'sub'
        ? isDark ? 'rgba(244,63,94,0.1)' : 'rgba(244,63,94,0.08)'
        : isDark ? 'rgba(14,165,233,0.1)' : 'rgba(14,165,233,0.08)';
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(pTip.x, pTip.y);
      ctx.lineTo(rTip.x, rTip.y);
      ctx.lineTo(activeQTip.x, activeQTip.y);
      ctx.closePath();
      ctx.fill();

      // Dashed opposite sides
      ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.5)' : 'rgba(100,116,139,0.55)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(pTip.x, pTip.y);
      ctx.lineTo(rTip.x, rTip.y);
      ctx.lineTo(activeQTip.x, activeQTip.y);
      ctx.stroke();
      ctx.restore();

      // Angle arc α
      if (alphaDeg > 4) {
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(ox, oy, 26, -alpha, 0, false);
        ctx.stroke();
        ctx.fillStyle = isDark ? '#fcd34d' : '#b45309';
        ctx.font = '700 10px "IBM Plex Mono", sans-serif';
        ctx.fillText(`α=${alphaDeg}°`, ox + 30 * Math.cos(alpha * 0.5) + 4, oy - 30 * Math.sin(alpha * 0.5));
      }

      if (mode === 'sub') {
        drawArrow(ctx, ox, oy, qTip.x, qTip.y, isDark ? 'rgba(16,185,129,0.45)' : 'rgba(16,185,129,0.5)', 2, true, 'Q');
        drawArrow(ctx, ox, oy, negQTip.x, negQTip.y, '#8b5cf6', 2.8, false, '−Q');
      } else {
        drawArrow(ctx, ox, oy, qTip.x, qTip.y, '#10b981', 3, false, 'Q');
      }

      drawArrow(ctx, ox, oy, pTip.x, pTip.y, '#0ea5e9', 3, false, 'P');
      drawArrow(ctx, ox, oy, rTip.x, rTip.y, '#f43f5e', 3.4, false, mode === 'sub' ? 'P−Q' : 'R');

      const drawKnob = (pt, color) => {
        ctx.fillStyle = color;
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      };
      drawKnob(pTip, '#0284c7');
      drawKnob(qTip, '#059669');
      ctx.fillStyle = isDark ? '#e2e8f0' : '#334155';
      ctx.beginPath();
      ctx.arc(ox, oy, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isDark ? '#cbd5e1' : '#334155';
      ctx.font = '700 10px "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('P বা Q এর তীরের মাথা টেনে সরান', 10, 16);

      ctx.restore();
    };

    draw();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(draw) : null;
    if (ro) ro.observe(wrapper);
    return () => {
      if (ro) ro.disconnect();
    };
  }, [P, Q, alphaDeg, mode, isDark]);

  return (
    <div
      ref={wrapperRef}
      className="glass-subtle sim-canvas-stage relative h-[190px] w-full overflow-hidden rounded-xl sm:h-[240px]"
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="block h-full w-full cursor-grab touch-none active:cursor-grabbing"
        aria-label="সামান্তরিক সূত্র সিমুলেশন"
      />
    </div>
  );
}

function SimulationTab() {
  const isDark = useIsDarkMode();
  const { awardQuizXp } = useProgress();
  const [mode, setMode] = useState('add'); // 'add' | 'sub'
  const [P, setP] = useState(25);
  const [Q, setQ] = useState(20);
  const [alphaDeg, setAlphaDeg] = useState(60);
  const [isSolverOpen, setIsSolverOpen] = useState(false);
  const [challengeClaimed, setChallengeClaimed] = useState(false);

  const res = useMemo(() => calcParallelogram(P, Q, alphaDeg, mode), [P, Q, alphaDeg, mode]);
  const subRes = useMemo(() => calcParallelogram(P, Q, alphaDeg, 'sub'), [P, Q, alphaDeg]);
  const rMax = P + Q;
  const rMin = Math.abs(P - Q);

  // Challenge: P = Q and α = 120° (or α = 90° and R = 10)
  const challengeSolved = (mode === 'add' && Math.abs(P - Q) <= 0.5 && Math.abs(alphaDeg - 120) <= 1) ||
                          (mode === 'add' && Math.abs(alphaDeg - 90) <= 1 && Math.abs(res.R - 10) <= 0.5);

  useEffect(() => {
    if (challengeSolved && !challengeClaimed) {
      setChallengeClaimed(true);
      awardQuizXp(); // +20 XP reward
    }
  }, [challengeSolved, challengeClaimed, awardQuizXp]);

  const addRes = useMemo(() => calcParallelogram(P, Q, alphaDeg, 'add'), [P, Q, alphaDeg]);

  // Smart Geometry Detection Badge
  const geometryBadge = useMemo(() => {
    if (mode === 'sub') {
      if (alphaDeg === 0) return 'ভেক্টর বিয়োগ (α = 0°): বিপরীতমুখী ভেক্টর, |P − Q| সর্বনিম্ন';
      if (alphaDeg === 60 && P === Q) return 'বিশেষ কেস: দুটি সমান ভেক্টর ৬০° কোণে থাকলে |P − Q| = P = Q হয়!';
      if (alphaDeg === 90) return 'সমকোণী বিয়োগ: |P − Q| = √(P² + Q²)';
      if (alphaDeg === 180) return 'সর্বোচ্চ বিয়োগফল (α = 180°): |P − Q| = P + Q';
      return `ভেক্টর বিয়োগ (P ও −Q এর মধ্যবর্তী কোণ ${180 - alphaDeg}°)`;
    }
    if (alphaDeg === 0) return 'সর্বোচ্চ লব্ধি (R = P + Q)';
    if (alphaDeg === 90) return 'আয়তক্ষেত্র (R = √(P² + Q²))';
    if (alphaDeg === 180) return 'সর্বনিম্ন লব্ধি (R = |P − Q|)';
    if (alphaDeg === 120 && P === Q) return 'বিশেষ কেস: দুটি সমান ভেক্টর ১২০° কোণে ক্রিয়া করলে R = P = Q হয়!';
    if (P === Q) return 'রম্বস! লব্ধি R কোণ α-কে সমান দুই ভাগে (θ = α/2) ভাগ করছে!';
    return `সাধারণ সামান্তরিক (α = ${alphaDeg}°)`;
  }, [alphaDeg, P, Q, mode]);

  const presets = [
    { label: 'α=0° (সর্বোচ্চ)', p: 25, q: 20, a: 0, m: 'add' },
    { label: 'α=90° (আয়তক্ষেত্র)', p: 24, q: 18, a: 90, m: 'add' },
    { label: 'α=180° (সর্বনিম্ন)', p: 30, q: 18, a: 180, m: 'add' },
    { label: 'P=Q, α=120°', p: 24, q: 24, a: 120, m: 'add' },
  ];

  return (
    <div className="space-y-4">
      {/* Mode Toggle & Reverse Solver Button */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-1 rounded-2xl bg-slate-200/80 p-1 dark:bg-slate-800/80">
          <button
            type="button"
            onClick={() => setMode('add')}
            className={`flex min-h-[40px] flex-1 items-center justify-center rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
              mode === 'add'
                ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-900 dark:text-sky-300'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            ভেক্টর যোগ (P + Q)
          </button>
          <button
            type="button"
            onClick={() => setMode('sub')}
            className={`flex min-h-[40px] flex-1 items-center justify-center rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
              mode === 'sub'
                ? 'bg-white text-rose-700 shadow-xs dark:bg-slate-900 dark:text-rose-300'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            ভেক্টর বিয়োগ (P − Q)
          </button>
        </div>

        <button
          type="button"
          onClick={() => setIsSolverOpen(true)}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:opacity-95"
        >
          <Wand2 className="h-4 w-4" />
          <span>অজানা মান বের করুন</span>
        </button>
      </div>

      <GuidedBanner
        text={
          mode === 'add'
            ? 'সামান্তরিক সূত্রে P ও Q এর মধ্যবর্তী কোণ α পরিবর্তন করে লব্ধি R এবং দিক θ রিয়েল-টাইমে পর্যবেক্ষণ করুন।'
            : 'ভেক্টর বিয়োগ মোডে Q ভেক্টরটি ১৮০° ঘুরে (−Q) হিসেবে যুক্ত হয়ে আপেক্ষিক বেগ বা বিয়োগফল (P − Q) তৈরি করে।'
        }
      />

      <StickyCanvasShell title={mode === 'sub' ? 'ভেক্টর বিয়োগ ল্যাব (P − Q)' : 'সামান্তরিক সূত্র ল্যাব (P + Q)'}>
        <ParallelogramCanvas
          P={P}
          Q={Q}
          alphaDeg={alphaDeg}
          mode={mode}
          onDragP={setP}
          onDragQ={(q, a) => {
            setQ(q);
            setAlphaDeg(a);
          }}
          isDark={isDark}
        />

        {/* Live Side-by-Side Comparison Pill & Smart Geometry Detection Badge */}
        <div className="space-y-2">
          <div className="glass-subtle flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold">
            <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-300">
              <FormulaRenderer inline latex="|\vec{P} + \vec{Q}| =" />{' '}
              <strong className="font-mono">{formatNum(addRes.R, 2)} N</strong>
            </span>
            <span className="h-4 w-px bg-slate-300 dark:bg-white/20 hidden sm:block" />
            <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-300">
              <FormulaRenderer inline latex="|\vec{P} - \vec{Q}| =" />{' '}
              <strong className="font-mono">{formatNum(subRes.R, 2)} N</strong>
            </span>
            <span className="h-4 w-px bg-slate-300 dark:bg-white/20 hidden sm:block" />
            <span className="text-amber-700 dark:text-amber-300">
              দিক θ = <strong className="font-mono">{formatNum(res.thetaDeg, 1)}°</strong>
            </span>
          </div>

          <div className="rounded-xl border border-indigo-200 bg-indigo-50/80 px-3.5 py-2 text-center text-xs font-bold text-indigo-900 dark:border-indigo-800/60 dark:bg-indigo-950/40 dark:text-indigo-200">
            {geometryBadge}
          </div>
        </div>
      </StickyCanvasShell>

      {/* Controls */}
      <div className="glass-card space-y-4 rounded-2xl p-3.5">
        <div>
          <p className="mb-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-300">
            কী হবে যদি… (দ্রুত প্রিসেট)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {presets.map((pr) => (
              <button
                key={pr.label}
                type="button"
                onClick={() => {
                  setMode(pr.m);
                  setP(pr.p);
                  setQ(pr.q);
                  setAlphaDeg(pr.a);
                }}
                className="glass-subtle min-h-[36px] rounded-lg px-3 py-1 text-xs font-bold text-slate-700 hover:bg-sky-50 hover:text-sky-700 dark:text-slate-200 dark:hover:bg-sky-900/30"
              >
                {pr.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>প্রথম বল (P)</span>
              <span className="font-mono text-sky-600 dark:text-sky-400">{P} N</span>
            </div>
            <input type="range" min={1} max={50} step={1} value={P} onChange={(e) => setP(parseInt(e.target.value, 10))} className="h-2.5 w-full cursor-pointer accent-sky-600" />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>দ্বিতীয় বল (Q)</span>
              <span className="font-mono text-emerald-600 dark:text-emerald-400">{Q} N</span>
            </div>
            <input type="range" min={1} max={50} step={1} value={Q} onChange={(e) => setQ(parseInt(e.target.value, 10))} className="h-2.5 w-full cursor-pointer accent-emerald-600" />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>মধ্যবর্তী কোণ (α)</span>
              <span className="font-mono text-amber-600 dark:text-amber-400">{alphaDeg}°</span>
            </div>
            <input type="range" min={0} max={180} step={1} value={alphaDeg} onChange={(e) => setAlphaDeg(parseInt(e.target.value, 10))} className="h-2.5 w-full cursor-pointer accent-amber-500" />
          </label>
        </div>
      </div>

      {/* Mini Challenge */}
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
        <div>
          <p className="font-bold">
            {challengeSolved ? 'চ্যালেঞ্জ সফল! (+20 XP অর্জিত)' : 'মিনি ল্যাব চ্যালেঞ্জ:'}
          </p>
          <p className="mt-0.5 text-xs leading-relaxed">
            ১) P ও Q সমান রেখে কোণ <strong>α = 120°</strong> সেট করো (অথবা α = 90° রেখে লব্ধি 10 N করো)। বর্তমান লব্ধি: <strong>{formatNum(res.R, 2)} N</strong>।
          </p>
        </div>
      </div>

      <ReverseSolverModal
        isOpen={isSolverOpen}
        onClose={() => setIsSolverOpen(false)}
        initialSolverId="parallelogram-law"
      />
    </div>
  );
}

function DerivationTab() {
  const steps = [
    {
      num: '১',
      title: 'সামান্তরিক সূত্রের মূল প্রতিপাদন',
      desc: 'P ও Q ভেক্টরদ্বয়ের মধ্যবর্তী কোণ α হলে লব্ধির মান নির্ণয়ের সমীকরণ:',
      latex: 'R = \\sqrt{P^2 + Q^2 + 2PQ\\cos\\alpha}',
    },
    {
      num: '২',
      title: 'লব্ধির দিক (θ) নির্ণয়',
      desc: 'P ভেক্টরের সাথে লব্ধি R যে কোণ উৎপন্ন করে:',
      latex: '\\tan\\theta = \\frac{Q\\sin\\alpha}{P + Q\\cos\\alpha}',
    },
    {
      num: '৩',
      title: 'ভেক্টর বিয়োগ (P − Q)',
      desc: 'বিয়োগফলের মান নির্ণয়ে কোণ α এর পরিবর্তে (180° − α) ব্যবহার করা হয়:',
      latex: '|\\vec{P} - \\vec{Q}| = \\sqrt{P^2 + Q^2 - 2PQ\\cos\\alpha}',
    },
  ];

  return (
    <div className="space-y-3">
      <FormulaRenderer
        latex="R = \sqrt{P^2 + Q^2 + 2PQ\cos\alpha} | |\vec{P} - \vec{Q}| = \sqrt{P^2 + Q^2 - 2PQ\cos\alpha}"
        label="সামান্তরিক সূত্র ও বিয়োগ সূত্র"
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
      q: 'দুটি সমান ভেক্টর ১২০° কোণে ক্রিয়া করলে লব্ধি একটির সমান হয় কেন?',
      a: 'P = Q এবং α = 120° বসালে R = √(P² + P² + 2P² cos120°) = √(2P² − P²) = P হয়। অর্থাৎ লব্ধি বল দুটির ঠিক সমান থাকে।',
    },
    {
      q: 'ভেক্টর বিয়োগে −Q কেন নেওয়া হয়?',
      a: 'ভেক্টরের ক্ষেত্রে সরাসরি বিয়োগের সরাসরি জ্যামিতিক নিয়ম নেই। তাই Q ভেক্টরের বিপরীত দিক (−Q) নিয়ে প্রথম ভেক্টরের সাথে যোগ করলেই নির্ভুল ভেক্টর বিয়োগ বা আপেক্ষিক বেগ পাওয়া যায়।',
    },
    {
      q: 'লব্ধি বড় ভেক্টরের দিকে বেশি ঝুঁকে থাকে কেন?',
      a: 'যে বলের মান বেশি, তার প্রভাব সামান্তরিকের বাহুতে বেশি থাকায় লব্ধি কর্ণটি বড় বলের কাছাকাছি অবস্থান করে এবং ছোট কোণ তৈরি করে।',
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
  const isDark = useIsDarkMode();
  const [pVal] = useState(20);
  const [qVal] = useState(15);
  const [alpha, setAlpha] = useState(60);
  const [rows, setRows] = useState(() => [
    { id: 1, a: 0, ...calcParallelogram(20, 15, 0, 'add') },
    { id: 2, a: 90, ...calcParallelogram(20, 15, 90, 'add') },
    { id: 3, a: 180, ...calcParallelogram(20, 15, 180, 'add') },
  ]);

  const addReading = () => {
    const r = calcParallelogram(pVal, qVal, alpha, 'add');
    const subR = calcParallelogram(pVal, qVal, alpha, 'sub');
    setRows((prev) => [...prev.filter((x) => x.a !== alpha), { id: Date.now(), a: alpha, ...r, subR: subR.R }].sort((a, b) => a.a - b.a));
  };

  const svgW = 460;
  const svgH = 210;
  const padL = 46;
  const padR = 16;
  const padT = 16;
  const padB = 36;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const mapX = (a) => padL + (a / 180) * plotW;
  const mapY = (r) => padT + plotH - (r / 40) * plotH;

  const theoryPts = Array.from({ length: 37 }, (_, i) => {
    const a = i * 5;
    return `${mapX(a)},${mapY(calcParallelogram(pVal, qVal, a, 'add').R)}`;
  }).join(' ');

  return (
    <div className="space-y-4">
      <div className="glass-card rounded-2xl p-3.5">
        <PracticalStepHeader step={1} title="কোণ α পরিবর্তন করে লব্ধি R রেকর্ড করুন" hint={`স্থির বল: P = ${pVal} N, Q = ${qVal} N`} />
        <label className="block max-w-md space-y-1">
          <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
            <span>মধ্যবর্তী কোণ (α)</span>
            <span className="font-mono text-amber-600 dark:text-amber-400">{alpha}° → R = {formatNum(calcParallelogram(pVal, qVal, alpha, 'add').R, 2)} N</span>
          </div>
          <input type="range" min={0} max={180} step={15} value={alpha} onChange={(e) => setAlpha(parseInt(e.target.value, 10))} className="h-2.5 w-full cursor-pointer accent-amber-500" />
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

      <div className="glass-card rounded-2xl p-3.5">
        <PracticalStepHeader step={2} title="পর্যবেক্ষণ ছক (α, |P+Q|, |P−Q|, θ)" hint={`মোট ${toBengaliNumber(rows.length)}টি রিডিং`} />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[11px] sm:text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-700 dark:text-slate-300 dark:border-slate-700">
                <th className="px-2 py-2">#</th>
                <th className="px-2 py-2">কোণ α</th>
                <th className="px-2 py-2">|P+Q|</th>
                <th className="px-2 py-2">|P−Q|</th>
                <th className="px-2 py-2">দিক θ</th>
                <th className="px-2 py-2 text-right">মুছুন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 font-mono tabular-nums dark:divide-white/10">
              {rows.map((r, i) => (
                <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                  <td className="px-2 py-2">{i + 1}</td>
                  <td className="px-2 py-2 font-bold text-amber-600 dark:text-amber-400">{r.a}°</td>
                  <td className="px-2 py-2 font-bold text-rose-600 dark:text-rose-400">{formatNum(r.R, 2)}</td>
                  <td className="px-2 py-2 text-sky-600 dark:text-sky-400">{formatNum(r.subR ?? calcParallelogram(pVal, qVal, r.a, 'sub').R, 2)}</td>
                  <td className="px-2 py-2">{formatNum(r.thetaDeg, 1)}°</td>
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
        <PracticalStepHeader step={3} title="α বনাম লব্ধি R লেখচিত্র" hint="কোণ বৃদ্ধির সাথে লব্ধির মান হ্রাসের গ্রাফ।" />
        <div className="overflow-x-auto">
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="h-auto w-full min-w-[300px]">
            {[0, 10, 20, 30, 40].map((v) => (
              <g key={v}>
                <line x1={padL} y1={mapY(v)} x2={svgW - padR} y2={mapY(v)} stroke={isDark ? '#334155' : '#e2e8f0'} />
                <text x={padL - 5} y={mapY(v) + 3} textAnchor="end" fontSize="9" fill={isDark ? '#94a3b8' : '#64748b'}>{v}</text>
              </g>
            ))}
            {[0, 45, 90, 135, 180].map((a) => (
              <text key={a} x={mapX(a)} y={padT + plotH + 14} textAnchor="middle" fontSize="9" fill={isDark ? '#94a3b8' : '#64748b'}>{a}°</text>
            ))}
            <polyline fill="none" stroke="#f59e0b" strokeWidth="2" strokeDasharray="5 4" points={theoryPts} />
            {rows.map((r) => (
              <circle key={r.id} cx={mapX(r.a)} cy={mapY(r.R)} r="4.5" fill="#f43f5e" stroke={isDark ? '#0f172a' : '#fff'} strokeWidth="1.5" />
            ))}
            <text x={padL + plotW / 2} y={svgH - 4} textAnchor="middle" fontSize="10" fontWeight="600" fill={isDark ? '#e2e8f0' : '#1e293b'}>কোণ α (°)</text>
          </svg>
        </div>
      </div>
    </div>
  );
}

function ApplicationTab() {
  const apps = [
    {
      icon: Ship,
      title: 'টাগবোট দিয়ে জাহাজ টানা',
      tag: 'সামান্তরিক সূত্র',
      accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'বন্দরে বড় জাহাজকে দুটি টাগবোট নির্দিষ্ট কোণে টানলে জাহাজটি উভয় বলের লব্ধি বরাবর ঠিক মাঝখান দিয়ে নিরাপদে এগোয়।',
    },
    {
      icon: CloudRain,
      title: 'গুলতি ও স্লিং-শট মেকানিক্স',
      tag: 'ভেক্টর যোগ ও বল',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'গুলতির রাবারে দুই পাশের টানের লব্ধি বলের কারণে পাথর বা গুলি অত্যন্ত বেগে নির্দিষ্ট লক্ষ্যে ছুটে যায়।',
    },
    {
      icon: Plane,
      title: 'দোলনায় বলের লব্ধি বিশ্লেষণ',
      tag: 'সামান্তরিক সূত্র',
      accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      desc: 'দোলনার রশিতে টান এবং ঝুলে থাকা ওজনের ভেক্টর সাম্য ও লব্ধি বলের মাধ্যমে দোলনার গতিপথ নির্ধারিত হয়।',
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

export function VectorParallelogramLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
