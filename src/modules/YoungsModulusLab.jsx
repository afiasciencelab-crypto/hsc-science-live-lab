import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  ChevronDown,
  ChevronRight,
  Construction,
  HeartPulse,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { toBengaliNumber } from '../data/subjects';

const G = 9.8; // m/s²
const INITIAL_LENGTH_M = 2.0; // m

const METALS = [
  {
    id: 'steel',
    name: 'ইস্পাত (Steel)',
    shortName: 'ইস্পাত',
    Y: 2.0e11,
    yLabel: '2.0×10¹¹',
    elasticLimitPa: 2.5e8,
    breakingStressPa: 5.0e8,
    wireColor: '#475569',
    wireHighlight: '#94a3b8',
    atomColor: '#38bdf8',
  },
  {
    id: 'copper',
    name: 'তামা (Copper)',
    shortName: 'তামা',
    Y: 1.1e11,
    yLabel: '1.1×10¹¹',
    elasticLimitPa: 1.5e8,
    breakingStressPa: 3.2e8,
    wireColor: '#b45309',
    wireHighlight: '#fbbf24',
    atomColor: '#fb923c',
  },
  {
    id: 'aluminium',
    name: 'অ্যালুমিনিয়াম',
    shortName: 'অ্যালুমিনিয়াম',
    Y: 7.0e10,
    yLabel: '7.0×10¹⁰',
    elasticLimitPa: 0.95e8,
    breakingStressPa: 2.0e8,
    wireColor: '#64748b',
    wireHighlight: '#e2e8f0',
    atomColor: '#a5b4fc',
  },
];

function formatNum(value, decimals = 2) {
  if (!Number.isFinite(value)) return '0';
  return value.toFixed(decimals);
}

