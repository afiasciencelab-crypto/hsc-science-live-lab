import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Glasses,
  Pause,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { toBengaliNumber } from '../data/subjects';

const COLOR_PRESETS = [
  { label: 'বেগুনি', nm: 420 },
  { label: 'নীল', nm: 470 },
  { label: 'সবুজ', nm: 540 },
  { label: 'হলুদ', nm: 585 },
  { label: 'লাল', nm: 660 },
];

function formatNum(value, decimals = 2) {
  if (!Number.isFinite(value)) return '0';
  return Number(value.toFixed(decimals)).toString();
}

/**
 * Maps visible light wavelength (380-700 nm) to RGB components.
 */
function wavelengthToRgb(nm) {
  const w = Math.max(380, Math.min(700, nm));
  let r = 0;
  let g = 0;
  let b = 0;

  if (w >= 380 && w < 440) {
    r = -(w - 440) / (440 - 380);
    b = 1;
  } else if (w >= 440 && w < 490) {
    g = (w - 440) / (490 - 440);
    b = 1;
  } else if (w >= 490 && w < 510) {
    g = 1;
    b = -(w - 510) / (510 - 490);
  } else if (w >= 510 && w < 580) {
    r = (w - 510) / (580 - 510);
    g = 1;
  } else if (w >= 580 && w < 645) {
    r = 1;
    g = -(w - 645) / (645 - 580);
  } else {
    r = 1;
  }

  let factor = 1;
  if (w >= 380 && w < 420) factor = 0.35 + (0.65 * (w - 380)) / (420 - 380);
  else if (w > 660) factor = 0.5 + (0.5 * (700 - w)) / (700 - 660);

  const gamma = 0.8;
  const R = Math.round(255 * Math.pow(r * factor, gamma));
  const G = Math.round(255 * Math.pow(g * factor, gamma));
  const B = Math.round(255 * Math.pow(b * factor, gamma));
  return { r: R, g: G, b: B, css: `rgb(${R}, ${G}, ${B})` };
}

