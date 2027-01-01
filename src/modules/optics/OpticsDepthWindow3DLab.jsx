import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CheckCircle2, Pause, Play, RotateCcw } from 'lucide-react';
import { FormulaRenderer } from '../../components/FormulaRenderer';
import { StickyCanvasShell } from '../../components/StickyCanvasShell';
import {
  DEG,
  RAD,
  addAngleArc,
  addArrowSegment,
  addDashedSegment,
  addStudioLighting,
  createLabelSprite,
  createOpticalBenchFloor,
  createStylizedBird,
  detectSoftwareGl,
  disposeObject,
  scheduleAfterDraw,
  setupStudioEnvironment,
  spawnArrowTrack,
  updateArrowTrack,
  useIsDarkMode,
} from './optics3DUtils';

const LAB_MODES = [
  { id: 'dense-to-light', label: 'ঘন → হালকা (পুকুরের তলা)' },
  { id: 'light-to-dense', label: 'হালকা → ঘন (আকাশের পাখি)' },
  { id: 'fish-window', label: 'মাছের দৃষ্টিবৃত্ত' },
  { id: 'multi-layer', label: 'বহুস্তরীয় তরল' },
];

const LIQUID_PRESETS = [
  { label: 'পানি (1.33)', value: 1.33, color: 0x0ea5e9 },
  { label: 'গ্লিসারিন (1.47)', value: 1.47, color: 0xf59e0b },
  { label: 'কাচ (1.50)', value: 1.5, color: 0x6366f1 },
  { label: 'হীরা (2.42)', value: 2.42, color: 0xcbd5e1 },
];

const WORKED_EXAMPLES = [
  {
    title: 'পুকুরের প্রকৃত ও আপাত গভীরতা',
    problem: 'একটি পুকুরের প্রকৃত গভীরতা 4 m এবং পানির প্রতিসরাঙ্ক 4/3 হলে উপর থেকে লম্বভাবে তাকালে গভীরতা কত মনে হবে এবং আপাত সরণ কত?',
    latex: 'v = \\frac{u}{\\mu} = \\frac{4}{4/3} = 3\\text{ m}, \\qquad \\delta = u - v = 4 - 3 = 1\\text{ m}',
    steps: [
      'দেওয়া আছে, প্রকৃত গভীরতা u = 4 m এবং μ = 4/3 ≈ 1.333।',
      'হালকা মাধ্যম (বায়ু) থেকে ঘন মাধ্যমে (পানি) দেখলে আপাত গভীরতা v = u / μ = 3 m।',
      'তলদেশ উপরে উঠে আসার পরিমাণ বা আপাত সরণ δ = u − v = 1 m।',
    ],
    ans: 'v = 3 m, আপাত সরণ δ = 1 m',
  },
  {
    title: 'মাছের চোখে উড়ন্ত পাখির উচ্চতা',
    problem: 'পানির পৃষ্ঠ থেকে 6 m উপরে একটি পাখি উড়ছে। পানির (μ = 1.33) নিচ থেকে একটি মাছ পাখিটিকে কত উচ্চতায় দেখতে পাবে?',
    latex: 'v = \\mu u = 1.33 \\times 6 = 7.98\\text{ m}',
    steps: [
      'আলো হালকা মাধ্যম (বায়ু) থেকে ঘন মাধ্যমে (পানি) প্রবেশ করে অভিলম্বের দিকে বেঁকে যায়।',
      'ফলে পেছনের দিকে বাড়ালে পাখিটিকে প্রকৃত অবস্থানের চেয়ে উঁচুতে মনে হয়: v = μu = 1.33 × 6 = 7.98 m।',
      'উর্ধ্বমুখী আপাত সরণ = 7.98 − 6 = 1.98 m।',
    ],
    ans: '≈ 7.98 m উঁচুতে',
  },
  {
    title: 'মাছের দৃষ্টিবৃত্তের ব্যাসার্ধ ও ক্ষেত্রফল',
    problem: 'একটি মাছ পানির পৃষ্ঠ থেকে 3 m নিচে রয়েছে। পানির প্রতিসরাঙ্ক 1.33 হলে মাছটি আকাশের কত ব্যাসার্ধ ও ক্ষেত্রফলের বৃত্তাকার অংশ দেখতে পাবে?',
    latex: 'r = h\\tan\\theta_c = \\frac{h}{\\sqrt{\\mu^2 - 1}}, \\qquad A = \\pi r^2',
    steps: [
      'সংকট কোণ θc = sin⁻¹(1 / 1.33) = 48.75°।',
      'ব্যাসার্ধ r = 3 × tan(48.75°) = 3 / √(1.33² − 1) = 3 / 0.8769 ≈ 3.42 m।',
      'ক্ষেত্রফল A = πr² = 3.1416 × (3.42)² ≈ 36.75 m²।',
    ],
    ans: 'r ≈ 3.42 m, A ≈ 36.75 m²',
  },
];

