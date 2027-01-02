import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CheckCircle2, Pause, Play, RotateCcw } from 'lucide-react';
import { FormulaRenderer } from '../../components/FormulaRenderer';
import { StickyCanvasShell } from '../../components/StickyCanvasShell';
import {
  OPTICS_DARKROOM,
  addAngleArc,
  addArrowSegment,
  addDashedSegment,
  addStudioLighting,
  configureOpticalRenderer,
  createHitGlowSpot,
  createLabelSprite,
  createOpticalBenchFloor,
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
  { id: 'concave-6', label: 'অবতল দর্পণে ৬ অবস্থান' },
  { id: 'convex-mirror', label: 'উত্তল দর্পণ ও দৃষ্টিক্ষেত্র' },
  { id: 'r-2f-proof', label: 'R = 2f প্রমাণ ও অপেরণ' },
];

const CONCAVE_PRESETS = [
  { label: 'অসীমে (∞)', uRatio: 5.5 },
  { label: 'C-এর বাইরে', uRatio: 2.9 },
  { label: 'C-তে (u = 2f)', uRatio: 2.0 },
  { label: 'C ও F-এর মাঝে', uRatio: 1.45 },
  { label: 'F-এ (u = f)', uRatio: 1.0 },
  { label: 'F ও P-এর মাঝে', uRatio: 0.58 },
];

const MIRROR_POS_TABLE = [
  { pos: 'অসীমে (u = ∞)', img: 'ফোকাসে (F)', nature: 'বাস্তব, উল্টো', size: 'বিন্দুসম / অতি খর্বিত' },
  { pos: 'C-এর বাইরে (u > 2f)', img: 'F ও C-এর মাঝে', nature: 'বাস্তব, উল্টো', size: 'খর্বিত' },
  { pos: 'C-তে (u = 2f)', img: 'C-তে (v = 2f)', nature: 'বাস্তব, উল্টো', size: 'সমান' },
  { pos: 'C ও F-এর মাঝে', img: 'C-এর বাইরে', nature: 'বাস্তব, উল্টো', size: 'বিবর্ধিত' },
  { pos: 'F-এ (u = f)', img: 'অসীমে', nature: 'বাস্তব, উল্টো', size: 'অতি বিবর্ধিত' },
  { pos: 'F ও P-এর মাঝে (u < f)', img: 'দর্পণের পেছনে', nature: 'অসদ, সোজা', size: 'বিবর্ধিত (ডেন্টিস্ট)' },
  { pos: 'উত্তল দর্পণ (যেকোনো u)', img: 'পেছনে P ও F-এর মাঝে', nature: 'অসদ, সোজা', size: 'খর্বিত (গাড়ির আয়না)' },
];

