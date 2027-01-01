import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Droplets,
  Factory,
  FlaskConical,
  HeartPulse,
  Plus,
  RotateCcw,
  Scale,
  TestTube2,
  Trash2,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { StickyCanvasShell } from '../components/StickyCanvasShell';
import { toBengaliNumber } from '../data/subjects';

const SOLUTES = [
  {
    id: 'na2co3',
    formula: 'Na₂CO₃',
    name: 'সোডিয়াম কার্বনেট',
    molarMass: 106,
    standardType: 'প্রাইমারি',
    crystalColor: '#e0f2fe',
    solutionTint: 'rgba(56, 189, 248, 0.28)',
    note: 'বায়ুতে স্থায়ী ও বিশুদ্ধ থাকায় প্রাইমারি স্ট্যান্ডার্ড।',
  },
  {
    id: 'naoh',
    formula: 'NaOH',
    name: 'সোডিয়াম হাইড্রক্সাইড',
    molarMass: 40,
    standardType: 'সেকেন্ডারি',
    crystalColor: '#f8fafc',
    solutionTint: 'rgba(167, 139, 250, 0.24)',
    note: 'জলীয়বাষ্প ও CO₂ শোষণ করে বলে সেকেন্ডারি স্ট্যান্ডার্ড।',
  },
  {
    id: 'oxalic',
    formula: 'H₂C₂O₄·2H₂O',
    name: 'অক্সালিক এসিড',
    molarMass: 126,
    standardType: 'প্রাইমারি',
    crystalColor: '#fef3c7',
    solutionTint: 'rgba(251, 191, 36, 0.22)',
    note: 'অম্লীয় প্রাইমারি স্ট্যান্ডার্ড পদার্থ হিসেবে ব্যবহৃত হয়।',
  },
];

const VOLUMES = [100, 250, 500, 1000];

