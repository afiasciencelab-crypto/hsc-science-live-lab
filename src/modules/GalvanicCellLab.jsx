import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BatteryCharging,
  Car,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Plus,
  Shield,
  Trash2,
  Zap,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { toBengaliNumber } from '../data/subjects';

const ANODES = [
  { id: 'zn', sym: 'Zn', ion: 'Zn²⁺', name: 'জিংক (Zn)', e0Ox: 0.76, metalColor: '#94a3b8', n: 2 },
  { id: 'mg', sym: 'Mg', ion: 'Mg²⁺', name: 'ম্যাগনেসিয়াম (Mg)', e0Ox: 2.37, metalColor: '#cbd5e1', n: 2 },
  { id: 'fe', sym: 'Fe', ion: 'Fe²⁺', name: 'আয়রন (Fe)', e0Ox: 0.44, metalColor: '#64748b', n: 2 },
];

const CATHODES = [
  { id: 'cu', sym: 'Cu', ion: 'Cu²⁺', name: 'কপার (Cu)', e0Red: 0.34, metalColor: '#c2410c', solRgb: '2,132,199', n: 2 },
  { id: 'ag', sym: 'Ag', ion: 'Ag⁺', name: 'সিলভার (Ag)', e0Red: 0.8, metalColor: '#e2e8f0', solRgb: '148,163,184', n: 1 },
];

