import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CheckCircle2, Pause, Play, RotateCcw } from 'lucide-react';
import { FormulaRenderer } from '../../components/FormulaRenderer';
import { RichMathText } from '../../components/RichMathText';
import { StickyCanvasShell } from '../../components/StickyCanvasShell';
import {
  OPTICS_DARKROOM,
  addArrowSegment,
  addDashedSegment,
  addStudioLighting,
  configureOpticalRenderer,
  createHitGlowSpot,
  createLabelSprite,
  createOpticalBenchFloor,
  createPrismGlassMaterial,
  detectSoftwareGl,
  disposeObject,
  scheduleAfterDraw,
  setupStudioEnvironment,
  spawnArrowTrack,
  updateArrowTrack,
  useIsDarkMode,
} from './optics3DUtils';

const LAB_MODES = [
  { id: 'spectrometer-setup', label: 'স্পেকট্রোমিটার ও প্রিজম কোণ (2A)' },
  { id: 'solid-prism', label: 'কঠিন প্রিজম ও ন্যূনতম বিচ্যুতি (δ_m)' },
  { id: 'hollow-liquid', label: 'ফাঁপা প্রিজমে তরলের প্রতিসরাঙ্ক' },
  { id: 'immersed-prism', label: 'তরলে নিমজ্জিত প্রিজম' },
];

const GLASS_PRESETS = [
  { id: 'crown', label: 'ক্রাউন কাচ (১.৫২)', mu: 1.52, color: 0x38bdf8 },
  { id: 'flint', label: 'ফ্লিন্ট কাচ (১.৬৫)', mu: 1.65, color: 0x818cf8 },
  { id: 'quartz', label: 'কোয়ার্টজ (১.৪৬)', mu: 1.46, color: 0x67e8f9 },
];

const LIQUID_PRESETS = [
  { id: 'water', label: 'পানি (১.৩৩৩)', mu: 1.333, color: 0x22d3ee },
  { id: 'glycerin', label: 'গ্লিসারিন (১.৪৭৩)', mu: 1.473, color: 0x34d399 },
  { id: 'benzene', label: 'বেনজিন (১.৫০১)', mu: 1.501, color: 0xfbbf24 },
  { id: 'cs2', label: 'CS₂ (১.৬৩০)', mu: 1.63, color: 0xa855f7 },
];

const SURROUNDING_PRESETS = [
  { id: 'air', label: 'বাতাস (১.০০)', mu: 1.0, color: 0x07111f },
  { id: 'water', label: 'পানি (১.৩৩)', mu: 1.333, color: 0x0e7490 },
  { id: 'oil', label: 'প্যারাফিন তেল (১.৪৭)', mu: 1.47, color: 0xa16207 },
  { id: 'cs2', label: 'CS₂ (১.৬৩)', mu: 1.63, color: 0x6b21a8 },
];

const WORKED_EXAMPLES = [
  {
    title: 'স্পেকট্রোমিটারে ২A পদ্ধতিতে প্রিজম কোণ ও ন্যূনতম বিচ্যুতি হতে প্রতিসরাঙ্ক',
    problem: 'একটি প্রিজমের দুটি প্রতিসারক তল থেকে প্রতিফলিত সমান্তরাল রশ্মির জন্য দূরবীক্ষণের দুটি পাঠ যথাক্রমে 62°10′ ও 182°10′ পাওয়া গেল। প্রিজমের ভেতর দিয়ে ন্যূনতম বিচ্যুতি 38° হলে কাচের প্রতিসরাঙ্ক কত?',
    latex: 'A = \\frac{182^\\circ 10^\\prime - 62^\\circ 10^\\prime}{2} = 60^\\circ, \\qquad \\mu = \\frac{\\sin\\left(\\frac{60^\\circ + 38^\\circ}{2}\\right)}{\\sin(30^\\circ)} = \\frac{\\sin 49^\\circ}{0.5} \\approx 1.509',
    steps: [
      'স্পেকট্রোমিটারের উভয় প্রতিফলন পাঠের পার্থক্য θ = 182°10′ − 62°10′ = 120° = 2A ⇒ প্রিজম কোণ A = 60°।',
      'ন্যূনতম বিচ্যুতি δ_m = 38° হলে সূত্রানুসারে μ = sin((A + δ_m)/2) / sin(A/2)।',
      'মান বসিয়ে μ = sin(49°) / sin(30°) = 0.7547 / 0.500 = 1.509।',
    ],
    ans: 'প্রিজম কোণ A = 60°, প্রতিসরাঙ্ক μ ≈ 1.51',
  },
  {
    title: 'ফাঁপা প্রিজম ব্যবহারিক: তরলের প্রতিসরাঙ্ক নির্ণয়',
    problem: '60° প্রিজম কোণবিশিষ্ট একটি ফাঁপা প্রিজমে গ্লিসারিন পূর্ণ করে সোডিয়াম আলো ফেললে ন্যূনতম বিচ্যুতি কোণ 35° পাওয়া যায়। গ্লিসারিনের প্রতিসরাঙ্ক কত?',
    latex: '\\mu_{\\text{liq}} = \\frac{\\sin\\left(\\frac{60^\\circ + 35^\\circ}{2}\\right)}{\\sin 30^\\circ} = \\frac{\\sin 47.5^\\circ}{0.5} = \\frac{0.7373}{0.5} \\approx 1.475',
    steps: [
      'ফাঁপা প্রিজমের পাতলা সমান্তরাল কাচের দেয়াল আলোর নিট বিচ্যুতি ঘটায় না; কেবল ভেতরের তরল প্রতিসরণ ঘটায়।',
      'এখানে A = 60° এবং δ_m = 35° ⇒ (A + δ_m)/2 = 47.5°।',
      'μ_liq = sin(47.5°) / sin(30°) = 0.7373 / 0.5 ≈ 1.475।',
    ],
    ans: 'গ্লিসারিনের প্রতিসরাঙ্ক μ ≈ 1.475',
  },
  {
    title: 'তরলে ডোবানো প্রিজমে প্রতিসরাঙ্ক সমান ও বেশি হলে আচরণ',
    problem: 'μ_g = 1.50 ও A = 60° বিশিষ্ট একটি কাচ প্রিজমকে μ_m = 1.65 প্রতিসরাঙ্কের CS₂ তরলে ডোবালে রশ্মির বিচ্যুতি কোন দিকে হবে?',
    latex: '{}_m\\mu_g = \\frac{1.50}{1.65} = 0.909 < 1 \\implies \\delta_m \\approx ({}_m\\mu_g - 1)A < 0\\;(\\text{শীর্ষের দিকে বিচ্যুতি})',
    steps: [
      'বাইরের মাধ্যমের তুলনায় প্রিজমের আপেক্ষিক প্রতিসরাঙ্ক _mμ_g = 1.50 / 1.65 = 0.909 (< 1)।',
      'আপেক্ষিক প্রতিসরাঙ্ক ১-এর চেয়ে কম হওয়ায় প্রিজমটি ঘনত্বের দিক থেকে বিপরীত আচরণ করবে।',
      'অতএব আলোকরশ্মি প্রিজমের ভূমির পরিবর্তে শীর্ষবিন্দুর (Apex) দিকে বেঁকে যাবে।',
    ],
    ans: 'রশ্মি শীর্ষবিন্দুর দিকে বেঁকে যাবে (বিচ্যুতি ঋণাত্মক)',
  },
];