function formatNum(value, decimals = 2) {
  if (!Number.isFinite(value)) return '0';
  return value.toFixed(decimals);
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

function StandardFlaskCanvas({ solute, volumeMl, molarity, stage, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const animRef = useRef({
    weightProg: 0,
    pourProg: 0,
    fillProg: 0,
    dissolveProg: 0,
    lastTime: 0,
    particles: Array.from({ length: 28 }, (_, i) => ({
      id: i,
      rx: (Math.random() - 0.5) * 0.72,
      ry: Math.random(),
      phase: Math.random() * Math.PI * 2,
      speed: 0.9 + Math.random() * 1.4,
    })),
  });

  const stageRef = useRef(stage);
  stageRef.current = stage;

  useEffect(() => {
    if (stage === 0) {
      animRef.current.weightProg = 0;
      animRef.current.pourProg = 0;
      animRef.current.fillProg = 0;
      animRef.current.dissolveProg = 0;
    }
  }, [stage, solute.id, volumeMl, molarity]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return undefined;

    let rafId = 0;

    const resize = () => {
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
    };

    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(wrapper);

    const draw = (now) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;

      const s = animRef.current;
      const dt = s.lastTime ? Math.min(0.05, Math.max(0.004, (now - s.lastTime) / 1000)) : 0.016;
      s.lastTime = now;

      const targetStage = stageRef.current;
      if (targetStage >= 1) s.weightProg = Math.min(1, s.weightProg + dt * 1.4);
      if (targetStage >= 2) s.pourProg = Math.min(1, s.pourProg + dt * 1.0);
      if (targetStage >= 3) {
        s.fillProg = Math.min(1, s.fillProg + dt * 0.72);
        if (s.fillProg > 0.35) s.dissolveProg = Math.min(1, s.dissolveProg + dt * 0.65);
      }

      const targetW = (molarity * solute.molarMass * volumeMl) / 1000;
      const displayedWeight = targetW * s.weightProg;

      ctx.save();
      ctx.scale(dpr, dpr);

      // Background bench
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      if (isDark) {
        bg.addColorStop(0, '#0f172a');
        bg.addColorStop(1, '#020617');
      } else {
        bg.addColorStop(0, '#f8fafc');
        bg.addColorStop(1, '#eef2f6');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Lab bench line
      const benchY = h - 30;
      ctx.fillStyle = isDark ? '#1e293b' : '#cbd5e1';
      ctx.fillRect(0, benchY, w, 30);
      ctx.strokeStyle = isDark ? '#334155' : '#94a3b8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, benchY);
      ctx.lineTo(w, benchY);
      ctx.stroke();

      // --- Left Side: Digital Analytical Balance ---
      const balCx = w * 0.27;
      const balW = Math.min(132, w * 0.34);
      const balH = 44;
      const balTop = benchY - balH;

      // Balance body
      ctx.fillStyle = isDark ? '#334155' : '#e2e8f0';
      ctx.strokeStyle = isDark ? '#64748b' : '#94a3b8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(balCx - balW / 2, balTop, balW, balH, 7);
      ctx.fill();
      ctx.stroke();

      // LCD readout screen
      ctx.fillStyle = '#064e3b';
      ctx.beginPath();
      ctx.roundRect(balCx - balW * 0.4, balTop + 10, balW * 0.8, 22, 4);
      ctx.fill();
      ctx.fillStyle = '#34d399';
      ctx.font = '700 11.5px "IBM Plex Mono", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${formatNum(displayedWeight, 2)} g`, balCx, balTop + 21);
      ctx.textBaseline = 'alphabetic';

      // Weighing pan
      const panY = balTop - 10;
      ctx.fillStyle = isDark ? '#94a3b8' : '#cbd5e1';
      ctx.fillRect(balCx - 4, panY + 4, 8, 6);
      ctx.fillStyle = isDark ? '#cbd5e1' : '#64748b';
      ctx.beginPath();
      ctx.roundRect(balCx - balW * 0.36, panY, balW * 0.72, 5, 2);
      ctx.fill();

      // Watch glass with solute powder (empties out during stage 2)
      const pileScale = targetStage === 0 ? 0 : targetStage === 1 ? s.weightProg : Math.max(0, 1 - s.pourProg);
      if (pileScale > 0.04) {
        ctx.fillStyle = solute.crystalColor;
        ctx.strokeStyle = isDark ? '#94a3b8' : '#64748b';
        ctx.lineWidth = 1;
        ctx.beginPath();
        const pw = 24 * (0.4 + 0.6 * pileScale);
        const ph = 18 * pileScale;
        ctx.moveTo(balCx - pw, panY);
        ctx.quadraticCurveTo(balCx, panY - ph * 1.45, balCx + pw, panY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      ctx.fillStyle = isDark ? '#94a3b8' : '#475569';
      ctx.font = '700 9.5px "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ডিজিটাল ব্যালেন্স', balCx, benchY + 18);

      // --- Right Side: Volumetric Flask ---
      const flaskCx = w * 0.68;
      const bulbR = Math.min(48, h * 0.21, w * 0.14);
      const bulbCy = benchY - bulbR + 2;
      const neckW = Math.max(14, bulbR * 0.34);
      const neckTopY = Math.max(36, bulbCy - bulbR - Math.min(72, h * 0.29));
      const markY = neckTopY + (bulbCy - bulbR - neckTopY) * 0.42; // Etched calibration meniscus line

      // Liquid clipping & fill inside flask
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(flaskCx - neckW / 2, neckTopY);
      ctx.lineTo(flaskCx - neckW / 2, bulbCy - bulbR * 0.72);
      ctx.arc(flaskCx, bulbCy, bulbR, -Math.PI * 0.63, Math.PI * 1.63, true);
      ctx.lineTo(flaskCx + neckW / 2, neckTopY);
      ctx.closePath();
      ctx.clip();

      if (s.fillProg > 0.01) {
        const bottomY = bulbCy + bulbR;
        const fillTopY = bottomY - (bottomY - markY) * s.fillProg;
        const liqGrad = ctx.createLinearGradient(flaskCx, fillTopY, flaskCx, bottomY);
        liqGrad.addColorStop(0, isDark ? 'rgba(56,189,248,0.45)' : 'rgba(14,165,233,0.38)');
        liqGrad.addColorStop(1, solute.solutionTint);
        ctx.fillStyle = liqGrad;
        ctx.fillRect(flaskCx - bulbR - 4, fillTopY, bulbR * 2 + 8, bottomY - fillTopY + 4);

        // Concave meniscus curve on top
        ctx.strokeStyle = isDark ? '#7dd3fc' : '#0284c7';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(flaskCx - bulbR, fillTopY);
        ctx.quadraticCurveTo(flaskCx, fillTopY + 4, flaskCx + bulbR, fillTopY);
        ctx.stroke();
      }

      // Solute grains settled at bottom before dissolving, swirling as they dissolve
      if (targetStage >= 2 && s.pourProg > 0.25) {
        s.particles.forEach((pt) => {
          const dissolveAmt = s.dissolveProg;
          const settledX = flaskCx + pt.rx * bulbR * 0.65;
          const settledY = bulbCy + bulbR - 6 - (pt.id % 5) * 3;
          const swirlX = flaskCx + Math.sin(now * 0.002 * pt.speed + pt.phase) * bulbR * 0.58;
          const swirlY =
            bulbCy + bulbR * 0.68 - pt.ry * (bulbR * 1.1) * Math.min(1, s.fillProg * 1.2);
          const px = settledX + (swirlX - settledX) * dissolveAmt;
          const py = settledY + (swirlY - settledY) * dissolveAmt;

          ctx.globalAlpha = Math.max(0.18, 1 - dissolveAmt * 0.68);
          ctx.fillStyle = solute.crystalColor;
          ctx.beginPath();
          ctx.arc(px, py, dissolveAmt > 0.7 ? 2 : 2.8, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.globalAlpha = 1;
      }
      ctx.restore();

      // Draw volumetric flask glass outline
      ctx.strokeStyle = isDark ? '#94a3b8' : '#334155';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(flaskCx - neckW / 2 - 4, neckTopY);
      ctx.lineTo(flaskCx - neckW / 2, neckTopY + 4);
      ctx.lineTo(flaskCx - neckW / 2, bulbCy - bulbR * 0.72);
      ctx.arc(flaskCx, bulbCy, bulbR, -Math.PI * 0.63, Math.PI * 1.63, true);
      ctx.lineTo(flaskCx + neckW / 2, neckTopY + 4);
      ctx.lineTo(flaskCx + neckW / 2 + 4, neckTopY);
      ctx.stroke();

      // Etched Calibration Mark on neck
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(flaskCx - neckW * 0.85, markY);
      ctx.lineTo(flaskCx + neckW * 0.85, markY);
      ctx.stroke();
      ctx.fillStyle = isDark ? '#fca5a5' : '#b91c1c';
      ctx.font = '700 9.5px "IBM Plex Mono", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${volumeMl} mL দাগ`, flaskCx + neckW * 0.98, markY + 3);

      // Volume printed on flask bulb
      ctx.fillStyle = isDark ? '#e2e8f0' : '#1e293b';
      ctx.font = '700 10.5px "IBM Plex Mono", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${solute.formula}`, flaskCx, bulbCy + 2);
      ctx.font = '600 9.5px "IBM Plex Mono", sans-serif';
      ctx.fillStyle = isDark ? '#94a3b8' : '#475569';
      ctx.fillText(`${formatNum(molarity, 2)} M`, flaskCx, bulbCy + 16);

      // Falling powder animation during stage 2
      if (targetStage === 2 && s.pourProg > 0.05 && s.pourProg < 0.95) {
        const streamX = flaskCx;
        for (let i = 0; i < 8; i++) {
          const dropT = (s.pourProg * 3 + i * 0.14) % 1;
          const dy = neckTopY - 22 + dropT * (bulbCy + bulbR * 0.65 - (neckTopY - 22));
          ctx.fillStyle = solute.crystalColor;
          ctx.beginPath();
          ctx.arc(streamX + Math.sin(i * 2.1 + now * 0.01) * 3, dy, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = isDark ? '#fde68a' : '#b45309';
        ctx.font = '700 10px "Noto Sans Bengali", sans-serif';
        ctx.fillText('ফানেল দিয়ে দ্রব ঢালা হচ্ছে…', flaskCx, neckTopY - 12);
      }

      // Pouring water stream during stage 3
      if (targetStage === 3 && s.fillProg < 0.98) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(flaskCx, 10);
        ctx.lineTo(flaskCx, neckTopY + 34);
        ctx.stroke();
        ctx.fillStyle = isDark ? '#7dd3fc' : '#0284c7';
        ctx.font = '700 10px "Noto Sans Bengali", sans-serif';
        ctx.fillText('পাতিত পানি যোগ হচ্ছে…', flaskCx, 18);
      }

      if (targetStage === 3 && s.fillProg >= 0.98) {
        ctx.fillStyle = isDark ? '#6ee7b7' : '#047857';
        ctx.font = '700 10.5px "Noto Sans Bengali", sans-serif';
        ctx.fillText('✓ প্রমাণ দ্রবণ প্রস্তুত (মেনিসকাস দাগে)', flaskCx, 18);
      }

      ctx.fillStyle = isDark ? '#94a3b8' : '#475569';
      ctx.font = '700 9.5px "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('আয়তনমিতিক ফ্লাস্ক', flaskCx, benchY + 18);

      ctx.restore();
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
    };
  }, [solute, volumeMl, molarity, isDark]);

  return (
    <div
      ref={wrapperRef}
      className="sim-canvas-stage relative h-[190px] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-950 sm:h-[240px]"
    >
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="প্রমাণ দ্রবণ প্রস্তুতি ল্যাব সিমুলেশন" />
    </div>
  );
}

function SimulationTab() {
  const isDark = useIsDarkMode();
  const [soluteId, setSoluteId] = useState('na2co3');
  const [volumeMl, setVolumeMl] = useState(250);
  const [molarity, setMolarity] = useState(0.1);
  const [stage, setStage] = useState(0); // 0 idle, 1 weighed, 2 poured, 3 diluted

  const solute = useMemo(
    () => SOLUTES.find((s) => s.id === soluteId) ?? SOLUTES[0],
    [soluteId]
  );

  const requiredMass = (molarity * solute.molarMass * volumeMl) / 1000;
  const moles = requiredMass / solute.molarMass;

  const readouts = [
    {
      label: 'প্রয়োজনীয় ভর (w)',
      value: formatNum(requiredMass, 2),
      unit: 'g',
      toneClass: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      label: 'মোল সংখ্যা (n)',
      value: formatNum(moles, 4),
      unit: 'mol',
      toneClass: 'text-sky-600 dark:text-sky-400',
    },
    {
      label: 'মোলার ভর (M)',
      value: `${solute.molarMass}`,
      unit: 'g/mol',
      toneClass: 'text-indigo-600 dark:text-indigo-400',
    },
    {
      label: 'পদার্থের ধরন',
      value: solute.standardType,
      toneClass:
        solute.standardType === 'প্রাইমারি'
          ? 'text-emerald-600 dark:text-emerald-400'
          : 'text-amber-600 dark:text-amber-400',
    },
  ];

  return (
    <div className="space-y-4">
      <GuidedBanner
        text={`দ্রব, ফ্লাস্কের আয়তন (V) ও মোলারিটি (S) নির্বাচন করে পরপর ধাপ ১ → ২ → ৩ বাটনে ক্লিক করে প্রমাণ দ্রবণ প্রস্তুত করুন (${solute.note})।`}
      />

      <StickyCanvasShell title="প্রমাণ দ্রবণ প্রস্তুতি ল্যাব">
        <StandardFlaskCanvas
          solute={solute}
          volumeMl={volumeMl}
          molarity={molarity}
          stage={stage}
          isDark={isDark}
        />
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2">
          {readouts.map((item) => (
            <div
              key={item.label}
              className="glass-subtle min-w-0 rounded-xl px-2 py-1.5 text-center sm:px-3 sm:py-2"
            >
              <p className="truncate text-[10px] font-medium text-slate-600 dark:text-slate-300 sm:text-[11px]">
                {item.label}
              </p>
              <p className={`mt-0.5 font-mono text-xs font-semibold tabular-nums sm:text-sm ${item.toneClass}`}>
                {item.value}
                {item.unit ? (
                  <span className="ml-1 text-[10px] font-normal text-slate-600 dark:text-slate-300">
                    {item.unit}
                  </span>
                ) : null}
              </p>
            </div>
          ))}
        </div>
      </StickyCanvasShell>

      {/* Controls right below Canvas */}
      <div className="space-y-4 rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        {/* 3-Step Interactive Buttons */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setStage(1)}
            className={`inline-flex min-h-[42px] flex-1 basis-[140px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-all ${
              stage >= 1
                ? 'border-emerald-500/80 bg-emerald-50/90 text-emerald-800 dark:border-emerald-500/70 dark:bg-emerald-500/20 dark:text-emerald-200'
                : 'border-sky-600 bg-sky-600 text-white hover:bg-sky-700'
            }`}
          >
            <Scale className="h-3.5 w-3.5 shrink-0" />
            <span>১. ওজন মাপুন</span>
          </button>

          <button
            type="button"
            disabled={stage < 1}
            onClick={() => setStage(2)}
            className={`inline-flex min-h-[42px] flex-1 basis-[140px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-all disabled:opacity-45 ${
              stage >= 2
                ? 'border-emerald-500/80 bg-emerald-50/90 text-emerald-800 dark:border-emerald-500/70 dark:bg-emerald-500/20 dark:text-emerald-200'
                : 'border-sky-300 bg-sky-50/90 text-sky-800 hover:bg-sky-100 dark:border-sky-700 dark:bg-sky-500/20 dark:text-sky-200'
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5 shrink-0" />
            <span>২. ফ্লাস্কে ঢালুন</span>
          </button>

          <button
            type="button"
            disabled={stage < 2}
            onClick={() => setStage(3)}
            className={`inline-flex min-h-[42px] flex-1 basis-[140px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-all disabled:opacity-45 ${
              stage >= 3
                ? 'border-emerald-500 bg-emerald-600 text-white'
                : 'border-sky-300 bg-sky-50/90 text-sky-800 hover:bg-sky-100 dark:border-sky-700 dark:bg-sky-500/20 dark:text-sky-200'
            }`}
          >
            {stage >= 3 ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> : <Droplets className="h-3.5 w-3.5 shrink-0" />}
            <span>৩. দাগ পর্যন্ত পানি</span>
          </button>

          <button
            type="button"
            onClick={() => setStage(0)}
            className="inline-flex min-h-[42px] flex-1 basis-[110px] items-center justify-center gap-1.5 rounded-xl border border-white/60 bg-white/75 px-3 py-2 text-xs font-bold text-slate-800 hover:bg-white/95 dark:border-white/15 dark:bg-slate-800/75 dark:text-slate-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>রিসেট</span>
          </button>
        </div>

        {/* Solute Selector */}
        <div>
          <p className="mb-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
            দ্রব নির্বাচন করুন:
          </p>
          <div className="flex flex-wrap gap-1.5">
            {SOLUTES.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSoluteId(item.id);
                  setStage(0);
                }}
                className={`min-h-[44px] flex-1 basis-[150px] rounded-xl border px-3 py-2 text-left text-xs transition-all ${
                  soluteId === item.id
                    ? 'border-sky-500 bg-sky-50/90 text-sky-900 shadow-xs dark:border-sky-500/80 dark:bg-sky-500/20 dark:text-sky-100'
                    : 'border-white/60 bg-white/60 text-slate-700 hover:bg-white/90 dark:border-white/15 dark:bg-slate-800/60 dark:text-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold">{item.formula}</span>
                  <span className="text-[10px] font-semibold opacity-80">M={item.molarMass}</span>
                </div>
                <p className="mt-0.5 text-[10.5px] opacity-80">{item.standardType} স্ট্যান্ডার্ড</p>
              </button>
            ))}
          </div>
        </div>

        {/* Volume & Molarity */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="mb-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
              ফ্লাস্কের আয়তন (V):
            </p>
            <div className="flex flex-wrap gap-1.5">
              {VOLUMES.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => {
                    setVolumeMl(v);
                    setStage(0);
                  }}
                  className={`min-h-[38px] flex-1 basis-[54px] rounded-lg border font-mono text-xs font-bold transition-all ${
                    volumeMl === v
                      ? 'border-sky-500 bg-sky-600 text-white shadow-xs'
                      : 'border-white/60 bg-white/60 text-slate-800 hover:bg-white/90 dark:border-white/15 dark:bg-slate-800/60 dark:text-slate-200'
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>

          <label className="block space-y-1.5">
            <div className="flex justify-between text-xs font-semibold text-slate-800 dark:text-slate-100">
              <span>লক্ষ্য মোলারিটি (S)</span>
              <span className="font-mono tabular-nums text-sky-700 dark:text-sky-300">
                {formatNum(molarity, 2)} M
              </span>
            </div>
            <input
              type="range"
              min={0.05}
              max={1.0}
              step={0.05}
              value={molarity}
              onChange={(e) => {
                setMolarity(parseFloat(e.target.value));
                setStage(0);
              }}
              className="h-2.5 w-full cursor-pointer accent-sky-600"
            />
            <div className="flex justify-between text-[10px] text-slate-500 dark:text-slate-400">
              <span>0.05 M</span>
              <span>1.00 M</span>
            </div>
          </label>
        </div>
      </div>
    </div>
  );
}

function DerivationTab() {
  const steps = [
    {
      num: '১',
      title: 'মোল সংখ্যার সংজ্ঞা',
      desc: 'দ্রবের গৃহীত ভর w এবং গ্রাম-আণবিক ভর (মোলার ভর) M হলে দ্রবের মোল সংখ্যা n হবে:',
      latex: 'n = \\frac{w}{M}',
    },
    {
      num: '২',
      title: 'মোলারিটির (S) সংজ্ঞা',
      desc: 'প্রতি লিটার দ্রবণে যত মোল দ্রব দ্রবীভূত থাকে, তাকেই মোলারিটি বলে। আয়তন V মিলিলিটারে (mL) দেওয়া থাকলে লিটারে নিতে ১০০০ দিয়ে ভাগ করতে হয়।',
      latex: 'S = \\frac{n}{V_{\\text{L}}} ; S = \\frac{1000n}{V}',
    },
    {
      num: '৩',
      title: 'প্রমাণ দ্রবণের ভর নির্ণয় সূত্র',
      desc: 'এবার n = w/M বসিয়ে সাজিয়ে নিলেই নির্দিষ্ট আয়তন ও মোলারিটির প্রমাণ দ্রবণ তৈরি করতে কত গ্রাম দ্রব লাগবে, তা পেয়ে যাবেন:',
      latex: 'S = \\frac{1000 w}{M V} ; w = \\frac{S M V}{1000}',
    },
    {
      num: '৪',
      title: 'লঘুকরণের মূল নীতি',
      desc: 'একটি দ্রবণে শুধু বিশুদ্ধ পানি মিশিয়ে পাতলা বা লঘু করলে ভেতরে থাকা দ্রবের মোট মোল সংখ্যা কিন্তু একদমই বদলায় না (n₁ = n₂)।',
      latex: 'n_1 = n_2 ; \\frac{V_1 S_1}{1000} = \\frac{V_2 S_2}{1000}',
    },
    {
      num: '৫',
      title: 'লঘুকরণ সূত্র (Dilution Law)',
      desc: 'দুই দিক থেকে 1000 কেটে দিলেই পাওয়া যায় রসায়নের সবচেয়ে দরকারি লঘুকরণ সূত্র:',
      latex: 'V_1 S_1 = V_2 S_2 ; S_2 = \\frac{V_1 S_1}{V_2}',
    },
  ];

  return (
    <div className="space-y-3">
      <FormulaRenderer latex="w = \frac{SMV}{1000} ; V_1 S_1 = V_2 S_2" label="মূল সূত্রসমূহ" className="py-2.5 text-[13px] sm:text-base" />
      <div className="space-y-3">
        {steps.map((s) => (
          <div
            key={s.num}
            className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5"
          >
            <div className="mb-2 flex items-center gap-2">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-sky-100/90 text-xs font-bold text-sky-800 dark:bg-sky-500/20 dark:text-sky-200">
                {s.num}
              </span>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                {s.title}
              </h4>
            </div>
            <p className="mb-2.5 text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200">
              {s.desc}
            </p>
            <FormulaRenderer latex={s.latex} label="" className="py-2.5 text-[13px] sm:py-3 sm:text-base" />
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
      q: 'Na₂CO₃ প্রাইমারি স্ট্যান্ডার্ড কিন্তু NaOH সেকেন্ডারি স্ট্যান্ডার্ড কেন?',
      a: 'অনাদ্র Na₂CO₃ একদম বিশুদ্ধ অবস্থায় পাওয়া যায়, বাতাসের জলীয়বাষ্প বা CO₂ এর সাথে বিক্রিয়া করে না এবং এর ঘনমাত্রা বহুদিন একই থাকে—তাই এটি প্রাইমারি স্ট্যান্ডার্ড। উল্টো দিকে NaOH পানিগ্রাহী (হাইগ্রোস্কোপিক) হওয়ায় ওজন মাপার সময়ই বাতাস থেকে জলীয়বাষ্প ও CO₂ শুষে নেয়, ফলে আসল ভর ও ঘনমাত্রা বদলে যায়; তাই এটি সেকেন্ডারি স্ট্যান্ডার্ড।',
    },
    {
      q: 'আয়তনমিতিক ফ্লাস্কের গলা সরু রাখা হয় কেন?',
      a: 'ফ্লাস্কের গলা সরু হলে সামান্য এক-দুই ফোঁটা পানির তারতম্যেও তরলের ওপরের তল স্পষ্টভাবে ওঠানামা করে। এতে দাগ বরাবর (নিম্ন মেনিসকাস মিলিয়ে) নিখুঁতভাবে আয়তন মাপা যায় এবং ভুলের ঝুঁকি খুব কমে আসে।',
    },
    {
      q: 'এসিডের বোতলে পানি না ঢেলে পানিতে ধীরে ধীরে এসিড ঢালতে হয় কেন?',
      a: 'গাঢ় এসিড (যেমন H₂SO₄) পানিতে মিশলে প্রচুর তাপ উৎপন্ন হয় (তাপোৎপাদী প্রক্রিয়া)। গাঢ় এসিডে হঠাৎ পানি ঢেলে দিলে সেই প্রচণ্ড তাপে পানি মুহূর্তেই ফুটতে শুরু করে এসিডসহ চারদিকে ছিটকে আসতে পারে। কিন্তু বেশি পানিতে ধীরে ধীরে এসিড মেশালে পানি সেই তাপ সহজেই শোষণ করে নেয়, তাই দুর্ঘটনা ঘটে না।',
    },
  ];

  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div
            key={item.q}
            className="overflow-hidden rounded-2xl border border-white/60 bg-white/75 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70"
          >
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? -1 : idx)}
              aria-expanded={isOpen}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 px-3 py-3 text-left text-sm font-bold text-slate-900 transition-colors hover:bg-white/60 dark:text-white dark:hover:bg-slate-800/60 sm:px-4"
            >
              <span>{item.q}</span>
              {isOpen ? (
                <ChevronDown className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
              ) : (
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              )}
            </button>
            {isOpen && (
              <div className="border-t border-white/50 bg-white/50 px-3 py-3 text-sm font-normal leading-relaxed text-slate-700 dark:border-white/10 dark:bg-slate-950/35 dark:text-slate-200 sm:px-4">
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
  const v1 = 50; // mL stock solution
  const s1 = 1.0; // M stock solution
  const [v2, setV2] = useState(100);
  const [rows, setRows] = useState(() => [
    { id: 1, v2: 50, s2: 1.0 },
    { id: 2, v2: 100, s2: 0.5 },
    { id: 3, v2: 250, s2: 0.2 },
  ]);

  const addReading = () => {
    const s2 = Number(((v1 * s1) / v2).toFixed(3));
    setRows((prev) =>
      [...prev.filter((r) => r.v2 !== v2), { id: Date.now(), v2, s2 }].sort((a, b) => a.v2 - b.v2)
    );
  };

  const loadSample = () => {
    const list = [50, 100, 150, 200, 300, 500];
    setRows(list.map((val, i) => ({ id: i + 100, v2: val, s2: Number(((v1 * s1) / val).toFixed(3)) })));
  };

  const svgW = 460;
  const svgH = 220;
  const padL = 48;
  const padR = 18;
  const padT = 18;
  const padB = 38;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const maxV = 500;
  const mapX = (v) => padL + (v / maxV) * plotW;
  const mapY = (s) => padT + plotH - Math.min(1, s / 1.05) * plotH;

  const theoryPts = Array.from({ length: 46 }, (_, i) => {
    const v = 50 + i * 10;
    const s = (v1 * s1) / v;
    return `${mapX(v)},${mapY(s)}`;
  }).join(' ');

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <PracticalStepHeader
          step={1}
          title="লঘুকরণ ল্যাব: মোট আয়তন V₂ বাড়িয়ে রিডিং নিন"
          hint={`আদি স্টক দ্রবণ: V₁ = ${v1} mL, S₁ = ${s1.toFixed(1)} M (স্থির)।`}
        />
        <label className="block max-w-md space-y-1">
          <div className="flex flex-wrap justify-between gap-1 text-xs font-semibold text-slate-800 dark:text-slate-100">
            <span>মোট লঘু আয়তন (V₂)</span>
            <span className="font-mono tabular-nums text-sky-700 dark:text-sky-300">
              {v2} mL → S₂ = {formatNum((v1 * s1) / v2, 3)} M
            </span>
          </div>
          <input
            type="range"
            min={50}
            max={500}
            step={25}
            value={v2}
            onChange={(e) => setV2(parseInt(e.target.value, 10))}
            className="h-2.5 w-full cursor-pointer accent-sky-600"
          />
        </label>

        <div className="mt-3 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={addReading}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-sky-700"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>রিডিং নিন</span>
          </button>
          <button
            type="button"
            onClick={loadSample}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/60 bg-white/75 px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-white/95 dark:border-white/15 dark:bg-slate-800/75 dark:text-slate-100"
          >
            নমুনা ৬টি রিডিং
          </button>
          <button
            type="button"
            onClick={() => setRows([])}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-300/70 bg-rose-50/80 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-800/60 dark:bg-rose-500/15 dark:text-rose-300"
          >
            সব মুছুন
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <PracticalStepHeader
          step={2}
          title="পর্যবেক্ষণ ছক (V₂, S₂)"
          hint={`মোট ${toBengaliNumber(rows.length)}টি রিডিং সংরক্ষিত আছে।`}
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200/70 text-slate-600 dark:border-slate-700/70 dark:text-slate-300">
                <th className="px-2 py-2 font-semibold">#</th>
                <th className="px-2 py-2 font-semibold">V₂ (mL)</th>
                <th className="px-2 py-2 font-semibold">S₂ (M)</th>
                <th className="px-2 py-2 font-semibold">V₂·S₂</th>
                <th className="px-2 py-2 text-right font-semibold">মুছুন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 font-mono tabular-nums dark:divide-slate-800/70">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-2 py-4 text-center font-sans text-slate-500 dark:text-slate-400">
                    কোনো রিডিং নেই — উপরের &quot;রিডিং নিন&quot; বাটনে ক্লিক করুন।
                  </td>
                </tr>
              ) : (
                rows.map((r, idx) => (
                  <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                    <td className="px-2 py-2">{idx + 1}</td>
                    <td className="px-2 py-2 font-semibold text-sky-700 dark:text-sky-300">{r.v2}</td>
                    <td className="px-2 py-2 font-semibold text-emerald-700 dark:text-emerald-300">
                      {formatNum(r.s2, 3)}
                    </td>
                    <td className="px-2 py-2">{formatNum(r.v2 * r.s2, 1)}</td>
                    <td className="px-2 py-2 text-right">
                      <button
                        type="button"
                        aria-label="রিডিং মুছুন"
                        onClick={() => setRows((prev) => prev.filter((item) => item.id !== r.id))}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <PracticalStepHeader
          step={3}
          title="V₂ বনাম S₂ লঘুকরণ বক্ররেখা"
          hint="আয়তন দ্বিগুণ হলে ঘনমাত্রা অর্ধেক হয় (V₁S₁ = V₂S₂ = ধ্রুবক)।"
        />
        <div className="overflow-x-auto">
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="h-auto w-full min-w-[300px]">
            {[0, 0.25, 0.5, 0.75, 1].map((sVal) => {
              const y = mapY(sVal);
              return (
                <g key={sVal}>
                  <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke={isDark ? '#334155' : '#e2e8f0'} strokeWidth="1" />
                  <text x={padL - 6} y={y + 3} textAnchor="end" fontSize="9" fill={isDark ? '#94a3b8' : '#64748b'}>
                    {sVal.toFixed(2)}
                  </text>
                </g>
              );
            })}
            {[0, 100, 200, 300, 400, 500].map((vv) => (
              <text key={vv} x={mapX(vv)} y={padT + plotH + 14} textAnchor="middle" fontSize="9" fill={isDark ? '#94a3b8' : '#64748b'}>
                {vv}
              </text>
            ))}
            <line x1={padL} y1={padT + plotH} x2={svgW - padR} y2={padT + plotH} stroke={isDark ? '#64748b' : '#475569'} strokeWidth="1.4" />
            <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke={isDark ? '#64748b' : '#475569'} strokeWidth="1.4" />
            <polyline fill="none" stroke="#f59e0b" strokeWidth="2" strokeDasharray="5 4" points={theoryPts} />
            {rows.length >= 2 && (
              <polyline fill="none" stroke="#0284c7" strokeWidth="2" points={rows.map((r) => `${mapX(r.v2)},${mapY(r.s2)}`).join(' ')} />
            )}
            {rows.map((r) => (
              <circle
                key={r.id}
                cx={mapX(r.v2)}
                cy={mapY(r.s2)}
                r="4.5"
                fill="#0284c7"
                stroke={isDark ? '#0f172a' : '#fff'}
                strokeWidth="1.5"
              />
            ))}
            <text x={padL + plotW / 2} y={svgH - 6} textAnchor="middle" fontSize="10.5" fontWeight="600" fill={isDark ? '#e2e8f0' : '#1e293b'}>
              মোট আয়তন V₂ (mL)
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
              ঘনমাত্রা S₂ (M)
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
      icon: HeartPulse,
      title: 'মেডিকেল স্যালাইন ও ওষুধ তৈরি',
      tag: 'ফার্মাসিউটিক্যাল মান',
      accent: 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300',
      desc: 'রোগীর শিরায় দেওয়া ০.৯% নরমাল স্যালাইন ও ইনজেকশন ওষুধ তৈরিতে মোলারিটি ও সঠিক আয়তনমিতিক পরিমাপ অপরিহার্য—সামান্য তারতম্যও প্রাণঘাতী হতে পারে।',
    },
    {
      icon: TestTube2,
      title: 'রক্ত পরীক্ষা ও প্যাথলজি ল্যাব',
      tag: 'ডায়াগনস্টিক রিয়েজেন্ট',
      accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'রক্তে গ্লুকোজ, কোলেস্টেরল বা হিমোগ্লোবিন নির্ণয়ের প্রতিটি পরীক্ষায় নির্দিষ্ট ঘনমাত্রার প্রমাণ দ্রবণ ও বাফার ব্যবহার করে নির্ভুল ফলাফল পাওয়া যায়।',
    },
    {
      icon: Factory,
      title: 'শিল্প কারখানার মান নিয়ন্ত্রণ',
      tag: 'টাইট্রেশন ও কোয়ালিটি কন্ট্রোল',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'পানীয় জল, সার, রঙ ও টেক্সটাইল কারখানায় পণ্যের বিশুদ্ধতা যাচাই করতে প্রতিদিন প্রাইমারি স্ট্যান্ডার্ড প্রমাণ দ্রবণ দিয়ে রাসায়নিক বিশ্লেষণ করা হয়।',
    },
  ];

  return (
    <div className="grid gap-3 md:grid-cols-3">
      {apps.map((app) => {
        const Icon = app.icon;
        return (
          <div
            key={app.title}
            className="flex flex-col rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5"
          >
            <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${app.accent}`}>
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-3 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              {app.tag}
            </p>
            <h3 className="font-display mt-0.5 text-base font-bold text-slate-900 dark:text-white">
              {app.title}
            </h3>
            <p className="mt-2 text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200">
              {app.desc}
            </p>
          </div>
        );
      })}
    </div>
  );
}

export function StandardSolutionLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
