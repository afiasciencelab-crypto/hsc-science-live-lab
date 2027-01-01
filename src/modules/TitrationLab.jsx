import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Droplet,
  Droplets,
  FlaskConical,
  Milk,
  Pause,
  Pill,
  Play,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { toBengaliNumber } from '../data/subjects';

const KA_ACETIC = 1.8e-5;
const PKA_ACETIC = 4.74;
const KW = 1e-14;
const FLASK_VA = 25.0; // mL
const MAX_VB = 50.0; // mL burette capacity

function formatBn(val, digits = 2) {
  return toBengaliNumber(Number(val).toFixed(digits));
}

function calcTitrationPh(acidType, Va, Sa, Sb, Vb) {
  const nA = (Va * Sa) / 1000;
  const nB = (Vb * Sb) / 1000;
  const vTot = Math.max(1e-6, (Va + Vb) / 1000);

  if (acidType === 'hcl') {
    if (nA > nB + 1e-9) {
      return Math.max(0.5, -Math.log10((nA - nB) / vTot));
    }
    if (Math.abs(nA - nB) <= 1e-9) return 7.0;
    const oh = (nB - nA) / vTot;
    return Math.min(13.5, 14 + Math.log10(Math.max(1e-12, oh)));
  }

  // Weak acid (CH3COOH) vs Strong base (NaOH)
  if (Vb <= 1e-9) {
    const h = (-KA_ACETIC + Math.sqrt(KA_ACETIC * KA_ACETIC + 4 * KA_ACETIC * Sa)) / 2;
    return Math.max(1.0, -Math.log10(h));
  }
  if (nB < nA - 1e-7) {
    // Buffer region
    const ratio = Math.max(1e-4, nB / Math.max(1e-7, nA - nB));
    const pH = PKA_ACETIC + Math.log10(ratio);
    return Math.max(2.3, Math.min(8.4, pH));
  }
  if (Math.abs(nA - nB) <= 1e-7) {
    const kb = KW / KA_ACETIC;
    const cSalt = nA / vTot;
    const oh = Math.sqrt(kb * cSalt);
    return 14 + Math.log10(oh);
  }
  const oh = (nB - nA) / vTot;
  return Math.min(13.5, 14 + Math.log10(Math.max(1e-12, oh)));
}

