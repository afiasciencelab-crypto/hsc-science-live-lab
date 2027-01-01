import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Award,
  Box,
  ChevronDown,
  ChevronRight,
  CloudLightning,
  Compass,
  Grid,
  Pause,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Sparkles,
  Trash2,
  Waves,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { StickyCanvasShell } from '../components/StickyCanvasShell';
import { useProgress } from '../context/ProgressContext';
import { toBengaliNumber } from '../data/subjects';

// Field presets for Gradient (φ)
const SCALAR_FIELDS = {
  peakValley: {
    id: 'peakValley',
    label: 'পাহাড় ও উপত্যকা',
    desc: 'উষ্ণ চূড়া ও শীতল উপত্যকা',
    minVal: -25,
    maxVal: 130,
    peakHint: { x: 0.35, y: 0.25 },
    unit: '°C',
    evalPhi: (nx, ny) => {
      const peak = 100 * Math.exp(-((nx - 0.35) ** 2 + (ny - 0.25) ** 2) * 3.4);
      const valley = -45 * Math.exp(-((nx + 0.45) ** 2 + (ny + 0.3) ** 2) * 3.2);
      return 25 + peak + valley;
    },
  },
  gaussian: {
    id: 'gaussian',
    label: 'একক চূড়া',
    desc: 'কেন্দ্রমুখী প্রতিসম গসিয়ান চূড়া',
    minVal: 0,
    maxVal: 120,
    peakHint: { x: 0.0, y: 0.0 },
    unit: '°C',
    evalPhi: (nx, ny) => 15 + 100 * Math.exp(-(nx * nx + ny * ny) * 3.6),
  },
  saddle: {
    id: 'saddle',
    label: 'স্যাডল পৃষ্ঠ',
    desc: 'φ(x,y) = 50(x² − y²) + 50',
    minVal: 0,
    maxVal: 100,
    peakHint: { x: 0.85, y: 0.0 },
    unit: ' একক',
    evalPhi: (nx, ny) => 50 + 50 * (nx * nx - ny * ny),
  },
};

// Vector field evaluators for Divergence
const DIV_FIELDS = {
  source: {
    id: 'source',
    label: 'উৎস (+Div)',
    sub: 'কণা ছড়িয়ে পড়ছে',
    color: '#10b981',
    latex: '\\vec{F} = x\\hat{i} + y\\hat{j} \\implies \\nabla\\cdot\\vec{F} = 1 + 1 = +2 > 0',
    eval: (x, y) => ({ fx: x, fy: y, div: 2 }),
    badgeClass: 'bg-emerald-600 text-white border-emerald-600 dark:bg-emerald-500 dark:text-slate-950 dark:border-emerald-500',
  },
  sink: {
    id: 'sink',
    label: 'সিঙ্ক (−Div)',
    sub: 'কণা কেন্দ্রে জমছে',
    color: '#f43f5e',
    latex: '\\vec{F} = -x\\hat{i} - y\\hat{j} \\implies \\nabla\\cdot\\vec{F} = -1 - 1 = -2 < 0',
    eval: (x, y) => ({ fx: -x, fy: -y, div: -2 }),
    badgeClass: 'bg-rose-600 text-white border-rose-600 dark:bg-rose-500 dark:text-slate-950 dark:border-rose-500',
  },
  solenoidal: {
    id: 'solenoidal',
    label: 'সলিনয়ডাল (০)',
    sub: 'সমবেগ প্রবাহ',
    color: '#0ea5e9',
    latex: '\\vec{F} = c\\hat{i} \\implies \\nabla\\cdot\\vec{F} = 0 \\text{ (সলিনয়ডাল)}',
    eval: () => ({ fx: 0.85, fy: 0, div: 0 }),
    badgeClass: 'bg-sky-600 text-white border-sky-600 dark:bg-sky-500 dark:text-slate-950 dark:border-sky-500',
  },
  mixed: {
    id: 'mixed',
    label: 'মিশ্র ক্ষেত্র',
    sub: 'বামে সিঙ্ক, ডানে উৎস',
    color: '#8b5cf6',
    latex: '\\vec{F} = (x^2 - 0.15)\\hat{i} + 0.5y\\hat{j} \\implies \\nabla\\cdot\\vec{F} = 2x + 0.5',
    eval: (x, y) => ({ fx: x * x - 0.15, fy: 0.5 * y, div: 2 * x + 0.5 }),
    badgeClass: 'bg-violet-600 text-white border-violet-600 dark:bg-violet-500 dark:text-slate-950 dark:border-violet-500',
  },
};

// Vector field evaluators for Curl
const CURL_FIELDS = {
  ccw: {
    id: 'ccw',
    label: 'বামাবর্ত (+Curl)',
    sub: 'ঘড়ির বিপরীতে ঘূর্ণি',
    color: '#10b981',
    latex: '\\vec{F} = -y\\hat{i} + x\\hat{j} \\implies \\nabla\\times\\vec{F} = +2\\,\\hat{k}',
    eval: (x, y) => ({ fx: -y, fy: x, curlZ: 2 }),
    badgeClass: 'bg-emerald-600 text-white border-emerald-600 dark:bg-emerald-500 dark:text-slate-950 dark:border-emerald-500',
  },
  cw: {
    id: 'cw',
    label: 'দক্ষিণাবর্ত (−Curl)',
    sub: 'ঘড়ির দিকে ঘূর্ণি',
    color: '#f43f5e',
    latex: '\\vec{F} = y\\hat{i} - x\\hat{j} \\implies \\nabla\\times\\vec{F} = -2\\,\\hat{k}',
    eval: (x, y) => ({ fx: y, fy: -x, curlZ: -2 }),
    badgeClass: 'bg-rose-600 text-white border-rose-600 dark:bg-rose-500 dark:text-slate-950 dark:border-rose-500',
  },
  shear: {
    id: 'shear',
    label: 'শিয়ার প্রবাহ (−k̂)',
    sub: 'সোজা রেখাতেও ঘূর্ণন!',
    color: '#f59e0b',
    latex: '\\vec{F} = 1.1y\\hat{i} \\implies \\nabla\\times\\vec{F} = -1.1\\,\\hat{k} \\neq \\vec{0}',
    eval: (_x, y) => ({ fx: 1.1 * y, fy: 0, curlZ: -1.1 }),
    badgeClass: 'bg-amber-500 text-white border-amber-500 dark:bg-amber-400 dark:text-slate-950 dark:border-amber-400',
  },
  zero: {
    id: 'zero',
    label: 'অঘূর্ণনশীল (০)',
    sub: 'সমপ্রবাহ',
    color: '#0ea5e9',
    latex: '\\vec{F} = c\\hat{i} \\implies \\nabla\\times\\vec{F} = \\vec{0} \\text{ (অঘূর্ণনশীল)}',
    eval: () => ({ fx: 0.85, fy: 0, curlZ: 0 }),
    badgeClass: 'bg-sky-600 text-white border-sky-600 dark:bg-sky-500 dark:text-slate-950 dark:border-sky-500',
  },
};

function fmtBn(value, decimals = 2) {
  if (!Number.isFinite(value)) return toBengaliNumber('0');
  const clean = Math.abs(value) < 1e-6 ? 0 : value;
  return toBengaliNumber(clean.toFixed(decimals));
}

function fmtLatexNum(value, decimals = 1) {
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

function evalGradient(field, nx, ny) {
  const e = 0.004;
  const dpdx = (field.evalPhi(nx + e, ny) - field.evalPhi(nx - e, ny)) / (2 * e);
  const dpdy = (field.evalPhi(nx, ny + e) - field.evalPhi(nx, ny - e)) / (2 * e);
  const mag = Math.hypot(dpdx, dpdy);
  const angleDeg = mag > 1e-4 ? (Math.atan2(dpdy, dpdx) * 180) / Math.PI : 0;
  return { gx: dpdx, gy: dpdy, mag, angleDeg };
}

function heatColor(t) {
  const c = Math.max(0, Math.min(1, t));
  // Smooth perceptual ramp: deep indigo -> cyan/teal -> golden amber -> hot crimson
  if (c < 0.33) {
    const k = c / 0.33;
    return [
      Math.round(22 + k * 6),
      Math.round(45 + k * 110),
      Math.round(145 + k * 45),
    ];
  }
  if (c < 0.66) {
    const k = (c - 0.33) / 0.33;
    return [
      Math.round(28 + k * 212),
      Math.round(155 + k * 40),
      Math.round(190 - k * 135),
    ];
  }
  const k = (c - 0.66) / 0.34;
  return [
    Math.round(240 - k * 10),
    Math.round(195 - k * 138),
    Math.round(55 - k * 12),
  ];
}

function drawArrow2D(ctx, x1, y1, x2, y2, color, width = 2.4) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 3) return;
  const ang = Math.atan2(dy, dx);
  const head = Math.min(10, Math.max(5.5, len * 0.28));
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2 - Math.cos(ang) * head * 0.62, y2 - Math.sin(ang) * head * 0.62);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(ang - Math.PI / 6.5), y2 - head * Math.sin(ang - Math.PI / 6.5));
  ctx.lineTo(x2 - head * Math.cos(ang + Math.PI / 6.5), y2 - head * Math.sin(ang + Math.PI / 6.5));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function detectSoftwareGl() {
  if (typeof document === 'undefined') return false;
  try {
    const glCanvas = document.createElement('canvas');
    const gl =
      glCanvas.getContext('webgl2') ||
      glCanvas.getContext('webgl') ||
      glCanvas.getContext('experimental-webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const rendererStr = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
  } catch {
    return false;
  }
}

function disposeObject3D(root) {
  root.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    const mat = obj.material;
    if (mat) {
      const list = Array.isArray(mat) ? mat : [mat];
      for (const m of list) {
        if (m.map) m.map.dispose();
        m.dispose();
      }
    }
  });
}

