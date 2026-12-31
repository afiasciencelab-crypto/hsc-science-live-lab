import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Gauge,
  Hammer,
  Plus,
  Sun,
  Target,
  Trash2,
  Trophy,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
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

function DotProductCanvas({ magA, magB, thetaDeg, onDragA, onDragB, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const dragRef = useRef(null);
  const geomRef = useRef({ ox: 140, oy: 185, scale: 9 });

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

    if (Math.hypot(pos.x - bx, pos.y - by) < 28) {
      dragRef.current = 'B';
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } else if (Math.hypot(pos.x - ax, pos.y - ay) < 28) {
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
      const h = Math.max(245, Math.round(rect.height));

      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const scale = Math.min(w / 44, h / 28);
      const ox = w * 0.45;
      const oy = h * 0.78;
      geomRef.current = { ox, oy, scale };

      const drawArrow = (x1, y1, x2, y2, color, width = 3, label = '', lx = 0, ly = 0) => {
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
          ctx.font = '700 11px "IBM Plex Mono", "Hind Siliguri", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, (x1 + x2) * 0.5 + lx, (y1 + y2) * 0.5 + ly);
        }
        ctx.restore();
      };

      ctx.save();
      ctx.scale(dpr, dpr);

      // Background
      ctx.fillStyle = isDark ? '#0f172a' : '#f8fafc';
      ctx.fillRect(0, 0, w, h);

      // Grid
      const step = 4 * scale;
      ctx.strokeStyle = isDark ? 'rgba(51,65,85,0.45)' : 'rgba(203,213,225,0.65)';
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

      // Extended line of action for A (for obtuse projections)
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.35)' : 'rgba(100,116,139,0.4)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(16, oy);
      ctx.lineTo(w - 16, oy);
      ctx.stroke();
      ctx.restore();

      const theta = thetaDeg * DEG;
      const aTip = { x: ox + magA * scale, y: oy };
      const bTip = { x: ox + magB * Math.cos(theta) * scale, y: oy - magB * Math.sin(theta) * scale };
      const projBVal = magB * Math.cos(theta);
      const projAVal = magA * Math.cos(theta);

      // Projection foot of B on line of A
      const projBOnA = { x: ox + projBVal * scale, y: oy };

      // Projection foot of A on line of B
      const bUnitX = Math.cos(theta);
      const bUnitY = -Math.sin(theta);
      const projAOnB = {
        x: ox + projAVal * scale * bUnitX,
        y: oy + projAVal * scale * bUnitY,
      };

      // Highlight shadow bar of B on A
      const isZero = Math.abs(thetaDeg - 90) <= 0.6;
      const isPos = thetaDeg < 90 - 0.6;
      const projColor = isZero ? '#f59e0b' : isPos ? '#10b981' : '#f43f5e';

      if (Math.abs(projBVal) > 0.1) {
        ctx.strokeStyle = projColor;
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.globalAlpha = 0.35;
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(projBOnA.x, projBOnA.y);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // Perpendicular drop line: B -> A
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = projColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(bTip.x, bTip.y);
      ctx.lineTo(projBOnA.x, projBOnA.y);
      ctx.stroke();

      // Perpendicular drop line: A -> B (subtle violet)
      ctx.strokeStyle = isDark ? 'rgba(167,139,250,0.65)' : 'rgba(109,40,217,0.5)';
      ctx.beginPath();
      ctx.moveTo(aTip.x, aTip.y);
      ctx.lineTo(projAOnB.x, projAOnB.y);
      ctx.stroke();
      ctx.restore();

      // Right-angle square marker at foot of B on A
      const sq = 7;
      const dirX = bTip.x >= ox ? -sq : sq;
      if (Math.abs(bTip.y - oy) > 14 && !isZero) {
        ctx.strokeStyle = projColor;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(projBOnA.x + dirX, oy);
        ctx.lineTo(projBOnA.x + dirX, oy - sq);
        ctx.lineTo(projBOnA.x, oy - sq);
        ctx.stroke();
      } else if (isZero) {
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 1.8;
        ctx.strokeRect(ox, oy - 12, 12, 12);
      }

      // Angle arc θ
      if (thetaDeg > 4) {
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(ox, oy, 26, -theta, 0, false);
        ctx.stroke();
        ctx.fillStyle = isDark ? '#fcd34d' : '#b45309';
        ctx.font = '700 10.5px "IBM Plex Mono", sans-serif';
        ctx.fillText(`θ=${thetaDeg}°`, ox + 34 * Math.cos(theta * 0.5), oy - 34 * Math.sin(theta * 0.5));
      }

      // Label B cos θ along X axis
      if (Math.abs(projBVal) > 1.2) {
        ctx.fillStyle = projColor;
        ctx.font = '700 10.5px "IBM Plex Mono", "Hind Siliguri", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`B cosθ = ${formatNum(projBVal, 1)}`, (ox + projBOnA.x) * 0.5, oy + 19);
      }

      // Label A cos θ near line B
      if (Math.abs(projAVal) > 1.5 && !isZero) {
        ctx.fillStyle = isDark ? '#c4b5fd' : '#6d28d9';
        ctx.font = '700 10px "IBM Plex Mono", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`A cosθ=${formatNum(projAVal, 1)}`, projAOnB.x + (thetaDeg < 90 ? 28 : -32), projAOnB.y - 6);
      }

      // Vectors A & B
      drawArrow(ctx, ox, oy, aTip.x, aTip.y, '#0ea5e9', 3.2, `A (${magA})`, 0, -14);
      drawArrow(ctx, ox, oy, bTip.x, bTip.y, '#10b981', 3.2, `B (${magB})`, thetaDeg < 90 ? -18 : 18, -10);

      // Origin & drag handles
      const drawKnob = (pt, fill) => {
        ctx.fillStyle = fill;
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      };
      drawKnob({ x: ox, y: oy }, isDark ? '#94a3b8' : '#334155');
      drawKnob(aTip, '#0284c7');
      drawKnob(bTip, '#059669');

      ctx.fillStyle = isDark ? '#cbd5e1' : '#334155';
      ctx.font = '700 10px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('A বা B এর তীরের মাথা সরাসরি টেনে সরান', 10, 16);

      ctx.restore();
    };

    draw();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(draw) : null;
    if (ro) ro.observe(wrapper);
    return () => {
      if (ro) ro.disconnect();
    };
  }, [magA, magB, thetaDeg, isDark]);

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
        className="block h-full w-full cursor-grab touch-none active:cursor-grabbing"
        aria-label="ভেক্টরের স্কেলার (ডট) গুণন সিমুলেশন"
      />
    </div>
  );
}