const PRISM_MCQS = [
  {
    q: 'স্পেকট্রোমিটারে সমান্তরাল রশ্মি প্রিজমের শীর্ষ ধারের ওপর ফেলে উভয় প্রতিসারক তল থেকে প্রতিফলিত রশ্মি দেখার কোণের পার্থক্য ২A হলে প্রিজম কোণ কত?',
    opts: ['θ', 'θ / 2', '2θ', 'θ / 4'],
    ans: 1,
    exp: 'উভয় তল থেকে প্রতিফলিত রশ্মির মধ্যবর্তী কোণ 2A হওয়ায় প্রিজম কোণ A = θ / 2।',
  },
  {
    q: 'স্পেকট্রোমিটারের একটি প্রধান স্কেল ভাগ 0.5° (= 30′) এবং 30টি ভার্নিয়ার ভাগ 29টি প্রধান স্কেল ভাগের সমান হলে ভার্নিয়ার ধ্রুবক (VC) কত?',
    opts: ['0.5′', '1′ (এক মিনিট)', '2′', '30′'],
    ans: 1,
    exp: 'ভার্নিয়ার ধ্রুবক VC = (1 MSD) / n = 30′ / 30 = 1′ (১ আর্কমিনিট)।',
  },
  {
    q: 'একটি ফাঁপা প্রিজমে কোনো তরল ভরে দিলে কাচের পাতলা দেয়াল কেন চূড়ান্ত বিচ্যুতিকে প্রভাবিত করে না?',
    opts: [
      'কাচের প্রতিসরাঙ্ক শূন্য',
      'দেয়ালগুলো সমান্তরাল ফলকের মতো কাজ করে কেবল সামান্য পার্শ্বসরণ ঘটায়, নিট কোণ বদলায় না',
      'আলো দেয়াল ভেদ করে না',
      'বিচ্ছুরণ শূন্য হয়',
    ],
    ans: 1,
    exp: 'ফাঁপা প্রিজমের কাচের প্লেটগুলোর দুই পৃষ্ঠ পরস্পর সমান্তরাল হওয়ায় কৌণিক বিচ্যুতি সৃষ্টি হয় কেবল ভেতরের ত্রিভুজাকার তরল প্রিজমের জন্য।',
  },
  {
    q: 'ন্যূনতম বিচ্যুতি (δ_m) অবস্থায় প্রিজমের ভেতরের প্রতিসরিত রশ্মি ও আপতন-নির্গমন কোণের সম্পর্ক কী?',
    opts: [
      'i₁ ≠ i₂ এবং রশ্মি ভূমির সাথে লম্ব',
      'i₁ = i₂, r₁ = r₂ = A/2 এবং সমদ্বিবাহু প্রিজমে ভেতরের রশ্মি ভূমির সমান্তরাল',
      'r₁ = 0° ও r₂ = A',
      'δ_m = A',
    ],
    ans: 1,
    exp: 'δ–i লেখচিত্রের সর্বনিম্ন বিন্দুতে প্রতিসমতা বজায় থাকে, অর্থাৎ i₁ = i₂ ও r₁ = r₂ = A/2।',
  },
  {
    q: 'μ = 1.50 কাচ প্রিজমকে μ = 1.50 প্রতিসরাঙ্কের তরলে ডুবিয়ে আলো ফেললে বিচ্যুতি কোণ δ কত হবে?',
    opts: ['60°', '30°', '0° (রশ্মি সোজা চলে যাবে)', '90°'],
    ans: 2,
    exp: 'উভয় মাধ্যমের প্রতিসরাঙ্ক সমান (${}_m\\mu_g = 1$) হলে কোনো প্রতিসরণ ঘটবে না এবং δ = 0° হবে।',
  },
];

