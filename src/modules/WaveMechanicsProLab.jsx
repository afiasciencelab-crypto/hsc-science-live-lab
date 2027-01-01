import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Camera,
  ChevronDown,
  ChevronRight,
  Cpu,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Sliders,
  Sparkles,
  Trash2,
  Waves,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { StickyCanvasShell } from '../components/StickyCanvasShell';
import { toBengaliNumber } from '../data/subjects';

const WAVE_TYPES = [
  { id: 'sine', label: 'সাইন' },
  { id: 'cosine', label: 'কোসাইন' },
  { id: 'square', label: 'বর্গ (Square)' },
  { id: 'triangle', label: 'ত্রিভুজ (Triangle)' },
  { id: 'sawtooth', label: 'করাত-দাঁত (Sawtooth)' },
  { id: 'pulse', label: 'পালস (Pulse)' },
];

const ENVELOPE_TYPES = [
  { id: 'none', label: 'নেই' },
  { id: 'gaussian', label: 'গাউসিয়ান' },
  { id: 'exponential', label: 'সূচকীয়' },
];

const BOUNDARY_TYPES = [
  { id: 'fixed', label: 'বদ্ধ প্রান্ত' },
  { id: 'open', label: 'মুক্ত প্রান্ত' },
];

const SUPERPOSITION_MODES = [
  { id: 'linear', label: 'রৈখিক উপরিপাতন' },
  { id: 'constructive', label: 'গঠনমূলক' },
  { id: 'destructive', label: 'ধ্বংসাত্মক' },
  { id: 'beat', label: 'বিট' },
];

const SOURCE_COLORS = ['#f97316', '#10b981', '#ec4899'];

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

function evaluateWaveform(type, phaseRad, nonLinearity = 0) {
  const twoPi = Math.PI * 2;
  const wrapped = ((phaseRad % twoPi) + twoPi) % twoPi;
  let base = 0;

  switch (type) {
    case 'cosine':
      base = Math.cos(phaseRad);
      break;
    case 'square':
      base = Math.sin(phaseRad) >= 0 ? 1 : -1;
      break;
    case 'triangle':
      base = (2 / Math.PI) * Math.asin(Math.sin(phaseRad));
      break;
    case 'sawtooth':
      base = 2 * (wrapped / twoPi) - 1;
      break;
    case 'pulse': {
      const centered = wrapped > Math.PI ? wrapped - twoPi : wrapped;
      base = Math.exp(-(centered * centered) / 0.24) * 2 - 0.15;
      base = Math.max(-1, Math.min(1, base));
      break;
    }
    case 'sine':
    default:
      base = Math.sin(phaseRad);
      break;
  }

  if (nonLinearity > 0.001) {
    const harmonic2 =
      type === 'cosine' ? Math.cos(2 * phaseRad) : Math.sin(2 * phaseRad);
    base = base + 0.34 * nonLinearity * harmonic2;
    const norm = 1 + 0.34 * nonLinearity;
    base = base / norm;
  }

  return Math.max(-1.25, Math.min(1.25, base));
}

function computeEnvelopeFactor(xPx, plotWidth, envelopeType, envelopeWidth, damping) {
  const dampFactor = Math.exp(-damping * 0.065 * Math.max(0, xPx / 10));
  if (envelopeType === 'gaussian') {
    const center = plotWidth * 0.5;
    const sigma = Math.max(35, envelopeWidth * 0.55);
    const gauss = Math.exp(-Math.pow((xPx - center) / sigma, 2));
    return dampFactor * gauss;
  }
  if (envelopeType === 'exponential') {
    const decayLen = Math.max(45, envelopeWidth * 0.85);
    return dampFactor * Math.exp(-Math.max(0, xPx) / decayLen);
  }
  return dampFactor;
}

function computeSpectrumBars(params) {
  const { waveType, frequency, amplitude, nonLinearity, extraSources, superpositionMode } = params;
  const maxFreq = 12;
  const bins = 48;
  const spectrum = new Array(bins).fill(0);

  const addPeak = (freqVal, magVal) => {
    if (freqVal <= 0 || freqVal > maxFreq || magVal <= 0) return;
    const idxFloat = (freqVal / maxFreq) * (bins - 1);
    const centerIdx = Math.round(idxFloat);
    for (let i = Math.max(0, centerIdx - 2); i <= Math.min(bins - 1, centerIdx + 2); i++) {
      const dist = Math.abs(i - idxFloat);
      const kernel = Math.exp(-(dist * dist) / 0.55);
      spectrum[i] += magVal * kernel;
    }
  };

  const baseAmp = Math.max(0.05, amplitude / 100);
  if (waveType === 'sine' || waveType === 'cosine') {
    addPeak(frequency, baseAmp);
  } else if (waveType === 'square') {
    for (let n = 1; n <= 7; n += 2) {
      addPeak(frequency * n, baseAmp / n);
    }
  } else if (waveType === 'triangle') {
    for (let n = 1; n <= 7; n += 2) {
      addPeak(frequency * n, baseAmp / (n * n));
    }
  } else if (waveType === 'sawtooth') {
    for (let n = 1; n <= 6; n += 1) {
      addPeak(frequency * n, (baseAmp * 0.85) / n);
    }
  } else if (waveType === 'pulse') {
    for (let n = 1; n <= 8; n += 1) {
      addPeak(frequency * n * 0.65, baseAmp * Math.exp(-n * 0.22));
    }
  }

  if (nonLinearity > 0.01) {
    addPeak(frequency * 2, baseAmp * 0.36 * nonLinearity);
    addPeak(frequency * 3, baseAmp * 0.16 * nonLinearity);
  }

  if (superpositionMode === 'beat' && extraSources.length === 0) {
    addPeak(Math.min(maxFreq, frequency + 0.6), baseAmp * 0.9);
  }

  extraSources.forEach((src) => {
    const srcFreq =
      superpositionMode === 'beat' ? frequency + 0.55 : src.f;
    addPeak(srcFreq, Math.max(0.05, src.A / 100));
  });

  const maxVal = Math.max(0.25, ...spectrum);
  return spectrum.map((v) => v / maxVal);
}

