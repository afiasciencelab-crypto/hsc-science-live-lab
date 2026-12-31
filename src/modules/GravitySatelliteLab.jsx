import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  CloudSun,
  Navigation,
  Orbit,
  Pause,
  Play,
  Plus,
  Radio,
  Rocket,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { toBengaliNumber } from '../data/subjects';

const G = 6.674e-11; // N·m²/kg²
const M_EARTH = 5.972e24; // kg
const R_EARTH_KM = 6371; // km
const R_EARTH_M = R_EARTH_KM * 1000;
const MU = G * M_EARTH; // m³/s²
const GEO_ALT_KM = 35786; // km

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

function computeOrbitMetrics(altitudeKm) {
  const rKm = R_EARTH_KM + altitudeKm;
  const rM = rKm * 1000;
  const vOrbitalKmS = Math.sqrt(MU / rM) / 1000;
  const vEscapeKmS = Math.sqrt((2 * MU) / rM) / 1000;
  const periodSec = 2 * Math.PI * Math.sqrt((rM * rM * rM) / MU);
  const periodMin = periodSec / 60;
  const periodHr = periodSec / 3600;
  return { rKm, rM, vOrbitalKmS, vEscapeKmS, periodSec, periodMin, periodHr };
}

function classifyLaunch(vKmS, altitudeKm) {
  const { rM, vOrbitalKmS, vEscapeKmS } = computeOrbitMetrics(altitudeKm);
  const vM = vKmS * 1000;
  // Specific orbital energy: ε = v²/2 - μ/r
  const eps = 0.5 * vM * vM - MU / rM;
  if (vKmS >= vEscapeKmS - 0.02 || eps >= 0) {
    return {
      key: 'escape',
      label: 'পৃথিবীর অভিকর্ষ ছেড়ে মুক্তিপ্রাপ্ত!',
      tone: 'amber',
    };
  }
  const semiMajor = -MU / (2 * eps);
  const angularMom = rM * vM;
  const eSq = Math.max(0, 1 + (2 * eps * angularMom * angularMom) / (MU * MU));
  const ecc = Math.sqrt(eSq);
  const perigee = semiMajor * (1 - ecc);

  if (perigee < R_EARTH_M) {
    return {
      key: 'crash',
      label: 'বেগ কম — পৃথিবীতে ভূপাতিত হবে!',
      tone: 'rose',
    };
  }
  if (Math.abs(vKmS - vOrbitalKmS) <= 0.12 && ecc < 0.04) {
    return {
      key: 'circular',
      label: 'স্থিতিশীল বৃত্তাকার কক্ষপথ',
      tone: 'emerald',
    };
  }
  return {
    key: 'elliptical',
    label: 'উপবৃত্তাকার কক্ষপথ (কেপলারীয়)',
    tone: 'sky',
  };
}

/**
 * RK4 integrator for 2-body Newtonian gravity in meters & seconds.
 */
function gravityRK4Step(state, dt) {
  const accel = (x, y) => {
    const r2 = x * x + y * y;
    const r = Math.sqrt(r2);
    const inv = -MU / (r2 * r);
    return { ax: inv * x, ay: inv * y };
  };

  const { x, y, vx, vy } = state;
  const a1 = accel(x, y);

  const x2 = x + 0.5 * dt * vx;
  const y2 = y + 0.5 * dt * vy;
  const vx2 = vx + 0.5 * dt * a1.ax;
  const vy2 = vy + 0.5 * dt * a1.ay;
  const a2 = accel(x2, y2);

  const x3 = x + 0.5 * dt * vx2;
  const y3 = y + 0.5 * dt * vy2;
  const vx3 = vx + 0.5 * dt * a2.ax;
  const vy3 = vy + 0.5 * dt * a2.ay;
  const a3 = accel(x3, y3);

  const x4 = x + dt * vx3;
  const y4 = y + dt * vy3;
  const vx4 = vx + dt * a3.ax;
  const vy4 = vy + dt * a3.ay;
  const a4 = accel(x4, y4);

  return {
    x: x + (dt / 6) * (vx + 2 * vx2 + 2 * vx3 + vx4),
    y: y + (dt / 6) * (vy + 2 * vy2 + 2 * vy3 + vy4),
    vx: vx + (dt / 6) * (a1.ax + 2 * a2.ax + 2 * a3.ax + a4.ax),
    vy: vy + (dt / 6) * (a1.ay + 2 * a2.ay + 2 * a3.ay + a4.ay),
  };
}

function formatPeriodBn(periodSec) {
  const mins = periodSec / 60;
  if (mins < 120) {
    return `${toBengaliNumber(formatNum(mins, 1))} মিনিট`;
  }
  const hrs = periodSec / 3600;
  return `${toBengaliNumber(formatNum(hrs, 2))} ঘণ্টা`;
}

// Deterministic pseudo-random stars so they don't flicker on redraw
const STARS = Array.from({ length: 64 }, (_, i) => ({
  u: ((i * 73.13) % 100) / 100,
  v: ((i * 41.77 + 17) % 100) / 100,
  r: 0.7 + ((i * 19) % 10) * 0.11,
  a: 0.25 + ((i * 29) % 10) * 0.06,
}));

