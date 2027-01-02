import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CheckCircle2, Pause, Play, RotateCcw } from 'lucide-react';
import { FormulaRenderer } from '../../components/FormulaRenderer';
import { RichMathText } from '../../components/RichMathText';
import { StickyCanvasShell } from '../../components/StickyCanvasShell';
import {
  addArrowSegment,
  addDashedSegment,
  addStudioLighting,
  createLabelSprite,
  createOpticalBenchFloor,
  createPrismGlassMaterial,
  createRulerOpticalBench,
  detectSoftwareGl,
  disposeObject,
  scheduleAfterDraw,
  setupStudioEnvironment,
  spawnArrowTrack,
  updateArrowTrack,
  useIsDarkMode,
} from './optics3DUtils';

const LAB_MODES = [
  { id: 'positions', label: '৬ অবস্থানে প্রতিবিম্ব' },
  { id: 'lens-maker', label: 'লেন্স প্রস্তুতকারক ও মাধ্যম' },
  { id: 'combination', label: 'লেন্সের সমবায় ও ব্যবধান' },
  { id: 'spherometer', label: 'স্ফেরোমিটার (R নির্ণয়)' },
];

const CONVEX_PRESETS = [
  { id: 'inf', label: 'অসীমে', uRatio: 5.2 },
  { id: 'beyond2f', label: '2F-এর বাইরে', uRatio: 2.8 },
  { id: 'at2f', label: '2F-এ', uRatio: 2.0 },
  { id: 'between', label: 'F ও 2F-এর মাঝে', uRatio: 1.45 },
  { id: 'atf', label: 'F-এ', uRatio: 1.0 },
  { id: 'insidef', label: 'F ও O-এর মাঝে', uRatio: 0.62 },
];

const MEDIUM_PRESETS = [
  { label: 'বায়ু (1.00)', mu: 1.0, tint: 0x0ea5e9 },
  { label: 'পানি (1.33)', mu: 1.33, tint: 0x0284c7 },
  { label: 'গ্লিসারিন (1.47)', mu: 1.47, tint: 0xf59e0b },
  { label: 'CS₂ (1.63)', mu: 1.63, tint: 0x8b5cf6 },
];

const POSITION_TABLE = [
  { pos: 'অসীমে (u = ∞)', img: 'F-এ', nature: 'বাস্তব, উল্টো', size: 'অতি খর্বিত' },
  { pos: '2F-এর বাইরে', img: 'F ও 2F-এর মাঝে', nature: 'বাস্তব, উল্টো', size: 'খর্বিত' },
  { pos: '2F-এ', img: 'অপর পাশে 2F-এ', nature: 'বাস্তব, উল্টো', size: 'সমান' },
  { pos: 'F ও 2F-এর মাঝে', img: '2F-এর বাইরে', nature: 'বাস্তব, উল্টো', size: 'বিবর্ধিত' },
  { pos: 'F-এ', img: 'অসীমে', nature: 'বাস্তব, উল্টো', size: 'অতি বিবর্ধিত' },
  { pos: 'F ও O-এর মাঝে', img: 'একই পাশে পেছনে', nature: 'অসদ, সোজা', size: 'বিবর্ধিত' },
];

const WORKED_EXAMPLES = [
  {
    title: 'কাচ লেন্সকে পানিতে ডোবালে ফোকাস দূরত্ব কত গুণ হবে?',
    problem: 'বায়ুতে একটি উভোত্তল কাচ লেন্সের (μ_L = 1.5) ফোকাস দূরত্ব 20 cm। একে পানিতে (μ_m = 4/3) ডোবালে নতুন ফোকাস দূরত্ব ও ক্ষমতা কত?',
    latex: '\\frac{f_w}{f_a} = \\frac{\\mu_L - 1}{\\frac{\\mu_L}{\\mu_w} - 1} = \\frac{1.5 - 1}{\\frac{1.5}{4/3} - 1} = \\frac{0.5}{0.125} = 4 \\implies f_w = 80\\text{ cm}',
    steps: [
      'বায়ুতে আপেক্ষিক প্রতিসরাঙ্ক μ_L − 1 = 0.5।',
      'পানিতে আপেক্ষিক প্রতিসরাঙ্ক (1.5 / 1.333) − 1 = 0.125।',
      'অনুপাত ৪ গুণ হওয়ায় f_w = 4 × 20 = 80 cm এবং ক্ষমতা P_w = 100 / 80 = +1.25 D।',
    ],
    ans: 'f_w = 80 cm (৪ গুণ), P_w = +1.25 D',
  },
  {
    title: 'ব্যবধানে থাকা দুটি লেন্সের তুল্য ফোকাস দূরত্ব',
    problem: '+20 cm ও +30 cm ফোকাস দূরত্বের দুটি উত্তল লেন্স পরস্পর থেকে 10 cm ব্যবধানে থাকলে সমবায়ের তুল্য ফোকাস ও ক্ষমতা নির্ণয় করো।',
    latex: '\\frac{1}{f_{\\text{eq}}} = \\frac{1}{20} + \\frac{1}{30} - \\frac{10}{20 \\times 30} = \\frac{3 + 2 - 1}{60} = \\frac{4}{60} = \\frac{1}{15}',
    steps: [
      'সংযুক্ত লেন্সের সূত্র: 1/f_eq = 1/f₁ + 1/f₂ − d/(f₁f₂)।',
      'সমাধান করলে f_eq = +15 cm।',
      'তুল্য ক্ষমতা P_eq = 100 / 15 ≈ +6.67 D।',
    ],
    ans: 'f_eq = +15 cm, P_eq = +6.67 D',
  },
  {
    title: 'স্ফেরোমিটার দিয়ে লেন্সের বক্রতার ব্যাসার্ধ',
    problem: 'একটি স্ফেরোমিটারের তিন পায়ের গড় দূরত্ব d = 3.0 cm এবং উত্তল তলের মধ্যবিন্দুর উচ্চতা h = 0.15 cm হলে বক্রতার ব্যাসার্ধ R কত?',
    latex: 'R = \\frac{d^2}{6h} + \\frac{h}{2} = \\frac{9}{0.9} + 0.075 = 10.075\\text{ cm}',
    steps: [
      'প্রথম পদ d² / (6h) = (3.0)² / (6 × 0.15) = 9 / 0.9 = 10 cm।',
      'দ্বিতীয় পদ h / 2 = 0.15 / 2 = 0.075 cm।',
      'মোট R = 10.075 cm।',
    ],
    ans: 'R ≈ 10.08 cm',
  },
];