function formatSci(val) {
  if (!Number.isFinite(val) || val === 0) return '0';
  const exp = Math.floor(Math.log10(Math.abs(val)));
  const mant = val / Math.pow(10, exp);
  const supMap = {
    '-': '⁻',
    0: '⁰',
    1: '¹',
    2: '²',
    3: '³',
    4: '⁴',
    5: '⁵',
    6: '⁶',
    7: '⁷',
    8: '⁸',
    9: '⁹',
  };
  const expStr = String(exp)
    .split('')
    .map((ch) => supMap[ch] ?? ch)
    .join('');
  return `${mant.toFixed(2)}×10${expStr}`;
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

function computeWirePhysics(metal, massKg, radiusMm, lengthM = INITIAL_LENGTH_M) {
  const F = massKg * G;
  const rM = radiusMm * 1e-3;
  const areaM2 = Math.PI * rM * rM;
  const stressPa = F / areaM2;
  const strain = stressPa / metal.Y;
  const exceedsElastic = stressPa > metal.elasticLimitPa;
  const isBroken = stressPa > metal.breakingStressPa;
  const deltaLM = strain * lengthM;
  const deltaLMm = deltaLM * 1000;
  const energyDensity = 0.5 * stressPa * strain;
  return {
    F,
    rM,
    areaM2,
    stressPa,
    stressMPa: stressPa / 1e6,
    strain,
    deltaLM,
    deltaLMm,
    energyDensity,
    exceedsElastic,
    isBroken,
    elasticPct: (stressPa / metal.elasticLimitPa) * 100,
    breakingPct: (stressPa / metal.breakingStressPa) * 100,
  };
}

function WireElasticCanvas({ metal, massKg, radiusMm, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const phys = computeWirePhysics(metal, massKg, radiusMm);

  const stateRef = useRef({
    metal,
    massKg,
    radiusMm,
    phys,
    animStretchPx: 0,
    phase: 0,
    isDark,
  });

  stateRef.current.metal = metal;
  stateRef.current.massKg = massKg;
  stateRef.current.radiusMm = radiusMm;
  stateRef.current.phys = phys;
  stateRef.current.isDark = isDark;

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 640;
    let height = 280;
    let rafId = 0;

    const resize = () => {
      const rect = wrapper.getBoundingClientRect();
      width = Math.max(300, Math.floor(rect.width));
      height = width < 480 ? 255 : 295;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrapper);

    const drawCoilSpring = (x1, y1, x2, y2, coils, amp, stroke, lineW) => {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const px = -uy;
      const py = ux;

      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineW;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      const lead = len * 0.12;
      ctx.lineTo(x1 + ux * lead, y1 + uy * lead);
      const segs = coils * 2;
      for (let i = 1; i < segs; i++) {
        const t = lead + ((len - 2 * lead) * i) / segs;
        const side = i % 2 === 1 ? amp : -amp;
        ctx.lineTo(x1 + ux * t + px * side, y1 + uy * t + py * side);
      }
      ctx.lineTo(x2 - ux * lead, y2 - uy * lead);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    };

    const draw = () => {
      const st = stateRef.current;
      const dark = st.isDark;
      const p = st.phys;
      st.phase += 0.08;

      // Magnified visual stretch (capped nicely so weights remain inside canvas)
      const maxStretchPx = height < 270 ? 44 : 56;
      const visualStrain = p.isBroken ? 0 : Math.min(1, p.strain / 0.0085);
      const targetPx = p.isBroken ? 0 : visualStrain * maxStretchPx * (p.exceedsElastic ? 1.12 : 1);
      st.animStretchPx += (targetPx - st.animStretchPx) * 0.16;

      // Background
      const bg = ctx.createLinearGradient(0, 0, 0, height);
      bg.addColorStop(0, dark ? '#0f172a' : '#f8fafc');
      bg.addColorStop(1, dark ? '#020617' : '#e2e8f0');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      const isCompact = width < 480;
      const leftPanelW = width * (isCompact ? 0.5 : 0.54);
      const wireX = leftPanelW * 0.52;
      const ceilY = 26;
      const baseLen = isCompact ? 112 : 132;
      const curBottomY = ceilY + baseLen + st.animStretchPx;
      const wireThick = 2.2 + (st.radiusMm - 0.5) * 3.4;

      // Rigid ceiling beam
      ctx.fillStyle = dark ? '#334155' : '#64748b';
      ctx.fillRect(wireX - 58, ceilY - 12, 116, 12);
      ctx.strokeStyle = dark ? '#475569' : '#475569';
      ctx.lineWidth = 1.2;
      for (let hx = wireX - 54; hx < wireX + 56; hx += 10) {
        ctx.beginPath();
        ctx.moveTo(hx, ceilY - 12);
        ctx.lineTo(hx + 6, ceilY - 18);
        ctx.stroke();
      }

      // Clamp chuck
      ctx.fillStyle = dark ? '#64748b' : '#475569';
      ctx.beginPath();
      ctx.roundRect(wireX - 10, ceilY, 20, 10, 2);
      ctx.fill();

      // Side reference mm scale
      const scaleX = wireX + 34;
      ctx.strokeStyle = dark ? '#475569' : '#94a3b8';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(scaleX, ceilY + baseLen - 10);
      ctx.lineTo(scaleX, ceilY + baseLen + maxStretchPx + 14);
      ctx.stroke();
      for (let k = 0; k <= 6; k++) {
        const ty = ceilY + baseLen + (k / 6) * maxStretchPx;
        ctx.beginPath();
        ctx.moveTo(scaleX, ty);
        ctx.lineTo(scaleX + (k % 2 === 0 ? 9 : 5), ty);
        ctx.stroke();
      }
      ctx.fillStyle = dark ? '#94a3b8' : '#475569';
      ctx.font = '600 8.5px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('0', scaleX + 12, ceilY + baseLen + 3);
      ctx.fillText('ΔL', scaleX + 12, ceilY + baseLen + maxStretchPx + 3);

      // Vibrate subtly if exceeding elastic limit
      const jitterX = p.exceedsElastic && !p.isBroken ? Math.sin(st.phase * 3.5) * 1.4 : 0;
      const wireStroke = p.isBroken
        ? '#ef4444'
        : p.exceedsElastic
          ? '#f59e0b'
          : st.metal.wireColor;

      if (!p.isBroken) {
        // Draw intact suspended wire
        ctx.save();
        ctx.strokeStyle = wireStroke;
        ctx.lineWidth = wireThick;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(wireX, ceilY + 10);
        ctx.lineTo(wireX + jitterX, curBottomY);
        ctx.stroke();

        // Metallic specular highlight down wire
        ctx.strokeStyle = p.exceedsElastic ? '#fde68a' : st.metal.wireHighlight;
        ctx.lineWidth = Math.max(0.8, wireThick * 0.28);
        ctx.beginPath();
        ctx.moveTo(wireX - wireThick * 0.18, ceilY + 10);
        ctx.lineTo(wireX - wireThick * 0.18 + jitterX, curBottomY);
        ctx.stroke();
        ctx.restore();

        // Pointer triangle toward mm scale
        ctx.fillStyle = p.exceedsElastic ? '#f59e0b' : '#0284c7';
        ctx.beginPath();
        ctx.moveTo(wireX + 5 + jitterX, curBottomY);
        ctx.lineTo(scaleX - 2, curBottomY - 4);
        ctx.lineTo(scaleX - 2, curBottomY + 4);
        ctx.closePath();
        ctx.fill();

        // Hanging slotted weight hanger
        const wPlateY = curBottomY + 8;
        ctx.strokeStyle = dark ? '#cbd5e1' : '#334155';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(wireX + jitterX, curBottomY);
        ctx.lineTo(wireX + jitterX, wPlateY);
        ctx.stroke();

        const discs = Math.max(1, Math.min(5, Math.ceil(st.massKg / 20)));
        const discW = 30 + Math.min(26, st.massKg * 0.26);
        const discH = 8.5;
        for (let i = 0; i < discs; i++) {
          const dy = wPlateY + i * (discH + 1.5);
          const dg = ctx.createLinearGradient(wireX - discW / 2, 0, wireX + discW / 2, 0);
          dg.addColorStop(0, '#92400e');
          dg.addColorStop(0.4, '#f59e0b');
          dg.addColorStop(0.8, '#d97706');
          dg.addColorStop(1, '#78350f');
          ctx.fillStyle = dg;
          ctx.strokeStyle = '#78350f';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(wireX - discW / 2 + jitterX, dy, discW, discH, 3);
          ctx.fill();
          ctx.stroke();
        }
        // Mass label on hanger
        ctx.fillStyle = dark ? '#e2e8f0' : '#0f172a';
        ctx.font = '700 10px "IBM Plex Mono", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          `${st.massKg} kg`,
          wireX + jitterX,
          wPlateY + discs * (discH + 1.5) + 13
        );
      } else {
        // Snapped wire! Top & dropped bottom segment
        const snapGap = 32;
        const recoilY = ceilY + baseLen * 0.44;
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = wireThick;
        ctx.beginPath();
        ctx.moveTo(wireX, ceilY + 10);
        ctx.lineTo(wireX + Math.sin(st.phase * 4) * 2.5, recoilY);
        ctx.stroke();

        // Spark lines at break
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.6;
        for (let s = 0; s < 5; s++) {
          const ang = (s / 5) * Math.PI * 2 + st.phase * 0.4;
          ctx.beginPath();
          ctx.moveTo(wireX + Math.cos(ang) * 6, recoilY + snapGap * 0.4 + Math.sin(ang) * 6);
          ctx.lineTo(wireX + Math.cos(ang) * 14, recoilY + snapGap * 0.4 + Math.sin(ang) * 14);
          ctx.stroke();
        }

        // Bottom resting on floor
        const dropY = height - 48;
        ctx.strokeStyle = st.metal.wireColor;
        ctx.lineWidth = wireThick;
        ctx.beginPath();
        ctx.moveTo(wireX, dropY - 26);
        ctx.lineTo(wireX, dropY);
        ctx.stroke();

        ctx.fillStyle = '#d97706';
        ctx.beginPath();
        ctx.roundRect(wireX - 24, dropY, 48, 22, 4);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 10px "IBM Plex Mono", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('ছিঁড়ে গেছে!', wireX, dropY + 14);
      }

      // Highlight box around mid-wire pointing to Atomic inset
      const insetPad = isCompact ? 12 : 18;
      const insetX = leftPanelW + (isCompact ? 4 : 8);
      const insetY = isCompact ? 34 : 38;
      const insetW = width - insetX - insetPad;
      const insetH = height - insetY - (isCompact ? 22 : 28);

      // Connector dashed line
      const sampleY = ceilY + 62;
      ctx.save();
      ctx.strokeStyle = dark ? 'rgba(56,189,248,0.45)' : 'rgba(2,132,199,0.45)';
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(wireX + wireThick * 0.5 + 3, sampleY);
      ctx.lineTo(insetX, insetY + 26);
      ctx.stroke();
      ctx.restore();

      // Atomic Lattice Zoom Panel
      ctx.fillStyle = dark ? 'rgba(15,23,42,0.9)' : 'rgba(255,255,255,0.94)';
      ctx.strokeStyle = p.isBroken
        ? '#ef4444'
        : p.exceedsElastic
          ? '#f59e0b'
          : dark
            ? '#334155'
            : '#cbd5e1';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(insetX, insetY, insetW, insetH, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = dark ? '#e2e8f0' : '#0f172a';
      ctx.font = `700 ${isCompact ? 10 : 11.5}px "Hind Siliguri", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('আণবিক বন্ধন (Zoom)', insetX + insetW / 2, insetY + 18);

      // 3 cols x 3 rows lattice of atoms connected by coiled springs
      const cols = 3;
      const rows = 3;
      const colGap = Math.min(48, (insetW - 44) / 2);
      const baseRowGap = (insetH - 72) / 2.6;
      const stretchFactor = p.isBroken ? 1.55 : 1 + visualStrain * 0.52;
      const rowGap = Math.min((insetH - 58) / 2.05, baseRowGap * stretchFactor);
      const latticeTopY = insetY + insetH * 0.5 - rowGap;
      const latticeLeftX = insetX + insetW * 0.5 - colGap;
      const springColor = p.isBroken
        ? '#ef4444'
        : p.exceedsElastic
          ? '#f59e0b'
          : dark
            ? '#38bdf8'
            : '#0284c7';

      const atomPos = (r, c) => {
        const vib = (p.exceedsElastic ? 1.6 : 0.65) * Math.sin(st.phase * 2 + r * 2.1 + c * 1.7);
        const breakShift = p.isBroken && r >= 2 ? 12 : p.isBroken && r === 0 ? -6 : 0;
        return {
          x: latticeLeftX + c * colGap + vib * 0.5,
          y: latticeTopY + r * rowGap + breakShift + vib * 0.35,
        };
      };

      // Draw springs first (vertical bonds stretch!)
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const a = atomPos(r, c);
          if (c < cols - 1) {
            const b = atomPos(r, c + 1);
            drawCoilSpring(a.x, a.y, b.x, b.y, 3, 3.2, dark ? '#475569' : '#94a3b8', 1.2);
          }
          if (r < rows - 1) {
            if (p.isBroken && r === 1) {
              // Snapped vertical bond!
              continue;
            }
            const b = atomPos(r + 1, c);
            drawCoilSpring(a.x, a.y, b.x, b.y, 4, p.exceedsElastic ? 2.5 : 3.8, springColor, 1.8);
          }
        }
      }

      // Draw metallic ions
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const a = atomPos(r, c);
          const ag = ctx.createRadialGradient(a.x - 2.5, a.y - 2.5, 1, a.x, a.y, 9);
          ag.addColorStop(0, '#ffffff');
          ag.addColorStop(0.55, p.isBroken ? '#ef4444' : st.metal.atomColor);
          ag.addColorStop(1, dark ? '#1e293b' : '#0f172a');
          ctx.fillStyle = ag;
          ctx.beginPath();
          ctx.arc(a.x, a.y, isCompact ? 6.5 : 8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Bottom status tag inside atomic inset
      ctx.fillStyle = p.isBroken
        ? '#ef4444'
        : p.exceedsElastic
          ? '#f59e0b'
          : dark
            ? '#6ee7b7'
            : '#047857';
      ctx.font = `700 ${isCompact ? 9.5 : 10.5}px "Hind Siliguri", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(
        p.isBroken
          ? 'অসহ পীড়ন অতিক্রম — বন্ধন ভেঙে গেছে!'
          : p.exceedsElastic
            ? 'স্থিতিস্থাপক সীমা অতিক্রম!'
            : 'স্থিতিস্থাপক অঞ্চল (নিরাপদ)',
        insetX + insetW / 2,
        insetY + insetH - 10
      );

      // Left title
      ctx.fillStyle = dark ? '#e2e8f0' : '#0f172a';
      ctx.font = `700 ${isCompact ? 10.5 : 12}px "Hind Siliguri", sans-serif`;
      ctx.textAlign = 'left';
      ctx.fillText(`আদি দৈর্ঘ্য L = ${INITIAL_LENGTH_M.toFixed(1)} m`, 12, height - 10);

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return (
    <div
      ref={wrapperRef}
      className="w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-xs dark:border-slate-700 dark:bg-slate-900"
    >
      <canvas ref={canvasRef} className="block w-full" aria-label="ইয়াংয়ের গুণাঙ্ক ও তার প্রসারণ সিমুলেশন" />
    </div>
  );
}

function SimulationTab() {
  const isDark = useIsDarkMode();
  const [metalId, setMetalId] = useState('steel');
  const [massKg, setMassKg] = useState(30);
  const [radiusMm, setRadiusMm] = useState(1.0);

  const metal = useMemo(() => METALS.find((m) => m.id === metalId) || METALS[0], [metalId]);
  const phys = useMemo(() => computeWirePhysics(metal, massKg, radiusMm), [metal, massKg, radiusMm]);

  const handleReset = () => {
    setMetalId('steel');
    setMassKg(30);
    setRadiusMm(1.0);
  };

  return (
    <div className="space-y-4">
      {/* Metal Selector */}
      <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-700 dark:bg-slate-800/80">
        {METALS.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMetalId(m.id)}
            className={`min-h-[42px] rounded-lg px-2 py-1.5 text-center text-xs font-bold transition-all cursor-pointer ${
              metalId === m.id
                ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-900 dark:text-sky-300'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <div>{m.shortName}</div>
            <div className="font-mono text-[10px] font-medium opacity-80">Y={m.yLabel}</div>
          </button>
        ))}
      </div>

      {/* Guided Banner */}
      <GuidedBanner text="ধাতব তার বেছে নিন এবং ভর (m) ও ব্যাসার্ধ (r) পরিবর্তন করে তারের প্রসারণ (ΔL), পীড়ন ও আণবিক বন্ধনের টান পর্যবেক্ষণ করুন।" />

      {/* Compact Canvas */}
      <WireElasticCanvas metal={metal} massKg={massKg} radiusMm={radiusMm} isDark={isDark} />

      {/* Warning banner when exceeding Elastic / Breaking Limit */}
      {phys.exceedsElastic && (
        <div
          className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold sm:text-sm ${
            phys.isBroken
              ? 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200'
              : 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200'
          }`}
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            {phys.isBroken
              ? `সতর্কতা! পীড়ন (${formatNum(phys.stressMPa, 0)} MPa) ${metal.shortName}-এর অসহ পীড়ন অতিক্রম করেছে — তারটি ছিঁড়ে গেছে! ভর কমান বা ব্যাসার্ধ বাড়ান।`
              : `সতর্কতা! স্থিতিস্থাপক সীমা (${formatNum(metal.elasticLimitPa / 1e6, 0)} MPa) অতিক্রান্ত হয়েছে — ভর সরালে তার আর পুরোপুরি আগের দৈর্ঘ্যে ফিরবে না।`}
          </p>
        </div>
      )}

      {/* 4 Compact Readout Pills directly below Canvas */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-center dark:border-slate-700 dark:bg-slate-800/80">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">পীড়ন (σ = F/A)</p>
          <p
            className={`mt-0.5 font-mono text-sm font-bold tabular-nums sm:text-base ${
              phys.isBroken
                ? 'text-rose-600 dark:text-rose-400'
                : phys.exceedsElastic
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-sky-700 dark:text-sky-300'
            }`}
          >
            {formatSci(phys.stressPa)}
            <span className="ml-1 text-[10px] font-normal text-slate-500">Pa</span>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-center dark:border-slate-700 dark:bg-slate-800/80">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">বিকৃতি (ε = ΔL/L)</p>
          <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-indigo-700 dark:text-indigo-300 sm:text-base">
            {formatSci(phys.strain)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-center dark:border-slate-700 dark:bg-slate-800/80">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">দৈর্ঘ্য বৃদ্ধি (ΔL)</p>
          <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-300 sm:text-base">
            {formatNum(phys.deltaLMm, 2)}
            <span className="ml-1 text-[10px] font-normal text-slate-500">mm</span>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-center dark:border-slate-700 dark:bg-slate-800/80">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">ইয়াংয়ের গুণাঙ্ক (Y)</p>
          <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-slate-50 sm:text-base">
            {metal.yLabel}
            <span className="ml-1 text-[10px] font-normal text-slate-500">Pa</span>
          </p>
        </div>
      </div>

      {/* Primary Interactive Controls directly below Readouts */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold sm:text-sm">
              <label htmlFor="ym-mass" className="text-slate-700 dark:text-slate-200">
                ঝুলানো ভর (m)
              </label>
              <span className="font-mono font-bold tabular-nums text-amber-700 dark:text-amber-300">
                {massKg} kg ({formatNum(phys.F, 0)} N)
              </span>
            </div>
            <input
              id="ym-mass"
              type="range"
              min="1"
              max="100"
              step="1"
              value={massKg}
              onChange={(e) => setMassKg(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-amber-500 dark:bg-slate-700 dark:accent-amber-400"
            />
            <div className="flex justify-between font-mono text-[10px] text-slate-400">
              <span>1 kg</span>
              <span>100 kg</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold sm:text-sm">
              <label htmlFor="ym-radius" className="text-slate-700 dark:text-slate-200">
                তারের ব্যাসার্ধ (r)
              </label>
              <span className="font-mono font-bold tabular-nums text-sky-700 dark:text-sky-300">
                {formatNum(radiusMm, 1)} mm
              </span>
            </div>
            <input
              id="ym-radius"
              type="range"
              min="0.5"
              max="2.0"
              step="0.1"
              value={radiusMm}
              onChange={(e) => setRadiusMm(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-sky-600 dark:bg-slate-700 dark:accent-sky-400"
            />
            <div className="flex justify-between font-mono text-[10px] text-slate-400">
              <span>0.5 mm</span>
              <span>2.0 mm</span>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-600 dark:text-slate-400">
            সঞ্চিত স্থিতিস্থাপক শক্তি ঘনত্ব:{' '}
            <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
              {formatSci(phys.energyDensity)} J/m³
            </span>
          </p>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>রিসেট করুন</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function DerivationTab() {
  const steps = [
    {
      title: '১. হুকের সূত্র (Hooke’s Law)',
      desc: 'স্থিতিস্থাপক সীমার মধ্যে কোনো বস্তুর পীড়ন (Stress) এর বিকৃতির (Strain) সমানুপাতিক।',
      latex: '\\text{পীড়ন} \\propto \\text{বিকৃতি} \\implies \\frac{\\text{পীড়ন}}{\\text{বিকৃতি}} = Y\\text{ (ধ্রুবক)}',
      html: 'পীড়ন / বিকৃতি = Y',
    },
    {
      title: '২. দৈর্ঘ্য পীড়ন ও দৈর্ঘ্য বিকৃতি',
      desc: 'A প্রস্থচ্ছেদের ক্ষেত্রফল বিশিষ্ট L আদি দৈর্ঘ্যের তারে F বল প্রয়োগে দৈর্ঘ্য ΔL (বা l) বৃদ্ধি পেলে:',
      latex: '\\sigma = \\frac{F}{A}, \\qquad \\varepsilon = \\frac{\\Delta L}{L}',
      html: 'σ = F/A ; ε = ΔL/L',
    },
    {
      title: '৩. ইয়াংয়ের গুণাঙ্ক (Young’s Modulus)',
      desc: 'পীড়ন ও দৈর্ঘ্য বিকৃতির অনুপাত থেকেই ইয়াংয়ের গুণাঙ্কের মূল সমীকরণ পাওয়া যায়।',
      latex: 'Y = \\frac{\\sigma}{\\varepsilon} = \\frac{F/A}{\\Delta L/L} = \\frac{FL}{A\\Delta L}',
      html: 'Y = FL / (AΔL)',
    },
    {
      title: '৪. তারের জন্য ব্যবহারিক রূপ',
      desc: 'তারে m ভর ঝুলালে F = mg এবং প্রস্থচ্ছেদের ক্ষেত্রফল A = πr² বসালে পাই:',
      latex: 'Y = \\frac{mgL}{\\pi r^2 l}',
      html: 'Y = mgL / (πr²l)',
    },
    {
      title: '৫. একক আয়তনে সঞ্চিত স্থিতিস্থাপক শক্তি (Energy Density)',
      desc: 'স্থিতিস্থাপক সীমার মধ্যে তারকে প্রসারিত করতে কৃত কাজ বিভব শক্তি হিসেবে জমা থাকে:',
      latex: 'u = \\frac{1}{2} \\times \\text{পীড়ন} \\times \\text{বিকৃতি} = \\frac{1}{2}\\sigma\\varepsilon = \\frac{1}{2}Y\\varepsilon^2',
      html: 'u = ½ σ ε = ½ Y ε²',
    },
  ];

  return (
    <div className="space-y-4">
      {steps.map((step) => (
        <div
          key={step.title}
          className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5"
        >
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-50 sm:text-base">
            {step.title}
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-sm">
            {step.desc}
          </p>
          <div className="mt-3">
            <FormulaRenderer latex={step.latex} formulaHtml={step.html} />
          </div>
        </div>
      ))}
    </div>
  );
}

function WhyHowTab() {
  const [openIdx, setOpenIdx] = useState(0);
  const items = [
    {
      q: 'রাবারের চেয়ে ইস্পাত বেশি স্থিতিস্থাপক কেন?',
      a: 'স্থিতিস্থাপকতা মানে বেশি লম্বা হওয়া নয়; বরং বাহ্যিক বলকে বাধা দিয়ে আগের আকারে ফিরে আসার প্রবণতা। সমান দৈর্ঘ্য ও ব্যাসার্ধের ইস্পাত ও রাবারের তারে একই ভর ঝুলালে রাবার অনেক বেশি লম্বা হয় (বিকৃতি বেশি), কিন্তু ইস্পাতের প্রসারণ খুবই সামান্য (বিকৃতি কম)। যেহেতু Y = পীড়ন / বিকৃতি, তাই ইস্পাতের ইয়াংয়ের গুণাঙ্ক রাবারের চেয়ে অনেক বেশি—এ কারণেই ইস্পাত বেশি স্থিতিস্থাপক।',
    },
    {
      q: 'ভারী সেতুতে ইস্পাতের মোটা কেবল ব্যবহার করা হয় কেন?',
      a: 'ঝুলন্ত সেতুতে বিপুল গাড়ির ওজন (F) সহ্য করতে হয়। আমরা জানি পীড়ন σ = F/A = F/(πr²)। তারের ব্যাসার্ধ (r) বাড়িয়ে মোটা কেবল তৈরি করলে ক্ষেত্রফল A বহুগুণ বৃদ্ধি পায়, ফলে একই ভরের জন্য পীড়ন কমে যায় এবং তারটি স্থিতিস্থাপক সীমা ও অসহ পীড়নের ভেতর নিরাপদে থাকে।',
    },
    {
      q: 'অসহ ভার (Breaking Load) ও অসহ পীড়ন কী?',
      a: 'ন্যূনতম যে ভার ঝুলালে কোনো তার বা বস্তু ছিঁড়ে যায় তাকে অসহ ভার বলে। আর একক ক্ষেত্রফলের ওপর প্রযুক্ত যে ন্যূনতম পীড়নে তারটি ছিঁড়ে যায় তাকে অসহ পীড়ন বলে। অসহ পীড়ন উপাদানের নিজস্ব ধর্ম, কিন্তু অসহ ভার তারের প্রস্থচ্ছেদের ক্ষেত্রফলের (A) ওপর নির্ভরশীল।',
    },
  ];

  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div
            key={item.q}
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
          >
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? -1 : idx)}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-bold text-slate-900 hover:bg-slate-50 cursor-pointer dark:text-slate-100 dark:hover:bg-slate-800/60 sm:px-5"
            >
              <span>{item.q}</span>
              {isOpen ? (
                <ChevronDown className="h-4 w-4 shrink-0 text-sky-600" />
              ) : (
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              )}
            </button>
            {isOpen && (
              <div className="border-t border-slate-100 px-4 py-3.5 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-300 sm:px-5 sm:text-sm">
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
  const [metalId, setMetalId] = useState('steel');
  const [massKg, setMassKg] = useState(20);
  const [rows, setRows] = useState([]);
  const radiusMm = 1.0;

  const metal = useMemo(() => METALS.find((m) => m.id === metalId) || METALS[0], [metalId]);
  const cur = useMemo(
    () => computeWirePhysics(metal, massKg, radiusMm),
    [metal, massKg]
  );

  const handleRecord = () => {
    setRows((prev) =>
      [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          m: massKg,
          F: cur.F,
          deltaLMm: cur.deltaLMm,
          stressMPa: cur.stressMPa,
          strainMilli: cur.strain * 1000, // ×10⁻³
          Y: cur.stressPa / cur.strain,
        },
      ].sort((a, b) => a.m - b.m)
    );
  };

  const expY = useMemo(() => {
    if (rows.length === 0) return null;
    if (rows.length === 1) return rows[0].Y;
    const last = rows[rows.length - 1];
    const first = rows[0];
    const dStrain = (last.strainMilli - first.strainMilli) * 1e-3;
    if (dStrain <= 1e-9) return last.Y;
    return ((last.stressMPa - first.stressMPa) * 1e6) / dStrain;
  }, [rows]);

  // SVG Stress (MPa) vs Strain (×10⁻³)
  const svgW = 400;
  const svgH = 235;
  const padL = 52;
  const padR = 20;
  const padT = 18;
  const padB = 42;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const maxStressMPa = Math.max(250, ...rows.map((r) => r.stressMPa * 1.15));
  const maxStrainMilli = Math.max(2.5, ...rows.map((r) => r.strainMilli * 1.15));

  const mapX = (s) => padL + (s / maxStrainMilli) * plotW;
  const mapY = (st) => padT + plotH - (st / maxStressMPa) * plotH;

  // Theoretical slope line σ = Y·ε
  const refEndStrain = maxStrainMilli;
  const refEndStress = (metal.Y * (refEndStrain * 1e-3)) / 1e6;
  const refScale = refEndStress > maxStressMPa ? maxStressMPa / refEndStress : 1;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <PracticalStepHeader
          step={1}
          title="পরীক্ষার মান ঠিক করুন"
          hint="একটি ধাতু বেছে নিয়ে ধাপে ধাপে ঝুলানো ভর (m) বৃদ্ধি করুন (স্থির r = 1.0 mm, L = 2.0 m)।"
        />
        <div className="flex flex-wrap gap-1.5">
          {METALS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setMetalId(m.id);
                setRows([]);
              }}
              className={`min-h-[40px] rounded-lg border px-3 text-xs font-bold cursor-pointer ${
                metalId === m.id
                  ? 'border-sky-600 bg-sky-600 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              {m.shortName}
            </button>
          ))}
        </div>

        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
            <label htmlFor="prac-ym-m" className="text-slate-700 dark:text-slate-200">
              ভর (m) পরিবর্তন করুন
            </label>
            <span className="font-mono font-bold tabular-nums text-amber-700 dark:text-amber-300">
              {massKg} kg • F = {formatNum(cur.F, 1)} N
            </span>
          </div>
          <input
            id="prac-ym-m"
            type="range"
            min="5"
            max="80"
            step="5"
            value={massKg}
            onChange={(e) => setMassKg(Number(e.target.value))}
            className="h-2.5 w-full cursor-pointer accent-amber-500"
          />
        </div>

        <div className="mt-4 border-t border-slate-200/80 pt-3.5 dark:border-slate-800">
          <PracticalStepHeader
            step={2}
            title="রিডিং সংগ্রহ করুন"
            hint="প্রতিটি ভরের জন্য বল, প্রসারণ, পীড়ন ও বিকৃতি পর্যবেক্ষণ ছকে যোগ করুন।"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/60">
            <div className="flex flex-wrap gap-3 font-mono tabular-nums text-slate-700 dark:text-slate-200">
              <span>ΔL = {formatNum(cur.deltaLMm, 2)} mm</span>
              <span>σ = {formatNum(cur.stressMPa, 1)} MPa</span>
              <span>ε = {formatNum(cur.strain * 1000, 2)}×10⁻³</span>
            </div>
            <button
              type="button"
              onClick={handleRecord}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-sky-600 px-4 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>রিডিং নিন</span>
            </button>
          </div>
        </div>
      </div>

      {/* Step 3: Observation Table + Stress vs Strain Graph */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <PracticalStepHeader
          step={3}
          title="পর্যবেক্ষণ সারণি ও গ্রাফ"
          hint="পীড়ন বনাম বিকৃতি সরলরেখার ঢাল থেকেই ইয়াংয়ের গুণাঙ্ক (Y) পাওয়া যায়।"
        />
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            পর্যবেক্ষণ ছক ({metal.shortName})
          </h4>
          <div className="flex items-center gap-2">
            {expY !== null && (
              <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-300">
                নির্ণীত ঢাল Y ≈ {formatSci(expY)} Pa
              </span>
            )}
            {rows.length > 0 && (
              <button
                type="button"
                onClick={() => setRows([])}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-xs font-medium text-rose-700 cursor-pointer dark:border-rose-800/60 dark:bg-rose-950/35 dark:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>পরিষ্কার</span>
              </button>
            )}
          </div>
        </div>

        {rows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-400">
            ভিন্ন ভিন্ন ভর (যেমন 10, 20, 35, 50, 65 kg) বেছে <strong>“রিডিং নিন”</strong> বাটনে চাপ দিন।
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[460px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  <th className="py-2 pr-2 font-semibold">ক্রম</th>
                  <th className="py-2 px-2 font-semibold">বল F (N)</th>
                  <th className="py-2 px-2 font-semibold">ΔL (mm)</th>
                  <th className="py-2 px-2 font-semibold">পীড়ন σ (MPa)</th>
                  <th className="py-2 px-2 font-semibold">বিকৃতি ε (×10⁻³)</th>
                  <th className="py-2 pl-2 text-right font-semibold">মুছুন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums dark:divide-slate-800">
                {rows.map((r, i) => (
                  <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                    <td className="py-2 pr-2">{toBengaliNumber(i + 1)}</td>
                    <td className="py-2 px-2">{formatNum(r.F, 1)}</td>
                    <td className="py-2 px-2">{formatNum(r.deltaLMm, 2)}</td>
                    <td className="py-2 px-2 font-semibold text-sky-700 dark:text-sky-300">
                      {formatNum(r.stressMPa, 1)}
                    </td>
                    <td className="py-2 px-2 font-semibold text-emerald-700 dark:text-emerald-300">
                      {formatNum(r.strainMilli, 3)}
                    </td>
                    <td className="py-2 pl-2 text-right">
                      <button
                        type="button"
                        onClick={() => setRows((prev) => prev.filter((it) => it.id !== r.id))}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        aria-label="মুছুন"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Stress vs Strain SVG Graph */}
        <div className="mt-4 overflow-x-auto">
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="mx-auto block w-full min-w-[320px] max-w-[480px]">
            {[0.25, 0.5, 0.75, 1].map((f) => {
              const gx = padL + f * plotW;
              const gy = padT + (1 - f) * plotH;
              return (
                <g key={f}>
                  <line x1={gx} y1={padT} x2={gx} y2={padT + plotH} stroke={isDark ? '#334155' : '#e2e8f0'} />
                  <line x1={padL} y1={gy} x2={padL + plotW} y2={gy} stroke={isDark ? '#334155' : '#e2e8f0'} />
                  <text x={gx} y={padT + plotH + 14} textAnchor="middle" fontSize="9" fill={isDark ? '#94a3b8' : '#64748b'}>
                    {formatNum(f * maxStrainMilli, 2)}
                  </text>
                  <text x={padL - 7} y={gy + 3} textAnchor="end" fontSize="9" fill={isDark ? '#94a3b8' : '#64748b'}>
                    {formatNum(f * maxStressMPa, 0)}
                  </text>
                </g>
              );
            })}
            <line x1={padL} y1={padT + plotH} x2={padL + plotW} y2={padT + plotH} stroke={isDark ? '#94a3b8' : '#334155'} strokeWidth="1.5" />
            <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke={isDark ? '#94a3b8' : '#334155'} strokeWidth="1.5" />

            {/* Theoretical slope dashed line */}
            <line
              x1={mapX(0)}
              y1={mapY(0)}
              x2={mapX(refEndStrain * refScale)}
              y2={mapY(refEndStress * refScale)}
              stroke="#f59e0b"
              strokeWidth="2"
              strokeDasharray="5 4"
            />
            {rows.length >= 2 && (
              <polyline
                fill="none"
                stroke="#0284c7"
                strokeWidth="2"
                points={rows.map((r) => `${mapX(r.strainMilli)},${mapY(r.stressMPa)}`).join(' ')}
              />
            )}
            {rows.map((r) => (
              <circle
                key={r.id}
                cx={mapX(r.strainMilli)}
                cy={mapY(r.stressMPa)}
                r="4.5"
                fill="#0284c7"
                stroke={isDark ? '#0f172a' : '#fff'}
                strokeWidth="1.5"
              />
            ))}
            <text x={padL + plotW / 2} y={svgH - 8} textAnchor="middle" fontSize="10.5" fontWeight="600" fill={isDark ? '#e2e8f0' : '#1e293b'}>
              দৈর্ঘ্য বিকৃতি ε (×10⁻³)
            </text>
            <text
              x={14}
              y={padT + plotH / 2}
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="600"
              fill={isDark ? '#e2e8f0' : '#1e293b'}
              transform={`rotate(-90 14 ${padT + plotH / 2})`}
            >
              পীড়ন σ (MPa)
            </text>
          </svg>
        </div>
      </div>
    </div>
  );
}

function ApplicationTab() {
  const apps = [
    {
      icon: Building2,
      title: 'পদ্মা সেতুর স্টিল গার্ডার ও কেবল',
      tag: 'সিভিল ইঞ্জিনিয়ারিং',
      accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'বিশাল ট্রেন ও যানবাহনের ওজন সহ্য করতে পদ্মা সেতুতে উচ্চ-স্থিতিস্থাপক (High-tensile) ইস্পাতের ট্রাস ও গার্ডার ব্যবহার করা হয়েছে। প্রকৌশলীরা ইয়াংয়ের গুণাঙ্ক (Y) দিয়ে হিসাব করেন যেন সর্বোচ্চ চাপেও সেতু স্থায়ীভাবে বেঁকে না যায়।',
    },
    {
      icon: Construction,
      title: 'নির্মাণ ক্রেন ও লিফটের ইস্পাত দড়ি',
      tag: 'নিরাপদ লোড হিসাব',
      accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      desc: 'বহুতল ভবনের লিফট ও ক্রেনে একটি মোটা দড়ির বদলে অনেকগুলো সরু ইস্পাত তার একসাথে পেঁচিয়ে ব্যবহার করা হয়। এতে দড়ি নমনীয় থাকে এবং অসহ পীড়নের অনেক নিচে রেখে (নিরাপত্তা গুণাঙ্ক মেনে) ভার উত্তোলন করা হয়।',
    },
    {
      icon: HeartPulse,
      title: 'মানুষের হাড় ও টেন্ডনের স্থিতিস্থাপকতা',
      tag: 'বায়ো-মেকানিক্স',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'হাঁটা বা দৌড়ানোর সময় আমাদের পায়ের হাড় ও অ্যাকিলিস টেন্ডন স্প্রিংয়ের মতো সংকুচিত ও প্রসারিত হয়ে শক্তি সঞ্চয় করে। হাড়ের ইয়াংয়ের গুণাঙ্ক প্রায় 1.8×10¹⁰ Pa, যা শরীরের ওজন বহনে দারুণ কার্যকর।',
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {apps.map((app) => {
        const Icon = app.icon;
        return (
          <div
            key={app.title}
            className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${app.accent}`}>
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {app.tag}
            </p>
            <h3 className="font-display mt-0.5 text-base font-bold text-slate-900 dark:text-slate-50">
              {app.title}
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-sm">
              {app.desc}
            </p>
          </div>
        );
      })}
    </div>
  );
}

export function YoungsModulusLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
