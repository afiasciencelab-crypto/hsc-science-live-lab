import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Cpu,
  Flame,
  Magnet,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Zap,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { toBengaliNumber } from '../data/subjects';

const COIL_RESISTANCE = 12; // Ω (illustrative bulb + coil resistance)
const PHI_MAX = 0.012; // Wb (peak flux through single turn at center)
const NOMINAL_IP = 2.0; // A (ideal reference primary current for ratio display)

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

// Smooth Gaussian flux coupling as bar magnet xNorm ∈ [-1, 1] crosses coil at x = 0
function fluxAt(xNorm) {
  return PHI_MAX * Math.exp(-(xNorm * xNorm) / 0.16);
}

// dΦ/dxNorm
function fluxDerivativeAt(xNorm) {
  return fluxAt(xNorm) * ((-2 * xNorm) / 0.16);
}

function FaradayInductionCanvas({
  magnetPos,
  onAutoPosChange,
  turnsN,
  autoPlay,
  isDark,
  onTelemetry,
}) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const stateRef = useRef({
    pos: magnetPos,
    lastTarget: magnetPos,
    vel: 0,
    smoothEmf: 0,
    phase: 0,
    lastTime: 0,
    lastReport: 0,
  });

  const posRef = useRef(magnetPos);
  posRef.current = magnetPos;
  const turnsRef = useRef(turnsN);
  turnsRef.current = turnsN;
  const autoRef = useRef(autoPlay);
  autoRef.current = autoPlay;
  const onTelemetryRef = useRef(onTelemetry);
  onTelemetryRef.current = onTelemetry;
  const onAutoPosRef = useRef(onAutoPosChange);
  onAutoPosRef.current = onAutoPosChange;

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return undefined;

    let rafId = 0;

    const resize = () => {
      const rect = wrapper.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(280, Math.round(rect.width));
      const h = Math.max(230, Math.round(rect.height));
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

      const s = stateRef.current;
      const dt = s.lastTime ? Math.min(0.05, Math.max(0.004, (now - s.lastTime) / 1000)) : 0.016;
      s.lastTime = now;

      let targetPos = posRef.current;
      if (autoRef.current) {
        s.phase += dt * 1.95;
        targetPos = Math.sin(s.phase) * 0.92;
        posRef.current = targetPos;
        if (now - s.lastReport > 90 && onAutoPosRef.current) {
          onAutoPosRef.current(Number(targetPos.toFixed(2)));
        }
      } else {
        // Keep oscillator phase aligned with manual position
        s.phase = Math.asin(Math.max(-0.99, Math.min(0.99, targetPos)));
      }

      // Compute velocity (dPos/dt) smoothly for both slider drag and auto oscillation
      const prevPos = s.pos;
      const followRate = autoRef.current ? 1 : Math.min(1, dt * 18);
      s.pos = prevPos + (targetPos - prevPos) * followRate;
      const instVel = (s.pos - prevPos) / dt;
      s.vel = s.vel * 0.72 + instVel * 0.28;
      if (Math.abs(s.vel) < 0.015 && !autoRef.current) s.vel = 0;

      const N = turnsRef.current;
      const flux = fluxAt(s.pos);
      // Lenz's Law: ε = -N * (dΦ/dt). Magnitudes scaled realistically for clear 0–15 V response.
      const rawEmf = -N * fluxDerivativeAt(s.pos) * s.vel * 1.15;
      s.smoothEmf = s.smoothEmf * 0.78 + rawEmf * 0.22;
      if (Math.abs(s.smoothEmf) < 0.04 && s.vel === 0) s.smoothEmf = 0;

      const inducedI = s.smoothEmf / COIL_RESISTANCE;
      const brightness = Math.min(1, Math.abs(s.smoothEmf) / 10);

      if (now - s.lastReport > 70 && onTelemetryRef.current) {
        s.lastReport = now;
        onTelemetryRef.current({
          emf: s.smoothEmf,
          current: inducedI,
          fluxMilli: flux * 1000,
          velocity: s.vel,
        });
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Background
      const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      if (isDark) {
        bgGrad.addColorStop(0, '#0f172a');
        bgGrad.addColorStop(1, '#020617');
      } else {
        bgGrad.addColorStop(0, '#f8fafc');
        bgGrad.addColorStop(1, '#f1f5f9');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      const coilCx = w * 0.52;
      const coilCy = h * 0.62;
      const coilW = Math.min(126, w * 0.28);
      const coilH = Math.min(72, h * 0.28);

      // --- Galvanometer (top left/center) ---
      const gCx = w * 0.31;
      const gCy = h * 0.24;
      const gR = Math.min(34, h * 0.14);

      // --- Light Bulb (top right) ---
      const bCx = w * 0.73;
      const bCy = h * 0.22;
      const bR = Math.min(20, h * 0.085);

      // Connecting wires (coil -> galvanometer -> bulb -> coil)
      ctx.strokeStyle = isDark ? '#64748b' : '#475569';
      ctx.lineWidth = 2.6;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(coilCx - coilW * 0.42, coilCy - coilH * 0.52);
      ctx.lineTo(coilCx - coilW * 0.42, gCy + gR + 10);
      ctx.lineTo(gCx, gCy + gR + 10);
      ctx.lineTo(gCx, gCy + gR);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(gCx + gR * 0.7, gCy + gR * 0.7);
      ctx.lineTo(bCx - bR * 0.6, bCy + bR + 14);
      ctx.lineTo(bCx - 5, bCy + bR + 10);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(bCx + 5, bCy + bR + 10);
      ctx.lineTo(coilCx + coilW * 0.42, bCy + bR + 10);
      ctx.lineTo(coilCx + coilW * 0.42, coilCy - coilH * 0.52);
      ctx.stroke();

      // Animated current dots along top wire when EMF != 0
      if (Math.abs(s.smoothEmf) > 0.25) {
        const dotColor = s.smoothEmf > 0 ? '#f59e0b' : '#0ea5e9';
        const flowPhase = ((now / 1000) * Math.sign(s.smoothEmf) * (1.2 + brightness * 2.5)) % 1;
        const t = (flowPhase + 1) % 1;
        const dx1 = coilCx - coilW * 0.42 + t * (coilCx + coilW * 0.42 - (coilCx - coilW * 0.42));
        ctx.fillStyle = dotColor;
        ctx.beginPath();
        ctx.arc(dx1, bCy + bR + 10, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw Galvanometer body
      ctx.fillStyle = isDark ? '#1e293b' : '#ffffff';
      ctx.strokeStyle = isDark ? '#94a3b8' : '#334155';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(gCx, gCy, gR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Tick marks (−  0  +)
      ctx.strokeStyle = isDark ? '#64748b' : '#94a3b8';
      ctx.lineWidth = 1.2;
      for (let i = -4; i <= 4; i++) {
        const ang = -Math.PI / 2 + (i / 4) * (Math.PI * 0.42);
        const r1 = gR * 0.68;
        const r2 = gR * 0.85;
        ctx.beginPath();
        ctx.moveTo(gCx + Math.cos(ang) * r1, gCy + Math.sin(ang) * r1);
        ctx.lineTo(gCx + Math.cos(ang) * r2, gCy + Math.sin(ang) * r2);
        ctx.stroke();
      }

      ctx.fillStyle = isDark ? '#94a3b8' : '#475569';
      ctx.font = '700 8.5px "IBM Plex Mono", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('G', gCx, gCy + gR * 0.56);
      ctx.fillText('0', gCx, gCy - gR * 0.44);
      ctx.fillStyle = '#0ea5e9';
      ctx.fillText('−', gCx - gR * 0.5, gCy + 2);
      ctx.fillStyle = '#f59e0b';
      ctx.fillText('+', gCx + gR * 0.5, gCy + 2);

      // Needle deflection (-1 to +1 mapped smoothly)
      const deflect = Math.max(-1, Math.min(1, s.smoothEmf / 10));
      const needleAng = -Math.PI / 2 + deflect * (Math.PI * 0.42);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(gCx, gCy);
      ctx.lineTo(gCx + Math.cos(needleAng) * gR * 0.72, gCy + Math.sin(needleAng) * gR * 0.72);
      ctx.stroke();
      ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
      ctx.beginPath();
      ctx.arc(gCx, gCy, 3, 0, Math.PI * 2);
      ctx.fill();

      // Bulb Glow
      if (brightness > 0.04) {
        const glow = ctx.createRadialGradient(bCx, bCy, 2, bCx, bCy, bR * (1.8 + brightness * 2.2));
        glow.addColorStop(0, `rgba(254, 240, 138, ${0.45 + brightness * 0.55})`);
        glow.addColorStop(0.45, `rgba(250, 204, 21, ${brightness * 0.5})`);
        glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(bCx, bCy, bR * (1.8 + brightness * 2.2), 0, Math.PI * 2);
        ctx.fill();
      }

      // Bulb glass
      ctx.fillStyle =
        brightness > 0.08
          ? `rgba(254, 249, 195, ${0.4 + brightness * 0.6})`
          : isDark
            ? 'rgba(51,65,85,0.45)'
            : 'rgba(226,232,240,0.65)';
      ctx.strokeStyle = isDark ? '#94a3b8' : '#64748b';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(bCx, bCy, bR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Bulb filament
      ctx.strokeStyle = brightness > 0.1 ? '#f59e0b' : isDark ? '#64748b' : '#94a3b8';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(bCx - 5, bCy + bR * 0.45);
      ctx.lineTo(bCx - 3, bCy - 4);
      ctx.lineTo(bCx, bCy + 1);
      ctx.lineTo(bCx + 3, bCy - 4);
      ctx.lineTo(bCx + 5, bCy + bR * 0.45);
      ctx.stroke();

      // Bulb base
      ctx.fillStyle = isDark ? '#475569' : '#64748b';
      ctx.beginPath();
      ctx.roundRect(bCx - 8, bCy + bR - 2, 16, 12, 3);
      ctx.fill();

      // Guide track for magnet
      ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.22)' : 'rgba(100,116,139,0.22)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(24, coilCy);
      ctx.lineTo(w - 24, coilCy);
      ctx.stroke();
      ctx.setLineDash([]);

      // Back windings of copper coil
      const windings = Math.max(5, Math.min(12, Math.round(N / 35)));
      const step = coilW / windings;
      const coilLeft = coilCx - coilW / 2;
      for (let i = 0; i < windings; i++) {
        const x = coilLeft + i * step + step * 0.5;
        ctx.strokeStyle = '#9a3412';
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x - step * 0.25, coilCy - coilH * 0.52);
        ctx.quadraticCurveTo(x, coilCy - coilH * 0.62, x + step * 0.25, coilCy + coilH * 0.52);
        ctx.stroke();
      }

      // Draw Bar Magnet (sliding across x = coilCx + s.pos * travel)
      const travel = Math.min(150, w * 0.34);
      const magW = Math.min(92, w * 0.21);
      const magH = Math.min(34, h * 0.14);
      const magX = coilCx + s.pos * travel;

      // Subtle magnetic field lines radiating from bar magnet
      ctx.save();
      ctx.strokeStyle = isDark ? 'rgba(56, 189, 248, 0.28)' : 'rgba(2, 132, 199, 0.26)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 4]);
      for (let j = 1; j <= 2; j++) {
        ctx.beginPath();
        ctx.ellipse(magX, coilCy, magW * 0.6 + j * 16, magH * 0.5 + j * 16, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // Bar magnet body (Left = S blue, Right = N red)
      const mLeft = magX - magW / 2;
      const mTop = coilCy - magH / 2;
      ctx.fillStyle = '#3b82f6';
      ctx.beginPath();
      ctx.roundRect(mLeft, mTop, magW / 2, magH, [6, 0, 0, 6]);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.roundRect(magX, mTop, magW / 2, magH, [0, 6, 6, 0]);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(mLeft, mTop, magW, magH, 6);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 13px "IBM Plex Mono", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('S', mLeft + magW * 0.25, coilCy + 0.5);
      ctx.fillText('N', magX + magW * 0.25, coilCy + 0.5);
      ctx.textBaseline = 'alphabetic';

      // Front windings of copper coil (so magnet passes INSIDE the coil!)
      for (let i = 0; i < windings; i++) {
        const x = coilLeft + i * step + step * 0.5;
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 4.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x - step * 0.25, coilCy + coilH * 0.52);
        ctx.quadraticCurveTo(x, coilCy + coilH * 0.62, x + step * 0.25, coilCy - coilH * 0.52);
        ctx.stroke();
      }

      // Lenz's law status caption below coil
      ctx.font = '700 10.5px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'center';
      if (Math.abs(s.smoothEmf) < 0.25) {
        ctx.fillStyle = isDark ? '#94a3b8' : '#64748b';
        ctx.fillText('চুম্বক স্থির — ফ্লাক্সের পরিবর্তন নেই, তাই আবিষ্ট প্রবাহ শূন্য', w * 0.5, h - 10);
      } else {
        const label =
          s.smoothEmf < 0
            ? 'লেঞ্জের নীতি: প্রবেশের বাধা দিচ্ছে (কাঁটা বামে −)'
            : 'লেঞ্জের নীতি: সরে যাওয়ার বাধা দিচ্ছে (কাঁটা ডানে +)';
        ctx.fillStyle = s.smoothEmf < 0 ? (isDark ? '#7dd3fc' : '#0369a1') : isDark ? '#fcd34d' : '#b45309';
        ctx.fillText(label, w * 0.5, h - 10);
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
    };
  }, [isDark]);

  return (
    <div
      ref={wrapperRef}
      className="relative h-[245px] w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-950 sm:h-[290px]"
    >
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="ফ্যারাডের তড়িৎচৌম্বক আবেশ ও লেঞ্জের নীতি সিমুলেশন" />
    </div>
  );
}

function TransformerCanvas({ vp, np, ns, isPlaying, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const phaseRef = useRef(0);
  const lastRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return undefined;

    let rafId = 0;

    const resize = () => {
      const rect = wrapper.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(280, Math.round(rect.width));
      const h = Math.max(230, Math.round(rect.height));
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

      const dt = lastRef.current ? Math.min(0.05, (now - lastRef.current) / 1000) : 0.016;
      lastRef.current = now;
      if (isPlaying) {
        phaseRef.current += dt * 3.1;
      }
      const sinWave = Math.sin(phaseRef.current);
      const vs = vp * (ns / np);
      const isStepUp = ns > np;
      const isStepDown = ns < np;

      ctx.save();
      ctx.scale(dpr, dpr);

      const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      if (isDark) {
        bgGrad.addColorStop(0, '#0f172a');
        bgGrad.addColorStop(1, '#020617');
      } else {
        bgGrad.addColorStop(0, '#f8fafc');
        bgGrad.addColorStop(1, '#f1f5f9');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.52;
      const coreW = Math.min(200, w * 0.48);
      const coreH = Math.min(138, h * 0.56);
      const thick = Math.max(20, Math.min(28, coreW * 0.14));

      // Laminated iron core frame
      const coreGrad = ctx.createLinearGradient(cx - coreW / 2, cy - coreH / 2, cx + coreW / 2, cy + coreH / 2);
      coreGrad.addColorStop(0, isDark ? '#475569' : '#94a3b8');
      coreGrad.addColorStop(0.5, isDark ? '#64748b' : '#cbd5e1');
      coreGrad.addColorStop(1, isDark ? '#334155' : '#64748b');

      ctx.fillStyle = coreGrad;
      ctx.strokeStyle = isDark ? '#94a3b8' : '#334155';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(cx - coreW / 2, cy - coreH / 2, coreW, coreH, 10);
      ctx.fill();
      ctx.stroke();

      // Inner window cutout
      ctx.fillStyle = isDark ? '#0b1220' : '#f1f5f9';
      ctx.beginPath();
      ctx.roundRect(
        cx - coreW / 2 + thick,
        cy - coreH / 2 + thick,
        coreW - thick * 2,
        coreH - thick * 2,
        4
      );
      ctx.fill();
      ctx.stroke();

      // Pulsing AC magnetic flux loop circulating inside iron core
      const fluxIntensity = Math.min(1, 0.25 + Math.abs(sinWave) * 0.75);
      ctx.save();
      ctx.strokeStyle =
        sinWave >= 0
          ? `rgba(14, 165, 233, ${fluxIntensity})`
          : `rgba(245, 158, 11, ${fluxIntensity})`;
      ctx.lineWidth = 2.6;
      ctx.setLineDash([8, 6]);
      ctx.lineDashOffset = -phaseRef.current * 24 * Math.sign(sinWave || 1);
      ctx.beginPath();
      ctx.roundRect(
        cx - coreW / 2 + thick * 0.5,
        cy - coreH / 2 + thick * 0.5,
        coreW - thick,
        coreH - thick,
        7
      );
      ctx.stroke();
      ctx.restore();

      // Draw coils on left (primary) and right (secondary) limbs
      const drawCoil = (limbX, turns, color) => {
        const count = Math.max(4, Math.min(14, Math.round(turns / 75)));
        const span = coreH - thick * 2.1;
        const startY = cy - span / 2;
        const step = count === 1 ? 0 : span / (count - 1);
        ctx.strokeStyle = color;
        ctx.lineWidth = 4.6;
        ctx.lineCap = 'round';
        for (let i = 0; i < count; i++) {
          const y = count === 1 ? cy : startY + i * step;
          ctx.beginPath();
          ctx.moveTo(limbX - thick * 0.72, y + 3);
          ctx.quadraticCurveTo(limbX, y - 5, limbX + thick * 0.72, y + 3);
          ctx.stroke();
        }
      };

      const leftLimbX = cx - coreW / 2 + thick * 0.5;
      const rightLimbX = cx + coreW / 2 - thick * 0.5;
      drawCoil(leftLimbX, np, '#f97316');
      drawCoil(rightLimbX, ns, '#0ea5e9');

      // Primary AC Source circle on left
      const acX = Math.max(30, cx - coreW / 2 - 42);
      ctx.strokeStyle = isDark ? '#94a3b8' : '#475569';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(leftLimbX - thick * 0.6, cy - 26);
      ctx.lineTo(acX, cy - 26);
      ctx.lineTo(acX, cy - 18);
      ctx.moveTo(leftLimbX - thick * 0.6, cy + 26);
      ctx.lineTo(acX, cy + 26);
      ctx.lineTo(acX, cy + 18);
      ctx.stroke();

      ctx.fillStyle = isDark ? '#1e293b' : '#ffffff';
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(acX, cy, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f97316';
      ctx.font = '700 18px "IBM Plex Mono", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('~', acX, cy + 1);
      ctx.textBaseline = 'alphabetic';

      // Secondary output indicator on right
      const outX = Math.min(w - 30, cx + coreW / 2 + 42);
      ctx.strokeStyle = isDark ? '#94a3b8' : '#475569';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(rightLimbX + thick * 0.6, cy - 26);
      ctx.lineTo(outX, cy - 26);
      ctx.lineTo(outX, cy - 18);
      ctx.moveTo(rightLimbX + thick * 0.6, cy + 26);
      ctx.lineTo(outX, cy + 26);
      ctx.lineTo(outX, cy + 18);
      ctx.stroke();

      // Secondary voltmeter circle with proportional glow
      const outGlow = Math.min(1, vs / 480);
      if (outGlow > 0.05) {
        const g = ctx.createRadialGradient(outX, cy, 2, outX, cy, 26 + outGlow * 14);
        g.addColorStop(0, `rgba(14, 165, 233, ${0.25 + outGlow * 0.4})`);
        g.addColorStop(1, 'rgba(14, 165, 233, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(outX, cy, 26 + outGlow * 14, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = isDark ? '#1e293b' : '#ffffff';
      ctx.strokeStyle = isStepUp ? '#10b981' : isStepDown ? '#f59e0b' : '#0ea5e9';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(outX, cy, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isStepUp ? '#10b981' : isStepDown ? '#f59e0b' : '#0ea5e9';
      ctx.font = '800 11px "IBM Plex Mono", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Vₛ', outX, cy + 0.5);
      ctx.textBaseline = 'alphabetic';

      // Coil labels
      ctx.font = '700 10.5px "IBM Plex Mono", sans-serif';
      ctx.fillStyle = isDark ? '#fdba74' : '#c2410c';
      ctx.fillText(`Nₚ=${np}`, leftLimbX, cy - coreH / 2 - 10);
      ctx.fillStyle = isDark ? '#7dd3fc' : '#0369a1';
      ctx.fillText(`Nₛ=${ns}`, rightLimbX, cy - coreH / 2 - 10);

      // Voltage tags
      ctx.font = '700 10px "IBM Plex Mono", sans-serif';
      ctx.fillStyle = isDark ? '#fed7aa' : '#9a3412';
      ctx.fillText(`${vp}V`, acX, cy + 32);
      ctx.fillStyle = isDark ? '#a7f3d0' : '#065f46';
      ctx.fillText(`${formatNum(vs, 0)}V`, outX, cy + 32);

      // Center core label
      ctx.fillStyle = isDark ? '#cbd5e1' : '#334155';
      ctx.font = '700 10px "Hind Siliguri", sans-serif';
      ctx.fillText('AC ফ্লাক্স Φ(t)', cx, cy + 3);

      // Badge inside canvas bottom
      const badgeText = isStepUp
        ? 'স্টেপ-আপ ট্রান্সফরমার (Vₛ > Vₚ)'
        : isStepDown
          ? 'স্টেপ-ডাউন ট্রান্সফরমার (Vₛ < Vₚ)'
          : 'আইসোলেশন ট্রান্সফরমার (Vₛ = Vₚ)';
      ctx.fillStyle = isStepUp
        ? isDark ? '#6ee7b7' : '#047857'
        : isStepDown
          ? isDark ? '#fcd34d' : '#b45309'
          : isDark ? '#7dd3fc' : '#0369a1';
      ctx.font = '700 11px "Hind Siliguri", sans-serif';
      ctx.fillText(badgeText, cx, h - 10);

      ctx.restore();
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
    };
  }, [vp, np, ns, isPlaying, isDark]);

  return (
    <div
      ref={wrapperRef}
      className="relative h-[245px] w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-950 sm:h-[290px]"
    >
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="স্টেপ-আপ ও স্টেপ-ডাউন ট্রান্সফরমার সিমুলেশন" />
    </div>
  );
}

function SimulationTab() {
  const isDark = useIsDarkMode();
  const [mode, setMode] = useState('faraday'); // 'faraday' | 'transformer'

  // Faraday controls
  const [magnetPos, setMagnetPos] = useState(-0.65);
  const [turnsN, setTurnsN] = useState(200);
  const [autoPlay, setAutoPlay] = useState(false);
  const [telemetry, setTelemetry] = useState({ emf: 0, current: 0, fluxMilli: 0, velocity: 0 });

  // Transformer controls
  const [vp, setVp] = useState(220);
  const [np, setNp] = useState(200);
  const [ns, setNs] = useState(400);
  const [txPlaying, setTxPlaying] = useState(true);

  const vs = useMemo(() => vp * (ns / np), [vp, np, ns]);
  const ratio = useMemo(() => ns / np, [ns, np]);
  const secondaryI = useMemo(() => NOMINAL_IP * (np / ns), [np, ns]);
  const txType = ns > np ? 'স্টেপ-আপ' : ns < np ? 'স্টেপ-ডাউন' : '১:১ সমান';

  const faradayReadouts = [
    {
      label: 'আবিষ্ট EMF (ε)',
      value: formatNum(telemetry.emf, 2),
      unit: 'V',
      toneClass:
        Math.abs(telemetry.emf) < 0.2
          ? 'text-slate-600 dark:text-slate-300'
          : telemetry.emf < 0
            ? 'text-sky-600 dark:text-sky-400'
            : 'text-amber-600 dark:text-amber-400',
    },
    {
      label: 'আবিষ্ট প্রবাহ (I)',
      value: formatNum(telemetry.current, 2),
      unit: 'A',
      toneClass: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      label: 'ফ্লাক্স (Φ)',
      value: formatNum(telemetry.fluxMilli, 2),
      unit: 'mWb',
      toneClass: 'text-indigo-600 dark:text-indigo-400',
    },
    {
      label: 'পাকসংখ্যা (N)',
      value: `${turnsN}`,
      unit: 'টি',
      toneClass: 'text-slate-900 dark:text-slate-100',
    },
  ];

  const txReadouts = [
    {
      label: 'আউটপুট ভোল্টেজ (Vₛ)',
      value: formatNum(vs, 1),
      unit: 'V',
      toneClass: ns > np ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400',
    },
    {
      label: 'পাক অনুপাত (Nₛ/Nₚ)',
      value: formatNum(ratio, 2),
      unit: 'গুণ',
      toneClass: 'text-sky-600 dark:text-sky-400',
    },
    {
      label: 'গৌণ প্রবাহ (Iₛ)',
      value: formatNum(secondaryI, 2),
      unit: 'A',
      toneClass: 'text-indigo-600 dark:text-indigo-400',
    },
    {
      label: 'ধরন',
      value: txType,
      toneClass:
        ns > np
          ? 'text-emerald-600 dark:text-emerald-400'
          : ns < np
            ? 'text-amber-600 dark:text-amber-400'
            : 'text-sky-600 dark:text-sky-400',
    },
  ];

  return (
    <div className="space-y-4">
      {/* Mode Toggle */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-slate-100/80 p-1.5 dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setMode('faraday')}
          className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors sm:text-sm ${
            mode === 'faraday'
              ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-800 dark:text-sky-300'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          <Magnet className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>ফ্যারাডে ও লেঞ্জ</span>
        </button>
        <button
          type="button"
          onClick={() => setMode('transformer')}
          className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors sm:text-sm ${
            mode === 'transformer'
              ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-800 dark:text-sky-300'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          <Zap className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>ট্রান্সফরমার ল্যাব</span>
        </button>
      </div>

      {/* Guided Banner */}
      <GuidedBanner
        text={
          mode === 'faraday'
            ? '"চুম্বক সরান" স্লাইডারটি দ্রুত ডানে-বামে টানুন অথবা "অটো দোলন" চালু করুন—চুম্বক নড়লেই বাল্ব জ্বলে ও গ্যালভানোমিটারের কাঁটা নড়ে, থামলে প্রবাহ শূন্য!'
            : 'মুখ্য পাকসংখ্যা (Nₚ), গৌণ পাকসংখ্যা (Nₛ) ও ইনপুট AC ভোল্টেজ (Vₚ) বদলে দেখুন কীভাবে স্টেপ-আপ ও স্টেপ-ডাউন ট্রান্সফরমার ভোল্টেজ রূপান্তর করে।'
        }
      />

      {/* Compact Canvas + Readout Pills */}
      <div className="space-y-3">
        {mode === 'faraday' ? (
          <>
            <FaradayInductionCanvas
              magnetPos={magnetPos}
              onAutoPosChange={setMagnetPos}
              turnsN={turnsN}
              autoPlay={autoPlay}
              isDark={isDark}
              onTelemetry={setTelemetry}
            />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {faradayReadouts.map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-center dark:border-slate-700 dark:bg-slate-800/80"
                >
                  <p className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {item.label}
                  </p>
                  <p className={`mt-0.5 font-mono text-sm font-bold tabular-nums sm:text-base ${item.toneClass}`}>
                    {item.value}
                    {item.unit ? (
                      <span className="ml-1 text-[11px] font-normal text-slate-500 dark:text-slate-400">
                        {item.unit}
                      </span>
                    ) : null}
                  </p>
                </div>
              ))}
            </div>
          </>
        ) : (
          <>
            <TransformerCanvas vp={vp} np={np} ns={ns} isPlaying={txPlaying} isDark={isDark} />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {txReadouts.map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-center dark:border-slate-700 dark:bg-slate-800/80"
                >
                  <p className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {item.label}
                  </p>
                  <p className={`mt-0.5 font-mono text-sm font-bold tabular-nums sm:text-base ${item.toneClass}`}>
                    {item.value}
                    {item.unit ? (
                      <span className="ml-1 text-[11px] font-normal text-slate-500 dark:text-slate-400">
                        {item.unit}
                      </span>
                    ) : null}
                  </p>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Controls immediately below Canvas */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        {mode === 'faraday' ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAutoPlay((p) => !p)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-700"
                >
                  {autoPlay ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  <span>{autoPlay ? 'অটো দোলন থামান' : 'অটো দোলন চালু'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAutoPlay(false);
                    setMagnetPos(-0.65);
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>রিসেট</span>
                </button>
              </div>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {autoPlay ? 'চুম্বক স্বয়ংক্রিয়ভাবে দুলছে' : 'স্লাইডার হাতে টেনে পরীক্ষা করুন'}
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>চুম্বক সরান (Position)</span>
                  <span className="font-mono tabular-nums text-sky-600 dark:text-sky-400">
                    {Math.round(magnetPos * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={-1}
                  max={1}
                  step={0.02}
                  value={magnetPos}
                  onChange={(e) => {
                    setAutoPlay(false);
                    setMagnetPos(parseFloat(e.target.value));
                  }}
                  className="h-2.5 w-full cursor-pointer accent-sky-600"
                />
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>বামে বাইরে</span>
                  <span>কয়েলের কেন্দ্রে</span>
                  <span>ডানে বাইরে</span>
                </div>
              </label>

              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>কুণ্ডলীর পাকসংখ্যা (N)</span>
                  <span className="font-mono tabular-nums text-indigo-600 dark:text-indigo-400">
                    {turnsN} টি
                  </span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={400}
                  step={25}
                  value={turnsN}
                  onChange={(e) => setTurnsN(parseInt(e.target.value, 10))}
                  className="h-2.5 w-full cursor-pointer accent-indigo-600"
                />
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>50</span>
                  <span>400 পাক</span>
                </div>
              </label>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-bold ${
                  ns > np
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700/60 dark:bg-emerald-500/15 dark:text-emerald-200'
                    : ns < np
                      ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700/60 dark:bg-amber-500/15 dark:text-amber-200'
                      : 'border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-700/60 dark:bg-sky-500/15 dark:text-sky-200'
                }`}
              >
                {ns > np
                  ? 'স্টেপ-আপ (ভোল্টেজ বৃদ্ধি)'
                  : ns < np
                    ? 'স্টেপ-ডাউন (ভোল্টেজ হ্রাস)'
                    : 'আইসোলেশন (১:১ অনুপাত)'}
              </span>

              <button
                type="button"
                onClick={() => setTxPlaying((p) => !p)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-sky-700"
              >
                {txPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{txPlaying ? 'থামান' : 'AC চালু করুন'}</span>
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>মুখ্য পাক (Nₚ)</span>
                  <span className="font-mono tabular-nums text-orange-600 dark:text-orange-400">{np}</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={500}
                  step={25}
                  value={np}
                  onChange={(e) => setNp(parseInt(e.target.value, 10))}
                  className="h-2.5 w-full cursor-pointer accent-orange-500"
                />
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>50</span>
                  <span>500</span>
                </div>
              </label>

              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>গৌণ পাক (Nₛ)</span>
                  <span className="font-mono tabular-nums text-sky-600 dark:text-sky-400">{ns}</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={1000}
                  step={25}
                  value={ns}
                  onChange={(e) => setNs(parseInt(e.target.value, 10))}
                  className="h-2.5 w-full cursor-pointer accent-sky-600"
                />
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>50</span>
                  <span>1000</span>
                </div>
              </label>

              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>ইনপুট AC (Vₚ)</span>
                  <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                    {vp} V
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={240}
                  step={10}
                  value={vp}
                  onChange={(e) => setVp(parseInt(e.target.value, 10))}
                  className="h-2.5 w-full cursor-pointer accent-emerald-600"
                />
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>10 V</span>
                  <span>240 V</span>
                </div>
              </label>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function DerivationTab() {
  const steps = [
    {
      num: '১',
      title: 'চৌম্বক ফ্লাক্সের সংজ্ঞা',
      desc: 'A ক্ষেত্রফলের একটি কুণ্ডলীর ভেতর দিয়ে লম্বভাবে অতিক্রান্ত মোট চৌম্বক বলরেখার সংখ্যাকে চৌম্বক ফ্লাক্স বলে।',
      latex: '\\Phi_B = \\vec{B}\\cdot\\vec{A} = BA\\cos\\theta',
    },
    {
      num: '২',
      title: 'ফ্যারাডের তড়িৎচৌম্বক আবেশ সূত্র',
      desc: 'কুণ্ডলীতে আবিষ্ট তড়িচ্চালক শক্তির (EMF) মান পাকসংখ্যা N এবং সময়ের সাথে ফ্লাক্স পরিবর্তনের হারের সমানুপাতিক।',
      latex: '\\varepsilon = -N\\frac{d\\Phi_B}{dt}',
    },
    {
      num: '৩',
      title: 'লেঞ্জের নীতি ও ঋণাত্মক চিহ্ন (−)',
      desc: 'ঋণাত্মক চিহ্ন বোঝায় যে আবিষ্ট প্রবাহ এমন দিক গ্রহণ করে যাতে তা নিজের সৃষ্টির কারণকেই (ফ্লাক্সের পরিবর্তন) বাধা দেয়—এটি শক্তির সংরক্ষণশীলতা নিশ্চিত করে।',
      latex: 'W_{\\text{mech}} = \\int F_{\\text{opp}}\\,dx = \\int \\varepsilon I\\,dt',
    },
    {
      num: '৪',
      title: 'ট্রান্সফরমারের ভোল্টেজ-পাক সমীকরণ',
      desc: 'একই কাঁচা লোহার কোরে মুখ্য (Nₚ) ও গৌণ (Nₛ) কুণ্ডলী জড়ানো থাকায় উভয়ে ফ্লাক্স পরিবর্তনের হার (dΦ/dt) অভিন্ন হয়। অনুপাত নিলে পাওয়া যায়:',
      latex: 'V_p = -N_p\\frac{d\\Phi}{dt} | V_s = -N_s\\frac{d\\Phi}{dt} \\implies \\frac{V_s}{V_p} = \\frac{N_s}{N_p}',
    },
    {
      num: '৫',
      title: 'আদর্শ ট্রান্সফরমারে ক্ষমতার সংরক্ষণ',
      desc: 'ক্ষয়মুক্ত আদর্শ ট্রান্সফরমারে ইনপুট ক্ষমতা ও আউটপুট ক্ষমতা সমান থাকে; তাই ভোল্টেজ বাড়লে প্রবাহ সমানুপাতে কমে।',
      latex: 'V_p I_p = V_s I_s \\implies \\frac{V_s}{V_p} = \\frac{N_s}{N_p} = \\frac{I_p}{I_s}',
    },
  ];

  return (
    <div className="space-y-3">
      <FormulaRenderer
        latex="\varepsilon = -N\frac{d\Phi_B}{dt} | \frac{V_s}{V_p} = \frac{N_s}{N_p} = \frac{I_p}{I_s}"
        label="মূল সূত্রসমূহ"
      />
      <div className="space-y-3">
        {steps.map((s) => (
          <div
            key={s.num}
            className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="mb-2 flex items-center gap-2">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-sky-100 text-xs font-bold text-sky-800 dark:bg-sky-500/20 dark:text-sky-200">
                {s.num}
              </span>
              <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 sm:text-sm">
                {s.title}
              </h4>
            </div>
            <p className="mb-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {s.desc}
            </p>
            <FormulaRenderer latex={s.latex} label="" className="py-2.5 sm:py-3" />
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
      q: 'চুম্বক স্থির থাকলে কয়েলে বিদ্যুৎ তৈরি হয় না কেন?',
      a: 'ফ্যারাডের সূত্রানুসারে আবিষ্ট তড়িচ্চালক শক্তি ε = −N(dΦ/dt) কেবল ফ্লাক্সের “পরিবর্তনের হার”-এর ওপর নির্ভর করে, ফ্লাক্সের মোট মানের ওপর নয়। চুম্বক ও কুণ্ডলীর মাঝে কোনো আপেক্ষিক গতি না থাকলে Φ ধ্রুবক থাকে, তাই dΦ/dt = 0 হয় এবং কোনো তড়িৎ প্রবাহ তৈরি হয় না।',
    },
    {
      q: 'লেঞ্জের নীতি শক্তির সংরক্ষণ সূত্র কীভাবে মেনে চলে?',
      a: 'চুম্বককে কয়েলের দিকে ঠেললে আবিষ্ট প্রবাহ বিপরীত মেরু তৈরি করে তাকে বিকর্ষণ করে; আবার টেনে বের করতে চাইলে বিপরীত মেরু তৈরি করে আকর্ষণ করে। এই বাধার বিরুদ্ধে আমাদের হাত দিয়ে যান্ত্রিক কাজ করতে হয়—সেই যান্ত্রিক শক্তিই তড়িৎ শক্তিতে রূপান্তরিত হয়। বাধা না থাকলে বিনাকাজে অসীম বিদ্যুৎ তৈরি হতো, যা অসম্ভব।',
    },
    {
      q: 'ট্রান্সফরমার DC ব্যাটারিতে কাজ করে না কেন?',
      a: 'DC বা সমপ্রবাহ ব্যাটারি মুখ্য কুণ্ডলীতে স্থির ও অপরিবর্তনশীল চৌম্বক ফ্লাক্স তৈরি করে। যেহেতু ফ্লাক্স সময়ের সাথে পরিবর্তিত হয় না (dΦ/dt = 0), তাই গৌণ কুণ্ডলীতে কোনো EMF আবিষ্ট হয় না। তাছাড়া আবিষ্ট ব্যাক-EMF না থাকায় মুখ্য কুণ্ডলীর কম রোধে অতিরিক্ত প্রবাহ চলে সেটি পুড়ে যেতে পারে।',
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
              aria-expanded={isOpen}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-xs font-bold text-slate-900 transition-colors hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-slate-800/70 sm:text-sm"
            >
              <span>{item.q}</span>
              {isOpen ? (
                <ChevronDown className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
              ) : (
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              )}
            </button>
            {isOpen && (
              <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-3 text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-300 sm:text-sm">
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
  const [vp, setVp] = useState(120);
  const [np, setNp] = useState(200);
  const [ns, setNs] = useState(300);
  const [rows, setRows] = useState(() => [
    { id: 1, np: 200, ns: 100, vp: 120, vs: 60 },
    { id: 2, np: 200, ns: 300, vp: 120, vs: 180 },
    { id: 3, np: 200, ns: 500, vp: 120, vs: 300 },
  ]);

  const addReading = () => {
    const vs = Number(((vp * ns) / np).toFixed(1));
    setRows((prev) =>
      [...prev.filter((r) => r.ns !== ns), { id: Date.now(), np, ns, vp, vs }].sort(
        (a, b) => a.ns - b.ns
      )
    );
  };

  const loadSample = () => {
    const list = [100, 200, 400, 600, 800, 1000];
    setRows(
      list.map((nVal, i) => ({
        id: i + 50,
        np,
        ns: nVal,
        vp,
        vs: Number(((vp * nVal) / np).toFixed(1)),
      }))
    );
  };

  // SVG chart bounds
  const svgW = 460;
  const svgH = 220;
  const padL = 50;
  const padR = 18;
  const padT = 18;
  const padB = 38;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const maxNs = 1000;
  const maxVs = Math.max(240, (vp * maxNs) / np);
  const mapX = (n) => padL + (n / maxNs) * plotW;
  const mapY = (v) => padT + plotH - Math.min(1, v / maxVs) * plotH;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <PracticalStepHeader
          step={1}
          title="গৌণ পাকসংখ্যা (Nₛ) পরিবর্তন করে রিডিং নিন"
          hint="Vₚ ও Nₚ স্থির রেখে Nₛ বদলান এবং আউটপুট ভোল্টেজ Vₛ রেকর্ড করুন।"
        />
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>ইনপুট Vₚ</span>
              <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">{vp} V</span>
            </div>
            <input
              type="range"
              min={20}
              max={240}
              step={20}
              value={vp}
              onChange={(e) => setVp(parseInt(e.target.value, 10))}
              className="h-2.5 w-full cursor-pointer accent-emerald-600"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>মুখ্য পাক Nₚ</span>
              <span className="font-mono tabular-nums text-orange-600 dark:text-orange-400">{np}</span>
            </div>
            <input
              type="range"
              min={100}
              max={500}
              step={50}
              value={np}
              onChange={(e) => setNp(parseInt(e.target.value, 10))}
              className="h-2.5 w-full cursor-pointer accent-orange-500"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>গৌণ পাক Nₛ</span>
              <span className="font-mono tabular-nums text-sky-600 dark:text-sky-400">{ns}</span>
            </div>
            <input
              type="range"
              min={50}
              max={1000}
              step={50}
              value={ns}
              onChange={(e) => setNs(parseInt(e.target.value, 10))}
              className="h-2.5 w-full cursor-pointer accent-sky-600"
            />
          </label>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={addReading}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-700"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>রিডিং নিন</span>
          </button>
          <button
            type="button"
            onClick={loadSample}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            নমুনা ৬টি রিডিং
          </button>
          <button
            type="button"
            onClick={() => setRows([])}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-500/10 dark:text-rose-300"
          >
            সব মুছুন
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <PracticalStepHeader
          step={2}
          title="পর্যবেক্ষণ ছক (Nₚ, Nₛ, Vₚ, Vₛ)"
          hint={`মোট ${toBengaliNumber(rows.length)}টি রিডিং সংরক্ষিত আছে।`}
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[400px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400">
                <th className="py-2 pr-2">#</th>
                <th className="py-2 pr-2">Nₚ</th>
                <th className="py-2 pr-2">Nₛ</th>
                <th className="py-2 pr-2">Vₚ (V)</th>
                <th className="py-2 pr-2">Vₛ (V)</th>
                <th className="py-2 pr-2">ধরন</th>
                <th className="py-2 text-right">মুছুন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums dark:divide-slate-800">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-4 text-center font-sans text-slate-400">
                    কোনো রিডিং নেই — উপরের &quot;রিডিং নিন&quot; বাটনে ক্লিক করুন।
                  </td>
                </tr>
              ) : (
                rows.map((r, idx) => (
                  <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                    <td className="py-2 pr-2">{idx + 1}</td>
                    <td className="py-2 pr-2">{r.np}</td>
                    <td className="py-2 pr-2 font-bold text-sky-600 dark:text-sky-400">{r.ns}</td>
                    <td className="py-2 pr-2">{r.vp}</td>
                    <td className="py-2 pr-2 font-bold text-emerald-600 dark:text-emerald-400">
                      {formatNum(r.vs, 1)}
                    </td>
                    <td className="py-2 pr-2 font-sans text-[11px]">
                      {r.ns > r.np ? 'স্টেপ-আপ' : r.ns < r.np ? 'স্টেপ-ডাউন' : '১:১'}
                    </td>
                    <td className="py-2 text-right">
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

      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <PracticalStepHeader
          step={3}
          title="Nₛ বনাম Vₛ সরলরেখা লেখচিত্র"
          hint="ড্যাশড রেখা তাত্ত্বিক Vₛ = (Vₚ/Nₚ)Nₛ সরলরেখা এবং নীল বিন্দুগুলো আপনার রিডিং।"
        />
        <div className="overflow-x-auto">
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="h-auto w-full min-w-[300px]">
            {[0, 0.25, 0.5, 0.75, 1].map((f) => {
              const y = padT + plotH - f * plotH;
              const val = Math.round(f * maxVs);
              return (
                <g key={f}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={svgW - padR}
                    y2={y}
                    stroke={isDark ? '#334155' : '#e2e8f0'}
                    strokeWidth="1"
                  />
                  <text
                    x={padL - 6}
                    y={y + 3}
                    textAnchor="end"
                    fontSize="9.5"
                    fill={isDark ? '#94a3b8' : '#64748b'}
                  >
                    {val}
                  </text>
                </g>
              );
            })}
            {[0, 200, 400, 600, 800, 1000].map((nv) => {
              const x = mapX(nv);
              return (
                <g key={nv}>
                  <line
                    x1={x}
                    y1={padT}
                    x2={x}
                    y2={padT + plotH}
                    stroke={isDark ? '#1e293b' : '#f1f5f9'}
                    strokeWidth="1"
                  />
                  <text
                    x={x}
                    y={padT + plotH + 14}
                    textAnchor="middle"
                    fontSize="9.5"
                    fill={isDark ? '#94a3b8' : '#64748b'}
                  >
                    {nv}
                  </text>
                </g>
              );
            })}
            <line
              x1={padL}
              y1={padT + plotH}
              x2={svgW - padR}
              y2={padT + plotH}
              stroke={isDark ? '#64748b' : '#475569'}
              strokeWidth="1.4"
            />
            <line
              x1={padL}
              y1={padT}
              x2={padL}
              y2={padT + plotH}
              stroke={isDark ? '#64748b' : '#475569'}
              strokeWidth="1.4"
            />
            <line
              x1={mapX(0)}
              y1={mapY(0)}
              x2={mapX(maxNs)}
              y2={mapY((vp * maxNs) / np)}
              stroke="#f59e0b"
              strokeWidth="2"
              strokeDasharray="5 4"
            />
            {rows.length >= 2 && (
              <polyline
                fill="none"
                stroke="#0284c7"
                strokeWidth="2"
                points={rows.map((r) => `${mapX(r.ns)},${mapY(r.vs)}`).join(' ')}
              />
            )}
            {rows.map((r) => (
              <circle
                key={r.id}
                cx={mapX(r.ns)}
                cy={mapY(r.vs)}
                r="4.5"
                fill="#0284c7"
                stroke={isDark ? '#0f172a' : '#fff'}
                strokeWidth="1.5"
              />
            ))}
            <text
              x={padL + plotW / 2}
              y={svgH - 6}
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="600"
              fill={isDark ? '#e2e8f0' : '#1e293b'}
            >
              গৌণ পাকসংখ্যা Nₛ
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
              আউটপুট Vₛ (V)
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
      icon: Zap,
      title: 'বৈদ্যুতিক সাবস্টেশন ও জাতীয় গ্রিড',
      tag: 'স্টেপ-আপ / স্টেপ-ডাউন',
      accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'বিদ্যুৎকেন্দ্র থেকে দীর্ঘ দূরত্বে বিদ্যুৎ পাঠাতে স্টেপ-আপ ট্রান্সফরমারে ভোল্টেজ লক্ষ ভোল্টে বাড়িয়ে প্রবাহ কমানো হয় (যাতে তাপীয় অপচয় I²R কমে)। পরে বাসাবাড়ির সাবস্টেশনে স্টেপ-ডাউন করে ২২০V করা হয়।',
    },
    {
      icon: Cpu,
      title: 'জেনারেটর ও ডায়নামো',
      tag: 'ফ্যারাডের আবেশ সূত্র',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'শক্তিশালী চুম্বক ক্ষেত্রের ভেতর কয়েল ঘোরালে ফ্লাক্স প্রতিনিয়ত পরিবর্তিত হয়। এই নীতির ওপর ভিত্তি করেই কাপ্তাই বা তাপবিদ্যুৎ কেন্দ্রের টারবাইন থেকে আমাদের প্রতিদিনের বিদ্যুৎ উৎপাদিত হয়।',
    },
    {
      icon: Flame,
      title: 'ইন্ডাকশন চুলা ও ওয়্যারলেস চার্জার',
      tag: 'পরিবর্তনশীল চৌম্বক ক্ষেত্র',
      accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      desc: 'ইন্ডাকশন চুলায় উচ্চ-কম্পাঙ্কের AC ফ্লাক্স সরাসরি লোহার হাঁড়িতে এডি কারেন্ট (আবিষ্ট প্রবাহ) তৈরি করে খাবার গরম করে, আর ওয়্যারলেস চার্জার তার ছাড়াই ফোনের কয়েলে শক্তি স্থানান্তর করে।',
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

export function FaradayTransformerLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
