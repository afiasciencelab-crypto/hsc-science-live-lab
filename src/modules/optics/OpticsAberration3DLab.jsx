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
  { id: 'chromatic', label: 'বর্ণ অপেরণ (একক লেন্স)' },
  { id: 'achromatic-contact', label: 'অবর্ণ যুগল (সংস্পর্শে)' },
  { id: 'achromatic-spaced', label: 'ব্যবধানে অবর্ণ যুগল' },
  { id: 'spherical', label: 'গোলীয় অপেরণ ও ডায়াফ্রাম' },
];

const WORKED_EXAMPLES = [
  {
    title: 'সংস্পর্শে থাকা অবর্ণ লেন্স যুগল (Achromatic Doublet) তৈরি',
    problem: 'একটি ক্রাউন কাচের (ω₁ = 0.018) +15 cm ফোকাস দূরত্বের উত্তল লেন্সের সাথে একটি ফ্লিন্ট কাচের (ω₂ = 0.036) অবতল লেন্স সংস্পর্শে রেখে অবর্ণ যুগল তৈরি করতে হলে ফ্লিন্ট লেন্সটির ফোকাস দূরত্ব ও তুল্য ফোকাস কত?',
    latex: '\\frac{\\omega_1}{f_1} + \\frac{\\omega_2}{f_2} = 0 \\implies f_2 = -\\frac{\\omega_2}{\\omega_1}f_1 = -\\frac{0.036}{0.018} \\times 15 = -30\\text{ cm}',
    steps: [
      'অবর্ণ যুগলের শর্ত: ω₁ / f₁ + ω₂ / f₂ = 0 ⇒ f₂ = −(0.036 / 0.018) × 15 = −30 cm (অবতল লেন্স)।',
      'তুল্য ফোকাস দূরত্ব 1/F = 1/f₁ + 1/f₂ = 1/15 − 1/30 = 1/30 ⇒ F = +30 cm।',
      'যুগলটি +30 cm ফোকাসের একটি বর্ণ-বিচ্যুতিমুক্ত অভিসারী লেন্স হিসেবে কাজ করবে।',
    ],
    ans: 'f₂ = −30 cm (অবতল), তুল্য ফোকাস F = +30 cm',
  },
  {
    title: 'একই কাচের দুটি উত্তল লেন্স দিয়ে ব্যবধানযুক্ত অবর্ণ যুগল',
    problem: 'একই ক্রাউন কাচের তৈরি +12 cm ও +4 cm ফোকাস দূরত্বের দুটি উত্তল লেন্সকে কত ব্যবধানে রাখলে যুগলটি অবর্ণ হবে এবং তুল্য ফোকাস কত হবে?',
    latex: 'd = \\frac{f_1 + f_2}{2} = \\frac{12 + 4}{2} = 8\\text{ cm}, \\qquad \\frac{1}{F} = \\frac{1}{12} + \\frac{1}{4} - \\frac{8}{12 \\times 4} = \\frac{1}{6} \\implies F = +6\\text{ cm}',
    steps: [
      'একই উপাদানের (ω₁ = ω₂) দুটি লেন্স d ব্যবধানে থাকলে অবর্ণ শর্ত d = (f₁ + f₂)/2।',
      'এখানে d = (12 + 4)/2 = 8 cm (র‍্যামসডেন/হাইগেন্স অভিনেত্রের মূলনীতি)।',
      'তুল্য ফোকাস 1/F = 1/12 + 1/4 − 8/48 = 1/6 ⇒ F = +6 cm।',
    ],
    ans: 'ব্যবধান d = 8 cm, তুল্য ফোকাস F = +6 cm',
  },
  {
    title: 'একক উত্তল লেন্সে অক্ষীয় বর্ণ অপেরণ (Axial Chromatic Aberration)',
    problem: 'গড় ফোকাস দূরত্ব f_y = 40 cm ও বিচ্ছুরণ ক্ষমতা ω = 0.025 বিশিষ্ট একটি উত্তল লেন্সে লাল ও বেগুনি রশ্মির ফোকাস দূরত্বের পার্থক্য (অক্ষীয় বর্ণ অপেরণ) কত?',
    latex: 'f_r - f_v = \\omega f_y = 0.025 \\times 40 = 1.0\\text{ cm}',
    steps: [
      'কোনো একক পাতলা লেন্সের অক্ষীয় বর্ণ অপেরণ Δf = f_r − f_v = ω f_y।',
      'মান বসিয়ে Δf = 0.025 × 40 = 1.0 cm।',
      'অর্থাৎ বেগুনি ফোকাসের চেয়ে লাল ফোকাস লেন্স থেকে 1.0 cm বেশি দূরে গঠিত হবে।',
    ],
    ans: 'f_r − f_v = 1.0 cm',
  },
];

