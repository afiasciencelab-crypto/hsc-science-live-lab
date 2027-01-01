import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Compass,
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
import { StickyCanvasShell } from '../components/StickyCanvasShell';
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

/* ========================================================
   MODE A: Dot Product & Orthogonal Projection Canvas
   ======================================================== */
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
      const h = Math.max(190, Math.round(rect.height));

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

      const theta = thetaDeg * DEG;
      const aTip = { x: ox + magA * scale, y: oy };
      const bTip = { x: ox + magB * Math.cos(theta) * scale, y: oy - magB * Math.sin(theta) * scale };
      const projBVal = magB * Math.cos(theta);
      const projBOnA = { x: ox + projBVal * scale, y: oy };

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

      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = projColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(bTip.x, bTip.y);
      ctx.lineTo(projBOnA.x, projBOnA.y);
      ctx.stroke();
      ctx.restore();

      // Angle arc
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

      if (Math.abs(projBVal) > 1.2) {
        ctx.fillStyle = projColor;
        ctx.font = '700 10.5px "IBM Plex Mono", "Hind Siliguri", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`B cosθ = ${formatNum(projBVal, 1)}`, (ox + projBOnA.x) * 0.5, oy + 19);
      }

      drawArrow(ctx, ox, oy, aTip.x, aTip.y, '#0ea5e9', 3.2, `A (${magA})`, 0, -14);
      drawArrow(ctx, ox, oy, bTip.x, bTip.y, '#10b981', 3.2, `B (${magB})`, thetaDeg < 90 ? -18 : 18, -10);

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
      className="glass-subtle sim-canvas-stage relative h-[190px] w-full overflow-hidden rounded-xl sm:h-[240px]"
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


/* ========================================================
   MODE B: Mechanical Work Canvas (W = F·s)
   ======================================================== */
function WorkTrackCanvas({ force, disp, thetaDeg, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return undefined;

    const rect = wrapper.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(290, Math.round(rect.width));
    const h = Math.max(190, Math.round(rect.height));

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

    ctx.fillStyle = isDark ? '#0f172a' : '#f1f5f9';
    ctx.fillRect(0, 0, w, h);

    // Floor track
    const floorY = h - 48;
    ctx.fillStyle = isDark ? '#334155' : '#cbd5e1';
    ctx.fillRect(0, floorY, w, 6);

    // Block position
    const blockW = 64;
    const blockH = 42;
    const blockX = w * 0.35;
    const blockY = floorY - blockH;

    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.roundRect?.(blockX, blockY, blockW, blockH, 8);
    ctx.fill();

    // Wheels
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(blockX + 16, floorY, 7, 0, Math.PI * 2);
    ctx.arc(blockX + blockW - 16, floorY, 7, 0, Math.PI * 2);
    ctx.fill();

    // Force vector pulling from center of block at angle theta
    const centerX = blockX + blockW * 0.5;
    const centerY = blockY + blockH * 0.5;
    const fLen = force * 2.2;
    const rad = thetaDeg * DEG;
    const fx2 = centerX + fLen * Math.cos(rad);
    const fy2 = centerY - fLen * Math.sin(rad);

    // Draw Force Arrow F
    const drawArr = (x1, y1, x2, y2, col, lbl) => {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      if (len < 3) return;
      const ang = Math.atan2(dy, dx);
      ctx.save();
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - 9 * Math.cos(ang - Math.PI / 6), y2 - 9 * Math.sin(ang - Math.PI / 6));
      ctx.lineTo(x2 - 9 * Math.cos(ang + Math.PI / 6), y2 - 9 * Math.sin(ang + Math.PI / 6));
      ctx.closePath();
      ctx.fill();

      if (lbl) {
        ctx.font = '750 11px sans-serif';
        ctx.fillText(lbl, x2 + 6, y2 - 6);
      }
      ctx.restore();
    };

    drawArr(centerX, centerY, fx2, fy2, '#f59e0b', `F⃗ (${force} N)`);

    // Displacement arrow s along floor
    drawArr(blockX + blockW, floorY + 18, blockX + blockW + disp * 6, floorY + 18, '#10b981', `s⃗ (${disp} m)`);

    ctx.restore();
  }, [force, disp, thetaDeg, isDark]);

  return (
    <div className="glass-subtle sim-canvas-stage relative h-[190px] w-full overflow-hidden rounded-xl sm:h-[240px]">
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="কৃতকাজ সিমুলেশন" />
    </div>
  );
}


