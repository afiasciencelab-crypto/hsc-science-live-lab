import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Compass,
  DoorOpen,
  Magnet,
  Play,
  Plus,
  RotateCcw,
  Target,
  Trash2,
  Trophy,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { toBengaliNumber } from '../data/subjects';

const DEG = Math.PI / 180;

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

/**
 * Pure lightweight 3D -> 2D perspective projection (no Three.js).
 * Coordinates: X right, Y depth (into plane), Z up.
 */
function project3D(x, y, z, yaw, pitch, cx, cy, scale) {
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);

  // Rotate around Z axis (yaw)
  const rx = x * cosY - y * sinY;
  const ry = x * sinY + y * cosY;
  const rz = z;

  // Tilt around X axis (pitch)
  const py = ry * cosP - rz * sinP;
  const pz = ry * sinP + rz * cosP;

  const camDist = 36;
  const depth = camDist / Math.max(8, camDist + py);
  return {
    x: cx + rx * scale * depth,
    y: cy - pz * scale * depth,
    depth,
  };
}

function Cross3DCanvas({
  magA,
  magB,
  thetaDeg,
  order,
  yaw,
  pitch,
  onRotate,
  screwPhase,
  isDark,
}) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const dragRef = useRef(null);

  const handlePointerDown = (e) => {
    dragRef.current = { x: e.clientX, y: e.clientY, yaw, pitch };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    const nextYaw = dragRef.current.yaw + dx * 0.011;
    const nextPitch = Math.max(-1.1, Math.min(1.25, dragRef.current.pitch + dy * 0.01));
    onRotate(nextYaw, nextPitch);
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
      const h = Math.max(255, Math.round(rect.height));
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

      // Background radial gradient
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, w * 0.7);
      if (isDark) {
        bg.addColorStop(0, '#1e293b');
        bg.addColorStop(1, '#0f172a');
      } else {
        bg.addColorStop(0, '#f8fafc');
        bg.addColorStop(1, '#e2e8f0');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.54;
      const scale = Math.min(w, h) / 21;
      const proj = (x, y, z) => project3D(x, y, z, yaw, pitch, cx, cy, scale);

      const drawArrow = (p1, p2, color, width = 3, label = '') => {
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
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
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x - Math.cos(ang) * head * 0.6, p2.y - Math.sin(ang) * head * 0.6);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(p2.x, p2.y);
        ctx.lineTo(p2.x - head * Math.cos(ang - Math.PI / 6.5), p2.y - head * Math.sin(ang - Math.PI / 6.5));
        ctx.lineTo(p2.x - head * Math.cos(ang + Math.PI / 6.5), p2.y - head * Math.sin(ang + Math.PI / 6.5));
        ctx.closePath();
        ctx.fill();

        if (label) {
          ctx.font = '700 11px "IBM Plex Mono", "Hind Siliguri", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, p2.x + Math.cos(ang) * 14, p2.y + Math.sin(ang) * 14);
        }
        ctx.restore();
      };

      // Draw horizontal 3D grid on XY plane (z = 0)
      const gridRange = 8;
      ctx.strokeStyle = isDark ? 'rgba(100,116,139,0.28)' : 'rgba(100,116,139,0.25)';
      ctx.lineWidth = 1;
      for (let i = -gridRange; i <= gridRange; i += 2) {
        const a = proj(i, -gridRange, 0);
        const b = proj(i, gridRange, 0);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        const c = proj(-gridRange, i, 0);
        const d = proj(gridRange, i, 0);
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(d.x, d.y);
        ctx.stroke();
      }

      // Draw Z axis guide
      const zBot = proj(0, 0, -7.5);
      const zTop = proj(0, 0, 7.5);
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.45)' : 'rgba(71,85,105,0.4)';
      ctx.beginPath();
      ctx.moveTo(zBot.x, zBot.y);
      ctx.lineTo(zTop.x, zTop.y);
      ctx.stroke();
      ctx.restore();

      // Vectors A and B on XY plane (scaled comfortably into grid)
      const vScale = 0.5;
      const aLen = magA * vScale;
      const bLen = magB * vScale;
      const theta = thetaDeg * DEG;

      const ax = aLen;
      const ay = 0;
      const bx = bLen * Math.cos(theta);
      const by = bLen * Math.sin(theta);

      const pO = proj(0, 0, 0);
      const pA = proj(ax, ay, 0);
      const pB = proj(bx, by, 0);
      const pAB = proj(ax + bx, ay + by, 0);

      // Shaded parallelogram area = |A × B|
      ctx.save();
      ctx.fillStyle = order === 'AB'
        ? isDark ? 'rgba(14,165,233,0.22)' : 'rgba(14,165,233,0.2)'
        : isDark ? 'rgba(244,63,94,0.22)' : 'rgba(244,63,94,0.18)';
      ctx.strokeStyle = order === 'AB' ? 'rgba(56,189,248,0.65)' : 'rgba(251,113,133,0.65)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(pO.x, pO.y);
      ctx.lineTo(pA.x, pA.y);
      ctx.lineTo(pAB.x, pAB.y);
      ctx.lineTo(pB.x, pB.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Right angle / curl arc on XY plane
      const sign = order === 'AB' ? 1 : -1;
      const crossMag = magA * magB * Math.sin(theta);
      const cLen = Math.min(7.2, crossMag * 0.045);

      // Screw rule animated curl arc
      if (thetaDeg > 2) {
        const arcR = 2.6;
        const progress = screwPhase > 0 ? Math.min(1, screwPhase) : 1;
        const steps = 20;
        ctx.save();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = screwPhase > 0 ? 3 : 1.8;
        ctx.beginPath();
        for (let i = 0; i <= steps; i += 1) {
          const frac = (i / steps) * progress;
          const ang = order === 'AB' ? frac * theta : theta * (1 - frac);
          const pt = proj(Math.cos(ang) * arcR, Math.sin(ang) * arcR, 0);
          if (i === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();

        // Moving screw head ring traveling along C
        if (screwPhase > 0) {
          const headZ = sign * cLen * progress;
          const pRing = proj(0, 0, headZ);
          ctx.fillStyle = '#fbbf24';
          ctx.strokeStyle = '#78350f';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(pRing.x, pRing.y, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }

      // Draw vectors A and B
      drawArrow(pO, pA, '#0ea5e9', 3, `A (${magA})`);
      drawArrow(pO, pB, '#10b981', 3, `B (${magB})`);

      // Draw resultant C = A × B (up) or B × A (down)
      if (crossMag > 0.2) {
        const pC = proj(0, 0, sign * cLen);
        drawArrow(
          pO,
          pC,
          order === 'AB' ? '#f43f5e' : '#a855f7',
          3.6,
          order === 'AB' ? 'C = A×B (+k̂)' : 'C = B×A (−k̂)'
        );
      }

      // Origin sphere
      ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
      ctx.beginPath();
      ctx.arc(pO.x, pO.y, 4, 0, Math.PI * 2);
      ctx.fill();

      // Help overlay
      ctx.fillStyle = isDark ? '#cbd5e1' : '#334155';
      ctx.font = '700 10px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('ড্র্যাগ করে ৩ডি কোণ ঘোরান (Rotate 3D)', 10, 16);

      ctx.restore();
    };

    draw();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(draw) : null;
    if (ro) ro.observe(wrapper);
    return () => {
      if (ro) ro.disconnect();
    };
  }, [magA, magB, thetaDeg, order, yaw, pitch, screwPhase, isDark]);

  return (
    <div
      ref={wrapperRef}
      className="relative h-[260px] w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-950 sm:h-[310px]"
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="block h-full w-full cursor-grab touch-none active:cursor-grabbing"
        aria-label="৩ডি ভেক্টর ক্রস গুণন সিমুলেশন"
      />
    </div>
  );
}

function SimulationTab() {
  const isDark = useIsDarkMode();
  const [magA, setMagA] = useState(10);
  const [magB, setMagB] = useState(8);
  const [thetaDeg, setThetaDeg] = useState(60);
  const [order, setOrder] = useState('AB'); // 'AB' | 'BA'
  const [yaw, setYaw] = useState(-0.62);
  const [pitch, setPitch] = useState(0.55);
  const [screwPhase, setScrewPhase] = useState(0);
  const rafRef = useRef(0);

  const crossMag = useMemo(() => magA * magB * Math.sin(thetaDeg * DEG), [magA, magB, thetaDeg]);
  const isParallel = thetaDeg === 0 || thetaDeg === 180;
  const challengeSolved = magA === 8 && magB === 6 && Math.abs(thetaDeg - 90) <= 1;

  const playScrewRule = () => {
    cancelAnimationFrame(rafRef.current);
    const start = performance.now();
    const duration = 1400;
    const step = (now) => {
      const t = (now - start) / duration;
      if (t >= 1) {
        setScrewPhase(1);
        setTimeout(() => setScrewPhase(0), 500);
        return;
      }
      setScrewPhase(t);
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  };

  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  const loadChallenge = () => {
    setMagA(8);
    setMagB(6);
    setThetaDeg(35);
    setOrder('AB');
  };

  const readouts = [
    {
      label: order === 'AB' ? '|A × B| (ক্ষেত্রফল)' : '|B × A| (ক্ষেত্রফল)',
      value: formatNum(crossMag, 2),
      unit: 'একক²',
      toneClass: order === 'AB' ? 'text-rose-600 dark:text-rose-400' : 'text-purple-600 dark:text-purple-400',
    },
    {
      label: 'C এর দিক',
      value: isParallel ? 'শূন্য' : order === 'AB' ? 'উপরের দিকে (+k̂)' : 'নিচের দিকে (−k̂)',
      unit: '',
      toneClass: isParallel ? 'text-amber-600 dark:text-amber-400' : 'text-sky-600 dark:text-sky-400',
    },
    {
      label: 'sin θ',
      value: formatNum(Math.sin(thetaDeg * DEG), 3),
      unit: '',
      toneClass: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      label: 'সামান্তরিক ক্ষেত্রফল',
      value: formatNum(crossMag, 1),
      unit: 'sq',
      toneClass: 'text-indigo-600 dark:text-indigo-400',
    },
  ];

  return (
    <div className="space-y-4">
      <GuidedBanner text="ক্যানভাসে আঙুল বা মাউস টেনে ৩ডি দৃশ্য ঘোরান! A × B বনাম B × A বাটনে চাপ দিয়ে দেখুন লব্ধি ভেক্টর C কীভাবে ঠিক উল্টো দিকে ঘুরে যায়।" />

      <div className="space-y-3">
        <Cross3DCanvas
          magA={magA}
          magB={magB}
          thetaDeg={thetaDeg}
          order={order}
          yaw={yaw}
          pitch={pitch}
          onRotate={(y, p) => {
            setYaw(y);
            setPitch(p);
          }}
          screwPhase={screwPhase}
          isDark={isDark}
        />

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {readouts.map((item) => (
            <div key={item.label} className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-center dark:border-slate-700 dark:bg-slate-800/80">
              <p className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">{item.label}</p>
              <p className={`mt-0.5 font-mono text-xs font-bold tabular-nums sm:text-sm ${item.toneClass}`}>
                {item.value}
                {item.unit ? <span className="ml-0.5 text-[10px] font-normal text-slate-500 dark:text-slate-400">{item.unit}</span> : null}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Controls immediately below Canvas */}
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setOrder('AB')}
              className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                order === 'AB'
                  ? 'bg-white text-rose-700 shadow-xs dark:bg-slate-900 dark:text-rose-300'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              A × B (+উপর)
            </button>
            <button
              type="button"
              onClick={() => setOrder('BA')}
              className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                order === 'BA'
                  ? 'bg-white text-purple-700 shadow-xs dark:bg-slate-900 dark:text-purple-300'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              B × A (−নিচ)
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={playScrewRule}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
            >
              <Play className="h-3.5 w-3.5" />
              <span>ডানহাতি স্ক্রু নিয়ম দেখুন</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setYaw(-0.62);
                setPitch(0.55);
              }}
              aria-label="ক্যামেরা রিসেট"
              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>দৃশ্য</span>
            </button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>ভেক্টর |A|</span>
              <span className="font-mono text-sky-600 dark:text-sky-400">{magA}</span>
            </div>
            <input type="range" min={1} max={15} step={1} value={magA} onChange={(e) => setMagA(Number(e.target.value))} className="h-2.5 w-full cursor-pointer accent-sky-600" />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>ভেক্টর |B|</span>
              <span className="font-mono text-emerald-600 dark:text-emerald-400">{magB}</span>
            </div>
            <input type="range" min={1} max={15} step={1} value={magB} onChange={(e) => setMagB(Number(e.target.value))} className="h-2.5 w-full cursor-pointer accent-emerald-600" />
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
          latex={
            order === 'AB'
              ? `\\vec{A}\\times\\vec{B} = (${magA})(${magB})\\sin(${thetaDeg}^\\circ)\\,\\hat{k} = ${formatNum(crossMag, 2)}\\,\\hat{k}`
              : `\\vec{B}\\times\\vec{A} = -(${magA})(${magB})\\sin(${thetaDeg}^\\circ)\\,\\hat{k} = -${formatNum(crossMag, 2)}\\,\\hat{k}`
          }
          label="তাৎক্ষণিক ক্রস গুণন"
          className="py-2"
        />
      </div>

      {/* Mini Challenge */}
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
              {challengeSolved ? 'অভিনন্দন! সর্বোচ্চ ক্ষেত্রফল ৪৮ একক² অর্জিত ✓' : 'মিনি ল্যাব চ্যালেঞ্জ:'}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed">
              <strong>|A| = 8</strong> এবং <strong>|B| = 6</strong> রেখে সামান্তরিকটির সর্বোচ্চ ক্ষেত্রফল (<strong>48 একক²</strong>) তৈরি করুন!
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
      title: 'ভেক্টর (ক্রস) গুণনের সংজ্ঞা',
      desc: 'A ও B ভেক্টরের ক্রস গুণফল একটি নতুন ভেক্টর যা A এবং B উভয়ের সাথে লম্ব (n̂ একক ভেক্টর বরাবর)।',
      latex: '\\vec{A}\\times\\vec{B} = (AB\\sin\\theta)\\,\\hat{n}',
    },
    {
      num: '২',
      title: 'বিনিময় সূত্র না মানা (Anti-commutative)',
      desc: 'ক্রম বদলালে মান ঠিক থাকলেও দিক ঠিক উল্টে (১৮০°) যায়:',
      latex: '\\vec{B}\\times\\vec{A} = -(\\vec{A}\\times\\vec{B})',
    },
    {
      num: '৩',
      title: 'নির্ণায়ক (Determinant) পদ্ধতি',
      desc: 'ত্রিমাত্রিক উপাংশ দিয়ে ক্রস গুণন নির্ণয়ের মানক পদ্ধতি:',
      latex: '\\vec{A}\\times\\vec{B} = \\begin{vmatrix} \\hat{i} & \\hat{j} & \\hat{k} \\\\ A_x & A_y & A_z \\\\ B_x & B_y & B_z \\end{vmatrix}',
    },
    {
      num: '৪',
      title: 'সমান্তরাল শর্ত ও সামান্তরিকের ক্ষেত্রফল',
      desc: 'θ = 0° বা 180° হলে sinθ = 0 হওয়ায় A × B = 0। আর A ও B বাহু দ্বারা গঠিত সামান্তরিকের ক্ষেত্রফল হলো |A × B|।',
      latex: '\\text{Area} = |\\vec{A}\\times\\vec{B}| | \\vec{A}\\parallel\\vec{B} \\iff \\vec{A}\\times\\vec{B} = \\vec{0}',
    },
  ];

  return (
    <div className="space-y-3">
      <FormulaRenderer latex="\vec{A}\times\vec{B} = AB\sin\theta\,\hat{n} | \vec{B}\times\vec{A} = -(\vec{A}\times\vec{B})" label="ক্রস গুণনের মূল সূত্র" />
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
      q: 'ক্রস গুণনে A × B ≠ B × A হয় কেন?',
      a: 'ডানহাতি স্ক্রু নিয়মে A থেকে B এর দিকে ঘুরালে স্ক্রুটি যেদিকে (উপরে) যায়, B থেকে A এর দিকে ঘুরালে স্ক্রুটি ঠিক তার উল্টো দিকে (নিচে) যায়। তাই মান সমান হলেও দিক বিপরীত বলে A × B = −(B × A)।',
    },
    {
      q: 'দরজার হাতল কব্জা থেকে দূরে লাগানো হয় কেন?',
      a: 'দরজা ঘোরানোর টর্ক τ = r × F = rF sinθ। হাতল কব্জা থেকে দূরে থাকলে r এর মান বেশি হয়, এবং দরজার সাথে লম্বভাবে (θ = 90°) ঠেললে sin 90° = 1 হওয়ায় সামান্য বল দিয়েই সর্বোচ্চ টর্ক পাওয়া যায়।',
    },
    {
      q: 'দুটি ভেক্টর সমান্তরাল হলে তাদের ক্রস গুণফল শূন্য হয় কেন?',
      a: 'সমান্তরাল ভেক্টরের মধ্যবর্তী কোণ θ = 0° (বা 180°) হওয়ায় তাদের দ্বারা কোনো সামান্তরিকের ক্ষেত্রফল গঠিত হয় না (sin 0° = 0); ফলে |A × B| = 0 হয়।',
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
    [0, 30, 90, 150, 180].map((t, i) => ({
      id: i + 1,
      theta: t,
      val: aFixed * bFixed * Math.sin(t * DEG),
    }))
  );

  const curVal = aFixed * bFixed * Math.sin(theta * DEG);
  const addReading = () => {
    setRows((prev) =>
      [...prev.filter((r) => r.theta !== theta), { id: Date.now(), theta, val: curVal }].sort(
        (x, y) => x.theta - y.theta
      )
    );
  };

  const svgW = 460;
  const svgH = 215;
  const padL = 48;
  const padR = 16;
  const padT = 18;
  const padB = 36;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const mapX = (t) => padL + (t / 180) * plotW;
  const mapY = (v) => padT + plotH - (v / 85) * plotH;

  const curvePts = Array.from({ length: 37 }, (_, i) => {
    const t = i * 5;
    return `${mapX(t)},${mapY(aFixed * bFixed * Math.sin(t * DEG))}`;
  }).join(' ');

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <PracticalStepHeader step={1} title="কোণ θ পরিবর্তন করে AB sinθ রেকর্ড করুন" hint={`স্থির মান: A = ${aFixed}, B = ${bFixed}`} />
        <label className="block max-w-md space-y-1">
          <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
            <span>কোণ (θ)</span>
            <span className="font-mono text-rose-600 dark:text-rose-400">{theta}° → |A×B| = {formatNum(curVal, 2)}</span>
          </div>
          <input type="range" min={0} max={180} step={15} value={theta} onChange={(e) => setTheta(Number(e.target.value))} className="h-2.5 w-full cursor-pointer accent-rose-600" />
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
        <PracticalStepHeader step={2} title="পর্যবেক্ষণ ছক (θ, AB sinθ)" hint={`মোট ${toBengaliNumber(rows.length)}টি রিডিং`} />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[300px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400">
                <th className="py-2 pr-2">#</th>
                <th className="py-2 pr-2">কোণ θ (°)</th>
                <th className="py-2 pr-2">AB sinθ</th>
                <th className="py-2 text-right">মুছুন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums dark:divide-slate-800">
              {rows.map((r, i) => (
                <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                  <td className="py-2 pr-2">{i + 1}</td>
                  <td className="py-2 pr-2 font-bold text-amber-600 dark:text-amber-400">{r.theta}°</td>
                  <td className="py-2 pr-2 font-bold text-rose-600 dark:text-rose-400">{formatNum(r.val, 2)}</td>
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
        <PracticalStepHeader step={3} title="θ বনাম AB sinθ (সাইন লেখচিত্র)" hint="θ = 90° বিন্দুতে ক্রস গুণনের মান সর্বোচ্চ (AB = 80)।" />
        <div className="overflow-x-auto">
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="h-auto w-full min-w-[300px]">
            {[0, 20, 40, 60, 80].map((v) => (
              <g key={v}>
                <line x1={padL} y1={mapY(v)} x2={svgW - padR} y2={mapY(v)} stroke={isDark ? '#334155' : '#e2e8f0'} />
                <text x={padL - 6} y={mapY(v) + 3} textAnchor="end" fontSize="9" fill={isDark ? '#94a3b8' : '#64748b'}>{v}</text>
              </g>
            ))}
            {[0, 45, 90, 135, 180].map((t) => (
              <text key={t} x={mapX(t)} y={padT + plotH + 14} textAnchor="middle" fontSize="9" fill={isDark ? '#94a3b8' : '#64748b'}>{t}°</text>
            ))}
            <polyline fill="none" stroke="#f43f5e" strokeWidth="2.2" strokeDasharray="5 4" points={curvePts} />
            {rows.map((r) => (
              <circle key={r.id} cx={mapX(r.theta)} cy={mapY(r.val)} r="4.5" fill="#0ea5e9" stroke={isDark ? '#0f172a' : '#fff'} strokeWidth="1.5" />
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
      icon: DoorOpen,
      title: 'টর্ক ও বলের ভ্রামক (τ = r × F)',
      tag: 'ঘূর্ণন বলবিদ্যা',
      accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'দরজা খোলা, রেঞ্চ দিয়ে নাট ঘোরানো বা সাইকেলের প্যাডেল ঘোরানোর সময় ঘূর্ণন অক্ষ বরাবর উৎপন্ন টর্ক নির্ণয়ে ক্রস গুণন ব্যবহৃত হয়।',
    },
    {
      icon: Compass,
      title: 'কৌণিক ভরবেগ (L = r × p)',
      tag: 'গ্রহ ও ঘূর্ণন',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'ঘূর্ণায়মান চাকা, ফিগার স্কেটার বা সূর্যের চারপাশে গ্রহের কৌণিক ভরবেগ নির্ণয়ে অবস্থান ও রৈখিক ভরবেগের ক্রস গুণন অপরিহার্য।',
    },
    {
      icon: Magnet,
      title: 'চৌম্বক লরেঞ্জ বল (F = qv × B)',
      tag: 'তড়িৎচৌম্বকত্ব',
      accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      desc: 'চৌম্বক ক্ষেত্রে গতিশীল চার্জিত কণা কোন দিকে বেঁকে যাবে তা ফ্লেমিংয়ের নিয়ম ও ক্রস গুণনের মাধ্যমে নির্ভুলভাবে জানা যায়।',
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

export function CrossProduct3DLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