const WORKED_EXAMPLES = [
  {
    title: 'অবতল দর্পণে বিবর্ধিত বাস্তব ও অসদ প্রতিবিম্বের অবস্থান',
    problem: '20 cm ফোকাস দূরত্বের একটি অবতল দর্পণের সামনে বস্তু কোথায় রাখলে ৩ গুণ বিবর্ধিত (ক) বাস্তব এবং (খ) অসদ প্রতিবিম্ব পাওয়া যাবে?',
    latex: 'm = -\\frac{v}{u} \\implies \\text{(ক) } v = 3u,\\quad \\text{(খ) } v = -3u \\implies u_{\\text{real}} = 26.67\\text{ cm},\\; u_{\\text{virt}} = 13.33\\text{ cm}',
    steps: [
      'বাস্তব ও উল্টো বিম্বের জন্য m = −3 ⇒ v = +3u। দর্পণ সূত্রে: 1/u + 1/(3u) = 1/20 ⇒ 4/(3u) = 1/20 ⇒ u = 80/3 = 26.67 cm।',
      'অসদ ও সোজা বিম্বের জন্য m = +3 ⇒ v = −3u। দর্পণ সূত্রে: 1/u − 1/(3u) = 1/20 ⇒ 2/(3u) = 1/20 ⇒ u = 40/3 = 13.33 cm।',
    ],
    ans: 'বাস্তব: 26.67 cm; অসদ: 13.33 cm',
  },
  {
    title: 'উত্তল দর্পণে (গাড়ির রিয়ার-ভিউ মিরর) প্রতিবিম্ব নির্ণয়',
    problem: 'একটি গাড়ির উত্তল দর্পণের বক্রতার ব্যাসার্ধ 3.0 m। পেছন থেকে একটি বাস দর্পণ থেকে 4.5 m দূরে থাকলে প্রতিবিম্বের অবস্থান, প্রকৃতি ও বিবর্ধন কত?',
    latex: 'f = -\\frac{R}{2} = -1.5\\text{ m},\\qquad \\frac{1}{v} = \\frac{1}{-1.5} - \\frac{1}{4.5} = -\\frac{4}{4.5} \\implies v = -1.125\\text{ m}',
    steps: [
      'উত্তল দর্পণের ফোকাস দূরত্ব ঋণাত্মক: f = −R/2 = −1.5 m এবং u = +4.5 m।',
      '1/v = 1/f − 1/u = −1/1.5 − 1/4.5 = −4/4.5 ⇒ v = −1.125 m (দর্পণের পেছনে)।',
      'বিবর্ধন m = −v/u = −(−1.125)/4.5 = +0.25 (অসদ, সোজা ও ৪ ভাগের ১ ভাগ)।',
    ],
    ans: 'v = −1.125 m (পেছনে), অসদ, সোজা, m = +0.25',
  },
  {
    title: 'গোলীয় দর্পণে R = 2f প্রমাণ ও প্রান্তীয় রশ্মির গোলীয় অপেরণ',
    problem: '40 cm বক্রতার ব্যাসার্ধের একটি অবতল গোলীয় দর্পণের ফোকাস দূরত্ব কত এবং কেন টর্চ ও সার্চলাইটে প্যারাবোলিক দর্পণ ব্যবহার করা হয়?',
    latex: 'f = \\frac{R}{2} = \\frac{40}{2} = 20\\text{ cm} \\qquad (\\text{উপাক্ষীয় রশ্মির জন্য})',
    steps: [
      'প্রধান অক্ষের নিকটবর্তী উপাক্ষীয় (Paraxial) রশ্মির ক্ষেত্রে R = 2f ⇒ f = 20 cm।',
      'কিন্তু দর্পণের উন্মেষ বড় হলে প্রান্তীয় রশ্মি ফোকাসের চেয়ে মেরুর কাছে (f − R(sec i − 1)/2) মিলিত হয়—একে গোলীয় অপেরণ বলে।',
      'প্যারাবোলিক দর্পণ সব রশ্মিকে একই বিন্দুতে ফোকাস বা সমান্তরাল করে, তাই সার্চলাইটে ব্যবহৃত হয়।',
    ],
    ans: 'f = 20 cm',
  },
];

const MIRROR_MCQS = [
  {
    q: 'গোলীয় দর্পণের ফোকাস দূরত্ব (f) ও বক্রতার ব্যাসার্ধের (R) মধ্যকার সম্পর্ক কোনটি?',
    opts: ['f = 2R', 'R = 2f', 'R = f/2', 'R = f²'],
    ans: 1,
    exp: 'উপাক্ষীয় রশ্মির জন্য প্রমাণিত যে প্রধান ফোকাস মেরু ও বক্রতার কেন্দ্রের ঠিক মধ্যবিন্দুতে থাকে, অর্থাৎ R = 2f।',
  },
  {
    q: 'অবতল দর্পণে বস্তু কোথায় রাখলে অসদ, সোজা ও বিবর্ধিত প্রতিবিম্ব পাওয়া যায়?',
    opts: ['C-তে', 'F-এ', 'F ও P-এর মাঝে', 'C-এর বাইরে'],
    ans: 2,
    exp: 'বস্তু ফোকাস ও মেরুর মাঝে (u < f) থাকলে প্রতিবিম্ব দর্পণের পেছনে অসদ, সোজা ও বিবর্ধিত হয়।',
  },
  {
    q: 'গাড়ির রিয়ার-ভিউ মিরর (পশ্চাদ্দর্শী আয়না) হিসেবে কোন দর্পণ ব্যবহৃত হয়?',
    opts: ['সমতল দর্পণ', 'অবতল দর্পণ', 'উত্তল দর্পণ', 'প্যারাবোলিক দর্পণ'],
    ans: 2,
    exp: 'উত্তল দর্পণ সর্বদা সোজা ও ছোট প্রতিবিম্ব দেয় এবং এর দৃষ্টিক্ষেত্র (Field of View) অনেক বিস্তৃত।',
  },
  {
    q: 'ডেন্টিস্ট বা দন্ত চিকিৎসকরা দাঁত পরীক্ষা করতে কোন দর্পণ ব্যবহার করেন?',
    opts: ['উত্তল দর্পণ', 'অবতল দর্পণ', 'সমতল দর্পণ', 'দ্বি-উত্তল লেন্স'],
    ans: 1,
    exp: 'অবতল দর্পণের ফোকাসের ভেতরে দাঁত থাকলে দাঁতের বড়, সোজা ও স্পষ্ট অসদ প্রতিবিম্ব দেখা যায়।',
  },
  {
    q: 'কোন দর্পণ ব্যবহার করলে গোলীয় অপেরণ (Spherical Aberration) সম্পূর্ণ দূর হয়?',
    opts: ['অতি পুরু গোলীয় দর্পণ', 'প্যারাবোলিক বা অধিবৃত্তাকার দর্পণ', 'উত্তল দর্পণ', 'কাচের স্ল্যাব'],
    ans: 1,
    exp: 'প্যারাবোলিক দর্পণ প্রধান অক্ষের সমান্তরাল সব উপাক্ষীয় ও প্রান্তীয় রশ্মিকে একই ফোকাসে মিলিত করে।',
  },
];

