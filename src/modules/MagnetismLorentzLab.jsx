import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Compass,
  Magnet,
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

const E_CHARGE = 1.60217663e-19; // C
const PROTON_MASS = 1.6726219e-27; // kg
const MU_0 = 4 * Math.PI * 1e-7; // T·m/A
const SOLENOID_LEN = 0.25; // m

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

function calcLorentzMetrics(vMps1e6, bTesla) {
  const v = vMps1e6 * 1e6; // m/s
  const forceN = E_CHARGE * v * bTesla;
  const forcePN = forceN * 1e12;
  const radiusM = (PROTON_MASS * v) / (E_CHARGE * bTesla);
  const radiusCm = radiusM * 100;
  const freqMHz = ((E_CHARGE * bTesla) / (2 * Math.PI * PROTON_MASS)) * 1e-6;
  return { forcePN, radiusCm, freqMHz };
}

function LorentzOrbitCanvas({ chargeSign, velocity, bField, isPlaying, resetKey, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const simRef = useRef({
    theta: 0,
    trail: [],
    lastTime: 0,
    entered: false,
    entryProgress: 0,
  });

  useEffect(() => {
    simRef.current = {
      theta: 0,
      trail: [],
      lastTime: 0,
      entered: false,
      entryProgress: 0,
    };
  }, [resetKey, chargeSign]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return undefined;

    let rafId = 0;

    const resize = () => {
      const rect = wrapper.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(280, Math.round(rect.width));
      const h = Math.max(220, Math.round(rect.height));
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

    const drawArrow = (ctx, x1, y1, x2, y2, color, width = 2) => {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      if (len < 3) return;
      const angle = Math.atan2(dy, dx);
      ctx.save();
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      const head = Math.min(9, Math.max(6, len * 0.3));
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - head * Math.cos(angle - Math.PI / 6), y2 - head * Math.sin(angle - Math.PI / 6));
      ctx.lineTo(x2 - head * Math.cos(angle + Math.PI / 6), y2 - head * Math.sin(angle + Math.PI / 6));
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const draw = (now) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;

      const state = simRef.current;
      const dtRaw = state.lastTime ? (now - state.lastTime) / 1000 : 0.016;
      const dt = Math.min(0.05, Math.max(0.001, dtRaw));
      state.lastTime = now;

      // Map real cyclotron radius (1..52 cm approx) cleanly onto canvas px
      const metrics = calcLorentzMetrics(velocity, bField);
      const maxVisualR = Math.min(w * 0.25, h * 0.36);
      const minVisualR = Math.max(22, maxVisualR * 0.28);
      const rawPx = 2.6 * (velocity / bField) * (maxVisualR / 18);
      const visualR = Math.max(minVisualR, Math.min(maxVisualR, rawPx));

      const fieldLeft = w * 0.22;
      const fieldTop = 18;
      const fieldRight = w - 16;
      const fieldBottom = h - 18;
      const fieldW = fieldRight - fieldLeft;
      const fieldH = fieldBottom - fieldTop;

      const entryX = fieldLeft + Math.min(46, fieldW * 0.14);
      const entryY = h * 0.5;
      // In uniform B into page (⊗): +q moving right (+x) has F = q(v × B) pointing UP (−y) -> CCW center is above.
      // -q curves DOWN (+y) -> CW center is below.
      const cx = entryX + Math.min(visualR * 0.9, fieldW * 0.35);
      const cy = entryY + (chargeSign > 0 ? -visualR : visualR);

      // Better alignment so particle smoothly enters horizontally from left and orbits tangent at (cx, entryY)
      const orbitCenterX = Math.max(fieldLeft + visualR + 12, Math.min(fieldRight - visualR - 14, w * 0.56));
      const orbitCenterY = chargeSign > 0
        ? Math.max(fieldTop + visualR + 10, entryY - visualR)
        : Math.min(fieldBottom - visualR - 10, entryY + visualR);

      const tangentY = chargeSign > 0 ? orbitCenterY + visualR : orbitCenterY - visualR;
      const angularSpeed = (1.1 + 1.1 * (velocity / 10) + 0.9 * (bField / 2)) * (chargeSign > 0 ? -1 : 1);

      if (isPlaying) {
        if (!state.entered) {
          state.entryProgress += dt * (1.2 + velocity * 0.14);
          if (state.entryProgress >= 1) {
            state.entered = true;
            state.entryProgress = 1;
            state.theta = chargeSign > 0 ? Math.PI / 2 : -Math.PI / 2;
            state.trail = [];
          }
        } else {
          state.theta += angularSpeed * dt;
        }
      }

      // Compute particle position & direction vectors
      let px = 0;
      let py = 0;
      let vxDir = 1;
      let vyDir = 0;
      let fxDir = 0;
      let fyDir = chargeSign > 0 ? -1 : 1;

      if (!state.entered) {
        const startX = 24;
        px = startX + (orbitCenterX - startX) * state.entryProgress;
        py = tangentY;
      } else {
        px = orbitCenterX + visualR * Math.cos(state.theta);
        py = orbitCenterY + visualR * Math.sin(state.theta);
        // Tangent vector along motion
        vxDir = -Math.sin(state.theta) * (chargeSign > 0 ? -1 : 1);
        vyDir = Math.cos(state.theta) * (chargeSign > 0 ? -1 : 1);
        // Inward centripetal force vector
        fxDir = -Math.cos(state.theta);
        fyDir = -Math.sin(state.theta);
      }

      if (isPlaying && state.entered) {
        state.trail.push({ x: px, y: py });
        if (state.trail.length > 90) state.trail.shift();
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

      // Magnetic field region box
      ctx.fillStyle = isDark ? 'rgba(14, 165, 233, 0.08)' : 'rgba(14, 165, 233, 0.07)';
      ctx.strokeStyle = isDark ? 'rgba(56, 189, 248, 0.45)' : 'rgba(2, 132, 199, 0.4)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(fieldLeft, fieldTop, fieldW, fieldH, 12);
      ctx.fill();
      ctx.stroke();

      // ⊗ symbols grid scaled visually with B strength
      const spacing = bField > 1.4 ? 30 : bField > 0.8 ? 38 : 48;
      const alpha = Math.min(0.65, 0.22 + bField * 0.22);
      ctx.strokeStyle = isDark ? `rgba(56, 189, 248, ${alpha})` : `rgba(2, 132, 199, ${alpha})`;
      ctx.lineWidth = 1.2;
      for (let gx = fieldLeft + 20; gx < fieldRight - 14; gx += spacing) {
        for (let gy = fieldTop + 20; gy < fieldBottom - 14; gy += spacing) {
          ctx.beginPath();
          ctx.arc(gx, gy, 5.5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(gx - 3.2, gy - 3.2);
          ctx.lineTo(gx + 3.2, gy + 3.2);
          ctx.moveTo(gx + 3.2, gy - 3.2);
          ctx.lineTo(gx - 3.2, gy + 3.2);
          ctx.stroke();
        }
      }

      // Field label
      ctx.fillStyle = isDark ? '#7dd3fc' : '#0369a1';
      ctx.font = '700 11px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`চৌম্বক ক্ষেত্র B = ${formatNum(bField, 1)} T (⊗ ভেতরের দিকে)`, fieldRight - 10, fieldTop + 16);

      // Emitter nozzle on left
      ctx.fillStyle = isDark ? '#334155' : '#475569';
      ctx.beginPath();
      ctx.roundRect(6, tangentY - 12, 22, 24, 5);
      ctx.fill();
      ctx.fillStyle = chargeSign > 0 ? '#f43f5e' : '#0ea5e9';
      ctx.beginPath();
      ctx.roundRect(26, tangentY - 7, 8, 14, 2);
      ctx.fill();

      // Entry dashed path
      ctx.save();
      ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.35)' : 'rgba(100,116,139,0.4)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(34, tangentY);
      ctx.lineTo(orbitCenterX, tangentY);
      ctx.stroke();
      ctx.restore();

      // Orbit guide circle
      ctx.save();
      ctx.strokeStyle =
        chargeSign > 0
          ? isDark
            ? 'rgba(251, 113, 133, 0.35)'
            : 'rgba(225, 29, 72, 0.28)'
          : isDark
            ? 'rgba(56, 189, 248, 0.35)'
            : 'rgba(2, 132, 199, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(orbitCenterX, orbitCenterY, visualR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Center dot & radius label
      ctx.fillStyle = isDark ? '#e2e8f0' : '#334155';
      ctx.beginPath();
      ctx.arc(orbitCenterX, orbitCenterY, 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.strokeStyle = isDark ? 'rgba(226,232,240,0.45)' : 'rgba(51,65,85,0.4)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(orbitCenterX, orbitCenterY);
      ctx.lineTo(orbitCenterX + visualR * 0.707, orbitCenterY + visualR * 0.707 * (chargeSign > 0 ? -1 : 1));
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
      ctx.font = '700 10.5px "IBM Plex Mono", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(
        `r = ${formatNum(metrics.radiusCm, 1)} cm`,
        orbitCenterX + visualR * 0.38,
        orbitCenterY + (chargeSign > 0 ? -visualR * 0.38 - 4 : visualR * 0.38 + 10)
      );

      // Glowing orbit trail
      if (state.trail.length > 1) {
        const trailColor = chargeSign > 0 ? '244, 63, 94' : '14, 165, 233';
        for (let i = 1; i < state.trail.length; i++) {
          const a = i / state.trail.length;
          ctx.strokeStyle = `rgba(${trailColor}, ${a * 0.85})`;
          ctx.lineWidth = 1.5 + a * 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(state.trail[i - 1].x, state.trail[i - 1].y);
          ctx.lineTo(state.trail[i].x, state.trail[i].y);
          ctx.stroke();
        }
      }

      // Draw velocity vector (green) and Lorentz Force vector (amber)
      const vLen = 28 + velocity * 1.4;
      drawArrow(ctx, px, py, px + vxDir * vLen, py + vyDir * vLen, '#10b981', 2.4);
      ctx.fillStyle = isDark ? '#6ee7b7' : '#047857';
      ctx.font = '700 11px "IBM Plex Mono", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('v', px + vxDir * (vLen + 9), py + vyDir * (vLen + 9) + 3);

      if (state.entered || px > fieldLeft) {
        const fLen = Math.min(visualR * 0.72, 22 + bField * 14);
        drawArrow(ctx, px, py, px + fxDir * fLen, py + fyDir * fLen, '#f59e0b', 2.4);
        ctx.fillStyle = isDark ? '#fcd34d' : '#b45309';
        ctx.fillText('F', px + fxDir * (fLen + 10), py + fyDir * (fLen + 10) + 3);
      }

      // Glowing charged particle
      const pColor = chargeSign > 0 ? '#f43f5e' : '#0ea5e9';
      const glow = ctx.createRadialGradient(px, py, 2, px, py, 16);
      glow.addColorStop(0, pColor);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(px, py, 16, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = pColor;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 12px "IBM Plex Mono", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(chargeSign > 0 ? '+' : '−', px, py + 0.5);

      // Legend bottom left
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
      ctx.font = '600 10px "Hind Siliguri", sans-serif';
      ctx.fillStyle = isDark ? '#cbd5e1' : '#334155';
      ctx.fillText(
        chargeSign > 0 ? 'দিক: ঘড়ির কাঁটার বিপরীতে (+q)' : 'দিক: ঘড়ির কাঁটার দিকে (−q)',
        14,
        h - 8
      );

      ctx.restore();
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
    };
  }, [chargeSign, velocity, bField, isPlaying, isDark, resetKey]);

  return (
    <div
      ref={wrapperRef}
      className="relative h-[240px] w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-950 sm:h-[290px]"
    >
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="লরেঞ্জ বল ও বৃত্তাকার কক্ষপথ সিমুলেশন" />
    </div>
  );
}

function SolenoidCanvas({ currentI, turnsN, ironCore, isPlaying, isDark }) {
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
      const h = Math.max(220, Math.round(rect.height));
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

    const drawChevron = (ctx, x, y, angle, size, color) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-size, -size * 0.7);
      ctx.lineTo(0, 0);
      ctx.lineTo(-size, size * 0.7);
      ctx.stroke();
      ctx.restore();
    };

    const draw = (now) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;

      const dt = lastRef.current ? Math.min(0.05, (now - lastRef.current) / 1000) : 0.016;
      lastRef.current = now;
      if (isPlaying && Math.abs(currentI) > 0.05) {
        phaseRef.current += dt * (0.4 + Math.abs(currentI) * 0.12) * Math.sign(currentI);
      }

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
      const cy = h * 0.5;
      const solW = Math.min(260, w * 0.54);
      const solH = Math.min(82, h * 0.34);
      const leftX = cx - solW / 2;
      const rightX = cx + solW / 2;

      const absI = Math.abs(currentI);
      const dir = currentI >= 0 ? 1 : -1;
      const strength = Math.min(1, (absI / 10) * (turnsN / 1200) * (ironCore ? 1.45 : 0.9));

      // Draw outer magnetic field loops if current != 0
      if (absI > 0.1) {
        const loopCount = ironCore ? 4 : 3;
        const fieldColor = isDark
          ? `rgba(56, 189, 248, ${Math.min(0.9, 0.25 + strength * 0.65)})`
          : `rgba(2, 132, 199, ${Math.min(0.9, 0.25 + strength * 0.65)})`;

        for (let i = 1; i <= loopCount; i++) {
          const rx = solW * 0.52 + i * (w * 0.065);
          const ry = solH * 0.5 + i * (h * 0.095);
          ctx.save();
          ctx.strokeStyle = fieldColor;
          ctx.lineWidth = 1.4 + (ironCore ? 0.5 : 0);
          ctx.setLineDash([7, 5]);
          ctx.lineDashOffset = -phaseRef.current * 28 * (dir > 0 ? 1 : -1);
          ctx.beginPath();
          ctx.ellipse(cx, cy, Math.min(rx, w * 0.48), Math.min(ry, h * 0.46), 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          // Field direction arrow on top and bottom outer arc
          const topY = cy - Math.min(ry, h * 0.46);
          const botY = cy + Math.min(ry, h * 0.46);
          // Inside goes left->right when dir > 0 (N on right), so outside goes right->left
          drawChevron(ctx, cx, topY, dir > 0 ? Math.PI : 0, 5.5, fieldColor);
          drawChevron(ctx, cx, botY, dir > 0 ? Math.PI : 0, 5.5, fieldColor);
        }
      }

      // Draw back windings of copper coil
      const coilsToDraw = Math.max(5, Math.min(18, Math.round(turnsN / 110)));
      const step = solW / coilsToDraw;
      for (let i = 0; i < coilsToDraw; i++) {
        const x = leftX + i * step + step * 0.5;
        ctx.strokeStyle = isDark ? '#9a3412' : '#c2410c';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x - step * 0.28, cy - solH * 0.52);
        ctx.quadraticCurveTo(x, cy - solH * 0.62, x + step * 0.28, cy + solH * 0.52);
        ctx.stroke();
      }

      // Soft iron core inside solenoid
      if (ironCore) {
        const coreGrad = ctx.createLinearGradient(0, cy - solH * 0.34, 0, cy + solH * 0.34);
        coreGrad.addColorStop(0, '#94a3b8');
        coreGrad.addColorStop(0.4, '#e2e8f0');
        coreGrad.addColorStop(1, '#475569');
        ctx.fillStyle = coreGrad;
        ctx.strokeStyle = isDark ? '#64748b' : '#334155';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(leftX - 18, cy - solH * 0.34, solW + 36, solH * 0.68, 6);
        ctx.fill();
        ctx.stroke();
      } else {
        // Translucent bobbin tube
        ctx.fillStyle = isDark ? 'rgba(51, 65, 85, 0.35)' : 'rgba(203, 213, 225, 0.45)';
        ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.4)' : 'rgba(100,116,139,0.4)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(leftX - 8, cy - solH * 0.34, solW + 16, solH * 0.68, 5);
        ctx.fill();
        ctx.stroke();
      }

      // Straight uniform inner field lines inside the core
      if (absI > 0.1) {
        const innerCount = ironCore ? 5 : 3;
        const innerColor = isDark ? '#7dd3fc' : '#0369a1';
        for (let i = 0; i < innerCount; i++) {
          const frac = innerCount === 1 ? 0 : i / (innerCount - 1) - 0.5;
          const ly = cy + frac * (solH * 0.5);
          ctx.strokeStyle = innerColor;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(leftX - 24, ly);
          ctx.lineTo(rightX + 24, ly);
          ctx.stroke();
          drawChevron(ctx, cx, ly, dir > 0 ? 0 : Math.PI, 5, innerColor);
        }
      }

      // Front windings of copper coil with current direction markers
      for (let i = 0; i < coilsToDraw; i++) {
        const x = leftX + i * step + step * 0.5;
        const copperGrad = ctx.createLinearGradient(x - 4, cy - solH * 0.5, x + 4, cy + solH * 0.5);
        copperGrad.addColorStop(0, '#fb923c');
        copperGrad.addColorStop(0.5, '#ea580c');
        copperGrad.addColorStop(1, '#c2410c');
        ctx.strokeStyle = copperGrad;
        ctx.lineWidth = 5.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x - step * 0.28, cy + solH * 0.52);
        ctx.quadraticCurveTo(x, cy + solH * 0.6, x + step * 0.28, cy - solH * 0.52);
        ctx.stroke();

        // Moving golden current arrows on select windings
        if (absI > 0.1 && i % 3 === 1) {
          const t = ((phaseRef.current * 0.6) % 1 + 1) % 1;
          const py = dir > 0 ? cy - solH * 0.3 + t * solH * 0.6 : cy + solH * 0.3 - t * solH * 0.6;
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(x, py, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Connection leads at bottom
      ctx.strokeStyle = '#ea580c';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(leftX + 4, cy + solH * 0.52);
      ctx.lineTo(leftX + 4, h - 22);
      ctx.lineTo(leftX - 24, h - 22);
      ctx.moveTo(rightX - 4, cy + solH * 0.52);
      ctx.lineTo(rightX - 4, h - 22);
      ctx.lineTo(rightX + 24, h - 22);
      ctx.stroke();

      ctx.fillStyle = isDark ? '#fde68a' : '#92400e';
      ctx.font = '700 11px "IBM Plex Mono", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        absI < 0.05 ? 'I = 0 A (কোনো প্রবাহ নেই)' : `I = ${currentI > 0 ? '+' : ''}${formatNum(currentI, 1)} A`,
        cx,
        h - 10
      );

      // N / S Pole badges flanking solenoid
      if (absI > 0.1) {
        const leftPole = dir > 0 ? 'S' : 'N';
        const rightPole = dir > 0 ? 'N' : 'S';
        const drawPole = (px, label) => {
          const isNorth = label === 'N';
          ctx.fillStyle = isNorth ? '#ef4444' : '#3b82f6';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(px - 17, cy - 17, 34, 34, 8);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.font = '800 16px "IBM Plex Mono", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, px, cy + 1);
          ctx.textBaseline = 'alphabetic';
        };
        drawPole(Math.max(26, leftX - 42), leftPole);
        drawPole(Math.min(w - 26, rightX + 42), rightPole);
      }

      if (ironCore) {
        ctx.fillStyle = isDark ? '#cbd5e1' : '#334155';
        ctx.font = '700 10.5px "Hind Siliguri", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('কাঁচা লোহার কোর সংযুক্ত (চৌম্বক ক্ষেত্র বিবর্ধিত)', cx, 18);
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
    };
  }, [currentI, turnsN, ironCore, isPlaying, isDark]);

  return (
    <div
      ref={wrapperRef}
      className="relative h-[240px] w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-950 sm:h-[290px]"
    >
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="সলিনয়েড ও তড়িৎচুম্বক সিমুলেশন" />
    </div>
  );
}