function SimulationTab() {
  const isDark = useIsDarkMode();
  const canvasRef = useRef(null);
  const wrapperRef = useRef(null);

  const [altitudeKm, setAltitudeKm] = useState(1200);
  const [launchSpeedKmS, setLaunchSpeedKmS] = useState(7.3);
  const [isRunning, setIsRunning] = useState(false);
  const [flightStatus, setFlightStatus] = useState('ready'); // ready | flying | crashed | escaped
  const [liveSpeedKmS, setLiveSpeedKmS] = useState(7.3);
  const [liveAltKm, setLiveAltKm] = useState(1200);

  const metrics = useMemo(() => computeOrbitMetrics(altitudeKm), [altitudeKm]);
  const prediction = useMemo(
    () => classifyLaunch(launchSpeedKmS, altitudeKm),
    [launchSpeedKmS, altitudeKm]
  );

  const simRef = useRef({
    x: 0,
    y: -(R_EARTH_M + 1200 * 1000),
    vx: 7.3 * 1000,
    vy: 0,
    trail: [],
    earthRot: 0,
    running: false,
    status: 'ready',
    altitudeKm: 1200,
    launchSpeedKmS: 7.3,
    isDark: false,
    lastUiTs: 0,
    impactFlash: 0,
    maxDistReached: R_EARTH_M + 1200 * 1000,
  });

  simRef.current.isDark = isDark;
  simRef.current.altitudeKm = altitudeKm;
  simRef.current.launchSpeedKmS = launchSpeedKmS;

  const resetToLaunch = (nextAlt = altitudeKm, nextV = launchSpeedKmS, autoStart = false) => {
    const r0 = (R_EARTH_KM + nextAlt) * 1000;
    simRef.current.x = 0;
    simRef.current.y = -r0;
    simRef.current.vx = nextV * 1000;
    simRef.current.vy = 0;
    simRef.current.trail = [{ x: 0, y: -r0 }];
    simRef.current.running = autoStart;
    simRef.current.status = autoStart ? 'flying' : 'ready';
    simRef.current.impactFlash = 0;
    simRef.current.maxDistReached = r0;
    setIsRunning(autoStart);
    setFlightStatus(autoStart ? 'flying' : 'ready');
    setLiveSpeedKmS(nextV);
    setLiveAltKm(nextAlt);
  };

  const handleAltitudeChange = (val) => {
    setAltitudeKm(val);
    resetToLaunch(val, launchSpeedKmS, false);
  };

  const handleSpeedChange = (val) => {
    setLaunchSpeedKmS(val);
    resetToLaunch(altitudeKm, val, false);
  };

  const handleGeostationaryPreset = () => {
    const geoMetrics = computeOrbitMetrics(GEO_ALT_KM);
    const vGeo = Number(geoMetrics.vOrbitalKmS.toFixed(2));
    setAltitudeKm(GEO_ALT_KM);
    setLaunchSpeedKmS(vGeo);
    resetToLaunch(GEO_ALT_KM, vGeo, true);
  };

  const handleFireOrToggle = () => {
    if (flightStatus === 'crashed' || flightStatus === 'escaped') {
      resetToLaunch(altitudeKm, launchSpeedKmS, true);
      return;
    }
    if (flightStatus === 'ready') {
      resetToLaunch(altitudeKm, launchSpeedKmS, true);
      return;
    }
    const next = !isRunning;
    simRef.current.running = next;
    setIsRunning(next);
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
      const nextHeight = nextWidth < 520 ? 340 : 410;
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
      const rawDt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;
      const st = simRef.current;

      const r0 = (R_EARTH_KM + st.altitudeKm) * 1000;
      const periodSec = 2 * Math.PI * Math.sqrt((r0 * r0 * r0) / MU);
      // Scale simulation speed so 1 circular orbit takes ~11 real seconds
      const timeScale = periodSec / 11;

      if (st.running && rawDt > 0 && st.status === 'flying') {
        const simDt = rawDt * timeScale;
        const subSteps = 12;
        const hStep = simDt / subSteps;

        for (let i = 0; i < subSteps; i++) {
          const next = gravityRK4Step(st, hStep);
          st.x = next.x;
          st.y = next.y;
          st.vx = next.vx;
          st.vy = next.vy;

          const dist = Math.hypot(st.x, st.y);
          if (dist > st.maxDistReached) st.maxDistReached = dist;

          if (dist <= R_EARTH_M) {
            const ang = Math.atan2(st.y, st.x);
            st.x = R_EARTH_M * Math.cos(ang);
            st.y = R_EARTH_M * Math.sin(ang);
            st.running = false;
            st.status = 'crashed';
            st.impactFlash = 1.0;
            setIsRunning(false);
            setFlightStatus('crashed');
            break;
          }

          if (dist > Math.max(r0 * 3.8, R_EARTH_M * 12)) {
            st.running = false;
            st.status = 'escaped';
            setIsRunning(false);
            setFlightStatus('escaped');
            break;
          }
        }

        // Rotate Earth at its real sidereal speed (24h per revolution)
        st.earthRot += (simDt / 86164) * Math.PI * 2;

        // Append trail point
        const lastPt = st.trail[st.trail.length - 1];
        if (!lastPt || Math.hypot(st.x - lastPt.x, st.y - lastPt.y) > r0 * 0.03) {
          st.trail.push({ x: st.x, y: st.y });
          if (st.trail.length > 260) st.trail.shift();
        }
      } else if (st.impactFlash > 0) {
        st.impactFlash = Math.max(0, st.impactFlash - rawDt * 1.4);
      }

      const curDist = Math.hypot(st.x, st.y);
      const curSpeedKmS = Math.hypot(st.vx, st.vy) / 1000;
      if (ts - st.lastUiTs > 60) {
        st.lastUiTs = ts;
        setLiveSpeedKmS(curSpeedKmS);
        setLiveAltKm(Math.max(0, (curDist - R_EARTH_M) / 1000));
      }

      // Compute dynamic viewport scale in meters -> pixels
      const minDim = Math.min(width, height);
      const viewRadiusM = Math.max(r0 * 1.55, R_EARTH_M * 2.15, Math.min(st.maxDistReached * 1.12, r0 * 2.8));
      const scale = (minDim * 0.45) / viewRadiusM;

      const cx = width / 2;
      const cy = height / 2;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Background space gradient
      const bg = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(width, height) * 0.7);
      if (st.isDark) {
        bg.addColorStop(0, '#0f1f3d');
        bg.addColorStop(1, '#040814');
      } else {
        bg.addColorStop(0, '#1e3a5f');
        bg.addColorStop(1, '#0f172a');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Stars
      for (let i = 0; i < STARS.length; i++) {
        const star = STARS[i];
        ctx.fillStyle = `rgba(226, 232, 240, ${star.a})`;
        ctx.beginPath();
        ctx.arc(star.u * width, star.v * height, star.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Reference circular orbit ring for chosen h
      ctx.save();
      ctx.setLineDash([5, 6]);
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.28)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(cx, cy, r0 * scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Earth atmosphere halo
      const earthPx = Math.max(20, R_EARTH_M * scale);
      const halo = ctx.createRadialGradient(cx, cy, earthPx * 0.85, cx, cy, earthPx * 1.38);
      halo.addColorStop(0, 'rgba(56, 189, 248, 0.35)');
      halo.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, earthPx * 1.38, 0, Math.PI * 2);
      ctx.fill();

      // Earth sphere
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, earthPx, 0, Math.PI * 2);
      ctx.clip();

      const ocean = ctx.createRadialGradient(
        cx - earthPx * 0.28,
        cy - earthPx * 0.28,
        earthPx * 0.1,
        cx,
        cy,
        earthPx
      );
      ocean.addColorStop(0, '#38bdf8');
      ocean.addColorStop(0.55, '#0284c7');
      ocean.addColorStop(1, '#0c4a6e');
      ctx.fillStyle = ocean;
      ctx.fillRect(cx - earthPx, cy - earthPx, earthPx * 2, earthPx * 2);

      // Stylized rotating continents + longitude marker (so geostationary sync is visible!)
      ctx.translate(cx, cy);
      ctx.rotate(st.earthRot);
      ctx.fillStyle = '#22c55e';
      ctx.globalAlpha = 0.72;
      const blobs = [
        { a: -0.9, r: 0.42, rx: 0.34, ry: 0.2 },
        { a: 0.7, r: 0.38, rx: 0.28, ry: 0.18 },
        { a: 2.4, r: 0.52, rx: 0.3, ry: 0.16 },
        { a: -2.1, r: 0.25, rx: 0.22, ry: 0.14 },
      ];
      blobs.forEach((b) => {
        ctx.beginPath();
        ctx.ellipse(
          Math.cos(b.a) * earthPx * b.r,
          Math.sin(b.a) * earthPx * b.r,
          earthPx * b.rx,
          earthPx * b.ry,
          b.a,
          0,
          Math.PI * 2
        );
        ctx.fill();
      });

      // Fixed ground station meridian line (red beacon) right under launch point at t=0
      ctx.globalAlpha = 0.95;
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.7)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -earthPx);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(0, -earthPx + 2.5, Math.max(2.5, earthPx * 0.08), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Earth crisp rim
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.75)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, earthPx, 0, Math.PI * 2);
      ctx.stroke();

      // Trajectory trail
      if (st.trail.length > 1) {
        ctx.save();
        for (let i = 1; i < st.trail.length; i++) {
          const p0 = st.trail[i - 1];
          const p1 = st.trail[i];
          const alpha = i / st.trail.length;
          ctx.strokeStyle =
            st.status === 'crashed'
              ? `rgba(244, 63, 94, ${alpha * 0.9})`
              : st.status === 'escaped'
              ? `rgba(251, 191, 36, ${alpha * 0.95})`
              : `rgba(52, 211, 153, ${alpha * 0.9})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(cx + p0.x * scale, cy + p0.y * scale);
          ctx.lineTo(cx + p1.x * scale, cy + p1.y * scale);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Satellite screen coords
      const sx = cx + st.x * scale;
      const sy = cy + st.y * scale;

      // Velocity tangent vector
      const vLen = Math.hypot(st.vx, st.vy);
      if (vLen > 0 && st.status !== 'crashed') {
        const ux = st.vx / vLen;
        const uy = st.vy / vLen;
        const arrowPx = Math.min(48, Math.max(18, (vLen / 1000) * 3.8));
        ctx.save();
        ctx.strokeStyle = '#fbbf24';
        ctx.fillStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + ux * arrowPx, sy + uy * arrowPx);
        ctx.stroke();
        const ang = Math.atan2(uy, ux);
        ctx.beginPath();
        ctx.moveTo(sx + ux * arrowPx, sy + uy * arrowPx);
        ctx.lineTo(
          sx + ux * arrowPx - 7 * Math.cos(ang - Math.PI / 6),
          sy + uy * arrowPx - 7 * Math.sin(ang - Math.PI / 6)
        );
        ctx.lineTo(
          sx + ux * arrowPx - 7 * Math.cos(ang + Math.PI / 6),
          sy + uy * arrowPx - 7 * Math.sin(ang + Math.PI / 6)
        );
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Impact ring when crashed
      if (st.impactFlash > 0) {
        ctx.save();
        ctx.strokeStyle = `rgba(244, 63, 94, ${st.impactFlash})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sx, sy, (1.1 - st.impactFlash) * 36 + 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Draw satellite body with solar wings
      ctx.save();
      ctx.translate(sx, sy);
      const satAngle = Math.atan2(st.y, st.x) + Math.PI / 2;
      ctx.rotate(satAngle);
      // Solar panels
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-15, -3, 10, 6);
      ctx.fillRect(5, -3, 10, 6);
      ctx.strokeStyle = '#0c4a6e';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(-15, -3, 10, 6);
      ctx.strokeRect(5, -3, 10, 6);
      // Main bus
      ctx.fillStyle = st.status === 'crashed' ? '#f43f5e' : '#f8fafc';
      ctx.fillRect(-5, -5, 10, 10);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1;
      ctx.strokeRect(-5, -5, 10, 10);
      ctx.restore();

      // Earth label
      ctx.fillStyle = 'rgba(248, 250, 252, 0.9)';
      ctx.font = '600 11px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('পৃথিবী', cx, cy + earthPx + 15);

      // Top-left status badge inside canvas
      ctx.save();
      const statusText =
        st.status === 'crashed'
          ? 'ভূপাতিত হয়েছে!'
          : st.status === 'escaped'
          ? 'মুক্তিপ্রাপ্ত!'
          : st.status === 'flying'
          ? st.running
            ? 'কক্ষপথে সচল'
            : 'বিরতিতে'
          : 'উৎক্ষেপণের জন্য প্রস্তুত';
      ctx.font = '600 11px "Hind Siliguri", sans-serif';
      const tw = ctx.measureText(statusText).width + 18;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(12, 12, tw, 24, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle =
        st.status === 'crashed'
          ? '#fda4af'
          : st.status === 'escaped'
          ? '#fde68a'
          : '#86efac';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(statusText, 21, 24.5);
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

  const badgeToneClass =
    prediction.tone === 'emerald'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/35 dark:text-emerald-300'
      : prediction.tone === 'amber'
      ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/35 dark:text-amber-300'
      : prediction.tone === 'rose'
      ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/35 dark:text-rose-300'
      : 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800/60 dark:bg-sky-950/35 dark:text-sky-300';

  return (
    <div className="space-y-4">
      <GuidedBanner text="উৎক্ষেপণ বেগ (v) ও উচ্চতা (h) নির্ধারণ করে “উৎক্ষেপণ করুন” চাপুন — ১১.২ km/s বেগে উপগ্রহ পৃথিবী ছেড়ে চলে যাবে।" />
      {/* Top Action Bar */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={handleGeostationaryPreset}
          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2 text-sm font-semibold text-sky-800 transition-colors hover:bg-sky-100 cursor-pointer dark:border-sky-800/60 dark:bg-sky-950/40 dark:text-sky-300 dark:hover:bg-sky-900/50"
        >
          <Orbit className="h-4 w-4" />
          ভূ-স্থির কক্ষপথ (Geostationary)
        </button>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleFireOrToggle}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 cursor-pointer dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
          >
            {flightStatus === 'flying' && isRunning ? (
              <>
                <Pause className="h-4 w-4" />
                বিরতি
              </>
            ) : flightStatus === 'flying' ? (
              <>
                <Play className="h-4 w-4" />
                চালু করুন
              </>
            ) : (
              <>
                <Rocket className="h-4 w-4" />
                উৎক্ষেপণ করুন
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => resetToLaunch(altitudeKm, launchSpeedKmS, false)}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <RotateCcw className="h-4 w-4" />
            রিসেট
          </button>
        </div>
      </div>

      {/* Canvas */}
      <div
        ref={wrapperRef}
        className="w-full overflow-hidden rounded-xl border border-slate-700 bg-slate-950"
      >
        <canvas ref={canvasRef} className="block w-full" aria-label="পৃথিবী ও কৃত্রিম উপগ্রহের কক্ষপথ সিমুলেশন" />
      </div>

      {/* Trajectory Prediction Strip */}
      <div className={`rounded-xl border px-3.5 py-2.5 text-sm font-medium ${badgeToneClass}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>পূর্বাভাস: {prediction.label}</span>
          <span className="font-mono text-xs tabular-nums">
            বর্তমান বেগ: {toBengaliNumber(formatNum(liveSpeedKmS, 2))} km/s • উচ্চতা:{' '}
            {toBengaliNumber(formatNum(liveAltKm, 0))} km
          </span>
        </div>
      </div>

      {/* Digital Readouts */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/80">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            কক্ষীয় বেগ (v<sub>orbital</sub>)
          </div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
            {toBengaliNumber(formatNum(metrics.vOrbitalKmS, 2))}{' '}
            <span className="text-xs font-normal">km/s</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/80">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            মুক্তিবেগ (v<sub>escape</sub>)
          </div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-amber-700 dark:text-amber-400">
            {toBengaliNumber(formatNum(metrics.vEscapeKmS, 2))}{' '}
            <span className="text-xs font-normal">km/s</span>
          </div>
          <div className="text-[11px] text-slate-400">ভূপৃষ্ঠে: ১১.১৯ km/s</div>
        </div>

        <div className="col-span-2 rounded-xl border border-slate-200 bg-white p-3 sm:col-span-1 dark:border-slate-700 dark:bg-slate-800/80">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            আবর্তনকাল / পর্যায়কাল (T)
          </div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-blue-700 dark:text-sky-400">
            {formatPeriodBn(metrics.periodSec)}
          </div>
        </div>
      </div>

      {/* Sliders */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800/70">
          <div className="mb-2 flex items-center justify-between">
            <label htmlFor="sat-speed" className="text-sm font-medium text-slate-700 dark:text-slate-200">
              উৎক্ষেপণ বেগ (v)
            </label>
            <span className="font-mono text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
              {toBengaliNumber(formatNum(launchSpeedKmS, 2))} km/s
            </span>
          </div>
          <input
            id="sat-speed"
            type="range"
            min="3.0"
            max="12.5"
            step="0.05"
            value={launchSpeedKmS}
            onChange={(e) => handleSpeedChange(Number(e.target.value))}
            className="h-2 w-full cursor-pointer accent-emerald-600 dark:accent-emerald-400"
          />
          <div className="mt-1 flex justify-between font-mono text-[11px] text-slate-400">
            <span>3.0 km/s</span>
            <span>~11.2 মুক্তি</span>
            <span>12.5 km/s</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800/70">
          <div className="mb-2 flex items-center justify-between">
            <label htmlFor="sat-alt" className="text-sm font-medium text-slate-700 dark:text-slate-200">
              ভূপৃষ্ঠ থেকে উচ্চতা (h)
            </label>
            <span className="font-mono text-sm font-bold tabular-nums text-blue-700 dark:text-sky-400">
              {toBengaliNumber(altitudeKm)} km
            </span>
          </div>
          <input
            id="sat-alt"
            type="range"
            min="200"
            max="36000"
            step="100"
            value={altitudeKm}
            onChange={(e) => handleAltitudeChange(Number(e.target.value))}
            className="h-2 w-full cursor-pointer accent-blue-600 dark:accent-sky-400"
          />
          <div className="mt-1 flex justify-between font-mono text-[11px] text-slate-400">
            <span>200 km</span>
            <span>GEO 35,786 km</span>
            <span>36,000 km</span>
          </div>
        </div>
      </div>
    </div>
  );
}

const GRAVITY_DERIVATION = [
  {
    title: 'ধাপ ১: মহাকর্ষীয় বিভব শক্তি ও গতিশক্তি',
    formula: 'E<sub>p</sub> = −GMm / R   |   E<sub>k</sub> = ½mv<sub>e</sub><sup>2</sup>',
    explanation:
      'M ভরের ও R ব্যাসার্ধের পৃথিবীর পৃষ্ঠে থাকা m ভরের একটি বস্তুর মহাকর্ষীয় বিভব শক্তি ঋণাত্মক (−GMm/R)। একে vₑ বেগে উপরে ছুড়লে এর গতিশক্তি হবে ½mvₑ²।',
  },
  {
    title: 'ধাপ ২: অসীমে পাঠানোর শর্ত ও মুক্তিবেগ',
    formula: '½mv<sub>e</sub><sup>2</sup> − GMm / R = 0  ⇒  v<sub>e</sub> = √(2GM / R)',
    explanation:
      'পৃথিবীর আকর্ষণ কাটিয়ে অসীমে পৌঁছাতে হলে মোট যান্ত্রিক শক্তি ন্যূনতম শূন্য হতে হবে। উভয় পক্ষ থেকে বস্তুর ভর m বাদ দিলে মুক্তিবেগ vₑ = √(2GM/R) পাওয়া যায়।',
  },
  {
    title: 'ধাপ ৩: অভিকর্ষজ ত্বরণের মাধ্যমে মুক্তিবেগ',
    formula: 'g = GM / R<sup>2</sup>  ⇒  v<sub>e</sub> = √(2gR) ≈ 11.19 km/s',
    explanation:
      'ভূপৃষ্ঠে GM = gR² বসালে পাই vₑ = √(2gR)। পৃথিবীর জন্য g = 9.8 m/s² ও R = 6.371×10⁶ m বসালে মুক্তিবেগের মান প্রায় 11.19 km/s পাওয়া যায়।',
  },
  {
    title: 'ধাপ ৪: কৃত্রিম উপগ্রহের কক্ষীয় বেগ',
    formula: 'mv<sup>2</sup> / (R + h) = GMm / (R + h)<sup>2</sup>  ⇒  v = √(GM / (R + h))',
    explanation:
      'ভূপৃষ্ঠ থেকে h উচ্চতায় আবর্তনের জন্য প্রয়োজনীয় কেন্দ্রমুখী বল জোগান দেয় মহাকর্ষীয় আকর্ষণ বল। সমাধান করে কক্ষীয় বেগ v = √(GM/(R+h)) পাওয়া যায়।',
  },
  {
    title: 'ধাপ ৫: উপগ্রহের পর্যায়কাল (T) ও কেপলারের ৩য় সূত্র',
    formula: 'T = 2π(R + h) / v = 2π√((R + h)<sup>3</sup> / GM)',
    explanation:
      'একবার পূর্ণ কক্ষপথ অতিক্রম করতে দূরত্ব 2π(R+h) অতিক্রমের সময়ই পর্যায়কাল T। উভয় পাশে বর্গ করলে পাই T² = (4π²/GM)(R+h)³, অর্থাৎ T² ∝ r³।',
  },
];

function DerivationTab() {
  const [visible, setVisible] = useState(1);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            মুক্তিবেগ ও কৃত্রিম উপগ্রহের পর্যায়কাল প্রতিপাদন
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            ধাপ {toBengaliNumber(visible)} / {toBengaliNumber(GRAVITY_DERIVATION.length)}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setVisible(GRAVITY_DERIVATION.length)}
            disabled={visible >= GRAVITY_DERIVATION.length}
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
        {GRAVITY_DERIVATION.slice(0, visible).map((step, i) => (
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

      {visible < GRAVITY_DERIVATION.length && (
        <button
          type="button"
          onClick={() => setVisible((s) => Math.min(GRAVITY_DERIVATION.length, s + 1))}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
        >
          পরবর্তী ধাপ
          <ChevronRight className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

const GRAVITY_WHY = [
  {
    q: 'মহাকাশচারীরা ওজনহীনতা অনুভব করেন কেন?',
    a: 'কক্ষপথে মহাকাশযানের ওপর পৃথিবীর অভিকর্ষ বল শূন্য নয় (৪০০ km উচ্চতায়ও g প্রায় ৮.৭ m/s²)। কিন্তু মহাকাশযান ও এর ভেতরের মহাকাশচারী উভয়েই একই ত্বরণে পৃথিবীর দিকে ক্রমাগত মুক্তভাবে পতিত হচ্ছেন (কেন্দ্রমুখী ত্বরণ = g)। ফলে মহাকাশচারীর পা মেঝের ওপর কোনো প্রতিক্রিয়া বল (N = 0) প্রয়োগ করে না—একেই আপাত ওজনহীনতা বলে।',
    formula: 'N = m(g − a) = m(g − g) = 0',
  },
  {
    q: 'ভূ-স্থির উপগ্রহ পৃথিবী থেকে স্থির মনে হয় কেন?',
    a: 'ভূ-স্থির (Geostationary) উপগ্রহকে বিষুবীয় তলে প্রায় ৩৫,৭৮৬ km উচ্চতায় পশ্চিম থেকে পূর্ব দিকে স্থাপন করা হয়। এই উচ্চতায় এর আবর্তনকাল হয় ঠিক পৃথিবীর নিজ অক্ষে আবর্তনের সমান (২৩ ঘণ্টা ৫৬ মিনিট বা প্রায় ২৪ ঘণ্টা)। কৌণিক বেগ সমান ও দিক একই হওয়ায় ভূপৃষ্ঠের পর্যবেক্ষকের সাপেক্ষে এটি আকাশের একই স্থানে স্থির মনে হয়।',
    formula: 'T<sub>sat</sub> = T<sub>earth</sub> ≈ 24 hr   ⇒   h ≈ 35,786 km',
  },
  {
    q: 'মুক্তিবেগ বস্তুর ভরের ওপর নির্ভর করে না কেন?',
    a: 'মুক্তিবেগ নির্ণয়ে গতিশক্তি (½mvₑ²) এবং মহাকর্ষীয় বিভব শক্তি (GMm/R) উভয়ই উৎক্ষিপ্ত বস্তুর ভর m-এর সমানুপাতিক। সমীকরণের উভয় পক্ষ থেকে m কেটে যাওয়ায় মুক্তিবেগ কেবল গ্রহের ভর M ও ব্যাসার্ধ R-এর ওপর নির্ভর করে—তাই একটি পেন্সিল ও একটি বিশাল রকেটের জন্য মুক্তিবেগের মান একই (~11.19 km/s)।',
    formula: 'v<sub>e</sub> = √(2GM / R)  (m অনুপস্থিত)',
  },
];

function WhyHowTab() {
  const [openIdx, setOpenIdx] = useState(0);

  return (
    <div className="space-y-3">
      {GRAVITY_WHY.map((item, idx) => {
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
  const [altKm, setAltKm] = useState(500);
  const [rows, setRows] = useState([]);

  const cur = computeOrbitMetrics(altKm);
  const keplerConst = (4 * Math.PI * Math.PI) / MU; // ~9.903e-14 s²/m³

  const addReading = (overrideAlt = altKm) => {
    const m = computeOrbitMetrics(overrideAlt);
    const ratioScaled = ((m.periodSec * m.periodSec) / (m.rM * m.rM * m.rM)) * 1e14;
    setRows((prev) =>
      [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          hKm: overrideAlt,
          rKm: m.rKm,
          rM: m.rM,
          Tsec: m.periodSec,
          ratioScaled,
        },
      ].sort((a, b) => a.rKm - b.rKm)
    );
  };

  // Graph axes: x = r³ (in 10²² m³), y = T² (in 10⁸ s²)
  const svgW = 390;
  const svgH = 240;
  const padL = 50;
  const padR = 20;
  const padT = 18;
  const padB = 42;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const maxR3 = Math.max(8.0, ...rows.map((r) => (r.rM ** 3 / 1e22) * 1.1));
  const maxT2 = Math.max(80, ...rows.map((r) => (r.Tsec ** 2 / 1e8) * 1.1));

  const mapX = (val) => padL + (val / maxR3) * plotW;
  const mapY = (val) => padT + plotH - (val / maxT2) * plotH;

  const refEndR3 = maxR3;
  const refEndT2 = (keplerConst * refEndR3 * 1e22) / 1e8;
  const refScale = refEndT2 > maxT2 ? maxT2 / refEndT2 : 1;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <PracticalStepHeader
          step={1}
          title="পরীক্ষার মান ঠিক করুন"
          hint="উপগ্রহের উচ্চতা (h) নির্বাচন করুন অথবা LEO/MEO/GEO প্রিসেট ব্যবহার করুন।"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            ভার্চুয়াল ব্যবহারিক: কেপলারের ৩য় সূত্র যাচাই (T² / r³ = ধ্রুবক)
          </h3>
          <span className="font-mono text-xs text-blue-700 dark:text-sky-400">
            4π²/GM ≈ 9.90×10⁻¹⁴ s²/m³
          </span>
        </div>

        <div className="mt-3">
          <div className="mb-1.5 flex items-center justify-between text-xs font-medium">
            <label htmlFor="kepler-alt" className="text-slate-700 dark:text-slate-200">
              উচ্চতা h পরিবর্তন করুন
            </label>
            <span className="font-mono font-bold tabular-nums text-blue-700 dark:text-sky-400">
              h = {toBengaliNumber(altKm)} km • r = {toBengaliNumber(cur.rKm)} km
            </span>
          </div>
          <input
            id="kepler-alt"
            type="range"
            min="200"
            max="36000"
            step="200"
            value={altKm}
            onChange={(e) => setAltKm(Number(e.target.value))}
            className="h-2 w-full cursor-pointer accent-blue-600 dark:accent-sky-400"
          />
        </div>

        <div className="mt-4 border-t border-slate-200/80 pt-3.5 dark:border-slate-700">
          <PracticalStepHeader
            step={2}
            title="রিডিং সংগ্রহ করুন"
            hint="প্রিসেট অথবা “রিডিং নিন” বাটনে চেপে কক্ষপথের তথ্য সারণিতে যোগ করুন।"
          />
          <div className="flex flex-wrap gap-2">
            {[
              { label: 'LEO (400 km)', h: 400 },
              { label: 'MEO (20,200 km)', h: 20200 },
              { label: 'GEO (35,786 km)', h: 35786 },
            ].map((preset) => (
              <button
                key={preset.h}
                type="button"
                onClick={() => {
                  setAltKm(preset.h);
                  addReading(preset.h);
                }}
                className="min-h-[40px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200"
              >
                {preset.label} + রিডিং
              </button>
            ))}

            <button
              type="button"
              onClick={() => addReading(altKm)}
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
          hint="T²/r³ অনুপাতের ধ্রুব মান ও মূলবিন্দুগামী সরলরেখা যাচাই করুন।"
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
            ভিন্ন উচ্চতায় <strong>“রিডিং নিন”</strong> বা LEO/MEO/GEO বাটনে ক্লিক করে কেপলারের ধ্রুবক যাচাই করুন।
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  <th className="py-2 pr-2 font-semibold">ক্রম</th>
                  <th className="py-2 px-2 font-semibold">উচ্চতা h (km)</th>
                  <th className="py-2 px-2 font-semibold">r = R+h (km)</th>
                  <th className="py-2 px-2 font-semibold">পর্যায়কাল T</th>
                  <th className="py-2 px-2 font-semibold">T²/r³ (×10⁻¹⁴)</th>
                  <th className="py-2 pl-2 text-right font-semibold">মুছুন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums dark:divide-slate-700/60">
                {rows.map((r, i) => (
                  <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                    <td className="py-2 pr-2">{toBengaliNumber(i + 1)}</td>
                    <td className="py-2 px-2">{r.hKm}</td>
                    <td className="py-2 px-2">{r.rKm}</td>
                    <td className="py-2 px-2 font-sans">{formatPeriodBn(r.Tsec)}</td>
                    <td className="py-2 px-2 font-bold text-emerald-700 dark:text-emerald-400">
                      {formatNum(r.ratioScaled, 2)}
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

      {/* Live r³ vs T² SVG Graph */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <h4 className="mb-2 text-sm font-bold text-slate-900 dark:text-white">
          r³ বনাম T² লেখচিত্র (মূলবিন্দুগামী সরলরেখা)
        </h4>
        <div className="overflow-x-auto">
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="mx-auto block w-full min-w-[320px] max-w-[480px]">
          {[0.25, 0.5, 0.75, 1].map((f) => {
            const gx = padL + f * plotW;
            const gy = padT + (1 - f) * plotH;
            return (
              <g key={f}>
                <line
                  x1={gx}
                  y1={padT}
                  x2={gx}
                  y2={padT + plotH}
                  stroke={isDark ? '#334155' : '#e2e8f0'}
                />
                <line
                  x1={padL}
                  y1={gy}
                  x2={padL + plotW}
                  y2={gy}
                  stroke={isDark ? '#334155' : '#e2e8f0'}
                />
                <text
                  x={gx}
                  y={padT + plotH + 14}
                  textAnchor="middle"
                  fontSize="9"
                  fill={isDark ? '#94a3b8' : '#64748b'}
                >
                  {formatNum(f * maxR3, 1)}
                </text>
                <text
                  x={padL - 7}
                  y={gy + 3}
                  textAnchor="end"
                  fontSize="9"
                  fill={isDark ? '#94a3b8' : '#64748b'}
                >
                  {formatNum(f * maxT2, 0)}
                </text>
              </g>
            );
          })}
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
          <line
            x1={mapX(0)}
            y1={mapY(0)}
            x2={mapX(refEndR3 * refScale)}
            y2={mapY(refEndT2 * refScale)}
            stroke="#f59e0b"
            strokeWidth="2"
            strokeDasharray="5 4"
          />
          {rows.map((r) => {
            const xVal = r.rM ** 3 / 1e22;
            const yVal = r.Tsec ** 2 / 1e8;
            return (
              <circle
                key={r.id}
                cx={mapX(xVal)}
                cy={mapY(yVal)}
                r="4.5"
                fill={isDark ? '#38bdf8' : '#2563eb'}
                stroke={isDark ? '#0f172a' : '#fff'}
                strokeWidth="1.5"
              />
            );
          })}
          <text
            x={padL + plotW / 2}
            y={svgH - 8}
            textAnchor="middle"
            fontSize="11"
            fontWeight="600"
            fill={isDark ? '#e2e8f0' : '#1e293b'}
          >
            r³ (×10²² m³)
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
            T² (×10⁸ s²)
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
      icon: Radio,
      title: 'বঙ্গবন্ধু স্যাটেলাইট-১',
      tag: 'ভূ-স্থির (GEO) • ৩৫,৭৮৬ km',
      accent: 'bg-blue-100 text-blue-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'বাংলাদেশের প্রথম ভূ-স্থির যোগাযোগ উপগ্রহটি ১১৯.১° পূর্ব দ্রাঘিমাংশে অবস্থান করে। ২৪ ঘণ্টা আবর্তনকাল হওয়ায় দেশের আকাশে এটি স্থির থাকে এবং টেলিভিশন সম্প্রচার, ইন্টারনেট ও দুর্যোগকালীন যোগাযোগ সেবা প্রদান করে।',
      stat: 'কক্ষীয় বেগ ≈ ৩.০৭ km/s',
    },
    {
      icon: Navigation,
      title: 'GPS নেভিগেশন',
      tag: 'মাঝারি কক্ষপথ (MEO) • ২০,২০০ km',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'অন্তত ৪টি GPS উপগ্রহ থেকে পাঠানো সংকেতের সময়-পার্থক্য ও আলোর বেগ (c = 3×10⁸ m/s) হিসাব করে ট্রাইলেটারেশনের মাধ্যমে পৃথিবীর যেকোনো স্থানের নিখুঁত অক্ষাংশ, দ্রাঘিমাংশ ও উচ্চতা নির্ণয় করা হয়।',
      stat: 'আবর্তনকাল ≈ ১১ ঘণ্টা ৫৮ মিনিট',
    },
    {
      icon: CloudSun,
      title: 'আবহাওয়া পর্যবেক্ষণ',
      tag: 'পোলার ও GEO উপগ্রহ',
      accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      desc: 'মেরু কক্ষপথের উপগ্রহগুলো প্রায় ৭০০–৮৫০ km উচ্চতায় পৃথিবীকে প্রদক্ষিণ করে উচ্চ-রেজুলেশনের ছবি পাঠায়, আর ভূ-স্থির আবহাওয়া উপগ্রহগুলো বঙ্গোপসাগরের ঘূর্ণিঝড় ও মৌসুমি বায়ুর গতিবিধি নিরবচ্ছিন্নভাবে পর্যবেক্ষণ করে।',
      stat: 'LEO আবর্তনকাল ≈ ৯০–১০০ মিনিট',
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {apps.map((app) => {
        const Icon = app.icon;
        return (
          <div
            key={app.title}
            className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70"
          >
            <div className="mb-3 flex items-center gap-2.5">
              <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${app.accent}`}>
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">{app.title}</h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{app.tag}</p>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">{app.desc}</p>
            <div className="mt-auto pt-4">
              <div className="rounded-lg bg-slate-50 px-3 py-2 font-mono text-xs font-semibold text-slate-700 dark:bg-slate-900/60 dark:text-slate-200">
                {app.stat}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function GravitySatelliteLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
