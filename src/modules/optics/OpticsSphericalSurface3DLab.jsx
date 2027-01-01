import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CheckCircle2, Pause, Play, RotateCcw } from 'lucide-react';
import { FormulaRenderer } from '../../components/FormulaRenderer';
import { StickyCanvasShell } from '../../components/StickyCanvasShell';
import {
  addAngleArc,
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
  { id: 'convex-refraction', label: 'উত্তল প্রতিসারক তল' },
  { id: 'concave-refraction', label: 'অবতল প্রতিসারক তল' },
  { id: 'sign-conventions', label: 'চিহ্ন প্রথার তুলনা' },
  { id: 'glass-bubble', label: 'কাচ গোলকের বায়ু বুদবুদ' },
];

const MEDIUM_PRESETS = [
  { label: 'বায়ু → কাচ', mu1: 1.0, mu2: 1.5 },
  { label: 'পানি → কাচ', mu1: 1.33, mu2: 1.5 },
  { label: 'বায়ু → পানি', mu1: 1.0, mu2: 1.33 },
  { label: 'কাচ → বায়ু', mu1: 1.5, mu2: 1.0 },
];

const WORKED_EXAMPLES = [
  {
    title: 'উত্তল কাচতলে বাস্তব প্রতিবিম্ব নির্ণয়',
    problem: '15 cm বক্রতার ব্যাসার্ধের একটি উত্তল কাচতলের (μ₂ = 1.5) সামনে বায়ুতে (μ₁ = 1.0) 60 cm দূরে একটি বিন্দুবস্তু রাখা হলে প্রতিবিম্ব কোথায় গঠিত হবে?',
    latex: '\\frac{1.0}{60} + \\frac{1.5}{v} = \\frac{1.5 - 1.0}{15} \\implies \\frac{1.5}{v} = \\frac{1}{30} - \\frac{1}{60} = \\frac{1}{60} \\implies v = +90\\text{ cm}',
    steps: [
      'বাস্তব-ধনাত্মক প্রথায় u = +60 cm, R = +15 cm (উত্তল তল), μ₁ = 1.0, μ₂ = 1.5।',
      'গাউসের সমীকরণ: μ₁/u + μ₂/v = (μ₂ − μ₁)/R।',
      'v ধনাত্মক হওয়ায় কাচের ভেতরে মেরু থেকে 90 cm দূরে বাস্তব প্রতিবিম্ব গঠিত হবে।',
    ],
    ans: 'কাচের ভেতরে মেরু থেকে 90 cm দূরে (বাস্তব বিম্ব)',
  },
  {
    title: 'অবতল প্রতিসারক তলে অসদ প্রতিবিম্ব',
    problem: '20 cm বক্রতার ব্যাসার্ধের একটি অবতল কাচতলের (μ₂ = 1.5) সামনে বায়ুতে 30 cm দূরে বস্তু রাখলে প্রতিবিম্বের অবস্থান ও প্রকৃতি নির্ণয় করো।',
    latex: '\\frac{1.0}{30} + \\frac{1.5}{v} = \\frac{1.5 - 1.0}{-20} = -\\frac{1}{40} \\implies \\frac{1.5}{v} = -\\frac{7}{120} \\implies v \\approx -25.71\\text{ cm}',
    steps: [
      'অবতল তলের জন্য বক্রতার কেন্দ্র আপতিত আলোর দিকে থাকে, তাই বাস্তব-ধনাত্মক প্রথায় R = −20 cm।',
      'মান বসিয়ে সমাধান করলে v = −180/7 ≈ −25.71 cm পাওয়া যায়।',
      'ঋণাত্মক চিহ্ন নির্দেশ করে বিম্বটি অসদ এবং বস্তুর দিকেই মেরু থেকে 25.71 cm দূরে অবস্থিত।',
    ],
    ans: 'বস্তুর দিকে মেরু থেকে 25.71 cm দূরে (অসদ বিম্ব)',
  },
  {
    title: 'কাচ গোলকের ভেতরে বায়ু বুদবুদের আপাত অবস্থান',
    problem: '6 cm ব্যাসার্ধের একটি নিরেট কাচ গোলকের (μ = 1.5) কেন্দ্র থেকে 2 cm দূরে একটি বায়ুর বুদবুদ আছে। কাছের দিক ও দূরের দিক থেকে দেখলে বুদবুদটি পৃষ্ঠ থেকে কত গভীরে মনে হবে?',
    latex: '\\frac{1.5}{u} + \\frac{1}{v} = \\frac{1 - 1.5}{-6} = \\frac{1}{12}',
    steps: [
      'আলো বুদবুদ থেকে কাচ (μ₁ = 1.5) পেরিয়ে বায়ুতে (μ₂ = 1.0) বের হয়; কেন্দ্র ভেতরে থাকায় R = −6 cm।',
      'কাছের দিক থেকে: u = 6 − 2 = 4 cm ⇒ 1/v = 1/12 − 1.5/4 = −7/24 ⇒ v ≈ −3.43 cm (পৃষ্ঠের কাছে)।',
      'দূরের দিক থেকে: u = 6 + 2 = 8 cm ⇒ 1/v = 1/12 − 1.5/8 = −5/48 ⇒ v = −9.60 cm (বেশি গভীরে)।',
    ],
    ans: 'কাছ থেকে 3.43 cm ও দূর থেকে 9.60 cm গভীরে',
  },
];

