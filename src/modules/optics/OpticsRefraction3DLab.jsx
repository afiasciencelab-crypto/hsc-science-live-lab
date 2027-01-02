import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CheckCircle2, Pause, Play, RotateCcw } from 'lucide-react';
import { FormulaRenderer } from '../../components/FormulaRenderer';
import { RichMathText } from '../../components/RichMathText';
import { StickyCanvasShell } from '../../components/StickyCanvasShell';
import {
  DEG,
  OPTICS_DARKROOM,
  RAD,
  addAngleArc,
  addArrowSegment,
  addDashedSegment,
  addStudioLighting,
  buildPrismStand,
  configureOpticalRenderer,
  createHitGlowSpot,
  createLabelSprite,
  createLaserEmitter,
  createOpticalBenchFloor,
  createPrismGlassMaterial,
  createProtractorArc,
  detectSoftwareGl,
  disposeObject,
  scheduleAfterDraw,
  setupStudioEnvironment,
  spawnArrowTrack,
  updateArrowTrack,
  useIsDarkMode,
} from './optics3DUtils';

const LAB_MODES = [
  { id: 'snell-slab', label: 'স্নেল সূত্র ও পার্শ্ব সরণ' },
  { id: 'optical-fiber', label: 'অপটিক্যাল ফাইবার (TIR)' },
  { id: 'mirage', label: 'মরীচিকা (বায়ুমণ্ডলীয় স্তর)' },
  { id: 'tir-prism', label: '৯০°/১৮০° প্রিজম ও হীরা' },
];

const TIR_SUMMARY_TABLE = [
  { app: 'অপটিক্যাল ফাইবার', cond: 'μ_core > μ_clad এবং θ_in ≤ θ_accept', formula: 'NA = √(μ₁² − μ₂²)' },
  { app: 'মরুভূমি/রাস্তার মরীচিকা', cond: 'ভূপৃষ্ঠে উষ্ণ বায়ু হালকা, ওপরে শীতল ঘন', formula: 'i > θ_c ⇒ ঊর্ধ্বমুখী প্রতিফলন' },
  { app: '৯০° / ১৮০° প্রিজম (বাইনোকুলার)', cond: 'কাচে θ_c ≈ 41.8° এবং আপতন 45° > θ_c', formula: 'শতভাগ প্রতিফলন (ক্ষয়হীন)' },
  { app: 'হীরার অসাধারণ ঔজ্জ্বল্য', cond: 'হীরার μ = 2.42 ⇒ θ_c = 24.4° (অতি ক্ষুদ্র)', formula: 'sin θ_c = 1 / 2.42' },
];

const WORKED_EXAMPLES = [
  {
    title: 'অপটিক্যাল ফাইবারের সাংখ্যিক উন্মেষ (NA) ও গ্রহণ কোণ',
    problem: 'একটি অপটিক্যাল ফাইবারের কোরের প্রতিসরাঙ্ক 1.54 এবং ক্ল্যাডিংয়ের প্রতিসরাঙ্ক 1.48। ফাইবারটির সর্বোচ্চ গ্রহণ কোণ (Acceptance Angle) কত?',
    latex: '\\text{NA} = \\sqrt{\\mu_1^2 - \\mu_2^2} = \\sqrt{1.54^2 - 1.48^2} = \\sqrt{0.1812} = 0.4257 \\implies \\theta_a = \\sin^{-1}(0.4257) = 25.2^\\circ',
    steps: [
      'সাংখ্যিক উন্মেষ NA = √(μ_core² − μ_clad²) = √(2.3716 − 2.1904) = 0.4257।',
      'বায়ু থেকে প্রবেশ করলে sin θ_a = NA = 0.4257।',
      'অতএব সর্বোচ্চ গ্রহণ কোণ θ_a = 25.2° (মোট শঙ্কু কোণ 2θ_a = 50.4°)।',
    ],
    ans: 'NA = 0.426, গ্রহণ কোণ θ_a = 25.2°',
  },
  {
    title: 'কাচ ফলকে (Glass Slab) আলোকরশ্মির পার্শ্ব সরণ',
    problem: '5 cm পুরু একটি সমান্তরাল কাচ ফলকের (μ = 1.5) ওপর বায়ু থেকে 45° কোণে আলো আপতিত হলে পার্শ্ব সরণ d নির্ণয় করো।',
    latex: '\\sin r = \\frac{\\sin 45^\\circ}{1.5} \\implies r = 28.13^\\circ, \\qquad d = \\frac{t\\sin(i - r)}{\\cos r} = \\frac{5\\sin 16.87^\\circ}{\\cos 28.13^\\circ} = 1.65\\text{ cm}',
    steps: [
      'স্নেলের সূত্র থেকে প্রতিসরণ কোণ r = sin⁻¹(0.7071 / 1.5) = 28.13°।',
      'বিচ্যুতি কোণ (i − r) = 45° − 28.13° = 16.87°।',
      'পার্শ্ব সরণ d = 5 × sin(16.87°) / cos(28.13°) = 1.65 cm।',
    ],
    ans: 'd ≈ 1.65 cm',
  },
  {
    title: 'হীরার সংকট কোণ ও সমকোণী প্রিজমে রশ্মির পথ ঘূর্ণন',
    problem: 'হীরার প্রতিসরাঙ্ক 2.42 হলে এর সংকট কোণ কত? আর 45°-90°-45° কাচ প্রিজম (μ = 1.5) কেন দর্পণের চেয়ে উত্তম?',
    latex: '\\theta_c(\\text{diamond}) = \\sin^{-1}\\!\\left(\\frac{1}{2.42}\\right) = 24.4^\\circ, \\qquad \\theta_c(\\text{glass}) = \\sin^{-1}\\!\\left(\\frac{1}{1.5}\\right) = 41.8^\\circ',
    steps: [
      'হীরার সংকট কোণ মাত্র 24.4° হওয়ায় ভেতরে ঢোকা আলো বহুবার TIR ঘটিয়ে ঝলমল করে।',
      'কাচের সংকট কোণ 41.8° < 45°; তাই সমকোণী সমদ্বিবাহু প্রিজমে 45° কোণে আপতিত রশ্মি ১০০% প্রতিফলিত হয়, যেখানে সাধারণ আয়নায় ~১০% আলো শোষিত হয়।',
    ],
    ans: 'হীরার θ_c = 24.4°; প্রিজমে ১০০% প্রতিফলন ঘটে',
  },
];

