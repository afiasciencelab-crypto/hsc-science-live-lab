import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calculator,
  CarFront,
  Check,
  ChevronDown,
  Copy,
  Pause,
  PlaneTakeoff,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { StickyCanvasShell } from '../components/StickyCanvasShell';
import { useProgress } from '../context/ProgressContext';
import { toBengaliNumber } from '../data/subjects';

function formatNum(value, decimals = 2) {
  if (!Number.isFinite(value)) return '0';
  const rounded = Number(value.toFixed(decimals));
  return Object.is(rounded, -0) ? '0' : rounded.toString();
}

function fmtBn(value, decimals = 2) {
  return toBengaliNumber(formatNum(value, decimals));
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

const SUVAT_VARS = [
  { id: 'u', symbol: 'u', name: 'আদিবেগ', baseUnit: 'm/s', units: ['m/s', 'km/h'] },
  { id: 'v', symbol: 'v', name: 'শেষবেগ', baseUnit: 'm/s', units: ['m/s', 'km/h'] },
  { id: 'a', symbol: 'a', name: 'ত্বরণ / মন্দন', baseUnit: 'm/s²', units: ['m/s²'] },
  { id: 's', symbol: 's', name: 'সরণ / দূরত্ব', baseUnit: 'm', units: ['m', 'km', 'cm'] },
  { id: 't', symbol: 't', name: 'সময়', baseUnit: 's', units: ['s', 'min'] },
];

function toBase(varId, val, unit) {
  if (!Number.isFinite(val)) return NaN;
  if ((varId === 'u' || varId === 'v') && unit === 'km/h') return val / 3.6;
  if (varId === 's' && unit === 'km') return val * 1000;
  if (varId === 's' && unit === 'cm') return val / 100;
  if (varId === 't' && unit === 'min') return val * 60;
  return val;
}

function fromBase(varId, val, unit) {
  if (!Number.isFinite(val)) return NaN;
  if ((varId === 'u' || varId === 'v') && unit === 'km/h') return val * 3.6;
  if (varId === 's' && unit === 'km') return val / 1000;
  if (varId === 's' && unit === 'cm') return val * 100;
  if (varId === 't' && unit === 'min') return val / 60;
  return val;
}

/* ========================================================
   COMPLETE 10-CASE SUVAT SOLVER (ANY 3 OF 5 VARIABLES)
   ======================================================== */
function solveSuvat(knownIds, baseVals) {
  const has = (k) => knownIds.includes(k);
  for (const k of knownIds) {
    if (!Number.isFinite(baseVals[k])) {
      return { error: 'নির্বাচিত তিনটি চলকের সবকটিতে সঠিক সংখ্যা লিখুন।', values: null, steps: [], altNote: null };
    }
  }

  let u = has('u') ? baseVals.u : null;
  let v = has('v') ? baseVals.v : null;
  let a = has('a') ? baseVals.a : null;
  let s = has('s') ? baseVals.s : null;
  let t = has('t') ? baseVals.t : null;

  if (has('t') && t <= 0) {
    return { error: 'সময় (t) অবশ্যই শূন্যের চেয়ে বড় ধনাত্মক সংখ্যা হতে হবে।', values: null, steps: [], altNote: null };
  }

  const steps = [];
  let altNote = null;

  try {
    // 1) u, v, a -> t, s
    if (has('u') && has('v') && has('a')) {
      if (Math.abs(a) < 1e-8) {
        if (Math.abs(v - u) < 1e-6) throw new Error('ত্বরণ শূন্য ও u = v হলে সময় অনির্ধারিত; যেকোনো একটি চলক বদলান।');
        throw new Error('ত্বরণ শূন্য হলে বেগ পরিবর্তিত হতে পারে না (u ≠ v অসম্ভব)।');
      }
      t = (v - u) / a;
      if (t < 0) throw new Error(`গণনায় সময় ঋণাত্মক (t = ${formatNum(t, 2)} s) আসছে। ত্বরণ বা বেগের চিহ্ন পরীক্ষা করুন।`);
      s = (v * v - u * u) / (2 * a);
      steps.push(
        { label: 'সময় নির্ণয়', latex: `t = \\frac{v - u}{a} = \\frac{${formatNum(v)} - (${formatNum(u)})}{${formatNum(a)}} = ${formatNum(t)}\\text{ s}` },
        { label: 'সরণ নির্ণয়', latex: `s = \\frac{v^2 - u^2}{2a} = \\frac{(${formatNum(v)})^2 - (${formatNum(u)})^2}{2(${formatNum(a)})} = ${formatNum(s)}\\text{ m}` }
      );
    }
    // 2) u, v, t -> a, s
    else if (has('u') && has('v') && has('t')) {
      a = (v - u) / t;
      s = 0.5 * (u + v) * t;
      steps.push(
        { label: 'ত্বরণ নির্ণয়', latex: `a = \\frac{v - u}{t} = \\frac{${formatNum(v)} - (${formatNum(u)})}{${formatNum(t)}} = ${formatNum(a)}\\text{ m/s}^2` },
        { label: 'সরণ নির্ণয়', latex: `s = \\frac{u + v}{2}\\cdot t = \\frac{${formatNum(u)} + ${formatNum(v)}}{2}\\times ${formatNum(t)} = ${formatNum(s)}\\text{ m}` }
      );
    }
    // 3) u, v, s -> a, t
    else if (has('u') && has('v') && has('s')) {
      if (Math.abs(s) < 1e-8) throw new Error('সরণ শূন্য হলে এই সমীকরণ থেকে ত্বরণ নির্ণয় সম্ভব নয়।');
      if (Math.abs(u + v) < 1e-8) throw new Error('u + v = ০ হলে গড় বেগ শূন্য হয়ে যায়; অন্য চলক নির্বাচন করুন।');
      a = (v * v - u * u) / (2 * s);
      t = (2 * s) / (u + v);
      if (t < 0) throw new Error(`গণনায় সময় ঋণাত্মক (t = ${formatNum(t, 2)} s) আসছে। বেগ ও সরণের দিক পরীক্ষা করুন।`);
      steps.push(
        { label: 'ত্বরণ নির্ণয়', latex: `a = \\frac{v^2 - u^2}{2s} = \\frac{(${formatNum(v)})^2 - (${formatNum(u)})^2}{2(${formatNum(s)})} = ${formatNum(a)}\\text{ m/s}^2` },
        { label: 'সময় নির্ণয়', latex: `t = \\frac{2s}{u + v} = \\frac{2(${formatNum(s)})}{${formatNum(u)} + ${formatNum(v)}} = ${formatNum(t)}\\text{ s}` }
      );
    }
    // 4) u, a, t -> v, s
    else if (has('u') && has('a') && has('t')) {
      v = u + a * t;
      s = u * t + 0.5 * a * t * t;
      steps.push(
        { label: 'শেষবেগ নির্ণয়', latex: `v = u + at = ${formatNum(u)} + (${formatNum(a)})(${formatNum(t)}) = ${formatNum(v)}\\text{ m/s}` },
        { label: 'সরণ নির্ণয়', latex: `s = ut + \\frac{1}{2}at^2 = (${formatNum(u)})(${formatNum(t)}) + \\frac{1}{2}(${formatNum(a)})(${formatNum(t)})^2 = ${formatNum(s)}\\text{ m}` }
      );
    }
    // 5) u, a, s -> v, t
    else if (has('u') && has('a') && has('s')) {
      const vSq = u * u + 2 * a * s;
      if (vSq < -1e-6) {
        throw new Error(`বাস্তব সমাধান নেই! u² + 2as = ${formatNum(vSq, 2)} < ০। বস্তুটি এই দূরত্বে পৌঁছানোর আগেই থেমে যাবে।`);
      }
      const vMag = Math.sqrt(Math.max(0, vSq));
      if (Math.abs(a) < 1e-8) {
        if (Math.abs(u) < 1e-8) throw new Error('ত্বরণ ও আদিবেগ উভয়ই শূন্য হলে গতি হবে না।');
        v = u;
        t = s / u;
        if (t < 0) throw new Error('সময় ঋণাত্মক আসছে; আদিবেগ ও সরণের চিহ্ন একই করুন।');
      } else {
        const t1 = (vMag - u) / a;
        const t2 = (-vMag - u) / a;
        const valid = [
          { v: vMag, t: t1 },
          { v: -vMag, t: t2 },
        ]
          .filter((r) => r.t >= 0)
          .sort((x, y) => x.t - y.t);
        if (valid.length === 0) throw new Error('ধনাত্মক সময়ে বস্তুটি ওই অবস্থানে পৌঁছাবে না।');
        v = valid[0].v;
        t = valid[0].t;
        if (valid.length === 2 && Math.abs(valid[1].t - valid[0].t) > 0.05) {
          altNote = `দ্বিতীয় সম্ভাব্য সমাধান: v = ${fmtBn(valid[1].v, 2)} m/s এবং t = ${fmtBn(valid[1].t, 2)} s (ফিরে আসার পথে)।`;
        }
      }
      steps.push(
        { label: 'শেষবেগ নির্ণয়', latex: `v = \\sqrt{u^2 + 2as} = \\sqrt{(${formatNum(u)})^2 + 2(${formatNum(a)})(${formatNum(s)})} = ${formatNum(v)}\\text{ m/s}` },
        { label: 'সময় নির্ণয়', latex: Math.abs(a) < 1e-8 ? `t = \\frac{s}{u} = ${formatNum(t)}\\text{ s}` : `t = \\frac{v - u}{a} = \\frac{${formatNum(v)} - (${formatNum(u)})}{${formatNum(a)}} = ${formatNum(t)}\\text{ s}` }
      );
    }
    // 6) u, s, t -> a, v
    else if (has('u') && has('s') && has('t')) {
      a = (2 * (s - u * t)) / (t * t);
      v = (2 * s) / t - u;
      steps.push(
        { label: 'ত্বরণ নির্ণয়', latex: `a = \\frac{2(s - ut)}{t^2} = \\frac{2(${formatNum(s)} - ${formatNum(u)}\\times ${formatNum(t)})}{(${formatNum(t)})^2} = ${formatNum(a)}\\text{ m/s}^2` },
        { label: 'শেষবেগ নির্ণয়', latex: `v = \\frac{2s}{t} - u = \\frac{2(${formatNum(s)})}{${formatNum(t)}} - ${formatNum(u)} = ${formatNum(v)}\\text{ m/s}` }
      );
    }
    // 7) v, a, t -> u, s
    else if (has('v') && has('a') && has('t')) {
      u = v - a * t;
      s = v * t - 0.5 * a * t * t;
      steps.push(
        { label: 'আদিবেগ নির্ণয়', latex: `u = v - at = ${formatNum(v)} - (${formatNum(a)})(${formatNum(t)}) = ${formatNum(u)}\\text{ m/s}` },
        { label: 'সরণ নির্ণয়', latex: `s = vt - \\frac{1}{2}at^2 = (${formatNum(v)})(${formatNum(t)}) - \\frac{1}{2}(${formatNum(a)})(${formatNum(t)})^2 = ${formatNum(s)}\\text{ m}` }
      );
    }
    // 8) v, a, s -> u, t
    else if (has('v') && has('a') && has('s')) {
      const uSq = v * v - 2 * a * s;
      if (uSq < -1e-6) {
        throw new Error(`বাস্তব সমাধান নেই! v² − 2as = ${formatNum(uSq, 2)} < ০। প্রদত্ত মানগুলো পরীক্ষা করুন।`);
      }
      const uMag = Math.sqrt(Math.max(0, uSq));
      if (Math.abs(a) < 1e-8) {
        if (Math.abs(v) < 1e-8) throw new Error('ত্বরণ ও শেষবেগ উভয়ই শূন্য হলে গতি অসম্ভব।');
        u = v;
        t = s / v;
        if (t < 0) throw new Error('সময় ঋণাত্মক আসছে; বেগ ও সরণের চিহ্ন পরীক্ষা করুন।');
      } else {
        const t1 = (v - uMag) / a;
        const t2 = (v + uMag) / a;
        const valid = [
          { u: uMag, t: t1 },
          { u: -uMag, t: t2 },
        ]
          .filter((r) => r.t >= 0)
          .sort((x, y) => x.t - y.t);
        if (valid.length === 0) throw new Error('ধনাত্মক সময়ে কোনো সমাধান পাওয়া যায়নি।');
        u = valid[0].u;
        t = valid[0].t;
        if (valid.length === 2 && Math.abs(valid[1].t - valid[0].t) > 0.05) {
          altNote = `দ্বিতীয় সম্ভাব্য সমাধান: u = ${fmtBn(valid[1].u, 2)} m/s এবং t = ${fmtBn(valid[1].t, 2)} s।`;
        }
      }
      steps.push(
        { label: 'আদিবেগ নির্ণয়', latex: `u = \\sqrt{v^2 - 2as} = \\sqrt{(${formatNum(v)})^2 - 2(${formatNum(a)})(${formatNum(s)})} = ${formatNum(u)}\\text{ m/s}` },
        { label: 'সময় নির্ণয়', latex: Math.abs(a) < 1e-8 ? `t = \\frac{s}{v} = ${formatNum(t)}\\text{ s}` : `t = \\frac{v - u}{a} = ${formatNum(t)}\\text{ s}` }
      );
    }
    // 9) v, s, t -> u, a
    else if (has('v') && has('s') && has('t')) {
      u = (2 * s) / t - v;
      a = (2 * (v * t - s)) / (t * t);
      steps.push(
        { label: 'আদিবেগ নির্ণয়', latex: `u = \\frac{2s}{t} - v = \\frac{2(${formatNum(s)})}{${formatNum(t)}} - ${formatNum(v)} = ${formatNum(u)}\\text{ m/s}` },
        { label: 'ত্বরণ নির্ণয়', latex: `a = \\frac{2(vt - s)}{t^2} = \\frac{2(${formatNum(v)}\\times ${formatNum(t)} - ${formatNum(s)})}{(${formatNum(t)})^2} = ${formatNum(a)}\\text{ m/s}^2` }
      );
    }
    // 10) a, s, t -> u, v
    else if (has('a') && has('s') && has('t')) {
      u = (s - 0.5 * a * t * t) / t;
      v = u + a * t;
      steps.push(
        { label: 'আদিবেগ নির্ণয়', latex: `u = \\frac{s - \\frac{1}{2}at^2}{t} = \\frac{${formatNum(s)} - \\frac{1}{2}(${formatNum(a)})(${formatNum(t)})^2}{${formatNum(t)}} = ${formatNum(u)}\\text{ m/s}` },
        { label: 'শেষবেগ নির্ণয়', latex: `v = u + at = ${formatNum(u)} + (${formatNum(a)})(${formatNum(t)}) = ${formatNum(v)}\\text{ m/s}` }
      );
    }
  } catch (err) {
    return { error: err.message, values: null, steps: [], altNote: null };
  }

  return { error: null, values: { u, v, a, s, t }, steps, altNote };
}

/* ========================================================
   ANIMATED MOTION TRACK CANVAS
   ======================================================== */
function SuvatTrackCanvas({ values, isPlaying, resetTick, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const timeRef = useRef(0);
  const propsRef = useRef({ values, isPlaying, isDark });

  useEffect(() => {
    propsRef.current = { values, isPlaying, isDark };
  }, [values, isPlaying, isDark]);

  useEffect(() => {
    timeRef.current = 0;
  }, [resetTick, values?.u, values?.v, values?.a, values?.s, values?.t]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return undefined;

    let rafId = 0;
    let lastTs = 0;

    const render = (ts) => {
      const { values: vals, isPlaying: playing, isDark: dark } = propsRef.current;
      const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0;
      lastTs = ts;

      const totalT = vals && vals.t > 0.01 ? vals.t : 1;
      if (playing && vals) {
        timeRef.current += dt;
        if (timeRef.current > totalT) timeRef.current = 0;
      }

      const rect = wrapper.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(290, Math.round(rect.width));
      const h = Math.max(180, Math.round(rect.height));

      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.scale(dpr, dpr);

        const roadTop = h * 0.48;
        const roadH = 52;
        const roadY = roadTop + roadH * 0.52;

        // Sky
        const sky = ctx.createLinearGradient(0, 0, 0, roadTop);
        sky.addColorStop(0, dark ? '#0f172a' : '#e0f2fe');
        sky.addColorStop(1, dark ? '#1e293b' : '#f0f9ff');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, roadTop);

        // Ground
        ctx.fillStyle = dark ? '#0f172a' : '#cbd5e1';
        ctx.fillRect(0, roadTop + roadH, w, h - (roadTop + roadH));

        // Track road
        ctx.fillStyle = dark ? '#1e293b' : '#475569';
        ctx.fillRect(0, roadTop, w, roadH);
        ctx.save();
        ctx.setLineDash([12, 10]);
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, roadTop + roadH * 0.5);
        ctx.lineTo(w, roadTop + roadH * 0.5);
        ctx.stroke();
        ctx.restore();

        if (!vals) {
          ctx.fillStyle = dark ? '#94a3b8' : '#334155';
          ctx.font = '700 12px "Noto Sans Bengali", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('সঠিক ৩টি মান প্রবেশ করালে গতির অ্যানিমেশন এখানে দেখা যাবে', w * 0.5, roadTop - 22);
          ctx.restore();
          rafId = window.requestAnimationFrame(render);
          return;
        }

        const tNow = Math.min(totalT, timeRef.current);
        const curX = vals.u * tNow + 0.5 * vals.a * tNow * tNow;
        const curV = vals.u + vals.a * tNow;

        // Compute min/max x along entire motion [0, t]
        let minX = Math.min(0, vals.s);
        let maxX = Math.max(0, vals.s);
        if (Math.abs(vals.a) > 1e-6) {
          const tTurn = -vals.u / vals.a;
          if (tTurn > 0 && tTurn < totalT) {
            const xTurn = vals.u * tTurn + 0.5 * vals.a * tTurn * tTurn;
            minX = Math.min(minX, xTurn);
            maxX = Math.max(maxX, xTurn);
          }
        }
        const span = Math.max(1, maxX - minX);
        const padX = 48;
        const toPx = (xm) => padX + ((xm - minX) / span) * (w - padX * 2);

        // Start & end markers
        const sx = toPx(0);
        const ex = toPx(vals.s);
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx, roadTop - 8);
        ctx.lineTo(sx, roadTop + roadH);
        ctx.stroke();

        ctx.strokeStyle = '#8b5cf6';
        ctx.beginPath();
        ctx.moveTo(ex, roadTop - 8);
        ctx.lineTo(ex, roadTop + roadH);
        ctx.stroke();

        ctx.fillStyle = dark ? '#cbd5e1' : '#0f172a';
        ctx.font = '700 10px "IBM Plex Mono", "Noto Sans Bengali", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('০ m', sx, roadTop + roadH + 14);
        ctx.fillText(`${fmtBn(vals.s, 1)} m`, ex, roadTop + roadH + 14);

        // Draw car
        const carX = toPx(curX);
        ctx.save();
        ctx.translate(carX, roadY - 4);
        if (curV < -0.05) ctx.scale(-1, 1);

        ctx.fillStyle = vals.a < -0.05 ? '#e11d48' : vals.a > 0.05 ? '#0284c7' : '#10b981';
        ctx.beginPath();
        ctx.roundRect?.(-22, -8, 44, 15, [4, 7, 3, 3]);
        ctx.fill();

        // Roof
        ctx.fillStyle = dark ? '#cbd5e1' : '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(-12, -8);
        ctx.lineTo(-7, -17);
        ctx.lineTo(8, -17);
        ctx.lineTo(13, -8);
        ctx.closePath();
        ctx.fill();

        // Wheels
        [-12, 12].forEach((wx) => {
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(wx, 7, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#cbd5e1';
          ctx.beginPath();
          ctx.arc(wx, 7, 2.2, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();

        // Top HUD readout
        ctx.fillStyle = dark ? '#f8fafc' : '#0f172a';
        ctx.font = '700 11px "IBM Plex Mono", "Noto Sans Bengali", sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(
          `t = ${fmtBn(tNow, 2)} s   |   x = ${fmtBn(curX, 1)} m   |   v = ${fmtBn(curV, 1)} m/s`,
          12,
          12
        );

        const accBadge =
          vals.a > 0.05 ? `ত্বরণ +${fmtBn(vals.a, 1)} m/s²` : vals.a < -0.05 ? `মন্দন ${fmtBn(vals.a, 1)} m/s²` : 'সমবেগ (a = ০)';
        ctx.fillStyle =
          vals.a > 0.05 ? '#0284c7' : vals.a < -0.05 ? '#e11d48' : '#059669';
        ctx.textAlign = 'right';
        ctx.fillText(accBadge, w - 12, 12);

        ctx.restore();
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <div
      ref={wrapperRef}
      className="glass-subtle sim-canvas-stage relative h-[185px] w-full overflow-hidden rounded-xl sm:h-[210px]"
    >
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="গতির সমীকরণ অ্যানিমেশন ট্র্যাক" />
    </div>
  );
}

/* ========================================================
   MAIN SIMULATION TAB (3-OF-5 REVERSE SOLVER)
   ======================================================== */
const DEFAULT_KNOWN = ['u', 'a', 't'];
const DEFAULT_VALUES = { u: '5', v: '20', a: '4', s: '102', t: '6' };
const DEFAULT_UNITS = { u: 'm/s', v: 'm/s', a: 'm/s²', s: 'm', t: 's' };

function SimulationTab({ knownIds, setKnownIds, rawVals, setRawVals, units, setUnits }) {
  const isDark = useIsDarkMode();
  const { awardQuizXp } = useProgress();
  const awardedRef = useRef(false);

  const [isPlaying, setIsPlaying] = useState(true);
  const [resetTick, setResetTick] = useState(0);
  const [copied, setCopied] = useState(false);
  const [challengeWon, setChallengeWon] = useState(false);

  const toggleKnown = (id) => {
    setKnownIds((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 3) return prev; // Keep exactly 3 knowns
        return prev.filter((k) => k !== id);
      }
      // Replace the oldest selected variable so always 3 are active
      return [...prev.slice(1), id];
    });
  };

  const baseInputs = useMemo(() => {
    const obj = {};
    for (const v of SUVAT_VARS) {
      obj[v.id] = toBase(v.id, Number.parseFloat(rawVals[v.id]), units[v.id]);
    }
    return obj;
  }, [rawVals, units]);

  const result = useMemo(() => solveSuvat(knownIds, baseInputs), [knownIds, baseInputs]);

  // Challenge: 72 km/h (20 m/s) car brakes to rest (v=0) in 4 s -> a = -5 m/s², s = 40 m
  const challengeSolved =
    !result.error &&
    result.values &&
    Math.abs(result.values.u - 20) < 0.05 &&
    Math.abs(result.values.v) < 0.05 &&
    Math.abs(result.values.t - 4) < 0.05 &&
    Math.abs(result.values.a - -5) < 0.05 &&
    Math.abs(result.values.s - 40) < 0.1;

  useEffect(() => {
    if (challengeSolved && !awardedRef.current) {
      awardedRef.current = true;
      setChallengeWon(true);
      awardQuizXp();
    }
  }, [challengeSolved, awardQuizXp]);

  const applyPreset = (preset) => {
    setKnownIds(preset.known);
    setRawVals((prev) => ({ ...prev, ...preset.vals }));
    setUnits((prev) => ({ ...prev, ...preset.units }));
    setResetTick((r) => r + 1);
    setIsPlaying(true);
  };

  const handleCopy = async () => {
    if (!result.values) return;
    const { u, v, a, s, t } = result.values;
    const text = `গতিবিদ্যা SUVAT সমাধান:\nu = ${formatNum(u)} m/s\nv = ${formatNum(v)} m/s\na = ${formatNum(a)} m/s²\ns = ${formatNum(s)} m\nt = ${formatNum(t)} s`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failures inside restricted frames
    }
  };

  const unknowns = SUVAT_VARS.filter((v) => !knownIds.includes(v.id));

  return (
    <div className="space-y-4">
      <GuidedBanner text="u, v, a, s, t — এই ৫টি চলকের যেকোনো ৩টি নির্বাচন করে মান বসান; বাকি ২টি চলক, ধাপে ধাপে সূত্র এবং লাইভ অ্যানিমেশন সাথে সাথে তৈরি হবে!" />

      <StickyCanvasShell title="গতিবিদ্যা ৫-চলক (u, v, a, s, t) লাইভ ট্র্যাক">
        <SuvatTrackCanvas
          values={result.values}
          isPlaying={isPlaying}
          resetTick={resetTick}
          isDark={isDark}
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              disabled={!result.values}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isPlaying ? 'থামান' : 'চালান'}</span>
            </button>
            <button
              type="button"
              onClick={() => setResetTick((r) => r + 1)}
              disabled={!result.values}
              className="glass-subtle inline-flex min-h-[38px] items-center justify-center rounded-xl px-2.5 text-slate-700 hover:bg-slate-200 disabled:opacity-50 dark:text-slate-200 dark:hover:bg-slate-700"
              aria-label="পুনরায় শুরু"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>

          {!result.error && result.values && (
            <button
              type="button"
              onClick={handleCopy}
              className="glass-subtle inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold text-sky-700 hover:bg-sky-50 dark:text-sky-300 dark:hover:bg-slate-800"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'কপি হয়েছে' : 'ফলাফল কপি'}</span>
            </button>
          )}
        </div>

        {/* All 5 outputs summarized clearly */}
        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5 sm:gap-2">
          {SUVAT_VARS.map((meta) => {
            const isUnknown = !knownIds.includes(meta.id);
            const valBase = result.values ? result.values[meta.id] : null;
            const valDisp = valBase !== null ? fromBase(meta.id, valBase, units[meta.id]) : null;
            return (
              <div
                key={meta.id}
                className={`rounded-xl px-2 py-2 text-center ${
                  isUnknown
                    ? 'border border-emerald-300 bg-emerald-50/80 dark:border-emerald-800/70 dark:bg-emerald-950/35'
                    : 'glass-subtle'
                }`}
              >
                <p className="text-[10px] font-bold text-slate-600 dark:text-slate-300">
                  {meta.symbol} {isUnknown ? '(নির্ণীত)' : ''}
                </p>
                <p
                  className={`mt-0.5 font-mono text-xs font-bold sm:text-sm ${
                    isUnknown ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {valDisp !== null ? fmtBn(valDisp, 2) : '—'}
                </p>
                <p className="text-[9.5px] text-slate-500 dark:text-slate-400">{units[meta.id]}</p>
              </div>
            );
          })}
        </div>
      </StickyCanvasShell>

      {/* Preset Chips & Variable Picker */}
      <div className="glass-card space-y-4 rounded-2xl p-3.5">
        <div className="flex flex-wrap gap-1.5">
          {[
            {
              label: 'গাড়ির ত্বরণ',
              known: ['u', 'a', 't'],
              vals: { u: '5', a: '4', t: '6' },
              units: { u: 'm/s', t: 's' },
            },
            {
              label: 'ব্রেক কষে থামা',
              known: ['u', 'v', 'a'],
              vals: { u: '20', v: '0', a: '-4' },
              units: { u: 'm/s', v: 'm/s' },
            },
            {
              label: '৭২ km/h → ০ (৪s)',
              known: ['u', 'v', 't'],
              vals: { u: '72', v: '0', t: '4' },
              units: { u: 'km/h', v: 'm/s', t: 's' },
            },
            {
              label: 'খাড়া ওপরে নিক্ষেপ',
              known: ['u', 'a', 's'],
              vals: { u: '25', a: '-9.8', s: '20' },
              units: { u: 'm/s', s: 'm' },
            },
          ].map((pr) => (
            <button
              key={pr.label}
              type="button"
              onClick={() => applyPreset(pr)}
              className="glass-subtle min-h-[34px] rounded-lg px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-sky-50 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {pr.label}
            </button>
          ))}
        </div>

        {/* Select which 3 variables are known */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-200">
            <span>জানা ৩টি চলক নির্বাচন করুন:</span>
            <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
              নির্ণেয়: {unknowns.map((x) => x.symbol).join(', ')}
            </span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {SUVAT_VARS.map((meta) => {
              const active = knownIds.includes(meta.id);
              return (
                <button
                  key={meta.id}
                  type="button"
                  onClick={() => toggleKnown(meta.id)}
                  className={`flex min-h-[42px] flex-col items-center justify-center rounded-xl px-1 py-1 text-[11px] font-bold transition-colors ${
                    active
                      ? 'bg-sky-600 text-white shadow-sm'
                      : 'glass-subtle border border-dashed border-emerald-400 text-emerald-700 dark:border-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  <span className="font-mono text-sm leading-none">{meta.symbol}</span>
                  <span className="mt-0.5 text-[9px] leading-none">{active ? 'জানা' : 'বের করো'}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Inputs for the 3 known variables with unit switcher */}
        <div className="grid gap-3 sm:grid-cols-3">
          {knownIds.map((id) => {
            const meta = SUVAT_VARS.find((x) => x.id === id);
            return (
              <div key={id} className="glass-subtle space-y-1.5 rounded-xl p-3">
                <div className="flex items-center justify-between gap-1">
                  <label htmlFor={`suvat-${id}`} className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    {meta.name} ({meta.symbol})
                  </label>
                  {meta.units.length > 1 && (
                    <div className="flex gap-1">
                      {meta.units.map((uKey) => (
                        <button
                          key={uKey}
                          type="button"
                          onClick={() => {
                            const oldUnit = units[id];
                            if (oldUnit === uKey) return;
                            const numBase = toBase(id, Number.parseFloat(rawVals[id]), oldUnit);
                            setUnits((prev) => ({ ...prev, [id]: uKey }));
                            if (Number.isFinite(numBase)) {
                              setRawVals((prev) => ({ ...prev, [id]: formatNum(fromBase(id, numBase, uKey), 3) }));
                            }
                          }}
                          className={`rounded-md px-1.5 py-0.5 text-[9.5px] font-bold ${
                            units[id] === uKey
                              ? 'bg-sky-600 text-white'
                              : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {uKey}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <input
                  id={`suvat-${id}`}
                  type="number"
                  step="any"
                  value={rawVals[id]}
                  onChange={(e) => setRawVals((prev) => ({ ...prev, [id]: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono text-sm font-bold text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
            );
          })}
        </div>

        {/* Error or Step-by-Step KaTeX Solution */}
        {result.error ? (
          <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs font-semibold text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/35 dark:text-rose-200">
            {result.error}
          </div>
        ) : (
          <div className="space-y-2.5">
            {result.steps.map((st, idx) => (
              <div key={st.label} className="glass-subtle rounded-xl p-3">
                <p className="mb-1 text-xs font-bold text-sky-800 dark:text-sky-300">
                  ধাপ {toBengaliNumber(idx + 1)}: {st.label}
                </p>
                <FormulaRenderer latex={st.latex} label="" className="py-1.5" />
              </div>
            ))}
            {result.altNote && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/75 p-2.5 text-xs text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200">
                <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span>{result.altNote}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Mini Challenge (+20 XP) */}
      <div
        className={`flex flex-col gap-2.5 rounded-2xl border p-3.5 text-xs sm:flex-row sm:items-center sm:justify-between sm:text-sm ${
          challengeSolved || challengeWon
            ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/35 dark:text-emerald-200'
            : 'border-amber-200 bg-amber-50/80 text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/25 dark:text-amber-200'
        }`}
      >
        <div className="flex items-start gap-2.5">
          {challengeSolved || challengeWon ? (
            <Trophy className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <Target className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          )}
          <div>
            <p className="font-bold">
              {challengeWon
                ? 'চমৎকার! ৭২ km/h ব্রেকিং সমস্যা সমাধান সম্পন্ন (+20 XP অর্জিত)'
                : 'মিনি ল্যাব চ্যালেঞ্জ (+20 XP):'}
            </p>
            <p className="mt-0.5 text-xs">
              একটি গাড়ি <strong>৭২ km/h</strong> বেগে চলে ব্রেক কষে <strong>৪ সেকেন্ডে</strong> থেমে গেল। জানা চলক হিসেবে <strong>u, v, t</strong> নিয়ে মন্দন (<strong>−৫ m/s²</strong>) ও দূরত্ব (<strong>৪০ m</strong>) বের করুন!
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() =>
            applyPreset({
              known: ['u', 'v', 't'],
              vals: { u: '72', v: '0', t: '2' }, // NOT solved yet (t=2 instead of 4!)
              units: { u: 'km/h', v: 'm/s', t: 's' },
            })
          }
          className="min-h-[38px] shrink-0 rounded-xl border border-amber-300 bg-white px-3.5 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-200"
        >
          চ্যালেঞ্জ লোড করুন
        </button>
      </div>
    </div>
  );
}

/* ========================================================
   DERIVATION / FORMULA MATRIX TAB
   ======================================================== */
function DerivationTab() {
  const rows = [
    { missing: 's নেই', latex: 'v = u + at', desc: 'সরণ জানা বা দরকার না থাকলে এটি সবচেয়ে দ্রুত সূত্র।' },
    { missing: 'a নেই', latex: 's = \\left(\\frac{u + v}{2}\\right)t', desc: 'গড় বেগ ও সময়ের গুণফলেই সরাসরি সরণ পাওয়া যায়।' },
    { missing: 'v নেই', latex: 's = ut + \\frac{1}{2}at^2', desc: 'শেষবেগ অজানা থাকলে দূরত্ব বের করার মূল সূত্র।' },
    { missing: 't নেই', latex: 'v^2 = u^2 + 2as', desc: 'সময় উল্লেখ না থাকলে সরাসরি বেগ বা ত্বরণ নির্ণয় করুন।' },
    { missing: 'u নেই', latex: 's = vt - \\frac{1}{2}at^2', desc: 'আদিবেগ ছাড়া শেষবেগ ও সময় দিয়ে সরণ নির্ণয়।' },
  ];

  return (
    <div className="space-y-3">
      <FormulaRenderer
        latex={'u, \\; v, \\; a, \\; s, \\; t \\quad \\xrightarrow{\\text{যেকোনো ৩টি জানা}} \\quad \\text{বাকি ২টি নির্ণয়}'}
        label="গতিবিদ্যার ৫-চলক সমাধান নীতি"
      />
      <div className="space-y-3">
        {rows.map((r, i) => (
          <div key={r.missing} className="glass-card rounded-2xl p-3.5">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white sm:text-sm">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100 text-xs font-bold text-sky-700 dark:bg-sky-900/50 dark:text-sky-300">
                  {toBengaliNumber(i + 1)}
                </span>
                {r.missing}
              </span>
              <span className="rounded-lg bg-violet-100 px-2 py-0.5 text-[10px] font-bold text-violet-800 dark:bg-violet-900/40 dark:text-violet-200">
                অনুপস্থিত চলক ভিত্তিক
              </span>
            </div>
            <p className="mb-2 text-xs text-slate-600 dark:text-slate-300">{r.desc}</p>
            <FormulaRenderer latex={r.latex} label="" className="py-2" />
          </div>
        ))}
      </div>
    </div>
  );
}

/* ========================================================
   WHY & HOW TAB
   ======================================================== */
function WhyHowTab() {
  const [openIdx, setOpenIdx] = useState(0);
  const items = [
    {
      q: '৫টি চলকের যেকোনো ৩টি জানলেই বাকি ২টি বের হয় কেন?',
      a: 'সমত্বরণ গতির সমীকরণগুলোর মধ্যে আসলে ২টি স্বাধীন সমীকরণ রয়েছে (v = u + at এবং s = ut + ½at²)। বীজগণিতের নিয়ম অনুযায়ী ২টি স্বাধীন সমীকরণ দিয়ে ঠিক ২টি অজানা চলক নির্ভুলভাবে সমাধান করা যায়।',
    },
    {
      q: 'km/h থেকে m/s এ নিতে ৩.৬ দিয়ে ভাগ করি কেন?',
      a: '১ km = ১০০০ m এবং ১ ঘণ্টা = ৩৬০০ s। তাই ১০০০ ÷ ৩৬০০ = ৫/১৮ = ১ ÷ ৩.৬। এজন্য ৭২ km/h মানে ৭২ ÷ ৩.৬ = ২০ m/s।',
    },
    {
      q: 'v² = u² + 2as সমীকরণে মান ঋণাত্মক এলে কী বোঝায়?',
      a: 'যদি u² + 2as < ০ হয়, তবে তার বর্গমূল বাস্তব সংখ্যা নয়। এর বাস্তব অর্থ—প্রদত্ত মন্দনে বস্তুটি ওই দূরত্বে পৌঁছানোর আগেই বেগ শূন্য হয়ে থেমে গেছে বা দিক বদলেছে।',
    },
    {
      q: 'খাড়া ওপরে ছোড়া বস্তুর ক্ষেত্রে একই উচ্চতায় দুটি সময় পাওয়া যায় কেন?',
      a: 'বস্তুটি উপরে ওঠার সময় একবার ওই উচ্চতা অতিক্রম করে (কম সময়), আবার সর্বোচ্চ উচ্চতা থেকে নিচে নামার সময় দ্বিতীয়বার একই উচ্চতায় আসে (বেশি সময়)।',
    },
  ];

  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div key={item.q} className="glass-card overflow-hidden rounded-2xl">
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? -1 : idx)}
              className="flex w-full items-center justify-between gap-3 p-4 text-left text-xs font-bold text-slate-900 dark:text-white sm:text-sm"
            >
              <span>{item.q}</span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-slate-500 transition-transform duration-200 dark:text-slate-400 ${
                  isOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
            {isOpen && (
              <div className="border-t border-slate-200/80 px-4 py-3 text-xs leading-relaxed text-slate-700 dark:border-white/10 dark:text-slate-300 sm:text-sm">
                {item.a}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ========================================================
   PRACTICAL TAB — SYNCHRONIZED s-t, v-t, a-t GRAPHS
   ======================================================== */
function MiniCurveSvg({ title, yLabel, color, values, fn, maxT, isDark }) {
  const w = 360;
  const h = 165;
  const padL = 48;
  const padR = 14;
  const padT = 18;
  const padB = 30;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const pts = [];
  let minY = 0;
  let maxY = 0;
  for (let i = 0; i <= 36; i += 1) {
    const t = (maxT * i) / 36;
    const y = fn(t);
    pts.push({ t, y });
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  if (Math.abs(maxY - minY) < 1) {
    maxY += 2;
    minY -= 2;
  } else {
    const pad = (maxY - minY) * 0.14;
    maxY += pad;
    minY -= pad;
  }

  const xOf = (t) => padL + (t / Math.max(0.1, maxT)) * plotW;
  const yOf = (y) => padT + ((maxY - y) / (maxY - minY)) * plotH;
  const path = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(p.t).toFixed(1)} ${yOf(p.y).toFixed(1)}`).join(' ');

  const gridCol = isDark ? 'rgba(148,163,184,0.18)' : 'rgba(148,163,184,0.38)';
  const labelCol = isDark ? '#cbd5e1' : '#334155';

  return (
    <div className="glass-subtle rounded-xl p-2.5">
      <p className="mb-1 text-xs font-bold text-slate-800 dark:text-slate-100">{title}</p>
      <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full" role="img" aria-label={title}>
        <rect x={padL} y={padT} width={plotW} height={plotH} rx={5} fill={isDark ? '#0f172a' : '#ffffff'} />
        {minY <= 0 && maxY >= 0 && (
          <line x1={padL} x2={w - padR} y1={yOf(0)} y2={yOf(0)} stroke={isDark ? '#64748b' : '#94a3b8'} strokeWidth={1.3} />
        )}
        <line x1={padL} x2={w - padR} y1={yOf(maxY)} y2={yOf(maxY)} stroke={gridCol} strokeWidth={1} />
        <line x1={padL} x2={w - padR} y1={yOf(minY)} y2={yOf(minY)} stroke={gridCol} strokeWidth={1} />

        <path d={path} fill="none" stroke={color} strokeWidth={2.5} />

        <text x={padL - 6} y={padT + 8} textAnchor="end" fontSize="9.5" fill={labelCol} fontFamily="IBM Plex Mono, Noto Sans Bengali, sans-serif">
          {fmtBn(maxY, 1)}
        </text>
        <text x={padL - 6} y={h - padB} textAnchor="end" fontSize="9.5" fill={labelCol} fontFamily="IBM Plex Mono, Noto Sans Bengali, sans-serif">
          {fmtBn(minY, 1)}
        </text>
        <text x={padL} y={h - 12} textAnchor="start" fontSize="9.5" fill={labelCol} fontFamily="IBM Plex Mono, Noto Sans Bengali, sans-serif">
          ০ s
        </text>
        <text x={w - padR} y={h - 12} textAnchor="end" fontSize="9.5" fill={labelCol} fontFamily="IBM Plex Mono, Noto Sans Bengali, sans-serif">
          {fmtBn(maxT, 1)} s
        </text>
        <text x={11} y={padT + plotH * 0.5} textAnchor="middle" fontSize="9.5" fontWeight="700" fill={labelCol} transform={`rotate(-90 11 ${padT + plotH * 0.5})`} fontFamily="Noto Sans Bengali, sans-serif">
          {yLabel}
        </text>
      </svg>
    </div>
  );
}

function PracticalTab({ knownIds, rawVals, units }) {
  const isDark = useIsDarkMode();
  const baseInputs = useMemo(() => {
    const obj = {};
    for (const v of SUVAT_VARS) {
      obj[v.id] = toBase(v.id, Number.parseFloat(rawVals[v.id]), units[v.id]);
    }
    return obj;
  }, [rawVals, units]);

  const result = useMemo(() => solveSuvat(knownIds, baseInputs), [knownIds, baseInputs]);
  const vals = result.values || { u: 5, v: 29, a: 4, s: 102, t: 6 };

  return (
    <div className="space-y-4">
      <div className="glass-card space-y-3 rounded-2xl p-4">
        <PracticalStepHeader
          step={1}
          title="একই সাথে s–t, v–t ও a–t লেখচিত্র তুলনা"
          hint="সলভার ট্যাবে যে মানগুলো দিয়েছেন, তার ওপর ভিত্তি করেই তিনটি লেখচিত্র স্বয়ংক্রিয়ভাবে আঁকা হয়েছে।"
        />
        <div className="grid gap-3 md:grid-cols-3">
          <MiniCurveSvg
            title="সরণ বনাম সময় (s–t)"
            yLabel="s (m)"
            color="#0284c7"
            values={vals}
            maxT={vals.t}
            fn={(t) => vals.u * t + 0.5 * vals.a * t * t}
            isDark={isDark}
          />
          <MiniCurveSvg
            title="বেগ বনাম সময় (v–t)"
            yLabel="v (m/s)"
            color="#10b981"
            values={vals}
            maxT={vals.t}
            fn={(t) => vals.u + vals.a * t}
            isDark={isDark}
          />
          <MiniCurveSvg
            title="ত্বরণ বনাম সময় (a–t)"
            yLabel="a (m/s²)"
            color="#f59e0b"
            values={vals}
            maxT={vals.t}
            fn={() => vals.a}
            isDark={isDark}
          />
        </div>
      </div>

      <div className="glass-card rounded-2xl p-4 text-xs text-slate-700 dark:text-slate-300">
        <p className="font-bold text-slate-900 dark:text-white">মিলিয়ে দেখার মূল কৌশল:</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 leading-relaxed">
          <li><strong>v–t</strong> সরলরেখার ঢাল হলো ত্বরণ <strong>a = {fmtBn(vals.a, 2)} m/s²</strong>।</li>
          <li><strong>v–t</strong> রেখার নিচের ক্ষেত্রফল হলো মোট সরণ <strong>s = {fmtBn(vals.s, 2)} m</strong>।</li>
          <li><strong>s–t</strong> বক্ররেখার যেকোনো বিন্দুর স্পর্শকের ঢাল সেই মুহূর্তের তাৎক্ষণিক বেগ নির্দেশ করে।</li>
        </ul>
      </div>
    </div>
  );
}

/* ========================================================
   APPLICATION TAB
   ======================================================== */
function ApplicationTab() {
  const apps = [
    {
      icon: CarFront,
      title: 'গাড়ির ব্রেকিং ও থামার দূরত্ব',
      latex: 's = \\frac{u^2}{2|a|}',
      accent: 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300',
      desc: 'সড়কে গাড়ির বেগ দ্বিগুণ করলে থামার জন্য ব্রেকিং দূরত্ব চারগুণ হয়ে যায়—এটি নিরাপদ ড্রাইভিংয়ের মূল সূত্র।',
    },
    {
      icon: PlaneTakeoff,
      title: 'উড়োজাহাজের রানওয়ে দৈর্ঘ্য',
      latex: 's = \\frac{v_{\\text{takeoff}}^2}{2a}',
      accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'উড্ডয়নের প্রয়োজনীয় বেগ ও ইঞ্জিনের ত্বরণ থেকে একটি বিমানের ন্যূনতম নিরাপদ রানওয়ে হিসাব করা হয়।',
    },
    {
      icon: ShieldAlert,
      title: 'বুলেট ও তক্তা ভেদ করা',
      latex: 'v^2 = u^2 - 2|a|x',
      accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      desc: 'তক্তা বা বালির ভেতরে বুলেটের বেগ অর্ধেক বা শূন্য হতে কত পুরুত্ব লাগে তা এই সূত্র দিয়ে দ্রুত নির্ণয় করা যায়।',
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-3">
        {apps.map((app) => {
          const Icon = app.icon;
          return (
            <div key={app.title} className="glass-card flex flex-col gap-3 rounded-2xl p-4">
              <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${app.accent}`}>
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">{app.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">{app.desc}</p>
              </div>
              <div className="mt-auto">
                <FormulaRenderer latex={app.latex} label="" className="py-2" />
              </div>
            </div>
          );
        })}
      </div>

      <div className="glass-card flex items-center gap-3 rounded-2xl p-4 text-xs text-slate-700 dark:text-slate-300">
        <Calculator className="h-5 w-5 shrink-0 text-sky-600 dark:text-sky-400" />
        <p>
          <strong>দ্রুত টিপস:</strong> পরীক্ষায় প্রথমেই প্রশ্নে দেওয়া ৩টি মান ও কোন ১টি চাওয়া হয়েছে তা চিহ্নিত করে এখানে বসালে সাথে সাথেই নির্ভুল সমাধান ও সূত্রের ধাপ যাচাই করতে পারবেন।
        </p>
      </div>
    </div>
  );
}

export function KinematicsSuvatLab({ activeTab }) {
  const [knownIds, setKnownIds] = useState(DEFAULT_KNOWN);
  const [rawVals, setRawVals] = useState(DEFAULT_VALUES);
  const [units, setUnits] = useState(DEFAULT_UNITS);

  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab knownIds={knownIds} rawVals={rawVals} units={units} />;
  if (activeTab === 'application') return <ApplicationTab />;
  return (
    <SimulationTab
      knownIds={knownIds}
      setKnownIds={setKnownIds}
      rawVals={rawVals}
      setRawVals={setRawVals}
      units={units}
      setUnits={setUnits}
    />
  );
}
