import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Fan,
  Flame,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  Trash2,
  Zap,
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

// Lattice of vibrating red atoms inside the rheostat (normalized coordinates)
const RESISTOR_ATOMS = (() => {
  const list = [];
  const rows = 2;
  const cols = 8;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      list.push({
        u: (c + 0.5) / cols,
        v: (r + 0.5) / rows,
        phase: (r * 7 + c * 3.1) % (Math.PI * 2),
      });
    }
  }
  return list;
})();

const FAN_STEPS = [
  { step: 0, label: '০ (বন্ধ)', regOhm: null, rpm: 0, currentA: 0, powerW: 0 },
  { step: 1, label: '১ (মৃদু)', regOhm: 180, rpm: 80, currentA: 0.14, powerW: 16 },
  { step: 2, label: '২ (ধীর)', regOhm: 110, rpm: 140, currentA: 0.21, powerW: 28 },
  { step: 3, label: '৩ (মাঝারি)', regOhm: 60, rpm: 200, currentA: 0.27, powerW: 42 },
  { step: 4, label: '৪ (দ্রুত)', regOhm: 25, rpm: 260, currentA: 0.32, powerW: 58 },
  { step: 5, label: '৫ (সর্বোচ্চ)', regOhm: 0, rpm: 320, currentA: 0.36, powerW: 75 },
];