const TIR_MCQS = [
  {
    q: 'অপটিক্যাল ফাইবারে আলোক সংকেত কোন ভৌত ঘটনার মাধ্যমে পরিবাহিত হয়?',
    opts: ['ব্যতিচার', 'পূর্ণ অভ্যন্তরীণ প্রতিফলন', 'সমবর্তন', 'বিচ্ছুরণ'],
    ans: 1,
    exp: 'ফাইবারের ভেতরের কোর ঘন (বেশি μ) ও বাইরের ক্ল্যাডিং হালকা (কম μ) হওয়ায় বারবার পূর্ণ অভ্যন্তরীণ প্রতিফলন ঘটে।',
  },
  {
    q: 'সমান্তরাল কাচ ফলকের মধ্য দিয়ে আলো অতিক্রম করলে আপতিত ও নির্গত রশ্মির মধ্যবর্তী কৌণিক বিচ্যুতি কত?',
    opts: ['i − r', '0° (সমান্তরাল থাকে)', '90°', '2i'],
    ans: 1,
    exp: 'দুটি বিপরীত সমান্তরাল তলে সমান ও বিপরীত কোণে প্রতিসরণ ঘটে, তাই নির্গত রশ্মি আপতিত রশ্মির সমান্তরাল থাকে (শুধু পার্শ্ব সরণ হয়)।',
  },
  {
    q: 'গ্রীষ্মের দুপুরে পাকা রাস্তায় মরীচিকা দেখা যাওয়ার কারণ কী?',
    opts: ['বাতাসে আর্দ্রতা', 'রাস্তার কাছের উষ্ণ বায়ু হালকা ও উপরের শীতল বায়ু ঘন হওয়া', 'আলোর অপবর্তন', 'পানির বাষ্পীভবন'],
    ans: 1,
    exp: 'তপ্ত রাস্তার কাছের বায়ু হালকা (কম μ) হওয়ায় ওপর থেকে আসা আলো ক্রমে অভিলম্ব থেকে দূরে সরে শেষে পূর্ণ অভ্যন্তরীণ প্রতিফলন ঘটায়।',
  },
  {
    q: 'বাইনোকুলার ও পেরিস্কোপে সাধারণ আয়নার পরিবর্তে 45°-90°-45° প্রিজম ব্যবহার করা হয় কেন?',
    opts: ['দাম কম বলে', 'পূর্ণ অভ্যন্তরীণ প্রতিফলনে আলোর কোনো অপচয় হয় না ও দ্বৈত বিম্ব হয় না', 'রঙ বদলানোর জন্য', 'ওজন বেশি বলে'],
    ans: 1,
    exp: 'দর্পণে রুপার প্রলেপ নষ্ট হতে পারে এবং প্রায় ১০% আলো শোষিত হয়; কিন্তু TIR প্রিজম প্রায় ১০০% আলো প্রতিফলিত করে।',
  },
  {
    q: 'যদি অপটিক্যাল ফাইবারের কোরের μ₁ = 1.50 ও ক্ল্যাডিংয়ের μ₂ = 1.40 হয়, তবে ফাইবারের ভিতরের সংকট কোণ θ_c কত?',
    opts: ['41.8°', '48.6°', '69.0°', '24.4°'],
    ans: 2,
    exp: 'sin θ_c = μ₂ / μ₁ = 1.40 / 1.50 = 0.9333 ⇒ θ_c = sin⁻¹(0.9333) ≈ 69.0°।',
  },
];

