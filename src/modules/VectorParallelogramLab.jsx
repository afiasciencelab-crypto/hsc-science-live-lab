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
      const h = Math.max(245, Math.round(rect.height));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const scale = Math.min(w / 108, h / 82);
      const ox = mode === 'sub' ? w * 0.42 : w * 0.36;
      const oy = mode === 'sub' ? h * 0.52 : h * 0.72;
      geomRef.current = { ox, oy, scale };

      const drawArrow = (x1, y1, x2, y2, color, width = 3, dashed = false, label = '') => {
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
          ctx.font = '700 11px "IBM Plex Mono", "Hind Siliguri", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, (x1 + x2) * 0.5 - Math.sin(ang) * 14, (y1 + y2) * 0.5 + Math.cos(ang) * 14);
        }
        ctx.restore();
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

      const alpha = alphaDeg * DEG;
      const pTip = { x: ox + P * scale, y: oy };
      const qTip = { x: ox + Q * Math.cos(alpha) * scale, y: oy - Q * Math.sin(alpha) * scale };
      const negQTip = { x: ox - Q * Math.cos(alpha) * scale, y: oy + Q * Math.sin(alpha) * scale };
      const activeQTip = mode === 'sub' ? negQTip : qTip;
      const rTip = {
        x: ox + (P + (mode === 'sub' ? -Q : Q) * Math.cos(alpha)) * scale,
        y: oy - ((mode === 'sub' ? -Q : Q) * Math.sin(alpha)) * scale,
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

      // Draw original Q as faint ghost in subtraction mode
      if (mode === 'sub') {
        drawArrow(ctx, ox, oy, qTip.x, qTip.y, isDark ? 'rgba(16,185,129,0.45)' : 'rgba(16,185,129,0.5)', 2, true, 'Q');
        drawArrow(ctx, ox, oy, negQTip.x, negQTip.y, '#8b5cf6', 2.8, false, '−Q');
      } else {
        drawArrow(ctx, ox, oy, qTip.x, qTip.y, '#10b981', 3, false, 'Q');
      }

      drawArrow(ctx, ox, oy, pTip.x, pTip.y, '#0ea5e9', 3, false, 'P');
      drawArrow(ctx, ox, oy, rTip.x, rTip.y, '#f43f5e', 3.4, false, mode === 'sub' ? 'P−Q' : 'R');

      // Draggable tips for P and Q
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

      ctx.fillStyle = isDark ? '#cbd5e1' : '#334155';
      ctx.font = '700 10px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('P বা Q এর তীরের মাথা টেনে সরান (Drag)', 10, 16);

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
      className="relative h-[250px] w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-950 sm:h-[295px]"
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="block h-full w-full cursor-grab touch-none active:cursor-grabbing"
        aria-label="সামান্তরিক সূত্র ও ভেক্টর বিয়োগ সিমুলেশন"
      />
    </div>
  );
}

