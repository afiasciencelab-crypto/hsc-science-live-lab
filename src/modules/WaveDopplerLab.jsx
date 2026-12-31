import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronRight,
  HeartPulse,
  Pause,
  Play,
  Plus,
  Radar,
  RotateCcw,
  Sparkles,
  Trash2,
  Volume2,
  Waves,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { toBengaliNumber } from '../data/subjects';

const V_SOUND = 340; // m/s (standard speed of sound in air)
const STRING_WAVE_SPEED = 120; // m/s for virtual standing-wave practical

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

function StandingWaveCanvas({ harmonic, frequencyHz, isPlaying, showEnvelope }) {
  const isDark = useIsDarkMode();
  const canvasRef = useRef(null);
  const wrapperRef = useRef(null);

  const stateRef = useRef({
    phase: 0,
    harmonic,
    frequencyHz,
    isPlaying,
    showEnvelope,
    isDark,
  });

  stateRef.current = { harmonic, frequencyHz, isPlaying, showEnvelope, isDark };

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
      const nextHeight = nextWidth < 520 ? 270 : 320;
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

      if (st.isPlaying) {
        // Visual angular frequency scaled smoothly from slider frequency (100-800 Hz)
        const omegaVis = 2.2 + ((st.frequencyHz - 100) / 700) * 10.5;
        st.phase += dt * omegaVis;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Background
      const bg = ctx.createLinearGradient(0, 0, 0, height);
      if (st.isDark) {
        bg.addColorStop(0, '#0b1628');
        bg.addColorStop(1, '#111e33');
      } else {
        bg.addColorStop(0, '#f0f7ff');
        bg.addColorStop(1, '#f8fafc');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      const padX = width < 480 ? 24 : 42;
      const stringW = width - padX * 2;
      const midY = height / 2;
      const amp = Math.min(82, height * 0.3);
      const n = st.harmonic;

      // Grid
      ctx.strokeStyle = st.isDark ? 'rgba(148, 163, 184, 0.1)' : 'rgba(15, 23, 42, 0.07)';
      ctx.lineWidth = 1;
      for (let gx = padX; gx <= padX + stringW; gx += stringW / 8) {
        ctx.beginPath();
        ctx.moveTo(gx, 24);
        ctx.lineTo(gx, height - 28);
        ctx.stroke();
      }

      // Equilibrium axis
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = st.isDark ? 'rgba(148, 163, 184, 0.45)' : 'rgba(71, 85, 105, 0.4)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(padX, midY);
      ctx.lineTo(padX + stringW, midY);
      ctx.stroke();
      ctx.restore();

      // Upper & Lower dashed envelope curves
      if (st.showEnvelope) {
        ctx.save();
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = st.isDark ? 'rgba(56, 189, 248, 0.38)' : 'rgba(2, 132, 199, 0.32)';
        ctx.lineWidth = 1.5;

        [1, -1].forEach((sign) => {
          ctx.beginPath();
          for (let i = 0; i <= 140; i++) {
            const u = i / 140;
            const x = padX + u * stringW;
            const y = midY - sign * amp * Math.sin(n * Math.PI * u);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        });
        ctx.restore();
      }

      // Translucent filled standing-wave loop region
      ctx.save();
      const cosT = Math.cos(st.phase);
      ctx.fillStyle = st.isDark ? 'rgba(56, 189, 248, 0.14)' : 'rgba(2, 132, 199, 0.12)';
      ctx.beginPath();
      ctx.moveTo(padX, midY);
      for (let i = 0; i <= 140; i++) {
        const u = i / 140;
        const x = padX + u * stringW;
        const y = midY - amp * Math.sin(n * Math.PI * u) * cosT;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(padX + stringW, midY);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Active vibrating string
      ctx.save();
      ctx.strokeStyle = st.isDark ? '#38bdf8' : '#0284c7';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i <= 160; i++) {
        const u = i / 160;
        const x = padX + u * stringW;
        const y = midY - amp * Math.sin(n * Math.PI * u) * cosT;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();

      // Antinode vertical amplitude guide & glowing markers (n antinodes)
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5) / n;
        const ax = padX + u * stringW;
        const ay = midY - amp * Math.sin(n * Math.PI * u) * cosT;

        ctx.save();
        ctx.setLineDash([2, 3]);
        ctx.strokeStyle = st.isDark ? 'rgba(52, 211, 153, 0.4)' : 'rgba(16, 185, 129, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(ax, midY - amp);
        ctx.lineTo(ax, midY + amp);
        ctx.stroke();
        ctx.restore();

        // Moving antinode bead
        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.arc(ax, ay, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = st.isDark ? '#0f172a' : '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Label 'A'
        ctx.fillStyle = st.isDark ? '#6ee7b7' : '#047857';
        ctx.font = '700 11px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('A', ax, midY - amp - 10);
      }

      // Nodes markers (n + 1 nodes)
      for (let k = 0; k <= n; k++) {
        const u = k / n;
        const nx = padX + u * stringW;

        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.arc(nx, midY, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = st.isDark ? '#0f172a' : '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Label 'N'
        ctx.fillStyle = st.isDark ? '#fda4af' : '#be123c';
        ctx.font = '700 11px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('N', nx, midY + amp + 18);
      }

      // Fixed wall clamps at both ends
      ctx.fillStyle = st.isDark ? '#475569' : '#334155';
      ctx.fillRect(padX - 10, midY - 30, 10, 60);
      ctx.fillRect(padX + stringW, midY - 30, 10, 60);

      // Legend chip inside canvas top-left
      ctx.save();
      ctx.fillStyle = st.isDark ? 'rgba(15, 23, 42, 0.85)' : 'rgba(255, 255, 255, 0.9)';
      ctx.strokeStyle = st.isDark ? 'rgba(71, 85, 105, 0.5)' : 'rgba(148, 163, 184, 0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(12, 10, width < 420 ? 210 : 258, 26, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(24, 23, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = st.isDark ? '#e2e8f0' : '#0f172a';
      ctx.font = '600 11px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`নিস্পন্দ (N): ${toBengaliNumber(n + 1)}`, 33, 23.5);

      const offset2 = width < 420 ? 114 : 138;
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.arc(offset2, 23, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = st.isDark ? '#e2e8f0' : '#0f172a';
      ctx.fillText(`সুস্পন্দ (A): ${toBengaliNumber(n)}`, offset2 + 9, 23.5);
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

  return (
    <div
      ref={wrapperRef}
      className="w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
    >
      <canvas ref={canvasRef} className="block w-full" aria-label="স্থির তরঙ্গের নিস্পন্দ ও সুস্পন্দ বিন্দু সিমুলেশন" />
    </div>
  );
}

function DopplerCanvas({ sourceSpeed, baseFreq, isPlaying, resetSignal }) {
  const isDark = useIsDarkMode();
  const canvasRef = useRef(null);
  const wrapperRef = useRef(null);
  const [phaseLabel, setPhaseLabel] = useState('approaching'); // approaching | passing | receding

  const simRef = useRef({
    srcX: 80,
    wavefronts: [],
    emitTimer: 0,
    simTime: 0,
    isPlaying,
    sourceSpeed,
    baseFreq,
    isDark,
    lastPhase: 'approaching',
    lastReset: resetSignal,
  });

  simRef.current.isPlaying = isPlaying;
  simRef.current.sourceSpeed = sourceSpeed;
  simRef.current.baseFreq = baseFreq;
  simRef.current.isDark = isDark;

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
      const nextHeight = nextWidth < 520 ? 290 : 340;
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

      if (st.lastReset !== resetSignal) {
        st.lastReset = resetSignal;
        st.srcX = 50;
        st.wavefronts = [];
        st.emitTimer = 0;
        st.simTime = 0;
      }

      // Visual speed of sound in pixels/sec so waves expand smoothly across the frame
      const cPx = Math.max(92, width * 0.17);
      const vSrcPx = (st.sourceSpeed / V_SOUND) * cPx;
      const emitInterval = Math.max(0.18, 0.44 - ((st.baseFreq - 200) / 400) * 0.22);
      const roadY = height * 0.56;
      const obsX = width * 0.62;

      if (st.isPlaying) {
        st.simTime += dt;
        st.srcX += vSrcPx * dt;
        st.emitTimer += dt;

        if (st.emitTimer >= emitInterval) {
          st.emitTimer = 0;
          st.wavefronts.push({ x: st.srcX, y: roadY - 12, born: st.simTime });
        }

        // Prune expired wavefronts
        st.wavefronts = st.wavefronts.filter((wf) => (st.simTime - wf.born) * cPx < width * 1.15);

        // Wrap ambulance seamlessly once it drives past the right edge
        if (st.srcX > width + 55) {
          st.srcX = -45;
          st.wavefronts = [];
        }
      }

      const nextPhase =
        Math.abs(st.srcX - obsX) < 22
          ? 'passing'
          : st.srcX < obsX
          ? 'approaching'
          : 'receding';
      if (nextPhase !== st.lastPhase) {
        st.lastPhase = nextPhase;
        setPhaseLabel(nextPhase);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Sky & backdrop
      const sky = ctx.createLinearGradient(0, 0, 0, roadY + 20);
      if (st.isDark) {
        sky.addColorStop(0, '#091426');
        sky.addColorStop(1, '#15253e');
      } else {
        sky.addColorStop(0, '#dbeafe');
        sky.addColorStop(1, '#f1f5f9');
      }
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      // Road strip
      ctx.fillStyle = st.isDark ? '#1e293b' : '#475569';
      ctx.fillRect(0, roadY + 6, width, 42);
      ctx.save();
      ctx.setLineDash([16, 14]);
      ctx.strokeStyle = st.isDark ? '#475569' : '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, roadY + 27);
      ctx.lineTo(width, roadY + 27);
      ctx.stroke();
      ctx.restore();

      // Expanding circular wavefronts
      st.wavefronts.forEach((wf) => {
        const radius = (st.simTime - wf.born) * cPx;
        const alpha = Math.max(0.08, 1 - radius / (width * 0.85));
        ctx.strokeStyle = st.isDark
          ? `rgba(56, 189, 248, ${alpha * 0.85})`
          : `rgba(2, 132, 199, ${alpha * 0.8})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(wf.x, wf.y, radius, 0, Math.PI * 2);
        ctx.stroke();
      });

      // Stationary Observer standing slightly above road center-right
      const obsY = roadY + 6;
      ctx.save();
      // Subtle glow indicating approaching (higher pitch) vs receding (lower pitch)
      const obsColor =
        nextPhase === 'approaching'
          ? '#f43f5e'
          : nextPhase === 'receding'
          ? '#3b82f6'
          : '#f59e0b';
      ctx.fillStyle = st.isDark ? 'rgba(15, 23, 42, 0.7)' : 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(obsX, obsY - 18, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = obsColor;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Stick figure observer
      ctx.fillStyle = obsColor;
      ctx.beginPath();
      ctx.arc(obsX, obsY - 24, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = obsColor;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(obsX, obsY - 19);
      ctx.lineTo(obsX, obsY - 6);
      ctx.stroke();

      ctx.fillStyle = st.isDark ? '#e2e8f0' : '#0f172a';
      ctx.font = '700 10px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('শ্রোতা', obsX, obsY + 62);
      ctx.restore();

      // Ambulance / sound source body
      const ax = st.srcX;
      const ay = roadY + 6;
      ctx.save();
      // Ambulance box
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(ax - 28, ay - 28, 44, 24, 4);
      ctx.fill();
      ctx.stroke();
      // Cab
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.roundRect(ax + 14, ay - 20, 14, 16, 3);
      ctx.fill();
      ctx.stroke();
      // Windshield
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ax + 18, ay - 17, 8, 7);
      // Red cross
      ctx.fillStyle = '#e11d48';
      ctx.fillRect(ax - 13, ay - 22, 4, 12);
      ctx.fillRect(ax - 17, ay - 18, 12, 4);
      // Siren beacon
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(ax + 6, ay - 30, 4, 0, Math.PI * 2);
      ctx.fill();
      // Wheels
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(ax - 15, ay - 3, 6, 0, Math.PI * 2);
      ctx.arc(ax + 14, ay - 3, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.arc(ax - 15, ay - 3, 2.5, 0, Math.PI * 2);
      ctx.arc(ax + 14, ay - 3, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Label compressed front / stretched behind
      ctx.font = '600 11px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'center';
      if (st.sourceSpeed > 15) {
        ctx.fillStyle = st.isDark ? '#fda4af' : '#be123c';
        ctx.fillText('সংকুচিত (λ′ ছোট → f′ বেশি)', Math.min(width - 80, ax + 88), 32);
        ctx.fillStyle = st.isDark ? '#93c5fd' : '#1d4ed8';
        ctx.fillText('প্রসারিত (λ′ বড় → f′ কম)', Math.max(80, ax - 90), 32);
      }

      // Live pitch chip bottom-left
      const fApp = baseFreq * (V_SOUND / Math.max(1, V_SOUND - st.sourceSpeed));
      const fRec = baseFreq * (V_SOUND / (V_SOUND + st.sourceSpeed));
      const activeFreq =
        nextPhase === 'approaching'
          ? fApp
          : nextPhase === 'receding'
          ? fRec
          : st.baseFreq;
      const statusText =
        nextPhase === 'approaching'
          ? `আগমন: f′ ≈ ${toBengaliNumber(formatNum(activeFreq, 1))} Hz (তীক্ষ্ণ)`
          : nextPhase === 'receding'
          ? `প্রস্থান: f′ ≈ ${toBengaliNumber(formatNum(activeFreq, 1))} Hz (গম্ভীর)`
          : `অতিক্রম করছে: f₀ = ${toBengaliNumber(st.baseFreq)} Hz`;

      ctx.save();
      ctx.font = '700 11px "Hind Siliguri", sans-serif';
      const chipW = ctx.measureText(statusText).width + 20;
      ctx.fillStyle = st.isDark ? 'rgba(15, 23, 42, 0.88)' : 'rgba(255, 255, 255, 0.94)';
      ctx.strokeStyle = obsColor;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(12, height - 36, chipW, 25, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = obsColor;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(statusText, 22, height - 23);
      ctx.restore();

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      cancelAnimationFrame(resizeRaf);
      ro.disconnect();
    };
  }, [resetSignal, baseFreq]);

  return (
    <div className="space-y-2">
      <div
        ref={wrapperRef}
        className="w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
      >
        <canvas ref={canvasRef} className="block w-full" aria-label="ডপলার ক্রিয়া অ্যাম্বুলেন্স ও শব্দ তরঙ্গমুখ সিমুলেশন" />
      </div>
      <div className="text-center text-xs text-slate-500 dark:text-slate-400">
        বর্তমান অবস্থা:{' '}
        <span className="font-semibold text-slate-800 dark:text-slate-200">
          {phaseLabel === 'approaching'
            ? 'উৎস শ্রোতার দিকে এগিয়ে আসছে (উচ্চ কম্পাঙ্ক)'
            : phaseLabel === 'receding'
            ? 'উৎস শ্রোতা থেকে দূরে সরে যাচ্ছে (নিম্ন কম্পাঙ্ক)'
            : 'উৎস শ্রোতাকে অতিক্রম করছে'}
        </span>
      </div>
    </div>
  );
}

function SimulationTab() {
  const [mode, setMode] = useState('standing'); // standing | doppler
  const [isPlaying, setIsPlaying] = useState(true);

  // Standing wave state
  const [harmonic, setHarmonic] = useState(2);
  const [standingFreq, setStandingFreq] = useState(320);
  const [showEnvelope, setShowEnvelope] = useState(true);

  // Doppler state
  const [sourceSpeed, setSourceSpeed] = useState(110);
  const [baseFreq, setBaseFreq] = useState(400);
  const [resetSignal, setResetSignal] = useState(0);

  const fApproach = baseFreq * (V_SOUND / Math.max(1, V_SOUND - sourceSpeed));
  const fRecede = baseFreq * (V_SOUND / (V_SOUND + sourceSpeed));

  return (
    <div className="space-y-4">
      {/* Mode Toggle + Playback */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-900/70">
          <button
            type="button"
            onClick={() => setMode('standing')}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors cursor-pointer ${
              mode === 'standing'
                ? 'bg-white text-blue-700 shadow-xs dark:bg-slate-800 dark:text-sky-400'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Waves className="h-4 w-4" />
            স্থির তরঙ্গ
          </button>
          <button
            type="button"
            onClick={() => setMode('doppler')}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors cursor-pointer ${
              mode === 'doppler'
                ? 'bg-white text-rose-700 shadow-xs dark:bg-slate-800 dark:text-rose-400'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Volume2 className="h-4 w-4" />
            ডপলার ক্রিয়া
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setIsPlaying((v) => !v)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-emerald-700 cursor-pointer dark:bg-emerald-500 dark:text-slate-950"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {isPlaying ? 'বিরতি' : 'চালু করুন'}
          </button>
          {mode === 'doppler' && (
            <button
              type="button"
              onClick={() => setResetSignal((n) => n + 1)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <RotateCcw className="h-4 w-4" />
              রিসেট
            </button>
          )}
        </div>
      </div>

      <GuidedBanner
        text={
          mode === 'standing'
            ? 'হারমোনিক সংখ্যা (n = ১–৪) নির্বাচন করে স্থির তরঙ্গের নিস্পন্দ বিন্দু (N) ও সুস্পন্দ বিন্দু (A) গণনা করুন।'
            : 'উৎসের বেগ (vₛ) বাড়িয়ে বা কমিয়ে কাছে আসার সময় ও দূরে যাওয়ার সময় আপাত কম্পাঙ্কের (f′) পরিবর্তন দেখুন।'
        }
      />

      {mode === 'standing' ? (
        <>
          <StandingWaveCanvas
            harmonic={harmonic}
            frequencyHz={standingFreq}
            isPlaying={isPlaying}
            showEnvelope={showEnvelope}
          />

          {/* Readout Strip directly below Canvas */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-slate-200 bg-white p-3 text-center dark:border-slate-700 dark:bg-slate-800/80">
              <div className="text-[11px] text-slate-500 dark:text-slate-400 sm:text-xs">নিস্পন্দ (N)</div>
              <div className="mt-1 font-mono text-base font-bold text-rose-700 dark:text-rose-400 sm:text-lg">
                {toBengaliNumber(harmonic + 1)} টি
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3 text-center dark:border-slate-700 dark:bg-slate-800/80">
              <div className="text-[11px] text-slate-500 dark:text-slate-400 sm:text-xs">সুস্পন্দ (A)</div>
              <div className="mt-1 font-mono text-base font-bold text-emerald-700 dark:text-emerald-400 sm:text-lg">
                {toBengaliNumber(harmonic)} টি
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3 text-center dark:border-slate-700 dark:bg-slate-800/80">
              <div className="text-[11px] text-slate-500 dark:text-slate-400 sm:text-xs">তরঙ্গদৈর্ঘ্য (λ)</div>
              <div className="mt-1 font-mono text-base font-bold text-blue-700 dark:text-sky-400 sm:text-lg">
                {harmonic === 2 ? 'L' : `${toBengaliNumber(2)}L/${toBengaliNumber(harmonic)}`}
              </div>
            </div>
          </div>

          {/* Harmonic Selector & Envelope Toggle immediately below readouts */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800/70">
              <div className="mb-2 flex items-center justify-between text-sm font-medium text-slate-700 dark:text-slate-200">
                <span>হারমোনিক সংখ্যা (n)</span>
                <label className="inline-flex items-center gap-1.5 text-xs font-normal text-slate-500 dark:text-slate-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showEnvelope}
                    onChange={(e) => setShowEnvelope(e.target.checked)}
                    className="accent-blue-600"
                  />
                  এনভেলপ রেখা
                </label>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {[1, 2, 3, 4].map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setHarmonic(h)}
                    className={`min-h-[42px] rounded-lg border text-sm font-bold transition-colors cursor-pointer ${
                      harmonic === h
                        ? 'border-blue-600 bg-blue-600 text-white dark:border-sky-500 dark:bg-sky-500 dark:text-slate-950'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200'
                    }`}
                  >
                    n = {toBengaliNumber(h)}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800/70">
              <div className="mb-2 flex items-center justify-between">
                <label htmlFor="sw-freq" className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  কম্পনের গতি / কম্পাঙ্ক
                </label>
                <span className="font-mono text-sm font-bold tabular-nums text-blue-700 dark:text-sky-400">
                  {toBengaliNumber(standingFreq)} Hz
                </span>
              </div>
              <input
                id="sw-freq"
                type="range"
                min="100"
                max="800"
                step="10"
                value={standingFreq}
                onChange={(e) => setStandingFreq(Number(e.target.value))}
                className="h-2 w-full cursor-pointer accent-blue-600 dark:accent-sky-400"
              />
              <div className="mt-1 flex justify-between font-mono text-[11px] text-slate-400">
                <span>100 Hz</span>
                <span>800 Hz</span>
              </div>
            </div>
          </div>
        </>
      ) : (
        <>
          <DopplerCanvas
            sourceSpeed={sourceSpeed}
            baseFreq={baseFreq}
            isPlaying={isPlaying}
            resetSignal={resetSignal}
          />

          {/* Readouts directly below Canvas */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-slate-200 bg-white p-3 text-center dark:border-slate-700 dark:bg-slate-800/80">
              <div className="text-[11px] text-slate-500 dark:text-slate-400 sm:text-xs">আগমনে (f′)</div>
              <div className="mt-1 font-mono text-base font-bold tabular-nums text-rose-700 dark:text-rose-400 sm:text-lg">
                {toBengaliNumber(formatNum(fApproach, 1))} <span className="text-xs font-normal">Hz</span>
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3 text-center dark:border-slate-700 dark:bg-slate-800/80">
              <div className="text-[11px] text-slate-500 dark:text-slate-400 sm:text-xs">প্রস্থানে (f′)</div>
              <div className="mt-1 font-mono text-base font-bold tabular-nums text-blue-700 dark:text-sky-400 sm:text-lg">
                {toBengaliNumber(formatNum(fRecede, 1))} <span className="text-xs font-normal">Hz</span>
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3 text-center dark:border-slate-700 dark:bg-slate-800/80">
              <div className="text-[11px] text-slate-500 dark:text-slate-400 sm:text-xs">ম্যাক (vₛ/v)</div>
              <div className="mt-1 font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white sm:text-lg">
                {toBengaliNumber(formatNum(sourceSpeed / V_SOUND, 2))}
              </div>
            </div>
          </div>

          {/* Sliders immediately below readouts */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800/70">
              <div className="mb-2 flex items-center justify-between">
                <label htmlFor="doppler-vs" className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  উৎসের বেগ (v<sub>s</sub>)
                </label>
                <span className="font-mono text-sm font-bold tabular-nums text-rose-700 dark:text-rose-400">
                  {toBengaliNumber(sourceSpeed)} m/s
                </span>
              </div>
              <input
                id="doppler-vs"
                type="range"
                min="0"
                max="250"
                step="5"
                value={sourceSpeed}
                onChange={(e) => setSourceSpeed(Number(e.target.value))}
                className="h-2 w-full cursor-pointer accent-rose-600 dark:accent-rose-400"
              />
              <div className="mt-1 flex justify-between font-mono text-[11px] text-slate-400">
                <span>0 m/s</span>
                <span>শব্দের বেগ v = 340 m/s</span>
                <span>250 m/s</span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800/70">
              <div className="mb-2 flex items-center justify-between">
                <label htmlFor="doppler-f0" className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  উৎসের মূল কম্পাঙ্ক (f<sub>0</sub>)
                </label>
                <span className="font-mono text-sm font-bold tabular-nums text-blue-700 dark:text-sky-400">
                  {toBengaliNumber(baseFreq)} Hz
                </span>
              </div>
              <input
                id="doppler-f0"
                type="range"
                min="200"
                max="600"
                step="10"
                value={baseFreq}
                onChange={(e) => setBaseFreq(Number(e.target.value))}
                className="h-2 w-full cursor-pointer accent-blue-600 dark:accent-sky-400"
              />
              <div className="mt-1 flex justify-between font-mono text-[11px] text-slate-400">
                <span>200 Hz</span>
                <span>600 Hz</span>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

const WAVE_DERIVATION = [
  {
    title: 'ধাপ ১: বিপরীতমুখী দুটি অগ্রগামী তরঙ্গ',
    formula: 'y<sub>1</sub> = A sin(kx − ωt)   এবং   y<sub>2</sub> = A sin(kx + ωt)',
    explanation:
      'একই বিস্তার A, কৌণিক তরঙ্গসংখ্যা k (= 2π/λ) এবং কৌণিক কম্পাঙ্ক ω (= 2πf) বিশিষ্ট দুটি তরঙ্গ একটি মাধ্যমে পরস্পর বিপরীত দিক থেকে অগ্রসর হয়ে উপরিপাতিত হয়।',
  },
  {
    title: 'ধাপ ২: উপরিপাতন নীতি ও স্থির তরঙ্গের সমীকরণ',
    formula: 'y = y<sub>1</sub> + y<sub>2</sub> = 2A sin(kx) cos(ωt)',
    explanation:
      'ত্রিকোণমিতির সূত্র sin C + sin D = 2 sin((C+D)/2) cos((C−D)/2) প্রয়োগ করলে স্থির তরঙ্গের সমীকরণ পাওয়া যায়। এখানে 2A sin(kx) অংশটি অবস্থানের ওপর নির্ভরশীল বিস্তার নির্দেশ করে।',
  },
  {
    title: 'ধাপ ৩: নিস্পন্দ বিন্দু, সুস্পন্দ বিন্দু ও হারমোনিক শর্ত',
    formula: 'L = n(λ / 2)   ⇒   f<sub>n</sub> = nv / 2L  (n = 1, 2, 3, ...)',
    explanation:
      'যেখানে sin(kx) = 0 সেখানে বিস্তার শূন্য (নিস্পন্দ বিন্দু, N), আর যেখানে |sin(kx)| = 1 সেখানে বিস্তার সর্বোচ্চ 2A (সুস্পন্দ বিন্দু, A)। উভয় প্রান্ত আবদ্ধ L দৈর্ঘ্যের তারে n লুপের জন্য কম্পাঙ্ক fₙ = nf₁।',
  },
  {
    title: 'ধাপ ৪: ডপলার ক্রিয়ায় আপাত তরঙ্গদৈর্ঘ্য',
    formula: 'λ′ = (v ∓ v<sub>s</sub>) / f',
    explanation:
      'vₛ বেগে গতিশীল কোনো উৎস শ্রোতার দিকে এগিয়ে এলে T সময়ে উৎস vₛT পথ আগায়, ফলে সামনের দিকে তরঙ্গদৈর্ঘ্য সংকুচিত হয়ে λ′ = (v − vₛ)/f হয়। দূরে সরে গেলে তরঙ্গদৈর্ঘ্য বেড়ে λ′ = (v + vₛ)/f হয়।',
  },
  {
    title: 'ধাপ ৫: ডপলার ক্রিয়ার সাধারণ সূত্র',
    formula: 'f′ = f (v ± v<sub>0</sub>) / (v ∓ v<sub>s</sub>)',
    explanation:
      'উৎস ও শ্রোতা পরস্পরের কাছাকাছি এলে লবে (+) ও হরে (−) বসে (কম্পাঙ্ক বাড়ে), আর পরস্পর থেকে দূরে সরে গেলে লবে (−) ও হরে (+) বসে (কম্পাঙ্ক কমে)।',
  },
];

function DerivationTab() {
  const [visible, setVisible] = useState(1);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            স্থির তরঙ্গ ও ডপলার সূত্রের প্রতিপাদন
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            ধাপ {toBengaliNumber(visible)} / {toBengaliNumber(WAVE_DERIVATION.length)}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setVisible(WAVE_DERIVATION.length)}
            disabled={visible >= WAVE_DERIVATION.length}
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
        {WAVE_DERIVATION.slice(0, visible).map((step, i) => (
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

      {visible < WAVE_DERIVATION.length && (
        <button
          type="button"
          onClick={() => setVisible((s) => Math.min(WAVE_DERIVATION.length, s + 1))}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
        >
          পরবর্তী ধাপ
          <ChevronRight className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

const WAVE_WHY = [
  {
    q: 'অ্যাম্বুলেন্স কাছে এলে শব্দ তীক্ষ্ণ শোনায় কেন?',
    a: 'অ্যাম্বুলেন্স যখন শ্রোতার দিকে এগিয়ে আসে, তখন প্রতিটি শব্দ তরঙ্গমুখ আগের তরঙ্গমুখের কাছাকাছি নিঃসৃত হয়। ফলে সামনের দিকে তরঙ্গদৈর্ঘ্য (λ′) সংকুচিত হয়ে কমে যায়। শব্দের বেগ v অপরিবর্তিত থাকায় f′ = v / λ′ অনুযায়ী শ্রোতার কানে প্রতি সেকেন্ডে বেশি সংখ্যক তরঙ্গ পৌঁছায় এবং শব্দকে বেশি তীক্ষ্ণ (উচ্চ কম্পাঙ্ক) শোনায়।',
    formula: 'λ′ < λ  ⇒  f′ = f · v / (v − v<sub>s</sub>) > f',
  },
  {
    q: 'স্থির তরঙ্গে শক্তি স্থানান্তরিত হয় না কেন?',
    a: 'স্থির তরঙ্গের নিস্পন্দ বিন্দুগুলো (Nodes) সর্বদা স্থির থাকে এবং কোনো কম্পনে অংশ নেয় না। ফলে একটি লুপের মধ্যকার যান্ত্রিক শক্তি নিস্পন্দ বিন্দু ভেদ করে পাশের লুপে প্রবাহিত হতে পারে না। শক্তি কেবল প্রতিটি লুপের ভেতরেই বিভব শক্তি ও গতিশক্তি হিসেবে পরস্পরের মাঝে রূপান্তরিত হয়।',
    formula: 'দুটি নিস্পন্দ বিন্দুর মধ্যবর্তী দূরত্ব = λ / 2',
  },
  {
    q: 'শব্দের বিট কীভাবে সৃষ্টি হয়?',
    a: 'প্রায় সমান কম্পাঙ্কের (যেমন ২৫৬ Hz ও ২৬০ Hz) দুটি শব্দ তরঙ্গ একই মাধ্যমে একসাথে চললে তাদের মধ্যে পর্যায়ক্রমে গঠনমূলক ও ধ্বংসাত্মক ব্যতিচার ঘটে। ফলে শব্দের তীব্রতা প্রতি সেকেন্ডে কয়েকবার বাড়ে ও কমে—একে বিট (স্বরকম্প) বলে। প্রতি সেকেন্ডে সৃষ্ট বিট সংখ্যা হয় কম্পাঙ্কদ্বয়ের পার্থক্যের সমান।',
    formula: 'N = |f<sub>1</sub> − f<sub>2</sub>|',
  },
];

function WhyHowTab() {
  const [openIdx, setOpenIdx] = useState(0);

  return (
    <div className="space-y-3">
      {WAVE_WHY.map((item, idx) => {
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
  const [harmonic, setHarmonic] = useState(1);
  const [lengthM, setLengthM] = useState(1.0);
  const [rows, setRows] = useState([]);

  const f1 = STRING_WAVE_SPEED / (2 * lengthM);
  const curLambda = (2 * lengthM) / harmonic;
  const curFreq = harmonic * f1;

  const recordReading = () => {
    setRows((prev) => {
      const next = [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          n: harmonic,
          L: lengthM,
          lambda: curLambda,
          f: curFreq,
        },
      ].sort((a, b) => a.n - b.n);
      return next;
    });
  };

  // Graph axes: x = harmonic n (0..6), y = frequency f (Hz)
  const svgW = 390;
  const svgH = 240;
  const padL = 50;
  const padR = 20;
  const padT = 18;
  const padB = 42;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const maxN = 6.5;
  const maxF = Math.max(420, ...rows.map((r) => r.f * 1.15), f1 * 6.5);

  const mapX = (nVal) => padL + (nVal / maxN) * plotW;
  const mapY = (fVal) => padT + plotH - (fVal / maxF) * plotH;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <PracticalStepHeader
          step={1}
          title="পরীক্ষার মান ঠিক করুন"
          hint="হারমোনিক সংখ্যা (n) ও তারের দৈর্ঘ্য (L) নির্বাচন করুন।"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            ভার্চুয়াল ব্যবহারিক: স্থির তরঙ্গের হারমোনিক ও কম্পাঙ্ক (fₙ = n·f₁)
          </h3>
          <span className="font-mono text-xs text-blue-700 dark:text-sky-400">
            তরঙ্গ বেগ v = {toBengaliNumber(STRING_WAVE_SPEED)} m/s
          </span>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs font-medium">
              <span className="text-slate-700 dark:text-slate-200">হারমোনিক সংখ্যা (n)</span>
              <span className="font-mono font-bold text-blue-700 dark:text-sky-400">
                n = {toBengaliNumber(harmonic)}
              </span>
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {[1, 2, 3, 4, 5, 6].map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setHarmonic(h)}
                  className={`min-h-[40px] rounded-lg border text-xs font-bold cursor-pointer ${
                    harmonic === h
                      ? 'border-blue-600 bg-blue-600 text-white dark:border-sky-500 dark:bg-sky-500 dark:text-slate-950'
                      : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200'
                  }`}
                >
                  {toBengaliNumber(h)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs font-medium">
              <label htmlFor="prac-str-len" className="text-slate-700 dark:text-slate-200">
                তারের দৈর্ঘ্য (L)
              </label>
              <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                {toBengaliNumber(formatNum(lengthM, 2))} m
              </span>
            </div>
            <input
              id="prac-str-len"
              type="range"
              min="0.5"
              max="1.5"
              step="0.1"
              value={lengthM}
              onChange={(e) => setLengthM(Number(e.target.value))}
              className="h-2 w-full cursor-pointer accent-emerald-600"
            />
          </div>
        </div>

        <div className="mt-4 border-t border-slate-200/80 pt-3.5 dark:border-slate-700">
          <PracticalStepHeader
            step={2}
            title="রিডিং সংগ্রহ করুন"
            hint="বর্তমান λ ও f মান পর্যবেক্ষণ ছকে যোগ করতে নিচের বাটনে চাপ দিন।"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-900/60">
            <div className="flex flex-wrap gap-3 font-mono tabular-nums text-slate-700 dark:text-slate-200">
              <span>λ = {formatNum(curLambda, 2)} m</span>
              <span>f = {formatNum(curFreq, 1)} Hz</span>
              <span>f₁ = {formatNum(f1, 1)} Hz</span>
            </div>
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
          hint="n বনাম f সরলরৈখিক লেখচিত্র ও সংগৃহীত রিডিংগুলো দেখুন।"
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
            n = ১, ২, ৩, ৪ নির্বাচন করে <strong>“রিডিং নিন”</strong> ক্লিক করুন এবং n বনাম f সরলরৈখিক সম্পর্ক যাচাই করুন।
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[440px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  <th className="py-2 pr-2 font-semibold">ক্রম</th>
                  <th className="py-2 px-2 font-semibold">হারমোনিক (n)</th>
                  <th className="py-2 px-2 font-semibold">তরঙ্গদৈর্ঘ্য λ (m)</th>
                  <th className="py-2 px-2 font-semibold">কম্পাঙ্ক f (Hz)</th>
                  <th className="py-2 pl-2 text-right font-semibold">মুছুন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums dark:divide-slate-700/60">
                {rows.map((r, i) => (
                  <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                    <td className="py-2 pr-2">{toBengaliNumber(i + 1)}</td>
                    <td className="py-2 px-2 font-bold text-blue-700 dark:text-sky-400">{r.n}</td>
                    <td className="py-2 px-2">{formatNum(r.lambda, 2)}</td>
                    <td className="py-2 px-2 font-bold text-emerald-700 dark:text-emerald-400">
                      {formatNum(r.f, 1)}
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

      {/* Live n vs f SVG Graph */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <h4 className="mb-2 text-sm font-bold text-slate-900 dark:text-white">
          n বনাম f লেখচিত্র (fₙ ∝ n সরলরেখা)
        </h4>
        <div className="overflow-x-auto">
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="mx-auto block w-full min-w-[320px] max-w-[480px]">
          {[1, 2, 3, 4, 5, 6].map((nv) => (
            <g key={nv}>
              <line
                x1={mapX(nv)}
                y1={padT}
                x2={mapX(nv)}
                y2={padT + plotH}
                stroke={isDark ? '#334155' : '#e2e8f0'}
              />
              <text
                x={mapX(nv)}
                y={padT + plotH + 15}
                textAnchor="middle"
                fontSize="9"
                fill={isDark ? '#94a3b8' : '#64748b'}
              >
                {nv}
              </text>
            </g>
          ))}
          {[0.25, 0.5, 0.75, 1].map((fr) => (
            <g key={fr}>
              <line
                x1={padL}
                y1={padT + (1 - fr) * plotH}
                x2={padL + plotW}
                y2={padT + (1 - fr) * plotH}
                stroke={isDark ? '#334155' : '#e2e8f0'}
              />
              <text
                x={padL - 7}
                y={padT + (1 - fr) * plotH + 3}
                textAnchor="end"
                fontSize="9"
                fill={isDark ? '#94a3b8' : '#64748b'}
              >
                {formatNum(fr * maxF, 0)}
              </text>
            </g>
          ))}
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
          {/* Ideal reference line for current length */}
          <line
            x1={mapX(0)}
            y1={mapY(0)}
            x2={mapX(6)}
            y2={mapY(f1 * 6)}
            stroke="#f59e0b"
            strokeWidth="2"
            strokeDasharray="5 4"
          />
          {rows.length >= 2 && (
            <polyline
              fill="none"
              stroke={isDark ? '#38bdf8' : '#2563eb'}
              strokeWidth="2"
              points={rows.map((r) => `${mapX(r.n)},${mapY(r.f)}`).join(' ')}
            />
          )}
          {rows.map((r) => (
            <circle
              key={r.id}
              cx={mapX(r.n)}
              cy={mapY(r.f)}
              r="4.5"
              fill={isDark ? '#38bdf8' : '#2563eb'}
              stroke={isDark ? '#0f172a' : '#fff'}
              strokeWidth="1.5"
            />
          ))}
          <text
            x={padL + plotW / 2}
            y={svgH - 8}
            textAnchor="middle"
            fontSize="11"
            fontWeight="600"
            fill={isDark ? '#e2e8f0' : '#1e293b'}
          >
            হারমোনিক সংখ্যা (n)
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
            কম্পাঙ্ক f (Hz)
          </text>
        </svg>
        </div>
      </div>
    </div>
  );
}

function ApplicationTab() {
  const [carSpeedKmh, setCarSpeedKmh] = useState(80);
  const carSpeedMs = carSpeedKmh / 3.6;
  // Police radar (round-trip Doppler shift at 24.15 GHz K-band)
  const fRadar = 24.15e9;
  const cLight = 3e8;
  const shiftHz = (2 * carSpeedMs * fRadar) / cLight;

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {/* Card 1: Police Speed Radar */}
      <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <div className="mb-3 flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100 text-blue-700 dark:bg-sky-900/40 dark:text-sky-300">
            <Radar className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">পুলিশের স্পিড রাডার</h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">মাইক্রোওয়েভ ডপলার শিফট</p>
          </div>
        </div>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          স্পিড গান চলন্ত গাড়িতে মাইক্রোওয়েভ পাঠায়। গাড়ি থেকে প্রতিফলিত তরঙ্গের কম্পাঙ্ক পরিবর্তন (Δf) মেপে তাৎক্ষণিকভাবে গাড়ির বেগ নির্ণয় করা হয়।
        </p>
        <div className="mt-auto pt-4">
          <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-900/60">
            <div className="mb-1 flex justify-between text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-200">গাড়ির বেগ</span>
              <span className="font-mono font-bold text-blue-700 dark:text-sky-400">
                {toBengaliNumber(carSpeedKmh)} km/h
              </span>
            </div>
            <input
              type="range"
              min="20"
              max="160"
              step="5"
              value={carSpeedKmh}
              onChange={(e) => setCarSpeedKmh(Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer accent-blue-600"
            />
            <div className="mt-1.5 font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-200">
              কম্পাঙ্ক পরিবর্তন Δf ≈ {toBengaliNumber(formatNum(shiftHz, 0))} Hz
            </div>
          </div>
        </div>
      </div>

      {/* Card 2: Doppler Ultrasound */}
      <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <div className="mb-3 flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
            <HeartPulse className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">Doppler Ultrasound</h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">চিকিৎসা বিজ্ঞান</p>
          </div>
        </div>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          ধমনী ও শিরায় প্রবাহিত লোহিত রক্তকণিকা থেকে উচ্চ-কম্পাঙ্কের শব্দোত্তর তরঙ্গ প্রতিফলিত হয়ে ফিরে এলে ডপলার শিফটের সাহায্যে রক্তপ্রবাহের গতি, দিক ও ব্লকেজ শনাক্ত করা যায়।
        </p>
        <div className="mt-auto pt-4">
          <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700 dark:bg-slate-900/60 dark:text-slate-200">
            <Activity className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>ভ্রূণের হৃৎস্পন্দন ও ইকোকার্ডিওগ্রামে ব্যবহৃত</span>
          </div>
        </div>
      </div>

      {/* Card 3: Cosmological Redshift */}
      <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <div className="mb-3 flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">মহাবিশ্বের Redshift</h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">জ্যোতির্পদার্থবিদ্যা</p>
          </div>
        </div>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          দূরবর্তী গ্যালাক্সিগুলো পৃথিবী থেকে ক্রমশ দূরে সরে যাচ্ছে বলে তাদের আলোক বর্ণালি দীর্ঘ তরঙ্গদৈর্ঘ্যের (লাল) দিকে সরে যায়। এই লোহিত বিচ্যুতিই প্রসারণশীল মহাবিশ্বের প্রমাণ।
        </p>
        <div className="mt-auto pt-4">
          <div className="rounded-lg bg-slate-50 px-3 py-2 font-mono text-xs font-semibold text-rose-700 dark:bg-slate-900/60 dark:text-rose-300">
            z = Δλ / λ ≈ v / c
          </div>
        </div>
      </div>
    </div>
  );
}

export function WaveDopplerLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
