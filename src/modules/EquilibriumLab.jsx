import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CupSoda,
  Factory,
  FlaskConical,
  HeartPulse,
  Plus,
  RotateCcw,
  Trash2,
  Zap,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { toBengaliNumber } from '../data/subjects';

const REACTIONS = {
  haber: {
    id: 'haber',
    title: 'হেবার পদ্ধতি (তাপোৎপাদী)',
    equationHtml: 'N<sub>2</sub>(g) + 3H<sub>2</sub>(g) ⇌ 2NH<sub>3</sub>(g)',
    deltaH: '−92 kJ/mol',
    deltaHSign: -1, // exothermic
    deltaN: -2, // 4 -> 2 mol
    reactantLabel: 'বিক্রিয়ক (N₂ + H₂)',
    productLabel: 'উৎপাদ (NH₃)',
    reactantColor: '#38bdf8',
    productColor: '#10b981',
    catalystName: 'Fe (আয়রন)',
    defaultT: 520,
    defaultP: 100,
    note: 'উচ্চ চাপ (4→2 মোল) ও কম তাপমাত্রা (তাপোৎপাদী) NH₃ উৎপাদন বাড়ায়।',
  },
  no2: {
    id: 'no2',
    title: 'বর্ণ পরিবর্তন (তাপহারী)',
    equationHtml: 'N<sub>2</sub>O<sub>4</sub>(g) ⇌ 2NO<sub>2</sub>(g)',
    deltaH: '+57 kJ/mol',
    deltaHSign: 1, // endothermic
    deltaN: 1, // 1 -> 2 mol
    reactantLabel: 'N₂O₄ (বর্ণহীন)',
    productLabel: 'NO₂ (গাঢ় বাদামী)',
    reactantColor: '#94a3b8',
    productColor: '#c2410c',
    catalystName: 'Pt / পৃষ্ঠতল প্রভাবক',
    defaultT: 320,
    defaultP: 10,
    note: 'উচ্চ তাপমাত্রা ও কম চাপে গাঢ় বাদামী NO₂ গ্যাস বৃদ্ধি পায়।',
  },
};

function computeEquilibriumStats(rxnId, T, P) {
  if (rxnId === 'haber') {
    // Smooth van 't Hoff + Le Chatelier model anchored near real Haber data:
    // T=723K, P=200 atm -> ~32% yield; T=500K, P=200 atm -> ~76%; T=750K, P=1 atm -> ~3%
    const logKp = (4850 / Math.max(200, T)) - 9.85;
    const pFactor = Math.pow(Math.max(1, P) / 20, 0.72);
    const kpEff = Math.exp(logKp) * pFactor;
    const yieldFrac = Math.max(0.03, Math.min(0.95, kpEff / (1 + kpEff)));
    // Kc consistent with visual trend (exothermic: decreases sharply with T)
    const kc = Math.exp((4850 / Math.max(200, T)) - 8.4);
    return { yieldFrac, kc };
  }
  // N2O4 (colorless) <=> 2NO2 (brown), endothermic, Δn = +1
  // Higher T -> higher yield of NO2; Higher P -> lower yield of NO2
  const logK = (-6800 / (Math.max(200, T) * 1.98)) + 11.4;
  const kp = Math.exp(Math.max(-10, Math.min(10, logK)));
  const pNorm = Math.max(1, P) * 0.25;
  const ratio = kp / (kp + pNorm * 2.2);
  const yieldFrac = Math.max(0.04, Math.min(0.96, ratio));
  const kc = kp / (0.0821 * T);
  return { yieldFrac, kc };
}

function formatBn(val, digits = 1) {
  return toBengaliNumber(Number(val).toFixed(digits));
}