const LENS_MCQS = [
  {
    q: 'উত্তল লেন্সে লক্ষ্যবস্তু কোথায় রাখলে বাস্তব এবং সমান আকারের প্রতিবিম্ব পাওয়া যায়?',
    opts: ['F-এ', '2F-এ', 'F ও 2F-এর মাঝে', 'F ও O-এর মাঝে'],
    ans: 1,
    exp: 'u = 2f হলে v = 2f এবং বিবর্ধন m = −v/u = −1; অর্থাৎ সমান আকারের বাস্তব ও উল্টো বিম্ব গঠিত হয়।',
  },
  {
    q: 'কাচের তৈরি উত্তল লেন্সকে (μ = 1.5) কার্বন ডাই-সালফাইডে (μ = 1.63) ডোবালে সেটি কীসের মতো আচরণ করবে?',
    opts: ['উত্তল লেন্স', 'অবতল লেন্স', 'সমতল দর্পণ', 'প্রিজম'],
    ans: 1,
    exp: 'মাধ্যমের প্রতিসরাঙ্ক লেন্সের চেয়ে বেশি হলে (μ_L/μ_m − 1) ঋণাত্মক হয়, ফলে উত্তল লেন্স অপসারী (অবতল) লেন্সের মতো কাজ করে।',
  },
  {
    q: 'দুটি পাতলা লেন্স পরস্পরের সংস্পর্শে (d = 0) থাকলে তুল্য ক্ষমতা কত?',
    opts: ['P₁ − P₂', 'P₁ + P₂', 'P₁P₂', '(P₁+P₂)/2'],
    ans: 1,
    exp: 'সংস্পর্শে থাকা লেন্সের ক্ষেত্রে P_eq = P₁ + P₂ (বীজগাণিতিক যোগফল)।',
  },
  {
    q: 'উত্তল লেন্সে কোন অবস্থানে অসদ, সোজা ও বিবর্ধিত প্রতিবিম্ব পাওয়া যায়?',
    opts: ['u > 2f', 'u = 2f', 'f < u < 2f', 'u < f'],
    ans: 3,
    exp: 'আতশি কাচ বা বিবর্ধক কাচ হিসেবে বস্তু ফোকাস দূরত্বের ভেতরে (u < f) রাখা হয়।',
  },
  {
    q: 'লেন্সের ক্ষমতার SI একক কী?',
    opts: ['মিটার', 'ডায়াপ্টার (D = m⁻¹)', 'সেন্টিমিটার', 'ওয়াট'],
    ans: 1,
    exp: 'ক্ষমতা P = 1 / f(m); তাই SI একক m⁻¹ যাকে ডায়াপ্টার (D) বলে।',
  },
];

