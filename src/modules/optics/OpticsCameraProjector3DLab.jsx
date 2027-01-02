import { useEffect, useRef, useState } from 'react';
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
  { id: 'camera', label: 'ফটোগ্রাফিক ক্যামেরা ও f-সংখ্যা' },
  { id: 'eye-vs-camera', label: 'ক্যামেরা বনাম মানব চক্ষু (সমন্বয়)' },
  { id: 'projector', label: 'আলোক প্রক্ষেপক (স্লাইড প্রজেক্টর)' },
];

const F_STOPS = [1.4, 2.0, 2.8, 4.0, 5.6, 8.0, 11.0];

const CAMERA_EYE_COMPARE = [
  { part: 'লেন্সের অবস্থান ও ফোকাস', camera: 'ফোকাস দূরত্ব (f) স্থির; স্ক্রু ঘুরিয়ে লেন্স-পর্দা দূরত্ব v বদলানো হয়', eye: 'লেন্স-রেটিনা দূরত্ব (v) স্থির; সিলিয়ারি পেশি দিয়ে ফোকাস (f) বদলানো হয়' },
  { part: 'আলোক নিয়ন্ত্রক ছিদ্র', camera: 'ধাতব ডায়াফ্রাম (অ্যাপারচার D = f / N)', eye: 'রঙিন আইরিশ ও তারারন্ধ্র (পিউপিল)' },
  { part: 'প্রতিবিম্ব ধারক পর্দা', camera: 'ফটোগ্রাফিক ফিল্ম বা CMOS/CCD সেন্সর', eye: 'সংবেদনশীল রেটিনা (রড ও কোন কোষ)' },
  { part: 'প্রতিবিম্বের প্রকৃতি', camera: 'বাস্তব, উল্টো ও সাধারণত খর্বিত', eye: 'রেটিনায় বাস্তব ও উল্টো (মস্তিষ্ক সোজা করে দেখে)' },
  { part: 'সময় নিয়ন্ত্রণ', camera: 'শাটার স্পিড (t) নিয়ন্ত্রণযোগ্য', eye: 'চোখের পলক ও দর্শনানুভূতির স্থায়িত্ব (~0.1 s)' },
];

const WORKED_EXAMPLES = [
  {
    title: 'f-সংখ্যা পরিবর্তন ও সঠিক এক্সপোজার সময় (শাটার স্পিড) নির্ণয়',
    problem: 'একটি ক্যামেরার f/2.8 অ্যাপারচারে সঠিক এক্সপোজারের জন্য শাটার স্পিড 1/250 s প্রয়োজন। অ্যাপারচার কমিয়ে f/8 করা হলে একই এক্সপোজারের জন্য শাটার স্পিড কত হবে?',
    latex: '\\frac{t_2}{t_1} = \\left(\\frac{N_2}{N_1}\\right)^2 = \\left(\\frac{8}{2.8}\\right)^2 \\approx 8.16 \\implies t_2 \\approx \\frac{8}{250} \\approx \\frac{1}{30}\\text{ s}',
    steps: [
      'কোনো ক্যামেরায় মোট এক্সপোজার E ∝ (অ্যাপারচারের ক্ষেত্রফল) × সময় ∝ D² t ∝ (1/N²) t।',
      'অতএব সমান এক্সপোজারের জন্য t₂ / t₁ = (N₂ / N₁)² (৩টি পূর্ণ f-স্টপ বন্ধ করা হয়েছে: 2.8 → 4 → 5.6 → 8, অর্থাৎ 2³ = 8 গুণ সময় লাগবে)।',
      't₂ = 8 × (1/250) s = 8/250 s = 0.032 s ≈ 1/30 s।',
    ],
    ans: 't₂ ≈ 1/30 s (প্রায় 0.032 s)',
  },
  {
    title: 'দূরের বস্তু থেকে কাছের বস্তু ফোকাস করতে ক্যামেরা লেন্সের সরণ',
    problem: '50 mm ফোকাস দূরত্বের একটি ক্যামেরা লেন্সকে প্রথমে অসীমে ফোকাস করা হলো। এরপর লেন্স থেকে 1.05 m দূরের একটি বস্তুর স্পষ্ট ছবি তুলতে লেন্সটিকে ফিল্ম/সেন্সর থেকে কতটুকু সরাতে হবে?',
    latex: 'v_1 = f = 50\\text{ mm}, \\qquad \\frac{1}{v_2} = \\frac{1}{50} - \\frac{1}{1050} = \\frac{20}{1050} \\implies v_2 = 52.5\\text{ mm}',
    steps: [
      'অসীম দূরত্বের বস্তুর জন্য লেন্স ও ফিল্মের দূরত্ব v₁ = f = 50 mm।',
      'u = 1.05 m = 1050 mm দূরে বস্তু আনলে 1/v₂ = 1/f − 1/u = 1/50 − 1/1050 = 20/1050 ⇒ v₂ = 52.5 mm।',
      'অতএব লেন্সটিকে ফিল্ম থেকে দূরে (বস্তুর দিকে) Δv = 52.5 − 50 = 2.5 mm সরাতে হবে।',
    ],
    ans: 'লেন্সটিকে সামনে 2.5 mm সরাতে হবে',
  },
  {
    title: 'স্লাইড প্রজেক্টরের ফোকাস দূরত্ব ও পর্দার বিবর্ধন',
    problem: 'একটি স্লাইড প্রজেক্টরের সাহায্যে 35 mm প্রস্থের একটি স্লাইডের 1.75 m প্রস্থের সোজা ও বাস্তব প্রতিবিম্ব 10.2 m দূরের পর্দায় ফেলতে হবে। প্রজেকশন লেন্সের ফোকাস দূরত্ব ও অবস্থান কত?',
    latex: 'm = \\frac{v}{u} = \\frac{1750\\text{ mm}}{35\\text{ mm}} = 50, \\qquad u + v = 10.2\\text{ m} \\implies u = 0.20\\text{ m}, \\; v = 10.0\\text{ m}',
    steps: [
      'রৈখিক বিবর্ধন m = I / O = 1.75 m / 0.035 m = 50 গুণ।',
      'ধরি স্লাইড থেকে লেন্সের দূরত্ব u; তাহলে পর্দা থেকে লেন্সের দূরত্ব v = 50u। শর্তমতে u + 50u = 10.2 m ⇒ u = 0.20 m = 20 cm, এবং v = 10.0 m।',
      'লেন্সের সমীকরণ: 1/f = 1/0.20 + 1/10.0 = 5.1 ⇒ f ≈ 0.196 m = 19.6 cm (উত্তল লেন্স; স্লাইড উল্টো করে বসাতে হবে)।',
    ],
    ans: 'f ≈ 19.6 cm, স্লাইড হতে লেন্সের দূরত্ব 20 cm',
  },
];

