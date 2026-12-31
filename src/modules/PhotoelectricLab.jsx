import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  ChevronDown,
  ChevronRight,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sun,
  Trash2,
  Zap,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { toBengaliNumber } from '../data/subjects';

const HC_EV_NM = 1239.84193; // h*c in eV·nm
const C_LIGHT = 2.99792458e8; // m/s
const H_EV_S = 4.135667696e-15; // eV·s

const METALS = [
  { id: 'cs', name: 'সিজিয়াম (Cs)', phi: 2.14, color: '#eab308' },
  { id: 'na', name: 'সোডিয়াম (Na)', phi: 2.28, color: '#94a3b8' },
  { id: 'zn', name: 'দস্তা (Zn)', phi: 4.30, color: '#64748b' },
  { id: 'cu', name: 'তামা (Cu)', phi: 4.70, color: '#d97706' },
];

function formatNum(value, decimals = 2) {
  if (!Number.isFinite(value)) return '0';
  return Number(value.toFixed(decimals)).toString();
}

function wavelengthToColor(nm) {
  if (nm < 380) {
    // Stylized vivid UV glow
    return { r: 168, g: 85, b: 247, css: '#a855f7', label: 'অতিবেগুনি (UV)' };
  }
  const w = Math.max(380, Math.min(700, nm));
  let r = 0;
  let g = 0;
  let b = 0;
  if (w < 440) {
    r = -(w - 440) / 60;
    b = 1;
  } else if (w < 490) {
    g = (w - 440) / 50;
    b = 1;
  } else if (w < 510) {
    g = 1;
    b = -(w - 510) / 20;
  } else if (w < 580) {
    r = (w - 510) / 70;
    g = 1;
  } else if (w < 645) {
    r = 1;
    g = -(w - 645) / 65;
  } else {
    r = 1;
  }
  let factor = 1;
  if (w < 420) factor = 0.45 + (0.55 * (w - 380)) / 40;
  else if (w > 660) factor = 0.55 + (0.45 * (700 - w)) / 40;

  const R = Math.round(255 * Math.pow(r * factor, 0.8));
  const G = Math.round(255 * Math.pow(g * factor, 0.8));
  const B = Math.round(255 * Math.pow(b * factor, 0.8));
  const label =
    w < 450
      ? 'বেগুনি'
      : w < 485
      ? 'নীল'
      : w < 510
      ? 'সায়ান'
      : w < 565
      ? 'সবুজ'
      : w < 595
      ? 'হলুদ'
      : w < 625
      ? 'কমলা'
      : 'লাল';
  return { r: R, g: G, b: B, css: `rgb(${R}, ${G}, ${B})`, label };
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

function SimulationTab() {
  const isDark = useIsDarkMode();
  const canvasRef = useRef(null);
  const wrapperRef = useRef(null);

  const [metalId, setMetalId] = useState('na');
  const [wavelengthNm, setWavelengthNm] = useState(360);
  const [intensity, setIntensity] = useState(70);
  const [voltage, setVoltage] = useState(2.0);
  const [isPlaying, setIsPlaying] = useState(true);

  const metal = useMemo(() => METALS.find((m) => m.id === metalId) || METALS[1], [metalId]);
  const light = useMemo(() => wavelengthToColor(wavelengthNm), [wavelengthNm]);

  const photonEnergyEv = HC_EV_NM / wavelengthNm;
  const freq14 = (C_LIGHT / (wavelengthNm * 1e-9)) / 1e14; // ×10¹⁴ Hz
  const thresholdLambdaNm = HC_EV_NM / metal.phi;
  const canEject = photonEnergyEv > metal.phi;
  const kMaxEv = Math.max(0, photonEnergyEv - metal.phi);
  const stoppingPotentialV = kMaxEv; // V₀ = K_max / e

  // Photocurrent in µA
  const currentUa = useMemo(() => {
    if (!canEject) return 0;
    const iSat = intensity * 0.45;
    if (voltage <= -stoppingPotentialV) return 0;
    if (voltage < 0) {
      const ratio = (voltage + stoppingPotentialV) / Math.max(0.01, stoppingPotentialV);
      return iSat * Math.pow(ratio, 0.72);
    }
    return iSat;
  }, [canEject, intensity, voltage, stoppingPotentialV]);

  const simRef = useRef({
    photons: [],
    electrons: [],
    spawnTimer: 0,
    metal,
    wavelengthNm,
    intensity,
    voltage,
    isPlaying,
    isDark,
    canEject,
    kMaxEv,
    light,
  });

  simRef.current = {
    ...simRef.current,
    metal,
    wavelengthNm,
    intensity,
    voltage,
    isPlaying,
    isDark,
    canEject,
    kMaxEv,
    light,
  };

  const handleReset = () => {
    setMetalId('na');
    setWavelengthNm(360);
    setIntensity(70);
    setVoltage(2.0);
    setIsPlaying(true);
    simRef.current.photons = [];
    simRef.current.electrons = [];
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
      const nextHeight = nextWidth < 520 ? 320 : 370;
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

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Background
      ctx.fillStyle = st.isDark ? '#091120' : '#f1f5f9';
      ctx.fillRect(0, 0, width, height);

      // Geometry of evacuated glass tube
      const tubeW = Math.min(440, width - (width < 480 ? 52 : 120));
      const tubeH = width < 480 ? 142 : 164;
      const tubeX = (width - tubeW) / 2;
      const tubeY = width < 480 ? 78 : 88;
      const emitterX = tubeX + 26;
      const collectorX = tubeX + tubeW - 26;
      const plateTop = tubeY + 26;
      const plateBot = tubeY + tubeH - 26;
      const plateH = plateBot - plateTop;
      const gapX = collectorX - emitterX - 10;

      // Lamp positioned above tube shining diagonally onto Emitter plate
      const lampX = width * 0.52;
      const lampY = 26;

      // Spawn photons & advance physics
      if (st.isPlaying) {
        const spawnRate = 0.08 + (1 - st.intensity / 100) * 0.28; // faster at higher intensity
        st.spawnTimer += dt;
        if (st.spawnTimer >= spawnRate) {
          st.spawnTimer = 0;
          const targetY = plateTop + 14 + Math.random() * (plateH - 28);
          const dx = emitterX + 8 - lampX;
          const dy = targetY - lampY;
          const dist = Math.hypot(dx, dy);
          const speed = 260;
          st.photons.push({
            x: lampX,
            y: lampY + 10,
            vx: (dx / dist) * speed,
            vy: (dy / dist) * speed,
            targetX: emitterX + 8,
            targetY,
            color: st.light.css,
          });
        }

        // Move photons
        for (let i = st.photons.length - 1; i >= 0; i--) {
          const p = st.photons[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.x <= p.targetX || p.y >= p.targetY) {
            // Photon strikes emitter metal plate
            if (st.canEject && st.electrons.length < 48) {
              // Initial kinetic energy distributed between 0.35*K_max and K_max
              const kFrac = 0.35 + Math.random() * 0.65;
              const kEv = st.kMaxEv * kFrac;
              // Scale velocity so a 1 eV electron crosses comfortably and voltage -V0 halts it right before collector!
              const vScale = 128;
              const v0x = vScale * Math.sqrt(Math.max(0.05, kEv));
              st.electrons.push({
                x: emitterX + 10,
                y: p.targetY,
                vx: v0x,
                vy: (Math.random() - 0.5) * 18,
              });
            }
            st.photons.splice(i, 1);
          }
        }

        // Move electrons under uniform accelerating/retarding field (a = (V / gap) * factor)
        // Energy-exact scaling: ½ * v0x² / (a_unit * gapX) = kEv -> a_unit = 0.5 * vScale² / gapX
        const vScale = 128;
        const accelX = ((0.5 * vScale * vScale) / gapX) * st.voltage;
        for (let i = st.electrons.length - 1; i >= 0; i--) {
          const el = st.electrons[i];
          el.vx += accelX * dt;
          el.x += el.vx * dt;
          el.y += el.vy * dt;

          // Keep electrons inside vertical tube bounds
          if (el.y < plateTop + 4) {
            el.y = plateTop + 4;
            el.vy = Math.abs(el.vy);
          } else if (el.y > plateBot - 4) {
            el.y = plateBot - 4;
            el.vy = -Math.abs(el.vy);
          }

          if (el.x >= collectorX - 4 || el.x < emitterX + 4) {
            st.electrons.splice(i, 1);
          }
        }
      }

      // Outer circuit wires connecting Emitter (left) -> Battery -> Microammeter -> Collector (right)
      const wireBotY = height - 46;
      const wireLeftX = Math.max(18, tubeX - 18);
      const wireRightX = Math.min(width - 18, tubeX + tubeW + 18);

      ctx.strokeStyle = st.isDark ? '#64748b' : '#475569';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(emitterX, (plateTop + plateBot) / 2);
      ctx.lineTo(wireLeftX, (plateTop + plateBot) / 2);
      ctx.lineTo(wireLeftX, wireBotY);
      ctx.lineTo(wireRightX, wireBotY);
      ctx.lineTo(wireRightX, (plateTop + plateBot) / 2);
      ctx.lineTo(collectorX, (plateTop + plateBot) / 2);
      ctx.stroke();

      // Microammeter (µA) on bottom-right
      const ammX = width * 0.66;
      ctx.save();
      ctx.fillStyle = st.isDark ? '#0f172a' : '#ffffff';
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(ammX, wireBotY, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#059669';
      ctx.font = '700 10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('µA', ammX, wireBotY - 5);
      ctx.fillStyle = st.isDark ? '#6ee7b7' : '#047857';
      ctx.font = '600 8.5px "IBM Plex Mono", monospace';
      ctx.fillText(`${formatNum(st.canEject ? (st.voltage <= -st.kMaxEv ? 0 : st.intensity * 0.45) : 0, 1)}`, ammX, wireBotY + 7);
      ctx.restore();

      // DC Battery symbol on bottom-left (flips polarity hint if V < 0)
      const batX = width * 0.34;
      ctx.save();
      ctx.fillStyle = st.isDark ? '#091120' : '#f1f5f9';
      ctx.fillRect(batX - 24, wireBotY - 16, 48, 32);
      ctx.strokeStyle = st.voltage >= 0 ? '#ef4444' : '#3b82f6';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(batX - 8, wireBotY - 12);
      ctx.lineTo(batX - 8, wireBotY + 12);
      ctx.stroke();
      ctx.strokeStyle = st.voltage >= 0 ? '#3b82f6' : '#ef4444';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(batX + 8, wireBotY - 7);
      ctx.lineTo(batX + 8, wireBotY + 7);
      ctx.stroke();
      ctx.fillStyle = st.isDark ? '#e2e8f0' : '#0f172a';
      ctx.font = '700 10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${st.voltage > 0 ? '+' : ''}${formatNum(st.voltage, 1)} V`, batX, wireBotY + 28);
      ctx.restore();

      // Light beam cone from lamp onto emitter plate
      const cone = ctx.createLinearGradient(lampX, lampY, emitterX + 10, (plateTop + plateBot) / 2);
      cone.addColorStop(0, `rgba(${st.light.r}, ${st.light.g}, ${st.light.b}, ${0.08 + (st.intensity / 100) * 0.24})`);
      cone.addColorStop(1, `rgba(${st.light.r}, ${st.light.g}, ${st.light.b}, 0.04)`);
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(lampX - 10, lampY + 12);
      ctx.lineTo(lampX + 10, lampY + 12);
      ctx.lineTo(emitterX + 12, plateBot - 8);
      ctx.lineTo(emitterX + 12, plateTop + 8);
      ctx.closePath();
      ctx.fill();

      // Evacuated Quartz Glass Tube
      ctx.save();
      ctx.fillStyle = st.isDark ? 'rgba(30, 41, 59, 0.42)' : 'rgba(255, 255, 255, 0.62)';
      ctx.strokeStyle = st.isDark ? 'rgba(148, 163, 184, 0.5)' : 'rgba(100, 116, 139, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(tubeX, tubeY, tubeW, tubeH, tubeH / 2);
      ctx.fill();
      ctx.stroke();

      // Emitter metal plate (left)
      ctx.fillStyle = st.metal.color;
      ctx.fillRect(emitterX, plateTop, 10, plateH);
      ctx.strokeStyle = st.isDark ? '#f8fafc' : '#0f172a';
      ctx.lineWidth = 1;
      ctx.strokeRect(emitterX, plateTop, 10, plateH);

      // Collector plate (right)
      ctx.fillStyle = '#475569';
      ctx.fillRect(collectorX - 6, plateTop, 10, plateH);
      ctx.strokeRect(collectorX - 6, plateTop, 10, plateH);

      // Plate labels
      ctx.fillStyle = st.isDark ? '#cbd5e1' : '#334155';
      ctx.font = '600 10px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('উৎস পাত', emitterX + 5, tubeY + tubeH - 8);
      ctx.fillText('সংগ্রাহক পাত', collectorX - 1, tubeY + tubeH - 8);
      ctx.restore();

      // Animated photons (wavy glowing dots)
      st.photons.forEach((p) => {
        ctx.save();
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Animated ejected electrons (blue e-)
      st.electrons.forEach((el) => {
        ctx.save();
        ctx.fillStyle = '#38bdf8';
        ctx.shadowColor = '#0284c7';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(el.x, el.y, 4.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = '#082f49';
        ctx.font = '700 7px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('−', el.x, el.y + 0.3);
      });

      // Light source lamp fixture
      ctx.save();
      ctx.fillStyle = st.isDark ? '#1e293b' : '#334155';
      ctx.beginPath();
      ctx.roundRect(lampX - 24, 6, 48, 22, 6);
      ctx.fill();
      ctx.fillStyle = st.light.css;
      ctx.shadowColor = st.light.css;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(lampX, 28, 10, 0, Math.PI);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = st.isDark ? '#e2e8f0' : '#0f172a';
      ctx.font = '600 10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`λ = ${st.wavelengthNm} nm (${st.light.label})`, lampX + 30, 20);

      // Subtle tube vacuum watermark
      ctx.fillStyle = st.isDark ? 'rgba(148,163,184,0.35)' : 'rgba(71,85,105,0.35)';
      ctx.font = '600 10px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('বায়ুশূন্য কোয়ার্টজ নল', width / 2, tubeY + 18);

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
    <div className="space-y-4">
      <GuidedBanner text="ধাতব পাত নির্বাচন করে আপতিত আলোর তরঙ্গদৈর্ঘ্য (λ) ও তীব্রতা পরিবর্তন করুন — সূচন তরঙ্গদৈর্ঘ্যের কম হলেই ইলেকট্রন নির্গত হবে।" />
      {/* Metal Selector + Playback */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="ধাতব পাত নির্বাচন">
          {METALS.map((m) => {
            const active = m.id === metalId;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMetalId(m.id)}
                className={`min-h-[38px] rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'border-blue-600 bg-blue-600 text-white dark:border-sky-500 dark:bg-sky-500 dark:text-slate-950'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                {m.name} <span className="font-mono opacity-90">({formatNum(m.phi, 2)} eV)</span>
              </button>
            );
          })}
        </div>

        <div className="flex gap-2">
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

      {/* Canvas */}
      <div
        ref={wrapperRef}
        className="w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-950"
      >
        <canvas ref={canvasRef} className="block w-full" aria-label="আলোক তড়িৎ ক্রিয়া ভ্যাকুয়াম টিউব সিমুলেশন" />
      </div>

      {/* Threshold Alert */}
      {!canEject && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/35 dark:text-rose-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <strong>সূচন কম্পাঙ্কের চেয়ে কম — তীব্রতা বাড়ালেও ইলেকট্রন বের হবে না!</strong>{' '}
            {metal.name}-এর জন্য প্রয়োজন E &gt; {toBengaliNumber(formatNum(metal.phi, 2))} eV (অর্থাৎ λ &lt;{' '}
            {toBengaliNumber(Math.round(thresholdLambdaNm))} nm)।
          </span>
        </div>
      )}

      {/* Digital Readouts */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/80">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">ফোটন শক্তি (E = hc/λ)</div>
          <div className="mt-1 font-mono text-base font-bold tabular-nums" style={{ color: isDark ? light.css : '#0f172a' }}>
            {toBengaliNumber(formatNum(photonEnergyEv, 2))} <span className="text-xs font-normal">eV</span>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/80">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">কার্য-অপেক্ষক (φ₀)</div>
          <div className="mt-1 font-mono text-base font-bold tabular-nums text-amber-700 dark:text-amber-400">
            {toBengaliNumber(formatNum(metal.phi, 2))} <span className="text-xs font-normal">eV</span>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/80">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">সর্বোচ্চ গতিশক্তি (K_max)</div>
          <div className="mt-1 font-mono text-base font-bold tabular-nums text-blue-700 dark:text-sky-400">
            {toBengaliNumber(formatNum(kMaxEv, 2))} <span className="text-xs font-normal">eV</span>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/80">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">নিবৃত্তি বিভব (V₀)</div>
          <div className="mt-1 font-mono text-base font-bold tabular-nums text-rose-700 dark:text-rose-400">
            {toBengaliNumber(formatNum(stoppingPotentialV, 2))} <span className="text-xs font-normal">V</span>
          </div>
        </div>
        <div className="col-span-2 rounded-xl border border-slate-200 bg-white p-3 sm:col-span-1 dark:border-slate-700 dark:bg-slate-800/80">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">ফটোক্যারেন্ট (I)</div>
          <div className="mt-1 font-mono text-base font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
            {toBengaliNumber(formatNum(currentUa, 2))} <span className="text-xs font-normal">µA</span>
          </div>
        </div>
      </div>

      {/* Sliders */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800/70">
          <div className="mb-2 flex justify-between text-sm">
            <label htmlFor="pe-lambda" className="font-medium text-slate-700 dark:text-slate-200">
              তরঙ্গদৈর্ঘ্য (λ)
            </label>
            <span className="font-mono font-bold text-slate-900 dark:text-white">
              {toBengaliNumber(wavelengthNm)} nm
            </span>
          </div>
          <input
            id="pe-lambda"
            type="range"
            min="150"
            max="700"
            step="5"
            value={wavelengthNm}
            onChange={(e) => setWavelengthNm(Number(e.target.value))}
            className="h-2 w-full cursor-pointer accent-violet-600"
          />
          <div className="mt-1 flex justify-between font-mono text-[11px] text-slate-400">
            <span>150 nm (UV)</span>
            <span>ν={formatNum(freq14, 1)}×10¹⁴Hz</span>
            <span>700 nm</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800/70">
          <div className="mb-2 flex justify-between text-sm">
            <label htmlFor="pe-int" className="font-medium text-slate-700 dark:text-slate-200">
              আলোর তীব্রতা
            </label>
            <span className="font-mono font-bold text-amber-700 dark:text-amber-400">
              {toBengaliNumber(intensity)}%
            </span>
          </div>
          <input
            id="pe-int"
            type="range"
            min="10"
            max="100"
            step="5"
            value={intensity}
            onChange={(e) => setIntensity(Number(e.target.value))}
            className="h-2 w-full cursor-pointer accent-amber-500"
          />
          <div className="mt-1 flex justify-between font-mono text-[11px] text-slate-400">
            <span>10%</span>
            <span>100%</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800/70">
          <div className="mb-2 flex justify-between text-sm">
            <label htmlFor="pe-volt" className="font-medium text-slate-700 dark:text-slate-200">
              ব্যাটারির বিভব (V)
            </label>
            <span className="font-mono font-bold text-blue-700 dark:text-sky-400">
              {voltage > 0 ? `+${toBengaliNumber(formatNum(voltage, 1))}` : toBengaliNumber(formatNum(voltage, 1))} V
            </span>
          </div>
          <input
            id="pe-volt"
            type="range"
            min="-5"
            max="5"
            step="0.2"
            value={voltage}
            onChange={(e) => setVoltage(Number(e.target.value))}
            className="h-2 w-full cursor-pointer accent-blue-600"
          />
          <div className="mt-1 flex justify-between font-mono text-[11px] text-slate-400">
            <span>−5 V (নিবৃত্তি)</span>
            <span>+5 V</span>
          </div>
        </div>
      </div>
    </div>
  );
}

const PE_DERIVATION = [
  {
    title: 'ধাপ ১: প্ল্যাঙ্কের ফোটন কোয়ান্টাম শক্তি',
    formula: 'E = hν = (hc) / λ',
    explanation:
      '১৯০৫ সালে আইনস্টাইন প্রস্তাব করেন আলো শক্তির ক্ষুদ্র ক্ষুদ্র প্যাকেট বা ফোটন রূপে প্রবাহিত হয়। প্রতিটি ফোটনের শক্তি E = hν, যেখানে h = 6.626 × 10⁻³⁴ J·s।',
  },
  {
    title: 'ধাপ ২: ধাতুর কার্য-অপেক্ষক ও সূচন কম্পাঙ্ক',
    formula: 'φ<sub>0</sub> = hν<sub>0</sub> = (hc) / λ<sub>0</sub>',
    explanation:
      'কোনো ধাতব পৃষ্ঠ থেকে ইলেকট্রনকে ঠিক মুক্ত করতে ন্যূনতম যে শক্তি প্রয়োজন তাকে কার্য-অপেক্ষক (φ₀) এবং সংশ্লিষ্ট ন্যূনতম কম্পাঙ্ককে সূচন কম্পাঙ্ক (ν₀) বলে।',
  },
  {
    title: 'ধাপ ৩: শক্তির নিত্যতা থেকে আইনস্টাইনের সমীকরণ',
    formula: 'hν = φ<sub>0</sub> + K<sub>max</sub>',
    explanation:
      'একটি ফোটন একটি ইলেকট্রনের সাথে সংঘর্ষ করে তার সম্পূর্ণ শক্তি প্রদান করে। শক্তির একটি অংশ (φ₀) ইলেকট্রনটিকে ধাতু থেকে বের করতে ব্যয় হয় এবং বাকি শক্তি সর্বোচ্চ গতিশক্তি (K_max = ½mv_max²) রূপে প্রকাশ পায়।',
  },
  {
    title: 'ধাপ ৪: নিবৃত্তি বিভবের (V₀) সাথে সম্পর্ক',
    formula: 'K<sub>max</sub> = eV<sub>0</sub>   ⇒   hν = hν<sub>0</sub> + eV<sub>0</sub>',
    explanation:
      'সবচেয়ে দ্রুতগতির ইলেকট্রনকে থামাতে বিপরীত দিকে যে ন্যূনতম ঋণাত্মক বিভব V₀ দিতে হয়, তা হলো নিবৃত্তি বিভব। তখন K_max = eV₀।',
  },
  {
    title: 'ধাপ ৫: ν বনাম K_max সরলরৈখিক সমীকরণ',
    formula: 'K<sub>max</sub> = hν − φ<sub>0</sub>   (তুলনা: y = mx + c)',
    explanation:
      'এটি একটি সরলরেখার সমীকরণ, যার ঢাল সর্বদা প্ল্যাঙ্কের ধ্রুবক h (ধাতু নির্বিশেষে একই) এবং X-অক্ষ ছেদবিন্দু হলো সূচন কম্পাঙ্ক ν₀।',
  },
];

function DerivationTab() {
  const [visible, setVisible] = useState(1);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            আইনস্টাইনের আলোক-তড়িৎ সমীকরণ প্রতিপাদন
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            ধাপ {toBengaliNumber(visible)} / {toBengaliNumber(PE_DERIVATION.length)}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setVisible(PE_DERIVATION.length)}
            disabled={visible >= PE_DERIVATION.length}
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
        {PE_DERIVATION.slice(0, visible).map((step, i) => (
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

      {visible < PE_DERIVATION.length && (
        <button
          type="button"
          onClick={() => setVisible((s) => Math.min(PE_DERIVATION.length, s + 1))}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer dark:bg-sky-500 dark:text-slate-950"
        >
          পরবর্তী ধাপ
          <ChevronRight className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

const PE_WHY = [
  {
    q: 'সূচন কম্পাঙ্কের নিচে তীব্রতা বাড়ালেও ইলেকট্রন নির্গত হয় না কেন?',
    a: 'একটি ফোটন কেবল একটি ইলেকট্রনের সাথেই মিথস্ক্রিয়া করে। তীব্রতা বাড়ালে প্রতি সেকেন্ডে আপতিত ফোটনের সংখ্যা বাড়ে, কিন্তু প্রতিটি ফোটনের একক শক্তি (hν) বাড়ে না। তাই ν < ν₀ হলে কোনো ফোটনেরই ইলেকট্রন মুক্ত করার মতো ন্যূনতম শক্তি (φ₀) থাকে না।',
    formula: 'ν < ν<sub>0</sub>   ⇒   hν < φ<sub>0</sub>   ⇒   K<sub>max</sub> = 0',
  },
  {
    q: 'তীব্রতা বাড়ালে প্রবাহ বাড়ে কিন্তু গতিশক্তি বাড়ে না কেন?',
    a: 'তীব্রতা বৃদ্ধি মানে প্রতি সেকেন্ডে বেশি সংখ্যক ফোটন ধাতব পাতে পড়া। ফলে (যদি ν > ν₀ হয়) বেশি সংখ্যক ইলেকট্রন নির্গত হয় এবং ফটোক্যারেন্ট I বৃদ্ধি পায়। কিন্তু প্রতিটি ফোটনের শক্তি hν অপরিবর্তিত থাকায় নির্গত ইলেকট্রনের সর্বোচ্চ গতিশক্তি K_max = hν − φ₀ একই থাকে।',
    formula: 'I ∝ তীব্রতা   |   K<sub>max</sub> ∝ ν (তীব্রতা নিরপেক্ষ)',
  },
  {
    q: 'আইনস্টাইন আলোক তড়িৎ ক্রিয়ার জন্য নোবেল পেয়েছিলেন কেন?',
    a: 'চিরায়ত তরঙ্গ তত্ত্ব দিয়ে আলোক তড়িৎ ক্রিয়ার সূচন কম্পাঙ্ক ও তাৎক্ষণিক নির্গমন ব্যাখ্যা করা সম্ভব ছিল না। ১৯০৫ সালে আইনস্টাইন ফোটন কোয়ান্টাম ধারণার মাধ্যমে এটি নিখুঁতভাবে ব্যাখ্যা করেন, যা কোয়ান্টাম পদার্থবিজ্ঞানের ভিত্তি স্থাপন করে এবং এজন্য ১৯২১ সালে তিনি পদার্থবিজ্ঞানে নোবেল পুরস্কার লাভ করেন।',
    formula: 'নোবেল পুরস্কার (১৯২১): আলোক তড়িৎ ক্রিয়ার সূত্র',
  },
];

function WhyHowTab() {
  const [openIdx, setOpenIdx] = useState(0);

  return (
    <div className="space-y-3">
      {PE_WHY.map((item, idx) => {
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
  const [metalId, setMetalId] = useState('na');
  const [freq14, setFreq14] = useState(9.0); // ×10¹⁴ Hz
  const [rows, setRows] = useState([]);

  const metal = METALS.find((m) => m.id === metalId) || METALS[1];
  const nu0_14 = (metal.phi / H_EV_S) / 1e14;
  const curE = H_EV_S * freq14 * 1e14;
  const curKmax = Math.max(0, curE - metal.phi);

  const recordReading = () => {
    setRows((prev) =>
      [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          nu14: freq14,
          kMax: curKmax,
        },
      ].sort((a, b) => a.nu14 - b.nu14)
    );
  };

  // SVG Graph: x = ν (×10¹⁴ Hz: 3..20), y = K_max (eV: 0..6.5)
  const svgW = 390;
  const svgH = 240;
  const padL = 48;
  const padR = 20;
  const padT = 18;
  const padB = 42;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const minNu = 3;
  const maxNu = 20;
  const maxK = 6.5;

  const mapX = (n) => padL + ((n - minNu) / (maxNu - minNu)) * plotW;
  const mapY = (k) => padT + plotH - (Math.min(maxK, k) / maxK) * plotH;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <PracticalStepHeader
          step={1}
          title="পরীক্ষার মান ঠিক করুন"
          hint="ধাতব পাত ও আপতিত আলোর কম্পাঙ্ক (ν) নির্বাচন করুন।"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            ভার্চুয়াল ব্যবহারিক: ν বনাম K_max লেখচিত্র ও সূচন কম্পাঙ্ক (ν₀)
          </h3>
          <span className="font-mono text-xs text-rose-600 dark:text-rose-400">
            ν₀ = {formatNum(nu0_14, 2)} ×10¹⁴ Hz
          </span>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {METALS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setMetalId(m.id);
                setRows([]);
              }}
              className={`min-h-[40px] rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                metalId === m.id
                  ? 'border-blue-600 bg-blue-600 text-white dark:border-sky-500 dark:bg-sky-500 dark:text-slate-950'
                  : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200'
              }`}
            >
              {m.name}
            </button>
          ))}
        </div>

        <div className="mt-3">
          <div className="mb-1 flex justify-between text-xs">
            <label htmlFor="prac-nu" className="text-slate-600 dark:text-slate-300">
              কম্পাঙ্ক ν পরিবর্তন করুন
            </label>
            <span className="font-mono font-bold text-blue-700 dark:text-sky-400">
              {formatNum(freq14, 1)} ×10¹⁴ Hz
            </span>
          </div>
          <input
            id="prac-nu"
            type="range"
            min="4"
            max="20"
            step="0.5"
            value={freq14}
            onChange={(e) => setFreq14(Number(e.target.value))}
            className="h-2 w-full accent-blue-600 cursor-pointer"
          />
        </div>

        <div className="mt-4 border-t border-slate-200/80 pt-3.5 dark:border-slate-700">
          <PracticalStepHeader
            step={2}
            title="রিডিং সংগ্রহ করুন"
            hint="প্রতিটি কম্পাঙ্কের জন্য সর্বোচ্চ গতিশক্তি (K_max) সারণিতে যোগ করুন।"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-900/60">
            <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
              E = {formatNum(curE, 2)} eV • K_max = <strong className="text-emerald-700 dark:text-emerald-400">{formatNum(curKmax, 2)} eV</strong>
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
          hint="ν বনাম K_max সরলরেখার মাধ্যমে সূচন কম্পাঙ্ক (ν₀) যাচাই করুন।"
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
            ভিন্ন ভিন্ন কম্পাঙ্ক ν নির্বাচন করে <strong>“রিডিং নিন”</strong> ক্লিক করুন এবং ν₀ ছেদবিন্দু দেখুন।
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[380px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  <th className="py-2 pr-2 font-semibold">ক্রম</th>
                  <th className="py-2 px-2 font-semibold">কম্পাঙ্ক ν (×10¹⁴ Hz)</th>
                  <th className="py-2 px-2 font-semibold">K_max (eV)</th>
                  <th className="py-2 pl-2 text-right font-semibold">মুছুন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums dark:divide-slate-700/60">
                {rows.map((r, i) => (
                  <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                    <td className="py-2 pr-2">{toBengaliNumber(i + 1)}</td>
                    <td className="py-2 px-2 font-semibold text-blue-700 dark:text-sky-400">
                      {formatNum(r.nu14, 1)}
                    </td>
                    <td className="py-2 px-2 font-bold text-emerald-700 dark:text-emerald-400">
                      {formatNum(r.kMax, 2)}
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

      {/* ν vs K_max Graph */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <h4 className="mb-2 text-sm font-bold text-slate-900 dark:text-white">
          ν বনাম K_max লেখচিত্র (ঢাল = h, ছেদক = ν₀)
        </h4>
        <div className="overflow-x-auto">
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="mx-auto block w-full min-w-[320px] max-w-[480px]">
          {[5, 10, 15, 20].map((nv) => (
            <g key={nv}>
              <line x1={mapX(nv)} y1={padT} x2={mapX(nv)} y2={padT + plotH} stroke={isDark ? '#334155' : '#e2e8f0'} />
              <text x={mapX(nv)} y={padT + plotH + 15} textAnchor="middle" fontSize="9" fill={isDark ? '#94a3b8' : '#64748b'}>
                {nv}
              </text>
            </g>
          ))}
          {[0, 2, 4, 6].map((kv) => (
            <g key={kv}>
              <line x1={padL} y1={mapY(kv)} x2={padL + plotW} y2={mapY(kv)} stroke={isDark ? '#334155' : '#e2e8f0'} />
              <text x={padL - 7} y={mapY(kv) + 3} textAnchor="end" fontSize="9" fill={isDark ? '#94a3b8' : '#64748b'}>
                {kv}
              </text>
            </g>
          ))}
          <line x1={padL} y1={padT + plotH} x2={padL + plotW} y2={padT + plotH} stroke={isDark ? '#94a3b8' : '#334155'} strokeWidth="1.5" />
          <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke={isDark ? '#94a3b8' : '#334155'} strokeWidth="1.5" />
          {/* Theoretical straight line from ν₀ */}
          <line
            x1={mapX(Math.max(minNu, nu0_14))}
            y1={mapY(0)}
            x2={mapX(maxNu)}
            y2={mapY(Math.max(0, H_EV_S * maxNu * 1e14 - metal.phi))}
            stroke="#f59e0b"
            strokeWidth="2.2"
            strokeDasharray="5 4"
          />
          {/* Threshold ν₀ marker */}
          {nu0_14 >= minNu && nu0_14 <= maxNu && (
            <g>
              <circle cx={mapX(nu0_14)} cy={mapY(0)} r="4.5" fill="#f43f5e" />
              <text x={mapX(nu0_14)} y={mapY(0) - 8} textAnchor="middle" fontSize="9" fontWeight="700" fill="#f43f5e">
                ν₀
              </text>
            </g>
          )}
          {rows.map((r) => (
            <circle
              key={r.id}
              cx={mapX(r.nu14)}
              cy={mapY(r.kMax)}
              r="4.5"
              fill={isDark ? '#38bdf8' : '#2563eb'}
              stroke={isDark ? '#0f172a' : '#fff'}
              strokeWidth="1.5"
            />
          ))}
          <text x={padL + plotW / 2} y={svgH - 8} textAnchor="middle" fontSize="11" fontWeight="600" fill={isDark ? '#e2e8f0' : '#1e293b'}>
            কম্পাঙ্ক ν (×10¹⁴ Hz)
          </text>
          <text x={14} y={padT + plotH / 2} textAnchor="middle" fontSize="11" fontWeight="600" fill={isDark ? '#e2e8f0' : '#1e293b'} transform={`rotate(-90 14 ${padT + plotH / 2})`}>
            K_max (eV)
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
      icon: Sun,
      title: 'সোলার প্যানেল (Solar Cell)',
      tag: 'নবায়নযোগ্য বিদ্যুৎ শক্তি',
      accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      desc: 'সিলিকন সেমিকন্ডাক্টরে সূর্যালোকের ফোটন পড়লে ইলেকট্রন মুক্ত হয় এবং p-n জাংশনের অভ্যন্তরীণ তড়িৎ ক্ষেত্রের প্রভাবে বিদ্যুৎ প্রবাহ তৈরি করে—এভাবেই সৌরশক্তি সরাসরি বিদ্যুৎ শক্তিতে রূপান্তরিত হয়।',
    },
    {
      icon: Camera,
      title: 'ডিজিটাল ক্যামেরার CCD/CMOS সেন্সর',
      tag: 'ইমেজ ক্যাপচারিং',
      accent: 'bg-blue-100 text-blue-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'ক্যামেরার লেন্স দিয়ে প্রবেশ করা আলো কোটি কোটি ক্ষুদ্র ফটো-ডায়োড পিক্সেলে আঘাত করে। প্রতিটি পিক্সেল আলোর তীব্রতা অনুযায়ী ইলেকট্রন চার্জ তৈরি করে, যা ডিজিটাল ছবি হিসেবে সংরক্ষিত হয়।',
    },
    {
      icon: Zap,
      title: 'অটোমেটিক স্ট্রিট লাইট ও লিফট সেন্সর',
      tag: 'স্বয়ংক্রিয় নিরাপত্তা ও নিয়ন্ত্রণ',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'দিনে সূর্যের আলোয় ফটো-সেন্সর সক্রিয় থাকে বলে রাস্তার বাতি বন্ধ থাকে, আর সন্ধ্যায় আলো কমলে স্বয়ংক্রিয়ভাবে জ্বলে ওঠে। একইভাবে লিফটের দরজায় অদৃশ্য আলোর রশ্মি বাধা পেলে দরজা বন্ধ হয় না।',
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {apps.map((app) => {
        const Icon = app.icon;
        return (
          <div key={app.title} className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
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
          </div>
        );
      })}
    </div>
  );
}

export function PhotoelectricLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
