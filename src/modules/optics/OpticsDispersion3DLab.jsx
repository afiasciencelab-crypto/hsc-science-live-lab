import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CheckCircle2, Pause, Play, RotateCcw, Sparkles } from 'lucide-react';
import { FormulaRenderer } from '../../components/FormulaRenderer';
import { RichMathText } from '../../components/RichMathText';
import { StickyCanvasShell } from '../../components/StickyCanvasShell';
import {
  DEG,
  RAD,
  addAngleArc,
  addArrowSegment,
  addDashedSegment,
  addStudioLighting,
  buildPrismStand,
  createLabelSprite,
  createLaserEmitter,
  createOpticalBenchFloor,
  createPrismGlassMaterial,
  detectSoftwareGl,
  disposeObject,
  scheduleAfterDraw,
  setupStudioEnvironment,
  spawnArrowTrack,
  tracePrism2D,
  updateArrowTrack,
  useIsDarkMode,
} from './optics3DUtils';

const LAB_MODES = [
  { id: 'spectrum', label: '৭ রঙের বর্ণালি ও পর্দা' },
  { id: 'cauchy', label: 'কশির সমীকরণ ও μ(λ)' },
  { id: 'angular', label: 'কৌণিক বিচ্ছুরণ ও ω' },
  { id: 'compare', label: 'ক্রাউন বনাম ফ্লিন্ট কাচ' },
];

// Realistic Cauchy coefficients (λ in µm): μ(λ) = A + B / λ²
const GLASS_PRESETS = [
  { id: 'crown', name: 'ক্রাউন কাচ', A: 1.504, B: 0.0046, tint: 0x7dd3fc },
  { id: 'flint', name: 'ফ্লিন্ট কাচ', A: 1.608, B: 0.0145, tint: 0xa5b4fc },
  { id: 'diamond', name: 'হীরা', A: 2.382, B: 0.0155, tint: 0xe2e8f0 },
  { id: 'quartz', name: 'কোয়ার্টজ', A: 1.532, B: 0.0036, tint: 0x99f6e4 },
  { id: 'water', name: 'পানি', A: 1.324, B: 0.0031, tint: 0x38bdf8 },
];

const VIBGYOR = [
  { name: 'লাল', en: 'R', lambdaNm: 680, color: 0xef4444, css: '#ef4444' },
  { name: 'কমলা', en: 'O', lambdaNm: 615, color: 0xf97316, css: '#f97316' },
  { name: 'হলুদ', en: 'Y', lambdaNm: 589, color: 0xeab308, css: '#eab308' },
  { name: 'সবুজ', en: 'G', lambdaNm: 535, color: 0x22c55e, css: '#22c55e' },
  { name: 'আসমানি', en: 'B', lambdaNm: 485, color: 0x0ea5e9, css: '#0ea5e9' },
  { name: 'নীল', en: 'I', lambdaNm: 445, color: 0x6366f1, css: '#6366f1' },
  { name: 'বেগুনি', en: 'V', lambdaNm: 410, color: 0xa855f7, css: '#a855f7' },
];

const WORKED_EXAMPLES = [
  {
    title: 'ক্রাউন কাচ প্রিজমের কৌণিক বিচ্ছুরণ ও বিচ্ছুরণ ক্ষমতা',
    problem: 'ক্রাউন কাচের তৈরি একটি সরু প্রিজমের কোণ 6°। লাল ও নীল আলোর প্রতিসরাঙ্ক যথাক্রমে 1.514 ও 1.532 হলে কৌণিক বিচ্ছুরণ ও বিচ্ছুরণ ক্ষমতা নির্ণয় করো।',
    latex: '\\theta = (\\mu_b - \\mu_r)A = (1.532 - 1.514) \\times 6^\\circ = 0.108^\\circ',
    steps: [
      'কৌণিক বিচ্ছুরণ θ = (1.532 − 1.514) × 6° = 0.018 × 6° = 0.108°।',
      'মধ্যবর্তী প্রতিসরাঙ্ক μ = (1.514 + 1.532) / 2 = 1.523।',
      'বিচ্ছুরণ ক্ষমতা ω = (μ_b − μ_r) / (μ − 1) = 0.018 / 0.523 = 0.0344 (মাত্রাহীন)।',
    ],
    ans: 'θ = 0.108°, ω = 0.0344',
  },
  {
    title: 'চশমার লেন্সের জন্য ক্রাউন না ফ্লিন্ট কাচ?',
    problem: 'লাল ও বেগুনি আলোর জন্য ক্রাউন কাচের প্রতিসরাঙ্ক 1.515 ও 1.532 এবং ফ্লিন্ট কাচের 1.644 ও 1.685। চশমা তৈরিতে কোনটি ভালো এবং কেন?',
    latex: '\\theta_c = 0.017A \\quad < \\quad \\theta_f = 0.041A',
    steps: [
      'ক্রাউন কাচের কৌণিক বিচ্ছুরণ θ_c = (1.532 − 1.515)A = 0.017A।',
      'ফ্লিন্ট কাচের কৌণিক বিচ্ছুরণ θ_f = (1.685 − 1.644)A = 0.041A।',
      'ফ্লিন্ট কাচের বিচ্ছুরণ ক্রাউনের প্রায় ২.৪ গুণ বেশি বলে বস্তুর কিনারায় রঙিন ঝাপসা বলয় (বর্ণ অপেরণ) তৈরি হয়। তাই চশমার জন্য ক্রাউন কাচ বেশি উপযোগী।',
    ],
    ans: 'ক্রাউন কাচ বেশি উপযোগী',
  },
  {
    title: 'কাচের ভেতর লাল ও বেগুনি আলোর বেগ',
    problem: 'একটি ফ্লিন্ট কাচে লাল (μ_r = 1.644) ও বেগুনি (μ_v = 1.685) আলোর বেগের পার্থক্য কত? (c = 3×10⁸ m/s)',
    latex: 'v = \\frac{c}{\\mu} \\implies \\Delta v = v_r - v_v',
    steps: [
      'লাল আলোর বেগ v_r = 3×10⁸ / 1.644 = 1.825×10⁸ m/s।',
      'বেগুনি আলোর বেগ v_v = 3×10⁸ / 1.685 = 1.780×10⁸ m/s।',
      'পার্থক্য Δv = (1.825 − 1.780)×10⁸ = 4.5×10⁶ m/s।',
    ],
    ans: '4.5×10⁶ m/s (লাল আলো দ্রুত চলে)',
  },
];