const CAMERA_MCQS = [
  {
    q: 'একটি ক্যামেরার f-সংখ্যা (N = f / D) কমালে (যেমন f/5.6 থেকে f/2.8 করলে) লেন্সের ছিদ্রপথ দিয়ে প্রবেশ করা আলোর পরিমাণ কী হবে?',
    opts: ['অর্ধেক হবে', 'দ্বিগুণ হবে', '৪ গুণ বাড়বে', 'একই থাকবে'],
    ans: 2,
    exp: 'N অর্ধেক হলে অ্যাপারচারের ব্যাস D = f/N দ্বিগুণ হয়; ফলে ছিদ্রের ক্ষেত্রফল (πD²/4) ও প্রবেশকৃত আলো ২² = ৪ গুণ বাড়ে।',
  },
  {
    q: 'মানব চক্ষু ও ফটোগ্রাফিক ক্যামেরার মধ্যে ফোকাসিং প্রক্রিয়ায় মৌলিক পার্থক্য কী?',
    opts: [
      'চোখ v পরিবর্তন করে, ক্যামেরা f পরিবর্তন করে',
      'চোখ সিলিয়ারি পেশি দিয়ে লেন্সের f পরিবর্তন করে, ক্যামেরা লেন্স সরিয়ে v পরিবর্তন করে',
      'উভয়ই কেবল f পরিবর্তন করে',
      'কোনোটিই ফোকাস পরিবর্তন করে না',
    ],
    ans: 1,
    exp: 'মানব চক্ষুতে লেন্স-রেটিনা দূরত্ব v স্থির থাকায় পেশির সাহায্যে f বদলায় (উপযোজন); আর ক্যামেরায় কাচের লেন্সের f স্থির থাকায় v বদলানো হয়।',
  },
  {
    q: 'আলোক প্রক্ষেপক বা স্লাইড প্রজেক্টরে স্লাইডকে কেন উল্টো করে প্রবেশ করানো হয়?',
    opts: [
      'তাপ কমাতে',
      'উত্তল প্রজেকশন লেন্স বাস্তব ও উল্টো বিম্ব তৈরি করে বলে পর্দায় বিম্বটি সোজা দেখাতে',
      'কনডেনসার লেন্স আলো উল্টে দেয় বলে',
      'বিচ্ছুরণ বাড়াতে',
    ],
    ans: 1,
    exp: 'প্রজেকশন উত্তল লেন্স f এবং 2f-এর মাঝে থাকা বস্তুর বিবর্ধিত ও উল্টো বাস্তব বিম্ব পর্দায় ফেলে; তাই স্লাইড উল্টো থাকলে পর্দায় সোজা দেখা যায়।',
  },
  {
    q: 'প্রজেক্টরে কনডেনসার (Condenser) লেন্স জোড়ার মূল কাজ কী?',
    opts: [
      'স্লাইডকে বিবর্ধিত করা',
      'আলোক উৎস থেকে আসা অপসারী রশ্মিকে সমান্তরাল/অভিসারী করে স্লাইডকে সমভাবে ও উজ্জ্বলভাবে আলোকিত করা',
      'পর্দার প্রতিবিম্ব উল্টানো',
      'বর্ণ অপেরণ সৃষ্টি করা',
    ],
    ans: 1,
    exp: 'কনডেনসার বাতি থেকে নির্গত আলোকে সংগ্রহ করে স্লাইডের পুরো ক্ষেত্রফলের ওপর সমান ও তীব্রভাবে কেন্দ্রীভূত করে।',
  },
  {
    q: 'একটি ক্যামেরা লেন্সের ফোকাস দূরত্ব 50 mm এবং অ্যাপারচারের ব্যাস 25 mm হলে f-সংখ্যা কত?',
    opts: ['f/0.5', 'f/2', 'f/4', 'f/12.5'],
    ans: 1,
    exp: 'f-সংখ্যা N = f / D = 50 mm / 25 mm = 2, অর্থাৎ অ্যাপারচার হবে f/2।',
  },
];