// Compute net flux Φ = ∮ F·n̂ ds around circle (cx, cy, R)
function computeGaussianFlux(field, cx, cy, R) {
  const N = 48;
  let sum = 0;
  const ds = (2 * Math.PI * R) / N;
  for (let i = 0; i < N; i += 1) {
    const ang = (i / N) * Math.PI * 2;
    const nx = Math.cos(ang);
    const ny = Math.sin(ang);
    const px = cx + R * nx;
    const py = cy + R * ny;
    const f = field.eval(px, py);
    sum += (f.fx * nx + f.fy * ny) * ds;
  }
  return sum;
}

// ---------- Gradient 2D Contour Heatmap Canvas ----------
function Gradient2DCanvas({ field, probe, onMoveProbe, showContours, showArrows }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const draggingRef = useRef(false);
  const cacheRef = useRef({ key: '', off: null });

  const updateProbe = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = Math.max(-0.92, Math.min(0.92, ((e.clientX - rect.left) / rect.width) * 2 - 1));
    const ny = Math.max(-0.92, Math.min(0.92, 1 - ((e.clientY - rect.top) / rect.height) * 2));
    onMoveProbe({ x: nx, y: ny });
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return undefined;

    const draw = () => {
      const rect = wrapper.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(260, Math.round(rect.width));
      const h = Math.max(210, Math.round(rect.height));

      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      const cacheKey = `${field.id}-${showContours ? 1 : 0}`;
      if (cacheRef.current.key !== cacheKey || !cacheRef.current.off) {
        const off = document.createElement('canvas');
        const gw = 160;
        const gh = 112;
        off.width = gw;
        off.height = gh;
        const octx = off.getContext('2d');
        if (octx) {
          const img = octx.createImageData(gw, gh);
          const span = Math.max(1, field.maxVal - field.minVal);
          for (let py = 0; py < gh; py += 1) {
            const ny = 1 - (py / (gh - 1)) * 2;
            for (let px = 0; px < gw; px += 1) {
              const nx = (px / (gw - 1)) * 2 - 1;
              const val = field.evalPhi(nx, ny);
              const t = (val - field.minVal) / span;
              let [r, g, b] = heatColor(t);

              // Subtle anti-aliased contour bands (সমোষ্ণ রেখা)
              if (showContours) {
                const bands = 9;
                const phase = ((t * bands) % 1 + 1) % 1;
                if (phase < 0.065) {
                  r = Math.min(255, r + 52);
                  g = Math.min(255, g + 52);
                  b = Math.min(255, b + 52);
                }
              }

              const idx = (py * gw + px) * 4;
              img.data[idx] = r;
              img.data[idx + 1] = g;
              img.data[idx + 2] = b;
              img.data[idx + 3] = 255;
            }
          }
          octx.putImageData(img, 0, 0);
        }
        cacheRef.current = { key: cacheKey, off };
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);
      if (cacheRef.current.off) {
        ctx.drawImage(cacheRef.current.off, 0, 0, w, h);
      }

      // Faint grid of gradient field arrows
      if (showArrows) {
        for (let gy = -0.75; gy <= 0.78; gy += 0.36) {
          for (let gx = -0.78; gx <= 0.82; gx += 0.38) {
            const g = evalGradient(field, gx, gy);
            if (g.mag < 3) continue;
            const sx = ((gx + 1) * 0.5) * w;
            const sy = ((1 - gy) * 0.5) * h;
            const len = Math.min(20, 4 + g.mag * 0.08);
            drawArrow2D(
              ctx,
              sx,
              sy,
              sx + (g.gx / g.mag) * len,
              sy - (g.gy / g.mag) * len,
              'rgba(255,255,255,0.46)',
              1.4
            );
          }
        }
      }

      // Peak & valley hints
      ctx.font = '700 11px "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,255,255,0.94)';
      if (field.id === 'peakValley') {
        ctx.fillText('সর্বোচ্চ চূড়া (+)', ((0.35 + 1) * 0.5) * w, ((1 - 0.25) * 0.5) * h - 10);
        ctx.fillText('সর্বনিম্ন উপত্যকা (−)', ((-0.45 + 1) * 0.5) * w, ((1 + 0.3) * 0.5) * h + 16);
      } else if (field.id === 'gaussian') {
        ctx.fillText('সর্বোচ্চ কেন্দ্র', w * 0.5, h * 0.5 - 12);
      } else {
        ctx.fillText('উচ্চ (+X)', w * 0.86, h * 0.5);
        ctx.fillText('উচ্চ (−X)', w * 0.14, h * 0.5);
        ctx.fillText('নিম্ন (+Y)', w * 0.5, h * 0.13);
        ctx.fillText('নিম্ন (−Y)', w * 0.5, h * 0.9);
      }

      // Probe & tangent line to contour + 90° right-angle marker + ∇φ arrow
      const px = ((probe.x + 1) * 0.5) * w;
      const py = ((1 - probe.y) * 0.5) * h;
      const grad = evalGradient(field, probe.x, probe.y);

      if (grad.mag > 1.5) {
        const ux = grad.gx / grad.mag;
        const uy = -grad.gy / grad.mag; // canvas Y is inverted
        const tx = -uy;
        const ty = ux;

        // Dashed contour tangent line through probe
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(px - tx * 34, py - ty * 34);
        ctx.lineTo(px + tx * 34, py + ty * 34);
        ctx.stroke();
        ctx.restore();

        // Small 90° perpendicular square between tangent & ∇φ
        const sq = 8;
        ctx.strokeStyle = 'rgba(254,240,138,0.9)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(px + tx * sq, py + ty * sq);
        ctx.lineTo(px + tx * sq + ux * sq, py + ty * sq + uy * sq);
        ctx.lineTo(px + ux * sq, py + uy * sq);
        ctx.stroke();

        // Main yellow ∇φ vector arrow
        const arrowLen = Math.min(72, 16 + grad.mag * 0.25);
        drawArrow2D(ctx, px, py, px + ux * arrowLen, py + uy * arrowLen, '#fef08a', 3.6);

        ctx.fillStyle = '#fef08a';
        ctx.font = '800 12px "Noto Sans Bengali", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('∇φ', px + ux * (arrowLen + 14), py + uy * (arrowLen + 14) + 4);
      }

      // Probe dot
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(px, py, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Solid subtle hint strip (no backdrop-blur over canvas)
      ctx.fillStyle = 'rgba(15,23,42,0.72)';
      ctx.beginPath();
      ctx.roundRect?.(10, 10, 210, 24, 6);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 10.5px "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('ট্যাপ বা ড্র্যাগ করে প্রোব সরান (∇φ ⊥ রেখা)', 18, 26);

      ctx.restore();
    };

    draw();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(draw) : null;
    if (ro) ro.observe(wrapper);
    return () => ro?.disconnect();
  }, [field, probe, showContours, showArrows]);

  return (
    <div
      ref={wrapperRef}
      className="relative h-[225px] w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 sm:h-[285px]"
    >
      <canvas
        ref={canvasRef}
        onPointerDown={(e) => {
          draggingRef.current = true;
          e.currentTarget.setPointerCapture?.(e.pointerId);
          updateProbe(e);
        }}
        onPointerMove={(e) => {
          if (draggingRef.current) updateProbe(e);
        }}
        onPointerUp={() => {
          draggingRef.current = false;
        }}
        onPointerCancel={() => {
          draggingRef.current = false;
        }}
        className="block h-full w-full cursor-crosshair touch-none"
        aria-label="গ্রেডিয়েন্ট কনট্যুর হিটম্যাপ"
      />
    </div>
  );
}