function createMountedGlassLens(xPos, isConvex, radius, mu, isDark, isSoftwareGl, rimColor) {
  const g = new THREE.Group();
  g.position.set(xPos, 0, 0);

  const centerHalf = isConvex ? 0.25 : 0.085;
  const edgeHalf = isConvex ? 0.05 : 0.27;
  const steps = 16;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const r = (i / steps) * radius;
    const t = r / radius;
    const hx = isConvex
      ? centerHalf * (1 - t * t) + edgeHalf * t * t
      : centerHalf + (edgeHalf - centerHalf) * t * t;
    pts.push(new THREE.Vector2(r, hx));
  }
  for (let i = steps; i >= 0; i--) {
    const r = (i / steps) * radius;
    const t = r / radius;
    const hx = isConvex
      ? centerHalf * (1 - t * t) + edgeHalf * t * t
      : centerHalf + (edgeHalf - centerHalf) * t * t;
    pts.push(new THREE.Vector2(r, -hx));
  }
  const geom = new THREE.LatheGeometry(pts, 40);
  geom.rotateZ(Math.PI / 2);
  const lensMesh = new THREE.Mesh(
    geom,
    createPrismGlassMaterial(isSoftwareGl, isConvex ? 0x38bdf8 : 0xa78bfa, mu)
  );
  lensMesh.renderOrder = 2;
  g.add(lensMesh);

  const metalColor = rimColor ?? (isConvex ? 0x0284c7 : 0x7c3aed);
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(radius, 0.048, 12, 48),
    new THREE.MeshStandardMaterial({ color: metalColor, roughness: 0.26, metalness: 0.82 })
  );
  rim.rotation.y = Math.PI / 2;
  g.add(rim);

  // Precision mount collar sitting on the optical bench rail (y = -2.06)
  const standMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x475569 : 0x64748b,
    roughness: 0.35,
    metalness: 0.78,
  });
  const stemH = Math.max(0.18, 2.02 - radius);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, stemH, 14), standMat);
  stem.position.y = -radius - stemH / 2;
  g.add(stem);

  const slider = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.96), standMat);
  slider.position.y = -2.02;
  g.add(slider);

  return g;
}

