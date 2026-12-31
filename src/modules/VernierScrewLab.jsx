import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleDot,
  Cog,
  Gauge,
  Microscope,
  Plus,
  RefreshCw,
  Ruler,
  Trash2,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { toBengaliNumber } from '../data/subjects';

const VERNIER_VC_CM = 0.01; // 1 mm / 10 divisions = 0.01 cm
const SCREW_PITCH_MM = 1.0; // 1.0 mm per rotation
const SCREW_DIVS = 100; // 100 circular scale divisions
const SCREW_LC_MM = SCREW_PITCH_MM / SCREW_DIVS; // 0.01 mm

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

function computeVernier(trueCm, zeroErrorCm = 0) {
  const observedCm = Math.max(0, trueCm + zeroErrorCm);
  const obsCents = Math.round(observedCm * 100);
  const mainMm = Math.floor(obsCents / 10);
  const mainCm = mainMm / 10;
  const vernierV = obsCents % 10;
  const correctedCm = obsCents / 100 - zeroErrorCm;
  return {
    trueCm,
    observedCm: obsCents / 100,
    mainMm,
    mainCm,
    vernierV,
    correctedCm,
    coincideMm: mainMm + vernierV,
  };
}

function computeScrew(trueMm, zeroErrorMm = 0) {
  const observedMm = Math.max(0, trueMm + zeroErrorMm);
  const obsCents = Math.round(observedMm * 100);
  const linearMm = Math.floor(obsCents / 100);
  const circularC = obsCents % 100;
  const correctedMm = obsCents / 100 - zeroErrorMm;
  return {
    trueMm,
    observedMm: obsCents / 100,
    linearMm,
    circularC,
    correctedMm,
  };
}

const VERNIER_PRESETS = [
  { label: 'পেন্সিল', value: 0.72 },
  { label: 'কয়েন', value: 2.35 },
  { label: 'সিলিন্ডার', value: 3.46 },
  { label: 'পাইপ', value: 5.18 },
];

const SCREW_PRESETS = [
  { label: 'ব্লেড', value: 0.14 },
  { label: 'তামার তার', value: 1.26 },
  { label: 'কাচের স্লাইড', value: 2.48 },
  { label: 'লোহার পাত', value: 5.73 },
];