function computeNernst(anode, cathode, cAnode, cCathode) {
  const e0 = anode.e0Ox + cathode.e0Red;
  // Balanced reaction uses n = 2 electrons (for Ag⁺: 2Ag⁺ + 2e⁻ -> 2Ag => Q = [M²⁺]/[Ag⁺]²)
  const q = cathode.id === 'ag' ? cAnode / (cCathode * cCathode) : cAnode / cCathode;
  const eCell = e0 - (0.0592 / 2) * Math.log10(Math.max(1e-6, q));
  return { e0, q, eCell };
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
/* Animated Daniell / Galvanic Cell HTML5 Canvas                              */
/* -------------------------------------------------------------------------- */

function GalvanicCanvas({ anode, cathode, cAnode, cCathode, eCell, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const stateRef = useRef({
    anode,
    cathode,
    cAnode,
    cCathode,
    eCell,
    isDark,
    t: 0,
  });

  useEffect(() => {
    stateRef.current.anode = anode;
    stateRef.current.cathode = cathode;
    stateRef.current.cAnode = cAnode;
    stateRef.current.cCathode = cCathode;
    stateRef.current.eCell = eCell;
    stateRef.current.isDark = isDark;
  }, [anode, cathode, cAnode, cCathode, eCell, isDark]);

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
      const nextHeight = nextWidth < 520 ? 255 : 330;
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
      const dark = st.isDark;
      const activeFlow = Math.max(0.15, Math.min(2.2, st.eCell));
      st.t += dt * (st.eCell > 0.02 ? activeFlow : 0);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = dark ? '#0b1220' : '#f8fafc';
      ctx.fillRect(0, 0, width, height);

      const leftCx = width * 0.25;
      const rightCx = width * 0.75;
      const bw = Math.min(165, width * 0.34);
      const bh = Math.max(76, height - 158);
      const bTop = height - bh - 38;
      const liqTop = bTop + bh * 0.24;
      const liqH = bTop + bh - liqTop;

      // Left beaker: Anode solution (clear)
      ctx.fillStyle = dark ? 'rgba(148,163,184,0.16)' : 'rgba(203,213,225,0.4)';
      ctx.beginPath();
      ctx.roundRect(leftCx - bw / 2, liqTop, bw, liqH, [0, 0, 12, 12]);
      ctx.fill();

      // Right beaker: Cathode solution (blue fades as [Cu2+] drops)
      const catAlpha = Math.max(0.08, Math.min(0.62, 0.12 + (st.cCathode / 2) * 0.5));
      ctx.fillStyle = `rgba(${st.cathode.solRgb}, ${catAlpha})`;
      ctx.beginPath();
      ctx.roundRect(rightCx - bw / 2, liqTop, bw, liqH, [0, 0, 12, 12]);
      ctx.fill();

      // Draw beaker glass walls
      const drawBeakerGlass = (cx) => {
        const bx = cx - bw / 2;
        ctx.strokeStyle = dark ? '#94a3b8' : '#475569';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(bx - 4, bTop);
        ctx.lineTo(bx, bTop + 4);
        ctx.lineTo(bx, bTop + bh - 12);
        ctx.quadraticCurveTo(bx, bTop + bh, bx + 12, bTop + bh);
        ctx.lineTo(bx + bw - 12, bTop + bh);
        ctx.quadraticCurveTo(bx + bw, bTop + bh, bx + bw, bTop + bh - 12);
        ctx.lineTo(bx + bw, bTop + 4);
        ctx.lineTo(bx + bw + 4, bTop);
        ctx.stroke();
      };
      drawBeakerGlass(leftCx);
      drawBeakerGlass(rightCx);

      // Electrodes (Anode on left corrodes slightly, Cathode on right plates slightly)
      const anX = leftCx - bw * 0.24;
      const catX = rightCx + bw * 0.24;
      const elTop = bTop - 24;
      const elBottom = bTop + bh - 14;

      ctx.fillStyle = st.anode.metalColor;
      ctx.fillRect(anX - 11, elTop, 22, elBottom - elTop);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(anX - 11, elTop, 22, elBottom - elTop);

      ctx.fillStyle = st.cathode.metalColor;
      ctx.fillRect(catX - 13, elTop, 26, elBottom - elTop);
      ctx.strokeRect(catX - 13, elTop, 26, elBottom - elTop);

      // Subtle copper plating sheen on cathode
      ctx.fillStyle = 'rgba(251,146,60,0.45)';
      ctx.fillRect(catX - 15, liqTop + 4, 2.5, liqH - 18);
      ctx.fillRect(catX + 12.5, liqTop + 4, 2.5, liqH - 18);

      // U-shaped Salt Bridge (KCl)
      const sbLeft = leftCx + bw * 0.2;
      const sbRight = rightCx - bw * 0.2;
      const sbTop = bTop - 16;
      const sbDeep = liqTop + 46;

      ctx.save();
      ctx.strokeStyle = dark ? '#e2e8f0' : '#475569';
      ctx.lineWidth = 22;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(sbLeft, sbDeep);
      ctx.lineTo(sbLeft, sbTop);
      ctx.lineTo(sbRight, sbTop);
      ctx.lineTo(sbRight, sbDeep);
      ctx.stroke();

      ctx.strokeStyle = dark ? '#1e293b' : '#f1f5f9';
      ctx.lineWidth = 17;
      ctx.beginPath();
      ctx.moveTo(sbLeft, sbDeep);
      ctx.lineTo(sbLeft, sbTop);
      ctx.lineTo(sbRight, sbTop);
      ctx.lineTo(sbRight, sbDeep);
      ctx.stroke();
      ctx.restore();

      // Animated K+ (purple) moving right -> Cathode, Cl- (emerald) moving left -> Anode
      for (let i = 0; i < 3; i++) {
        const fracK = (st.t * 0.28 + i / 3) % 1;
        const kx = sbLeft + (sbRight - sbLeft) * fracK;
        const ky = sbTop - 3;
        ctx.fillStyle = '#a855f7';
        ctx.beginPath();
        ctx.arc(kx, ky, 4.5, 0, Math.PI * 2);
        ctx.fill();

        const fracCl = (st.t * 0.28 + i / 3) % 1;
        const clx = sbRight - (sbRight - sbLeft) * fracCl;
        const cly = sbTop + 4;
        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.arc(clx, cly, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = dark ? '#cbd5e1' : '#334155';
      ctx.font = '700 9px "IBM Plex Mono", "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('লবণ সেতু (KCl): ← Cl⁻ | K⁺ →', width * 0.5, sbTop - 16);

      // External wire with Voltmeter & glowing LED
      const wireY = 46;
      ctx.strokeStyle = dark ? '#94a3b8' : '#334155';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(anX, elTop);
      ctx.lineTo(anX, wireY);
      ctx.lineTo(catX, wireY);
      ctx.lineTo(catX, elTop);
      ctx.stroke();

      // Animated electrons (e⁻) moving from Anode -> Cathode
      const eCount = 7;
      for (let i = 0; i < eCount; i++) {
        const u = (st.t * 0.35 + i / eCount) % 1;
        const ex = anX + (catX - anX) * u;
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(ex, wireY, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Digital Voltmeter badge at center of wire
      const vmW = 112;
      const vmH = 38;
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = st.eCell > 0.05 ? '#10b981' : '#ef4444';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(width * 0.5 - vmW / 2, wireY - vmH / 2, vmW, vmH, 9);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#34d399';
      ctx.font = '800 15px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${st.eCell.toFixed(3)} V`, width * 0.5, wireY + 5);

      // Tiny LED on right side of wire
      const ledX = width * 0.68;
      ctx.save();
      if (st.eCell > 0.1) {
        ctx.shadowColor = '#facc15';
        ctx.shadowBlur = Math.min(20, st.eCell * 10);
      }
      ctx.fillStyle = st.eCell > 0.1 ? '#fde047' : '#475569';
      ctx.beginPath();
      ctx.arc(ledX, wireY, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Anode & Cathode labels below beakers
      ctx.fillStyle = dark ? '#f8fafc' : '#0f172a';
      ctx.font = '700 11px "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`অ্যানোড (−): ${st.anode.sym} | ${st.anode.ion}`, leftCx, bTop + bh + 18);
      ctx.fillText(`ক্যাথোড (+): ${st.cathode.ion} | ${st.cathode.sym}`, rightCx, bTop + bh + 18);

      ctx.fillStyle = dark ? '#94a3b8' : '#64748b';
      ctx.font = '600 9.5px "IBM Plex Mono", monospace';
      ctx.fillText(`${st.anode.sym} → ${st.anode.ion} + 2e⁻`, leftCx, bTop + bh + 34);
      ctx.fillText(
        st.cathode.id === 'ag'
          ? `2Ag⁺ + 2e⁻ → 2Ag`
          : `Cu²⁺ + 2e⁻ → Cu`,
        rightCx,
        bTop + bh + 34
      );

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
      className="w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-xs dark:border-slate-700 dark:bg-slate-900"
    >
      <canvas ref={canvasRef} className="block w-full" aria-label="গ্যালভানিক কোষ ও লবণ সেতু সিমুলেশন" />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Tab 1: Simulation                                                          */
/* -------------------------------------------------------------------------- */

function SimulationTab() {
  const isDark = useIsDarkMode();
  const [anodeId, setAnodeId] = useState('zn');
  const [cathodeId, setCathodeId] = useState('cu');
  const [cAnode, setCAnode] = useState(1.0);
  const [cCathode, setCCathode] = useState(1.0);

  const anode = ANODES.find((a) => a.id === anodeId) || ANODES[0];
  const cathode = CATHODES.find((c) => c.id === cathodeId) || CATHODES[0];
  const { e0, q, eCell } = useMemo(
    () => computeNernst(anode, cathode, cAnode, cCathode),
    [anode, cathode, cAnode, cCathode]
  );

  return (
    <div className="space-y-4">
      <GuidedBanner text="অ্যানোড ও ক্যাথোড ধাতু এবং আয়নের ঘনমাত্রা বদলে নার্নস্ট সমীকরণ অনুযায়ী কোষ বিভব (Ecell) ও ইলেকট্রন প্রবাহ দেখুন।" />

      <GalvanicCanvas
        anode={anode}
        cathode={cathode}
        cAnode={cAnode}
        cCathode={cCathode}
        eCell={eCell}
        isDark={isDark}
      />

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl border border-white/60 bg-white/75 p-2.5 backdrop-blur-md shadow-xs dark:border-white/15 dark:bg-slate-900/70 sm:p-3.5">
          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">কোষ বিভব (Ecell)</p>
          <p className="font-mono text-base font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
            {formatBn(eCell, 3)} V
          </p>
        </div>
        <div className="rounded-xl border border-white/60 bg-white/75 p-2.5 backdrop-blur-md shadow-xs dark:border-white/15 dark:bg-slate-900/70 sm:p-3.5">
          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">প্রমাণ বিভব (E°cell)</p>
          <p className="font-mono text-base font-semibold tabular-nums text-slate-800 dark:text-slate-100">
            {formatBn(e0, 2)} V
          </p>
        </div>
        <div className="rounded-xl border border-white/60 bg-white/75 p-2.5 backdrop-blur-md shadow-xs dark:border-white/15 dark:bg-slate-900/70 sm:p-3.5">
          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">বিক্রিয়া কোশেন্ট (Q)</p>
          <p className="font-mono text-base font-semibold tabular-nums text-sky-700 dark:text-sky-300">
            {formatBn(q, 2)}
          </p>
        </div>
        <div className="rounded-xl border border-white/60 bg-white/75 p-2.5 backdrop-blur-md shadow-xs dark:border-white/15 dark:bg-slate-900/70 sm:p-3.5">
          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">কোষ সংকেত</p>
          <p className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-100">
            {anode.sym}|{anode.ion}||{cathode.ion}|{cathode.sym}
          </p>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
          <p className="text-xs font-bold text-slate-900 dark:text-white">অ্যানোড নির্বাচন (জারণ)</p>
          <div className="flex flex-wrap gap-1.5">
            {ANODES.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setAnodeId(a.id)}
                className={`min-h-[38px] flex-1 basis-[70px] rounded-xl border text-xs font-bold transition-all ${
                  anodeId === a.id
                    ? 'border-slate-900 bg-slate-900 text-white shadow-xs dark:border-white/80 dark:bg-slate-100 dark:text-slate-900'
                    : 'border-white/60 bg-white/60 text-slate-700 hover:bg-white/90 dark:border-white/15 dark:bg-slate-800/60 dark:text-slate-200'
                }`}
              >
                {a.sym}
              </button>
            ))}
          </div>
          <label className="block">
            <div className="mb-1 flex justify-between text-xs font-semibold text-slate-800 dark:text-slate-100">
              <span>[{anode.ion}] ঘনমাত্রা</span>
              <span className="font-mono">{cAnode.toFixed(2)} M</span>
            </div>
            <input
              type="range"
              min={0.01}
              max={2.0}
              step={0.01}
              value={cAnode}
              onChange={(e) => setCAnode(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-slate-600"
            />
          </label>
        </div>

        <div className="space-y-3 rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
          <p className="text-xs font-bold text-slate-900 dark:text-white">ক্যাথোড নির্বাচন (বিজারণ)</p>
          <div className="flex flex-wrap gap-1.5">
            {CATHODES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCathodeId(c.id)}
                className={`min-h-[38px] flex-1 basis-[115px] rounded-xl border px-2 text-xs font-bold transition-all ${
                  cathodeId === c.id
                    ? 'border-orange-600 bg-orange-600 text-white shadow-xs'
                    : 'border-white/60 bg-white/60 text-slate-700 hover:bg-white/90 dark:border-white/15 dark:bg-slate-800/60 dark:text-slate-200'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
          <label className="block">
            <div className="mb-1 flex justify-between text-xs font-semibold text-slate-800 dark:text-slate-100">
              <span>[{cathode.ion}] ঘনমাত্রা</span>
              <span className="font-mono">{cCathode.toFixed(2)} M</span>
            </div>
            <input
              type="range"
              min={0.01}
              max={2.0}
              step={0.01}
              value={cCathode}
              onChange={(e) => setCCathode(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-sky-600"
            />
          </label>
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
    title: 'অর্ধকোষ বিক্রিয়া (জারণ ও বিজারণ)',
    explanation: 'অ্যানোডে (বামে) ধাতু ইলেকট্রন ছেড়ে জারিত হয় এবং ক্যাথোডে (ডানে) দ্রবণের আয়ন ইলেকট্রন গ্রহণ করে বিজারিত হয়।',
    formulaHtml: 'Zn → Zn<sup>2+</sup> + 2e<sup>−</sup>  |  Cu<sup>2+</sup> + 2e<sup>−</sup> → Cu',
    formulaLatex: '\\text{Zn} \\rightarrow \\text{Zn}^{2+} + 2e^- ; \\text{Cu}^{2+} + 2e^- \\rightarrow \\text{Cu}',
    note: 'ইলেকট্রন সর্বদা বহিঃস্থ তার দিয়ে অ্যানোড থেকে ক্যাথোডে যায়।',
  },
  {
    step: 2,
    title: 'কোষ সংকেত (Cell Notation)',
    explanation: 'আন্তর্জাতিক IUPAC নিয়ম অনুযায়ী বামে অ্যানোড, মাঝে দুটি খাড়া রেখা (|| = লবণ সেতু) এবং ডানে ক্যাথোড লেখা হয়।',
    formulaHtml: 'Zn(s) | Zn<sup>2+</sup>(aq) || Cu<sup>2+</sup>(aq) | Cu(s)',
    formulaLatex: '\\text{Zn}(s)\\,\\mid\\,\\text{Zn}^{2+}(aq)\\,\\Vert\\,\\text{Cu}^{2+}(aq)\\,\\mid\\,\\text{Cu}(s)',
    note: 'একক খাড়া রেখা (|) দশা সীমানা বোঝায়।',
  },
  {
    step: 3,
    title: 'প্রমাণ কোষ বিভব (E°_cell)',
    explanation: '২৫°C তাপমাত্রা ও ১ M ঘনমাত্রায় অ্যানোডের জারণ বিভব ও ক্যাথোডের বিজারণ বিভবের যোগফলই প্রমাণ কোষ বিভব।',
    formulaHtml: 'E°<sub>cell</sub> = E°<sub>ox</sub>(anode) + E°<sub>red</sub>(cathode)',
    formulaLatex: 'E^\\circ_{\\text{cell}} = E^\\circ_{\\text{ox}}(\\text{anode}) + E^\\circ_{\\text{red}}(\\text{cathode})',
    note: 'ড্যানিয়েল কোষে: E° = (+0.76) + (+0.34) = +1.10 V।',
  },
  {
    step: 4,
    title: 'নার্নস্ট সমীকরণ (যে কোনো তাপমাত্রায়)',
    explanation: 'আয়নের ঘনমাত্রা ১ M না হলে মুক্ত শক্তির পরিবর্তন (ΔG = ΔG° + RT ln Q) থেকে নার্নস্ট সমীকরণ পাওয়া যায়।',
    formulaHtml: 'E<sub>cell</sub> = E°<sub>cell</sub> − (RT / nF) ln Q',
    formulaLatex: 'E_{\\text{cell}} = E^\\circ_{\\text{cell}} - \\frac{RT}{nF}\\ln Q',
    note: 'এখানে Q = [অ্যানোড আয়ন] / [ক্যাথোড আয়ন] এবং n = বিনিময়কৃত ইলেকট্রন সংখ্যা।',
  },
  {
    step: 5,
    title: '২৫°C তাপমাত্রায় ব্যবহারিক নার্নস্ট সমীকরণ',
    explanation: 'T = 298 K, R = 8.314, F = 96500 C বসিয়ে প্রাকৃতিক লগ (ln) কে সাধারণ লগ (log₁₀)-এ রূপান্তর করলে পাওয়া যায়:',
    formulaHtml: 'E<sub>cell</sub> = E°<sub>cell</sub> − (0.0592 / n) log<sub>10</sub>([Anode] / [Cathode])',
    formulaLatex: 'E_{\\text{cell}} = E^\\circ_{\\text{cell}} - \\frac{0.0592}{n}\\log_{10}\\!\\left(\\frac{[\\text{Anode}]}{[\\text{Cathode}]}\\right)',
    note: 'ক্যাথোড আয়নের ঘনমাত্রা বাড়ালে বা অ্যানোড আয়নের ঘনমাত্রা কমালে E_cell বৃদ্ধি পায়।',
  },
];

function DerivationTab() {
  const [visible, setVisible] = useState(1);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/60 bg-white/75 px-3 py-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:px-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            কোষ সংকেত, E°_cell ও নার্নস্ট সমীকরণের প্রতিপাদন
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
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-white/60 bg-white/65 px-3 text-xs font-semibold text-slate-800 disabled:opacity-45 dark:border-white/15 dark:bg-slate-800/65 dark:text-slate-100"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>পূর্ববর্তী</span>
          </button>
          <button
            type="button"
            disabled={visible >= STEPS.length}
            onClick={() => setVisible((s) => Math.min(STEPS.length, s + 1))}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-sky-600 px-3.5 text-xs font-bold text-white shadow-xs disabled:opacity-45 dark:bg-sky-500 dark:text-slate-950"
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
            <FormulaRenderer latex={item.formulaLatex} html={item.formulaHtml} label="" className="py-3 text-[13px] sm:text-base" />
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
    id: 'salt-bridge',
    q: 'লবণ সেতু না থাকলে তড়িৎ প্রবাহ কিছুক্ষণ পর বন্ধ হয়ে যায় কেন?',
    a: 'অ্যানোড পাত্রে অনবরত Zn²⁺ আয়ন জমা হতে থাকায় সেটা বেশি ধনাত্মক হয়ে পড়ে, আর ক্যাথোড পাত্রে Cu²⁺ খরচ হওয়ায় সেটি বেশি ঋণাত্মক (SO₄²⁻) হয়ে যায়। ফলে ইলেকট্রন আর এগোতে পারে না। লবণ সেতু (KCl) তখন অ্যানোডে Cl⁻ এবং ক্যাথোডে K⁺ আয়ন পাঠিয়ে দুই দ্রবণের তড়িৎ ভারসাম্য বজায় রাখে ও বর্তনী সচল রাখে।',
  },
  {
    id: 'anode-mass',
    q: 'অ্যানোড ক্ষয় হয় কিন্তু ক্যাথোডের ভর বাড়ে কেন?',
    a: 'অ্যানোডে কঠিন ধাতু (Zn) ২টি ইলেকট্রন ছেড়ে Zn²⁺ আয়ন হয়ে দ্রবণে চলে যায়—ফলে ধাতব পাতটি ক্ষয়ে পাতলা হতে থাকে। উল্টো দিকে ক্যাথোডে দ্রবণের Cu²⁺ আয়ন ওই ইলেকট্রন গ্রহণ করে কঠিন তামা (Cu) হয়ে পাতের গায়ে জমা হতে থাকে, তাই ক্যাথোডের ওজন বাড়ে।',
  },
  {
    id: 'she',
    q: 'প্রমাণ তড়িৎদ্বার বিভব মাপতে হাইড্রোজেন তড়িৎদ্বার (SHE) কেন ব্যবহৃত হয়?',
    a: 'যেকোনো একটি একা অর্ধকোষের পরম বিভব কখনো সরাসরি মাপা যায় না; মাপা যায় কেবল দুটি অর্ধকোষের বিভব পার্থক্য। তাই আন্তর্জাতিকভাবে প্রমাণ হাইড্রোজেন তড়িৎদ্বার (SHE: ১ atm H₂ গ্যাস, ১ M H⁺, ২৫°C)-এর বিভবকে ঠিক ০.০০ V ধরে নিয়ে এর সাপেক্ষে বাকি সব ধাতুর বিভব হিসাব করা হয়।',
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
              className="flex min-h-[54px] w-full items-center justify-between gap-3 px-3 py-3 text-left transition-colors hover:bg-white/60 dark:hover:bg-slate-800/60 sm:px-4"
            >
              <div className="flex items-center gap-3">
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-100/90 font-mono text-xs font-bold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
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

/* -------------------------------------------------------------------------- */
/* Tab 4: Virtual Practical — log Q vs E_cell Nernst Straight Line            */
/* -------------------------------------------------------------------------- */

function PracticalTab() {
  const [cZn, setCZn] = useState(0.5);
  const cCu = 1.0;
  const logQ = Math.log10(cZn / cCu);
  const eCell = 1.1 - 0.0296 * logQ;

  const [readings, setReadings] = useState([
    { uid: 'n1', zn: 0.01, logQ: -2, e: 1.1592 },
    { uid: 'n2', zn: 0.1, logQ: -1, e: 1.1296 },
    { uid: 'n3', zn: 1.0, logQ: 0, e: 1.1 },
  ]);

  const addReading = () => {
    setReadings((prev) => [
      ...prev,
      { uid: `${Date.now()}`, zn: cZn, logQ, e: eCell },
    ]);
  };

  const fillIdeal = () => {
    const zs = [0.01, 0.05, 0.1, 0.5, 1.0, 2.0];
    setReadings(
      zs.map((z) => {
        const lq = Math.log10(z);
        return { uid: `z-${z}`, zn: z, logQ: lq, e: 1.1 - 0.0296 * lq };
      })
    );
  };

  const sorted = useMemo(() => [...readings].sort((a, b) => a.logQ - b.logQ), [readings]);

  const svgW = 540;
  const svgH = 225;
  const padL = 54;
  const padR = 24;
  const padT = 20;
  const padB = 40;
  const toX = (lq) => padL + ((lq + 2.1) / 2.6) * (svgW - padL - padR);
  const toY = (ev) => svgH - padB - ((ev - 1.07) / 0.11) * (svgH - padT - padB);
  const poly = sorted.map((r) => `${toX(r.logQ)},${toY(r.e)}`).join(' ');

  return (
    <div className="space-y-4">
      <div className="space-y-4 rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <div>
          <PracticalStepHeader
            step={1}
            title="পরীক্ষার মান ঠিক করুন"
            hint="ড্যানিয়েল কোষ নার্নস্ট যাচাই ([Cu²⁺] = ১.০ M স্থির)"
          />
          <label className="block">
            <div className="mb-1 flex flex-wrap justify-between gap-1 text-xs font-semibold text-slate-800 dark:text-slate-100">
              <span>[Zn²⁺] ঘনমাত্রা পরিবর্তন করুন</span>
              <span className="font-mono">
                {cZn.toFixed(2)} M · log Q = {logQ.toFixed(2)} → E = {eCell.toFixed(3)} V
              </span>
            </div>
            <input
              type="range"
              min={0.01}
              max={2.0}
              step={0.01}
              value={cZn}
              onChange={(e) => setCZn(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-emerald-600"
            />
          </label>
        </div>

        <div className="border-t border-white/50 pt-3 dark:border-white/10">
          <PracticalStepHeader step={2} title="রিডিং সংগ্রহ করুন" />
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={addReading}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>রিডিং নিন</span>
            </button>
            <button
              type="button"
              onClick={fillIdeal}
              className="min-h-[42px] rounded-xl border border-white/60 bg-white/75 px-3.5 text-xs font-semibold text-slate-800 hover:bg-white/95 dark:border-white/15 dark:bg-slate-800/75 dark:text-slate-100"
            >
              আদর্শ সরলরেখা প্লট করুন
            </button>
            <button
              type="button"
              onClick={() => setReadings([])}
              className="inline-flex min-h-[42px] items-center gap-1 rounded-xl border border-white/60 bg-white/60 px-3 text-xs font-semibold text-slate-600 hover:bg-white/90 dark:border-white/15 dark:bg-slate-800/60 dark:text-slate-300"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>রিসেট</span>
            </button>
          </div>
        </div>
      </div>

      {/* Step 3: SVG Nernst line */}
      <div className="overflow-x-auto rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <PracticalStepHeader step={3} title="পর্যবেক্ষণ সারণি ও গ্রাফ" />
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full min-w-[300px]">
          {[1.08, 1.1, 1.12, 1.14, 1.16].map((ev) => (
            <g key={ev}>
              <line x1={padL} y1={toY(ev)} x2={svgW - padR} y2={toY(ev)} stroke="#94a3b8" strokeOpacity="0.22" strokeDasharray="3 3" />
              <text x={padL - 8} y={toY(ev) + 4} textAnchor="end" fontSize="9.5" fill="#64748b" fontFamily="IBM Plex Mono, monospace">
                {ev.toFixed(2)}
              </text>
            </g>
          ))}
          <line x1={padL} y1={padT} x2={padL} y2={svgH - padB} stroke="#64748b" strokeWidth="1.4" />
          <line x1={padL} y1={svgH - padB} x2={svgW - padR} y2={svgH - padB} stroke="#64748b" strokeWidth="1.4" />
          <text x={(padL + svgW - padR) / 2} y={svgH - 8} textAnchor="middle" fontSize="11" fill="#475569" fontFamily="Noto Sans Bengali, sans-serif">
            log Q = log₁₀([Zn²⁺] / [Cu²⁺])  — ঢাল = −0.0296 V
          </text>
          {sorted.length >= 2 && (
            <polyline fill="none" stroke="#10b981" strokeWidth="2.8" points={poly} />
          )}
          {sorted.map((r) => (
            <circle key={r.uid} cx={toX(r.logQ)} cy={toY(r.e)} r="5.2" fill="#10b981" stroke="#fff" strokeWidth="2" />
          ))}
        </svg>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border border-white/60 bg-white/75 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead className="bg-white/60 text-slate-700 dark:bg-slate-950/50 dark:text-slate-300">
            <tr>
              <th className="px-2 py-2 font-semibold sm:px-3">[Zn²⁺] (M)</th>
              <th className="px-2 py-2 font-semibold sm:px-3">log Q</th>
              <th className="px-2 py-2 font-semibold sm:px-3">E_cell (V)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/60 dark:divide-slate-700/60">
            {sorted.map((row) => (
              <tr key={row.uid}>
                <td className="px-2 py-2 font-mono font-semibold text-slate-900 dark:text-white sm:px-3">{row.zn.toFixed(2)}</td>
                <td className="px-2 py-2 font-mono tabular-nums text-slate-700 dark:text-slate-200 sm:px-3">{row.logQ.toFixed(2)}</td>
                <td className="px-2 py-2 font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-300 sm:px-3">{row.e.toFixed(4)} V</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Tab 5: Real-World Applications                                             */
/* -------------------------------------------------------------------------- */

function ApplicationTab() {
  return (
    <div className="grid gap-3 md:grid-cols-3">
      <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <div className="mb-2 flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
          <BatteryCharging className="h-5 w-5" aria-hidden="true" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            স্মার্টফোনের লিথিয়াম-আয়ন ব্যাটারি
          </h4>
        </div>
        <p className="text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200">
          হালকা ও শক্তিশালী লিথিয়াম-আয়ন কোষে চার্জ আর ডিসচার্জের সময় Li⁺ আয়ন অ্যানোড ও ক্যাথোডের ভেতরে যাওয়া-আসা করে। এই রিচার্জেবল গ্যালভানিক কৌশলেই আজকের মোবাইল, ল্যাপটপ আর বৈদ্যুতিক গাড়ি চলে।
        </p>
      </div>

      <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <div className="mb-2 flex items-center gap-2 text-sky-600 dark:text-sky-400">
          <Car className="h-5 w-5" aria-hidden="true" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            গাড়ির লেড-অ্যাসিড ব্যাটারি
          </h4>
        </div>
        <p className="text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200">
          গাড়ি স্টার্ট করার সময় বড় মাত্রার বিদ্যুৎ জোগান দেয় ১২ ভোল্টের লেড-অ্যাসিড ব্যাটারি (৬টি ২ V কোষ সিরিজে জোড়া), যেখানে Pb অ্যানোড, PbO₂ ক্যাথোড এবং H₂SO₄ তড়িৎ বিশ্লেষ্য হিসেবে কাজ করে।
        </p>
      </div>

      <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <div className="mb-2 flex items-center gap-2 text-amber-600 dark:text-amber-400">
          <Shield className="h-5 w-5" aria-hidden="true" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            লোহায় মরিচা রোধে গ্যালভানাইজিং
          </h4>
        </div>
        <p className="text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200">
          লোহার (E°_ox = +0.44 V) চেয়ে জিংকের (E°_ox = +0.76 V) জারণ হওয়ার প্রবণতা বেশি। তাই লোহার গায়ে জিংকের প্রলেপ দিলে জিংক নিজেই অ্যানোড হয়ে ক্ষয়ে যায়, আর লোহাটি মরিচা ছাড়াই সুরক্ষিত থাকে।
        </p>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Main Export                                                                */
/* -------------------------------------------------------------------------- */

export function GalvanicCellLab({ topic, activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;

  return (
    <div className="space-y-3">
      {topic?.title && (
        <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
          <Zap className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
          <span>{topic.title} — অ্যানিমেটেড ড্যানিয়েল কোষ, লবণ সেতু ও নার্নস্ট ভোল্টমিটার</span>
        </div>
      )}
      <SimulationTab />
    </div>
  );
}