function getWavelengthNameBn(nm) {
  if (nm < 450) return 'বেগুনি';
  if (nm < 485) return 'নীল';
  if (nm < 510) return 'আসমানী / সায়ান';
  if (nm < 565) return 'সবুজ';
  if (nm < 595) return 'হলুদ';
  if (nm < 625) return 'কমলা';
  return 'লাল';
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

function SimulationTab() {
  const isDark = useIsDarkMode();
  const canvasRef = useRef(null);
  const wrapperRef = useRef(null);

  const [wavelengthNm, setWavelengthNm] = useState(550);
  const [slitSepMm, setSlitSepMm] = useState(0.35);
  const [screenDistM, setScreenDistM] = useState(1.5);
  const [isPlaying, setIsPlaying] = useState(true);

  const rgb = useMemo(() => wavelengthToRgb(wavelengthNm), [wavelengthNm]);
  const colorName = getWavelengthNameBn(wavelengthNm);

  // β = (λ * D) / a  -> convert to mm: (nm * 1e-9 * D) / (mm * 1e-3) * 1e3 = (nm * D) / (mm * 1e3)
  const fringeWidthMm = (wavelengthNm * screenDistM) / (slitSepMm * 1000);
  const angularWidthRad = (wavelengthNm * 1e-9) / (slitSepMm * 1e-3);
  const angularWidthDeg = (angularWidthRad * 180) / Math.PI;

  const stateRef = useRef({
    wavelengthNm: 550,
    slitSepMm: 0.35,
    screenDistM: 1.5,
    isPlaying: true,
    isDark: false,
    phase: 0,
  });

  stateRef.current = {
    ...stateRef.current,
    wavelengthNm,
    slitSepMm,
    screenDistM,
    isPlaying,
    isDark,
  };

  const handleReset = () => {
    setWavelengthNm(550);
    setSlitSepMm(0.35);
    setScreenDistM(1.5);
    setIsPlaying(true);
    stateRef.current.phase = 0;
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = wrapper.getBoundingClientRect();
      const nextWidth = Math.max(280, Math.floor(rect.width));
      const nextHeight = nextWidth < 520 ? 310 : 370;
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

    const draw = (ts) => {
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;
      const st = stateRef.current;

      if (st.isPlaying) {
        st.phase = (st.phase + dt * 2.2) % 1000;
      }

      const col = wavelengthToRgb(st.wavelengthNm);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Dark optical-bench canvas looks authentic in both themes while framing nicely
      ctx.fillStyle = st.isDark ? '#070c18' : '#0f172a';
      ctx.fillRect(0, 0, width, height);

      // Layout along optical bench
      const isCompact = width < 480;
      const srcX = isCompact ? 34 : 58;
      const slitX = isCompact ? width * 0.25 : width * 0.27;
      const intensityPanelW = isCompact ? 62 : 94;
      const rightEdge = width - (isCompact ? 12 : 20);
      const intensityLeft = rightEdge - intensityPanelW;
      const screenMaxX = intensityLeft - 14;
      const screenMinX = slitX + (isCompact ? 96 : 150);
      // Map D (0.5m..3.0m) visibly to screen position
      const dFrac = (st.screenDistM - 0.5) / (3.0 - 0.5);
      const screenX = screenMinX + dFrac * Math.max(24, screenMaxX - screenMinX);
      const screenW = isCompact ? 18 : 26;
      const midY = height / 2;
      const topPad = 36;
      const botPad = 38;
      const activeH = height - topPad - botPad;

      // Optical axis dashed line
      ctx.save();
      ctx.setLineDash([4, 5]);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(srcX, midY);
      ctx.lineTo(screenX + screenW, midY);
      ctx.stroke();
      ctx.restore();

      // ─────────── LIGHT SOURCE (LEFT) ───────────
      // Plane wavefronts traveling from source to double-slit barrier
      const waveSpacingPx = 12 + ((st.wavelengthNm - 380) / 320) * 14;
      ctx.save();
      ctx.beginPath();
      ctx.rect(srcX, midY - activeH * 0.32, slitX - srcX, activeH * 0.64);
      ctx.clip();

      const beamGrad = ctx.createLinearGradient(srcX, midY, slitX, midY);
      beamGrad.addColorStop(0, `rgba(${col.r}, ${col.g}, ${col.b}, 0.32)`);
      beamGrad.addColorStop(1, `rgba(${col.r}, ${col.g}, ${col.b}, 0.14)`);
      ctx.fillStyle = beamGrad;
      ctx.fillRect(srcX, midY - 46, slitX - srcX, 92);

      const planeOffset = (st.phase * waveSpacingPx * 0.85) % waveSpacingPx;
      ctx.strokeStyle = `rgba(${col.r}, ${col.g}, ${col.b}, 0.62)`;
      ctx.lineWidth = 1.6;
      for (let wx = srcX + planeOffset; wx < slitX; wx += waveSpacingPx) {
        ctx.beginPath();
        ctx.moveTo(wx, midY - 44);
        ctx.lineTo(wx, midY + 44);
        ctx.stroke();
      }
      ctx.restore();

      // Source box icon
      ctx.save();
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = col.css;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(srcX - 24, midY - 20, 26, 40, 6);
      ctx.fill();
      ctx.stroke();
      // Emitter glow lens
      ctx.fillStyle = col.css;
      ctx.shadowColor = col.css;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(srcX + 2, midY, 8, -Math.PI / 2, Math.PI / 2);
      ctx.fill();
      ctx.restore();

      // ─────────── CONCENTRIC WAVEFRONTS FROM S₁ AND S₂ ───────────
      // Visual slit spacing scaled clearly from a (0.1..1.0 mm)
      const slitGapPx = 18 + ((st.slitSepMm - 0.1) / 0.9) * 56;
      const s1Y = midY - slitGapPx / 2;
      const s2Y = midY + slitGapPx / 2;

      ctx.save();
      ctx.beginPath();
      ctx.rect(slitX + 3, topPad, Math.max(10, screenX - slitX - 3), activeH);
      ctx.clip();

      const maxR = Math.hypot(screenX - slitX, activeH * 0.65);
      const phaseOffset = (st.phase * waveSpacingPx * 0.85) % waveSpacingPx;

      // Wavefronts from S1
      ctx.lineWidth = 1.35;
      for (let r = phaseOffset; r < maxR + waveSpacingPx; r += waveSpacingPx) {
        const alpha = Math.max(0.08, 0.55 * (1 - r / (maxR * 1.15)));
        ctx.strokeStyle = `rgba(${col.r}, ${col.g}, ${col.b}, ${alpha})`;
        ctx.beginPath();
        ctx.arc(slitX + 2, s1Y, r, -Math.PI / 2, Math.PI / 2);
        ctx.stroke();
      }

      // Wavefronts from S2
      for (let r = phaseOffset; r < maxR + waveSpacingPx; r += waveSpacingPx) {
        const alpha = Math.max(0.08, 0.55 * (1 - r / (maxR * 1.15)));
        ctx.strokeStyle = `rgba(${col.r}, ${col.g}, ${col.b}, ${alpha})`;
        ctx.beginPath();
        ctx.arc(slitX + 2, s2Y, r, -Math.PI / 2, Math.PI / 2);
        ctx.stroke();
      }
      ctx.restore();

      // ─────────── DOUBLE-SLIT BARRIER ───────────
      const slitOpening = 7;
      ctx.fillStyle = '#475569';
      // Top barrier
      ctx.fillRect(slitX - 3, topPad, 6, s1Y - slitOpening / 2 - topPad);
      // Middle barrier
      ctx.fillRect(slitX - 3, s1Y + slitOpening / 2, 6, s2Y - s1Y - slitOpening);
      // Bottom barrier
      ctx.fillRect(slitX - 3, s2Y + slitOpening / 2, 6, height - botPad - (s2Y + slitOpening / 2));

      // Glowing slit apertures
      ctx.fillStyle = col.css;
      ctx.fillRect(slitX - 2, s1Y - slitOpening / 2, 4, slitOpening);
      ctx.fillRect(slitX - 2, s2Y - slitOpening / 2, 4, slitOpening);

      // S1 & S2 labels
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '700 10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText('S₁', slitX - 7, s1Y + 3);
      ctx.fillText('S₂', slitX - 7, s2Y + 3);

      // ─────────── INTERFERENCE SCREEN & INTENSITY CURVE ───────────
      // Compute physical fringe spacing β = (λD)/a in mm; map ±10 mm screen height
      const betaMm = (st.wavelengthNm * st.screenDistM) / (st.slitSepMm * 1000);
      const halfScreenMm = 9.0; // Total screen window = 18 mm

      // Screen border
      ctx.fillStyle = '#020617';
      ctx.fillRect(screenX, topPad, screenW, activeH);

      // Draw pixel-row accurate bright/dark fringes
      for (let py = 0; py < activeH; py += 2) {
        const yMm = ((py - activeH / 2) / (activeH / 2)) * halfScreenMm;
        const delta = Math.PI * (yMm / Math.max(0.05, betaMm));
        // Double-slit interference intensity I = cos²(π y / β) with gentle outer envelope
        const envelope = Math.exp(-Math.pow(yMm / 13.5, 2));
        const intensity = Math.pow(Math.cos(delta), 2) * envelope;

        ctx.fillStyle = `rgba(${col.r}, ${col.g}, ${col.b}, ${intensity})`;
        ctx.fillRect(screenX + 1, topPad + py, screenW - 2, 2);
      }
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(screenX, topPad, screenW, activeH);

      // Intensity Curve I(y) right beside the screen
      const curveBaseX = intensityLeft + 2;
      const curveMaxW = intensityPanelW - 10;

      // Baseline axis for intensity graph
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(curveBaseX, topPad);
      ctx.lineTo(curveBaseX, topPad + activeH);
      ctx.stroke();

      // Filled intensity wave
      ctx.fillStyle = `rgba(${col.r}, ${col.g}, ${col.b}, 0.2)`;
      ctx.beginPath();
      ctx.moveTo(curveBaseX, topPad);
      for (let py = 0; py <= activeH; py += 2) {
        const yMm = ((py - activeH / 2) / (activeH / 2)) * halfScreenMm;
        const delta = Math.PI * (yMm / Math.max(0.05, betaMm));
        const envelope = Math.exp(-Math.pow(yMm / 13.5, 2));
        const intensity = Math.pow(Math.cos(delta), 2) * envelope;
        ctx.lineTo(curveBaseX + intensity * curveMaxW, topPad + py);
      }
      ctx.lineTo(curveBaseX, topPad + activeH);
      ctx.closePath();
      ctx.fill();

      // Crisp stroke curve
      ctx.strokeStyle = col.css;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let py = 0; py <= activeH; py += 2) {
        const yMm = ((py - activeH / 2) / (activeH / 2)) * halfScreenMm;
        const delta = Math.PI * (yMm / Math.max(0.05, betaMm));
        const envelope = Math.exp(-Math.pow(yMm / 13.5, 2));
        const intensity = Math.pow(Math.cos(delta), 2) * envelope;
        const cx = curveBaseX + intensity * curveMaxW;
        if (py === 0) ctx.moveTo(cx, topPad + py);
        else ctx.lineTo(cx, topPad + py);
      }
      ctx.stroke();

      // Distance D dimension ruler at bottom
      const rulerY = height - 18;
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(slitX, rulerY);
      ctx.lineTo(screenX, rulerY);
      ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`D = ${formatNum(st.screenDistM, 1)} m`, (slitX + screenX) / 2, rulerY - 5);

      // Top labels
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 10px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('উৎস', srcX - 10, 20);
      ctx.fillText('দ্বি-চিড় (a)', slitX, 20);
      ctx.fillText('পর্দা', screenX + screenW / 2, 20);
      ctx.fillText('তীব্রতা I(y)', curveBaseX + curveMaxW / 2, 20);

      // Subtle wavelength chip bottom-left
      ctx.fillStyle = col.css;
      ctx.beginPath();
      ctx.arc(18, height - 16, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`λ = ${st.wavelengthNm} nm`, 28, height - 12.5);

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
    <div className="space-y-4">
      <GuidedBanner text="আলোর তরঙ্গদৈর্ঘ্য (λ), চিরদ্বয়ের দূরত্ব (d) ও পর্দার দূরত্ব (D) বদলে ডোরার প্রস্থ (β) ও ব্যতিচার নকশার পরিবর্তন দেখুন।" />
      {/* Top Color Preset Bar & Playback */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="আলোর রঙের প্রিসেট">
          {COLOR_PRESETS.map((preset) => {
            const pRgb = wavelengthToRgb(preset.nm);
            const active = Math.abs(wavelengthNm - preset.nm) <= 10;
            return (
              <button
                key={preset.nm}
                type="button"
                onClick={() => setWavelengthNm(preset.nm)}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full border border-black/15"
                  style={{ backgroundColor: pRgb.css }}
                />
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setIsPlaying((v) => !v)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-emerald-700 cursor-pointer dark:bg-emerald-500 dark:text-slate-950"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {isPlaying ? 'বিরতি' : 'চালু করুন'}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <RotateCcw className="h-4 w-4" />
            রিসেট
          </button>
        </div>
      </div>

      {/* Responsive Optical Bench Canvas */}
      <div
        ref={wrapperRef}
        className="w-full overflow-hidden rounded-xl border border-slate-700 bg-slate-950"
      >
        <canvas
          ref={canvasRef}
          className="block w-full"
          aria-label="ইয়ংয়ের দ্বি-চিড় ব্যতিচার ও তীব্রতা বণ্টন সিমুলেশন"
        />
      </div>

      {/* Digital Readouts */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/80">
          <div className="text-xs text-slate-500 dark:text-slate-400">ডোরার প্রস্থ (β = λD/a)</div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-blue-700 dark:text-sky-400">
            {toBengaliNumber(formatNum(fringeWidthMm, 2))} <span className="text-xs font-normal">mm</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/80">
          <div className="text-xs text-slate-500 dark:text-slate-400">কৌণিক প্রস্থ (θ = λ/a)</div>
          <div className="mt-1 font-mono text-base font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
            {toBengaliNumber(formatNum(angularWidthDeg, 3))}°
          </div>
          <div className="font-mono text-[10px] text-slate-400">
            {formatNum(angularWidthRad * 1000, 2)} mrad
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/80">
          <div className="text-xs text-slate-500 dark:text-slate-400">আলোর রঙ ও λ</div>
          <div className="mt-1 flex items-center gap-2">
            <span
              className="inline-block h-3.5 w-3.5 rounded-full border border-black/15"
              style={{ backgroundColor: rgb.css }}
            />
            <span className="text-sm font-bold text-slate-900 dark:text-white">{colorName}</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/80">
          <div className="text-xs text-slate-500 dark:text-slate-400">উজ্জ্বল-অন্ধকার ব্যবধান</div>
          <div className="mt-1 font-mono text-base font-bold tabular-nums text-amber-700 dark:text-amber-400">
            {toBengaliNumber(formatNum(fringeWidthMm / 2, 2))} <span className="text-xs font-normal">mm</span>
          </div>
        </div>
      </div>

      {/* Sliders */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800/70">
          <div className="mb-2 flex items-center justify-between text-sm">
            <label htmlFor="opt-lambda" className="font-medium text-slate-700 dark:text-slate-200">
              তরঙ্গদৈর্ঘ্য (λ)
            </label>
            <span className="font-mono font-bold tabular-nums" style={{ color: isDark ? rgb.css : '#0f172a' }}>
              {toBengaliNumber(wavelengthNm)} nm
            </span>
          </div>
          <input
            id="opt-lambda"
            type="range"
            min="380"
            max="700"
            step="5"
            value={wavelengthNm}
            onChange={(e) => setWavelengthNm(Number(e.target.value))}
            className="h-2 w-full cursor-pointer accent-blue-600"
          />
          <div className="mt-1 flex justify-between font-mono text-[11px] text-slate-400">
            <span>380 nm (বেগুনি)</span>
            <span>700 nm (লাল)</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800/70">
          <div className="mb-2 flex items-center justify-between text-sm">
            <label htmlFor="opt-a" className="font-medium text-slate-700 dark:text-slate-200">
              চিড়দ্বয়ের ব্যবধান (a)
            </label>
            <span className="font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
              {toBengaliNumber(formatNum(slitSepMm, 2))} mm
            </span>
          </div>
          <input
            id="opt-a"
            type="range"
            min="0.1"
            max="1.0"
            step="0.05"
            value={slitSepMm}
            onChange={(e) => setSlitSepMm(Number(e.target.value))}
            className="h-2 w-full cursor-pointer accent-emerald-600"
          />
          <div className="mt-1 flex justify-between font-mono text-[11px] text-slate-400">
            <span>0.1 mm</span>
            <span>1.0 mm</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800/70">
          <div className="mb-2 flex items-center justify-between text-sm">
            <label htmlFor="opt-d" className="font-medium text-slate-700 dark:text-slate-200">
              পর্দার দূরত্ব (D)
            </label>
            <span className="font-mono font-bold tabular-nums text-amber-700 dark:text-amber-400">
              {toBengaliNumber(formatNum(screenDistM, 1))} m
            </span>
          </div>
          <input
            id="opt-d"
            type="range"
            min="0.5"
            max="3.0"
            step="0.1"
            value={screenDistM}
            onChange={(e) => setScreenDistM(Number(e.target.value))}
            className="h-2 w-full cursor-pointer accent-amber-500"
          />
          <div className="mt-1 flex justify-between font-mono text-[11px] text-slate-400">
            <span>0.5 m</span>
            <span>3.0 m</span>
          </div>
        </div>
      </div>
    </div>
  );
}

const OPTICS_DERIVATION = [
  {
    title: 'ধাপ ১: পথ পার্থক্য নির্ণয় (Δx)',
    formula: 'Δx = S<sub>2</sub>P − S<sub>1</sub>P = a sin θ ≈ (a · y) / D',
    explanation:
      'চিড়দ্বয়ের ব্যবধান a-এর তুলনায় পর্দার দূরত্ব D অনেক বড় (D ≫ a) হলে কোণ θ খুব ক্ষুদ্র হয়। তাই sin θ ≈ tan θ = y / D লেখা যায়, ফলে পথ পার্থক্য দাঁড়ায় Δx = ay/D।',
  },
  {
    title: 'ধাপ ২: গঠনমূলক ব্যতিচার (উজ্জ্বল ডোরা)',
    formula: 'Δx = nλ   ⇒   y<sub>n</sub> = (nλD) / a   (n = 0, 1, 2, ...)',
    explanation:
      'পর্দার কোনো বিন্দুতে দুটি তরঙ্গ সমদশায় মিলিত হলে (পথ পার্থক্য তরঙ্গদৈর্ঘ্যের পূর্ণ গুণিতক হলে) উজ্জ্বল ডোরা তৈরি হয়। কেন্দ্রে (n = 0) কেন্দ্রীয় উজ্জ্বল ডোরা অবস্থান করে।',
  },
  {
    title: 'ধাপ ৩: ধ্বংসাত্মক ব্যতিচার (অন্ধকার ডোরা)',
    formula: 'Δx = (2n − 1)(λ / 2)   ⇒   y′<sub>n</sub> = ((2n − 1)λD) / (2a)',
    explanation:
      'তরঙ্গ দুটি বিপরীত দশায় মিলিত হলে (পথ পার্থক্য λ/2-এর বিজোড় গুণিতক হলে) একে অপরের বিস্তার নাকচ করে দেয় এবং সেখানে অন্ধকার ডোরা গঠিত হয়।',
  },
  {
    title: 'ধাপ ৪: পরপর দুটি উজ্জ্বল বা অন্ধকার ডোরার ব্যবধান (β)',
    formula: 'β = y<sub>n+1</sub> − y<sub>n</sub> = ((n+1)λD / a) − (nλD / a) = (λD) / a',
    explanation:
      'পরপর দুটি উজ্জ্বল (বা পরপর দুটি অন্ধকার) ডোরার মধ্যবর্তী দূরত্বই হলো ডোরার প্রস্থ β। লক্ষণীয়, সব ডোরার প্রস্থ সমান এবং তা ক্রম n-এর ওপর নির্ভরশীল নয়।',
  },
  {
    title: 'ধাপ ৫: কৌণিক প্রস্থ (θ)',
    formula: 'θ = β / D = λ / a',
    explanation:
      'কৌণিক প্রস্থ পর্দার দূরত্ব D-এর ওপর নির্ভর করে না; এটি কেবল আলোর তরঙ্গদৈর্ঘ্য λ ও চিড়দ্বয়ের ব্যবধান a-এর অনুপাত দিয়ে নির্ধারিত হয়।',
  },
];

function DerivationTab() {
  const [visible, setVisible] = useState(1);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            ইয়ংয়ের দ্বি-চিড় ব্যতিচারের সূত্র প্রতিপাদন
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            ধাপ {toBengaliNumber(visible)} / {toBengaliNumber(OPTICS_DERIVATION.length)}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setVisible(OPTICS_DERIVATION.length)}
            disabled={visible >= OPTICS_DERIVATION.length}
            className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            সবগুলো দেখুন
          </button>
          <button
            type="button"
            onClick={() => setVisible(1)}
            className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            রিসেট
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {OPTICS_DERIVATION.slice(0, visible).map((step, i) => (
          <div
            key={step.title}
            className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70"
          >
            <div className="mb-2 flex items-center gap-2">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-blue-100 font-mono text-xs font-bold text-blue-700 dark:bg-sky-900/60 dark:text-sky-300">
                {toBengaliNumber(i + 1)}
              </span>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">{step.title}</h4>
            </div>
            <FormulaRenderer html={step.formula} label="" />
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {step.explanation}
            </p>
          </div>
        ))}
      </div>

      {visible < OPTICS_DERIVATION.length && (
        <button
          type="button"
          onClick={() => setVisible((s) => Math.min(OPTICS_DERIVATION.length, s + 1))}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer dark:bg-sky-500 dark:text-slate-950"
        >
          পরবর্তী ধাপ
          <ChevronRight className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

const OPTICS_WHY = [
  {
    q: 'পর্দায় উজ্জ্বল ও অন্ধকার ডোরা সৃষ্টি হয় কেন (গঠনমূলক ও ধ্বংসাত্মক ব্যতিচার)?',
    a: 'S₁ ও S₂ চিড় থেকে নির্গত দুটি তরঙ্গ পর্দার বিভিন্ন বিন্দুতে ভিন্ন ভিন্ন পথ অতিক্রম করে পৌঁছায়। যেখানে তরঙ্গশীর্ষের ওপর তরঙ্গশীর্ষ পড়ে (সমদশা, Δx = nλ), সেখানে তীব্রতা বেড়ে উজ্জ্বল ডোরা হয় (গঠনমূলক ব্যতিচার)। আর যেখানে তরঙ্গশীর্ষের ওপর তরঙ্গপাদ পড়ে (বিপরীত দশা, Δx = (2n−1)λ/2), সেখানে পরস্পরকে নাকচ করে অন্ধকার ডোরা সৃষ্টি করে (ধ্বংসাত্মক ব্যতিচার)।',
    formula: 'গঠনমূলক: Δx = nλ   |   ধ্বংসাত্মক: Δx = (2n − 1)λ/2',
  },
  {
    q: 'লাল আলোর (λ বেশি) ক্ষেত্রে ডোরার প্রস্থ নীল আলোর চেয়ে বড় হয় কেন?',
    a: 'ডোরার প্রস্থের সূত্র β = (λD) / a অনুযায়ী স্থির a ও D-তে ডোরার প্রস্থ তরঙ্গদৈর্ঘ্যের সমানুপাতিক (β ∝ λ)। লাল আলোর তরঙ্গদৈর্ঘ্য (~৬৬০ nm) নীল আলোর (~৪৭০ nm) চেয়ে অনেক বেশি হওয়ায় লাল আলোর ক্ষেত্রে পরপর দুটি উজ্জ্বল ডোরার ব্যবধানও তুলনামূলক বড় হয়।',
    formula: 'λ<sub>লাল</sub> > λ<sub>নীল</sub>   ⇒   β<sub>লাল</sub> > β<sub>নীল</sub>',
  },
  {
    q: 'দুটি আলাদা সাধারণ বাতি দিয়ে স্থায়ী ব্যতিচার দেখা যায় না কেন (সুসংগত উৎস)?',
    a: 'স্থায়ী ব্যতিচারের জন্য উৎস দুটি অবশ্যই সুসংগত (Coherent) হতে হয়—অর্থাৎ তাদের কম্পাঙ্ক সমান ও দশা পার্থক্য সময়ের সাথে ধ্রুব থাকতে হয়। দুটি আলাদা সাধারণ বাতির পরমাণুগুলো সম্পূর্ণ এলোমেলোভাবে আলো বিকিরণ করে বলে তাদের দশা পার্থক্য প্রতি সেকেন্ডে কোটি কোটি বার পাল্টে যায়; ফলে পর্দায় কেবল সমান উজ্জ্বলতা দেখা যায়।',
    formula: 'স্থায়ী ব্যতিচার শর্ত: Δφ = ধ্রুবক (সুসংগত উৎস)',
  },
];

function WhyHowTab() {
  const [openIdx, setOpenIdx] = useState(0);

  return (
    <div className="space-y-3">
      {OPTICS_WHY.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div
            key={item.q}
            className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800/70"
          >
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? -1 : idx)}
              aria-expanded={isOpen}
              className="flex min-h-[54px] w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50 cursor-pointer dark:hover:bg-slate-800"
            >
              <span className="flex items-center gap-2.5 text-sm font-bold text-slate-900 dark:text-white">
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-emerald-100 font-mono text-xs font-bold text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300">
                  {toBengaliNumber(idx + 1)}
                </span>
                {item.q}
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                  isOpen ? 'rotate-180 text-blue-600 dark:text-sky-400' : ''
                }`}
              />
            </button>
            {isOpen && (
              <div className="border-t border-slate-100 px-4 pb-4 pt-3 dark:border-slate-700/70">
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{item.a}</p>
                <div className="mt-3">
                  <FormulaRenderer html={item.formula} label="" />
                </div>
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
  const [fixedA, setFixedA] = useState(0.4); // mm
  const [fixedD, setFixedD] = useState(1.5); // m
  const [varLambda, setVarLambda] = useState(500); // nm
  const [rows, setRows] = useState([]);

  const curBeta = (varLambda * fixedD) / (fixedA * 1000); // mm
  const curRgb = wavelengthToRgb(varLambda);

  const recordReading = () => {
    setRows((prev) =>
      [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          lambda: varLambda,
          beta: curBeta,
          color: curRgb.css,
          name: getWavelengthNameBn(varLambda),
        },
      ].sort((a, b) => a.lambda - b.lambda)
    );
  };

  // SVG Graph: x = λ (380..720 nm), y = β (mm)
  const svgW = 390;
  const svgH = 240;
  const padL = 50;
  const padR = 20;
  const padT = 18;
  const padB = 42;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const maxBeta = Math.max(0.5, (720 * fixedD) / (fixedA * 1000) * 1.1);

  const mapX = (lam) => padL + ((lam - 380) / (720 - 380)) * plotW;
  const mapY = (b) => padT + plotH - (b / maxBeta) * plotH;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <PracticalStepHeader
          step={1}
          title="পরীক্ষার মান ঠিক করুন"
          hint="চিরদ্বয়ের ব্যবধান (a) ও দূরত্ব (D) স্থির রেখে তরঙ্গদৈর্ঘ্য (λ) বদলান।"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            ভার্চুয়াল ব্যবহারিক: λ বনাম ডোরার প্রস্থ (β) সম্পর্ক যাচাই
          </h3>
          <span className="font-mono text-xs text-blue-700 dark:text-sky-400">
            ঢাল = D / a = {formatNum(fixedD / (fixedA * 1e-3), 0)}
          </span>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <div>
            <div className="mb-1 flex justify-between text-xs">
              <label htmlFor="p-opt-a" className="text-slate-600 dark:text-slate-300">স্থির ব্যবধান (a)</label>
              <span className="font-mono font-bold text-emerald-600">{formatNum(fixedA, 2)} mm</span>
            </div>
            <input
              id="p-opt-a"
              type="range"
              min="0.2"
              max="1.0"
              step="0.1"
              value={fixedA}
              onChange={(e) => {
                setFixedA(Number(e.target.value));
                setRows([]);
              }}
              className="h-2 w-full accent-emerald-600 cursor-pointer"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs">
              <label htmlFor="p-opt-d" className="text-slate-600 dark:text-slate-300">স্থির দূরত্ব (D)</label>
              <span className="font-mono font-bold text-amber-600">{formatNum(fixedD, 1)} m</span>
            </div>
            <input
              id="p-opt-d"
              type="range"
              min="0.5"
              max="3.0"
              step="0.25"
              value={fixedD}
              onChange={(e) => {
                setFixedD(Number(e.target.value));
                setRows([]);
              }}
              className="h-2 w-full accent-amber-500 cursor-pointer"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs">
              <label htmlFor="p-opt-l" className="text-slate-600 dark:text-slate-300">তরঙ্গদৈর্ঘ্য (λ)</label>
              <span className="font-mono font-bold text-blue-600">{varLambda} nm</span>
            </div>
            <input
              id="p-opt-l"
              type="range"
              min="400"
              max="700"
              step="25"
              value={varLambda}
              onChange={(e) => setVarLambda(Number(e.target.value))}
              className="h-2 w-full accent-blue-600 cursor-pointer"
            />
          </div>
        </div>

        <div className="mt-4 border-t border-slate-200/80 pt-3.5 dark:border-slate-700">
          <PracticalStepHeader
            step={2}
            title="রিডিং সংগ্রহ করুন"
            hint="প্রতিটি রঙের আলোর জন্য ডোরার প্রস্থ (β) সারণিতে যোগ করুন।"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-900/60">
            <div className="flex items-center gap-2 font-mono tabular-nums text-slate-700 dark:text-slate-200">
              <span className="h-3 w-3 rounded-full border border-black/15" style={{ backgroundColor: curRgb.css }} />
              <span>λ = {varLambda} nm</span>
              <span>•</span>
              <span className="font-bold text-blue-700 dark:text-sky-400">β = {formatNum(curBeta, 2)} mm</span>
            </div>
            <button
              type="button"
              onClick={recordReading}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer dark:bg-sky-500 dark:text-slate-950"
            >
              <Plus className="h-3.5 w-3.5" />
              রিডিং নিন
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <PracticalStepHeader
          step={3}
          title="পর্যবেক্ষণ সারণি ও গ্রাফ"
          hint="λ বনাম β সরলরৈখিক সম্পর্ক যাচাই করুন।"
        />
        <div className="mb-3 flex items-center justify-between">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">পর্যবেক্ষণ ছক</h4>
          {rows.length > 0 && (
            <button
              type="button"
              onClick={() => setRows([])}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 cursor-pointer dark:border-rose-800/60 dark:bg-rose-950/35 dark:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
              পরিষ্কার করুন
            </button>
          )}
        </div>

        {rows.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-400">
            ভিন্ন ভিন্ন তরঙ্গদৈর্ঘ্য λ (যেমন 400, 475, 550, 625, 700 nm) বেছে <strong>“রিডিং নিন”</strong> ক্লিক করুন।
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[400px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  <th className="py-2 pr-2 font-semibold">ক্রম</th>
                  <th className="py-2 px-2 font-semibold">রঙ</th>
                  <th className="py-2 px-2 font-semibold">λ (nm)</th>
                  <th className="py-2 px-2 font-semibold">ডোরার প্রস্থ β (mm)</th>
                  <th className="py-2 pl-2 text-right font-semibold">মুছুন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums dark:divide-slate-700/60">
                {rows.map((r, i) => (
                  <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                    <td className="py-2 pr-2">{toBengaliNumber(i + 1)}</td>
                    <td className="py-2 px-2 font-sans">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full border border-black/15" style={{ backgroundColor: r.color }} />
                        {r.name}
                      </span>
                    </td>
                    <td className="py-2 px-2">{r.lambda}</td>
                    <td className="py-2 px-2 font-bold text-blue-700 dark:text-sky-400">
                      {formatNum(r.beta, 2)}
                    </td>
                    <td className="py-2 pl-2 text-right">
                      <button
                        type="button"
                        onClick={() => setRows((prev) => prev.filter((item) => item.id !== r.id))}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        aria-label="মুছুন"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Live λ vs β Straight-Line SVG Graph */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <h4 className="mb-2 text-sm font-bold text-slate-900 dark:text-white">
          λ বনাম β লেখচিত্র (সরলরৈখিক সম্পর্ক: β ∝ λ)
        </h4>
        <div className="overflow-x-auto">
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="mx-auto block w-full min-w-[320px] max-w-[480px]">
          {[400, 475, 550, 625, 700].map((lv) => (
            <g key={lv}>
              <line
                x1={mapX(lv)}
                y1={padT}
                x2={mapX(lv)}
                y2={padT + plotH}
                stroke={isDark ? '#334155' : '#e2e8f0'}
              />
              <text
                x={mapX(lv)}
                y={padT + plotH + 15}
                textAnchor="middle"
                fontSize="9"
                fill={isDark ? '#94a3b8' : '#64748b'}
              >
                {lv}
              </text>
            </g>
          ))}
          {[0.25, 0.5, 0.75, 1].map((fr) => (
            <g key={fr}>
              <line
                x1={padL}
                y1={padT + (1 - fr) * plotH}
                x2={padL + plotW}
                y2={padT + (1 - fr) * plotH}
                stroke={isDark ? '#334155' : '#e2e8f0'}
              />
              <text
                x={padL - 7}
                y={padT + (1 - fr) * plotH + 3}
                textAnchor="end"
                fontSize="9"
                fill={isDark ? '#94a3b8' : '#64748b'}
              >
                {formatNum(fr * maxBeta, 2)}
              </text>
            </g>
          ))}
          <line
            x1={padL}
            y1={padT + plotH}
            x2={padL + plotW}
            y2={padT + plotH}
            stroke={isDark ? '#94a3b8' : '#334155'}
            strokeWidth="1.5"
          />
          <line
            x1={padL}
            y1={padT}
            x2={padL}
            y2={padT + plotH}
            stroke={isDark ? '#94a3b8' : '#334155'}
            strokeWidth="1.5"
          />
          {/* Ideal reference line */}
          <line
            x1={mapX(380)}
            y1={mapY((380 * fixedD) / (fixedA * 1000))}
            x2={mapX(700)}
            y2={mapY((700 * fixedD) / (fixedA * 1000))}
            stroke="#f59e0b"
            strokeWidth="2"
            strokeDasharray="5 4"
          />
          {rows.length >= 2 && (
            <polyline
              fill="none"
              stroke={isDark ? '#94a3b8' : '#475569'}
              strokeWidth="1.6"
              points={rows.map((r) => `${mapX(r.lambda)},${mapY(r.beta)}`).join(' ')}
            />
          )}
          {rows.map((r) => (
            <circle
              key={r.id}
              cx={mapX(r.lambda)}
              cy={mapY(r.beta)}
              r="5"
              fill={r.color}
              stroke={isDark ? '#0f172a' : '#1e293b'}
              strokeWidth="1.3"
            />
          ))}
          <text
            x={padL + plotW / 2}
            y={svgH - 8}
            textAnchor="middle"
            fontSize="11"
            fontWeight="600"
            fill={isDark ? '#e2e8f0' : '#1e293b'}
          >
            তরঙ্গদৈর্ঘ্য λ (nm)
          </text>
          <text
            x={14}
            y={padT + plotH / 2}
            textAnchor="middle"
            fontSize="11"
            fontWeight="600"
            fill={isDark ? '#e2e8f0' : '#1e293b'}
            transform={`rotate(-90 14 ${padT + plotH / 2})`}
          >
            ডোরার প্রস্থ β (mm)
          </text>
        </svg>
        </div>
      </div>
    </div>
  );
}

function ApplicationTab() {
  const [targetLambda, setTargetLambda] = useState(550);
  const nCoating = 1.38; // Magnesium Fluoride (MgF2)
  const quarterWaveNm = targetLambda / (4 * nCoating);

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {/* Card 1: Soap Bubbles & Oil Slick */}
      <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <div className="mb-3 flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              সাবানের বুদবুদ ও তেলের রংধনু
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">পাতলা স্তরে ব্যতিচার</p>
          </div>
        </div>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          সাবানের ফেনা বা ভেজা রাস্তায় ভাসমান তেলের পাতলা স্তরের উপরের ও নিচের পৃষ্ঠ থেকে প্রতিফলিত আলোকরশ্মির মধ্যে ব্যতিচার ঘটে। পুরুত্ব অনুযায়ী নির্দিষ্ট রঙের আলো গঠনমূলকভাবে প্রতিফলিত হয়ে রংধনুর মতো ঝলমল করে।
        </p>
        <div className="mt-auto pt-4">
          <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs font-semibold text-amber-700 dark:bg-slate-900/60 dark:text-amber-300">
            প্রক্রিয়া: Thin-Film Interference
          </div>
        </div>
      </div>

      {/* Card 2: Anti-Reflective Coating */}
      <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <div className="mb-3 flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100 text-blue-700 dark:bg-sky-900/40 dark:text-sky-300">
            <Glasses className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Anti-Reflective Coating
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">চশমা ও ক্যামেরার লেন্স</p>
          </div>
        </div>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          লেন্সের ওপর λ/4n পুরুত্বের MgF₂ (n = 1.38) আবরণ দিলে প্রতিফলিত দুটি রশ্মি বিপরীত দশায় ধ্বংসাত্মক ব্যতিচার ঘটায়, ফলে প্রতিফলন কমে গিয়ে ছবি ও দৃষ্টি আরও পরিষ্কার হয়।
        </p>
        <div className="mt-auto pt-4">
          <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-900/60">
            <div className="mb-1 flex justify-between text-xs">
              <span className="text-slate-700 dark:text-slate-200">লক্ষ্য তরঙ্গদৈর্ঘ্য (λ)</span>
              <span className="font-mono font-bold text-blue-700 dark:text-sky-400">
                {toBengaliNumber(targetLambda)} nm
              </span>
            </div>
            <input
              type="range"
              min="420"
              max="680"
              step="10"
              value={targetLambda}
              onChange={(e) => setTargetLambda(Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer accent-blue-600"
            />
            <div className="mt-1.5 font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-200">
              আদর্শ প্রলেপ পুরুত্ব t ≈ {toBengaliNumber(formatNum(quarterWaveNm, 1))} nm
            </div>
          </div>
        </div>
      </div>

      {/* Card 3: LIGO Gravitational Wave Detector */}
      <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <div className="mb-3 flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
            <Radio className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              LIGO মহাকর্ষীয় তরঙ্গ শনাক্তকরণ
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">মাইকেলসন ইন্টারফেরোমিটার</p>
          </div>
        </div>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          ৪ কিমি লম্বা দুটি সমকোণী বাহু দিয়ে লেজার রশ্মি পাঠিয়ে ব্যতিচার ঘটানো হয়। দূরবর্তী ব্ল্যাক হোল সংঘর্ষ থেকে আসা মহাকর্ষীয় তরঙ্গ বাহুর দৈর্ঘ্য প্রোটনের ব্যাসেরও এক সহস্রাংশ পরিবর্তন করলে ব্যতিচার ডোরার সরণেই তা ধরা পড়ে।
        </p>
        <div className="mt-auto pt-4">
          <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs font-semibold text-emerald-700 dark:bg-slate-900/60 dark:text-emerald-300">
            সংবেদনশীলতা: ΔL ≈ ১০⁻¹⁸ m (২০১৭ নোবেল পুরস্কার)
          </div>
        </div>
      </div>
    </div>
  );
}

export function OpticsInterferenceLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