function VernierCanvas({ diameterCm, zeroErrorCm, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const stateRef = useRef({
    targetCm: diameterCm,
    animCm: diameterCm,
    zeroErrorCm,
    isDark,
  });

  stateRef.current.targetCm = diameterCm;
  stateRef.current.zeroErrorCm = zeroErrorCm;
  stateRef.current.isDark = isDark;

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 640;
    let height = 270;
    let rafId = 0;

    const resize = () => {
      const rect = wrapper.getBoundingClientRect();
      width = Math.max(300, Math.floor(rect.width));
      height = width < 480 ? 255 : 290;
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

    const draw = () => {
      const st = stateRef.current;
      st.animCm += (st.targetCm - st.animCm) * 0.2;
      if (Math.abs(st.targetCm - st.animCm) < 0.0005) {
        st.animCm = st.targetCm;
      }

      const reading = computeVernier(st.animCm, st.zeroErrorCm);
      const dark = st.isDark;

      // Background
      const bg = ctx.createLinearGradient(0, 0, 0, height);
      bg.addColorStop(0, dark ? '#0f172a' : '#f8fafc');
      bg.addColorStop(1, dark ? '#020617' : '#e2e8f0');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Subtle grid lines
      ctx.strokeStyle = dark ? 'rgba(148,163,184,0.06)' : 'rgba(15,23,42,0.04)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < width; gx += 24) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
        ctx.stroke();
      }
      for (let gy = 0; gy < height; gy += 24) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
        ctx.stroke();
      }

      // Main caliper coordinate system
      const isCompact = width < 480;
      const lensR = isCompact ? 50 : 62;
      const lensCx = width - lensR - (isCompact ? 14 : 22);
      const lensCy = isCompact ? 62 : 76;

      const beamLeft = isCompact ? 26 : 36;
      const beamRight = isCompact ? width - 20 : width - 30;
      const beamTop = isCompact ? 132 : 150;
      const beamH = isCompact ? 34 : 40;
      const jawZeroX = beamLeft + (isCompact ? 20 : 28);
      const usableMmW = Math.max(150, beamRight - jawZeroX - (isCompact ? 46 : 64));
      const maxScaleMm = 70; // 7 cm beam shown cleanly
      const pxPerMm = usableMmW / maxScaleMm;
      const slideX = jawZeroX + reading.observedCm * 10 * pxPerMm;
      const objRightX = jawZeroX + st.animCm * 10 * pxPerMm;

      // Steel beam gradient
      const steel = ctx.createLinearGradient(0, beamTop, 0, beamTop + beamH);
      if (dark) {
        steel.addColorStop(0, '#475569');
        steel.addColorStop(0.5, '#334155');
        steel.addColorStop(1, '#1e293b');
      } else {
        steel.addColorStop(0, '#f1f5f9');
        steel.addColorStop(0.45, '#e2e8f0');
        steel.addColorStop(1, '#cbd5e1');
      }

      // Fixed jaw (lower & upper)
      ctx.save();
      ctx.fillStyle = steel;
      ctx.strokeStyle = dark ? '#64748b' : '#475569';
      ctx.lineWidth = 1.4;

      // Lower fixed jaw
      ctx.beginPath();
      ctx.moveTo(beamLeft - 10, beamTop + beamH);
      ctx.lineTo(jawZeroX, beamTop + beamH);
      ctx.lineTo(jawZeroX, beamTop + beamH + (isCompact ? 68 : 78));
      ctx.lineTo(jawZeroX - 6, beamTop + beamH + (isCompact ? 68 : 78));
      ctx.lineTo(beamLeft - 10, beamTop + beamH + 22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Upper fixed nib
      ctx.beginPath();
      ctx.moveTo(jawZeroX - 16, beamTop);
      ctx.lineTo(jawZeroX, beamTop);
      ctx.lineTo(jawZeroX, beamTop - 28);
      ctx.lineTo(jawZeroX - 6, beamTop - 28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Main horizontal beam
      ctx.beginPath();
      ctx.roundRect(beamLeft - 10, beamTop, beamRight - beamLeft + 10, beamH, 3);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Main scale markings (mm & cm)
      ctx.strokeStyle = dark ? '#e2e8f0' : '#0f172a';
      ctx.fillStyle = dark ? '#cbd5e1' : '#1e293b';
      ctx.textAlign = 'center';
      ctx.font = `700 ${isCompact ? 9 : 10}px "IBM Plex Mono", monospace`;
      for (let mm = 0; mm <= maxScaleMm; mm++) {
        const x = jawZeroX + mm * pxPerMm;
        const isCm = mm % 10 === 0;
        const isHalf = mm % 5 === 0 && !isCm;
        const tickLen = isCm ? 13 : isHalf ? 9 : 5.5;
        ctx.lineWidth = isCm ? 1.5 : 0.9;
        ctx.beginPath();
        ctx.moveTo(x, beamTop + beamH);
        ctx.lineTo(x, beamTop + beamH - tickLen);
        ctx.stroke();
        if (isCm) {
          ctx.fillText(String(mm / 10), x, beamTop + beamH - 17);
        }
      }

      // Clamped cylindrical object between lower jaws
      const objTop = beamTop + beamH + 10;
      const objH = isCompact ? 42 : 48;
      const objW = Math.max(4, objRightX - jawZeroX);
      const objGrad = ctx.createLinearGradient(jawZeroX, 0, jawZeroX + objW, 0);
      objGrad.addColorStop(0, '#c2410c');
      objGrad.addColorStop(0.32, '#fb923c');
      objGrad.addColorStop(0.68, '#ea580c');
      objGrad.addColorStop(1, '#9a3412');
      ctx.fillStyle = objGrad;
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(jawZeroX, objTop, objW, objH, 4);
      ctx.fill();
      ctx.stroke();

      // Diameter double-arrow label below object
      const arrowY = objTop + objH + 14;
      if (objW > 20) {
        ctx.strokeStyle = dark ? '#fb923c' : '#c2410c';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(jawZeroX + 2, arrowY);
        ctx.lineTo(jawZeroX + objW - 2, arrowY);
        ctx.stroke();
        ctx.fillStyle = dark ? '#fdba74' : '#9a3412';
        ctx.font = '700 10px "IBM Plex Mono", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`d = ${formatNum(st.animCm, 2)} cm`, jawZeroX + objW * 0.5, arrowY + 12);
      }

      // Sliding Vernier jaw carriage
      const vScaleW = 9 * pxPerMm;
      const vPlateW = Math.max(vScaleW + 18, isCompact ? 42 : 52);
      const vPlateGrad = ctx.createLinearGradient(0, beamTop - 8, 0, beamTop + beamH + 22);
      if (dark) {
        vPlateGrad.addColorStop(0, '#64748b');
        vPlateGrad.addColorStop(0.5, '#475569');
        vPlateGrad.addColorStop(1, '#334155');
      } else {
        vPlateGrad.addColorStop(0, '#e0f2fe');
        vPlateGrad.addColorStop(0.4, '#cbd5e1');
        vPlateGrad.addColorStop(1, '#94a3b8');
      }

      // Lower sliding jaw
      ctx.fillStyle = vPlateGrad;
      ctx.strokeStyle = dark ? '#94a3b8' : '#334155';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(slideX, beamTop + beamH);
      ctx.lineTo(slideX + vPlateW, beamTop + beamH);
      ctx.lineTo(slideX + vPlateW, beamTop + beamH + 22);
      ctx.lineTo(slideX + 6, beamTop + beamH + (isCompact ? 68 : 78));
      ctx.lineTo(slideX, beamTop + beamH + (isCompact ? 68 : 78));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Upper sliding nib
      ctx.beginPath();
      ctx.moveTo(slideX, beamTop);
      ctx.lineTo(slideX + 16, beamTop);
      ctx.lineTo(slideX + 6, beamTop - 28);
      ctx.lineTo(slideX, beamTop - 28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Vernier sliding window strip
      const vStripTop = beamTop + beamH - 1;
      const vStripH = 18;
      ctx.fillStyle = dark ? '#1e293b' : '#f8fafc';
      ctx.strokeStyle = dark ? '#38bdf8' : '#0284c7';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(slideX - 2, vStripTop, vPlateW + 4, vStripH, 2);
      ctx.fill();
      ctx.stroke();

      // Vernier ticks (10 divisions = 9 mm)
      for (let i = 0; i <= 10; i++) {
        const vx = slideX + i * 0.9 * pxPerMm;
        const isCoinciding = i === reading.vernierV;
        ctx.strokeStyle = isCoinciding
          ? '#10b981'
          : dark
            ? '#cbd5e1'
            : '#0f172a';
        ctx.lineWidth = isCoinciding ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(vx, vStripTop);
        ctx.lineTo(vx, vStripTop + (i % 5 === 0 ? 11 : 8));
        ctx.stroke();
      }

      // Connector line to Magnifier Zoom Lens
      const focusX = slideX + Math.min(4.5 * pxPerMm, reading.vernierV * 0.9 * pxPerMm * 0.55);
      const focusY = beamTop + beamH;
      ctx.save();
      ctx.strokeStyle = dark ? 'rgba(56,189,248,0.55)' : 'rgba(2,132,199,0.5)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(focusX, focusY - 4);
      ctx.lineTo(lensCx - lensR * 0.5, lensCy + lensR * 0.8);
      ctx.stroke();
      ctx.restore();

      // Circular label on left of top area
      ctx.fillStyle = dark ? '#e2e8f0' : '#0f172a';
      ctx.font = `700 ${isCompact ? 11 : 12.5}px "Hind Siliguri", sans-serif`;
      ctx.textAlign = 'left';
      ctx.fillText('ভার্নিয়ার ক্যালিপার্স (VC = 0.01 cm)', 14, 24);

      ctx.fillStyle = dark ? '#94a3b8' : '#475569';
      ctx.font = `500 ${isCompact ? 10 : 11}px "Hind Siliguri", sans-serif`;
      ctx.fillText(
        `প্রধান স্কেল M = ${formatNum(reading.mainCm, 1)} cm  •  সমপাতন V = ${toBengaliNumber(reading.vernierV)}`,
        14,
        42
      );

      // Legend chips in top-left
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(14, 54, 10, 4);
      ctx.fillStyle = dark ? '#bae6fd' : '#0369a1';
      ctx.font = '600 9.5px "Hind Siliguri", sans-serif';
      ctx.fillText('ভার্নিয়ার ০ দাগ (M)', 28, 60);

      ctx.fillStyle = '#10b981';
      ctx.fillRect(14, 69, 10, 4);
      ctx.fillStyle = dark ? '#6ee7b7' : '#047857';
      ctx.fillText(`মিলে যাওয়া দাগ (V = ${reading.vernierV})`, 28, 75);

      // Magnifier Zoom Lens
      const zoomScale = isCompact ? 7.4 : 9.2; // px per mm inside lens
      const centerMm = reading.observedCm * 10 + 4.4; // keep Vernier 0..9 centered cleanly
      const lensMidY = lensCy + 2;

      ctx.save();
      ctx.beginPath();
      ctx.arc(lensCx, lensCy, lensR, 0, Math.PI * 2);
      ctx.fillStyle = dark ? '#0f172a' : '#ffffff';
      ctx.fill();
      ctx.clip();

      // Main scale background strip inside lens
      ctx.fillStyle = dark ? '#1e293b' : '#f1f5f9';
      ctx.fillRect(lensCx - lensR, lensCy - lensR, lensR * 2, lensMidY - (lensCy - lensR));

      // Main scale ticks inside lens
      const minMmVis = Math.floor(centerMm - lensR / zoomScale) - 1;
      const maxMmVis = Math.ceil(centerMm + lensR / zoomScale) + 1;
      ctx.textAlign = 'center';
      for (let mm = minMmVis; mm <= maxMmVis; mm++) {
        if (mm < 0) continue;
        const x = lensCx + (mm - centerMm) * zoomScale;
        const isCm = mm % 10 === 0;
        const isHalf = mm % 5 === 0 && !isCm;
        const isCoincideMain = mm === reading.coincideMm;
        const isMainRef = mm === reading.mainMm;

        ctx.strokeStyle = isCoincideMain
          ? '#10b981'
          : isMainRef
            ? '#0284c7'
            : dark
              ? '#e2e8f0'
              : '#0f172a';
        ctx.lineWidth = isCoincideMain ? 2.4 : isCm ? 1.8 : 1.1;
        ctx.beginPath();
        ctx.moveTo(x, lensMidY);
        ctx.lineTo(x, lensMidY - (isCm ? 18 : isHalf ? 13 : 9));
        ctx.stroke();

        if (isCm || isMainRef || isCoincideMain) {
          ctx.fillStyle = isCoincideMain
            ? '#10b981'
            : isMainRef
              ? '#0284c7'
              : dark
                ? '#cbd5e1'
                : '#334155';
          ctx.font = '700 8.5px "IBM Plex Mono", monospace';
          ctx.fillText(isCm ? `${mm / 10}cm` : String(mm), x, lensMidY - 22);
        }
      }

      // Vernier scale background inside lens
      ctx.fillStyle = dark ? '#0b1220' : '#eff6ff';
      ctx.fillRect(lensCx - lensR, lensMidY, lensR * 2, lensR);

      // Coincidence vertical glow band
      const coinX = lensCx + (reading.coincideMm - centerMm) * zoomScale;
      ctx.fillStyle = 'rgba(16,185,129,0.16)';
      ctx.fillRect(coinX - 5, lensCy - lensR, 10, lensR * 2);

      // Vernier ticks inside lens
      for (let i = 0; i <= 10; i++) {
        const vMmPos = reading.observedCm * 10 + i * 0.9;
        const vx = lensCx + (vMmPos - centerMm) * zoomScale;
        const isCoin = i === reading.vernierV;
        const isZero = i === 0;
        ctx.strokeStyle = isCoin
          ? '#10b981'
          : isZero
            ? '#0284c7'
            : dark
              ? '#e2e8f0'
              : '#1e293b';
        ctx.lineWidth = isCoin || isZero ? 2.4 : 1.1;
        ctx.beginPath();
        ctx.moveTo(vx, lensMidY);
        ctx.lineTo(vx, lensMidY + (isCoin || isZero ? 20 : i === 5 ? 15 : 10));
        ctx.stroke();

        if (isZero || isCoin || i === 5 || i === 10) {
          ctx.fillStyle = isCoin
            ? '#10b981'
            : isZero
              ? '#0284c7'
              : dark
                ? '#94a3b8'
                : '#475569';
          ctx.font = '700 8.5px "IBM Plex Mono", monospace';
          ctx.fillText(String(i), vx, lensMidY + (isCoin || isZero ? 30 : 24));
        }
      }

      // Dividing horizontal seam
      ctx.strokeStyle = dark ? '#475569' : '#64748b';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(lensCx - lensR, lensMidY);
      ctx.lineTo(lensCx + lensR, lensMidY);
      ctx.stroke();

      ctx.restore();

      // Magnifier rim
      ctx.strokeStyle = dark ? '#38bdf8' : '#0284c7';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(lensCx, lensCy, lensR, 0, Math.PI * 2);
      ctx.stroke();

      // Lens tag
      ctx.fillStyle = dark ? '#38bdf8' : '#0369a1';
      ctx.font = '700 9px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('জুম লেন্স (৩.২×)', lensCx, lensCy + lensR + 12);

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
      <canvas ref={canvasRef} className="block w-full" aria-label="ভার্নিয়ার ক্যালিপার্স সিমুলেশন" />
    </div>
  );
}

function ScrewGaugeCanvas({ thicknessMm, zeroErrorMm, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const stateRef = useRef({
    targetMm: thicknessMm,
    animMm: thicknessMm,
    zeroErrorMm,
    isDark,
  });

  stateRef.current.targetMm = thicknessMm;
  stateRef.current.zeroErrorMm = zeroErrorMm;
  stateRef.current.isDark = isDark;

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 640;
    let height = 260;
    let rafId = 0;

    const resize = () => {
      const rect = wrapper.getBoundingClientRect();
      width = Math.max(300, Math.floor(rect.width));
      height = width < 480 ? 250 : 285;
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

    const draw = () => {
      const st = stateRef.current;
      st.animMm += (st.targetMm - st.animMm) * 0.2;
      if (Math.abs(st.targetMm - st.animMm) < 0.0005) st.animMm = st.targetMm;

      const reading = computeScrew(st.animMm, st.zeroErrorMm);
      const dark = st.isDark;

      const bg = ctx.createLinearGradient(0, 0, 0, height);
      bg.addColorStop(0, dark ? '#0f172a' : '#f8fafc');
      bg.addColorStop(1, dark ? '#020617' : '#e2e8f0');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      const isCompact = width < 480;
      const cy = height * 0.48;
      const anvilRightX = isCompact ? 56 : 92;
      const pxPerMm = isCompact ? 5.2 : 8.0;
      const wirePx = Math.max(3, st.animMm * pxPerMm);
      const spindleLeftX = anvilRightX + wirePx;

      // Sleeve geometry
      const sleeveStartX = isCompact ? 132 : 206;
      const sleeveMmPx = isCompact ? 9.5 : 13;
      const sleeveH = isCompact ? 48 : 56;
      const thimbleLeftX = sleeveStartX + reading.observedMm * sleeveMmPx * 0.72 + 16;
      const thimbleW = Math.min(isCompact ? 62 : 76, width - thimbleLeftX - (isCompact ? 34 : 46));
      const thimbleH = isCompact ? 76 : 90;

      // U-frame body
      ctx.save();
      ctx.strokeStyle = dark ? '#38bdf8' : '#0369a1';
      ctx.fillStyle = dark ? '#1e293b' : '#0c4a6e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const frameLeft = anvilRightX - (isCompact ? 30 : 38);
      ctx.moveTo(frameLeft, cy - 10);
      ctx.bezierCurveTo(
        frameLeft - 14,
        cy + 108,
        sleeveStartX - 10,
        cy + 114,
        sleeveStartX + 18,
        cy + 18
      );
      ctx.lineTo(sleeveStartX + 2, cy + 12);
      ctx.bezierCurveTo(
        sleeveStartX - 24,
        cy + 88,
        frameLeft + 14,
        cy + 84,
        anvilRightX - 10,
        cy + 10
      );
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Anvil (fixed stud)
      ctx.fillStyle = dark ? '#94a3b8' : '#64748b';
      ctx.fillRect(anvilRightX - 16, cy - 10, 16, 20);
      ctx.strokeStyle = dark ? '#cbd5e1' : '#334155';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(anvilRightX - 16, cy - 10, 16, 20);

      // Clamped wire / sheet
      const wGrad = ctx.createLinearGradient(anvilRightX, 0, spindleLeftX, 0);
      wGrad.addColorStop(0, '#b45309');
      wGrad.addColorStop(0.5, '#f59e0b');
      wGrad.addColorStop(1, '#92400e');
      ctx.fillStyle = wGrad;
      ctx.fillRect(anvilRightX, cy - 20, wirePx, 40);
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1;
      ctx.strokeRect(anvilRightX, cy - 20, wirePx, 40);

      // Spindle moving rod
      const spGrad = ctx.createLinearGradient(0, cy - 9, 0, cy + 9);
      spGrad.addColorStop(0, dark ? '#cbd5e1' : '#94a3b8');
      spGrad.addColorStop(0.45, dark ? '#f8fafc' : '#e2e8f0');
      spGrad.addColorStop(1, dark ? '#475569' : '#64748b');
      ctx.fillStyle = spGrad;
      ctx.fillRect(spindleLeftX, cy - 9, Math.max(8, sleeveStartX - spindleLeftX + 10), 18);

      // Sleeve (Main linear scale barrel)
      const slGrad = ctx.createLinearGradient(0, cy - sleeveH / 2, 0, cy + sleeveH / 2);
      if (dark) {
        slGrad.addColorStop(0, '#475569');
        slGrad.addColorStop(0.45, '#334155');
        slGrad.addColorStop(1, '#1e293b');
      } else {
        slGrad.addColorStop(0, '#e2e8f0');
        slGrad.addColorStop(0.45, '#ffffff');
        slGrad.addColorStop(1, '#cbd5e1');
      }
      ctx.fillStyle = slGrad;
      ctx.strokeStyle = dark ? '#64748b' : '#475569';
      ctx.lineWidth = 1.4;
      ctx.fillRect(sleeveStartX, cy - sleeveH / 2, Math.max(40, thimbleLeftX - sleeveStartX + 4), sleeveH);
      ctx.strokeRect(sleeveStartX, cy - sleeveH / 2, Math.max(40, thimbleLeftX - sleeveStartX + 4), sleeveH);

      // Datum line on sleeve
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sleeveStartX + 6, cy);
      ctx.lineTo(thimbleLeftX, cy);
      ctx.stroke();

      // Linear scale ticks (0..10 mm visible up to thimble edge)
      ctx.textAlign = 'center';
      ctx.font = '700 8.5px "IBM Plex Mono", monospace';
      for (let mm = 0; mm <= 10; mm++) {
        const tx = sleeveStartX + 16 + mm * sleeveMmPx * 0.72;
        if (tx > thimbleLeftX - 1) break;
        const isMajor = mm % 5 === 0;
        ctx.strokeStyle = mm === reading.linearMm ? '#10b981' : dark ? '#e2e8f0' : '#0f172a';
        ctx.lineWidth = mm === reading.linearMm ? 2 : 1.1;
        ctx.beginPath();
        ctx.moveTo(tx, cy);
        ctx.lineTo(tx, cy - (isMajor ? 14 : 9));
        ctx.stroke();
        if (isMajor || mm === reading.linearMm) {
          ctx.fillStyle = mm === reading.linearMm ? '#10b981' : dark ? '#cbd5e1' : '#334155';
          ctx.fillText(String(mm), tx, cy - 17);
        }
        // Half-mm bottom marks
        const hx = tx + sleeveMmPx * 0.36;
        if (hx < thimbleLeftX - 1 && mm < 10) {
          ctx.strokeStyle = dark ? '#94a3b8' : '#64748b';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(hx, cy);
          ctx.lineTo(hx, cy + 7);
          ctx.stroke();
        }
      }

      // Rotating Circular Thimble
      const thGrad = ctx.createLinearGradient(0, cy - thimbleH / 2, 0, cy + thimbleH / 2);
      if (dark) {
        thGrad.addColorStop(0, '#1e293b');
        thGrad.addColorStop(0.28, '#475569');
        thGrad.addColorStop(0.5, '#64748b');
        thGrad.addColorStop(0.75, '#334155');
        thGrad.addColorStop(1, '#0f172a');
      } else {
        thGrad.addColorStop(0, '#94a3b8');
        thGrad.addColorStop(0.25, '#f1f5f9');
        thGrad.addColorStop(0.5, '#ffffff');
        thGrad.addColorStop(0.75, '#cbd5e1');
        thGrad.addColorStop(1, '#64748b');
      }

      // Left bevel of thimble
      ctx.fillStyle = thGrad;
      ctx.strokeStyle = dark ? '#94a3b8' : '#334155';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(thimbleLeftX, cy - thimbleH / 2, thimbleW, thimbleH, 4);
      ctx.fill();
      ctx.stroke();

      // Circular scale divisions scrolled around datum line
      ctx.save();
      ctx.beginPath();
      ctx.rect(thimbleLeftX, cy - thimbleH / 2 + 2, 34, thimbleH - 4);
      ctx.clip();

      const cPos = reading.observedMm * 100; // continuous circular reading
      const cCenter = cPos % 100;
      const spacingPx = isCompact ? 3.5 : 4.2;
      ctx.textAlign = 'left';
      for (let d = -12; d <= 12; d++) {
        const divIdx = ((Math.round(cCenter) + d) % 100 + 100) % 100;
        const delta = divIdx - cCenter;
        let wrapped = delta;
        if (wrapped > 50) wrapped -= 100;
        if (wrapped < -50) wrapped += 100;
        const ty = cy - wrapped * spacingPx;
        if (ty < cy - thimbleH / 2 + 4 || ty > cy + thimbleH / 2 - 4) continue;
        const isCoincide = divIdx === reading.circularC;
        const isMajor = divIdx % 5 === 0;
        ctx.strokeStyle = isCoincide ? '#10b981' : dark ? '#e2e8f0' : '#0f172a';
        ctx.lineWidth = isCoincide ? 2.2 : isMajor ? 1.4 : 0.9;
        ctx.beginPath();
        ctx.moveTo(thimbleLeftX, ty);
        ctx.lineTo(thimbleLeftX + (isMajor || isCoincide ? 14 : 8), ty);
        ctx.stroke();

        if (isMajor || isCoincide) {
          ctx.fillStyle = isCoincide ? '#10b981' : dark ? '#e2e8f0' : '#0f172a';
          ctx.font = isCoincide ? '700 9.5px "IBM Plex Mono", monospace' : '600 8px "IBM Plex Mono", monospace';
          ctx.fillText(String(divIdx), thimbleLeftX + 16, ty + 3);
        }
      }
      ctx.restore();

      // Highlight datum pointer triangle on thimble left edge
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.moveTo(thimbleLeftX - 7, cy - 4);
      ctx.lineTo(thimbleLeftX, cy);
      ctx.lineTo(thimbleLeftX - 7, cy + 4);
      ctx.closePath();
      ctx.fill();

      // Knurled grip on right half of thimble
      if (thimbleW > 42) {
        const knurlX = thimbleLeftX + 36;
        const knurlW = thimbleW - 40;
        ctx.strokeStyle = dark ? 'rgba(15,23,42,0.55)' : 'rgba(51,65,85,0.3)';
        ctx.lineWidth = 1;
        for (let ky = cy - thimbleH / 2 + 6; ky < cy + thimbleH / 2 - 4; ky += 6) {
          ctx.beginPath();
          ctx.moveTo(knurlX, ky);
          ctx.lineTo(knurlX + knurlW, ky);
          ctx.stroke();
        }
      }

      // Ratchet knob
      const rX = thimbleLeftX + thimbleW;
      ctx.fillStyle = dark ? '#475569' : '#64748b';
      ctx.strokeStyle = dark ? '#cbd5e1' : '#334155';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(rX, cy - 16, isCompact ? 18 : 26, 32, 3);
      ctx.fill();
      ctx.stroke();

      // Header text
      ctx.fillStyle = dark ? '#e2e8f0' : '#0f172a';
      ctx.font = `700 ${isCompact ? 11 : 12.5}px "Hind Siliguri", sans-serif`;
      ctx.textAlign = 'left';
      ctx.fillText('স্ক্রু-গজ (LC = 0.01 mm, পিচ = 1 mm)', 14, 24);
      ctx.fillStyle = dark ? '#94a3b8' : '#475569';
      ctx.font = `500 ${isCompact ? 10 : 11}px "Hind Siliguri", sans-serif`;
      ctx.fillText(
        `রৈখিক L = ${toBengaliNumber(reading.linearMm)} mm  •  বৃত্তাকার C = ${toBengaliNumber(reading.circularC)}`,
        14,
        42
      );

      // Footer note
      ctx.fillStyle = dark ? '#6ee7b7' : '#047857';
      ctx.font = '700 10.5px "IBM Plex Mono", "Hind Siliguri", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`ব্যাস / বেধ = ${formatNum(st.animMm, 2)} mm`, width - 14, height - 14);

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
      <canvas ref={canvasRef} className="block w-full" aria-label="স্ক্রু-গজ সিমুলেশন" />
    </div>
  );
}

function SimulationTab() {
  const isDark = useIsDarkMode();
  const [mode, setMode] = useState('vernier'); // 'vernier' | 'screw'
  const [diameterCm, setDiameterCm] = useState(2.46);
  const [thicknessMm, setThicknessMm] = useState(2.34);
  const [zeroErrorVernier, setZeroErrorVernier] = useState(0);
  const [zeroErrorScrew, setZeroErrorScrew] = useState(0);

  const vRead = useMemo(
    () => computeVernier(diameterCm, zeroErrorVernier),
    [diameterCm, zeroErrorVernier]
  );
  const sRead = useMemo(
    () => computeScrew(thicknessMm, zeroErrorScrew),
    [thicknessMm, zeroErrorScrew]
  );

  const readouts =
    mode === 'vernier'
      ? [
          {
            label: 'প্রধান স্কেল (M)',
            value: `${formatNum(vRead.mainCm, 1)}`,
            unit: 'cm',
            toneClass: 'text-sky-700 dark:text-sky-300',
          },
          {
            label: 'সমপাতন (V)',
            value: `${vRead.vernierV}`,
            unit: 'ঘর',
            toneClass: 'text-emerald-700 dark:text-emerald-300',
          },
          {
            label: 'পাঠিত মান (L_obs)',
            value: formatNum(vRead.observedCm, 2),
            unit: 'cm',
            toneClass: 'text-slate-900 dark:text-slate-50',
          },
          {
            label: 'সংশোধিত ব্যাস (L)',
            value: formatNum(vRead.correctedCm, 2),
            unit: 'cm',
            toneClass: 'text-amber-700 dark:text-amber-300',
          },
        ]
      : [
          {
            label: 'রৈখিক স্কেল (L)',
            value: `${sRead.linearMm}`,
            unit: 'mm',
            toneClass: 'text-sky-700 dark:text-sky-300',
          },
          {
            label: 'বৃত্তাকার পাঠ (C)',
            value: `${sRead.circularC}`,
            unit: 'ঘর',
            toneClass: 'text-emerald-700 dark:text-emerald-300',
          },
          {
            label: 'পাঠিত বেধ (d_obs)',
            value: formatNum(sRead.observedMm, 2),
            unit: 'mm',
            toneClass: 'text-slate-900 dark:text-slate-50',
          },
          {
            label: 'সংশোধিত বেধ (d)',
            value: formatNum(sRead.correctedMm, 2),
            unit: 'mm',
            toneClass: 'text-amber-700 dark:text-amber-300',
          },
        ];

  return (
    <div className="space-y-4">
      {/* Mode Toggle */}
      <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-700 dark:bg-slate-800/80">
        <button
          type="button"
          onClick={() => setMode('vernier')}
          className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg px-3 text-xs font-bold transition-all cursor-pointer sm:text-sm ${
            mode === 'vernier'
              ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-900 dark:text-sky-300'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          <Ruler className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>ভার্নিয়ার ক্যালিপার্স</span>
        </button>
        <button
          type="button"
          onClick={() => setMode('screw')}
          className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg px-3 text-xs font-bold transition-all cursor-pointer sm:text-sm ${
            mode === 'screw'
              ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-900 dark:text-sky-300'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          <Gauge className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>স্ক্রু-গজ</span>
        </button>
      </div>

      {/* Guided Instruction */}
      <GuidedBanner
        text={
          mode === 'vernier'
            ? 'স্লাইডার টেনে বস্তুর ব্যাস পরিবর্তন করুন — জুম লেন্সে সবুজ দাগে ভার্নিয়ার সমপাতন (V) ও চূড়ান্ত মান দেখুন।'
            : 'তার বা পাতের বেধ পরিবর্তন করে ঘূর্ণনশীল বৃত্তাকার স্কেলের কোন দাগটি অনুভূমিক রেখায় মিলছে তা পর্যবেক্ষণ করুন।'
        }
      />

      {/* Compact Canvas */}
      {mode === 'vernier' ? (
        <VernierCanvas
          diameterCm={diameterCm}
          zeroErrorCm={zeroErrorVernier}
          isDark={isDark}
        />
      ) : (
        <ScrewGaugeCanvas
          thicknessMm={thicknessMm}
          zeroErrorMm={zeroErrorScrew}
          isDark={isDark}
        />
      )}

      {/* Readout Pills directly below Canvas */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {readouts.map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-center dark:border-slate-700 dark:bg-slate-800/80"
          >
            <p className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {item.label}
            </p>
            <p className={`mt-0.5 font-mono text-sm font-bold tabular-nums sm:text-base ${item.toneClass}`}>
              {item.value}
              <span className="ml-1 text-[11px] font-normal text-slate-500 dark:text-slate-400">
                {item.unit}
              </span>
            </p>
          </div>
        ))}
      </div>

      {/* Primary Interactive Controls right below Canvas & Readouts */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        {mode === 'vernier' ? (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold sm:text-sm">
                <label htmlFor="vs-diam" className="text-slate-700 dark:text-slate-200">
                  বস্তুর ব্যাস (d)
                </label>
                <span className="font-mono font-bold tabular-nums text-sky-700 dark:text-sky-300">
                  {formatNum(diameterCm, 2)} cm
                </span>
              </div>
              <input
                id="vs-diam"
                type="range"
                min="0.50"
                max="6.00"
                step="0.01"
                value={diameterCm}
                onChange={(e) => setDiameterCm(Number(e.target.value))}
                className="h-2.5 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-sky-600 dark:bg-slate-700 dark:accent-sky-400"
              />
              <div className="flex justify-between font-mono text-[10px] text-slate-400">
                <span>0.50 cm</span>
                <span>6.00 cm</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-xs font-semibold text-slate-600 dark:text-slate-400">
                  নমুনা বস্তু:
                </span>
                {VERNIER_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setDiameterCm(preset.value)}
                    className="min-h-[38px] rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 hover:border-sky-400 hover:bg-sky-50 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-xs font-semibold text-slate-600 dark:text-slate-400">
                  যান্ত্রিক ত্রুটি (e):
                </span>
                {[-0.02, 0, 0.03].map((err) => (
                  <button
                    key={err}
                    type="button"
                    onClick={() => setZeroErrorVernier(err)}
                    className={`min-h-[38px] rounded-lg border px-2.5 font-mono text-xs font-bold cursor-pointer ${
                      zeroErrorVernier === err
                        ? 'border-amber-500 bg-amber-500 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {err > 0 ? `+${err.toFixed(2)}` : err.toFixed(2)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold sm:text-sm">
                <label htmlFor="sg-thick" className="text-slate-700 dark:text-slate-200">
                  তার / পাতের বেধ (d)
                </label>
                <span className="font-mono font-bold tabular-nums text-sky-700 dark:text-sky-300">
                  {formatNum(thicknessMm, 2)} mm
                </span>
              </div>
              <input
                id="sg-thick"
                type="range"
                min="0.10"
                max="8.50"
                step="0.01"
                value={thicknessMm}
                onChange={(e) => setThicknessMm(Number(e.target.value))}
                className="h-2.5 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-sky-600 dark:bg-slate-700 dark:accent-sky-400"
              />
              <div className="flex justify-between font-mono text-[10px] text-slate-400">
                <span>0.10 mm</span>
                <span>8.50 mm</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-xs font-semibold text-slate-600 dark:text-slate-400">
                  নমুনা বস্তু:
                </span>
                {SCREW_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setThicknessMm(preset.value)}
                    className="min-h-[38px] rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 hover:border-sky-400 hover:bg-sky-50 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-xs font-semibold text-slate-600 dark:text-slate-400">
                  শূন্য ত্রুটি (e):
                </span>
                {[-0.03, 0, 0.04].map((err) => (
                  <button
                    key={err}
                    type="button"
                    onClick={() => setZeroErrorScrew(err)}
                    className={`min-h-[38px] rounded-lg border px-2.5 font-mono text-xs font-bold cursor-pointer ${
                      zeroErrorScrew === err
                        ? 'border-amber-500 bg-amber-500 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {err > 0 ? `+${err.toFixed(2)}` : err.toFixed(2)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Live Formula Calculation */}
        <div className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60">
          {mode === 'vernier' ? (
            <FormulaRenderer
              latex={`L = M + (V \\times VC) - (\\pm e) = ${formatNum(vRead.mainCm, 1)} + (${vRead.vernierV} \\times 0.01) - (${zeroErrorVernier >= 0 ? `+${formatNum(zeroErrorVernier, 2)}` : formatNum(zeroErrorVernier, 2)}) = ${formatNum(vRead.correctedCm, 2)}\\text{ cm}`}
              formulaHtml={`L = ${formatNum(vRead.correctedCm, 2)} cm`}
            />
          ) : (
            <FormulaRenderer
              latex={`d = L + (C \\times LC) - (\\pm e) = ${sRead.linearMm} + (${sRead.circularC} \\times 0.01) - (${zeroErrorScrew >= 0 ? `+${formatNum(zeroErrorScrew, 2)}` : formatNum(zeroErrorScrew, 2)}) = ${formatNum(sRead.correctedMm, 2)}\\text{ mm}`}
              formulaHtml={`d = ${formatNum(sRead.correctedMm, 2)} mm`}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function DerivationTab() {
  const steps = [
    {
      title: '১. ভার্নিয়ার ধ্রুবক (Vernier Constant, VC)',
      desc: 'প্রধান স্কেলের ক্ষুদ্রতম এক ঘরের মান (s) এবং ভার্নিয়ার স্কেলের ক্ষুদ্রতম এক ঘরের মানের পার্থক্যই হলো ভার্নিয়ার ধ্রুবক। সাধারণত প্রধান স্কেলের 9 ঘর = ভার্নিয়ার স্কেলের 10 ঘর।',
      latex: 'VC = 1\\text{ MSD} - 1\\text{ VSD} = \\frac{s}{n} = \\frac{1\\text{ mm}}{10} = 0.1\\text{ mm} = 0.01\\text{ cm}',
      html: 'VC = s / n = 0.01 cm',
    },
    {
      title: '২. ভার্নিয়ার ক্যালিপার্সের চূড়ান্ত পাঠ',
      desc: 'বস্তুটিকে দুই চোয়ালের মাঝে আটকিয়ে প্রধান স্কেল পাঠ (M) এবং ভার্নিয়ারের যে দাগটি প্রধান স্কেলের যেকোনো দাগের সাথে হুবহু মিলে যায় (V) তা নির্ণয় করা হয়।',
      latex: 'L_{\\text{obs}} = M + (V \\times VC)',
      html: 'L_obs = M + (V × VC)',
    },
    {
      title: '৩. স্ক্রু-গজের পিচ ও লঘিষ্ঠ গণন (Least Count, LC)',
      desc: 'বৃত্তাকার স্কেলকে একবার পূর্ণ ঘুরালে স্ক্রুটি রৈখিক স্কেল বরাবর যে দূরত্ব অতিক্রম করে তাকে পিচ (Pitch) বলে। একে বৃত্তাকার স্কেলের মোট ভাগসংখ্যা (N) দিয়ে ভাগ করলে লঘিষ্ঠ গণন পাওয়া যায়।',
      latex: 'LC = \\frac{\\text{Pitch}}{N} = \\frac{1\\text{ mm}}{100} = 0.01\\text{ mm} = 0.001\\text{ cm}',
      html: 'LC = Pitch / N = 0.01 mm',
    },
    {
      title: '৪. স্ক্রু-গজের পাঠিত বেধ বা ব্যাস',
      desc: 'রৈখিক স্কেলের দৃশ্যমান শেষ দাগ (L) এবং বৃত্তাকার স্কেলের যে দাগটি অনুভূমিক রেখার সাথে মিলে যায় (C) তার সাহায্যে পাঠিত বেধ হিসাব করা হয়।',
      latex: 'd_{\\text{obs}} = L + (C \\times LC)',
      html: 'd_obs = L + (C × LC)',
    },
    {
      title: '৫. যান্ত্রিক ত্রুটি বা শূন্য ত্রুটি সংশোধন',
      desc: 'চোয়াল বা স্পিন্ডল স্পর্শ করানো অবস্থায় ভার্নিয়ার বা বৃত্তাকার স্কেলের শূন্য দাগ প্রধান স্কেলের শূন্য দাগের সাথে না মিললে যান্ত্রিক ত্রুটি (e) থাকে। ধনাত্মক ত্রুটি বিয়োগ এবং ঋণাত্মক ত্রুটি যোগ করতে হয়।',
      latex: 'L_{\\text{true}} = L_{\\text{obs}} - (\\pm e)',
      html: 'L_true = L_obs − (±e)',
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
      q: 'ভার্নিয়ার ধ্রুবক কী এবং কেন এটি প্রয়োজন হয়?',
      a: 'সাধারণ মিটার স্কেল দিয়ে ১ মিলিমিটারের চেয়ে ছোট দৈর্ঘ্য (যেমন ০.১ mm বা ০.০১ mm) নির্ভুলভাবে মাপা যায় না। ফরাসি গণিতবিদ পিয়ের ভার্নিয়ার মূল স্কেলের পাশে আরেকটি সহায়ক স্কেল যোগ করেন। মূল স্কেলের ১ ঘর ও ভার্নিয়ার স্কেলের ১ ঘরের পার্থক্যই হলো ভার্নিয়ার ধ্রুবক (VC)—এটি দিয়েই যন্ত্রের সর্বোচ্চ সূক্ষ্মতা (যেমন 0.01 cm) পাওয়া যায়।',
    },
    {
      q: 'যান্ত্রিক ত্রুটি (Zero Error) কীভাবে শনাক্ত ও সংশোধন করা হয়?',
      a: 'কোনো বস্তু না রেখে যন্ত্রের দুই চোয়াল একসাথে লাগালে যদি ভার্নিয়ারের শূন্য দাগ প্রধান স্কেলের শূন্য দাগের ডানে থাকে তবে ধনাত্মক ত্রুটি (+e), আর বামে থাকলে ঋণাত্মক ত্রুটি (−e) বলে। সঠিক দৈর্ঘ্য পেতে পাঠিত মান থেকে ত্রুটি চিহ্নসহ বিয়োগ করতে হয়—অর্থাৎ ধনাত্মক ত্রুটি বিয়োগ এবং ঋণাত্মক ত্রুটি যোগ হয়।',
    },
    {
      q: 'স্ক্রু-গজের পেছনে র‍্যাচেট নব (Ratchet Knob) থাকে কেন?',
      a: 'সরাসরি থিম্বল ঘোরাতে গেলে নরম তার বা পাত বেশি চাপে সংকুচিত হয়ে যেতে পারে এবং স্ক্রুর প্যাঁচ নষ্ট হওয়ার ঝুঁকি থাকে। তাই শেষ মুহূর্তে র‍্যাচেট নব ঘোরালে বস্তু স্পর্শ করার সাথে সাথেই “টক-টক” শব্দ করে নবটি ফাঁকা ঘুরে যায়—ফলে প্রতিবার সমান ও নিরাপদ চাপে নির্ভুল পাঠ নেওয়া যায়।',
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

const MYSTERY_ITEMS = [
  { name: 'রড A', trueCm: 1.84 },
  { name: 'রড B', trueCm: 2.73 },
  { name: 'রড C', trueCm: 3.58 },
  { name: 'রড D', trueCm: 4.26 },
  { name: 'রড E', trueCm: 5.12 },
];

function PracticalTab() {
  const isDark = useIsDarkMode();
  const [idx, setIdx] = useState(0);
  const [mysteryCm, setMysteryCm] = useState(MYSTERY_ITEMS[0].trueCm);
  const [userGuess, setUserGuess] = useState('1.84');
  const [rows, setRows] = useState([]);

  const reading = computeVernier(mysteryCm, 0);

  const nextMystery = () => {
    const nextI = (idx + 1) % MYSTERY_ITEMS.length;
    setIdx(nextI);
    const val = Number((MYSTERY_ITEMS[nextI].trueCm + (Math.random() - 0.5) * 0.24).toFixed(2));
    setMysteryCm(Math.min(5.9, Math.max(0.8, val)));
    setUserGuess('');
  };

  const handleRecord = () => {
    const measured = parseFloat(userGuess);
    const finalMeasured = Number.isFinite(measured) ? measured : reading.correctedCm;
    const absErr = Math.abs(finalMeasured - mysteryCm);
    const pctErr = (absErr / mysteryCm) * 100;
    setRows((prev) => [
      ...prev,
      {
        id: Date.now(),
        label: MYSTERY_ITEMS[idx].name,
        mainCm: reading.mainCm,
        vernierV: reading.vernierV,
        measuredCm: finalMeasured,
        trueCm: mysteryCm,
        absErr,
        pctErr,
        pass: absErr <= 0.03,
      },
    ]);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <PracticalStepHeader
          step={1}
          title="পরীক্ষার মান ঠিক করুন"
          hint="অজানা রডটি ক্যালিপার্সের জুম লেন্সে দেখে প্রধান স্কেল (M) ও ভার্নিয়ার সমপাতন (V) পড়ুন।"
        />
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
            বর্তমান নমুনা: <span className="text-sky-700 dark:text-sky-300">{MYSTERY_ITEMS[idx].name}</span> (M ও V দেখে ব্যাস নির্ণয় করুন)
          </span>
          <button
            type="button"
            onClick={nextMystery}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>নতুন অজানা রড</span>
          </button>
        </div>

        <VernierCanvas diameterCm={mysteryCm} zeroErrorCm={0} isDark={isDark} />

        <div className="mt-4 border-t border-slate-200/80 pt-4 dark:border-slate-800">
          <PracticalStepHeader
            step={2}
            title="রিডিং সংগ্রহ করুন"
            hint="L = M + (V × 0.01) হিসাবে আপনার পাঠিত মান লিখে “রিডিং নিন” বাটনে চাপ দিন।"
          />
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[160px] flex-1">
              <label
                htmlFor="vs-guess"
                className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                আপনার পাঠিত ব্যাস (cm)
              </label>
              <input
                id="vs-guess"
                type="number"
                step="0.01"
                placeholder={`যেমন: ${formatNum(reading.correctedCm, 2)}`}
                value={userGuess}
                onChange={(e) => setUserGuess(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 font-mono text-sm font-bold text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <button
              type="button"
              onClick={handleRecord}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-sky-600 px-5 text-sm font-semibold text-white hover:bg-sky-500 cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>রিডিং নিন</span>
            </button>

            <button
              type="button"
              onClick={() => setUserGuess(formatNum(reading.correctedCm, 2))}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <span>সঠিক মান বসিয়ে নিন</span>
            </button>
          </div>
        </div>
      </div>

      {/* Step 3: Table & Accuracy Chart */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <PracticalStepHeader
          step={3}
          title="পর্যবেক্ষণ সারণি ও গ্রাফ"
          hint="প্রকৃত মানের সাথে আপনার মাপা মানের নির্ভুলতা ও শতকরা ত্রুটি যাচাই করুন।"
        />
        <div className="mb-3 flex items-center justify-between">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            পর্যবেক্ষণ ছক ({toBengaliNumber(rows.length)}টি রিডিং)
          </h4>
          {rows.length > 0 && (
            <button
              type="button"
              onClick={() => setRows([])}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-xs font-medium text-rose-700 cursor-pointer dark:border-rose-800/60 dark:bg-rose-950/35 dark:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>পরিষ্কার করুন</span>
            </button>
          )}
        </div>

        {rows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-400">
            উপরের অজানা রডের পাঠ নিয়ে <strong>“রিডিং নিন”</strong> বাটনে ক্লিক করুন।
          </div>
        ) : (
          <div className="space-y-4">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[460px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    <th className="py-2 pr-2 font-semibold">নমুনা</th>
                    <th className="py-2 px-2 font-semibold">M (cm)</th>
                    <th className="py-2 px-2 font-semibold">V</th>
                    <th className="py-2 px-2 font-semibold">আপনার মান</th>
                    <th className="py-2 px-2 font-semibold">প্রকৃত মান</th>
                    <th className="py-2 px-2 font-semibold">ত্রুটি (%)</th>
                    <th className="py-2 pl-2 text-right font-semibold">ফলাফল</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums dark:divide-slate-800">
                  {rows.map((r) => (
                    <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                      <td className="py-2 pr-2 font-sans font-semibold">{r.label}</td>
                      <td className="py-2 px-2">{formatNum(r.mainCm, 1)}</td>
                      <td className="py-2 px-2">{r.vernierV}</td>
                      <td className="py-2 px-2 font-bold text-sky-700 dark:text-sky-300">
                        {formatNum(r.measuredCm, 2)}
                      </td>
                      <td className="py-2 px-2">{formatNum(r.trueCm, 2)}</td>
                      <td className="py-2 px-2">{formatNum(r.pctErr, 2)}%</td>
                      <td className="py-2 pl-2 text-right font-sans">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold ${
                            r.pass
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                          }`}
                        >
                          {r.pass && <CheckCircle2 className="h-3 w-3" aria-hidden="true" />}
                          {r.pass ? 'সঠিক' : 'আবার দেখুন'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Compact comparison bar SVG */}
            <div className="overflow-x-auto">
              <svg viewBox="0 0 460 175" className="mx-auto block w-full min-w-[320px] max-w-[520px]">
                {[0, 2, 4, 6].map((val) => {
                  const y = 140 - (val / 6) * 116;
                  return (
                    <g key={val}>
                      <line
                        x1="36"
                        x2="444"
                        y1={y}
                        y2={y}
                        stroke={isDark ? '#334155' : '#e2e8f0'}
                        strokeDasharray={val === 0 ? undefined : '4 4'}
                      />
                      <text x="30" y={y + 4} textAnchor="end" fontSize="9.5" fill={isDark ? '#94a3b8' : '#64748b'}>
                        {val}
                      </text>
                    </g>
                  );
                })}
                {rows.map((r, i) => {
                  const slot = Math.min(80, 390 / rows.length);
                  const baseX = 48 + i * slot;
                  const bw = Math.min(20, slot * 0.34);
                  const hTrue = (r.trueCm / 6) * 116;
                  const hMeas = (Math.min(6, r.measuredCm) / 6) * 116;
                  return (
                    <g key={r.id}>
                      <rect x={baseX} y={140 - hTrue} width={bw} height={hTrue} rx="3" fill="#0284c7" opacity="0.75" />
                      <rect
                        x={baseX + bw + 3}
                        y={140 - hMeas}
                        width={bw}
                        height={hMeas}
                        rx="3"
                        fill={r.pass ? '#10b981' : '#f59e0b'}
                      />
                      <text
                        x={baseX + bw + 1}
                        y="156"
                        textAnchor="middle"
                        fontSize="9.5"
                        fill={isDark ? '#cbd5e1' : '#334155'}
                      >
                        {r.label}
                      </text>
                    </g>
                  );
                })}
                <text x="240" y="170" textAnchor="middle" fontSize="9.5" fill={isDark ? '#94a3b8' : '#64748b'}>
                  নীল: প্রকৃত মান (cm) · সবুজ/কমলা: আপনার মাপা মান (cm)
                </text>
              </svg>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ApplicationTab() {
  const apps = [
    {
      icon: Cog,
      title: 'ইঞ্জিন সিলিন্ডার ও পিস্টন মাপ',
      tag: 'মেকানিক্যাল ইঞ্জিনিয়ারিং',
      accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'গাড়ি বা মোটরসাইকেলের ইঞ্জিনে পিস্টন ও সিলিন্ডারের ফাঁকা জায়গা ০.০২ mm পর্যন্ত নির্ভুল রাখা জরুরি। ভার্নিয়ার ক্যালিপার্স ও মাইক্রোমিটার স্ক্রু-গজ দিয়েই কারিগররা এই ক্ষয় ও ব্যাস যাচাই করেন।',
    },
    {
      icon: CircleDot,
      title: 'ঘড়ি ও সূক্ষ্ম যন্ত্রাংশ নির্মাণ',
      tag: 'মাইক্রো-ম্যানুফ্যাকচারিং',
      accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      desc: 'হাতঘড়ির ছোট্ট গিয়ার, পিন বা স্ক্রুর ব্যাস সাধারণ স্কেলে মাপা অসম্ভব। স্ক্রু-গজের ০.০১ mm সূক্ষ্মতা দিয়ে প্রতিটি যন্ত্রাংশ নিখুঁতভাবে তৈরি ও মান পরীক্ষা করা হয়।',
    },
    {
      icon: Microscope,
      title: 'পদার্থ ও রসায়ন ল্যাব গবেষণা',
      tag: 'বৈজ্ঞানিক পরীক্ষাগার',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'ইয়াংয়ের গুণাঙ্ক নির্ণয়ে তারের ব্যাসার্ধ (r) সামান্য ভুল হলে πr² থাকার কারণে ফলাফলে বড় ত্রুটি আসে। তাই গবেষণাগারে প্রতিবার স্ক্রু-গজ দিয়ে একাধিক জায়গায় তারের ব্যাস মাপা হয়।',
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

export function VernierScrewLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
