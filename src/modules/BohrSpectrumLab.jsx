import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Atom,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Flame,
  Lightbulb,
  Sparkles,
  Stars,
  Trash2,
  Zap,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { toBengaliNumber } from '../data/subjects';

const RYDBERG_M = 1.097373e7; // m⁻¹
const SPEED_OF_LIGHT = 2.99792458e8; // m/s
const SHELL_LABELS = ['K', 'L', 'M', 'N', 'O'];
const SHELL_ENERGIES = [-13.61, -3.4, -1.51, -0.85, -0.54]; // eV for n = 1..5

const EXCITE_TRANSITIONS = [
  { id: 'ex-1-3', from: 1, to: 3, label: 'n=1 → n=3', desc: 'K → M (Lyman β শোষণ)' },
  { id: 'ex-1-4', from: 1, to: 4, label: 'n=1 → n=4', desc: 'K → N (Lyman γ শোষণ)' },
  { id: 'ex-1-5', from: 1, to: 5, label: 'n=1 → n=5', desc: 'K → O (Lyman δ শোষণ)' },
];

const EMIT_TRANSITIONS = [
  {
    id: 'em-3-2',
    from: 3,
    to: 2,
    code: 'Hα',
    label: 'n=3 → n=2',
    shortTag: 'Hα লাল · 656 nm',
    series: 'বামার সিরিজ (Balmer)',
    region: 'দৃশ্যমান (লাল)',
    color: '#ef4444',
    glow: 'rgba(239,68,68,0.65)',
    isVisible: true,
    band: 'visible',
  },
  {
    id: 'em-4-2',
    from: 4,
    to: 2,
    code: 'Hβ',
    label: 'n=4 → n=2',
    shortTag: 'Hβ সায়ান · 486 nm',
    series: 'বামার সিরিজ (Balmer)',
    region: 'দৃশ্যমান (নীলাভ সবুজ/সায়ান)',
    color: '#06b6d4',
    glow: 'rgba(6,182,212,0.65)',
    isVisible: true,
    band: 'visible',
  },
  {
    id: 'em-5-2',
    from: 5,
    to: 2,
    code: 'Hγ',
    label: 'n=5 → n=2',
    shortTag: 'Hγ নীল · 434 nm',
    series: 'বামার সিরিজ (Balmer)',
    region: 'দৃশ্যমান (নীল-বেগুনি)',
    color: '#6366f1',
    glow: 'rgba(99,102,241,0.7)',
    isVisible: true,
    band: 'visible',
  },
  {
    id: 'em-2-1',
    from: 2,
    to: 1,
    code: 'Ly-α',
    label: 'n=2 → n=1',
    shortTag: 'লাইম্যান UV · 122 nm',
    series: 'লাইম্যান সিরিজ (Lyman)',
    region: 'অতিবেগুনি (UV · অদৃশ্য)',
    color: '#a855f7',
    glow: 'rgba(168,85,247,0.7)',
    isVisible: false,
    band: 'uv',
  },
  {
    id: 'em-4-3',
    from: 4,
    to: 3,
    code: 'Pa-α',
    label: 'n=4 → n=3',
    shortTag: 'প্যাশ্চেন IR · 1875 nm',
    series: 'প্যাশ্চেন সিরিজ (Paschen)',
    region: 'অবলোহিত (IR · অদৃশ্য)',
    color: '#f97316',
    glow: 'rgba(249,115,22,0.7)',
    isVisible: false,
    band: 'ir',
  },
];

function computeTransitionPhysics(nFrom, nTo) {
  const n1 = Math.min(nFrom, nTo);
  const n2 = Math.max(nFrom, nTo);
  const invLambda = RYDBERG_M * (1 / (n1 * n1) - 1 / (n2 * n2));
  const lambdaNm = 1e9 / invLambda;
  const deltaE = 13.6057 * (1 / (n1 * n1) - 1 / (n2 * n2));
  const freqHz = SPEED_OF_LIGHT / (lambdaNm * 1e-9);
  return {
    n1,
    n2,
    lambdaNm,
    deltaE,
    freqHz,
    isEmission: nFrom > nTo,
  };
}

function getTransitionMeta(nFrom, nTo) {
  if (nFrom === 3 && nTo === 2) return EMIT_TRANSITIONS[0];
  if (nFrom === 4 && nTo === 2) return EMIT_TRANSITIONS[1];
  if (nFrom === 5 && nTo === 2) return EMIT_TRANSITIONS[2];
  if (nFrom === 2 && nTo === 1) return EMIT_TRANSITIONS[3];
  if (nFrom === 4 && nTo === 3) return EMIT_TRANSITIONS[4];
  return {
    code: 'শোষণ',
    series: nFrom === 1 ? 'লাইম্যান শোষণ' : 'শক্তি শোষণ',
    region: 'অতিবেগুনি ফোটন শোষণ',
    color: '#38bdf8',
    glow: 'rgba(56,189,248,0.65)',
    isVisible: false,
    band: 'uv',
  };
}

function formatBn(val, digits = 2) {
  return toBengaliNumber(Number(val).toFixed(digits));
}