const SPHERICAL_MCQS = [
  {
    q: 'গোলীয় প্রতিসারক তলে গাউসের সমীকরণে বাস্তব-ধনাত্মক প্রথায় কোনটি সঠিক?',
    opts: ['μ₁/u − μ₂/v = (μ₂−μ₁)/R', 'μ₁/u + μ₂/v = (μ₂−μ₁)/R', 'μ₂/u + μ₁/v = (μ₁−μ₂)/R', '1/u + 1/v = (μ₂−μ₁)/R'],
    ans: 1,
    exp: 'বাস্তব-ধনাত্মক প্রথায় μ₁/u + μ₂/v = (μ₂ − μ₁)/R, যেখানে বাস্তব দূরত্ব ধনাত্মক ও অসদ দূরত্ব ঋণাত্মক।',
  },
  {
    q: 'নতুন কার্তেসীয় প্রথায় উত্তল প্রতিসারক তলের বক্রতার ব্যাসার্ধ R-এর চিহ্ন কী হবে (আলো বাম থেকে ডানে)?',
    opts: ['ঋণাত্মক (−)', 'ধনাত্মক (+)', 'শূন্য', 'μ₁-এর ওপর নির্ভরশীল'],
    ans: 1,
    exp: 'উত্তল তলের বক্রতার কেন্দ্র C আলোর গতির দিকে (ডান পাশে) থাকে বলে কার্তেসীয় প্রথায় R ধনাত্মক।',
  },
  {
    q: 'একটি কাচ গোলকের ঠিক কেন্দ্রে থাকা বায়ুর বুদবুদকে বাইরে থেকে দেখলে কোথায় দেখা যাবে?',
    opts: ['পৃষ্ঠের খুব কাছে', 'ঠিক কেন্দ্রেই', 'গোলকের বাইরে', 'অদৃশ্য'],
    ans: 1,
    exp: 'কেন্দ্র থেকে নির্গত সব রশ্মি পৃষ্ঠে লম্বভাবে আপতিত হয় (i = 0°), তাই কোনো বেঁকে যাওয়া ঘটে না; v = −R।',
  },
  {
    q: 'বায়ু (μ₁ = 1) থেকে উত্তল কাচতলে (μ₂ = 1.5, R = 10 cm) সমান্তরাল আলোকরশ্মি পড়লে কোথায় মিলিত হবে?',
    opts: ['15 cm', '20 cm', '30 cm', '45 cm'],
    ans: 2,
    exp: 'u = ∞ বসালে 1.5/v = (1.5 − 1)/10 = 1/20 ⇒ v = 30 cm।',
  },
  {
    q: 'কাচ গোলকের কেন্দ্র থেকে একটু সরে থাকা বায়ু বুদবুদকে কাছের দিক থেকে দেখলে তার আপাত দূরত্ব প্রকৃত দূরত্বের চেয়ে—',
    opts: ['বেশি হয়', 'কম হয়', 'সমান থাকে', 'দ্বিগুণ হয়'],
    ans: 1,
    exp: 'যেমন u = 4 cm হলে v = −3.43 cm পাওয়া যায়; অর্থাৎ বুদবুদকে প্রকৃত অবস্থানের চেয়ে পৃষ্ঠের কাছে দেখা যায়।',
  },
];

function solveRefraction(u, R_signed, mu1, mu2) {
  if (Math.abs(u) < 1e-4) return { v: 0, isInfinite: false, isReal: false, power: 0 };
  const power = (mu2 - mu1) / R_signed;
  const rhs = power - mu1 / u;
  if (Math.abs(rhs) < 1e-4) {
    return { v: Infinity, isInfinite: true, isReal: true, power };
  }
  const v = mu2 / rhs;
  return { v, isInfinite: false, isReal: v > 0, power };
}

function buildSphericalCapGlass(radius, aperture, isConvex, isDark, isSoftwareGl) {
  const group = new THREE.Group();
  const glassMat = createPrismGlassMaterial(isSoftwareGl, isDark ? 0x38bdf8 : 0x0ea5e9, 1.52);
  const edgeMat = new THREE.MeshBasicMaterial({
    color: isDark ? 0x7dd3fc : 0x0284c7,
    transparent: true,
    opacity: 0.45,
  });

  const blockDepth = 4.2;
  const rEff = Math.max(aperture + 0.35, radius);
  const sag = rEff - Math.sqrt(Math.max(0.01, rEff * rEff - aperture * aperture));

  const pts = [];
  const segs = 22;
  if (isConvex) {
    // Pole at (0, 0), curves right (+x) as y increases
    for (let i = 0; i <= segs; i++) {
      const y = (i / segs) * aperture;
      const x = rEff - Math.sqrt(Math.max(0.01, rEff * rEff - y * y));
      pts.push(new THREE.Vector2(y, x));
    }
    pts.push(new THREE.Vector2(aperture, blockDepth));
    pts.push(new THREE.Vector2(0.001, blockDepth));
  } else {
    // Concave front: Pole at (0, 0), curves left (-x) as y increases
    for (let i = 0; i <= segs; i++) {
      const y = (i / segs) * aperture;
      const x = -(rEff - Math.sqrt(Math.max(0.01, rEff * rEff - y * y)));
      pts.push(new THREE.Vector2(y, x));
    }
    pts.push(new THREE.Vector2(aperture, blockDepth));
    pts.push(new THREE.Vector2(0.001, blockDepth));
  }

  const latheGeom = new THREE.LatheGeometry(pts, 40);
  latheGeom.rotateZ(-Math.PI / 2); // Lathe Y axis becomes +X optical axis
  const glassMesh = new THREE.Mesh(latheGeom, glassMat);
  glassMesh.renderOrder = 2;
  group.add(glassMesh);

  // Subtle rim ring around the aperture for optical precision look
  const rimX = isConvex ? sag : -sag;
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(aperture, 0.036, 12, 48),
    new THREE.MeshStandardMaterial({
      color: isDark ? 0x64748b : 0x475569,
      roughness: 0.3,
      metalness: 0.8,
    })
  );
  rim.rotation.y = Math.PI / 2;
  rim.position.set(rimX, 0, 0);
  group.add(rim);

  // Rear ring
  const backRing = new THREE.Mesh(new THREE.TorusGeometry(aperture, 0.025, 10, 48), edgeMat);
  backRing.rotation.y = Math.PI / 2;
  backRing.position.set(blockDepth, 0, 0);
  group.add(backRing);

  // Grounded brushed stand cradle
  const standMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x334155 : 0x64748b,
    roughness: 0.4,
    metalness: 0.72,
  });
  const basePlate = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 1.8), standMat);
  basePlate.position.set(blockDepth * 0.48, -aperture - 0.56, 0);
  group.add(basePlate);
  const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.55, 16), standMat);
  strut.position.set(blockDepth * 0.48, -aperture - 0.25, 0);
  group.add(strut);

  return { group, sag, rEff };
}