function formatKc(kc) {
  if (kc >= 100) return formatBn(kc, 0);
  if (kc >= 1) return formatBn(kc, 2);
  if (kc >= 0.01) return formatBn(kc, 3);
  return `${formatBn(kc * 1000, 2)} ×10⁻³`;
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
/* Tab 1: Animated Gas Vessel + Real-Time Concentration vs Time Canvas        */
/* -------------------------------------------------------------------------- */

function makeInitialMolecules(count = 34, productRatio = 0.35) {
  const arr = [];
  for (let i = 0; i < count; i++) {
    const isProduct = i < Math.round(count * productRatio);
    const angle = Math.random() * Math.PI * 2;
    const speed = 55 + Math.random() * 45;
    arr.push({
      x: 0.1 + Math.random() * 0.8,
      y: 0.25 + Math.random() * 0.65,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      kind: isProduct ? 'product' : i % 3 === 0 ? 'r1' : 'r2',
      r: isProduct ? 6.5 : i % 3 === 0 ? 7.2 : 4.6,
    });
  }
  return arr;
}

function EquilibriumCanvas({ simRef, isDark }) {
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
      const nextHeight = nextWidth < 620 ? 360 : 310;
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
      const st = simRef.current;
      const rxn = REACTIONS[st.rxnId];

      // Relax current concentration smoothly toward target equilibrium (catalyst accelerates rate ONLY)
      const baseRate = (0.38 + (st.T - 200) / 1200) * (st.catalyst ? 2.8 : 1);
      const relax = 1 - Math.exp(-baseRate * dt);
      const totalC = Math.max(0.4, st.reactantC + st.productC);
      const targetProdC = totalC * st.targetYield;
      const targetReactC = totalC - targetProdC;

      st.productC += (targetProdC - st.productC) * relax;
      st.reactantC += (targetReactC - st.reactantC) * relax;

      const curYield = st.productC / Math.max(0.01, st.reactantC + st.productC);

      // Sync molecule particle identities smoothly to match curYield
      const mols = st.molecules;
      const desiredProdCount = Math.round(mols.length * curYield);
      let currentProdCount = 0;
      for (const m of mols) {
        if (m.kind === 'product') currentProdCount++;
      }
      if (currentProdCount < desiredProdCount) {
        for (const m of mols) {
          if (m.kind !== 'product') {
            m.kind = 'product';
            m.r = rxn.id === 'haber' ? 6.5 : 5.5;
            currentProdCount++;
            if (currentProdCount >= desiredProdCount) break;
          }
        }
      } else if (currentProdCount > desiredProdCount) {
        for (let i = 0; i < mols.length; i++) {
          const m = mols[i];
          if (m.kind === 'product') {
            m.kind = rxn.id === 'haber' ? (i % 3 === 0 ? 'r1' : 'r2') : 'r1';
            m.r = rxn.id === 'haber' ? (m.kind === 'r1' ? 7 : 4.5) : 7.8;
            currentProdCount--;
            if (currentProdCount <= desiredProdCount) break;
          }
        }
      }

      // Record chart history periodically
      st.sampleTimer += dt;
      if (st.sampleTimer >= 0.08) {
        st.sampleTimer = 0;
        st.history.push({ r: st.reactantC, p: st.productC });
        if (st.history.length > 90) st.history.shift();
      }

      // Layout: side-by-side on desktop, stacked on mobile
      const stacked = width < 620;
      const pad = 14;
      const vesselX = pad;
      const vesselY = pad + 18;
      const vesselW = stacked ? width - pad * 2 : Math.floor((width - pad * 3) * 0.48);
      const vesselH = stacked ? 185 : height - pad * 2 - 22;

      const chartX = stacked ? pad : vesselX + vesselW + pad;
      const chartY = stacked ? vesselY + vesselH + 28 : vesselY;
      const chartW = stacked ? width - pad * 2 : width - chartX - pad;
      const chartH = stacked ? height - chartY - pad : vesselH;

      // Piston height responds to Pressure P (1–200 atm)
      const pFrac = (st.P - 1) / 199;
      const pistonOffset = 14 + pFrac * (vesselH * 0.34);
      const chamberTop = vesselY + pistonOffset;
      const chamberBottom = vesselY + vesselH - (st.catalyst ? 12 : 4);
      const chamberH = Math.max(70, chamberBottom - chamberTop);

      // Update molecule physics inside chamber
      const speedScale = (0.45 + (st.T / 450) * 0.72) * (st.catalyst ? 1.55 : 1);
      for (const m of mols) {
        m.x += (m.vx * speedScale * dt) / Math.max(120, vesselW);
        m.y += (m.vy * speedScale * dt) / Math.max(80, chamberH);
        if (m.x < 0.04) {
          m.x = 0.04;
          m.vx = Math.abs(m.vx);
        } else if (m.x > 0.96) {
          m.x = 0.96;
          m.vx = -Math.abs(m.vx);
        }
        if (m.y < 0.06) {
          m.y = 0.06;
          m.vy = Math.abs(m.vy);
        } else if (m.y > 0.94) {
          m.y = 0.94;
          m.vy = -Math.abs(m.vy);
        }
      }

      // Draw frame
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = isDark ? '#0b1220' : '#f8fafc';
      ctx.fillRect(0, 0, width, height);

      // Vessel heading
      ctx.fillStyle = isDark ? '#e2e8f0' : '#0f172a';
      ctx.font = '700 11px "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('বিক্রিয়া পাত্র (Reaction Vessel)', vesselX, vesselY - 6);

      // Outer glass frame
      ctx.fillStyle = isDark ? '#1e293b' : '#e2e8f0';
      ctx.strokeStyle = isDark ? '#475569' : '#94a3b8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(vesselX, vesselY, vesselW, vesselH, 10);
      ctx.fill();
      ctx.stroke();

      // Gas tint inside chamber (for N2O4 <=> 2NO2 smoothly turn deep reddish-brown!)
      if (rxn.id === 'no2') {
        const brownAlpha = 0.05 + curYield * 0.78;
        ctx.fillStyle = `rgba(154, 52, 18, ${brownAlpha})`;
      } else {
        ctx.fillStyle = isDark ? 'rgba(15, 23, 42, 0.92)' : 'rgba(15, 23, 42, 0.9)';
      }
      ctx.fillRect(vesselX + 2, chamberTop, vesselW - 4, vesselY + vesselH - chamberTop - 2);

      // Piston plate
      const pistonGrad = ctx.createLinearGradient(0, chamberTop - 12, 0, chamberTop);
      pistonGrad.addColorStop(0, '#94a3b8');
      pistonGrad.addColorStop(1, '#475569');
      ctx.fillStyle = pistonGrad;
      ctx.fillRect(vesselX + 3, chamberTop - 10, vesselW - 6, 10);
      // Piston rod
      ctx.fillStyle = '#64748b';
      ctx.fillRect(vesselX + vesselW / 2 - 6, vesselY + 2, 12, chamberTop - vesselY - 12);

      // Pressure readout tag on piston
      ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
      ctx.font = '700 9.5px "IBM Plex Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`P = ${Math.round(st.P)} atm`, vesselX + vesselW - 8, vesselY + 13);

      // Catalyst iron mesh bed at bottom when ON
      if (st.catalyst) {
        ctx.fillStyle = '#d97706';
        ctx.fillRect(vesselX + 4, vesselY + vesselH - 12, vesselW - 8, 9);
        ctx.fillStyle = '#fef3c7';
        ctx.font = '700 8.5px "Noto Sans Bengali", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`প্রভাবক সক্রিয়: ${rxn.catalystName}`, vesselX + vesselW / 2, vesselY + vesselH - 4.5);
      }

      // Draw molecules
      for (const m of mols) {
        const px = vesselX + 6 + m.x * (vesselW - 12);
        const py = chamberTop + 6 + m.y * (chamberH - 12);
        let fill = '#38bdf8';
        if (rxn.id === 'haber') {
          fill = m.kind === 'product' ? '#10b981' : m.kind === 'r1' ? '#3b82f6' : '#bae6fd';
        } else {
          fill = m.kind === 'product' ? '#ea580c' : '#e2e8f0';
        }
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.arc(px, py, m.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.28)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }

      // Legend badge top-left inside vessel
      ctx.fillStyle = 'rgba(15,23,42,0.72)';
      ctx.beginPath();
      ctx.roundRect(vesselX + 6, chamberTop + 6, 134, 20, 5);
      ctx.fill();
      ctx.font = '600 9.5px "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = rxn.reactantColor;
      ctx.fillText(`● বিক্রিয়ক`, vesselX + 12, chamberTop + 19.5);
      ctx.fillStyle = rxn.productColor;
      ctx.fillText(`● উৎপাদ`, vesselX + 74, chamberTop + 19.5);

      // Right/Bottom Panel: Real-Time Concentration vs Time Chart
      ctx.fillStyle = isDark ? '#e2e8f0' : '#0f172a';
      ctx.font = '700 11px "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('ঘনমাত্রা বনাম সময় (Concentration vs Time)', chartX, chartY - 6);

      ctx.fillStyle = isDark ? '#0f172a' : '#ffffff';
      ctx.strokeStyle = isDark ? '#334155' : '#cbd5e1';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(chartX, chartY, chartW, chartH, 10);
      ctx.fill();
      ctx.stroke();

      const cPadL = 32;
      const cPadR = 12;
      const cPadT = 18;
      const cPadB = 22;
      const plotW = Math.max(40, chartW - cPadL - cPadR);
      const plotH = Math.max(40, chartH - cPadT - cPadB);

      // Grid lines
      ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.16)' : 'rgba(100,116,139,0.18)';
      ctx.lineWidth = 1;
      for (let g = 0; g <= 3; g++) {
        const gy = chartY + cPadT + (g / 3) * plotH;
        ctx.beginPath();
        ctx.moveTo(chartX + cPadL, gy);
        ctx.lineTo(chartX + chartW - cPadR, gy);
        ctx.stroke();
      }

      // Compute dynamic y scale
      let maxC = 1.25;
      for (const h of st.history) {
        if (h.r > maxC) maxC = h.r;
        if (h.p > maxC) maxC = h.p;
      }
      maxC *= 1.1;

      const hist = st.history;
      if (hist.length >= 2) {
        // Reactant line
        ctx.strokeStyle = rxn.reactantColor;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        hist.forEach((h, i) => {
          const x = chartX + cPadL + (i / (hist.length - 1)) * plotW;
          const y = chartY + cPadT + plotH - (h.r / maxC) * plotH;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();

        // Product line
        ctx.strokeStyle = rxn.productColor;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        hist.forEach((h, i) => {
          const x = chartX + cPadL + (i / (hist.length - 1)) * plotW;
          const y = chartY + cPadT + plotH - (h.p / maxC) * plotH;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
      }

      // Chart legend & axis labels
      ctx.fillStyle = isDark ? '#94a3b8' : '#64748b';
      ctx.font = '600 9.5px "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('সময় (t) →', chartX + cPadL + plotW * 0.5, chartY + chartH - 6);

      ctx.save();
      ctx.translate(chartX + 12, chartY + cPadT + plotH * 0.5);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText('ঘনমাত্রা [C]', 0, 0);
      ctx.restore();

      ctx.textAlign = 'left';
      ctx.fillStyle = rxn.reactantColor;
      ctx.font = '700 9.5px "Noto Sans Bengali", sans-serif';
      ctx.fillText(`— ${rxn.reactantLabel}`, chartX + cPadL + 4, chartY + 12);
      ctx.textAlign = 'right';
      ctx.fillStyle = rxn.productColor;
      ctx.fillText(`— ${rxn.productLabel}`, chartX + chartW - cPadR - 2, chartY + 12);

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      cancelAnimationFrame(resizeRaf);
      ro.disconnect();
    };
  }, [isDark, simRef]);

  return (
    <div
      ref={wrapperRef}
      className="w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-xs dark:border-slate-700 dark:bg-slate-900"
    >
      <canvas ref={canvasRef} className="block w-full" aria-label="রাসায়নিক সাম্যাবস্থা ও ঘনমাত্রা সিমুলেশন" />
    </div>
  );
}

function SimulationTab() {
  const isDark = useIsDarkMode();
  const [rxnId, setRxnId] = useState('haber');
  const [T, setT] = useState(REACTIONS.haber.defaultT);
  const [P, setP] = useState(REACTIONS.haber.defaultP);
  const [catalyst, setCatalyst] = useState(false);
  const [shiftAlert, setShiftAlert] = useState({
    dir: 'none', // 'right' | 'left' | 'none'
    text: 'সাম্যাবস্থা স্থিতিশীল আছে — তাপমাত্রা, চাপ বা ঘনমাত্রা পরিবর্তন করুন',
  });

  const rxn = REACTIONS[rxnId];
  const stats = useMemo(() => computeEquilibriumStats(rxnId, T, P), [rxnId, T, P]);

  const simRef = useRef({
    rxnId: 'haber',
    T: REACTIONS.haber.defaultT,
    P: REACTIONS.haber.defaultP,
    catalyst: false,
    targetYield: stats.yieldFrac,
    reactantC: 1 - stats.yieldFrac,
    productC: stats.yieldFrac,
    molecules: makeInitialMolecules(36, stats.yieldFrac),
    history: Array.from({ length: 24 }, () => ({
      r: 1 - stats.yieldFrac,
      p: stats.yieldFrac,
    })),
    sampleTimer: 0,
  });

  useEffect(() => {
    simRef.current.rxnId = rxnId;
    simRef.current.T = T;
    simRef.current.P = P;
    simRef.current.catalyst = catalyst;
    simRef.current.targetYield = stats.yieldFrac;
  }, [rxnId, T, P, catalyst, stats.yieldFrac]);

  const handleSelectReaction = (nextId) => {
    const nextRxn = REACTIONS[nextId];
    const nextStats = computeEquilibriumStats(nextId, nextRxn.defaultT, nextRxn.defaultP);
    setRxnId(nextId);
    setT(nextRxn.defaultT);
    setP(nextRxn.defaultP);
    setShiftAlert({
      dir: 'none',
      text: `${nextRxn.title} লোড করা হয়েছে — নিয়ন্ত্রকগুলো পরিবর্তন করে সরণ দেখুন`,
    });
    simRef.current.rxnId = nextId;
    simRef.current.reactantC = 1 - nextStats.yieldFrac;
    simRef.current.productC = nextStats.yieldFrac;
    simRef.current.targetYield = nextStats.yieldFrac;
    simRef.current.history = Array.from({ length: 20 }, () => ({
      r: 1 - nextStats.yieldFrac,
      p: nextStats.yieldFrac,
    }));
  };

  const handleTempChange = (nextT) => {
    const increased = nextT > T;
    setT(nextT);
    if (rxnId === 'haber') {
      setShiftAlert(
        increased
          ? { dir: 'left', text: 'তাপমাত্রা বৃদ্ধিতে তাপোৎপাদী সাম্যাবস্থা বামে সরেছে! (NH₃ কমছে)' }
          : { dir: 'right', text: 'তাপমাত্রা কমালে তাপোৎপাদী সাম্যাবস্থা ডানে সরেছে! (NH₃ বাড়ছে)' }
      );
    } else {
      setShiftAlert(
        increased
          ? { dir: 'right', text: 'তাপমাত্রা বৃদ্ধিতে তাপহারী সাম্যাবস্থা ডানে সরেছে! (বাদামী NO₂ বাড়ছে)' }
          : { dir: 'left', text: 'তাপমাত্রা কমালে সাম্যাবস্থা বামে সরেছে! (বর্ণ হালকা হচ্ছে)' }
      );
    }
  };

  const handlePressureChange = (nextP) => {
    const increased = nextP > P;
    setP(nextP);
    if (rxnId === 'haber') {
      setShiftAlert(
        increased
          ? { dir: 'right', text: 'চাপ বৃদ্ধিতে কম মোলের দিক—সাম্যাবস্থা ডানে সরেছে! (4→2 মোল)' }
          : { dir: 'left', text: 'চাপ কমালে বেশি মোলের দিক—সাম্যাবস্থা বামে সরেছে! (2→4 মোল)' }
      );
    } else {
      setShiftAlert(
        increased
          ? { dir: 'left', text: 'চাপ বৃদ্ধিতে সাম্যাবস্থা বামে সরেছে! (2→1 মোল, বর্ণহীন N₂O₄ বাড়ছে)' }
          : { dir: 'right', text: 'চাপ কমালে সাম্যাবস্থা ডানে সরেছে! (1→2 মোল, বাদামী NO₂ বাড়ছে)' }
      );
    }
  };

  const handleAddReactant = () => {
    simRef.current.reactantC = Math.min(2.2, simRef.current.reactantC + 0.45);
    setShiftAlert({
      dir: 'right',
      text: 'বিক্রিয়ক যোগ করা হয়েছে → অতিরিক্ত বিক্রিয়ক কমাতে সাম্যাবস্থা ডানে সরেছে!',
    });
  };

  const handleAddProduct = () => {
    simRef.current.productC = Math.min(2.2, simRef.current.productC + 0.45);
    setShiftAlert({
      dir: 'left',
      text: 'উৎপাদ যোগ করা হয়েছে → অতিরিক্ত উৎপাদ কমাতে সাম্যাবস্থা বামে সরেছে!',
    });
  };

  const handleReset = () => {
    handleSelectReaction(rxnId);
  };

  const alertClasses =
    shiftAlert.dir === 'right'
      ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
      : shiftAlert.dir === 'left'
        ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200'
        : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300';

  return (
    <div className="space-y-4">
      <GuidedBanner text="তাপমাত্রা (T), চাপ (P), প্রভাবক ও বিক্রিয়ক/উৎপাদ যোগ করে লা শাতেলিয়ারের নীতি অনুযায়ী সাম্যাবস্থার সরণ পর্যবেক্ষণ করুন।" />

      {/* Reaction Selector */}
      <div className="flex flex-wrap gap-1.5">
        {Object.values(REACTIONS).map((item) => {
          const active = item.id === rxnId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectReaction(item.id)}
              className={`min-h-[58px] flex-1 min-w-[220px] rounded-2xl border p-2.5 text-left transition-colors sm:p-3.5 ${
                active
                  ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-slate-100 dark:text-slate-900'
                  : 'border-white/60 bg-white/75 text-slate-800 backdrop-blur-md hover:bg-white/95 dark:border-white/15 dark:bg-slate-900/70 dark:text-slate-200'
              }`}
            >
              <span className="block text-xs font-bold">{item.title}</span>
              <span className="mt-0.5 block font-mono text-[11.5px] opacity-90">
                <FormulaRenderer inline html={item.equationHtml} />{' '}
                <span className="ml-1 opacity-75">({item.deltaH})</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Synchronized Vessel + Real-Time Chart */}
      <EquilibriumCanvas simRef={simRef} isDark={isDark} />

      {/* Readouts */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl border border-white/60 bg-white/75 p-2.5 backdrop-blur-md shadow-xs dark:border-white/15 dark:bg-slate-900/70 sm:p-3.5">
          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">উৎপাদন হার (Yield)</p>
          <p className="font-mono text-base font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {formatBn(stats.yieldFrac * 100, 1)}%
          </p>
        </div>
        <div className="rounded-xl border border-white/60 bg-white/75 p-2.5 backdrop-blur-md shadow-xs dark:border-white/15 dark:bg-slate-900/70 sm:p-3.5">
          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">সাম্যধ্রুবক (Kc)</p>
          <p className="font-mono text-base font-semibold tabular-nums text-slate-800 dark:text-slate-100">
            {formatKc(stats.kc)}
          </p>
        </div>
        <div className="rounded-xl border border-white/60 bg-white/75 p-2.5 backdrop-blur-md shadow-xs dark:border-white/15 dark:bg-slate-900/70 sm:p-3.5">
          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">তাপমাত্রা (T)</p>
          <p className="font-mono text-base font-semibold tabular-nums text-slate-800 dark:text-slate-100">
            {toBengaliNumber(T)} K
          </p>
          <p className="text-[10px] text-slate-600 dark:text-slate-300">
            {toBengaliNumber(T - 273)} °C
          </p>
        </div>
        <div className="rounded-xl border border-white/60 bg-white/75 p-2.5 backdrop-blur-md shadow-xs dark:border-white/15 dark:bg-slate-900/70 sm:p-3.5">
          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">চাপ (P) ও Δn</p>
          <p className="font-mono text-base font-semibold tabular-nums text-slate-800 dark:text-slate-100">
            {toBengaliNumber(P)} atm
          </p>
          <p className="font-mono text-[10px] text-slate-600 dark:text-slate-300">
            Δn = {rxn.deltaN > 0 ? `+${rxn.deltaN}` : rxn.deltaN}
          </p>
        </div>
      </div>

      {/* Live Shift Alert Banner */}
      <div className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${alertClasses}`}>
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{shiftAlert.text}</span>
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-lg border border-current/25 px-2 text-[11px] font-bold hover:opacity-80"
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" />
          <span>রিসেট</span>
        </button>
      </div>

      {/* Le Chatelier Controls */}
      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
          <label className="block">
            <div className="mb-1 flex justify-between text-xs font-semibold text-slate-800 dark:text-slate-100">
              <span>তাপমাত্রা (T)</span>
              <span className="font-mono tabular-nums">{toBengaliNumber(T)} K ({toBengaliNumber(T - 273)} °C)</span>
            </div>
            <input
              type="range"
              min={200}
              max={800}
              step={10}
              value={T}
              onChange={(e) => handleTempChange(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-orange-500"
            />
          </label>

          <label className="block">
            <div className="mb-1 flex justify-between text-xs font-semibold text-slate-800 dark:text-slate-100">
              <span>চাপ (P)</span>
              <span className="font-mono tabular-nums">{toBengaliNumber(P)} atm</span>
            </div>
            <input
              type="range"
              min={1}
              max={200}
              step={1}
              value={P}
              onChange={(e) => handlePressureChange(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-sky-600"
            />
          </label>
        </div>

        <div className="flex flex-col justify-between gap-2.5 rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={handleAddReactant}
              className="inline-flex min-h-[44px] flex-1 min-w-[130px] items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3 text-xs font-bold text-white hover:bg-sky-700 dark:bg-sky-500 dark:text-slate-950"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>বিক্রিয়ক যোগ করুন</span>
            </button>
            <button
              type="button"
              onClick={handleAddProduct}
              className="inline-flex min-h-[44px] flex-1 min-w-[130px] items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-3 text-xs font-bold text-white hover:bg-amber-700 dark:bg-amber-500 dark:text-slate-950"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>উৎপাদ যোগ করুন</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              const next = !catalyst;
              setCatalyst(next);
              setShiftAlert({
                dir: 'none',
                text: next
                  ? `প্রভাবক (${rxn.catalystName}) চালু — সাম্যাবস্থায় দ্রুত পৌঁছাবে, তবে চূড়ান্ত উৎপাদন একই থাকবে!`
                  : 'প্রভাবক বন্ধ করা হয়েছে — বিক্রিয়ার গতি স্বাভাবিক অবস্থায় ফিরছে।',
              });
            }}
            className={`flex min-h-[46px] items-center justify-between rounded-xl border px-3.5 text-xs font-bold transition-colors ${
              catalyst
                ? 'border-amber-500 bg-amber-50/90 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200'
                : 'border-white/60 bg-white/60 text-slate-800 dark:border-white/15 dark:bg-slate-800/60 dark:text-slate-200'
            }`}
          >
            <span className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-amber-500" aria-hidden="true" />
              <span>প্রভাবক (Catalyst Fe)</span>
            </span>
            <span
              className={`rounded-md px-2 py-0.5 font-mono text-[10.5px] ${
                catalyst ? 'bg-amber-500 text-slate-950' : 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100'
              }`}
            >
              {catalyst ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Tab 2: 5-Step Derivation                                                   */
/* -------------------------------------------------------------------------- */

const STEPS = [
  {
    step: 1,
    title: 'ভরক্রিয়া সূত্র (Law of Mass Action)',
    explanation:
      'স্থির তাপমাত্রায় কোনো বিক্রিয়ার বেগ তার বিক্রিয়কগুলোর মোলার ঘনমাত্রার গুণফলের সমানুপাতিক হয়। সাধারণ উভমুখী বিক্রিয়া aA + bB ⇌ cC + dD এর জন্য সম্মুখ ও পশ্চাৎ বিক্রিয়ার হার:',
    formulaHtml: 'r<sub>f</sub> = k<sub>1</sub> [A]<sup>a</sup>[B]<sup>b</sup>  এবং  r<sub>b</sub> = k<sub>2</sub> [C]<sup>c</sup>[D]<sup>d</sup>',
    formulaLatex: 'r_f = k_1 [A]^a [B]^b ; r_b = k_2 [C]^c [D]^d',
    note: 'এখানে k₁ ও k₂ যথাক্রমে সম্মুখ ও পশ্চাৎ বিক্রিয়ার হার ধ্রুবক।',
  },
  {
    step: 2,
    title: 'সাম্যাবস্থার শর্ত ও K_c সমীকরণ',
    explanation:
      'সাম্যাবস্থায় পৌঁছানোর পর সম্মুখ ও পশ্চাৎ বিক্রিয়ার হার সমান হয়ে যায় (r_f = r_b)। এই দুই হার ধ্রুবকের অনুপাতই হলো মোলার সাম্যধ্রুবক K_c।',
    formulaHtml: 'K<sub>c</sub> = k<sub>1</sub> / k<sub>2</sub> = ([C]<sup>c</sup> [D]<sup>d</sup>) / ([A]<sup>a</sup> [B]<sup>b</sup>)',
    formulaLatex: 'K_c = \\frac{k_1}{k_2} ; K_c = \\frac{[C]^c [D]^d}{[A]^a [B]^b}',
    note: 'K_c-এর মান কেবল তাপমাত্রা বদলালেই পরিবর্তিত হয়।',
  },
  {
    step: 3,
    title: 'আংশিক চাপের ভিত্তিতে K_p সমীকরণ',
    explanation:
      'গ্যাসীয় বিক্রিয়ায় ঘনমাত্রার বদলে গ্যাসগুলোর আংশিক চাপ (P) ধরে সাম্যধ্রুবক K_p লেখা হয়:',
    formulaHtml: 'K<sub>p</sub> = (P<sub>C</sub><sup>c</sup> · P<sub>D</sub><sup>d</sup>) / (P<sub>A</sub><sup>a</sup> · P<sub>B</sub><sup>b</sup>)',
    formulaLatex: 'K_p = \\frac{P_C^c \\cdot P_D^d}{P_A^a \\cdot P_B^b}',
    note: 'যেমন হেবার পদ্ধতিতে K_p = P(NH₃)² / [P(N₂) · P(H₂)³]।',
  },
  {
    step: 4,
    title: 'আদর্শ গ্যাস সমীকরণ প্রয়োগ',
    explanation:
      'আদর্শ গ্যাস সমীকরণ PV = nRT থেকে প্রতিটি গ্যাসের আংশিক চাপকে মোলার ঘনমাত্রা C = n/V দিয়ে লেখা যায়: P_i = [i]RT।',
    formulaHtml: 'K<sub>p</sub> = ([C]<sup>c</sup>[D]<sup>d</sup> / [A]<sup>a</sup>[B]<sup>b</sup>) · (RT)<sup>(c+d) − (a+b)</sup>',
    formulaLatex: 'K_p = \\frac{[C]^c [D]^d}{[A]^a [B]^b} ; \\times (RT)^{(c+d)-(a+b)}',
    note: 'এখানে উৎপাদ ও বিক্রিয়কের গ্যাসীয় মোল সংখ্যার পার্থক্য Δn = (c + d) − (a + b)।',
  },
  {
    step: 5,
    title: 'K_p ও K_c-এর চূড়ান্ত সম্পর্ক',
    explanation:
      'ঘনমাত্রার অনুপাতটিকে K_c দিয়ে প্রতিস্থাপন করলেই K_p ও K_c-এর চূড়ান্ত সম্পর্কটি পাওয়া যায়:',
    formulaHtml: 'K<sub>p</sub> = K<sub>c</sub> (RT)<sup>Δn</sup>',
    formulaLatex: 'K_p = K_c (RT)^{\\Delta n}',
    note: 'যদি Δn = 0 হয় (যেমন H₂ + I₂ ⇌ 2HI), তবে K_p = K_c। হেবার পদ্ধতিতে Δn = −2।',
  },
];

function DerivationTab() {
  const [visible, setVisible] = useState(1);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/60 bg-white/75 px-3 py-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:px-5">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            ভরক্রিয়া সূত্র ও K_p = K_c(RT)^Δn প্রতিপাদন
          </h3>
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
            ধাপ {toBengaliNumber(visible)} / {toBengaliNumber(STEPS.length)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={visible <= 1}
            onClick={() => setVisible((s) => Math.max(1, s - 1))}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-white/60 bg-white/70 px-3 text-xs font-semibold text-slate-800 disabled:opacity-45 dark:border-white/15 dark:bg-slate-800/70 dark:text-slate-100"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>পূর্ববর্তী</span>
          </button>
          <button
            type="button"
            disabled={visible >= STEPS.length}
            onClick={() => setVisible((s) => Math.min(STEPS.length, s + 1))}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-sky-600 px-3.5 text-xs font-bold text-white disabled:opacity-45 dark:bg-sky-500 dark:text-slate-950"
          >
            <span>পরবর্তী ধাপ</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="h-2 overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700/80">
        <div
          className="h-full rounded-full bg-sky-600 transition-all duration-300 dark:bg-sky-400"
          style={{ width: `${(visible / STEPS.length) * 100}%` }}
        />
      </div>

      <div className="space-y-3">
        {STEPS.slice(0, visible).map((item) => (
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
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Tab 3: Why & How Accordions                                                */
/* -------------------------------------------------------------------------- */

const WHY_ITEMS = [
  {
    id: 'dynamic',
    q: 'সাম্যাবস্থাকে "গতিশীল সাম্যাবস্থা (Dynamic Equilibrium)" বলা হয় কেন?',
    a: 'রাসায়নিক সাম্যাবস্থায় বাইরে থেকে মনে হয় যেন বিক্রিয়া থেমে গেছে, কারণ বিক্রিয়ক ও উৎপাদের ঘনমাত্রায় কোনো বদল চোখে পড়ে না। কিন্তু আণবিক পর্যায়ে সম্মুখ ও পশ্চাৎ—দুটি বিক্রিয়াই সমান গতিতে অবিরাম চলতে থাকে (r_f = r_b)। প্রতি সেকেন্ডে যতগুলো NH₃ অণু তৈরি হয়, ঠিক ততগুলোই ভেঙে N₂ ও H₂-তে ফিরে আসে। তাই এটি স্থির নয়, বরং গতিশীল সাম্যাবস্থা।',
  },
  {
    id: 'haber-temp',
    q: 'হেবার পদ্ধতিতে কম তাপমাত্রা সুবিধাজনক হলেও শিল্পক্ষেত্রে ৪৫০°C–৫০০°C ও আয়রন প্রভাবক ব্যবহার করা হয় কেন?',
    a: 'হেবার পদ্ধতি তাপোৎপাদী (ΔH = −92 kJ), তাই লা-শাতেলিয়ার নীতি অনুসারে কম তাপমাত্রায় বেশি NH₃ পাওয়ার কথা। কিন্তু খুব কম তাপমাত্রায় অণুগুলোর গতিশক্তি কম থাকায় বিক্রিয়া ভীষণ ধীর হয়ে যায়—কারখানায় অর্থনৈতিকভাবে লাভজনক উৎপাদন হয় না। তাই ৪৫০°C–৫০০°C অপটিমাম তাপমাত্রা, Fe প্রভাবক ও ২০০ atm চাপ ব্যবহার করে গ্রহণযোগ্য গতিতে পর্যাপ্ত NH₃ তৈরি করা হয়।',
  },
  {
    id: 'catalyst',
    q: 'প্রভাবক সাম্যাবস্থার অবস্থান পরিবর্তন করে না কেন?',
    a: 'প্রভাবক (Catalyst) একটি সহজ বিকল্প পথ তৈরি করে সক্রিয়ণ শক্তি (E_a) কমিয়ে দেয়। তবে এটি সম্মুখ এবং পশ্চাৎ—উভয় বিক্রিয়ার গতিকেই ঠিক সমান অনুপাতে বাড়িয়ে দেয়। ফলে সাম্যাবস্থায় পৌঁছানোর সময় কমে যায় ঠিকই, কিন্তু উৎপাদ ও বিক্রিয়কের চূড়ান্ত অনুপাত বা উৎপাদন হার একই থাকে।',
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
              className="flex min-h-[56px] w-full items-center justify-between gap-3 px-3.5 py-3.5 text-left hover:bg-white/60 dark:hover:bg-slate-800/60 sm:px-4"
            >
              <div className="flex items-center gap-3">
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-100 font-mono text-xs font-bold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                  {toBengaliNumber(idx + 1)}
                </span>
                <span className="text-sm font-bold text-slate-900 dark:text-white">{item.q}</span>
              </div>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${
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
/* Tab 4: Virtual Practical — Haber Yield Curve Lab                           */
/* -------------------------------------------------------------------------- */

function PracticalTab() {
  const [curveMode, setCurveMode] = useState('pressure'); // 'pressure' | 'temp'
  const [T, setT] = useState(650);
  const [P, setP] = useState(100);
  const [readings, setReadings] = useState([
    { uid: 'init-1', T: 650, P: 20, y: computeEquilibriumStats('haber', 650, 20).yieldFrac * 100 },
    { uid: 'init-2', T: 650, P: 100, y: computeEquilibriumStats('haber', 650, 100).yieldFrac * 100 },
    { uid: 'init-3', T: 650, P: 200, y: computeEquilibriumStats('haber', 650, 200).yieldFrac * 100 },
  ]);

  const currentYield = computeEquilibriumStats('haber', T, P).yieldFrac * 100;

  const addReading = () => {
    setReadings((prev) => [
      ...prev,
      { uid: `${Date.now()}-${Math.random()}`, T, P, y: currentYield },
    ]);
  };

  const fillSeries = () => {
    if (curveMode === 'pressure') {
      const pList = [10, 40, 80, 120, 160, 200];
      setReadings(
        pList.map((pv) => ({
          uid: `p-${pv}`,
          T,
          P: pv,
          y: computeEquilibriumStats('haber', T, pv).yieldFrac * 100,
        }))
      );
    } else {
      const tList = [350, 450, 550, 650, 723, 800];
      setReadings(
        tList.map((tv) => ({
          uid: `t-${tv}`,
          T: tv,
          P,
          y: computeEquilibriumStats('haber', tv, P).yieldFrac * 100,
        }))
      );
    }
  };

  const sorted = useMemo(
    () => [...readings].sort((a, b) => (curveMode === 'pressure' ? a.P - b.P : a.T - b.T)),
    [readings, curveMode]
  );

  const svgW = 540;
  const svgH = 230;
  const padL = 50;
  const padR = 24;
  const padT = 22;
  const padB = 42;
  const xMin = curveMode === 'pressure' ? 0 : 200;
  const xMax = curveMode === 'pressure' ? 210 : 820;

  const toX = (val) => padL + ((val - xMin) / (xMax - xMin)) * (svgW - padL - padR);
  const toY = (pct) => svgH - padB - (pct / 100) * (svgH - padT - padB);
  const points = sorted
    .map((r) => `${toX(curveMode === 'pressure' ? r.P : r.T)},${toY(r.y)}`)
    .join(' ');

  return (
    <div className="space-y-4">
      <div className="space-y-4 rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <PracticalStepHeader
              step={1}
              title="পরীক্ষার মান ঠিক করুন"
              hint="হেবার পদ্ধতিতে লেখচিত্রের অক্ষ, তাপমাত্রা ও চাপ ঠিক করুন"
              className="mb-0"
            />
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setCurveMode('pressure')}
                className={`min-h-[36px] rounded-xl px-3 text-xs font-bold ${
                  curveMode === 'pressure'
                    ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950'
                    : 'bg-white/70 text-slate-800 dark:bg-slate-800/70 dark:text-slate-200'
                }`}
              >
                চাপ বনাম উৎপাদন
              </button>
              <button
                type="button"
                onClick={() => setCurveMode('temp')}
                className={`min-h-[36px] rounded-xl px-3 text-xs font-bold ${
                  curveMode === 'temp'
                    ? 'bg-orange-600 text-white dark:bg-orange-500 dark:text-slate-950'
                    : 'bg-white/70 text-slate-800 dark:bg-slate-800/70 dark:text-slate-200'
                }`}
              >
                তাপমাত্রা বনাম উৎপাদন
              </button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <div className="mb-1 flex justify-between text-xs font-semibold text-slate-800 dark:text-slate-100">
                <span>তাপমাত্রা (T)</span>
                <span className="font-mono">{toBengaliNumber(T)} K</span>
              </div>
              <input
                type="range"
                min={200}
                max={800}
                step={10}
                value={T}
                onChange={(e) => setT(Number(e.target.value))}
                className="h-2.5 w-full cursor-pointer accent-orange-500"
              />
            </label>
            <label className="block">
              <div className="mb-1 flex justify-between text-xs font-semibold text-slate-800 dark:text-slate-100">
                <span>চাপ (P)</span>
                <span className="font-mono">{toBengaliNumber(P)} atm</span>
              </div>
              <input
                type="range"
                min={1}
                max={200}
                step={1}
                value={P}
                onChange={(e) => setP(Number(e.target.value))}
                className="h-2.5 w-full cursor-pointer accent-sky-600"
              />
            </label>
          </div>
        </div>

        <div className="border-t border-white/50 pt-3 dark:border-white/10">
          <PracticalStepHeader step={2} title="রিডিং সংগ্রহ করুন" />
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={addReading}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>রিডিং নিন (NH₃ = {formatBn(currentYield, 1)}%)</span>
            </button>
            <button
              type="button"
              onClick={fillSeries}
              className="min-h-[42px] rounded-xl border border-white/60 bg-white/70 px-3.5 text-xs font-semibold text-slate-800 hover:bg-white dark:border-white/15 dark:bg-slate-800/70 dark:text-slate-100"
            >
              আদর্শ বক্ররেখা তৈরি করুন
            </button>
            <button
              type="button"
              onClick={() => setReadings([])}
              className="inline-flex min-h-[42px] items-center gap-1 rounded-xl border border-white/60 bg-white/55 px-3 text-xs font-semibold text-slate-700 hover:bg-white dark:border-white/15 dark:bg-slate-800/60 dark:text-slate-200"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>রিসেট</span>
            </button>
          </div>
        </div>
      </div>

      {/* Step 3: SVG Curve */}
      <div className="overflow-x-auto rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <PracticalStepHeader step={3} title="পর্যবেক্ষণ সারণি ও গ্রাফ" />
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full min-w-[300px]">
          {[0, 25, 50, 75, 100].map((v) => {
            const y = toY(v);
            return (
              <g key={v}>
                <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke="#94a3b8" strokeOpacity="0.22" strokeDasharray="3 3" />
                <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#64748b" fontFamily="IBM Plex Mono, monospace">
                  {v}%
                </text>
              </g>
            );
          })}
          <line x1={padL} y1={padT} x2={padL} y2={svgH - padB} stroke="#64748b" strokeWidth="1.4" />
          <line x1={padL} y1={svgH - padB} x2={svgW - padR} y2={svgH - padB} stroke="#64748b" strokeWidth="1.4" />
          <text x={(padL + svgW - padR) / 2} y={svgH - 10} textAnchor="middle" fontSize="11" fill="#475569" fontFamily="Noto Sans Bengali, sans-serif">
            {curveMode === 'pressure' ? 'চাপ P (atm)' : 'তাপমাত্রা T (K)'}
          </text>
          {sorted.length >= 2 && (
            <polyline
              fill="none"
              stroke={curveMode === 'pressure' ? '#0284c7' : '#ea580c'}
              strokeWidth="2.8"
              strokeLinejoin="round"
              points={points}
            />
          )}
          {sorted.map((r) => {
            const xv = curveMode === 'pressure' ? r.P : r.T;
            const x = toX(xv);
            const y = toY(r.y);
            return (
              <g key={r.uid}>
                <circle
                  cx={x}
                  cy={y}
                  r="5"
                  fill={curveMode === 'pressure' ? '#0284c7' : '#ea580c'}
                  stroke="#fff"
                  strokeWidth="2"
                />
                <text x={x} y={y - 9} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#0f172a" fontFamily="IBM Plex Mono, monospace">
                  {r.y.toFixed(0)}%
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Observation Table */}
      <div className="overflow-hidden rounded-2xl border border-white/60 bg-white/75 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70">
        <div className="w-full overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-white/60 text-slate-700 dark:bg-slate-950/40 dark:text-slate-200">
              <tr>
                <th className="px-2 py-2 font-semibold">#</th>
                <th className="px-2 py-2 font-semibold">তাপমাত্রা (T)</th>
                <th className="px-2 py-2 font-semibold">চাপ (P)</th>
                <th className="px-2 py-2 font-semibold">NH₃ (%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-white/10">
              {readings.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-5 text-center text-slate-600 dark:text-slate-300">
                    স্লাইডার পরিবর্তন করে <strong>“রিডিং নিন”</strong> বাটনে চাপ দিন।
                  </td>
                </tr>
              ) : (
                sorted.map((row, idx) => (
                  <tr key={row.uid}>
                    <td className="px-2 py-2 font-mono font-semibold text-slate-700 dark:text-slate-200">{toBengaliNumber(idx + 1)}</td>
                    <td className="px-2 py-2 font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-100">
                      {toBengaliNumber(row.T)} K
                    </td>
                    <td className="px-2 py-2 font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-100">
                      {toBengaliNumber(row.P)} atm
                    </td>
                    <td className="px-2 py-2 font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {formatBn(row.y, 1)}%
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Tab 5: Real-World Applications                                             */
/* -------------------------------------------------------------------------- */

function ApplicationTab() {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <div className="mb-2 flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
          <Factory className="h-5 w-5" aria-hidden="true" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            ইউরিয়া সার কারখানায় অ্যামোনিয়া উৎপাদন
          </h4>
        </div>
        <p className="text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200">
          বাংলাদেশের কৃষি ও খাদ্য নিরাপত্তায় ইউরিয়া সারের মূল কাঁচামাল NH₃। হেবার-বশ পদ্ধতিতে ২০০ atm চাপ, ৪৫০–৫০০°C তাপমাত্রা ও Fe প্রভাবক ব্যবহার করে তৈরি NH₃ ঠান্ডা করে সরিয়ে নেওয়া হয়, যেন বিক্রিয়া অনবরত ডানে চলতে থাকে।
        </p>
        <div className="mt-3 rounded-xl border border-white/50 bg-white/60 px-3 py-2 font-mono text-[11px] font-semibold text-slate-800 dark:border-white/10 dark:bg-slate-800/60 dark:text-slate-100">
          N₂ + 3H₂ ⇌ 2NH₃  (ΔH = −92 kJ)
        </div>
      </div>

      <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <div className="mb-2 flex items-center gap-2 text-sky-600 dark:text-sky-400">
          <CupSoda className="h-5 w-5" aria-hidden="true" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            কোমল পানীয়ের বোতলে CO₂ সাম্যাবস্থা
          </h4>
        </div>
        <p className="text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200">
          উচ্চ চাপে বোতলজাত পানীয়ের ভেতর CO₂ পানিতে গুলে কার্বনিক অ্যাসিড (H₂CO₃) সাম্যাবস্থায় থাকে। ছিপি খুলতেই চাপ হঠাৎ কমে যায়—আর সাম্যাবস্থা বামে সরে গিয়ে ঝাঁঝালো CO₂ গ্যাস বুদবুদ হয়ে বেরিয়ে আসে।
        </p>
        <div className="mt-3 rounded-xl border border-white/50 bg-white/60 px-3 py-2 font-mono text-[11px] font-semibold text-slate-800 dark:border-white/10 dark:bg-slate-800/60 dark:text-slate-100">
          CO₂(g) + H₂O(l) ⇌ H₂CO₃(aq)
        </div>
      </div>

      <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <div className="mb-2 flex items-center gap-2 text-rose-600 dark:text-rose-400">
          <HeartPulse className="h-5 w-5" aria-hidden="true" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            রক্তে অক্সিজেন-হিমোগ্লোবিন সাম্যাবস্থা
          </h4>
        </div>
        <p className="text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200">
          ফুসফুসে O₂-এর চাপ বেশি বলে সাম্যাবস্থা ডানে সরে অক্সিহিমোগ্লোবিন গড়ে ওঠে। আবার পেশিতে অক্সিজেনের ঘনমাত্রা কম থাকায় সাম্যাবস্থা বামে সরে গিয়ে O₂ মুক্ত করে কোষে পৌঁছে দেয়। পাহাড়ের উঁচুতে O₂ কমে গেলে তাই শ্বাসকষ্ট হয়।
        </p>
        <div className="mt-3 rounded-xl border border-white/50 bg-white/60 px-3 py-2 font-mono text-[11px] font-semibold text-slate-800 dark:border-white/10 dark:bg-slate-800/60 dark:text-slate-100">
          Hb + 4O₂ ⇌ Hb(O₂)₄
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Main Export                                                                */
/* -------------------------------------------------------------------------- */

export function EquilibriumLab({ topic, activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;

  return (
    <div className="space-y-3">
      {topic?.title && (
        <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
          <FlaskConical className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
          <span>{topic.title} — গতিশীল সাম্যাবস্থা ও লা-শাতেলিয়ার নীতি</span>
        </div>
      )}
      <SimulationTab />
    </div>
  );
}