function tracePrism(ADeg, i1Deg, muRel) {
  const A = THREE.MathUtils.degToRad(ADeg);
  const i1 = THREE.MathUtils.degToRad(i1Deg);
  const sinR1 = Math.sin(i1) / muRel;
  if (Math.abs(sinR1) >= 1) {
    return { valid: false, tir: true, reason: 'প্রথম তলে প্রবেশ সম্ভব নয়', deltaDeg: 0, i2Deg: 0, r1Deg: 0, r2Deg: 0 };
  }
  const r1 = Math.asin(sinR1);
  const r2 = A - r1;
  const sinI2 = muRel * Math.sin(r2);
  if (Math.abs(sinI2) > 1) {
    return {
      valid: false,
      tir: true,
      reason: 'দ্বিতীয় তলে পূর্ণ অভ্যন্তরীণ প্রতিফলন!',
      deltaDeg: 0,
      i2Deg: 90,
      r1Deg: THREE.MathUtils.radToDeg(r1),
      r2Deg: THREE.MathUtils.radToDeg(r2),
    };
  }
  const i2 = Math.asin(sinI2);
  const delta = i1 + i2 - A;
  const iMinRad = Math.asin(THREE.MathUtils.clamp(muRel * Math.sin(A / 2), -0.999, 0.999));
  const deltaMinRad = 2 * iMinRad - A;
  return {
    valid: true,
    tir: false,
    r1Deg: THREE.MathUtils.radToDeg(r1),
    r2Deg: THREE.MathUtils.radToDeg(r2),
    i2Deg: THREE.MathUtils.radToDeg(i2),
    deltaDeg: THREE.MathUtils.radToDeg(delta),
    iMinDeg: THREE.MathUtils.radToDeg(iMinRad),
    deltaMinDeg: THREE.MathUtils.radToDeg(deltaMinRad),
  };
}

function formatDegMin(degVal) {
  const norm = ((degVal % 360) + 360) % 360;
  const d = Math.floor(norm);
  const m = Math.round((norm - d) * 60);
  if (m === 60) return `${(d + 1) % 360}° 00′`;
  return `${d}° ${String(m).padStart(2, '0')}′`;
}

function createExtrudedPrismMesh(ADeg, size, height, mat) {
  const halfA = THREE.MathUtils.degToRad(ADeg / 2);
  const apexY = size * 0.65;
  const baseY = -size * 0.55;
  const span = apexY - baseY;
  const halfW = Math.tan(halfA) * span;

  const shape = new THREE.Shape();
  shape.moveTo(0, apexY);
  shape.lineTo(halfW, baseY);
  shape.lineTo(-halfW, baseY);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
  geom.translate(0, 0, -height / 2);
  geom.rotateX(Math.PI / 2);
  const mesh = new THREE.Mesh(geom, mat);
  return { mesh, apexY, baseY, halfW, halfA };
}

