import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Car,
  ChevronDown,
  ChevronRight,
  Factory,
  Flame,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Snowflake,
  Trash2,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { toBengaliNumber } from '../data/subjects';

const R_GAS = 8.314; // J/(mol·K)
const GAMMA = 1.4; // Diatomic ideal gas
const MOLES = 1.0;
const V1_L = 1.0; // Base volume in Liters (1 L = 0.001 m³)
const ISO_RATIO = 2.2; // V2 / V1 isothermal expansion ratio

const STROKES = [
  {
    id: 0,
    num: '১',
    name: 'সমোষ্ণ প্রসারণ (তাপ গ্রহণ Q₁)',
    short: 'A → B: সমোষ্ণ প্রসারণ',
    color: '#ef4444',
    bgClass: 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/35 dark:text-rose-300',
    desc: 'উত্তপ্ত উৎস (T₁) থেকে Q₁ তাপ গ্রহণ করে গ্যাস সম-তাপমাত্রায় প্রসারিত হয় ও বাহ্যিক কাজ করে।',
  },
  {
    id: 1,
    num: '২',
    name: 'রুদ্ধতাপীয় প্রসারণ (T₁ → T₂)',
    short: 'B → C: রুদ্ধতাপীয় প্রসারণ',
    color: '#f59e0b',
    bgClass: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/35 dark:text-amber-300',
    desc: 'অন্তরক প্লেটের ওপর গ্যাস তাপ বিনিময় ছাড়াই (ΔQ = 0) প্রসারিত হয়ে শীতল হয় (T₁ → T₂)।',
  },
  {
    id: 2,
    num: '৩',
    name: 'সমোষ্ণ সংকোচন (তাপ বর্জন Q₂)',
    short: 'C → D: সমোষ্ণ সংকোচন',
    color: '#3b82f6',
    bgClass: 'border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-800/60 dark:bg-blue-950/35 dark:text-blue-300',
    desc: 'শীতল গ্রাহকে (T₂) Q₂ তাপ বর্জন করে গ্যাস সম-তাপমাত্রায় সংকুচিত হয়।',
  },
  {
    id: 3,
    num: '৪',
    name: 'রুদ্ধতাপীয় সংকোচন (T₂ → T₁)',
    short: 'D → A: রুদ্ধতাপীয় সংকোচন',
    color: '#8b5cf6',
    bgClass: 'border-violet-200 bg-violet-50 text-violet-800 dark:border-violet-800/60 dark:bg-violet-950/35 dark:text-violet-300',
    desc: 'অন্তরক প্লেটের ওপর তাপ বিনিময় ছাড়াই সংকুচিত হয়ে গ্যাস পুনরায় T₁ তাপমাত্রায় ফিরে আসে।',
  },
];

