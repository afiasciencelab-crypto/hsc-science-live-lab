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
  { id: 'simple-microscope', label: 'সরল অণুবীক্ষণ' },
  { id: 'compound-microscope', label: 'যৌগিক অণুবীক্ষণ' },
  { id: 'refracting-telescope', label: 'প্রতিসারক নভো দূরবীক্ষণ' },
  { id: 'newtonian-telescope', label: 'নিউটনীয় প্রতিফলক (৪৫° দর্পণ)' },
];

const COMPARE_TABLE = [
  {
    inst: 'সরল অণুবীক্ষণ (আতশি কাচ)',
    lens: '১টি স্বল্প ফোকাস দূরত্বের উত্তল লেন্স',
    normalM: 'm = D / f',
    nearM: 'm = 1 + D / f',
    length: '—',
  },
  {
    inst: 'যৌগিক অণুবীক্ষণ',
    lens: 'ছোট f_o (অভিলক্ষ্য) + বড় f_e (অভিনেত্র)',
    normalM: 'M = (v_o / u_o) · (D / f_e)',
    nearM: 'M = (v_o / u_o) · (1 + D / f_e)',
    length: 'L = v_o + u_e',
  },
  {
    inst: 'প্রতিসারক নভো দূরবীক্ষণ',
    lens: 'বড় ব্যাসের দীর্ঘ f_o + ক্ষুদ্র f_e',
    normalM: 'M = f_o / f_e',
    nearM: 'M = (f_o / f_e)(1 + f_e / D)',
    length: 'L = f_o + f_e (অসীমে)',
  },
  {
    inst: 'নিউটনীয় প্রতিফলক দূরবীক্ষণ',
    lens: 'বড় অবতল দর্পণ + ৪৫° সমতল দর্পণ + অভিনেত্র',
    normalM: 'M = f_o / f_e = R / (2f_e)',
    nearM: 'M = (f_o / f_e)(1 + f_e / D)',
    length: 'বর্ণ-বিচ্যুতি মুক্ত',
  },
];

const WORKED_EXAMPLES = [
  {
    title: 'যৌগিক অণুবীক্ষণ যন্ত্রের বিবর্ধন ও নলের দৈর্ঘ্য',
    problem: 'একটি যৌগিক অণুবীক্ষণ যন্ত্রের অভিলক্ষ্য ও অভিনেত্রের ফোকাস দূরত্ব যথাক্রমে 1.0 cm ও 2.5 cm। অভিলক্ষ্য থেকে 1.2 cm দূরে বস্তু রাখলে নিকট ফোকাসিংয়ে (D = 25 cm) মোট বিবর্ধন ও নলের দৈর্ঘ্য কত?',
    latex: 'v_o = \\frac{u_o f_o}{u_o - f_o} = \\frac{1.2 \\times 1.0}{1.2 - 1.0} = 6.0\\text{ cm}, \\qquad M = \\frac{6.0}{1.2}\\left(1 + \\frac{25}{2.5}\\right) = 5 \\times 11 = 55',
    steps: [
      'অভিলক্ষ্যের জন্য 1/v_o = 1/f_o − 1/u_o = 1/1.0 − 1/1.2 = 1/6 ⇒ v_o = 6.0 cm।',
      'অভিনেত্র নিকট ফোকাসিংয়ে থাকায় 1/u_e = 1/f_e + 1/D = 1/2.5 + 1/25 = 11/25 ⇒ u_e = 2.27 cm।',
      'মোট বিবর্ধন M = (v_o/u_o)(1 + D/f_e) = 5 × 11 = 55 এবং নলের দৈর্ঘ্য L = 6.0 + 2.27 = 8.27 cm।',
    ],
    ans: 'M = 55 গুণ, L ≈ 8.27 cm',
  },
  {
    title: 'স্বাভাবিক ফোকাসিংয়ে নভো দূরবীক্ষণ যন্ত্রের ক্ষমতা ও দৈর্ঘ্য',
    problem: 'একটি নভো দূরবীক্ষণ যন্ত্রের অভিলক্ষ্য ও অভিনেত্রের ফোকাস দূরত্ব যথাক্রমে 100 cm ও 5 cm। অসীমে ফোকাসিংয়ের ক্ষেত্রে যন্ত্রটির দৈর্ঘ্য ও কৌণিক বিবর্ধন কত?',
    latex: 'L = f_o + f_e = 100 + 5 = 105\\text{ cm}, \\qquad M = \\frac{f_o}{f_e} = \\frac{100}{5} = 20',
    steps: [
      'অসীম (স্বাভাবিক) ফোকাসিংয়ে অভিলক্ষ্যের ফোকাস ও অভিনেত্রের ফোকাস এক বিন্দুতে মিলে যায়।',
      'তাই নলের দৈর্ঘ্য L = f_o + f_e = 100 + 5 = 105 cm।',
      'কৌণিক বিবর্ধন M = f_o / f_e = 100 / 5 = 20 গুণ।',
    ],
    ans: 'L = 105 cm, M = 20 গুণ',
  },
  {
    title: 'নিউটনীয় প্রতিফলক দূরবীক্ষণ ও বর্ণ-বিচ্যুতি রোধ',
    problem: 'একটি নিউটনীয় প্রতিফলক টেলিস্কোপের অবতল দর্পণের বক্রতার ব্যাসার্ধ 4.0 m এবং অভিনেত্রের ফোকাস দূরত্ব 4.0 cm। অসীমে ফোকাসিংয়ে বিবর্ধন কত?',
    latex: 'f_o = \\frac{R}{2} = \\frac{400\\text{ cm}}{2} = 200\\text{ cm} \\implies M = \\frac{f_o}{f_e} = \\frac{200}{4} = 50',
    steps: [
      'অবতল দর্পণের ফোকাস দূরত্ব f_o = R / 2 = 4.0 / 2 = 2.0 m = 200 cm।',
      'অভিনেত্রের ফোকাস f_e = 4.0 cm।',
      'কৌণিক বিবর্ধন M = f_o / f_e = 200 / 4 = 50 গুণ।',
    ],
    ans: 'M = 50 গুণ',
  },
];