function getFlaskLiquidStyle(indicator, pH) {
  if (indicator === 'methyl-orange') {
    if (pH < 3.1) return { rgb: '239,68,68', alpha: 0.72, name: 'লাল' };
    if (pH < 4.4) return { rgb: '249,115,22', alpha: 0.68, name: 'কমলা' };
    return { rgb: '234,179,8', alpha: 0.62, name: 'হলুদ' };
  }
  // Phenolphthalein
  if (pH < 8.1) return { rgb: '203,213,225', alpha: 0.25, name: 'বর্ণহীন' };
  if (pH < 9.3) return { rgb: '244,114,182', alpha: 0.42, name: 'হালকা গোলাপি (Endpoint!)' };
  return { rgb: '219,39,119', alpha: 0.78, name: 'গাঢ় ম্যাজেন্টা (অতিরিক্ত ক্ষার)' };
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
/* Animated Burette + Conical Flask + Live Titration Curve Canvas             */
/* -------------------------------------------------------------------------- */

function TitrationCanvas({
  acidType,
  Sa,
  Sb,
  Vb,
  pH,
  indicator,
  dropEvent,
  showCurve = true,
  isDark,
}) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const stateRef = useRef({
    acidType,
    Sa,
    Sb,
    Vb,
    pH,
    indicator,
    isDark,
    drops: [],
    ripples: [],
    lastDropId: 0,
  });

  useEffect(() => {
    stateRef.current.acidType = acidType;
    stateRef.current.Sa = Sa;
    stateRef.current.Sb = Sb;
    stateRef.current.Vb = Vb;
    stateRef.current.pH = pH;
    stateRef.current.indicator = indicator;
    stateRef.current.isDark = isDark;
  }, [acidType, Sa, Sb, Vb, pH, indicator, isDark]);

  useEffect(() => {
    if (!dropEvent || dropEvent.id === stateRef.current.lastDropId) return;
    stateRef.current.lastDropId = dropEvent.id;
    stateRef.current.drops.push({ y: 0 });
  }, [dropEvent]);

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
      const nextHeight = showCurve
        ? nextWidth < 620
          ? 470
          : 340
        : nextWidth < 500
          ? 250
          : 295;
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

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = dark ? '#0b1220' : '#f8fafc';
      ctx.fillRect(0, 0, width, height);

      const stacked = !showCurve || width < 620;
      const appAreaW = showCurve ? (stacked ? width : width * 0.45) : width;
      const appCx = appAreaW * 0.54;
      const tileY = showCurve && stacked ? 278 : height - 34;

      // Stand base & vertical metal rod
      const rodX = appCx - 64;
      ctx.fillStyle = dark ? '#334155' : '#475569';
      ctx.fillRect(rodX - 18, tileY - 8, 128, 10);
      ctx.fillStyle = dark ? '#64748b' : '#94a3b8';
      ctx.fillRect(rodX - 4, 24, 8, tileY - 30);

      // White porcelain tile
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(appCx - 54, tileY - 11, 108, 10, 3);
      ctx.fill();
      ctx.stroke();

      // Burette geometry scaled cleanly for compact mobile height
      const burW = 22;
      const burTop = 20;
      const burH = Math.min(126, Math.max(82, height - 160));
      const burX = appCx - burW * 0.5;
      const burBottom = burTop + burH;

      // Clamp arm holding burette
      ctx.fillStyle = dark ? '#475569' : '#64748b';
      ctx.fillRect(rodX + 4, burTop + 44, burX - (rodX + 4), 8);

      // Burette liquid (drops smoothly as Vb goes 0 -> 50 mL)
      const remainingFrac = Math.max(0.02, 1 - st.Vb / MAX_VB);
      const liqH = (burH - 8) * remainingFrac;
      const meniscusY = burBottom - 4 - liqH;

      ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.fillRect(burX + 2, meniscusY, burW - 4, liqH);
      // Meniscus curve
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(burX + 2, meniscusY);
      ctx.quadraticCurveTo(appCx, meniscusY + 4, burX + burW - 2, meniscusY);
      ctx.stroke();

      // Burette glass body + graduations
      ctx.strokeStyle = dark ? '#cbd5e1' : '#334155';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(burX, burTop);
      ctx.lineTo(burX, burBottom);
      ctx.lineTo(appCx - 3, burBottom + 18);
      ctx.lineTo(appCx + 3, burBottom + 18);
      ctx.lineTo(burX + burW, burBottom);
      ctx.lineTo(burX + burW, burTop);
      ctx.stroke();

      for (let t = 0; t <= 10; t++) {
        const ty = burTop + 8 + (t / 10) * (burH - 12);
        const major = t % 2 === 0;
        ctx.strokeStyle = dark ? '#94a3b8' : '#475569';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(burX + burW - (major ? 7 : 4), ty);
        ctx.lineTo(burX + burW, ty);
        ctx.stroke();
      }

      // Stopcock valve
      const valveY = burBottom + 8;
      ctx.fillStyle = st.drops.length > 0 ? '#10b981' : '#f59e0b';
      ctx.beginPath();
      ctx.roundRect(appCx - 11, valveY - 3, 22, 6, 3);
      ctx.fill();

      // Burette label
      ctx.fillStyle = dark ? '#e2e8f0' : '#0f172a';
      ctx.font = '700 10px "IBM Plex Mono", "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('NaOH', burX + burW + 8, burTop + 20);
      ctx.fillStyle = dark ? '#94a3b8' : '#475569';
      ctx.font = '600 9.5px "IBM Plex Mono", monospace';
      ctx.fillText(`${st.Vb.toFixed(1)} mL`, burX + burW + 8, burTop + 34);

      // Conical Flask
      const flaskNeckTop = tileY - (height < 280 ? 72 : 82);
      const flaskBaseY = tileY - 12;
      const flaskHalfBase = 44;
      const flaskHalfNeck = 13;

      const liqMeta = getFlaskLiquidStyle(st.indicator, st.pH);
      const fillFrac = Math.min(0.84, 0.42 + (st.Vb / MAX_VB) * 0.36);
      const liqSurfaceY = flaskBaseY - 52 * fillFrac;
      const surfHalfW =
        flaskHalfNeck +
        ((flaskHalfBase - flaskHalfNeck) * (liqSurfaceY - (flaskNeckTop + 18))) /
          (flaskBaseY - (flaskNeckTop + 18));

      // Flask liquid body
      ctx.fillStyle = `rgba(${liqMeta.rgb}, ${liqMeta.alpha})`;
      ctx.beginPath();
      ctx.moveTo(appCx - surfHalfW, liqSurfaceY);
      ctx.lineTo(appCx + surfHalfW, liqSurfaceY);
      ctx.lineTo(appCx + flaskHalfBase - 2, flaskBaseY - 2);
      ctx.lineTo(appCx - flaskHalfBase + 2, flaskBaseY - 2);
      ctx.closePath();
      ctx.fill();

      // Surface highlight & swirling ripples
      ctx.strokeStyle = `rgba(${liqMeta.rgb}, 0.9)`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(appCx - surfHalfW, liqSurfaceY);
      ctx.lineTo(appCx + surfHalfW, liqSurfaceY);
      ctx.stroke();

      for (let i = st.ripples.length - 1; i >= 0; i--) {
        const rp = st.ripples[i];
        rp.t += dt * 1.8;
        ctx.strokeStyle = `rgba(255,255,255,${Math.max(0, 0.7 - rp.t * 0.7)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(appCx, liqSurfaceY + 2, 4 + rp.t * 22, 1.5 + rp.t * 4, 0, 0, Math.PI * 2);
        ctx.stroke();
        if (rp.t >= 1) st.ripples.splice(i, 1);
      }

      // Flask glass outline
      ctx.strokeStyle = dark ? '#cbd5e1' : '#334155';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(appCx - flaskHalfNeck, flaskNeckTop);
      ctx.lineTo(appCx - flaskHalfNeck, flaskNeckTop + 18);
      ctx.lineTo(appCx - flaskHalfBase, flaskBaseY);
      ctx.lineTo(appCx + flaskHalfBase, flaskBaseY);
      ctx.lineTo(appCx + flaskHalfNeck, flaskNeckTop + 18);
      ctx.lineTo(appCx + flaskHalfNeck, flaskNeckTop);
      ctx.stroke();

      // Falling drops
      for (let i = st.drops.length - 1; i >= 0; i--) {
        const d = st.drops[i];
        d.y += dt * 3.1;
        const tipY = burBottom + 18;
        const dy = tipY + d.y * (liqSurfaceY - tipY);
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(appCx, dy, 3.6, 0, Math.PI * 2);
        ctx.fill();
        if (d.y >= 1) {
          st.drops.splice(i, 1);
          st.ripples.push({ t: 0 });
        }
      }

      // Live pH badge inside flask
      ctx.fillStyle = dark ? '#f8fafc' : '#0f172a';
      ctx.font = '800 12px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`pH ${st.pH.toFixed(2)}`, appCx, flaskBaseY - 12);

      // Right/Bottom Panel: Live Titration Curve (Vb vs pH)
      if (showCurve) {
        const cx = stacked ? 14 : appAreaW + 8;
        const cy = stacked ? tileY + 28 : 34;
        const cw = stacked ? width - 28 : width - cx - 16;
        const ch = stacked ? height - cy - 12 : height - 52;

        ctx.fillStyle = dark ? '#e2e8f0' : '#0f172a';
        ctx.font = '700 11px "Noto Sans Bengali", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('টাইট্রেশন বক্ররেখা (V_b বনাম pH)', cx, cy - 8);

        ctx.fillStyle = dark ? '#0f172a' : '#ffffff';
        ctx.strokeStyle = dark ? '#334155' : '#cbd5e1';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(cx, cy, cw, ch, 10);
        ctx.fill();
        ctx.stroke();

        const pL = 34;
        const pR = 12;
        const pT = 14;
        const pB = 26;
        const gw = Math.max(40, cw - pL - pR);
        const gh = Math.max(40, ch - pT - pB);
        const toX = (vb) => cx + pL + (vb / MAX_VB) * gw;
        const toY = (ph) => cy + pT + gh - (ph / 14) * gh;

        // Indicator transition band
        const [phLo, phHi, bandColor] =
          st.indicator === 'methyl-orange'
            ? [3.1, 4.4, 'rgba(249,115,22,0.18)']
            : [8.2, 10.0, 'rgba(236,72,153,0.16)'];
        ctx.fillStyle = bandColor;
        ctx.fillRect(cx + pL, toY(phHi), gw, toY(phLo) - toY(phHi));

        // Gridlines
        for (const t of [0, 3.5, 7, 10.5, 14]) {
          const gy = toY(t);
          ctx.strokeStyle = dark ? 'rgba(148,163,184,0.16)' : 'rgba(100,116,139,0.18)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(cx + pL, gy);
          ctx.lineTo(cx + cw - pR, gy);
          ctx.stroke();
          ctx.fillStyle = dark ? '#94a3b8' : '#64748b';
          ctx.font = '600 9px "IBM Plex Mono", monospace';
          ctx.textAlign = 'right';
          ctx.fillText(`${t}`, cx + pL - 5, gy + 3);
        }

        // Faint theoretical full curve
        ctx.save();
        ctx.strokeStyle = dark ? 'rgba(148,163,184,0.38)' : 'rgba(100,116,139,0.38)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        for (let v = 0; v <= MAX_VB; v += 0.5) {
          const pv = calcTitrationPh(st.acidType, FLASK_VA, st.Sa, st.Sb, v);
          if (v === 0) ctx.moveTo(toX(v), toY(pv));
          else ctx.lineTo(toX(v), toY(pv));
        }
        ctx.stroke();
        ctx.restore();

        // Solid progress curve up to current Vb
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (let v = 0; v <= st.Vb; v += 0.25) {
          const pv = calcTitrationPh(st.acidType, FLASK_VA, st.Sa, st.Sb, v);
          if (v === 0) ctx.moveTo(toX(v), toY(pv));
          else ctx.lineTo(toX(v), toY(pv));
        }
        ctx.lineTo(toX(st.Vb), toY(st.pH));
        ctx.stroke();

        // Current point marker
        ctx.fillStyle = st.indicator === 'phenolphthalein' && st.pH >= 8.2 ? '#ec4899' : '#0284c7';
        ctx.beginPath();
        ctx.arc(toX(st.Vb), toY(st.pH), 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // X axis label
        ctx.fillStyle = dark ? '#94a3b8' : '#64748b';
        ctx.font = '600 9.5px "Noto Sans Bengali", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('যোগকৃত NaOH আয়তন V_b (mL)', cx + pL + gw * 0.5, cy + ch - 7);
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      cancelAnimationFrame(resizeRaf);
      ro.disconnect();
    };
  }, [showCurve]);

  return (
    <div
      ref={wrapperRef}
      className="w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-xs dark:border-slate-700 dark:bg-slate-900"
    >
      <canvas ref={canvasRef} className="block w-full" aria-label="অম্ল-ক্ষার টাইট্রেশন সিমুলেশন" />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Tab 1: Simulation                                                          */
/* -------------------------------------------------------------------------- */

function SimulationTab() {
  const isDark = useIsDarkMode();
  const [acidType, setAcidType] = useState('hcl'); // 'hcl' | 'ch3cooh'
  const [Sa, setSa] = useState(0.1);
  const [Sb, setSb] = useState(0.1);
  const [indicator, setIndicator] = useState('phenolphthalein');
  const [Vb, setVb] = useState(0);
  const [isAuto, setIsAuto] = useState(false);
  const [dropEvent, setDropEvent] = useState(null);

  const eqVol = (FLASK_VA * Sa) / Sb;
  const pH = calcTitrationPh(acidType, FLASK_VA, Sa, Sb, Vb);
  const isEndpoint = Math.abs(Vb - eqVol) <= 0.25;
  const isOver = Vb > eqVol + 0.25;

  useEffect(() => {
    if (!isAuto) return;
    const timer = window.setInterval(() => {
      setVb((prev) => {
        const next = Math.min(MAX_VB, Number((prev + 0.2).toFixed(1)));
        setDropEvent({ id: Date.now() + Math.random() });
        if (next >= MAX_VB) setIsAuto(false);
        return next;
      });
    }, 120);
    return () => window.clearInterval(timer);
  }, [isAuto]);

  const addVolume = (delta) => {
    setIsAuto(false);
    setVb((prev) => Math.min(MAX_VB, Number((prev + delta).toFixed(1))));
    setDropEvent({ id: Date.now() + Math.random() });
  };

  const reset = () => {
    setIsAuto(false);
    setVb(0);
  };

  const statusText = isEndpoint
    ? 'প্রশমন বিন্দু (Endpoint!)'
    : isOver
      ? 'অতিরিক্ত ক্ষার!'
      : 'অম্লীয়';
  const statusClass = isEndpoint
    ? 'border-pink-400 bg-pink-50 text-pink-900 dark:bg-pink-950/50 dark:text-pink-200'
    : isOver
      ? 'border-purple-300 bg-purple-50 text-purple-900 dark:bg-purple-950/40 dark:text-purple-200'
      : 'border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-200';

  return (
    <div className="space-y-4">
      <GuidedBanner text="ব্যুরেট থেকে NaOH ফোঁটা ফোঁটা যোগ করে ফ্লাস্কের রঙ পরিবর্তন, প্রশমন বিন্দু ও নিচের pH বক্ররেখা পর্যবেক্ষণ করুন।" />

      {/* Compact Apparatus Canvas */}
      <TitrationCanvas
        acidType={acidType}
        Sa={Sa}
        Sb={Sb}
        Vb={Vb}
        pH={pH}
        indicator={indicator}
        dropEvent={dropEvent}
        showCurve={false}
        isDark={isDark}
      />

      {/* Live Readouts right below Canvas */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl border border-white/60 bg-white/75 p-2.5 backdrop-blur-md shadow-xs dark:border-white/15 dark:bg-slate-900/70 sm:p-3.5">
          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">যোগকৃত NaOH (Vb)</p>
          <p className="font-mono text-base font-semibold tabular-nums text-sky-700 dark:text-sky-300">
            {formatBn(Vb, 1)} mL
          </p>
        </div>
        <div className="rounded-xl border border-white/60 bg-white/75 p-2.5 backdrop-blur-md shadow-xs dark:border-white/15 dark:bg-slate-900/70 sm:p-3.5">
          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">বর্তমান pH</p>
          <p className="font-mono text-base font-semibold tabular-nums text-slate-800 dark:text-slate-100">
            {formatBn(pH, 2)}
          </p>
        </div>
        <div className="rounded-xl border border-white/60 bg-white/75 p-2.5 backdrop-blur-md shadow-xs dark:border-white/15 dark:bg-slate-900/70 sm:p-3.5">
          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">তাত্ত্বিক প্রশমন বিন্দু</p>
          <p className="font-mono text-base font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
            {formatBn(eqVol, 1)} mL
          </p>
        </div>
        <div className={`flex flex-col justify-center rounded-xl border p-2.5 backdrop-blur-md sm:p-3.5 ${statusClass}`}>
          <p className="text-[10px] opacity-80">দ্রবণের অবস্থা</p>
          <p className="text-xs font-bold">{statusText}</p>
        </div>
      </div>

      {/* Touch Action Controls */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => addVolume(1.0)}
          className="inline-flex min-h-[44px] flex-1 basis-[145px] items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3 text-xs font-bold text-white shadow-xs hover:bg-sky-700 dark:bg-sky-500 dark:text-slate-950"
        >
          <Droplets className="h-4 w-4" aria-hidden="true" />
          <span>+ ১.০ mL যোগ করুন</span>
        </button>
        <button
          type="button"
          onClick={() => addVolume(0.1)}
          className="inline-flex min-h-[44px] flex-1 basis-[145px] items-center justify-center gap-1.5 rounded-xl bg-pink-600 px-3 text-xs font-bold text-white shadow-xs hover:bg-pink-700"
        >
          <Droplet className="h-4 w-4" aria-hidden="true" />
          <span>+ ০.১ mL ফোঁটা</span>
        </button>
        <button
          type="button"
          onClick={() => setIsAuto((a) => !a)}
          className="inline-flex min-h-[44px] flex-1 basis-[135px] items-center justify-center gap-1.5 rounded-xl border border-white/60 bg-white/75 px-3 text-xs font-bold text-slate-800 backdrop-blur-md hover:bg-white/95 dark:border-white/15 dark:bg-slate-800/75 dark:text-slate-100"
        >
          {isAuto ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
          <span>{isAuto ? 'বিরতি' : 'অটো টাইট্রেশন'}</span>
        </button>
        <button
          type="button"
          onClick={reset}
          className="inline-flex min-h-[44px] flex-1 basis-[105px] items-center justify-center gap-1.5 rounded-xl border border-white/60 bg-white/60 px-3 text-xs font-bold text-slate-700 backdrop-blur-md hover:bg-white/90 dark:border-white/15 dark:bg-slate-800/60 dark:text-slate-200"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>রিসেট</span>
        </button>
      </div>

      {/* Parameters */}
      <div className="grid gap-3 rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5 md:grid-cols-2">
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'hcl', label: 'তীব্র এসিড (HCl)' },
              { id: 'ch3cooh', label: 'দুর্বল এসিড (CH₃COOH)' },
            ].map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => {
                  setAcidType(a.id);
                  reset();
                }}
                className={`min-h-[40px] flex-1 basis-[135px] rounded-xl border px-2.5 text-xs font-bold transition-all ${
                  acidType === a.id
                    ? 'border-slate-900 bg-slate-900 text-white shadow-xs dark:border-white/80 dark:bg-slate-100 dark:text-slate-900'
                    : 'border-white/60 bg-white/60 text-slate-700 hover:bg-white/90 dark:border-white/15 dark:bg-slate-800/60 dark:text-slate-200'
                }`}
              >
                {a.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'phenolphthalein', label: 'ফেনলফথ্যালিন' },
              { id: 'methyl-orange', label: 'মিথাইল অরেঞ্জ' },
            ].map((ind) => (
              <button
                key={ind.id}
                type="button"
                onClick={() => setIndicator(ind.id)}
                className={`min-h-[40px] flex-1 basis-[135px] rounded-xl border px-2.5 text-xs font-bold transition-all ${
                  indicator === ind.id
                    ? 'border-pink-500 bg-pink-50/90 text-pink-900 shadow-xs dark:border-pink-400 dark:bg-pink-950/60 dark:text-pink-100'
                    : 'border-white/60 bg-white/60 text-slate-700 hover:bg-white/90 dark:border-white/15 dark:bg-slate-800/60 dark:text-slate-200'
                }`}
              >
                {ind.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <label className="block">
            <div className="mb-1 flex justify-between text-xs font-semibold text-slate-800 dark:text-slate-100">
              <span>এসিডের ঘনমাত্রা (Sₐ, ২৫ mL)</span>
              <span className="font-mono">{Sa.toFixed(2)} M</span>
            </div>
            <input
              type="range"
              min={0.05}
              max={0.2}
              step={0.01}
              value={Sa}
              onChange={(e) => {
                setSa(Number(e.target.value));
                reset();
              }}
              className="h-2.5 w-full cursor-pointer accent-rose-500"
            />
          </label>
          <label className="block">
            <div className="mb-1 flex justify-between text-xs font-semibold text-slate-800 dark:text-slate-100">
              <span>প্রমাণ ক্ষার NaOH (S_b)</span>
              <span className="font-mono">{Sb.toFixed(2)} M</span>
            </div>
            <input
              type="range"
              min={0.05}
              max={0.2}
              step={0.01}
              value={Sb}
              onChange={(e) => {
                setSb(Number(e.target.value));
                reset();
              }}
              className="h-2.5 w-full cursor-pointer accent-sky-600"
            />
          </label>
        </div>
      </div>

      {/* Secondary Live Titration pH Curve SVG below controls */}
      <div className="overflow-x-auto rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <p className="mb-2 text-xs font-bold text-slate-900 dark:text-white">
          টাইট্রেশন বক্ররেখা: ব্যয়িত NaOH আয়তন (Vb) বনাম pH
        </p>
        {(() => {
          const toX = (vb) => 42 + (vb / MAX_VB) * 474;
          const toY = (phVal) => 168 - (phVal / 14) * 144;
          const [phLo, phHi, bandFill] =
            indicator === 'methyl-orange'
              ? [3.1, 4.4, 'rgba(249,115,22,0.18)']
              : [8.2, 10.0, 'rgba(236,72,153,0.16)'];
          const fullPts = [];
          for (let v = 0; v <= MAX_VB; v += 0.5) {
            fullPts.push(`${toX(v).toFixed(1)},${toY(calcTitrationPh(acidType, FLASK_VA, Sa, Sb, v)).toFixed(1)}`);
          }
          const curPts = [];
          for (let v = 0; v <= Vb; v += 0.25) {
            curPts.push(`${toX(v).toFixed(1)},${toY(calcTitrationPh(acidType, FLASK_VA, Sa, Sb, v)).toFixed(1)}`);
          }
          curPts.push(`${toX(Vb).toFixed(1)},${toY(pH).toFixed(1)}`);
          return (
            <svg viewBox="0 0 540 205" className="w-full min-w-[300px]" role="img" aria-label="টাইট্রেশন pH বক্ররেখা">
              <rect x={42} y={toY(phHi)} width={474} height={toY(phLo) - toY(phHi)} fill={bandFill} />
              {[0, 3.5, 7, 10.5, 14].map((tick) => (
                <g key={tick}>
                  <line x1={42} y1={toY(tick)} x2={516} y2={toY(tick)} stroke="#94a3b8" strokeOpacity="0.22" strokeDasharray="3 3" />
                  <text x={35} y={toY(tick) + 3.5} textAnchor="end" fontSize="9.5" fill="#64748b" fontFamily="IBM Plex Mono, monospace">
                    {tick}
                  </text>
                </g>
              ))}
              <line x1={42} y1={24} x2={42} y2={168} stroke="#64748b" strokeWidth="1.4" />
              <line x1={42} y1={168} x2={516} y2={168} stroke="#64748b" strokeWidth="1.4" />
              <polyline fill="none" stroke="#94a3b8" strokeOpacity="0.55" strokeWidth="1.6" strokeDasharray="4 3" points={fullPts.join(' ')} />
              <polyline fill="none" stroke="#0284c7" strokeWidth="2.8" points={curPts.join(' ')} />
              <circle
                cx={toX(Vb)}
                cy={toY(pH)}
                r="5.5"
                fill={indicator === 'phenolphthalein' && pH >= 8.2 ? '#ec4899' : '#0284c7'}
                stroke="#ffffff"
                strokeWidth="2"
              />
              <text x={279} y={194} textAnchor="middle" fontSize="11" fill="#64748b">
                যোগকৃত NaOH আয়তন Vb (mL)
              </text>
            </svg>
          );
        })()}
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
    title: 'মোলার ঘনমাত্রা (Molarity) সূত্র',
    explanation: 'V mL দ্রবণে M আণবিক ভরের w গ্রাম দ্রব দ্রবীভূত থাকলে তার মোল সংখ্যা n = w / M এবং আয়তন V / 1000 লিটার।',
    formulaHtml: 'S = n / V<sub>L</sub> = (1000 · w) / (M · V)',
    formulaLatex: 'S = \\frac{n}{V_L} = \\frac{1000\\,w}{M\\,V}',
    note: 'প্রমাণ দ্রবণ তৈরির মূল সমীকরণ।',
  },
  {
    step: 2,
    title: 'মোল সংখ্যা ও তুল্য সংখ্যা (Equivalent Factor)',
    explanation: 'প্রশমন বিক্রিয়ায় অ্যাসিড থেকে উৎপন্ন H⁺ এবং ক্ষার থেকে উৎপন্ন OH⁻ এর মোল সংখ্যা অবশ্যই সমান হতে হবে।',
    formulaHtml: 'n<sub>H+</sub> = n<sub>OH−</sub>  ⇒  n<sub>a</sub> · e<sub>a</sub> = n<sub>b</sub> · e<sub>b</sub>',
    formulaLatex: 'n_{\\text{H}^+} = n_{\\text{OH}^-} ; n_a e_a = n_b e_b',
    note: 'HCl ও NaOH-এর জন্য e = 1; কিন্তু H₂SO₄ এর ক্ষেত্রে eₐ = 2।',
  },
  {
    step: 3,
    title: 'আয়তন ও মোলারিটির মাধ্যমে মোল প্রকাশ',
    explanation: 'এবার nₐ = (Vₐ Sₐ)/1000 এবং n_b = (V_b S_b)/1000 বসিয়ে দিলে দুই দিক থেকেই ১০০০ বাদ পড়ে যায়।',
    formulaHtml: '((V<sub>a</sub> S<sub>a</sub>) / 1000) · e<sub>a</sub> = ((V<sub>b</sub> S<sub>b</sub>) / 1000) · e<sub>b</sub>',
    formulaLatex: '\\frac{V_a S_a}{1000}\\cdot e_a ; = \\frac{V_b S_b}{1000}\\cdot e_b',
    note: 'দুই আয়তন একই এককে (mL) থাকলে কোনো একক বদলানোর ঝামেলা থাকে না।',
  },
  {
    step: 4,
    title: 'টাইট্রেশন প্রশমন সূত্র (Neutralization Law)',
    explanation: 'চূড়ান্ত প্রশমন বিন্দুতে এসিড আর ক্ষারের তুল্যাঙ্ক সমান হওয়ার সাধারণ সমীকরণটি হলো:',
    formulaHtml: 'V<sub>a</sub> S<sub>a</sub> e<sub>a</sub> = V<sub>b</sub> S<sub>b</sub> e<sub>b</sub>',
    formulaLatex: 'V_a S_a e_a = V_b S_b e_b',
    note: 'সব ধরনের অম্ল-ক্ষার টাইট্রেশনেই এই সূত্র খাটে।',
  },
  {
    step: 5,
    title: 'অজানা অ্যাসিডের ঘনমাত্রা নির্ণয়',
    explanation: 'HCl বনাম NaOH বিক্রিয়ায় eₐ = e_b = 1 হওয়ায় অজানা Sₐ খুব সহজেই বের করা যায়।',
    formulaHtml: 'S<sub>a</sub> = (V<sub>b</sub> · S<sub>b</sub>) / V<sub>a</sub>',
    formulaLatex: 'S_a = \\frac{V_b \\cdot S_b}{V_a}',
    note: 'Vₐ = 25.0 mL এবং S_b = 0.10 M হলে শুধু ব্যয়িত NaOH-এর আয়তন দেখেই Sₐ বলে দেওয়া যায়।',
  },
];

function DerivationTab() {
  const [visible, setVisible] = useState(1);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/60 bg-white/75 px-3 py-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:px-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            মোলারিটি ও টাইট্রেশন প্রশমন সূত্রের প্রতিপাদন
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
    id: 'ph-pink',
    q: 'ফেনলফথ্যালিন অম্লীয় দ্রবণে বর্ণহীন থাকে কিন্তু প্রশমন বিন্দুতে হঠাৎ গোলাপি হয় কেন?',
    a: 'ফেনলফথ্যালিন একটি দুর্বল জৈব অম্ল (HIn)। অম্লীয় দ্রবণে অতিরিক্ত H⁺ থাকায় সম-আয়ন প্রভাবে এর সাম্যাবস্থা বামে সরে থাকে এবং এটি বর্ণহীন অবিয়োজিত অবস্থায় থাকে। ক্ষার যোগ করলে pH ৮.২ পার হওয়ামাত্রই OH⁻ আয়ন H⁺ সরিয়ে নেয়; ফলে গোলাপি রঙের কুইননয়েড আয়ন (In⁻) তৈরি হয়ে দ্রবণ হঠাৎ গোলাপি হয়ে ওঠে।',
  },
  {
    id: 'weak-acid-indicator',
    q: 'দুর্বল এসিড (CH₃COOH) বনাম তীব্র ক্ষার (NaOH) টাইট্রেশনে মিথাইল অরেঞ্জের বদলে ফেনলফথ্যালিন ব্যবহার করা হয় কেন?',
    a: 'দুর্বল এসিড ও তীব্র ক্ষারের বিক্রিয়ায় উৎপন্ন লবণ (CH₃COONa)-এর আর্দ্রবিশ্লেষণের ফলে প্রশমন বিন্দুর pH হয় প্রায় ৮.৭–৮.৮ (ক্ষারীয় অঞ্চলে)। ফেনলফথ্যালিনের বর্ণ পরিবর্তনের সীমা ৮.২–১০.০, যা প্রশমন বিন্দুর খাঁড়া লাফের ভেতর পড়ে। কিন্তু মিথাইল অরেঞ্জের সীমা ৩.১–৪.৪ হওয়ায় সেটি প্রশমন বিন্দু পৌঁছানোর অনেক আগেই বর্ণ বদলে ভুল পাঠ দেয়।',
  },
  {
    id: 'dropwise',
    q: 'প্রশমন বিন্দুর কাছাকাছি এসে ফোঁটায় ফোঁটায় ক্ষার যোগ করতে হয় কেন?',
    a: 'টাইট্রেশন বক্ররেখায় প্রশমন বিন্দুর ঠিক আগে ও পরে pH রেখাটি প্রায় খাড়া (vertical) হয়ে যায়। তাই মাত্র ১ ফোঁটা (০.০৫–০.১ mL) অতিরিক্ত NaOH যোগ করলেই pH ৪ থেকে হঠাৎ ১০-এ লাফ দেয়! দ্রুত ঢাললে সঠিক প্রশমন বিন্দু পার হয়ে গিয়ে অতিরিক্ত ক্ষার পড়ে যায় ও হিসাবে বড় ত্রুটি হয়।',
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
/* Tab 4: Virtual Practical — Unknown HCl Molarity Determination              */
/* -------------------------------------------------------------------------- */

const HIDDEN_SAMPLES = [0.06, 0.08, 0.09, 0.11, 0.12, 0.14, 0.16];

function PracticalTab() {
  const isDark = useIsDarkMode();
  const [sampleIdx, setSampleIdx] = useState(2);
  const trueSa = HIDDEN_SAMPLES[sampleIdx];
  const Sb = 0.1;

  const [Vb, setVb] = useState(0);
  const [dropEvent, setDropEvent] = useState(null);
  const [logs, setLogs] = useState([]);
  const [guess, setGuess] = useState('');
  const [feedback, setFeedback] = useState(null);

  const pH = calcTitrationPh('hcl', FLASK_VA, trueSa, Sb, Vb);

  const addVol = (d) => {
    setVb((v) => Math.min(MAX_VB, Number((v + d).toFixed(1))));
    setDropEvent({ id: Date.now() + Math.random() });
  };

  const newSample = () => {
    setSampleIdx((i) => (i + 1) % HIDDEN_SAMPLES.length);
    setVb(0);
    setLogs([]);
    setGuess('');
    setFeedback(null);
  };

  const recordReading = () => {
    setLogs((prev) => [
      ...prev,
      { uid: `${Date.now()}`, start: 0.0, end: Vb, used: Vb },
    ]);
  };

  const checkAnswer = () => {
    const val = parseFloat(guess);
    if (!Number.isFinite(val)) {
      setFeedback({ ok: false, text: 'দয়া করে একটি সঠিক সংখ্যা লিখুন (যেমন 0.09)।' });
      return;
    }
    const err = Math.abs(val - trueSa);
    if (err <= 0.005) {
      setFeedback({
        ok: true,
        text: `চমৎকার! আপনার হিসাব নির্ভুল। অজানা HCl নমুনার প্রকৃত ঘনমাত্রা ছিল ${trueSa.toFixed(2)} M।`,
      });
    } else {
      setFeedback({
        ok: false,
        text: `আরও কাছাকাছি চেষ্টা করুন! ফ্লাস্কে হালকা গোলাপি রঙ আসার সঠিক V_b দেখে Sₐ = (V_b × 0.10) / 25 হিসাব করুন।`,
      });
    }
  };

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <PracticalStepHeader
            step={1}
            title="পরীক্ষার মান ঠিক করুন"
            hint="অজানা HCl নমুনা (প্রমাণ NaOH = ০.১০ M, Vₐ = ২৫.০ mL)"
            className="mb-0"
          />
          <button
            type="button"
            onClick={newSample}
            className="min-h-[38px] rounded-xl border border-white/60 bg-white/75 px-3 text-xs font-bold text-slate-800 hover:bg-white/95 dark:border-white/15 dark:bg-slate-800/75 dark:text-slate-100"
          >
            নতুন নমুনা নিন
          </button>
        </div>

        <TitrationCanvas
          acidType="hcl"
          Sa={trueSa}
          Sb={Sb}
          Vb={Vb}
          pH={pH}
          indicator="phenolphthalein"
          dropEvent={dropEvent}
          showCurve={false}
          isDark={isDark}
        />

        <div className="border-t border-white/50 pt-3 dark:border-white/10">
          <PracticalStepHeader step={2} title="রিডিং সংগ্রহ করুন" hint="হালকা গোলাপি বর্ণ আসা পর্যন্ত NaOH যোগ করুন" />
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => addVol(1.0)}
              className="min-h-[44px] flex-1 basis-[115px] rounded-xl bg-sky-600 px-3 text-xs font-bold text-white shadow-xs"
            >
              + ১.০ mL
            </button>
            <button
              type="button"
              onClick={() => addVol(0.1)}
              className="min-h-[44px] flex-1 basis-[125px] rounded-xl bg-pink-600 px-3 text-xs font-bold text-white shadow-xs"
            >
              + ০.১ mL ফোঁটা
            </button>
            <button
              type="button"
              onClick={recordReading}
              className="inline-flex min-h-[44px] flex-1 basis-[125px] items-center justify-center gap-1 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white shadow-xs"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>রিডিং নিন</span>
            </button>
            <button
              type="button"
              onClick={() => setVb(0)}
              className="min-h-[44px] flex-1 basis-[95px] rounded-xl border border-white/60 bg-white/75 px-3 text-xs font-bold text-slate-800 hover:bg-white/95 dark:border-white/15 dark:bg-slate-800/75 dark:text-slate-100"
            >
              রিসেট
            </button>
          </div>
        </div>
      </div>

      <PracticalStepHeader step={3} title="পর্যবেক্ষণ সারণি ও গ্রাফ" className="mb-0" />

      {/* Observation table */}
      <div className="overflow-x-auto rounded-2xl border border-white/60 bg-white/75 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70">
        <div className="flex items-center justify-between border-b border-white/50 px-3 py-2.5 dark:border-white/10 sm:px-4">
          <span className="text-xs font-bold text-slate-900 dark:text-white">
            টাইট্রেশন পর্যবেক্ষণ সারণি
          </span>
          {logs.length > 0 && (
            <button
              type="button"
              onClick={() => setLogs([])}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> মুছুন
            </button>
          )}
        </div>
        <table className="w-full text-left text-xs sm:text-sm">
          <thead className="bg-white/60 text-slate-700 dark:bg-slate-950/50 dark:text-slate-300">
            <tr>
              <th className="px-2 py-2 font-semibold sm:px-3">প্রারম্ভিক (mL)</th>
              <th className="px-2 py-2 font-semibold sm:px-3">অন্তিম (mL)</th>
              <th className="px-2 py-2 font-semibold sm:px-3">ব্যয়িত V_b</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/60 dark:divide-slate-700/60">
            {logs.length === 0 ? (
              <tr>
                <td colSpan={3} className="px-3 py-4 text-center text-slate-600 dark:text-slate-300">
                  হালকা গোলাপি রঙ আসা পর্যন্ত NaOH যোগ করে <strong>“রিডিং নিন”</strong> বাটনে চাপ দিন।
                </td>
              </tr>
            ) : (
              logs.map((row) => (
                <tr key={row.uid}>
                  <td className="px-2 py-2 font-mono text-slate-800 dark:text-slate-200 sm:px-3">{row.start.toFixed(1)}</td>
                  <td className="px-2 py-2 font-mono text-slate-800 dark:text-slate-200 sm:px-3">{row.end.toFixed(1)}</td>
                  <td className="px-2 py-2 font-mono font-semibold text-emerald-700 dark:text-emerald-300 sm:px-3">
                    {row.used.toFixed(1)} mL
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Verification form */}
      <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <p className="mb-2 text-xs font-bold text-slate-900 dark:text-white">
          আপনার হিসাবকৃত Sₐ = (V_b × ০.১০) / ২৫ যাচাই করুন:
        </p>
        <div className="flex flex-wrap gap-2">
          <input
            type="number"
            step="0.01"
            placeholder="যেমন: 0.09"
            value={guess}
            onChange={(e) => setGuess(e.target.value)}
            className="min-h-[42px] flex-1 rounded-xl border border-white/60 bg-white/80 px-3 font-mono text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 dark:border-white/15 dark:bg-slate-950/60 dark:text-white"
          />
          <button
            type="button"
            onClick={checkAnswer}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-slate-900 px-4 text-xs font-bold text-white shadow-xs dark:bg-slate-100 dark:text-slate-900"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>উত্তর যাচাই</span>
          </button>
        </div>
        {feedback && (
          <p
            className={`mt-2.5 rounded-xl px-3 py-2 text-xs font-semibold ${
              feedback.ok
                ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
                : 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200'
            }`}
          >
            {feedback.text}
          </p>
        )}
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
        <div className="mb-2 flex items-center gap-2 text-sky-600 dark:text-sky-400">
          <Pill className="h-5 w-5" aria-hidden="true" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            ফার্মাসিউটিক্যাল ওষুধের মান নিয়ন্ত্রণ
          </h4>
        </div>
        <p className="text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200">
          অ্যাসপিরিন বা অ্যান্টাসিড ট্যাবলেটে কার্যকর উপাদান একদম সঠিক মাত্রায় আছে কি না, তা টাইট্রেশনের মাধ্যমে যাচাই করেই কেবল ওষুধ বাজারে ছাড়া হয়।
        </p>
      </div>

      <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <div className="mb-2 flex items-center gap-2 text-amber-600 dark:text-amber-400">
          <Milk className="h-5 w-5" aria-hidden="true" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            দুধ ও ভিনেগারের অম্লতা পরীক্ষা
          </h4>
        </div>
        <p className="text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200">
          ভিনেগারে ৬–১০% ইথানয়িক অ্যাসিড ও দুধে ল্যাকটিক অ্যাসিডের পরিমাণ মেপে খাবারটি টাটকা ও খাওয়ার উপযোগী কি না, তা খাদ্য শিল্পে টাইট্রেশন দিয়ে পরীক্ষা করা হয়।
        </p>
      </div>

      <div className="rounded-2xl border border-white/60 bg-white/75 p-3 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-slate-900/70 sm:p-5">
        <div className="mb-2 flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
          <Droplets className="h-5 w-5" aria-hidden="true" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            পানির ক্ষারকত্ব ও বিশুদ্ধতা বিশ্লেষণ
          </h4>
        </div>
        <p className="text-sm font-normal leading-relaxed text-slate-700 dark:text-slate-200">
          নদী ও পানীয় জলে দ্রবীভূত কার্বোনেট, বাইকার্বোনেট ও বিভিন্ন খনিজ লবণের মাত্রা মাপতে টাইট্রেশন পরিবেশ বিজ্ঞানের একটি অপরিহার্য পরীক্ষা।
        </p>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Main Export                                                                */
/* -------------------------------------------------------------------------- */

export function TitrationLab({ topic, activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;

  return (
    <div className="space-y-3">
      {topic?.title && (
        <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
          <FlaskConical className="h-3.5 w-3.5 text-pink-500" aria-hidden="true" />
          <span>{topic.title} — বুরেট, কনিক্যাল ফ্লাস্ক ও প্রশমন বক্ররেখা</span>
        </div>
      )}
      <SimulationTab />
    </div>
  );
}