function SimulationTab() {
  const isDark = useIsDarkMode();
  const canvasRef = useRef(null);
  const wrapperRef = useRef(null);

  const [voltage, setVoltage] = useState(12);
  const [resistance, setResistance] = useState(10);
  const [isPlaying, setIsPlaying] = useState(true);

  const current = voltage / resistance; // A
  const power = current * current * resistance; // W (= VI)

  const stateRef = useRef({
    voltage: 12,
    resistance: 10,
    isPlaying: true,
    isDark: false,
    electronPhase: 0,
    atomTime: 0,
  });

  stateRef.current = {
    ...stateRef.current,
    voltage,
    resistance,
    isPlaying,
    isDark,
  };

  const handleReset = () => {
    setVoltage(12);
    setResistance(10);
    setIsPlaying(true);
    stateRef.current.electronPhase = 0;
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
      const nextHeight = nextWidth < 520 ? 330 : 390;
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

      const I = st.voltage / st.resistance; // A
      const P = I * I * st.resistance; // W
      // Normalized heat intensity (0..1) scaled nicely over typical 0..120W range
      const heatNorm = Math.min(1, Math.pow(P / 90, 0.6));
      // Electron visual speed proportional to I (with gentle ceiling for readability)
      const visualSpeed = 0.015 + Math.min(0.45, Math.pow(I / 3.5, 0.72) * 0.28);

      if (st.isPlaying) {
        st.electronPhase = (st.electronPhase + dt * visualSpeed) % 1;
        st.atomTime += dt * (4 + heatNorm * 14);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Background
      const bg = ctx.createLinearGradient(0, 0, 0, height);
      if (st.isDark) {
        bg.addColorStop(0, '#0a1222');
        bg.addColorStop(1, '#111d33');
      } else {
        bg.addColorStop(0, '#f8fafc');
        bg.addColorStop(1, '#eef4fb');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Subtle lab grid
      ctx.strokeStyle = st.isDark ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.05)';
      ctx.lineWidth = 1;
      for (let gx = 32; gx < width; gx += 32) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
        ctx.stroke();
      }
      for (let gy = 32; gy < height; gy += 32) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
        ctx.stroke();
      }

      // Main circuit loop coordinates
      const padX = width < 480 ? 44 : 74;
      const topY = width < 480 ? 116 : 128;
      const botY = height - (width < 480 ? 48 : 58);
      const leftX = padX;
      const rightX = width - padX;
      const midX = (leftX + rightX) / 2;
      const midY = (topY + botY) / 2;
      const loopW = rightX - leftX;
      const loopH = botY - topY;

      // Rheostat geometry (top branch)
      const resW = Math.min(240, loopW * 0.56);
      const resH = width < 480 ? 42 : 48;
      const resX = midX - resW / 2;
      const resY = topY - resH / 2;

      // Voltmeter parallel branch above rheostat
      const voltY = Math.max(38, topY - 72);
      const voltTapOffset = 18;
      ctx.strokeStyle = st.isDark ? '#64748b' : '#64748b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(resX - voltTapOffset, topY);
      ctx.lineTo(resX - voltTapOffset, voltY);
      ctx.lineTo(resX + resW + voltTapOffset, voltY);
      ctx.lineTo(resX + resW + voltTapOffset, topY);
      ctx.stroke();

      // Solder junction dots for voltmeter
      ctx.fillStyle = st.isDark ? '#e2e8f0' : '#334155';
      [resX - voltTapOffset, resX + resW + voltTapOffset].forEach((tx) => {
        ctx.beginPath();
        ctx.arc(tx, topY, 3.8, 0, Math.PI * 2);
        ctx.fill();
      });

      // Main copper wire loop
      ctx.save();
      ctx.strokeStyle = st.isDark ? '#b45309' : '#c2410c';
      ctx.lineWidth = 8;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.roundRect(leftX, topY, loopW, loopH, 12);
      ctx.stroke();
      ctx.strokeStyle = st.isDark ? '#f59e0b' : '#ea580c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(leftX, topY, loopW, loopH, 12);
      ctx.stroke();
      ctx.restore();

      // Animated blue electrons (e-) traveling around perimeter:
      // Electron flow: from Battery (-) bottom-left -> right along bottom -> up right (bulb) -> left along top (resistor) -> down left to Battery (+)
      const perim = 2 * (loopW + loopH);
      const electronCount = 24;
      const sampleLoop = (frac) => {
        const d = (((frac % 1) + 1) % 1) * perim;
        if (d < loopW) {
          // Bottom: left -> right
          return { x: leftX + d, y: botY };
        }
        if (d < loopW + loopH) {
          // Right: bottom -> top
          return { x: rightX, y: botY - (d - loopW) };
        }
        if (d < 2 * loopW + loopH) {
          // Top: right -> left
          return { x: rightX - (d - loopW - loopH), y: topY };
        }
        // Left: top -> bottom
        return { x: leftX, y: topY + (d - 2 * loopW - loopH) };
      };

      for (let i = 0; i < electronCount; i++) {
        const frac = (i / electronCount + st.electronPhase) % 1;
        const pt = sampleLoop(frac);
        // Subtle vertical jitter only while passing inside resistor (colliding with atoms!)
        let jitterY = 0;
        if (Math.abs(pt.y - topY) < 4 && pt.x > resX && pt.x < resX + resW) {
          jitterY = Math.sin(st.atomTime * 1.4 + i * 2.3) * (2.5 + heatNorm * 4.5);
        }

        ctx.save();
        ctx.fillStyle = '#38bdf8';
        ctx.shadowColor = '#0ea5e9';
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y + jitterY, 4.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = '#082f49';
        ctx.font = '700 6.5px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('−', pt.x, pt.y + jitterY + 0.3);
      }

      // ─────────── VARIABLE RESISTOR (RHEOSTAT) ───────────
      // Thermal heat glow behind resistor scaling with P = I²R
      if (heatNorm > 0.04) {
        ctx.save();
        const glow = ctx.createRadialGradient(midX, topY, 10, midX, topY, resW * 0.62);
        glow.addColorStop(0, `rgba(239, 68, 68, ${heatNorm * 0.62})`);
        glow.addColorStop(0.55, `rgba(249, 115, 22, ${heatNorm * 0.28})`);
        glow.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.ellipse(midX, topY, resW * 0.65, resH * 1.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Resistor housing
      ctx.save();
      ctx.fillStyle = st.isDark ? 'rgba(30, 41, 59, 0.94)' : 'rgba(255, 255, 255, 0.94)';
      ctx.strokeStyle = heatNorm > 0.35 ? '#ef4444' : st.isDark ? '#94a3b8' : '#475569';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(resX, resY, resW, resH, 8);
      ctx.fill();
      ctx.stroke();

      // Resistive wire zig-zag hint along bottom inside housing
      ctx.strokeStyle = `rgba(${Math.round(140 + heatNorm * 115)}, ${Math.round(100 - heatNorm * 60)}, ${Math.round(100 - heatNorm * 60)}, 0.45)`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      const zigSteps = 12;
      for (let z = 0; z <= zigSteps; z++) {
        const zx = resX + 8 + ((resW - 16) * z) / zigSteps;
        const zy = topY + (z % 2 === 0 ? -resH * 0.26 : resH * 0.26);
        if (z === 0) ctx.moveTo(zx, zy);
        else ctx.lineTo(zx, zy);
      }
      ctx.stroke();

      // Vibrating red atoms inside resistor (vibration amplitude grows with power P!)
      const vibAmp = 1.0 + heatNorm * 4.2;
      RESISTOR_ATOMS.forEach((atom) => {
        const baseAx = resX + 14 + atom.u * (resW - 28);
        const baseAy = resY + 10 + atom.v * (resH - 20);
        const ax = baseAx + Math.sin(st.atomTime + atom.phase) * vibAmp;
        const ay = baseAy + Math.cos(st.atomTime * 1.15 + atom.phase) * vibAmp * 0.7;

        ctx.fillStyle = `rgb(${Math.round(210 + heatNorm * 45)}, ${Math.round(80 - heatNorm * 45)}, ${Math.round(80 - heatNorm * 45)})`;
        ctx.beginPath();
        ctx.arc(ax, ay, 4 + heatNorm * 1.2, 0, Math.PI * 2);
        ctx.fill();
      });

      // Visible sliding rheostat wiper moving smoothly with R (1Ω -> left, 50Ω -> right)
      const rFrac = (st.resistance - 1) / (50 - 1);
      const wiperX = resX + 14 + rFrac * (resW - 28);
      ctx.fillStyle = st.isDark ? '#38bdf8' : '#0284c7';
      ctx.beginPath();
      ctx.moveTo(wiperX, resY + 2);
      ctx.lineTo(wiperX - 7, resY - 12);
      ctx.lineTo(wiperX + 7, resY - 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(wiperX - 1.5, resY - 19, 3, 8);
      ctx.restore();

      // Label above rheostat
      ctx.fillStyle = st.isDark ? '#e2e8f0' : '#0f172a';
      ctx.font = '700 11px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`পরিবর্তনশীল রোধ (R = ${toBengaliNumber(st.resistance)} Ω)`, midX, resY + resH + 15);

      // ─────────── VOLTMETER (PARALLEL) ───────────
      ctx.save();
      ctx.fillStyle = st.isDark ? '#0f172a' : '#ffffff';
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(midX, voltY, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#2563eb';
      ctx.font = '700 13px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('V', midX, voltY - 4);
      ctx.fillStyle = st.isDark ? '#93c5fd' : '#1d4ed8';
      ctx.font = '600 9px "IBM Plex Mono", monospace';
      ctx.fillText(`${formatNum(st.voltage, 0)}V`, midX, voltY + 9);
      ctx.restore();

      // ─────────── DC BATTERY (LEFT BRANCH) ───────────
      ctx.save();
      ctx.fillStyle = st.isDark ? '#0a1222' : '#eef4fb';
      ctx.fillRect(leftX - 24, midY - 24, 48, 48);

      // Positive long plate (top)
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(leftX - 18, midY - 9);
      ctx.lineTo(leftX + 18, midY - 9);
      ctx.stroke();

      // Negative short thick plate (bottom)
      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(leftX - 10, midY + 9);
      ctx.lineTo(leftX + 10, midY + 9);
      ctx.stroke();

      ctx.font = '700 12px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ef4444';
      ctx.fillText('+', leftX - 24, midY - 6);
      ctx.fillStyle = '#2563eb';
      ctx.fillText('−', leftX - 24, midY + 13);

      ctx.fillStyle = st.isDark ? '#f8fafc' : '#0f172a';
      ctx.font = '700 11px "Hind Siliguri", sans-serif';
      ctx.fillText(`${toBengaliNumber(st.voltage)} V`, leftX + 28, midY + 4);
      ctx.restore();

      // ─────────── AMMETER (SERIES, BOTTOM BRANCH) ───────────
      ctx.save();
      ctx.fillStyle = st.isDark ? '#0f172a' : '#ffffff';
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(midX, botY, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#059669';
      ctx.font = '700 13px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('A', midX, botY - 5);
      ctx.fillStyle = st.isDark ? '#6ee7b7' : '#047857';
      ctx.font = '600 9px "IBM Plex Mono", monospace';
      ctx.fillText(`${formatNum(I, 2)}A`, midX, botY + 9);

      ctx.fillStyle = st.isDark ? '#cbd5e1' : '#334155';
      ctx.font = '600 10px "Hind Siliguri", sans-serif';
      ctx.fillText('অ্যামিটার (শ্রেণিতে)', midX, botY + 34);
      ctx.restore();

      // ─────────── LIGHT BULB (RIGHT BRANCH) ───────────
      ctx.save();
      const bulbR = width < 480 ? 22 : 26;
      const glowRadius = bulbR + 14 + heatNorm * 68;
      if (heatNorm > 0.02) {
        const bulbGlow = ctx.createRadialGradient(rightX, midY, 4, rightX, midY, glowRadius);
        bulbGlow.addColorStop(0, `rgba(254, 240, 138, ${Math.min(0.95, 0.25 + heatNorm * 0.72)})`);
        bulbGlow.addColorStop(0.45, `rgba(250, 204, 21, ${heatNorm * 0.45})`);
        bulbGlow.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = bulbGlow;
        ctx.beginPath();
        ctx.arc(rightX, midY, glowRadius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Glass bulb
      ctx.fillStyle =
        heatNorm > 0.1
          ? `rgba(254, 249, 195, ${0.4 + heatNorm * 0.6})`
          : st.isDark
          ? 'rgba(30, 41, 59, 0.9)'
          : 'rgba(241, 245, 249, 0.95)';
      ctx.strokeStyle = heatNorm > 0.2 ? '#eab308' : st.isDark ? '#94a3b8' : '#475569';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rightX, midY, bulbR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Filament inside bulb
      ctx.strokeStyle = heatNorm > 0.15 ? '#f59e0b' : '#64748b';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(rightX - 10, midY + 12);
      ctx.lineTo(rightX - 6, midY - 6);
      ctx.lineTo(rightX, midY + 2);
      ctx.lineTo(rightX + 6, midY - 6);
      ctx.lineTo(rightX + 10, midY + 12);
      ctx.stroke();

      ctx.fillStyle = st.isDark ? '#e2e8f0' : '#0f172a';
      ctx.font = '600 10px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('বাল্ব', rightX, midY + bulbR + 15);
      ctx.restore();

      // Legend badge bottom-left
      ctx.save();
      ctx.font = '500 10px "Hind Siliguri", sans-serif';
      ctx.fillStyle = st.isDark ? '#94a3b8' : '#475569';
      ctx.textAlign = 'left';
      ctx.fillText('নীল কণা: ইলেকট্রন প্রবাহ (e⁻)   •   লাল কণা: রোধকের কম্পনশীল পরমাণু', 14, height - 10);
      ctx.restore();

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      cancelAnimationFrame(resizeRaf);
      ro.disconnect();
    };
  }, []);

  const thermalState =
    power > 55
      ? { label: 'অত্যধিক উত্তপ্ত', tone: 'text-rose-700 dark:text-rose-400' }
      : power > 20
      ? { label: 'মাঝারি উষ্ণ', tone: 'text-amber-700 dark:text-amber-400' }
      : { label: 'স্বাভাবিক তাপমাত্রা', tone: 'text-emerald-700 dark:text-emerald-400' };

  return (
    <div className="space-y-4">
      <GuidedBanner text="ভোল্টেজ (V) ও রোধ (R) পরিবর্তন করে তড়িৎ প্রবাহ (I), ক্ষমতার ক্ষয় (P) ও ইলেকট্রনের বেগের পরিবর্তন পর্যবেক্ষণ করুন।" />
      {/* Playback Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
          বর্তনী অবস্থা: <span className={`font-bold ${thermalState.tone}`}>{thermalState.label}</span>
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

      {/* Responsive DPR Canvas */}
      <div
        ref={wrapperRef}
        className="w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
      >
        <canvas ref={canvasRef} className="block w-full" aria-label="ওহমের সূত্র ও ডিসি বর্তনী লাইভ সিমুলেশন" />
      </div>

      {/* Live Digital Readouts */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/80">
          <div className="text-xs text-slate-500 dark:text-slate-400">তড়িৎ প্রবাহ (I = V/R)</div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
            {toBengaliNumber(formatNum(current, 2))} <span className="text-xs font-normal">A</span>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/80">
          <div className="text-xs text-slate-500 dark:text-slate-400">ক্ষমতা (P = I²R)</div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-amber-700 dark:text-amber-400">
            {toBengaliNumber(formatNum(power, 2))} <span className="text-xs font-normal">W</span>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/80">
          <div className="text-xs text-slate-500 dark:text-slate-400">বিভব পার্থক্য (V)</div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-blue-700 dark:text-sky-400">
            {toBengaliNumber(formatNum(voltage, 1))} <span className="text-xs font-normal">V</span>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/80">
          <div className="text-xs text-slate-500 dark:text-slate-400">রোধ (R)</div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-rose-700 dark:text-rose-400">
            {toBengaliNumber(resistance)} <span className="text-xs font-normal">Ω</span>
          </div>
        </div>
      </div>

      {/* Interactive Sliders */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800/70">
          <div className="mb-2 flex items-center justify-between">
            <label htmlFor="ohm-v" className="text-sm font-medium text-slate-700 dark:text-slate-200">
              বিভব পার্থক্য (V)
            </label>
            <span className="font-mono text-sm font-bold tabular-nums text-blue-700 dark:text-sky-400">
              {toBengaliNumber(voltage)} V
            </span>
          </div>
          <input
            id="ohm-v"
            type="range"
            min="1"
            max="24"
            step="0.5"
            value={voltage}
            onChange={(e) => setVoltage(Number(e.target.value))}
            className="h-2 w-full cursor-pointer accent-blue-600 dark:accent-sky-400"
          />
          <div className="mt-1 flex justify-between font-mono text-[11px] text-slate-400">
            <span>1 V</span>
            <span>24 V</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800/70">
          <div className="mb-2 flex items-center justify-between">
            <label htmlFor="ohm-r" className="text-sm font-medium text-slate-700 dark:text-slate-200">
              বৈদ্যুতিক রোধ (R)
            </label>
            <span className="font-mono text-sm font-bold tabular-nums text-rose-700 dark:text-rose-400">
              {toBengaliNumber(resistance)} Ω
            </span>
          </div>
          <input
            id="ohm-r"
            type="range"
            min="1"
            max="50"
            step="1"
            value={resistance}
            onChange={(e) => setResistance(Number(e.target.value))}
            className="h-2 w-full cursor-pointer accent-rose-600"
          />
          <div className="mt-1 flex justify-between font-mono text-[11px] text-slate-400">
            <span>1 Ω</span>
            <span>50 Ω</span>
          </div>
        </div>
      </div>
    </div>
  );
}

const OHM_DERIVATION = [
  {
    title: 'ধাপ ১: ওহমের মৌলিক সূত্র',
    formula: 'I ∝ V   ⇒   V = IR   (তাপমাত্রা স্থির থাকলে)',
    explanation:
      'তাপমাত্রা ও অন্যান্য ভৌত অবস্থা অপরিবর্তিত থাকলে কোনো পরিবাহীর মধ্য দিয়ে প্রবাহিত তড়িৎ প্রবাহ (I) এর দুই প্রান্তের বিভব পার্থক্যের (V) সমানুপাতিক। সমানুপাতিক ধ্রুবকই হলো রোধ R।',
  },
  {
    title: 'ধাপ ২: রোধের ওপর দৈর্ঘ্য ও প্রস্থচ্ছেদের প্রভাব',
    formula: 'R = ρ (L / A)',
    explanation:
      'কোনো পরিবাহীর রোধ এর দৈর্ঘ্য L-এর সমানুপাতিক এবং প্রস্থচ্ছেদের ক্ষেত্রফল A-এর ব্যস্তানুপাতিক। এখানে ρ হলো উপাদানের আপেক্ষিক রোধ (Resistivity), যা তাপমাত্রা ও উপাদানের ওপর নির্ভরশীল।',
  },
  {
    title: 'ধাপ ৩: তড়িৎ প্রবাহ ও ইলেকট্রনের তাড়ন বেগ',
    formula: 'I = n A v<sub>d</sub> e',
    explanation:
      'একক আয়তনে মুক্ত ইলেকট্রনের সংখ্যা n, প্রস্থচ্ছেদ A, ইলেকট্রনের চার্জ e এবং গড় তাড়ন বেগ v_d হলে প্রবাহ I = nAv_de। রোধ বাড়লে সংঘর্ষ বেড়ে তাড়ন বেগ কমে যায়।',
  },
  {
    title: 'ধাপ ৪: বৈদ্যুতিক ক্ষমতা (P)',
    formula: 'P = W / t = V I = I<sup>2</sup>R = V<sup>2</sup> / R',
    explanation:
      't সময়ে V বিভব পার্থক্যের মধ্য দিয়ে Q = It চার্জ প্রবাহিত হলে কৃতকাজ W = VQ = VIt। একক সময়ে ব্যয়িত এই শক্তিই ক্ষমতা P = VI = I²R।',
  },
  {
    title: 'ধাপ ৫: জুলের তাপীয় ক্রিয়া সূত্র',
    formula: 'H = I<sup>2</sup> R t',
    explanation:
      'পরিবাহীর ভেতরে মুক্ত ইলেকট্রনগুলো পরমাণুর সাথে বারবার সংঘর্ষ করে গতিশক্তি হারায়, যা তাপশক্তি হিসেবে প্রকাশিত হয়। এই উৎপন্ন তাপ H = I²Rt (জুল এককে)।',
  },
];

function DerivationTab() {
  const [visible, setVisible] = useState(1);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            ওহমের সূত্র, রোধ ও জুলের তাপীয় সূত্র প্রতিপাদন
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            ধাপ {toBengaliNumber(visible)} / {toBengaliNumber(OHM_DERIVATION.length)}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setVisible(OHM_DERIVATION.length)}
            disabled={visible >= OHM_DERIVATION.length}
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
        {OHM_DERIVATION.slice(0, visible).map((step, i) => (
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

      {visible < OHM_DERIVATION.length && (
        <button
          type="button"
          onClick={() => setVisible((s) => Math.min(OHM_DERIVATION.length, s + 1))}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer dark:bg-sky-500 dark:text-slate-950"
        >
          পরবর্তী ধাপ
          <ChevronRight className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

const OHM_WHY = [
  {
    q: 'রোধ বাড়ালে ইলেকট্রনের গতি কমে যায় কেন?',
    a: 'রোধ বেশি মানে পরিবাহীর ভেতর মুক্ত ইলেকট্রনগুলোর চলাচলের পথে স্থির পরমাণু বা আয়নের সাথে সংঘর্ষের হার বেশি। প্রতিটি সংঘর্ষে ইলেকট্রন তার অর্জিত গতিশক্তির অংশ হারিয়ে ফেলে, ফলে গড় তাড়ন বেগ (v_d) ও তড়িৎ প্রবাহ I = V/R উভয়ই হ্রাস পায়।',
    formula: 'v<sub>d</sub> = I / (nAe)   এবং   I = V / R',
  },
  {
    q: 'পরিবাহী তার বা রোধক গরম হয়ে যায় কেন?',
    a: 'তড়িৎ ক্ষেত্রের প্রভাবে ত্বরান্বিত মুক্ত ইলেকট্রনগুলো যখন রোধকের পরমাণুর সাথে ক্রমাগত ধাক্কা খায়, তখন ইলেকট্রনের গতিশক্তি পরমাণুগুলোতে স্থানান্তরিত হয়। ফলে পরমাণুগুলোর কম্পন শক্তি (অর্থাৎ তাপমাত্রা) বেড়ে যায় এবং রোধকটি H = I²Rt হারে উত্তপ্ত হয়।',
    formula: 'H = I<sup>2</sup>Rt   (উচ্চ প্রবাহ → অধিক কম্পন ও তাপ)',
  },
  {
    q: 'বিভব পার্থক্য শূন্য হলে তড়িৎ প্রবাহ বন্ধ হয়ে যায় কেন?',
    a: 'উচ্চতা-পার্থক্য ছাড়া যেমন পানি গড়িয়ে পড়ে না, তেমনি দুই প্রান্তে বিভব পার্থক্য (V = 0) না থাকলে কোনো তড়িৎ ক্ষেত্র (E = V/L = 0) তৈরি হয় না। তখন ইলেকট্রনগুলো কেবল এলোমেলো তাপীয় গতিতে ঘুরতে থাকে, কোনো নির্দিষ্ট দিকে নীট প্রবাহ সৃষ্টি হয় না।',
    formula: 'V = 0  ⇒  E = 0  ⇒  I = 0',
  },
];

function WhyHowTab() {
  const [openIdx, setOpenIdx] = useState(0);

  return (
    <div className="space-y-3">
      {OHM_WHY.map((item, idx) => {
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
  const [targetR, setTargetR] = useState(10);
  const [varV, setVarV] = useState(4);
  const [rows, setRows] = useState([]);

  const liveI = varV / targetR;

  const recordReading = () => {
    // Tiny realistic ammeter tolerance (±0.8%)
    const jitter = 1 + (Math.random() - 0.5) * 0.016;
    const measuredI = liveI * jitter;
    const ratioR = varV / measuredI;
    setRows((prev) =>
      [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          V: varV,
          I: measuredI,
          R: ratioR,
        },
      ].sort((a, b) => a.V - b.V)
    );
  };

  // Calculated slope R = ΔV / ΔI (linear regression through origin or endpoint delta)
  const calcSlope = (() => {
    if (rows.length === 0) return null;
    if (rows.length === 1) return rows[0].V / rows[0].I;
    const first = rows[0];
    const last = rows[rows.length - 1];
    const dI = last.I - first.I;
    if (Math.abs(dI) < 1e-6) return first.R;
    return (last.V - first.V) / dI;
  })();

  // SVG graph: x = I (A), y = V (V) -> slope = R
  const svgW = 390;
  const svgH = 240;
  const padL = 48;
  const padR = 20;
  const padT = 18;
  const padB = 42;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const maxV = 25;
  const maxI = Math.max(25 / targetR, ...rows.map((r) => r.I * 1.15), 0.5);

  const mapX = (iVal) => padL + (iVal / maxI) * plotW;
  const mapY = (vVal) => padT + plotH - (vVal / maxV) * plotH;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <PracticalStepHeader
          step={1}
          title="পরীক্ষার মান ঠিক করুন"
          hint="রোধ (R) স্থির রেখে বিভব পার্থক্য (V) পরিবর্তন করুন।"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            ভার্চুয়াল ব্যবহারিক: ওহমের সূত্র যাচাই ও ঢাল (R = ΔV / ΔI)
          </h3>
          {calcSlope !== null && (
            <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400">
              লেখের ঢাল R ≈ {toBengaliNumber(formatNum(calcSlope, 2))} Ω
            </span>
          )}
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <div className="mb-1 flex justify-between text-xs">
              <label htmlFor="prac-ohm-r" className="text-slate-600 dark:text-slate-300">
                স্থির পরীক্ষামূলক রোধ (R)
              </label>
              <span className="font-mono font-bold text-rose-600">{toBengaliNumber(targetR)} Ω</span>
            </div>
            <input
              id="prac-ohm-r"
              type="range"
              min="4"
              max="25"
              step="1"
              value={targetR}
              onChange={(e) => {
                setTargetR(Number(e.target.value));
                setRows([]);
              }}
              className="h-2 w-full accent-rose-600 cursor-pointer"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs">
              <label htmlFor="prac-ohm-v" className="text-slate-600 dark:text-slate-300">
                বিভব পার্থক্য (V) পরিবর্তন করুন
              </label>
              <span className="font-mono font-bold text-blue-600">{toBengaliNumber(varV)} V</span>
            </div>
            <input
              id="prac-ohm-v"
              type="range"
              min="2"
              max="24"
              step="2"
              value={varV}
              onChange={(e) => setVarV(Number(e.target.value))}
              className="h-2 w-full accent-blue-600 cursor-pointer"
            />
          </div>
        </div>

        <div className="mt-4 border-t border-slate-200/80 pt-3.5 dark:border-slate-700">
          <PracticalStepHeader
            step={2}
            title="রিডিং সংগ্রহ করুন"
            hint="প্রতিটি ভোল্টেজের জন্য অ্যামিটার পাঠ (I) সারণিতে যোগ করুন।"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-900/60">
            <div className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
              V = {formatNum(varV, 1)} V • অ্যামিটার পাঠ I ≈ {formatNum(liveI, 3)} A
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
          hint="V বনাম I সরলরেখার ঢাল থেকে রোধ (R) যাচাই করুন।"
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
            ভিন্ন ভিন্ন ভোল্টেজ (যেমন 4, 8, 12, 16, 20, 24 V) নির্বাচন করে <strong>“রিডিং নিন”</strong> ক্লিক করুন।
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[400px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  <th className="py-2 pr-2 font-semibold">ক্রম</th>
                  <th className="py-2 px-2 font-semibold">ভোল্টেজ V (V)</th>
                  <th className="py-2 px-2 font-semibold">প্রবাহ I (A)</th>
                  <th className="py-2 px-2 font-semibold">V / I (Ω)</th>
                  <th className="py-2 pl-2 text-right font-semibold">মুছুন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums dark:divide-slate-700/60">
                {rows.map((r, i) => (
                  <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                    <td className="py-2 pr-2">{toBengaliNumber(i + 1)}</td>
                    <td className="py-2 px-2 font-semibold text-blue-700 dark:text-sky-400">
                      {formatNum(r.V, 1)}
                    </td>
                    <td className="py-2 px-2">{formatNum(r.I, 3)}</td>
                    <td className="py-2 px-2 font-bold text-emerald-700 dark:text-emerald-400">
                      {formatNum(r.R, 2)}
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

      {/* Live V vs I Straight-Line Graph */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <h4 className="mb-2 text-sm font-bold text-slate-900 dark:text-white">
          V বনাম I লেখচিত্র (ঢাল = R = ΔV / ΔI)
        </h4>
        <div className="overflow-x-auto">
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="mx-auto block w-full min-w-[320px] max-w-[480px]">
          {[0.25, 0.5, 0.75, 1].map((f) => {
            const gx = padL + f * plotW;
            const gy = padT + (1 - f) * plotH;
            return (
              <g key={f}>
                <line
                  x1={gx}
                  y1={padT}
                  x2={gx}
                  y2={padT + plotH}
                  stroke={isDark ? '#334155' : '#e2e8f0'}
                />
                <line
                  x1={padL}
                  y1={gy}
                  x2={padL + plotW}
                  y2={gy}
                  stroke={isDark ? '#334155' : '#e2e8f0'}
                />
                <text
                  x={gx}
                  y={padT + plotH + 15}
                  textAnchor="middle"
                  fontSize="9"
                  fill={isDark ? '#94a3b8' : '#64748b'}
                >
                  {formatNum(f * maxI, 2)}
                </text>
                <text
                  x={padL - 7}
                  y={gy + 3}
                  textAnchor="end"
                  fontSize="9"
                  fill={isDark ? '#94a3b8' : '#64748b'}
                >
                  {formatNum(f * maxV, 0)}
                </text>
              </g>
            );
          })}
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
          {/* Ideal theoretical line */}
          <line
            x1={mapX(0)}
            y1={mapY(0)}
            x2={mapX(24 / targetR)}
            y2={mapY(24)}
            stroke="#f59e0b"
            strokeWidth="2"
            strokeDasharray="5 4"
          />
          {rows.length >= 2 && (
            <polyline
              fill="none"
              stroke={isDark ? '#38bdf8' : '#2563eb'}
              strokeWidth="2"
              points={rows.map((r) => `${mapX(r.I)},${mapY(r.V)}`).join(' ')}
            />
          )}
          {rows.map((r) => (
            <circle
              key={r.id}
              cx={mapX(r.I)}
              cy={mapY(r.V)}
              r="4.5"
              fill={isDark ? '#38bdf8' : '#2563eb'}
              stroke={isDark ? '#0f172a' : '#fff'}
              strokeWidth="1.5"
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
            তড়িৎ প্রবাহ I (A)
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
            বিভব পার্থক্য V (V)
          </text>
        </svg>
        </div>
      </div>
    </div>
  );
}

function FanRegulatorCanvas({ rpm }) {
  const isDark = useIsDarkMode();
  const canvasRef = useRef(null);
  const rotRef = useRef({ angle: 0, rpm });
  rotRef.current.rpm = rpm;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 190;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;

    let rafId = 0;
    let lastTs = performance.now();

    const draw = (ts) => {
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;
      const st = rotRef.current;

      // Visual angular speed proportional to RPM (scaled so 320 RPM looks smooth and fast)
      const radPerSec = (st.rpm / 320) * 14.5;
      st.angle = (st.angle + dt * radPerSec) % (Math.PI * 2);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      const cx = size / 2;
      const cy = size / 2;

      // Outer airflow ring hints
      if (st.rpm > 0) {
        const airAlpha = 0.12 + (st.rpm / 320) * 0.25;
        ctx.strokeStyle = isDark ? `rgba(56, 189, 248, ${airAlpha})` : `rgba(2, 132, 199, ${airAlpha})`;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([12, 14]);
        ctx.beginPath();
        ctx.arc(cx, cy, 82, st.angle, st.angle + Math.PI * 1.6);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Rotating 3 blades
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(st.angle);
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI * 2) / 3);
        ctx.fillStyle = isDark ? '#e2e8f0' : '#f8fafc';
        ctx.strokeStyle = isDark ? '#64748b' : '#475569';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(-10, -76, 20, 62, 8);
        ctx.fill();
        ctx.stroke();

        // Decorative blade stripe
        ctx.fillStyle = '#0284c7';
        ctx.fillRect(-5, -62, 10, 4);
        ctx.restore();
      }
      ctx.restore();

      // Center motor hub
      ctx.fillStyle = isDark ? '#334155' : '#1e293b';
      ctx.beginPath();
      ctx.arc(cx, cy, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${Math.round(st.rpm)}`, cx, cy - 3);
      ctx.font = '600 7px "IBM Plex Mono", monospace';
      ctx.fillText('RPM', cx, cy + 7);

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [isDark]);

  return <canvas ref={canvasRef} className="mx-auto block max-w-full" aria-label="সিলিং ফ্যানের ঘূর্ণন সিমুলেটর" />;
}

function ApplicationTab() {
  const [fanStepIdx, setFanStepIdx] = useState(3);
  const fanInfo = FAN_STEPS[fanStepIdx];

  return (
    <div className="space-y-4">
      {/* Interactive Ceiling Fan Regulator Mini-Simulator */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100 text-blue-700 dark:bg-sky-900/40 dark:text-sky-300">
              <Fan className="h-5 w-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                সিলিং ফ্যানের রেগুলেটর (মিনি-সিমুলেটর)
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                শ্রেণি সংযোগের রোধ কমিয়ে-বাড়িয়ে ফ্যানের গতি নিয়ন্ত্রণ
              </p>
            </div>
          </div>
          <span className="font-mono text-sm font-bold text-blue-700 dark:text-sky-400">
            ধাপ: {fanInfo.label}
          </span>
        </div>

        <div className="grid items-center gap-4 md:grid-cols-[210px_1fr]">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900/70">
            <FanRegulatorCanvas rpm={fanInfo.rpm} />
          </div>

          <div className="space-y-3">
            {/* Step buttons 0-5 */}
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {FAN_STEPS.map((st) => {
                const active = st.step === fanStepIdx;
                return (
                  <button
                    key={st.step}
                    type="button"
                    onClick={() => setFanStepIdx(st.step)}
                    className={`min-h-[42px] rounded-lg border text-sm font-bold transition-colors cursor-pointer ${
                      active
                        ? 'border-blue-600 bg-blue-600 text-white dark:border-sky-500 dark:bg-sky-500 dark:text-slate-950'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200'
                    }`}
                  >
                    {toBengaliNumber(st.step)}
                  </button>
                );
              })}
            </div>

            <input
              type="range"
              min="0"
              max="5"
              step="1"
              value={fanStepIdx}
              onChange={(e) => setFanStepIdx(Number(e.target.value))}
              aria-label="রেগুলেটর ধাপ ০ থেকে ৫"
              className="h-2 w-full cursor-pointer accent-blue-600 dark:accent-sky-400"
            />

            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-slate-900/60">
                <div className="text-slate-500 dark:text-slate-400">রেগুলেটর রোধ</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-rose-700 dark:text-rose-400">
                  {fanInfo.regOhm === null ? '∞ Ω (খোলা)' : `${toBengaliNumber(fanInfo.regOhm)} Ω`}
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-slate-900/60">
                <div className="text-slate-500 dark:text-slate-400">ঘূর্ণন গতি</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-blue-700 dark:text-sky-400">
                  {toBengaliNumber(fanInfo.rpm)} RPM
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-slate-900/60">
                <div className="text-slate-500 dark:text-slate-400">তড়িৎ প্রবাহ</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-emerald-700 dark:text-emerald-400">
                  {toBengaliNumber(formatNum(fanInfo.currentA, 2))} A
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Supporting Real-World Cards */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
          <div className="mb-2.5 flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
              <Flame className="h-5 w-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">বৈদ্যুতিক হিটার ও ইস্ত্রি</h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">জুলের তাপীয় ক্রিয়া (H = I²Rt)</p>
            </div>
          </div>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            নাইক্রোম (নিকেল-ক্রোমিয়াম সংকর) তারের আপেক্ষিক রোধ ও গলনাঙ্ক অনেক বেশি। এর ভেতর দিয়ে তড়িৎ প্রবাহ চালনা করলে এটি গলে না গিয়ে প্রচুর তাপশক্তি উৎপন্ন করে।
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
          <div className="mb-2.5 flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">সেফটি ফিউজ (Safety Fuse)</h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">অতিরিক্ত প্রবাহ সুরক্ষা</p>
            </div>
          </div>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            ফিউজ তার টিন ও সিসার তৈরি কম গলনাঙ্কের সংকর ধাতু। শর্ট-সার্কিট হলে অতিরিক্ত প্রবাহে H = I²Rt বেড়ে তারটি গলে যায় এবং বর্তনী বিচ্ছিন্ন করে বাড়ির যন্ত্রপাতি রক্ষা করে।
          </p>
          <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-md bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:bg-slate-900/60 dark:text-slate-300">
            <Zap className="h-3 w-3 text-amber-500" />
            মূল লাইনের সাথে শ্রেণিতে যুক্ত থাকে
          </div>
        </div>
      </div>
    </div>
  );
}

export function OhmsCircuitLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