const INSTRUMENT_MCQS = [
  {
    q: 'যৌগিক অণুবীক্ষণ যন্ত্রে অভিলক্ষ্যের (Objective) তুলনায় অভিনেত্রের (Eyepiece) আকার ও ফোকাস দূরত্ব কেমন হয়?',
    opts: ['উভয়ই ছোট', 'অভিনেত্র বড় ও বেশি ফোকাস', 'অভিলক্ষ্য বড় ও বেশি ফোকাস', 'সমান'],
    ans: 1,
    exp: 'অণুবীক্ষণে ক্ষুদ্র বস্তু অভিলক্ষ্যের খুব কাছে থাকে তাই f_o ছোট ও ব্যাস ক্ষুদ্র; অভিনেত্র কিছুটা বড় ও বেশি ফোকাস দূরত্বের হয়।',
  },
  {
    q: 'নভো দূরবীক্ষণ যন্ত্রে অভিলক্ষ্যের ব্যাস খুব বড় রাখা হয় কেন?',
    opts: ['দাম বাড়াতে', 'দূরবর্তী ম্লান বস্তু থেকে বেশি আলো সংগ্রহ ও বিশ্লেষণ ক্ষমতা বাড়াতে', 'বর্ণ-বিচ্যুতি বাড়াতে', 'নল ছোট করতে'],
    ans: 1,
    exp: 'অভিলক্ষ্যের ব্যাস বড় হলে দূরবর্তী নক্ষত্র বা গ্রহ থেকে অধিক আলো সংগৃহীত হয় এবং উজ্জ্বল ও স্পষ্ট প্রতিবিম্ব পাওয়া যায়।',
  },
  {
    q: 'নিউটনীয় প্রতিফলক টেলিস্কোপে সমতল গৌণ দর্পণটি প্রধান অক্ষের সাথে কত কোণে থাকে?',
    opts: ['৩০°', '৪৫°', '৬০°', '৯০°'],
    ans: 1,
    exp: '৪৫° কোণে স্থাপিত সমতল দর্পণ প্রতিফলিত আলোকরশ্মিকে ঠিক ৯০° ঘুরিয়ে পার্শ্বস্থ অভিনেত্রের দিকে পাঠায়।',
  },
  {
    q: 'দূরবীক্ষণ যন্ত্রে প্রতিবিম্বের বর্ণ-বিচ্যুতি (Chromatic Aberration) সম্পূর্ণ দূর করতে কোনটি ব্যবহার করা হয়?',
    opts: ['একটি উত্তল লেন্স', 'অবতল প্রতিফলক দর্পণ', 'প্রিজম', 'সরল অণুবীক্ষণ'],
    ans: 1,
    exp: 'প্রতিফলনে আলোর বিচ্ছুরণ ঘটে না বলে প্রতিফলক দর্পণে বর্ণ-বিচ্যুতি থাকে না।',
  },
  {
    q: 'একটি দূরবীক্ষণ যন্ত্রের f_o = 80 cm এবং f_e = 4 cm হলে স্বাভাবিক ফোকাসিংয়ে নলের দৈর্ঘ্য কত?',
    opts: ['20 cm', '76 cm', '84 cm', '320 cm'],
    ans: 2,
    exp: 'স্বাভাবিক ফোকাসিংয়ে নলের দৈর্ঘ্য L = f_o + f_e = 80 + 4 = 84 cm।',
  },
];

function createOpticalLens3D(xPos, yPos, radius, thickness, tint, rimColor, isSoftwareGl, withStand = true) {
  const g = new THREE.Group();
  g.position.set(xPos, yPos, 0);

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
    new THREE.TorusGeometry(radius, 0.045, 12, 44),
    new THREE.MeshStandardMaterial({ color: rimColor, roughness: 0.25, metalness: 0.86 })
  );
  rim.rotation.y = Math.PI / 2;
  g.add(rim);

  if (withStand) {
    const standMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.78 });
    const stemH = Math.max(0.18, 2.02 - radius);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, stemH, 14), standMat);
    stem.position.y = -radius - stemH / 2;
    g.add(stem);

    const slider = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.92), standMat);
    slider.position.y = -2.02;
    g.add(slider);
  }
  return g;
}

function createCutawayTube(xStart, xEnd, radius, color = 0x1e293b) {
  const len = Math.max(0.3, xEnd - xStart);
  const g = new THREE.Group();
  // Half-cylinder cutaway back shell (phi from PI*0.55 to PI*1.45 so rays in XY plane are unobstructed!)
  const geom = new THREE.CylinderGeometry(radius, radius, len, 32, 1, true, Math.PI * 0.55, Math.PI * 0.9);
  geom.rotateZ(Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.42,
    metalness: 0.72,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
  });
  const tube = new THREE.Mesh(geom, mat);
  tube.position.set((xStart + xEnd) / 2, 0, 0);
  g.add(tube);

  // Glowing top and bottom cutaway rails
  [-1, 1].forEach((sgn) => {
    const rail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, len, 8),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false, fog: false })
    );
    rail.rotation.z = Math.PI / 2;
    rail.position.set((xStart + xEnd) / 2, sgn * radius, 0);
    g.add(rail);
  });

  return g;
}

function createObserverEyeBadge(xPos, yPos = 0, rotZ = 0) {
  const g = new THREE.Group();
  g.position.set(xPos, yPos, 0);
  g.rotation.z = rotZ;

  const cornea = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 20, 14, Math.PI * 0.5, Math.PI, 0.3, Math.PI - 0.6),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2, metalness: 0.2, transparent: true, opacity: 0.65 })
  );
  g.add(cornea);
  const pupil = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 14, 12),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 })
  );
  pupil.position.x = -0.15;
  g.add(pupil);
  return g;
}

function createObjectPin(xPos, height, color = 0x10b981, isDashed = false, parent) {
  const base = new THREE.Vector3(xPos, 0, 0);
  const tip = new THREE.Vector3(xPos, height, 0);
  if (isDashed) {
    addDashedSegment(parent, base, tip, color, 0.14, 0.08, 0.92);
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.24, 12),
      new THREE.MeshBasicMaterial({ color, toneMapped: false, fog: false })
    );
    cone.position.copy(tip);
    if (height < 0) cone.rotation.z = Math.PI;
    parent.add(cone);
  } else {
    addArrowSegment(parent, base, tip, 0.056, color);
  }
}