function createSphericalMirrorDish(xPole, radiusOfCurv, apertureRad, isConcave, isParabolic = false) {
  const g = new THREE.Group();
  const dirSign = isConcave ? -1 : 1; // Concave curves toward -X (mirror facing -X), Convex bulges toward -X
  const steps = 22;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const r = (i / steps) * apertureRad;
    const sag = isParabolic
      ? (r * r) / (2 * radiusOfCurv)
      : radiusOfCurv - Math.sqrt(Math.max(0.01, radiusOfCurv * radiusOfCurv - r * r));
    pts.push(new THREE.Vector2(r, dirSign * sag));
  }
  const geom = new THREE.LatheGeometry(pts, 44);
  geom.rotateZ(-Math.PI / 2);

  // Front reflective silvered mirror surface
  const frontMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0x0284c7,
    emissiveIntensity: 0.24,
    metalness: 0.92,
    roughness: 0.08,
    side: THREE.FrontSide,
  });
  // Dark anodized backing side
  const backMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    emissive: 0x0f172a,
    emissiveIntensity: 0.15,
    metalness: 0.65,
    roughness: 0.55,
    side: THREE.BackSide,
  });

  const frontMesh = new THREE.Mesh(geom, frontMat);
  frontMesh.position.set(xPole, 0, 0);
  const backMesh = new THREE.Mesh(geom, backMat);
  backMesh.position.set(xPole + 0.04, 0, 0);
  g.add(frontMesh, backMesh);

  // Rim ring around mirror edge
  const edgeSag = isParabolic
    ? (apertureRad * apertureRad) / (2 * radiusOfCurv)
    : radiusOfCurv - Math.sqrt(Math.max(0.01, radiusOfCurv * radiusOfCurv - apertureRad * apertureRad));
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(apertureRad, 0.055, 12, 48),
    new THREE.MeshStandardMaterial({
      color: isConcave ? 0x38bdf8 : 0xf59e0b,
      roughness: 0.24,
      metalness: 0.85,
    })
  );
  rim.rotation.y = Math.PI / 2;
  rim.position.set(xPole + dirSign * edgeSag, 0, 0);
  g.add(rim);

  // Support stand on optical bench
  const standMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.78 });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.55, 14), standMat);
  stem.position.set(xPole + dirSign * edgeSag * 0.5, -apertureRad - 0.22, 0);
  g.add(stem);
  const baseFoot = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.92), standMat);
  baseFoot.position.set(xPole + dirSign * edgeSag * 0.5, -2.02, 0);
  g.add(baseFoot);

  return g;
}