function SimulationTab() {
  const isDark = useIsDarkMode();
  const [mode, setMode] = useState('add'); // 'add' | 'sub'
  const [P, setP] = useState(25);
  const [Q, setQ] = useState(20);
  const [alphaDeg, setAlphaDeg] = useState(60);

  const res = useMemo(() => calcParallelogram(P, Q, alphaDeg, mode), [P, Q, alphaDeg, mode]);
  const rMax = P + Q;
  const rMin = Math.abs(P - Q);

  const challengeSolved = mode === 'add' && Math.abs(P - Q) <= 0.5 && Math.abs(alphaDeg - 120) <= 1;

  const presets = [
    { label: 'α=0° (সর্বোচ্চ)', p: 25, q: 20, a: 0, m: 'add' },
    { label: 'α=90° (আয়তক্ষেত্র)', p: 24, q: 18, a: 90, m: 'add' },
    { label: 'α=180° (সর্বনিম্ন)', p: 30, q: 18, a: 180, m: 'add' },
    { label: 'P=Q, α=120° (R=P=Q)', p: 24, q: 24, a: 120, m: 'add' },
  ];

  const readouts = [
    { label: mode === 'sub' ? 'বিয়োগফল |P−Q|' : 'লব্ধি (R)', value: formatNum(res.R, 2), unit: 'N', toneClass: 'text-rose-600 dark:text-rose-400' },
    { label: 'দিক কোণ (θ)', value: formatNum(res.thetaDeg, 1), unit: '°', toneClass: 'text-amber-600 dark:text-amber-400' },
    { label: 'সর্বোচ্চ (P+Q)', value: `${rMax}`, unit: 'N', toneClass: 'text-emerald-600 dark:text-emerald-400' },
    { label: 'সর্বনিম্ন |P−Q|', value: `${rMin}`, unit: 'N', toneClass: 'text-sky-600 dark:text-sky-400' },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-slate-100/80 p-1.5 dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setMode('add')}
          className={`flex min-h-[42px] items-center justify-center rounded-xl px-3 py-2 text-xs font-bold transition-colors sm:text-sm ${
            mode === 'add'
              ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-800 dark:text-sky-300'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          ভেক্টর যোগ (P + Q)
        </button>
        <button
          type="button"
          onClick={() => setMode('sub')}
          className={`flex min-h-[42px] items-center justify-center rounded-xl px-3 py-2 text-xs font-bold transition-colors sm:text-sm ${
            mode === 'sub'
              ? 'bg-white text-rose-700 shadow-xs dark:bg-slate-800 dark:text-rose-300'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          বিয়োগ / আপেক্ষিক বেগ (P − Q)
        </button>
      </div>

      <GuidedBanner
        text={
          mode === 'add'
            ? 'ক্যানভাসে P বা Q এর তীরের মাথা সরাসরি টানুন অথবা নিচের স্লাইডার ও প্রিসেট বাটন ব্যবহার করে সামান্তরিক সূত্রের লব্ধি R যাচাই করুন।'
            : 'ভেক্টর বিয়োগ মানেই উল্টানো ভেক্টর যোগ (P + (−Q))! চিত্রে ড্যাশড Q এর বিপরীতে বেগুনি −Q ভেক্টরের সাথে লব্ধি দেখুন।'
        }
      />

      <div className="space-y-3">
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
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {readouts.map((item) => (
            <div key={item.label} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-center dark:border-slate-700 dark:bg-slate-800/80">
              <p className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">{item.label}</p>
              <p className={`mt-0.5 font-mono text-sm font-bold tabular-nums sm:text-base ${item.toneClass}`}>
                {item.value}
                <span className="ml-1 text-[11px] font-normal text-slate-500 dark:text-slate-400">{item.unit}</span>
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Controls immediately below Canvas */}
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <p className="mb-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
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
                className="min-h-[36px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-sky-50 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-sky-900/30"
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
            {challengeSolved ? 'অভিনন্দন! R = P = Q প্রমাণিত হয়েছে ✓' : 'মিনি চ্যালেঞ্জ:'}
          </p>
          <p className="mt-0.5 text-xs leading-relaxed">
            ভেক্টর যোগ মোডে দুটি সমান বল (<strong>P = Q</strong>) রেখে কোণ <strong>α = 120°</strong> করুন—তখন দেখবেন লব্ধির মানও বল দুটির ঠিক সমান!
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
      title: 'সামান্তরিক সূত্রের বিবৃতি',
      desc: 'কোনো বিন্দুতে α কোণে ক্রিয়াশীল P ও Q ভেক্টর দুটিকে সামান্তরিকের দুটি সন্নিহিত বাহু ধরলে কর্ণটি লব্ধি R নির্দেশ করে।',
      latex: '\\vec{R} = \\vec{P} + \\vec{Q}',
    },
    {
      num: '২',
      title: 'লব্ধির মানের সূত্র (পিথাগোরাস থেকে)',
      desc: 'কর্ণের ওপর লম্ব এঁকে সমকোণী ত্রিভুজে পিথাগোরাস প্রয়োগ করলে:',
      latex: 'R^2 = (P + Q\\cos\\alpha)^2 + (Q\\sin\\alpha)^2 \\implies R = \\sqrt{P^2 + Q^2 + 2PQ\\cos\\alpha}',
    },
    {
      num: '৩',
      title: 'লব্ধির দিক নির্ণয় (θ)',
      desc: 'P ভেক্টরের সাথে লব্ধি R এর উৎপন্ন কোণ θ হলে:',
      latex: '\\tan\\theta = \\frac{Q\\sin\\alpha}{P + Q\\cos\\alpha}',
    },
    {
      num: '৪',
      title: 'ভেক্টর বিয়োগ ও আপেক্ষিক বেগ',
      desc: 'P থেকে Q বিয়োগ করতে হলে Q কে উল্টে (−Q) যোগ করতে হয়; তখন কোণ হয় (180° − α) এবং cos(180°−α) = −cosα:',
      latex: '|\\vec{P} - \\vec{Q}| = \\sqrt{P^2 + Q^2 - 2PQ\\cos\\alpha}',
    },
    {
      num: '৫',
      title: 'বিশেষ ক্ষেত্রসমূহ',
      desc: 'α = 0° হলে সর্বোচ্চ (P+Q), α = 180° হলে সর্বনিম্ন |P−Q| এবং P = Q ও α = 120° হলে R = P = Q হয়।',
      latex: 'R_{\\max} = P+Q | R_{\\min} = |P-Q| | R_{120^\\circ} = P',
    },
  ];

  return (
    <div className="space-y-3">
      <FormulaRenderer
        latex="R = \sqrt{P^2 + Q^2 + 2PQ\cos\alpha} | \tan\theta = \frac{Q\sin\alpha}{P + Q\cos\alpha}"
        label="মূল সূত্রসমূহ"
      />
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
      q: 'ভেক্টরের যোগ সাধারণ বীজগণিতের মতো হয় না কেন?',
      a: 'সাধারণ সংখ্যায় কেবল মান থাকে, কিন্তু ভেক্টরে মান ও দিক দুটিই থাকে। দুটি বল একই দিকে (0°) কাজ করলে যোগ হয়, বিপরীত দিকে (180°) কাজ করলে বিয়োগ হয়, আর মাঝামাঝি কোণে কাজ করলে সামান্তরিক সূত্র মেনে লব্ধি নির্ণয় করতে হয়।',
    },
    {
      q: 'বৃষ্টি খাড়া পড়লেও চলন্ত সাইকেল আরোহীকে ছাতা বাঁকা করে ধরতে হয় কেন?',
      a: 'এটি ভেক্টর বিয়োগ বা আপেক্ষিক বেগের (v_rain/person = v_rain − v_person) সরাসরি ফল। আরোহীর বেগ উল্টে বৃষ্টির বেগের সাথে যুক্ত হওয়ায় বৃষ্টিকে সামনে থেকে তির্যকভাবে পড়তে দেখা যায়।',
    },
    {
      q: 'কোন শর্তে দুটি সমান ভেক্টরের লব্ধি তাদের যেকোনো একটির সমান হয়?',
      a: 'P = Q ধরে সামান্তরিক সূত্রে R = P বসালে P² = P² + P² + 2P² cosα ⇒ cosα = −½ ⇒ α = 120° পাওয়া যায়।',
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
    setRows((prev) => [...prev.filter((x) => x.a !== alpha), { id: Date.now(), a: alpha, ...r }].sort((a, b) => a.a - b.a));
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
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <PracticalStepHeader step={1} title="কোণ α পরিবর্তন করে লব্ধি R রেকর্ড করুন" hint={`স্থির বল: P = ${pVal} N, Q = ${qVal} N`} />
        <label className="block max-w-md space-y-1">
          <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
            <span>মধ্যবর্তী কোণ (α)</span>
            <span className="font-mono text-amber-600 dark:text-amber-400">{alpha}° → R = {formatNum(calcParallelogram(pVal, qVal, alpha, 'add').R, 2)} N</span>
          </div>
          <input type="range" min={0} max={180} step={15} value={alpha} onChange={(e) => setAlpha(parseInt(e.target.value, 10))} className="h-2.5 w-full cursor-pointer accent-amber-500" />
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
        <PracticalStepHeader step={2} title="পর্যবেক্ষণ ছক (α, R, θ)" hint={`মোট ${toBengaliNumber(rows.length)}টি রিডিং`} />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[330px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400">
                <th className="py-2 pr-2">#</th>
                <th className="py-2 pr-2">কোণ α (°)</th>
                <th className="py-2 pr-2">লব্ধি R (N)</th>
                <th className="py-2 pr-2">দিক θ (°)</th>
                <th className="py-2 text-right">মুছুন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums dark:divide-slate-800">
              {rows.map((r, i) => (
                <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                  <td className="py-2 pr-2">{i + 1}</td>
                  <td className="py-2 pr-2 font-bold text-amber-600 dark:text-amber-400">{r.a}°</td>
                  <td className="py-2 pr-2 font-bold text-rose-600 dark:text-rose-400">{formatNum(r.R, 2)}</td>
                  <td className="py-2 pr-2">{formatNum(r.thetaDeg, 1)}°</td>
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
        <PracticalStepHeader step={3} title="α বনাম লব্ধি R লেখচিত্র" hint="কোণ 0° থেকে 180° বাড়ার সাথে লব্ধি ক্রমাগত কমে।" />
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
      title: 'দুই টাগবোট দিয়ে জাহাজ টানা',
      tag: 'সামান্তরিক সূত্র',
      accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'বন্দরে বড় জাহাজকে দুটি টাগবোট নির্দিষ্ট কোণে টানলে জাহাজটি উভয় বলের লব্ধি বরাবর ঠিক মাঝখান দিয়ে নিরাপদে এগোয়।',
    },
    {
      icon: CloudRain,
      title: 'বৃষ্টির আপেক্ষিক বেগ ও ছাতা',
      tag: 'ভেক্টর বিয়োগ (P − Q)',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'দৌড়ানো বা সাইকেল চালানোর সময় বৃষ্টির প্রকৃত বেগ ও নিজের বেগের ভেক্টর বিয়োগফল অনুযায়ী ছাতা বাঁকিয়ে ধরলে বৃষ্টি থেকে বাঁচা যায়।',
    },
    {
      icon: Plane,
      title: 'বিমানের বাতাস-গতি নেভিগেশন',
      tag: 'লব্ধি বেগ',
      accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      desc: 'পাইলটরা বিমানের নিজস্ব বেগ ও পার্শ্ববাতাসের বেগের ভেক্টর যোগ হিসাব করে সঠিক কোণে বিমান চালান যাতে গন্তব্যে নির্ভুলভাবে নামা যায়।',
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

export function VectorParallelogramLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