function buildObjectPin(color, emissive, height = 0.72, opacity = 1.0) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity: opacity < 1 ? 0.35 : 0.25,
    roughness: 0.3,
    metalness: 0.2,
    transparent: opacity < 1,
    opacity,
  });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, height, 12), mat);
  shaft.position.y = height / 2;
  g.add(shaft);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.24, 14), mat);
  tip.position.y = height + 0.08;
  g.add(tip);
  return g;
}

export function OpticsSphericalSurface3DLab({ activeTab = 'simulation' }) {
  const isDark = useIsDarkMode();
  const [mode, setMode] = useState('convex-refraction');
  const [uCm, setUCm] = useState(36);
  const [rCm, setRCm] = useState(15);
  const [mu1, setMu1] = useState(1.0);
  const [mu2, setMu2] = useState(1.5);
  const [convention, setConvention] = useState('real-positive'); // 'real-positive' | 'cartesian'
  const [signSurface, setSignSurface] = useState('convex'); // 'convex' | 'concave'
  const [bubbleOffsetFrac, setBubbleOffsetFrac] = useState(-0.35); // -0.75 (near) to +0.75 (far)
  const [sphereRCm, setSphereRCm] = useState(6.0);
  const [sphereMu, setSphereMu] = useState(1.5);
  const [mcqPicks, setMcqPicks] = useState({});
  const [playing, setPlaying] = useState(true);

  const activeSurface = mode === 'concave-refraction' ? 'concave' : mode === 'convex-refraction' ? 'convex' : signSurface;
  const rSigned = activeSurface === 'convex' ? rCm : -rCm;

  const refractionRes = useMemo(
    () => solveRefraction(uCm, rSigned, mu1, mu2),
    [uCm, rSigned, mu1, mu2]
  );

  // Bubble calculation: observer stands on the left (-x) looking into front pole P at x = -R
  // Offset is relative to center (0): negative = closer to observer (near side), positive = farther side
  const bubbleU = Math.max(0.8, sphereRCm * (1 + bubbleOffsetFrac));
  const bubbleRes = useMemo(
    () => solveRefraction(bubbleU, -sphereRCm, sphereMu, 1.0),
    [bubbleU, sphereRCm, sphereMu]
  );
  const bubbleAppDepth = bubbleRes.isInfinite ? Infinity : Math.abs(bubbleRes.v);
  const bubbleShift = Number.isFinite(bubbleAppDepth) ? bubbleAppDepth - bubbleU : 0;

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
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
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

    const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 90);
    camera.position.set(1.2, 2.3, 10.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4.0;
    controls.maxDistance = 20.0;
    controls.target.set(0.3, 0, 0);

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
      for (let i = 0; i < tracks.length; i++) {
        updateArrowTrack(tracks[i], animRef.current.progress);
      }
      controls.update();
      renderer.render(scene, camera);
      if (isSoftwareGl) {
        scheduleAfterDraw(renderer, () => disposed, (t) => { frameId = t; }, tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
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
    if (mode === 'glass-bubble') {
      api.camera.position.set(-2.2, 1.85, 8.6);
      api.controls.target.set(-0.2, 0, 0);
    } else if (mode === 'sign-conventions') {
      api.camera.position.set(0.2, 2.0, 10.6);
      api.controls.target.set(0.2, 0.1, 0);
    } else {
      api.camera.position.set(1.0, 2.25, 10.4);
      api.controls.target.set(0.4, 0, 0);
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

    const labelBg = isDark ? 'rgba(15,23,42,0.88)' : 'rgba(255,255,255,0.92)';
    const labelCol = isDark ? '#f8fafc' : '#0f172a';
    root.add(createOpticalBenchFloor(isDark, -2.26, 24));
    if (mode !== 'glass-bubble') {
      root.add(createRulerOpticalBench(isDark, -2.08, 12.2));
    }

    if (mode === 'glass-bubble') {
      const Rvis = 1.95;
      // Glass sphere centered at (0, 0, 0)
      const sphereMat = createPrismGlassMaterial(isSoftwareGl, isDark ? 0x38bdf8 : 0x0ea5e9, sphereMu);
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(Rvis, 40, 28), sphereMat);
      sphere.renderOrder = 2;
      root.add(sphere);

      // Subtle latitude ring for 3D spherical read
      const eqRing = new THREE.Mesh(
        new THREE.TorusGeometry(Rvis, 0.02, 10, 64),
        new THREE.MeshBasicMaterial({ color: isDark ? 0x7dd3fc : 0x0284c7, transparent: true, opacity: 0.45 })
      );
      eqRing.rotation.x = Math.PI / 2;
      root.add(eqRing);

      // Grounded brass cradle stand
      const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.28, metalness: 0.82 });
      const darkMetal = new THREE.MeshStandardMaterial({ color: isDark ? 0x334155 : 0x475569, roughness: 0.42, metalness: 0.72 });
      const cradle = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.06, 12, 36), brassMat);
      cradle.rotation.x = Math.PI / 2;
      cradle.position.y = -Rvis + 0.1;
      root.add(cradle);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.28, 18), darkMetal);
      stem.position.y = -Rvis - 0.04;
      root.add(stem);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.15, 0.12, 28), darkMetal);
      foot.position.y = -Rvis - 0.18;
      root.add(foot);

      // Optical axis through sphere
      addDashedSegment(root, new THREE.Vector3(-4.4, 0, 0), new THREE.Vector3(3.2, 0, 0), isDark ? 0x94a3b8 : 0x475569);

      // Center C & front Pole P (observer looks from left -x!)
      const C = new THREE.Vector3(0, 0, 0);
      const P = new THREE.Vector3(-Rvis, 0, 0);
      const cDot = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 14), new THREE.MeshBasicMaterial({ color: 0xf43f5e }));
      cDot.position.copy(C);
      root.add(cDot);
      const pDot = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 14), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      pDot.position.copy(P);
      root.add(pDot);

      // Real air bubble O
      const bubbleX = bubbleOffsetFrac * Rvis;
      const O = new THREE.Vector3(bubbleX, 0, 0);
      const bubble = new THREE.Mesh(
        new THREE.SphereGeometry(0.19, 20, 16),
        new THREE.MeshPhysicalMaterial({
          color: 0xf8fafc,
          emissive: 0xf59e0b,
          emissiveIntensity: 0.35,
          roughness: 0.08,
          metalness: 0.15,
          transparent: true,
          opacity: 0.92,
        })
      );
      bubble.position.copy(O);
      root.add(bubble);

      // Apparent virtual image I inside sphere
      const appFrac = Number.isFinite(bubbleAppDepth) ? Math.min(2.15, bubbleAppDepth / sphereRCm) : 2.15;
      const imgX = -Rvis + appFrac * Rvis;
      const I = new THREE.Vector3(imgX, 0, 0);
      const vBubble = new THREE.Mesh(
        new THREE.SphereGeometry(0.17, 18, 14),
        new THREE.MeshStandardMaterial({
          color: 0xa855f7,
          emissive: 0x7e22ce,
          emissiveIntensity: 0.45,
          transparent: true,
          opacity: 0.68,
        })
      );
      vBubble.position.copy(I);
      root.add(vBubble);

      // Rays from bubble toward front surface (left side) and into air toward observer
      const yHit = 0.72;
      const xHit = -Math.sqrt(Math.max(0.05, Rvis * Rvis - yHit * yHit));
      const M = new THREE.Vector3(xHit, yHit, 0);
      addArrowSegment(root, O, P, 0.028, 0xfbbf24);
      addArrowSegment(root, P, new THREE.Vector3(-4.1, 0, 0), 0.028, 0xfbbf24);

      // Normal line from C through M outward
      const normDir = new THREE.Vector3().subVectors(M, C).normalize();
      addDashedSegment(root, C, M.clone().addScaledVector(normDir, 1.15), 0x94a3b8);

      // Incident ray O -> M
      addArrowSegment(root, O, M, 0.038, 0xf59e0b);
      // Refracted ray emerging from M along direction from virtual image I -> M
      const outDir = Number.isFinite(bubbleAppDepth)
        ? new THREE.Vector3().subVectors(M, I).normalize()
        : new THREE.Vector3(-1, 0, 0);
      if (outDir.x > -0.2) outDir.set(-0.92, 0.35, 0).normalize();
      const eyePt = M.clone().addScaledVector(outDir, 2.3);
      addArrowSegment(root, M, eyePt, 0.038, 0xa855f7);
      spawnArrowTrack(root, tracks, [O, M, eyePt], 0xfbbf24, { count: 2, scale: 0.92, speedFactor: 0.88 });
      // Backward dashed extension M -> I
      addDashedSegment(root, M, I, 0xa855f7);

      // Labels
      const lO = createLabelSprite(`বুদবুদ O (u = ${bubbleU.toFixed(1)} cm)`, { bg: 'rgba(217,119,6,0.9)', color: '#fff', scale: 0.32 });
      lO.position.set(bubbleX, -0.52, 0.2);
      root.add(lO);
      const lI = createLabelSprite(
        Number.isFinite(bubbleAppDepth) ? `আপাত বিম্ব I (${bubbleAppDepth.toFixed(2)} cm)` : 'অসীমে বিম্ব',
        { bg: 'rgba(126,34,206,0.9)', color: '#fff', scale: 0.31 }
      );
      lI.position.set(imgX, 0.62, 0.25);
      root.add(lI);
      const lC = createLabelSprite('C', { bg: 'rgba(225,29,72,0.9)', color: '#fff', scale: 0.28 });
      lC.position.set(0.18, -0.28, 0.1);
      root.add(lC);
      const lP = createLabelSprite('P', { bg: labelBg, color: labelCol, scale: 0.28 });
      lP.position.set(-Rvis - 0.18, -0.32, 0.1);
      root.add(lP);
      const lEye = createLabelSprite('পর্যবেক্ষকের চোখ (বায়ু)', { bg: labelBg, color: labelCol, scale: 0.3 });
      lEye.position.set(eyePt.x, eyePt.y + 0.34, 0.2);
      root.add(lEye);
    } else {
      // Convex, Concave, or Sign-Convention view
      const isConvex = activeSurface === 'convex';
      const rVis = Math.min(3.4, Math.max(2.0, rCm * 0.14));
      const { group: glassGroup } = buildSphericalCapGlass(rVis, 1.48, isConvex, isDark, isSoftwareGl);
      root.add(glassGroup);

      // Principal axis
      addDashedSegment(root, new THREE.Vector3(-5.0, 0, 0), new THREE.Vector3(5.6, 0, 0), isDark ? 0x94a3b8 : 0x475569);

      // Pole P at origin
      const P = new THREE.Vector3(0, 0, 0);
      const pSphere = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 14), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      pSphere.position.copy(P);
      root.add(pSphere);

      // Center of curvature C
      const cX = isConvex ? rVis : -rVis;
      const C = new THREE.Vector3(cX, 0, 0);
      const cSphere = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 14), new THREE.MeshBasicMaterial({ color: 0xf43f5e }));
      cSphere.position.copy(C);
      root.add(cSphere);

      // Object O on left side (-x)
      const uVis = Math.min(4.2, Math.max(1.15, uCm * 0.08));
      const O = new THREE.Vector3(-uVis, 0, 0);
      const objPin = buildObjectPin(0xf59e0b, 0xd97706, 0.68, 1.0);
      objPin.position.copy(O);
      root.add(objPin);

      // Compute image I coordinate visually clamped nicely
      const hasFiniteV = !refractionRes.isInfinite;
      const vPhysical = refractionRes.v;
      const vVis = hasFiniteV
        ? Math.sign(vPhysical) * Math.min(4.6, Math.max(0.85, Math.abs(vPhysical) * 0.068))
        : 4.8;
      const I = new THREE.Vector3(vVis, 0, 0);

      if (hasFiniteV) {
        const imgPin = buildObjectPin(
          refractionRes.isReal ? 0x10b981 : 0xa855f7,
          refractionRes.isReal ? 0x059669 : 0x7e22ce,
          0.62,
          refractionRes.isReal ? 1.0 : 0.68
        );
        imgPin.position.copy(I);
        if (refractionRes.isReal) {
          imgPin.rotation.z = Math.PI;
          imgPin.position.y = 0;
        }
        root.add(imgPin);
      }

      // Hit point M on curved front face
      const yM = 0.86;
      const sagM = rVis - Math.sqrt(Math.max(0.05, rVis * rVis - yM * yM));
      const M = new THREE.Vector3(isConvex ? sagM : -sagM, yM, 0);

      // Axial ray
      addArrowSegment(root, O, P, 0.03, 0xfbbf24);
      addArrowSegment(root, P, new THREE.Vector3(hasFiniteV && refractionRes.isReal ? Math.max(vVis, 2.8) : 4.2, 0, 0), 0.03, 0xfbbf24);

      // Normal CM extended across surface
      const normDir = new THREE.Vector3().subVectors(M, C).normalize();
      if (isConvex) {
        addDashedSegment(root, C, M.clone().addScaledVector(normDir, 1.35), 0x94a3b8);
      } else {
        addDashedSegment(root, C, M.clone().addScaledVector(normDir, 1.35), 0x94a3b8);
      }

      // Incident ray O -> M
      addArrowSegment(root, O, M, 0.038, 0xf59e0b);

      // Angle arc for incidence angle i
      const incFromM = new THREE.Vector3().subVectors(O, M).normalize();
      const outNorm = isConvex ? normDir : normDir.clone().negate();
      addAngleArc(root, M, incFromM, outNorm, 0.42, 0xfbbf24);

      // Refracted ray with animated directional light arrows
      if (!hasFiniteV) {
        const farPar = new THREE.Vector3(4.5, yM, 0);
        addArrowSegment(root, M, farPar, 0.04, 0x38bdf8);
        spawnArrowTrack(root, tracks, [O, M, farPar], 0xfbbf24, { count: 2, scale: 0.94, speedFactor: 0.88 });
      } else if (refractionRes.isReal) {
        addArrowSegment(root, M, I, 0.04, 0x10b981);
        spawnArrowTrack(root, tracks, [O, M, I], 0xfbbf24, { count: 2, scale: 0.94, speedFactor: 0.88 });
      } else {
        const outDir = new THREE.Vector3().subVectors(M, I).normalize();
        const farPt = M.clone().addScaledVector(outDir, 3.6);
        addArrowSegment(root, M, farPt, 0.04, 0xa855f7);
        addDashedSegment(root, M, I, 0xa855f7);
        spawnArrowTrack(root, tracks, [O, M, farPt], 0xfbbf24, { count: 2, scale: 0.94, speedFactor: 0.88 });
      }
      spawnArrowTrack(root, tracks, [O, new THREE.Vector3(hasFiniteV && refractionRes.isReal ? Math.max(vVis, 2.8) : 4.2, 0, 0)], 0x38bdf8, { count: 1, scale: 0.84, speedFactor: 0.82, phaseBase: 0.35 });

      // Sign Convention Overlay Indicators in 3D
      if (mode === 'sign-conventions') {
        // Light direction arrow above axis
        addArrowSegment(root, new THREE.Vector3(-3.0, 1.85, 0), new THREE.Vector3(2.5, 1.85, 0), 0.045, 0xf59e0b);
        const lDir = createLabelSprite('আপতিত আলোর দিক (+)', { bg: 'rgba(217,119,6,0.9)', color: '#fff', scale: 0.34 });
        lDir.position.set(-0.25, 2.22, 0.1);
        root.add(lDir);

        const isCart = convention === 'cartesian';
        const lLeft = createLabelSprite(isCart ? 'বাম দিক (−)' : 'বাস্তব বস্তু (+u)', {
          bg: isCart ? 'rgba(225,29,72,0.88)' : 'rgba(5,150,105,0.88)',
          color: '#fff',
          scale: 0.31,
        });
        lLeft.position.set(-2.5, -1.05, 0.2);
        root.add(lLeft);

        const lRight = createLabelSprite(isCart ? 'ডান দিক (+)' : 'বাস্তব বিম্ব (+v)', {
          bg: 'rgba(5,150,105,0.88)',
          color: '#fff',
          scale: 0.31,
        });
        lRight.position.set(2.5, -1.05, 0.2);
        root.add(lRight);
      }

      // Clean floating Bengali labels
      const lO = createLabelSprite(`বস্তু O (u=${uCm})`, { bg: 'rgba(217,119,6,0.9)', color: '#fff', scale: 0.3 });
      lO.position.set(O.x, 1.12, 0.15);
      root.add(lO);
      const lP = createLabelSprite('মেরু P', { bg: labelBg, color: labelCol, scale: 0.28 });
      lP.position.set(0, -0.45, 0.15);
      root.add(lP);
      const lC = createLabelSprite(`C (R=${rSigned > 0 ? '+' : ''}${rSigned})`, { bg: 'rgba(225,29,72,0.9)', color: '#fff', scale: 0.28 });
      lC.position.set(C.x, -0.45, 0.15);
      root.add(lC);
      if (hasFiniteV) {
        const lI = createLabelSprite(
          `${refractionRes.isReal ? 'বাস্তব' : 'অসদ'} বিম্ব I (v=${vPhysical.toFixed(1)})`,
          { bg: refractionRes.isReal ? 'rgba(5,150,105,0.9)' : 'rgba(126,34,206,0.9)', color: '#fff', scale: 0.3 }
        );
        lI.position.set(I.x, refractionRes.isReal ? -1.0 : 1.05, 0.2);
        root.add(lI);
      }
      const lM = createLabelSprite('M', { bg: labelBg, color: labelCol, scale: 0.26 });
      lM.position.set(M.x, M.y + 0.32, 0.1);
      root.add(lM);
      const lMu = createLabelSprite(`μ₁=${mu1.toFixed(2)}  |  μ₂=${mu2.toFixed(2)}`, { bg: labelBg, color: labelCol, scale: 0.3 });
      lMu.position.set(0.2, -1.55, 0.2);
      root.add(lMu);
    }

    animRef.current.tracks = tracks;
  }, [
    mode,
    activeSurface,
    uCm,
    rCm,
    rSigned,
    mu1,
    mu2,
    convention,
    refractionRes,
    bubbleOffsetFrac,
    bubbleU,
    bubbleAppDepth,
    sphereRCm,
    sphereMu,
    isDark,
  ]);

  if (activeTab === 'formula') {
    return (
      <div className="space-y-4">
        <div className="glass-card rounded-2xl p-4 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            গোলীয় প্রতিসারক তলে গাউসের সমীকরণ ও চিহ্ন প্রথা
          </h2>
          <FormulaRenderer latex="\text{বাস্তব-ধনাত্মক প্রথা: } \frac{\mu_1}{u} + \frac{\mu_2}{v} = \frac{\mu_2 - \mu_1}{R}" />
          <FormulaRenderer latex="\text{নতুন কার্তেসীয় প্রথা: } \frac{\mu_2}{v} - \frac{\mu_1}{u} = \frac{\mu_2 - \mu_1}{R}" />
          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">
            উপাক্ষীয় রশ্মির জন্য স্নেলের সূত্রকে μ₁i ≈ μ₂r লিখে ত্রিভুজের বহিঃস্থ কোণ সম্পর্ক (i = α + γ এবং γ = r + β) ব্যবহার করলেই সরাসরি গাউসের সাধারণ সমীকরণ পাওয়া যায়। এখানে উত্তল তলে R ধনাত্মক এবং অবতল তলে R ঋণাত্মক (আলো বাম থেকে ডানে গেলে)।
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/10">
                  <th className="py-2 pr-3 font-bold">রাশি</th>
                  <th className="py-2 pr-3 font-bold text-emerald-700 dark:text-emerald-300">বাস্তব-ধনাত্মক</th>
                  <th className="py-2 font-bold text-sky-700 dark:text-sky-300">কার্তেসীয় প্রথা</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-slate-700 dark:text-slate-200">
                <tr><td className="py-1.5 pr-3">বাস্তব বস্তু (u)</td><td className="py-1.5 pr-3">ধনাত্মক (+)</td><td className="py-1.5">ঋণাত্মক (−)</td></tr>
                <tr><td className="py-1.5 pr-3">বাস্তব প্রতিবিম্ব (v)</td><td className="py-1.5 pr-3">ধনাত্মক (+)</td><td className="py-1.5">ধনাত্মক (+)</td></tr>
                <tr><td className="py-1.5 pr-3">অসদ প্রতিবিম্ব (v)</td><td className="py-1.5 pr-3">ঋণাত্মক (−)</td><td className="py-1.5">ঋণাত্মক (−)</td></tr>
                <tr><td className="py-1.5 pr-3">উত্তল তলের ব্যাসার্ধ (R)</td><td className="py-1.5 pr-3">ধনাত্মক (+)</td><td className="py-1.5">ধনাত্মক (+)</td></tr>
                <tr><td className="py-1.5 pr-3">অবতল তলের ব্যাসার্ধ (R)</td><td className="py-1.5 pr-3">ঋণাত্মক (−)</td><td className="py-1.5">ঋণাত্মক (−)</td></tr>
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
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">দ্রুত যাচাই কুইজ</h3>
          {SPHERICAL_MCQS.map((item, idx) => (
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
      why: 'সমতল তলে সব অভিলম্ব সমান্তরাল থাকে, কিন্তু গোলীয় তলে প্রতিটি বিন্দুর অভিলম্ব বক্রতার কেন্দ্র C দিয়ে যায়। তাই তলের বক্রতার ওপর নির্ভর করে রশ্মি একত্রিত (উত্তল) অথবা ছড়িয়ে পড়ে (অবতল) প্রতিবিম্ব তৈরি করে।',
      practical: 'একটি কাচের গোলকের ভেতরে বায়ুর বুদবুদ বা রঙিন বিন্দু থাকলে দুই বিপরীত দিক থেকে স্কেল দিয়ে পর্যবেক্ষণ করলে কাছের দিক থেকে সেটি পৃষ্ঠের কাছে ও দূরের দিক থেকে বেশি গভীরে দেখা যায়—এটি গোলীয় প্রতিসরণের চমৎকার প্রমাণ।',
      application: 'মানুষের চোখের কর্নিয়া, ক্যামেরার প্রথম লেন্স, অ্যাকুয়ারিয়ামের গোল কাচপাত্র এবং আলোকীয় যন্ত্রের প্রতিটি লেন্স নকশার ভিত্তি হলো গোলীয় প্রতিসারক তলের গাউসের সমীকরণ।',
    }[activeTab];
    return <div className="glass-card rounded-2xl p-4 text-sm leading-relaxed text-slate-700 dark:text-slate-200">{body}</div>;
  }

  const cartU = -uCm;
  const cartV = refractionRes.isInfinite ? '∞' : `${refractionRes.v.toFixed(2)}`;
  const rpV = refractionRes.isInfinite ? '∞' : `${refractionRes.v.toFixed(2)}`;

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

      <StickyCanvasShell title="3D গোলীয় প্রতিসারক তল ও বায়ু বুদবুদ ল্যাব">
        <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 dark:border-white/10">
          <div ref={mountRef} className="sim-canvas-stage h-[310px] w-full sm:h-[375px]" />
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
          {mode !== 'glass-bubble' ? (
            <>
              <div className="rounded-xl bg-amber-500/10 p-2">
                <div className="text-[10.5px] text-amber-800 dark:text-amber-300">বস্তুর দূরত্ব (u)</div>
                <div className="text-sm font-bold">{mode === 'sign-conventions' && convention === 'cartesian' ? `${cartU}` : `+${uCm}`} cm</div>
              </div>
              <div className="rounded-xl bg-rose-500/10 p-2">
                <div className="text-[10.5px] text-rose-800 dark:text-rose-300">ব্যাসার্ধ (R)</div>
                <div className="text-sm font-bold">{rSigned > 0 ? `+${rSigned}` : rSigned} cm</div>
              </div>
              <div className="rounded-xl bg-emerald-500/10 p-2">
                <div className="text-[10.5px] text-emerald-800 dark:text-emerald-300">বিম্বের দূরত্ব (v)</div>
                <div className="text-sm font-bold">{refractionRes.isInfinite ? '∞' : `${refractionRes.v > 0 ? '+' : ''}${refractionRes.v.toFixed(1)} cm`}</div>
              </div>
              <div className="rounded-xl bg-indigo-500/10 p-2">
                <div className="text-[10.5px] text-indigo-800 dark:text-indigo-300">প্রতিবিম্বের প্রকৃতি</div>
                <div className="text-sm font-bold">{refractionRes.isInfinite ? 'অসীমে' : refractionRes.isReal ? 'বাস্তব' : 'অসদ'}</div>
              </div>
            </>
          ) : (
            <>
              <div className="rounded-xl bg-amber-500/10 p-2">
                <div className="text-[10.5px] text-amber-800 dark:text-amber-300">পৃষ্ঠ থেকে প্রকৃত (u)</div>
                <div className="text-sm font-bold">{bubbleU.toFixed(2)} cm</div>
              </div>
              <div className="rounded-xl bg-purple-500/10 p-2">
                <div className="text-[10.5px] text-purple-800 dark:text-purple-300">আপাত গভীরতা (|v|)</div>
                <div className="text-sm font-bold">{Number.isFinite(bubbleAppDepth) ? `${bubbleAppDepth.toFixed(2)} cm` : '∞'}</div>
              </div>
              <div className="rounded-xl bg-sky-500/10 p-2">
                <div className="text-[10.5px] text-sky-800 dark:text-sky-300">অবস্থান তুলনা</div>
                <div className="text-sm font-bold">
                  {Math.abs(bubbleOffsetFrac) < 0.04 ? 'ঠিক কেন্দ্রে' : bubbleShift < 0 ? 'কাছে দেখা যায়' : 'দূরে দেখা যায়'}
                </div>
              </div>
              <div className="rounded-xl bg-emerald-500/10 p-2">
                <div className="text-[10.5px] text-emerald-800 dark:text-emerald-300">আপাত সরণ</div>
                <div className="text-sm font-bold">{bubbleShift > 0 ? `+${bubbleShift.toFixed(2)}` : bubbleShift.toFixed(2)} cm</div>
              </div>
            </>
          )}
        </div>
      </StickyCanvasShell>

      {mode === 'sign-conventions' && (
        <div className="glass-card rounded-2xl p-3.5 space-y-2.5">
          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={() => setConvention('real-positive')} className={`rounded-lg px-2.5 py-1 text-xs font-bold ${convention === 'real-positive' ? 'bg-emerald-600 text-white' : 'glass-pill'}`}>বাস্তব-ধনাত্মক প্রথা</button>
            <button type="button" onClick={() => setConvention('cartesian')} className={`rounded-lg px-2.5 py-1 text-xs font-bold ${convention === 'cartesian' ? 'bg-sky-600 text-white' : 'glass-pill'}`}>নতুন কার্তেসীয় প্রথা</button>
            <button type="button" onClick={() => setSignSurface('convex')} className={`rounded-lg px-2.5 py-1 text-xs font-bold ${signSurface === 'convex' ? 'bg-indigo-600 text-white' : 'glass-pill'}`}>উত্তল তল</button>
            <button type="button" onClick={() => setSignSurface('concave')} className={`rounded-lg px-2.5 py-1 text-xs font-bold ${signSurface === 'concave' ? 'bg-rose-600 text-white' : 'glass-pill'}`}>অবতল তল</button>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
            <div className="rounded-xl bg-emerald-500/10 p-2.5 space-y-1">
              <div className="font-bold text-emerald-800 dark:text-emerald-200">বাস্তব-ধনাত্মক প্রথা</div>
              <FormulaRenderer latex={`\\frac{${mu1.toFixed(1)}}{${uCm}} + \\frac{${mu2.toFixed(1)}}{v} = \\frac{${(mu2 - mu1).toFixed(2)}}{${rSigned}} \\Rightarrow v = ${rpV}\\text{ cm}`} />
            </div>
            <div className="rounded-xl bg-sky-500/10 p-2.5 space-y-1">
              <div className="font-bold text-sky-800 dark:text-sky-200">নতুন কার্তেসীয় প্রথা</div>
              <FormulaRenderer latex={`\\frac{${mu2.toFixed(1)}}{v} - \\frac{${mu1.toFixed(1)}}{${cartU}} = \\frac{${(mu2 - mu1).toFixed(2)}}{${rSigned}} \\Rightarrow v = ${cartV}\\text{ cm}`} />
            </div>
          </div>
        </div>
      )}

      <div className="glass-card rounded-2xl p-3.5 space-y-3">
        {mode !== 'glass-bubble' ? (
          <>
            <div className="flex flex-wrap gap-1.5">
              {MEDIUM_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => { setMu1(p.mu1); setMu2(p.mu2); }}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                    Math.abs(mu1 - p.mu1) < 0.01 && Math.abs(mu2 - p.mu2) < 0.01 ? 'bg-cyan-600 text-white' : 'glass-pill text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs font-bold">
              <label>বস্তুর দূরত্ব u: {uCm} cm<input type="range" min={8} max={75} step={1} value={uCm} onChange={(e) => setUCm(Number(e.target.value))} className="w-full accent-amber-500" /></label>
              <label>বক্রতার ব্যাসার্ধ |R|: {rCm} cm<input type="range" min={6} max={35} step={1} value={rCm} onChange={(e) => setRCm(Number(e.target.value))} className="w-full accent-rose-500" /></label>
              <label>১ম মাধ্যম μ₁: {mu1.toFixed(2)}<input type="range" min={1.0} max={2.0} step={0.01} value={mu1} onChange={(e) => setMu1(Number(e.target.value))} className="w-full accent-sky-600" /></label>
              <label>২য় মাধ্যম μ₂: {mu2.toFixed(2)}<input type="range" min={1.0} max={2.42} step={0.01} value={mu2} onChange={(e) => setMu2(Number(e.target.value))} className="w-full accent-indigo-600" /></label>
            </div>
          </>
        ) : (
          <div className="space-y-2.5">
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => setBubbleOffsetFrac(-0.35)} className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${bubbleOffsetFrac < -0.1 ? 'bg-amber-600 text-white' : 'glass-pill'}`}>কাছের দিক (অবস্থান −R/3)</button>
              <button type="button" onClick={() => setBubbleOffsetFrac(0)} className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${Math.abs(bubbleOffsetFrac) < 0.04 ? 'bg-sky-600 text-white' : 'glass-pill'}`}>ঠিক কেন্দ্রে</button>
              <button type="button" onClick={() => setBubbleOffsetFrac(0.35)} className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${bubbleOffsetFrac > 0.1 ? 'bg-purple-600 text-white' : 'glass-pill'}`}>দূরের দিক (অবস্থান +R/3)</button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs font-bold">
              <label>কেন্দ্র থেকে বুদবুদের সরণ: {(bubbleOffsetFrac * sphereRCm).toFixed(1)} cm
                <input type="range" min={-0.72} max={0.72} step={0.02} value={bubbleOffsetFrac} onChange={(e) => setBubbleOffsetFrac(Number(e.target.value))} className="w-full accent-amber-500" />
              </label>
              <label>গোলকের ব্যাসার্ধ R: {sphereRCm.toFixed(1)} cm
                <input type="range" min={3.0} max={12.0} step={0.5} value={sphereRCm} onChange={(e) => setSphereRCm(Number(e.target.value))} className="w-full accent-sky-600" />
              </label>
              <label>কাচের প্রতিসরাঙ্ক μ: {sphereMu.toFixed(2)}
                <input type="range" min={1.25} max={2.0} step={0.01} value={sphereMu} onChange={(e) => setSphereMu(Number(e.target.value))} className="w-full accent-indigo-600" />
              </label>
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={() => {
            setUCm(36);
            setRCm(15);
            setMu1(1.0);
            setMu2(1.5);
            setConvention('real-positive');
            setSignSurface('convex');
            setBubbleOffsetFrac(-0.35);
            setSphereRCm(6.0);
            setSphereMu(1.5);
          }}
          className="glass-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold"
        >
          <RotateCcw className="h-3.5 w-3.5" /> রিসেট
        </button>
      </div>
    </div>
  );
}