function SimulationTab() {
  const isDark = useIsDarkMode();
  const [mode, setMode] = useState('lorentz'); // 'lorentz' | 'solenoid'
  const [chargeSign, setChargeSign] = useState(1); // +1 or -1
  const [velocity, setVelocity] = useState(5.0); // ×10^6 m/s
  const [bField, setBField] = useState(0.8); // T
  const [isPlaying, setIsPlaying] = useState(true);
  const [resetKey, setResetKey] = useState(0);

  // Solenoid controls
  const [currentI, setCurrentI] = useState(5.0); // -10 to +10 A
  const [turnsN, setTurnsN] = useState(1000);
  const [ironCore, setIronCore] = useState(true);

  const lorentz = useMemo(() => calcLorentzMetrics(velocity, bField), [velocity, bField]);

  const nPerMeter = turnsN / SOLENOID_LEN;
  const airBMt = MU_0 * nPerMeter * Math.abs(currentI) * 1000;
  // Soft iron significantly amplifies flux density (illustrative effective μr ~ 200 shown clearly as boosted)
  const displayBMt = ironCore ? airBMt * 200 : airBMt;

  const lorentzReadouts = [
    {
      label: 'লরেঞ্জ বল (F)',
      value: formatNum(lorentz.forcePN, 2),
      unit: 'pN',
      toneClass: 'text-amber-600 dark:text-amber-400',
    },
    {
      label: 'ব্যাসার্ধ (r)',
      value: formatNum(lorentz.radiusCm, 2),
      unit: 'cm',
      toneClass: 'text-sky-600 dark:text-sky-400',
    },
    {
      label: 'ঘূর্ণন দিক',
      value: chargeSign > 0 ? 'বিপরীত (+q)' : 'অনুকূলে (−q)',
      toneClass: chargeSign > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-cyan-600 dark:text-cyan-400',
    },
    {
      label: 'কম্পাঙ্ক (f)',
      value: formatNum(lorentz.freqMHz, 1),
      unit: 'MHz',
      toneClass: 'text-emerald-600 dark:text-emerald-400',
    },
  ];

  const solenoidReadouts = [
    {
      label: ironCore ? 'চৌম্বক ক্ষেত্র (কোরসহ)' : 'চৌম্বক ক্ষেত্র (বায়ু)',
      value: displayBMt >= 1000 ? formatNum(displayBMt / 1000, 2) : formatNum(displayBMt, 2),
      unit: displayBMt >= 1000 ? 'T' : 'mT',
      toneClass: 'text-sky-600 dark:text-sky-400',
    },
    {
      label: 'পাক ঘনত্ব (n)',
      value: `${Math.round(nPerMeter)}`,
      unit: 'm⁻¹',
      toneClass: 'text-indigo-600 dark:text-indigo-400',
    },
    {
      label: 'ডান প্রান্তের মেরু',
      value: Math.abs(currentI) < 0.05 ? 'নিরপেক্ষ' : currentI > 0 ? 'উত্তর (N)' : 'দক্ষিণ (S)',
      toneClass:
        Math.abs(currentI) < 0.05
          ? 'text-slate-500 dark:text-slate-400'
          : currentI > 0
            ? 'text-rose-600 dark:text-rose-400'
            : 'text-blue-600 dark:text-blue-400',
    },
    {
      label: 'তড়িৎ প্রবাহ (I)',
      value: `${currentI > 0 ? '+' : ''}${formatNum(currentI, 1)}`,
      unit: 'A',
      toneClass: 'text-amber-600 dark:text-amber-400',
    },
  ];

  return (
    <div className="space-y-4">
      {/* Mode Toggle */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-slate-100/80 p-1.5 dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setMode('lorentz')}
          className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors sm:text-sm ${
            mode === 'lorentz'
              ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-800 dark:text-sky-300'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>লরেঞ্জ বল ও কক্ষপথ</span>
        </button>
        <button
          type="button"
          onClick={() => setMode('solenoid')}
          className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors sm:text-sm ${
            mode === 'solenoid'
              ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-800 dark:text-sky-300'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          <Magnet className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>সলিনয়েড ও তড়িৎচুম্বক</span>
        </button>
      </div>

      {/* Guided Banner */}
      <GuidedBanner
        text={
          mode === 'lorentz'
            ? 'চার্জের চিহ্ন (+q বা −q) বদলান এবং বেগ (v) ও চৌম্বক ক্ষেত্র (B) স্লাইডার ঘুরিয়ে দেখুন কণাটির বৃত্তাকার কক্ষপথের ব্যাসার্ধ ও দিক কীভাবে পাল্টায়।'
            : 'তড়িৎ প্রবাহ I ঋণাত্মক থেকে ধনাত্মকে ঘুরিয়ে দেখুন সলিনয়েডের N ও S মেরু কীভাবে তাৎক্ষণিক উল্টে যায় এবং কাঁচা লোহার কোর দিলে বলরেখা কত বাড়ে।'
        }
      />

      {/* Compact Canvas + Readout Pills immediately below */}
      <div className="space-y-3">
        {mode === 'lorentz' ? (
          <>
            <LorentzOrbitCanvas
              chargeSign={chargeSign}
              velocity={velocity}
              bField={bField}
              isPlaying={isPlaying}
              resetKey={resetKey}
              isDark={isDark}
            />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {lorentzReadouts.map((item) => (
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
            <SolenoidCanvas
              currentI={currentI}
              turnsN={turnsN}
              ironCore={ironCore}
              isPlaying={isPlaying}
              isDark={isDark}
            />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {solenoidReadouts.map((item) => (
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

      {/* Interactive Controls immediately below Canvas */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        {mode === 'lorentz' ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setChargeSign(1)}
                  className={`min-h-[40px] rounded-xl border px-3.5 py-1.5 text-xs font-bold transition-colors ${
                    chargeSign > 0
                      ? 'border-rose-500 bg-rose-50 text-rose-700 dark:border-rose-500/80 dark:bg-rose-500/20 dark:text-rose-200'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  ধনাত্মক (+q)
                </button>
                <button
                  type="button"
                  onClick={() => setChargeSign(-1)}
                  className={`min-h-[40px] rounded-xl border px-3.5 py-1.5 text-xs font-bold transition-colors ${
                    chargeSign < 0
                      ? 'border-sky-500 bg-sky-50 text-sky-700 dark:border-sky-500/80 dark:bg-sky-500/20 dark:text-sky-200'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  ঋণাত্মক (−q)
                </button>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-sky-700"
                >
                  {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  <span>{isPlaying ? 'থামান' : 'চালু করুন'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setResetKey((k) => k + 1);
                    setIsPlaying(true);
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>রিসেট</span>
                </button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>কণার বেগ (v)</span>
                  <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                    {formatNum(velocity, 1)} × 10⁶ m/s
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={10}
                  step={0.5}
                  value={velocity}
                  onChange={(e) => setVelocity(parseFloat(e.target.value))}
                  className="h-2.5 w-full cursor-pointer accent-emerald-600"
                />
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>1×10⁶</span>
                  <span>10×10⁶ m/s</span>
                </div>
              </label>

              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>চৌম্বক ক্ষেত্র (B)</span>
                  <span className="font-mono tabular-nums text-sky-600 dark:text-sky-400">
                    {formatNum(bField, 1)} T
                  </span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={2.0}
                  step={0.1}
                  value={bField}
                  onChange={(e) => setBField(parseFloat(e.target.value))}
                  className="h-2.5 w-full cursor-pointer accent-sky-600"
                />
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>0.2 T</span>
                  <span>2.0 T</span>
                </div>
              </label>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setIronCore((v) => !v)}
                className={`min-h-[40px] rounded-xl border px-3.5 py-1.5 text-xs font-bold transition-colors ${
                  ironCore
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-500/80 dark:bg-indigo-500/20 dark:text-indigo-200'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {ironCore ? '✓ কাঁচা লোহার কোর চালু' : '+ কাঁচা লোহার কোর যুক্ত করুন'}
              </button>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setCurrentI((i) => -i)}
                  className="min-h-[40px] rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100 dark:border-amber-700/70 dark:bg-amber-500/15 dark:text-amber-200"
                >
                  প্রবাহ উল্টান (I → −I)
                </button>
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-sky-700"
                >
                  {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  <span>{isPlaying ? 'থামান' : 'চালু করুন'}</span>
                </button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>তড়িৎ প্রবাহ (I)</span>
                  <span className="font-mono tabular-nums text-amber-600 dark:text-amber-400">
                    {currentI > 0 ? '+' : ''}
                    {formatNum(currentI, 1)} A
                  </span>
                </div>
                <input
                  type="range"
                  min={-10}
                  max={10}
                  step={0.5}
                  value={currentI}
                  onChange={(e) => setCurrentI(parseFloat(e.target.value))}
                  className="h-2.5 w-full cursor-pointer accent-amber-500"
                />
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>−10 A (বিপরীত)</span>
                  <span>0 A</span>
                  <span>+10 A</span>
                </div>
              </label>

              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>মোট পাকসংখ্যা (N)</span>
                  <span className="font-mono tabular-nums text-indigo-600 dark:text-indigo-400">
                    {turnsN} টি (L = 0.25 m)
                  </span>
                </div>
                <input
                  type="range"
                  min={200}
                  max={2000}
                  step={100}
                  value={turnsN}
                  onChange={(e) => setTurnsN(parseInt(e.target.value, 10))}
                  className="h-2.5 w-full cursor-pointer accent-indigo-600"
                />
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>200</span>
                  <span>2000 পাক</span>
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
      title: 'লরেঞ্জ চৌম্বক বলের ভেক্টর রূপ',
      desc: 'সুষম চৌম্বক ক্ষেত্র B-তে v বেগে গতিশীল q চার্জের ওপর ক্রিয়াশীল বল বেগ ও ক্ষেত্রের ক্রস গুণফলের সমান—এটি সর্বদা বেগের ওপর লম্ব থাকে।',
      latex: '\\vec{F} = q(\\vec{v} \\times \\vec{B}) \\implies F = qvB\\sin\\theta',
    },
    {
      num: '২',
      title: 'সর্বোচ্চ বল ও কেন্দ্রমুখী ত্বরণ (θ = 90°)',
      desc: 'কণাটি চৌম্বক ক্ষেত্রের সাথে লম্বভাবে প্রবেশ করলে sin 90° = 1 হয়। তখন চৌম্বক বলই বৃত্তাকার পথে ঘোরার প্রয়োজনীয় কেন্দ্রমুখী বল জোগায়।',
      latex: 'F_{\\text{max}} = qvB = \\frac{mv^2}{r}',
    },
    {
      num: '৩',
      title: 'সাইক্লোট্রন কক্ষপথের ব্যাসার্ধ (r)',
      desc: 'উভয় পক্ষ থেকে একটি v কেটে দিয়ে r আলাদা করলে দেখা যায়—ব্যাসার্ধ বেগের সমানুপাতিক ও চৌম্বক ক্ষেত্রের ব্যস্তানুপাতিক।',
      latex: 'r = \\frac{mv}{qB}',
    },
    {
      num: '৪',
      title: 'সাইক্লোট্রন পর্যায়কাল ও কম্পাঙ্ক',
      desc: 'বৃত্তাকার পরিধি 2πr অতিক্রম করতে প্রয়োজনীয় সময় বেগ v-এর ওপর নির্ভর করে না; ফলে সব বেগেই ঘূর্ণন কম্পাঙ্ক ধ্রুব থাকে।',
      latex: 'T = \\frac{2\\pi r}{v} = \\frac{2\\pi m}{qB} | f = \\frac{qB}{2\\pi m}',
    },
    {
      num: '৫',
      title: 'অ্যাম্পিয়ারের সূত্র ও সলিনয়েডের চৌম্বক ক্ষেত্র',
      desc: 'L দৈর্ঘ্য ও N পাকের সলিনয়েডের ভেতরে প্রতি একক দৈর্ঘ্যে পাকসংখ্যা n = N/L হলে অ্যাম্পিয়ারের বদ্ধ পথের সূত্র থেকে সুষম ক্ষেত্র পাওয়া যায়।',
      latex: '\\oint \\vec{B}\\cdot d\\vec{l} = \\mu_0 N I \\implies B = \\mu_0 n I = \\mu_0 \\frac{N}{L} I',
    },
  ];

  return (
    <div className="space-y-3">
      <FormulaRenderer
        latex="F = qvB\sin\theta | r = \frac{mv}{qB} | B = \mu_0 n I"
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
      q: 'চৌম্বক বল চার্জিত কণার দ্রুতি না বদলে কেবল দিক পরিবর্তন করে কেন?',
      a: 'লরেঞ্জ চৌম্বক বল F = q(v × B) সর্বদা কণার তাৎক্ষণিক বেগ v-এর ওপর লম্ব (θ = 90°)। ফলে বল দ্বারা কৃতকাজ W = F · ds = F ds cos 90° = 0। কাজ না হওয়ায় কণার গতিশক্তি (½mv²) ও দ্রুতি অপরিবর্তিত থাকে; এই বল কেবল কণাটির গতির দিক বাঁকিয়ে বৃত্তাকার কক্ষপথ তৈরি করে।',
    },
    {
      q: 'সলিনয়েডের ভেতরে কাঁচা লোহা দিলে চুম্বকত্ব বহুগুণ বাড়ে কেন?',
      a: 'কাঁচা লোহা একটি ফেরোচৌম্বক পদার্থ যার অভ্যন্তরে অসংখ্য ক্ষুদ্র ডোমেইন থাকে। সলিনয়েডে প্রবাহ চললে বাহ্যিক চৌম্বক ক্ষেত্রের প্রভাবে এই ডোমেইনগুলো একই দিকে সজ্জিত হয়ে যায়। ফলে বায়ু মাধ্যমের (μ₀) তুলনায় মোট চৌম্বক প্রবেশ্যতা (μ = μ₀μᵣ) শত শত গুণ বেড়ে শক্তিশালী তড়িৎচুম্বক তৈরি করে।',
    },
    {
      q: 'পৃথিবীর চৌম্বক ক্ষেত্র আমাদের সৌরঝড় থেকে কীভাবে রক্ষা করে?',
      a: 'সূর্য থেকে আসা সৌরঝড়ে উচ্চ-গতির চার্জিত কণা (প্রোটন ও ইলেকট্রন) থাকে। এরা পৃথিবীর চৌম্বক ক্ষেত্রের (ম্যাগনেটোস্ফিয়ার) সংস্পর্শে এলে লরেঞ্জ বলের প্রভাবে বাঁক খেয়ে সর্পিল পথে মেরু অঞ্চলের দিকে সরে যায় বা মহাকাশে ফিরে যায়। এতে ভূপৃষ্ঠ ও বায়ুমণ্ডল মারাত্মক বিকিরণ থেকে সুরক্ষিত থাকে।',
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
  const [fixedV, setFixedV] = useState(5.0);
  const [bVal, setBVal] = useState(0.4);
  const [rows, setRows] = useState(() => [
    { id: 1, b: 0.4, v: 5.0, ...calcLorentzMetrics(5.0, 0.4) },
    { id: 2, b: 0.8, v: 5.0, ...calcLorentzMetrics(5.0, 0.8) },
    { id: 3, b: 1.4, v: 5.0, ...calcLorentzMetrics(5.0, 1.4) },
  ]);

  const addReading = () => {
    const metrics = calcLorentzMetrics(fixedV, bVal);
    setRows((prev) => [
      ...prev.filter((r) => Math.abs(r.b - bVal) > 0.01),
      { id: Date.now(), b: bVal, v: fixedV, ...metrics },
    ].sort((a, b) => a.b - b.b));
  };

  const loadSample = () => {
    const bs = [0.2, 0.4, 0.6, 0.9, 1.3, 1.8];
    setRows(
      bs.map((b, i) => ({
        id: i + 100,
        b,
        v: fixedV,
        ...calcLorentzMetrics(fixedV, b),
      }))
    );
  };

  // SVG chart bounds
  const svgW = 460;
  const svgH = 220;
  const padL = 48;
  const padR = 18;
  const padT = 18;
  const padB = 38;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const maxB = 2.0;
  const maxR = Math.max(30, calcLorentzMetrics(fixedV, 0.2).radiusCm * 1.05);
  const mapX = (b) => padL + (b / maxB) * plotW;
  const mapY = (r) => padT + plotH - Math.min(1, r / maxR) * plotH;

  const theoryPoints = Array.from({ length: 37 }, (_, idx) => {
    const b = 0.2 + idx * 0.05;
    const r = calcLorentzMetrics(fixedV, b).radiusCm;
    return `${mapX(b)},${mapY(r)}`;
  }).join(' ');

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <PracticalStepHeader
          step={1}
          title="চৌম্বক ক্ষেত্র (B) পরিবর্তন করে রিডিং নিন"
          hint="নির্দিষ্ট বেগ v রেখে B বদলান এবং কক্ষপথ ব্যাসার্ধ r সংগ্রহ করুন।"
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>স্থির বেগ (v)</span>
              <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                {formatNum(fixedV, 1)} × 10⁶ m/s
              </span>
            </div>
            <input
              type="range"
              min={2}
              max={8}
              step={0.5}
              value={fixedV}
              onChange={(e) => setFixedV(parseFloat(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-emerald-600"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>চৌম্বক ক্ষেত্র (B)</span>
              <span className="font-mono tabular-nums text-sky-600 dark:text-sky-400">
                {formatNum(bVal, 1)} T
              </span>
            </div>
            <input
              type="range"
              min={0.2}
              max={2.0}
              step={0.1}
              value={bVal}
              onChange={(e) => setBVal(parseFloat(e.target.value))}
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
          title="পর্যবেক্ষণ ছক (B, v, r)"
          hint={`মোট ${toBengaliNumber(rows.length)}টি রিডিং সংরক্ষিত আছে।`}
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[380px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400">
                <th className="py-2 pr-2">#</th>
                <th className="py-2 pr-2">B (T)</th>
                <th className="py-2 pr-2">v (×10⁶ m/s)</th>
                <th className="py-2 pr-2">r (cm)</th>
                <th className="py-2 pr-2">F (pN)</th>
                <th className="py-2 text-right">মুছুন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums dark:divide-slate-800">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-4 text-center font-sans text-slate-400">
                    কোনো রিডিং নেই — উপরের &quot;রিডিং নিন&quot; বাটনে ক্লিক করুন।
                  </td>
                </tr>
              ) : (
                rows.map((r, idx) => (
                  <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                    <td className="py-2 pr-2">{idx + 1}</td>
                    <td className="py-2 pr-2 font-bold text-sky-600 dark:text-sky-400">{formatNum(r.b, 1)}</td>
                    <td className="py-2 pr-2">{formatNum(r.v, 1)}</td>
                    <td className="py-2 pr-2 font-bold text-rose-600 dark:text-rose-400">{formatNum(r.radiusCm, 2)}</td>
                    <td className="py-2 pr-2">{formatNum(r.forcePN, 2)}</td>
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
          title="B বনাম r ব্যস্তানুপাতিক লেখচিত্র"
          hint="ড্যাশড রেখা তাত্ত্বিক r = mv/(qB) বক্ররেখা এবং নীল বিন্দুগুলো আপনার রিডিং।"
        />
        <div className="overflow-x-auto">
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="h-auto w-full min-w-[300px]">
            {[0, 0.25, 0.5, 0.75, 1].map((f) => {
              const y = padT + plotH - f * plotH;
              const val = Math.round(f * maxR);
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
            {[0, 0.5, 1.0, 1.5, 2.0].map((bv) => {
              const x = mapX(bv);
              return (
                <g key={bv}>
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
                    {bv.toFixed(1)}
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
            <polyline
              fill="none"
              stroke="#f59e0b"
              strokeWidth="2"
              strokeDasharray="5 4"
              points={theoryPoints}
            />
            {rows.length >= 2 && (
              <polyline
                fill="none"
                stroke="#0284c7"
                strokeWidth="2"
                points={rows.map((r) => `${mapX(r.b)},${mapY(r.radiusCm)}`).join(' ')}
              />
            )}
            {rows.map((r) => (
              <circle
                key={r.id}
                cx={mapX(r.b)}
                cy={mapY(r.radiusCm)}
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
              চৌম্বক ক্ষেত্র B (T)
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
              ব্যাসার্ধ r (cm)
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
      icon: Magnet,
      title: 'MRI স্ক্যানার (চিকিৎসাবিজ্ঞান)',
      tag: 'অতিপরিবাহী সলিনয়েড',
      accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'হাসপাতালের MRI মেশিনে বিশাল অতিপরিবাহী সলিনয়েড ব্যবহার করে ১.৫–৩ টেসলার সুষম চৌম্বক ক্ষেত্র তৈরি করা হয়, যা শরীরের অভ্যন্তরীণ অঙ্গের স্পষ্ট থ্রি-ডি ছবি তুলতে সাহায্য করে।',
    },
    {
      icon: Radio,
      title: 'ইলেকট্রিক মোটর ও স্পিকার',
      tag: 'লরেঞ্জ বলের প্রয়োগ',
      accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      desc: 'বৈদ্যুতিক পাখা, গাড়ি ও লাউডস্পিকারের কয়েলে প্রবাহ চালনা করলে স্থায়ী চুম্বকের ক্ষেত্রে লরেঞ্জ বল তৈরি হয়, যা কয়েলকে ঘোরানো বা পর্দাকে কাঁপিয়ে শব্দ তৈরির কাজ করে।',
    },
    {
      icon: Sparkles,
      title: 'অরোরা বা মেরুজ্যোতি',
      tag: 'সৌরঝড় ও ভূ-চৌম্বক ক্ষেত্র',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'সূর্য থেকে আসা চার্জিত কণাগুলো পৃথিবীর চৌম্বক বলরেখা বরাবর সর্পিল পথে উত্তর ও দক্ষিণ মেরুতে প্রবেশ করে বায়ুমণ্ডলের অক্সিজেন ও নাইট্রোজেন অণুতে আঘাত হেনে রঙিন আলোকছটা সৃষ্টি করে।',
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

export function MagnetismLorentzLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