export function OpticsPrismSpectrometer3DLab({ activeTab = 'simulation' }) {
  const isDark = useIsDarkMode();
  const [mode, setMode] = useState('spectrometer-setup');
  const [prismAngle, setPrismAngle] = useState(60);
  const [incDeg, setIncDeg] = useState(48.6);
  const [glassId, setGlassId] = useState('crown');
  const [liquidId, setLiquidId] = useState('water');
  const [surroundingId, setSurroundingId] = useState('air');
  const [specStep, setSpecStep] = useState('deviation'); // 'angle2a' | 'deviation'
  const [playing, setPlaying] = useState(true);
  const [mcqPicks, setMcqPicks] = useState({});

  const mountRef = useRef(null);
  const threeRef = useRef(null);
  const animRef = useRef({ progress: 0, playing: true, tracks: [] });

  useEffect(() => {
    animRef.current.playing = playing;
  }, [playing]);

  const glassPreset = GLASS_PRESETS.find((g) => g.id === glassId) || GLASS_PRESETS[0];
  const liquidPreset = LIQUID_PRESETS.find((l) => l.id === liquidId) || LIQUID_PRESETS[0];
  const surrPreset = SURROUNDING_PRESETS.find((s) => s.id === surroundingId) || SURROUNDING_PRESETS[0];

  const activeMuRel =
    mode === 'hollow-liquid'
      ? liquidPreset.mu
      : mode === 'immersed-prism'
        ? glassPreset.mu / surrPreset.mu
        : glassPreset.mu;

  const trace = useMemo(() => tracePrism(prismAngle, incDeg, activeMuRel), [prismAngle, incDeg, activeMuRel]);

  const iMinExact = useMemo(() => {
    const s = activeMuRel * Math.sin(THREE.MathUtils.degToRad(prismAngle / 2));
    if (s >= 0.999) return 75;
    return THREE.MathUtils.radToDeg(Math.asin(s));
  }, [activeMuRel, prismAngle]);

  const deltaMinExact = useMemo(() => 2 * iMinExact - prismAngle, [iMinExact, prismAngle]);

  // Spectrometer circular scale readings (deg + arcmin)
  const baseZeroDeg = 120.0;
  const specReadingDeg =
    specStep === 'angle2a'
      ? baseZeroDeg + prismAngle * 2
      : baseZeroDeg + (trace.valid ? trace.deltaDeg : 38);
  const vernierMainHalfSteps = Math.floor(specReadingDeg * 2);
  const vernierMsr = vernierMainHalfSteps * 0.5;
  const vernierDiv = Math.round(((specReadingDeg - vernierMsr) * 60)) % 30;

  // Curve samples for delta vs i SVG plot
  const curveData = useMemo(() => {
    const pts = [];
    for (let i = 18; i <= 84; i += 2) {
      const res = tracePrism(prismAngle, i, activeMuRel);
      if (res.valid) pts.push({ i, delta: res.deltaDeg });
    }
    return pts;
  }, [prismAngle, activeMuRel]);

  useEffect(() => {
    if (activeTab !== 'simulation') return undefined;
    const container = mountRef.current;
    if (!container) return undefined;

    const isSoftwareGl = detectSoftwareGl();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'default',
    });
    configureOpticalRenderer(renderer, isSoftwareGl);

    const onContextLost = (e) => { e.preventDefault(); };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const envRT = setupStudioEnvironment(renderer, scene);
    addStudioLighting(scene, isDark, isSoftwareGl);

    const w = Math.max(260, container.clientWidth);
    const h = Math.max(240, container.clientHeight);
    renderer.setSize(w, h);

    const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 90);
    camera.position.set(0.2, 5.9, 8.8);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4.2;
    controls.maxDistance = 22.0;
    controls.target.set(0, -0.2, 0);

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
      if (animRef.current.playing) {
        animRef.current.progress = (animRef.current.progress + dt * 0.36) % 1.0;
      }
      const tracks = animRef.current.tracks;
      for (let i = 0; i < tracks.length; i++) updateArrowTrack(tracks[i], animRef.current.progress);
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

  // Camera view per mode
  useEffect(() => {
    const api = threeRef.current;
    if (!api) return;
    if (mode === 'spectrometer-setup') {
      api.camera.position.set(0.25, 6.2, 8.6);
      api.controls.target.set(0, -0.3, 0);
    } else {
      api.camera.position.set(0.0, 5.5, 8.2);
      api.controls.target.set(0, -0.2, 0);
    }
    api.controls.update();
  }, [mode]);

  // Build 3D Optical Scene in Horizontal XZ Spectrometer Plane (y = 0.25)!
  useEffect(() => {
    const api = threeRef.current;
    if (!api) return;
    const { root, isSoftwareGl } = api;
    while (root.children.length > 0) {
      const c = root.children[0];
      root.remove(c);
      disposeObject(c);
    }
    const tracks = [];

    root.add(createOpticalBenchFloor(isDark, -1.65, 22));

    const yRay = 0.25;
    const tableY = -0.32;

    // Graduated Circular Spectrometer Turntable
    const ringBase = new THREE.Mesh(
      new THREE.CylinderGeometry(2.55, 2.7, 0.22, 48),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.38, metalness: 0.82 })
    );
    ringBase.position.set(0, -0.78, 0);
    root.add(ringBase);

    const degreeRing = new THREE.Mesh(
      new THREE.RingGeometry(2.15, 2.52, 64),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.38, side: THREE.DoubleSide })
    );
    degreeRing.rotation.x = -Math.PI / 2;
    degreeRing.position.set(0, -0.65, 0);
    root.add(degreeRing);

    // Degree tick marks every 15 deg
    for (let deg = 0; deg < 360; deg += 15) {
      const rad = THREE.MathUtils.degToRad(deg);
      const isMajor = deg % 45 === 0;
      const rIn = isMajor ? 2.15 : 2.3;
      const rOut = 2.52;
      addDashedSegment(
        root,
        new THREE.Vector3(Math.cos(rad) * rIn, -0.64, Math.sin(rad) * rIn),
        new THREE.Vector3(Math.cos(rad) * rOut, -0.64, Math.sin(rad) * rOut),
        isMajor ? 0xfacc15 : 0x7dd3fc,
        0.5,
        0.01,
        0.95
      );
    }

    // Elevated Prism Table platform
    const prismTable = new THREE.Mesh(
      new THREE.CylinderGeometry(1.55, 1.55, 0.14, 40),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.8 })
    );
    prismTable.position.set(0, tableY, 0);
    root.add(prismTable);

    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.32, 0.45, 20),
      new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.82, roughness: 0.3 })
    );
    stem.position.set(0, -0.52, 0);
    root.add(stem);

    // Liquid tank when in 'immersed-prism'
    if (mode === 'immersed-prism' && surrPreset.id !== 'air') {
      const tank = new THREE.Mesh(
        new THREE.BoxGeometry(4.4, 1.35, 3.6),
        new THREE.MeshStandardMaterial({
          color: surrPreset.color,
          roughness: 0.15,
          metalness: 0.05,
          transparent: true,
          opacity: 0.24,
          depthWrite: false,
        })
      );
      tank.position.set(0, yRay, 0);
      root.add(tank);
      const tankEdges = new THREE.LineSegments(
        new THREE.EdgesGeometry(tank.geometry),
        new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 })
      );
      tankEdges.position.copy(tank.position);
      root.add(tankEdges);
    }

    // Build 3D Prism at (0, yRay, 0) rotated so apex points toward -Z (top of screen in XZ view)
    const prismMat =
      mode === 'hollow-liquid'
        ? new THREE.MeshStandardMaterial({
            color: liquidPreset.color,
            emissive: liquidPreset.color,
            emissiveIntensity: 0.22,
            roughness: 0.12,
            metalness: 0.08,
            transparent: true,
            opacity: 0.42,
            depthWrite: false,
          })
        : createPrismGlassMaterial(isSoftwareGl, glassPreset.color, glassPreset.mu);

    const prismHeight = 1.05;
    const { mesh: prismMesh } = createExtrudedPrismMesh(prismAngle, 1.72, prismHeight, prismMat);
    prismMesh.position.set(0, yRay, 0);
    root.add(prismMesh);

    const prismEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(prismMesh.geometry),
      new THREE.LineBasicMaterial({
        color: mode === 'hollow-liquid' ? 0xfacc15 : 0x7dd3fc,
        toneMapped: false,
        fog: false,
      })
    );
    prismEdges.position.copy(prismMesh.position);
    root.add(prismEdges);

    // Collimator Barrel at left (-X)
    const colGroup = new THREE.Group();
    const colLen = 2.05;
    const colTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, colLen, 24),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.8 })
    );
    colTube.rotation.z = Math.PI / 2;
    colTube.position.set(-3.65, yRay, 0);
    colGroup.add(colTube);

    const colRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.29, 0.04, 10, 28),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, toneMapped: false, fog: false })
    );
    colRim.rotation.y = Math.PI / 2;
    colRim.position.set(-2.62, yRay, 0);
    colGroup.add(colRim);
    root.add(colGroup);

    const lCol = createLabelSprite('কলিমেটর (সমান্তরাল রশ্মি)', {
      color: '#fde047',
      border: 'rgba(250,204,21,0.82)',
      scale: 0.34,
    });
    lCol.position.set(-3.8, yRay + 0.82, 0.1);
    root.add(lCol);

    // =========================================================
    // SPECTROMETER 2A REFLECTION METHOD
    // =========================================================
    if (mode === 'spectrometer-setup' && specStep === 'angle2a') {
      const halfA = THREE.MathUtils.degToRad(prismAngle / 2);
      // Prism apex faces Collimator (-X) so rotate prism -PI/2 around Y!
      prismMesh.rotation.y = -Math.PI / 2;
      prismEdges.rotation.y = -Math.PI / 2;

      const apexPos = new THREE.Vector3(-1.12, yRay, 0);
      const lApex = createLabelSprite(`শীর্ষ কোণ A = ${prismAngle}° (2A = ${prismAngle * 2}°)`, {
        color: '#7dd3fc',
        border: 'rgba(56,189,248,0.85)',
        scale: 0.36,
      });
      lApex.position.set(0, yRay + 1.28, 0);
      root.add(lApex);

      [-1, 1].forEach((sgn, idx) => {
        const hitPt = new THREE.Vector3(-0.32, yRay, sgn * Math.tan(halfA) * 0.8);
        const startPt = new THREE.Vector3(-2.62, yRay, hitPt.z);
        // Reflected angle away from -X is 2 * (PI/2 - halfA) -> direction vector!
        const reflAngle = sgn * (Math.PI - 2 * halfA);
        const dirRefl = new THREE.Vector3(Math.cos(reflAngle), 0, Math.sin(reflAngle)).normalize();
        const endPt = hitPt.clone().addScaledVector(dirRefl, 3.05);

        addArrowSegment(root, startPt, hitPt, 0.036, OPTICS_DARKROOM.incident);
        addArrowSegment(root, hitPt, endPt, 0.036, OPTICS_DARKROOM.emergent);
        spawnArrowTrack(root, tracks, [startPt, hitPt, endPt], OPTICS_DARKROOM.emergent, {
          count: 2,
          scale: 0.9,
          speedFactor: 0.85,
          phaseBase: idx * 0.25,
        });

        // Telescope positioned at reflected side
        const telPos = hitPt.clone().addScaledVector(dirRefl, 2.9);
        const telTube = new THREE.Mesh(
          new THREE.CylinderGeometry(0.22, 0.22, 1.3, 20),
          new THREE.MeshStandardMaterial({ color: idx === 0 ? 0x0f766e : 0x1e40af, roughness: 0.35, metalness: 0.78 })
        );
        telTube.position.copy(telPos);
        telTube.lookAt(hitPt);
        telTube.rotateX(Math.PI / 2);
        root.add(telTube);

        const lTel = createLabelSprite(idx === 0 ? 'দূরবীক্ষণ অবস্থান T₁' : 'দূরবীক্ষণ অবস্থান T₂', {
          color: '#86efac',
          border: 'rgba(74,222,128,0.8)',
          scale: 0.32,
        });
        lTel.position.set(telPos.x, yRay + 0.72, telPos.z);
        root.add(lTel);
      });
      void apexPos;
    }

    // =========================================================
    // PRISM REFRACTION, MINIMUM DEVIATION & LIQUID MODES
    // =========================================================
    else {
      // Rotate prism gently to visualize incident angle relative to horizontal incoming beam
      const halfA = THREE.MathUtils.degToRad(prismAngle / 2);
      const r1Rad = THREE.MathUtils.degToRad(trace.valid ? trace.r1Deg : 28);
      const i1Rad = THREE.MathUtils.degToRad(incDeg);
      // Incoming beam along +X hitting left face of prism
      const leftFaceNormalAngle = Math.PI - halfA;
      // Rotate prism slightly so angle between +X ray and normal equals incDeg
      const prismRotY = (i1Rad - halfA);
      prismMesh.rotation.y = prismRotY;
      prismEdges.rotation.y = prismRotY;

      // Left face normal in XZ after rotation
      const n1Angle = leftFaceNormalAngle - prismRotY;
      const hit1 = new THREE.Vector3(-0.35, yRay, 0.12);
      const pStart = new THREE.Vector3(-2.62, yRay, hit1.z);

      // Compute exact ray bending inside prism (from hit1 toward right face)
      const bend1 = i1Rad - r1Rad;
      const internalAngle = activeMuRel >= 1 ? bend1 : -Math.abs(bend1);
      const dirInside = new THREE.Vector3(Math.cos(internalAngle), 0, Math.sin(internalAngle)).normalize();
      const hit2 = hit1.clone().addScaledVector(dirInside, 0.88);

      addArrowSegment(root, pStart, hit1, 0.036, OPTICS_DARKROOM.incident);
      addDashedSegment(root, hit1, new THREE.Vector3(3.6, yRay, hit1.z), 0x94a3b8, 0.14, 0.09, 0.65);

      // Normal at hit1
      const n1Vec = new THREE.Vector3(Math.cos(n1Angle), 0, Math.sin(n1Angle)).normalize();
      addDashedSegment(root, hit1.clone().addScaledVector(n1Vec, -0.75), hit1.clone().addScaledVector(n1Vec, 0.75), OPTICS_DARKROOM.normal, 0.1, 0.07, 0.85);

      if (trace.valid) {
        addArrowSegment(root, hit1, hit2, 0.036, OPTICS_DARKROOM.refracted);

        const devRad = THREE.MathUtils.degToRad(trace.deltaDeg);
        const dirOut = new THREE.Vector3(Math.cos(devRad), 0, Math.sin(devRad)).normalize();
        const pEnd = hit2.clone().addScaledVector(dirOut, 3.15);
        addArrowSegment(root, hit2, pEnd, 0.038, OPTICS_DARKROOM.emergent);

        // Dashed backward extension to highlight deviation angle delta
        addDashedSegment(root, hit2, hit2.clone().addScaledVector(dirOut, -1.65), OPTICS_DARKROOM.emergent, 0.12, 0.08, 0.75);

        spawnArrowTrack(root, tracks, [pStart, hit1, hit2, pEnd], OPTICS_DARKROOM.emergent, {
          count: 2,
          scale: 0.92,
          speedFactor: 0.85,
        });

        // Swinging Spectrometer Telescope aligned with emergent beam!
        const telPos = hit2.clone().addScaledVector(dirOut, 2.75);
        const telTube = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.24, 1.45, 22),
          new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.35, metalness: 0.78 })
        );
        telTube.position.copy(telPos);
        telTube.lookAt(hit2);
        telTube.rotateX(Math.PI / 2);
        root.add(telTube);

        const telEyeGlow = createHitGlowSpot(0x4ade80, 0.12);
        telEyeGlow.position.copy(hit2.clone().addScaledVector(dirOut, 2.05));
        root.add(telEyeGlow);

        const lTel = createLabelSprite(`দূরবীক্ষণ (বিচ্যুতি δ = ${trace.deltaDeg.toFixed(1)}°)`, {
          color: '#86efac',
          border: 'rgba(74,222,128,0.84)',
          scale: 0.35,
        });
        lTel.position.set(telPos.x, yRay + 0.85, telPos.z);
        root.add(lTel);
      } else {
        // Total internal reflection inside prism!
        const reflInside = hit2.clone().add(new THREE.Vector3(-0.35, 0, 1.15));
        addArrowSegment(root, hit1, hit2, 0.036, OPTICS_DARKROOM.refracted);
        addArrowSegment(root, hit2, reflInside, 0.036, OPTICS_DARKROOM.danger);
        spawnArrowTrack(root, tracks, [pStart, hit1, hit2, reflInside], OPTICS_DARKROOM.danger, {
          count: 2,
          scale: 0.9,
          speedFactor: 0.85,
        });

        const lTir = createLabelSprite('পূর্ণ অভ্যন্তরীণ প্রতিফলন!', {
          color: '#fda4af',
          border: 'rgba(251,113,133,0.85)',
          scale: 0.36,
        });
        lTir.position.set(hit2.x + 0.5, yRay + 0.95, hit2.z + 0.8);
        root.add(lTir);
      }

      const prismTitle =
        mode === 'hollow-liquid'
          ? `ফাঁপা প্রিজম (${liquidPreset.label})`
          : mode === 'immersed-prism'
            ? `নিমজ্জিত প্রিজম (μᵣₑₗ = ${activeMuRel.toFixed(2)})`
            : `কাচ প্রিজম (A = ${prismAngle}°, μ = ${glassPreset.mu})`;
      const lPrism = createLabelSprite(prismTitle, {
        color: '#7dd3fc',
        border: 'rgba(56,189,248,0.82)',
        scale: 0.35,
      });
      lPrism.position.set(0, yRay + 1.25, -0.35);
      root.add(lPrism);
    }

    animRef.current.tracks = tracks;
  }, [mode, prismAngle, incDeg, activeMuRel, glassPreset, liquidPreset, surrPreset, specStep, trace, isDark]);

  // SVG plot geometry for delta vs i
  const svgW = 320;
  const svgH = 140;
  const pad = { l: 34, r: 12, t: 12, b: 24 };
  const mapX = (iVal) => pad.l + ((iVal - 15) / 72) * (svgW - pad.l - pad.r);
  const mapY = (dVal) => svgH - pad.b - ((dVal + 10) / 85) * (svgH - pad.t - pad.b);
  const curvePath = curveData.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${mapX(p.i).toFixed(1)} ${mapY(p.delta).toFixed(1)}`).join(' ');

  if (activeTab === 'formula') {
    return (
      <div className="space-y-4">
        <div className="glass-card rounded-2xl p-4 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">প্রিজম, স্পেকট্রোমিটার, ভার্নিয়ার ও ফাঁপা প্রিজমের সূত্র</h2>
          <FormulaRenderer latex="\mu = \frac{\sin\left(\frac{A + \delta_m}{2}\right)}{\sin\left(\frac{A}{2}\right)} \qquad A = \frac{\theta_2 - \theta_1}{2} \qquad VC = \frac{\text{1 MSD}}{n} = 1^\prime" />
          <FormulaRenderer latex="{}_m\mu_g = \frac{\mu_g}{\mu_m} \qquad \delta_{\text{thin}} = ({}_m\mu_g - 1)A" />
        </div>

        <div className="space-y-2.5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white px-1">সমাধান করা গাণিতিক উদাহরণ</h3>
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
          {PRISM_MCQS.map((item, idx) => (
            <div key={item.q} className="rounded-xl border border-slate-200/70 p-3 dark:border-white/10 space-y-2">
              <p className="text-xs font-semibold text-slate-900 dark:text-white">{idx + 1}. <RichMathText text={item.q} /></p>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {item.opts.map((opt, oi) => {
                  const chosen = mcqPicks[idx] === oi;
                  const right = oi === item.ans;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setMcqPicks((p) => ({ ...p, [idx]: oi }))}
                      className={`rounded-lg border px-2.5 py-1.5 text-left text-xs font-bold ${
                        chosen
                          ? right
                            ? 'border-emerald-500 bg-emerald-500/20 text-emerald-800 dark:text-emerald-200'
                            : 'border-rose-500 bg-rose-500/20 text-rose-800 dark:text-rose-200'
                          : 'border-slate-200 bg-white/75 text-slate-700 dark:border-white/10 dark:bg-slate-800/70 dark:text-slate-200'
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
    const body = {
      why: 'সমান্তরাল কাচের ফলকে আলো প্রবেশ ও নির্গমন একই কোণে হয় বলে নিট বিচ্যুতি শূন্য হয়, কিন্তু প্রিজমের দুটি প্রতিসারক তল পরস্পরের সাথে A কোণে হেলানো থাকায় আলোকরশ্মি স্থায়ীভাবে ভূমির দিকে বেঁকে যায়। প্রিজমের উপাদান ও আলোর বর্ণ অনুযায়ী আপতন কোণের সাথে বিচ্যুতি পরিবর্তিত হয় এবং ঠিক প্রতিসম পথে (i₁ = i₂) সর্বনিম্ন বিচ্যুতি δ_m পাওয়া যায়।',
      practical: 'ল্যাবরেটরিতে স্পেকট্রোমিটারকে প্রথমে শুস্টার (Schuster) পদ্ধতিতে সমান্তরাল রশ্মির জন্য ফোকাস করা হয়। এরপর কলিমেটর থেকে সোডিয়াম D-রেখা (৫৮৯ nm) প্রিজমের শীর্ষ ধারে ফেলে দুই পাশের প্রতিফলন পাঠ θ₁ ও θ₂ নিয়ে A = (θ₂ − θ₁)/2 বের করা হয়। শেষে প্রিজম টেবিল ঘুরিয়ে দূরবীক্ষণে সর্বনিম্ন বিচ্যুতি δ_m মেপে কাচ বা ফাঁপা প্রিজমে ভরা তরলের প্রতিসরাঙ্ক নির্ণয় করা হয়।',
      application: 'রসায়ন ও ওষুধ শিল্পে তরলের বিশুদ্ধতা পরীক্ষা (রিফ্র্যাক্টোমেট্রি), প্রিজম স্পেকট্রোস্কোপির মাধ্যমে মৌলের বর্ণালি বিশ্লেষণ এবং বাইনোকুলার ও পেরিস্কোপের নির্ভুল প্রিজম তৈরিতে এই পরিমাপ অপরিহার্য।',
    }[activeTab];
    return <div className="glass-card rounded-2xl p-4 text-sm leading-relaxed text-slate-700 dark:text-slate-200"><RichMathText text={body} /></div>;
  }

  const isAtMin = trace.valid && Math.abs(incDeg - iMinExact) <= 1.5;

  return (
    <div className="space-y-3">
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

      <StickyCanvasShell title="3D স্পেকট্রোমিটার, ভার্নিয়ার ও ফাঁপা প্রিজমে তরলের প্রতিসরাঙ্ক">
        <div className="relative overflow-hidden rounded-2xl border border-slate-700/80 bg-[#07111f] shadow-lg">
          <div ref={mountRef} className="sim-canvas-stage h-[340px] w-full sm:h-[405px]" />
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
              onClick={() => { animRef.current.progress = 0; setPlaying(true); }}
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

        <div className="mt-2 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
          <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300">আপেক্ষিক প্রতিসরাঙ্ক</div><div className="text-sm font-bold">{activeMuRel.toFixed(3)}</div></div>
          <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">বিচ্যুতি কোণ (δ)</div><div className="text-sm font-bold">{trace.valid ? `${trace.deltaDeg.toFixed(1)}°` : 'TIR'}</div></div>
          <div className="rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300"><RichMathText text="ন্যূনতম বিচ্যুতি (δ_m)" /></div><div className="text-sm font-bold">{Number.isFinite(deltaMinExact) ? `${deltaMinExact.toFixed(1)}°` : '—'}</div></div>
          <div className="rounded-xl bg-indigo-500/10 p-2"><div className="text-[10.5px] text-indigo-800 dark:text-indigo-300">ভার্নিয়ার পাঠ</div><div className="text-sm font-bold">{formatDegMin(specReadingDeg)}</div></div>
        </div>
      </StickyCanvasShell>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <div className="glass-card rounded-2xl p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold">
            <span>স্পেকট্রোমিটার বৃত্তাকার ও ভার্নিয়ার স্কেল (VC = 1′)</span>
            <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-emerald-700 dark:text-emerald-300">
              পাঠ: {formatDegMin(specReadingDeg)}
            </span>
          </div>
          <div className="rounded-xl bg-slate-900 p-2.5 text-[11px] font-mono text-slate-200 space-y-1">
            <div className="flex justify-between">
              <span>প্রধান স্কেল (MSR): {formatDegMin(vernierMsr)}</span>
              <span>ভার্নিয়ার দাগ (VSR): {vernierDiv} × 1′</span>
            </div>
            <div className="relative h-8 overflow-hidden rounded border border-slate-700 bg-slate-950 px-2">
              <div className="flex justify-between text-[9px] text-sky-400 pt-0.5">
                {Array.from({ length: 11 }).map((_, idx) => (
                  <span key={idx}>{Math.floor(vernierMsr) - 2 + idx * 0.5}°</span>
                ))}
              </div>
              <div className="mt-1 h-1.5 w-full rounded bg-slate-800 relative">
                <div
                  className="absolute top-0 bottom-0 w-1 bg-amber-400 rounded"
                  style={{ left: `${25 + (vernierDiv / 30) * 50}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="glass-card rounded-2xl p-3.5 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold">
            <span>δ বনাম i লেখচিত্র</span>
            {isAtMin && (
              <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 text-emerald-700 dark:text-emerald-300">
                ন্যূনতম বিচ্যুতি (i₁ = i₂)
              </span>
            )}
          </div>
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full rounded-xl bg-slate-900/90">
            <line x1={pad.l} y1={svgH - pad.b} x2={svgW - pad.r} y2={svgH - pad.b} stroke="#64748b" strokeWidth="1.2" />
            <line x1={pad.l} y1={pad.t} x2={pad.l} y2={svgH - pad.b} stroke="#64748b" strokeWidth="1.2" />
            {curvePath && <path d={curvePath} fill="none" stroke="#38bdf8" strokeWidth="2.2" />}
            {Number.isFinite(deltaMinExact) && (
              <circle cx={mapX(iMinExact)} cy={mapY(deltaMinExact)} r="4" fill="#facc15" />
            )}
            {trace.valid && (
              <circle cx={mapX(incDeg)} cy={mapY(trace.deltaDeg)} r="5" fill="#4ade80" stroke="#ffffff" strokeWidth="1.5" />
            )}
            <text x={svgW - 38} y={svgH - 6} fill="#cbd5e1" fontSize="10">i (°)</text>
            <text x={6} y={20} fill="#cbd5e1" fontSize="10">δ (°)</text>
          </svg>
        </div>
      </div>

      <div className="glass-card rounded-2xl p-3.5 space-y-3">
        {mode === 'spectrometer-setup' && (
          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={() => setSpecStep('angle2a')} className={`rounded-lg px-2.5 py-1.5 text-xs font-bold ${specStep === 'angle2a' ? 'bg-amber-600 text-white' : 'glass-pill'}`}>
              ধাপ ১: প্রিজম কোণ পরিমাপ (২A পদ্ধতি)
            </button>
            <button type="button" onClick={() => setSpecStep('deviation')} className={`rounded-lg px-2.5 py-1.5 text-xs font-bold ${specStep === 'deviation' ? 'bg-emerald-600 text-white' : 'glass-pill'}`}>
              <RichMathText text="ধাপ ২: ন্যূনতম বিচ্যুতি পরিমাপ (δ_m)" />
            </button>
          </div>
        )}

        {(mode === 'solid-prism' || mode === 'spectrometer-setup' || mode === 'immersed-prism') && (
          <div className="flex flex-wrap gap-1.5">
            {GLASS_PRESETS.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGlassId(g.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold ${glassId === g.id ? 'bg-sky-600 text-white' : 'glass-pill'}`}
              >
                {g.label}
              </button>
            ))}
          </div>
        )}

        {mode === 'hollow-liquid' && (
          <div className="flex flex-wrap gap-1.5">
            {LIQUID_PRESETS.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => setLiquidId(l.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold ${liquidId === l.id ? 'bg-emerald-600 text-white' : 'glass-pill'}`}
              >
                {l.label}
              </button>
            ))}
          </div>
        )}

        {mode === 'immersed-prism' && (
          <div className="flex flex-wrap gap-1.5">
            {SURROUNDING_PRESETS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSurroundingId(s.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold ${surroundingId === s.id ? 'bg-indigo-600 text-white' : 'glass-pill'}`}
              >
                পাত্র: {s.label}
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs font-bold">
          <label>প্রিজম কোণ A: {prismAngle}°
            <input type="range" min={30} max={75} step={1} value={prismAngle} onChange={(e) => setPrismAngle(Number(e.target.value))} className="w-full accent-sky-600" />
          </label>
          <label>আপতন কোণ i₁: {incDeg.toFixed(1)}°
            <input type="range" min={20} max={82} step={0.5} value={incDeg} onChange={(e) => setIncDeg(Number(e.target.value))} className="w-full accent-emerald-600" />
          </label>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setIncDeg(Number(iMinExact.toFixed(1)))}
            className="rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-amber-500 transition"
          >
            <RichMathText text={`ন্যূনতম বিচ্যুতিতে (i_m = ${iMinExact.toFixed(1)}°) সেট করুন`} />
          </button>
          <button
            type="button"
            onClick={() => {
              setPrismAngle(60);
              setIncDeg(48.6);
              setGlassId('crown');
              setLiquidId('water');
              setSurroundingId('air');
              setSpecStep('deviation');
            }}
            className="glass-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold"
          >
            <RotateCcw className="h-3.5 w-3.5" /> রিসেট
          </button>
        </div>
      </div>
    </div>
  );
}