export function OpticsRefraction3DLab({ activeTab = 'simulation' }) {
  const isDark = useIsDarkMode();
  const [mode, setMode] = useState('snell-slab');

  // Snell & Slab controls
  const [slabMode, setSlabMode] = useState(true);
  const [mu1, setMu1] = useState(1.0);
  const [mu2, setMu2] = useState(1.52);
  const [theta1, setTheta1] = useState(45);
  const [slabThickCm, setSlabThickCm] = useState(4.5);

  // Optical Fiber controls
  const [muCore, setMuCore] = useState(1.56);
  const [muClad, setMuClad] = useState(1.42);
  const [fiberAngle, setFiberAngle] = useState(22);

  // Mirage controls
  const [heatLevel, setHeatLevel] = useState(75);

  // TIR Prism submode
  const [tirSub, setTirSub] = useState('90deg'); // '90deg' | '180deg' | 'diamond'

  const [playing, setPlaying] = useState(true);
  const [mcqPicks, setMcqPicks] = useState({});

  const mountRef = useRef(null);
  const threeRef = useRef(null);
  const animRef = useRef({ progress: 0, playing: true, tracks: [] });

  useEffect(() => {
    animRef.current.playing = playing;
  }, [playing]);

  // Physics calculations
  const sinR = (mu1 * Math.sin(theta1 * DEG)) / Math.max(1.0, mu2);
  const isTirSnell = Math.abs(sinR) > 1;
  const rDeg = isTirSnell ? 90 : Math.asin(sinR) * RAD;
  const latShiftCm = isTirSnell ? 0 : (slabThickCm * Math.sin((theta1 - rDeg) * DEG)) / Math.max(0.05, Math.cos(rDeg * DEG));
  const critAngleSnell = mu1 > mu2 ? Math.asin(mu2 / mu1) * RAD : null;

  const safeClad = Math.min(muCore - 0.04, muClad);
  const fiberNA = Math.sqrt(Math.max(0.01, muCore * muCore - safeClad * safeClad));
  const fiberAcceptDeg = Math.asin(Math.min(1, fiberNA)) * RAD;
  const fiberCritDeg = Math.asin(safeClad / muCore) * RAD;
  const isFiberGuided = fiberAngle <= fiberAcceptDeg;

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
    camera.position.set(0.2, 2.05, 11.4);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4.0;
    controls.maxDistance = 24.0;
    controls.target.set(0.0, 0.0, 0);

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

  // Rebuild 3D geometry & optical paths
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
    const C = OPTICS_DARKROOM;

    root.add(createOpticalBenchFloor(isDark, -2.38, 24));

    // =========================================================
    // MODE 1: SNELL'S LAW & PARALLEL GLASS SLAB
    // =========================================================
    if (mode === 'snell-slab') {
      const glassMat = createPrismGlassMaterial(isSoftwareGl, 0x0284c7, Math.max(1.05, mu2));
      if (slabMode) {
        const thickVis = 1.15 + (slabThickCm - 2) * 0.14;
        const slab = new THREE.Mesh(new THREE.BoxGeometry(7.6, thickVis, 3.0), glassMat);
        slab.position.set(0, -0.25, 0);
        root.add(slab);
        const edges = new THREE.LineSegments(
          new THREE.EdgesGeometry(slab.geometry),
          new THREE.LineBasicMaterial({ color: 0x38bdf8, toneMapped: false, fog: false })
        );
        edges.position.copy(slab.position);
        root.add(edges);

        const topY = -0.25 + thickVis / 2;
        const botY = -0.25 - thickVis / 2;
        const t1 = theta1 * DEG;
        const sinT2 = (mu1 * Math.sin(t1)) / mu2;
        const t2 = Math.abs(sinT2) <= 1 ? Math.asin(sinT2) : Math.PI / 2;
        const x1 = -1.2;
        const x2 = x1 + thickVis * Math.tan(t2);

        const P = new THREE.Vector3(x1 - 2.3 * Math.sin(t1), topY + 2.3 * Math.cos(t1), 0);
        const Q = new THREE.Vector3(x1, topY, 0);
        const R = new THREE.Vector3(x2, botY, 0);
        const S = new THREE.Vector3(x2 + 2.1 * Math.sin(t1), botY - 2.1 * Math.cos(t1), 0);

        const prot = createProtractorArc(1.5, true, -0.05);
        prot.position.set(x1, topY, -0.05);
        root.add(prot);

        root.add(createLaserEmitter(P, Q, C.incident));
        const hs1 = createHitGlowSpot(C.incident, 0.14);
        hs1.position.copy(Q);
        root.add(hs1);
        const hs2 = createHitGlowSpot(C.refracted, 0.14);
        hs2.position.copy(R);
        root.add(hs2);

        addArrowSegment(root, P, Q, 0.044, C.incident);
        addArrowSegment(root, Q, R, 0.044, C.refracted);
        addArrowSegment(root, R, S, 0.044, C.emergent);
        spawnArrowTrack(root, tracks, [P, Q, R, S], C.incident, { count: 2, scale: 0.96, speedFactor: 0.88 });

        // Undeviated dashed path + normals + lateral shift span
        const extEnd = new THREE.Vector3(x1 + 3.2 * Math.sin(t1), topY - 3.2 * Math.cos(t1), 0);
        addDashedSegment(root, Q, extEnd, C.danger, 0.14, 0.09, 0.85);
        addDashedSegment(root, new THREE.Vector3(x1, topY + 1.8, 0), new THREE.Vector3(x1, topY - 1.5, 0), C.normal);
        addDashedSegment(root, new THREE.Vector3(x2, botY + 1.5, 0), new THREE.Vector3(x2, botY - 1.6, 0), C.normal);

        const lShift = createLabelSprite(`পার্শ্ব সরণ d = ${latShiftCm.toFixed(2)} cm`, {
          color: '#fda4af',
          border: 'rgba(251,113,133,0.82)',
          scale: 0.36,
        });
        lShift.position.set(x2 + 1.85, botY - 0.95, 0.25);
        root.add(lShift);

        const lSlab = createLabelSprite(`সমান্তরাল কাচ ফলক (t = ${slabThickCm.toFixed(1)} cm)`, {
          color: '#bae6fd',
          border: 'rgba(56,189,248,0.8)',
          scale: 0.36,
        });
        lSlab.position.set(2.35, -0.25, 1.55);
        root.add(lSlab);
      } else {
        // Single boundary Snell & TIR
        const lower = new THREE.Mesh(new THREE.BoxGeometry(8.6, 2.2, 3.8), glassMat);
        lower.position.set(0, -1.1, 0);
        root.add(lower);
        const edges = new THREE.LineSegments(
          new THREE.EdgesGeometry(lower.geometry),
          new THREE.LineBasicMaterial({ color: 0x38bdf8, toneMapped: false, fog: false })
        );
        edges.position.copy(lower.position);
        root.add(edges);

        root.add(createProtractorArc(2.05, true, -0.05));
        const O = new THREE.Vector3(0, 0, 0);
        addDashedSegment(root, new THREE.Vector3(0, 2.75, 0), new THREE.Vector3(0, -2.25, 0), C.normal);
        root.add(createHitGlowSpot(C.incident, 0.16));

        const t1 = theta1 * DEG;
        const P = new THREE.Vector3(-2.7 * Math.sin(t1), 2.7 * Math.cos(t1), 0);
        root.add(createLaserEmitter(P, O, C.incident));
        addArrowSegment(root, P, O, 0.048, C.incident);
        addAngleArc(root, O, new THREE.Vector3(0, 1, 0), P.clone().normalize(), 0.88, C.incident);

        if (isTirSnell) {
          const R = new THREE.Vector3(2.7 * Math.sin(t1), 2.7 * Math.cos(t1), 0);
          addArrowSegment(root, O, R, 0.048, C.danger);
          spawnArrowTrack(root, tracks, [P, O, R], C.danger, { count: 2, scale: 1.0, speedFactor: 0.9 });
          addAngleArc(root, O, new THREE.Vector3(0, 1, 0), R.clone().normalize(), 0.92, C.danger);
          const lbl = createLabelSprite('পূর্ণ অভ্যন্তরীণ প্রতিফলন (TIR)!', { color: '#fecdd3', border: 'rgba(251,113,133,0.9)', scale: 0.38 });
          lbl.position.set(1.85, 2.25, 0.25);
          root.add(lbl);
        } else {
          const t2 = rDeg * DEG;
          const R = new THREE.Vector3(2.35 * Math.sin(t2), -2.35 * Math.cos(t2), 0);
          addArrowSegment(root, O, R, 0.048, C.emergent);
          spawnArrowTrack(root, tracks, [P, O, R], C.incident, { count: 2, scale: 1.0, speedFactor: 0.9 });
          addAngleArc(root, O, new THREE.Vector3(0, -1, 0), R.clone().normalize(), 0.88, C.emergent);
          const lr = createLabelSprite(`r = ${rDeg.toFixed(1)}°`, { color: '#d1fae5', border: 'rgba(52,211,153,0.9)', scale: 0.38 });
          lr.position.set(Math.max(0.85, 1.35 * Math.sin(t2 * 0.7)), -1.18, 0.25);
          root.add(lr);
        }
      }
    }

    // =========================================================
    // MODE 2: OPTICAL FIBER WAVEGUIDE (CORE + CLADDING + TIR BOUNCES)
    // =========================================================
    else if (mode === 'optical-fiber') {
      const fLen = 7.4;
      const coreR = 0.82;
      const cladR = 1.28;
      const fiberX0 = -2.2;
      const fiberX1 = fiberX0 + fLen;
      const midX = (fiberX0 + fiberX1) / 2;

      // Cutaway Cladding back shell + Core back shell
      const cladGeom = new THREE.CylinderGeometry(cladR, cladR, fLen, 32, 1, true, Math.PI * 0.55, Math.PI * 0.9);
      cladGeom.rotateZ(Math.PI / 2);
      const cladMesh = new THREE.Mesh(
        cladGeom,
        createPrismGlassMaterial(isSoftwareGl, 0x0f766e, safeClad)
      );
      cladMesh.position.set(midX, 0, 0);
      root.add(cladMesh);

      const coreGeom = new THREE.CylinderGeometry(coreR, coreR, fLen, 32, 1, true, Math.PI * 0.55, Math.PI * 0.9);
      coreGeom.rotateZ(Math.PI / 2);
      const coreMesh = new THREE.Mesh(
        coreGeom,
        createPrismGlassMaterial(isSoftwareGl, 0x38bdf8, muCore)
      );
      coreMesh.position.set(midX, 0, 0);
      root.add(coreMesh);

      // Glowing core & cladding cutaway boundary lines
      [-1, 1].forEach((s) => {
        addArrowSegment(root, new THREE.Vector3(fiberX0, s * coreR, 0), new THREE.Vector3(fiberX1, s * coreR, 0), 0.018, 0x38bdf8);
        addDashedSegment(root, new THREE.Vector3(fiberX0, s * cladR, 0), new THREE.Vector3(fiberX1, s * cladR, 0), 0x2dd4bf, 0.16, 0.08, 0.78);
      });
      addDashedSegment(root, new THREE.Vector3(-5.3, 0, 0), new THREE.Vector3(fiberX1 + 0.6, 0, 0), C.normal, 0.14, 0.1, 0.68);

      // Incident beam hitting entry face (fiberX0, 0, 0)
      const entry = new THREE.Vector3(fiberX0, 0, 0);
      const inRad = fiberAngle * DEG;
      const P = new THREE.Vector3(fiberX0 - 2.4 * Math.cos(inRad), -2.4 * Math.sin(inRad), 0);
      root.add(createLaserEmitter(P, entry, C.incident));
      addArrowSegment(root, P, entry, 0.044, C.incident);
      addAngleArc(root, entry, new THREE.Vector3(-1, 0, 0), P.clone().sub(entry).normalize(), 0.95, C.incident);

      // Refracted inside core at angle alpha = asin(sin(fiberAngle)/muCore)
      const sinAlpha = Math.sin(inRad) / muCore;
      const alpha = Math.asin(Math.min(0.99, sinAlpha));
      const slope = Math.tan(Math.max(0.06, alpha));

      const pts = [P, entry];
      if (isFiberGuided) {
        let curX = fiberX0;
        let curY = 0;
        let dirY = 1;
        while (curX < fiberX1 - 0.1) {
          const targetY = dirY * coreR;
          const dx = Math.abs(targetY - curY) / slope;
          if (curX + dx >= fiberX1) {
            const endY = curY + dirY * (fiberX1 - curX) * slope;
            const endPt = new THREE.Vector3(fiberX1, endY, 0);
            addArrowSegment(root, new THREE.Vector3(curX, curY, 0), endPt, 0.042, C.emergent);
            pts.push(endPt);
            break;
          }
          const hitPt = new THREE.Vector3(curX + dx, targetY, 0);
          addArrowSegment(root, new THREE.Vector3(curX, curY, 0), hitPt, 0.042, C.emergent);
          const hs = createHitGlowSpot(0x4ade80, 0.11);
          hs.position.copy(hitPt);
          root.add(hs);
          pts.push(hitPt);
          curX += dx;
          curY = targetY;
          dirY *= -1;
        }
        const exitPt = pts[pts.length - 1];
        const outDir = new THREE.Vector3(Math.cos(inRad), Math.sin(inRad) * (pts.length % 2 === 0 ? 1 : -1), 0).normalize();
        const finalOut = exitPt.clone().addScaledVector(outDir, 1.45);
        addArrowSegment(root, exitPt, finalOut, 0.042, C.incident);
        pts.push(finalOut);
        spawnArrowTrack(root, tracks, pts, C.emergent, { count: 3, scale: 0.96, speedFactor: 0.72 });
      } else {
        // Angle exceeds acceptance cone -> leaks out into cladding!
        const dxHit = coreR / slope;
        const hitCore = new THREE.Vector3(Math.min(fiberX1 - 0.5, fiberX0 + dxHit), coreR, 0);
        const leakOut = new THREE.Vector3(hitCore.x + 1.9, cladR + 0.95, 0);
        addArrowSegment(root, entry, hitCore, 0.042, C.danger);
        addArrowSegment(root, hitCore, leakOut, 0.042, C.danger);
        spawnArrowTrack(root, tracks, [P, entry, hitCore, leakOut], C.danger, { count: 2, scale: 0.96, speedFactor: 0.85 });
      }

      const lCore = createLabelSprite(`কোর μ₁ = ${muCore.toFixed(2)}`, { color: '#bae6fd', border: 'rgba(56,189,248,0.8)', scale: 0.34 });
      lCore.position.set(midX, 0.28, 0.95);
      root.add(lCore);
      const lClad = createLabelSprite(`ক্ল্যাডিং μ₂ = ${safeClad.toFixed(2)}`, { color: '#99f6e4', border: 'rgba(45,212,191,0.8)', scale: 0.34 });
      lClad.position.set(midX, cladR + 0.45, 0.2);
      root.add(lClad);
      const lStat = createLabelSprite(
        isFiberGuided ? `সফল TIR! (গ্রহণ কোণ ≤ ${fiberAcceptDeg.toFixed(1)}°)` : `লিকেজ! (${fiberAngle}° > ${fiberAcceptDeg.toFixed(1)}°)`,
        {
          color: isFiberGuided ? '#86efac' : '#fda4af',
          border: isFiberGuided ? 'rgba(74,222,128,0.85)' : 'rgba(251,113,133,0.85)',
          scale: 0.36,
        }
      );
      lStat.position.set(-2.2, 2.05, 0.15);
      root.add(lStat);
    }

    // =========================================================
    // MODE 3: MIRAGE (তপ্ত রাস্তা / মরুভূমির মরীচিকা)
    // =========================================================
    else if (mode === 'mirage') {
      // Hot dark road / desert surface
      const road = new THREE.Mesh(
        new THREE.BoxGeometry(11.6, 0.22, 4.2),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: 0x991b1b, emissiveIntensity: (heatLevel / 100) * 0.22, roughness: 0.8 })
      );
      road.position.set(0, -1.78, 0);
      root.add(road);

      // 3 translucent atmospheric refractive layers above road (cool dense at top -> hot light near ground)
      [
        { y: -1.35, h: 0.62, col: 0xf97316, op: 0.16 },
        { y: -0.68, h: 0.68, col: 0xf59e0b, op: 0.10 },
        { y: 0.05, h: 0.75, col: 0x38bdf8, op: 0.08 },
      ].forEach((lyr) => {
        const box = new THREE.Mesh(
          new THREE.PlaneGeometry(11.2, lyr.h),
          new THREE.MeshBasicMaterial({ color: lyr.col, transparent: true, opacity: lyr.op, side: THREE.DoubleSide, depthWrite: false, toneMapped: false, fog: false })
        );
        box.position.set(0, lyr.y, -0.05);
        root.add(box);
      });

      // Stylized Palm Tree / Object on Left
      const treeX = -4.05;
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.14, 2.75, 14),
        new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 })
      );
      trunk.position.set(treeX, -0.35, 0);
      root.add(trunk);
      const crown = new THREE.Mesh(
        new THREE.ConeGeometry(0.75, 0.65, 12),
        new THREE.MeshStandardMaterial({ color: 0x16a34a, emissive: 0x15803d, emissiveIntensity: 0.35 })
      );
      crown.position.set(treeX, 1.15, 0);
      root.add(crown);

      const lTree = createLabelSprite('দূরবর্তী গাছ (বস্তু)', { color: '#86efac', border: 'rgba(74,222,128,0.8)', scale: 0.34 });
      lTree.position.set(treeX, 1.92, 0.15);
      root.add(lTree);

      // Curved downward-bending light ray undergoing TIR near hot road -> up to observer eye on right!
      const eyePt = new THREE.Vector3(4.1, 0.72, 0);
      const bendScale = 0.55 + (heatLevel / 100) * 0.45;
      const bounceY = -1.62 + (1 - bendScale) * 0.42;
      const curvePts = [
        new THREE.Vector3(treeX, 1.15, 0),
        new THREE.Vector3(-2.4, 0.25, 0),
        new THREE.Vector3(-0.85, -0.82, 0),
        new THREE.Vector3(0.45, bounceY, 0),
        new THREE.Vector3(2.15, -0.62, 0),
        eyePt,
      ];

      for (let i = 0; i < curvePts.length - 1; i++) {
        addArrowSegment(root, curvePts[i], curvePts[i + 1], 0.036, i < 3 ? C.incident : C.emergent);
      }
      spawnArrowTrack(root, tracks, curvePts, C.incident, { count: 2, scale: 0.96, speedFactor: 0.85 });

      const hsBounce = createHitGlowSpot(0xfacc15, 0.16);
      hsBounce.position.set(0.45, bounceY, 0.02);
      root.add(hsBounce);

      // Virtual inverted reflection perceived by observer along straight backward tangent!
      const virtTreePt = new THREE.Vector3(treeX, -2.18, 0);
      addDashedSegment(root, new THREE.Vector3(0.45, bounceY, 0), virtTreePt, C.violet, 0.13, 0.09, 0.9);
      const lMirage = createLabelSprite('মাটিতে উল্টো জলের মরীচিকা (অসদ বিম্ব)', {
        color: '#e9d5ff',
        border: 'rgba(192,132,252,0.85)',
        scale: 0.35,
      });
      lMirage.position.set(-1.35, -2.15, 0.2);
      root.add(lMirage);

      const lObs = createLabelSprite('পর্যবেক্ষকের চোখ', { color: '#7dd3fc', border: 'rgba(56,189,248,0.8)', scale: 0.34 });
      lObs.position.set(4.1, 1.38, 0.15);
      root.add(lObs);

      const lGrad = createLabelSprite('উষ্ণ হালকা বায়ু (কম μ) → ঊর্ধ্বমুখী TIR', { color: '#fdba74', border: 'rgba(249,115,22,0.82)', scale: 0.34 });
      lGrad.position.set(1.65, -1.35, 0.2);
      root.add(lGrad);
    }

    // =========================================================
    // MODE 4: 90° / 180° TIR PRISM & DIAMOND BRILLIANCE
    // =========================================================
    else if (mode === 'tir-prism') {
      const glassMat = createPrismGlassMaterial(isSoftwareGl, tirSub === 'diamond' ? 0xe0f2fe : 0x0ea5e9, tirSub === 'diamond' ? 2.42 : 1.5);

      if (tirSub === '90deg') {
        // Right-angle 45-90-45 prism turning horizontal beam by 90° down!
        const s = 3.0;
        const shape = new THREE.Shape();
        shape.moveTo(-1.5, -1.2);
        shape.lineTo(1.5, -1.2);
        shape.lineTo(-1.5, -1.2 + s);
        shape.closePath();

        const geom = new THREE.ExtrudeGeometry(shape, { depth: 2.2, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03 });
        geom.translate(0, 0, -1.1);
        root.add(new THREE.Mesh(geom, glassMat));
        root.add(new THREE.LineSegments(new THREE.EdgesGeometry(geom), new THREE.LineBasicMaterial({ color: 0x38bdf8, toneMapped: false, fog: false })));
        buildPrismStand(root, -1.2, 2.8, 2.0, true);

        const pStart = new THREE.Vector3(-4.4, 0.3, 0);
        const pEntry = new THREE.Vector3(-1.5, 0.3, 0);
        const pHyp = new THREE.Vector3(0.0, 0.3, 0); // lies on hypotenuse y = -x + 0.3? Wait: (-1.5, 1.8) to (1.5, -1.2) => x + y = 0.3! So at y = 0.3, x = 0.0!
        const pBot = new THREE.Vector3(0.0, -1.2, 0);
        const pEnd = new THREE.Vector3(0.0, -2.35, 0);

        root.add(createLaserEmitter(pStart, pEntry, C.incident));
        addArrowSegment(root, pStart, pEntry, 0.044, C.incident);
        addArrowSegment(root, pEntry, pHyp, 0.044, C.refracted);
        addArrowSegment(root, pHyp, pBot, 0.044, C.emergent);
        addArrowSegment(root, pBot, pEnd, 0.044, C.emergent);
        addDashedSegment(root, new THREE.Vector3(-0.7, -0.4, 0), new THREE.Vector3(0.85, 1.15, 0), C.normal);

        const hs = createHitGlowSpot(0x4ade80, 0.16);
        hs.position.copy(pHyp);
        root.add(hs);
        spawnArrowTrack(root, tracks, [pStart, pEntry, pHyp, pBot, pEnd], C.emergent, { count: 2, scale: 0.96, speedFactor: 0.85 });

        const lNote = createLabelSprite('৪৫° > θc (৪১.৮°) → ৯০° TIR বাঁক (পেরিস্কোপ)', { color: '#86efac', border: 'rgba(74,222,128,0.85)', scale: 0.36 });
        lNote.position.set(1.8, 1.55, 0.2);
        root.add(lNote);
      } else if (tirSub === '180deg') {
        // Porro prism flipping image 180° via two 45° TIR bounces!
        const shape = new THREE.Shape();
        shape.moveTo(-1.1, -2.1);
        shape.lineTo(-1.1, 2.1);
        shape.lineTo(1.0, 0.0);
        shape.closePath();

        const geom = new THREE.ExtrudeGeometry(shape, { depth: 2.2, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03 });
        geom.translate(0, 0, -1.1);
        root.add(new THREE.Mesh(geom, glassMat));
        root.add(new THREE.LineSegments(new THREE.EdgesGeometry(geom), new THREE.LineBasicMaterial({ color: 0x38bdf8, toneMapped: false, fog: false })));

        const pStart = new THREE.Vector3(-4.4, 1.05, 0);
        const pIn = new THREE.Vector3(-1.1, 1.05, 0);
        // Upper leg: (-1.1, 2.1) to (1.0, 0) => x + y = 1.0 => Wait: at x = -0.05, y = 1.05!
        const pHit1 = new THREE.Vector3(-0.05, 1.05, 0);
        // Reflects straight down to lower leg: (-1.1, -2.1) to (1.0, 0) => y = x - 1.0 => at x = -0.05, y = -1.05!
        const pHit2 = new THREE.Vector3(-0.05, -1.05, 0);
        const pOut = new THREE.Vector3(-1.1, -1.05, 0);
        const pEnd = new THREE.Vector3(-4.4, -1.05, 0);

        root.add(createLaserEmitter(pStart, pIn, C.incident));
        addArrowSegment(root, pStart, pIn, 0.044, C.incident);
        addArrowSegment(root, pIn, pHit1, 0.044, C.refracted);
        addArrowSegment(root, pHit1, pHit2, 0.044, C.emergent);
        addArrowSegment(root, pHit2, pOut, 0.044, C.emergent);
        addArrowSegment(root, pOut, pEnd, 0.044, C.incident);
        spawnArrowTrack(root, tracks, [pStart, pIn, pHit1, pHit2, pOut, pEnd], C.emergent, { count: 2, scale: 0.96, speedFactor: 0.8 });

        const lNote = createLabelSprite('দুইবার ৪৫° TIR → ১৮০° প্রতিবর্তন (বাইনোকুলার)', { color: '#7dd3fc', border: 'rgba(56,189,248,0.85)', scale: 0.36 });
        lNote.position.set(1.35, 1.75, 0.2);
        root.add(lNote);
      } else {
        // Diamond multi-bounce brilliance (μ = 2.42, θc = 24.4°)
        const shape = new THREE.Shape();
        shape.moveTo(-1.35, 1.25);
        shape.lineTo(1.35, 1.25);
        shape.lineTo(2.05, 0.45);
        shape.lineTo(0.0, -1.95);
        shape.lineTo(-2.05, 0.45);
        shape.closePath();

        const geom = new THREE.ExtrudeGeometry(shape, { depth: 2.0, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04 });
        geom.translate(0, 0, -1.0);
        root.add(new THREE.Mesh(geom, glassMat));
        root.add(new THREE.LineSegments(new THREE.EdgesGeometry(geom), new THREE.LineBasicMaterial({ color: 0xfef08a, toneMapped: false, fog: false })));

        const pts = [
          new THREE.Vector3(-0.75, 2.35, 0),
          new THREE.Vector3(-0.65, 1.25, 0),
          new THREE.Vector3(-0.92, -0.88, 0),
          new THREE.Vector3(0.92, -0.88, 0),
          new THREE.Vector3(0.45, 1.25, 0),
          new THREE.Vector3(1.15, 2.35, 0),
        ];
        root.add(createLaserEmitter(pts[0], pts[1], 0xffffff));
        for (let i = 0; i < pts.length - 1; i++) {
          addArrowSegment(root, pts[i], pts[i + 1], 0.04, i === 0 || i === 4 ? 0xffffff : C.incident);
        }
        spawnArrowTrack(root, tracks, pts, C.incident, { count: 2, scale: 0.96, speedFactor: 0.8 });

        const lDia = createLabelSprite('হীরা: μ = 2.42, θc = 24.4° (বহুবার TIR!)', { color: '#fef08a', border: 'rgba(250,204,21,0.85)', scale: 0.36 });
        lDia.position.set(1.9, 1.65, 0.2);
        root.add(lDia);
      }
    }

    animRef.current.tracks = tracks;
  }, [mode, slabMode, mu1, mu2, theta1, slabThickCm, isTirSnell, rDeg, latShiftCm, muCore, safeClad, fiberAngle, isFiberGuided, fiberAcceptDeg, heatLevel, tirSub, isDark]);

  if (activeTab === 'formula') {
    return (
      <div className="space-y-4">
        <div className="glass-card rounded-2xl p-4 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">স্নেলের সূত্র, পার্শ্ব সরণ ও পূর্ণ অভ্যন্তরীণ প্রতিফলনের ব্যবহার</h2>
          <FormulaRenderer latex="\mu_1 \sin i = \mu_2 \sin r \qquad d = \frac{t \sin(i - r)}{\cos r} \qquad \sin\theta_c = \frac{\mu_{\text{light}}}{\mu_{\text{dense}}}" />
          <FormulaRenderer latex="\text{NA} = \sin\theta_a = \sqrt{\mu_{\text{core}}^2 - \mu_{\text{clad}}^2}" />
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/10">
                  <th className="py-2 pr-2 font-bold">ব্যবহার / ঘটনা</th>
                  <th className="py-2 pr-2 font-bold">প্রয়োজনীয় শর্ত</th>
                  <th className="py-2 font-bold">মূল সূত্র</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-slate-700 dark:text-slate-200">
                {TIR_SUMMARY_TABLE.map((row) => (
                  <tr key={row.app}>
                    <td className="py-2 pr-2 font-bold">{row.app}</td>
                    <td className="py-2 pr-2"><RichMathText text={row.cond} /></td>
                    <td className="py-2 text-[11.5px]"><RichMathText text={row.formula} /></td>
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
          {TIR_MCQS.map((item, idx) => (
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
      why: 'আলো ঘন মাধ্যম থেকে হালকা মাধ্যমে যাওয়ার সময় প্রতিসরণ কোণ আপতন কোণের চেয়ে বড় হয়। আপতন কোণ সংকট কোণ θ_c ছাড়িয়ে গেলে প্রতিসরণের বদলে ১০০% আলো একই মাধ্যমে প্রতিফলিত হয়—একে পূর্ণ অভ্যন্তরীণ প্রতিফলন বলে। অপটিক্যাল ফাইবার, মরীচিকা ও পেরিস্কোপ প্রিজম এই নীতিরই প্রত্যক্ষ উদাহরণ।',
      practical: 'ল্যাবরেটরিতে সমান্তরাল কাচ ফলকের চারপাশে পিন বসিয়ে আপতিত ও নির্গত রশ্মির মধ্যবর্তী পার্শ্ব সরণ d = t sin(i − r) / cos r এবং প্রতিসরাঙ্ক μ = sin i / sin r নির্ণয় করা হয়।',
      application: 'হাই-স্পিড ইন্টারনেট (FTTH সাবমেরিন অপটিক্যাল ফাইবার ক্যাবল), এন্ডোস্কোপি মেডিকেল ক্যামেরা, বাইনোকুলার ও সাবমেরিন পেরিস্কোপে পূর্ণ অভ্যন্তরীণ প্রতিফলন ব্যবহৃত হয়।',
    }[activeTab];
    return <div className="glass-card rounded-2xl p-4 text-sm leading-relaxed text-slate-700 dark:text-slate-200"><RichMathText text={body} /></div>;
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

      <StickyCanvasShell title="3D স্নেলের সূত্র, পার্শ্ব সরণ, অপটিক্যাল ফাইবার ও মরীচিকা ল্যাব">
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
          {mode === 'snell-slab' && (
            <>
              <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">আপতন কোণ (i)</div><div className="text-sm font-bold">{theta1}°</div></div>
              <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300">প্রতিসরণ কোণ (r)</div><div className="text-sm font-bold">{isTirSnell ? 'TIR!' : `${rDeg.toFixed(1)}°`}</div></div>
              <div className="rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300"><RichMathText text={slabMode ? 'পার্শ্ব সরণ (d)' : 'সংকট কোণ θ_c'} /></div><div className="text-sm font-bold">{slabMode ? `${latShiftCm.toFixed(2)} cm` : critAngleSnell ? `${critAngleSnell.toFixed(1)}°` : '—'}</div></div>
              <div className="rounded-xl bg-indigo-500/10 p-2"><div className="text-[10.5px] text-indigo-800 dark:text-indigo-300">মাধ্যম (μ₁ / μ₂)</div><div className="text-sm font-bold">{mu1.toFixed(2)} / {mu2.toFixed(2)}</div></div>
            </>
          )}
          {mode === 'optical-fiber' && (
            <>
              <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300"><RichMathText text="সংকট কোণ (θ_c)" /></div><div className="text-sm font-bold">{fiberCritDeg.toFixed(1)}°</div></div>
              <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">সাংখ্যিক উন্মেষ (NA)</div><div className="text-sm font-bold">{fiberNA.toFixed(3)}</div></div>
              <div className="rounded-xl bg-indigo-500/10 p-2"><div className="text-[10.5px] text-indigo-800 dark:text-indigo-300">সর্বোচ্চ গ্রহণ কোণ</div><div className="text-sm font-bold">{fiberAcceptDeg.toFixed(1)}°</div></div>
              <div className="rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300">সিগন্যাল অবস্থা</div><div className="text-sm font-bold">{isFiberGuided ? 'সুরক্ষিত (TIR)' : 'লিকেজ!'}</div></div>
            </>
          )}
          {mode === 'mirage' && (
            <>
              <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">ভূপৃষ্ঠের তাপমাত্রা</div><div className="text-sm font-bold">{30 + Math.round(heatLevel * 0.35)}° C</div></div>
              <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300">বায়ুর ঘনত্ব</div><div className="text-sm font-bold">নিচে হালকা, ওপরে ঘন</div></div>
              <div className="col-span-2 rounded-xl bg-purple-500/10 p-2"><div className="text-[10.5px] text-purple-800 dark:text-purple-300">প্রতিবিম্ব</div><div className="text-sm font-bold">উল্টো অসদ জলাশয় সদৃশ</div></div>
            </>
          )}
          {mode === 'tir-prism' && (
            <>
              <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300">মাধ্যম</div><div className="text-sm font-bold">{tirSub === 'diamond' ? 'হীরা (μ = 2.42)' : 'ক্রাউন কাচ (μ = 1.50)'}</div></div>
              <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300"><RichMathText text="সংকট কোণ (θ_c)" /></div><div className="text-sm font-bold">{tirSub === 'diamond' ? '24.4°' : '41.8°'}</div></div>
              <div className="col-span-2 rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300">প্রতিফলন দক্ষতা</div><div className="text-sm font-bold">~১০০% (শূন্য শোষণ)</div></div>
            </>
          )}
        </div>
      </StickyCanvasShell>

      <div className="glass-card rounded-2xl p-3.5 space-y-3">
        {mode === 'snell-slab' && (
          <>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => setSlabMode(false)} className={`rounded-lg px-2.5 py-1.5 text-xs font-bold ${!slabMode ? 'bg-sky-600 text-white' : 'glass-pill'}`}>একক বিভেদতল ও সংকট কোণ</button>
              <button type="button" onClick={() => setSlabMode(true)} className={`rounded-lg px-2.5 py-1.5 text-xs font-bold ${slabMode ? 'bg-sky-600 text-white' : 'glass-pill'}`}>সমান্তরাল কাচ ফলক (পার্শ্ব সরণ)</button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs font-bold">
              <label>১ম মাধ্যম μ₁: {mu1.toFixed(2)}<input type="range" min={1.0} max={2.4} step={0.02} value={mu1} onChange={(e) => setMu1(Number(e.target.value))} className="w-full accent-sky-600" /></label>
              <label>২য় মাধ্যম μ₂: {mu2.toFixed(2)}<input type="range" min={1.0} max={2.4} step={0.02} value={mu2} onChange={(e) => setMu2(Number(e.target.value))} className="w-full accent-indigo-600" /></label>
              <label>আপতন কোণ i: {theta1}°<input type="range" min={5} max={80} step={1} value={theta1} onChange={(e) => setTheta1(Number(e.target.value))} className="w-full accent-amber-500" /></label>
            </div>
            {slabMode && (
              <label className="block text-xs font-bold">কাচ ফলকের পুরুত্ব t: {slabThickCm.toFixed(1)} cm
                <input type="range" min={2.0} max={8.0} step={0.5} value={slabThickCm} onChange={(e) => setSlabThickCm(Number(e.target.value))} className="w-full accent-emerald-600" />
              </label>
            )}
          </>
        )}

        {mode === 'optical-fiber' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs font-bold">
            <label>কোর μ₁: {muCore.toFixed(2)}<input type="range" min={1.45} max={1.75} step={0.01} value={muCore} onChange={(e) => setMuCore(Number(e.target.value))} className="w-full accent-sky-600" /></label>
            <label>ক্ল্যাডিং μ₂: {safeClad.toFixed(2)}<input type="range" min={1.30} max={1.65} step={0.01} value={safeClad} onChange={(e) => setMuClad(Number(e.target.value))} className="w-full accent-teal-600" /></label>
            <label><RichMathText text={`প্রবেশ কোণ θ_in: ${fiberAngle}°`} /><input type="range" min={4} max={60} step={1} value={fiberAngle} onChange={(e) => setFiberAngle(Number(e.target.value))} className="w-full accent-amber-500" /></label>
          </div>
        )}

        {mode === 'mirage' && (
          <label className="block text-xs font-bold">ভূপৃষ্ঠের উষ্ণতা ও প্রতিসরাঙ্ক ঢাল: {heatLevel}%
            <input type="range" min={20} max={100} step={5} value={heatLevel} onChange={(e) => setHeatLevel(Number(e.target.value))} className="w-full accent-orange-500" />
          </label>
        )}

        {mode === 'tir-prism' && (
          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={() => setTirSub('90deg')} className={`rounded-lg px-2.5 py-1.5 text-xs font-bold ${tirSub === '90deg' ? 'bg-sky-600 text-white' : 'glass-pill'}`}>৯০° প্রিজম (পেরিস্কোপ)</button>
            <button type="button" onClick={() => setTirSub('180deg')} className={`rounded-lg px-2.5 py-1.5 text-xs font-bold ${tirSub === '180deg' ? 'bg-indigo-600 text-white' : 'glass-pill'}`}>১৮০° পোরো প্রিজম (বাইনোকুলার)</button>
            <button type="button" onClick={() => setTirSub('diamond')} className={`rounded-lg px-2.5 py-1.5 text-xs font-bold ${tirSub === 'diamond' ? 'bg-amber-600 text-white' : 'glass-pill'}`}>হীরার ঝিলিক (μ = 2.42)</button>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            setMu1(1.0);
            setMu2(1.52);
            setTheta1(45);
            setSlabThickCm(4.5);
            setMuCore(1.56);
            setMuClad(1.42);
            setFiberAngle(22);
            setHeatLevel(75);
          }}
          className="glass-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold"
        >
          <RotateCcw className="h-3.5 w-3.5" /> রিসেট
        </button>
      </div>
    </div>
  );
}