function useIsDarkMode() {
  const [isDark, setIsDark] = useState(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : false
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

/* -------------------------------------------------------------------------- */
/* Tab 1: Interactive Bohr Atom & Hydrogen Emission Spectrum                  */
/* -------------------------------------------------------------------------- */

function BohrCanvas({ simStateRef, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = wrapper.getBoundingClientRect();
      const nextWidth = Math.max(280, Math.floor(rect.width));
      const nextHeight = nextWidth < 500 ? 250 : 360;
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      if (nextWidth === width && nextHeight === height && nextDpr === dpr) return;
      width = nextWidth;
      height = nextHeight;
      dpr = nextDpr;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = '100%';
      canvas.style.height = `${height}px`;
    };

    resize();
    let resizeRaf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(resize);
    });
    ro.observe(wrapper);

    let rafId = 0;
    let lastTs = performance.now();

    const drawWavyPhoton = (startX, startY, angle, progress, waveColor, glowColor, labelText, incoming) => {
      const packetLen = Math.min(95, Math.max(60, width * 0.16));
      const travelDist = Math.min(width, height) * 0.56;
      const dist = incoming ? (1 - progress) * travelDist : progress * travelDist;
      const px = startX + Math.cos(angle) * dist;
      const py = startY + Math.sin(angle) * dist;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(angle);

      const alpha = incoming
        ? Math.min(1, progress * 2.2) * (1 - Math.max(0, (progress - 0.85) / 0.15))
        : Math.min(1, progress * 4) * (1 - Math.max(0, (progress - 0.72) / 0.28));

      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 14;
      ctx.strokeStyle = waveColor;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';

      ctx.beginPath();
      const samples = 42;
      for (let i = 0; i <= samples; i++) {
        const u = i / samples; // 0..1
        const lx = (u - 0.5) * packetLen;
        const envelope = Math.sin(Math.PI * u);
        const phase = progress * 26 * (incoming ? -1 : 1);
        const ly = Math.sin(u * Math.PI * 6 - phase) * 8.5 * envelope;
        if (i === 0) ctx.moveTo(lx, ly);
        else ctx.lineTo(lx, ly);
      }
      ctx.stroke();

      // Directional arrowhead
      const dir = incoming ? -1 : 1;
      const tipX = dir * (packetLen * 0.5 + 4);
      ctx.fillStyle = waveColor;
      ctx.beginPath();
      ctx.moveTo(tipX, 0);
      ctx.lineTo(tipX - dir * 9, -5);
      ctx.lineTo(tipX - dir * 9, 5);
      ctx.closePath();
      ctx.fill();

      // Compact floating label
      ctx.shadowBlur = 0;
      ctx.rotate(-angle);
      ctx.font = '700 10.5px "IBM Plex Mono", "Noto Sans Bengali", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(labelText, 0, -16);
      ctx.restore();
    };

    const draw = (ts) => {
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;
      const st = simStateRef.current;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Deep observatory canvas background so spectral glow reads vividly
      const bgGrad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        12,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.68
      );
      bgGrad.addColorStop(0, isDark ? '#0f172a' : '#1e293b');
      bgGrad.addColorStop(1, '#020617');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Subtle starlight grid dots
      ctx.fillStyle = 'rgba(148,163,184,0.14)';
      const step = 36;
      for (let gx = 18; gx < width; gx += step) {
        for (let gy = 18; gy < height; gy += step) {
          ctx.fillRect(gx, gy, 1.2, 1.2);
        }
      }

      const cx = width * 0.5;
      const cy = height * 0.5;
      const maxR = Math.min(width, height) * 0.43;
      const shellRadii = [
        maxR * 0.25,
        maxR * 0.44,
        maxR * 0.63,
        maxR * 0.81,
        maxR * 0.99,
      ];

      // Update electron transition animation
      if (st.transition) {
        st.transition.elapsed += dt;
        const tNorm = Math.min(1, st.transition.elapsed / st.transition.duration);
        const eased = 1 - Math.pow(1 - tNorm, 3);
        st.displayShell = st.transition.from + (st.transition.to - st.transition.from) * eased;

        if (tNorm >= 1) {
          st.currentShell = st.transition.to;
          st.displayShell = st.transition.to;
          st.transition = null;
        }
      }

      // Advance active photon wave packets
      for (let i = st.photons.length - 1; i >= 0; i--) {
        const p = st.photons[i];
        p.progress += dt * (p.incoming ? 1.15 : 0.72);
        if (p.progress >= 1) {
          st.photons.splice(i, 1);
        }
      }

      // Advance nucleus pulse glow
      if (st.flash > 0) st.flash = Math.max(0, st.flash - dt * 1.8);

      // Smooth angular velocity (faster in inner shells)
      const omega = 2.6 / Math.pow(st.displayShell, 0.85);
      st.angle = (st.angle + omega * dt) % (Math.PI * 2);

      // Draw 5 concentric shells (n = 1..5 -> K, L, M, N, O)
      for (let i = 0; i < 5; i++) {
        const n = i + 1;
        const r = shellRadii[i];
        const isCurrent = Math.round(st.currentShell) === n;
        const isTarget = st.transition && st.transition.to === n;

        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        if (isTarget || isCurrent) {
          ctx.strokeStyle = isTarget ? st.accentColor : 'rgba(56,189,248,0.8)';
          ctx.lineWidth = 2;
          ctx.setLineDash([]);
          ctx.shadowColor = isTarget ? st.accentGlow : 'rgba(56,189,248,0.5)';
          ctx.shadowBlur = 10;
        } else {
          ctx.strokeStyle = 'rgba(148,163,184,0.34)';
          ctx.lineWidth = 1.25;
          ctx.setLineDash([5, 5]);
        }
        ctx.stroke();
        ctx.restore();

        // Shell label K..O at top
        ctx.fillStyle = isCurrent || isTarget ? '#f8fafc' : 'rgba(203,213,225,0.75)';
        ctx.font = `${isCurrent || isTarget ? '700' : '500'} 10px "IBM Plex Mono", sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(`${SHELL_LABELS[i]} (n=${n})`, cx, cy - r + 12);

        // Energy tag on the right side for wider screens
        if (width >= 420) {
          ctx.textAlign = 'left';
          ctx.fillStyle = 'rgba(148,163,184,0.72)';
          ctx.font = '500 9.5px "IBM Plex Mono", monospace';
          ctx.fillText(`${SHELL_ENERGIES[i]} eV`, cx + r + 5, cy + 3);
        }
      }

      // Compute electron position by interpolating shell radius
      const shellIdxF = Math.max(0, Math.min(4, st.displayShell - 1));
      const idxLo = Math.floor(shellIdxF);
      const idxHi = Math.min(4, idxLo + 1);
      const frac = shellIdxF - idxLo;
      const eRadius = shellRadii[idxLo] + (shellRadii[idxHi] - shellRadii[idxLo]) * frac;
      const ex = cx + Math.cos(st.angle) * eRadius;
      const ey = cy + Math.sin(st.angle) * eRadius;

      // Electron orbital trail
      ctx.save();
      for (let i = 1; i <= 16; i++) {
        const tailA = st.angle - i * 0.055;
        const tx = cx + Math.cos(tailA) * eRadius;
        const ty = cy + Math.sin(tailA) * eRadius;
        ctx.beginPath();
        ctx.arc(tx, ty, Math.max(1.2, 4.2 * (1 - i / 17)), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(56,189,248,${0.32 * (1 - i / 17)})`;
        ctx.fill();
      }
      ctx.restore();

      // Transition jump indicator line (subtle vertical-radial dashed trail)
      if (st.transition) {
        const rStart = shellRadii[st.transition.from - 1];
        const sx = cx + Math.cos(st.angle) * rStart;
        const sy = cy + Math.sin(st.angle) * rStart;
        ctx.save();
        ctx.strokeStyle = st.transition.color;
        ctx.lineWidth = 2;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.restore();
      }

      // Glowing hydrogen nucleus (+)
      const nucRadius = width < 420 ? 13 : 16;
      const corona = ctx.createRadialGradient(cx, cy, 2, cx, cy, nucRadius * 2.5);
      corona.addColorStop(0, 'rgba(251,191,36,0.95)');
      corona.addColorStop(0.45, 'rgba(249,115,22,0.45)');
      corona.addColorStop(1, 'rgba(249,115,22,0)');
      ctx.fillStyle = corona;
      ctx.beginPath();
      ctx.arc(cx, cy, nucRadius * 2.5, 0, Math.PI * 2);
      ctx.fill();

      const nucFill = ctx.createRadialGradient(cx - 3, cy - 3, 1, cx, cy, nucRadius);
      nucFill.addColorStop(0, '#fef08a');
      nucFill.addColorStop(0.6, '#f97316');
      nucFill.addColorStop(1, '#c2410c');
      ctx.fillStyle = nucFill;
      ctx.beginPath();
      ctx.arc(cx, cy, nucRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0f172a';
      ctx.font = '800 13px "IBM Plex Mono", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+', cx, cy + 0.5);
      ctx.textBaseline = 'alphabetic';

      // Electron glow flash during transition
      if (st.flash > 0.02) {
        ctx.save();
        const fl = ctx.createRadialGradient(ex, ey, 1, ex, ey, 26 * (1.2 - st.flash * 0.4));
        fl.addColorStop(0, st.accentColor);
        fl.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.globalAlpha = st.flash * 0.7;
        ctx.fillStyle = fl;
        ctx.beginPath();
        ctx.arc(ex, ey, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Orbiting electron (e⁻)
      ctx.save();
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(ex, ey, 6.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(ex - 1.5, ey - 1.5, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#bae6fd';
      ctx.font = '700 9.5px "IBM Plex Mono", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('e⁻', ex, ey - 11);

      // Draw wavy emitted/absorbed photons
      for (const p of st.photons) {
        drawWavyPhoton(
          p.originX === null ? cx : p.originX,
          p.originY === null ? cy : p.originY,
          p.angle,
          p.progress,
          p.color,
          p.glow,
          p.label,
          p.incoming
        );
      }

      // Top-left status badge inside canvas
      ctx.fillStyle = 'rgba(15,23,42,0.78)';
      ctx.strokeStyle = 'rgba(148,163,184,0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(10, 10, 128, 24, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 10.5px "Noto Sans Bengali", "IBM Plex Mono", sans-serif';
      ctx.textAlign = 'left';
      const curN = Math.round(st.currentShell);
      ctx.fillText(`কক্ষপথ: ${SHELL_LABELS[curN - 1]} (n=${toBengaliNumber(curN)})`, 18, 25.5);

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      cancelAnimationFrame(resizeRaf);
      ro.disconnect();
    };
  }, [isDark, simStateRef]);

  return (
    <div
      ref={wrapperRef}
      className="w-full overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 shadow-sm"
    >
      <canvas ref={canvasRef} className="block w-full" aria-label="বোর হাইড্রোজেন পরমাণু সিমুলেশন" />
    </div>
  );
}

function SpectrumBar({ activeTransitionId }) {
  const visLines = [
    { id: 'em-hd', nm: 410, label: 'Hδ', color: '#8b5cf6', note: '410 nm' },
    { id: 'em-5-2', nm: 434, label: 'Hγ', color: '#6366f1', note: '434 nm' },
    { id: 'em-4-2', nm: 486, label: 'Hβ', color: '#06b6d4', note: '486 nm' },
    { id: 'em-3-2', nm: 656, label: 'Hα', color: '#ef4444', note: '656 nm' },
  ];

  const isUvActive = activeTransitionId === 'em-2-1';
  const isIrActive = activeTransitionId === 'em-4-3';

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-950 p-3.5 text-slate-100 dark:border-slate-700 sm:p-4">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-200">
          হাইড্রোজেন বিকিরণ বর্ণালি (Hydrogen Emission Spectrum)
        </span>
        <span className="font-mono text-[11px] text-slate-400">λ = 380 nm – 740 nm (দৃশ্যমান অঞ্চল)</span>
      </div>

      <div className="grid grid-cols-[54px_1fr_54px] items-stretch gap-1.5 sm:grid-cols-[72px_1fr_72px]">
        {/* UV band */}
        <div
          className={`relative flex flex-col items-center justify-center rounded-lg border px-1 py-2 text-center transition-all ${
            isUvActive
              ? 'border-purple-400 bg-purple-950/90 shadow-[0_0_16px_rgba(168,85,247,0.55)]'
              : 'border-slate-800 bg-slate-900/90'
          }`}
        >
          <div
            className={`mb-1 h-7 w-1 rounded-full transition-all ${
              isUvActive ? 'w-1.5 bg-purple-300 shadow-[0_0_12px_#c084fc]' : 'bg-purple-500/45'
            }`}
          />
          <span className="font-mono text-[10px] font-bold text-purple-300">UV</span>
          <span className="text-[9px] text-slate-400">লাইম্যান</span>
        </div>

        {/* Visible Balmer spectrum bar */}
        <div className="relative h-[68px] overflow-hidden rounded-lg border border-slate-800 bg-black">
          {/* Very faint continuous spectrum backdrop */}
          <div
            className="absolute inset-x-0 bottom-0 h-2 opacity-40"
            style={{
              background:
                'linear-gradient(90deg, #4c1d95 0%, #2563eb 20%, #06b6d4 35%, #22c55e 52%, #eab308 68%, #ef4444 86%, #7f1d1d 100%)',
            }}
          />

          {visLines.map((line) => {
            const pct = ((line.nm - 380) / (740 - 380)) * 100;
            const active = activeTransitionId === line.id;
            return (
              <div
                key={line.id}
                style={{ left: `${pct}%` }}
                className="absolute inset-y-0 -translate-x-1/2"
              >
                <div
                  className="mx-auto transition-all duration-300"
                  style={{
                    width: active ? '5px' : '2px',
                    height: '100%',
                    backgroundColor: line.color,
                    opacity: active ? 1 : 0.45,
                    boxShadow: active ? `0 0 14px 3px ${line.color}` : 'none',
                  }}
                />
                <span
                  className={`absolute top-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded px-1 py-0.5 font-mono text-[9.5px] font-bold transition-all ${
                    active ? 'bg-slate-900/95 text-white ring-1 ring-white/40' : 'text-slate-300/75'
                  }`}
                >
                  {line.label}
                </span>
                {active && (
                  <span className="absolute bottom-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-black/85 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-white">
                    {line.note}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* IR band */}
        <div
          className={`relative flex flex-col items-center justify-center rounded-lg border px-1 py-2 text-center transition-all ${
            isIrActive
              ? 'border-orange-400 bg-orange-950/90 shadow-[0_0_16px_rgba(249,115,22,0.55)]'
              : 'border-slate-800 bg-slate-900/90'
          }`}
        >
          <div
            className={`mb-1 h-7 w-1 rounded-full transition-all ${
              isIrActive ? 'w-1.5 bg-orange-300 shadow-[0_0_12px_#fb923c]' : 'bg-orange-500/45'
            }`}
          />
          <span className="font-mono text-[10px] font-bold text-orange-300">IR</span>
          <span className="text-[9px] text-slate-400">প্যাশ্চেন</span>
        </div>
      </div>
    </div>
  );
}

function SimulationTab() {
  const isDark = useIsDarkMode();
  const [activeTransition, setActiveTransition] = useState({
    id: 'em-3-2',
    from: 3,
    to: 2,
  });

  const simStateRef = useRef({
    currentShell: 2,
    displayShell: 2,
    angle: -0.6,
    transition: null,
    photons: [],
    flash: 0,
    accentColor: '#ef4444',
    accentGlow: 'rgba(239,68,68,0.65)',
  });

  const physics = useMemo(
    () => computeTransitionPhysics(activeTransition.from, activeTransition.to),
    [activeTransition]
  );
  const meta = useMemo(
    () => getTransitionMeta(activeTransition.from, activeTransition.to),
    [activeTransition]
  );

  const triggerTransition = (item, isEmission) => {
    setActiveTransition({ id: item.id, from: item.from, to: item.to });
    const st = simStateRef.current;
    const tMeta = getTransitionMeta(item.from, item.to);
    const tPhys = computeTransitionPhysics(item.from, item.to);

    st.currentShell = item.from;
    st.displayShell = item.from;
    st.accentColor = tMeta.color;
    st.accentGlow = tMeta.glow;
    st.flash = 1;
    st.transition = {
      from: item.from,
      to: item.to,
      elapsed: 0,
      duration: 0.65,
      color: tMeta.color,
    };

    const photonAngle = -Math.PI * 0.18 + (Math.random() - 0.5) * 0.55;
    st.photons.push({
      originX: null,
      originY: null,
      angle: photonAngle,
      progress: 0,
      color: tMeta.color,
      glow: tMeta.glow,
      label: isEmission
        ? `hν · ${Math.round(tPhys.lambdaNm)} nm`
        : `+${tPhys.deltaE.toFixed(1)} eV`,
      incoming: !isEmission,
    });
  };

  return (
    <div className="space-y-4">
      <GuidedBanner text="নিচের যেকোনো শক্তি শোষণ বা বিকিরণ বোতামে ট্যাপ করে দেখুন—কীভাবে ইলেকট্রন এক কক্ষপথ থেকে আরেকটিতে লাফ দেয় এবং রঙিন বর্ণালি তৈরি করে!" />

      {/* Bohr Atom HTML5 Canvas */}
      <BohrCanvas simStateRef={simStateRef} isDark={isDark} />

      {/* Live Readout Strip */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl border border-white/60 bg-white/75 p-2.5 backdrop-blur-md shadow-xs dark:border-white/15 dark:bg-slate-900/70 sm:p-3.5">
          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">ইলেকট্রন স্থানান্তর</p>
          <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white">
            n={toBengaliNumber(activeTransition.from)} → n={toBengaliNumber(activeTransition.to)}
          </p>
          <p className="text-[10.5px] font-medium text-slate-600 dark:text-slate-300">
            {SHELL_LABELS[activeTransition.from - 1]} → {SHELL_LABELS[activeTransition.to - 1]} স্তর
          </p>
        </div>

        <div className="rounded-xl border border-white/60 bg-white/75 p-2.5 backdrop-blur-md shadow-xs dark:border-white/15 dark:bg-slate-900/70 sm:p-3.5">
          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">তরঙ্গদৈর্ঘ্য (λ)</p>
          <p
            className="mt-0.5 font-mono text-base font-bold tabular-nums"
            style={{ color: meta.color }}
          >
            {formatBn(physics.lambdaNm, 1)} nm
          </p>
          <p className="text-[10.5px] font-medium text-slate-600 dark:text-slate-300">{meta.code}</p>
        </div>

        <div className="rounded-xl border border-white/60 bg-white/75 p-2.5 backdrop-blur-md shadow-xs dark:border-white/15 dark:bg-slate-900/70 sm:p-3.5">
          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
            শক্তির পার্থক্য (ΔE)
          </p>
          <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-slate-800 dark:text-slate-100">
            {physics.isEmission ? '−' : '+'}
            {formatBn(physics.deltaE, 2)} eV
          </p>
          <p className="text-[10.5px] text-slate-600 dark:text-slate-300">
            {physics.isEmission ? 'বিকিরিত ফোটন' : 'শোষিত ফোটন'}
          </p>
        </div>

        <div className="rounded-xl border border-white/60 bg-white/75 p-2.5 backdrop-blur-md shadow-xs dark:border-white/15 dark:bg-slate-900/70 sm:p-3.5">
          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">কম্পাঙ্ক (ν)</p>
          <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-slate-800 dark:text-slate-100">
            {formatBn(physics.freqHz / 1e14, 2)} ×10¹⁴
          </p>
          <p className="truncate text-[10.5px] text-slate-600 dark:text-slate-300">
            Hz · {meta.region}
          </p>
        </div>
      </div>

      {/* Hydrogen Emission Spectrum Bar right below Readouts */}
      <SpectrumBar activeTransitionId={physics.isEmission ? activeTransition.id : ''} />

      {/* Interactive Transition Buttons */}
      <div className="grid gap-3 md:grid-cols-2">
        {/* Absorption */}
        <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
          <div className="mb-2.5 flex items-center gap-2 text-sm font-bold text-sky-700 dark:text-sky-300">
            <Zap className="h-4 w-4" aria-hidden="true" />
            <span>শক্তি শোষণ (Excite)</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {EXCITE_TRANSITIONS.map((item) => {
              const selected = activeTransition.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => triggerTransition(item, false)}
                  className={`min-h-[44px] flex-1 min-w-[130px] rounded-xl border px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                    selected
                      ? 'border-sky-500 bg-sky-50/90 text-sky-900 dark:border-sky-400 dark:bg-sky-950/70 dark:text-sky-100'
                      : 'border-white/60 bg-white/60 text-slate-800 hover:bg-white/90 dark:border-white/10 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="block font-mono text-xs font-bold">{item.label}</span>
                  <span className="block text-[10.5px] text-slate-600 dark:text-slate-300">
                    {item.desc}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Emission */}
        <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
          <div className="mb-2.5 flex items-center gap-2 text-sm font-bold text-amber-700 dark:text-amber-300">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>শক্তি বিকিরণ (Emit Photon)</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {EMIT_TRANSITIONS.map((item) => {
              const selected = activeTransition.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => triggerTransition(item, true)}
                  className={`flex min-h-[44px] flex-1 min-w-[140px] items-center gap-2 rounded-xl border px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                    selected
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-slate-100 dark:text-slate-900'
                      : 'border-white/60 bg-white/60 text-slate-800 hover:bg-white/90 dark:border-white/10 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded-full ring-2 ring-white/40"
                    style={{ backgroundColor: item.color }}
                    aria-hidden="true"
                  />
                  <span className="min-w-0">
                    <span className="block font-mono text-xs font-bold">{item.label}</span>
                    <span
                      className={`block truncate text-[10.5px] ${
                        selected
                          ? 'text-slate-300 dark:text-slate-600'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {item.shortTag}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Live Rydberg Equation Calculation Breakdown */}
      <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <p className="mb-1.5 text-xs font-bold text-slate-900 dark:text-white">
          রিডবার্গ সমীকরণে তাৎক্ষণিক হিসাব ({meta.series})
        </p>
        <div className="flex flex-wrap items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
          <FormulaRenderer
            inline
            latex={`\\frac{1}{\\lambda} = R_H\\left(\\frac{1}{${physics.n1}^2} - \\frac{1}{${physics.n2}^2}\\right)`}
            html={`1 / λ = R<sub>H</sub> (1 / ${toBengaliNumber(physics.n1)}<sup>2</sup> − 1 / ${toBengaliNumber(physics.n2)}<sup>2</sup>)`}
          />
          <span className="text-slate-400">⇒</span>
          <span className="font-mono font-bold text-slate-900 dark:text-white">
            λ = {formatBn(physics.lambdaNm, 1)} nm
          </span>
          <span className="text-slate-400">|</span>
          <span className="font-mono font-semibold text-slate-800 dark:text-slate-100">
            ΔE = {formatBn(physics.deltaE, 2)} eV
          </span>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Tab 2: 5-Step Derivation                                                   */
/* -------------------------------------------------------------------------- */

const DERIVATION_STEPS = [
  {
    step: 1,
    title: 'কৌণিক ভরবেগের কোয়ান্টায়ন ও কেন্দ্রমুখী বলের সমতা',
    explanation:
      'নীলস বোরের মডেল বলে, ইলেকট্রন নিউক্লিয়াসের চারদিকে ঘোরার সময় স্থির বৈদ্যুতিক আকর্ষণ বল থেকেই প্রয়োজনীয় কেন্দ্রমুখী বল পায়। আর কৌণিক ভরবেগ সবসময় h / 2π-এর পূর্ণ সংখ্যার গুণিতক হয়।',
    formulaHtml: 'mv<sup>2</sup> / r = e<sup>2</sup> / r<sup>2</sup>  এবং  mvr = nh / (2π)',
    formulaLatex: '\\frac{mv^2}{r} = \\frac{e^2}{r^2} ; mvr = \\frac{nh}{2\\pi}',
    note: 'CGS এককে হাইড্রোজেন (Z = 1) পরমাণুর জন্য প্রযোজ্য; SI এককে ডান পাশে 1 / (4πε₀) গুণ হয়।',
  },
  {
    step: 2,
    title: 'n-তম কক্ষপথের ব্যাসার্ধ (rₙ) নির্ণয়',
    explanation:
      'দ্বিতীয় সমীকরণ থেকে বেগ v = nh / (2πmr) বের করে প্রথম সমীকরণে বসালেই n-তম অনুমোদিত কক্ষপথের ব্যাসার্ধ পাওয়া যায়।',
    formulaHtml: 'r<sub>n</sub> = (n<sup>2</sup> h<sup>2</sup>) / (4π<sup>2</sup> m e<sup>2</sup>)',
    formulaLatex: 'r_n = \\frac{n^2 h^2}{4\\pi^2 m e^2}',
    note: 'প্রথম কক্ষপথের (n = 1) ব্যাসার্ধই বোর ব্যাসার্ধ r₁ ≈ 0.529 Å।',
  },
  {
    step: 3,
    title: 'ইলেকট্রনের মোট শক্তি (Eₙ) হিসাব',
    explanation:
      'মোট শক্তি Eₙ = গতিশক্তি (½mv²) + স্থিতিশক্তি (−e²/r) = −e² / (2rₙ)। এখানে rₙ-এর মান বসালে প্রতিটি কক্ষপথের নির্দিষ্ট শক্তির সমীকরণ পাওয়া যায়।',
    formulaHtml: 'E<sub>n</sub> = −(2π<sup>2</sup> m e<sup>4</sup>) / (n<sup>2</sup> h<sup>2</sup>) = −13.6 / n<sup>2</sup> eV',
    formulaLatex: 'E_n = -\\frac{2\\pi^2 m e^4}{n^2 h^2} ; E_n = -\\frac{13.6}{n^2}\\,\\text{eV}',
    note: 'ঋণাত্মক চিহ্ন বোঝায় ইলেকট্রনটি নিউক্লিয়াসের আকর্ষণে আবদ্ধ; n বাড়লে শক্তি বাড়ে (কম ঋণাত্মক হয়)।',
  },
  {
    step: 4,
    title: 'দুটি শক্তিস্তরের পার্থক্য ও বিকিরিত ফোটনের কম্পাঙ্ক',
    explanation:
      'ইলেকট্রন উচ্চ শক্তিস্তর n₂ থেকে নিম্ন শক্তিস্তর n₁-এ নেমে এলে ΔE = E₂ − E₁ পরিমাণ শক্তি ফোটন হিসেবে বের হয়, যার শক্তি ΔE = hν = hc / λ।',
    formulaHtml: 'hc / λ = E<sub>2</sub> − E<sub>1</sub> = (2π<sup>2</sup> m e<sup>4</sup> / h<sup>2</sup>)(1 / n<sub>1</sub><sup>2</sup> − 1 / n<sub>2</sub><sup>2</sup>)',
    formulaLatex: '\\frac{hc}{\\lambda} = E_2 - E_1 ; \\frac{hc}{\\lambda} = \\frac{2\\pi^2 m e^4}{h^2}\\left(\\frac{1}{n_1^2} - \\frac{1}{n_2^2}\\right)',
    note: 'n₂ > n₁ হলে শক্তি বিকিরিত হয় (উৎসর্জন বর্ণালি) আর n₁ → n₂ হলে শক্তি শোষিত হয়।',
  },
  {
    step: 5,
    title: 'রিডবার্গ সমীকরণ (Rydberg Equation)',
    explanation:
      'উভয় পক্ষকে hc দিয়ে ভাগ করে ধ্রুবক অংশটিকে রিডবার্গ ধ্রুবক R_H লিখলে হাইড্রোজেনের বর্ণালি রেখার তরঙ্গদৈর্ঘ্য বের করার চূড়ান্ত সমীকরণ পাওয়া যায়।',
    formulaHtml: '1 / λ = R<sub>H</sub> (1 / n<sub>1</sub><sup>2</sup> − 1 / n<sub>2</sub><sup>2</sup>)',
    formulaLatex: '\\frac{1}{\\lambda} = R_H\\left(\\frac{1}{n_1^2} - \\frac{1}{n_2^2}\\right)',
    note: 'R_H = (2π² m e⁴) / (c h³) ≈ 1.097 × 10⁷ m⁻¹ (SI এককে R_H = m e⁴ / 8ε₀² c h³)।',
  },
];

function DerivationTab() {
  const [visibleSteps, setVisibleSteps] = useState(1);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/60 bg-white/75 px-3 py-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:px-5">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            ধাপে ধাপে শক্তি ও রিডবার্গ সমীকরণের প্রতিপাদন
          </h3>
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
            অগ্রগতি: {toBengaliNumber(visibleSteps)} / {toBengaliNumber(DERIVATION_STEPS.length)} ধাপ
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={visibleSteps <= 1}
            onClick={() => setVisibleSteps((s) => Math.max(1, s - 1))}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-white/60 bg-white/70 px-3 text-xs font-semibold text-slate-800 transition-colors hover:bg-white disabled:opacity-45 dark:border-white/15 dark:bg-slate-800/70 dark:text-slate-100"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>পূর্ববর্তী</span>
          </button>
          <button
            type="button"
            onClick={() =>
              setVisibleSteps((s) => (s < DERIVATION_STEPS.length ? s + 1 : DERIVATION_STEPS.length))
            }
            disabled={visibleSteps >= DERIVATION_STEPS.length}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-sky-600 px-3.5 text-xs font-bold text-white transition-colors hover:bg-sky-700 disabled:opacity-45 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
          >
            <span>পরবর্তী ধাপ</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-2 overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700/80">
        <div
          className="h-full rounded-full bg-sky-600 transition-all duration-300 dark:bg-sky-400"
          style={{ width: `${(visibleSteps / DERIVATION_STEPS.length) * 100}%` }}
        />
      </div>

      <div className="space-y-3">
        {DERIVATION_STEPS.slice(0, visibleSteps).map((item) => (
          <div
            key={item.step}
            className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5"
          >
            <div className="mb-2 flex items-center gap-2.5">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sky-600 font-mono text-xs font-bold text-white dark:bg-sky-500 dark:text-slate-950">
                {toBengaliNumber(item.step)}
              </span>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">{item.title}</h4>
            </div>
            <p className="mb-3 text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200">
              {item.explanation}
            </p>
            <FormulaRenderer
              latex={item.formulaLatex}
              html={item.formulaHtml}
              label=""
              className="py-3 text-[13px] sm:text-base"
            />
            <p className="mt-2.5 text-xs font-medium text-slate-600 dark:text-slate-300">{item.note}</p>
          </div>
        ))}
      </div>

      {visibleSteps < DERIVATION_STEPS.length && (
        <button
          type="button"
          onClick={() => setVisibleSteps(DERIVATION_STEPS.length)}
          className="w-full min-h-[42px] rounded-xl border border-dashed border-sky-400/70 bg-sky-50/75 text-xs font-semibold text-sky-800 backdrop-blur-sm transition-colors hover:bg-sky-100 dark:border-sky-500/50 dark:bg-sky-950/40 dark:text-sky-200"
        >
          এক ক্লিকে সবগুলো ধাপ দেখুন
        </button>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Tab 3: Why & How Accordions                                                */
/* -------------------------------------------------------------------------- */

const WHY_ITEMS = [
  {
    id: 'collapse',
    q: 'ইলেকট্রন শক্তি হারিয়ে নিউক্লিয়াসে পড়ে যায় না কেন?',
    a: 'রাদারফোর্ডের মডেলে ত্বরিত ইলেকট্রন ক্রমাগত শক্তি বিকিরণ করে নিউক্লিয়াসে পড়ে যাওয়ার কথা ছিল। কিন্তু নীলস বোর দেখান যে পরমাণুতে ইলেকট্রন যেকোনো কক্ষপথে থাকতে পারে না—কেবল নির্দিষ্ট অনুমোদিত "স্থির কক্ষপথে" (Stationary Orbits) আবর্তন করতে পারে, যেখানে কৌণিক ভরবেগ mvr = nh/(2π)। এসব কক্ষপথে ঘোরার সময় ইলেকট্রন কোনো শক্তি বিকিরণ বা শোষণ করে না। কেবল এক কক্ষপথ থেকে অন্য কক্ষপথে লাফ দিলেই ফোটন আদান-প্রদান ঘটে।',
  },
  {
    id: 'many-lines',
    q: 'হাইড্রোজেনের একটিমাত্র ইলেকট্রন থাকা সত্ত্বেও বর্ণালিতে অসংখ্য রেখা দেখা যায় কেন?',
    a: 'বর্ণালি পরীক্ষায় কখনো একটি একক হাইড্রোজেন পরমাণু নেওয়া হয় না; ডিসচার্জ টিউবে কোটি কোটি (মোল সংখ্যক) হাইড্রোজেন পরমাণু থাকে। বাহ্যিক শক্তি পেলে ভিন্ন ভিন্ন পরমাণুর ইলেকট্রন ভিন্ন ভিন্ন উচ্চ শক্তিস্তরে (n = 3, 4, 5, 6...) উত্তেজিত হয়। পরে ফেরার সময় কেউ n=3→2, কেউ n=4→2, কেউ n=5→2 বা n=2→1—এভাবে অসংখ্য সম্ভাব্য ধাপে শক্তি বিকিরণ করে। প্রতিটি ভিন্ন লাফের ΔE আলাদা হওয়ায় বর্ণালিতে অসংখ্য উজ্জ্বল রেখা দেখা যায়।',
  },
  {
    id: 'balmer-visible',
    q: 'বামার সিরিজ দেখা যায় কিন্তু লাইম্যান বা প্যাশ্চেন খালি চোখে দেখা যায় না কেন?',
    a: 'মানুষের চোখ কেবল প্রায় ৩৮০ nm থেকে ৭৪০ nm তরঙ্গদৈর্ঘ্যের আলো দেখতে পায়। বামার সিরিজে (n₂ → n₁ = 2) বিকিরিত ফোটনের তরঙ্গদৈর্ঘ্য ঠিক এই দৃশ্যমান সীমায় পড়ে (Hα: 656 nm লাল, Hβ: 486 nm সায়ান, Hγ: 434 nm নীল)। কিন্তু লাইম্যান সিরিজে (n₂ → 1) শক্তির পার্থক্য অনেক বেশি হওয়ায় তরঙ্গদৈর্ঘ্য হয় ১০০–১২২ nm (অতিবেগুনি বা UV), আর প্যাশ্চেন সিরিজে (n₂ → 3) শক্তির পার্থক্য কম হওয়ায় তরঙ্গদৈর্ঘ্য হয় ৮২০–১৮৭৫ nm (অবলোহিত বা IR)—উভয়ই মানুষের চোখের দৃষ্টিসীমার বাইরে।',
  },
];

function WhyHowTab() {
  const [openId, setOpenId] = useState(WHY_ITEMS[0].id);

  return (
    <div className="space-y-3">
      {WHY_ITEMS.map((item, idx) => {
        const isOpen = openId === item.id;
        return (
          <div
            key={item.id}
            className="overflow-hidden rounded-2xl border border-white/60 bg-white/75 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70"
          >
            <button
              type="button"
              onClick={() => setOpenId(isOpen ? '' : item.id)}
              aria-expanded={isOpen}
              className="flex min-h-[56px] w-full items-center justify-between gap-3 px-3.5 py-3.5 text-left transition-colors hover:bg-white/60 dark:hover:bg-slate-800/60 sm:px-4"
            >
              <div className="flex items-center gap-3">
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-100 font-mono text-xs font-bold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                  {toBengaliNumber(idx + 1)}
                </span>
                <span className="text-sm font-bold text-slate-900 dark:text-white">{item.q}</span>
              </div>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-slate-500 transition-transform duration-200 ${
                  isOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>
            {isOpen && (
              <div className="border-t border-white/50 bg-white/45 px-3.5 py-3.5 text-sm font-normal leading-relaxed text-slate-700 dark:border-white/10 dark:bg-slate-950/35 dark:text-slate-200 sm:px-4">
                {item.a}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Tab 4: Virtual Practical — Flame Test (শিখা পরীক্ষা)                       */
/* -------------------------------------------------------------------------- */

const FLAME_SALTS = [
  {
    id: 'na',
    ion: 'Na⁺',
    name: 'সোডিয়াম',
    salt: 'NaCl',
    colorName: 'সোনালী হলুদ (Golden Yellow)',
    hex: '#facc15',
    outerHex: '#f59e0b',
    coreHex: '#fef9c3',
    lambdaNm: '589 nm',
    remark: 'খুবই উজ্জ্বল; কোবাল্ট ব্লু গ্লাস দিয়ে অদৃশ্য',
  },
  {
    id: 'k',
    ion: 'K⁺',
    name: 'পটাশিয়াম',
    salt: 'KCl',
    colorName: 'বেগুনি / লাইলাক (Violet)',
    hex: '#c084fc',
    outerHex: '#9333ea',
    coreHex: '#f3e8ff',
    lambdaNm: '404 / 766 nm',
    remark: 'কোবাল্ট ব্লু গ্লাস দিয়ে গোলাপি লাল দেখায়',
  },
  {
    id: 'ca',
    ion: 'Ca²⁺',
    name: 'ক্যালসিয়াম',
    salt: 'CaCl₂',
    colorName: 'ইটের মতো লাল (Brick Red)',
    hex: '#f97316',
    outerHex: '#dc2626',
    coreHex: '#ffedd5',
    lambdaNm: '622 nm',
    remark: 'ব্লু গ্লাস দিয়ে হালকা সবুজাভ দেখায়',
  },
  {
    id: 'cu',
    ion: 'Cu²⁺',
    name: 'কপার',
    salt: 'CuSO₄',
    colorName: 'নীলাভ সবুজ (Blue-Green)',
    hex: '#14b8a6',
    outerHex: '#0284c7',
    coreHex: '#ccfbf1',
    lambdaNm: '515 nm',
    remark: 'হ্যালোজেন যুক্ত হলে আরও উজ্জ্বল সবুজ হয়',
  },
  {
    id: 'ba',
    ion: 'Ba²⁺',
    name: 'বেরিয়াম',
    salt: 'BaCl₂',
    colorName: 'আপেল সবুজ (Apple Green)',
    hex: '#84cc16',
    outerHex: '#4d7c0f',
    coreHex: '#ecfccb',
    lambdaNm: '524 nm',
    remark: 'হালকা হলুদাভ সবুজ শিখা দেয়',
  },
];

function FlameTestCanvas({ selectedSalt, loopStage }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const stateRef = useRef({
    salt: selectedSalt,
    stage: loopStage, // 'idle' | 'dipping' | 'flame'
    loopPos: 0, // 0 = rest, 1 = dish, 2 = flame
    colorMix: 0, // 0 = normal blue flame, 1 = full metal ion flame
  });

  useEffect(() => {
    stateRef.current.salt = selectedSalt;
    stateRef.current.stage = loopStage;
  }, [selectedSalt, loopStage]);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = wrapper.getBoundingClientRect();
      const nextWidth = Math.max(280, Math.floor(rect.width));
      const nextHeight = nextWidth < 500 ? 245 : 310;
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      if (nextWidth === width && nextHeight === height && nextDpr === dpr) return;
      width = nextWidth;
      height = nextHeight;
      dpr = nextDpr;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = '100%';
      canvas.style.height = `${height}px`;
    };

    resize();
    let resizeRaf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(resize);
    });
    ro.observe(wrapper);

    const parseHex = (hex) => {
      const clean = hex.replace('#', '');
      return [
        parseInt(clean.slice(0, 2), 16),
        parseInt(clean.slice(2, 4), 16),
        parseInt(clean.slice(4, 6), 16),
      ];
    };
    const lerpRgb = (a, b, t) =>
      `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)})`;

    let rafId = 0;
    let lastTs = performance.now();
    let tAccum = 0;

    const draw = (ts) => {
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;
      tAccum += dt;
      const st = stateRef.current;

      const targetMix = st.stage === 'flame' ? 1 : 0;
      st.colorMix += (targetMix - st.colorMix) * Math.min(1, dt * 4.5);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Dark lab bench backdrop for crisp flame visibility
      const bg = ctx.createLinearGradient(0, 0, 0, height);
      bg.addColorStop(0, '#090d16');
      bg.addColorStop(0.76, '#111827');
      bg.addColorStop(1, '#1e293b');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Bench surface
      const benchY = height - 42;
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, benchY, width, 42);
      ctx.fillStyle = '#475569';
      ctx.fillRect(0, benchY, width, 3);

      const burnerX = width * 0.56;
      const nozzleY = benchY - 118;

      // Ambient glow behind flame
      const saltOuterRgb = parseHex(st.salt.outerHex);
      const saltMainRgb = parseHex(st.salt.hex);
      const saltCoreRgb = parseHex(st.salt.coreHex);
      const blueOuterRgb = [29, 78, 216];
      const blueMainRgb = [56, 189, 248];
      const blueCoreRgb = [224, 242, 254];

      const flicker = Math.sin(tAccum * 19) * 3 + Math.cos(tAccum * 31) * 1.8;
      const flameH = 112 + flicker * 2.2;
      const flameW = 36 + Math.sin(tAccum * 14) * 2;

      const outerGlow = ctx.createRadialGradient(
        burnerX,
        nozzleY - flameH * 0.45,
        4,
        burnerX,
        nozzleY - flameH * 0.45,
        125
      );
      outerGlow.addColorStop(
        0,
        st.colorMix > 0.08 ? `${st.salt.hex}55` : 'rgba(56,189,248,0.25)'
      );
      outerGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = outerGlow;
      ctx.beginPath();
      ctx.arc(burnerX, nozzleY - flameH * 0.45, 125, 0, Math.PI * 2);
      ctx.fill();

      // Watch glass with salt solution on left
      const dishX = width * 0.24;
      const dishY = benchY - 8;
      ctx.save();
      ctx.fillStyle = 'rgba(226,232,240,0.2)';
      ctx.strokeStyle = 'rgba(203,213,225,0.6)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(dishX, dishY, 38, 12, 0, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Salt liquid inside watch glass
      ctx.fillStyle = `${st.salt.hex}99`;
      ctx.beginPath();
      ctx.ellipse(dishX, dishY - 1, 31, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 11px "IBM Plex Mono", "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${st.salt.salt} দ্রবণ`, dishX, dishY + 24);
      ctx.restore();

      // Bunsen burner base & barrel
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.moveTo(burnerX - 42, benchY);
      ctx.lineTo(burnerX + 42, benchY);
      ctx.lineTo(burnerX + 26, benchY - 16);
      ctx.lineTo(burnerX - 26, benchY - 16);
      ctx.closePath();
      ctx.fill();

      const barrelGrad = ctx.createLinearGradient(burnerX - 13, 0, burnerX + 13, 0);
      barrelGrad.addColorStop(0, '#475569');
      barrelGrad.addColorStop(0.45, '#cbd5e1');
      barrelGrad.addColorStop(1, '#334155');
      ctx.fillStyle = barrelGrad;
      ctx.fillRect(burnerX - 12, nozzleY, 24, benchY - 16 - nozzleY);

      // Collar / air hole
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(burnerX - 14, benchY - 34, 28, 14);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(burnerX, benchY - 27, 6, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Outer flame cone (smoothly shifts color)
      ctx.save();
      const outerGrad = ctx.createLinearGradient(burnerX, nozzleY, burnerX, nozzleY - flameH);
      outerGrad.addColorStop(0, lerpRgb(blueOuterRgb, saltOuterRgb, st.colorMix));
      outerGrad.addColorStop(0.55, lerpRgb(blueMainRgb, saltMainRgb, st.colorMix));
      outerGrad.addColorStop(1, `${lerpRgb(blueMainRgb, saltMainRgb, st.colorMix).replace('rgb', 'rgba').replace(')', ',0.08)')}`);
      ctx.fillStyle = outerGrad;
      ctx.beginPath();
      ctx.moveTo(burnerX - 14, nozzleY);
      ctx.bezierCurveTo(
        burnerX - flameW,
        nozzleY - flameH * 0.35,
        burnerX - flameW * 0.45,
        nozzleY - flameH * 0.78,
        burnerX + flicker * 0.5,
        nozzleY - flameH
      );
      ctx.bezierCurveTo(
        burnerX + flameW * 0.45,
        nozzleY - flameH * 0.78,
        burnerX + flameW,
        nozzleY - flameH * 0.35,
        burnerX + 14,
        nozzleY
      );
      ctx.closePath();
      ctx.fill();

      // Inner luminous cone
      const innerH = flameH * 0.48;
      ctx.fillStyle = lerpRgb(blueCoreRgb, saltCoreRgb, st.colorMix * 0.75);
      ctx.beginPath();
      ctx.moveTo(burnerX - 8, nozzleY);
      ctx.quadraticCurveTo(burnerX - 10, nozzleY - innerH * 0.65, burnerX + flicker * 0.25, nozzleY - innerH);
      ctx.quadraticCurveTo(burnerX + 10, nozzleY - innerH * 0.65, burnerX + 8, nozzleY);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Rising glowing sparks when ion is burning in the flame
      if (st.colorMix > 0.25) {
        for (let i = 0; i < 6; i++) {
          const syNorm = (tAccum * 0.9 + i * 0.17) % 1;
          const sx = burnerX + Math.sin(tAccum * 4 + i * 2.1) * 14 * (1 - syNorm * 0.4);
          const sy = nozzleY - 58 - syNorm * 95;
          ctx.fillStyle = st.salt.hex;
          ctx.globalAlpha = (1 - syNorm) * st.colorMix * 0.9;
          ctx.beginPath();
          ctx.arc(sx, sy, 2 + (1 - syNorm) * 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      // Platinum wire loop position interpolated smoothly
      const targetTipX =
        st.stage === 'dipping'
          ? dishX
          : st.stage === 'flame'
            ? burnerX - 4
            : width * 0.82;
      const targetTipY =
        st.stage === 'dipping'
          ? dishY - 3
          : st.stage === 'flame'
            ? nozzleY - flameH * 0.56
            : benchY - 120;

      if (st.tipX === undefined) {
        st.tipX = targetTipX;
        st.tipY = targetTipY;
      }
      st.tipX += (targetTipX - st.tipX) * Math.min(1, dt * 6);
      st.tipY += (targetTipY - st.tipY) * Math.min(1, dt * 6);

      const handleX = st.stage === 'flame' ? st.tipX + 95 : st.tipX + 75;
      const handleY = st.stage === 'dipping' ? st.tipY - 62 : st.tipY - 18;

      // Wire rod
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(handleX, handleY);
      ctx.lineTo(st.tipX, st.tipY);
      ctx.stroke();

      // Insulated glass rod handle
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(handleX, handleY);
      ctx.lineTo(handleX + 42, handleY - 12);
      ctx.stroke();

      // Platinum loop ring
      ctx.strokeStyle = st.stage === 'flame' ? st.salt.coreHex : '#e2e8f0';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(st.tipX, st.tipY, 5.5, 0, Math.PI * 2);
      ctx.stroke();

      if (st.stage === 'dipping') {
        ctx.fillStyle = st.salt.hex;
        ctx.beginPath();
        ctx.arc(st.tipX, st.tipY, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Live flame status label
      ctx.fillStyle = 'rgba(15,23,42,0.82)';
      ctx.strokeStyle = 'rgba(148,163,184,0.3)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(12, 12, Math.min(240, width - 24), 28, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = st.stage === 'flame' ? st.salt.hex : '#e2e8f0';
      ctx.font = '700 11px "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'left';
      const statusText =
        st.stage === 'dipping'
          ? `${st.salt.ion} লবণ প্লাটিনাম লুপে নেওয়া হচ্ছে...`
          : st.stage === 'flame'
            ? `${st.salt.ion} → ${st.salt.colorName}`
            : 'সাধারণ জারণ শিখা (লবণ নির্বাচন করুন)';
      ctx.fillText(statusText, 20, 30);

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      cancelAnimationFrame(resizeRaf);
      ro.disconnect();
    };
  }, []);

  return (
    <div
      ref={wrapperRef}
      className="w-full overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 shadow-sm"
    >
      <canvas ref={canvasRef} className="block w-full" aria-label="বুনসেন বার্নার শিখা পরীক্ষা সিমুলেশন" />
    </div>
  );
}

function PracticalTab() {
  const [selectedId, setSelectedId] = useState('na');
  const [loopStage, setLoopStage] = useState('idle'); // 'idle' | 'dipping' | 'flame'
  const [hasSample, setHasSample] = useState(false);
  const [readings, setReadings] = useState([]);

  const selectedSalt = useMemo(
    () => FLAME_SALTS.find((s) => s.id === selectedId) || FLAME_SALTS[0],
    [selectedId]
  );

  const handleSelectSalt = (id) => {
    setSelectedId(id);
    setHasSample(false);
    setLoopStage('idle');
  };

  const handleDip = () => {
    setLoopStage('dipping');
    setHasSample(true);
  };

  const handleHoldFlame = () => {
    if (!hasSample) setHasSample(true);
    setLoopStage('flame');
  };

  const handleRecordReading = () => {
    if (loopStage !== 'flame') {
      setLoopStage('flame');
    }
    setReadings((prev) => [
      {
        uid: `${selectedSalt.id}-${Date.now()}`,
        ion: selectedSalt.ion,
        salt: selectedSalt.salt,
        colorName: selectedSalt.colorName,
        hex: selectedSalt.hex,
        lambdaNm: selectedSalt.lambdaNm,
        remark: selectedSalt.remark,
      },
      ...prev.filter((r) => r.ion !== selectedSalt.ion),
    ]);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <PracticalStepHeader
          step={1}
          title="পরীক্ষার মান ঠিক করুন"
          hint="শিখা পরীক্ষার জন্য একটি লবণ দ্রবণ বেছে নিন"
        />
        <div className="flex flex-wrap gap-1.5">
          {FLAME_SALTS.map((salt) => {
            const active = salt.id === selectedId;
            return (
              <button
                key={salt.id}
                type="button"
                onClick={() => handleSelectSalt(salt.id)}
                className={`flex min-h-[46px] flex-1 min-w-[100px] flex-col items-center justify-center rounded-xl border px-2.5 py-2 text-center transition-colors ${
                  active
                    ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-slate-100 dark:text-slate-900'
                    : 'border-white/60 bg-white/60 text-slate-800 hover:bg-white/90 dark:border-white/10 dark:bg-slate-800/60 dark:text-slate-200'
                }`}
              >
                <span className="flex items-center gap-1.5 font-mono text-sm font-bold">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: salt.hex }}
                    aria-hidden="true"
                  />
                  {salt.ion}
                </span>
                <span
                  className={`text-[10.5px] ${
                    active ? 'text-slate-300 dark:text-slate-600' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {salt.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Animated Bunsen Burner */}
      <div className="space-y-2.5 rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <PracticalStepHeader
          step={2}
          title="রিডিং সংগ্রহ করুন"
          hint="দ্রবণে ডুবিয়ে শিখায় ধরুন এবং পর্যবেক্ষণ খাতায় টুকে রাখুন"
        />
        <FlameTestCanvas selectedSalt={selectedSalt} loopStage={loopStage} />

        {/* Control Buttons */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={handleDip}
            className="min-h-[44px] flex-1 min-w-[130px] rounded-xl border border-white/60 bg-white/70 px-3 text-xs font-bold text-slate-800 transition-colors hover:bg-white dark:border-white/15 dark:bg-slate-800/70 dark:text-slate-100"
          >
            ১. দ্রবণে ডোবান
          </button>
          <button
            type="button"
            onClick={handleHoldFlame}
            className="min-h-[44px] flex-1 min-w-[130px] rounded-xl bg-orange-600 px-3 text-xs font-bold text-white transition-colors hover:bg-orange-700 dark:bg-orange-500 dark:text-slate-950"
          >
            ২. শিখায় ধরুন
          </button>
          <button
            type="button"
            onClick={() => setLoopStage('idle')}
            className="min-h-[44px] flex-1 min-w-[120px] rounded-xl border border-white/60 bg-white/55 px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-white/85 dark:border-white/15 dark:bg-slate-800/60 dark:text-slate-200"
          >
            শিখা থেকে সরান
          </button>
          <button
            type="button"
            onClick={handleRecordReading}
            className="min-h-[44px] flex-1 min-w-[120px] rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white transition-colors hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950"
          >
            রিডিং নিন
          </button>
        </div>
      </div>

      {/* Observation Table */}
      <div className="overflow-hidden rounded-2xl border border-white/60 bg-white/75 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/50 px-3 py-3 dark:border-white/10 sm:px-5">
          <PracticalStepHeader
            step={3}
            title={`পর্যবেক্ষণ সারণি (${toBengaliNumber(readings.length)}টি রিডিং)`}
            className="mb-0"
          />
          {readings.length > 0 && (
            <button
              type="button"
              onClick={() => setReadings([])}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-white/60 bg-white/60 px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-white dark:border-white/15 dark:bg-slate-800/60 dark:text-slate-200"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>রিসেট</span>
            </button>
          )}
        </div>

        {readings.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200">
            যেকোনো লবণ বেছে নিয়ে প্লাটিনাম তারের লুপটি শিখায় ধরুন এবং <strong>“রিডিং নিন”</strong> বোতামে চাপ দিন।
          </p>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-white/60 text-slate-700 dark:bg-slate-950/40 dark:text-slate-200">
                <tr>
                  <th className="px-2 py-2 font-semibold">আয়ন / লবণ</th>
                  <th className="px-2 py-2 font-semibold">শিখার বর্ণ</th>
                  <th className="px-2 py-2 font-semibold">প্রধান λ</th>
                  <th className="px-2 py-2 font-semibold">শনাক্তকরণ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-white/10">
                {readings.map((row) => (
                  <tr key={row.uid}>
                    <td className="px-2 py-2 font-mono font-bold text-slate-900 dark:text-white">
                      {row.ion} ({row.salt})
                    </td>
                    <td className="px-2 py-2">
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-100">
                        <span
                          className="h-3 w-3 shrink-0 rounded-full ring-1 ring-black/15"
                          style={{ backgroundColor: row.hex }}
                        />
                        {row.colorName}
                      </span>
                    </td>
                    <td className="px-2 py-2 font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-100">
                      {row.lambdaNm}
                    </td>
                    <td className="px-2 py-2 text-slate-700 dark:text-slate-200">{row.remark}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="rounded-xl border border-amber-300/60 bg-amber-50/75 px-3.5 py-2.5 text-sm font-normal leading-relaxed text-amber-900 backdrop-blur-sm dark:border-amber-700/50 dark:bg-amber-950/40 dark:text-amber-100">
        <strong>ল্যাব টিপস:</strong> প্রতিটি পরীক্ষার আগে প্লাটিনাম তারটি গাঢ় HCl দ্রবণে ভালো করে পরিষ্কার করে নিতে হয়, যেন আগের লবণের দাগ না থাকে। আর সোডিয়ামের উজ্জ্বল হলুদ আলো আড়াল করে পটাশিয়ামের বেগুনি শিখা দেখতে কোবাল্ট ব্লু গ্লাস ব্যবহার করা হয়।
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Tab 5: Real-World Applications                                             */
/* -------------------------------------------------------------------------- */

const STAR_ELEMENTS = [
  { id: 'h', name: 'হাইড্রোজেন (H)', lines: [14, 29, 76], colors: ['#6366f1', '#06b6d4', '#ef4444'], desc: 'নক্ষত্রের বাইরের স্তরে সর্বাধিক পাওয়া যায়।' },
  { id: 'he', name: 'হিলিয়াম (He)', lines: [21, 36, 58, 82], colors: ['#3b82f6', '#10b981', '#eab308', '#f97316'], desc: 'সূর্যের বর্ণালিতে প্রথম শনাক্ত হওয়ায় এর নাম হিলিয়াম।' },
  { id: 'na', name: 'সোডিয়াম (Na)', lines: [57, 58.6], colors: ['#facc15', '#fbbf24'], desc: '৫৮৯ nm-এ জোড়া হলুদ রেখা (D-লাইন্স) তৈরি করে।' },
];

const FIREWORK_COLORS = [
  { id: 'sr', label: 'লাল (Sr)', salt: 'Sr(NO₃)₂', color: '#ef4444' },
  { id: 'ba', label: 'সবুজ (Ba)', salt: 'BaCl₂', color: '#84cc16' },
  { id: 'cu', label: 'নীল (Cu)', salt: 'CuCl₂', color: '#38bdf8' },
  { id: 'na', label: 'হলুদ (Na)', salt: 'NaNO₃', color: '#facc15' },
  { id: 'k', label: 'বেগুনি (K)', salt: 'KCl + Cu', color: '#c084fc' },
];

function ApplicationTab() {
  const [starEl, setStarEl] = useState('h');
  const [fwId, setFwId] = useState('sr');

  const activeStar = STAR_ELEMENTS.find((e) => e.id === starEl) || STAR_ELEMENTS[0];
  const activeFw = FIREWORK_COLORS.find((f) => f.id === fwId) || FIREWORK_COLORS[0];

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {/* Card 1: Spectroscopy */}
      <div className="flex flex-col rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <div className="mb-2 flex items-center gap-2 text-indigo-700 dark:text-indigo-300">
          <Stars className="h-5 w-5" aria-hidden="true" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            নক্ষত্রের রাসায়নিক উপাদান শনাক্তকরণ
          </h4>
        </div>
        <p className="mb-3 text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200">
          প্রতিটি মৌলের বর্ণালি রেখা মানুষের আঙুলের ছাপের মতোই অনন্য! কোটি আলোকবর্ষ দূরের নক্ষত্রের আলো স্পেক্ট্রোস্কোপে বিশ্লেষণ করে বিজ্ঞানীরা বলে দিতে পারেন—নক্ষত্রটির ভেতরে কোন কোন গ্যাস আছে।
        </p>

        <div className="mt-auto space-y-2.5">
          <div className="flex flex-wrap gap-1.5">
            {STAR_ELEMENTS.map((el) => (
              <button
                key={el.id}
                type="button"
                onClick={() => setStarEl(el.id)}
                className={`min-h-[34px] rounded-lg px-2.5 text-[11px] font-bold transition-colors ${
                  starEl === el.id
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white/70 text-slate-800 hover:bg-white dark:bg-slate-800/70 dark:text-slate-200'
                }`}
              >
                {el.id.toUpperCase()}
              </button>
            ))}
          </div>
          <div className="relative h-10 overflow-hidden rounded-lg border border-slate-800 bg-black">
            {activeStar.lines.map((pos, idx) => (
              <div
                key={pos}
                style={{
                  left: `${pos}%`,
                  backgroundColor: activeStar.colors[idx],
                  boxShadow: `0 0 10px ${activeStar.colors[idx]}`,
                }}
                className="absolute inset-y-0 w-1"
              />
            ))}
          </div>
          <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
            <strong>{activeStar.name}:</strong> {activeStar.desc}
          </p>
        </div>
      </div>

      {/* Card 2: Neon & Sodium Lamps */}
      <div className="flex flex-col rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <div className="mb-2 flex items-center gap-2 text-amber-600 dark:text-amber-300">
          <Lightbulb className="h-5 w-5" aria-hidden="true" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            নিয়ন সাইনবোর্ড ও সোডিয়াম স্ট্রিট লাইট
          </h4>
        </div>
        <p className="mb-3 text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200">
          কাচের নলে নিম্ন চাপে গ্যাস রেখে উচ্চ বিভব দিলে পরমাণুগুলো উত্তেজিত হয়, আর নিজের শক্তিস্তরের ব্যবধান অনুযায়ী উজ্জ্বল রঙের আলো ছড়ায়।
        </p>

        <div className="mt-auto space-y-2">
          <div className="flex items-center justify-between rounded-xl border border-slate-700/70 bg-slate-950 px-3 py-2.5">
            <span className="text-xs font-semibold text-slate-200">নিয়ন (Ne) গ্যাস</span>
            <span className="h-3 w-16 rounded-full bg-orange-500 shadow-[0_0_12px_#f97316]" />
          </div>
          <div className="flex items-center justify-between rounded-xl border border-slate-700/70 bg-slate-950 px-3 py-2.5">
            <span className="text-xs font-semibold text-slate-200">সোডিয়াম বাষ্প (Na)</span>
            <span className="h-3 w-16 rounded-full bg-yellow-400 shadow-[0_0_12px_#facc15]" />
          </div>
          <div className="flex items-center justify-between rounded-xl border border-slate-700/70 bg-slate-950 px-3 py-2.5">
            <span className="text-xs font-semibold text-slate-200">পারদ বাষ্প (Hg)</span>
            <span className="h-3 w-16 rounded-full bg-sky-300 shadow-[0_0_12px_#7dd3fc]" />
          </div>
          <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
            সোডিয়ামের ৫৮৯ nm হলুদ আলো কুয়াশা ভেদ করে দূরে দেখা যায় বলে মহাসড়কে ব্যবহার করা হয়।
          </p>
        </div>
      </div>

      {/* Card 3: Fireworks */}
      <div className="flex flex-col rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <div className="mb-2 flex items-center gap-2 text-rose-600 dark:text-rose-300">
          <Sparkles className="h-5 w-5" aria-hidden="true" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            আতশবাজির রঙিন আলো (Fireworks)
          </h4>
        </div>
        <p className="mb-3 text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200">
          বিস্ফোরণের প্রচণ্ড তাপে ধাতব লবণের ইলেকট্রন উচ্চ শক্তিস্তরে লাফ দিয়ে ওঠে, আর নিচে নামার সময় আকাশ জুড়ে রঙিন আলোর ঝলকানি ছড়ায়!
        </p>

        <div className="mt-auto space-y-2.5">
          <div className="flex h-20 items-center justify-center rounded-xl border border-slate-800 bg-slate-950">
            <div className="relative flex h-12 w-12 items-center justify-center">
              {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                <span
                  key={deg}
                  style={{
                    backgroundColor: activeFw.color,
                    boxShadow: `0 0 10px ${activeFw.color}`,
                    transform: `rotate(${deg}deg) translateY(-18px)`,
                  }}
                  className="absolute h-3.5 w-1 rounded-full"
                />
              ))}
              <span
                className="h-3 w-3 rounded-full bg-white"
                style={{ boxShadow: `0 0 14px ${activeFw.color}` }}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {FIREWORK_COLORS.map((fw) => (
              <button
                key={fw.id}
                type="button"
                onClick={() => setFwId(fw.id)}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  fwId === fw.id
                    ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-slate-100 dark:text-slate-900'
                    : 'border-white/60 bg-white/60 text-slate-800 dark:border-white/15 dark:bg-slate-800/60 dark:text-slate-200'
                }`}
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: fw.color }} />
                <span>{fw.label}</span>
              </button>
            ))}
          </div>
          <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
            ব্যবহৃত লবণ: <span className="font-mono font-semibold text-slate-900 dark:text-white">{activeFw.salt}</span>
          </p>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Main Export                                                                */
/* -------------------------------------------------------------------------- */

export function BohrSpectrumLab({ topic, activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;

  return (
    <div className="space-y-3">
      {topic?.title && (
        <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
          <Atom className="h-3.5 w-3.5 text-sky-500" aria-hidden="true" />
          <span>{topic.title} — ইন্টারঅ্যাক্টিভ বোর কক্ষপথ ও বিকিরণ বর্ণালি</span>
        </div>
      )}
      <SimulationTab />
    </div>
  );
}
