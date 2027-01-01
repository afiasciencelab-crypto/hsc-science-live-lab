import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Car,
  ChevronDown,
  ChevronRight,
  CloudRain,
  Compass,
  Navigation,
  Pause,
  Play,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Umbrella,
  Wind,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { StickyCanvasShell } from '../components/StickyCanvasShell';
import { useProgress } from '../context/ProgressContext';
import { toBengaliNumber } from '../data/subjects';

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;

function fmtBn(value, decimals = 1) {
  if (!Number.isFinite(value)) return '০';
  const clean = Math.abs(value) < 1e-6 ? 0 : value;
  return toBengaliNumber(clean.toFixed(decimals));
}

function fmtLatex(value, decimals = 1) {
  if (!Number.isFinite(value)) return '0';
  const clean = Math.abs(value) < 1e-6 ? 0 : value;
  return clean.toFixed(decimals);
}

function useIsDarkMode() {
  const [isDark, setIsDark] = useState(
    () => typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const root = document.documentElement;
    const check = () => setIsDark(root.classList.contains('dark'));
    check();
    const observer = new MutationObserver(check);
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);
  return isDark;
}

/**
 * Consistent right-handed sign convention:
 *  +X = right (person running right vm > 0, wind blowing right vWind > 0)
 *  +θ = umbrella tilted clockwise (to the right) from straight vertical
 *  Incoming rain relative to person: relX = vWind - vm (negative means hitting front/right face)
 *  Ideal umbrella tilt to face incoming rain: θ_ideal = atan2(vm - vWind, vr)
 */
function calcRainPhysics(vr, vm, vWind) {
  const relX = vWind - vm;
  const vrm = Math.hypot(vr, relX);
  const idealAngleDeg = Math.atan2(vm - vWind, vr) * RAD;
  return { relX, vrm, idealAngleDeg };
}

function drawArrow(ctx, x1, y1, x2, y2, color, width = 2.4, label = '', lxOff = 0, lyOff = 0) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 3) return;
  const ang = Math.atan2(dy, dx);
  const head = Math.min(9.5, Math.max(5.5, len * 0.25));
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2 - Math.cos(ang) * head * 0.65, y2 - Math.sin(ang) * head * 0.65);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(ang - Math.PI / 6.5), y2 - head * Math.sin(ang - Math.PI / 6.5));
  ctx.lineTo(x2 - head * Math.cos(ang + Math.PI / 6.5), y2 - head * Math.sin(ang + Math.PI / 6.5));
  ctx.closePath();
  ctx.fill();

  if (label) {
    ctx.font = '800 10.5px "Noto Sans Bengali", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(label, (x1 + x2) * 0.5 + lxOff, (y1 + y2) * 0.5 + lyOff);
  }
  ctx.restore();
}

/* ========================================================
   MODE A: Rain & Umbrella with Wind (Fixed Sign + Vector Diagram)
   ======================================================== */