/* ========================================================
   MAIN SIMULATION TAB CONTAINER
   ======================================================== */
function SimulationTab() {
  const isDark = useIsDarkMode();
  const [subMode, setSubMode] = useState('dot'); // 'dot' | 'work' | 'components'

  // Mode A state
  const [magA, setMagA] = useState(12);
  const [magB, setMagB] = useState(10);
  const [thetaDeg, setThetaDeg] = useState(50);

  // Mode B state (Work)
  const [force, setForce] = useState(20);
  const [disp, setDisp] = useState(10);
  const [workTheta, setWorkTheta] = useState(30);

  // Mode C state (Components)
  const [ax, setAx] = useState(2);
  const [ay, setAy] = useState(3);
  const [az, setAz] = useState(-1);
  const [bx, setBx] = useState(4);
  const [by, setBy] = useState(-2);
  const [bz, setBz] = useState(2);

  const cosVal = Math.cos(thetaDeg * DEG);
  const dot = magA * magB * cosVal;
  const isZero = Math.abs(thetaDeg - 90) <= 0.6;
  const isPos = thetaDeg < 90 - 0.6;
  const challengeSolved = magA === 10 && magB === 8 && isZero;

  const workVal = force * disp * Math.cos(workTheta * DEG);

  // Component calculations
  const compDot = ax * bx + ay * by + az * bz;
  const magAVec = Math.hypot(ax, ay, az);
  const magBVec = Math.hypot(bx, by, bz);
  const compTheta = magAVec > 0 && magBVec > 0 ? Math.acos(Math.max(-1, Math.min(1, compDot / (magAVec * magBVec)))) * RAD : 0;
  const isOrthogonalComp = Math.abs(compDot) < 1e-4;

  const loadChallenge = () => {
    setSubMode('dot');
    setMagA(10);
    setMagB(8);
    setThetaDeg(90);
  };

  const applyMValuePreset = () => {
    setSubMode('components');
    setAx(2);
    setAy(3); // let's set Ay = m (or user can adjust)
    setAz(1);
    setBx(1);
    setBy(-2);
    setBz(3);
  };

  return (
    <div className="space-y-4">
      {/* 3 Wrapped Mode Pills */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSubMode('dot')}
          className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
            subMode === 'dot'
              ? 'bg-sky-600 text-white shadow-md'
              : 'glass-subtle text-slate-700 hover:bg-sky-50 hover:text-sky-700 dark:text-slate-200'
          }`}
        >
          <Target className="h-4 w-4" />
          <span>ডট গুণন ও লম্ব অভিক্ষেপ</span>
        </button>
        <button
          type="button"
          onClick={() => setSubMode('work')}
          className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
            subMode === 'work'
              ? 'bg-sky-600 text-white shadow-md'
              : 'glass-subtle text-slate-700 hover:bg-sky-50 hover:text-sky-700 dark:text-slate-200'
          }`}
        >
          <Hammer className="h-4 w-4" />
          <span>বাস্তব কৃতকাজ (W = F·s)</span>
        </button>
        <button
          type="button"
          onClick={() => setSubMode('components')}
          className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
            subMode === 'components'
              ? 'bg-sky-600 text-white shadow-md'
              : 'glass-subtle text-slate-700 hover:bg-sky-50 hover:text-sky-700 dark:text-slate-200'
          }`}
        >
          <Compass className="h-4 w-4" />
          <span>উপাংশ দিয়ে লম্বতা যাচাই (î, ĵ, k̂)</span>
        </button>
      </div>

      <GuidedBanner
        text={
          subMode === 'dot'
            ? 'ক্যানভাসে ভেক্টর টেনে কোণ পরিবর্তন করে ডট গুণন ও অভিক্ষেপ পরীক্ষা করুন।'
            : subMode === 'work'
            ? 'বল ও সরণের মধ্যবর্তী কোণ পরিবর্তন করে ধনাত্মক, শূন্য ও ঋণাত্মক কাজের বাস্তব প্রভাব দেখুন।'
            : 'থ্রি-ডি উপাংশ (Ax, Ay, Az) ও (Bx, By, Bz) প্রবেশ করিয়ে সরাসরি ডট গুণফল ও লম্বতা যাচাই করুন।'
        }
      />

      {subMode === 'dot' && (
        <>
          <StickyCanvasShell title="স্কেলার (ডট) গুণন ও অভিক্ষেপ">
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

            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2">
              <div className="glass-subtle rounded-xl px-2.5 py-2 text-center">
                <p className="text-[10px] font-medium text-slate-700 dark:text-slate-200">ডট গুণন (A·B)</p>
                <p className={`mt-0.5 font-mono text-xs font-bold sm:text-sm ${isZero ? 'text-amber-600' : isPos ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {isZero ? '0' : formatNum(dot, 2)}
                </p>
              </div>
              <div className="glass-subtle rounded-xl px-2.5 py-2 text-center">
                <p className="text-[10px] font-medium text-slate-700 dark:text-slate-200">B cosθ অভিক্ষেপ</p>
                <p className="mt-0.5 font-mono text-xs font-bold text-sky-600 sm:text-sm">{isZero ? '0' : formatNum(magB * cosVal, 2)}</p>
              </div>
              <div className="glass-subtle rounded-xl px-2.5 py-2 text-center">
                <p className="text-[10px] font-medium text-slate-700 dark:text-slate-200">A cosθ অভিক্ষেপ</p>
                <p className="mt-0.5 font-mono text-xs font-bold text-violet-600 sm:text-sm">{isZero ? '0' : formatNum(magA * cosVal, 2)}</p>
              </div>
              <div className="glass-subtle rounded-xl px-2.5 py-2 text-center">
                <p className="text-[10px] font-medium text-slate-700 dark:text-slate-200">কোণ θ</p>
                <p className="mt-0.5 font-mono text-xs font-bold text-amber-600 sm:text-sm">{thetaDeg}°</p>
              </div>
            </div>
          </StickyCanvasShell>

          <div className="glass-card space-y-4 rounded-2xl p-3">
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: 'θ=0° (সমান্তরাল)', th: 0 },
                { label: 'θ=60°', th: 60 },
                { label: 'θ=90° (লম্ব)', th: 90 },
                { label: 'θ=180° (বিপরীত)', th: 180 },
              ].map((pr) => (
                <button
                  key={pr.label}
                  type="button"
                  onClick={() => setThetaDeg(pr.th)}
                  className="glass-subtle min-h-[36px] rounded-lg px-3 py-1 text-[11px] font-bold text-slate-700 hover:bg-sky-50 dark:text-slate-200"
                >
                  {pr.label}
                </button>
              ))}
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block space-y-1">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>|A|</span>
                  <span className="font-mono text-sky-600">{magA}</span>
                </div>
                <input type="range" min={1} max={20} step={1} value={magA} onChange={(e) => setMagA(Number(e.target.value))} className="h-2.5 w-full cursor-pointer accent-sky-600" />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>|B|</span>
                  <span className="font-mono text-emerald-600">{magB}</span>
                </div>
                <input type="range" min={1} max={20} step={1} value={magB} onChange={(e) => setMagB(Number(e.target.value))} className="h-2.5 w-full cursor-pointer accent-emerald-600" />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>কোণ θ</span>
                  <span className="font-mono text-amber-600">{thetaDeg}°</span>
                </div>
                <input type="range" min={0} max={180} step={1} value={thetaDeg} onChange={(e) => setThetaDeg(Number(e.target.value))} className="h-2.5 w-full cursor-pointer accent-amber-500" />
              </label>
            </div>
          </div>

          <div
            className={`flex flex-col gap-2 rounded-2xl border p-3.5 text-xs sm:flex-row sm:items-center sm:justify-between sm:text-sm ${
              challengeSolved
                ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/35 dark:text-emerald-200'
                : 'border-amber-200 bg-amber-50/75 text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/25 dark:text-amber-200'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {challengeSolved ? <Trophy className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> : <Target className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />}
              <div>
                <p className="font-bold">{challengeSolved ? 'অভিনন্দন! লম্ব শর্ত প্রমাণিত (A·B = 0) (+10 XP)' : 'মিনি ল্যাব চ্যালেঞ্জ (+10 XP):'}</p>
                <p className="mt-0.5 text-xs">|A| = 10 এবং |B| = 8 রেখে এমন কোণে সাজান যেন A·B = 0 হয়!</p>
              </div>
            </div>
            <button type="button" onClick={loadChallenge} className="min-h-[38px] shrink-0 rounded-xl border border-amber-300 bg-white px-3 py-1 text-xs font-bold text-amber-900 dark:bg-slate-900 dark:text-amber-200">
              চ্যালেঞ্জ লোড করুন
            </button>
          </div>
        </>
      )}

      {subMode === 'work' && (
        <StickyCanvasShell title="বাস্তব কৃতকাজ (W = F⃗·s⃗)">
          <WorkTrackCanvas force={force} disp={disp} thetaDeg={workTheta} isDark={isDark} />
          <div className="glass-card mt-3 space-y-4 rounded-2xl p-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block space-y-1">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>বল (F)</span>
                  <span className="font-mono text-sky-600">{force} N</span>
                </div>
                <input type="range" min={1} max={50} step={1} value={force} onChange={(e) => setForce(Number(e.target.value))} className="h-2.5 w-full cursor-pointer accent-sky-600" />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>সরণ (s)</span>
                  <span className="font-mono text-emerald-600">{disp} m</span>
                </div>
                <input type="range" min={1} max={20} step={1} value={disp} onChange={(e) => setDisp(Number(e.target.value))} className="h-2.5 w-full cursor-pointer accent-emerald-600" />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>কোণ (θ)</span>
                  <span className="font-mono text-amber-600">{workTheta}°</span>
                </div>
                <input type="range" min={0} max={180} step={1} value={workTheta} onChange={(e) => setWorkTheta(Number(e.target.value))} className="h-2.5 w-full cursor-pointer accent-amber-500" />
              </label>
            </div>
            <FormulaRenderer latex={`W = F s \\cos\\theta = (${force})(${gapIfNeeded => ''}${disp})\\cos(${workTheta}^\\circ) = ${formatNum(workVal, 2)}\\text{ J}`} label="কৃতকাজ হিসাব" />
          </div>
        </StickyCanvasShell>
      )}

      {subMode === 'components' && (
        <div className="glass-card space-y-4 rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">উপাংশ দিয়ে ডট গুণফল ও লম্বতা যাচাই</h3>
            <button type="button" onClick={applyMValuePreset} className="rounded-xl border border-sky-300 bg-sky-50 px-3 py-1.5 text-xs font-bold text-sky-800 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-200">
              m এর মান নির্ণয় সমস্যা লোড
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="glass-subtle space-y-2.5 rounded-xl p-3">
              <p className="text-xs font-bold text-sky-700 dark:text-sky-300">ভেক্টর A⃗ = (Ax, Ay, Az)</p>
              <div className="grid grid-cols-3 gap-2">
                <input type="number" value={ax} onChange={(e) => setAx(Number(e.target.value))} className="rounded-lg border px-2.5 py-1.5 font-mono text-xs dark:bg-slate-900" />
                <input type="number" value={ay} onChange={(e) => setAy(Number(e.target.value))} className="rounded-lg border px-2.5 py-1.5 font-mono text-xs dark:bg-slate-900" />
                <input type="number" value={az} onChange={(e) => setAz(Number(e.target.value))} className="rounded-lg border px-2.5 py-1.5 font-mono text-xs dark:bg-slate-900" />
              </div>
            </div>

            <div className="glass-subtle space-y-2.5 rounded-xl p-3">
              <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">ভেক্টর B⃗ = (Bx, By, Bz)</p>
              <div className="grid grid-cols-3 gap-2">
                <input type="number" value={bx} onChange={(e) => setBx(Number(e.target.value))} className="rounded-lg border px-2.5 py-1.5 font-mono text-xs dark:bg-slate-900" />
                <input type="number" value={by} onChange={(e) => setBy(Number(e.target.value))} className="rounded-lg border px-2.5 py-1.5 font-mono text-xs dark:bg-slate-900" />
                <input type="number" value={bz} onChange={(e) => setBz(Number(e.target.value))} className="rounded-lg border px-2.5 py-1.5 font-mono text-xs dark:bg-slate-900" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="glass-subtle rounded-xl p-2.5">
              <p className="text-[11px] text-slate-700 dark:text-slate-200">ডট গুণফল (A·B)</p>
              <p className={`font-mono text-sm font-bold ${isOrthogonalComp ? 'text-amber-600' : 'text-emerald-600'}`}>{compDot}</p>
            </div>
            <div className="glass-subtle rounded-xl p-2.5">
              <p className="text-[11px] text-slate-700 dark:text-slate-200">মধ্যবর্তী কোণ (θ)</p>
              <p className="font-mono text-sm font-bold text-sky-600">{formatNum(compTheta, 1)}°</p>
            </div>
            <div className="glass-subtle rounded-xl p-2.5">
              <p className="text-[11px] text-slate-700 dark:text-slate-200">অবস্থা</p>
              <p className={`font-mono text-xs font-bold ${isOrthogonalComp ? 'text-amber-600' : 'text-indigo-600'}`}>
                {isOrthogonalComp ? 'পরস্পর লম্ব (⊥)' : 'সাধারণ কোণ'}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function DerivationTab() {
  const steps = [
    { num: '১', title: 'ডট গুণনের সংজ্ঞা', latex: '\\vec{A}\\cdot\\vec{B} = AB\\cos\\theta' },
    { num: '২', title: 'একক ভেক্টরের ডট গুণন', latex: '\\hat{i}\\cdot\\hat{i} = \\hat{j}\\cdot\\hat{j} = \\hat{k}\\cdot\\hat{k} = 1 \\quad | \\quad \\hat{i}\\cdot\\hat{j} = 0' },
    { num: '৩', title: 'উপাংশ রূপ', latex: '\\vec{A}\\cdot\\vec{B} = A_xB_x + A_yB_y + A_zB_z' },
  ];

  return (
    <div className="space-y-3">
      <FormulaRenderer latex="\vec{A}\cdot\vec{B} = AB\cos\theta = A_xB_x + A_yB_y + A_zB_z" label="ডট গুণনের মূল সূত্র" />
      <div className="space-y-3">
        {steps.map((s) => (
          <div key={s.num} className="glass-card rounded-2xl p-3.5">
            <h4 className="text-xs font-bold text-slate-900 dark:text-white mb-2">{s.title}</h4>
            <FormulaRenderer latex={s.latex} label="" className="py-2" />
          </div>
        ))}
      </div>
    </div>
  );
}

function WhyHowTab() {
  const [openIdx, setOpenIdx] = useState(0);
  const items = [
    { q: 'বল ও সরণ ভেক্টর হলেও কৃতকাজ স্কেলার কেন?', a: 'কৃতকাজ হলো বল ও সরণের ডট গুণফল, যার কোনো নির্দিষ্ট দিক নেই।' },
    { q: 'ডট গুণন ঋণাত্মক হলে কী বোঝায়?', a: 'কোণ ৯০° এর বেশি হলে শক্তি হ্রাস বা বিপরীতমুখী কাজ বোঝায়।' },
    { q: 'লম্ব হলে ডট গুণন শূন্য হয় কেন?', a: 'cos 90° = 0 হওয়ায় কোনো কার্যকর অভিক্ষেপ থাকে না।' },
  ];

  return (
    <div className="space-y-3">
      {items.map((item, idx) => (
        <div key={item.q} className="glass-card overflow-hidden rounded-2xl">
          <button type="button" onClick={() => setOpenIdx(openIdx === idx ? -1 : idx)} className="flex w-full items-center justify-between p-4 text-xs font-bold text-slate-900 dark:text-white">
            <span>{item.q}</span>
            <ChevronDown className="h-4 w-4" />
          </button>
          {openIdx === idx && <div className="border-t border-slate-200 p-4 text-xs dark:border-white/10 dark:text-slate-300">{item.a}</div>}
        </div>
      ))}
    </div>
  );
}

function PracticalTab() {
  return (
    <div className="glass-card rounded-2xl p-4 text-xs text-slate-700 dark:text-slate-300">
      <PracticalStepHeader step={1} title="পরীক্ষামূলক নির্দেশিকা" hint="কোণ পরিবর্তন করে ডট গুণফল রেকর্ড করুন।" />
      <p className="mt-2">বিভিন্ন কোণে A·B এর মান নির্ণয় করে কোসাইন কার্ভ যাচাই করুন।</p>
    </div>
  );
}

function ApplicationTab() {
  const apps = [
    { icon: Hammer, title: 'যান্ত্রিক কৃতকাজ', tag: 'W = F·s', accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300', desc: 'বল ও সরণের ডট গুণনের মাধ্যমে কাজ হিসাব করা।' },
    { icon: Sun, title: 'তড়িৎ ফ্লাক্স', tag: 'Φ = E·A', accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300', desc: 'সৌর প্যানেলে আলোর তড়িৎ ফ্লাক্স নির্ণয়।' },
    { icon: Gauge, title: 'তাৎক্ষণিক ক্ষমতা', tag: 'P = F·v', accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300', desc: 'ইঞ্জিনের ক্ষমতা হিসাব করতে বল ও বেগের ডট গুণন।' },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {apps.map((app) => {
        const Icon = app.icon;
        return (
          <div key={app.title} className="glass-card flex flex-col rounded-2xl p-3.5">
            <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${app.accent}`}>
              <Icon className="h-5 w-5" />
            </div>
            <h3 className="font-display mt-3 text-base font-bold text-slate-900 dark:text-white">{app.title}</h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">{app.desc}</p>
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