export function OpticsInstruments3DLab({ activeTab = 'simulation' }) {
  const isDark = useIsDarkMode();
  const [mode, setMode] = useState('compound-microscope');
  const [focusMode, setFocusMode] = useState('near'); // 'near' (D = 25 cm) or 'infinity' (normal)

  // Simple microscope parameters
  const [simpleFCm, setSimpleFCm] = useState(6.0);

  // Compound microscope parameters
  const [compFoCm, setCompFoCm] = useState(1.2);
  const [compUoCm, setCompUoCm] = useState(1.55);
  const [compFeCm, setCompFeCm] = useState(2.5);

  // Refracting & Newtonian telescope parameters
  const [teleFoCm, setTeleFoCm] = useState(90);
  const [teleFeCm, setTeleFeCm] = useState(4.5);

  const [playing, setPlaying] = useState(true);
  const [mcqPicks, setMcqPicks] = useState({});

  const mountRef = useRef(null);
  const threeRef = useRef(null);
  const animRef = useRef({ progress: 0, playing: true, tracks: [] });

  useEffect(() => {
    animRef.current.playing = playing;
  }, [playing]);

  // Physics Computations
  const D_CM = 25;

  // Simple microscope
  const simpleMag = focusMode === 'near' ? 1 + D_CM / simpleFCm : D_CM / simpleFCm;
  const simpleUCm = focusMode === 'near' ? (simpleFCm * D_CM) / (simpleFCm + D_CM) : simpleFCm;

  // Compound microscope
  const compSafeUo = Math.max(compFoCm + 0.15, compUoCm);
  const compVoCm = (compSafeUo * compFoCm) / (compSafeUo - compFoCm);
  const compUeCm = focusMode === 'near' ? (compFeCm * D_CM) / (compFeCm + D_CM) : compFeCm;
  const compLengthCm = compVoCm + compUeCm;
  const compMag = (compVoCm / compSafeUo) * (focusMode === 'near' ? 1 + D_CM / compFeCm : D_CM / compFeCm);

  // Telescope (Refracting & Newtonian)
  const teleMag =
    focusMode === 'infinity'
      ? teleFoCm / teleFeCm
      : (teleFoCm / teleFeCm) * (1 + teleFeCm / D_CM);
  const teleLengthCm =
    focusMode === 'infinity'
      ? teleFoCm + teleFeCm
      : teleFoCm + (D_CM * teleFeCm) / (D_CM + teleFeCm);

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
    camera.position.set(0.25, 2.05, 11.8);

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

  // Adjust camera framing cleanly per instrument
  useEffect(() => {
    const api = threeRef.current;
    if (!api) return;
    if (mode === 'newtonian-telescope') {
      api.camera.position.set(0.5, 2.25, 11.4);
      api.controls.target.set(0.1, 0.35, 0);
    } else {
      api.camera.position.set(0.2, 2.0, 11.8);
      api.controls.target.set(0.1, 0.0, 0);
    }
    api.controls.update();
  }, [mode]);

  // Build 3D Optical Instrument & Ray Trace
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
    root.add(createRulerOpticalBench(isDark, -2.14, 11.8));
    addDashedSegment(root, new THREE.Vector3(-5.8, 0, 0), new THREE.Vector3(5.6, 0, 0), OPTICS_DARKROOM.normal, 0.16, 0.1, 0.72);

    // =========================================================
    // 1. SIMPLE MICROSCOPE (সরল অণুবীক্ষণ / আতশি কাচ)
    // =========================================================
    if (mode === 'simple-microscope') {
      const lensX = 0.65;
      const fVis = 1.15 + (simpleFCm - 4) * 0.12;
      const uVis = focusMode === 'near' ? fVis * 0.66 : fVis * 0.98;
      const objX = lensX - uVis;
      const hObj = 0.68;

      root.add(createOpticalLens3D(lensX, 0, 1.48, 0.25, 0x38bdf8, 0xf59e0b, isSoftwareGl, true));
      const lLens = createLabelSprite(`উত্তল লেন্স (f = ${simpleFCm.toFixed(1)} cm)`, {
        color: '#7dd3fc',
        border: 'rgba(56,189,248,0.8)',
        scale: 0.37,
      });
      lLens.position.set(lensX, 1.98, 0.15);
      root.add(lLens);

      // Focus markers F and F'
      [-1, 1].forEach((s) => {
        const fx = lensX + s * fVis;
        const dot = createHitGlowSpot(0xfacc15, 0.13);
        dot.position.set(fx, 0, 0);
        root.add(dot);
      });

      // Real tiny object PQ
      createObjectPin(objX, hObj, OPTICS_DARKROOM.emergent, false, root);
      const lObj = createLabelSprite('বস্তু PQ', { color: '#86efac', border: 'rgba(74,222,128,0.8)', scale: 0.34 });
      lObj.position.set(objX, -0.58, 0.15);
      root.add(lObj);

      const pObjTop = new THREE.Vector3(objX, hObj, 0);
      const pLensTop = new THREE.Vector3(lensX, hObj, 0);
      const pLensCenter = new THREE.Vector3(lensX, 0, 0);
      const pEye = new THREE.Vector3(4.35, -0.45, 0);
      root.add(createObserverEyeBadge(4.65, -0.55));
      const lEye = createLabelSprite('পর্যবেক্ষকের চোখ', { color: '#cbd5e1', scale: 0.33 });
      lEye.position.set(4.55, -1.25, 0.15);
      root.add(lEye);

      if (focusMode === 'near') {
        const vVis = -2.85;
        const imgX = lensX + vVis;
        const hImg = hObj * (Math.abs(vVis) / uVis);
        const pImgTop = new THREE.Vector3(imgX, hImg, 0);

        createObjectPin(imgX, hImg, OPTICS_DARKROOM.violet, true, root);
        const lImg = createLabelSprite(`অসদ বিবর্ধিত বিম্ব (${simpleMag.toFixed(1)}×)`, {
          color: '#e9d5ff',
          border: 'rgba(192,132,252,0.82)',
          scale: 0.36,
        });
        lImg.position.set(imgX - 0.15, hImg + 0.42, 0.15);
        root.add(lImg);

        const dir1 = new THREE.Vector3().subVectors(pLensTop, pImgTop).normalize();
        const end1 = pLensTop.clone().addScaledVector(dir1, 3.6);
        const dir2 = new THREE.Vector3().subVectors(pLensCenter, pImgTop).normalize();
        const end2 = pLensCenter.clone().addScaledVector(dir2, 3.6);

        addArrowSegment(root, pObjTop, pLensTop, 0.036, OPTICS_DARKROOM.incident);
        addArrowSegment(root, pLensTop, end1, 0.036, OPTICS_DARKROOM.refracted);
        addDashedSegment(root, pLensTop, pImgTop, OPTICS_DARKROOM.violet, 0.13, 0.09, 0.88);
        spawnArrowTrack(root, tracks, [pObjTop, pLensTop, end1], OPTICS_DARKROOM.incident, { count: 2, scale: 0.92, speedFactor: 0.86 });

        addArrowSegment(root, pObjTop, pLensCenter, 0.036, OPTICS_DARKROOM.refracted);
        addArrowSegment(root, pLensCenter, end2, 0.036, OPTICS_DARKROOM.refracted);
        addDashedSegment(root, pLensCenter, pImgTop, OPTICS_DARKROOM.violet, 0.13, 0.09, 0.88);
        spawnArrowTrack(root, tracks, [pObjTop, pLensCenter, end2], OPTICS_DARKROOM.refracted, { count: 1, scale: 0.88, speedFactor: 0.86, phaseBase: 0.3 });
      } else {
        // Infinity focusing: emergent rays leave parallel!
        const dir1 = new THREE.Vector3(fVis, -hObj, 0).normalize();
        const end1 = pLensTop.clone().addScaledVector(dir1, 3.8);
        const end2 = pLensCenter.clone().addScaledVector(dir1, 3.8);

        addArrowSegment(root, pObjTop, pLensTop, 0.036, OPTICS_DARKROOM.incident);
        addArrowSegment(root, pLensTop, end1, 0.036, OPTICS_DARKROOM.refracted);
        addArrowSegment(root, pObjTop, pLensCenter, 0.036, OPTICS_DARKROOM.refracted);
        addArrowSegment(root, pLensCenter, end2, 0.036, OPTICS_DARKROOM.refracted);
        addDashedSegment(root, pLensTop, pLensTop.clone().addScaledVector(dir1, -3.4), OPTICS_DARKROOM.violet, 0.12, 0.09, 0.82);
        addDashedSegment(root, pLensCenter, pLensCenter.clone().addScaledVector(dir1, -3.4), OPTICS_DARKROOM.violet, 0.12, 0.09, 0.82);

        spawnArrowTrack(root, tracks, [pObjTop, pLensTop, end1], OPTICS_DARKROOM.incident, { count: 2, scale: 0.92, speedFactor: 0.86 });
        spawnArrowTrack(root, tracks, [pObjTop, pLensCenter, end2], OPTICS_DARKROOM.refracted, { count: 1, scale: 0.88, speedFactor: 0.86, phaseBase: 0.3 });

        const lInf = createLabelSprite(`অসীমে বিম্ব (m = ${simpleMag.toFixed(1)}×)`, {
          color: '#e9d5ff',
          border: 'rgba(192,132,252,0.82)',
          scale: 0.36,
        });
        lInf.position.set(-2.35, 1.55, 0.15);
        root.add(lInf);
      }
      void pEye;
    }

    // =========================================================
    // 2. COMPOUND MICROSCOPE (যৌগিক অণুবীক্ষণ যন্ত্র)
    // =========================================================
    else if (mode === 'compound-microscope') {
      const objLensX = -2.25;
      const eyeLensX = 2.15;
      const uVis = 0.88 + (compSafeUo - 1.2) * 0.25;
      const objX = objLensX - uVis;
      const hObj = 0.42;

      // Intermediate real image A'B' positioned inside tube before eyepiece
      const intImgX = focusMode === 'near' ? eyeLensX - 0.85 : eyeLensX - 1.15;
      const vVis = intImgX - objLensX;
      const hInt = -Math.min(1.18, hObj * (vVis / uVis) * 0.42);

      // Cutaway microscope barrel housing both lenses
      root.add(createCutawayTube(objLensX, eyeLensX, 1.38, 0x1e293b));

      // Small-aperture Objective & larger-aperture Eyepiece
      root.add(createOpticalLens3D(objLensX, 0, 0.95, 0.22, 0x38bdf8, 0xf59e0b, isSoftwareGl, true));
      root.add(createOpticalLens3D(eyeLensX, 0, 1.34, 0.24, 0x22d3ee, 0x10b981, isSoftwareGl, true));

      const lO = createLabelSprite(`অভিলক্ষ্য (f₀ = ${compFoCm.toFixed(1)} cm)`, {
        color: '#7dd3fc',
        border: 'rgba(56,189,248,0.78)',
        scale: 0.34,
      });
      lO.position.set(objLensX - 0.1, 1.85, 0.15);
      root.add(lO);

      const lE = createLabelSprite(`অভিনেত্র (fₑ = ${compFeCm.toFixed(1)} cm)`, {
        color: '#6ee7b7',
        border: 'rgba(52,211,153,0.78)',
        scale: 0.34,
      });
      lE.position.set(eyeLensX + 0.15, 1.85, 0.15);
      root.add(lE);

      // Object AB + Intermediate Real Inverted Image A'B'
      createObjectPin(objX, hObj, OPTICS_DARKROOM.emergent, false, root);
      const lObj = createLabelSprite('ক্ষুদ্র বস্তু AB', { color: '#86efac', border: 'rgba(74,222,128,0.8)', scale: 0.33 });
      lObj.position.set(objX - 0.15, -0.78, 0.15);
      root.add(lObj);

      createObjectPin(intImgX, hInt, OPTICS_DARKROOM.incident, false, root);
      const lInt = createLabelSprite("মধ্যবর্তী বিম্ব A'B'", { color: '#fde047', border: 'rgba(250,204,21,0.78)', scale: 0.33 });
      lInt.position.set(intImgX - 0.1, hInt - 0.38, 0.15);
      root.add(lInt);

      // Rays from AB through Objective to A'B'
      const pObjTop = new THREE.Vector3(objX, hObj, 0);
      const pObjLTop = new THREE.Vector3(objLensX, hObj, 0);
      const pObjLCen = new THREE.Vector3(objLensX, 0, 0);
      const pIntTip = new THREE.Vector3(intImgX, hInt, 0);

      addArrowSegment(root, pObjTop, pObjLTop, 0.032, OPTICS_DARKROOM.incident);
      addArrowSegment(root, pObjLTop, pIntTip, 0.032, OPTICS_DARKROOM.incident);
      addArrowSegment(root, pObjTop, pObjLCen, 0.032, OPTICS_DARKROOM.refracted);
      addArrowSegment(root, pObjLCen, pIntTip, 0.032, OPTICS_DARKROOM.refracted);

      // Rays from A'B' hitting Eyepiece -> Observer Eye
      const dirA = new THREE.Vector3().subVectors(pIntTip, pObjLTop).normalize();
      const tEyeA = (eyeLensX - intImgX) / dirA.x;
      const pEyeHit1 = pIntTip.clone().addScaledVector(dirA, Math.max(0.2, tEyeA));
      pEyeHit1.y = THREE.MathUtils.clamp(pEyeHit1.y, -1.2, 1.2);
      const pEyeCen = new THREE.Vector3(eyeLensX, 0, 0);

      addArrowSegment(root, pIntTip, pEyeHit1, 0.032, OPTICS_DARKROOM.incident);
      addArrowSegment(root, pIntTip, pEyeCen, 0.032, OPTICS_DARKROOM.refracted);

      root.add(createObserverEyeBadge(4.85, 0.55));

      if (focusMode === 'near') {
        const finalImgX = -0.35;
        const hFinal = -1.68;
        const pFinalTip = new THREE.Vector3(finalImgX, hFinal, 0);
        createObjectPin(finalImgX, hFinal, OPTICS_DARKROOM.danger, true, root);
        const lFinal = createLabelSprite(`অন্তিম বিম্ব A''B'' (${compMag.toFixed(0)}×)`, {
          color: '#fda4af',
          border: 'rgba(251,113,133,0.82)',
          scale: 0.35,
        });
        lFinal.position.set(finalImgX - 0.15, hFinal - 0.35, 0.15);
        root.add(lFinal);

        const dOut1 = new THREE.Vector3().subVectors(pEyeHit1, pFinalTip).normalize();
        const end1 = pEyeHit1.clone().addScaledVector(dOut1, 2.45);
        const dOut2 = new THREE.Vector3().subVectors(pEyeCen, pFinalTip).normalize();
        const end2 = pEyeCen.clone().addScaledVector(dOut2, 2.45);

        addArrowSegment(root, pEyeHit1, end1, 0.034, OPTICS_DARKROOM.emergent);
        addArrowSegment(root, pEyeCen, end2, 0.034, OPTICS_DARKROOM.refracted);
        addDashedSegment(root, pEyeHit1, pFinalTip, OPTICS_DARKROOM.danger, 0.13, 0.09, 0.85);
        addDashedSegment(root, pEyeCen, pFinalTip, OPTICS_DARKROOM.danger, 0.13, 0.09, 0.85);

        spawnArrowTrack(root, tracks, [pObjTop, pObjLTop, pIntTip, pEyeHit1, end1], OPTICS_DARKROOM.incident, { count: 2, scale: 0.9, speedFactor: 0.82 });
        spawnArrowTrack(root, tracks, [pObjTop, pObjLCen, pIntTip, pEyeCen, end2], OPTICS_DARKROOM.refracted, { count: 2, scale: 0.88, speedFactor: 0.82, phaseBase: 0.3 });
      } else {
        const dInf = new THREE.Vector3(1.15, -hInt, 0).normalize();
        const end1 = pEyeHit1.clone().addScaledVector(dInf, 2.55);
        const end2 = pEyeCen.clone().addScaledVector(dInf, 2.55);

        addArrowSegment(root, pEyeHit1, end1, 0.034, OPTICS_DARKROOM.emergent);
        addArrowSegment(root, pEyeCen, end2, 0.034, OPTICS_DARKROOM.refracted);
        addDashedSegment(root, pEyeHit1, pEyeHit1.clone().addScaledVector(dInf, -2.8), OPTICS_DARKROOM.danger, 0.12, 0.09, 0.82);
        addDashedSegment(root, pEyeCen, pEyeCen.clone().addScaledVector(dInf, -2.8), OPTICS_DARKROOM.danger, 0.12, 0.09, 0.82);

        spawnArrowTrack(root, tracks, [pObjTop, pObjLTop, pIntTip, pEyeHit1, end1], OPTICS_DARKROOM.incident, { count: 2, scale: 0.9, speedFactor: 0.82 });
        spawnArrowTrack(root, tracks, [pObjTop, pObjLCen, pIntTip, pEyeCen, end2], OPTICS_DARKROOM.refracted, { count: 2, scale: 0.88, speedFactor: 0.82, phaseBase: 0.3 });
      }
    }

    // =========================================================
    // 3. REFRACTING TELESCOPE (প্রতিসারক নভো দূরবীক্ষণ যন্ত্র)
    // =========================================================
    else if (mode === 'refracting-telescope') {
      const objLensX = -2.2;
      const eyeLensX = 2.65;
      const fFocusX = focusMode === 'infinity' ? 1.55 : 1.35; // Fo inside tube near Eyepiece
      const hFo = -0.82;

      root.add(createCutawayTube(objLensX, eyeLensX, 1.65, 0x0f172a));
      root.add(createOpticalLens3D(objLensX, 0, 1.62, 0.24, 0x38bdf8, 0xf59e0b, isSoftwareGl, true));
      root.add(createOpticalLens3D(eyeLensX, 0, 0.88, 0.22, 0x22d3ee, 0x10b981, isSoftwareGl, true));

      const lO = createLabelSprite(`অভিলক্ষ্য (f₀ = ${teleFoCm} cm)`, {
        color: '#7dd3fc',
        border: 'rgba(56,189,248,0.8)',
        scale: 0.35,
      });
      lO.position.set(objLensX, 2.02, 0.15);
      root.add(lO);

      const lE = createLabelSprite(`অভিনেত্র (fₑ = ${teleFeCm.toFixed(1)} cm)`, {
        color: '#6ee7b7',
        border: 'rgba(52,211,153,0.8)',
        scale: 0.35,
      });
      lE.position.set(eyeLensX, 1.45, 0.15);
      root.add(lE);

      const pFocus = new THREE.Vector3(fFocusX, hFo, 0);
      createObjectPin(fFocusX, hFo, OPTICS_DARKROOM.incident, false, root);
      const lF = createLabelSprite('অভিলক্ষ্যের ফোকাস (F₀)', { color: '#fde047', border: 'rgba(250,204,21,0.78)', scale: 0.33 });
      lF.position.set(fFocusX - 0.1, hFo - 0.38, 0.15);
      root.add(lF);

      // Parallel angled starlight rays from infinity entering Objective
      const slopeIn = hFo / (fFocusX - objLensX);
      const inDir = new THREE.Vector3(1, slopeIn, 0).normalize();
      const lStar = createLabelSprite('অসীম থেকে সমান্তরাল আলোরশ্মি', { color: '#fde047', border: 'rgba(250,204,21,0.75)', scale: 0.34 });
      lStar.position.set(-4.3, 1.65, 0.15);
      root.add(lStar);

      root.add(createObserverEyeBadge(4.95, 0.65));

      [0.85, 0.0, -0.85].forEach((hitY, idx) => {
        const pHitObj = new THREE.Vector3(objLensX, hitY, 0);
        const pStart = pHitObj.clone().addScaledVector(inDir, -3.1);
        addArrowSegment(root, pStart, pHitObj, 0.032, OPTICS_DARKROOM.incident);
        addArrowSegment(root, pHitObj, pFocus, 0.032, OPTICS_DARKROOM.refracted);

        // Continue past focal image to Eyepiece
        const dirPost = new THREE.Vector3().subVectors(pFocus, pHitObj).normalize();
        const tEye = (eyeLensX - fFocusX) / dirPost.x;
        const pHitEye = pFocus.clone().addScaledVector(dirPost, tEye);
        pHitEye.y = THREE.MathUtils.clamp(pHitEye.y, -0.78, 0.78);
        addArrowSegment(root, pFocus, pHitEye, 0.032, OPTICS_DARKROOM.refracted);

        // Emergent direction out of eyepiece
        const outDir =
          focusMode === 'infinity'
            ? new THREE.Vector3(eyeLensX - fFocusX, -hFo, 0).normalize()
            : new THREE.Vector3(eyeLensX - fFocusX, -hFo * 1.15, 0).normalize();
        const pEnd = pHitEye.clone().addScaledVector(outDir, 2.15);
        addArrowSegment(root, pHitEye, pEnd, 0.032, OPTICS_DARKROOM.emergent);

        spawnArrowTrack(root, tracks, [pStart, pHitObj, pFocus, pHitEye, pEnd], idx === 1 ? OPTICS_DARKROOM.incident : OPTICS_DARKROOM.emergent, {
          count: 1,
          scale: 0.9,
          speedFactor: 0.85,
          phaseBase: idx * 0.28,
        });
      });
    }

    // =========================================================
    // 4. NEWTONIAN REFLECTING TELESCOPE (৪৫° দর্পণযুক্ত নিউটনীয় টেলিস্কোপ)
    // =========================================================
    else if (mode === 'newtonian-telescope') {
      const mirrorX = 3.55;
      const flatX = 0.25;
      const eyeY = 2.05;

      // Cutaway open reflector tube
      root.add(createCutawayTube(-3.1, mirrorX, 1.58, 0x1e293b));

      // Parabolic Concave Primary Mirror at right end (facing -X)
      const dishPts = [];
      for (let i = 0; i <= 20; i++) {
        const r = (i / 20) * 1.52;
        const xOff = -(r * r) * 0.16;
        dishPts.push(new THREE.Vector2(r, xOff));
      }
      const dishGeom = new THREE.LatheGeometry(dishPts, 40);
      dishGeom.rotateZ(-Math.PI / 2);
      const dishMat = new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        emissive: 0x0284c7,
        emissiveIntensity: 0.22,
        metalness: 0.92,
        roughness: 0.08,
        side: THREE.DoubleSide,
      });
      const primaryMirror = new THREE.Mesh(dishGeom, dishMat);
      primaryMirror.position.set(mirrorX, 0, 0);
      root.add(primaryMirror);

      const mirrorRim = new THREE.Mesh(
        new THREE.TorusGeometry(1.52, 0.055, 12, 48),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.88 })
      );
      mirrorRim.rotation.y = Math.PI / 2;
      mirrorRim.position.set(mirrorX - 0.36, 0, 0);
      root.add(mirrorRim);

      const lPrimary = createLabelSprite(`অবতল প্রধান দর্পণ (f₀ = ${teleFoCm} cm)`, {
        color: '#7dd3fc',
        border: 'rgba(56,189,248,0.82)',
        scale: 0.35,
      });
      lPrimary.position.set(mirrorX - 0.4, -1.96, 0.15);
      root.add(lPrimary);

      // 45-degree Plane Secondary Mirror inside tube
      const secGroup = new THREE.Group();
      secGroup.position.set(flatX, 0, 0);
      secGroup.rotation.z = -Math.PI / 4; // 45 deg reflecting left-going beam upward (+Y)
      const secPlate = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.08, 0.62),
        new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 0.2, metalness: 0.92, roughness: 0.08 })
      );
      secGroup.add(secPlate);
      const secEdge = new THREE.LineSegments(
        new THREE.EdgesGeometry(secPlate.geometry),
        new THREE.LineBasicMaterial({ color: 0xfacc15, toneMapped: false, fog: false })
      );
      secGroup.add(secEdge);
      root.add(secGroup);

      const lSec = createLabelSprite('৪৫° সমতল দর্পণ', {
        color: '#fde047',
        border: 'rgba(250,204,21,0.82)',
        scale: 0.34,
      });
      lSec.position.set(flatX - 0.75, -0.78, 0.2);
      root.add(lSec);

      // Eyepiece mounted horizontally at top (y = eyeY)
      const eyeLens = createOpticalLens3D(flatX, eyeY, 0.65, 0.18, 0x22d3ee, 0x10b981, isSoftwareGl, false);
      eyeLens.rotation.z = Math.PI / 2;
      root.add(eyeLens);

      const lEye = createLabelSprite(`অভিনেত্র (fₑ = ${teleFeCm.toFixed(1)} cm)`, {
        color: '#6ee7b7',
        border: 'rgba(52,211,153,0.82)',
        scale: 0.34,
      });
      lEye.position.set(flatX + 1.85, eyeY, 0.15);
      root.add(lEye);

      root.add(createObserverEyeBadge(flatX, eyeY + 0.88, -Math.PI / 2));

      // Parallel incoming starlight beams -> reflect off Concave Primary -> hit 45° Secondary -> up through Eyepiece!
      const pVirtualFocus = new THREE.Vector3(-0.95, 0, 0);
      [-1.08, 1.08].forEach((rayY, idx) => {
        const pInStart = new THREE.Vector3(-5.0, rayY, 0);
        const mirrorHitX = mirrorX - (rayY * rayY) * 0.16;
        const pMirrorHit = new THREE.Vector3(mirrorHitX, rayY, 0);

        // Intersect reflected ray (from pMirrorHit toward pVirtualFocus) with 45° mirror plane (y = -(x - flatX))
        const dirRefl = new THREE.Vector3().subVectors(pVirtualFocus, pMirrorHit);
        // x(t) = mirrorHitX + dirRefl.x * t, y(t) = rayY + dirRefl.y * t
        // Solve y(t) = -(x(t) - flatX) => (dirRefl.x + dirRefl.y) * t = flatX - mirrorHitX - rayY
        const tHit = (flatX - mirrorHitX - rayY) / (dirRefl.x + dirRefl.y);
        const pSecHit = pMirrorHit.clone().addScaledVector(dirRefl, tHit);

        // Upward reflected ray through focal point just below eyepiece and out!
        const pTopFocus = new THREE.Vector3(flatX, eyeY - 0.55, 0);
        const dirUp = new THREE.Vector3().subVectors(pTopFocus, pSecHit).normalize();
        const tEye = (eyeY - pSecHit.y) / dirUp.y;
        const pEyeHit = pSecHit.clone().addScaledVector(dirUp, tEye);
        const pOutEnd = new THREE.Vector3(pEyeHit.x, eyeY + 0.72, 0);

        addArrowSegment(root, pInStart, pMirrorHit, 0.034, OPTICS_DARKROOM.incident);
        addArrowSegment(root, pMirrorHit, pSecHit, 0.034, OPTICS_DARKROOM.refracted);
        addArrowSegment(root, pSecHit, pEyeHit, 0.034, OPTICS_DARKROOM.emergent);
        addArrowSegment(root, pEyeHit, pOutEnd, 0.032, OPTICS_DARKROOM.emergent);

        spawnArrowTrack(root, tracks, [pInStart, pMirrorHit, pSecHit, pEyeHit, pOutEnd], idx === 0 ? OPTICS_DARKROOM.incident : OPTICS_DARKROOM.emergent, {
          count: 2,
          scale: 0.9,
          speedFactor: 0.84,
          phaseBase: idx * 0.25,
        });
      });

      const lStar = createLabelSprite('অসীম নক্ষত্রের সমান্তরাল রশ্মি', { color: '#fde047', border: 'rgba(250,204,21,0.75)', scale: 0.34 });
      lStar.position.set(-3.9, 1.85, 0.15);
      root.add(lStar);
    }

    animRef.current.tracks = tracks;
  }, [mode, focusMode, simpleFCm, compFoCm, compSafeUo, compFeCm, teleFoCm, teleFeCm, isDark]);

  if (activeTab === 'formula') {
    return (
      <div className="space-y-4">
        <div className="glass-card rounded-2xl p-4 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">অণুবীক্ষণ ও দূরবীক্ষণ যন্ত্রের সূত্র ও তুলনামূলক ছক</h2>
          <FormulaRenderer latex="m_{\text{simple}} = 1 + \frac{D}{f} \qquad M_{\text{compound}} = \frac{v_o}{u_o}\left(1 + \frac{D}{f_e}\right)" />
          <FormulaRenderer latex="M_{\text{tele}(\infty)} = \frac{f_o}{f_e}, \quad L = f_o + f_e \qquad M_{\text{tele}(D)} = \frac{f_o}{f_e}\left(1 + \frac{f_e}{D}\right)" />
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/10">
                  <th className="py-2 pr-2 font-bold">যন্ত্রের নাম</th>
                  <th className="py-2 pr-2 font-bold">উপাদান</th>
                  <th className="py-2 pr-2 font-bold">অসীম ফোকাসিং (M)</th>
                  <th className="py-2 pr-2 font-bold">নিকট ফোকাসিং (D)</th>
                  <th className="py-2 font-bold">বৈশিষ্ট্য / দৈর্ঘ্য</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-slate-700 dark:text-slate-200">
                {COMPARE_TABLE.map((row) => (
                  <tr key={row.inst}>
                    <td className="py-2 pr-2 font-bold">{row.inst}</td>
                    <td className="py-2 pr-2"><RichMathText text={row.lens} /></td>
                    <td className="py-2 pr-2 text-[11.5px]"><RichMathText text={row.normalM} /></td>
                    <td className="py-2 pr-2 text-[11.5px]"><RichMathText text={row.nearM} /></td>
                    <td className="py-2 text-[11.5px]"><RichMathText text={row.length} /></td>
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
          {INSTRUMENT_MCQS.map((item, idx) => (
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
      why: 'অণুবীক্ষণ যন্ত্রে ক্ষুদ্র বস্তু চোখের খুব কাছে থাকে, তাই প্রথমে ছোট ফোকাসের অভিলক্ষ্য দিয়ে বড় একটি বাস্তব বিম্ব তৈরি করে অভিনেত্র দিয়ে আবার বিবর্ধিত করা হয়। অন্যদিকে দূরবীক্ষণ যন্ত্রে বস্তু অসীমে থাকায় কৌণিক বিবর্ধন M = f_o / f_e বাড়াতে অভিলক্ষ্যের ফোকাস দূরত্ব f_o বড় ও অভিনেত্রের f_e ছোট রাখা হয়। নিউটনীয় টেলিস্কোপে লেন্সের বদলে অবতল দর্পণ ও ৪৫° সমতল দর্পণ থাকায় বর্ণ-বিচ্যুতি একেবারেই থাকে না।',
      practical: 'ল্যাবরেটরিতে যৌগিক অণুবীক্ষণ যন্ত্রের বিবর্ধন পরীক্ষা করতে প্রথমে মাইক্রোমিটার স্লাইড ফোকাস করে র‍্যাক-পিনিয়ন স্ক্রু ঘুরিয়ে পরিষ্কার বিম্ব দেখা হয়। নভো দূরবীক্ষণে দূরবর্তী স্তম্ভ দেখে অভিনেত্র সরিয়ে লম্বন (Parallax) দূর করে স্বাভাবিক ফোকাসিংয়ে L = f_o + f_e যাচাই করা হয়।',
      application: 'জীববিজ্ঞান ও চিকিৎসাবিজ্ঞানের মাইক্রো-অ্যানালাইসিসে যৌগিক অণুবীক্ষণ যন্ত্র এবং হাবল ও জেমস ওয়েব স্পেস টেলিস্কোপসহ আধুনিক সব মানমন্দিরে নিউটনীয়/প্রতিফলক দূরবীক্ষণ যন্ত্র ব্যবহৃত হয়।',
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

      <StickyCanvasShell title="3D অণুবীক্ষণ ও দূরবীক্ষণ যন্ত্র (প্রতিসারক ও নিউটনীয়)">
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
          {mode === 'simple-microscope' && (
            <>
              <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300">ফোকাস (f)</div><div className="text-sm font-bold">{simpleFCm.toFixed(1)} cm</div></div>
              <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">বস্তু দূরত্ব (u)</div><div className="text-sm font-bold">{simpleUCm.toFixed(2)} cm</div></div>
              <div className="rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300">বিবর্ধন (m)</div><div className="text-sm font-bold">{simpleMag.toFixed(2)}×</div></div>
              <div className="rounded-xl bg-indigo-500/10 p-2"><div className="text-[10.5px] text-indigo-800 dark:text-indigo-300">ফোকাসিং</div><div className="text-sm font-bold">{focusMode === 'near' ? 'নিকটে (25 cm)' : 'অসীমে (∞)'}</div></div>
            </>
          )}
          {mode === 'compound-microscope' && (
            <>
              <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300">অভিলক্ষ্য বিম্ব (v₀)</div><div className="text-sm font-bold">{compVoCm.toFixed(2)} cm</div></div>
              <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">নলের দৈর্ঘ্য (L)</div><div className="text-sm font-bold">{compLengthCm.toFixed(2)} cm</div></div>
              <div className="rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300">মোট বিবর্ধন (M)</div><div className="text-sm font-bold">{compMag.toFixed(1)}×</div></div>
              <div className="rounded-xl bg-indigo-500/10 p-2"><div className="text-[10.5px] text-indigo-800 dark:text-indigo-300">ফোকাসিং</div><div className="text-sm font-bold">{focusMode === 'near' ? 'নিকটে (D)' : 'অসীমে (∞)'}</div></div>
            </>
          )}
          {(mode === 'refracting-telescope' || mode === 'newtonian-telescope') && (
            <>
              <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300">অভিলক্ষ্য (f₀)</div><div className="text-sm font-bold">{teleFoCm} cm</div></div>
              <div className="rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300"><RichMathText text="অভিনেত্র (f_e)" /></div><div className="text-sm font-bold">{teleFeCm.toFixed(1)} cm</div></div>
              <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">নলের দৈর্ঘ্য (L)</div><div className="text-sm font-bold">{teleLengthCm.toFixed(1)} cm</div></div>
              <div className="rounded-xl bg-indigo-500/10 p-2"><div className="text-[10.5px] text-indigo-800 dark:text-indigo-300">কৌণিক বিবর্ধন (M)</div><div className="text-sm font-bold">{teleMag.toFixed(1)}×</div></div>
            </>
          )}
        </div>
      </StickyCanvasShell>

      <div className="glass-card rounded-2xl p-3.5 space-y-3">
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={() => setFocusMode('near')} className={`rounded-lg px-2.5 py-1.5 text-xs font-bold ${focusMode === 'near' ? 'bg-emerald-600 text-white' : 'glass-pill'}`}>
            নিকট ফোকাসিং (D = 25 cm)
          </button>
          <button type="button" onClick={() => setFocusMode('infinity')} className={`rounded-lg px-2.5 py-1.5 text-xs font-bold ${focusMode === 'infinity' ? 'bg-indigo-600 text-white' : 'glass-pill'}`}>
            অসীম ফোকাসিং (স্বাভাবিক চোখ)
          </button>
        </div>

        {mode === 'simple-microscope' && (
          <label className="block text-xs font-bold">আতশি কাচের ফোকাস দূরত্ব f: {simpleFCm.toFixed(1)} cm
            <input type="range" min={2.5} max={12.5} step={0.5} value={simpleFCm} onChange={(e) => setSimpleFCm(Number(e.target.value))} className="w-full accent-sky-600" />
          </label>
        )}

        {mode === 'compound-microscope' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs font-bold">
            <label>অভিলক্ষ্য f₀: {compFoCm.toFixed(1)} cm
              <input type="range" min={0.8} max={2.2} step={0.1} value={compFoCm} onChange={(e) => setCompFoCm(Number(e.target.value))} className="w-full accent-sky-600" />
            </label>
            <label>বস্তুর দূরত্ব u₀: {compSafeUo.toFixed(2)} cm
              <input type="range" min={Number((compFoCm + 0.15).toFixed(2))} max={3.5} step={0.05} value={compSafeUo} onChange={(e) => setCompUoCm(Number(e.target.value))} className="w-full accent-amber-500" />
            </label>
            <label><RichMathText text={`অভিনেত্র f_e: ${compFeCm.toFixed(1)} cm`} />
              <input type="range" min={1.5} max={5.0} step={0.25} value={compFeCm} onChange={(e) => setCompFeCm(Number(e.target.value))} className="w-full accent-emerald-600" />
            </label>
          </div>
        )}

        {(mode === 'refracting-telescope' || mode === 'newtonian-telescope') && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs font-bold">
            <label>অভিলক্ষ্য / দর্পণের ফোকাস f₀: {teleFoCm} cm
              <input type="range" min={40} max={150} step={5} value={teleFoCm} onChange={(e) => setTeleFoCm(Number(e.target.value))} className="w-full accent-sky-600" />
            </label>
            <label><RichMathText text={`অভিনেত্রের ফোকাস f_e: ${teleFeCm.toFixed(1)} cm`} />
              <input type="range" min={1.5} max={10.0} step={0.5} value={teleFeCm} onChange={(e) => setTeleFeCm(Number(e.target.value))} className="w-full accent-emerald-600" />
            </label>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            setFocusMode('near');
            setSimpleFCm(6.0);
            setCompFoCm(1.2);
            setCompUoCm(1.55);
            setCompFeCm(2.5);
            setTeleFoCm(90);
            setTeleFeCm(4.5);
          }}
          className="glass-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold"
        >
          <RotateCcw className="h-3.5 w-3.5" /> রিসেট
        </button>
      </div>
    </div>
  );
}