const ABERRATION_MCQS = [
  {
    q: 'সাদা আলো একটি একক উত্তল লেন্সে আপতিত হলে কোন বর্ণের আলো লেন্সের সবচেয়ে কাছে ফোকাস করে?',
    opts: ['লাল', 'হলুদ', 'সবুজ', 'বেগুনি'],
    ans: 3,
    exp: 'বেগুনি আলোর প্রতিসরাঙ্ক μ_v সর্বাধিক হওয়ায় এটি সবচেয়ে বেশি বেঁকে লেন্সের কাছেই ফোকাস (f_v < f_r) তৈরি করে।',
  },
  {
    q: 'সংস্পর্শে থাকা দুটি পাতলা লেন্সের অবর্ণ যুগল গঠনের শর্ত কোনটি?',
    opts: ['ω₁ + ω₂ = 0', 'ω₁/f₁ + ω₂/f₂ = 0', 'f₁ + f₂ = 0', 'ω₁ f₁ + ω₂ f₂ = 0'],
    ans: 1,
    exp: 'লাল ও বেগুনির তুল্য ফোকাস সমান হতে হলে ω₁/f₁ + ω₂/f₂ = 0 হতে হয় (একটি উত্তল ও একটি অবতল লেন্স)।',
  },
  {
    q: 'একই উপাদানের f₁ ও f₂ ফোকাস দূরত্বের দুটি লেন্সকে কত ব্যবধানে রাখলে অবর্ণ যুগল তৈরি হয়?',
    opts: ['f₁ + f₂', '(f₁ + f₂)/2', '|f₁ − f₂|', '√(f₁ f₂)'],
    ans: 1,
    exp: 'একই উপাদানের ক্ষেত্রে ω₁ = ω₂, তাই ω(1/f₁ + 1/f₂ − 2d/(f₁f₂)) = 0 থেকে পাওয়া যায় d = (f₁ + f₂)/2।',
  },
  {
    q: 'লেন্সের গোলীয় অপেরণ (Spherical Aberration) কমানোর সবচেয়ে সহজ ব্যবহারিক উপায় কোনটি?',
    opts: ['বড় উন্মেষের লেন্স নেওয়া', 'ডায়াফ্রাম বা স্টপ দিয়ে প্রান্তীয় রশ্মি আটকানো', 'অবতল দর্পণ বসানো', 'সাদা আলো ফিল্টার করা'],
    ans: 1,
    exp: 'ডায়াফ্রাম ব্যবহার করে প্রান্তীয় রশ্মি বাদ দিলে শুধু উপাক্ষীয় রশ্মি লেন্সে প্রবেশ করে, ফলে গোলীয় অপেরণ ব্যাপকভাবে কমে।',
  },
  {
    q: 'একটি অবর্ণ লেন্স যুগল অভিসারী (উত্তল) হিসেবে কাজ করতে হলে কোন উপাদানের লেন্সটি উত্তল হতে হবে?',
    opts: ['বেশি ω-এর ফ্লিন্ট কাচ', 'কম ω-এর ক্রাউন কাচ', 'যেকোনো একটি', 'দুটিই অবতল হতে হবে'],
    ans: 1,
    exp: 'মোট ক্ষমতা F > 0 পেতে হলে ছোট |f₁| থাকতে হবে; যেহেতু |f₁|/ω₁ = |f₂|/ω₂, তাই কম বিচ্ছুরণ ক্ষমতার (ক্রাউন) লেন্সটিকে উত্তল হতে হয়।',
  },
];

function createProfileGlass(xPos, isConvex, radius, thickness, tint, rimCol, isSoftwareGl, stand = true) {
  const g = new THREE.Group();
  g.position.set(xPos, 0, 0);
  const centerHalf = isConvex ? thickness : 0.06;
  const edgeHalf = isConvex ? 0.05 : thickness;
  const steps = 16;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const r = (i / steps) * radius;
    const t = r / radius;
    const hx = centerHalf * (1 - t * t) + edgeHalf * t * t;
    pts.push(new THREE.Vector2(r, hx));
  }
  for (let i = steps; i >= 0; i--) {
    const r = (i / steps) * radius;
    const t = r / radius;
    const hx = centerHalf * (1 - t * t) + edgeHalf * t * t;
    pts.push(new THREE.Vector2(r, -hx));
  }
  const geom = new THREE.LatheGeometry(pts, 40);
  geom.rotateZ(Math.PI / 2);
  g.add(new THREE.Mesh(geom, createPrismGlassMaterial(isSoftwareGl, tint, 1.54)));

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(radius, 0.044, 12, 44),
    new THREE.MeshStandardMaterial({ color: rimCol, roughness: 0.25, metalness: 0.85 })
  );
  rim.rotation.y = Math.PI / 2;
  g.add(rim);

  if (stand) {
    const standMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.78 });
    const stemH = Math.max(0.16, 2.02 - radius);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, stemH, 12), standMat);
    stem.position.y = -radius - stemH / 2;
    g.add(stem);
    const slider = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.22, 0.9), standMat);
    slider.position.y = -2.02;
    g.add(slider);
  }
  return g;
}