export function OpticsThinLens3DLab({ activeTab = 'simulation' }) {
  const isDark = useIsDarkMode();
  const [mode, setMode] = useState('positions');
  const [lensType, setLensType] = useState('convex');
  const [fCm, setFCm] = useState(18);
  const [uCm, setUCm] = useState(36);
  const [muLens, setMuLens] = useState(1.5);
  const [muMed, setMuMed] = useState(1.0);
  const [f1Cm, setF1Cm] = useState(20);
  const [f2Cm, setF2Cm] = useState(30);
  const [sepDCm, setSepDCm] = useState(10);
  const [sphD, setSphD] = useState(3.0);
  const [sphH, setSphH] = useState(0.22);
  const [playing, setPlaying] = useState(true);
  const [mcqPicks, setMcqPicks] = useState({});

  const relMu = muLens / Math.max(0.5, muMed);
  const fMakerRatio = (muLens - 1) / (Math.abs(relMu - 1) < 1e-3 ? 1e-3 : relMu - 1);
  const fEffCm = Math.abs(relMu - 1) < 1e-3 ? Infinity : fCm * fMakerRatio;
  const activeFCm =
    mode === 'lens-maker'
      ? fEffCm
      : lensType === 'convex'
      ? fCm
      : -fCm;

  const isInfiniteF = !Number.isFinite(activeFCm);
  const denom = isInfiniteF ? -1 / uCm : 1 / activeFCm - 1 / uCm;
  const vCm = Math.abs(denom) < 1e-3 ? Infinity : 1 / denom;
  const mag = Number.isFinite(vCm) ? -vCm / uCm : Infinity;

  const eqInv = 1 / f1Cm + 1 / f2Cm - sepDCm / (f1Cm * f2Cm);
  const fEqCm = Math.abs(eqInv) < 1e-4 ? Infinity : 1 / eqInv;
  const pEq = eqInv * 100;

  const sphR = (sphD * sphD) / (6 * Math.max(0.02, sphH)) + sphH / 2;

  const mountRef = useRef(null);
  const threeRef = useRef(null);
  const animRef = useRef({ progress: 0, playing: true, tracks: [] });

  useEffect(() => {
    animRef.current.playing = playing;
  }, [playing]);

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

    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 90);
    camera.position.set(0.2, 1.9, 11.8);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4.0;
    controls.maxDistance = 24.0;
    controls.target.set(0.1, -0.05, 0);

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
        animRef.current.progress = (animRef.current.progress + dt * 0.34) % 1.0;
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

  useEffect(() => {
    const api = threeRef.current;
    if (!api) return;
    if (mode === 'spherometer') {
      api.camera.position.set(2.4, 2.3, 6.8);
      api.controls.target.set(0, -0.45, 0);
    } else if (mode === 'combination') {
      api.camera.position.set(0.6, 2.0, 10.6);
      api.controls.target.set(0.2, -0.1, 0);
    } else {
      api.camera.position.set(0.2, 1.85, 10.8);
      api.controls.target.set(0.2, -0.1, 0);
    }
    api.controls.update();
  }, [mode]);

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
    const labelBg = 'rgba(6,13,27,0.94)';
    const labelCol = '#f8fafc';

    root.add(createOpticalBenchFloor(isDark, -2.35, 24));

    if (mode === 'spherometer') {
      // Curved spherical glass lens surface under tripod spherometer
      const rVis = 4.6;
      const lensCap = new THREE.Mesh(
        new THREE.SphereGeometry(rVis, 36, 20, 0, Math.PI * 2, 0, 0.56),
        createPrismGlassMaterial(isSoftwareGl, 0x38bdf8, 1.52)
      );
      lensCap.position.y = -rVis + 0.12 + sphH * 1.1;
      root.add(lensCap);

      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(2.6, 2.6, 0.16, 42),
        new THREE.MeshStandardMaterial({ color: isDark ? 0x1e293b : 0x64748b, roughness: 0.45, metalness: 0.65 })
      );
      disc.position.y = -1.65;
      root.add(disc);

      // Tripod spherometer frame
      const brass = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.85 });
      const steel = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.85 });
      const legR = Math.min(2.1, sphD * 0.48);
      const plateY = 0.55;
      const tri = new THREE.Mesh(new THREE.CylinderGeometry(legR + 0.18, legR + 0.18, 0.12, 3), brass);
      tri.position.y = plateY;
      root.add(tri);

      const apexY = 0.12 + sphH * 1.1;
      const legBaseY = apexY - (rVis - Math.sqrt(Math.max(0.1, rVis * rVis - legR * legR)));

      [0, 120, 240].forEach((deg) => {
        const rad = (deg * Math.PI) / 180;
        const lx = Math.cos(rad) * legR;
        const lz = Math.sin(rad) * legR;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.03, plateY - legBaseY, 12), steel);
        leg.position.set(lx, (plateY + legBaseY) / 2, lz);
        root.add(leg);
      });

      // Central screw & circular dial scale
      const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.03, plateY - apexY + 1.0, 14), steel);
      screw.position.y = (plateY + 1.0 + apexY) / 2;
      root.add(screw);
      const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.07, 32), brass);
      dial.position.y = plateY + 0.55;
      root.add(dial);

      // Height arrow h
      addArrowSegment(root, new THREE.Vector3(0.45, legBaseY, 0), new THREE.Vector3(0.45, apexY, 0), 0.035, 0x10b981);
      spawnArrowTrack(root, tracks, [new THREE.Vector3(0.45, legBaseY, 0), new THREE.Vector3(0.45, apexY + 0.08, 0)], 0x10b981, { count: 1, scale: 0.72, speedFactor: 0.75 });
      const lH = createLabelSprite(`h = ${sphH.toFixed(2)} cm`, { bg: 'rgba(5,150,105,0.9)', color: '#fff', scale: 0.34 });
      lH.position.set(1.25, apexY + 0.12, 0.25);
      root.add(lH);
      const lR = createLabelSprite(`বক্রতার ব্যাসার্ধ R = ${sphR.toFixed(2)} cm`, { bg: 'rgba(217,119,6,0.92)', color: '#fff', scale: 0.36 });
      lR.position.set(0, 1.85, 0.2);
      root.add(lR);
    } else if (mode === 'combination') {
      root.add(createRulerOpticalBench(isDark, -2.14, 12.6));
      addDashedSegment(root, new THREE.Vector3(-6.2, 0, 0), new THREE.Vector3(6.2, 0, 0), 0xe2e8f0);

      const dVis = (sepDCm / 30) * 3.0;
      const x1 = -dVis / 2;
      const x2 = dVis / 2;

      root.add(createMountedGlassLens(x1, f1Cm > 0, 1.65, 1.5, isDark, isSoftwareGl, 0x0284c7));
      root.add(createMountedGlassLens(x2, f2Cm > 0, 1.55, 1.5, isDark, isSoftwareGl, 0x059669));

      // Parallel incoming rays bending through Lens 1 and Lens 2 to combined focus
      const fEqVis = Number.isFinite(fEqCm) ? THREE.MathUtils.clamp(fEqCm * 0.1, -5.2, 5.2) : 5.5;
      const midX = (x1 + x2) / 2;
      const focusPt = new THREE.Vector3(THREE.MathUtils.clamp(midX + fEqVis, -5.6, 5.6), 0, 0);

      [-0.85, 0.85].forEach((y0, i) => {
        const y2 = y0 * (1 - dVis / Math.max(0.8, f1Cm * 0.16));
        const p0 = new THREE.Vector3(-5.5, y0, 0);
        const p1 = new THREE.Vector3(x1, y0, 0);
        const p2 = new THREE.Vector3(x2, THREE.MathUtils.clamp(y2, -1.45, 1.45), 0);
        const p3 = Number.isFinite(fEqCm)
          ? focusPt.clone()
          : new THREE.Vector3(5.5, p2.y, 0);
        addArrowSegment(root, p0, p1, 0.036, 0xf59e0b);
        addArrowSegment(root, p1, p2, 0.036, 0x38bdf8);
        addArrowSegment(root, p2, p3, 0.038, 0x10b981);
        spawnArrowTrack(root, tracks, [p0, p1, p2, p3], 0xfbbf24, { count: 2, scale: 0.9, speedFactor: 0.78, phaseBase: i * 0.15 });
      });

      const l1 = createLabelSprite(`L₁ (f₁=${f1Cm > 0 ? '+' : ''}${f1Cm})`, { bg: 'rgba(2,132,199,0.9)', color: '#fff', scale: 0.31 });
      l1.position.set(x1, 2.02, 0.15);
      root.add(l1);
      const l2 = createLabelSprite(`L₂ (f₂=${f2Cm > 0 ? '+' : ''}${f2Cm})`, { bg: 'rgba(5,150,105,0.9)', color: '#fff', scale: 0.31 });
      l2.position.set(x2, 2.02, 0.15);
      root.add(l2);
      const lD = createLabelSprite(`ব্যবধান d = ${sepDCm} cm`, { bg: labelBg, color: labelCol, scale: 0.3 });
      lD.position.set(0, -1.35, 0.2);
      root.add(lD);
    } else {
      // Positions mode & Lens-Maker underwater mode
      root.add(createRulerOpticalBench(isDark, -2.14, 12.6));
      addDashedSegment(root, new THREE.Vector3(-6.2, 0, 0), new THREE.Vector3(6.2, 0, 0), 0xe2e8f0);

      if (mode === 'lens-maker' && muMed > 1.01) {
        const medPreset = MEDIUM_PRESETS.find((m) => Math.abs(m.mu - muMed) < 0.02) || MEDIUM_PRESETS[1];
        const tank = new THREE.Mesh(
          new THREE.BoxGeometry(10.8, 3.85, 3.6),
          new THREE.MeshPhysicalMaterial({
            color: medPreset.tint,
            transparent: true,
            opacity: isDark ? 0.18 : 0.22,
            roughness: 0.08,
            depthWrite: false,
          })
        );
        tank.position.set(0, -0.1, 0);
        root.add(tank);
        const te = new THREE.LineSegments(
          new THREE.EdgesGeometry(tank.geometry),
          new THREE.LineBasicMaterial({ color: medPreset.tint, transparent: true, opacity: 0.72 })
        );
        te.position.copy(tank.position);
        root.add(te);
      }

      const isPhysConvex = mode === 'lens-maker' ? true : lensType === 'convex';
      root.add(createMountedGlassLens(0, isPhysConvex, 1.72, muLens, isDark, isSoftwareGl));

      // Scale focal length for clear visual framing
      const fVisMag = isInfiniteF ? 8.0 : Math.min(4.0, Math.max(0.95, Math.abs(activeFCm) * 0.095));
      const fVisSigned = isInfiniteF ? 8.0 : Math.sign(activeFCm) * fVisMag;

      // Mark F and 2F on both sides
      [-fVisMag, fVisMag, -2 * fVisMag, 2 * fVisMag].forEach((fx, idx) => {
        if (Math.abs(fx) > 5.8) return;
        const tick = new THREE.Mesh(
          new THREE.CylinderGeometry(0.05, 0.05, 0.24, 10),
          new THREE.MeshBasicMaterial({ color: idx < 2 ? 0xf59e0b : 0xf43f5e })
        );
        tick.position.set(fx, 0, 0);
        root.add(tick);
        const lbl = createLabelSprite(idx < 2 ? 'F' : '2F', {
          bg: idx < 2 ? 'rgba(217,119,6,0.9)' : 'rgba(225,29,72,0.88)',
          color: '#fff',
          scale: 0.26,
        });
        lbl.position.set(fx, -0.36, 0.15);
        root.add(lbl);
      });

      // Object arrow AB
      const uVis = Math.min(4.9, Math.max(0.7, (uCm / Math.max(1, fCm)) * Math.min(2.0, fCm * 0.095)));
      const hObj = 1.08;
      const objBase = new THREE.Vector3(-uVis, 0, 0);
      const objTop = new THREE.Vector3(-uVis, hObj, 0);
      addArrowSegment(root, objBase, objTop, 0.058, 0x10b981);
      const lObj = createLabelSprite('বস্তু AB', { bg: 'rgba(5,150,105,0.92)', color: '#fff', scale: 0.3 });
      lObj.position.set(-uVis, hObj + 0.38, 0.15);
      root.add(lObj);

      const lensTop = new THREE.Vector3(0, hObj, 0);
      const O = new THREE.Vector3(0, 0, 0);

      // Ray 1: Parallel to principal axis -> refracts through F
      addArrowSegment(root, objTop, lensTop, 0.036, 0xf59e0b);
      // Ray 2: Through optical center O straight through
      addArrowSegment(root, objTop, O, 0.036, 0x38bdf8);

      if (mode === 'lens-maker' && isInfiniteF) {
        const end1 = new THREE.Vector3(4.8, hObj, 0);
        addArrowSegment(root, lensTop, end1, 0.036, 0xf59e0b);
        spawnArrowTrack(root, tracks, [objTop, lensTop, end1], 0xfbbf24, { count: 2, scale: 0.92, speedFactor: 0.85 });
      } else if (Number.isFinite(vCm)) {
        const vVis = THREE.MathUtils.clamp((vCm / uCm) * uVis, -5.2, 5.2);
        const hImg = THREE.MathUtils.clamp((-vVis / uVis) * hObj, -1.75, 1.75);
        const imgBase = new THREE.Vector3(vVis, 0, 0);
        const imgTop = new THREE.Vector3(vVis, hImg, 0);

        if (vCm > 0) {
          addArrowSegment(root, lensTop, imgTop, 0.038, 0xf59e0b);
          addArrowSegment(root, O, imgTop, 0.038, 0x38bdf8);
          addArrowSegment(root, imgBase, imgTop, 0.058, 0xf43f5e);
          spawnArrowTrack(root, tracks, [objTop, lensTop, imgTop], 0xfbbf24, { count: 2, scale: 0.94, speedFactor: 0.85 });
          spawnArrowTrack(root, tracks, [objTop, O, imgTop], 0x38bdf8, { count: 1, scale: 0.88, speedFactor: 0.85, phaseBase: 0.35 });
          const lImg = createLabelSprite("বাস্তব বিম্ব A'B'", { bg: 'rgba(225,29,72,0.92)', color: '#fff', scale: 0.3 });
          lImg.position.set(vVis, hImg - 0.38, 0.15);
          root.add(lImg);
        } else {
          // Virtual image: rays diverge forward, dashed backward to virtual image
          const dir1 = new THREE.Vector3().subVectors(lensTop, imgTop).normalize();
          const end1 = lensTop.clone().addScaledVector(dir1, 4.2);
          addArrowSegment(root, lensTop, end1, 0.038, 0xf59e0b);
          addDashedSegment(root, lensTop, imgTop, 0xf59e0b);
          spawnArrowTrack(root, tracks, [objTop, lensTop, end1], 0xfbbf24, { count: 2, scale: 0.94, speedFactor: 0.85 });

          const dir2 = new THREE.Vector3().subVectors(O, objTop).normalize();
          const end2 = O.clone().addScaledVector(dir2, 3.8);
          addArrowSegment(root, O, end2, 0.038, 0x38bdf8);
          addDashedSegment(root, O, imgTop, 0x38bdf8);
          spawnArrowTrack(root, tracks, [objTop, O, end2], 0x38bdf8, { count: 1, scale: 0.88, speedFactor: 0.85, phaseBase: 0.3 });

          addDashedSegment(root, imgBase, imgTop, 0xa855f7);
          const vTip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 12), new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0x7e22ce, emissiveIntensity: 0.5 }));
          vTip.position.copy(imgTop);
          root.add(vTip);
          const lImg = createLabelSprite("অসদ বিম্ব A'B'", { bg: 'rgba(126,34,206,0.92)', color: '#fff', scale: 0.3 });
          lImg.position.set(vVis, hImg + 0.38, 0.15);
          root.add(lImg);
        }
      } else {
        // Object at F -> emergent rays parallel to infinity
        const dir1 = new THREE.Vector3(fVisSigned, -hObj, 0).normalize();
        const end1 = lensTop.clone().addScaledVector(dir1, 4.8);
        const dir2 = new THREE.Vector3().subVectors(O, objTop).normalize();
        const end2 = O.clone().addScaledVector(dir2, 4.8);
        addArrowSegment(root, lensTop, end1, 0.038, 0xf59e0b);
        addArrowSegment(root, O, end2, 0.038, 0x38bdf8);
        spawnArrowTrack(root, tracks, [objTop, lensTop, end1], 0xfbbf24, { count: 2, scale: 0.94, speedFactor: 0.82 });
        spawnArrowTrack(root, tracks, [objTop, O, end2], 0x38bdf8, { count: 1, scale: 0.88, speedFactor: 0.82, phaseBase: 0.3 });
        const lInf = createLabelSprite('অসীমে প্রতিবিম্ব!', { bg: 'rgba(217,119,6,0.92)', color: '#fff', scale: 0.34 });
        lInf.position.set(3.2, 0.85, 0.2);
        root.add(lInf);
      }

      if (mode === 'lens-maker' && relMu < 0.999) {
        const lFlip = createLabelSprite('মাধ্যম বেশি ঘন → অপসারী আচরণ!', { bg: 'rgba(126,34,206,0.92)', color: '#fff', scale: 0.34 });
        lFlip.position.set(0, 2.25, 0.2);
        root.add(lFlip);
      }
    }

    animRef.current.tracks = tracks;
  }, [mode, lensType, fCm, uCm, muLens, muMed, relMu, activeFCm, isInfiniteF, vCm, f1Cm, f2Cm, sepDCm, fEqCm, sphD, sphH, sphR, isDark]);

  if (activeTab === 'formula') {
    return (
      <div className="space-y-4">
        <div className="glass-card rounded-2xl p-4 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">পাতলা লেন্স, লেন্স প্রস্তুতকারক ও সমবায় সূত্র</h2>
          <FormulaRenderer latex="\frac{1}{u} + \frac{1}{v} = \frac{1}{f} \qquad \frac{1}{f} = \left(\frac{\mu_L}{\mu_m} - 1\right)\left(\frac{1}{r_1} - \frac{1}{r_2}\right)" />
          <FormulaRenderer latex="\frac{1}{f_{\text{eq}}} = \frac{1}{f_1} + \frac{1}{f_2} - \frac{d}{f_1 f_2} \qquad P = \frac{1}{f(\text{m})} \qquad R = \frac{d^2}{6h} + \frac{h}{2}" />
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/10">
                  <th className="py-2 pr-2 font-bold">বস্তুর অবস্থান</th>
                  <th className="py-2 pr-2 font-bold">বিম্বের অবস্থান</th>
                  <th className="py-2 pr-2 font-bold">প্রকৃতি</th>
                  <th className="py-2 font-bold">আকার</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-slate-700 dark:text-slate-200">
                {POSITION_TABLE.map((row) => (
                  <tr key={row.pos}>
                    <td className="py-1.5 pr-2 font-semibold">{row.pos}</td>
                    <td className="py-1.5 pr-2">{row.img}</td>
                    <td className="py-1.5 pr-2">{row.nature}</td>
                    <td className="py-1.5">{row.size}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-2.5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white px-1">সমাধান করা গাণিতিক উদাহরণ</h3>
          {WORKED_EXAMPLES.map((ex) => (
            <div key={ex.title} className="glass-card rounded-2xl p-4 space-y-2">
              <div className="text-sm font-bold text-slate-900 dark:text-white">{ex.title}</div>
              <p className="text-xs text-slate-700 dark:text-slate-200">
                <RichMathText text={ex.problem} />
              </p>
              <FormulaRenderer latex={ex.latex} />
              <ul className="list-disc pl-5 text-xs space-y-1 text-slate-700 dark:text-slate-300">
                {ex.steps.map((st) => <li key={st}><RichMathText text={st} /></li>)}
              </ul>
              <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                উত্তর: <RichMathText text={ex.ans} />
              </div>
            </div>
          ))}
        </div>

        <div className="glass-card rounded-2xl p-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">কনসেপ্ট যাচাই কুইজ</h3>
          {LENS_MCQS.map((item, idx) => (
            <div key={item.q} className="rounded-xl border border-slate-200/70 p-3 dark:border-white/10 space-y-2">
              <p className="text-xs font-semibold text-slate-900 dark:text-white">
                {idx + 1}. <RichMathText text={item.q} />
              </p>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {item.opts.map((opt, oi) => {
                  const chosen = mcqPicks[idx] === oi;
                  const right = oi === item.ans;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setMcqPicks((p) => ({ ...p, [idx]: oi }))}
                      className={`rounded-lg border px-2 py-1.5 text-xs font-bold ${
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
      why: 'উত্তল লেন্সের মধ্যভাগ পুরু ও প্রান্ত সরু বলে সমান্তরাল আলোকরশ্মিকে অভিলম্বের দিকে বাঁকিয়ে একটি বিন্দুতে (ফোকাসে) মিলিত করে। পানিতে ডোবালে লেন্স ও মাধ্যমের প্রতিসরাঙ্কের পার্থক্য কমে যায়, তাই আলো কম বাঁকে এবং ফোকাস দূরত্ব প্রায় ৪ গুণ বেড়ে যায়।',
      practical: 'ল্যাবরেটরিতে স্ফেরোমিটারের সাহায্যে লেন্সের পৃষ্ঠের বক্রতার উচ্চতা h এবং তিন পায়ের দূরত্ব d মেপে বক্রতার ব্যাসার্ধ R = d²/(6h) + h/2 নির্ণয় করা হয়।',
      application: 'চশমা, ক্যামেরার জুম লেন্স, প্রজেক্টর, অণুবীক্ষণ ও দূরবীক্ষণ যন্ত্রে এক বা একাধিক লেন্সের সমবায় ব্যবহার করে পরিষ্কার ও বিবর্ধিত প্রতিবিম্ব গঠন করা হয়।',
    }[activeTab];
    return <div className="glass-card rounded-2xl p-4 text-sm leading-relaxed text-slate-700 dark:text-slate-200">{body}</div>;
  }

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

      <StickyCanvasShell title="3D পাতলা লেন্স, লেন্স প্রস্তুতকারক ও সমবায় ল্যাব">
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
          {mode === 'combination' ? (
            <>
              <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300">f₁ / f₂</div><div className="text-sm font-bold">{f1Cm} / {f2Cm} cm</div></div>
              <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">ব্যবধান (d)</div><div className="text-sm font-bold">{sepDCm} cm</div></div>
              <div className="rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300"><RichMathText text="তুল্য ফোকাস (f_eq)" /></div><div className="text-sm font-bold">{Number.isFinite(fEqCm) ? `${fEqCm.toFixed(1)} cm` : '∞'}</div></div>
              <div className="rounded-xl bg-indigo-500/10 p-2"><div className="text-[10.5px] text-indigo-800 dark:text-indigo-300">তুল্য ক্ষমতা (P)</div><div className="text-sm font-bold">{pEq > 0 ? '+' : ''}{pEq.toFixed(2)} D</div></div>
            </>
          ) : mode === 'spherometer' ? (
            <>
              <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300">পায়ের দূরত্ব (d)</div><div className="text-sm font-bold">{sphD.toFixed(2)} cm</div></div>
              <div className="rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300">মধ্যবিন্দুর উচ্চতা (h)</div><div className="text-sm font-bold">{sphH.toFixed(2)} cm</div></div>
              <div className="col-span-2 rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">বক্রতার ব্যাসার্ধ (R)</div><div className="text-sm font-bold">{sphR.toFixed(2)} cm</div></div>
            </>
          ) : (
            <>
              <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">বস্তু (u)</div><div className="text-sm font-bold">{uCm.toFixed(1)} cm</div></div>
              <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300">কার্যকর ফোকাস (f)</div><div className="text-sm font-bold">{isInfiniteF ? '∞' : `${activeFCm.toFixed(1)} cm`}</div></div>
              <div className="rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300">বিম্ব (v)</div><div className="text-sm font-bold">{Number.isFinite(vCm) ? `${vCm.toFixed(1)} cm` : '∞'}</div></div>
              <div className="rounded-xl bg-indigo-500/10 p-2"><div className="text-[10.5px] text-indigo-800 dark:text-indigo-300">বিবর্ধন (m)</div><div className="text-sm font-bold">{Number.isFinite(mag) ? `${mag.toFixed(2)}×` : '∞'}</div></div>
            </>
          )}
        </div>
      </StickyCanvasShell>

      <div className="glass-card rounded-2xl p-3.5 space-y-3">
        {mode === 'positions' && (
          <>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => setLensType('convex')} className={`rounded-lg px-2.5 py-1 text-xs font-bold ${lensType === 'convex' ? 'bg-sky-600 text-white' : 'glass-pill'}`}>উত্তল লেন্স</button>
              <button type="button" onClick={() => setLensType('concave')} className={`rounded-lg px-2.5 py-1 text-xs font-bold ${lensType === 'concave' ? 'bg-purple-600 text-white' : 'glass-pill'}`}>অবতল লেন্স</button>
            </div>
            {lensType === 'convex' && (
              <div className="flex flex-wrap gap-1.5">
                {CONVEX_PRESETS.map((p) => (
                  <button key={p.id} type="button" onClick={() => setUCm(Number((p.uRatio * fCm).toFixed(1)))} className="glass-pill rounded-lg px-2.5 py-1 text-[11px] font-bold hover:bg-white dark:hover:bg-slate-800">
                    {p.label}
                  </button>
                ))}
              </div>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs font-bold">
              <label>বস্তুর দূরত্ব u: {uCm.toFixed(1)} cm<input type="range" min={6} max={90} step={0.5} value={uCm} onChange={(e) => setUCm(Number(e.target.value))} className="w-full accent-emerald-600" /></label>
              <label>ফোকাস দূরত্ব f: {fCm} cm<input type="range" min={10} max={30} step={1} value={fCm} onChange={(e) => setFCm(Number(e.target.value))} className="w-full accent-sky-600" /></label>
            </div>
          </>
        )}

        {mode === 'lens-maker' && (
          <>
            <div className="flex flex-wrap gap-1.5">
              {MEDIUM_PRESETS.map((m) => (
                <button key={m.label} type="button" onClick={() => setMuMed(m.mu)} className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${Math.abs(muMed - m.mu) < 0.02 ? 'bg-cyan-600 text-white' : 'glass-pill'}`}>
                  {m.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs font-bold">
              <label><RichMathText text={`লেন্সের μ_L: ${muLens.toFixed(2)}`} /><input type="range" min={1.3} max={1.9} step={0.01} value={muLens} onChange={(e) => setMuLens(Number(e.target.value))} className="w-full accent-indigo-600" /></label>
              <label><RichMathText text={`মাধ্যমের μ_m: ${muMed.toFixed(2)}`} /><input type="range" min={1.0} max={1.8} step={0.01} value={muMed} onChange={(e) => setMuMed(Number(e.target.value))} className="w-full accent-cyan-600" /></label>
              <label>বস্তুর দূরত্ব u: {uCm.toFixed(1)} cm<input type="range" min={10} max={85} step={1} value={uCm} onChange={(e) => setUCm(Number(e.target.value))} className="w-full accent-emerald-600" /></label>
            </div>
          </>
        )}

        {mode === 'combination' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs font-bold">
            <label>১ম লেন্স f₁: {f1Cm} cm<input type="range" min={10} max={50} value={f1Cm} onChange={(e) => setF1Cm(Number(e.target.value))} className="w-full accent-sky-600" /></label>
            <label>২য় লেন্স f₂: {f2Cm} cm<input type="range" min={-40} max={50} value={f2Cm === 0 ? 10 : f2Cm} onChange={(e) => setF2Cm(Number(e.target.value) || 10)} className="w-full accent-emerald-600" /></label>
            <label>ব্যবধান d: {sepDCm} cm<input type="range" min={0} max={35} value={sepDCm} onChange={(e) => setSepDCm(Number(e.target.value))} className="w-full accent-amber-500" /></label>
          </div>
        )}

        {mode === 'spherometer' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs font-bold">
            <label>তিন পায়ের দূরত্ব d: {sphD.toFixed(2)} cm<input type="range" min={1.5} max={4.5} step={0.1} value={sphD} onChange={(e) => setSphD(Number(e.target.value))} className="w-full accent-sky-600" /></label>
            <label>মধ্যবিন্দুর উচ্চতা h: {sphH.toFixed(2)} cm<input type="range" min={0.05} max={0.6} step={0.01} value={sphH} onChange={(e) => setSphH(Number(e.target.value))} className="w-full accent-emerald-600" /></label>
          </div>
        )}

        <button
          type="button"
          onClick={() => { setLensType('convex'); setFCm(18); setUCm(36); setMuLens(1.5); setMuMed(1.0); setF1Cm(20); setF2Cm(30); setSepDCm(10); setSphD(3.0); setSphH(0.22); }}
          className="glass-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold"
        >
          <RotateCcw className="h-3.5 w-3.5" /> রিসেট
        </button>
      </div>
    </div>
  );
}