function ModeACanvas({
  vr,
  vm,
  vWind,
  umbrellaAngleDeg,
  showVectors,
  playing,
  isProtected,
  isDark,
}) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const propsRef = useRef({
    vr,
    vm,
    vWind,
    umbrellaAngleDeg,
    showVectors,
    playing,
    isProtected,
    isDark,
  });
  propsRef.current = {
    vr,
    vm,
    vWind,
    umbrellaAngleDeg,
    showVectors,
    playing,
    isProtected,
    isDark,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return undefined;

    const drops = Array.from({ length: 95 }, () => ({
      x: Math.random() * 720,
      y: Math.random() * 320,
      len: 12 + Math.random() * 10,
      dx: 0,
      dy: 14,
    }));
    let splashes = [];
    let roadOffset = 0;
    let walkPhase = 0;
    let rafId = 0;
    let lastTs = 0;
    let w = 320;
    let h = 240;

    const resize = () => {
      const rect = wrapper.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(260, Math.round(rect.width || 320));
      h = Math.max(205, Math.round(rect.height || 240));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    };
    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(wrapper);
    window.addEventListener('resize', resize);

    const render = (ts) => {
      const p = propsRef.current;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const dt = Math.min(0.05, Math.max(0, lastTs ? (ts - lastTs) / 1000 : 0.016));
      lastTs = ts;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = window.requestAnimationFrame(render);
        return;
      }

      const roadY = h - Math.min(44, Math.max(36, Math.round(h * 0.17)));
      const personX = w * 0.42;
      const shoulderY = roadY - 46;
      const headY = roadY - 64;
      const handX = personX + (p.vm >= 0 ? 10 : -10);
      const handY = shoulderY + 4;

      // TRUE relative rain velocity in canvas coordinates (Y down!)
      const { relX, idealAngleDeg } = calcRainPhysics(p.vr, p.vm, p.vWind);
      const vxRain = relX * 22; // -X when running right with no wind (hits front face!)
      const vyRain = p.vr * 25; // +Y downward
      const vMag = Math.hypot(vxRain, vyRain) || 1;
      const idealRad = idealAngleDeg * DEG;
      const umbRad = p.umbrellaAngleDeg * DEG;

      if (p.playing) {
        roadOffset = (roadOffset - p.vm * dt * 12) % 64;
        walkPhase += dt * Math.abs(p.vm) * 0.95;

        for (const drop of drops) {
          drop.x += vxRain * dt;
          drop.y += vyRain * dt;

          // Splash on person when unprotected
          if (
            !p.isProtected &&
            Math.abs(drop.x - personX) < 16 &&
            drop.y > headY - 4 &&
            drop.y < roadY - 4 &&
            Math.random() < 0.25
          ) {
            splashes.push({
              x: drop.x,
              y: drop.y,
              vx: (Math.random() - 0.5) * 58,
              vy: -28 - Math.random() * 34,
              life: 0.35,
            });
            drop.y = -Math.random() * 30;
            drop.x = Math.random() * (w + 220) - 110;
            continue;
          }

          if (drop.y > roadY + 2) {
            drop.y = -Math.random() * 35;
            drop.x = Math.random() * (w + 260) - 130;
          } else if (drop.x < -140) {
            drop.x = w + Math.random() * 90;
          } else if (drop.x > w + 140) {
            drop.x = -Math.random() * 90;
          }
          drop.dx = (vxRain / vMag) * drop.len;
          drop.dy = (vyRain / vMag) * drop.len;
        }

        splashes = splashes
          .map((sp) => ({
            ...sp,
            x: sp.x + sp.vx * dt,
            y: sp.y + sp.vy * dt,
            vy: sp.vy + 145 * dt,
            life: sp.life - dt,
          }))
          .filter((sp) => sp.life > 0);
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Moody rainy sky
      const sky = ctx.createLinearGradient(0, 0, 0, roadY);
      if (p.isDark) {
        sky.addColorStop(0, '#091020');
        sky.addColorStop(1, '#1e293b');
      } else {
        sky.addColorStop(0, '#475569');
        sky.addColorStop(1, '#cbd5e1');
      }
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, roadY);

      // Subtle rain cloud silhouettes along top edge
      ctx.fillStyle = p.isDark ? 'rgba(30,41,59,0.7)' : 'rgba(100,116,139,0.45)';
      for (let cx = 20; cx < w + 60; cx += 90) {
        ctx.beginPath();
        ctx.arc(cx, 6, 36, 0, Math.PI * 2);
        ctx.arc(cx + 34, 2, 28, 0, Math.PI * 2);
        ctx.fill();
      }

      // Road & lane dashes
      ctx.fillStyle = p.isDark ? '#1e293b' : '#334155';
      ctx.fillRect(0, roadY, w, h - roadY);
      ctx.fillStyle = p.isDark ? '#475569' : '#94a3b8';
      ctx.fillRect(0, roadY, w, 3);
      const markOffset = ((roadOffset % 64) + 64) % 64;
      ctx.fillStyle = '#fde047';
      for (let mx = -64 + markOffset; mx < w + 64; mx += 64) {
        ctx.fillRect(mx, roadY + 18, 30, 3.5);
      }

      // Rain streaks
      ctx.save();
      ctx.strokeStyle = p.isDark ? 'rgba(125,211,252,0.72)' : 'rgba(14,116,144,0.68)';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      for (const drop of drops) {
        ctx.beginPath();
        ctx.moveTo(drop.x, drop.y);
        ctx.lineTo(drop.x + drop.dx, drop.y + drop.dy);
        ctx.stroke();
      }
      ctx.restore();

      // Ghost dashed reference line showing exact ideal tilt angle
      ctx.save();
      ctx.translate(handX, handY);
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -68);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(52,211,153,0.78)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.sin(idealRad) * 68, -Math.cos(idealRad) * 68);
      ctx.stroke();
      ctx.restore();

      // Umbrella rotated by umbRad (+CW tilts canopy RIGHT toward incoming rain from running right)
      ctx.save();
      ctx.translate(handX, handY);
      ctx.rotate(umbRad);

      if (p.isProtected) {
        const glow = ctx.createRadialGradient(0, -40, 10, 0, -40, 56);
        glow.addColorStop(0, 'rgba(16,185,129,0.34)');
        glow.addColorStop(1, 'rgba(16,185,129,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, -32, 56, Math.PI, 0, false);
        ctx.fill();
      }

      // Handle shaft & J-hook
      ctx.strokeStyle = p.isDark ? '#e2e8f0' : '#0f172a';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.lineTo(0, -48);
      ctx.stroke();

      // Canopy
      ctx.fillStyle = p.isProtected ? '#10b981' : '#ef4444';
      ctx.strokeStyle = p.isProtected ? '#047857' : '#991b1b';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.arc(0, -35, 34, Math.PI, 0, false);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Ribs highlight
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, -69);
      ctx.quadraticCurveTo(-12, -52, -16, -35);
      ctx.moveTo(0, -69);
      ctx.quadraticCurveTo(12, -52, 16, -35);
      ctx.stroke();

      ctx.restore();

      // Animated Person walking/running
      const swing = Math.sin(walkPhase) * (Math.abs(p.vm) > 0.2 ? 9.5 : 0);
      ctx.save();
      ctx.strokeStyle = p.isDark ? '#f8fafc' : '#0f172a';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(personX, roadY - 24);
      ctx.lineTo(personX + swing, roadY - 2);
      ctx.moveTo(personX, roadY - 24);
      ctx.lineTo(personX - swing, roadY - 2);
      ctx.stroke();

      ctx.strokeStyle = p.isProtected ? '#0284c7' : '#e11d48';
      ctx.lineWidth = 8.5;
      ctx.beginPath();
      ctx.moveTo(personX, shoulderY);
      ctx.lineTo(personX, roadY - 22);
      ctx.stroke();

      ctx.strokeStyle = p.isDark ? '#f8fafc' : '#0f172a';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(personX, shoulderY + 2);
      ctx.lineTo(handX, handY);
      ctx.stroke();

      ctx.fillStyle = p.isDark ? '#fde68a' : '#fcd34d';
      ctx.strokeStyle = p.isDark ? '#f8fafc' : '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(personX, headY, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Person velocity arrow near feet
      if (Math.abs(p.vm) > 0.3) {
        drawArrow(
          ctx,
          personX,
          roadY + 11,
          personX + Math.sign(p.vm) * Math.min(48, 12 + Math.abs(p.vm) * 2.5),
          roadY + 11,
          '#34d399',
          2.4,
          `v_m=${fmtBn(p.vm, 0)}`,
          0,
          12
        );
      }

      // Wind indicator on left side
      if (Math.abs(p.vWind) > 0.2) {
        const wy = roadY - 76;
        const wLen = Math.sign(p.vWind) * Math.min(48, 14 + Math.abs(p.vWind) * 3);
        drawArrow(ctx, 42, wy, 42 + wLen, wy, '#f59e0b', 2.4, `বাতাস ${fmtBn(p.vWind, 1)}`, 0, -12);
      }

      // Splashes
      if (splashes.length > 0) {
        ctx.fillStyle = '#38bdf8';
        for (const sp of splashes) {
          ctx.globalAlpha = Math.max(0, sp.life / 0.35);
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      // Live Relative Velocity Vector Triangle Inset (Top Right, solid translucent card — no backdrop-blur)
      if (p.showVectors && w >= 290) {
        const bx = w - 122;
        const by = 10;
        const bw = 112;
        const bh = 96;
        ctx.fillStyle = 'rgba(15,23,42,0.82)';
        ctx.strokeStyle = 'rgba(148,163,184,0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect?.(bx, by, bw, bh, 9);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 9.5px "Noto Sans Bengali", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('ভেক্টর ত্রিভুজ (v_rm)', bx + bw / 2, by + 13);

        const maxComp = Math.max(p.vr, Math.abs(relX), 6);
        const s = 42 / maxComp;
        const ox = bx + (relX >= 0 ? 32 : bw - 32);
        const oy = by + 24;
        const vrTipY = oy + p.vr * s;
        const endX = Math.max(bx + 12, Math.min(bx + bw - 12, ox + relX * s));

        drawArrow(ctx, ox, oy, ox, vrTipY, '#38bdf8', 2.1); // v_r ↓
        if (Math.abs(relX) > 0.2) {
          drawArrow(ctx, ox, vrTipY, endX, vrTipY, '#34d399', 2.0); // v_w - v_m
        }
        drawArrow(ctx, ox, oy, endX, vrTipY, '#fb7185', 2.4); // v_rm resultant

        ctx.fillStyle = '#fda4af';
        ctx.font = '700 9px "Noto Sans Bengali", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`θ=${fmtBn(idealAngleDeg, 0)}°`, bx + bw / 2, by + bh - 8);
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div
      ref={wrapperRef}
      className="relative h-[225px] w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 sm:h-[275px]"
    >
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="বৃষ্টি ও ছাতা সিমুলেশন" />
    </div>
  );
}

/* ========================================================
   MODE B: Car Windshield (Rain Shadow Physics)
   ======================================================== */
function ModeBCanvas({ vCar, vr, playing, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const propsRef = useRef({ vCar, vr, playing, isDark });
  propsRef.current = { vCar, vr, playing, isDark };

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return undefined;

    const drops = Array.from({ length: 80 }, () => ({
      x: Math.random() * 720,
      y: Math.random() * 300,
      len: 12 + Math.random() * 9,
    }));
    let roadOffset = 0;
    let wheelAngle = 0;
    let rafId = 0;
    let lastTs = 0;
    let w = 320;
    let h = 230;

    const resize = () => {
      const rect = wrapper.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(260, Math.round(rect.width || 320));
      h = Math.max(200, Math.round(rect.height || 230));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    };
    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(wrapper);

    const render = (ts) => {
      const p = propsRef.current;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const dt = Math.min(0.05, Math.max(0, lastTs ? (ts - lastTs) / 1000 : 0.016));
      lastTs = ts;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = window.requestAnimationFrame(render);
        return;
      }

      const roadY = h - Math.min(44, Math.max(36, Math.round(h * 0.17)));
      const vxRain = -p.vCar * 20;
      const vyRain = p.vr * 25;
      const vMag = Math.hypot(vxRain, vyRain) || 1;
      const rainSlope = p.vCar / Math.max(1, p.vr); // horizontal drift per vertical unit

      if (p.playing) {
        roadOffset = (roadOffset - p.vCar * dt * 15) % 64;
        wheelAngle += p.vCar * dt * 0.7;
        for (const drop of drops) {
          drop.x += vxRain * dt;
          drop.y += vyRain * dt;
          if (drop.y > roadY + 2) {
            drop.y = -20;
            drop.x = Math.random() * (w + 220) - 60;
          } else if (drop.x < -120) {
            drop.x = w + 80;
          }
        }
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Sky
      const sky = ctx.createLinearGradient(0, 0, 0, roadY);
      sky.addColorStop(0, p.isDark ? '#091020' : '#475569');
      sky.addColorStop(1, p.isDark ? '#1e293b' : '#cbd5e1');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, roadY);

      // Road
      ctx.fillStyle = p.isDark ? '#1e293b' : '#334155';
      ctx.fillRect(0, roadY, w, h - roadY);
      const markOffset = ((roadOffset % 64) + 64) % 64;
      ctx.fillStyle = '#fde047';
      for (let mx = -64 + markOffset; mx < w + 64; mx += 64) {
        ctx.fillRect(mx, roadY + 18, 28, 3.5);
      }

      // Car geometry centered nicely
      const carW = 148;
      const carX = w * 0.5 - carW * 0.42;
      const carY = roadY - 40;
      const roofBackX = carX + 38;
      const roofY = carY - 18;

      // Rain Shadow Cone behind rear roof (explains WHY rear glass stays dry!)
      if (p.vCar > 1) {
        const dropH = roadY - roofY;
        const shadowEndX = roofBackX - dropH * rainSlope;
        ctx.save();
        ctx.fillStyle = 'rgba(16,185,129,0.22)';
        ctx.beginPath();
        ctx.moveTo(roofBackX, roofY);
        ctx.lineTo(shadowEndX, roadY);
        ctx.lineTo(roofBackX + 18, roadY);
        ctx.lineTo(roofBackX + 18, roofY);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Rain streaks
      ctx.strokeStyle = p.isDark ? 'rgba(125,211,252,0.75)' : 'rgba(14,116,144,0.72)';
      ctx.lineWidth = 1.5;
      for (const drop of drops) {
        const dx = (vxRain / vMag) * drop.len;
        const dy = (vyRain / vMag) * drop.len;
        ctx.beginPath();
        ctx.moveTo(drop.x, drop.y);
        ctx.lineTo(drop.x + dx, drop.y + dy);
        ctx.stroke();
      }

      // Stylized sleek Car
      ctx.save();
      ctx.translate(carX, carY);
      // Body lower
      ctx.fillStyle = '#0284c7';
      ctx.strokeStyle = '#0c4a6e';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect?.(0, 8, carW, 28, 9);
      ctx.fill();
      ctx.stroke();
      // Roof cabin
      ctx.fillStyle = '#0369a1';
      ctx.beginPath();
      ctx.moveTo(22, 9);
      ctx.lineTo(38, -18);
      ctx.lineTo(96, -18);
      ctx.lineTo(118, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Rear windshield (green tint when dry shadow covers it)
      ctx.fillStyle = p.vCar >= 5 ? '#6ee7b7' : '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(25, 8);
      ctx.lineTo(40, -14);
      ctx.lineTo(54, -14);
      ctx.lineTo(54, 8);
      ctx.closePath();
      ctx.fill();

      // Front windshield (rose/sky tint showing heavy rain hit)
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(86, 8);
      ctx.lineTo(86, -14);
      ctx.lineTo(95, -14);
      ctx.lineTo(114, 8);
      ctx.closePath();
      ctx.fill();

      // Headlight beam
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(carW - 4, 15, 5, 7);

      // Spinning Wheels
      for (const wx of [34, 114]) {
        ctx.save();
        ctx.translate(wx, 36);
        ctx.rotate(wheelAngle);
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-5, 0);
        ctx.lineTo(5, 0);
        ctx.moveTo(0, -5);
        ctx.lineTo(0, 5);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      // Clear labels
      ctx.font = '800 10.5px "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fda4af';
      ctx.fillText('সামনের কাচ (বৃষ্টি আঘাত)', Math.min(w - 64, carX + 122), carY - 26);
      ctx.fillStyle = p.vCar >= 5 ? '#6ee7b7' : '#cbd5e1';
      ctx.fillText(
        p.vCar >= 5 ? 'পেছনের কাচ (বৃষ্টির ছায়া)' : 'পেছনের কাচ',
        Math.max(66, carX + 24),
        carY - 26
      );

      ctx.restore();
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, []);

  return (
    <div
      ref={wrapperRef}
      className="relative h-[220px] w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 sm:h-[265px]"
    >
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="চলন্ত গাড়ির কাচ সিমুলেশন" />
    </div>
  );
}

/* ========================================================
   MODE C: Animated Airplane & Crosswind Navigation
   ======================================================== */
function ModeCCanvas({ vAir, vCross, crabAngleDeg, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const propsRef = useRef({ vAir, vCross, crabAngleDeg, isDark });
  propsRef.current = { vAir, vCross, crabAngleDeg, isDark };

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return undefined;

    let dashOffset = 0;
    let windOffset = 0;
    let rafId = 0;
    let lastTs = 0;
    let w = 320;
    let h = 230;

    const resize = () => {
      const rect = wrapper.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(260, Math.round(rect.width || 320));
      h = Math.max(200, Math.round(rect.height || 230));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    };
    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(wrapper);

    const render = (ts) => {
      const p = propsRef.current;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const dt = Math.min(0.05, Math.max(0, lastTs ? (ts - lastTs) / 1000 : 0.016));
      lastTs = ts;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = window.requestAnimationFrame(render);
        return;
      }

      const vgx = p.vCross + p.vAir * Math.sin(p.crabAngleDeg * DEG);
      const vgy = p.vAir * Math.cos(p.crabAngleDeg * DEG);
      const aligned = Math.abs(vgx) <= 1.2;

      dashOffset = (dashOffset + Math.max(10, vgy * 3.8) * dt) % 44;
      windOffset = (windOffset + p.vCross * 10 * dt) % 90;

      ctx.save();
      ctx.scale(dpr, dpr);

      // Airfield green
      ctx.fillStyle = p.isDark ? '#064e3b' : '#15803d';
      ctx.fillRect(0, 0, w, h);

      // Runway centered vertically
      const runwayX = w * 0.5;
      ctx.fillStyle = p.isDark ? '#1e293b' : '#334155';
      ctx.fillRect(runwayX - 36, 0, 72, h);
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(runwayX - 34, 0);
      ctx.lineTo(runwayX - 34, h);
      ctx.moveTo(runwayX + 34, 0);
      ctx.lineTo(runwayX + 34, h);
      ctx.stroke();

      // Scrolling centerline
      ctx.strokeStyle = aligned ? '#4ade80' : '#fde047';
      ctx.lineWidth = 3;
      ctx.setLineDash([16, 28]);
      ctx.lineDashOffset = -dashOffset;
      ctx.beginPath();
      ctx.moveTo(runwayX, 0);
      ctx.lineTo(runwayX, h);
      ctx.stroke();
      ctx.setLineDash([]);

      // Crosswind streaks
      if (Math.abs(p.vCross) > 0.3) {
        const wDir = Math.sign(p.vCross);
        for (let wy = 44; wy < h; wy += 52) {
          const sx = ((40 + windOffset) % (w - 40) + (w - 40)) % (w - 40);
          drawArrow(ctx, sx, wy, sx + wDir * Math.min(40, 12 + Math.abs(p.vCross) * 2), wy, '#f59e0b', 2);
        }
      }

      // Airplane positioned slightly offset according to net horizontal drift
      const planeX = Math.max(40, Math.min(w - 40, runwayX + vgx * 4.2));
      const planeY = h * 0.62;

      // Ground velocity vector & Air velocity vector from airplane
      const vScale = 2.4;
      drawArrow(
        ctx,
        planeX,
        planeY,
        planeX + Math.sin(p.crabAngleDeg * DEG) * p.vAir * vScale,
        planeY - Math.cos(p.crabAngleDeg * DEG) * p.vAir * vScale,
        '#38bdf8',
        2.5,
        'v_air',
        -18,
        0
      );
      if (Math.abs(p.vCross) > 0.3) {
        drawArrow(
          ctx,
          planeX + Math.sin(p.crabAngleDeg * DEG) * p.vAir * vScale,
          planeY - Math.cos(p.crabAngleDeg * DEG) * p.vAir * vScale,
          planeX + vgx * vScale,
          planeY - vgy * vScale,
          '#f59e0b',
          2.2
        );
      }
      drawArrow(
        ctx,
        planeX,
        planeY,
        planeX + vgx * vScale,
        planeY - vgy * vScale,
        aligned ? '#4ade80' : '#fb7185',
        2.8
      );

      // Airplane sprite
      ctx.save();
      ctx.translate(planeX, planeY);
      ctx.rotate(p.crabAngleDeg * DEG);
      // Wings
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-26, 2);
      ctx.lineTo(0, -8);
      ctx.lineTo(26, 2);
      ctx.lineTo(24, 9);
      ctx.lineTo(0, 3);
      ctx.lineTo(-24, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Tail wing
      ctx.fillRect(-10, 14, 20, 5);
      ctx.strokeRect(-10, 14, 20, 5);
      // Fuselage
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.ellipse(0, 0, 6.5, 23, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Solid subtle status strip
      ctx.fillStyle = 'rgba(15,23,42,0.82)';
      ctx.beginPath();
      ctx.roundRect?.(10, 10, Math.min(w - 20, 265), 24, 6);
      ctx.fill();
      ctx.fillStyle = aligned ? '#4ade80' : '#fde047';
      ctx.font = '700 10.5px "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(
        aligned
          ? 'রানওয়ে বরাবর নিরাপদ! (পাশ্ব-সরণ প্রায় শূন্য)'
          : `পাশ্ব-বেগ: ${fmtBn(vgx, 1)} m/s — ক্র্যাব কোণ বদলান`,
        18,
        26
      );

      ctx.restore();
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, []);

  return (
    <div
      ref={wrapperRef}
      className="relative h-[220px] w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 sm:h-[265px]"
    >
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="বিমান ও ক্রসউইন্ড সিমুলেশন" />
    </div>
  );
}

/* ========================================================
   MAIN SIMULATION TAB
   ======================================================== */
function SimulationTab() {
  const isDark = useIsDarkMode();
  const { awardQuizXp } = useProgress();

  const [subMode, setSubMode] = useState('rain'); // 'rain' | 'car' | 'plane'

  // Mode A state
  const [vr, setVr] = useState(10);
  const [vm, setVm] = useState(6);
  const [vWind, setVWind] = useState(0);
  const [manualAngle, setManualAngle] = useState(15); // Deliberately not pre-solved
  const [autoAlign, setAutoAlign] = useState(false);
  const [showVectors, setShowVectors] = useState(true);
  const [playing, setPlaying] = useState(true);

  // Mode B state
  const [vCar, setVCar] = useState(14);

  // Mode C state
  const [vAir, setVAir] = useState(20);
  const [vCross, setVCross] = useState(6);
  const [crabAngle, setCrabAngle] = useState(0);

  // Mini Lab Challenge (+20 XP via awardQuizXp once)
  const [challengeSolved, setChallengeSolved] = useState(false);
  const awardedRef = useRef(false);

  const phys = useMemo(() => calcRainPhysics(vr, vm, vWind), [vr, vm, vWind]);
  const activeAngle = autoAlign
    ? Math.max(-60, Math.min(60, Math.round(phys.idealAngleDeg)))
    : manualAngle;
  const angleErr = Math.abs(activeAngle - phys.idealAngleDeg);
  const isProtected = angleErr <= 2.5;

  // Evaluate Challenge: vr = 10, vm = +10, vWind = 0, manual mode, umbrella tilted at +45° (±2°)
  useEffect(() => {
    if (awardedRef.current) return;
    if (
      subMode === 'rain' &&
      Math.abs(vr - 10) < 0.05 &&
      Math.abs(vm - 10) < 0.05 &&
      Math.abs(vWind) < 0.05 &&
      !autoAlign &&
      Math.abs(manualAngle - 45) <= 2
    ) {
      awardedRef.current = true;
      setChallengeSolved(true);
      if (typeof awardQuizXp === 'function') {
        awardQuizXp();
      }
    }
  }, [subMode, vr, vm, vWind, autoAlign, manualAngle, awardQuizXp]);

  const loadChallenge = useCallback(() => {
    setSubMode('rain');
    setAutoAlign(false);
    setVr(10);
    setVm(10);
    setVWind(0);
    setManualAngle(0);
    setPlaying(true);
  }, []);

  const carAngleDeg = Math.atan2(vCar, vr) * RAD;
  const idealCrabDeg =
    Math.abs(vCross) < vAir ? Math.asin(-vCross / vAir) * RAD : -Math.sign(vCross) * 90;

  return (
    <div className="space-y-3.5 pb-4">
      {/* Compact Mobile-First Mode Tabs */}
      <div className="glass-card grid grid-cols-3 gap-1.5 rounded-2xl p-1.5">
        {[
          { id: 'rain', label: 'বৃষ্টি ও ছাতা', icon: CloudRain },
          { id: 'car', label: 'গাড়ির কাচ', icon: Car },
          { id: 'plane', label: 'বিমান ও বাতাস', icon: Navigation },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubMode(item.id)}
              className={`flex min-h-[42px] items-center justify-center gap-1 rounded-xl px-1.5 text-[11px] font-bold transition-colors sm:text-xs ${
                subMode === item.id
                  ? 'bg-sky-600 text-white shadow-xs dark:bg-sky-500 dark:text-slate-950'
                  : 'text-slate-700 hover:bg-white/70 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* ---------- MODE A: Rain & Umbrella ---------- */}
      {subMode === 'rain' && (
        <>
          <GuidedBanner
            title="বৃষ্টি, বাতাস ও ছাতার সঠিক কোণ"
            text="ডানদিকে দৌড়ালে (v_m > ০) বৃষ্টি সামনের দিক থেকে আঘাত করে, তাই ছাতা ডানদিকে (+θ) হেলাতে হয়। ভেক্টর ত্রিভুজ দেখে সঠিক কোণ মিলিয়ে নিন!"
            readouts={[
              {
                label: 'আপেক্ষিক বেগ',
                value: fmtBn(phys.vrm, 2),
                unit: 'm/s',
                toneClass: 'text-rose-700 dark:text-rose-300',
              },
              {
                label: 'সঠিক কোণ',
                value: `${phys.idealAngleDeg > 0 ? '+' : ''}${fmtBn(phys.idealAngleDeg, 1)}°`,
                toneClass: 'text-emerald-700 dark:text-emerald-300',
              },
              {
                label: 'ছাতার কোণ',
                value: `${activeAngle > 0 ? '+' : ''}${fmtBn(activeAngle, 0)}°`,
                toneClass: isProtected
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : 'text-amber-700 dark:text-amber-300',
              },
            ]}
          />

          <StickyCanvasShell title="বৃষ্টি ও ছাতা সিমুলেশন">
            <ModeACanvas
              vr={vr}
              vm={vm}
              vWind={vWind}
              umbrellaAngleDeg={activeAngle}
              showVectors={showVectors}
              playing={playing}
              isProtected={isProtected}
              isDark={isDark}
            />

            <div
              className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-xs font-bold ${
                isProtected
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/35 dark:text-emerald-200'
                  : 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800/70 dark:bg-rose-950/35 dark:text-rose-200'
              }`}
            >
              <div className="flex items-center gap-2">
                {isProtected ? (
                  <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                )}
                <span>
                  {isProtected
                    ? 'সুরক্ষিত! ছাতা ঠিক কোণে ধরা আছে।'
                    : `ভিজে যাচ্ছেন! ত্রুটি Δθ = ${fmtBn(angleErr, 1)}°`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowVectors((v) => !v)}
                className="rounded-md bg-white/80 px-2 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                ভেক্টর: {showVectors ? 'চালু' : 'বন্ধ'}
              </button>
            </div>
          </StickyCanvasShell>

          <div className="glass-card space-y-3 rounded-2xl p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setAutoAlign((prev) => !prev)}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                  autoAlign
                    ? 'border-emerald-500 bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950'
                    : 'border-slate-200 bg-white/80 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                <Umbrella className="h-3.5 w-3.5" />
                <span>স্বয়ংক্রিয় কোণ: {autoAlign ? 'চালু' : 'বন্ধ'}</span>
              </button>
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-sky-700 dark:bg-sky-500 dark:text-slate-950"
              >
                {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{playing ? 'বিরতি' : 'চালান'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <SliderRow
                label="বৃষ্টির খাড়া বেগ v_r"
                value={vr}
                min={2}
                max={20}
                step={0.5}
                display={`${fmtBn(vr, 1)} m/s`}
                accent="sky"
                onChange={setVr}
              />
              <SliderRow
                label="ব্যক্তির বেগ v_m (+ ডানে)"
                value={vm}
                min={-15}
                max={15}
                step={0.5}
                display={`${vm > 0 ? '+' : ''}${fmtBn(vm, 1)} m/s`}
                accent="emerald"
                onChange={setVm}
              />
              <SliderRow
                label="বাতাসের বেগ v_w (+ ডানে)"
                value={vWind}
                min={-10}
                max={10}
                step={0.5}
                display={`${vWind > 0 ? '+' : ''}${fmtBn(vWind, 1)} m/s`}
                accent="amber"
                onChange={setVWind}
              />
              <SliderRow
                label="ছাতার কোণ θ (+ ডানে হেলানো)"
                value={activeAngle}
                min={-60}
                max={60}
                step={1}
                display={`${activeAngle > 0 ? '+' : ''}${fmtBn(activeAngle, 0)}°`}
                accent="rose"
                disabled={autoAlign}
                onChange={setManualAngle}
              />
            </div>

            <div className="overflow-x-auto rounded-xl bg-white/80 px-3 py-2 dark:bg-slate-900/75">
              <FormulaRenderer
                latex={`\\theta = \\tan^{-1}\\!\\left(\\frac{${fmtLatex(vm, 1)} - (${fmtLatex(
                  vWind,
                  1
                )})}{${fmtLatex(vr, 1)}}\\right) = ${fmtLatex(
                  phys.idealAngleDeg,
                  1
                )}^\\circ, \\quad v_{rm} = ${fmtLatex(phys.vrm, 2)}\\text{ m/s}`}
                display
              />
            </div>
          </div>

          {/* Mini Lab Challenge (+20 XP) */}
          <div
            className={`glass-card rounded-2xl border p-3.5 ${
              challengeSolved
                ? 'border-emerald-400/70 bg-emerald-50/70 dark:border-emerald-500/40 dark:bg-emerald-950/30'
                : 'border-amber-300/70 bg-amber-50/60 dark:border-amber-500/35 dark:bg-amber-950/25'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <div
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                    challengeSolved ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-white'
                  }`}
                >
                  {challengeSolved ? <Award className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
                </div>
                <div>
                  <p className="text-xs font-extrabold text-slate-900 dark:text-white sm:text-sm">
                    {challengeSolved
                      ? 'চ্যালেঞ্জ সম্পন্ন হয়েছে! (+20 XP)'
                      : 'মিনি ল্যাব চ্যালেঞ্জ (+20 XP)'}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                    {challengeSolved
                      ? 'সঠিক! tan θ = ১০/১০ = ১ হওয়ায় ডানদিকে +৪৫° কোণে ছাতা ধরলে সম্পূর্ণ শুকনো থাকা যায়।'
                      : 'বাতাস ০ m/s, বৃষ্টি ১০ m/s এবং তুমি +১০ m/s বেগে ডানে দৌড়ালে নিজ হাতে ছাতা ঠিক +৪৫° কোণে মিলিয়ে নাও!'}
                  </p>
                </div>
              </div>
              {!challengeSolved && (
                <button
                  type="button"
                  onClick={loadChallenge}
                  className="shrink-0 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700 dark:bg-amber-500 dark:text-slate-950"
                >
                  চ্যালেঞ্জ লোড
                </button>
              )}
            </div>
          </div>
        </>
      )}

      {/* ---------- MODE B: Car Windshield ---------- */}
      {subMode === 'car' && (
        <>
          <GuidedBanner
            title="চলন্ত গাড়ির সামনের ও পেছনের কাচ"
            text="গাড়ির গতি বাড়লে বৃষ্টির ফোঁটাগুলো পেছনের দিকে আরও তির্যক হয়ে পড়ে। সবুজ ছায়া অঞ্চলটি দেখাচ্ছে কেন পেছনের কাচ শুকনো থাকে!"
            readouts={[
              {
                label: 'বৃষ্টির আপেক্ষিক কোণ',
                value: `${fmtBn(carAngleDeg, 1)}°`,
                toneClass: 'text-amber-700 dark:text-amber-300',
              },
              {
                label: 'আপেক্ষিক বেগ',
                value: fmtBn(Math.hypot(vr, vCar), 1),
                unit: 'm/s',
                toneClass: 'text-rose-700 dark:text-rose-300',
              },
            ]}
          />
          <StickyCanvasShell title="গাড়ির উইন্ডশিল্ড ও বৃষ্টির ছায়া">
            <ModeBCanvas vCar={vCar} vr={vr} playing={playing} isDark={isDark} />
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1 text-xs font-bold text-white dark:bg-sky-500 dark:text-slate-950"
              >
                {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{playing ? 'বিরতি' : 'চালান'}</span>
              </button>
            </div>
          </StickyCanvasShell>
          <div className="glass-card grid grid-cols-1 gap-3 rounded-2xl p-3.5 sm:grid-cols-2">
            <SliderRow
              label="গাড়ির বেগ v_car"
              value={vCar}
              min={0}
              max={28}
              step={1}
              display={`${fmtBn(vCar, 0)} m/s`}
              accent="sky"
              onChange={setVCar}
            />
            <SliderRow
              label="বৃষ্টির খাড়া বেগ v_r"
              value={vr}
              min={3}
              max={20}
              step={0.5}
              display={`${fmtBn(vr, 1)} m/s`}
              accent="emerald"
              onChange={setVr}
            />
          </div>
        </>
      )}

      {/* ---------- MODE C: Airplane & Crosswind ---------- */}
      {subMode === 'plane' && (
        <>
          <GuidedBanner
            title="বিমান ও ক্রসউইন্ড নেভিগেশন"
            text="পাশের বাতাস বিমানকে সরিয়ে দিতে চায়। বাতাসের উল্টোদিকে সঠিক ক্র্যাব কোণ দিয়ে রানওয়ে সোজাসুজি রাখুন!"
            readouts={[
              {
                label: 'সঠিক ক্র্যাব কোণ',
                value: `${idealCrabDeg > 0 ? '+' : ''}${fmtBn(idealCrabDeg, 1)}°`,
                toneClass: 'text-emerald-700 dark:text-emerald-300',
              },
              {
                label: 'বর্তমান কোণ',
                value: `${crabAngle > 0 ? '+' : ''}${fmtBn(crabAngle, 1)}°`,
                toneClass: 'text-sky-700 dark:text-sky-300',
              },
            ]}
          />
          <StickyCanvasShell title="বিমান ও ক্রসউইন্ড সিমুলেশন">
            <ModeCCanvas vAir={vAir} vCross={vCross} crabAngleDeg={crabAngle} isDark={isDark} />
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setCrabAngle(Number(idealCrabDeg.toFixed(1)))}
                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950"
              >
                সঠিক ক্র্যাব কোণ বসান
              </button>
            </div>
          </StickyCanvasShell>
          <div className="glass-card grid grid-cols-1 gap-3 rounded-2xl p-3.5 sm:grid-cols-3">
            <SliderRow
              label="বিমানের বায়ুবেগ v_air"
              value={vAir}
              min={12}
              max={35}
              step={1}
              display={`${fmtBn(vAir, 0)} m/s`}
              accent="sky"
              onChange={setVAir}
            />
            <SliderRow
              label="ক্রসউইন্ড v_w"
              value={vCross}
              min={-15}
              max={15}
              step={0.5}
              display={`${vCross > 0 ? '+' : ''}${fmtBn(vCross, 1)} m/s`}
              accent="amber"
              onChange={setVCross}
            />
            <SliderRow
              label="ক্র্যাব কোণ θ"
              value={crabAngle}
              min={-50}
              max={50}
              step={0.5}
              display={`${crabAngle > 0 ? '+' : ''}${fmtBn(crabAngle, 1)}°`}
              accent="emerald"
              onChange={setCrabAngle}
            />
          </div>
        </>
      )}
    </div>
  );
}

function SliderRow({ label, value, min, max, step, display, accent, disabled = false, onChange }) {
  const accentMap = {
    sky: 'accent-sky-600 dark:accent-sky-400',
    emerald: 'accent-emerald-600 dark:accent-emerald-400',
    amber: 'accent-amber-500 dark:accent-amber-400',
    rose: 'accent-rose-600 dark:accent-rose-400',
  };
  return (
    <label className="block space-y-1">
      <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
        <span>{label}</span>
        <span className="rounded-md bg-white/80 px-2 py-0.5 font-bold text-slate-900 dark:bg-slate-800 dark:text-white">
          {display}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className={`h-2 w-full cursor-pointer rounded-lg bg-slate-200 disabled:opacity-50 dark:bg-slate-700 ${
          accentMap[accent] || accentMap.sky
        }`}
      />
    </label>
  );
}

// ---------- Tab 2: Derivation ----------
function DerivationTab() {
  const steps = [
    {
      num: '১',
      title: 'বাতাসসহ আপেক্ষিক বেগের মূল সমীকরণ',
      desc: 'বাতাসের বেগ v_w (ডানে ধনাত্মক) এবং ব্যক্তির বেগ v_m (ডানে ধনাত্মক) হলে বৃষ্টির আপেক্ষিক বেগ:',
      latex: '\\vec{v}_{rm} = (\\vec{v}_r + \\vec{v}_w) - \\vec{v}_m = (v_w - v_m)\\hat{i} - v_r\\hat{j}',
    },
    {
      num: '২',
      title: 'আপেক্ষিক বেগের মান',
      desc: 'পিথাগোরাসের সূত্র অনুযায়ী অনুভূত বৃষ্টির মোট বেগ:',
      latex: 'v_{rm} = \\sqrt{v_r^2 + (v_m - v_w)^2}',
    },
    {
      num: '৩',
      title: 'ছাতা হেলানোর সঠিক কোণ (θ)',
      desc: 'উল্লম্ব থেকে সামনের দিকে (ডানে +θ) ছাতা হেলানোর শর্ত:',
      latex: '\\tan\\theta = \\frac{v_m - v_w}{v_r} \\implies \\theta = \\tan^{-1}\\!\\left(\\frac{v_m - v_w}{v_r}\\right)',
    },
  ];

  return (
    <div className="space-y-3 pb-4">
      <div className="glass-card rounded-2xl p-3.5">
        <div className="mb-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
          বৃষ্টি ও বাতাসের আপেক্ষিক বেগ সূত্রাবলি
        </div>
        <div className="overflow-x-auto rounded-xl bg-white/80 px-3 py-2 dark:bg-slate-900/75">
          <FormulaRenderer
            latex={'\\vec{v}_{rm} = \\vec{v}_r + \\vec{v}_w - \\vec{v}_m \\;|\\; \\tan\\theta = \\frac{v_m - v_w}{v_r}'}
            display
          />
        </div>
      </div>

      {steps.map((s) => (
        <div key={s.num} className="glass-card rounded-2xl p-3.5">
          <div className="mb-1.5 flex items-center gap-2">
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-sky-100 text-xs font-bold text-sky-800 dark:bg-sky-500/20 dark:text-sky-200">
              {s.num}
            </span>
            <h4 className="text-xs font-bold text-slate-900 dark:text-white sm:text-sm">
              {s.title}
            </h4>
          </div>
          <p className="mb-2 text-xs leading-relaxed text-slate-700 dark:text-slate-200">{s.desc}</p>
          <div className="overflow-x-auto rounded-xl bg-white/80 px-3 py-2 dark:bg-slate-900/75">
            <FormulaRenderer latex={s.latex} display />
          </div>
        </div>
      ))}
    </div>
  );
}

// ---------- Tab 3: Why & How ----------
function WhyHowTab() {
  const [openIdx, setOpenIdx] = useState(0);
  const items = [
    {
      q: 'দৌড়ালে বৃষ্টি সামনে থেকে তির্যকভাবে লাগে কেন?',
      a: 'স্থির অবস্থায় বৃষ্টি খাড়া নিচে পড়ে। কিন্তু আপনি যখন সামনের দিকে দৌড়ান, তখন আপনার সাপেক্ষে বৃষ্টির একটি বিপরীতমুখী অনুভূমিক বেগ তৈরি হয়—ফলে বৃষ্টি সামনে থেকে মুখের দিকে ঝুঁকে পড়ে।',
    },
    {
      q: 'বাতাস একই বেগে পেছন থেকে বইলে ছাতা কোথায় ধরবেন?',
      a: 'যদি আপনার বেগ ও একই দিকের বাতাসের বেগ সমান হয় (v_m = v_w), তবে আপেক্ষিক অনুভূমিক বেগ শূন্য হয়ে যায়। তখন বৃষ্টি ঠিক মাথার ওপর দিয়ে খাড়া পড়তে দেখা যাবে এবং ছাতা সোজা (০°) ধরলেই চলবে!',
    },
    {
      q: 'চলন্ত গাড়ির পেছনের কাচ শুকনো থাকে কেন?',
      a: 'গাড়ি দ্রুত চলার সময় বৃষ্টির ফোঁটাগুলো পেছনের দিকে তির্যকভাবে নেমে আসে; ফলে গাড়ির ছাদের ঠিক পেছনে একটি ‘বৃষ্টির ছায়া’ তৈরি হয় যেখানে ফোঁটাগুলো পৌঁছাতে পারে না।',
    },
    {
      q: 'পাইলটরা ঝড়ো বাতাসে বিমান বাঁকা করে নামান কেন?',
      a: 'পাশের বাতাসের (ক্রসউইন্ড) ধাক্কা কাটানোর জন্য বিমানকে বাতাসের উল্টোদিকে নির্দিষ্ট ক্র্যাব কোণে ঘুরিয়ে রাখতে হয় যাতে মাটির সাপেক্ষে বিমানের প্রকৃত পথ ঠিক রানওয়ের মাঝবরাবর থাকে।',
    },
  ];

  return (
    <div className="space-y-2.5 pb-4">
      <div className="glass-card rounded-2xl p-4">
        <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
          কেন এবং কীভাবে কাজ করে?
        </h3>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
          প্রতিটি প্রশ্নে ট্যাপ করে সহজ বাংলায় ব্যাখ্যা পড়ুন।
        </p>
      </div>
      {items.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div key={item.q} className="glass-card overflow-hidden rounded-2xl">
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? -1 : idx)}
              aria-expanded={isOpen}
              className="flex min-h-[50px] w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs font-bold text-slate-900 hover:bg-white/50 dark:text-white dark:hover:bg-white/5 sm:text-sm"
            >
              <span>{item.q}</span>
              {isOpen ? (
                <ChevronDown className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
              ) : (
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-300" />
              )}
            </button>
            {isOpen && (
              <div className="border-t border-slate-200/70 px-4 py-3 text-xs leading-relaxed text-slate-700 dark:border-white/10 dark:text-slate-200">
                {item.a}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ---------- Tab 4: Practical Table + Theme-Aware SVG Graph ----------
function PracticalTab() {
  const isDark = useIsDarkMode();
  const [vr, setVr] = useState(10);
  const [vm, setVm] = useState(6);
  const [rows, setRows] = useState(() =>
    [
      { vr: 10, vm: -5 },
      { vr: 10, vm: 0 },
      { vr: 10, vm: 5 },
      { vr: 10, vm: 10 },
    ].map((item, idx) => ({
      id: idx + 1,
      ...item,
      ...calcRainPhysics(item.vr, item.vm, 0),
    }))
  );

  const cur = calcRainPhysics(vr, vm, 0);

  const addReading = () => {
    setRows((prev) =>
      [...prev.filter((r) => !(r.vr === vr && r.vm === vm)), { id: Date.now(), vr, vm, ...cur }].sort(
        (a, b) => a.vm - b.vm
      )
    );
  };

  const svgW = 520;
  const svgH = 250;
  const padL = 52;
  const padR = 22;
  const padT = 22;
  const padB = 46;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const mapX = (x) => padL + ((x + 15) / 30) * plotW;
  const mapY = (y) => padT + plotH - ((y + 60) / 120) * plotH;

  const theoryPts = Array.from({ length: 61 }, (_, i) => {
    const m = -15 + i * 0.5;
    const th = calcRainPhysics(vr, m, 0).idealAngleDeg;
    return `${mapX(m).toFixed(1)},${mapY(Math.max(-60, Math.min(60, th))).toFixed(1)}`;
  }).join(' ');

  const axisColor = isDark ? '#cbd5e1' : '#334155';
  const gridColor = isDark ? '#334155' : '#cbd5e1';
  const labelColor = isDark ? '#e2e8f0' : '#1e293b';
  const mutedColor = isDark ? '#94a3b8' : '#475569';

  return (
    <div className="space-y-3.5 pb-4">
      <div className="glass-card rounded-2xl p-3.5">
        <PracticalStepHeader
          step={1}
          title="v_m ও v_r বদলে সঠিক কোণ θ ও v_rm রেকর্ড করুন"
          hint={`বর্তমান: θ = ${fmtBn(cur.idealAngleDeg, 1)}°, v_rm = ${fmtBn(cur.vrm, 2)} m/s`}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <SliderRow
            label="বৃষ্টির বেগ v_r"
            value={vr}
            min={4}
            max={20}
            step={1}
            display={`${fmtBn(vr, 0)} m/s`}
            accent="sky"
            onChange={setVr}
          />
          <SliderRow
            label="ব্যক্তির বেগ v_m"
            value={vm}
            min={-15}
            max={15}
            step={1}
            display={`${vm > 0 ? '+' : ''}${fmtBn(vm, 0)} m/s`}
            accent="emerald"
            onChange={setVm}
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={addReading}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-sky-700"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>রিডিং নিন</span>
          </button>
          <button
            type="button"
            onClick={() => setRows([])}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 dark:border-rose-900/60 dark:bg-rose-500/10 dark:text-rose-300"
          >
            সব মুছুন
          </button>
        </div>
      </div>

      <div className="glass-card rounded-2xl p-3.5">
        <PracticalStepHeader
          step={2}
          title="পর্যবেক্ষণ ছক"
          hint={`মোট ${toBengaliNumber(rows.length)}টি রিডিং`}
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[310px] text-center text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300">
                <th className="py-2 font-bold">v_m (m/s)</th>
                <th className="py-2 font-bold">v_r (m/s)</th>
                <th className="py-2 font-bold">কোণ θ (°)</th>
                <th className="py-2 font-bold">v_rm (m/s)</th>
                <th className="py-2 font-bold">মুছুন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
              {rows.map((r) => (
                <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                  <td className="py-2 font-bold text-emerald-700 dark:text-emerald-300">
                    {r.vm > 0 ? '+' : ''}
                    {fmtBn(r.vm, 0)}
                  </td>
                  <td className="py-2 text-sky-700 dark:text-sky-300">{fmtBn(r.vr, 0)}</td>
                  <td className="py-2 font-bold text-amber-700 dark:text-amber-300">
                    {r.idealAngleDeg > 0 ? '+' : ''}
                    {fmtBn(r.idealAngleDeg, 1)}°
                  </td>
                  <td className="py-2 font-bold text-rose-700 dark:text-rose-300">
                    {fmtBn(r.vrm, 2)}
                  </td>
                  <td className="py-2">
                    <button
                      type="button"
                      aria-label="রিডিং মুছুন"
                      onClick={() => setRows((p) => p.filter((item) => item.id !== r.id))}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:text-rose-600 dark:text-slate-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="glass-card rounded-2xl p-3.5">
        <PracticalStepHeader
          step={3}
          title="ব্যক্তির বেগ v_m বনাম ছাতার কোণ θ লেখচিত্র"
          hint={`স্থির v_r = ${fmtBn(vr, 0)} m/s-এর তাত্ত্বিক বক্ররেখা`}
        />
        <div className="mt-2 overflow-hidden rounded-xl border border-slate-200/80 bg-white/85 p-2 dark:border-slate-700/80 dark:bg-slate-900/90">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="h-auto w-full"
            role="img"
            aria-label="ব্যক্তির বেগ বনাম ছাতার কোণ লেখচিত্র"
          >
            {[-60, -30, 0, 30, 60].map((deg) => (
              <g key={`gy-${deg}`}>
                <line
                  x1={padL}
                  y1={mapY(deg)}
                  x2={padL + plotW}
                  y2={mapY(deg)}
                  stroke={deg === 0 ? axisColor : gridColor}
                  strokeWidth={deg === 0 ? 1.5 : 1}
                  strokeDasharray={deg === 0 ? undefined : '4 4'}
                />
                <text
                  x={padL - 8}
                  y={mapY(deg) + 4}
                  textAnchor="end"
                  fontSize="10.5"
                  fontWeight="600"
                  fill={mutedColor}
                >
                  {deg > 0 ? `+${toBengaliNumber(deg)}` : toBengaliNumber(deg)}°
                </text>
              </g>
            ))}

            {[-15, -10, -5, 0, 5, 10, 15].map((m) => (
              <g key={`gx-${m}`}>
                <line
                  x1={mapX(m)}
                  y1={padT}
                  x2={mapX(m)}
                  y2={padT + plotH}
                  stroke={m === 0 ? axisColor : gridColor}
                  strokeWidth={m === 0 ? 1.5 : 1}
                  strokeDasharray={m === 0 ? undefined : '4 4'}
                />
                <text
                  x={mapX(m)}
                  y={padT + plotH + 17}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="600"
                  fill={mutedColor}
                >
                  {m > 0 ? `+${toBengaliNumber(m)}` : toBengaliNumber(m)}
                </text>
              </g>
            ))}

            <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke={axisColor} strokeWidth="2" />
            <line
              x1={padL}
              y1={padT + plotH}
              x2={padL + plotW}
              y2={padT + plotH}
              stroke={axisColor}
              strokeWidth="2"
            />

            <polyline
              fill="none"
              stroke={isDark ? '#34d399' : '#059669'}
              strokeWidth="3"
              strokeLinejoin="round"
              points={theoryPts}
            />

            {rows.map((r) => (
              <circle
                key={r.id}
                cx={mapX(r.vm)}
                cy={mapY(Math.max(-60, Math.min(60, r.idealAngleDeg)))}
                r="4.8"
                fill="#f43f5e"
                stroke={isDark ? '#0f172a' : '#ffffff'}
                strokeWidth="1.8"
              />
            ))}

            <circle
              cx={mapX(vm)}
              cy={mapY(Math.max(-60, Math.min(60, cur.idealAngleDeg)))}
              r="5.5"
              fill={isDark ? '#fbbf24' : '#d97706'}
              stroke={isDark ? '#0f172a' : '#ffffff'}
              strokeWidth="2"
            />

            <text
              x={padL + plotW / 2}
              y={svgH - 8}
              textAnchor="middle"
              fontSize="12"
              fontWeight="700"
              fill={labelColor}
            >
              ব্যক্তির বেগ v_m (m/s)
            </text>
            <text
              x={15}
              y={padT + plotH / 2}
              textAnchor="middle"
              fontSize="12"
              fontWeight="700"
              fill={labelColor}
              transform={`rotate(-90 15 ${padT + plotH / 2})`}
            >
              ছাতার কোণ θ (ডিগ্রি)
            </text>
          </svg>
        </div>
      </div>
    </div>
  );
}

// ---------- Tab 5: Real-World Applications ----------
function ApplicationTab() {
  const apps = [
    {
      icon: Car,
      title: 'বৃষ্টিতে সাইক্লিং ও মোটরবাইক',
      tag: 'আপেক্ষিক বেগ',
      latex: 'v_{rm} = \\sqrt{v_r^2 + v_m^2}',
      accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'বাইক বা সাইকেল দ্রুত চালালে বৃষ্টির আপেক্ষিক বেগ ও আঘাতের কোণ তীব্র হয়, যা হেলমেট ভাইজর ও উইন্ডস্ক্রিন ডিজাইনে বিবেচনা করা হয়।',
    },
    {
      icon: Wind,
      title: 'গাড়ির ওয়াইপার ডিজাইন',
      tag: 'উইন্ডশিল্ড পদার্থবিজ্ঞান',
      latex: '\\tan\\theta = \\frac{v_{\\text{car}}}{v_r}',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'গাড়ির গতির সাথে বৃষ্টির তির্যক আঘাতের কারণে সামনের কাচের ওয়াইপার দ্রুত চালাতে হয়, কিন্তু পেছনের কাচ বৃষ্টির ছায়ায় থাকে।',
    },
    {
      icon: Compass,
      title: 'বিমান চলাচল ও অবতরণ',
      tag: 'ক্রসউইন্ড নেভিগেশন',
      latex: '\\sin\\theta = -\\frac{v_w}{v_{\\text{air}}}',
      accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      desc: 'ঝড়ো বাতাসে বিমান অবতরণের সময় পাশের বাতাসের বেগ হিসাব করে নির্দিষ্ট ক্র্যাব কোণে বিমান রানওয়েতে নামানো হয়।',
    },
  ];

  return (
    <div className="grid gap-3 pb-4 md:grid-cols-3">
      {apps.map((app) => {
        const Icon = app.icon;
        return (
          <div key={app.title} className="glass-card flex flex-col rounded-2xl p-4">
            <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${app.accent}`}>
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-3 text-[11px] font-bold text-slate-600 dark:text-slate-300">
              {app.tag}
            </p>
            <h3 className="mt-0.5 text-sm font-extrabold text-slate-900 dark:text-white">
              {app.title}
            </h3>
            <div className="my-2 overflow-x-auto rounded-lg bg-white/80 px-2 py-1.5 dark:bg-slate-900/75">
              <FormulaRenderer latex={app.latex} display />
            </div>
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">{app.desc}</p>
          </div>
        );
      })}
    </div>
  );
}

export function RainUmbrellaLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