function formatNum(value, decimals = 1) {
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
 * Exact ideal-gas Carnot state coordinates (V in L, P in kPa).
 */
function computeCarnotCycle(T1, T2) {
  const safeT2 = Math.min(T2, T1 - 20);
  const ratioAdiab = Math.pow(T1 / safeT2, 1 / (GAMMA - 1));

  const V1 = V1_L;
  const V2 = V1 * ISO_RATIO;
  const V3 = V2 * ratioAdiab;
  const V4 = V1 * ratioAdiab;

  // Since P = nRT / V with V in Liters and R in J/(mol·K), P is directly in kPa!
  const P1 = (MOLES * R_GAS * T1) / V1;
  const P2 = (MOLES * R_GAS * T1) / V2;
  const P3 = (MOLES * R_GAS * safeT2) / V3;
  const P4 = (MOLES * R_GAS * safeT2) / V4;

  const Q1 = MOLES * R_GAS * T1 * Math.log(ISO_RATIO); // J
  const Q2 = MOLES * R_GAS * safeT2 * Math.log(ISO_RATIO); // J
  const W = Q1 - Q2; // J
  const efficiencyPct = (1 - safeT2 / T1) * 100;

  return {
    T1,
    T2: safeT2,
    V1,
    V2,
    V3,
    V4,
    P1,
    P2,
    P3,
    P4,
    Q1,
    Q2,
    W,
    efficiencyPct,
  };
}

/**
 * Evaluates (V, P, T, strokeIdx) for a normalized cycle parameter u ∈ [0, 4).
 */
function sampleCarnotState(cycle, uRaw) {
  const u = ((uRaw % 4) + 4) % 4;
  const strokeIdx = Math.floor(u);
  const f = u - strokeIdx;

  if (strokeIdx === 0) {
    // A -> B: Isothermal expansion at T1
    const V = cycle.V1 + f * (cycle.V2 - cycle.V1);
    const P = (MOLES * R_GAS * cycle.T1) / V;
    return { V, P, T: cycle.T1, strokeIdx };
  }
  if (strokeIdx === 1) {
    // B -> C: Adiabatic expansion T1 -> T2
    const V = cycle.V2 + f * (cycle.V3 - cycle.V2);
    const T = cycle.T1 * Math.pow(cycle.V2 / V, GAMMA - 1);
    const P = (MOLES * R_GAS * T) / V;
    return { V, P, T, strokeIdx };
  }
  if (strokeIdx === 2) {
    // C -> D: Isothermal compression at T2
    const V = cycle.V3 + f * (cycle.V4 - cycle.V3);
    const P = (MOLES * R_GAS * cycle.T2) / V;
    return { V, P, T: cycle.T2, strokeIdx };
  }
  // D -> A: Adiabatic compression T2 -> T1
  const V = cycle.V4 + f * (cycle.V1 - cycle.V4);
  const T = cycle.T2 * Math.pow(cycle.V4 / V, GAMMA - 1);
  const P = (MOLES * R_GAS * T) / V;
  return { V, P, T, strokeIdx };
}

function lerpColor(tNorm) {
  // tNorm: 0 (cool blue) -> 1 (hot red-orange)
  const c = Math.max(0, Math.min(1, tNorm));
  const r = Math.round(59 + c * (239 - 59));
  const g = Math.round(130 + (1 - Math.abs(c - 0.5) * 2) * 35 - c * 40);
  const b = Math.round(246 - c * (246 - 68));
  return `rgb(${r}, ${g}, ${b})`;
}

// Deterministic gas molecules normalized in [0.06, 0.94]
const INIT_MOLECULES = Array.from({ length: 26 }, (_, i) => ({
  x: 0.1 + ((i * 37.3) % 80) / 100,
  y: 0.12 + ((i * 53.7) % 76) / 100,
  vx: Math.cos(i * 1.91) * 0.55,
  vy: Math.sin(i * 1.91) * 0.55,
}));

function SimulationTab() {
  const isDark = useIsDarkMode();
  const canvasRef = useRef(null);
  const wrapperRef = useRef(null);

  const [T1, setT1] = useState(700);
  const [T2, setT2] = useState(300);
  const [isPlaying, setIsPlaying] = useState(true);
  const [activeStroke, setActiveStroke] = useState(0);
  const [liveT, setLiveT] = useState(700);

  const cycle = useMemo(() => computeCarnotCycle(T1, T2), [T1, T2]);

  const simRef = useRef({
    u: 0,
    molecules: INIT_MOLECULES.map((m) => ({ ...m })),
    isPlaying: true,
    isDark: false,
    cycle,
    lastStroke: 0,
    lastUiTs: 0,
  });

  simRef.current.isPlaying = isPlaying;
  simRef.current.isDark = isDark;
  simRef.current.cycle = cycle;

  const jumpToStroke = (strokeIdx) => {
    simRef.current.u = strokeIdx + 0.05;
    simRef.current.lastStroke = strokeIdx;
    setActiveStroke(strokeIdx);
  };

  const handleReset = () => {
    simRef.current.u = 0;
    simRef.current.lastStroke = 0;
    simRef.current.molecules = INIT_MOLECULES.map((m) => ({ ...m }));
    setActiveStroke(0);
    setLiveT(cycle.T1);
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
      const nextHeight = nextWidth < 580 ? 520 : 350;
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

    const drawHeatArrow = (x, y, dirUp, color, phase) => {
      const wobble = Math.sin(phase * 6) * 3;
      const yTop = y - 12 + wobble;
      const yBot = y + 12 + wobble;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, yBot);
      ctx.lineTo(x, yTop);
      ctx.stroke();

      const tipY = dirUp ? yTop - 3 : yBot + 3;
      const baseY = dirUp ? yTop + 6 : yBot - 6;
      ctx.beginPath();
      ctx.moveTo(x, tipY);
      ctx.lineTo(x - 5, baseY);
      ctx.lineTo(x + 5, baseY);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const draw = (ts) => {
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;
      const st = simRef.current;
      const c = st.cycle;

      if (st.isPlaying) {
        // 1 full 4-stroke cycle every ~9.5 seconds
        st.u = (st.u + dt * 0.42) % 4;
      }

      const sample = sampleCarnotState(c, st.u);
      const tNorm = Math.max(0, Math.min(1, (sample.T - 150) / (1000 - 150)));
      const gasColor = lerpColor(tNorm);

      // Update UI stroke badge & temperature smoothly
      if (sample.strokeIdx !== st.lastStroke) {
        st.lastStroke = sample.strokeIdx;
        setActiveStroke(sample.strokeIdx);
      }
      if (ts - st.lastUiTs > 90) {
        st.lastUiTs = ts;
        setLiveT(sample.T);
      }

      // Advance gas molecules (speed proportional to √T)
      const speedFactor = 0.5 + Math.sqrt(Math.max(150, sample.T) / 300) * 0.85;
      if (st.isPlaying) {
        for (let i = 0; i < st.molecules.length; i++) {
          const m = st.molecules[i];
          m.x += m.vx * speedFactor * dt;
          m.y += m.vy * speedFactor * dt;
          if (m.x < 0.06) {
            m.x = 0.06;
            m.vx = Math.abs(m.vx);
          } else if (m.x > 0.94) {
            m.x = 0.94;
            m.vx = -Math.abs(m.vx);
          }
          if (m.y < 0.08) {
            m.y = 0.08;
            m.vy = Math.abs(m.vy);
          } else if (m.y > 0.92) {
            m.y = 0.92;
            m.vy = -Math.abs(m.vy);
          }
        }
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Background
      ctx.fillStyle = st.isDark ? '#0b1220' : '#f8fafc';
      ctx.fillRect(0, 0, width, height);

      const isStacked = width < 580;

      // Zone rectangles
      const cylZone = isStacked
        ? { x: 16, y: 12, w: width - 32, h: 240 }
        : { x: 14, y: 14, w: width * 0.42 - 18, h: height - 28 };

      const graphZone = isStacked
        ? { x: 16, y: 266, w: width - 32, h: height - 280 }
        : { x: width * 0.42 + 8, y: 14, w: width * 0.58 - 22, h: height - 28 };

      // ─────────── (a) CARNOT CYLINDER & PISTON ───────────
      ctx.save();
      ctx.fillStyle = st.isDark ? '#111c30' : '#ffffff';
      ctx.strokeStyle = st.isDark ? '#334155' : '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(cylZone.x, cylZone.y, cylZone.w, cylZone.h, 12);
      ctx.fill();
      ctx.stroke();

      // Title
      ctx.fillStyle = st.isDark ? '#e2e8f0' : '#0f172a';
      ctx.font = '700 12px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('কার্নো সিলিন্ডার ও পিস্টন', cylZone.x + cylZone.w / 2, cylZone.y + 18);

      const cylW = Math.min(138, cylZone.w * 0.56);
      const cylX = cylZone.x + (cylZone.w - cylW) / 2;
      const baseTopY = cylZone.y + cylZone.h - 46;
      const chamberMaxH = Math.max(88, cylZone.h - 102);

      // Map instantaneous V cleanly to piston chamber height
      const vNorm = Math.max(0, Math.min(1, (sample.V - c.V1) / Math.max(0.01, c.V3 - c.V1)));
      const chamberH = chamberMaxH * (0.24 + vNorm * 0.72);
      const pistonY = baseTopY - chamberH;

      // Gas glow chamber fill
      ctx.fillStyle = st.isDark ? `rgba(${tNorm > 0.5 ? '239,68,68' : '59,130,246'}, 0.16)` : `rgba(${tNorm > 0.5 ? '249,115,22' : '14,165,233'}, 0.16)`;
      ctx.fillRect(cylX + 4, pistonY, cylW - 8, chamberH);

      // Gas molecules inside chamber
      for (let i = 0; i < st.molecules.length; i++) {
        const m = st.molecules[i];
        const mx = cylX + 8 + m.x * (cylW - 16);
        const my = pistonY + 6 + m.y * Math.max(8, chamberH - 12);
        ctx.fillStyle = gasColor;
        ctx.beginPath();
        ctx.arc(mx, my, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Cylinder insulated side walls
      ctx.fillStyle = st.isDark ? '#475569' : '#64748b';
      ctx.fillRect(cylX - 6, baseTopY - chamberMaxH - 10, 6, chamberMaxH + 10);
      ctx.fillRect(cylX + cylW, baseTopY - chamberMaxH - 10, 6, chamberMaxH + 10);

      // Conductive thin bottom wall
      ctx.fillStyle = st.isDark ? '#94a3b8' : '#334155';
      ctx.fillRect(cylX - 6, baseTopY, cylW + 12, 4);

      // Piston head & rod
      ctx.fillStyle = st.isDark ? '#cbd5e1' : '#334155';
      ctx.fillRect(cylX + 2, pistonY - 11, cylW - 4, 11);
      ctx.fillStyle = st.isDark ? '#94a3b8' : '#64748b';
      ctx.fillRect(cylX + cylW / 2 - 5, cylZone.y + 28, 10, Math.max(8, pistonY - 11 - (cylZone.y + 28)));

      // Instantaneous gas temperature readout inside chamber
      ctx.fillStyle = st.isDark ? '#f8fafc' : '#0f172a';
      ctx.font = '700 10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`T = ${Math.round(sample.T)} K`, cylX + cylW / 2, baseTopY - 8);

      // Reservoir base pad (switches according to stroke!)
      const padY = baseTopY + 6;
      const padH = 26;
      let padColor = '#475569';
      let padLabel = 'অন্তরক প্লেট (ΔQ = 0)';
      if (sample.strokeIdx === 0) {
        padColor = '#dc2626';
        padLabel = `উৎস T₁ = ${c.T1} K (+Q₁)`;
      } else if (sample.strokeIdx === 2) {
        padColor = '#2563eb';
        padLabel = `গ্রাহক T₂ = ${c.T2} K (−Q₂)`;
      }
      ctx.fillStyle = padColor;
      ctx.beginPath();
      ctx.roundRect(cylX - 10, padY, cylW + 20, padH, 6);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 10px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(padLabel, cylX + cylW / 2, padY + padH / 2 + 0.5);

      // Dynamic Q1 entering or Q2 leaving arrows
      const arrowPhase = ts / 1000;
      if (sample.strokeIdx === 0) {
        drawHeatArrow(cylX + cylW * 0.25, baseTopY + 4, true, '#ef4444', arrowPhase);
        drawHeatArrow(cylX + cylW * 0.5, baseTopY + 4, true, '#ef4444', arrowPhase + 0.4);
        drawHeatArrow(cylX + cylW * 0.75, baseTopY + 4, true, '#ef4444', arrowPhase + 0.8);
      } else if (sample.strokeIdx === 2) {
        drawHeatArrow(cylX + cylW * 0.25, baseTopY + 4, false, '#3b82f6', arrowPhase);
        drawHeatArrow(cylX + cylW * 0.5, baseTopY + 4, false, '#3b82f6', arrowPhase + 0.4);
        drawHeatArrow(cylX + cylW * 0.75, baseTopY + 4, false, '#3b82f6', arrowPhase + 0.8);
      }

      // Small corner side-hints for Hot Source & Cold Sink
      ctx.font = '600 10px "Hind Siliguri", sans-serif';
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ef4444';
      ctx.fillText(`T₁: ${c.T1}K`, cylZone.x + 10, cylZone.y + cylZone.h - 60);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#3b82f6';
      ctx.fillText(`T₂: ${c.T2}K`, cylZone.x + cylZone.w - 10, cylZone.y + cylZone.h - 60);
      ctx.restore();

      // ─────────── (b) SYNCHRONIZED P vs V GRAPH ───────────
      ctx.save();
      ctx.fillStyle = st.isDark ? '#111c30' : '#ffffff';
      ctx.strokeStyle = st.isDark ? '#334155' : '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(graphZone.x, graphZone.y, graphZone.w, graphZone.h, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = st.isDark ? '#e2e8f0' : '#0f172a';
      ctx.font = '700 12px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('P বনাম V কার্নো চক্র লেখচিত্র', graphZone.x + graphZone.w / 2, graphZone.y + 18);

      const pL = graphZone.x + 48;
      const pR = graphZone.x + graphZone.w - 20;
      const pT = graphZone.y + 34;
      const pB = graphZone.y + graphZone.h - 36;
      const gw = Math.max(80, pR - pL);
      const gh = Math.max(80, pB - pT);

      const minV = c.V1 * 0.65;
      const maxV = c.V3 * 1.12;
      const maxP = c.P1 * 1.14;

      const mapX = (v) => pL + ((v - minV) / (maxV - minV)) * gw;
      const mapY = (p) => pB - (p / maxP) * gh;

      // Grid lines
      ctx.strokeStyle = st.isDark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.07)';
      ctx.lineWidth = 1;
      for (let i = 1; i <= 4; i++) {
        const gy = pT + (gh * i) / 4;
        const gx = pL + (gw * i) / 4;
        ctx.beginPath();
        ctx.moveTo(pL, gy);
        ctx.lineTo(pR, gy);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(gx, pT);
        ctx.lineTo(gx, pB);
        ctx.stroke();
      }

      // Shaded net-work loop area
      ctx.fillStyle = st.isDark ? 'rgba(16, 185, 129, 0.14)' : 'rgba(16, 185, 129, 0.12)';
      ctx.beginPath();
      for (let i = 0; i <= 80; i++) {
        const pt = sampleCarnotState(c, (i / 80) * 4);
        const px = mapX(pt.V);
        const py = mapY(pt.P);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();

      // Label W inside loop center
      const centerPt = sampleCarnotState(c, 0.5);
      const centerBot = sampleCarnotState(c, 2.5);
      ctx.fillStyle = st.isDark ? '#6ee7b7' : '#047857';
      ctx.font = '700 11px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        `কাজ W = ${Math.round(c.W)} J`,
        (mapX(centerPt.V) + mapX(centerBot.V)) / 2,
        (mapY(centerPt.P) + mapY(centerBot.P)) / 2
      );

      // Draw all 4 strokes with active emphasis
      for (let s = 0; s < 4; s++) {
        const isActive = s === sample.strokeIdx;
        ctx.strokeStyle = STROKES[s].color;
        ctx.lineWidth = isActive ? 3.8 : 2.1;
        ctx.globalAlpha = isActive ? 1 : 0.65;
        ctx.beginPath();
        for (let i = 0; i <= 24; i++) {
          const pt = sampleCarnotState(c, s + i / 24);
          const px = mapX(pt.V);
          const py = mapY(pt.P);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Corner state labels A, B, C, D
      const corners = [
        { label: 'A', V: c.V1, P: c.P1, dx: -10, dy: -6 },
        { label: 'B', V: c.V2, P: c.P2, dx: 9, dy: -6 },
        { label: 'C', V: c.V3, P: c.P3, dx: 9, dy: 12 },
        { label: 'D', V: c.V4, P: c.P4, dx: -10, dy: 12 },
      ];
      corners.forEach((pt) => {
        const cx = mapX(pt.V);
        const cy = mapY(pt.P);
        ctx.fillStyle = st.isDark ? '#e2e8f0' : '#0f172a';
        ctx.beginPath();
        ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '700 10px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(pt.label, cx + pt.dx, cy + pt.dy);
      });

      // Axes
      ctx.strokeStyle = st.isDark ? '#94a3b8' : '#334155';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(pL, pT);
      ctx.lineTo(pL, pB);
      ctx.lineTo(pR, pB);
      ctx.stroke();

      // Axis labels
      ctx.fillStyle = st.isDark ? '#cbd5e1' : '#334155';
      ctx.font = '600 10px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('আয়তন V (L)', pL + gw / 2, graphZone.y + graphZone.h - 10);
      ctx.save();
      ctx.translate(graphZone.x + 15, pT + gh / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText('চাপ P (kPa)', 0, 0);
      ctx.restore();

      // Glowing moving dot on current Carnot state
      const dotX = mapX(sample.V);
      const dotY = mapY(sample.P);
      const glowColor = STROKES[sample.strokeIdx].color;
      ctx.save();
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 12;
      ctx.fillStyle = glowColor;
      ctx.beginPath();
      ctx.arc(dotX, dotY, 6.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(dotX, dotY, 6.8, 0, Math.PI * 2);
      ctx.stroke();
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

  const strokeObj = STROKES[activeStroke];

  return (
    <div className="space-y-4">
      <GuidedBanner text="উৎস তাপমাত্রা (T₁) ও গ্রাহক তাপমাত্রা (T₂) পরিবর্তন করে কার্নো চক্রের ৪টি ধাপ, P-V গ্রাফ ও কর্মদক্ষতা (η) পর্যবেক্ষণ করুন।" />
      {/* Top Toolbar: Active Stroke Badge + Controls */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className={`rounded-lg border px-3 py-2 text-xs sm:text-sm font-semibold ${strokeObj.bgClass}`}>
          {strokeObj.num}. {strokeObj.name}
        </div>

        <div className="flex flex-wrap gap-2">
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

      {/* Synchronized Dual HTML5 Canvas */}
      <div
        ref={wrapperRef}
        className="w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-950"
      >
        <canvas
          ref={canvasRef}
          className="block w-full"
          aria-label="কার্নো সিলিন্ডার ও P বনাম V চক্রের সমন্বিত সিমুলেশন"
        />
      </div>

      {/* Digital Readouts */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/80">
          <div className="text-xs text-slate-500 dark:text-slate-400">কর্মদক্ষতা (η)</div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
            {toBengaliNumber(formatNum(cycle.efficiencyPct, 1))}%
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/80">
          <div className="text-xs text-slate-500 dark:text-slate-400">নীট কাজ (W = Q₁−Q₂)</div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-blue-700 dark:text-sky-400">
            {toBengaliNumber(Math.round(cycle.W))} <span className="text-xs font-normal">J</span>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/80">
          <div className="text-xs text-slate-500 dark:text-slate-400">তাপ গ্রহণ / বর্জন</div>
          <div className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-800 dark:text-slate-100">
            <span className="text-rose-600 dark:text-rose-400">{toBengaliNumber(Math.round(cycle.Q1))}</span>
            {' / '}
            <span className="text-blue-600 dark:text-blue-400">{toBengaliNumber(Math.round(cycle.Q2))}</span> J
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/80">
          <div className="text-xs text-slate-500 dark:text-slate-400">মোট এনট্রপি (ΔS)</div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-violet-700 dark:text-violet-400">
            ০ <span className="text-xs font-normal">J/K</span>
          </div>
        </div>
      </div>

      {/* Interactive Stroke Selector Pills */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {STROKES.map((s) => {
          const active = s.id === activeStroke;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => jumpToStroke(s.id)}
              className={`min-h-[42px] rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? 'border-slate-900 bg-slate-900 text-white dark:border-sky-400 dark:bg-sky-500/20 dark:text-sky-200'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300'
              }`}
            >
              <span className="inline-block h-2 w-2 rounded-full mr-1.5" style={{ backgroundColor: s.color }} />
              {s.short}
            </button>
          );
        })}
      </div>

      <p className="rounded-lg bg-slate-50 px-3.5 py-2 text-xs leading-relaxed text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
        {strokeObj.desc} (বর্তমান গ্যাস তাপমাত্রা: <strong className="font-mono">{toBengaliNumber(Math.round(liveT))} K</strong>)
      </p>

      {/* Temperature Sliders */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800/70">
          <div className="mb-2 flex items-center justify-between">
            <label htmlFor="carnot-t1" className="text-sm font-medium text-slate-700 dark:text-slate-200">
              উৎস তাপমাত্রা (T₁)
            </label>
            <span className="font-mono text-sm font-bold tabular-nums text-rose-700 dark:text-rose-400">
              {toBengaliNumber(T1)} K
            </span>
          </div>
          <input
            id="carnot-t1"
            type="range"
            min="400"
            max="1000"
            step="10"
            value={T1}
            onChange={(e) => {
              const nextT1 = Number(e.target.value);
              setT1(nextT1);
              if (T2 >= nextT1) setT2(Math.max(150, nextT1 - 20));
            }}
            className="h-2 w-full cursor-pointer accent-rose-600"
          />
          <div className="mt-1 flex justify-between font-mono text-[11px] text-slate-400">
            <span>400 K</span>
            <span>1000 K</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800/70">
          <div className="mb-2 flex items-center justify-between">
            <label htmlFor="carnot-t2" className="text-sm font-medium text-slate-700 dark:text-slate-200">
              গ্রাহক তাপমাত্রা (T₂)
            </label>
            <span className="font-mono text-sm font-bold tabular-nums text-blue-700 dark:text-sky-400">
              {toBengaliNumber(T2)} K
            </span>
          </div>
          <input
            id="carnot-t2"
            type="range"
            min="150"
            max="380"
            step="5"
            value={T2}
            onChange={(e) => {
              const nextT2 = Math.min(Number(e.target.value), T1 - 20);
              setT2(nextT2);
            }}
            className="h-2 w-full cursor-pointer accent-blue-600"
          />
          <div className="mt-1 flex justify-between font-mono text-[11px] text-slate-400">
            <span>150 K</span>
            <span>380 K (সর্বদা T₂ &lt; T₁)</span>
          </div>
        </div>
      </div>
    </div>
  );
}

const THERMO_DERIVATION = [
  {
    title: 'ধাপ ১: তাপগতিবিদ্যার প্রথম সূত্র',
    formula: 'dQ = dU + dW = dU + PdV',
    explanation:
      'কোনো সিস্টেমে সরবরাহকৃত তাপ (dQ) দুটি কাজে ব্যয় হয়—এর অভ্যন্তরীণ শক্তি বৃদ্ধিতে (dU) এবং বাহ্যিক পরিবেশের ওপর কৃতকাজে (dW = PdV)। সমোষ্ণ প্রক্রিয়ায় আদর্শ গ্যাসের জন্য dU = 0।',
  },
  {
    title: 'ধাপ ২: সমোষ্ণ প্রসারণ ও সংকোচনে তাপ আদান-প্রদান',
    formula: 'Q<sub>1</sub> = nRT<sub>1</sub> ln(V<sub>2</sub>/V<sub>1</sub>)   |   Q<sub>2</sub> = nRT<sub>2</sub> ln(V<sub>3</sub>/V<sub>4</sub>)',
    explanation:
      'কার্নো চক্রে ১ম ধাপে T₁ তাপমাত্রায় Q₁ তাপ শোষিত হয় এবং ৩য় ধাপে T₂ তাপমাত্রায় Q₂ তাপ গ্রাহকে বর্জিত হয়। রুদ্ধতাপীয় ধাপ দুটিতে তাপ বিনিময় শূন্য (dQ = 0)।',
  },
  {
    title: 'ধাপ ৩: রুদ্ধতাপীয় সম্পর্কের প্রয়োগ',
    formula: 'T<sub>1</sub>V<sub>2</sub><sup>γ−1</sup> = T<sub>2</sub>V<sub>3</sub><sup>γ−1</sup>   এবং   T<sub>1</sub>V<sub>1</sub><sup>γ−1</sup> = T<sub>2</sub>V<sub>4</sub><sup>γ−1</sup>  ⇒  V<sub>2</sub>/V<sub>1</sub> = V<sub>3</sub>/V<sub>4</sub>',
    explanation:
      'দুটি রুদ্ধতাপীয় সমীকরণ ভাগ করলে পাওয়া যায় যে প্রসারণ ও সংকোচনের আয়তন অনুপাত সমান (V₂/V₁ = V₃/V₄)। তাই Q₂/Q₁ অনুপাতে লগারিদম অংশটি কেটে যায় এবং পাই Q₂/Q₁ = T₂/T₁।',
  },
  {
    title: 'ধাপ ৪: কার্নো ইঞ্জিনের কর্মদক্ষতা',
    formula: 'η = (W / Q<sub>1</sub>) × 100% = (1 − Q<sub>2</sub>/Q<sub>1</sub>) × 100% = (1 − T<sub>2</sub>/T<sub>1</sub>) × 100%',
    explanation:
      'নীট কাজ W = Q₁ − Q₂ হওয়ায় কার্নো ইঞ্জিনের সর্বোচ্চ কর্মদক্ষতা কেবল উৎস (T₁) ও গ্রাহকের (T₂) পরম তাপমাত্রার ওপর নির্ভর করে, কার্যনির্বাহী পদার্থের ওপর নয়।',
  },
  {
    title: 'ধাপ ৫: এনট্রপি ও প্রত্যাবর্তী চক্রের শর্ত',
    formula: 'ΔS = ΔQ / T   ⇒   ΔS<sub>cycle</sub> = (Q<sub>1</sub>/T<sub>1</sub>) − (Q<sub>2</sub>/T<sub>2</sub>) = 0',
    explanation:
      'সমোষ্ণ বা অবস্থার পরিবর্তনে এনট্রপির পরিবর্তন ΔS = ΔQ/T। কার্নো চক্রে Q₁/T₁ = Q₂/T₂ হওয়ায় একটি সম্পূর্ণ প্রত্যাবর্তী চক্রে মোট এনট্রপির পরিবর্তন সর্বদা শূন্য থাকে।',
  },
];

function DerivationTab() {
  const [visible, setVisible] = useState(1);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            কার্নো কর্মদক্ষতা ও এনট্রপির প্রতিপাদন
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            ধাপ {toBengaliNumber(visible)} / {toBengaliNumber(THERMO_DERIVATION.length)}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setVisible(THERMO_DERIVATION.length)}
            disabled={visible >= THERMO_DERIVATION.length}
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
        {THERMO_DERIVATION.slice(0, visible).map((step, i) => (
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

      {visible < THERMO_DERIVATION.length && (
        <button
          type="button"
          onClick={() => setVisible((s) => Math.min(THERMO_DERIVATION.length, s + 1))}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer dark:bg-sky-500 dark:text-slate-950"
        >
          পরবর্তী ধাপ
          <ChevronRight className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

const THERMO_WHY = [
  {
    q: 'কোনো তাপ ইঞ্জিনের কর্মদক্ষতা ১০০% হওয়া সম্ভব নয় কেন?',
    a: 'কর্মদক্ষতা ১০০% হতে হলে η = 1 − T₂/T₁ = 1 হতে হবে, যার জন্য গ্রাহকের তাপমাত্রা T₂ = 0 K (পরম শূন্য তাপমাত্রা) অথবা উৎসের তাপমাত্রা T₁ = ∞ হতে হবে। বাস্তবে পরম শূন্য তাপমাত্রা অর্জন অসম্ভব এবং ঘর্ষণ ও তাপ ক্ষয়ের কারণে কিছু তাপ সর্বদা গ্রাহকে বর্জিত হয়—এটিই তাপগতিবিদ্যার দ্বিতীয় সূত্র।',
    formula: 'η = 100%  ⇒  T<sub>2</sub> = 0 K (অসম্ভব)',
  },
  {
    q: 'সমোষ্ণ লেখের চেয়ে রুদ্ধতাপীয় লেখ অধিক খাড়া হয় কেন?',
    a: 'সমোষ্ণ প্রক্রিয়ায় PV = ধ্রুবক থেকে ঢাল পাওয়া যায় (dP/dV) = −P/V। অন্যদিকে রুদ্ধতাপীয় প্রক্রিয়ায় PVᵞ = ধ্রুবক থেকে ঢাল পাওয়া যায় (dP/dV) = −γ(P/V)। যেহেতু গ্যাসের জন্য γ (= Cₚ/Cᵥ) সর্বদা ১ অপেক্ষা বড় (যেমন ১.৪), তাই রুদ্ধতাপীয় লেখের ঢাল সমোষ্ণ লেখের চেয়ে γ গুণ বেশি খাড়া হয়।',
    formula: '(dP / dV)<sub>রুদ্ধ</sub> = γ · (dP / dV)<sub>সমোষ্ণ</sub>   (γ > 1)',
  },
  {
    q: 'এনট্রপি বাড়ে কেন এবং বিশ্বব্রহ্মাণ্ডের তাপীয় মৃত্যু কী?',
    a: 'প্রকৃতির সব স্বতঃস্ফূর্ত প্রক্রিয়াই অপ্রত্যাবর্তী—তাপ সর্বদা উষ্ণ বস্তু থেকে শীতল বস্তুতে প্রবাহিত হয়। ফলে সমগ্র মহাবিশ্বের বিশৃঙ্খলা বা এনট্রপি ক্রমাগত বৃদ্ধি পাচ্ছে (ΔS > 0)। ধারণা করা হয়, কোটি কোটি বছর পর মহাবিশ্বের সর্বত্র তাপমাত্রা সমান হয়ে গেলে কোনো তাপান্তর সম্ভব হবে না এবং কোনো তাপীয় কাজ করা যাবে না—এ অবস্থাকেই মহাবিশ্বের তাপীয় মৃত্যু বলে।',
    formula: 'ΔS<sub>অপ্রত্যাবর্তী</sub> = Q(1/T<sub>2</sub> − 1/T<sub>1</sub>) > 0',
  },
];

function WhyHowTab() {
  const [openIdx, setOpenIdx] = useState(0);

  return (
    <div className="space-y-3">
      {THERMO_WHY.map((item, idx) => {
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
  const [fixedT2, setFixedT2] = useState(300);
  const [varT1, setVarT1] = useState(600);
  const [rows, setRows] = useState([]);

  const curEta = (1 - fixedT2 / varT1) * 100;

  const recordReading = () => {
    setRows((prev) =>
      [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          T1: varT1,
          T2: fixedT2,
          eta: curEta,
        },
      ].sort((a, b) => a.T1 - b.T1)
    );
  };

  // Asymptotic curve SVG: x = T1 (350..1200 K), y = η% (0..100%)
  const svgW = 390;
  const svgH = 240;
  const padL = 48;
  const padR = 20;
  const padT = 18;
  const padB = 42;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const minX = 350;
  const maxX = 1200;

  const mapX = (t) => padL + ((t - minX) / (maxX - minX)) * plotW;
  const mapY = (eta) => padT + plotH - (eta / 100) * plotH;

  const curvePts = [];
  for (let i = 0; i <= 50; i++) {
    const tVal = Math.max(fixedT2 + 10, minX + (i / 50) * (maxX - minX));
    const etaVal = Math.max(0, (1 - fixedT2 / tVal) * 100);
    curvePts.push(`${mapX(tVal)},${mapY(etaVal)}`);
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <PracticalStepHeader
          step={1}
          title="পরীক্ষার মান ঠিক করুন"
          hint="গ্রাহক তাপমাত্রা (T₂) স্থির রেখে উৎস তাপমাত্রা (T₁) পরিবর্তন করুন।"
        />
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          ভার্চুয়াল ব্যবহারিক: T₁ বনাম কর্মদক্ষতা (η%) সম্পর্ক যাচাই
        </h3>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <div className="mb-1.5 flex justify-between text-xs font-medium">
              <label htmlFor="prac-t2" className="text-slate-700 dark:text-slate-200">
                স্থির গ্রাহক তাপমাত্রা (T₂)
              </label>
              <span className="font-mono font-bold text-blue-700 dark:text-sky-400">
                {toBengaliNumber(fixedT2)} K
              </span>
            </div>
            <input
              id="prac-t2"
              type="range"
              min="150"
              max="350"
              step="10"
              value={fixedT2}
              onChange={(e) => setFixedT2(Number(e.target.value))}
              className="h-2 w-full cursor-pointer accent-blue-600"
            />
          </div>

          <div>
            <div className="mb-1.5 flex justify-between text-xs font-medium">
              <label htmlFor="prac-t1" className="text-slate-700 dark:text-slate-200">
                পরিবর্তনশীল উৎস তাপমাত্রা (T₁)
              </label>
              <span className="font-mono font-bold text-rose-700 dark:text-rose-400">
                {toBengaliNumber(varT1)} K
              </span>
            </div>
            <input
              id="prac-t1"
              type="range"
              min="400"
              max="1200"
              step="25"
              value={varT1}
              onChange={(e) => setVarT1(Number(e.target.value))}
              className="h-2 w-full cursor-pointer accent-rose-600"
            />
          </div>
        </div>

        <div className="mt-4 border-t border-slate-200/80 pt-3.5 dark:border-slate-700">
          <PracticalStepHeader
            step={2}
            title="রিডিং সংগ্রহ করুন"
            hint="প্রতিটি T₁ মানের জন্য কর্মদক্ষতা (η) সারণিতে যোগ করুন।"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-900/60">
            <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
              বর্তমান কর্মদক্ষতা: <strong className="text-emerald-700 dark:text-emerald-400">{formatNum(curEta, 1)}%</strong>
            </span>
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
          hint="T₁ বাড়লেও কর্মদক্ষতা কখনো ১০০% স্পর্শ করে না — গ্রাফে দেখুন।"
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
            ভিন্ন ভিন্ন T₁ (যেমন 400, 500, 650, 800, 1000, 1200 K) বেছে <strong>“রিডিং নিন”</strong> ক্লিক করুন।
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[400px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  <th className="py-2 pr-2 font-semibold">ক্রম</th>
                  <th className="py-2 px-2 font-semibold">T₁ (K)</th>
                  <th className="py-2 px-2 font-semibold">T₂ (K)</th>
                  <th className="py-2 px-2 font-semibold">কর্মদক্ষতা η (%)</th>
                  <th className="py-2 pl-2 text-right font-semibold">মুছুন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums dark:divide-slate-700/60">
                {rows.map((r, i) => (
                  <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                    <td className="py-2 pr-2">{toBengaliNumber(i + 1)}</td>
                    <td className="py-2 px-2 font-semibold text-rose-700 dark:text-rose-400">{r.T1}</td>
                    <td className="py-2 px-2">{r.T2}</td>
                    <td className="py-2 px-2 font-bold text-emerald-700 dark:text-emerald-400">
                      {formatNum(r.eta, 1)}%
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

      {/* Asymptotic SVG Curve */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            T₁ বনাম কর্মদক্ষতা (η%) লেখচিত্র (অসীমতট রেখা)
          </h4>
          <span className="text-[11px] text-rose-600 dark:text-rose-400">
            ১০০% সীমা (কখনো স্পর্শ করে না)
          </span>
        </div>
        <div className="overflow-x-auto">
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="mx-auto block w-full min-w-[320px] max-w-[480px]">
          {[0, 25, 50, 75, 100].map((val) => (
            <g key={val}>
              <line
                x1={padL}
                y1={mapY(val)}
                x2={padL + plotW}
                y2={mapY(val)}
                stroke={val === 100 ? '#f43f5e' : isDark ? '#334155' : '#e2e8f0'}
                strokeDasharray={val === 100 ? '5 4' : undefined}
              />
              <text
                x={padL - 7}
                y={mapY(val) + 3}
                textAnchor="end"
                fontSize="9"
                fill={val === 100 ? '#f43f5e' : isDark ? '#94a3b8' : '#64748b'}
              >
                {val}%
              </text>
            </g>
          ))}
          {[400, 600, 800, 1000, 1200].map((tv) => (
            <g key={tv}>
              <line
                x1={mapX(tv)}
                y1={padT}
                x2={mapX(tv)}
                y2={padT + plotH}
                stroke={isDark ? '#334155' : '#e2e8f0'}
              />
              <text
                x={mapX(tv)}
                y={padT + plotH + 15}
                textAnchor="middle"
                fontSize="9"
                fill={isDark ? '#94a3b8' : '#64748b'}
              >
                {tv}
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
          {/* Theoretical asymptotic curve */}
          <polyline
            fill="none"
            stroke="#f59e0b"
            strokeWidth="2.2"
            points={curvePts.join(' ')}
          />
          {/* Recorded dots */}
          {rows.map((r) => (
            <circle
              key={r.id}
              cx={mapX(r.T1)}
              cy={mapY(r.eta)}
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
            উৎস তাপমাত্রা T₁ (K)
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
            কর্মদক্ষতা η (%)
          </text>
        </svg>
        </div>
      </div>
    </div>
  );
}

function ApplicationTab() {
  const [fridgeT2, setFridgeT2] = useState(275); // ~2°C inside fridge
  const roomT1 = 303; // ~30°C ambient room
  const cop = fridgeT2 / Math.max(1, roomT1 - fridgeT2);

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {/* Card 1: Car Engine */}
      <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <div className="mb-3 flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300">
            <Car className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">গাড়ির অন্তর্দহন ইঞ্জিন</h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">অটো ও ডিজেল চক্র</p>
          </div>
        </div>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          জ্বালানি দহনে সৃষ্ট উচ্চ তাপমাত্রার গ্যাস পিস্টনকে ধাক্কা দিয়ে যান্ত্রিক কাজ উৎপন্ন করে। ঘর্ষণ ও এক্সহস্টে তাপ ক্ষয়ের কারণে বাস্তব পেট্রোল ইঞ্জিনের দক্ষতা মাত্র ২৫–৩০%।
        </p>
        <div className="mt-auto pt-4">
          <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs font-semibold text-rose-700 dark:bg-slate-900/60 dark:text-rose-300">
            বাস্তব দক্ষতা: ২৫% – ৩০% (কার্নো সীমার নিচে)
          </div>
        </div>
      </div>

      {/* Card 2: Refrigerator & AC (Reverse Carnot) */}
      <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <div className="mb-3 flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100 text-blue-700 dark:bg-sky-900/40 dark:text-sky-300">
            <Snowflake className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">রেফ্রিজারেটর ও এসি</h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">বিপরীত কার্নো চক্র</p>
          </div>
        </div>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          বিদ্যুৎ শক্তির সাহায্যে কাজ (W) করে শীতল প্রকোষ্ঠ (T₂) থেকে তাপ শোষণ করে উষ্ণ কক্ষে (T₁) বর্জন করা হয়। এর কার্যসহগ K = T₂ / (T₁ − T₂)।
        </p>
        <div className="mt-auto pt-4">
          <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-900/60">
            <div className="mb-1 flex justify-between text-xs">
              <span className="text-slate-700 dark:text-slate-200">ভেতরের তাপমাত্রা (T₂)</span>
              <span className="font-mono font-bold text-blue-700 dark:text-sky-400">
                {toBengaliNumber(fridgeT2 - 273)}°C
              </span>
            </div>
            <input
              type="range"
              min="255"
              max="285"
              step="1"
              value={fridgeT2}
              onChange={(e) => setFridgeT2(Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer accent-blue-600"
            />
            <div className="mt-1.5 font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-200">
              সর্বোচ্চ কার্যসহগ (COP) ≈ {toBengaliNumber(formatNum(cop, 1))}
            </div>
          </div>
        </div>
      </div>

      {/* Card 3: Steam Turbine Power Plant */}
      <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <div className="mb-3 flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
            <Factory className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">তাপবিদ্যুৎ কেন্দ্রের স্টিম টারবাইন</h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">উচ্চ তাপমাত্রা ও দক্ষতা</p>
          </div>
        </div>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          বয়লারে অতি-উত্তপ্ত বাষ্প (প্রায় ৮০০–৯০০ K) তৈরি করে টারবাইন ঘোরানো হয় এবং কন্ডেনসারে শীতল (প্রায় ৩১০ K) করা হয়। দক্ষতা বাড়াতে প্রকৌশলীরা T₁ যতটা সম্ভব বেশি রাখেন।
        </p>
        <div className="mt-auto pt-4">
          <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs font-semibold text-amber-700 dark:bg-slate-900/60 dark:text-amber-300">
            <Flame className="h-3.5 w-3.5 shrink-0" />
            <span>আধুনিক কম্বাইন্ড সাইকেল দক্ষতা: ~৫৫–৬০%</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function CarnotThermoLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