const DEPTH_MCQS = [
  {
    q: 'বায়ু থেকে পানির (μ = 4/3) নিচে থাকা বস্তু দেখলে আপাত গভীরতা প্রকৃত গভীরতার কত গুণ মনে হয়?',
    opts: ['4/3 গুণ', '3/4 গুণ', '1/2 গুণ', '2 গুণ'],
    ans: 1,
    exp: 'v = u / μ = u / (4/3) = (3/4)u, অর্থাৎ প্রকৃত গভীরতার তিন-চতুর্থাংশ।',
  },
  {
    q: 'পানির নিচ থেকে উপরের উড়ন্ত পাখিকে দেখলে পাখিটি কোথায় মনে হবে?',
    opts: ['প্রকৃত অবস্থানের নিচে', 'প্রকৃত অবস্থানের উপরে', 'ঠিক একই স্থানে', 'অদৃশ্য'],
    ans: 1,
    exp: 'ঘন মাধ্যম থেকে হালকা মাধ্যমের বস্তু দেখলে v = μu > u, তাই বস্তুকে বেশি দূরে/উপরে মনে হয়।',
  },
  {
    q: 'মাছের গভীরতা দ্বিগুণ করলে দৃষ্টিবৃত্তের ক্ষেত্রফল কত গুণ হবে?',
    opts: ['২ গুণ', '৩ গুণ', '৪ গুণ', 'অপরিবর্তিত'],
    ans: 2,
    exp: 'r ∝ h এবং A = πr² ∝ h² — তাই গভীরতা দ্বিগুণ হলে ক্ষেত্রফল ২² = ৪ গুণ হয়।',
  },
  {
    q: 'মাছের দৃষ্টিবৃত্তের বাইরে পানির পৃষ্ঠে কী ঘটে?',
    opts: ['আকাশের আলো ঢোকে', 'পূর্ণ অভ্যন্তরীণ প্রতিফলন ঘটে', 'বিচ্ছুরণ ঘটে', 'শোষণ হয়'],
    ans: 1,
    exp: 'আপতন কোণ θc-এর চেয়ে বড় হলে পূর্ণ অভ্যন্তরীণ প্রতিফলন ঘটে, তাই মাছ পুকুরের তলার প্রতিবিম্ব দেখে।',
  },
  {
    q: 't₁ পুরুত্বের μ₁ এবং t₂ পুরুত্বের μ₂ তরল স্তরের নিচে রাখা বস্তুর মোট আপাত গভীরতা কত?',
    opts: ['t₁μ₁ + t₂μ₂', 't₁/μ₁ + t₂/μ₂', '(t₁+t₂)/(μ₁+μ₂)', 't₁/μ₂ + t₂/μ₁'],
    ans: 1,
    exp: 'প্রতিটি স্তর আলাদাভাবে গভীরতা কমায় বলে মোট আপাত গভীরতা v = t₁/μ₁ + t₂/μ₂।',
  },
];

function createStylizedFish(color = 0xf97316) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color,
    emissive: 0xc2410c,
    emissiveIntensity: 0.25,
    roughness: 0.35,
    metalness: 0.15,
  });
  const finMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    roughness: 0.45,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 14), bodyMat);
  body.scale.set(1.45, 0.78, 0.55);
  g.add(body);

  const tailGeom = new THREE.ConeGeometry(0.24, 0.36, 4);
  tailGeom.rotateZ(Math.PI / 2);
  const tail = new THREE.Mesh(tailGeom, finMat);
  tail.scale.set(1, 1, 0.2);
  tail.position.set(-0.46, 0, 0);
  g.add(tail);

  const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.22, 4), finMat);
  dorsal.position.set(-0.02, 0.24, 0);
  dorsal.rotation.z = 0.25;
  g.add(dorsal);

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), eyeMat);
  eyeL.position.set(0.25, 0.06, 0.13);
  g.add(eyeL);
  const eyeR = eyeL.clone();
  eyeR.position.z = -0.13;
  g.add(eyeR);

  return g;
}