const DISP_MCQS = [
  {
    q: 'একটি কাচফলক বা প্রিজমের মধ্য দিয়ে যাওয়ার সময় কোন বর্ণের আলোর বেগ সর্বাধিক?',
    opts: ['লাল', 'হলুদ', 'নীল', 'বেগুনি'],
    ans: 0,
    exp: 'লাল আলোর তরঙ্গদৈর্ঘ্য সবচেয়ে বেশি হওয়ায় কশির সমীকরণ অনুযায়ী μ_r সবচেয়ে কম, তাই বেগ v = c/μ সর্বাধিক।',
  },
  {
    q: 'সাদা আলো প্রিজমে বিচ্ছুরিত হলে কোন বর্ণের আলোর বিচ্যুতি সর্বাধিক হয়?',
    opts: ['লাল', 'কমলা', 'হলুদ', 'বেগুনি'],
    ans: 3,
    exp: 'বেগুনি আলোর তরঙ্গদৈর্ঘ্য সবচেয়ে কম, তাই প্রতিসরাঙ্ক μ_v সর্বাধিক এবং বিচ্যুতিও সবচেয়ে বেশি।',
  },
  {
    q: 'মাধ্যমের বিচ্ছুরণ ক্ষমতা (ω) নিচের কোনটির ওপর নির্ভর করে?',
    opts: ['প্রিজম কোণ A', 'আপতন কোণ i', 'শুধু মাধ্যমের প্রকৃতি', 'আলোর তীব্রতা'],
    ans: 2,
    exp: 'ω = (μᵥ − μᵣ) / (μᵧ − 1) — এতে প্রিজম কোণ A কেটে যায়, তাই এটি শুধু উপাদানের প্রকৃতির ওপর নির্ভর করে এবং মাত্রাহীন।',
  },
  {
    q: 'কশির সমীকরণ অনুযায়ী তরঙ্গদৈর্ঘ্য λ বাড়লে প্রতিসরাঙ্ক μ কেমন হয়?',
    opts: ['বেড়ে যায়', 'কমে যায়', 'স্থির থাকে', 'শূন্য হয়'],
    ans: 1,
    exp: 'μ = A + B/λ² + C/λ⁴ — λ হরে থাকায় তরঙ্গদৈর্ঘ্য বাড়লে প্রতিসরাঙ্ক μ কমে যায়।',
  },
  {
    q: 'কোন বর্ণকে বর্ণালির মধ্যবর্তী বা গড় রশ্মি হিসেবে ধরা হয়?',
    opts: ['লাল', 'হলুদ', 'সবুজ', 'নীল'],
    ans: 1,
    exp: 'লাল ও বেগুনির বিচ্যুতির প্রায় মাঝামাঝি হওয়ায় হলুদ বর্ণকে মধ্য রশ্মি (mean ray) ধরা হয়।',
  },
];

function cauchyMu(preset, lambdaNm) {
  const um = lambdaNm / 1000;
  return preset.A + preset.B / (um * um);
}

function wavelengthToHex(nm) {
  if (nm < 440) return '#a855f7';
  if (nm < 475) return '#6366f1';
  if (nm < 505) return '#0ea5e9';
  if (nm < 565) return '#22c55e';
  if (nm < 600) return '#eab308';
  if (nm < 635) return '#f97316';
  return '#ef4444';
}

function intersectSeg2D(ox, oy, dx, dy, ax, ay, bx, by) {
  const sx = bx - ax;
  const sy = by - ay;
  const det = dx * sy - dy * sx;
  if (Math.abs(det) < 1e-6) return null;
  const t = ((ax - ox) * sy - (ay - oy) * sx) / det;
  const u = ((ax - ox) * dy - (ay - oy) * dx) / det;
  if (t > 0.02 && u >= 0 && u <= 1.02) {
    return { t, x: ox + dx * t, y: oy + dy * t };
  }
  return null;
}