function createConvexLens3D(xPos, radius, thickness, tint, rimColor, isSoftwareGl, withStand = true) {
  const g = new THREE.Group();
  g.position.set(xPos, 0, 0);

  const steps = 16;
  const pts = [];
  const edgeHalf = 0.04;
  for (let i = 0; i <= steps; i++) {
    const r = (i / steps) * radius;
    const t = r / radius;
    const hx = thickness * (1 - t * t) + edgeHalf * t * t;
    pts.push(new THREE.Vector2(r, hx));
  }
  for (let i = steps; i >= 0; i--) {
    const r = (i / steps) * radius;
    const t = r / radius;
    const hx = thickness * (1 - t * t) + edgeHalf * t * t;
    pts.push(new THREE.Vector2(r, -hx));
  }
  const geom = new THREE.LatheGeometry(pts, 40);
  geom.rotateZ(Math.PI / 2);
  const lensMesh = new THREE.Mesh(geom, createPrismGlassMaterial(isSoftwareGl, tint, 1.52));
  lensMesh.renderOrder = 3;
  g.add(lensMesh);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(radius, 0.042, 12, 40),
    new THREE.MeshStandardMaterial({ color: rimColor, roughness: 0.25, metalness: 0.86 })
  );
  rim.rotation.y = Math.PI / 2;
  g.add(rim);

  if (withStand) {
    const standMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.78 });
    const stemH = Math.max(0.2, 2.02 - radius);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, stemH, 14), standMat);
    stem.position.y = -radius - stemH / 2;
    g.add(stem);

    const slider = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.88), standMat);
    slider.position.y = -2.02;
    g.add(slider);
  }
  return g;
}

function createDiaphragmRing(xPos, outerR, apertureR) {
  const ringGeom = new THREE.RingGeometry(Math.max(0.16, apertureR), outerR, 40);
  const mat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.14,
    roughness: 0.35,
    metalness: 0.82,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(ringGeom, mat);
  mesh.rotation.y = Math.PI / 2;
  mesh.position.set(xPos, 0, 0);

  const innerEdge = new THREE.Mesh(
    new THREE.TorusGeometry(Math.max(0.16, apertureR), 0.025, 10, 36),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, toneMapped: false, fog: false })
  );
  innerEdge.rotation.y = Math.PI / 2;
  innerEdge.position.set(xPos, 0, 0);

  const g = new THREE.Group();
  g.add(mesh);
  g.add(innerEdge);
  return g;
}

function createScreenBoard(xPos, widthZ, heightY, borderCol, fillCol) {
  const g = new THREE.Group();
  g.position.set(xPos, 0, 0);
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, heightY, widthZ),
    new THREE.MeshStandardMaterial({ color: fillCol, roughness: 0.48, metalness: 0.25, transparent: true, opacity: 0.88 })
  );
  g.add(plate);
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(plate.geometry),
    new THREE.LineBasicMaterial({ color: borderCol, toneMapped: false, fog: false })
  );
  g.add(edges);
  return g;
}

function createPinArrow(xPos, yBase, height, color, isDashed, parent) {
  const base = new THREE.Vector3(xPos, yBase, 0);
  const tip = new THREE.Vector3(xPos, yBase + height, 0);
  if (isDashed) {
    addDashedSegment(parent, base, tip, color, 0.12, 0.07, 0.92);
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.095, 0.2, 12),
      new THREE.MeshBasicMaterial({ color, toneMapped: false, fog: false })
    );
    cone.position.copy(tip);
    if (height < 0) cone.rotation.z = Math.PI;
    parent.add(cone);
  } else {
    addArrowSegment(parent, base, tip, 0.05, color);
  }
}

