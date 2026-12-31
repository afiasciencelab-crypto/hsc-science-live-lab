import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Atom,
  ChevronDown,
  ChevronRight,
  Clock,
  Flame,
  HeartPulse,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Shield,
  Trash2,
  Zap,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { toBengaliNumber } from '../data/subjects';

const TOTAL_NUCLEI = 100;
const ENERGY_PER_FISSION_MEV = 200; // ~200 MeV per U-235 fission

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

function createNucleiGrid() {
  const arr = [];
  for (let i = 0; i < TOTAL_NUCLEI; i++) {
    arr.push({
      id: i,
      row: Math.floor(i / 10),
      col: i % 10,
      jx: (Math.random() - 0.5) * 0.24,
      jy: (Math.random() - 0.5) * 0.24,
      decayed: false,
      flash: 0,
      angle: Math.random() * Math.PI * 2,
    });
  }
  return arr;
}

function RadioactiveDecayCanvas({ halfLife, isPlaying, resetKey, isDark, onSample }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const stateRef = useRef({
    nuclei: createNucleiGrid(),
    particles: [],
    elapsed: 0,
    lastTime: 0,
    lastReport: 0,
  });

  const halfLifeRef = useRef(halfLife);
  halfLifeRef.current = halfLife;
  const playRef = useRef(isPlaying);
  playRef.current = isPlaying;
  const onSampleRef = useRef(onSample);
  onSampleRef.current = onSample;

  useEffect(() => {
    stateRef.current = {
      nuclei: createNucleiGrid(),
      particles: [],
      elapsed: 0,
      lastTime: 0,
      lastReport: 0,
    };
    if (onSampleRef.current) {
      onSampleRef.current({ t: 0, n: TOTAL_NUCLEI, reset: true });
    }
  }, [resetKey]);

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

      const padX = Math.max(26, w * 0.08);
      const padTop = 26;
      const padBot = 28;
      const gridW = w - padX * 2;
      const gridH = h - padTop - padBot;
      const cellW = gridW / 10;
      const cellH = gridH / 10;
      const radius = Math.max(5, Math.min(9.5, Math.min(cellW, cellH) * 0.34));

      const lambda = Math.LN2 / Math.max(1, halfLifeRef.current);

      let remaining = 0;
      if (playRef.current) {
        s.elapsed += dt;
        const pDecay = 1 - Math.exp(-lambda * dt);
        for (let i = 0; i < s.nuclei.length; i++) {
          const nuc = s.nuclei[i];
          if (!nuc.decayed) {
            if (Math.random() < pDecay) {
              nuc.decayed = true;
              nuc.flash = 1.0;
              const nx = padX + (nuc.col + 0.5 + nuc.jx) * cellW;
              const ny = padTop + (nuc.row + 0.5 + nuc.jy) * cellH;
              // Emit alpha/beta particle flash
              s.particles.push({
                x: nx,
                y: ny,
                vx: Math.cos(nuc.angle) * (65 + Math.random() * 55),
                vy: Math.sin(nuc.angle) * (65 + Math.random() * 55),
                life: 1,
                type: i % 3 === 0 ? 'α' : 'β',
              });
            } else {
              remaining += 1;
            }
          }
          if (nuc.flash > 0) nuc.flash = Math.max(0, nuc.flash - dt * 2.2);
        }
      } else {
        for (let i = 0; i < s.nuclei.length; i++) {
          if (!s.nuclei[i].decayed) remaining += 1;
        }
      }

      // Update emitted particle flashes
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const pt = s.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt * 1.9;
        if (pt.life <= 0) s.particles.splice(i, 1);
      }

      if (playRef.current && now - s.lastReport > 140 && onSampleRef.current) {
        s.lastReport = now;
        onSampleRef.current({ t: s.elapsed, n: remaining, reset: false });
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const bg = ctx.createLinearGradient(0, 0, 0, h);
      if (isDark) {
        bg.addColorStop(0, '#0f172a');
        bg.addColorStop(1, '#020617');
      } else {
        bg.addColorStop(0, '#f8fafc');
        bg.addColorStop(1, '#f1f5f9');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Draw all 100 nuclei
      for (let i = 0; i < s.nuclei.length; i++) {
        const nuc = s.nuclei[i];
        const nx = padX + (nuc.col + 0.5 + nuc.jx) * cellW;
        const ny = padTop + (nuc.row + 0.5 + nuc.jy) * cellH;

        if (!nuc.decayed) {
          // Parent undecayed glowing nucleus
          const glow = ctx.createRadialGradient(nx, ny, 1, nx, ny, radius * 1.9);
          glow.addColorStop(0, 'rgba(245, 158, 11, 0.45)');
          glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(nx, ny, radius * 1.9, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#f59e0b';
          ctx.strokeStyle = isDark ? '#fef3c7' : '#ffffff';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(nx, ny, radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          // Flash ring right after decay
          if (nuc.flash > 0.02) {
            ctx.strokeStyle = `rgba(56, 189, 248, ${nuc.flash * 0.85})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(nx, ny, radius * (1 + (1 - nuc.flash) * 2.2), 0, Math.PI * 2);
            ctx.stroke();
          }

          // Daughter stable nucleus
          ctx.fillStyle = isDark ? '#475569' : '#94a3b8';
          ctx.strokeStyle = isDark ? '#64748b' : '#cbd5e1';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(nx, ny, radius * 0.82, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      // Draw emitted alpha / beta particles
      for (let i = 0; i < s.particles.length; i++) {
        const pt = s.particles[i];
        ctx.fillStyle =
          pt.type === 'α'
            ? `rgba(244, 63, 94, ${pt.life})`
            : `rgba(14, 165, 233, ${pt.life})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.type === 'α' ? 3.5 : 2.3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Top & bottom legends
      ctx.font = '700 10.5px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = isDark ? '#fcd34d' : '#b45309';
      ctx.fillText(`● অক্ষত পরমাণু: ${remaining}`, 14, 16);
      ctx.textAlign = 'right';
      ctx.fillStyle = isDark ? '#94a3b8' : '#475569';
      ctx.fillText(`● ক্ষয়প্রাপ্ত (ডটার): ${TOTAL_NUCLEI - remaining}`, w - 14, 16);

      ctx.textAlign = 'center';
      ctx.font = '600 10px "Hind Siliguri", sans-serif';
      ctx.fillStyle = isDark ? '#cbd5e1' : '#334155';
      ctx.fillText(
        `অতিবাহিত সময় t = ${formatNum(s.elapsed, 1)} s  |  α (লাল) ও β (নীল) কণা নিঃসরণ`,
        w * 0.5,
        h - 10
      );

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
      className="relative h-[240px] w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-950 sm:h-[280px]"
    >
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="তেজস্ক্রিয় ক্ষয় ও অর্ধায়ু সিমুলেশন" />
    </div>
  );
}

function FissionChainCanvas({ controlRods, triggerCount, resetKey, isDark, onStats }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const simRef = useRef({
    uranium: [],
    neutrons: [],
    fragments: [],
    flashes: [],
    fissionCount: 0,
    absorbedCount: 0,
    lastTime: 0,
    lastReport: 0,
  });

  const rodsRef = useRef(controlRods);
  rodsRef.current = controlRods;
  const onStatsRef = useRef(onStats);
  onStatsRef.current = onStats;

  const initReactor = (w = 420, h = 250) => {
    const uranium = [];
    // 3x5 neatly spaced U-235 lattice (15 nuclei) leaving channels for control rods
    const cols = 5;
    const rows = 3;
    const startX = w * 0.24;
    const spanX = w * 0.64;
    const startY = h * 0.22;
    const spanY = h * 0.56;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        uranium.push({
          id: r * cols + c,
          x: startX + (c / (cols - 1)) * spanX,
          y: startY + (r / (rows - 1)) * spanY,
          rx: c,
          ry: r,
          intact: true,
        });
      }
    }
    simRef.current = {
      uranium,
      neutrons: [],
      fragments: [],
      flashes: [],
      fissionCount: 0,
      absorbedCount: 0,
      lastTime: 0,
      lastReport: 0,
    };
  };

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const rect = wrapper ? wrapper.getBoundingClientRect() : { width: 420, height: 250 };
    initReactor(Math.max(280, rect.width), Math.max(220, rect.height));
    if (onStatsRef.current) {
      onStatsRef.current({ intact: 15, fissions: 0, activeNeutrons: 0, absorbed: 0 });
    }
  }, [resetKey]);

  // Fire a trigger neutron whenever triggerCount increments
  useEffect(() => {
    if (triggerCount === 0) return;
    const wrapper = wrapperRef.current;
    const rect = wrapper ? wrapper.getBoundingClientRect() : { width: 420, height: 250 };
    const h = Math.max(220, rect.height);
    simRef.current.neutrons.push({
      x: 24,
      y: h * 0.5,
      vx: 155,
      vy: (Math.random() - 0.5) * 18,
      age: 0,
    });
  }, [triggerCount]);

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
        // Reposition intact uranium relative to new size
        const cols = 5;
        const rows = 3;
        const startX = w * 0.24;
        const spanX = w * 0.64;
        const startY = h * 0.22;
        const spanY = h * 0.56;
        simRef.current.uranium.forEach((u) => {
          u.x = startX + (u.rx / (cols - 1)) * spanX;
          u.y = startY + (u.ry / (rows - 1)) * spanY;
        });
      }
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    };

    resize();
    if (simRef.current.uranium.length === 0) {
      const rect = wrapper.getBoundingClientRect();
      initReactor(Math.max(280, rect.width), Math.max(230, rect.height));
    }

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(wrapper);

    const draw = (now) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;

      const s = simRef.current;
      const dt = s.lastTime ? Math.min(0.05, Math.max(0.004, (now - s.lastTime) / 1000)) : 0.016;
      s.lastTime = now;

      // Control rod vertical positions (between columns)
      const rodXs = [w * 0.32, w * 0.48, w * 0.64, w * 0.8];
      const rodBottomY = rodsRef.current ? h * 0.86 : h * 0.14;

      // Move neutrons & check collisions
      const newNeutrons = [];
      for (let i = s.neutrons.length - 1; i >= 0; i--) {
        const n = s.neutrons[i];
        n.x += n.vx * dt;
        n.y += n.vy * dt;
        n.age += dt;

        // Remove if out of bounds
        if (n.x < 4 || n.x > w - 4 || n.y < 4 || n.y > h - 4 || n.age > 8) {
          s.neutrons.splice(i, 1);
          continue;
        }

        // Control rod absorption check
        let absorbed = false;
        if (rodsRef.current) {
          for (let r = 0; r < rodXs.length; r++) {
            if (Math.abs(n.x - rodXs[r]) < 7 && n.y < rodBottomY && n.age > 0.12) {
              // 72% capture probability keeps chain reaction stabilized
              if (Math.random() < 0.72) {
                absorbed = true;
                s.absorbedCount += 1;
                s.flashes.push({ x: rodXs[r], y: n.y, r: 4, maxR: 16, life: 1, color: '#38bdf8' });
                break;
              }
            }
          }
        }
        if (absorbed) {
          s.neutrons.splice(i, 1);
          continue;
        }

        // Collision with intact U-235 nucleus
        for (let j = 0; j < s.uranium.length; j++) {
          const u = s.uranium[j];
          if (!u.intact) continue;
          if (Math.hypot(n.x - u.x, n.y - u.y) < 16) {
            u.intact = false;
            s.fissionCount += 1;
            s.neutrons.splice(i, 1);
            s.flashes.push({ x: u.x, y: u.y, r: 6, maxR: 38, life: 1, color: '#fbbf24' });
            // Ba & Kr daughter fragments flying apart
            const splitAng = Math.random() * Math.PI * 2;
            s.fragments.push(
              { label: 'Ba', x: u.x, y: u.y, vx: Math.cos(splitAng) * 52, vy: Math.sin(splitAng) * 52, life: 1, color: '#38bdf8' },
              { label: 'Kr', x: u.x, y: u.y, vx: -Math.cos(splitAng) * 58, vy: -Math.sin(splitAng) * 58, life: 1, color: '#a78bfa' }
            );
            // Spawn 3 outgoing neutrons (capped so UI stays smooth)
            if (s.neutrons.length < 36) {
              for (let k = 0; k < 3; k++) {
                const ang = (k * 2 * Math.PI) / 3 + (Math.random() - 0.5) * 0.7;
                newNeutrons.push({
                  x: u.x + Math.cos(ang) * 14,
                  y: u.y + Math.sin(ang) * 14,
                  vx: Math.cos(ang) * (120 + Math.random() * 45),
                  vy: Math.sin(ang) * (120 + Math.random() * 45),
                  age: 0,
                });
              }
            }
            break;
          }
        }
      }
      if (newNeutrons.length > 0) s.neutrons.push(...newNeutrons);

      // Update fragments & flashes
      for (let i = s.fragments.length - 1; i >= 0; i--) {
        const f = s.fragments[i];
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.life -= dt * 0.85;
        if (f.life <= 0) s.fragments.splice(i, 1);
      }
      for (let i = s.flashes.length - 1; i >= 0; i--) {
        const fl = s.flashes[i];
        fl.life -= dt * 2.2;
        fl.r = fl.maxR * (1 - fl.life);
        if (fl.life <= 0) s.flashes.splice(i, 1);
      }

      if (now - s.lastReport > 110 && onStatsRef.current) {
        s.lastReport = now;
        const intact = s.uranium.filter((u) => u.intact).length;
        onStatsRef.current({
          intact,
          fissions: s.fissionCount,
          activeNeutrons: s.neutrons.length,
          absorbed: s.absorbedCount,
        });
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, isDark ? '#0b1120' : '#0f172a');
      bg.addColorStop(1, '#020617');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Reactor wall outline
      ctx.strokeStyle = 'rgba(148,163,184,0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(10, 10, w - 20, h - 20, 12);
      ctx.stroke();

      // Control rods (cadmium/boron bars)
      rodXs.forEach((rx) => {
        ctx.fillStyle = rodsRef.current ? '#64748b' : 'rgba(100,116,139,0.45)';
        ctx.strokeStyle = rodsRef.current ? '#cbd5e1' : '#64748b';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(rx - 4.5, 10, 9, rodBottomY - 10, [0, 0, 4, 4]);
        ctx.fill();
        ctx.stroke();
      });

      // Energy flashes
      s.flashes.forEach((fl) => {
        const grad = ctx.createRadialGradient(fl.x, fl.y, 1, fl.x, fl.y, Math.max(4, fl.r));
        grad.addColorStop(0, fl.color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.save();
        ctx.globalAlpha = Math.max(0, fl.life * 0.75);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(fl.x, fl.y, Math.max(4, fl.r), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // U-235 nuclei
      s.uranium.forEach((u) => {
        if (!u.intact) return;
        const glow = ctx.createRadialGradient(u.x, u.y, 2, u.x, u.y, 18);
        glow.addColorStop(0, 'rgba(34,197,94,0.45)');
        glow.addColorStop(1, 'rgba(34,197,94,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(u.x, u.y, 18, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#16a34a';
        ctx.strokeStyle = '#bbf7d0';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(u.x, u.y, 12.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = '700 8px "IBM Plex Mono", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('235U', u.x, u.y + 0.5);
        ctx.textBaseline = 'alphabetic';
      });

      // Daughter fragments Ba & Kr
      s.fragments.forEach((f) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, f.life);
        ctx.fillStyle = f.color;
        ctx.beginPath();
        ctx.arc(f.x, f.y, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.font = '700 7.5px "IBM Plex Mono", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(f.label, f.x, f.y + 0.5);
        ctx.restore();
      });

      // Fast neutrons
      s.neutrons.forEach((n) => {
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(n.x, n.y, 3.8, 0, Math.PI * 2);
        ctx.fill();
      });

      // Top label
      ctx.fillStyle = rodsRef.current ? '#7dd3fc' : '#fcd34d';
      ctx.font = '700 10.5px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        rodsRef.current
          ? 'নিয়ন্ত্রণ দণ্ড নামানো আছে — অতিরিক্ত নিউট্রন শোষিত হচ্ছে (নিরাপদ)'
          : 'নিয়ন্ত্রণ দণ্ড তোলা আছে — মুক্ত শৃঙ্খল বিক্রিয়া!',
        w * 0.5,
        h - 16
      );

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
      className="relative h-[245px] w-full overflow-hidden rounded-2xl border border-slate-700 bg-slate-950 sm:h-[290px]"
    >
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="নিউক্লিয়ার ফিশন শৃঙ্খল বিক্রিয়া সিমুলেশন" />
    </div>
  );
}

function DecayCurveSvg({ samples, halfLife, isDark }) {
  const svgW = 460;
  const svgH = 185;
  const padL = 44;
  const padR = 16;
  const padT = 16;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const maxT = Math.max(12, halfLife * 4);
  const mapX = (t) => padL + Math.min(1, t / maxT) * plotW;
  const mapY = (n) => padT + plotH - (n / TOTAL_NUCLEI) * plotH;
  const lambda = Math.LN2 / halfLife;

  const theoryPts = Array.from({ length: 41 }, (_, i) => {
    const t = (i / 40) * maxT;
    const n = TOTAL_NUCLEI * Math.exp(-lambda * t);
    return `${mapX(t)},${mapY(n)}`;
  }).join(' ');

  const livePts = samples.map((p) => `${mapX(p.t)},${mapY(p.n)}`).join(' ');

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
        <span>সময়ের সাথে ক্ষয় লেখচিত্র (N বনাম t)</span>
        <span className="font-mono text-[10px] text-amber-600 dark:text-amber-400">
          --- তাত্ত্বিক N₀e^(−λt)
        </span>
      </div>
      <div className="overflow-x-auto">
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="h-auto w-full min-w-[290px]">
          {[100, 50, 25, 12.5, 0].map((val) => {
            const y = mapY(val);
            return (
              <g key={val}>
                <line
                  x1={padL}
                  y1={y}
                  x2={svgW - padR}
                  y2={y}
                  stroke={isDark ? '#334155' : '#e2e8f0'}
                  strokeDasharray={val === 50 || val === 25 || val === 12.5 ? '3 3' : undefined}
                  strokeWidth="1"
                />
                <text x={padL - 5} y={y + 3} textAnchor="end" fontSize="8.5" fill={isDark ? '#94a3b8' : '#64748b'}>
                  {val}%
                </text>
              </g>
            );
          })}
          {[0, 1, 2, 3, 4].map((k) => {
            const t = k * halfLife;
            const x = mapX(t);
            return (
              <text key={k} x={x} y={padT + plotH + 14} textAnchor="middle" fontSize="8.5" fill={isDark ? '#94a3b8' : '#64748b'}>
                {k === 0 ? '0' : `${k}T½`}
              </text>
            );
          })}
          <polyline fill="none" stroke="#f59e0b" strokeWidth="1.8" strokeDasharray="5 4" points={theoryPts} />
          {samples.length >= 2 && (
            <polyline fill="none" stroke="#0284c7" strokeWidth="2.2" points={livePts} />
          )}
          <text x={padL + plotW / 2} y={svgH - 4} textAnchor="middle" fontSize="9.5" fontWeight="600" fill={isDark ? '#e2e8f0' : '#1e293b'}>
            সময় t (অর্ধায়ু এককে)
          </text>
        </svg>
      </div>
    </div>
  );
}

function SimulationTab() {
  const isDark = useIsDarkMode();
  const [mode, setMode] = useState('decay'); // 'decay' | 'fission'

  // Decay state
  const [halfLife, setHalfLife] = useState(5);
  const [isPlaying, setIsPlaying] = useState(true);
  const [resetKey, setResetKey] = useState(0);
  const [samples, setSamples] = useState([{ t: 0, n: TOTAL_NUCLEI }]);
  const [latest, setLatest] = useState({ t: 0, n: TOTAL_NUCLEI });

  // Fission state
  const [controlRods, setControlRods] = useState(true);
  const [triggerCount, setTriggerCount] = useState(0);
  const [fissionResetKey, setFissionResetKey] = useState(0);
  const [fStats, setFStats] = useState({ intact: 15, fissions: 0, activeNeutrons: 0, absorbed: 0 });

  const handleSample = ({ t, n, reset }) => {
    if (reset) {
      setSamples([{ t: 0, n: TOTAL_NUCLEI }]);
      setLatest({ t: 0, n: TOTAL_NUCLEI });
      return;
    }
    setLatest({ t, n });
    setSamples((prev) => {
      const last = prev[prev.length - 1];
      if (last && t - last.t < 0.25) return prev;
      return [...prev, { t, n }].slice(-120);
    });
  };

  const lambda = useMemo(() => Math.LN2 / halfLife, [halfLife]);

  const decayReadouts = [
    { label: 'অক্ষত পরমাণু (N)', value: `${latest.n}`, unit: 'টি', toneClass: 'text-amber-600 dark:text-amber-400' },
    { label: 'ক্ষয়প্রাপ্ত', value: `${TOTAL_NUCLEI - latest.n}`, unit: 'টি', toneClass: 'text-slate-700 dark:text-slate-300' },
    { label: 'অর্ধায়ু (T₁/₂)', value: `${halfLife}`, unit: 's', toneClass: 'text-sky-600 dark:text-sky-400' },
    { label: 'ক্ষয় ধ্রুবক (λ)', value: formatNum(lambda, 3), unit: 's⁻¹', toneClass: 'text-emerald-600 dark:text-emerald-400' },
  ];

  const fissionReadouts = [
    { label: 'অবশিষ্ট ²³⁵U', value: `${fStats.intact}`, unit: 'টি', toneClass: 'text-emerald-600 dark:text-emerald-400' },
    { label: 'মোট ফিশন', value: `${fStats.fissions}`, unit: 'টি', toneClass: 'text-amber-600 dark:text-amber-400' },
    { label: 'মুক্ত শক্তি', value: `${fStats.fissions * ENERGY_PER_FISSION_MEV}`, unit: 'MeV', toneClass: 'text-rose-600 dark:text-rose-400' },
    {
      label: 'শোষিত নিউট্রন',
      value: `${fStats.absorbed}`,
      unit: 'টি',
      toneClass: 'text-sky-600 dark:text-sky-400',
    },
  ];

  return (
    <div className="space-y-4">
      {/* Mode Toggle */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-slate-100/80 p-1.5 dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setMode('decay')}
          className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors sm:text-sm ${
            mode === 'decay'
              ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-800 dark:text-sky-300'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>ক্ষয় ও অর্ধায়ু</span>
        </button>
        <button
          type="button"
          onClick={() => setMode('fission')}
          className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors sm:text-sm ${
            mode === 'fission'
              ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-800 dark:text-sky-300'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          <Atom className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>নিউক্লিয়ার ফিশন</span>
        </button>
      </div>

      <GuidedBanner
        text={
          mode === 'decay'
            ? 'অর্ধায়ু (T₁/₂) বদলে দেখুন ১০০টি পরমাণু কীভাবে এলোমেলোভাবে ক্ষয় হয়েও প্রতি অর্ধায়ু শেষে ঠিক অর্ধেক (50%, 25%, 12.5%) থাকে!'
            : '"নিউট্রন ছুঁড়ুন" বাটনে ক্লিক করে ²³⁵U পরমাণু ভাঙুন। "নিয়ন্ত্রণ দণ্ড" নামিয়ে দেখুন কীভাবে অতিরিক্ত নিউট্রন শোষিত হয়ে চুল্লি স্থিতিশীল থাকে!'
        }
      />

      {/* Canvas + Readout pills */}
      <div className="space-y-3">
        {mode === 'decay' ? (
          <>
            <RadioactiveDecayCanvas
              halfLife={halfLife}
              isPlaying={isPlaying}
              resetKey={resetKey}
              isDark={isDark}
              onSample={handleSample}
            />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {decayReadouts.map((item) => (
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
            <FissionChainCanvas
              controlRods={controlRods}
              triggerCount={triggerCount}
              resetKey={fissionResetKey}
              isDark={isDark}
              onStats={setFStats}
            />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {fissionReadouts.map((item) => (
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
        {mode === 'decay' ? (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-700"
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
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>পুনরায় ১০০টি শুরু</span>
              </button>
            </div>

            <label className="block space-y-1.5">
              <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                <span>অর্ধায়ু (T₁/₂)</span>
                <span className="font-mono tabular-nums text-sky-600 dark:text-sky-400">
                  {halfLife} সেকেন্ড (λ = {formatNum(lambda, 3)} s⁻¹)
                </span>
              </div>
              <input
                type="range"
                min={2}
                max={15}
                step={1}
                value={halfLife}
                onChange={(e) => setHalfLife(parseInt(e.target.value, 10))}
                className="h-2.5 w-full cursor-pointer accent-sky-600"
              />
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>2 s (দ্রুত ক্ষয়)</span>
                <span>15 s (ধীর ক্ষয়)</span>
              </div>
            </label>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setTriggerCount((c) => c + 1)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
            >
              <Zap className="h-4 w-4" />
              <span>নিউট্রন ছুঁড়ুন (ফিশন শুরু)</span>
            </button>

            <button
              type="button"
              onClick={() => setControlRods((v) => !v)}
              className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors ${
                controlRods
                  ? 'border-sky-500 bg-sky-50 text-sky-800 dark:border-sky-500/80 dark:bg-sky-500/20 dark:text-sky-200'
                  : 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-700/70 dark:bg-rose-500/15 dark:text-rose-200'
              }`}
            >
              <Shield className="h-4 w-4" />
              <span>{controlRods ? 'নিয়ন্ত্রণ দণ্ড: ভেতরে (নিরাপদ)' : 'নিয়ন্ত্রণ দণ্ড: বাইরে (দ্রুত শৃঙ্খল)'}</span>
            </button>

            <button
              type="button"
              onClick={() => setFissionResetKey((k) => k + 1)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>রিসেট</span>
            </button>
          </div>
        )}
      </div>

      {/* Secondary synchronized N vs t curve in Decay mode */}
      {mode === 'decay' && <DecayCurveSvg samples={samples} halfLife={halfLife} isDark={isDark} />}
    </div>
  );
}

function DerivationTab() {
  const steps = [
    {
      num: '১',
      title: 'তেজস্ক্রিয় ক্ষয়ের মৌলিক সূত্র',
      desc: 'যেকোনো মুহূর্তে পরমাণু ভাঙার হার ওই মুহূর্তে উপস্থিত অক্ষত পরমাণু সংখ্যা N-এর সমানুপাতিক (ঋণাত্মক চিহ্ন ক্ষয় বোঝায়)।',
      latex: '\\frac{dN}{dt} = -\\lambda N',
    },
    {
      num: '২',
      title: 'সূচকীয় ক্ষয় সমীকরণ',
      desc: 't = 0 সময়ে N₀ সংখ্যক পরমাণু ধরে সমাকলন করলে অক্ষত পরমাণুর সূচকীয় সমীকরণ পাওয়া যায়।',
      latex: '\\int_{N_0}^{N}\\frac{dN}{N} = -\\lambda \\int_0^t dt \\implies N = N_0 e^{-\\lambda t}',
    },
    {
      num: '৩',
      title: 'অর্ধায়ু (Half-Life) নির্ণয়',
      desc: 'যে সময়ে অক্ষত পরমাণুর সংখ্যা অর্ধেক (N = N₀/2) হয়ে যায় তাকে অর্ধায়ু T₁/₂ বলে।',
      latex: '\\frac{N_0}{2} = N_0 e^{-\\lambda T_{1/2}} \\implies T_{1/2} = \\frac{\\ln 2}{\\lambda} = \\frac{0.693}{\\lambda}',
    },
    {
      num: '৪',
      title: 'n টি অর্ধায়ু পর অবশিষ্ট পরমাণু',
      desc: 'প্রতিটি অর্ধায়ু পার হলেই সংখ্যাটি আগের অর্ধেক হয়—তাই n = t / T₁/₂ হলে অবশিষ্ট অংশ হয়:',
      latex: 'N = N_0 \\left(\\frac{1}{2}\\right)^n = \\frac{N_0}{2^{t / T_{1/2}}}',
    },
    {
      num: '৫',
      title: 'ভর-ত্রুটি ও নিউক্লিয়ার বন্ধন শক্তি (আইনস্টাইন)',
      desc: 'ফিশন বা ফিউশন বিক্রিয়ায় হারিয়ে যাওয়া ক্ষুদ্র ভর (Δm) আইনস্টাইনের সমীকরণ অনুসারে বিপুল শক্তিতে রূপান্তরিত হয়।',
      latex: 'E = \\Delta m \\cdot c^2 | 1\\text{ u} \\approx 931.5\\text{ MeV}',
    },
  ];

  return (
    <div className="space-y-3">
      <FormulaRenderer
        latex="N = N_0 e^{-\lambda t} | T_{1/2} = \frac{0.693}{\lambda} | E = \Delta m c^2"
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
      q: 'তেজস্ক্রিয় পরমাণু কখন ভাঙবে তা বলা যায় না, তবুও অর্ধায়ু নির্দিষ্ট হয় কেন?',
      a: 'একটি একক পরমাণুর ক্ষয় সম্পূর্ণ দৈবচয়ন (probabilistic) প্রক্রিয়া—এটি এখন ভাঙবে নাকি ১০০ বছর পর তা ভবিষ্যদ্বাণী করা অসম্ভব। কিন্তু এক মুঠো পদার্থে কোটি কোটি পরমাণু থাকে বলে পরিসংখ্যানগত গড় সূত্র (Law of Large Numbers) নিখুঁতভাবে কাজ করে, তাই ঠিক অর্ধেক পরমাণু ক্ষয় হওয়ার সময় বা অর্ধায়ু সর্বদা ধ্রুব থাকে।',
    },
    {
      q: 'নিউক্লিয়ার ফিশন ও ফিউশন বিক্রিয়ার পার্থক্য কী?',
      a: 'ফিশন বিক্রিয়ায় একটি ভারী নিউক্লিয়াস (যেমন ²³⁵U) নিউট্রনের আঘাতে ভেঙে দুটি হালকা নিউক্লিয়াস ও বিপুল শক্তি তৈরি করে—এটি পারমাণবিক বিদ্যুৎ কেন্দ্রে ব্যবহৃত হয়। বিপরীতে, ফিউশন বিক্রিয়ায় দুটি হালকা নিউক্লিয়াস (যেমন হাইড্রোজেন আইসোটোপ) যুক্ত হয়ে হিলিয়াম গঠন করে আরও বেশি শক্তি ছাড়ে—সূর্য ও নক্ষত্রের শক্তির উৎস হলো ফিউশন।',
    },
    {
      q: 'পারমাণবিক বিদ্যুৎ কেন্দ্রে নিয়ন্ত্রণ দণ্ড (Control Rod) লাগে কেন?',
      a: 'প্রতিটি ²³⁵U ফিশনে গড়ে ২–৩টি নতুন নিউট্রন তৈরি হয়। এগুলোকে নিয়ন্ত্রণ না করলে প্রতি ধাপে ফিশনের সংখ্যা জ্যামিতিক হারে বেড়ে মারাত্মক বিস্ফোরণ ঘটাতে পারে। বোরন বা ক্যাডমিয়াম নির্মিত নিয়ন্ত্রণ দণ্ড অতিরিক্ত নিউট্রনগুলো শোষণ করে নেয় যাতে প্রতি ফিশনে ঠিক ১টি নিউট্রন পরবর্তী ফিশন ঘটায় এবং নিরাপদ হারে বিদ্যুৎ উৎপাদন চলে।',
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
  const [n0, setN0] = useState(100);
  const [stepCount, setStepCount] = useState(0);
  const [rows, setRows] = useState(() => [
    { id: 0, k: 0, remaining: 100, percent: 100 },
    { id: 1, k: 1, remaining: 50, percent: 50 },
    { id: 2, k: 2, remaining: 25, percent: 25 },
  ]);

  const recordNextHalfLife = () => {
    const nextK = stepCount > 4 ? 0 : stepCount;
    const exact = n0 / Math.pow(2, nextK);
    // Tiny realistic statistical jitter except k=0
    const measured = nextK === 0 ? n0 : Math.max(0, Math.round(exact + (Math.random() - 0.5) * 2));
    setRows((prev) =>
      [
        ...prev.filter((r) => r.k !== nextK),
        { id: Date.now(), k: nextK, remaining: measured, percent: (measured / n0) * 100 },
      ].sort((a, b) => a.k - b.k)
    );
    setStepCount((c) => (c >= 4 ? 0 : c + 1));
  };

  const loadAllSteps = () => {
    setRows(
      [0, 1, 2, 3, 4].map((k) => {
        const val = Number((n0 / Math.pow(2, k)).toFixed(1));
        return { id: k + 20, k, remaining: val, percent: (val / n0) * 100 };
      })
    );
  };

  const svgW = 460;
  const svgH = 220;
  const padL = 48;
  const padR = 18;
  const padT = 18;
  const padB = 38;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const mapX = (k) => padL + (k / 4) * plotW;
  const mapY = (p) => padT + plotH - (p / 100) * plotH;

  const theoryPts = Array.from({ length: 41 }, (_, i) => {
    const k = i / 10;
    const pct = 100 / Math.pow(2, k);
    return `${mapX(k)},${mapY(pct)}`;
  }).join(' ');

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <PracticalStepHeader
          step={1}
          title="প্রতি অর্ধায়ু ধাপে (0 থেকে 4T₁/₂) রিডিং নিন"
          hint="আদি পরমাণু সংখ্যা N₀ নির্বাচন করে প্রতি অর্ধায়ু শেষে অবশিষ্ট সংখ্যা N রেকর্ড করুন।"
        />
        <label className="block max-w-sm space-y-1">
          <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
            <span>আদি পরমাণু সংখ্যা (N₀)</span>
            <span className="font-mono tabular-nums text-amber-600 dark:text-amber-400">{n0} টি</span>
          </div>
          <input
            type="range"
            min={100}
            max={1000}
            step={100}
            value={n0}
            onChange={(e) => {
              const val = parseInt(e.target.value, 10);
              setN0(val);
              setRows([0, 1, 2].map((k) => ({ id: k + 1, k, remaining: val / Math.pow(2, k), percent: 100 / Math.pow(2, k) })));
            }}
            className="h-2.5 w-full cursor-pointer accent-amber-500"
          />
        </label>

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={recordNextHalfLife}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-700"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{stepCount === 0 ? '0 T₁/₂ রিডিং নিন' : `${stepCount} T₁/₂ রিডিং নিন`}</span>
          </button>
          <button
            type="button"
            onClick={loadAllSteps}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            সব ৫টি ধাপ (0–4T₁/₂)
          </button>
          <button
            type="button"
            onClick={() => {
              setRows([]);
              setStepCount(0);
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-500/10 dark:text-rose-300"
          >
            সব মুছুন
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <PracticalStepHeader
          step={2}
          title="পর্যবেক্ষণ ছক (অর্ধায়ু ধাপ বনাম অবশিষ্ট N)"
          hint={`মোট ${toBengaliNumber(rows.length)}টি ধাপ রেকর্ড হয়েছে।`}
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[360px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400">
                <th className="py-2 pr-2">সময়</th>
                <th className="py-2 pr-2">তাত্ত্বিক (%)</th>
                <th className="py-2 pr-2">অবশিষ্ট N</th>
                <th className="py-2 pr-2">পর্যবেক্ষিত (%)</th>
                <th className="py-2 text-right">মুছুন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums dark:divide-slate-800">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-4 text-center font-sans text-slate-400">
                    কোনো রিডিং নেই — উপরের বাটনে ক্লিক করুন।
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                    <td className="py-2 pr-2 font-bold text-sky-600 dark:text-sky-400">
                      {r.k === 0 ? '0' : `${r.k} T₁/₂`}
                    </td>
                    <td className="py-2 pr-2">{formatNum(100 / Math.pow(2, r.k), 1)}%</td>
                    <td className="py-2 pr-2 font-bold text-amber-600 dark:text-amber-400">{r.remaining}</td>
                    <td className="py-2 pr-2">{formatNum(r.percent, 1)}%</td>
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
          title="সূচকীয় ক্ষয় লেখচিত্র যাচাই (50%, 25%, 12.5%, 6.25%)"
          hint="ড্যাশড রেখা তাত্ত্বিক N = N₀(½)ⁿ এবং নীল বিন্দুগুলো আপনার পরীক্ষালব্ধ রিডিং।"
        />
        <div className="overflow-x-auto">
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="h-auto w-full min-w-[300px]">
            {[100, 50, 25, 12.5, 0].map((val) => {
              const y = mapY(val);
              return (
                <g key={val}>
                  <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke={isDark ? '#334155' : '#e2e8f0'} strokeWidth="1" />
                  <text x={padL - 6} y={y + 3} textAnchor="end" fontSize="9" fill={isDark ? '#94a3b8' : '#64748b'}>
                    {val}%
                  </text>
                </g>
              );
            })}
            {[0, 1, 2, 3, 4].map((k) => (
              <text key={k} x={mapX(k)} y={padT + plotH + 14} textAnchor="middle" fontSize="9.5" fill={isDark ? '#94a3b8' : '#64748b'}>
                {k === 0 ? '0' : `${k}T₁/₂`}
              </text>
            ))}
            <line x1={padL} y1={padT + plotH} x2={svgW - padR} y2={padT + plotH} stroke={isDark ? '#64748b' : '#475569'} strokeWidth="1.4" />
            <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke={isDark ? '#64748b' : '#475569'} strokeWidth="1.4" />
            <polyline fill="none" stroke="#f59e0b" strokeWidth="2" strokeDasharray="5 4" points={theoryPts} />
            {rows.length >= 2 && (
              <polyline fill="none" stroke="#0284c7" strokeWidth="2" points={rows.map((r) => `${mapX(r.k)},${mapY(r.percent)}`).join(' ')} />
            )}
            {rows.map((r) => (
              <circle
                key={r.id}
                cx={mapX(r.k)}
                cy={mapY(r.percent)}
                r="4.5"
                fill="#0284c7"
                stroke={isDark ? '#0f172a' : '#fff'}
                strokeWidth="1.5"
              />
            ))}
            <text x={padL + plotW / 2} y={svgH - 6} textAnchor="middle" fontSize="10.5" fontWeight="600" fill={isDark ? '#e2e8f0' : '#1e293b'}>
              অতিবাহিত অর্ধায়ু ধাপ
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
              অবশিষ্ট (%)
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
      icon: Clock,
      title: 'কার্বন-১৪ ফসিল ডেটিং',
      tag: 'অর্ধায়ু: ৫৭৩০ বছর',
      accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      desc: 'প্রত্নতাত্ত্বিকরা হাজার হাজার বছরের পুরনো হাড়, কাঠ বা ফসিলে অবশিষ্ট তেজস্ক্রিয় কার্বন-১৪ এর অনুপাত মেপে সেগুলোর সঠিক বয়স নিখুঁতভাবে নির্ণয় করেন।',
    },
    {
      icon: HeartPulse,
      title: 'ক্যান্সার রেডিওথেরাপি',
      tag: 'কোবাল্ট-৬০ গামা রশ্মি',
      accent: 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300',
      desc: 'নিয়ন্ত্রিত মাত্রার তেজস্ক্রিয় গামা রশ্মি ও আয়োডিন-১৩১ ব্যবহার করে চিকিৎসকরা শরীরের সুস্থ কোষের ক্ষতি না করেই ক্যান্সার টিউমার ধ্বংস করতে পারেন।',
    },
    {
      icon: Flame,
      title: 'রূপপুর পারমাণবিক বিদ্যুৎ কেন্দ্র',
      tag: 'নিয়ন্ত্রিত ²³⁵U ফিশন',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'বাংলাদেশের রূপপুর পারমাণবিক বিদ্যুৎ কেন্দ্রে নিয়ন্ত্রণ দণ্ডের মাধ্যমে ইউরেনিয়াম-২৩৫ এর শৃঙ্খল বিক্রিয়া নিয়ন্ত্রণ করে কার্বনমুক্ত বিপুল বিদ্যুৎ (২৪০০ মেগাওয়াট) উৎপাদনের প্রস্তুতি চলছে।',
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

export function NuclearDecayLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