// ---------- Gradient 3D Surface (Pure Three.js + OrbitControls) ----------
function Gradient3DCanvas({ field, probe, isDark }) {
  const mountRef = useRef(null);
  const stateRef = useRef({ field, probe, isDark });
  const apiRef = useRef(null);
  const [glError, setGlError] = useState(null);

  stateRef.current = { field, probe, isDark };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    const isSoftwareGl = detectSoftwareGl();
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setGlError('এই ডিভাইসে ত্রিমাত্রিক পৃষ্ঠতল চালু করা যায়নি। 2D হিটম্যাপ ব্যবহার করুন।');
      return undefined;
    }

    setGlError(null);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));

    const w0 = Math.max(260, container.clientWidth || 560);
    const h0 = Math.max(210, container.clientHeight || 280);
    renderer.setSize(w0, h0);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(stateRef.current.isDark ? 0x0b1220 : 0xeef5fc);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(40, w0 / h0, 0.1, 60);
    camera.position.set(5.4, 4.6, 5.6);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.7, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 3.2;
    controls.maxDistance = 15;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.update();

    const hemi = new THREE.HemisphereLight(0xffffff, 0x334155, 1.05);
    const key = new THREE.DirectionalLight(0xffffff, 1.7);
    key.position.set(6, 10, 7);
    const rim = new THREE.DirectionalLight(0x93c5fd, 0.5);
    rim.position.set(-6, 4, -5);
    scene.add(hemi, key, rim);

    let grid = new THREE.GridHelper(6.6, 12, 0x64748b, 0xcbd5e1);
    grid.position.y = -0.05;
    scene.add(grid);

    // Heightfield mesh (nx, ny in [-1, 1] -> scene x, z; elevation -> scene y)
    const SEG = 48;
    const planeGeo = new THREE.PlaneGeometry(5.6, 5.6, SEG, SEG);
    planeGeo.rotateX(-Math.PI / 2);
    const vCount = planeGeo.attributes.position.count;
    const colorArr = new Float32Array(vCount * 3);
    planeGeo.setAttribute('color', new THREE.BufferAttribute(colorArr, 3));

    const surfaceMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.42,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    const surfaceMesh = new THREE.Mesh(planeGeo, surfaceMat);
    scene.add(surfaceMesh);

    const wireMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      wireframe: true,
      transparent: true,
      opacity: 0.14,
    });
    const wireMesh = new THREE.Mesh(planeGeo, wireMat);
    scene.add(wireMesh);

    // Probe sphere & 3D uphill gradient arrow
    const probeSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 20, 14),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.25,
        metalness: 0.2,
      })
    );
    scene.add(probeSphere);

    const gradArrow = new THREE.Group();
    const arrowMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.3,
      metalness: 0.25,
    });
    const shaftGeo = new THREE.CylinderGeometry(0.05, 0.05, 1, 14);
    shaftGeo.translate(0, 0.5, 0);
    const shaft = new THREE.Mesh(shaftGeo, arrowMat);
    const coneGeo = new THREE.ConeGeometry(0.14, 0.34, 16);
    coneGeo.translate(0, 0.17, 0);
    const cone = new THREE.Mesh(coneGeo, arrowMat);
    gradArrow.add(shaft, cone);
    scene.add(gradArrow);

    const upVec = new THREE.Vector3(0, 1, 0);
    let lastFieldId = '';
    let lastDark = null;

    const toHeight = (f, val) => {
      const span = Math.max(1, f.maxVal - f.minVal);
      return ((val - f.minVal) / span) * 2.45;
    };

    const syncSurface = () => {
      const { field: f, probe: p, isDark: dark } = stateRef.current;

      if (lastDark !== dark) {
        lastDark = dark;
        scene.background.setHex(dark ? 0x0b1220 : 0xeef5fc);
        scene.remove(grid);
        grid.geometry.dispose();
        grid.material.dispose();
        grid = new THREE.GridHelper(
          6.6,
          12,
          dark ? 0x334155 : 0x94a3b8,
          dark ? 0x1e293b : 0xcbd5e1
        );
        grid.position.y = -0.05;
        scene.add(grid);
        wireMat.opacity = dark ? 0.16 : 0.12;
      }

      if (lastFieldId !== f.id) {
        lastFieldId = f.id;
        const pos = planeGeo.attributes.position;
        const col = planeGeo.attributes.color;
        const span = Math.max(1, f.maxVal - f.minVal);
        for (let i = 0; i < pos.count; i += 1) {
          const sx = pos.getX(i);
          const sz = pos.getZ(i);
          const nx = sx / 2.8;
          const ny = -sz / 2.8;
          const val = f.evalPhi(nx, ny);
          const sy = toHeight(f, val);
          pos.setY(i, sy);
          const [r, g, b] = heatColor((val - f.minVal) / span);
          col.setXYZ(i, r / 255, g / 255, b / 255);
        }
        pos.needsUpdate = true;
        col.needsUpdate = true;
        planeGeo.computeVertexNormals();
      }

      // Position probe on surface
      const px = p.x * 2.8;
      const pz = -p.y * 2.8;
      const val = f.evalPhi(p.x, p.y);
      const py = toHeight(f, val);
      probeSphere.position.set(px, py + 0.08, pz);

      // Gradient arrow rising uphill tangent to the surface
      const g = evalGradient(f, p.x, p.y);
      if (g.mag > 1.5) {
        gradArrow.visible = true;
        const len = Math.min(1.65, 0.45 + g.mag * 0.006);
        const dirH = new THREE.Vector3(g.gx, 0, -g.gy).normalize();
        const slopeVal = f.evalPhi(p.x + (g.gx / g.mag) * 0.03, p.y + (g.gy / g.mag) * 0.03);
        const dy = toHeight(f, slopeVal) - py;
        const dir3 = new THREE.Vector3(dirH.x * 0.084, dy, dirH.z * 0.084).normalize();
        gradArrow.position.set(px, py + 0.14, pz);
        gradArrow.quaternion.setFromUnitVectors(upVec, dir3);
        shaft.scale.set(1, Math.max(0.15, len - 0.34), 1);
        cone.position.set(0, Math.max(0.15, len - 0.34), 0);
      } else {
        gradArrow.visible = false;
      }
    };

    let rafId = 0;
    let disposed = false;

    const renderFrame = () => {
      if (disposed) return;
      rafId = 0;
      const changed = controls.update();
      renderer.render(scene, camera);
      if (changed && !isSoftwareGl) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const requestRender = () => {
      if (disposed || rafId) return;
      rafId = window.requestAnimationFrame(renderFrame);
    };

    controls.addEventListener('change', requestRender);

    const handleResize = () => {
      if (disposed || !container) return;
      const w = Math.max(240, container.clientWidth || 560);
      const h = Math.max(200, container.clientHeight || 280);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    syncSurface();
    if (!isSoftwareGl) renderer.compile(scene, camera);
    renderer.render(scene, camera);

    apiRef.current = {
      sync: () => {
        syncSurface();
        requestRender();
      },
      resetCam: () => {
        camera.position.set(5.4, 4.6, 5.6);
        controls.target.set(0, 0.7, 0);
        controls.update();
        requestRender();
      },
    };

    return () => {
      disposed = true;
      apiRef.current = null;
      if (rafId) window.cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      disposeObject3D(scene);
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    apiRef.current?.sync();
  }, [field, probe, isDark]);

  if (glError) {
    return (
      <div className="flex h-[225px] items-center justify-center rounded-xl border border-rose-300/70 bg-rose-50 px-4 text-center text-xs font-bold text-rose-800 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-200 sm:h-[285px]">
        {glError}
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <div
        ref={mountRef}
        className="h-[225px] w-full touch-none overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 sm:h-[285px]"
        aria-label="ত্রিমাত্রিক গ্রেডিয়েন্ট পৃষ্ঠতল"
      />
      <div className="flex items-center justify-between px-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
        <span>আঙুল দিয়ে ঘোরান — হলুদ তীরটি সবচেয়ে খাঁড়া উর্ধ্বগামী ঢাল (∇φ)</span>
        <button
          type="button"
          onClick={() => apiRef.current?.resetCam()}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <RotateCcw className="h-3 w-3" />
          <span>রিসেট</span>
        </button>
      </div>
    </div>
  );
}

// ---------- Divergence Interactive Canvas (Draggable & Resizable Gaussian Circle) ----------
function DivergenceCanvas({ divField, gaussCenter, gaussRadius, onMoveCenter, speed, playing, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const particlesRef = useRef([]);
  const draggingRef = useRef(false);
  const stateRef = useRef({ divField, gaussCenter, gaussRadius, speed, playing, isDark });
  stateRef.current = { divField, gaussCenter, gaussRadius, speed, playing, isDark };

  const updateCenter = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = Math.max(-0.62, Math.min(0.62, ((e.clientX - rect.left) / rect.width) * 2 - 1));
    const ny = Math.max(-0.6, Math.min(0.6, 1 - ((e.clientY - rect.top) / rect.height) * 2));
    onMoveCenter({ x: nx, y: ny });
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return undefined;

    if (particlesRef.current.length === 0) {
      particlesRef.current = Array.from({ length: 78 }, () => ({
        x: Math.random() * 2 - 1,
        y: Math.random() * 2 - 1,
      }));
    }

    let rafId = 0;
    let lastTs = 0;

    const render = (ts) => {
      const { divField: fld, gaussCenter: gc, gaussRadius: gr, speed: spd, playing: isPlay, isDark: dark } =
        stateRef.current;

      const rect = wrapper.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(260, Math.round(rect.width));
      const h = Math.max(210, Math.round(rect.height));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
      lastTs = ts;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.fillStyle = dark ? '#0b1220' : '#f4f8fd';
      ctx.fillRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.5;
      const sxOf = (x) => cx + x * (w * 0.46);
      const syOf = (y) => cy - y * (h * 0.44);

      // Subtle coordinate grid
      ctx.strokeStyle = dark ? 'rgba(148,163,184,0.12)' : 'rgba(100,116,139,0.16)';
      ctx.lineWidth = 1;
      for (let g = -0.8; g <= 0.85; g += 0.4) {
        ctx.beginPath();
        ctx.moveTo(sxOf(g), 0);
        ctx.lineTo(sxOf(g), h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, syOf(g));
        ctx.lineTo(w, syOf(g));
        ctx.stroke();
      }

      // Vector field arrows
      for (let gx = -0.82; gx <= 0.85; gx += 0.34) {
        for (let gy = -0.75; gy <= 0.78; gy += 0.38) {
          const v = fld.eval(gx, gy);
          const mag = Math.hypot(v.fx, v.fy);
          if (mag < 0.05) continue;
          const len = Math.min(24, 9 + mag * 15);
          drawArrow2D(
            ctx,
            sxOf(gx),
            syOf(gy),
            sxOf(gx) + (v.fx / mag) * len,
            syOf(gy) - (v.fy / mag) * len,
            dark ? 'rgba(148,163,184,0.48)' : 'rgba(71,85,105,0.4)',
            1.6
          );
        }
      }

      // Animated particles
      ctx.fillStyle = fld.color;
      for (const p of particlesRef.current) {
        if (isPlay) {
          const v = fld.eval(p.x, p.y);
          const mag = Math.hypot(v.fx, v.fy);
          const step = dt * 0.65 * spd;
          if (mag > 0.01) {
            p.x += (v.fx / Math.max(0.35, mag)) * step * Math.min(1.4, mag + 0.3);
            p.y += (v.fy / Math.max(0.35, mag)) * step * Math.min(1.4, mag + 0.3);
          }
          if (
            Math.abs(p.x) > 1.06 ||
            Math.abs(p.y) > 1.06 ||
            (fld.id === 'sink' && Math.hypot(p.x, p.y) < 0.07)
          ) {
            if (fld.id === 'source') {
              const ang = Math.random() * Math.PI * 2;
              p.x = Math.cos(ang) * 0.04;
              p.y = Math.sin(ang) * 0.04;
            } else if (fld.id === 'sink') {
              const ang = Math.random() * Math.PI * 2;
              p.x = Math.cos(ang) * 1.0;
              p.y = Math.sin(ang) * 1.0;
            } else if (fld.id === 'solenoidal') {
              p.x = -1.04;
              p.y = Math.random() * 1.8 - 0.9;
            } else {
              p.x = Math.random() * 1.9 - 0.95;
              p.y = Math.random() * 1.8 - 0.9;
            }
          }
        }
        ctx.beginPath();
        ctx.arc(sxOf(p.x), syOf(p.y), 3.1, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draggable Gaussian test circle (boundary for flux Φ)
      const gsx = sxOf(gc.x);
      const gsy = syOf(gc.y);
      const radPxX = gr * (w * 0.46);
      const radPxY = gr * (h * 0.44);
      const radPx = Math.min(radPxX, radPxY);

      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = fld.color;
      ctx.fillStyle = `${fld.color}18`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(gsx, gsy, radPx, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Normal flux arrows along Gaussian perimeter (red = inward, green = outward)
      const N_NORM = 12;
      for (let i = 0; i < N_NORM; i += 1) {
        const ang = (i / N_NORM) * Math.PI * 2;
        const nx = Math.cos(ang);
        const ny = Math.sin(ang);
        const bx = gsx + nx * radPx;
        const by = gsy - ny * radPx;
        const fv = fld.eval(gc.x + nx * gr, gc.y + ny * gr);
        const dot = fv.fx * nx + fv.fy * ny;
        if (Math.abs(dot) < 0.08) continue;
        const tipLen = Math.min(22, Math.abs(dot) * 20);
        const dirSign = dot > 0 ? 1 : -1;
        drawArrow2D(
          ctx,
          bx,
          by,
          bx + nx * tipLen * dirSign,
          by - ny * tipLen * dirSign,
          dot > 0 ? '#10b981' : '#f43f5e',
          2.0
        );
      }

      // Center handle
      ctx.fillStyle = fld.color;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(gsx, gsy, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Top hint bar (solid semi-opaque, no backdrop-blur)
      ctx.fillStyle = dark ? 'rgba(15,23,42,0.82)' : 'rgba(15,23,42,0.72)';
      ctx.beginPath();
      ctx.roundRect?.(10, 10, 224, 24, 6);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 10.5px "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('বৃত্তটি টেনে সরান (সবুজ=বহির্মুখী, লাল=অন্তর্মুখী)', 17, 26);

      ctx.restore();
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <div
      ref={wrapperRef}
      className="relative h-[225px] w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 sm:h-[285px]"
    >
      <canvas
        ref={canvasRef}
        onPointerDown={(e) => {
          draggingRef.current = true;
          e.currentTarget.setPointerCapture?.(e.pointerId);
          updateCenter(e);
        }}
        onPointerMove={(e) => {
          if (draggingRef.current) updateCenter(e);
        }}
        onPointerUp={() => {
          draggingRef.current = false;
        }}
        onPointerCancel={() => {
          draggingRef.current = false;
        }}
        className="block h-full w-full cursor-grab touch-none active:cursor-grabbing"
        aria-label="ডাইভার্জেন্স প্রবাহ ও ফ্লাক্স সিমুলেশন"
      />
    </div>
  );
}

// ---------- Curl Interactive Canvas (Draggable Paddle Wheel + Shear & Rotation Arc) ----------
function CurlCanvas({ curlField, wheelPos, onMoveWheel, isDark }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const draggingRef = useRef(false);
  const spinRef = useRef(0);
  const dotsRef = useRef([]);
  const stateRef = useRef({ curlField, wheelPos, isDark });
  stateRef.current = { curlField, wheelPos, isDark };

  const updateWheel = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = Math.max(-0.82, Math.min(0.82, ((e.clientX - rect.left) / rect.width) * 2 - 1));
    const ny = Math.max(-0.8, Math.min(0.8, 1 - ((e.clientY - rect.top) / rect.height) * 2));
    onMoveWheel({ x: nx, y: ny });
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return undefined;

    if (dotsRef.current.length === 0) {
      dotsRef.current = Array.from({ length: 50 }, () => ({
        x: Math.random() * 2 - 1,
        y: Math.random() * 2 - 1,
      }));
    }

    let rafId = 0;
    let lastTs = 0;

    const render = (ts) => {
      const { curlField: fld, wheelPos: wp, isDark: dark } = stateRef.current;
      const rect = wrapper.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(260, Math.round(rect.width));
      const h = Math.max(210, Math.round(rect.height));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
      lastTs = ts;

      const curSample = fld.eval(wp.x, wp.y);
      // Screen rotation sign: CCW (+curlZ) is negative canvas radians
      const omega = -curSample.curlZ * 1.35;
      spinRef.current += omega * dt;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.fillStyle = dark ? '#0b1220' : '#f4f8fd';
      ctx.fillRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.5;
      const sxOf = (x) => cx + x * (w * 0.45);
      const syOf = (y) => cy - y * (h * 0.43);

      // Subtle flow tracer dots
      ctx.fillStyle = `${fld.color}66`;
      for (const d of dotsRef.current) {
        const fv = fld.eval(d.x, d.y);
        d.x += fv.fx * dt * 0.35;
        d.y += fv.fy * dt * 0.35;
        if (Math.abs(d.x) > 1.05 || Math.abs(d.y) > 1.05) {
          d.x = Math.random() * 1.8 - 0.9;
          d.y = Math.random() * 1.8 - 0.9;
          if (fld.id === 'shear' || fld.id === 'zero') {
            d.x = fv.fx >= 0 ? -1.0 : 1.0;
          }
        }
        ctx.beginPath();
        ctx.arc(sxOf(d.x), syOf(d.y), 2.3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Field arrows
      for (let gx = -0.82; gx <= 0.85; gx += 0.33) {
        for (let gy = -0.76; gy <= 0.78; gy += 0.37) {
          const fv = fld.eval(gx, gy);
          const mag = Math.hypot(fv.fx, fv.fy);
          if (mag < 0.06) continue;
          const len = Math.min(26, 8 + mag * 16);
          drawArrow2D(
            ctx,
            sxOf(gx),
            syOf(gy),
            sxOf(gx) + (fv.fx / mag) * len,
            syOf(gy) - (fv.fy / mag) * len,
            dark ? `${fld.color}99` : `${fld.color}aa`,
            1.9
          );
        }
      }

      // Draggable Paddle Wheel
      const wx = sxOf(wp.x);
      const wy = syOf(wp.y);

      // Curved circulation arrow around the paddle wheel
      if (Math.abs(curSample.curlZ) > 0.05) {
        const isCCW = curSample.curlZ > 0;
        ctx.save();
        ctx.strokeStyle = fld.color;
        ctx.lineWidth = 2.6;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(wx, wy, 38, 0, Math.PI * 1.55);
        ctx.stroke();
        ctx.setLineDash([]);
        const tipAng = isCCW ? Math.PI * 0.2 : Math.PI * 1.55;
        const ax = wx + Math.cos(tipAng) * 38;
        const ay = wy + Math.sin(tipAng) * 38;
        const tan = isCCW ? tipAng - Math.PI / 2 : tipAng + Math.PI / 2;
        drawArrow2D(ctx, ax - Math.cos(tan) * 8, ay - Math.sin(tan) * 8, ax, ay, fld.color, 2.8);
        ctx.restore();
      }

      ctx.save();
      ctx.translate(wx, wy);
      ctx.rotate(spinRef.current);

      ctx.strokeStyle = fld.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.stroke();

      // 6 paddle blades
      for (let i = 0; i < 6; i += 1) {
        const ang = (i * Math.PI) / 3;
        ctx.strokeStyle = dark ? '#e2e8f0' : '#1e293b';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(ang) * 28, Math.sin(ang) * 28);
        ctx.stroke();

        ctx.fillStyle = i === 0 ? '#f59e0b' : fld.color;
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * 26, Math.sin(ang) * 26, 4.3, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = dark ? '#f8fafc' : '#0f172a';
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Direction symbol badge beside wheel (+k̂ dot or −k̂ cross)
      if (Math.abs(curSample.curlZ) > 0.05) {
        ctx.fillStyle = dark ? 'rgba(15,23,42,0.88)' : 'rgba(255,255,255,0.92)';
        ctx.strokeStyle = fld.color;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(wx + 42, wy - 36, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = fld.color;
        ctx.font = '800 13px "Noto Sans Bengali", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(curSample.curlZ > 0 ? '⊙' : '⊗', wx + 42, wy - 35);
      }

      // Hint strip
      ctx.fillStyle = dark ? 'rgba(15,23,42,0.82)' : 'rgba(15,23,42,0.72)';
      ctx.beginPath();
      ctx.roundRect?.(10, 10, 224, 24, 6);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 10.5px "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('প্যাডেল চাকাটি টেনে ঘূর্ণন পরীক্ষা করুন', 18, 26);

      ctx.restore();
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <div
      ref={wrapperRef}
      className="relative h-[225px] w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 sm:h-[285px]"
    >
      <canvas
        ref={canvasRef}
        onPointerDown={(e) => {
          draggingRef.current = true;
          e.currentTarget.setPointerCapture?.(e.pointerId);
          updateWheel(e);
        }}
        onPointerMove={(e) => {
          if (draggingRef.current) updateWheel(e);
        }}
        onPointerUp={() => {
          draggingRef.current = false;
        }}
        onPointerCancel={() => {
          draggingRef.current = false;
        }}
        className="block h-full w-full cursor-grab touch-none active:cursor-grabbing"
        aria-label="কার্ল প্যাডেল চাকা সিমুলেশন"
      />
    </div>
  );
}

// ---------- Simulation Tab ----------
function SimulationTab() {
  const isDark = useIsDarkMode();
  const { awardQuizXp } = useProgress();

  const [subTab, setSubTab] = useState('grad'); // 'grad' | 'div' | 'curl'

  // Gradient state (initial probe deliberately far from peak so challenge doesn't auto-solve!)
  const [scalarId, setScalarId] = useState('peakValley');
  const [gradView, setGradView] = useState('2d'); // '2d' | '3d'
  const [probe, setProbe] = useState({ x: -0.35, y: -0.2 });
  const [showContours, setShowContours] = useState(true);
  const [showArrows, setShowArrows] = useState(true);

  // Divergence state
  const [divId, setDivId] = useState('source');
  const [gaussCenter, setGaussCenter] = useState({ x: 0, y: 0 });
  const [gaussRadius, setGaussRadius] = useState(0.5);
  const [divSpeed, setDivSpeed] = useState(1.0);
  const [divPlaying, setDivPlaying] = useState(true);

  // Curl state
  const [curlId, setCurlId] = useState('ccw');
  const [wheelPos, setWheelPos] = useState({ x: 0, y: 0 });

  // Mini Lab Challenge (+20 XP)
  const [challengeSolved, setChallengeSolved] = useState(false);
  const awardedRef = useRef(false);

  const activeScalar = SCALAR_FIELDS[scalarId];
  const phi = useMemo(() => activeScalar.evalPhi(probe.x, probe.y), [activeScalar, probe]);
  const grad = useMemo(() => evalGradient(activeScalar, probe.x, probe.y), [activeScalar, probe]);

  const activeDiv = DIV_FIELDS[divId];
  const divEval = useMemo(
    () => activeDiv.eval(gaussCenter.x, gaussCenter.y),
    [activeDiv, gaussCenter]
  );
  const netFlux = useMemo(
    () => computeGaussianFlux(activeDiv, gaussCenter.x, gaussCenter.y, gaussRadius),
    [activeDiv, gaussCenter, gaussRadius]
  );

  const activeCurl = CURL_FIELDS[curlId];
  const curlEval = useMemo(() => activeCurl.eval(wheelPos.x, wheelPos.y), [activeCurl, wheelPos]);

  // Evaluate Mini Lab Challenge: reach peak zone (φ ≥ 118°C) in peakValley field
  useEffect(() => {
    if (awardedRef.current) return;
    if (subTab === 'grad' && scalarId === 'peakValley' && phi >= 118) {
      awardedRef.current = true;
      setChallengeSolved(true);
      if (typeof awardQuizXp === 'function') {
        awardQuizXp();
      }
    }
  }, [subTab, scalarId, phi, awardQuizXp]);

  const handleLoadChallenge = useCallback(() => {
    setSubTab('grad');
    setScalarId('peakValley');
    setProbe({ x: -0.25, y: -0.15 });
  }, []);

  return (
    <div className="space-y-3.5 pb-4">
      {/* 3 Sub-tabs */}
      <div className="glass-card grid grid-cols-3 gap-1.5 rounded-2xl p-1.5">
        {[
          { id: 'grad', label: 'গ্রেডিয়েন্ট (∇φ)' },
          { id: 'div', label: 'ডাইভার্জেন্স (∇·F)' },
          { id: 'curl', label: 'কার্ল (∇×F)' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`min-h-[40px] rounded-xl px-1.5 py-1.5 text-[11px] font-bold transition-colors sm:text-xs ${
              subTab === t.id
                ? 'bg-sky-600 text-white shadow-xs dark:bg-sky-500 dark:text-slate-950'
                : 'text-slate-700 hover:bg-white/70 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ---------- GRADIENT SUB-TAB ---------- */}
      {subTab === 'grad' && (
        <>
          <GuidedBanner
            title="গ্রেডিয়েন্ট ও সমোষ্ণ রেখা (∇φ)"
            text="হিটম্যাপে প্রোবটি টেনে সরান। হলুদ তীরটি (∇φ) সবসময় সমোষ্ণ রেখার স্পর্শকের সাথে ৯০° কোণে থেকে সর্বাধিক বৃদ্ধির দিক দেখায়।"
            readouts={[
              {
                label: 'মান φ',
                value: fmtBn(phi, 1),
                unit: activeScalar.unit,
                toneClass: 'text-amber-700 dark:text-amber-300',
              },
              {
                label: 'ঢালের মান |∇φ|',
                value: fmtBn(grad.mag, 1),
                toneClass: 'text-rose-700 dark:text-rose-300',
              },
              {
                label: 'দিক কোণ',
                value: `${fmtBn(grad.angleDeg, 0)}°`,
                toneClass: 'text-sky-700 dark:text-sky-300',
              },
            ]}
          />

          <StickyCanvasShell title="গ্রেডিয়েন্ট ল্যাব (2D কনট্যুর ও 3D পৃষ্ঠতল)">
            {/* 2D vs 3D View Switch */}
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex rounded-lg bg-slate-200/80 p-0.5 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setGradView('2d')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors ${
                    gradView === '2d'
                      ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-900 dark:text-sky-300'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Grid className="h-3 w-3" />
                  <span>2D কনট্যুর</span>
                </button>
                <button
                  type="button"
                  onClick={() => setGradView('3d')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors ${
                    gradView === '3d'
                      ? 'bg-violet-600 text-white shadow-xs dark:bg-violet-500 dark:text-slate-950'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Box className="h-3 w-3" />
                  <span>3D পৃষ্ঠতল</span>
                </button>
              </div>

              {gradView === '2d' && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setShowContours((v) => !v)}
                    className={`rounded-lg border px-2 py-1 text-[10px] font-bold transition-colors ${
                      showContours
                        ? 'border-sky-400 bg-sky-50 text-sky-800 dark:border-sky-500/40 dark:bg-sky-500/20 dark:text-sky-200'
                        : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    সমোষ্ণ রেখা
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowArrows((v) => !v)}
                    className={`rounded-lg border px-2 py-1 text-[10px] font-bold transition-colors ${
                      showArrows
                        ? 'border-sky-400 bg-sky-50 text-sky-800 dark:border-sky-500/40 dark:bg-sky-500/20 dark:text-sky-200'
                        : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    ফিল্ড তীর
                  </button>
                </div>
              )}
            </div>

            {gradView === '2d' ? (
              <Gradient2DCanvas
                field={activeScalar}
                probe={probe}
                onMoveProbe={setProbe}
                showContours={showContours}
                showArrows={showArrows}
              />
            ) : (
              <Gradient3DCanvas field={activeScalar} probe={probe} isDark={isDark} />
            )}

            <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
              <div className="glass-subtle rounded-xl px-2 py-1.5 text-center">
                <p className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                  মান φ(x,y)
                </p>
                <p className="text-xs font-extrabold text-amber-700 dark:text-amber-300 sm:text-sm">
                  {fmtBn(phi, 1)}
                  {activeScalar.unit}
                </p>
              </div>
              <div className="glass-subtle rounded-xl px-2 py-1.5 text-center">
                <p className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                  বৃদ্ধির হার |∇φ|
                </p>
                <p className="text-xs font-extrabold text-rose-700 dark:text-rose-300 sm:text-sm">
                  {fmtBn(grad.mag, 1)}
                </p>
              </div>
              <div className="glass-subtle rounded-xl px-2 py-1.5 text-center">
                <p className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                  অবস্থান (x, y)
                </p>
                <p className="truncate text-[11px] font-extrabold text-sky-700 dark:text-sky-300 sm:text-xs">
                  ({fmtBn(probe.x, 2)}, {fmtBn(probe.y, 2)})
                </p>
              </div>
            </div>
          </StickyCanvasShell>

          {/* Field Preset Picker + Precise Position Sliders */}
          <div className="glass-card space-y-3 rounded-2xl p-3.5">
            <PracticalStepHeader
              step={1}
              title="ক্ষেত্র ও প্রোবের অবস্থান বেছে নিন"
              hint="সরাসরি ক্যানভাসে ড্র্যাগ করুন বা স্লাইডার ব্যবহার করুন"
            />
            <div className="grid grid-cols-3 gap-1.5">
              {Object.values(SCALAR_FIELDS).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setScalarId(f.id)}
                  className={`rounded-xl border px-2 py-2 text-[11px] font-bold transition-colors ${
                    scalarId === f.id
                      ? 'border-sky-600 bg-sky-600 text-white dark:border-sky-400 dark:bg-sky-500 dark:text-slate-950'
                      : 'border-slate-200 bg-white/80 text-slate-700 hover:bg-white dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <SliderRow
                label="অবস্থান x"
                value={probe.x}
                min={-0.9}
                max={0.9}
                step={0.02}
                display={fmtBn(probe.x, 2)}
                accent="sky"
                onChange={(x) => setProbe((prev) => ({ ...prev, x }))}
              />
              <SliderRow
                label="অবস্থান y"
                value={probe.y}
                min={-0.9}
                max={0.9}
                step={0.02}
                display={fmtBn(probe.y, 2)}
                accent="amber"
                onChange={(y) => setProbe((prev) => ({ ...prev, y }))}
              />
            </div>
          </div>

          <div className="glass-card rounded-2xl p-3">
            <div className="mb-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
              তাৎক্ষণিক গ্রেডিয়েন্ট ভেক্টর
            </div>
            <div className="overflow-x-auto rounded-xl bg-white/80 px-3 py-2 dark:bg-slate-900/75">
              <FormulaRenderer
                latex={`\\nabla\\phi = (${fmtLatexNum(grad.gx, 1)})\\hat{i} + (${fmtLatexNum(
                  grad.gy,
                  1
                )})\\hat{j}, \\quad |\\nabla\\phi| = ${fmtLatexNum(grad.mag, 1)}`}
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
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white sm:text-sm">
                    {challengeSolved
                      ? 'অভিনন্দন! চূড়ায় পৌঁছে গেছেন (+20 XP)'
                      : 'মিনি ল্যাব চ্যালেঞ্জ (+20 XP)'}
                  </div>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                    {challengeSolved
                      ? 'চমৎকার! সর্বোচ্চ চূড়ায় পৌঁছানো মাত্র গ্রেডিয়েন্টের মান |∇φ| প্রায় শূন্য হয়ে যায়।'
                      : '‘পাহাড় ও উপত্যকা’ ক্ষেত্রে হলুদ ∇φ তীর অনুসরণ করে প্রোবটি সর্বোচ্চ উষ্ণ চূড়ায় (φ ≥ ১১৮°C) নিয়ে যান!'}
                  </p>
                </div>
              </div>
              {!challengeSolved && (
                <button
                  type="button"
                  onClick={handleLoadChallenge}
                  className="shrink-0 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700 dark:bg-amber-500 dark:text-slate-950"
                >
                  চ্যালেঞ্জ লোড
                </button>
              )}
            </div>
          </div>
        </>
      )}

      {/* ---------- DIVERGENCE SUB-TAB ---------- */}
      {subTab === 'div' && (
        <>
          <GuidedBanner
            title="ডাইভার্জেন্স ও গসিয়ান ফ্লাক্স (∇·F)"
            text="বৃত্তটিকে টেনে সরান ও ব্যাসার্ধ বদলান। বৃত্তের ভেতর থেকে বেশি কণা বের হলে ফ্লাক্স Φ ও ডাইভার্জেন্স ধনাত্মক (+) হয়।"
            readouts={[
              {
                label: '∇·F',
                value: `${divEval.div > 0 ? '+' : ''}${fmtBn(divEval.div, 2)}`,
                toneClass:
                  divEval.div > 0.05
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : divEval.div < -0.05
                    ? 'text-rose-700 dark:text-rose-300'
                    : 'text-sky-700 dark:text-sky-300',
              },
              {
                label: 'মোট ফ্লাক্স Φ',
                value: `${netFlux > 0.01 ? '+' : ''}${fmtBn(netFlux, 2)}`,
                toneClass:
                  netFlux > 0.05
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : netFlux < -0.05
                    ? 'text-rose-700 dark:text-rose-300'
                    : 'text-sky-700 dark:text-sky-300',
              },
              {
                label: 'ধরন',
                value:
                  divEval.div > 0.05
                    ? 'উৎস'
                    : divEval.div < -0.05
                    ? 'সিঙ্ক'
                    : 'সলিনয়ডাল',
                toneClass: 'text-violet-700 dark:text-violet-300',
              },
            ]}
          />

          <StickyCanvasShell title="ডাইভার্জেন্স প্রবাহ ও গসিয়ান বৃত্ত">
            <DivergenceCanvas
              divField={activeDiv}
              gaussCenter={gaussCenter}
              gaussRadius={gaussRadius}
              onMoveCenter={setGaussCenter}
              speed={divSpeed}
              playing={divPlaying}
              isDark={isDark}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 px-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> বহির্মুখী ফ্লাক্স (+)
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" /> অন্তর্মুখী ফ্লাক্স (−)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDivPlaying((p) => !p)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {divPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                <span>{divPlaying ? 'থামান' : 'চালান'}</span>
              </button>
            </div>
          </StickyCanvasShell>

          <div className="glass-card space-y-3 rounded-2xl p-3.5">
            <PracticalStepHeader
              step={1}
              title="ক্ষেত্রের ধরন ও বৃত্তের ব্যাসার্ধ বদলান"
              hint="‘মিশ্র ক্ষেত্র’ বেছে নিয়ে বৃত্তটি বামে-ডানে টেনে দেখুন!"
            />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {Object.values(DIV_FIELDS).map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setDivId(b.id)}
                  className={`min-h-[46px] rounded-xl border px-2 py-1.5 text-center transition-colors ${
                    divId === b.id
                      ? b.badgeClass
                      : 'border-slate-200 bg-white/80 text-slate-700 hover:bg-white dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200'
                  }`}
                >
                  <div className="text-xs font-extrabold">{b.label}</div>
                  <div className="text-[10px] opacity-85">{b.sub}</div>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <SliderRow
                label="গসিয়ান বৃত্তের ব্যাসার্ধ R"
                value={gaussRadius}
                min={0.25}
                max={0.82}
                step={0.02}
                display={fmtBn(gaussRadius, 2)}
                accent="emerald"
                onChange={setGaussRadius}
              />
              <SliderRow
                label="কণার প্রবাহের গতি"
                value={divSpeed}
                min={0.3}
                max={2.0}
                step={0.1}
                display={`${fmtBn(divSpeed, 1)}×`}
                accent="sky"
                onChange={setDivSpeed}
              />
            </div>
          </div>

          <div className="glass-card rounded-2xl p-3">
            <div className="mb-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
              ডাইভার্জেন্সের হিসাব ও গসের উপপাদ্য
            </div>
            <div className="overflow-x-auto rounded-xl bg-white/80 px-3 py-2 dark:bg-slate-900/75">
              <FormulaRenderer latex={activeDiv.latex} display />
            </div>
          </div>
        </>
      )}

      {/* ---------- CURL SUB-TAB ---------- */}
      {subTab === 'curl' && (
        <>
          <GuidedBanner
            title="কার্ল ও প্যাডেল চাকা পরীক্ষা (∇×F)"
            text="চাকাটি প্রবাহ ক্ষেত্রের যেকোনো জায়গায় টেনে সরান। বিশেষ করে ‘শিয়ার প্রবাহ’ দেখুন—সোজা রেখাতেও চাকাটি ঘোরে কারণ উপরের বেগ নিচের চেয়ে বেশি!"
            readouts={[
              {
                label: '∇×F (Z উপাংশ)',
                value: `${curlEval.curlZ > 0 ? '+' : ''}${fmtBn(curlEval.curlZ, 2)}k̂`,
                toneClass:
                  curlEval.curlZ > 0.05
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : curlEval.curlZ < -0.05
                    ? 'text-rose-700 dark:text-rose-300'
                    : 'text-sky-700 dark:text-sky-300',
              },
              {
                label: 'ঘূর্ণন দিক',
                value:
                  curlEval.curlZ > 0.05
                    ? 'বামাবর্ত (⊙)'
                    : curlEval.curlZ < -0.05
                    ? 'দক্ষিণাবর্ত (⊗)'
                    : 'ঘূর্ণন নেই',
                toneClass: 'text-amber-700 dark:text-amber-300',
              },
              {
                label: 'কৌণিক বেগ ω',
                value: fmtBn(Math.abs(curlEval.curlZ) * 0.5, 2),
                unit: 'rad/s',
                toneClass: 'text-violet-700 dark:text-violet-300',
              },
            ]}
          />

          <StickyCanvasShell title="কার্ল প্যাডেল চাকা (∇×F)">
            <CurlCanvas
              curlField={activeCurl}
              wheelPos={wheelPos}
              onMoveWheel={setWheelPos}
              isDark={isDark}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              <span>⊙ = তলের বাইরে (+k̂), ⊗ = তলের ভেতরে (−k̂)</span>
              <span>
                অবস্থান: ({fmtBn(wheelPos.x, 2)}, {fmtBn(wheelPos.y, 2)})
              </span>
            </div>
          </StickyCanvasShell>

          <div className="glass-card space-y-3 rounded-2xl p-3.5">
            <PracticalStepHeader
              step={1}
              title="প্রবাহ ক্ষেত্র নির্বাচন করুন"
              hint="চারটি ভিন্ন প্রবাহে প্যাডেল চাকার ঘূর্ণন তুলনা করুন"
            />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {Object.values(CURL_FIELDS).map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setCurlId(b.id)}
                  className={`min-h-[46px] rounded-xl border px-2 py-1.5 text-center transition-colors ${
                    curlId === b.id
                      ? b.badgeClass
                      : 'border-slate-200 bg-white/80 text-slate-700 hover:bg-white dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200'
                  }`}
                >
                  <div className="text-xs font-extrabold">{b.label}</div>
                  <div className="text-[10px] opacity-85">{b.sub}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="glass-card rounded-2xl p-3">
            <div className="mb-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
              কার্লের মান ও দিক বিশ্লেষণ
            </div>
            <div className="overflow-x-auto rounded-xl bg-white/80 px-3 py-2 dark:bg-slate-900/75">
              <FormulaRenderer latex={activeCurl.latex} display />
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ---------- Small Reusable Slider ----------
function SliderRow({ label, value, min, max, step, display, accent, onChange }) {
  const accentMap = {
    sky: 'accent-sky-600 dark:accent-sky-400',
    emerald: 'accent-emerald-600 dark:accent-emerald-400',
    amber: 'accent-amber-500 dark:accent-amber-400',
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
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className={`h-2 w-full cursor-pointer rounded-lg bg-slate-200 dark:bg-slate-700 ${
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
      title: 'ভেক্টর অপারেটর ন্যাবলা (∇)',
      desc: 'ত্রিমাত্রিক কার্তেসীয় স্থানাঙ্কে আংশিক অন্তরজ অপারেটর ন্যাবলা নিজে কোনো সাধারণ ভেক্টর নয়; এটি অন্য রাশির ওপর ক্রিয়া করে।',
      latex:
        '\\vec{\\nabla} = \\hat{i}\\frac{\\partial}{\\partial x} + \\hat{j}\\frac{\\partial}{\\partial y} + \\hat{k}\\frac{\\partial}{\\partial z}',
    },
    {
      num: '২',
      title: 'গ্রেডিয়েন্ট (∇φ)',
      desc: 'একটি স্কেলার ক্ষেত্রকে ভেক্টর ক্ষেত্রে রূপান্তর করে এবং সর্বাধিক পরিবর্তনের দিক ও হার নির্দেশ করে। এটি সমোষ্ণ রেখার সাথে লম্ব।',
      latex:
        '\\nabla\\phi = \\hat{i}\\frac{\\partial\\phi}{\\partial x} + \\hat{j}\\frac{\\partial\\phi}{\\partial y} + \\hat{k}\\frac{\\partial\\phi}{\\partial z}',
    },
    {
      num: '৩',
      title: 'ডাইভার্জেন্স (∇·F)',
      desc: 'ভেক্টর ক্ষেত্রের সাথে ন্যাবলার ডট গুণফল একটি স্কেলার রাশি; কোনো বিন্দু উৎস (+), সিঙ্ক (−) নাকি সলিনয়ডাল (০) তা নির্ণয় করে।',
      latex:
        '\\nabla\\cdot\\vec{F} = \\frac{\\partial F_x}{\\partial x} + \\frac{\\partial F_y}{\\partial y} + \\frac{\\partial F_z}{\\partial z}',
    },
    {
      num: '৪',
      title: 'কার্ল (∇×F)',
      desc: 'ভেক্টর ক্ষেত্রের সাথে ন্যাবলার ক্রস গুণফল; কোনো বিন্দুতে প্রবাহের ঘূর্ণন প্রবণতা নির্দেশ করে (শূন্য হলে অঘূর্ণনশীল বা সংরক্ষণশীল)।',
      latex:
        '\\nabla\\times\\vec{F} = \\begin{vmatrix} \\hat{i} & \\hat{j} & \\hat{k} \\\\ \\frac{\\partial}{\\partial x} & \\frac{\\partial}{\\partial y} & \\frac{\\partial}{\\partial z} \\\\ F_x & F_y & F_z \\end{vmatrix}',
    },
    {
      num: '৫',
      title: 'দুটি মৌলিক ভেক্টর অভেদ',
      desc: 'যেকোনো মসৃণ স্কেলার ক্ষেত্রের গ্রেডিয়েন্টের কার্ল শূন্য এবং যেকোনো ভেক্টর ক্ষেত্রের কার্লের ডাইভার্জেন্স সর্বদা শূন্য।',
      latex: '\\nabla\\times(\\nabla\\phi) = \\vec{0}, \\qquad \\nabla\\cdot(\\nabla\\times\\vec{F}) = 0',
    },
  ];

  return (
    <div className="space-y-3 pb-4">
      <div className="glass-card rounded-2xl p-3.5">
        <div className="mb-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
          ভেক্টর ক্যালকুলাসের মূল স্তম্ভ
        </div>
        <div className="overflow-x-auto rounded-xl bg-white/80 px-3 py-2 dark:bg-slate-900/75">
          <FormulaRenderer latex={'\\nabla\\phi \\;|\\; \\nabla\\cdot\\vec{F} \\;|\\; \\nabla\\times\\vec{F}'} display />
        </div>
      </div>

      {steps.map((s) => (
        <div key={s.num} className="glass-card rounded-2xl p-3.5">
          <div className="mb-2 flex items-center gap-2">
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-sky-100 text-xs font-bold text-sky-800 dark:bg-sky-500/20 dark:text-sky-200">
              {s.num}
            </span>
            <h4 className="text-xs font-bold text-slate-900 dark:text-white sm:text-sm">
              {s.title}
            </h4>
          </div>
          <p className="mb-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
            {s.desc}
          </p>
          <div className="overflow-x-auto rounded-xl bg-white/80 px-3 py-2.5 dark:bg-slate-900/75">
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
      q: 'গ্রেডিয়েন্ট ভেক্টর সবসময় সমোষ্ণ রেখার ওপর লম্ব হয় কেন?',
      a: 'সমোষ্ণ রেখা বরাবর তাপমাত্রার পরিবর্তন শূন্য। আর যেহেতু গ্রেডিয়েন্ট সর্বাধিক পরিবর্তনের দিক দেখায়, তাই শূন্য পরিবর্তনের দিকের সাথে এর কোণ অবশ্যই ৯০° (লম্ব) হয়। 2D কনট্যুর হিটম্যাপে ড্যাশ রেখা ও হলুদ তীরের মাঝে ঠিক এই সমকোণটি দেখতে পাবেন।',
    },
    {
      q: 'চৌম্বক ক্ষেত্রকে সলিনয়ডাল (∇·B = 0) বলা হয় কেন?',
      a: 'প্রকৃতিতে একক চৌম্বক মেরু পাওয়া যায় না; চৌম্বক বলরেখা সবসময় বদ্ধ লুপ তৈরি করে। ফলে কোনো বদ্ধ তলে যত বলরেখা ঢোকে ঠিক ততটাই বেরিয়ে যায়—নিট বহির্মুখী ফ্লাক্স ও ডাইভার্জেন্স সবসময় শূন্য হয়।',
    },
    {
      q: 'সোজা রেখার ‘শিয়ার প্রবাহে’ প্যাডেল চাকা ঘোরে কেন?',
      a: 'কোনো প্রবাহের কার্ল শুধু বাঁকানো স্রোত নয়, বরং বেগের স্থানিক পার্থক্যও মাপে। শিয়ার প্রবাহে (F = yî) উপরের দিকের পানি দ্রুত বয়ে চলে কিন্তু নিচের দিকের পানি ধীর; ফলে চাকার উপরের ব্লেডে বেশি ধাক্কা লাগায় সেটি ঘুরতে শুরু করে!',
    },
    {
      q: 'সংরক্ষণশীল বলের কার্ল শূন্য (∇×F = 0) হয় কেন?',
      a: 'মহাকর্ষ বা স্থির তড়িৎ বলের মতো সংরক্ষণশীল ক্ষেত্রে কোনো বদ্ধ পথে ঘুরে এলে মোট কৃতকাজ শূন্য হয়; অর্থাৎ ক্ষেত্রটির কোনো স্থানীয় ঘূর্ণি প্রবণতা নেই।',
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
              className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-xs font-bold text-slate-900 hover:bg-white/50 dark:text-slate-100 dark:hover:bg-white/10 sm:text-sm"
            >
              <span>{item.q}</span>
              {isOpen ? (
                <ChevronDown className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
              ) : (
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-300" />
              )}
            </button>
            {isOpen && (
              <div className="border-t border-slate-200/70 bg-white/45 px-4 py-3 text-xs leading-relaxed text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 sm:text-sm">
                {item.a}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ---------- Tab 4: Practical Readings & Theme-Aware Dual SVG Graph ----------
function PracticalTab() {
  const isDark = useIsDarkMode();
  const baseField = SCALAR_FIELDS.peakValley;
  const [xCoord, setXCoord] = useState(0.2);
  const [rows, setRows] = useState(() =>
    [-0.6, -0.2, 0.2, 0.6].map((x, idx) => ({
      id: idx + 1,
      x,
      phi: baseField.evalPhi(x, 0.25),
      gmag: evalGradient(baseField, x, 0.25).mag,
    }))
  );

  const curPhi = baseField.evalPhi(xCoord, 0.25);
  const curG = evalGradient(baseField, xCoord, 0.25).mag;

  const addReading = () => {
    setRows((prev) =>
      [
        ...prev.filter((r) => Math.abs(r.x - xCoord) > 0.01),
        { id: Date.now(), x: xCoord, phi: curPhi, gmag: curG },
      ].sort((a, b) => a.x - b.x)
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
  const mapX = (x) => padL + ((x + 1) / 2) * plotW;
  const mapY = (v) => padT + plotH - ((v + 20) / 160) * plotH;

  const curvePts = Array.from({ length: 61 }, (_, i) => {
    const x = -1 + (i / 60) * 2;
    return `${mapX(x).toFixed(1)},${mapY(baseField.evalPhi(x, 0.25)).toFixed(1)}`;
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
          title="x অক্ষ বরাবর প্রোব সরিয়ে φ ও |∇φ| রেকর্ড করুন"
          hint="স্থির y = ০.২৫ (উষ্ণ চূড়ার অনুপ্রস্থ রেখা)"
        />
        <div className="max-w-md">
          <SliderRow
            label={`অবস্থান x (φ = ${fmtBn(curPhi, 1)}°C, |∇φ| = ${fmtBn(curG, 1)})`}
            value={xCoord}
            min={-0.9}
            max={0.9}
            step={0.1}
            display={fmtBn(xCoord, 2)}
            accent="sky"
            onChange={setXCoord}
          />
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
            onClick={() => setRows([])}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 dark:border-rose-900/60 dark:bg-rose-500/10 dark:text-rose-300"
          >
            সব মুছুন
          </button>
        </div>
      </div>

      <div className="glass-card rounded-2xl p-3.5">
        <PracticalStepHeader
          step={2}
          title="পর্যবেক্ষণ ছক (x, φ, |∇φ|)"
          hint={`মোট ${toBengaliNumber(rows.length)}টি রিডিং`}
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[300px] text-center text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300">
                <th className="py-2 font-bold">#</th>
                <th className="py-2 font-bold">x</th>
                <th className="py-2 font-bold">তাপমাত্রা φ (°C)</th>
                <th className="py-2 font-bold">|∇φ|</th>
                <th className="py-2 font-bold">মুছুন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
              {rows.map((r, i) => (
                <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                  <td className="py-2">{toBengaliNumber(i + 1)}</td>
                  <td className="py-2">{fmtBn(r.x, 2)}</td>
                  <td className="py-2 font-bold text-amber-700 dark:text-amber-300">
                    {fmtBn(r.phi, 1)}
                  </td>
                  <td className="py-2 font-bold text-rose-700 dark:text-rose-300">
                    {fmtBn(r.gmag, 1)}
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
          title="x বনাম φ(x, ০.২৫) প্রোফাইল লেখচিত্র"
          hint="চূড়ার পাশে ঢাল খাড়া বলে |∇φ| সর্বোচ্চ, কিন্তু ঠিক চূড়ায় ০!"
        />
        <div className="mt-2 overflow-hidden rounded-xl border border-slate-200/80 bg-white/85 p-2 dark:border-slate-700/80 dark:bg-slate-900/90">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="h-auto w-full"
            role="img"
            aria-label="অবস্থান বনাম তাপমাত্রা লেখচিত্র"
          >
            {[0, 40, 80, 120].map((v) => (
              <g key={`gy-${v}`}>
                <line
                  x1={padL}
                  y1={mapY(v)}
                  x2={padL + plotW}
                  y2={mapY(v)}
                  stroke={gridColor}
                  strokeWidth={v === 0 ? 1.4 : 1}
                  strokeDasharray={v === 0 ? undefined : '4 4'}
                />
                <text
                  x={padL - 8}
                  y={mapY(v) + 4}
                  textAnchor="end"
                  fontSize="11"
                  fontWeight="600"
                  fill={mutedColor}
                >
                  {toBengaliNumber(v)}
                </text>
              </g>
            ))}

            {[-1, -0.5, 0, 0.5, 1].map((x) => (
              <g key={`gx-${x}`}>
                <line
                  x1={mapX(x)}
                  y1={padT}
                  x2={mapX(x)}
                  y2={padT + plotH}
                  stroke={gridColor}
                  strokeWidth={1}
                  strokeDasharray="4 4"
                />
                <text
                  x={mapX(x)}
                  y={padT + plotH + 17}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="600"
                  fill={mutedColor}
                >
                  {fmtBn(x, 1)}
                </text>
              </g>
            ))}

            <line
              x1={padL}
              y1={padT}
              x2={padL}
              y2={padT + plotH}
              stroke={axisColor}
              strokeWidth="2"
            />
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
              stroke={isDark ? '#fbbf24' : '#d97706'}
              strokeWidth="3"
              strokeLinejoin="round"
              points={curvePts}
            />

            {rows.map((r) => (
              <circle
                key={r.id}
                cx={mapX(r.x)}
                cy={mapY(r.phi)}
                r="5"
                fill="#f43f5e"
                stroke={isDark ? '#0f172a' : '#ffffff'}
                strokeWidth="2"
              />
            ))}

            {/* Live marker for current slider x */}
            <circle
              cx={mapX(xCoord)}
              cy={mapY(curPhi)}
              r="5.5"
              fill={isDark ? '#38bdf8' : '#0284c7'}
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
              অবস্থান x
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
              তাপমাত্রা φ (°C)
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
      icon: CloudLightning,
      title: 'আবহাওয়া পূর্বাভাস ও বায়ুচাপ',
      tag: 'গ্রেডিয়েন্ট',
      latex: '\\vec{F}_{p} = -\\nabla P',
      accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'বায়ুমণ্ডলের চাপের গ্রেডিয়েন্ট দেখে আবহাওয়াবিদরা ঝড়, নিম্নচাপ ও বায়ুপ্রবাহের দিক ও তীব্রতা পূর্বাভাস দেন।',
    },
    {
      icon: Waves,
      title: 'তরল গতিবিদ্যা ও ঘূর্ণিঝড়',
      tag: 'ডাইভার্জেন্স ও কার্ল',
      latex: '\\vec{\\omega} = \\frac{1}{2}(\\nabla\\times\\vec{v})',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'নদীর স্রোত, ঘূর্ণিঝড়ের কেন্দ্র এবং বিমানের ডানার চারপাশে বাতাসের ঘূর্ণন বিশ্লেষণে কার্ল ও ডাইভার্জেন্স ব্যবহৃত হয়।',
    },
    {
      icon: Radio,
      title: 'ম্যাক্সওয়েলের সমীকরণ ও ৫জি',
      tag: 'তড়িৎচৌম্বক তরঙ্গ',
      latex: '\\nabla\\times\\vec{E} = -\\frac{\\partial\\vec{B}}{\\partial t}',
      accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      desc: 'রেডিও, ওয়াইফাই, ৫জি ও আলো—সব তড়িৎচৌম্বক তরঙ্গের প্রচার ব্যাখ্যা করা হয় ম্যাক্সওয়েলের ডাইভার্জেন্স ও কার্ল সমীকরণের মাধ্যমে।',
    },
  ];

  return (
    <div className="space-y-3 pb-4">
      <div className="glass-card rounded-2xl p-4">
        <div className="flex items-center gap-2">
          <Compass className="h-5 w-5 text-sky-600 dark:text-sky-400" />
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
            বাস্তব জীবনে ভেক্টর ক্যালকুলাস
          </h3>
        </div>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
          আবহাওয়া, তরল প্রবাহ ও আধুনিক যোগাযোগ প্রযুক্তিতে ন্যাবলা অপারেটরের তিনটি গুরুত্বপূর্ণ প্রয়োগ।
        </p>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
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
              <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                {app.desc}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function VectorCalculusLab({ activeTab }) {
  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab />;
  if (activeTab === 'application') return <ApplicationTab />;
  return <SimulationTab />;
}
