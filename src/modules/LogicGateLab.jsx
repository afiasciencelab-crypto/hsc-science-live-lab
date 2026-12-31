import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Cpu,
  Flame,
  Plus,
  TrafficCone,
  Trash2,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { toBengaliNumber } from '../data/subjects';

const GATES = [
  {
    id: 'AND',
    name: 'AND গেট',
    inputs: 2,
    formulaHtml: 'Y = A · B',
    desc: 'উভয় ইনপুট ১ হলেই কেবল আউটপুট ১ হয় (যৌক্তিক গুণন)।',
    eval: (a, b) => (a === 1 && b === 1 ? 1 : 0),
  },
  {
    id: 'OR',
    name: 'OR গেট',
    inputs: 2,
    formulaHtml: 'Y = A + B',
    desc: 'যেকোনো একটি বা উভয় ইনপুট ১ হলে আউটপুট ১ হয় (যৌক্তিক যোগ)।',
    eval: (a, b) => (a === 1 || b === 1 ? 1 : 0),
  },
  {
    id: 'NOT',
    name: 'NOT গেট',
    inputs: 1,
    formulaHtml: 'Y = A′',
    desc: 'ইনপুটের বিপরীত মান আউটপুট হিসেবে প্রদান করে (ইনভার্টার)।',
    eval: (a) => (a === 1 ? 0 : 1),
  },
  {
    id: 'NAND',
    name: 'NAND গেট',
    inputs: 2,
    formulaHtml: 'Y = (A · B)′ = A′ + B′',
    desc: 'AND গেটের ঠিক বিপরীত—উভয় ইনপুট ১ হলে আউটপুট ০, নইলে ১।',
    eval: (a, b) => (a === 1 && b === 1 ? 0 : 1),
  },
  {
    id: 'NOR',
    name: 'NOR গেট',
    inputs: 2,
    formulaHtml: 'Y = (A + B)′ = A′ · B′',
    desc: 'OR গেটের ঠিক বিপরীত—উভয় ইনপুট ০ হলেই কেবল আউটপুট ১।',
    eval: (a, b) => (a === 0 && b === 0 ? 1 : 0),
  },
  {
    id: 'XOR',
    name: 'XOR গেট',
    inputs: 2,
    formulaHtml: 'Y = A ⊕ B = A′B + AB′',
    desc: 'ইনপুট দুটি পরস্পর ভিন্ন হলে আউটপুট ১ এবং সমান হলে ০ হয়।',
    eval: (a, b) => (a !== b ? 1 : 0),
  },
];