export function OpticsAberration3DLab({ activeTab = 'simulation' }) {
  const isDark = useIsDarkMode();
  const [mode, setMode] = useState('chromatic');

  // Chromatic & Contact Doublet controls
  const [omegaCrown, setOmegaCrown] = useState(0.018);
  const [f1Cm, setF1Cm] = useState(15);
  const [omegaFlint, setOmegaFlint] = useState(0.036);
  const [f2Cm, setF2Cm] = useState(-30);

  // Spaced Achromatic Doublet controls
  const [f1Spaced, setF1Spaced] = useState(18);
  const [f2Spaced, setF2Spaced] = useState(10);
  const [dSpaced, setDSpaced] = useState(14);

  // Spherical aberration diaphragm stop
  const [stopAperture, setStopAperture] = useState(false);

  const [playing, setPlaying] = useState(true);
  const [mcqPicks, setMcqPicks] = useState({});

  const mountRef = useRef(null);
  const threeRef = useRef(null);
  const animRef = useRef({ progress: 0, playing: true, tracks: [] });

  useEffect(() => {
    animRef.current.playing = playing;
  }, [playing]);

  // Physics calculations
  const idealF2 = -(omegaFlint / omegaCrown) * f1Cm;
  const chromaticRes = omegaCrown / f1Cm + omegaFlint / Math.min(-5, f2Cm);
  const isAchromaticContact = Math.abs(chromaticRes) < 0.00018;
  const invFContact = 1 / f1Cm + 1 / Math.min(-5, f2Cm);
  const fContactEq = Math.abs(invFContact) < 1e-4 ? Infinity : 1 / invFContact;

  const idealDSpaced = (f1Spaced + f2Spaced) / 2;
  const isAchromaticSpaced = Math.abs(dSpaced - idealDSpaced) < 0.6;
  const invFSpaced = 1 / f1Spaced + 1 / f2Spaced - dSpaced / (f1Spaced * f2Spaced);
  const fSpacedEq = Math.abs(invFSpaced) < 1e-4 ? Infinity : 1 / invFSpaced;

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
    camera.position.set(0.2, 1.95, 11.4);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4.2;
    controls.maxDistance = 24.0;
    controls.target.set(0.2, 0.0, 0);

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

  // Build 3D Lens & Aberration Ray Scene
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

    root.add(createOpticalBenchFloor(isDark, -2.35, 24));
    root.add(createRulerOpticalBench(isDark, -2.14, 12.2));
    addDashedSegment(root, new THREE.Vector3(-6.0, 0, 0), new THREE.Vector3(6.0, 0, 0), C.normal, 0.16, 0.1, 0.72);

    // =========================================================
    // MODE 1: CHROMATIC ABERRATION (SINGLE LENS)
    // =========================================================
    if (mode === 'chromatic') {
      const lensX = -1.15;
      root.add(createProfileGlass(lensX, true, 1.65, 0.28, 0x38bdf8, 0x0284c7, isSoftwareGl, true));
      const lLens = createLabelSprite(`একক উত্তল লেন্স (ω = ${omegaCrown.toFixed(3)})`, {
        color: '#bae6fd',
        border: 'rgba(56,189,248,0.8)',
        scale: 0.35,
      });
      lLens.position.set(lensX, 2.04, 0.15);
      root.add(lLens);

      const fv = 1.95;
      const spread = 0.65 + omegaCrown * 28.0;
      const fr = fv + spread;
      const fy = (fv + fr) / 2;

      const fColors = [
        { name: 'বেগুনি F_v', x: lensX + fv, col: 0xc084fc, lblY: -0.58 },
        { name: 'হলুদ F_y', x: lensX + fy, col: 0xfacc15, lblY: 0.62 },
        { name: 'লাল F_r', x: lensX + fr, col: 0xef4444, lblY: -0.58 },
      ];

      [-1.08, 1.08].forEach((rayY, idx) => {
        const pStart = new THREE.Vector3(-5.3, rayY, 0);
        const pLens = new THREE.Vector3(lensX, rayY, 0);
        addArrowSegment(root, pStart, pLens, 0.044, 0xffffff);

        fColors.forEach((fc, ci) => {
          const pFoc = new THREE.Vector3(fc.x, 0, 0);
          const dEnd = new THREE.Vector3().subVectors(pFoc, pLens).normalize();
          const pEnd = pFoc.clone().addScaledVector(dEnd, 1.15);
          addArrowSegment(root, pLens, pFoc, 0.032, fc.col);
          addArrowSegment(root, pFoc, pEnd, 0.026, fc.col);
          if (idx === 1 || ci !== 1) {
            spawnArrowTrack(root, tracks, [pStart, pLens, pFoc, pEnd], fc.col, {
              count: 1,
              scale: 0.9,
              speedFactor: 0.85,
              phaseBase: ci * 0.28 + idx * 0.15,
            });
          }
        });
      });

      fColors.forEach((fc) => {
        const dot = createHitGlowSpot(fc.col, 0.13);
        dot.position.set(fc.x, 0, 0.03);
        root.add(dot);
        const lF = createLabelSprite(fc.name, { color: '#f8fafc', border: 'rgba(148,163,184,0.8)', scale: 0.3 });
        lF.position.set(fc.x, fc.lblY, 0.2);
        root.add(lF);
      });

      // Axial Chromatic Aberration span bracket!
      addArrowSegment(root, new THREE.Vector3(lensX + fv, -1.25, 0.15), new THREE.Vector3(lensX + fr, -1.25, 0.15), 0.026, 0xfb7185);
      const lDelta = createLabelSprite(`অক্ষীয় বর্ণ অপেরণ (fᵣ − fᵥ) = ${(omegaCrown * f1Cm).toFixed(2)} cm`, {
        color: '#fda4af',
        border: 'rgba(251,113,133,0.85)',
        scale: 0.34,
      });
      lDelta.position.set(lensX + fy + 0.15, -1.62, 0.25);
      root.add(lDelta);
    }

    // =========================================================
    // MODE 2: ACHROMATIC DOUBLET IN CONTACT
    // =========================================================
    else if (mode === 'achromatic-contact') {
      const l1X = -1.35;
      const l2X = -0.92;
      root.add(createProfileGlass(l1X, true, 1.62, 0.25, 0x38bdf8, 0x0284c7, isSoftwareGl, true));
      root.add(createProfileGlass(l2X, false, 1.62, 0.24, 0xc084fc, 0x9333ea, isSoftwareGl, true));

      const lCrown = createLabelSprite(`ক্রাউন উত্তল (+${f1Cm} cm)`, { color: '#bae6fd', border: 'rgba(56,189,248,0.8)', scale: 0.33 });
      lCrown.position.set(l1X - 0.65, 2.02, 0.15);
      root.add(lCrown);

      const lFlint = createLabelSprite(`ফ্লিন্ট অবতল (${f2Cm} cm)`, { color: '#e9d5ff', border: 'rgba(192,132,252,0.8)', scale: 0.33 });
      lFlint.position.set(l2X + 0.85, -1.85, 0.15);
      root.add(lFlint);

      const baseFocX = 2.65;
      const errShift = THREE.MathUtils.clamp(chromaticRes * 65, -1.1, 1.1);
      const fvX = baseFocX - errShift;
      const frX = baseFocX + errShift;

      [-1.02, 1.02].forEach((rayY, idx) => {
        const pStart = new THREE.Vector3(-5.2, rayY, 0);
        const pL1 = new THREE.Vector3(l1X, rayY, 0);
        const pL2 = new THREE.Vector3(l2X, rayY * 0.92, 0);
        addArrowSegment(root, pStart, pL1, 0.044, 0xffffff);
        addArrowSegment(root, pL1, pL2, 0.036, 0x7dd3fc);

        if (isAchromaticContact) {
          const pCommon = new THREE.Vector3(baseFocX, 0, 0);
          addArrowSegment(root, pL2, pCommon, 0.044, 0xffffff);
          spawnArrowTrack(root, tracks, [pStart, pL1, pL2, pCommon], C.emergent, {
            count: 2,
            scale: 0.94,
            speedFactor: 0.86,
            phaseBase: idx * 0.22,
          });
        } else {
          const pFv = new THREE.Vector3(fvX, 0, 0);
          const pFr = new THREE.Vector3(frX, 0, 0);
          addArrowSegment(root, pL2, pFv, 0.032, 0xc084fc);
          addArrowSegment(root, pL2, pFr, 0.032, 0xef4444);
          spawnArrowTrack(root, tracks, [pStart, pL1, pL2, pFv], 0xc084fc, { count: 1, scale: 0.9, speedFactor: 0.85, phaseBase: idx * 0.2 });
          spawnArrowTrack(root, tracks, [pStart, pL1, pL2, pFr], 0xef4444, { count: 1, scale: 0.9, speedFactor: 0.85, phaseBase: 0.4 + idx * 0.2 });
        }
      });

      const dot = createHitGlowSpot(isAchromaticContact ? 0x4ade80 : 0xfb7185, 0.16);
      dot.position.set(baseFocX, 0, 0.03);
      root.add(dot);

      const lStatus = createLabelSprite(
        isAchromaticContact ? 'অবর্ণ ফোকাস! (লাল ও বেগুনি একবিন্দুতে)' : 'শর্ত পূর্ণ নয়: আদর্শ f₂ = ' + idealF2.toFixed(1) + ' cm',
        {
          color: isAchromaticContact ? '#86efac' : '#fda4af',
          border: isAchromaticContact ? 'rgba(74,222,128,0.85)' : 'rgba(251,113,133,0.85)',
          scale: 0.36,
        }
      );
      lStatus.position.set(baseFocX - 0.15, 1.35, 0.2);
      root.add(lStatus);
    }

    // =========================================================
    // MODE 3: SPACED ACHROMATIC DOUBLET (d = (f1+f2)/2)
    // =========================================================
    else if (mode === 'achromatic-spaced') {
      const l1X = -2.25;
      const gapVis = 0.9 + (dSpaced / 24) * 2.2;
      const l2X = l1X + gapVis;

      root.add(createProfileGlass(l1X, true, 1.56, 0.24, 0x38bdf8, 0x0284c7, isSoftwareGl, true));
      root.add(createProfileGlass(l2X, true, 1.25, 0.24, 0x38bdf8, 0x10b981, isSoftwareGl, true));

      addArrowSegment(root, new THREE.Vector3(l1X, -1.68, 0.15), new THREE.Vector3(l2X, -1.68, 0.15), 0.024, 0xfacc15);
      const lGap = createLabelSprite(`ব্যবধান d = ${dSpaced} cm (আদর্শ ${idealDSpaced.toFixed(1)} cm)`, {
        color: '#fde047',
        border: 'rgba(250,204,21,0.82)',
        scale: 0.34,
      });
      lGap.position.set((l1X + l2X) / 2, -1.32, 0.25);
      root.add(lGap);

      const focX = l2X + 2.35;
      const split = THREE.MathUtils.clamp((dSpaced - idealDSpaced) * 0.14, -0.85, 0.85);

      [-0.95, 0.95].forEach((rayY, idx) => {
        const pStart = new THREE.Vector3(-5.2, rayY, 0);
        const pL1 = new THREE.Vector3(l1X, rayY, 0);
        addArrowSegment(root, pStart, pL1, 0.042, 0xffffff);

        if (isAchromaticSpaced) {
          const pL2 = new THREE.Vector3(l2X, rayY * 0.56, 0);
          const pF = new THREE.Vector3(focX, 0, 0);
          addArrowSegment(root, pL1, pL2, 0.038, 0x7dd3fc);
          addArrowSegment(root, pL2, pF, 0.042, 0xffffff);
          spawnArrowTrack(root, tracks, [pStart, pL1, pL2, pF], C.emergent, { count: 2, scale: 0.92, speedFactor: 0.85, phaseBase: idx * 0.25 });
        } else {
          const pL2v = new THREE.Vector3(l2X, rayY * 0.48, 0);
          const pL2r = new THREE.Vector3(l2X, rayY * 0.64, 0);
          const pFv = new THREE.Vector3(focX - split, 0, 0);
          const pFr = new THREE.Vector3(focX + split, 0, 0);
          addArrowSegment(root, pL1, pL2v, 0.032, 0xc084fc);
          addArrowSegment(root, pL2v, pFv, 0.032, 0xc084fc);
          addArrowSegment(root, pL1, pL2r, 0.032, 0xef4444);
          addArrowSegment(root, pL2r, pFr, 0.032, 0xef4444);
          spawnArrowTrack(root, tracks, [pStart, pL1, pL2v, pFv], 0xc084fc, { count: 1, scale: 0.9, speedFactor: 0.85, phaseBase: idx * 0.2 });
          spawnArrowTrack(root, tracks, [pStart, pL1, pL2r, pFr], 0xef4444, { count: 1, scale: 0.9, speedFactor: 0.85, phaseBase: 0.4 + idx * 0.2 });
        }
      });

      const dot = createHitGlowSpot(isAchromaticSpaced ? 0x4ade80 : 0xfb7185, 0.16);
      dot.position.set(focX, 0, 0.03);
      root.add(dot);
    }

    // =========================================================
    // MODE 4: SPHERICAL ABERRATION & APERTURE STOP
    // =========================================================
    else if (mode === 'spherical') {
      const lensX = -1.1;
      root.add(createProfileGlass(lensX, true, 1.75, 0.34, 0x38bdf8, 0x0284c7, isSoftwareGl, true));

      if (stopAperture) {
        // Dark metallic diaphragm ring blocking marginal outer rays!
        [-1, 1].forEach((sgn) => {
          const stopPlate = new THREE.Mesh(
            new THREE.BoxGeometry(0.14, 1.05, 1.8),
            new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.7 })
          );
          stopPlate.position.set(lensX - 0.55, sgn * 1.25, 0);
          root.add(stopPlate);
          const sEdge = new THREE.LineSegments(
            new THREE.EdgesGeometry(stopPlate.geometry),
            new THREE.LineBasicMaterial({ color: 0xfacc15, toneMapped: false, fog: false })
          );
          sEdge.position.copy(stopPlate.position);
          root.add(sEdge);
        });
        const lStop = createLabelSprite('ডায়াফ্রাম স্টপ চালু (প্রান্তীয় রশ্মি বন্ধ)', { color: '#fde047', border: 'rgba(250,204,21,0.85)', scale: 0.35 });
        lStop.position.set(lensX - 0.55, 2.08, 0.2);
        root.add(lStop);
      }

      const fParaxial = lensX + 3.65;
      const fMarginal = lensX + 2.35;

      // Inner Paraxial rays (always pass!)
      [-0.45, 0.45].forEach((y, idx) => {
        const p0 = new THREE.Vector3(-5.2, y, 0);
        const pL = new THREE.Vector3(lensX, y, 0);
        const pF = new THREE.Vector3(fParaxial, 0, 0);
        addArrowSegment(root, p0, pL, 0.036, C.incident);
        addArrowSegment(root, pL, pF, 0.036, C.emergent);
        spawnArrowTrack(root, tracks, [p0, pL, pF], C.emergent, { count: 2, scale: 0.9, speedFactor: 0.85, phaseBase: idx * 0.2 });
      });

      // Outer Marginal rays (blocked if stopAperture === true!)
      [-1.32, 1.32].forEach((y, idx) => {
        const p0 = new THREE.Vector3(-5.2, y, 0);
        if (stopAperture) {
          const pStop = new THREE.Vector3(lensX - 0.62, y, 0);
          addArrowSegment(root, p0, pStop, 0.032, C.danger);
        } else {
          const pL = new THREE.Vector3(lensX, y, 0);
          const pFm = new THREE.Vector3(fMarginal, 0, 0);
          const dir = new THREE.Vector3().subVectors(pFm, pL).normalize();
          const pEnd = pFm.clone().addScaledVector(dir, 1.55);
          addArrowSegment(root, p0, pL, 0.036, C.incident);
          addArrowSegment(root, pL, pFm, 0.036, C.danger);
          addArrowSegment(root, pFm, pEnd, 0.03, C.danger);
          spawnArrowTrack(root, tracks, [p0, pL, pFm, pEnd], C.danger, { count: 1, scale: 0.9, speedFactor: 0.85, phaseBase: 0.35 + idx * 0.2 });
        }
      });

      const dotP = createHitGlowSpot(0x4ade80, 0.14);
      dotP.position.set(fParaxial, 0, 0.03);
      root.add(dotP);
      const lFp = createLabelSprite('উপাক্ষীয় ফোকাস F_p', { color: '#86efac', border: 'rgba(74,222,128,0.82)', scale: 0.33 });
      lFp.position.set(fParaxial + 0.15, -0.58, 0.2);
      root.add(lFp);

      if (!stopAperture) {
        const dotM = createHitGlowSpot(0xfb7185, 0.14);
        dotM.position.set(fMarginal, 0, 0.03);
        root.add(dotM);
        const lFm = createLabelSprite('প্রান্তীয় ফোকাস F_m (গোলীয় অপেরণ)', { color: '#fda4af', border: 'rgba(251,113,133,0.85)', scale: 0.33 });
        lFm.position.set(fMarginal - 0.15, 0.68, 0.2);
        root.add(lFm);
      }
    }

    animRef.current.tracks = tracks;
  }, [mode, omegaCrown, f1Cm, omegaFlint, f2Cm, isAchromaticContact, chromaticRes, idealF2, dSpaced, idealDSpaced, isAchromaticSpaced, stopAperture, isDark]);

  if (activeTab === 'formula') {
    return (
      <div className="space-y-4">
        <div className="glass-card rounded-2xl p-4 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">বর্ণ অপেরণ, গোলীয় অপেরণ ও অবর্ণ লেন্স যুগল সূত্র</h2>
          <FormulaRenderer latex="f_r - f_v = \omega f_y \qquad \frac{\omega_1}{f_1} + \frac{\omega_2}{f_2} = 0 \quad (\text{সংস্পর্শে})" />
          <FormulaRenderer latex="d = \frac{f_1 + f_2}{2} \quad (\text{একই উপাদানে ব্যবধান}) \qquad \frac{1}{F} = \frac{1}{f_1} + \frac{1}{f_2} - \frac{d}{f_1 f_2}" />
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
          {ABERRATION_MCQS.map((item, idx) => (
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
      why: 'কাচের প্রতিসরাঙ্ক আলোর তরঙ্গদৈর্ঘ্যের ওপর নির্ভরশীল বলে একটি একক লেন্স বেগুনি আলোকে কাছে এবং লাল আলোকে দূরে ফোকাস করে—এটিই বর্ণ অপেরণ। বিপরীত ক্ষমতার ও ভিন্ন বিচ্ছুরণ ক্ষমতার দুটি লেন্স (উত্তল ক্রাউন + অবতল ফ্লিন্ট) সংস্পর্শে রাখলে ω₁/f₁ + ω₂/f₂ = 0 শর্তে বর্ণ-বিচ্যুতি বাতিল হয়ে যায়।',
      practical: 'স্পেকট্রোমিটার বা অণুবীক্ষণের অভিনেত্রের গোলীয় অপেরণ দূর করতে ডায়াফ্রাম স্টপ দিয়ে প্রান্তীয় রশ্মি আটকানো হয় এবং হাইগেন্স/র‍্যামসডেন অভিনেত্র তৈরি করতে দুটি লেন্সকে d = (f₁ + f₂)/2 ব্যবধানে রাখা হয়।',
      application: 'DSLR ক্যামেরার এপোক্রোম্যাটিক (APO) টেলিফটো লেন্স, বায়োলজিক্যাল মাইক্রোস্কোপ ও আধুনিক দূরবীক্ষণ যন্ত্রের অভিলক্ষ্য নির্মাণে অবর্ণ লেন্স যুগল অপরিহার্য।',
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

      <StickyCanvasShell title="3D বর্ণ অপেরণ, গোলীয় অপেরণ ও অবর্ণ লেন্স যুগল">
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
          {mode === 'chromatic' && (
            <>
              <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300"><RichMathText text="গড় ফোকাস (f_y)" /></div><div className="text-sm font-bold">{f1Cm} cm</div></div>
              <div className="rounded-xl bg-purple-500/10 p-2"><div className="text-[10.5px] text-purple-800 dark:text-purple-300">বিচ্ছুরণ ক্ষমতা (ω)</div><div className="text-sm font-bold">{omegaCrown.toFixed(3)}</div></div>
              <div className="col-span-2 rounded-xl bg-rose-500/10 p-2"><div className="text-[10.5px] text-rose-800 dark:text-rose-300"><RichMathText text="অক্ষীয় বর্ণ অপেরণ (f_r − f_v)" /></div><div className="text-sm font-bold">{(omegaCrown * f1Cm).toFixed(2)} cm</div></div>
            </>
          )}
          {mode === 'achromatic-contact' && (
            <>
              <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300">ক্রাউন f₁ (ω₁)</div><div className="text-sm font-bold">+{f1Cm} cm ({omegaCrown.toFixed(3)})</div></div>
              <div className="rounded-xl bg-purple-500/10 p-2"><div className="text-[10.5px] text-purple-800 dark:text-purple-300">ফ্লিন্ট f₂ (ω₂)</div><div className="text-sm font-bold">{f2Cm} cm ({omegaFlint.toFixed(3)})</div></div>
              <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">তুল্য ফোকাস (F)</div><div className="text-sm font-bold">{Number.isFinite(fContactEq) ? `${fContactEq.toFixed(1)} cm` : '∞'}</div></div>
              <div className="rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300">অবর্ণ শর্ত</div><div className="text-sm font-bold">{isAchromaticContact ? 'সফল (০ পার্থক্য)' : `আদর্শ f₂=${idealF2.toFixed(1)}`}</div></div>
            </>
          )}
          {mode === 'achromatic-spaced' && (
            <>
              <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300">f₁ / f₂</div><div className="text-sm font-bold">{f1Spaced} / {f2Spaced} cm</div></div>
              <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">ব্যবধান (d)</div><div className="text-sm font-bold">{dSpaced} cm (আদর্শ {idealDSpaced.toFixed(1)})</div></div>
              <div className="rounded-xl bg-indigo-500/10 p-2"><div className="text-[10.5px] text-indigo-800 dark:text-indigo-300">তুল্য ফোকাস (F)</div><div className="text-sm font-bold">{Number.isFinite(fSpacedEq) ? `${fSpacedEq.toFixed(1)} cm` : '∞'}</div></div>
              <div className="rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300">অবস্থা</div><div className="text-sm font-bold">{isAchromaticSpaced ? 'অবর্ণ যুগল!' : 'বর্ণ-বিচ্যুতি আছে'}</div></div>
            </>
          )}
          {mode === 'spherical' && (
            <>
              <div className="rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300">উপাক্ষীয় রশ্মি</div><div className="text-sm font-bold"><RichMathText text="সঠিক ফোকাস F_p" /></div></div>
              <div className="rounded-xl bg-rose-500/10 p-2"><div className="text-[10.5px] text-rose-800 dark:text-rose-300">প্রান্তীয় রশ্মি</div><div className="text-sm font-bold"><RichMathText text={stopAperture ? 'ডায়াফ্রামে বন্ধ' : 'কাছে ফোকাস F_m'} /></div></div>
              <div className="col-span-2 rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">প্রতিবিম্বের মান</div><div className="text-sm font-bold">{stopAperture ? 'অত্যন্ত তীক্ষ্ণ ও স্পষ্ট' : 'গোলীয় অপেরণে ঝাপসা'}</div></div>
            </>
          )}
        </div>
      </StickyCanvasShell>

      <div className="glass-card rounded-2xl p-3.5 space-y-3">
        {mode === 'chromatic' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs font-bold">
            <label>কাচের বিচ্ছুরণ ক্ষমতা ω: {omegaCrown.toFixed(3)}
              <input type="range" min={0.01} max={0.045} step={0.002} value={omegaCrown} onChange={(e) => setOmegaCrown(Number(e.target.value))} className="w-full accent-purple-600" />
            </label>
            <label><RichMathText text={`লেন্সের গড় ফোকাস f_y: ${f1Cm} cm`} />
              <input type="range" min={10} max={45} step={1} value={f1Cm} onChange={(e) => setF1Cm(Number(e.target.value))} className="w-full accent-sky-600" />
            </label>
          </div>
        )}

        {mode === 'achromatic-contact' && (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setF2Cm(Math.round(idealF2))}
              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 transition"
            >
              আদর্শ অবর্ণ শর্ত প্রয়োগ করুন (f₂ = {Math.round(idealF2)} cm)
            </button>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs font-bold">
              <label>উত্তল ক্রাউন f₁: +{f1Cm} cm (ω₁ = {omegaCrown.toFixed(3)})
                <input type="range" min={10} max={30} step={1} value={f1Cm} onChange={(e) => setF1Cm(Number(e.target.value))} className="w-full accent-sky-600" />
              </label>
              <label>অবতল ফ্লিন্ট f₂: {f2Cm} cm (ω₂ = {omegaFlint.toFixed(3)})
                <input type="range" min={-65} max={-12} step={1} value={f2Cm} onChange={(e) => setF2Cm(Number(e.target.value))} className="w-full accent-purple-600" />
              </label>
            </div>
          </div>
        )}

        {mode === 'achromatic-spaced' && (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setDSpaced(Math.round(idealDSpaced))}
              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 transition"
            >
              আদর্শ ব্যবধান সেট করুন (d = (f₁+f₂)/2 = {idealDSpaced.toFixed(1)} cm)
            </button>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs font-bold">
              <label>১ম লেন্স f₁: {f1Spaced} cm<input type="range" min={8} max={30} step={1} value={f1Spaced} onChange={(e) => setF1Spaced(Number(e.target.value))} className="w-full accent-sky-600" /></label>
              <label>২য় লেন্স f₂: {f2Spaced} cm<input type="range" min={6} max={24} step={1} value={f2Spaced} onChange={(e) => setF2Spaced(Number(e.target.value))} className="w-full accent-emerald-600" /></label>
              <label>ব্যবধান d: {dSpaced} cm<input type="range" min={4} max={28} step={1} value={dSpaced} onChange={(e) => setDSpaced(Number(e.target.value))} className="w-full accent-amber-500" /></label>
            </div>
          </div>
        )}

        {mode === 'spherical' && (
          <button
            type="button"
            onClick={() => setStopAperture((s) => !s)}
            className={`rounded-xl px-3.5 py-2 text-xs font-bold text-white transition ${stopAperture ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-rose-600 hover:bg-rose-500'}`}
          >
            {stopAperture ? 'ডায়াফ্রাম স্টপ চালু (গোলীয় অপেরণ মুক্ত)' : 'ডায়াফ্রাম স্টপ বন্ধ (গোলীয় অপেরণ দেখুন)'}
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            setOmegaCrown(0.018);
            setF1Cm(15);
            setOmegaFlint(0.036);
            setF2Cm(-30);
            setF1Spaced(18);
            setF2Spaced(10);
            setDSpaced(14);
            setStopAperture(false);
          }}
          className="glass-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold"
        >
          <RotateCcw className="h-3.5 w-3.5" /> রিসেট
        </button>
      </div>
    </div>
  );
}