function WaveSimulationCanvas({
  canvasRef,
  simState,
  onFpsReady,
}) {
  const isDark = useIsDarkMode();
  const wrapperRef = useRef(null);
  const subCanvasRef = useRef(null);
  const subWrapperRef = useRef(null);
  const timeRef = useRef(0);
  const phaseHistoryRef = useRef([]);

  const liveRef = useRef({ ...simState, isDark });
  liveRef.current = { ...simState, isDark };

  const showAnalyticsStrip = simState.showFFT || simState.showPhaseSpace;

  useEffect(() => {
    if (simState.resetSignal > 0) {
      timeRef.current = 0;
      phaseHistoryRef.current = [];
    }
  }, [simState.resetSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resizeMain = () => {
      const rect = wrapper.getBoundingClientRect();
      const nextW = Math.max(280, Math.floor(rect.width));
      const nextH = Math.max(185, Math.floor(rect.height));
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      if (nextW === width && nextH === height && nextDpr === dpr) return;
      width = nextW;
      height = nextH;
      dpr = nextDpr;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };

    resizeMain();
    window.addEventListener('resize', resizeMain);

    let rafId = 0;
    let lastStamp = performance.now();

    const evalDisplacementAt = (xPlot, tNow, s, plotW) => {
      const k = (2 * Math.PI) / Math.max(30, s.wavelength);
      const omega = 2 * Math.PI * s.frequency;
      const phiRad = (s.phaseDeg * Math.PI) / 180;
      const env = computeEnvelopeFactor(
        xPlot,
        plotW,
        s.envelopeType,
        s.envelopeWidth,
        s.damping
      );
      const dispFactor = 1 - 0.16 * s.dispersion * Math.min(2, k * 45);
      const densityScale = 1 / Math.sqrt(Math.max(0.5, s.mediumDensity));
      const effOmega = omega * dispFactor * (0.75 + 0.25 * densityScale);

      const primaryDisp = (xPlotVal, signDir = 1) => {
        if (s.standingWaveMode) {
          const spatial =
            s.boundaryType === 'open'
              ? Math.cos(k * xPlotVal)
              : evaluateWaveform(s.waveType, k * xPlotVal, s.nonLinearity);
          return s.amplitude * env * spatial * Math.cos(effOmega * tNow + phiRad);
        }
        const phase = k * xPlotVal - signDir * effOmega * tNow + phiRad;
        return s.amplitude * env * evaluateWaveform(s.waveType, phase, s.nonLinearity);
      };

      let yPrimary = primaryDisp(xPlot, 1);

      if (s.boundaryReflection && !s.standingWaveMode) {
        const reflSign = s.boundaryType === 'fixed' ? -1 : 1;
        const reflectedDist = Math.max(0, plotW - xPlot);
        const reflPhase = k * (plotW + reflectedDist) - effOmega * tNow + phiRad;
        const reflEnv = computeEnvelopeFactor(
          plotW - reflectedDist * 0.4,
          plotW,
          s.envelopeType,
          s.envelopeWidth,
          s.damping
        );
        const yRefl =
          reflSign *
          0.72 *
          s.amplitude *
          reflEnv *
          evaluateWaveform(s.waveType, reflPhase, s.nonLinearity);
        yPrimary = (yPrimary + yRefl) * 0.68;
      }

      const sourcesList = [];
      if (s.extraSources.length > 0) {
        s.extraSources.forEach((src, idx) => {
          const srcFreq = s.superpositionMode === 'beat' ? s.frequency + 0.6 : src.f;
          const srcOmega = 2 * Math.PI * srcFreq;
          const srcK = (2 * Math.PI) / Math.max(40, (s.wavelength * s.frequency) / Math.max(0.4, srcFreq));
          let srcPhi = (src.phiDeg * Math.PI) / 180;
          if (s.superpositionMode === 'constructive') {
            srcPhi = phiRad;
          } else if (s.superpositionMode === 'destructive') {
            srcPhi = phiRad + Math.PI;
          }
          const srcVal =
            src.A *
            env *
            evaluateWaveform(s.waveType, srcK * xPlot - srcOmega * tNow + srcPhi, s.nonLinearity * 0.5);
          sourcesList.push({ val: srcVal, color: SOURCE_COLORS[idx % SOURCE_COLORS.length] });
        });
      } else if (s.superpositionMode !== 'linear') {
        const virtFreq = s.superpositionMode === 'beat' ? s.frequency + 0.65 : s.frequency;
        const virtOmega = 2 * Math.PI * virtFreq;
        let virtPhi = phiRad;
        if (s.superpositionMode === 'destructive') virtPhi = phiRad + Math.PI;
        const virtVal =
          s.amplitude *
          0.85 *
          env *
          evaluateWaveform(s.waveType, k * xPlot - virtOmega * tNow + virtPhi, 0);
        sourcesList.push({ val: virtVal, color: SOURCE_COLORS[0] });
      }

      const combined =
        yPrimary + sourcesList.reduce((acc, item) => acc + item.val, 0);

      return { yPrimary, sourcesList, combined, env };
    };

    const drawMain = () => {
      const s = liveRef.current;
      const dark = s.isDark;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // Graph-paper background
      ctx.fillStyle = dark ? '#020617' : '#f8fafc';
      ctx.fillRect(0, 0, width, height);

      const minorStep = 20;
      const majorStep = 100;

      ctx.lineWidth = 1;
      ctx.strokeStyle = dark ? 'rgba(56, 189, 248, 0.08)' : 'rgba(14, 165, 233, 0.11)';
      ctx.beginPath();
      for (let gx = 0; gx <= width; gx += minorStep) {
        ctx.moveTo(gx + 0.5, 0);
        ctx.lineTo(gx + 0.5, height);
      }
      for (let gy = 0; gy <= height; gy += minorStep) {
        ctx.moveTo(0, gy + 0.5);
        ctx.lineTo(width, gy + 0.5);
      }
      ctx.stroke();

      ctx.strokeStyle = dark ? 'rgba(56, 189, 248, 0.17)' : 'rgba(2, 132, 199, 0.2)';
      ctx.beginPath();
      for (let gx = 0; gx <= width; gx += majorStep) {
        ctx.moveTo(gx + 0.5, 0);
        ctx.lineTo(gx + 0.5, height);
      }
      for (let gy = 0; gy <= height; gy += majorStep) {
        ctx.moveTo(0, gy + 0.5);
        ctx.lineTo(width, gy + 0.5);
      }
      ctx.stroke();

      const midY = Math.round(height * 0.52);
      const phasorPad = s.showPhasor ? Math.min(108, Math.max(82, width * 0.2)) : 32;
      const originX = Math.round(phasorPad);
      const plotW = Math.max(120, width - originX - 18);

      // Axes
      ctx.strokeStyle = dark ? 'rgba(148, 163, 184, 0.5)' : 'rgba(51, 65, 85, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(originX, midY);
      ctx.lineTo(width - 10, midY);
      ctx.moveTo(originX, 14);
      ctx.lineTo(originX, height - 14);
      ctx.stroke();

      // Axis Labels
      ctx.font = '600 11px "Noto Sans Bengali", sans-serif';
      ctx.fillStyle = dark ? '#cbd5e1' : '#334155';
      ctx.fillText('বিস্তার y', originX + 6, 22);
      ctx.textAlign = 'right';
      ctx.fillText('অবস্থান x →', width - 14, midY - 6);
      ctx.textAlign = 'left';

      const tNow = timeRef.current;
      const stepPx = 2;
      const maxVerticalAmp = Math.max(36, midY - 24);
      const ampScale = Math.min(1, maxVerticalAmp / Math.max(100, s.amplitude * 1.15));

      // Energy Distribution band (KE / PE glow underneath)
      if (s.showEnergyDist) {
        for (let xp = 0; xp <= plotW; xp += 6) {
          const res1 = evalDisplacementAt(xp, tNow, s, plotW);
          const res2 = evalDisplacementAt(xp, tNow + 0.012, s, plotW);
          const vy = (res2.combined - res1.combined) / 0.012;
          const potFrac = Math.min(1, Math.pow(res1.combined / Math.max(20, s.amplitude), 2));
          const kinFrac = Math.min(1, Math.pow(vy / Math.max(120, s.amplitude * 12), 2));
          const totalE = Math.min(1, 0.55 * potFrac + 0.45 * kinFrac);
          const barH = 6 + totalE * (maxVerticalAmp * 0.65);

          const grad = ctx.createLinearGradient(0, midY, 0, midY + barH);
          grad.addColorStop(0, dark ? 'rgba(250, 204, 21, 0.35)' : 'rgba(245, 158, 11, 0.28)');
          grad.addColorStop(1, 'rgba(245, 158, 11, 0.02)');
          ctx.fillStyle = grad;
          ctx.fillRect(originX + xp, midY - barH * 0.35, 5, barH);
        }
      }

      // Dashed Envelope curves
      if (s.showEnvelope || s.envelopeType !== 'none') {
        ctx.save();
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = dark ? 'rgba(251, 191, 36, 0.78)' : 'rgba(217, 119, 6, 0.8)';
        for (const sign of [1, -1]) {
          ctx.beginPath();
          for (let xp = 0; xp <= plotW; xp += 4) {
            const env = computeEnvelopeFactor(
              xp,
              plotW,
              s.envelopeType,
              s.envelopeWidth,
              s.damping
            );
            const yEnv = midY - sign * s.amplitude * env * ampScale;
            if (xp === 0) ctx.moveTo(originX + xp, yEnv);
            else ctx.lineTo(originX + xp, yEnv);
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      // Individual waves if enabled
      if (s.showIndividual) {
        // Draw primary wave lightly if extra sources are active
        if (s.extraSources.length > 0 || s.superpositionMode !== 'linear') {
          ctx.save();
          ctx.setLineDash([4, 3]);
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = dark ? 'rgba(56, 189, 248, 0.55)' : 'rgba(2, 132, 199, 0.55)';
          ctx.beginPath();
          for (let xp = 0; xp <= plotW; xp += stepPx) {
            const { yPrimary } = evalDisplacementAt(xp, tNow, s, plotW);
            const py = midY - yPrimary * ampScale;
            if (xp === 0) ctx.moveTo(originX + xp, py);
            else ctx.lineTo(originX + xp, py);
          }
          ctx.stroke();
          ctx.restore();
        }

        const sampleSrc = evalDisplacementAt(0, tNow, s, plotW).sourcesList;
        sampleSrc.forEach((srcInfo, idx) => {
          ctx.save();
          ctx.setLineDash([3, 3]);
          ctx.lineWidth = 1.4;
          ctx.strokeStyle = srcInfo.color;
          ctx.globalAlpha = 0.72;
          ctx.beginPath();
          for (let xp = 0; xp <= plotW; xp += stepPx) {
            const res = evalDisplacementAt(xp, tNow, s, plotW);
            const val = res.sourcesList[idx]?.val ?? 0;
            const py = midY - val * ampScale;
            if (xp === 0) ctx.moveTo(originX + xp, py);
            else ctx.lineTo(originX + xp, py);
          }
          ctx.stroke();
          ctx.restore();
        });
      }

      // Main glowing combined wave
      if (s.showCombined) {
        ctx.save();
        ctx.lineWidth = 2.6;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = dark ? '#22d3ee' : '#0284c7';
        ctx.shadowColor = dark ? 'rgba(34, 211, 238, 0.65)' : 'rgba(2, 132, 199, 0.35)';
        ctx.shadowBlur = dark ? 10 : 6;
        ctx.beginPath();
        for (let xp = 0; xp <= plotW; xp += stepPx) {
          const { combined } = evalDisplacementAt(xp, tNow, s, plotW);
          const py = midY - combined * ampScale;
          if (xp === 0) ctx.moveTo(originX + xp, py);
          else ctx.lineTo(originX + xp, py);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Boundary Marker (right edge)
      if (s.boundaryReflection || s.standingWaveMode) {
        const bx = originX + plotW - 2;
        ctx.save();
        ctx.strokeStyle = dark ? '#94a3b8' : '#475569';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bx, midY - maxVerticalAmp * 0.85);
        ctx.lineTo(bx, midY + maxVerticalAmp * 0.85);
        ctx.stroke();

        ctx.beginPath();
        const endVal = evalDisplacementAt(plotW - 2, tNow, s, plotW).combined;
        const endPy = s.boundaryType === 'fixed' ? midY : midY - endVal * ampScale;
        ctx.arc(bx, endPy, 5, 0, Math.PI * 2);
        ctx.fillStyle = s.boundaryType === 'fixed' ? '#ef4444' : '#10b981';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }

      // Vertical dashed RED instantaneous Amplitude indicator (rounded to 1 decimal)
      let peakX = Math.min(plotW * 0.45, Math.max(40, s.wavelength * 0.25));
      let peakMag = 0;
      const scanLimit = Math.min(plotW - 18, Math.max(120, s.wavelength * 1.4));
      for (let xp = 16; xp <= scanLimit; xp += 3) {
        const val = evalDisplacementAt(xp, tNow, s, plotW).combined;
        if (Math.abs(val) > Math.abs(peakMag)) {
          peakMag = val;
          peakX = xp;
        }
      }
      const peakScreenX = originX + peakX;
      const peakScreenY = midY - peakMag * ampScale;

      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(peakScreenX, midY);
      ctx.lineTo(peakScreenX, peakScreenY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(peakScreenX, peakScreenY, 4, 0, Math.PI * 2);
      ctx.fill();

      const ampLabel = `A = ${s.amplitude.toFixed(1)} px`;
      ctx.font = '700 11px ui-monospace, SFMono-Regular, monospace';
      const labelW = ctx.measureText(ampLabel).width + 10;
      const pillX = Math.min(width - labelW - 8, Math.max(originX + 6, peakScreenX + 6));
      const pillY =
        peakMag >= 0
          ? Math.max(8, peakScreenY - 20)
          : Math.min(height - 24, peakScreenY + 6);

      ctx.fillStyle = dark ? 'rgba(127, 29, 29, 0.85)' : 'rgba(254, 226, 226, 0.94)';
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(pillX, pillY, labelW, 18, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = dark ? '#fecaca' : '#991b1b';
      ctx.fillText(ampLabel, pillX + 5, pillY + 12.5);
      ctx.restore();

      // Horizontal purple double-arrow Wavelength marker (λ)
      const lambdaStart = originX + 18;
      const lambdaEnd = Math.min(width - 20, lambdaStart + s.wavelength);
      const lambdaY = height - 20;

      ctx.save();
      ctx.strokeStyle = dark ? '#c084fc' : '#7e22ce';
      ctx.fillStyle = dark ? '#c084fc' : '#7e22ce';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(lambdaStart, lambdaY);
      ctx.lineTo(lambdaEnd, lambdaY);
      ctx.stroke();

      // Arrow heads
      ctx.beginPath();
      ctx.moveTo(lambdaStart, lambdaY);
      ctx.lineTo(lambdaStart + 6, lambdaY - 3.5);
      ctx.lineTo(lambdaStart + 6, lambdaY + 3.5);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(lambdaEnd, lambdaY);
      ctx.lineTo(lambdaEnd - 6, lambdaY - 3.5);
      ctx.lineTo(lambdaEnd - 6, lambdaY + 3.5);
      ctx.closePath();
      ctx.fill();

      // Vertical tick guides
      ctx.setLineDash([2, 2]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(lambdaStart, lambdaY - 12);
      ctx.lineTo(lambdaStart, lambdaY + 4);
      ctx.moveTo(lambdaEnd, lambdaY - 12);
      ctx.lineTo(lambdaEnd, lambdaY + 4);
      ctx.stroke();
      ctx.setLineDash([]);

      const lamLabel = `λ = ${s.wavelength.toFixed(0)} px`;
      ctx.font = '700 11px ui-monospace, SFMono-Regular, monospace';
      const lamW = ctx.measureText(lamLabel).width + 10;
      const lamPillX = Math.max(originX + 4, (lambdaStart + lambdaEnd) / 2 - lamW / 2);
      const lamPillY = lambdaY - 22;

      ctx.fillStyle = dark ? 'rgba(88, 28, 135, 0.85)' : 'rgba(243, 232, 255, 0.94)';
      ctx.strokeStyle = dark ? '#c084fc' : '#9333ea';
      ctx.beginPath();
      ctx.roundRect(lamPillX, lamPillY, lamW, 17, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = dark ? '#f3e8ff' : '#581c87';
      ctx.fillText(lamLabel, lamPillX + 5, lamPillY + 12);
      ctx.restore();

      // Rotating Phasor Circle on Left
      if (s.showPhasor) {
        const cx = Math.max(36, originX * 0.48);
        const radius = Math.max(18, Math.min(originX * 0.34, maxVerticalAmp * 0.72, s.amplitude * ampScale));
        const omega = 2 * Math.PI * s.frequency;
        const phiRad = (s.phaseDeg * Math.PI) / 180;
        const theta = -omega * tNow + phiRad;
        const tipX = cx + radius * Math.cos(theta);
        const tipY = midY - radius * Math.sin(theta);

        ctx.save();
        ctx.strokeStyle = dark ? 'rgba(56, 189, 248, 0.45)' : 'rgba(2, 132, 199, 0.4)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(cx, midY, radius, 0, Math.PI * 2);
        ctx.stroke();

        // Phasor arrow
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(cx, midY);
        ctx.lineTo(tipX, tipY);
        ctx.stroke();

        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(tipX, tipY, 3.8, 0, Math.PI * 2);
        ctx.fill();

        // Horizontal projection line to wave origin
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = dark ? 'rgba(251, 191, 36, 0.65)' : 'rgba(217, 119, 6, 0.65)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(tipX, tipY);
        ctx.lineTo(originX, tipY);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.font = '600 10px "Noto Sans Bengali", sans-serif';
        ctx.fillStyle = dark ? '#fde68a' : '#92400e';
        ctx.textAlign = 'center';
        ctx.fillText('ফেজর', cx, midY + radius + 14);
        ctx.textAlign = 'left';
        ctx.restore();
      }

      // Track phase space history at x = 0
      const nowSample = evalDisplacementAt(0, tNow, s, plotW).combined;
      const prevSample = evalDisplacementAt(0, tNow - 0.008, s, plotW).combined;
      const vyNorm = (nowSample - prevSample) / (0.008 * Math.max(1, 2 * Math.PI * s.frequency));
      phaseHistoryRef.current.push({ y: nowSample, vy: vyNorm });
      if (phaseHistoryRef.current.length > 140) {
        phaseHistoryRef.current.shift();
      }
    };

    const drawSubAnalytics = () => {
      const subCanvas = subCanvasRef.current;
      const subWrapper = subWrapperRef.current;
      const s = liveRef.current;
      if (!subCanvas || !subWrapper || (!s.showFFT && !s.showPhaseSpace)) return;

      const subCtx = subCanvas.getContext('2d');
      if (!subCtx) return;

      const rect = subWrapper.getBoundingClientRect();
      const sw = Math.max(280, Math.floor(rect.width));
      const sh = Math.max(88, Math.floor(rect.height));
      const sdpr = Math.min(window.devicePixelRatio || 1, 2);

      if (subCanvas.width !== sw * sdpr || subCanvas.height !== sh * sdpr) {
        subCanvas.width = sw * sdpr;
        subCanvas.height = sh * sdpr;
        subCanvas.style.width = `${sw}px`;
        subCanvas.style.height = `${sh}px`;
      }

      const dark = s.isDark;
      subCtx.setTransform(sdpr, 0, 0, sdpr, 0, 0);
      subCtx.fillStyle = dark ? '#020617' : '#f8fafc';
      subCtx.fillRect(0, 0, sw, sh);

      const drawFFT = (x0, panelW) => {
        const bars = computeSpectrumBars(s);
        const padL = 14;
        const padR = 12;
        const padT = 20;
        const padB = 18;
        const gw = panelW - padL - padR;
        const gh = sh - padT - padB;
        const barW = Math.max(2, gw / bars.length - 1.5);

        subCtx.font = '700 10px "Noto Sans Bengali", sans-serif';
        subCtx.fillStyle = dark ? '#7dd3fc' : '#0369a1';
        subCtx.fillText('কম্পাঙ্ক বর্ণালি (FFT Spectrum, 0–12 Hz)', x0 + padL, 13);

        subCtx.strokeStyle = dark ? 'rgba(148, 163, 184, 0.35)' : 'rgba(100, 116, 139, 0.35)';
        subCtx.lineWidth = 1;
        subCtx.beginPath();
        subCtx.moveTo(x0 + padL, padT + gh);
        subCtx.lineTo(x0 + padL + gw, padT + gh);
        subCtx.stroke();

        bars.forEach((mag, idx) => {
          const bx = x0 + padL + (idx / bars.length) * gw;
          const bh = Math.max(1, mag * gh);
          const by = padT + gh - bh;
          subCtx.fillStyle = dark ? '#38bdf8' : '#0284c7';
          subCtx.fillRect(bx, by, barW, bh);
        });

        subCtx.font = '500 9px ui-monospace, monospace';
        subCtx.fillStyle = dark ? '#94a3b8' : '#475569';
        [0, 3, 6, 9, 12].forEach((hz) => {
          const tx = x0 + padL + (hz / 12) * gw;
          subCtx.fillText(`${hz}Hz`, Math.min(x0 + panelW - 24, tx), sh - 4);
        });
      };

      const drawPhaseSpace = (x0, panelW) => {
        const cx = x0 + panelW / 2;
        const cy = sh / 2 + 5;
        const rx = Math.max(30, panelW * 0.36);
        const ry = Math.max(22, sh * 0.33);

        subCtx.font = '700 10px "Noto Sans Bengali", sans-serif';
        subCtx.fillStyle = dark ? '#c4b5fd' : '#6d28d9';
        subCtx.fillText('দশা ক্ষেত্র (y বনাম dy/dt)', x0 + 12, 13);

        subCtx.strokeStyle = dark ? 'rgba(148, 163, 184, 0.3)' : 'rgba(100, 116, 139, 0.3)';
        subCtx.lineWidth = 1;
        subCtx.beginPath();
        subCtx.moveTo(x0 + 14, cy);
        subCtx.lineTo(x0 + panelW - 14, cy);
        subCtx.moveTo(cx, 18);
        subCtx.lineTo(cx, sh - 8);
        subCtx.stroke();

        const pts = phaseHistoryRef.current;
        const scaleA = Math.max(25, s.amplitude * 1.15);
        if (pts.length > 1) {
          subCtx.strokeStyle = dark ? '#a78bfa' : '#7c3aed';
          subCtx.lineWidth = 1.6;
          subCtx.beginPath();
          pts.forEach((pt, idx) => {
            const px = cx + (pt.y / scaleA) * rx;
            const py = cy - (pt.vy / scaleA) * ry;
            if (idx === 0) subCtx.moveTo(px, py);
            else subCtx.lineTo(px, py);
          });
          subCtx.stroke();

          const last = pts[pts.length - 1];
          subCtx.fillStyle = '#f59e0b';
          subCtx.beginPath();
          subCtx.arc(
            cx + (last.y / scaleA) * rx,
            cy - (last.vy / scaleA) * ry,
            3.5,
            0,
            Math.PI * 2
          );
          subCtx.fill();
        }
      };

      if (s.showFFT && s.showPhaseSpace) {
        const half = Math.floor(sw / 2);
        drawFFT(0, half);
        subCtx.strokeStyle = dark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.12)';
        subCtx.beginPath();
        subCtx.moveTo(half, 6);
        subCtx.lineTo(half, sh - 6);
        subCtx.stroke();
        drawPhaseSpace(half, sw - half);
      } else if (s.showFFT) {
        drawFFT(0, sw);
      } else if (s.showPhaseSpace) {
        drawPhaseSpace(0, sw);
      }
    };

    const tick = (now) => {
      const dt = Math.min(0.05, (now - lastStamp) / 1000);
      lastStamp = now;
      if (liveRef.current.isPlaying) {
        timeRef.current += dt * liveRef.current.animSpeed;
      }
      drawMain();
      drawSubAnalytics();
      onFpsReady?.();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resizeMain);
    };
  }, [canvasRef, onFpsReady]);

  return (
    <div className="space-y-2">
      <div
        ref={wrapperRef}
        className="sim-canvas-stage relative h-[200px] w-full overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50/90 dark:border-white/15 dark:bg-slate-950 sm:h-[250px]"
      >
        <canvas ref={canvasRef} className="block h-full w-full" />
      </div>

      {showAnalyticsStrip && (
        <div
          ref={subWrapperRef}
          className="relative h-[92px] w-full overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50/90 dark:border-white/15 dark:bg-slate-950 sm:h-[106px]"
        >
          <canvas ref={subCanvasRef} className="block h-full w-full" />
        </div>
      )}
    </div>
  );
}

function SimulationTab() {
  const canvasRef = useRef(null);
  const [subTab, setSubTab] = useState('basic');
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Basic controls
  const [waveType, setWaveType] = useState('sine');
  const [amplitude, setAmplitude] = useState(52);
  const [frequency, setFrequency] = useState(1.5);
  const [wavelength, setWavelength] = useState(160);
  const [phaseDeg, setPhaseDeg] = useState(0);
  const [animSpeed, setAnimSpeed] = useState(1.0);
  const [damping, setDamping] = useState(0.0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [resetSignal, setResetSignal] = useState(0);

  // Advanced physics controls
  const [dispersion, setDispersion] = useState(0.0);
  const [nonLinearity, setNonLinearity] = useState(0.0);
  const [mediumDensity, setMediumDensity] = useState(1.0);
  const [envelopeWidth, setEnvelopeWidth] = useState(180);
  const [envelopeType, setEnvelopeType] = useState('none');
  const [boundaryType, setBoundaryType] = useState('fixed');
  const [showEnvelope, setShowEnvelope] = useState(false);
  const [showPhasor, setShowPhasor] = useState(false);
  const [boundaryReflection, setBoundaryReflection] = useState(false);
  const [standingWaveMode, setStandingWaveMode] = useState(false);

  // Interference & Superposition controls
  const [extraSources, setExtraSources] = useState([]);
  const [superpositionMode, setSuperpositionMode] = useState('linear');
  const [showCombined, setShowCombined] = useState(true);
  const [showIndividual, setShowIndividual] = useState(true);

  // Analytics & Spectrum controls
  const [showFFT, setShowFFT] = useState(false);
  const [showEnergyDist, setShowEnergyDist] = useState(false);
  const [showPhaseSpace, setShowPhaseSpace] = useState(false);

  const handleReset = () => {
    setWaveType('sine');
    setAmplitude(52);
    setFrequency(1.5);
    setWavelength(160);
    setPhaseDeg(0);
    setAnimSpeed(1.0);
    setDamping(0.0);
    setDispersion(0.0);
    setNonLinearity(0.0);
    setMediumDensity(1.0);
    setEnvelopeWidth(180);
    setEnvelopeType('none');
    setBoundaryType('fixed');
    setShowEnvelope(false);
    setShowPhasor(false);
    setBoundaryReflection(false);
    setStandingWaveMode(false);
    setExtraSources([]);
    setSuperpositionMode('linear');
    setShowCombined(true);
    setShowIndividual(true);
    setShowFFT(false);
    setShowEnergyDist(false);
    setShowPhaseSpace(false);
    setIsPlaying(true);
    setResetSignal((n) => n + 1);
  };

  const handleSnapshot = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `wave-mechanics-${waveType}.png`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch {
      // Ignore snapshot failures in restricted frames
    }
  };

  const addWaveSource = () => {
    setExtraSources((prev) => {
      if (prev.length >= 3) return prev;
      const nextIdx = prev.length + 2;
      return [
        ...prev,
        {
          id: Date.now() + Math.random(),
          label: `উৎস ${toBengaliNumber(nextIdx)}`,
          f: Number(Math.min(8, frequency + 0.5 * prev.length + 0.5).toFixed(1)),
          A: Math.max(15, Math.round(amplitude * 0.7)),
          phiDeg: (prev.length * 60) % 360,
        },
      ];
    });
  };

  const updateSource = (id, key, val) => {
    setExtraSources((prev) =>
      prev.map((src) => (src.id === id ? { ...src, [key]: val } : src))
    );
  };

  const removeSource = (id) => {
    setExtraSources((prev) => prev.filter((src) => src.id !== id));
  };

  // Computed live physics properties
  const waveVelocity = frequency * wavelength; // px/s
  const periodT = 1 / Math.max(0.01, frequency);
  const omega = 2 * Math.PI * frequency;
  const kNumber = (2 * Math.PI) / Math.max(1, wavelength);
  const ampMeters = amplitude / 100; // normalized 100px -> 1 m equivalent for clean energy readout
  const energyE = 0.5 * mediumDensity * omega * omega * ampMeters * ampMeters;
  const velocityScaledM = (waveVelocity / 100) / Math.sqrt(Math.max(0.5, mediumDensity));
  const powerP = energyE * velocityScaledM;
  const phiRad = (phaseDeg * Math.PI) / 180;

  const waveFnSymbol = waveType === 'cosine' ? '\\cos' : '\\sin';
  const liveEquationLatex = useMemo(() => {
    const phiSign = phiRad >= 0 ? '+' : '-';
    const absPhi = Math.abs(phiRad).toFixed(2);
    return `y(x, t) = A ${waveFnSymbol}(kx - \\omega t + \\phi) | y(x, t) = ${amplitude.toFixed(
      1
    )} ${waveFnSymbol}\\left(${kNumber.toFixed(3)}x - ${omega.toFixed(2)}t ${phiSign} ${absPhi}\\right)`;
  }, [amplitude, kNumber, omega, phiRad, waveFnSymbol]);

  const simState = {
    waveType,
    amplitude,
    frequency,
    wavelength,
    phaseDeg,
    animSpeed,
    damping,
    isPlaying,
    resetSignal,
    dispersion,
    nonLinearity,
    mediumDensity,
    envelopeWidth,
    envelopeType,
    boundaryType,
    showEnvelope,
    showPhasor,
    boundaryReflection,
    standingWaveMode,
    extraSources,
    superpositionMode,
    showCombined,
    showIndividual,
    showFFT,
    showEnergyDist,
    showPhaseSpace,
  };

  return (
    <div className="space-y-3 sm:space-y-4">
      <GuidedBanner text="উপরে লাইভ গ্রাফ-পেপার ক্যানভাস পিন করা আছে। নিচের ৪টি সাব-ট্যাব থেকে তরঙ্গের ধরন, বিস্তার, কম্পাঙ্ক, এনভেলপ, ফেজর, উপরিপাতন ও FFT বর্ণালি পরীক্ষা করো।" />

      {/* Sticky Live Canvas */}
      <StickyCanvasShell
        title="তরঙ্গ মেকানিক্স প্রো ক্যানভাস (v = fλ)"
        isFullscreen={isFullscreen}
        onFullscreenChange={setIsFullscreen}
      >
        <WaveSimulationCanvas canvasRef={canvasRef} simState={simState} />
      </StickyCanvasShell>

      {/* 4 Sub-tabs */}
      <div className="glass-card rounded-2xl p-3 sm:p-4">
        <div className="mb-3 flex flex-wrap gap-1.5 border-b border-slate-200/70 pb-2.5 dark:border-white/10">
          {[
            { id: 'basic', label: 'সাধারণ নিয়ন্ত্রণ', icon: Sliders },
            { id: 'advanced', label: 'উচ্চতর পদার্থবিজ্ঞান', icon: Sparkles },
            { id: 'interference', label: 'ব্যতিচার ও উপরিপাতন', icon: Waves },
            { id: 'analytics', label: 'বিশ্লেষণ ও বর্ণালি', icon: Activity },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold transition-all ${
                  active
                    ? 'bg-sky-600 text-white shadow-sm dark:bg-sky-500'
                    : 'glass-pill text-slate-700 hover:bg-white dark:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Sub-Tab 1: Basic Controls */}
        {subTab === 'basic' && (
          <div className="space-y-3.5">
            <div>
              <div className="mb-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                তরঙ্গের ধরন নির্বাচন করুন
              </div>
              <div className="flex flex-wrap gap-1.5">
                {WAVE_TYPES.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setWaveType(w.id)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      waveType === w.id
                        ? 'bg-indigo-600 text-white shadow-xs dark:bg-indigo-500'
                        : 'border border-slate-200/80 bg-white/75 text-slate-700 hover:bg-white dark:border-white/15 dark:bg-slate-800/70 dark:text-slate-200'
                    }`}
                  >
                    {w.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {/* Amplitude */}
              <div className="glass-subtle rounded-xl p-2.5">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">বিস্তার (A)</span>
                  <span className="font-mono font-bold text-sky-700 dark:text-sky-300">
                    {toBengaliNumber(amplitude)} px
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  value={amplitude}
                  onChange={(e) => setAmplitude(Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer accent-sky-600"
                />
              </div>

              {/* Frequency */}
              <div className="glass-subtle rounded-xl p-2.5">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">কম্পাঙ্ক (f)</span>
                  <span className="font-mono font-bold text-sky-700 dark:text-sky-300">
                    {toBengaliNumber(formatNum(frequency, 1))} Hz
                  </span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="8.0"
                  step="0.1"
                  value={frequency}
                  onChange={(e) => setFrequency(Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer accent-sky-600"
                />
              </div>

              {/* Wavelength */}
              <div className="glass-subtle rounded-xl p-2.5">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">তরঙ্গদৈর্ঘ্য (λ)</span>
                  <span className="font-mono font-bold text-purple-700 dark:text-purple-300">
                    {toBengaliNumber(wavelength)} px
                  </span>
                </div>
                <input
                  type="range"
                  min="60"
                  max="400"
                  step="5"
                  value={wavelength}
                  onChange={(e) => setWavelength(Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer accent-purple-600"
                />
              </div>

              {/* Phase */}
              <div className="glass-subtle rounded-xl p-2.5">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">দশা পার্থক্য (φ)</span>
                  <span className="font-mono font-bold text-indigo-700 dark:text-indigo-300">
                    {toBengaliNumber(phaseDeg)}°
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="360"
                  step="5"
                  value={phaseDeg}
                  onChange={(e) => setPhaseDeg(Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer accent-indigo-600"
                />
              </div>

              {/* Animation Speed */}
              <div className="glass-subtle rounded-xl p-2.5">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">অ্যানিমেশন গতি</span>
                  <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                    {toBengaliNumber(formatNum(animSpeed, 1))}x
                  </span>
                </div>
                <input
                  type="range"
                  min="0.2"
                  max="3.0"
                  step="0.1"
                  value={animSpeed}
                  onChange={(e) => setAnimSpeed(Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer accent-emerald-600"
                />
              </div>

              {/* Damping */}
              <div className="glass-subtle rounded-xl p-2.5">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">অবমন্দন গুণাঙ্ক (Damping)</span>
                  <span className="font-mono font-bold text-rose-700 dark:text-rose-300">
                    {toBengaliNumber(formatNum(damping, 3))}
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="0.05"
                  step="0.002"
                  value={damping}
                  onChange={(e) => setDamping(Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer accent-rose-600"
                />
              </div>
            </div>

            {/* Action bar */}
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-sky-700"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{isPlaying ? 'বিরতি' : 'চালু করুন'}</span>
              </button>

              <button
                type="button"
                onClick={handleReset}
                className="glass-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold hover:bg-white dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>রিসেট</span>
              </button>

              <button
                type="button"
                onClick={handleSnapshot}
                className="glass-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold hover:bg-white dark:hover:bg-slate-800"
              >
                <Camera className="h-3.5 w-3.5" />
                <span>স্ন্যাপশট</span>
              </button>

              <button
                type="button"
                onClick={() => setIsFullscreen((f) => !f)}
                className="glass-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold hover:bg-white dark:hover:bg-slate-800"
              >
                {isFullscreen ? (
                  <>
                    <Minimize2 className="h-3.5 w-3.5" />
                    <span>ছোট করুন</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span>ফুলস্ক্রিন</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Sub-Tab 2: Advanced Physics */}
        {subTab === 'advanced' && (
          <div className="space-y-3.5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="glass-subtle rounded-xl p-2.5">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">বিচ্ছুরণ (Dispersion)</span>
                  <span className="font-mono font-bold text-sky-700 dark:text-sky-300">
                    {toBengaliNumber(formatNum(dispersion, 2))}
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={dispersion}
                  onChange={(e) => setDispersion(Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer accent-sky-600"
                />
              </div>

              <div className="glass-subtle rounded-xl p-2.5">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">অরৈখিকতা (Non-linearity)</span>
                  <span className="font-mono font-bold text-indigo-700 dark:text-indigo-300">
                    {toBengaliNumber(formatNum(nonLinearity, 2))}
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={nonLinearity}
                  onChange={(e) => setNonLinearity(Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer accent-indigo-600"
                />
              </div>

              <div className="glass-subtle rounded-xl p-2.5">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">মাধ্যমের ঘনত্ব (Medium Density)</span>
                  <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                    {toBengaliNumber(formatNum(mediumDensity, 2))} kg/m
                  </span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="3.0"
                  step="0.1"
                  value={mediumDensity}
                  onChange={(e) => setMediumDensity(Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer accent-emerald-600"
                />
              </div>

              <div className="glass-subtle rounded-xl p-2.5">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">এনভেলপ প্রস্থ (Envelope Width)</span>
                  <span className="font-mono font-bold text-amber-700 dark:text-amber-300">
                    {toBengaliNumber(envelopeWidth)} px
                  </span>
                </div>
                <input
                  type="range"
                  min="60"
                  max="320"
                  step="10"
                  value={envelopeWidth}
                  onChange={(e) => setEnvelopeWidth(Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer accent-amber-600"
                />
              </div>
            </div>

            {/* 2 Selectors */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="glass-subtle rounded-xl p-2.5">
                <div className="mb-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                  এনভেলপ ধরন
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {ENVELOPE_TYPES.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setEnvelopeType(item.id);
                        if (item.id !== 'none') setShowEnvelope(true);
                      }}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                        envelopeType === item.id
                          ? 'bg-amber-600 text-white'
                          : 'bg-white/80 text-slate-700 dark:bg-slate-800/80 dark:text-slate-200'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="glass-subtle rounded-xl p-2.5">
                <div className="mb-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                  সীমানার ধরন
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {BOUNDARY_TYPES.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setBoundaryType(item.id)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                        boundaryType === item.id
                          ? 'bg-sky-600 text-white'
                          : 'bg-white/80 text-slate-700 dark:bg-slate-800/80 dark:text-slate-200'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 4 Checkboxes */}
            <div className="flex flex-wrap gap-2">
              {[
                { label: 'এনভেলপ দেখান', checked: showEnvelope, toggle: setShowEnvelope },
                { label: 'ফেজর চিত্র দেখান', checked: showPhasor, toggle: setShowPhasor },
                { label: 'সীমানা প্রতিফলন', checked: boundaryReflection, toggle: setBoundaryReflection },
                { label: 'স্থির তরঙ্গ মোড', checked: standingWaveMode, toggle: setStandingWaveMode },
              ].map((chk) => (
                <label
                  key={chk.label}
                  className="glass-subtle inline-flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  <input
                    type="checkbox"
                    checked={chk.checked}
                    onChange={(e) => chk.toggle(e.target.checked)}
                    className="h-4 w-4 rounded accent-sky-600"
                  />
                  <span>{chk.label}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        {/* Sub-Tab 3: Interference & Superposition */}
        {subTab === 'interference' && (
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={addWaveSource}
                disabled={extraSources.length >= 3}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>+ তরঙ্গ উৎস যোগ করুন ({toBengaliNumber(extraSources.length)}/৩)</span>
              </button>

              {extraSources.length > 0 && (
                <button
                  type="button"
                  onClick={() => setExtraSources([])}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300/70 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>সব উৎস মুছুন</span>
                </button>
              )}
            </div>

            {extraSources.length > 0 && (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {extraSources.map((src, idx) => (
                  <div key={src.id} className="glass-subtle rounded-xl p-2.5">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: SOURCE_COLORS[idx % SOURCE_COLORS.length] }}
                        />
                        {src.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeSource(src.id)}
                        className="text-xs font-semibold text-rose-600 hover:underline dark:text-rose-400"
                      >
                        মুছুন
                      </button>
                    </div>
                    <div className="space-y-2 text-[11px]">
                      <div>
                        <div className="flex justify-between">
                          <span>কম্পাঙ্ক (f)</span>
                          <span className="font-mono font-bold">{toBengaliNumber(src.f)} Hz</span>
                        </div>
                        <input
                          type="range"
                          min="0.5"
                          max="8.0"
                          step="0.1"
                          value={src.f}
                          onChange={(e) => updateSource(src.id, 'f', Number(e.target.value))}
                          className="h-1.5 w-full accent-emerald-600"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between">
                          <span>বিস্তার (A)</span>
                          <span className="font-mono font-bold">{toBengaliNumber(src.A)} px</span>
                        </div>
                        <input
                          type="range"
                          min="5"
                          max="90"
                          step="1"
                          value={src.A}
                          onChange={(e) => updateSource(src.id, 'A', Number(e.target.value))}
                          className="h-1.5 w-full accent-emerald-600"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between">
                          <span>দশা (φ)</span>
                          <span className="font-mono font-bold">{toBengaliNumber(src.phiDeg)}°</span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="360"
                          step="10"
                          value={src.phiDeg}
                          onChange={(e) => updateSource(src.id, 'phiDeg', Number(e.target.value))}
                          className="h-1.5 w-full accent-emerald-600"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="glass-subtle rounded-xl p-2.5">
              <div className="mb-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                উপরিযোজনা ও ব্যতিচার মোড
              </div>
              <div className="flex flex-wrap gap-1.5">
                {SUPERPOSITION_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSuperpositionMode(m.id)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      superpositionMode === m.id
                        ? 'bg-indigo-600 text-white'
                        : 'bg-white/80 text-slate-700 dark:bg-slate-800/80 dark:text-slate-200'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <label className="glass-subtle inline-flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={showCombined}
                  onChange={(e) => setShowCombined(e.target.checked)}
                  className="h-4 w-4 rounded accent-sky-600"
                />
                <span>সম্মিলিত তরঙ্গ দেখান</span>
              </label>

              <label className="glass-subtle inline-flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={showIndividual}
                  onChange={(e) => setShowIndividual(e.target.checked)}
                  className="h-4 w-4 rounded accent-sky-600"
                />
                <span>আলাদা তরঙ্গগুলো দেখান</span>
              </label>
            </div>
          </div>
        )}

        {/* Sub-Tab 4: Analytics & Spectrum */}
        {subTab === 'analytics' && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {[
                { label: 'কম্পাঙ্ক বর্ণালি (FFT)', checked: showFFT, toggle: setShowFFT },
                { label: 'শক্তি বণ্টন', checked: showEnergyDist, toggle: setShowEnergyDist },
                { label: 'দশা ক্ষেত্র (Phase Space)', checked: showPhaseSpace, toggle: setShowPhaseSpace },
              ].map((chk) => (
                <label
                  key={chk.label}
                  className="glass-subtle inline-flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  <input
                    type="checkbox"
                    checked={chk.checked}
                    onChange={(e) => chk.toggle(e.target.checked)}
                    className="h-4 w-4 rounded accent-sky-600"
                  />
                  <span>{chk.label}</span>
                </label>
              ))}
            </div>
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">
              কম্পাঙ্ক বর্ণালি (FFT) বা দশা ক্ষেত্র চালু করলে ক্যানভাসের ঠিক নিচেই রিয়েল-টাইম হারমোনিক গ্রাফ ও দশা-বৃত্ত দেখা যাবে। শক্তি বণ্টন চালু করলে তরঙ্গের নিচে গতিশক্তি ও বিভবশক্তির উজ্জ্বল স্তর প্রদর্শিত হবে।
            </p>
          </div>
        )}
      </div>

      {/* Live KaTeX Wave Equation */}
      <div className="glass-card rounded-2xl p-3 sm:p-4">
        <div className="mb-1.5 text-xs font-bold text-slate-900 dark:text-white">
          তাৎক্ষণিক তরঙ্গ সমীকরণ (Live Wave Equation)
        </div>
        <div className="glass-subtle overflow-x-auto rounded-xl px-3 py-2.5 text-slate-900 dark:text-slate-100">
          <FormulaRenderer latex={liveEquationLatex} className="text-sm sm:text-base" />
        </div>
      </div>

      {/* 6 Wave Property Cards */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        <div className="glass-card rounded-xl p-3">
          <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
            তরঙ্গ বেগ (v = fλ)
          </div>
          <div className="mt-1 font-mono text-base font-bold text-sky-700 dark:text-sky-300">
            {toBengaliNumber(formatNum(waveVelocity, 1))} px/s
          </div>
        </div>

        <div className="glass-card rounded-xl p-3">
          <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
            পর্যায়কাল (T = 1/f)
          </div>
          <div className="mt-1 font-mono text-base font-bold text-indigo-700 dark:text-indigo-300">
            {toBengaliNumber(formatNum(periodT, 3))} s
          </div>
        </div>

        <div className="glass-card rounded-xl p-3">
          <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
            কৌণিক কম্পাঙ্ক (ω)
          </div>
          <div className="mt-1 font-mono text-base font-bold text-emerald-700 dark:text-emerald-300">
            {toBengaliNumber(formatNum(omega, 2))} rad/s
          </div>
        </div>

        <div className="glass-card rounded-xl p-3">
          <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
            তরঙ্গ সংখ্যা (k = 2π/λ)
          </div>
          <div className="mt-1 font-mono text-base font-bold text-purple-700 dark:text-purple-300">
            {toBengaliNumber(formatNum(kNumber, 4))} rad/px
          </div>
        </div>

        <div className="glass-card rounded-xl p-3">
          <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
            তরঙ্গ শক্তি (E)
          </div>
          <div className="mt-1 font-mono text-base font-bold text-amber-700 dark:text-amber-300">
            {toBengaliNumber(formatNum(energyE, 2))} J/m
          </div>
        </div>

        <div className="glass-card rounded-xl p-3">
          <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
            সঞ্চালিত ক্ষমতা (P)
          </div>
          <div className="mt-1 font-mono text-base font-bold text-rose-700 dark:text-rose-300">
            {toBengaliNumber(formatNum(powerP, 2))} W
          </div>
        </div>
      </div>
    </div>
  );
}

function DerivationTab() {
  const steps = [
    {
      title: '১. সরল ছন্দিত স্পন্দন থেকে কণার সরণ',
      desc: 'উৎস বিন্দুতে (x = 0) কোনো কণা ω কৌণিক কম্পাঙ্কে স্পন্দিত হলে t সময়ে তার সরণ হয়:',
      latex: 'y(0, t) = A\\sin(\\omega t + \\phi)',
    },
    {
      title: '২. স্থানিক দশা ও অগ্রগামী তরঙ্গ সমীকরণ',
      desc: 'তরঙ্গ বেগ v হলে x দূরত্বে কম্পন পৌঁছাতে t₀ = x/v সময় লাগে। তাই x অবস্থানের কণার দশা t₀ পরিমাণ পিছিয়ে থাকে:',
      latex: 'y(x, t) = A\\sin\\left[\\omega\\left(t - \\frac{x}{v}\\right) + \\phi\\right] = A\\sin(kx - \\omega t + \\phi)',
    },
    {
      title: '৩. তরঙ্গ সংখ্যা (k) ও কৌণিক কম্পাঙ্ক (ω)',
      desc: 'একটি পূর্ণ তরঙ্গদৈর্ঘ্য λ দূরত্বে দশা পরিবর্তন হয় 2π এবং এক পর্যায়কাল T সময়ে দশা পরিবর্তন হয় 2π:',
      latex: 'k = \\frac{2\\pi}{\\lambda} \\quad \\text{এবং} \\quad \\omega = \\frac{2\\pi}{T} = 2\\pi f',
    },
    {
      title: '৪. তরঙ্গ বেগ, কম্পাঙ্ক ও তরঙ্গদৈর্ঘ্যের সম্পর্ক (v = fλ)',
      desc: 'ধ্রুব দশা (kx − ωt = ধ্রুবক) ব্যবকলন করলে তরঙ্গের দশা বেগ (Phase Velocity) পাওয়া যায়:',
      latex: 'v = \\frac{dx}{dt} = \\frac{\\omega}{k} = \\frac{2\\pi f}{2\\pi / \\lambda} = f\\lambda',
    },
    {
      title: '৫. তরঙ্গের শক্তি ও সঞ্চালিত গড় ক্ষমতা',
      desc: 'মাধ্যমের রৈখিক ঘনত্ব μ হলে প্রতি একক দৈর্ঘ্যে তরঙ্গ শক্তি ও তরঙ্গ প্রবাহের গড় ক্ষমতা বিস্তার A-এর বর্গের সমানুপাতিক:',
      latex: 'E = \\frac{1}{2}m\\omega^2 A^2 \\quad | \\quad P = \\frac{1}{2}\\mu v \\omega^2 A^2',
    },
  ];

  return (
    <div className="space-y-3">
      {steps.map((step) => (
        <div key={step.title} className="glass-card rounded-2xl p-3.5 sm:p-4">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">{step.title}</h4>
          <p className="mt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
            {step.desc}
          </p>
          <div className="glass-subtle mt-2.5 overflow-x-auto rounded-xl px-3 py-2 text-slate-900 dark:text-slate-100">
            <FormulaRenderer latex={step.latex} className="text-sm sm:text-base" />
          </div>
        </div>
      ))}
    </div>
  );
}

function WhyHowTab() {
  const [openIndex, setOpenIndex] = useState(0);

  const items = [
    {
      q: 'বর্গ ও ত্রিভুজ তরঙ্গে কেন একাধিক হারমোনিক থাকে?',
      a: 'ফুরিয়ার উপপাদ্য (Fourier Theorem) অনুসারে, যেকোনো পর্যাবৃত্ত জটিল তরঙ্গকে অসংখ্য সরল সাইন তরঙ্গের সমষ্টি হিসেবে লেখা যায়। বর্গ তরঙ্গে খাড়া ঢাল ও সমতল চূড়া তৈরি করতে মূল কম্পাঙ্ক f ছাড়াও ৩f, ৫f, ৭f ইত্যাদি বিজোড় হারমোনিক যোগ হয়। ত্রিভুজ তরঙ্গ তুলনামূলক মসৃণ হওয়ায় এর উচ্চতর হারমোনিকগুলোর বিস্তার 1/n² হারে দ্রুত কমে যায়।',
    },
    {
      q: 'দশা পার্থক্য ও বিট কীভাবে সৃষ্টি হয়?',
      a: 'দুটি তরঙ্গের শীর্ষ (Crest) একসাথে মিলিত হলে (দশা পার্থক্য φ = 0°, 360°) বিস্তার যোগ হয়ে গঠনমূলক ব্যতিচার তৈরি হয়। আর একটির শীর্ষ অপরটির খাদের ওপর পড়লে (φ = 180°) তারা পরস্পরকে নাকচ করে ধ্বংসাত্মক ব্যতিচার ঘটায়। সামান্য ভিন্ন কম্পাঙ্কের (f₁ ও f₂) দুটি তরঙ্গ একসাথে চললে পর্যায়ক্রমে গঠনমূলক ও ধ্বংসাত্মক অবস্থা ঘুরে আসে—যাকে বিট (Beat, f_beat = |f₁ − f₂|) বলে।',
    },
    {
      q: 'ফেজর ডায়াগ্রাম কী এবং এটি কীভাবে তরঙ্গকে সহজ করে?',
      a: 'ফেজর (Phasor) হলো এমন একটি ঘূর্ণায়মান ভেক্টর যার দৈর্ঘ্য তরঙ্গের বিস্তার A-এর সমান এবং এটি ω কৌণিক বেগে বৃত্তাকার পথে ঘোরে। এই ঘূর্ণায়মান ভেক্টরের Y-অক্ষের ওপর অভিক্ষেপ (Projection) হুবহু সরল ছন্দিত তরঙ্গ y = A sin(ωt + φ) তৈরি করে। ফলে জটিল ত্রিকোণমিতিক যোগের বদলে ভেক্টর যোগ করে সহজেই লব্ধি বিস্তার ও দশা বের করা যায়।',
    },
  ];

  return (
    <div className="space-y-2.5">
      {items.map((item, idx) => {
        const isOpen = openIndex === idx;
        return (
          <div key={item.q} className="glass-card overflow-hidden rounded-2xl">
            <button
              type="button"
              onClick={() => setOpenIndex(isOpen ? -1 : idx)}
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
            >
              <span className="text-sm font-bold text-slate-900 dark:text-white">{item.q}</span>
              {isOpen ? (
                <ChevronDown className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
              ) : (
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" />
              )}
            </button>
            {isOpen && (
              <div className="border-t border-slate-200/70 px-4 py-3 text-sm leading-relaxed text-slate-700 dark:border-white/10 dark:text-slate-200">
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
  const [freq, setFreq] = useState(2.0);
  const [lambdaPx, setLambdaPx] = useState(160);
  const [rows, setRows] = useState([
    { id: 1, f: 1.5, lambda: 200, v: 300 },
    { id: 2, f: 2.5, lambda: 140, v: 350 },
  ]);

  const currentV = freq * lambdaPx;
  const activeStep = rows.length < 3 ? 1 : rows.length < 5 ? 2 : 3;

  const takeReading = () => {
    setRows((prev) => [
      ...prev,
      {
        id: Date.now(),
        f: freq,
        lambda: lambdaPx,
        v: Number((freq * lambdaPx).toFixed(1)),
      },
    ]);
  };

  // SVG plot (f vs v)
  const svgW = 460;
  const svgH = 210;
  const padL = 48;
  const padR = 16;
  const padT = 16;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const maxF = 7;
  const maxV = Math.max(1000, ...rows.map((r) => r.v * 1.15), currentV * 1.1);
  const mapX = (fVal) => padL + (Math.min(maxF, fVal) / maxF) * plotW;
  const mapY = (vVal) => padT + plotH - (Math.min(maxV, vVal) / maxV) * plotH;

  const sortedRows = [...rows].sort((a, b) => a.f - b.f);

  return (
    <div className="space-y-3.5">
      <PracticalStepHeader
        step={activeStep}
        totalSteps={3}
        title={
          activeStep === 1
            ? 'ধাপ ১: কম্পাঙ্ক (f) ও তরঙ্গদৈর্ঘ্য (λ) পরিবর্তন করে রিডিং সংগ্রহ করো'
            : activeStep === 2
              ? 'ধাপ ২: আরও ২টি ভিন্ন (f, λ) মানের জন্য "রিডিং নিন" চাপো'
              : 'ধাপ ৩: সারণি ও গ্রাফ থেকে v = fλ সম্পর্ক যাচাই সম্পন্ন হয়েছে!'
        }
      />

      <div className="glass-card rounded-2xl p-3 sm:p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="glass-subtle rounded-xl p-2.5">
            <div className="mb-1 flex justify-between text-xs">
              <span className="font-semibold text-slate-800 dark:text-slate-200">কম্পাঙ্ক (f)</span>
              <span className="font-mono font-bold text-sky-700 dark:text-sky-300">
                {toBengaliNumber(formatNum(freq, 1))} Hz
              </span>
            </div>
            <input
              type="range"
              min="0.5"
              max="6.5"
              step="0.5"
              value={freq}
              onChange={(e) => setFreq(Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer accent-sky-600"
            />
          </div>

          <div className="glass-subtle rounded-xl p-2.5">
            <div className="mb-1 flex justify-between text-xs">
              <span className="font-semibold text-slate-800 dark:text-slate-200">তরঙ্গদৈর্ঘ্য (λ)</span>
              <span className="font-mono font-bold text-purple-700 dark:text-purple-300">
                {toBengaliNumber(lambdaPx)} px
              </span>
            </div>
            <input
              type="range"
              min="80"
              max="320"
              step="20"
              value={lambdaPx}
              onChange={(e) => setLambdaPx(Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer accent-purple-600"
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="glass-pill rounded-xl px-3 py-1.5 text-xs font-bold">
            তাৎক্ষণিক বেগ: v = fλ = {toBengaliNumber(formatNum(currentV, 1))} px/s
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={takeReading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-sky-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>রিডিং নিন</span>
            </button>
            <button
              type="button"
              onClick={() => setRows([])}
              className="glass-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-rose-700 dark:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>মুছুন</span>
            </button>
          </div>
        </div>
      </div>

      {/* Data Table */}
      <div className="glass-card overflow-x-auto rounded-2xl p-3 sm:p-4">
        <h4 className="mb-2 text-xs font-bold text-slate-900 dark:text-white">
          পর্যবেক্ষণ সারণি (Observation Table)
        </h4>
        <table className="w-full min-w-[360px] text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-slate-600 dark:border-white/15 dark:text-slate-300">
              <th className="px-2 py-1.5 font-bold">ক্রমিক</th>
              <th className="px-2 py-1.5 font-bold">কম্পাঙ্ক f (Hz)</th>
              <th className="px-2 py-1.5 font-bold">তরঙ্গদৈর্ঘ্য λ (px)</th>
              <th className="px-2 py-1.5 font-bold">তরঙ্গ বেগ v = fλ (px/s)</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-2 py-4 text-center text-slate-500">
                  নতুন রিডিং যোগ করতে উপরে &ldquo;রিডিং নিন&rdquo; বাটনে চাপো।
                </td>
              </tr>
            ) : (
              rows.map((r, i) => (
                <tr
                  key={r.id}
                  className="border-b border-slate-100 last:border-0 dark:border-white/5"
                >
                  <td className="px-2 py-1.5 font-mono">{toBengaliNumber(i + 1)}</td>
                  <td className="px-2 py-1.5 font-mono font-semibold">
                    {toBengaliNumber(formatNum(r.f, 1))}
                  </td>
                  <td className="px-2 py-1.5 font-mono font-semibold">
                    {toBengaliNumber(r.lambda)}
                  </td>
                  <td className="px-2 py-1.5 font-mono font-bold text-sky-700 dark:text-sky-300">
                    {toBengaliNumber(formatNum(r.v, 1))}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Live SVG Graph */}
      <div className="glass-card rounded-2xl p-3 sm:p-4">
        <h4 className="mb-2 text-xs font-bold text-slate-900 dark:text-white">
          কম্পাঙ্ক (f) বনাম তরঙ্গ বেগ (v) গ্রাফ (বর্তমান λ = {toBengaliNumber(lambdaPx)} px রেফারেন্স রেখাসহ)
        </h4>
        <div className="overflow-x-auto">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="h-auto w-full max-w-xl rounded-xl border border-slate-200/70 bg-white/60 dark:border-white/10 dark:bg-slate-950/60"
          >
            {/* Grid */}
            {[0.25, 0.5, 0.75, 1].map((frac) => (
              <line
                key={frac}
                x1={padL}
                y1={padT + plotH * (1 - frac)}
                x2={padL + plotW}
                y2={padT + plotH * (1 - frac)}
                stroke={isDark ? 'rgba(148,163,184,0.18)' : 'rgba(15,23,42,0.12)'}
                strokeDasharray="3 3"
              />
            ))}
            {/* Axes */}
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
            {/* Reference line for current wavelength */}
            <line
              x1={mapX(0)}
              y1={mapY(0)}
              x2={mapX(maxF)}
              y2={mapY(maxF * lambdaPx)}
              stroke="#f59e0b"
              strokeWidth="1.8"
              strokeDasharray="5 4"
            />
            {sortedRows.length >= 2 && (
              <polyline
                fill="none"
                stroke={isDark ? '#38bdf8' : '#0284c7'}
                strokeWidth="2"
                points={sortedRows.map((r) => `${mapX(r.f)},${mapY(r.v)}`).join(' ')}
              />
            )}
            {sortedRows.map((r) => (
              <circle
                key={r.id}
                cx={mapX(r.f)}
                cy={mapY(r.v)}
                r="4.5"
                fill={isDark ? '#38bdf8' : '#0284c7'}
                stroke={isDark ? '#0f172a' : '#ffffff'}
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
              কম্পাঙ্ক f (Hz)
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
              বেগ v (px/s)
            </text>
          </svg>
        </div>
      </div>
    </div>
  );
}

function ApplicationTab() {
  const cards = [
    {
      title: 'ডিজিটাল অসিলোস্কোপ (Oscilloscope)',
      subtitle: 'ইলেকট্রনিক্স ও সিগন্যাল ল্যাব',
      icon: Cpu,
      accentBg: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'ইলেকট্রনিক সার্কিটের অদৃশ্য ভোল্টেজ ও কারেন্টের পরিবর্তনকে পর্দায় জীবন্ত তরঙ্গ আকারে দেখায়। গ্রাফ-পেপার গ্রিড থেকে ভোল্টেজ বিস্তার, পর্যায়কাল (T) ও কম্পাঙ্ক (f) পরিমাপ করা হয়।',
      tag: 'f = 1 / T',
    },
    {
      title: 'মিউজিক সিন্থেসাইজার ও সাউন্ড ইঞ্জিনিয়ারিং',
      subtitle: 'অ্যাকুস্টিক্স ও সংগীত প্রযুক্তি',
      icon: Music,
      accentBg: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'সাইন, বর্গ, ত্রিভুজ এবং করাত-দাঁত তরঙ্গের উপরিপাতন ও এনভেলপ (ADSR) নিয়ন্ত্রণ করে পিয়ানো, ভায়োলিন কিংবা ইলেকট্রনিক বাদ্যযন্ত্রের বৈচিত্র্যময় সুর তৈরি করা হয়।',
      tag: 'হারমোনিক ও টিম্বার সংশ্লেষণ',
    },
    {
      title: 'ফাইবার-অপটিক ও ৫জি সিগন্যাল',
      subtitle: 'আধুনিক টেলিযোগাযোগ',
      icon: Radio,
      accentBg: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300',
      desc: 'গিগাহার্টজ ও টেরাহার্টজ কম্পাঙ্কের বাহক তরঙ্গের (Carrier Wave) বিস্তার এবং দশা মডিউলেট করে আলোর গতিতে বিপুল পরিমাণ ডিজিটাল ডেটা পরিবহন করা হয়।',
      tag: 'c = fλ ≈ 3 × 10⁸ m/s',
    },
  ];

  return (
    <div className="grid gap-3.5 md:grid-cols-3">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <div key={c.title} className="glass-card flex flex-col rounded-2xl p-3.5 sm:p-4">
            <div className="mb-3 flex items-center gap-2.5">
              <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${c.accentBg}`}>
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">{c.title}</h4>
                <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  {c.subtitle}
                </p>
              </div>
            </div>
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">{c.desc}</p>
            <div className="mt-auto pt-3">
              <div className="glass-subtle rounded-lg px-3 py-1.5 font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
                {c.tag}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function WaveMechanicsProLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