function SimulationTab() {
  const isDark = useIsDarkMode();
  const [magA, setMagA] = useState(12);
  const [magB, setMagB] = useState(10);
  const [thetaDeg, setThetaDeg] = useState(50);

  const cosVal = Math.cos(thetaDeg * DEG);
  const dot = magA * magB * cosVal;
  const projB = magB * cosVal;
  const projA = magA * cosVal;

  const isZero = Math.abs(thetaDeg - 90) <= 0.6;
  const isPos = thetaDeg < 90 - 0.6;
  const challengeSolved = magA === 10 && magB === 8 && isZero;

  const loadChallenge = () => {
    setMagA(10);
    setMagB(8);
    setThetaDeg(40);
  };

  const readouts = [
    {
      label: 'ডট গুণন (A·B)',
      value: isZero ? '0' : formatNum(dot, 2),
      unit: '',
      toneClass: isZero
        ? 'text-amber-600 dark:text-amber-400'
        : isPos
          ? 'text-emerald-600 dark:text-emerald-400'
          : 'text-rose-600 dark:text-rose-400',
    },
    {
      label: 'A-তে B এর অভিক্ষেপ',
      value: isZero ? '0' : formatNum(projB, 2),
      unit: '',
      toneClass: 'text-sky-600 dark:text-sky-400',
    },
    {
      label: 'B-তে A এর অভিক্ষেপ',
      value: isZero ? '0' : formatNum(projA, 2),
      unit: '',
      toneClass: 'text-violet-600 dark:text-violet-400',
    },
    {
      label: 'cos θ',
      value: isZero ? '0' : formatNum(cosVal, 3),
      unit: '',
      toneClass: 'text-slate-700 dark:text-slate-200',
    },
  ];

  return (
    <div className="space-y-4">
      <GuidedBanner text="ক্যানভাসে A বা B ভেক্টরের তীরের মাথা টেনে কোণ θ পরিবর্তন করুন। লম্ব অভিক্ষেপ রেখা (B cosθ) দেখে বোঝা যাবে ডট গুণন ধনাত্মক, শূন্য নাকি ঋণাত্মক!" />

      <div className="space-y-3">
        <DotProductCanvas
          magA={magA}
          magB={magB}
          thetaDeg={thetaDeg}
          onDragA={setMagA}
          onDragB={(b, th) => {
            setMagB(b);
            setThetaDeg(th);
          }}
          isDark={isDark}
        />

        <div
          className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold sm:text-sm ${
            isZero
              ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/35 dark:text-amber-200'
              : isPos
                ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/35 dark:text-emerald-200'
                : 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800/70 dark:bg-rose-950/35 dark:text-rose-200'
          }`}
        >
          <span>
            {isZero
              ? 'লম্ব ভেক্টর: ডট গুণন শূন্য!'
              : isPos
                ? `ধনাত্মক ডট গুণন (θ = ${thetaDeg}° < 90°)`
                : `ঋণাত্মক ডট গুণন (θ = ${thetaDeg}° > 90°)`}
          </span>
          <span className="font-mono">A·B = {isZero ? '0' : formatNum(dot, 2)}</span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {readouts.map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-center dark:border-slate-700 dark:bg-slate-800/80"
            >
              <p className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {item.label}
              </p>
              <p className={`mt-0.5 font-mono text-sm font-bold tabular-nums sm:text-base ${item.toneClass}`}>
                {item.value}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap gap-1.5">
          {[
            { label: 'θ=0° (সর্বোচ্চ +AB)', th: 0 },
            { label: 'θ=60° (অর্ধেক)', th: 60 },
            { label: 'θ=90° (লম্ব = 0)', th: 90 },
            { label: 'θ=180° (সর্বনিম্ন −AB)', th: 180 },
          ].map((pr) => (
            <button
              key={pr.label}
              type="button"
              onClick={() => setThetaDeg(pr.th)}
              className="min-h-[36px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-sky-50 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {pr.label}
            </button>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>ভেক্টর মান |A|</span>
              <span className="font-mono text-sky-600 dark:text-sky-400">{magA}</span>
            </div>
            <input type="range" min={1} max={20} step={1} value={magA} onChange={(e) => setMagA(Number(e.target.value))} className="h-2.5 w-full cursor-pointer accent-sky-600" />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>ভেক্টর মান |B|</span>
              <span className="font-mono text-emerald-600 dark:text-emerald-400">{magB}</span>
            </div>
            <input type="range" min={1} max={20} step={1} value={magB} onChange={(e) => setMagB(Number(e.target.value))} className="h-2.5 w-full cursor-pointer accent-emerald-600" />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>মধ্যবর্তী কোণ (θ)</span>
              <span className="font-mono text-amber-600 dark:text-amber-400">{thetaDeg}°</span>
            </div>
            <input type="range" min={0} max={180} step={1} value={thetaDeg} onChange={(e) => setThetaDeg(Number(e.target.value))} className="h-2.5 w-full cursor-pointer accent-amber-500" />
          </label>
        </div>

        <FormulaRenderer
          latex={`\\vec{A}\\cdot\\vec{B} = (${magA})(${magB})\\cos(${thetaDeg}^\\circ) = ${isZero ? '0' : formatNum(dot, 2)}`}
          label="তাৎক্ষণিক ডট গুণফল"
          className="py-2"
        />
      </div>

      <div
        className={`flex flex-col gap-2.5 rounded-2xl border p-3.5 text-xs sm:flex-row sm:items-center sm:justify-between sm:text-sm ${
          challengeSolved
            ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/35 dark:text-emerald-200'
            : 'border-amber-200 bg-amber-50/75 text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/25 dark:text-amber-200'
        }`}
      >
        <div className="flex items-start gap-2.5">
          {challengeSolved ? (
            <Trophy className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <Target className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          )}
          <div>
            <p className="font-bold">
              {challengeSolved ? 'অভিনন্দন! লম্ব শর্ত প্রমাণিত (A·B = 0) ✓' : 'মিনি ল্যাব চ্যালেঞ্জ:'}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed">
              <strong>|A| = 10</strong> এবং <strong>|B| = 8</strong> রেখে এমন কোণে সাজান যেন <strong>A·B = 0</strong> (লম্ব ভেক্টর) হয়!
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={loadChallenge}
          className="min-h-[38px] shrink-0 rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-200"
        >
          চ্যালেঞ্জ লোড করুন
        </button>
      </div>
    </div>
  );
}

function DerivationTab() {
  const steps = [
    {
      num: '১',
      title: 'স্কেলার (ডট) গুণনের সংজ্ঞা',
      desc: 'দুটি ভেক্টর A ও B এর মান এবং তাদের মধ্যবর্তী কোণের কোসাইনের গুণফলকে ডট গুণন বলে। এর ফলাফল একটি স্কেলার রাশি।',
      latex: '\\vec{A}\\cdot\\vec{B} = |\\vec{A}||\\vec{B}|\\cos\\theta = AB\\cos\\theta',
    },
    {
      num: '২',
      title: 'উপাংশের মাধ্যমে ডট গুণন',
      desc: 'একক ভেক্টর i·i = j·j = k·k = 1 এবং i·j = j·k = k·i = 0 হওয়ায়:',
      latex: '\\vec{A}\\cdot\\vec{B} = A_x B_x + A_y B_y + A_z B_z',
    },
    {
      num: '৩',
      title: 'লম্ব অভিক্ষেপ ও কোণ নির্ণয়',
      desc: 'A এর দিকে B এর লম্ব অভিক্ষেপ B cosθ এবং দুটি ভেক্টরের মধ্যবর্তী কোণ θ বের করার সূত্র:',
      latex: 'B\\cos\\theta = \\frac{\\vec{A}\\cdot\\vec{B}}{A} | \\theta = \\cos^{-1}\\left(\\frac{\\vec{A}\\cdot\\vec{B}}{AB}\\right)',
    },
    {
      num: '৪',
      title: 'পরস্পর লম্ব হওয়ার শর্ত',
      desc: 'দুটি অশূন্য ভেক্টর পরস্পর লম্ব (θ = 90°) হলে cos 90° = 0 হওয়ায় ডট গুণফল শূন্য হয়।',
      latex: '\\vec{A} \\perp \\vec{B} \\iff \\vec{A}\\cdot\\vec{B} = 0',
    },
  ];

  return (
    <div className="space-y-3">
      <FormulaRenderer latex="\vec{A}\cdot\vec{B} = AB\cos\theta = A_xB_x + A_yB_y + A_zB_z" label="ডট গুণনের মূল সূত্র" />
      <div className="space-y-3">
        {steps.map((s) => (
          <div key={s.num} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-2 flex items-center gap-2">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-sky-100 text-xs font-bold text-sky-800 dark:bg-sky-500/20 dark:text-sky-200">{s.num}</span>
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
      q: 'বল ও সরণ ভেক্টর হলেও কৃতকাজ স্কেলার রাশি হয় কেন?',
      a: 'কৃতকাজ W = F·s = Fs cosθ হলো বল ও সরণের ডট গুণন। এটি কেবল সরণের দিকে বলের কার্যকর অংশ কতটুকু কাজ করেছে তার পরিমাণ নির্দেশ করে; কাজের কোনো নির্দিষ্ট দিক না থাকায় এটি একটি স্কেলার রাশি।',
    },
    {
      q: 'ডট গুণন ঋণাত্মক হলে বাস্তবে কী বোঝায়?',
      a: 'কোণ θ > 90° হলে cosθ ঋণাত্মক হয়, ফলে A·B < 0। যেমন ঘর্ষণ বল গতির বিপরীতে কাজ করে বলে ঘর্ষণজনিত কৃতকাজ ঋণাত্মক হয়—যা বস্তু থেকে শক্তি শোষণ বা হ্রাস বোঝায়।',
    },
    {
      q: 'একটি ভেক্টর লম্ব হলে ডট গুণন শূন্য হয় কেন?',
      a: 'লম্ব (90°) অবস্থায় B ভেক্টরের A বরাবর কোনো ছায়া বা অভিক্ষেপ থাকে না (B cos 90° = 0)। ঠিক এজন্যই বৃত্তাকার পথে ঘূর্ণনরত বস্তুর কেন্দ্রমুখী বল সরণের ওপর কোনো কাজ করে না।',
    },
  ];

  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div key={item.q} className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <button type="button" onClick={() => setOpenIdx(isOpen ? -1 : idx)} aria-expanded={isOpen} className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-xs font-bold text-slate-900 hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-slate-800/70 sm:text-sm">
              <span>{item.q}</span>
              {isOpen ? <ChevronDown className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" /> : <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />}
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
  const isDark = useIsDarkMode();
  const aFixed = 10;
  const bFixed = 8;
  const [theta, setTheta] = useState(60);
  const [rows, setRows] = useState(() =>
    [0, 60, 90, 120, 180].map((t, i) => ({
      id: i + 1,
      theta: t,
      val: aFixed * bFixed * Math.cos(t * DEG),
    }))
  );

  const curVal = aFixed * bFixed * Math.cos(theta * DEG);
  const addReading = () => {
    setRows((prev) =>
      [...prev.filter((r) => r.theta !== theta), { id: Date.now(), theta, val: curVal }].sort(
        (x, y) => x.theta - y.theta
      )
    );
  };

  const svgW = 460;
  const svgH = 220;
  const padL = 48;
  const padR = 16;
  const padT = 18;
  const padB = 36;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const mapX = (t) => padL + (t / 180) * plotW;
  const mapY = (v) => padT + plotH * 0.5 - (v / 85) * (plotH * 0.48);

  const curvePts = Array.from({ length: 37 }, (_, i) => {
    const t = i * 5;
    return `${mapX(t)},${mapY(aFixed * bFixed * Math.cos(t * DEG))}`;
  }).join(' ');

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <PracticalStepHeader step={1} title="কোণ θ পরিবর্তন করে AB cosθ রেকর্ড করুন" hint={`স্থির মান: A = ${aFixed}, B = ${bFixed}`} />
        <label className="block max-w-md space-y-1">
          <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
            <span>কোণ (θ)</span>
            <span className="font-mono text-sky-600 dark:text-sky-400">{theta}° → A·B = {formatNum(curVal, 2)}</span>
          </div>
          <input type="range" min={0} max={180} step={15} value={theta} onChange={(e) => setTheta(Number(e.target.value))} className="h-2.5 w-full cursor-pointer accent-sky-600" />
        </label>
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
        <PracticalStepHeader step={2} title="পর্যবেক্ষণ ছক (θ, AB cosθ)" hint={`মোট ${toBengaliNumber(rows.length)}টি রিডিং`} />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[300px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400">
                <th className="py-2 pr-2">#</th>
                <th className="py-2 pr-2">কোণ θ (°)</th>
                <th className="py-2 pr-2">AB cosθ</th>
                <th className="py-2 text-right">মুছুন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums dark:divide-slate-800">
              {rows.map((r, i) => (
                <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                  <td className="py-2 pr-2">{i + 1}</td>
                  <td className="py-2 pr-2 font-bold text-amber-600 dark:text-amber-400">{r.theta}°</td>
                  <td className={`py-2 pr-2 font-bold ${Math.abs(r.val) < 0.1 ? 'text-amber-600 dark:text-amber-400' : r.val > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    {Math.abs(r.val) < 0.1 ? '0' : formatNum(r.val, 2)}
                  </td>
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
        <PracticalStepHeader step={3} title="θ বনাম AB cosθ (কোসাইন লেখচিত্র)" hint="θ = 90° বিন্দুতে রেখাটি শূন্য অক্ষ ছেদ করে।" />
        <div className="overflow-x-auto">
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="h-auto w-full min-w-[300px]">
            {[-80, -40, 0, 40, 80].map((v) => (
              <g key={v}>
                <line x1={padL} y1={mapY(v)} x2={svgW - padR} y2={mapY(v)} stroke={v === 0 ? (isDark ? '#64748b' : '#94a3b8') : isDark ? '#334155' : '#e2e8f0'} />
                <text x={padL - 6} y={mapY(v) + 3} textAnchor="end" fontSize="9" fill={isDark ? '#94a3b8' : '#64748b'}>{v}</text>
              </g>
            ))}
            {[0, 45, 90, 135, 180].map((t) => (
              <text key={t} x={mapX(t)} y={padT + plotH + 14} textAnchor="middle" fontSize="9" fill={isDark ? '#94a3b8' : '#64748b'}>{t}°</text>
            ))}
            <polyline fill="none" stroke="#10b981" strokeWidth="2.2" strokeDasharray="5 4" points={curvePts} />
            {rows.map((r) => (
              <circle key={r.id} cx={mapX(r.theta)} cy={mapY(r.val)} r="4.5" fill="#f43f5e" stroke={isDark ? '#0f172a' : '#fff'} strokeWidth="1.5" />
            ))}
            <text x={padL + plotW / 2} y={svgH - 4} textAnchor="middle" fontSize="10" fontWeight="600" fill={isDark ? '#e2e8f0' : '#1e293b'}>কোণ θ (°)</text>
          </svg>
        </div>
      </div>
    </div>
  );
}

function ApplicationTab() {
  const apps = [
    {
      icon: Hammer,
      title: 'যান্ত্রিক কৃতকাজ (W = F·s)',
      tag: 'বল ও সরণ',
      accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'বস্তুর ওপর তির্যকভাবে বল প্রয়োগ করলে কেবল সরণের দিকের উপাংশ F cosθ কাজ করে; তাই W = F·s একটি ডট গুণফল।',
    },
    {
      icon: Sun,
      title: 'তড়িৎ ও চৌম্বক ফ্লাক্স (Φ = E·A)',
      tag: 'তড়িৎচৌম্বকত্ব',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'সৌর প্যানেল সূর্যের আলোর দিকে লম্ব করে বসালে (θ = 0°) সর্বোচ্চ শক্তি পাওয়া যায়, কারণ ফ্লাক্স E এবং ক্ষেত্র ভেক্টর A এর ডট গুণন।',
    },
    {
      icon: Gauge,
      title: 'তাৎক্ষণিক ক্ষমতা (P = F·v)',
      tag: 'গতিবিদ্যা',
      accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      desc: 'ইঞ্জিন বা মোটরের তাৎক্ষণিক ক্ষমতা প্রযুক্ত বল F এবং বেগ v এর স্কেলার গুণফলের মাধ্যমে নির্ণয় করা হয়।',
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

export function DotProductLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