export function OpticsCameraProjector3DLab({ activeTab = 'simulation' }) {
  const isDark = useIsDarkMode();
  const [mode, setMode] = useState('camera');

  // Camera parameters
  const [focalMm, setFocalMm] = useState(50);
  const [fStopIdx, setFStopIdx] = useState(2); // 2.8 default
  const [objDistM, setObjDistM] = useState(1.2);

  // Projector parameters
  const [projFocalCm, setProjFocalCm] = useState(20);
  const [slideOffsetRatio, setSlideOffsetRatio] = useState(1.16); // u / f_p in (1.06 .. 1.6)

  const [playing, setPlaying] = useState(true);
  const [mcqPicks, setMcqPicks] = useState({});

  const mountRef = useRef(null);
  const threeRef = useRef(null);
  const animRef = useRef({ progress: 0, playing: true, tracks: [] });

  useEffect(() => {
    animRef.current.playing = playing;
  }, [playing]);

  // Camera calculations
  const fNumber = F_STOPS[fStopIdx];
  const apertureMm = focalMm / fNumber;
  const uMm = objDistM * 1000;
  const vMm = (uMm * focalMm) / (uMm - focalMm);
  const bellowsShiftMm = vMm - focalMm;
  const relBrightness = Math.pow(2.8 / fNumber, 2);
  const eqShutterDenom = Math.max(4, Math.round(250 / relBrightness));

  // Eye comparison calculations (effective eye focal length in cm when v_eye = 2.3 cm)
  const eyeVCm = 2.3;
  const uCm = objDistM * 100;
  const eyeFCm = (uCm * eyeVCm) / (uCm + eyeVCm);

  // Projector calculations
  const projUCm = projFocalCm * slideOffsetRatio;
  const projVCm = (projUCm * projFocalCm) / (projUCm - projFocalCm);
  const projMag = projVCm / projUCm;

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
    camera.position.set(0.35, 2.05, 11.8);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4.2;
    controls.maxDistance = 24.0;
    controls.target.set(0.15, 0.0, 0);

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

  // Camera framing per mode
  useEffect(() => {
    const api = threeRef.current;
    if (!api) return;
    if (mode === 'eye-vs-camera') {
      api.camera.position.set(0.25, 1.85, 12.6);
      api.controls.target.set(0.15, 0.0, 0);
    } else if (mode === 'projector') {
      api.camera.position.set(0.3, 2.15, 12.4);
      api.controls.target.set(0.2, 0.0, 0);
    } else {
      api.camera.position.set(0.35, 2.05, 11.8);
      api.controls.target.set(0.15, 0.0, 0);
    }
    api.controls.update();
  }, [mode]);

  // Build 3D Optical Scene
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

    root.add(createOpticalBenchFloor(isDark, -2.35, 24));
    root.add(createRulerOpticalBench(isDark, -2.14, 12.4));

    // =========================================================
    // 1. PHOTOGRAPHIC CAMERA & f-NUMBER (ক্যামেরা ও ডায়াফ্রাম)
    // =========================================================
    if (mode === 'camera') {
      addDashedSegment(root, new THREE.Vector3(-5.8, 0, 0), new THREE.Vector3(5.6, 0, 0), OPTICS_DARKROOM.normal, 0.16, 0.1, 0.72);

      const sensorX = 3.85;
      const lensX = 0.75 - Math.min(0.65, bellowsShiftMm * 0.025);
      const objX = -1.6 - Math.min(3.3, objDistM * 0.85);
      const hObj = 1.18;
      const hImg = -Math.max(0.45, Math.min(1.15, hObj * ((sensorX - lensX) / (lensX - objX))));

      // Darkroom camera body cutaway box behind lens
      const camLen = sensorX - (lensX - 0.12);
      const camBody = new THREE.Mesh(
        new THREE.BoxGeometry(camLen, 2.85, 2.55),
        new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          roughness: 0.45,
          metalness: 0.7,
          transparent: true,
          opacity: 0.34,
          side: THREE.BackSide,
        })
      );
      camBody.position.set((lensX - 0.12 + sensorX) / 2, 0, 0);
      root.add(camBody);
      const camEdges = new THREE.LineSegments(
        new THREE.EdgesGeometry(camBody.geometry),
        new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45 })
      );
      camEdges.position.copy(camBody.position);
      root.add(camEdges);

      // Camera Convex Lens + Dynamic Iris Diaphragm
      root.add(createConvexLens3D(lensX, 1.38, 0.24, 0x38bdf8, 0xf59e0b, isSoftwareGl, true));
      const apertureR = THREE.MathUtils.clamp(1.22 / Math.sqrt(fNumber / 1.4), 0.26, 1.24);
      root.add(createDiaphragmRing(lensX - 0.32, 1.36, apertureR));

      // CMOS Sensor / Film Plane
      root.add(createScreenBoard(sensorX, 2.2, 2.4, 0x4ade80, 0x064e3b));

      const lObj = createLabelSprite(`বস্তু (u = ${objDistM.toFixed(1)} m)`, { color: '#86efac', border: 'rgba(74,222,128,0.8)', scale: 0.34 });
      lObj.position.set(objX, hObj + 0.42, 0.15);
      root.add(lObj);

      const lDia = createLabelSprite(`ডায়াফ্রাম (f/${fNumber}, D = ${apertureMm.toFixed(1)} mm)`, {
        color: '#fde047',
        border: 'rgba(250,204,21,0.82)',
        scale: 0.34,
      });
      lDia.position.set(lensX - 0.35, 1.92, 0.15);
      root.add(lDia);

      const lSens = createLabelSprite('ফিল্ম / CMOS সেন্সর (বাস্তব ও উল্টো বিম্ব)', {
        color: '#6ee7b7',
        border: 'rgba(52,211,153,0.82)',
        scale: 0.34,
      });
      lSens.position.set(sensorX - 0.25, 1.58, 0.15);
      root.add(lSens);

      // Object & real inverted image on sensor
      createPinArrow(objX, 0, hObj, OPTICS_DARKROOM.emergent, false, root);
      createPinArrow(sensorX, 0, hImg, OPTICS_DARKROOM.incident, false, root);

      const pObjTop = new THREE.Vector3(objX, hObj, 0);
      const pImgTip = new THREE.Vector3(sensorX, hImg, 0);

      // Rays passing through aperture opening [ +apertureR*0.85, 0, -apertureR*0.85 ]
      [apertureR * 0.85, 0, -apertureR * 0.85].forEach((hitY, idx) => {
        const pDia = new THREE.Vector3(lensX - 0.32, hitY * 0.92, 0);
        const pLens = new THREE.Vector3(lensX, hitY, 0);
        const col = idx === 1 ? OPTICS_DARKROOM.refracted : OPTICS_DARKROOM.incident;
        addArrowSegment(root, pObjTop, pDia, 0.031, col);
        addArrowSegment(root, pDia, pLens, 0.031, col);
        addArrowSegment(root, pLens, pImgTip, 0.031, OPTICS_DARKROOM.emergent);

        spawnArrowTrack(root, tracks, [pObjTop, pDia, pLens, pImgTip], idx === 1 ? OPTICS_DARKROOM.refracted : OPTICS_DARKROOM.incident, {
          count: 2,
          scale: 0.88,
          speedFactor: 0.86,
          phaseBase: idx * 0.28,
        });
      });
    }

    // =========================================================
    // 2. CAMERA VS HUMAN EYE ACCOMMODATION (তুলনা)
    // =========================================================
    else if (mode === 'eye-vs-camera') {
      const upperY = 1.15;
      const lowerY = -0.95;

      // Upper axis: HUMAN EYE (Fixed v, variable lens curvature!)
      addDashedSegment(root, new THREE.Vector3(-5.6, upperY, 0), new THREE.Vector3(5.2, upperY, 0), OPTICS_DARKROOM.normal, 0.14, 0.09, 0.65);
      // Lower axis: CAMERA (Fixed f, movable lens v!)
      addDashedSegment(root, new THREE.Vector3(-5.6, lowerY, 0), new THREE.Vector3(5.2, lowerY, 0), OPTICS_DARKROOM.normal, 0.14, 0.09, 0.65);

      const objX = -2.2 - Math.min(2.6, objDistM * 0.55);

      // --- HUMAN EYE (UPPER) ---
      const eyeCenterX = 2.65;
      const retinaX = 3.95;
      const nearFactor = THREE.MathUtils.clamp((2.5 - objDistM) / 2.1, 0, 1);
      const eyeLensThickness = 0.17 + nearFactor * 0.16; // Ciliary muscle thickens lens for near objects!

      const eyeballShell = new THREE.Mesh(
        new THREE.SphereGeometry(1.32, 32, 24, -Math.PI * 0.72, Math.PI * 1.44, 0.2, Math.PI - 0.4),
        new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          roughness: 0.35,
          metalness: 0.35,
          transparent: true,
          opacity: 0.36,
          side: THREE.DoubleSide,
        })
      );
      eyeballShell.position.set(eyeCenterX, upperY, 0);
      root.add(eyeballShell);

      const eyeLens = createConvexLens3D(1.62, 0.68, eyeLensThickness, 0x38bdf8, 0xa855f7, isSoftwareGl, false);
      eyeLens.position.set(1.62, upperY, 0);
      root.add(eyeLens);

      const retinaSpot = createHitGlowSpot(0x4ade80, 0.12);
      retinaSpot.position.set(retinaX, upperY - 0.28, 0);
      root.add(retinaSpot);

      const lEyeTitle = createLabelSprite(`মানব চক্ষু: স্থির রেটিনা (v = ২.৩ cm), পুরু/পাতলা লেন্স (f = ${eyeFCm.toFixed(2)} cm)`, {
        color: '#e9d5ff',
        border: 'rgba(192,132,252,0.82)',
        scale: 0.32,
      });
      lEyeTitle.position.set(1.45, upperY + 1.45, 0.15);
      root.add(lEyeTitle);

      createPinArrow(objX, upperY, 0.75, OPTICS_DARKROOM.emergent, false, root);
      const pEyeObj = new THREE.Vector3(objX, upperY + 0.75, 0);
      const pEyeRet = new THREE.Vector3(retinaX, upperY - 0.32, 0);
      [0.45, -0.45].forEach((dy, idx) => {
        const pLens = new THREE.Vector3(1.62, upperY + dy, 0);
        addArrowSegment(root, pEyeObj, pLens, 0.028, OPTICS_DARKROOM.incident);
        addArrowSegment(root, pLens, pEyeRet, 0.028, OPTICS_DARKROOM.emergent);
        spawnArrowTrack(root, tracks, [pEyeObj, pLens, pEyeRet], idx === 0 ? OPTICS_DARKROOM.incident : OPTICS_DARKROOM.emergent, {
          count: 1,
          scale: 0.85,
          speedFactor: 0.86,
          phaseBase: idx * 0.35,
        });
      });

      // --- CAMERA (LOWER) ---
      const filmX = 4.05;
      const camLensX = 1.65 - nearFactor * 0.68; // Lens slides forward toward object when near!
      const camLens = createConvexLens3D(camLensX, 0.72, 0.21, 0x22d3ee, 0xf59e0b, isSoftwareGl, false);
      camLens.position.set(camLensX, lowerY, 0);
      root.add(camLens);

      const filmPlate = createScreenBoard(filmX, 1.5, 1.5, 0x4ade80, 0x064e3b);
      filmPlate.position.set(filmX, lowerY, 0);
      root.add(filmPlate);

      const lCamTitle = createLabelSprite(`ক্যামেরা: স্থির ফোকাস (f = ${focalMm} mm), চলনশীল লেন্স (v = ${vMm.toFixed(1)} mm)`, {
        color: '#fde047',
        border: 'rgba(250,204,21,0.82)',
        scale: 0.32,
      });
      lCamTitle.position.set(1.45, lowerY - 1.12, 0.15);
      root.add(lCamTitle);

      createPinArrow(objX, lowerY, 0.75, OPTICS_DARKROOM.emergent, false, root);
      const pCamObj = new THREE.Vector3(objX, lowerY + 0.75, 0);
      const pCamImg = new THREE.Vector3(filmX, lowerY - 0.35, 0);
      [0.48, -0.48].forEach((dy, idx) => {
        const pLens = new THREE.Vector3(camLensX, lowerY + dy, 0);
        addArrowSegment(root, pCamObj, pLens, 0.028, OPTICS_DARKROOM.incident);
        addArrowSegment(root, pLens, pCamImg, 0.028, OPTICS_DARKROOM.refracted);
        spawnArrowTrack(root, tracks, [pCamObj, pLens, pCamImg], idx === 0 ? OPTICS_DARKROOM.incident : OPTICS_DARKROOM.refracted, {
          count: 1,
          scale: 0.85,
          speedFactor: 0.86,
          phaseBase: idx * 0.35 + 0.15,
        });
      });
    }

    // =========================================================
    // 3. SLIDE / LIGHT PROJECTOR (আলোক প্রক্ষেপক)
    // =========================================================
    else if (mode === 'projector') {
      addDashedSegment(root, new THREE.Vector3(-5.8, 0, 0), new THREE.Vector3(5.8, 0, 0), OPTICS_DARKROOM.normal, 0.16, 0.1, 0.72);

      const mirrorX = -4.55;
      const lampX = -3.75;
      const cond1X = -2.45;
      const cond2X = -1.95;
      const slideX = -0.85;
      const projLensX = 0.55 + (slideOffsetRatio - 1.16) * 1.1;
      const screenX = 4.65;

      // Concave Rear Reflector Mirror behind lamp
      const refPts = [];
      for (let i = 0; i <= 14; i++) {
        const r = (i / 14) * 1.05;
        refPts.push(new THREE.Vector2(r, (r * r) * 0.25));
      }
      const refGeom = new THREE.LatheGeometry(refPts, 32);
      refGeom.rotateZ(-Math.PI / 2);
      const refMirror = new THREE.Mesh(
        refGeom,
        new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x0284c7, emissiveIntensity: 0.2, metalness: 0.92, roughness: 0.08, side: THREE.DoubleSide })
      );
      refMirror.position.set(mirrorX, 0, 0);
      root.add(refMirror);

      // Glowing Projection Lamp Bulb
      const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 20, 16),
        new THREE.MeshBasicMaterial({ color: 0xfef08a, toneMapped: false, fog: false })
      );
      lamp.position.set(lampX, 0, 0);
      root.add(lamp);

      // Double Condenser Lenses
      root.add(createConvexLens3D(cond1X, 1.25, 0.22, 0xfbbf24, 0xf59e0b, isSoftwareGl, true));
      root.add(createConvexLens3D(cond2X, 1.25, 0.22, 0xfbbf24, 0xf59e0b, isSoftwareGl, true));

      // Inverted Slide Holder at slideX
      const slideFrame = createScreenBoard(slideX, 1.4, 1.65, 0x38bdf8, 0x0f172a);
      slideFrame.scale.set(0.7, 1, 1);
      root.add(slideFrame);
      createPinArrow(slideX, 0, -0.58, OPTICS_DARKROOM.danger, false, root);

      // Projection Lens at projLensX
      root.add(createConvexLens3D(projLensX, 1.15, 0.24, 0x38bdf8, 0x10b981, isSoftwareGl, true));

      // Distant Projection Screen at screenX with LARGE ERECT REAL IMAGE!
      const hScreenImg = Math.min(1.85, 0.58 * Math.min(3.1, projMag * 0.45));
      root.add(createScreenBoard(screenX, 2.8, 3.8, 0x4ade80, 0x064e3b));
      createPinArrow(screenX, 0, hScreenImg, OPTICS_DARKROOM.emergent, false, root);

      // Labels
      const lLamp = createLabelSprite('বাতি ও অবতল দর্পণ', { color: '#fde047', scale: 0.31 });
      lLamp.position.set(lampX - 0.3, 1.42, 0.15);
      root.add(lLamp);

      const lCond = createLabelSprite('কনডেনসার লেন্স', { color: '#fdba74', border: 'rgba(251,146,60,0.8)', scale: 0.31 });
      lCond.position.set((cond1X + cond2X) / 2, 1.68, 0.15);
      root.add(lCond);

      const lSlide = createLabelSprite('উল্টো স্লাইড', { color: '#fda4af', border: 'rgba(251,113,133,0.8)', scale: 0.31 });
      lSlide.position.set(slideX, -1.25, 0.15);
      root.add(lSlide);

      const lProj = createLabelSprite(`প্রজেকশন লেন্স (fₚ = ${projFocalCm} cm)`, { color: '#6ee7b7', border: 'rgba(52,211,153,0.8)', scale: 0.32 });
      lProj.position.set(projLensX, 1.68, 0.15);
      root.add(lProj);

      const lScr = createLabelSprite(`পর্দায় সোজা ও বড় বিম্ব (${projMag.toFixed(1)}×)`, { color: '#86efac', border: 'rgba(74,222,128,0.82)', scale: 0.34 });
      lScr.position.set(screenX - 0.4, 2.22, 0.15);
      root.add(lScr);

      // Condenser rays from lamp -> condenser -> inverted slide -> projection lens -> erect screen image!
      const pLamp = new THREE.Vector3(lampX, 0, 0);
      const pSlideTip = new THREE.Vector3(slideX, -0.58, 0);
      const pScreenTip = new THREE.Vector3(screenX, hScreenImg, 0);

      // Illumination beams
      [-0.78, 0.78].forEach((cy) => {
        const pC1 = new THREE.Vector3(cond1X, cy, 0);
        const pC2 = new THREE.Vector3(cond2X, cy, 0);
        const pSl = new THREE.Vector3(slideX, cy * 0.65, 0);
        const pPr = new THREE.Vector3(projLensX, 0, 0);
        addArrowSegment(root, pLamp, pC1, 0.025, 0xfef08a);
        addArrowSegment(root, pC1, pC2, 0.025, 0xfef08a);
        addArrowSegment(root, pC2, pSl, 0.025, 0xfef08a);
        addArrowSegment(root, pSl, pPr, 0.025, 0xfef08a);
      });

      // Image-forming rays from inverted slide tip through projection lens to upright screen image!
      const pProjCenter = new THREE.Vector3(projLensX, 0, 0);
      const pProjTop = new THREE.Vector3(projLensX, -0.58, 0);
      addArrowSegment(root, pSlideTip, pProjCenter, 0.032, OPTICS_DARKROOM.incident);
      addArrowSegment(root, pProjCenter, pScreenTip, 0.032, OPTICS_DARKROOM.emergent);
      addArrowSegment(root, pSlideTip, pProjTop, 0.032, OPTICS_DARKROOM.refracted);
      addArrowSegment(root, pProjTop, pScreenTip, 0.032, OPTICS_DARKROOM.emergent);

      spawnArrowTrack(root, tracks, [pSlideTip, pProjCenter, pScreenTip], OPTICS_DARKROOM.incident, { count: 2, scale: 0.9, speedFactor: 0.85 });
      spawnArrowTrack(root, tracks, [pSlideTip, pProjTop, pScreenTip], OPTICS_DARKROOM.emergent, { count: 2, scale: 0.88, speedFactor: 0.85, phaseBase: 0.3 });
    }

    animRef.current.tracks = tracks;
  }, [mode, focalMm, fNumber, apertureMm, objDistM, bellowsShiftMm, eyeFCm, vMm, projFocalCm, slideOffsetRatio, projMag, isDark]);

  if (activeTab === 'formula') {
    return (
      <div className="space-y-4">
        <div className="glass-card rounded-2xl p-4 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">ক্যামেরা, f-সংখ্যা, মানব চক্ষু ও আলোক প্রক্ষেপকের সূত্র</h2>
          <FormulaRenderer latex="N = \frac{f}{D} \qquad E \propto \left(\frac{D}{f}\right)^2 t = \frac{t}{N^2} \qquad \frac{1}{u} + \frac{1}{v} = \frac{1}{f}, \; m = \frac{v}{u}" />
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/10">
                  <th className="py-2 pr-2 font-bold">বৈশিষ্ট্য</th>
                  <th className="py-2 pr-2 font-bold">ফটোগ্রাফিক ক্যামেরা</th>
                  <th className="py-2 font-bold">মানব চক্ষু</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-slate-700 dark:text-slate-200">
                {CAMERA_EYE_COMPARE.map((row) => (
                  <tr key={row.part}>
                    <td className="py-2 pr-2 font-bold">{row.part}</td>
                    <td className="py-2 pr-2">{row.camera}</td>
                    <td className="py-2">{row.eye}</td>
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
              <p className="text-xs text-slate-700 dark:text-slate-200">{ex.problem}</p>
              <FormulaRenderer latex={ex.latex} />
              <ul className="list-disc pl-5 text-xs space-y-1 text-slate-700 dark:text-slate-300">
                {ex.steps.map((st) => <li key={st}>{st}</li>)}
              </ul>
              <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300">উত্তর: {ex.ans}</div>
            </div>
          ))}
        </div>

        <div className="glass-card rounded-2xl p-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">কনসেপ্ট যাচাই কুইজ</h3>
          {CAMERA_MCQS.map((item, idx) => (
            <div key={item.q} className="rounded-xl border border-slate-200/70 p-3 dark:border-white/10 space-y-2">
              <p className="text-xs font-semibold text-slate-900 dark:text-white">{idx + 1}. {item.q}</p>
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
                      {opt}
                    </button>
                  );
                })}
              </div>
              {mcqPicks[idx] !== undefined && (
                <p className="flex items-start gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                  <CheckCircle2 className={`h-3.5 w-3.5 shrink-0 mt-0.5 ${mcqPicks[idx] === item.ans ? 'text-emerald-600' : 'text-amber-500'}`} />
                  <span>{item.exp}</span>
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
      why: 'ফটোগ্রাফিক ক্যামেরা ও মানব চক্ষু উভয়েই উত্তল লেন্সের সাহায্যে পেছনের আলোক-সংবেদনশীল পর্দায় বাস্তব ও উল্টো প্রতিবিম্ব গঠন করে। কিন্তু ক্যামেরার লেন্স শক্ত কাচের তৈরি বলে এর ফোকাস দূরত্ব f পরিবর্তন করা যায় না; তাই বস্তুর দূরত্ব অনুযায়ী লেন্সকে সামনে-পেছনে সরিয়ে v পরিবর্তন করে ফোকাস করতে হয়। অন্যদিকে চোখের স্ফটিক লেন্স নমনীয় হওয়ায় সিলিয়ারি পেশি এর বক্রতা ও ফোকাস দূরত্ব f পরিবর্তন করে স্থির রেটিনাতেই স্পষ্ট বিম্ব ফেলে।',
      practical: 'একটি উত্তল লেন্স, ডায়াফ্রাম স্টপ ও সাদা পর্দা নিয়ে ক্যামেরার মতো ডায়াফ্রাম ছিদ্র ছোট-বড় করে পর্দার প্রতিবিম্বের উজ্জ্বলতা ও ক্ষেত্রগভীরতা (Depth of Field) পরীক্ষা করা যায়। একইভাবে উজ্জ্বল বাতি, কনডেনসার ও একটি উল্টো স্বচ্ছ স্লাইড ব্যবহার করে দূরের দেয়ালে সোজা ও বিশাল বিবর্ধিত প্রজেকশন গঠন করা যায়।',
      application: 'ডিএসএলআর ও স্মার্টফোন ক্যামেরার অটোফোকাস এবং অ্যাপারচার নিয়ন্ত্রণ থেকে শুরু করে সিনেমাহল প্রজেক্টর, শ্রেণিকক্ষের মাল্টিমিডিয়া ও এলসিডি/এলইডি প্রজেক্টরে এই নীতি সরাসরি ব্যবহৃত হয়।',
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

      <StickyCanvasShell title="3D ফটোগ্রাফিক ক্যামেরা, মানব চক্ষু তুলনা ও আলোক প্রক্ষেপক">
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
          {mode === 'camera' && (
            <>
              <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">অ্যাপারচার (D)</div><div className="text-sm font-bold">{apertureMm.toFixed(1)} mm (f/{fNumber})</div></div>
              <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300">লেন্স সরণ (Δv)</div><div className="text-sm font-bold">+{bellowsShiftMm.toFixed(2)} mm</div></div>
              <div className="rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300">আপেক্ষিক আলো</div><div className="text-sm font-bold">{(relBrightness * 100).toFixed(0)}%</div></div>
              <div className="rounded-xl bg-indigo-500/10 p-2"><div className="text-[10.5px] text-indigo-800 dark:text-indigo-300">সমতুল্য শাটার</div><div className="text-sm font-bold">1/{eqShutterDenom} s</div></div>
            </>
          )}
          {mode === 'eye-vs-camera' && (
            <>
              <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300">বস্তুর দূরত্ব (u)</div><div className="text-sm font-bold">{objDistM.toFixed(2)} m</div></div>
              <div className="rounded-xl bg-purple-500/10 p-2"><div className="text-[10.5px] text-purple-800 dark:text-purple-300"><RichMathText text="চক্ষু ফোকাস (f_eye)" /></div><div className="text-sm font-bold">{eyeFCm.toFixed(2)} cm</div></div>
              <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">ক্যামেরা (v)</div><div className="text-sm font-bold">{vMm.toFixed(2)} mm</div></div>
              <div className="rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300">ফোকাস কৌশল</div><div className="text-sm font-bold">চোখ f, ক্যামেরা v</div></div>
            </>
          )}
          {mode === 'projector' && (
            <>
              <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300"><RichMathText text="ফোকাস (f_p)" /></div><div className="text-sm font-bold">{projFocalCm} cm</div></div>
              <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">স্লাইড দূরত্ব (u)</div><div className="text-sm font-bold">{projUCm.toFixed(1)} cm</div></div>
              <div className="rounded-xl bg-indigo-500/10 p-2"><div className="text-[10.5px] text-indigo-800 dark:text-indigo-300">পর্দার দূরত্ব (v)</div><div className="text-sm font-bold">{(projVCm / 100).toFixed(2)} m</div></div>
              <div className="rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300">বিবর্ধন (সোজা)</div><div className="text-sm font-bold">{projMag.toFixed(1)}×</div></div>
            </>
          )}
        </div>
      </StickyCanvasShell>

      <div className="glass-card rounded-2xl p-3.5 space-y-3">
        {(mode === 'camera' || mode === 'eye-vs-camera') && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs font-bold">
            <label>বস্তুর দূরত্ব u: {objDistM.toFixed(2)} m
              <input type="range" min={0.4} max={4.0} step={0.1} value={objDistM} onChange={(e) => setObjDistM(Number(e.target.value))} className="w-full accent-emerald-600" />
            </label>
            <label>ক্যামেরা লেন্স ফোকাস f: {focalMm} mm
              <input type="range" min={35} max={85} step={5} value={focalMm} onChange={(e) => setFocalMm(Number(e.target.value))} className="w-full accent-sky-600" />
            </label>
            <label>f-সংখ্যা (অ্যাপারচার): f/{fNumber}
              <input type="range" min={0} max={F_STOPS.length - 1} step={1} value={fStopIdx} onChange={(e) => setFStopIdx(Number(e.target.value))} className="w-full accent-amber-500" />
            </label>
          </div>
        )}

        {mode === 'projector' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs font-bold">
            <label><RichMathText text={`প্রজেকশন লেন্স ফোকাস f_p: ${projFocalCm} cm`} />
              <input type="range" min={12} max={30} step={2} value={projFocalCm} onChange={(e) => setProjFocalCm(Number(e.target.value))} className="w-full accent-sky-600" />
            </label>
            <label><RichMathText text={`স্লাইড-লেন্স দূরত্ব (u / f_p): ${slideOffsetRatio.toFixed(2)}×`} />
              <input type="range" min={1.06} max={1.55} step={0.02} value={slideOffsetRatio} onChange={(e) => setSlideOffsetRatio(Number(e.target.value))} className="w-full accent-emerald-600" />
            </label>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            setFocalMm(50);
            setFStopIdx(2);
            setObjDistM(1.2);
            setProjFocalCm(20);
            setSlideOffsetRatio(1.16);
          }}
          className="glass-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold"
        >
          <RotateCcw className="h-3.5 w-3.5" /> রিসেট
        </button>
      </div>
    </div>
  );
}