function getCombinations(gate) {
  if (gate.inputs === 1) {
    return [
      { a: 0, b: 0, y: gate.eval(0, 0) },
      { a: 1, b: 0, y: gate.eval(1, 0) },
    ];
  }
  return [
    { a: 0, b: 0, y: gate.eval(0, 0) },
    { a: 0, b: 1, y: gate.eval(0, 1) },
    { a: 1, b: 0, y: gate.eval(1, 0) },
    { a: 1, b: 1, y: gate.eval(1, 1) },
  ];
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

function LogicCircuitCanvas({ gate, inputA, inputB, outputY }) {
  const isDark = useIsDarkMode();
  const canvasRef = useRef(null);
  const wrapperRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = () => {
      const rect = wrapper.getBoundingClientRect();
      const width = Math.max(260, Math.floor(rect.width));
      const height = 250;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = '100%';
      canvas.style.height = `${height}px`;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Background
      ctx.fillStyle = isDark ? '#0b1324' : '#f8fafc';
      ctx.fillRect(0, 0, width, height);

      // Subtle circuit-board grid dots
      ctx.fillStyle = isDark ? 'rgba(148,163,184,0.14)' : 'rgba(15,23,42,0.09)';
      for (let gx = 24; gx < width; gx += 24) {
        for (let gy = 24; gy < height; gy += 24) {
          ctx.beginPath();
          ctx.arc(gx, gy, 1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const midY = height / 2;
      const gateW = 86;
      const gateH = 66;
      const gateX = width / 2 - gateW / 2 - 4;
      const gateTop = midY - gateH / 2;
      const gateBot = midY + gateH / 2;
      const gateRight = gateX + gateW;
      const hasBubble = gate.id === 'NOT' || gate.id === 'NAND' || gate.id === 'NOR';
      const bubbleR = 7;
      const outStartX = hasBubble ? gateRight + bubbleR * 2 : gateRight;

      const wireOn = '#10b981';
      const wireOff = isDark ? '#475569' : '#94a3b8';

      const inLeftX = Math.max(36, gateX - 74);
      const ledX = Math.min(width - 44, outStartX + 76);

      const drawWire = (x1, y1, x2, y2, active) => {
        ctx.save();
        ctx.strokeStyle = active ? wireOn : wireOff;
        ctx.lineWidth = active ? 4.2 : 3;
        ctx.lineCap = 'round';
        if (active) {
          ctx.shadowColor = '#10b981';
          ctx.shadowBlur = 10;
        }
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.restore();
      };

      // Input wires
      if (gate.inputs === 1) {
        drawWire(inLeftX, midY, gateX, midY, inputA === 1);
      } else {
        const yA = midY - 18;
        const yB = midY + 18;
        const enterX = gate.id === 'OR' || gate.id === 'NOR' ? gateX + 12 : gate.id === 'XOR' ? gateX + 6 : gateX;
        drawWire(inLeftX, yA, enterX, yA, inputA === 1);
        drawWire(inLeftX, yB, enterX, yB, inputB === 1);
      }

      // Output wire
      drawWire(outStartX, midY, ledX - 18, midY, outputY === 1);

      // Input terminal chips
      const drawInputNode = (y, label, val) => {
        const active = val === 1;
        ctx.save();
        ctx.fillStyle = active ? '#059669' : isDark ? '#1e293b' : '#e2e8f0';
        ctx.strokeStyle = active ? '#34d399' : wireOff;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(inLeftX - 28, y - 16, 36, 32, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = active ? '#ffffff' : isDark ? '#cbd5e1' : '#0f172a';
        ctx.font = '700 13px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(val), inLeftX - 10, y);

        ctx.fillStyle = isDark ? '#e2e8f0' : '#0f172a';
        ctx.font = '700 11px "Hind Siliguri", sans-serif';
        ctx.fillText(label, inLeftX - 10, y - 24);

        ctx.fillStyle = active ? '#10b981' : isDark ? '#94a3b8' : '#64748b';
        ctx.font = '600 9px "IBM Plex Mono", monospace';
        ctx.fillText(active ? '5V' : '0V', inLeftX - 10, y + 25);
        ctx.restore();
      };

      if (gate.inputs === 1) {
        drawInputNode(midY, 'A', inputA);
      } else {
        drawInputNode(midY - 18, 'A', inputA);
        drawInputNode(midY + 18, 'B', inputB);
      }

      // Draw IEEE Logic Gate Body
      ctx.save();
      ctx.fillStyle = isDark ? '#1e293b' : '#ffffff';
      ctx.strokeStyle = isDark ? '#38bdf8' : '#0284c7';
      ctx.lineWidth = 2.6;
      ctx.lineJoin = 'round';

      if (gate.id === 'AND' || gate.id === 'NAND') {
        ctx.beginPath();
        ctx.moveTo(gateX, gateTop);
        ctx.lineTo(gateX + gateW * 0.52, gateTop);
        ctx.arc(gateX + gateW * 0.52, midY, gateH / 2, -Math.PI / 2, Math.PI / 2);
        ctx.lineTo(gateX, gateBot);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (gate.id === 'OR' || gate.id === 'NOR' || gate.id === 'XOR') {
        if (gate.id === 'XOR') {
          ctx.beginPath();
          ctx.moveTo(gateX - 9, gateTop);
          ctx.quadraticCurveTo(gateX + 10, midY, gateX - 9, gateBot);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(gateX, gateTop);
        ctx.quadraticCurveTo(gateX + gateW * 0.55, gateTop, gateRight, midY);
        ctx.quadraticCurveTo(gateX + gateW * 0.55, gateBot, gateX, gateBot);
        ctx.quadraticCurveTo(gateX + 19, midY, gateX, gateTop);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (gate.id === 'NOT') {
        ctx.beginPath();
        ctx.moveTo(gateX, gateTop + 4);
        ctx.lineTo(gateRight, midY);
        ctx.lineTo(gateX, gateBot - 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Inversion bubble for NOT / NAND / NOR
      if (hasBubble) {
        ctx.fillStyle = isDark ? '#1e293b' : '#ffffff';
        ctx.beginPath();
        ctx.arc(gateRight + bubbleR, midY, bubbleR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Gate name inside symbol
      ctx.fillStyle = isDark ? '#e0f2fe' : '#0c4a6e';
      ctx.font = '700 12px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(gate.id, gateX + (gate.id === 'NOT' ? 28 : gateW * 0.44), midY);
      ctx.restore();

      // Output LED Bulb
      ctx.save();
      const ledR = 20;
      if (outputY === 1) {
        const glow = ctx.createRadialGradient(ledX, midY, 4, ledX, midY, 52);
        glow.addColorStop(0, 'rgba(16, 185, 129, 0.72)');
        glow.addColorStop(0.5, 'rgba(52, 211, 153, 0.28)');
        glow.addColorStop(1, 'rgba(16, 185, 129, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(ledX, midY, 52, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = outputY === 1 ? '#10b981' : isDark ? '#1e293b' : '#e2e8f0';
      ctx.strokeStyle = outputY === 1 ? '#6ee7b7' : wireOff;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(ledX, midY, ledR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = outputY === 1 ? '#ffffff' : isDark ? '#94a3b8' : '#475569';
      ctx.font = '700 15px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(outputY), ledX, midY + 0.5);

      ctx.fillStyle = isDark ? '#e2e8f0' : '#0f172a';
      ctx.font = '700 11px "Hind Siliguri", sans-serif';
      ctx.fillText('আউটপুট Y', ledX, midY - 30);

      ctx.fillStyle = outputY === 1 ? '#10b981' : isDark ? '#94a3b8' : '#64748b';
      ctx.font = '700 10px "Hind Siliguri", sans-serif';
      ctx.fillText(outputY === 1 ? 'LED চালু (5V)' : 'LED বন্ধ (0V)', ledX, midY + 32);
      ctx.restore();
    };

    render();
    let resizeRaf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(render);
    });
    ro.observe(wrapper);
    return () => {
      cancelAnimationFrame(resizeRaf);
      ro.disconnect();
    };
  }, [gate, inputA, inputB, outputY, isDark]);

  return (
    <div
      ref={wrapperRef}
      className="w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
    >
      <canvas ref={canvasRef} className="block w-full" aria-label={`${gate.name} সার্কিট সিমুলেশন`} />
    </div>
  );
}

function SimulationTab() {
  const [gateId, setGateId] = useState('AND');
  const [inputA, setInputA] = useState(1);
  const [inputB, setInputB] = useState(0);

  const gate = useMemo(() => GATES.find((g) => g.id === gateId) || GATES[0], [gateId]);
  const outputY = gate.eval(inputA, inputB);
  const truthRows = useMemo(() => getCombinations(gate), [gate]);

  return (
    <div className="space-y-4">
      {/* Gate Selector */}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6" role="group" aria-label="লজিক গেট নির্বাচন">
        {GATES.map((g) => {
          const active = g.id === gateId;
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => setGateId(g.id)}
              className={`min-h-[42px] rounded-lg border text-sm font-bold transition-colors cursor-pointer ${
                active
                  ? 'border-blue-600 bg-blue-600 text-white dark:border-sky-500 dark:bg-sky-500 dark:text-slate-950'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              {g.id}
            </button>
          );
        })}
      </div>

      <GuidedBanner text="উপরে থেকে যেকোনো লজিক গেট বেছে নিন এবং নিচের A ও B সুইচ ট্যাপ করে আউটপুট (Y) ও সত্যক সারণির পরিবর্তন মিলিয়ে দেখুন।" />

      {/* Circuit + Synchronized Truth Table side by side on desktop */}
      <div className="grid gap-4 lg:grid-cols-[1.45fr_1fr]">
        <div className="space-y-3">
          <LogicCircuitCanvas gate={gate} inputA={inputA} inputB={inputB} outputY={outputY} />

          {/* Touch-friendly Binary Switches */}
          <div className={`grid gap-3 ${gate.inputs === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}>
            <button
              type="button"
              onClick={() => setInputA((v) => (v === 1 ? 0 : 1))}
              className={`flex min-h-[58px] items-center justify-between rounded-xl border px-4 py-3 text-left transition-colors cursor-pointer ${
                inputA === 1
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-900 dark:border-emerald-500/80 dark:bg-emerald-950/40 dark:text-emerald-200'
                  : 'border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              <div>
                <div className="text-xs font-medium opacity-80">ইনপুট সুইচ A</div>
                <div className="font-mono text-base font-bold">
                  {inputA === 1 ? '1 (HIGH / 5V)' : '0 (LOW / 0V)'}
                </div>
              </div>
              <span
                className={`inline-flex h-8 w-14 items-center rounded-full p-1 transition-colors ${
                  inputA === 1 ? 'bg-emerald-500 justify-end' : 'bg-slate-300 dark:bg-slate-600 justify-start'
                }`}
              >
                <span className="h-6 w-6 rounded-full bg-white shadow-xs" />
              </span>
            </button>

            {gate.inputs === 2 && (
              <button
                type="button"
                onClick={() => setInputB((v) => (v === 1 ? 0 : 1))}
                className={`flex min-h-[58px] items-center justify-between rounded-xl border px-4 py-3 text-left transition-colors cursor-pointer ${
                  inputB === 1
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-900 dark:border-emerald-500/80 dark:bg-emerald-950/40 dark:text-emerald-200'
                    : 'border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                <div>
                  <div className="text-xs font-medium opacity-80">ইনপুট সুইচ B</div>
                  <div className="font-mono text-base font-bold">
                    {inputB === 1 ? '1 (HIGH / 5V)' : '0 (LOW / 0V)'}
                  </div>
                </div>
                <span
                  className={`inline-flex h-8 w-14 items-center rounded-full p-1 transition-colors ${
                    inputB === 1 ? 'bg-emerald-500 justify-end' : 'bg-slate-300 dark:bg-slate-600 justify-start'
                  }`}
                >
                  <span className="h-6 w-6 rounded-full bg-white shadow-xs" />
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Formula + Synchronized Truth Table */}
        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">{gate.name}</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {gate.desc}
            </p>
          </div>

          <FormulaRenderer html={gate.formulaHtml} label="বুলিয়ান সমীকরণ" />

          <div>
            <div className="mb-2 text-xs font-bold text-slate-700 dark:text-slate-200">
              সত্যক সারণি (Truth Table)
            </div>
            <table className="w-full text-center text-sm font-mono">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  <th className="py-1.5">A</th>
                  {gate.inputs === 2 && <th className="py-1.5">B</th>}
                  <th className="py-1.5">আউটপুট Y</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                {truthRows.map((row) => {
                  const isActive =
                    gate.inputs === 1
                      ? row.a === inputA
                      : row.a === inputA && row.b === inputB;
                  return (
                    <tr
                      key={`${row.a}-${row.b}`}
                      className={
                        isActive
                          ? 'bg-emerald-100/90 font-bold text-emerald-900 dark:bg-emerald-900/45 dark:text-emerald-200'
                          : 'text-slate-700 dark:text-slate-300'
                      }
                    >
                      <td className="py-2">{row.a}</td>
                      {gate.inputs === 2 && <td className="py-2">{row.b}</td>}
                      <td className="py-2">
                        <span
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-md text-xs font-bold ${
                            row.y === 1
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {row.y}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

const LOGIC_DERIVATION = [
  {
    title: 'ধাপ ১: বুলিয়ান বীজগণিতের মৌলিক স্বতঃসিদ্ধ',
    formula: 'A + 0 = A   |   A · 1 = A   |   A + A′ = 1   |   A · A′ = 0',
    explanation:
      'বুলিয়ান বীজগণিতে প্রতিটি চলকের কেবল দুটি মান থাকে: ০ (মিথ্যা/LOW) এবং ১ (সত্য/HIGH)। সাধারণ বীজগণিতের চেয়ে ভিন্নভাবে এখানে ১ + ১ = ১ হয়।',
  },
  {
    title: 'ধাপ ২: বিনিময়, অনুষঙ্গ ও বণ্টন সূত্র',
    formula: 'A + B = B + A   |   A · (B + C) = A·B + A·C   |   A + (B·C) = (A+B)(A+C)',
    explanation:
      'একাধিক গেটের জটিল সার্কিট সরল করতে এই সূত্রগুলো ব্যবহার করা হয়, যাতে কম সংখ্যক গেট দিয়ে একই আউটপুট পাওয়া যায়।',
  },
  {
    title: 'ধাপ ৩: ডি-মরগানের প্রথম উপপাদ্য',
    formula: '(A + B)′ = A′ · B′',
    explanation:
      'দুটি চলকের যৌক্তিক যোগের পূরক (NOR) তাদের পৃথক পূরকের যৌক্তিক গুণের সমান। অর্থাৎ একটি NOR গেট একটি বাবল-ইনপুট AND গেটের সমতুল্য।',
  },
  {
    title: 'ধাপ ৪: ডি-মরগানের দ্বিতীয় উপপাদ্য',
    formula: '(A · B)′ = A′ + B′',
    explanation:
      'দুটি চলকের যৌক্তিক গুণের পূরক (NAND) তাদের পৃথক পূরকের যৌক্তিক যোগের সমান। এটি যেকোনো ডিজিটাল সার্কিটকে সর্বজনীন NAND গেটে রূপান্তরের মূল ভিত্তি।',
  },
  {
    title: 'ধাপ ৫: NAND দিয়ে মৌলিক গেট বাস্তবায়ন',
    formula: 'NOT: (A·A)′ = A′   |   AND: ((A·B)′)′ = A·B   |   OR: (A′·B′)′ = A+B',
    explanation:
      'ডি-মরগানের সূত্র প্রয়োগ করে কেবল NAND গেট ব্যবহার করেই NOT, AND এবং OR—এই তিনটি মৌলিক গেট তৈরি করা যায়।',
  },
];

function DerivationTab() {
  const [visible, setVisible] = useState(1);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            বুলিয়ান বীজগণিত ও ডি-মরগানের উপপাদ্য
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            ধাপ {toBengaliNumber(visible)} / {toBengaliNumber(LOGIC_DERIVATION.length)}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setVisible(LOGIC_DERIVATION.length)}
            disabled={visible >= LOGIC_DERIVATION.length}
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
        {LOGIC_DERIVATION.slice(0, visible).map((step, i) => (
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

      {visible < LOGIC_DERIVATION.length && (
        <button
          type="button"
          onClick={() => setVisible((s) => Math.min(LOGIC_DERIVATION.length, s + 1))}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer dark:bg-sky-500 dark:text-slate-950"
        >
          পরবর্তী ধাপ
          <ChevronRight className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

const LOGIC_WHY = [
  {
    q: 'NAND ও NOR-কে সর্বজনীন (Universal) গেট বলা হয় কেন?',
    a: 'কেবলমাত্র NAND গেট অথবা কেবলমাত্র NOR গেট ব্যবহার করে তিনটি মৌলিক গেট (AND, OR, NOT) সহ যেকোনো জটিল ডিজিটাল লজিক সার্কিট তৈরি করা সম্ভব। এজন্যই আধুনিক চিপ নির্মাণে NAND ও NOR গেটকে সর্বজনীন গেট বলে।',
    formula: 'NAND / NOR → AND, OR, NOT, XOR (সবই সম্ভব)',
  },
  {
    q: 'কম্পিউটার কেবল ০ ও ১ বোঝে কেন?',
    a: 'কম্পিউটারের প্রসেসর কোটি কোটি ট্রানজিস্টর সুইচ দিয়ে তৈরি। একটি সুইচের দুটি সুস্পষ্ট ভোল্টেজ অবস্থা থাকে: বন্ধ (০ ভোল্ট = ০) এবং চালু (৫ ভোল্ট বা ৩.৩ ভোল্ট = ১)। মাঝামাঝি ভোল্টেজে বৈদ্যুতিক নয়েজ ও ত্রুটির ঝুঁকি থাকে, তাই বাইনারি (০ ও ১) পদ্ধতি সবচেয়ে দ্রুত ও নির্ভুল।',
    formula: '0V → লজিক 0 (OFF)   |   5V → লজিক 1 (ON)',
  },
  {
    q: 'বাস্তব সার্কিটে XOR গেট কোথায় কাজে লাগে?',
    a: 'XOR গেটের আউটপুট তখনই ১ হয় যখন ইনপুট দুটি ভিন্ন। তাই বাইনারি যোগের (Half Adder ও Full Adder) ক্ষেত্রে Sum বিট নির্ণয়, সিঁড়ির দুই প্রান্তের ২-ওয়ে লাইট সুইচ, প্যারিটি চেকার (ডেটা ত্রুটি শনাক্তকরণ) এবং ক্রিপ্টোগ্রাফিতে XOR গেট অপরিহার্য।',
    formula: 'Half Adder Sum: S = A ⊕ B   |   Carry: C = A · B',
  },
];

function WhyHowTab() {
  const [openIdx, setOpenIdx] = useState(0);

  return (
    <div className="space-y-3">
      {LOGIC_WHY.map((item, idx) => {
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
  const [gateId, setGateId] = useState('NAND');
  const [inA, setInA] = useState(0);
  const [inB, setInB] = useState(0);
  const [logged, setLogged] = useState({});

  const gate = useMemo(() => GATES.find((g) => g.id === gateId) || GATES[3], [gateId]);
  const totalCombos = gate.inputs === 1 ? 2 : 4;
  const currentKey = gate.inputs === 1 ? `${inA}` : `${inA}${inB}`;
  const currentY = gate.eval(inA, inB);
  const loggedRows = Object.values(logged).sort((x, y) => x.key.localeCompare(y.key));
  const isComplete = loggedRows.length === totalCombos;

  const handleGateChange = (nextId) => {
    setGateId(nextId);
    setLogged({});
    setInA(0);
    setInB(0);
  };

  const recordCombo = () => {
    setLogged((prev) => ({
      ...prev,
      [currentKey]: { key: currentKey, a: inA, b: inB, y: currentY },
    }));
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <PracticalStepHeader
          step={1}
          title="পরীক্ষার মান ঠিক করুন"
          hint="একটি লজিক গেট বেছে নিয়ে A ও B ইনপুট টগল করুন।"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            ভার্চুয়াল ব্যবহারিক: সত্যক সারণি যাচাইকারী ({gate.name})
          </h3>
          <span className="font-mono text-xs font-bold text-blue-700 dark:text-sky-400">
            যাচাইকৃত: {toBengaliNumber(loggedRows.length)} / {toBengaliNumber(totalCombos)}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-1.5 sm:grid-cols-6">
          {GATES.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => handleGateChange(g.id)}
              className={`min-h-[40px] rounded-lg border text-xs font-bold cursor-pointer ${
                gateId === g.id
                  ? 'border-blue-600 bg-blue-600 text-white dark:border-sky-500 dark:bg-sky-500 dark:text-slate-950'
                  : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200'
              }`}
            >
              {g.id}
            </button>
          ))}
        </div>

        <div className="mt-4 border-t border-slate-200/80 pt-3.5 dark:border-slate-700">
          <PracticalStepHeader
            step={2}
            title="রিডিং সংগ্রহ করুন"
            hint="প্রতিটি ইনপুট কম্বিনেশন সেট করে “রিডিং নিন” চাপুন।"
          />
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-900/60">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setInA((v) => (v === 1 ? 0 : 1))}
                className={`min-h-[40px] rounded-lg border px-3.5 py-1.5 font-mono text-sm font-bold cursor-pointer ${
                  inA === 1
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-slate-300 bg-white text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100'
                }`}
              >
                A = {inA}
              </button>

              {gate.inputs === 2 && (
                <button
                  type="button"
                  onClick={() => setInB((v) => (v === 1 ? 0 : 1))}
                  className={`min-h-[40px] rounded-lg border px-3.5 py-1.5 font-mono text-sm font-bold cursor-pointer ${
                    inB === 1
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-slate-300 bg-white text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100'
                  }`}
                >
                  B = {inB}
                </button>
              )}

              <span className="font-mono text-sm font-bold text-slate-700 dark:text-slate-200">
                → Y = <span className={currentY === 1 ? 'text-emerald-600' : 'text-rose-500'}>{currentY}</span>
              </span>
            </div>

            <button
              type="button"
              onClick={recordCombo}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer dark:bg-sky-500 dark:text-slate-950"
            >
              <Plus className="h-3.5 w-3.5" />
              রিডিং নিন
            </button>
          </div>
        </div>
      </div>

      {/* Verified Truth Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <PracticalStepHeader
          step={3}
          title="পর্যবেক্ষণ সারণি ও যাচাই"
          hint="সবগুলো ইনপুট কম্বিনেশন যোগ হলে সত্যক সারণি সম্পূর্ণ হবে।"
        />
        <div className="mb-3 flex items-center justify-between">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            পর্যবেক্ষণ ছক ({gate.name})
          </h4>
          {loggedRows.length > 0 && (
            <button
              type="button"
              onClick={() => setLogged({})}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 cursor-pointer dark:border-rose-800/60 dark:bg-rose-950/35 dark:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
              পরিষ্কার করুন
            </button>
          )}
        </div>

        {isComplete && (
          <div className="mb-3 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/35 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4" />
            অভিনন্দন! {gate.name}-এর সম্পূর্ণ সত্যক সারণি সফলভাবে যাচাই হয়েছে।
          </div>
        )}

        {loggedRows.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-400">
            ইনপুট {gate.inputs === 1 ? '(0, 1)' : '(00, 01, 10, 11)'} পরিবর্তন করে <strong>“রিডিং নিন”</strong> ক্লিক করে সত্যক সারণি পূরণ করুন।
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[300px] text-center font-mono text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  <th className="py-2">ইনপুট A</th>
                  {gate.inputs === 2 && <th className="py-2">ইনপুট B</th>}
                  <th className="py-2">আউটপুট Y</th>
                  <th className="py-2">অবস্থা</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                {loggedRows.map((r) => (
                  <tr key={r.key} className="text-slate-800 dark:text-slate-200">
                    <td className="py-2">{r.a}</td>
                    {gate.inputs === 2 && <td className="py-2">{r.b}</td>}
                    <td className="py-2 font-bold">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded text-xs font-bold ${
                          r.y === 1 ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {r.y}
                      </span>
                    </td>
                    <td className="py-2 font-sans text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      ✓ যাচাইকৃত
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function ApplicationTab() {
  const [smoke, setSmoke] = useState(false);
  const [heat, setHeat] = useState(false);
  const alarmActive = smoke || heat; // OR gate fire alarm safety logic

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {/* Card 1: Smartphone Processor */}
      <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <div className="mb-3 flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100 text-blue-700 dark:bg-sky-900/40 dark:text-sky-300">
            <Cpu className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              স্মার্টফোন প্রসেসর ও ক্যালকুলেটর
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">কোটি কোটি লজিক গেট</p>
          </div>
        </div>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          আধুনিক স্মার্টফোনের CPU চিপে বিলিয়ন বিলিয়ন ক্ষুদ্র ট্রানজিস্টর AND, OR, XOR ও NAND গেট হিসেবে কাজ করে যোগ-বিয়োগ, ছবি প্রসেসিং ও অ্যাপ পরিচালনার প্রতিটি সিদ্ধান্ত নেয়।
        </p>
      </div>

      {/* Card 2: Interactive Fire Alarm (OR Gate Logic) */}
      <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <div className="mb-3 flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300">
            <Flame className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              স্বয়ংক্রিয় ফায়ার অ্যালার্ম
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">OR গেট সেফটি সার্কিট</p>
          </div>
        </div>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          ধোঁয়া সেন্সর অথবা তাপমাত্রা সেন্সরের যেকোনো একটি সক্রিয় (১) হলেই OR গেটের মাধ্যমে অ্যালার্ম বেজে ওঠে।
        </p>
        <div className="mt-auto pt-3 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSmoke((v) => !v)}
              className={`min-h-[38px] rounded-lg border text-xs font-semibold cursor-pointer ${
                smoke
                  ? 'border-amber-500 bg-amber-500 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200'
              }`}
            >
              ধোঁয়া: {smoke ? '1' : '0'}
            </button>
            <button
              type="button"
              onClick={() => setHeat((v) => !v)}
              className={`min-h-[38px] rounded-lg border text-xs font-semibold cursor-pointer ${
                heat
                  ? 'border-rose-600 bg-rose-600 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200'
              }`}
            >
              উচ্চ তাপ: {heat ? '1' : '0'}
            </button>
          </div>
          <div
            className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold ${
              alarmActive
                ? 'bg-rose-600 text-white'
                : 'bg-slate-100 text-slate-600 dark:bg-slate-900/60 dark:text-slate-300'
            }`}
          >
            <BellRing className="h-3.5 w-3.5" />
            {alarmActive ? 'অ্যালার্ম চালু (Y = 1)!' : 'নিরাপদ অবস্থা (Y = 0)'}
          </div>
        </div>
      </div>

      {/* Card 3: Traffic Signal Controller */}
      <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <div className="mb-3 flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
            <TrafficCone className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              ট্রাফিক সিগন্যাল কন্ট্রোলার
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">সমন্বিত লজিক নিয়ন্ত্রণ</p>
          </div>
        </div>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          সড়কের চার মোড়ে কখনো যেন দুটি বিপরীত দিক একসাথে সবুজ বাতি না জ্বালায়, তা নিশ্চিত করতে NOT ও AND গেটের সমন্বয়ে ইন্টারলকিং লজিক সার্কিট ব্যবহৃত হয়।
        </p>
      </div>
    </div>
  );
}

export function LogicGateLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