export function OpticsDepthWindow3DLab({ activeTab = 'simulation' }) {
  const isDark = useIsDarkMode();
  const [mode, setMode] = useState('fish-window');
  const [depthU, setDepthU] = useState(4.0);
  const [muDense, setMuDense] = useState(1.33);
  const [muLight, setMuLight] = useState(1.0);
  const [layer1D, setLayer1D] = useState(2.0);
  const [layer1Mu, setLayer1Mu] = useState(1.45);
  const [layer2D, setLayer2D] = useState(3.0);
  const [layer2Mu, setLayer2Mu] = useState(1.33);
  const [mcqPicks, setMcqPicks] = useState({});
  const [playing, setPlaying] = useState(true);

  const effMu = muDense / Math.max(0.5, muLight);
  const vDenseToLight = depthU / effMu;
  const shiftDown = depthU - vDenseToLight;

  const vLightToDense = depthU * effMu;
  const shiftUp = vLightToDense - depthU;

  const thetaC = effMu > 1 ? Math.asin(1 / effMu) * RAD : 90;
  const winRadius = effMu > 1 ? depthU / Math.sqrt(effMu * effMu - 1) : Infinity;
  const winArea = Number.isFinite(winRadius) ? Math.PI * winRadius * winRadius : Infinity;

  const multiTrue = layer1D + layer2D;
  const multiApp = layer1D / layer1Mu + layer2D / layer2Mu;
  const multiShift = multiTrue - multiApp;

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

    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 80);
    camera.position.set(2.4, 2.3, 9.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 3.5;
    controls.maxDistance = 18;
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
    threeRef.current = { root, camera, controls };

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
    if (mode === 'fish-window') {
      api.camera.position.set(3.2, 2.6, 9.4);
      api.controls.target.set(0, -0.6, 0);
    } else if (mode === 'light-to-dense') {
      api.camera.position.set(1.4, 1.5, 9.2);
      api.controls.target.set(0, 0.25, 0);
    } else {
      api.camera.position.set(1.8, 1.9, 9.0);
      api.controls.target.set(0, -0.35, 0);
    }
    api.controls.update();
  }, [mode]);

  useEffect(() => {
    const api = threeRef.current;
    if (!api) return;
    const { root } = api;
    while (root.children.length > 0) {
      const c = root.children[0];
      root.remove(c);
      disposeObject(c);
    }
    const tracks = [];

    const labelBg = isDark ? 'rgba(15,23,42,0.86)' : 'rgba(255,255,255,0.92)';
    const labelCol = isDark ? '#f8fafc' : '#0f172a';
    const liqPreset = LIQUID_PRESETS.find((p) => Math.abs(p.value - muDense) < 0.02) || LIQUID_PRESETS[0];

    root.add(createOpticalBenchFloor(isDark, -2.85, 22));

    const waterMat = new THREE.MeshPhysicalMaterial({
      color: liqPreset.color,
      transparent: true,
      opacity: isDark ? 0.24 : 0.28,
      roughness: 0.08,
      metalness: 0.04,
      clearcoat: 1.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    if (mode === 'dense-to-light') {
      const scaleH = Math.min(2.4, Math.max(0.85, depthU * 0.36));
      const vH = scaleH / effMu;
      const surfaceY = 0.2;
      const objY = surfaceY - scaleH;
      const imgY = surfaceY - vH;

      const tank = new THREE.Mesh(new THREE.BoxGeometry(6.6, scaleH + 0.35, 3.4), waterMat);
      tank.position.set(0, surfaceY - (scaleH + 0.35) / 2, 0);
      root.add(tank);
      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(tank.geometry),
        new THREE.LineBasicMaterial({ color: isDark ? 0x7dd3fc : 0x0284c7, transparent: true, opacity: 0.68 })
      );
      edges.position.copy(tank.position);
      root.add(edges);

      // Actual coin at bottom
      const obj = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.28, 0.08, 24),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85, roughness: 0.2 })
      );
      obj.position.set(-0.6, objY, 0);
      root.add(obj);

      // Apparent coin image lifted higher
      const img = new THREE.Mesh(
        new THREE.CylinderGeometry(0.26, 0.26, 0.07, 24),
        new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.45, transparent: true, opacity: 0.72 })
      );
      img.position.set(-0.6, imgY, 0);
      root.add(img);

      // Normal ray + oblique refracted ray
      const O1 = new THREE.Vector3(-0.6, objY, 0);
      const S1 = new THREE.Vector3(-0.6, surfaceY, 0);
      const I1 = new THREE.Vector3(-0.6, imgY, 0);
      addArrowSegment(root, O1, S1, 0.036, 0xfbbf24);
      const S1Top = new THREE.Vector3(-0.6, surfaceY + 2.0, 0);
      addArrowSegment(root, S1, S1Top, 0.036, 0xfbbf24);
      spawnArrowTrack(root, tracks, [O1, S1, S1Top], 0xfbbf24, { count: 1, scale: 0.9, speedFactor: 0.9 });

      const xHit = 0.45;
      const S2 = new THREE.Vector3(xHit, surfaceY, 0);
      addDashedSegment(root, new THREE.Vector3(xHit, surfaceY + 1.6, 0), new THREE.Vector3(xHit, objY, 0), 0x94a3b8);
      addArrowSegment(root, O1, S2, 0.04, 0xf59e0b);
      const outDir = new THREE.Vector3().subVectors(S2, I1).normalize();
      const eye = S2.clone().addScaledVector(outDir, 2.2);
      addArrowSegment(root, S2, eye, 0.04, 0x10b981);
      addDashedSegment(root, S2, I1, 0x10b981);
      spawnArrowTrack(root, tracks, [O1, S2, eye], 0x10b981, { count: 2, scale: 0.95, speedFactor: 0.9, phaseBase: 0.2 });

      const lObj = createLabelSprite(`প্রকৃত বস্তু u = ${depthU.toFixed(1)} m`, { bg: 'rgba(217,119,6,0.9)', color: '#fff', scale: 0.34 });
      lObj.position.set(-2.15, objY, 0.25);
      root.add(lObj);
      const lImg = createLabelSprite(`আপাত বিম্ব v = ${vDenseToLight.toFixed(2)} m`, { bg: 'rgba(5,150,105,0.9)', color: '#fff', scale: 0.34 });
      lImg.position.set(-2.15, imgY + 0.12, 0.25);
      root.add(lImg);
      const lEye = createLabelSprite('চোখ (হালকা মাধ্যম)', { bg: labelBg, color: labelCol, scale: 0.32 });
      lEye.position.set(eye.x + 0.25, eye.y + 0.34, 0.2);
      root.add(lEye);
    } else if (mode === 'light-to-dense') {
      const surfaceY = -0.35;
      const realH = Math.min(2.0, Math.max(0.7, depthU * 0.26));
      const appH = Math.min(3.3, realH * effMu);

      const water = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.1, 3.4), waterMat);
      water.position.set(0, surfaceY - 1.05, 0);
      root.add(water);
      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(water.geometry),
        new THREE.LineBasicMaterial({ color: isDark ? 0x7dd3fc : 0x0284c7, transparent: true, opacity: 0.65 })
      );
      edges.position.copy(water.position);
      root.add(edges);

      const bird = createStylizedBird(0xf59e0b);
      bird.position.set(-0.6, surfaceY + realH, 0);
      root.add(bird);

      const vBird = createStylizedBird(0xa855f7);
      vBird.position.set(-0.6, surfaceY + appH, 0);
      vBird.scale.setScalar(0.95);
      vBird.traverse((ch) => {
        if (ch.material) {
          ch.material = ch.material.clone();
          ch.material.transparent = true;
          ch.material.opacity = 0.62;
        }
      });
      root.add(vBird);

      const fish = createStylizedFish(0xf97316);
      fish.position.set(1.25, surfaceY - 1.25, 0);
      fish.rotation.z = 0.35;
      root.add(fish);

      const S1 = new THREE.Vector3(-0.6, surfaceY, 0);
      const S1Bot = new THREE.Vector3(-0.6, surfaceY - 1.4, 0);
      addArrowSegment(root, bird.position, S1, 0.036, 0xf59e0b);
      addArrowSegment(root, S1, S1Bot, 0.036, 0xf59e0b);
      spawnArrowTrack(root, tracks, [bird.position, S1, S1Bot], 0xfbbf24, { count: 1, scale: 0.9, speedFactor: 0.85 });

      const S2 = new THREE.Vector3(0.45, surfaceY, 0);
      addDashedSegment(root, new THREE.Vector3(0.45, surfaceY + 2.2, 0), new THREE.Vector3(0.45, surfaceY - 1.5, 0), 0x94a3b8);
      addArrowSegment(root, bird.position, S2, 0.04, 0x38bdf8);
      addArrowSegment(root, S2, fish.position, 0.04, 0xa855f7);
      addDashedSegment(root, S2, vBird.position, 0xa855f7);
      spawnArrowTrack(root, tracks, [bird.position, S2, fish.position], 0x38bdf8, { count: 2, scale: 0.94, speedFactor: 0.88, phaseBase: 0.25 });

      const lReal = createLabelSprite(`প্রকৃত উচ্চতা u = ${depthU.toFixed(1)} m`, { bg: 'rgba(217,119,6,0.9)', color: '#fff', scale: 0.33 });
      lReal.position.set(-2.35, bird.position.y, 0.25);
      root.add(lReal);
      const lApp = createLabelSprite(`আপাত উচ্চতা v = ${vLightToDense.toFixed(2)} m`, { bg: 'rgba(126,34,206,0.9)', color: '#fff', scale: 0.33 });
      lApp.position.set(-2.35, vBird.position.y, 0.25);
      root.add(lApp);
    } else if (mode === 'fish-window') {
      const surfaceY = 0.6;
      const hVis = Math.min(2.6, Math.max(1.1, depthU * 0.38));
      const rVis = effMu > 1 ? Math.min(3.5, hVis / Math.sqrt(effMu * effMu - 1)) : 3.5;

      const water = new THREE.Mesh(new THREE.BoxGeometry(8.6, hVis + 0.55, 5.4), waterMat);
      water.position.set(0, surfaceY - (hVis + 0.55) / 2, 0);
      root.add(water);

      const fish = createStylizedFish(0xf97316);
      fish.position.set(0, surfaceY - hVis, 0);
      root.add(fish);

      // Luminous Snell's Window disc on water surface
      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(rVis, 48),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: isDark ? 0.34 : 0.42,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(0, surfaceY + 0.01, 0);
      root.add(disc);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(rVis, 0.048, 12, 64),
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.55 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, surfaceY + 0.015, 0);
      root.add(ring);

      // Critical cone wireframe with animated sky light arrows
      const conePts = [0, 90, 180, 270];
      conePts.forEach((deg, idx) => {
        const rad = deg * DEG;
        const rim = new THREE.Vector3(Math.cos(rad) * rVis, surfaceY, Math.sin(rad) * rVis);
        addArrowSegment(root, rim, fish.position, 0.032, 0x38bdf8, 0x0ea5e9, 0.45);
        spawnArrowTrack(root, tracks, [rim, fish.position], 0x38bdf8, { count: 1, scale: 0.88, speedFactor: 0.9, phaseBase: idx * 0.2 });
      });

      // Vertical depth line h & radius line r
      addDashedSegment(root, fish.position, new THREE.Vector3(0, surfaceY, 0), 0xf8fafc);
      addArrowSegment(root, new THREE.Vector3(0, surfaceY, 0), new THREE.Vector3(rVis, surfaceY, 0), 0.038, 0xfbbf24);

      // Angle arc for θc
      const rimRight = new THREE.Vector3(rVis, surfaceY, 0);
      addAngleArc(root, fish.position, new THREE.Vector3(0, 1, 0), new THREE.Vector3().subVectors(rimRight, fish.position).normalize(), 0.72, 0xfbbf24);

      // Grazing refracted sky ray entering at rim
      const skyStart = new THREE.Vector3(rVis + 1.5, surfaceY + 0.08, 0);
      addArrowSegment(root, skyStart, rimRight, 0.036, 0x10b981);
      spawnArrowTrack(root, tracks, [skyStart, rimRight, fish.position], 0x10b981, { count: 1, scale: 0.9, speedFactor: 0.85, phaseBase: 0.1 });

      // Sample TIR ray outside window
      const outX = Math.min(3.9, rVis + 0.75);
      const outHit = new THREE.Vector3(outX, surfaceY, 0);
      const reflEnd = new THREE.Vector3(Math.min(4.1, outX + 1.1), surfaceY - hVis, 0);
      addDashedSegment(root, fish.position, outHit, 0xf43f5e);
      addArrowSegment(root, outHit, reflEnd, 0.034, 0xf43f5e);
      spawnArrowTrack(root, tracks, [fish.position, outHit, reflEnd], 0xf43f5e, { count: 1, scale: 0.86, speedFactor: 0.8, phaseBase: 0.4 });

      const lR = createLabelSprite(`r = ${Number.isFinite(winRadius) ? winRadius.toFixed(2) : '∞'} m`, { bg: 'rgba(217,119,6,0.9)', color: '#fff', scale: 0.36 });
      lR.position.set(rVis * 0.5, surfaceY + 0.36, 0.25);
      root.add(lR);
      const lTc = createLabelSprite(`θc = ${thetaC.toFixed(1)}°`, { bg: labelBg, color: labelCol, scale: 0.34 });
      lTc.position.set(0.75, surfaceY - hVis * 0.62, 0.25);
      root.add(lTc);
      const lTir = createLabelSprite('বাইরে পূর্ণ অভ্যন্তরীণ প্রতিফলন', { bg: 'rgba(225,29,72,0.88)', color: '#fff', scale: 0.3 });
      lTir.position.set(outX + 0.1, surfaceY - 0.55, 0.35);
      root.add(lTir);
    } else {
      // Multi-layer liquid tank
      const totalV = Math.max(0.5, layer1D + layer2D);
      const h1 = (layer1D / totalV) * 2.6;
      const h2 = (layer2D / totalV) * 2.6;
      const topY = 0.85;
      const midY = topY - h1;
      const botY = midY - h2;

      const box1 = new THREE.Mesh(
        new THREE.BoxGeometry(6.4, h1, 3.0),
        new THREE.MeshPhysicalMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.24, roughness: 0.1, depthWrite: false })
      );
      box1.position.set(0, topY - h1 / 2, 0);
      root.add(box1);

      const box2 = new THREE.Mesh(
        new THREE.BoxGeometry(6.4, h2, 3.0),
        new THREE.MeshPhysicalMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.26, roughness: 0.08, depthWrite: false })
      );
      box2.position.set(0, midY - h2 / 2, 0);
      root.add(box2);

      const obj = new THREE.Mesh(
        new THREE.CylinderGeometry(0.26, 0.26, 0.08, 24),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85, roughness: 0.2 })
      );
      obj.position.set(-0.6, botY, 0);
      root.add(obj);

      const appY = topY - (multiApp / totalV) * 2.6;
      const img = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.07, 24),
        new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.45, transparent: true, opacity: 0.78 })
      );
      img.position.set(-0.6, appY, 0);
      root.add(img);

      addArrowSegment(root, new THREE.Vector3(-0.6, botY, 0), new THREE.Vector3(-0.6, topY + 1.15, 0), 0.036, 0xfbbf24);
      const x1 = 0.25;
      const x2 = 0.78;
      const p0 = new THREE.Vector3(-0.6, botY, 0);
      const p1 = new THREE.Vector3(x1, midY, 0);
      const p2 = new THREE.Vector3(x2, topY, 0);
      const p3 = p2.clone().add(new THREE.Vector3(0.85, 1.05, 0));
      addArrowSegment(root, p0, p1, 0.036, 0x38bdf8);
      addArrowSegment(root, p1, p2, 0.036, 0xf59e0b);
      addArrowSegment(root, p2, p3, 0.036, 0x10b981);
      spawnArrowTrack(root, tracks, [p0, p1, p2, p3], 0x10b981, { count: 2, scale: 0.92, speedFactor: 0.9 });

      const lMulti = createLabelSprite(`মোট আপাত গভীরতা = ${multiApp.toFixed(2)} m`, { bg: 'rgba(5,150,105,0.9)', color: '#fff', scale: 0.34 });
      lMulti.position.set(-2.1, appY, 0.25);
      root.add(lMulti);
      const lTrue = createLabelSprite(`প্রকৃত = ${multiTrue.toFixed(2)} m`, { bg: labelBg, color: labelCol, scale: 0.32 });
      lTrue.position.set(-2.1, botY, 0.25);
      root.add(lTrue);
    }

    animRef.current.tracks = tracks;
  }, [mode, depthU, muDense, muLight, effMu, vDenseToLight, vLightToDense, winRadius, thetaC, layer1D, layer1Mu, layer2D, layer2Mu, multiApp, multiTrue, isDark]);

  if (activeTab === 'formula') {
    return (
      <div className="space-y-4">
        <div className="glass-card rounded-2xl p-4 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            আপাত ও প্রকৃত গভীরতা এবং মাছের দৃষ্টিবৃত্তের সূত্র
          </h2>
          <FormulaRenderer latex="\text{ঘন}\to\text{হালকা: } v = \frac{u}{\mu},\;\delta = u - v \qquad \text{হালকা}\to\text{ঘন: } v = \mu u" />
          <FormulaRenderer latex="\text{দৃষ্টিবৃত্ত: } r = h\tan\theta_c = \frac{h}{\sqrt{\mu^2 - 1}}, \quad A = \pi r^2 \qquad \text{বহুস্তর: } v = \sum \frac{d_i}{\mu_i}" />
        </div>

        <div className="space-y-2.5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white px-1">ধাপে ধাপে সমাধান করা গাণিতিক উদাহরণ</h3>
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
          {DEPTH_MCQS.map((item, idx) => (
            <div key={item.q} className="rounded-xl border border-slate-200/70 p-3 dark:border-white/10 space-y-2">
              <p className="text-xs font-semibold text-slate-900 dark:text-white">{idx + 1}. {item.q}</p>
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
      why: 'পুকুরের তলার কয়েন থেকে আসা আলো পানি থেকে বায়ুতে যাওয়ার সময় অভিলম্ব থেকে দূরে সরে যায়। আমাদের চোখ আলোকরশ্মিকে সরলরেখায় পিছনে বাড়িয়ে দেখে বলে কয়েনটিকে প্রকৃত গভীরতার চেয়ে উপরে মনে হয়।',
      practical: 'একটি কাচের বিকারের নিচে কয়েন রেখে পানি ঢাললে ও মাইক্রোস্কোপে ফোকাস করলে প্রকৃত ও আপাত গভীরতার অনুপাত মেপে সরাসরি পানির প্রতিসরাঙ্ক নির্ণয় করা যায়।',
      application: 'ডুবুরি ও জেলেরা মাছ ধরার সময়, পানির নিচে ফটোগ্রাফি করার সময় এবং তরলের প্রতিসরাঙ্ক মাপতে এই নীতি কাজে লাগে।',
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

      <StickyCanvasShell title="3D আপাত গভীরতা ও মাছের দৃষ্টিবৃত্ত ল্যাব">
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

        <div className="mt-2 grid grid-cols-2 gap-2 text-center sm:grid-cols-3">
          {mode === 'dense-to-light' && (
            <>
              <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">প্রকৃত গভীরতা (u)</div><div className="text-sm font-bold">{depthU.toFixed(2)} m</div></div>
              <div className="rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300">আপাত গভীরতা (v)</div><div className="text-sm font-bold">{vDenseToLight.toFixed(2)} m</div></div>
              <div className="col-span-2 sm:col-span-1 rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300">আপাত সরণ (δ)</div><div className="text-sm font-bold">{shiftDown.toFixed(2)} m</div></div>
            </>
          )}
          {mode === 'light-to-dense' && (
            <>
              <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">প্রকৃত উচ্চতা (u)</div><div className="text-sm font-bold">{depthU.toFixed(2)} m</div></div>
              <div className="rounded-xl bg-purple-500/10 p-2"><div className="text-[10.5px] text-purple-800 dark:text-purple-300">আপাত উচ্চতা (v)</div><div className="text-sm font-bold">{vLightToDense.toFixed(2)} m</div></div>
              <div className="col-span-2 sm:col-span-1 rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300">উর্ধ্বমুখী সরণ</div><div className="text-sm font-bold">{shiftUp.toFixed(2)} m</div></div>
            </>
          )}
          {mode === 'fish-window' && (
            <>
              <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300">সংকট কোণ (θc)</div><div className="text-sm font-bold">{thetaC.toFixed(2)}°</div></div>
              <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">দৃষ্টিবৃত্তের ব্যাসার্ধ (r)</div><div className="text-sm font-bold">{Number.isFinite(winRadius) ? `${winRadius.toFixed(2)} m` : '∞'}</div></div>
              <div className="col-span-2 sm:col-span-1 rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300">ক্ষেত্রফল (πr²)</div><div className="text-sm font-bold">{Number.isFinite(winArea) ? `${winArea.toFixed(1)} m²` : '∞'}</div></div>
            </>
          )}
          {mode === 'multi-layer' && (
            <>
              <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">মোট প্রকৃত গভীরতা</div><div className="text-sm font-bold">{multiTrue.toFixed(2)} m</div></div>
              <div className="rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300">মোট আপাত গভীরতা</div><div className="text-sm font-bold">{multiApp.toFixed(2)} m</div></div>
              <div className="col-span-2 sm:col-span-1 rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300">মোট আপাত সরণ</div><div className="text-sm font-bold">{multiShift.toFixed(2)} m</div></div>
            </>
          )}
        </div>
      </StickyCanvasShell>

      <div className="glass-card rounded-2xl p-3.5 space-y-3">
        {mode !== 'multi-layer' ? (
          <>
            <div className="flex flex-wrap gap-1.5">
              {LIQUID_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setMuDense(p.value)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                    Math.abs(muDense - p.value) < 0.01 ? 'bg-cyan-600 text-white' : 'glass-pill text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block space-y-1 text-xs font-bold text-slate-700 dark:text-slate-200">
                <div className="flex justify-between"><span>{mode === 'light-to-dense' ? 'প্রকৃত উচ্চতা (u)' : 'প্রকৃত গভীরতা (h/u)'}</span><span>{depthU.toFixed(1)} m</span></div>
                <input type="range" min={1.0} max={9.0} step={0.1} value={depthU} onChange={(e) => setDepthU(Number(e.target.value))} className="w-full accent-sky-600" />
              </label>
              <label className="block space-y-1 text-xs font-bold text-slate-700 dark:text-slate-200">
                <div className="flex justify-between"><span>ঘন মাধ্যমের μ</span><span>{muDense.toFixed(2)}</span></div>
                <input type="range" min={1.1} max={2.42} step={0.01} value={muDense} onChange={(e) => setMuDense(Number(e.target.value))} className="w-full accent-indigo-600" />
              </label>
            </div>
          </>
        ) : (
          <div className="grid grid-cols-2 gap-3 text-xs font-bold">
            <label>১ম স্তর d₁: {layer1D.toFixed(1)} m<input type="range" min={0.5} max={5} step={0.1} value={layer1D} onChange={(e) => setLayer1D(Number(e.target.value))} className="w-full accent-amber-500" /></label>
            <label>১ম স্তর μ₁: {layer1Mu.toFixed(2)}<input type="range" min={1.1} max={2.0} step={0.01} value={layer1Mu} onChange={(e) => setLayer1Mu(Number(e.target.value))} className="w-full accent-amber-600" /></label>
            <label>২য় স্তর d₂: {layer2D.toFixed(1)} m<input type="range" min={0.5} max={5} step={0.1} value={layer2D} onChange={(e) => setLayer2D(Number(e.target.value))} className="w-full accent-sky-500" /></label>
            <label>২য় স্তর μ₂: {layer2Mu.toFixed(2)}<input type="range" min={1.1} max={2.0} step={0.01} value={layer2Mu} onChange={(e) => setLayer2Mu(Number(e.target.value))} className="w-full accent-cyan-600" /></label>
          </div>
        )}
        <button
          type="button"
          onClick={() => { setDepthU(4.0); setMuDense(1.33); setMuLight(1.0); setLayer1D(2.0); setLayer1Mu(1.45); setLayer2D(3.0); setLayer2Mu(1.33); }}
          className="glass-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold"
        >
          <RotateCcw className="h-3.5 w-3.5" /> রিসেট
        </button>
      </div>
    </div>
  );
}