function createSpectrumScreenTexture(_isDark, bands, screenMinY, screenMaxY, monoMode, monoColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#091426';
  ctx.fillRect(0, 0, 256, 512);

  // Subtle screen border
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 504);

  const mapY = (y) => ((screenMaxY - y) / Math.max(0.1, screenMaxY - screenMinY)) * 512;

  if (monoMode && bands.length === 1) {
    const py = mapY(bands[0].y);
    const grad = ctx.createLinearGradient(0, py - 24, 0, py + 24);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.5, monoColor);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(28, py - 24, 200, 48);
  } else if (bands.length >= 2) {
    const sorted = [...bands].sort((a, b) => b.y - a.y);
    const yTop = mapY(sorted[0].y) - 14;
    const yBot = mapY(sorted[sorted.length - 1].y) + 14;
    const span = Math.max(20, yBot - yTop);
    const grad = ctx.createLinearGradient(0, yTop, 0, yBot);
    sorted.forEach((b) => {
      const stop = THREE.MathUtils.clamp((mapY(b.y) - yTop) / span, 0, 1);
      grad.addColorStop(stop, b.css);
    });
    ctx.fillStyle = grad;
    ctx.fillRect(34, yTop, 188, span);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Shared animation uses zero-GC helpers from optics3DUtils

export function OpticsDispersion3DLab({ activeTab = 'simulation' }) {
  const isDark = useIsDarkMode();
  const [mode, setMode] = useState('spectrum');
  const [glassId, setGlassId] = useState('flint');
  const [apexA, setApexA] = useState(60);
  const [i1, setI1] = useState(50);
  const [whiteLight, setWhiteLight] = useState(true);
  const [monoNm, setMonoNm] = useState(589);
  const [playing, setPlaying] = useState(true);
  const [mcqPicks, setMcqPicks] = useState({});

  const glass = useMemo(
    () => GLASS_PRESETS.find((g) => g.id === glassId) || GLASS_PRESETS[1],
    [glassId]
  );

  const muR = useMemo(() => cauchyMu(glass, 680), [glass]);
  const muY = useMemo(() => cauchyMu(glass, 589), [glass]);
  const muV = useMemo(() => cauchyMu(glass, 410), [glass]);
  const muMono = useMemo(() => cauchyMu(glass, monoNm), [glass, monoNm]);

  const omega = (muV - muR) / Math.max(0.01, muY - 1);
  const thinTheta = (muV - muR) * apexA;

  const traceR = useMemo(() => tracePrism2D(apexA, i1, muR, 1.0), [apexA, i1, muR]);
  const traceY = useMemo(() => tracePrism2D(apexA, i1, muY, 1.0), [apexA, i1, muY]);
  const traceV = useMemo(() => tracePrism2D(apexA, i1, muV, 1.0), [apexA, i1, muV]);

  const exactTheta = !traceR.tir && !traceV.tir ? Math.abs(traceV.deltaDeg - traceR.deltaDeg) : NaN;

  const crown = GLASS_PRESETS[0];
  const flint = GLASS_PRESETS[1];
  const crownThetaThin = (cauchyMu(crown, 410) - cauchyMu(crown, 680)) * apexA;
  const flintThetaThin = (cauchyMu(flint, 410) - cauchyMu(flint, 680)) * apexA;
  const crownOmega = (cauchyMu(crown, 410) - cauchyMu(crown, 680)) / (cauchyMu(crown, 589) - 1);
  const flintOmega = (cauchyMu(flint, 410) - cauchyMu(flint, 680)) / (cauchyMu(flint, 589) - 1);

  const mountRef = useRef(null);
  const pulseRef = useRef({ progress: 0, playing: true, tracks: [] });
  const threeRef = useRef(null);

  useEffect(() => {
    pulseRef.current.playing = playing;
  }, [playing]);

  // Mount Three.js scene safely (mobile Chrome friendly: no transmission, no shadowMap, DPR <= 1.5)
  useEffect(() => {
    if (activeTab !== 'simulation') return undefined;
    const container = mountRef.current;
    if (!container) return undefined;

    const isSoftwareGl = detectSoftwareGl();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'default',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = false;
    const onContextLost = (e) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const envRT = setupStudioEnvironment(renderer, scene);
    addStudioLighting(scene, isDark, isSoftwareGl);

    const w = Math.max(260, container.clientWidth);
    const h = Math.max(240, container.clientHeight);
    renderer.setSize(w, h);

    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 80);
    camera.position.set(0.6, 2.1, 11.4);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 3.2;
    controls.maxDistance = 20;
    controls.target.set(0.25, 0.15, 0);

    const root = new THREE.Group();
    scene.add(root);

    let frameId = 0;
    let disposed = false;
    let lastTs = performance.now();

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.08, (now - lastTs) / 1000);
      lastTs = now;

      if (pulseRef.current.playing) {
        pulseRef.current.progress = (pulseRef.current.progress + dt * 0.34) % 1.0;
      }
      const tracks = pulseRef.current.tracks;
      if (tracks && tracks.length > 0) {
        for (let k = 0; k < tracks.length; k++) {
          updateArrowTrack(tracks[k], pulseRef.current.progress);
        }
      }

      controls.update();
      renderer.render(scene, camera);
      if (isSoftwareGl) scheduleAfterDraw(renderer, () => disposed, (t) => { frameId = t; }, tick);
      else frameId = requestAnimationFrame(tick);
    };

    threeRef.current = { root, camera, controls, isSoftwareGl };

    const ro = new ResizeObserver(() => {
      if (disposed || !container) return;
      const nw = Math.max(240, container.clientWidth);
      const nh = Math.max(220, container.clientHeight);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    ro.observe(container);
    tick();

    return () => {
      disposed = true;
      ro.disconnect();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      controls.dispose();
      disposeObject(root);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost, false);
      envRT.dispose();
      renderer.dispose();
      threeRef.current = null;
    };
  }, [activeTab, isDark]);

  // Camera framing per mode (comfortable on both mobile portrait & desktop)
  useEffect(() => {
    const api = threeRef.current;
    if (!api) return;
    if (mode === 'compare') {
      api.camera.position.set(2.3, 2.75, 11.8);
      api.controls.target.set(0.2, 0.15, 0);
    } else if (mode === 'spectrum') {
      api.camera.position.set(0.75, 2.05, 11.5);
      api.controls.target.set(0.35, 0.15, 0);
    } else {
      api.camera.position.set(0.5, 1.9, 11.0);
      api.controls.target.set(0.25, 0.15, 0);
    }
    api.controls.update();
  }, [mode]);

  // Build 3D scene contents
  useEffect(() => {
    const api = threeRef.current;
    if (!api) return;
    const { root, isSoftwareGl } = api;

    while (root.children.length > 0) {
      const c = root.children[0];
      root.remove(c);
      disposeObject(c);
    }
    pulseRef.current.tracks = [];

    const labelBg = 'rgba(6,13,27,0.94)';
    const labelCol = '#f8fafc';
    const baseY = -1.3;
    const prismH = 2.95;
    const halfBase = Math.max(0.22, Math.min(2.25, prismH * Math.tan((apexA / 2) * DEG)));

    root.add(createOpticalBenchFloor(isDark, baseY - 0.71, 22));

    const buildDispersionPrismAtZ = (zOffset, depth, preset, raySet, showScreen, tagText) => {
      const prismGroup = new THREE.Group();
      prismGroup.position.z = zOffset;
      root.add(prismGroup);

      const shape = new THREE.Shape();
      shape.moveTo(-halfBase, 0);
      shape.lineTo(halfBase, 0);
      shape.lineTo(0, prismH);
      shape.closePath();

      const geom = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelSize: 0.025,
        bevelThickness: 0.025,
        bevelSegments: 2,
      });
      geom.translate(0, baseY, -depth / 2);

      const mesh = new THREE.Mesh(geom, createPrismGlassMaterial(isSoftwareGl, preset.tint, cauchyMu(preset, 589)));
      mesh.renderOrder = 2;
      prismGroup.add(mesh);
      prismGroup.add(
        new THREE.LineSegments(
          new THREE.EdgesGeometry(geom),
          new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.88, toneMapped: false, fog: false })
        )
      );

      if (showScreen) {
        buildPrismStand(prismGroup, baseY, halfBase * 1.4, depth * 0.75, isDark);
      }

      const Apt = new THREE.Vector3(0, baseY + prismH, 0);
      const Bpt = new THREE.Vector3(-halfBase, baseY, 0);
      const Cpt = new THREE.Vector3(halfBase, baseY, 0);

      const Q = new THREE.Vector3(
        Bpt.x + (Apt.x - Bpt.x) * 0.54,
        Bpt.y + (Apt.y - Bpt.y) * 0.54,
        0
      );
      const abDir = new THREE.Vector3().subVectors(Apt, Bpt).normalize();
      const n1Out = new THREE.Vector3(-abDir.y, abDir.x, 0).normalize();
      const n1In = n1Out.clone().negate();

      // acDir points A -> C (down-right), so outward normal pointing UP-RIGHT is (-acDir.y, acDir.x, 0)
      const acDir = new THREE.Vector3().subVectors(Cpt, Apt).normalize();
      const n2Out = new THREE.Vector3(-acDir.y, acDir.x, 0).normalize();
      const n2In = n2Out.clone().negate();

      // Ray approaches from below the normal (+i1 CCW from n1Out)
      const awayFromQ = n1Out.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), i1 * DEG).normalize();
      const P = Q.clone().addScaledVector(awayFromQ, 3.0);

      if (showScreen) {
        prismGroup.add(createLaserEmitter(P, Q, raySet.length > 1 ? 0xffffff : raySet[0].color));
        const slitPos = Q.clone().addScaledVector(awayFromQ, 1.75);
        const slitMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.55 });
        const perp = new THREE.Vector3(-awayFromQ.y, awayFromQ.x, 0).normalize();
        const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.85, 1.1), slitMat);
        topBar.position.copy(slitPos).addScaledVector(perp, 0.58);
        topBar.rotation.z = Math.atan2(awayFromQ.y, awayFromQ.x);
        prismGroup.add(topBar);
        const botBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.85, 1.1), slitMat);
        botBar.position.copy(slitPos).addScaledVector(perp, -0.58);
        botBar.rotation.z = Math.atan2(awayFromQ.y, awayFromQ.x);
        prismGroup.add(botBar);
      }
      addDashedSegment(prismGroup, Q.clone().addScaledVector(n1Out, 1.15), Q.clone().addScaledVector(n1In, 1.05), 0xcbd5e1);

      const isWhite = raySet.length > 1;
      addArrowSegment(
        prismGroup,
        P,
        Q,
        0.046,
        isWhite ? 0xf8fafc : raySet[0].color
      );

      const screenX = 3.55;
      const screenHits = [];
      let extRed = null;
      let extViolet = null;

      raySet.forEach((rayItem, idx) => {
        const muVal = cauchyMu(preset, rayItem.lambdaNm);
        const tr = tracePrism2D(apexA, i1, muVal, 1.0);
        if (tr.tir && tr.tirFace === 1) return;

        // Interior ray bends toward n1In on the same side (+r1 CCW from n1In)
        const r1Dir = n1In.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), tr.r1).normalize();
        const hit = intersectSeg2D(Q.x, Q.y, r1Dir.x, r1Dir.y, Apt.x, Apt.y, Cpt.x, Cpt.y);
        if (!hit) {
          const hitBase = intersectSeg2D(Q.x, Q.y, r1Dir.x, r1Dir.y, Bpt.x, Bpt.y, Cpt.x, Cpt.y);
          if (hitBase) {
            const Hb = new THREE.Vector3(hitBase.x, hitBase.y, 0);
            addArrowSegment(prismGroup, Q, Hb, 0.032, rayItem.color);
            if (idx === 0 || idx === raySet.length - 1) {
              spawnArrowTrack(prismGroup, pulseRef.current.tracks, [P, Q, Hb], rayItem.color, { count: 1, scale: 0.88, speedFactor: 1.4 / muVal });
            }
          }
          return;
        }

        const R = new THREE.Vector3(hit.x, hit.y, 0);
        addArrowSegment(prismGroup, Q, R, raySet.length > 3 ? 0.024 : 0.038, rayItem.color);

        if (tr.tir) {
          const reflDir = r1Dir.clone().addScaledVector(n2In, -2 * r1Dir.dot(n2In)).normalize();
          const hitB = intersectSeg2D(R.x, R.y, reflDir.x, reflDir.y, Bpt.x, Bpt.y, Cpt.x, Cpt.y);
          const end = hitB ? new THREE.Vector3(hitB.x, hitB.y, 0) : R.clone().addScaledVector(reflDir, 2.0);
          addArrowSegment(prismGroup, R, end, raySet.length > 3 ? 0.024 : 0.038, 0xfb7185);
          if (raySet.length === 1 || idx === 0 || idx === Math.floor(raySet.length / 2) || idx === raySet.length - 1) {
            spawnArrowTrack(prismGroup, pulseRef.current.tracks, [P, Q, R, end], 0xfb7185, { count: 1, scale: 0.9, speedFactor: 1.4 / muVal });
          }
          return;
        }

        // Emergent ray bends away from n2Out toward base (-i2 CW from n2Out)
        const outDir = n2Out.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), -tr.i2).normalize();
        let endPt;
        if (showScreen && outDir.x > 0.15) {
          const tScr = (screenX - R.x) / outDir.x;
          endPt = R.clone().addScaledVector(outDir, Math.min(5.2, Math.max(0.4, tScr)));
          screenHits.push({ y: endPt.y, css: rayItem.css });
        } else {
          endPt = R.clone().addScaledVector(outDir, 3.15);
        }

        addArrowSegment(prismGroup, R, endPt, raySet.length > 3 ? 0.026 : 0.04, rayItem.color);

        if (mode === 'angular') {
          if (rayItem.en === 'R') extRed = { R, outDir };
          if (rayItem.en === 'V') extViolet = { R, outDir };
        }

        if (
          raySet.length === 1 ||
          idx === 0 ||
          idx === Math.floor(raySet.length / 2) ||
          idx === raySet.length - 1
        ) {
          spawnArrowTrack(
            prismGroup,
            pulseRef.current.tracks,
            [P, Q, R, endPt],
            rayItem.color,
            {
              count: raySet.length === 1 ? 2 : 1,
              scale: mode === 'compare' ? 0.82 : 0.96,
              speedFactor: 1.55 / muVal,
            }
          );
        }
      });

      if (showScreen) {
        const sMinY = baseY - 0.85;
        const sMaxY = baseY + prismH + 0.35;
        const sH = sMaxY - sMinY;
        const sTex = createSpectrumScreenTexture(
          true,
          screenHits,
          sMinY,
          sMaxY,
          raySet.length === 1,
          raySet[0]?.css || '#eab308'
        );
        const scrMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, sH, 2.3),
          new THREE.MeshBasicMaterial({
            map: sTex,
            toneMapped: false,
            fog: false,
          })
        );
        scrMesh.position.set(screenX + 0.07, (sMinY + sMaxY) / 2, 0);
        prismGroup.add(scrMesh);

        const lScr = createLabelSprite(raySet.length === 1 ? 'একবর্ণী বিন্দু' : 'বর্ণালি পর্দা', {
          bg: labelBg,
          color: labelCol,
          scale: 0.36,
        });
        lScr.position.set(screenX - 0.1, sMaxY + 0.34, 0.15);
        prismGroup.add(lScr);
      }

      if (mode === 'angular' && extRed && extViolet) {
        const tHit = intersectSeg2D(
          extRed.R.x, extRed.R.y, -extRed.outDir.x, -extRed.outDir.y,
          extViolet.R.x, extViolet.R.y, extViolet.R.x - extViolet.outDir.x * 4, extViolet.R.y - extViolet.outDir.y * 4
        );
        if (tHit) {
          const Vpt = new THREE.Vector3(tHit.x, tHit.y, 0);
          addDashedSegment(prismGroup, extRed.R, Vpt, 0xef4444);
          addDashedSegment(prismGroup, extViolet.R, Vpt, 0xa855f7);
          addAngleArc(prismGroup, Vpt, extRed.outDir, extViolet.outDir, 1.45, 0x34d399, 24);
          const lTh = createLabelSprite(`θ = ${Number.isNaN(exactTheta) ? 'TIR' : `${exactTheta.toFixed(2)}°`}`, {
            bg: 'rgba(6,78,59,0.94)',
            border: 'rgba(52,211,153,0.95)',
            color: '#d1fae5',
            scale: 0.38,
          });
          lTh.position.set(Vpt.x + 2.15, Vpt.y - 0.15, 0.25);
          prismGroup.add(lTh);
        }
      }

      if (tagText) {
        const lTag = createLabelSprite(tagText, { bg: labelBg, color: labelCol, scale: 0.36 });
        if (mode === 'compare') {
          lTag.position.set(zOffset > 0 ? -1.1 : 1.1, baseY + prismH + (zOffset > 0 ? 0.38 : 0.78), 0.15);
        } else {
          lTag.position.set(0, baseY + prismH + 0.42, 0.15);
        }
        prismGroup.add(lTag);
      }
    };

    const fullRaySet = whiteLight
      ? VIBGYOR
      : [{ name: 'একবর্ণী', en: 'M', lambdaNm: monoNm, color: new THREE.Color(wavelengthToHex(monoNm)).getHex(), css: wavelengthToHex(monoNm) }];

    const triRaySet = [VIBGYOR[0], VIBGYOR[2], VIBGYOR[6]];

    if (mode === 'spectrum') {
      buildDispersionPrismAtZ(0, 2.2, glass, fullRaySet, true, glass.name);
    } else if (mode === 'cauchy') {
      buildDispersionPrismAtZ(
        0,
        2.2,
        glass,
        [{ name: `${monoNm} nm`, en: 'M', lambdaNm: monoNm, color: new THREE.Color(wavelengthToHex(monoNm)).getHex(), css: wavelengthToHex(monoNm) }],
        true,
        `${glass.name} · λ = ${monoNm} nm`
      );
    } else if (mode === 'angular') {
      buildDispersionPrismAtZ(0, 2.1, glass, triRaySet, false, `${glass.name} · লাল / হলুদ / বেগুনি`);
    } else {
      buildDispersionPrismAtZ(1.45, 1.25, crown, triRaySet, false, 'ক্রাউন কাচ (কম বিচ্ছুরণ)');
      buildDispersionPrismAtZ(-1.45, 1.25, flint, triRaySet, false, 'ফ্লিন্ট কাচ (বেশি বিচ্ছুরণ)');
    }
  }, [mode, glass, crown, flint, apexA, i1, whiteLight, monoNm, isDark, exactTheta]);

  // SVG Cauchy Curve μ(λ) for Crown, Flint, Diamond
  const cauchySvg = useMemo(() => {
    const minNm = 390;
    const maxNm = 720;
    const minMu = 1.3;
    const maxMu = 1.76;
    const toSvg = (nm, muVal) => [
      42 + ((nm - minNm) / (maxNm - minNm)) * 282,
      138 - ((muVal - minMu) / (maxMu - minMu)) * 114,
    ];
    const mkPath = (preset) => {
      const pts = [];
      for (let nm = minNm; nm <= maxNm; nm += 10) {
        const m = Math.min(maxMu, Math.max(minMu, cauchyMu(preset, nm)));
        const [x, y] = toSvg(nm, m);
        pts.push(`${nm === minNm ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
      }
      return pts.join(' ');
    };
    const [cx, cy] = toSvg(
      monoNm,
      Math.min(maxMu, Math.max(minMu, muMono))
    );
    return {
      crownPath: mkPath(crown),
      flintPath: mkPath(flint),
      waterPath: mkPath(GLASS_PRESETS[4]),
      curPt: [cx, cy],
    };
  }, [crown, flint, monoNm, muMono]);

  if (activeTab === 'formula') {
    return (
      <div className="space-y-4">
        <div className="glass-card rounded-2xl p-4 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            আলোর বিচ্ছুরণ, কশির সমীকরণ ও বিচ্ছুরণ ক্ষমতা
          </h2>
          <FormulaRenderer latex="\mu = A + \frac{B}{\lambda^2} + \frac{C}{\lambda^4} \qquad \mu_r < \mu_o < \mu_y < \mu_g < \mu_b < \mu_i < \mu_v" />
          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">
            শূন্যস্থানে সব বর্ণের আলোর বেগ সমান (<span className="font-mono">c ≈ 3×10⁸ m/s</span>), কিন্তু কাচ বা পানির মতো বিচ্ছুরক মাধ্যমে বেগ আলাদা হয়। লাল আলোর তরঙ্গদৈর্ঘ্য বেশি বলে প্রতিসরাঙ্ক কম ও বেগ বেশি, ফলে এর বিচ্যুতি সবচেয়ে কম। বিপরীতক্রমে বেগুনি আলোর বিচ্যুতি সর্বাধিক।
          </p>
          <FormulaRenderer latex="\theta = \delta_v - \delta_r = (\mu_v - \mu_r)A \qquad \omega = \frac{\delta_v - \delta_r}{\delta_y} = \frac{\mu_v - \mu_r}{\mu_y - 1}" />
        </div>

        <div className="space-y-2.5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white px-1">ধাপে ধাপে সমাধান করা গাণিতিক উদাহরণ</h3>
          {WORKED_EXAMPLES.map((ex) => (
            <div key={ex.title} className="glass-card rounded-2xl p-4 space-y-2">
              <div className="text-sm font-bold text-slate-900 dark:text-white">{ex.title}</div>
              <p className="text-xs text-slate-700 dark:text-slate-200"><RichMathText text={ex.problem} /></p>
              <FormulaRenderer latex={ex.latex} />
              <ul className="list-disc pl-5 text-xs space-y-1 text-slate-700 dark:text-slate-300">
                {ex.steps.map((st) => <li key={st}><RichMathText text={st} /></li>)}
              </ul>
              <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300">উত্তর: <RichMathText text={ex.ans} /></div>
            </div>
          ))}
        </div>

        <div className="glass-card rounded-2xl p-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">কনসেপ্ট যাচাই কুইজ</h3>
          {DISP_MCQS.map((item, idx) => (
            <div key={item.q} className="rounded-xl border border-slate-200/70 p-3 dark:border-white/10 space-y-2">
              <p className="text-xs font-semibold text-slate-900 dark:text-white">{idx + 1}. <RichMathText text={item.q} /></p>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {item.opts.map((opt, oi) => {
                  const chosen = mcqPicks[idx] === oi;
                  const right = oi === item.ans;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setMcqPicks((p) => ({ ...p, [idx]: oi }))}
                      className={`rounded-lg border px-2 py-1.5 text-xs font-bold transition-colors ${
                        chosen
                          ? right
                            ? 'border-emerald-500 bg-emerald-500/20 text-emerald-800 dark:text-emerald-200'
                            : 'border-rose-500 bg-rose-500/20 text-rose-800 dark:text-rose-200'
                          : 'border-slate-200 bg-white/75 text-slate-700 hover:bg-white dark:border-white/10 dark:bg-slate-800/70 dark:text-slate-200'
                      }`}
                    >
                      <RichMathText text={opt} />
                    </button>
                  );
                })}
              </div>
              {mcqPicks[idx] !== undefined && (
                <p className="flex items-start gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                  <CheckCircle2 className={`h-3.5 w-3.5 shrink-0 mt-0.5 ${mcqPicks[idx] === item.ans ? 'text-emerald-600' : 'text-amber-500'}`} />
                  <span><RichMathText text={item.exp} /></span>
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (activeTab !== 'simulation') {
    const content = {
      why: {
        title: 'সাদা আলো প্রিজমে ঢুকে ৭ রঙে ভেঙে যায় কেন?',
        body: 'সূর্যের সাদা আলো আসলে লাল থেকে বেগুনি পর্যন্ত অসংখ্য তরঙ্গদৈর্ঘ্যের আলোর মিশ্রণ। বায়ু বা শূন্যস্থানে তারা সবাই একই বেগে চলে বলে একসাথে মিশে থাকে। কিন্তু কাচের ভেতর ঢুকলেই প্রতিটি রঙের বেগ ভিন্ন হয়ে যায় (লাল দ্রুততম, বেগুনি ধীরতম), ফলে প্রতিসরণের কোণও ভিন্ন হয় এবং তারা পর্দায় সুন্দর বর্ণালিতে ভাগ হয়ে পড়ে।',
      },
      practical: {
        title: 'বর্ণালি পর্যবেক্ষণ ও নিউটনের পরীক্ষা',
        body: 'অন্ধকার ঘরে একটি সূক্ষ্ম রেখাছিদ্র দিয়ে সাদা আলো প্রিজমের এক তলে ফেললে অপর পাশে রাখা সাদা পর্দায় বেনীআসহকলা (VIBGYOR) পট্টি তৈরি হয়। এই বর্ণালির সামনে আরেকটি উল্টানো প্রিজম রাখলে সাতটি রঙ পুনরায় মিলে সাদা আলো তৈরি করে—এটি প্রমাণ করে যে প্রিজম নিজে রঙ তৈরি করে না, শুধু আলাদা করে।',
      },
      application: {
        title: 'রামধনু, স্পেকট্রোস্কোপি ও বর্ণহীন লেন্স',
        body: 'আকাশের রামধনু তৈরি হয় কোটি কোটি বৃষ্টিকণার ভেতর সূর্যালোকের বিচ্ছুরণ ও অভ্যন্তরীণ প্রতিফলনে। আধুনিক জ্যোতির্বিজ্ঞানে নক্ষত্রের উপাদান জানতে বর্ণালি বিজ্ঞান (Spectroscopy) ব্যবহার করা হয়। আর ক্যামেরা ও টেলিস্কোপে বর্ণ অপেরণ দূর করতে ক্রাউন ও ফ্লিন্ট কাচের জোড়া লেন্স (অ্যাক্রোম্যাটিক ডাবলেট) ব্যবহার করা হয়।',
      },
    }[activeTab];
    return (
      <div className="glass-card rounded-2xl p-4 space-y-2">
        <h3 className="text-base font-bold text-slate-900 dark:text-white">{content.title}</h3>
        <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">{content.body}</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Mode Switcher */}
      <div className="flex flex-wrap gap-1.5">
        {LAB_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMode(m.id)}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
              mode === m.id
                ? 'bg-sky-600 text-white shadow-sm'
                : 'glass-pill text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <StickyCanvasShell title="3D আলোর বিচ্ছুরণ, বর্ণালি ও কশির সমীকরণ ল্যাব">
        <div className="relative overflow-hidden rounded-2xl border border-slate-700/80 bg-[#07111f] shadow-lg">
          <div ref={mountRef} className="sim-canvas-stage h-[335px] w-full sm:h-[400px]" />
          <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-bold text-white shadow-md hover:bg-sky-500 transition"
            >
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {playing ? 'বিরতি' : 'প্লে করুন'}
            </button>
            <button
              type="button"
              onClick={() => { pulseRef.current.progress = 0; setPlaying(true); }}
              className="inline-flex items-center justify-center rounded-xl bg-slate-900/75 p-1.5 text-white hover:bg-slate-800 transition"
              aria-label="পুনরায় চালান"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="pointer-events-none absolute bottom-2.5 right-2.5 rounded-lg bg-slate-900/68 px-2 py-0.5 text-[10px] font-semibold text-slate-100">
            ড্র্যাগ করে ঘোরান · জুম
          </div>
        </div>

        {/* Live Metrics */}
        {mode !== 'compare' ? (
          <div className="mt-2 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
            <div className="rounded-xl bg-rose-500/10 p-2">
              <div className="text-[10.5px] font-semibold text-rose-700 dark:text-rose-300">লাল বিচ্যুতি (δᵣ)</div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">{traceR.tir ? 'TIR' : `${traceR.deltaDeg.toFixed(2)}°`}</div>
            </div>
            <div className="rounded-xl bg-purple-500/10 p-2">
              <div className="text-[10.5px] font-semibold text-purple-700 dark:text-purple-300">বেগুনি বিচ্যুতি (δᵥ)</div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">{traceV.tir ? 'TIR' : `${traceV.deltaDeg.toFixed(2)}°`}</div>
            </div>
            <div className="rounded-xl bg-emerald-500/10 p-2">
              <div className="text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300">কৌণিক বিচ্ছুরণ (θ)</div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                {Number.isNaN(exactTheta) ? `${thinTheta.toFixed(2)}° (সরু)` : `${exactTheta.toFixed(2)}°`}
              </div>
            </div>
            <div className="rounded-xl bg-indigo-500/10 p-2">
              <div className="text-[10.5px] font-semibold text-indigo-700 dark:text-indigo-300">বিচ্ছুরণ ক্ষমতা (ω)</div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">{omega.toFixed(4)}</div>
            </div>
          </div>
        ) : (
          <div className="mt-2 grid grid-cols-2 gap-2 text-center">
            <div className="rounded-xl bg-sky-500/10 p-2">
              <div className="text-[10.5px] font-semibold text-sky-800 dark:text-sky-300">ক্রাউন কাচ (চশমায় সেরা)</div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">θ ≈ {crownThetaThin.toFixed(2)}° · ω = {crownOmega.toFixed(4)}</div>
            </div>
            <div className="rounded-xl bg-indigo-500/10 p-2">
              <div className="text-[10.5px] font-semibold text-indigo-800 dark:text-indigo-300">ফ্লিন্ট কাচ (বর্ণালিতে সেরা)</div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">θ ≈ {flintThetaThin.toFixed(2)}° · ω = {flintOmega.toFixed(4)}</div>
            </div>
          </div>
        )}
      </StickyCanvasShell>

      {/* Cauchy Curve Card */}
      {mode === 'cauchy' && (
        <div className="glass-card rounded-2xl p-3.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-900 dark:text-white">
            <span>কশির লেখচিত্র: তরঙ্গদৈর্ঘ্য (λ) বনাম প্রতিসরাঙ্ক (μ)</span>
            <span className="rounded-lg px-2 py-0.5 text-white" style={{ backgroundColor: wavelengthToHex(monoNm) }}>
              λ = {monoNm} nm · μ = {muMono.toFixed(3)} · v = {(3 / muMono).toFixed(2)}×10⁸ m/s
            </span>
          </div>
          <svg viewBox="0 0 340 160" className="h-[168px] w-full rounded-xl bg-white/80 dark:bg-slate-900/70">
            <line x1="42" y1="138" x2="324" y2="138" stroke="currentColor" strokeOpacity="0.28" />
            <line x1="42" y1="22" x2="42" y2="138" stroke="currentColor" strokeOpacity="0.28" />
            <path d={cauchySvg.flintPath} fill="none" stroke="#6366f1" strokeWidth="2.4" />
            <path d={cauchySvg.crownPath} fill="none" stroke="#0ea5e9" strokeWidth="2.4" />
            <path d={cauchySvg.waterPath} fill="none" stroke="#14b8a6" strokeWidth="2.0" strokeDasharray="4 3" />
            <circle cx={cauchySvg.curPt[0]} cy={cauchySvg.curPt[1]} r="5.5" fill={wavelengthToHex(monoNm)} stroke="#fff" strokeWidth="1.5" />
            <text x="275" y="34" fontSize="9.5" fill="#6366f1" fontWeight="700">ফ্লিন্ট</text>
            <text x="275" y="64" fontSize="9.5" fill="#0ea5e9" fontWeight="700">ক্রাউন</text>
            <text x="275" y="106" fontSize="9.5" fill="#0d9488" fontWeight="700">পানি</text>
            <text x="183" y="154" textAnchor="middle" fontSize="10" fill="currentColor" opacity="0.72">তরঙ্গদৈর্ঘ্য λ (nm) →</text>
            <text x="14" y="80" textAnchor="middle" fontSize="10" fill="currentColor" opacity="0.72" transform="rotate(-90 14 80)">প্রতিসরাঙ্ক μ</text>
          </svg>
        </div>
      )}

      {/* Controls */}
      <div className="glass-card rounded-2xl p-3.5 space-y-3">
        {mode !== 'compare' && (
          <div className="space-y-1">
            <div className="text-xs font-bold text-slate-700 dark:text-slate-200">প্রিজমের উপাদান</div>
            <div className="flex flex-wrap gap-1.5">
              {GLASS_PRESETS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGlassId(g.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                    glassId === g.id ? 'bg-indigo-600 text-white' : 'glass-pill text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {g.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block space-y-1 text-xs font-bold text-slate-700 dark:text-slate-200">
            <div className="flex justify-between"><span>প্রিজম কোণ (A)</span><span>{apexA}°</span></div>
            <input type="range" min={10} max={70} value={apexA} onChange={(e) => setApexA(Number(e.target.value))} className="w-full accent-amber-500" />
          </label>
          <label className="block space-y-1 text-xs font-bold text-slate-700 dark:text-slate-200">
            <div className="flex justify-between"><span>আপতন কোণ (i₁)</span><span>{i1}°</span></div>
            <input type="range" min={15} max={82} value={i1} onChange={(e) => setI1(Number(e.target.value))} className="w-full accent-sky-600" />
          </label>
        </div>

        {(mode === 'cauchy' || !whiteLight) && mode !== 'angular' && mode !== 'compare' && (
          <label className="block space-y-1 text-xs font-bold text-slate-700 dark:text-slate-200">
            <div className="flex justify-between"><span>তরঙ্গদৈর্ঘ্য (λ)</span><span>{monoNm} nm</span></div>
            <input type="range" min={400} max={700} value={monoNm} onChange={(e) => setMonoNm(Number(e.target.value))} className="w-full accent-purple-600" />
          </label>
        )}

        <div className="flex flex-wrap gap-2">
          {mode !== 'compare' && (
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-bold text-white"
            >
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {playing ? 'বিরতি' : 'তরঙ্গ চালান'}
            </button>
          )}
          {mode === 'spectrum' && (
            <button
              type="button"
              onClick={() => setWhiteLight((w) => !w)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold ${
                whiteLight ? 'bg-purple-600 text-white' : 'glass-pill text-slate-700 dark:text-slate-200'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" /> {whiteLight ? 'সাদা আলো (৭ রঙ)' : 'একবর্ণী লেজার'}
            </button>
          )}
          <button
            type="button"
            onClick={() => { setGlassId('flint'); setApexA(60); setI1(50); setWhiteLight(true); setMonoNm(589); }}
            className="glass-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold"
          >
            <RotateCcw className="h-3.5 w-3.5" /> রিসেট
          </button>
        </div>
      </div>
    </div>
  );
}