export function OpticsSphericalMirror3DLab({ activeTab = 'simulation' }) {
  const isDark = useIsDarkMode();
  const [mode, setMode] = useState('concave-6');
  const [fCm, setFCm] = useState(20);
  const [uCm, setUCm] = useState(50);
  const [parabolic, setParabolic] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [mcqPicks, setMcqPicks] = useState({});

  const mountRef = useRef(null);
  const threeRef = useRef(null);
  const animRef = useRef({ progress: 0, playing: true, tracks: [] });

  useEffect(() => {
    animRef.current.playing = playing;
  }, [playing]);

  // Signed focal length & mirror equation 1/u + 1/v = 1/f
  const signedF = mode === 'convex-mirror' ? -fCm : fCm;
  const denom = 1 / signedF - 1 / Math.max(2, uCm);
  const vCm = Math.abs(denom) < 1e-4 ? Infinity : 1 / denom;
  const mag = Number.isFinite(vCm) ? -vCm / uCm : Infinity;
  const rCm = Math.abs(signedF) * 2;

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
    camera.position.set(-0.3, 2.0, 11.8);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4.2;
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

  // Build 3D Mirror, Principal Axis, F/C markers, and Ray Trace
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
    const C = OPTICS_DARKROOM;

    root.add(createOpticalBenchFloor(isDark, -2.35, 24));
    root.add(createRulerOpticalBench(isDark, -2.14, 12.2));
    addDashedSegment(root, new THREE.Vector3(-6.0, 0, 0), new THREE.Vector3(6.0, 0, 0), C.normal, 0.16, 0.1, 0.72);

    const isConcave = mode !== 'convex-mirror';
    const poleX = isConcave ? 2.45 : 0.85;
    const fVis = 1.45 + ((fCm - 12) / 24) * 0.75; // visual f scale in world units
    const rVis = fVis * 2;
    const aperture = 1.72;

    root.add(createSphericalMirrorDish(poleX, rVis * 1.45, aperture, isConcave, mode === 'r-2f-proof' && parabolic));

    // Pole P, Focus F, Center C markers
    const fX = isConcave ? poleX - fVis : poleX + fVis;
    const cX = isConcave ? poleX - rVis : poleX + rVis;

    [
      { x: poleX, txt: 'P', col: '#e2e8f0', dotCol: 0x38bdf8 },
      { x: fX, txt: 'F', col: '#fde047', dotCol: 0xfacc15 },
      { x: cX, txt: 'C', col: '#a7f3d0', dotCol: 0x34d399 },
    ].forEach((m) => {
      const dot = createHitGlowSpot(m.dotCol, 0.12);
      dot.position.set(m.x, 0, 0.02);
      root.add(dot);
      const lbl = createLabelSprite(m.txt, { color: m.col, border: 'rgba(148,163,184,0.75)', scale: 0.34 });
      lbl.position.set(m.x, -0.42, 0.15);
      root.add(lbl);
    });

    // =========================================================
    // MODE A: R = 2f PROOF & SPHERICAL ABERRATION
    // =========================================================
    if (mode === 'r-2f-proof') {
      const startX = -5.2;
      const mirrorR = rVis * 1.45;
      const rayHeights = [0.55, 1.38]; // inner paraxial vs outer marginal ray!

      rayHeights.forEach((y, idx) => {
        const sag = parabolic
          ? (y * y) / (2 * mirrorR)
          : mirrorR - Math.sqrt(Math.max(0.05, mirrorR * mirrorR - y * y));
        const hitX = poleX - sag;
        const pStart = new THREE.Vector3(startX, y, 0);
        const pHit = new THREE.Vector3(hitX, y, 0);

        // Paraxial hits exact fX; marginal spherical ray hits closer to pole (spherical aberration)!
        const aberShift = parabolic ? 0 : idx === 1 ? 0.56 : 0.05;
        const pReflFocus = new THREE.Vector3(fX + aberShift, 0, 0);
        const dirRefl = new THREE.Vector3().subVectors(pReflFocus, pHit).normalize();
        const pEnd = pHit.clone().addScaledVector(dirRefl, 3.6);

        // Radius normal from Center C to pHit
        if (idx === 1) {
          addDashedSegment(root, new THREE.Vector3(cX, 0, 0), pHit, C.normal, 0.12, 0.08, 0.85);
          addAngleArc(
            root,
            pHit,
            new THREE.Vector3(-1, 0, 0),
            new THREE.Vector3().subVectors(new THREE.Vector3(cX, 0, 0), pHit).normalize(),
            0.55,
            C.incident
          );
        }

        const rayCol = idx === 0 ? C.emergent : parabolic ? C.refracted : C.danger;
        addArrowSegment(root, pStart, pHit, 0.036, C.incident);
        addArrowSegment(root, pHit, pEnd, 0.036, rayCol);
        addArrowSegment(root, new THREE.Vector3(startX, -y, 0), new THREE.Vector3(hitX, -y, 0), 0.036, C.incident);
        const pReflLow = new THREE.Vector3(fX + aberShift, 0, 0);
        const dirLow = new THREE.Vector3().subVectors(pReflLow, new THREE.Vector3(hitX, -y, 0)).normalize();
        addArrowSegment(root, new THREE.Vector3(hitX, -y, 0), new THREE.Vector3(hitX, -y, 0).addScaledVector(dirLow, 3.6), 0.036, rayCol);

        spawnArrowTrack(root, tracks, [pStart, pHit, pEnd], rayCol, { count: 2, scale: 0.92, speedFactor: 0.86, phaseBase: idx * 0.25 });
      });

      const lNote = createLabelSprite(
        parabolic ? 'প্যারাবোলিক: সব রশ্মি F-এ মিলিত!' : 'গোলীয় অপেরণ: প্রান্তীয় রশ্মি আগেই মিলিত!',
        {
          color: parabolic ? '#86efac' : '#fda4af',
          border: parabolic ? 'rgba(74,222,128,0.82)' : 'rgba(251,113,133,0.82)',
          scale: 0.37,
        }
      );
      lNote.position.set(-1.35, 1.98, 0.15);
      root.add(lNote);
    }

    // =========================================================
    // MODE B: CONCAVE 6 POSITIONS & CONVEX MIRROR
    // =========================================================
    else {
      const ratio = uCm / Math.max(5, fCm);
      const uVis = Math.min(4.8, ratio * fVis);
      const objX = poleX - uVis;
      const hObj = 1.05;

      // Draw Object Pin
      const objBase = new THREE.Vector3(objX, 0, 0);
      const objTop = new THREE.Vector3(objX, hObj, 0);
      addArrowSegment(root, objBase, objTop, 0.056, C.emergent);
      const lObj = createLabelSprite('বস্তু AB', { color: '#86efac', border: 'rgba(74,222,128,0.8)', scale: 0.34 });
      lObj.position.set(objX, hObj + 0.36, 0.15);
      root.add(lObj);

      // Visual mirror hit points
      const mirrorSag = (hObj * hObj) / (2 * rVis * 1.45);
      const hitParallel = new THREE.Vector3(poleX + (isConcave ? -mirrorSag : mirrorSag), hObj, 0);
      const hitPole = new THREE.Vector3(poleX, 0, 0);

      // Ray 1: Parallel to principal axis -> reflects through/from F
      addArrowSegment(root, objTop, hitParallel, 0.036, C.incident);
      // Ray 2: To Pole P -> reflects symmetrically at equal angle
      addArrowSegment(root, objTop, hitPole, 0.036, C.refracted);

      if (Number.isFinite(vCm)) {
        const vRatio = vCm / Math.max(5, fCm);
        const vVis = THREE.MathUtils.clamp(vRatio * fVis, -4.4, 4.4);
        const imgX = poleX - vVis;
        const hImg = THREE.MathUtils.clamp((-vVis / uVis) * hObj, -2.15, 2.15);
        const imgBase = new THREE.Vector3(imgX, 0, 0);
        const imgTop = new THREE.Vector3(imgX, hImg, 0);

        if (vCm > 0) {
          // Real image in front of mirror
          addArrowSegment(root, hitParallel, imgTop, 0.036, C.incident);
          addArrowSegment(root, hitPole, imgTop, 0.036, C.refracted);
          addArrowSegment(root, imgBase, imgTop, 0.058, C.danger);
          spawnArrowTrack(root, tracks, [objTop, hitParallel, imgTop], C.incident, { count: 2, scale: 0.94, speedFactor: 0.85 });
          spawnArrowTrack(root, tracks, [objTop, hitPole, imgTop], C.refracted, { count: 1, scale: 0.88, speedFactor: 0.85, phaseBase: 0.35 });

          const lImg = createLabelSprite("বাস্তব বিম্ব A'B'", { color: '#fda4af', border: 'rgba(251,113,133,0.85)', scale: 0.35 });
          lImg.position.set(imgX, hImg - 0.38, 0.15);
          root.add(lImg);
        } else {
          // Virtual image behind mirror!
          const dir1 = new THREE.Vector3().subVectors(hitParallel, imgTop).normalize();
          const end1 = hitParallel.clone().addScaledVector(dir1, 3.6);
          const dir2 = new THREE.Vector3().subVectors(hitPole, imgTop).normalize();
          const end2 = hitPole.clone().addScaledVector(dir2, 3.6);

          addArrowSegment(root, hitParallel, end1, 0.036, C.incident);
          addArrowSegment(root, hitPole, end2, 0.036, C.refracted);

          addDashedSegment(root, hitParallel, imgTop, C.violet, 0.13, 0.09, 0.9);
          addDashedSegment(root, hitPole, imgTop, C.violet, 0.13, 0.09, 0.9);
          addDashedSegment(root, imgBase, imgTop, C.violet, 0.13, 0.08, 0.95);
          const vTip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 12), new THREE.MeshBasicMaterial({ color: C.violet, toneMapped: false, fog: false }));
          vTip.position.copy(imgTop);
          root.add(vTip);

          spawnArrowTrack(root, tracks, [objTop, hitParallel, end1], C.incident, { count: 2, scale: 0.94, speedFactor: 0.85 });
          spawnArrowTrack(root, tracks, [objTop, hitPole, end2], C.refracted, { count: 1, scale: 0.88, speedFactor: 0.85, phaseBase: 0.35 });

          const lImg = createLabelSprite("অসদ সোজা বিম্ব A'B'", { color: '#e9d5ff', border: 'rgba(192,132,252,0.85)', scale: 0.35 });
          lImg.position.set(imgX + 0.15, hImg + 0.38, 0.15);
          root.add(lImg);
        }
      } else {
        // Object at F -> parallel reflected rays to infinity
        const dirPar = new THREE.Vector3(fX - hitParallel.x, -hitParallel.y, 0).normalize();
        const end1 = hitParallel.clone().addScaledVector(dirPar, 4.4);
        const end2 = hitPole.clone().addScaledVector(dirPar, 4.4);
        addArrowSegment(root, hitParallel, end1, 0.036, C.incident);
        addArrowSegment(root, hitPole, end2, 0.036, C.refracted);
        spawnArrowTrack(root, tracks, [objTop, hitParallel, end1], C.incident, { count: 2, scale: 0.94, speedFactor: 0.82 });
        spawnArrowTrack(root, tracks, [objTop, hitPole, end2], C.refracted, { count: 1, scale: 0.88, speedFactor: 0.82, phaseBase: 0.3 });

        const lInf = createLabelSprite('অসীমে প্রতিবিম্ব!', { color: '#fde047', border: 'rgba(250,204,21,0.85)', scale: 0.35 });
        lInf.position.set(-2.5, -1.55, 0.15);
        root.add(lInf);
      }

      if (mode === 'convex-mirror') {
        const lField = createLabelSprite('বিস্তৃত দৃষ্টিক্ষেত্র (রিয়ার-ভিউ মিরর)', {
          color: '#fde68a',
          border: 'rgba(245,158,11,0.8)',
          scale: 0.35,
        });
        lField.position.set(0.1, 1.98, 0.15);
        root.add(lField);
      }
    }

    animRef.current.tracks = tracks;
  }, [mode, fCm, uCm, parabolic, vCm, isDark]);

  if (activeTab === 'formula') {
    return (
      <div className="space-y-4">
        <div className="glass-card rounded-2xl p-4 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">গোলীয় দর্পণের সূত্র ও প্রতিবিম্ব তালিকা</h2>
          <FormulaRenderer latex="R = 2f \qquad \frac{1}{u} + \frac{1}{v} = \frac{1}{f} = \frac{2}{R} \qquad m = -\frac{v}{u} = \frac{f}{f - u}" />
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
                {MIRROR_POS_TABLE.map((row) => (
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
          {MIRROR_MCQS.map((item, idx) => (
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
      why: 'গোলীয় দর্পণের বক্রতার কেন্দ্র C থেকে দর্পণের ওপর অঙ্কিত ব্যাসার্ধ সর্বদা ওই বিন্দুতে অভিলম্ব হয়। আপতন ও প্রতিফলন কোণ সমান (i = r) হওয়ায় উপাক্ষীয় রশ্মির জন্য ত্রিভুজটি সমদ্বিবাহু হয় এবং প্রধান ফোকাস F ঠিক বক্রতার ব্যাসার্ধের অর্ধেক দূরত্বে (f = R/2) অবস্থান করে।',
      practical: 'অপটিক্যাল বেঞ্চে অবতল দর্পণ ও দুটি পিন বসিয়ে লম্বন (Parallax) পদ্ধতিতে v ও u নির্ণয় করে 1/f = 1/u + 1/v থেকে ফোকাস দূরত্ব ও বক্রতার ব্যাসার্ধ R = 2f নির্ণয় করা হয়।',
      application: 'অবতল দর্পণ সার্চলাইট, গাড়ির হেডলাইট, সৌর চুল্লি ও দন্ত চিকিৎসকের আয়নায় ব্যবহৃত হয়; আর উত্তল দর্পণ বড় দৃষ্টিক্ষেত্র ও সোজা প্রতিবিম্ব দেওয়ার কারণে গাড়ির রিয়ার-ভিউ মিররে ও শপিংমলের সিকিউরিটি কর্নারে ব্যবহৃত হয়।',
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

      <StickyCanvasShell title="3D গোলীয় দর্পণ (অবতল, উত্তল ও R = 2f প্রমাণ)">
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
          <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300">ফোকাস / বক্রতা (f / R)</div><div className="text-sm font-bold">{signedF} / {rCm} cm</div></div>
          <div className="rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300">বস্তু দূরত্ব (u)</div><div className="text-sm font-bold">{mode === 'r-2f-proof' ? '∞' : `${uCm.toFixed(1)} cm`}</div></div>
          <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">বিম্ব দূরত্ব (v)</div><div className="text-sm font-bold">{mode === 'r-2f-proof' ? `${fCm} cm` : Number.isFinite(vCm) ? `${vCm.toFixed(1)} cm` : '∞'}</div></div>
          <div className="rounded-xl bg-indigo-500/10 p-2"><div className="text-[10.5px] text-indigo-800 dark:text-indigo-300">বিবর্ধন (m)</div><div className="text-sm font-bold">{mode === 'r-2f-proof' ? (parabolic ? 'অপেরণ মুক্ত' : 'গোলীয় অপেরণ') : Number.isFinite(mag) ? `${mag.toFixed(2)}×` : '∞'}</div></div>
        </div>
      </StickyCanvasShell>

      <div className="glass-card rounded-2xl p-3.5 space-y-3">
        {mode === 'concave-6' && (
          <div className="flex flex-wrap gap-1.5">
            {CONCAVE_PRESETS.map((p) => (
              <button key={p.label} type="button" onClick={() => setUCm(Number((p.uRatio * fCm).toFixed(1)))} className="glass-pill rounded-lg px-2.5 py-1 text-[11px] font-bold hover:bg-white dark:hover:bg-slate-800">
                {p.label}
              </button>
            ))}
          </div>
        )}

        {mode === 'r-2f-proof' && (
          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={() => setParabolic(false)} className={`rounded-lg px-3 py-1.5 text-xs font-bold ${!parabolic ? 'bg-rose-600 text-white' : 'glass-pill'}`}>গোলীয় দর্পণ (অপেরণসহ)</button>
            <button type="button" onClick={() => setParabolic(true)} className={`rounded-lg px-3 py-1.5 text-xs font-bold ${parabolic ? 'bg-emerald-600 text-white' : 'glass-pill'}`}>প্যারাবোলিক দর্পণ (নিখুঁত)</button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs font-bold">
          {mode !== 'r-2f-proof' && (
            <label>বস্তুর দূরত্ব u: {uCm.toFixed(1)} cm
              <input type="range" min={8} max={90} step={0.5} value={uCm} onChange={(e) => setUCm(Number(e.target.value))} className="w-full accent-emerald-600" />
            </label>
          )}
          <label>দর্পণের ফোকাস দূরত্ব |f|: {fCm} cm (R = {fCm * 2} cm)
            <input type="range" min={12} max={36} step={1} value={fCm} onChange={(e) => setFCm(Number(e.target.value))} className="w-full accent-sky-600" />
          </label>
        </div>

        <button
          type="button"
          onClick={() => { setFCm(20); setUCm(50); setParabolic(false); }}
          className="glass-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold"
        >
          <RotateCcw className="h-3.5 w-3.5" /> রিসেট
        </button>
      </div>
    </div>
  );
}
