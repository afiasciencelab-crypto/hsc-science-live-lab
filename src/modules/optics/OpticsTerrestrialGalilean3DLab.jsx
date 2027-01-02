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
  { id: 'galilean', label: 'গ্যালিলীয় দূরবীক্ষণ (অবতল অভিনেত্র)' },
  { id: 'terrestrial', label: 'পার্থিব দূরবীক্ষণ (অভিলম্ব লেন্স)' },
  { id: 'cassegrain', label: 'ক্যাসগ্রেইন প্রতিফলক টেলিস্কোপ' },
];

const TELESCOPE_COMPARE = [
  {
    name: 'গ্যালিলীয় দূরবীক্ষণ',
    optics: 'বড় উত্তল অভিলক্ষ্য + ছোট অবতল অভিনেত্র',
    image: 'সোজা, অসদ ও বিবর্ধিত',
    length: 'L = f₀ − |f_e| (খুব ছোট নল)',
    mag: 'M = f₀ / |f_e|',
    use: 'অপেরা গ্লাস, নাট্যমঞ্চ ও দূরবীন',
  },
  {
    name: 'পার্থিব দূরবীক্ষণ',
    optics: 'উত্তল অভিলক্ষ্য + অভিলম্ব উত্তল লেন্স (f) + উত্তল অভিনেত্র',
    image: 'সোজা, অসদ ও বিবর্ধিত',
    length: 'L = f₀ + 4f + f_e (দীর্ঘ নল)',
    mag: 'M = f₀ / f_e',
    use: 'ভূপৃষ্ঠের দূরবর্তী বস্তু ও জরিপ পর্যবেক্ষণ',
  },
  {
    name: 'ক্যাসগ্রেইন প্রতিফলক',
    optics: 'ছিদ্রযুক্ত পরাবৃত্ত প্রধান দর্পণ + উত্তল গৌণ দর্পণ + অভিনেত্র',
    image: 'বর্ণ-বিচ্যুতি মুক্ত, উজ্জ্বল ও সংক্ষিপ্ত নল',
    length: 'দৈর্ঘ্য L < f₀ (সংকুচিত আলোকপথ)',
    mag: 'M = F_eff / f_e',
    use: 'হাবল ও আধুনিক মানমন্দির টেলিস্কোপ',
  },
];

const WORKED_EXAMPLES = [
  {
    title: 'গ্যালিলীয় দূরবীক্ষণ যন্ত্রের বিবর্ধন ও নলের দৈর্ঘ্য',
    problem: 'একটি গ্যালিলীয় দূরবীক্ষণ যন্ত্রের উত্তল অভিলক্ষ্যের ফোকাস দূরত্ব 80 cm এবং অবতল অভিনেত্রের ফোকাস দূরত্ব −4 cm। অসীমে ফোকাসিংয়ে নলের দৈর্ঘ্য ও কৌণিক বিবর্ধন কত?',
    latex: 'L = f_o - |f_e| = 80 - 4 = 76\\text{ cm}, \\qquad M = \\frac{f_o}{|f_e|} = \\frac{80}{4} = 20\\;(\\text{সোজা বিম্ব})',
    steps: [
      'অবতল অভিনেত্রের ফোকাস দূরত্বের মান |f_e| = 4 cm এবং অভিলক্ষ্য f_o = 80 cm।',
      'স্বাভাবিক ফোকাসিংয়ে উভয় লেন্সের দ্বিতীয় ফোকাস একই পাশে মিলে যায়, তাই নলের দৈর্ঘ্য L = f_o − |f_e| = 80 − 4 = 76 cm।',
      'কৌণিক বিবর্ধন M = f_o / |f_e| = 80 / 4 = 20 গুণ এবং প্রতিবিম্বটি সম্পূর্ণ সোজা।',
    ],
    ans: 'L = 76 cm, M = 20 গুণ (সোজা)',
  },
  {
    title: 'পার্থিব দূরবীক্ষণ যন্ত্রে অভিলম্ব লেন্সের ভূমিকা ও নলের দৈর্ঘ্য',
    problem: 'একটি পার্থিব দূরবীক্ষণের অভিলক্ষ্যের ফোকাস 60 cm, অভিনেত্রের ফোকাস 3 cm এবং মাঝের অভিলম্ব (ইরেক্টিং) উত্তল লেন্সের ফোকাস 5 cm। অসীমে ফোকাসিংয়ে যন্ত্রটির দৈর্ঘ্য ও বিবর্ধন কত?',
    latex: 'L = f_o + 4f + f_e = 60 + 4(5) + 3 = 83\\text{ cm}, \\qquad M = \\frac{f_o}{f_e} = \\frac{60}{3} = 20',
    steps: [
      'অভিলক্ষ্যের প্রথম উল্টো বিম্বটি অভিলম্ব লেন্সের 2f দূরত্বে গঠিত হয় এবং অভিলম্ব লেন্স বিপরীত পাশে 2f দূরত্বে সমান আকারের সোজা বাস্তব বিম্ব তৈরি করে।',
      'অতএব অভিলম্ব লেন্সের কারণে নলের দৈর্ঘ্য 2f + 2f = 4f = 4 × 5 = 20 cm বৃদ্ধি পায়।',
      'মোট দৈর্ঘ্য L = 60 + 20 + 3 = 83 cm এবং বিবর্ধন M = 60 / 3 = 20 গুণ (সোজা প্রতিবিম্ব)।',
    ],
    ans: 'L = 83 cm, M = 20 গুণ',
  },
  {
    title: 'ক্যাসগ্রেইন প্রতিফলক টেলিস্কোপের তুল্য ফোকাস ও বিবর্ধন',
    problem: 'একটি ক্যাসগ্রেইন টেলিস্কোপের পরাবৃত্ত অবতল প্রধান দর্পণের ফোকাস দূরত্ব f_o = 120 cm এবং উত্তল গৌণ দর্পণটির প্রতিবিম্ব বিবর্ধন ক্ষমতা m_s = 3। 2.0 cm ফোকাসের অভিনেত্র ব্যবহার করলে মোট কৌণিক বিবর্ধন কত?',
    latex: 'F_{\\text{eff}} = m_s f_o = 3 \\times 120 = 360\\text{ cm}, \\qquad M = \\frac{F_{\\text{eff}}}{f_e} = \\frac{360}{2.0} = 180',
    steps: [
      'উত্তল গৌণ দর্পণটি প্রতিফলিত রশ্মির অভিসারিতা ধীর করে দেয়, ফলে কার্যকর বা তুল্য ফোকাস দূরত্ব m_s গুণ বেড়ে 360 cm হয়।',
      'কিন্তু ভৌত নলের দৈর্ঘ্য মাত্র প্রধান ও গৌণ দর্পণের ব্যবধানের সমান (~85 cm), যা ফোল্ডেড অপটিক্সের সুবিধা।',
      'মোট কৌণিক বিবর্ধন M = F_eff / f_e = 360 / 2.0 = 180 গুণ।',
    ],
    ans: 'F_eff = 360 cm, M = 180 গুণ',
  },
];

const TELESCOPE_MCQS = [
  {
    q: 'গ্যালিলীয় দূরবীক্ষণ যন্ত্রে অভিনেত্র হিসেবে কোন ধরনের লেন্স ব্যবহৃত হয়?',
    opts: ['উত্তল লেন্স', 'অবতল লেন্স', 'সমতল দর্পণ', 'উত্তল দর্পণ'],
    ans: 1,
    exp: 'গ্যালিলীয় দূরবীক্ষণে ক্ষুদ্র ফোকাস দূরত্বের অবতল অভিনেত্র থাকে বলে বস্তুর সোজা ও অসদ প্রতিবিম্ব দেখা যায় এবং নল ছোট হয়।',
  },
  {
    q: 'স্বাভাবিক ফোকাসিংয়ে গ্যালিলীয় দূরবীক্ষণ যন্ত্রের নলের দৈর্ঘ্য কত?',
    opts: ['f₀ + f_e', 'f₀ − |f_e|', 'f₀ + 4f + f_e', '2(f₀ − f_e)'],
    ans: 1,
    exp: 'অভিলক্ষ্যের দ্বিতীয় ফোকাস অভিনেত্রের পেছনে থাকে, তাই দুই লেন্সের মধ্যবর্তী দূরত্ব L = f₀ − |f_e|।',
  },
  {
    q: 'পার্থিব দূরবীক্ষণ যন্ত্রে মাঝের অভিলম্ব (Erecting) লেন্সটিকে প্রথম বিম্ব থেকে কত দূরত্বে রাখা হয়?',
    opts: ['f দূরত্বে', '2f দূরত্বে', 'f/2 দূরত্বে', 'অসীমে'],
    ans: 1,
    exp: '2f দূরত্বে রাখলে অভিলম্ব লেন্স অপর পাশে 2f দূরত্বে সমান আকারের (m = 1) উল্টোকে আবার সোজা করে বাস্তব প্রতিবিম্ব বানায়; ফলে মোট দূরত্ব 4f যোগ হয়।',
  },
  {
    q: 'ক্যাসগ্রেইন প্রতিফলক টেলিস্কোপের প্রধান দর্পণের মাঝখানে ছিদ্র থাকে কেন?',
    opts: ['ওজন কমাতে', 'উত্তল গৌণ দর্পণ থেকে প্রতিফলিত রশ্মি পেছনের অভিনেত্রের দিকে পাঠাতে', 'বাতাস চলাচলের জন্য', 'বিচ্ছুরণ বাড়াতে'],
    ans: 1,
    exp: 'উত্তল গৌণ দর্পণ রশ্মিগুলোকে ভাঁজ করে পেছনে পাঠায় এবং প্রধান দর্পণের কেন্দ্রীয় ছিদ্র দিয়ে তা অভিনেত্রে প্রবেশ করে।',
  },
  {
    q: 'পার্থিব দূরবীক্ষণের ক্ষেত্রে একটি অসুবিধা কোনটি?',
    opts: ['বিম্ব উল্টো হয়', 'অতিরিক্ত অভিলম্ব লেন্সের জন্য নল অনেক লম্বা হয় ও আলো কিছুটা কমে', 'বর্ণ-বিচ্যুতি থাকে না', 'বিবর্ধন শূন্য হয়'],
    ans: 1,
    exp: 'মাঝে 4f অতিরিক্ত দূরত্ব যোগ হওয়ায় নল দীর্ঘ হয় এবং তিনটি লেন্সে প্রতিফলন ও শোষণে আলোর তীব্রতা সামান্য কমে যায়।',
  },
];

function createProfileLens3D(xPos, isConvex, radius, thickness, tint, rimColor, isSoftwareGl, withStand = true) {
  const g = new THREE.Group();
  g.position.set(xPos, 0, 0);

  const centerHalf = isConvex ? thickness : 0.055;
  const edgeHalf = isConvex ? 0.04 : thickness;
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
  const lensMesh = new THREE.Mesh(geom, createPrismGlassMaterial(isSoftwareGl, tint, 1.52));
  lensMesh.renderOrder = 3;
  g.add(lensMesh);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(radius, 0.044, 12, 44),
    new THREE.MeshStandardMaterial({ color: rimColor, roughness: 0.25, metalness: 0.86 })
  );
  rim.rotation.y = Math.PI / 2;
  g.add(rim);

  if (withStand) {
    const standMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.78 });
    const stemH = Math.max(0.2, 2.02 - radius);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.092, stemH, 14), standMat);
    stem.position.y = -radius - stemH / 2;
    g.add(stem);

    const slider = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.9), standMat);
    slider.position.y = -2.02;
    g.add(slider);
  }
  return g;
}

function createCutawayTube(xStart, xEnd, radius, color = 0x1e293b) {
  const len = Math.max(0.3, xEnd - xStart);
  const g = new THREE.Group();
  const geom = new THREE.CylinderGeometry(radius, radius, len, 32, 1, true, Math.PI * 0.55, Math.PI * 0.9);
  geom.rotateZ(Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.42,
    metalness: 0.72,
    transparent: true,
    opacity: 0.52,
    side: THREE.DoubleSide,
  });
  const tube = new THREE.Mesh(geom, mat);
  tube.position.set((xStart + xEnd) / 2, 0, 0);
  g.add(tube);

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

function createObserverEyeBadge(xPos, yPos = 0) {
  const g = new THREE.Group();
  g.position.set(xPos, yPos, 0);
  const cornea = new THREE.Mesh(
    new THREE.SphereGeometry(0.3, 20, 14, Math.PI * 0.5, Math.PI, 0.3, Math.PI - 0.6),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2, metalness: 0.2, transparent: true, opacity: 0.68 })
  );
  g.add(cornea);
  const pupil = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 14, 12),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 })
  );
  pupil.position.x = -0.14;
  g.add(pupil);
  return g;
}

function createObjectPin(xPos, height, color, isDashed, parent) {
  const base = new THREE.Vector3(xPos, 0, 0);
  const tip = new THREE.Vector3(xPos, height, 0);
  if (isDashed) {
    addDashedSegment(parent, base, tip, color, 0.13, 0.08, 0.92);
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.1, 0.22, 12),
      new THREE.MeshBasicMaterial({ color, toneMapped: false, fog: false })
    );
    cone.position.copy(tip);
    if (height < 0) cone.rotation.z = Math.PI;
    parent.add(cone);
  } else {
    addArrowSegment(parent, base, tip, 0.052, color);
  }
}

export function OpticsTerrestrialGalilean3DLab({ activeTab = 'simulation' }) {
  const isDark = useIsDarkMode();
  const [mode, setMode] = useState('galilean');
  const [focusMode, setFocusMode] = useState('infinity'); // 'infinity' or 'near'

  // Galilean parameters
  const [galFoCm, setGalFoCm] = useState(80);
  const [galFeAbsCm, setGalFeAbsCm] = useState(4.0);

  // Terrestrial parameters
  const [terrFoCm, setTerrFoCm] = useState(60);
  const [terrErectFCm, setTerrErectFCm] = useState(5.0);
  const [terrFeCm, setTerrFeCm] = useState(3.0);

  // Cassegrain parameters
  const [cassFoCm, setCassFoCm] = useState(120);
  const [cassSecFactor, setCassSecFactor] = useState(3.0);
  const [cassFeCm, setCassFeCm] = useState(2.5);

  const [playing, setPlaying] = useState(true);
  const [mcqPicks, setMcqPicks] = useState({});

  const mountRef = useRef(null);
  const threeRef = useRef(null);
  const animRef = useRef({ progress: 0, playing: true, tracks: [] });

  useEffect(() => {
    animRef.current.playing = playing;
  }, [playing]);

  const D_CM = 25;

  // Computations
  // 1. Galilean
  const galUeCm = focusMode === 'infinity' ? galFeAbsCm : (D_CM * galFeAbsCm) / (D_CM - galFeAbsCm);
  const galLengthCm = galFoCm - galUeCm;
  const galMag = focusMode === 'infinity'
    ? galFoCm / galFeAbsCm
    : (galFoCm / galFeAbsCm) * (1 - galFeAbsCm / D_CM);

  // 2. Terrestrial
  const terrUeCm = focusMode === 'infinity' ? terrFeCm : (D_CM * terrFeCm) / (D_CM + terrFeCm);
  const terrLengthCm = terrFoCm + 4 * terrErectFCm + terrUeCm;
  const terrMag = focusMode === 'infinity'
    ? terrFoCm / terrFeCm
    : (terrFoCm / terrFeCm) * (1 + terrFeCm / D_CM);

  // 3. Cassegrain
  const cassEffFoCm = cassFoCm * cassSecFactor;
  const cassPhysicalLenCm = cassFoCm * 0.68;
  const cassMag = focusMode === 'infinity'
    ? cassEffFoCm / cassFeCm
    : (cassEffFoCm / cassFeCm) * (1 + cassFeCm / D_CM);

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
    camera.position.set(0.25, 2.05, 12.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4.2;
    controls.maxDistance = 24.0;
    controls.target.set(0.1, 0.0, 0);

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
    if (mode === 'terrestrial') {
      api.camera.position.set(0.15, 2.25, 13.6);
      api.controls.target.set(0.0, 0.0, 0);
    } else if (mode === 'cassegrain') {
      api.camera.position.set(0.55, 2.1, 11.4);
      api.controls.target.set(0.2, 0.0, 0);
    } else {
      api.camera.position.set(0.2, 2.0, 11.8);
      api.controls.target.set(0.15, 0.0, 0);
    }
    api.controls.update();
  }, [mode]);

  // Build 3D Optical Instrument Scene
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

    root.add(createOpticalBenchFloor(isDark, -2.35, 26));
    root.add(createRulerOpticalBench(isDark, -2.14, 13.2));
    addDashedSegment(root, new THREE.Vector3(-6.3, 0, 0), new THREE.Vector3(6.2, 0, 0), OPTICS_DARKROOM.normal, 0.16, 0.1, 0.72);

    // =========================================================
    // 1. GALILEAN TELESCOPE (গ্যালিলীয় দূরবীক্ষণ যন্ত্র)
    // =========================================================
    if (mode === 'galilean') {
      const objLensX = -2.4;
      const foVis = 3.2 + (galFoCm - 50) * 0.02;
      const feVis = 0.65 + (galFeAbsCm - 2) * 0.1;
      const eyeLensX = objLensX + foVis - (focusMode === 'infinity' ? feVis : feVis * 0.78);
      const focalX = objLensX + foVis;
      const hFo = -0.68;

      root.add(createCutawayTube(objLensX, eyeLensX, 1.56, 0x0f172a));
      root.add(createProfileLens3D(objLensX, 0, 1.52, 0.24, 0x38bdf8, 0xf59e0b, isSoftwareGl, true));
      root.add(createProfileLens3D(eyeLensX, 0, 0.92, 0.2, 0xa855f7, 0xe879f9, isSoftwareGl, true));

      const lO = createLabelSprite(`উত্তল অভিলক্ষ্য (f₀ = ${galFoCm} cm)`, {
        color: '#7dd3fc',
        border: 'rgba(56,189,248,0.82)',
        scale: 0.35,
      });
      lO.position.set(objLensX, 1.98, 0.15);
      root.add(lO);

      const lE = createLabelSprite(`অবতল অভিনেত্র (fₑ = −${galFeAbsCm.toFixed(1)} cm)`, {
        color: '#f0abfc',
        border: 'rgba(232,121,249,0.82)',
        scale: 0.35,
      });
      lE.position.set(eyeLensX, 1.58, 0.15);
      root.add(lE);

      // Virtual focal point F₀ behind concave eyepiece
      const pFocus = new THREE.Vector3(focalX, hFo, 0);
      const dotF = createHitGlowSpot(0xfacc15, 0.13);
      dotF.position.set(focalX, 0, 0);
      root.add(dotF);
      createObjectPin(focalX, hFo, OPTICS_DARKROOM.incident, true, root);
      const lF = createLabelSprite('অভিলক্ষ্যের ফোকাস (F₀)', {
        color: '#fde047',
        border: 'rgba(250,204,21,0.78)',
        scale: 0.33,
      });
      lF.position.set(focalX + 0.15, hFo - 0.38, 0.15);
      root.add(lF);

      // Erect magnified virtual image visible in front of the observer eye
      const lImg = createLabelSprite(`সোজা ও অসদ বিম্ব (${galMag.toFixed(1)}×)`, {
        color: '#86efac',
        border: 'rgba(74,222,128,0.82)',
        scale: 0.35,
      });
      if (focusMode === 'near') {
        const virtX = eyeLensX - 2.95;
        const hVirt = 1.48;
        createObjectPin(virtX, hVirt, OPTICS_DARKROOM.emergent, true, root);
        lImg.position.set(virtX, hVirt + 0.42, 0.15);
        root.add(lImg);
      } else {
        lImg.position.set(-0.2, -1.65, 0.15);
        root.add(lImg);
      }

      root.add(createObserverEyeBadge(eyeLensX + 2.55, 0.55));
      const lStar = createLabelSprite('অসীম থেকে সমান্তরাল আলোরশ্মি', {
        color: '#fde047',
        border: 'rgba(250,204,21,0.75)',
        scale: 0.34,
      });
      lStar.position.set(-4.35, 1.62, 0.15);
      root.add(lStar);

      // Angled distant rays entering Objective -> aiming at F₀ behind concave eyepiece -> diverging/parallel out!
      const slopeIn = hFo / (focalX - objLensX);
      const inDir = new THREE.Vector3(1, slopeIn, 0).normalize();
      const outDir = focusMode === 'infinity'
        ? new THREE.Vector3(1, 0.36, 0).normalize()
        : new THREE.Vector3(1, 0.46, 0).normalize();

      [0.82, 0.0, -0.82].forEach((hitY, idx) => {
        const pHitObj = new THREE.Vector3(objLensX, hitY, 0);
        const pStart = pHitObj.clone().addScaledVector(inDir, -2.6);
        const dirToF = new THREE.Vector3().subVectors(pFocus, pHitObj).normalize();
        const tEye = (eyeLensX - objLensX) / dirToF.x;
        const pHitEye = pHitObj.clone().addScaledVector(dirToF, tEye);

        addArrowSegment(root, pStart, pHitObj, 0.033, OPTICS_DARKROOM.incident);
        addArrowSegment(root, pHitObj, pHitEye, 0.033, OPTICS_DARKROOM.refracted);
        // Dashed projection to virtual objective focus F₀ behind eyepiece
        addDashedSegment(root, pHitEye, pFocus, OPTICS_DARKROOM.incident, 0.12, 0.08, 0.82);

        const pEnd = pHitEye.clone().addScaledVector(outDir, 2.15);
        addArrowSegment(root, pHitEye, pEnd, 0.033, OPTICS_DARKROOM.emergent);

        if (focusMode === 'near') {
          addDashedSegment(root, pHitEye, pHitEye.clone().addScaledVector(outDir, -2.6), OPTICS_DARKROOM.emergent, 0.11, 0.08, 0.68);
        }

        spawnArrowTrack(root, tracks, [pStart, pHitObj, pHitEye, pEnd], idx === 1 ? OPTICS_DARKROOM.incident : OPTICS_DARKROOM.emergent, {
          count: 2,
          scale: 0.9,
          speedFactor: 0.85,
          phaseBase: idx * 0.28,
        });
      });
    }

    // =========================================================
    // 2. TERRESTRIAL TELESCOPE (পার্থিব দূরবীক্ষণ যন্ত্র)
    // =========================================================
    else if (mode === 'terrestrial') {
      const objLensX = -4.25;
      const int1X = -1.65;
      const erectLensX = 0.05; // 2f away from int1X -> forms erect real image at +1.75
      const int2X = 1.75;
      const eyeLensX = focusMode === 'infinity' ? 3.25 : 3.05;

      const hInt1 = -0.68;
      const hInt2 = 0.68;

      root.add(createCutawayTube(objLensX, eyeLensX, 1.38, 0x0f172a));
      root.add(createProfileLens3D(objLensX, 0, 1.32, 0.22, 0x38bdf8, 0xf59e0b, isSoftwareGl, true));
      root.add(createProfileLens3D(erectLensX, 0, 0.98, 0.2, 0xfbbf24, 0xf97316, isSoftwareGl, true));
      root.add(createProfileLens3D(eyeLensX, 0, 0.92, 0.2, 0x22d3ee, 0x10b981, isSoftwareGl, true));

      const lO = createLabelSprite(`অভিলক্ষ্য (f₀ = ${terrFoCm} cm)`, { color: '#7dd3fc', border: 'rgba(56,189,248,0.8)', scale: 0.32 });
      lO.position.set(objLensX, 1.78, 0.15);
      root.add(lO);

      const lEr = createLabelSprite(`অভিলম্ব লেন্স (2f–2f, f = ${terrErectFCm} cm)`, { color: '#fde047', border: 'rgba(250,204,21,0.82)', scale: 0.32 });
      lEr.position.set(erectLensX, 1.78, 0.15);
      root.add(lEr);

      const lE = createLabelSprite(`অভিনেত্র (fₑ = ${terrFeCm} cm)`, { color: '#6ee7b7', border: 'rgba(52,211,153,0.8)', scale: 0.32 });
      lE.position.set(eyeLensX, 1.65, 0.15);
      root.add(lE);

      // Intermediate inverted image I1 at int1X, and re-erected image I2 at int2X
      const pInt1 = new THREE.Vector3(int1X, hInt1, 0);
      const pInt2 = new THREE.Vector3(int2X, hInt2, 0);

      createObjectPin(int1X, hInt1, OPTICS_DARKROOM.danger, false, root);
      const lI1 = createLabelSprite('উল্টো বিম্ব I₁', { color: '#fda4af', border: 'rgba(251,113,133,0.78)', scale: 0.3 });
      lI1.position.set(int1X, hInt1 - 0.38, 0.15);
      root.add(lI1);

      createObjectPin(int2X, hInt2, OPTICS_DARKROOM.emergent, false, root);
      const lI2 = createLabelSprite('পুনঃসোজা বিম্ব I₂', { color: '#86efac', border: 'rgba(74,222,128,0.82)', scale: 0.3 });
      lI2.position.set(int2X, hInt2 + 0.38, 0.15);
      root.add(lI2);

      // 4f brace marker
      const braceY = -1.62;
      addDashedSegment(root, new THREE.Vector3(int1X, braceY, 0), new THREE.Vector3(int2X, braceY, 0), 0xfbbf24, 0.14, 0.08, 0.9);
      const l4f = createLabelSprite(`অতিরিক্ত দৈর্ঘ্য 4f = ${(4 * terrErectFCm).toFixed(0)} cm`, {
        color: '#fde047',
        border: 'rgba(250,204,21,0.78)',
        scale: 0.31,
      });
      l4f.position.set(erectLensX, braceY - 0.25, 0.15);
      root.add(l4f);

      root.add(createObserverEyeBadge(eyeLensX + 2.1, -0.5));

      const slopeIn = hInt1 / (int1X - objLensX);
      const inDir = new THREE.Vector3(1, slopeIn, 0).normalize();
      const outDir = focusMode === 'infinity'
        ? new THREE.Vector3(eyeLensX - int2X, -hInt2, 0).normalize()
        : new THREE.Vector3(eyeLensX - int2X, -hInt2 * 1.18, 0).normalize();

      [0.62, -0.62].forEach((hitY, idx) => {
        const pHitObj = new THREE.Vector3(objLensX, hitY, 0);
        const pStart = pHitObj.clone().addScaledVector(inDir, -2.0);
        const dir1 = new THREE.Vector3().subVectors(pInt1, pHitObj).normalize();
        const tEr = (erectLensX - int1X) / dir1.x;
        const pHitEr = pInt1.clone().addScaledVector(dir1, tEr);
        pHitEr.y = THREE.MathUtils.clamp(pHitEr.y, -0.84, 0.84);

        const dir2 = new THREE.Vector3().subVectors(pInt2, pHitEr).normalize();
        const tEy = (eyeLensX - int2X) / dir2.x;
        const pHitEye = pInt2.clone().addScaledVector(dir2, tEy);
        pHitEye.y = THREE.MathUtils.clamp(pHitEye.y, -0.78, 0.78);
        const pEnd = pHitEye.clone().addScaledVector(outDir, 1.9);

        addArrowSegment(root, pStart, pHitObj, 0.029, OPTICS_DARKROOM.incident);
        addArrowSegment(root, pHitObj, pInt1, 0.029, OPTICS_DARKROOM.refracted);
        addArrowSegment(root, pInt1, pHitEr, 0.029, OPTICS_DARKROOM.refracted);
        addArrowSegment(root, pHitEr, pInt2, 0.029, OPTICS_DARKROOM.emergent);
        addArrowSegment(root, pInt2, pHitEye, 0.029, OPTICS_DARKROOM.emergent);
        addArrowSegment(root, pHitEye, pEnd, 0.029, OPTICS_DARKROOM.emergent);

        spawnArrowTrack(root, tracks, [pStart, pHitObj, pInt1, pHitEr, pInt2, pHitEye, pEnd], idx === 0 ? OPTICS_DARKROOM.incident : OPTICS_DARKROOM.emergent, {
          count: 2,
          scale: 0.86,
          speedFactor: 0.72,
          phaseBase: idx * 0.35,
        });
      });

      const lStar = createLabelSprite('অসীম থেকে সমান্তরাল রশ্মি', { color: '#fde047', scale: 0.32 });
      lStar.position.set(-5.3, 1.35, 0.15);
      root.add(lStar);
    }

    // =========================================================
    // 3. CASSEGRAIN REFLECTING TELESCOPE (ক্যাসগ্রেইন টেলিস্কোপ)
    // =========================================================
    else if (mode === 'cassegrain') {
      const primaryX = 2.65;
      const secondaryX = -1.15;
      const holeRadius = 0.36;
      const primaryRadius = 1.56;
      const eyeLensX = 3.85;

      // Compact cutaway reflector barrel
      root.add(createCutawayTube(-2.5, primaryX, 1.62, 0x0f172a));

      // Perforated Paraboloid Primary Mirror (lathe from r = holeRadius to primaryRadius)
      const priPts = [];
      for (let i = 0; i <= 18; i++) {
        const r = holeRadius + (i / 18) * (primaryRadius - holeRadius);
        const xOff = -(r * r) * 0.14;
        priPts.push(new THREE.Vector2(r, xOff));
      }
      const priGeom = new THREE.LatheGeometry(priPts, 42);
      priGeom.rotateZ(-Math.PI / 2);
      const priMat = new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        emissive: 0x0284c7,
        emissiveIntensity: 0.24,
        metalness: 0.92,
        roughness: 0.08,
        side: THREE.DoubleSide,
      });
      const primaryMesh = new THREE.Mesh(priGeom, priMat);
      primaryMesh.position.set(primaryX, 0, 0);
      root.add(primaryMesh);

      const outerRim = new THREE.Mesh(
        new THREE.TorusGeometry(primaryRadius, 0.055, 12, 48),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.88 })
      );
      outerRim.rotation.y = Math.PI / 2;
      outerRim.position.set(primaryX - primaryRadius * primaryRadius * 0.14, 0, 0);
      root.add(outerRim);

      const holeRim = new THREE.Mesh(
        new THREE.TorusGeometry(holeRadius, 0.04, 12, 32),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.88 })
      );
      holeRim.rotation.y = Math.PI / 2;
      holeRim.position.set(primaryX - holeRadius * holeRadius * 0.14, 0, 0);
      root.add(holeRim);

      const lPri = createLabelSprite(`ছিদ্রযুক্ত পরাবৃত্ত প্রধান দর্পণ (f₀ = ${cassFoCm} cm)`, {
        color: '#7dd3fc',
        border: 'rgba(56,189,248,0.82)',
        scale: 0.34,
      });
      lPri.position.set(primaryX - 0.55, -1.96, 0.15);
      root.add(lPri);

      // Convex Hyperboloid Secondary Mirror facing +X (reflecting rays backward through central hole!)
      const secRadius = 0.54;
      const secPts = [];
      for (let i = 0; i <= 14; i++) {
        const r = (i / 14) * secRadius;
        const xOff = -(r * r) * 0.35; // Convex bulge toward +X
        secPts.push(new THREE.Vector2(r, xOff));
      }
      const secGeom = new THREE.LatheGeometry(secPts, 32);
      secGeom.rotateZ(-Math.PI / 2);
      const secMat = new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.24,
        metalness: 0.92,
        roughness: 0.08,
        side: THREE.DoubleSide,
      });
      const secondaryMesh = new THREE.Mesh(secGeom, secMat);
      secondaryMesh.position.set(secondaryX, 0, 0);
      root.add(secondaryMesh);

      const secRim = new THREE.Mesh(
        new THREE.TorusGeometry(secRadius, 0.036, 10, 32),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25, metalness: 0.88 })
      );
      secRim.rotation.y = Math.PI / 2;
      secRim.position.set(secondaryX - secRadius * secRadius * 0.35, 0, 0);
      root.add(secRim);

      // Thin spider struts holding secondary mirror
      [-1, 1].forEach((sgn) => {
        const strut = new THREE.Mesh(
          new THREE.CylinderGeometry(0.018, 0.018, 1.15, 8),
          new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.8, roughness: 0.3 })
        );
        strut.position.set(secondaryX - 0.1, sgn * (secRadius + 0.52), 0);
        root.add(strut);
      });

      const lSec = createLabelSprite('উত্তল গৌণ দর্পণ (অধিবৃত্ত)', {
        color: '#fde047',
        border: 'rgba(250,204,21,0.82)',
        scale: 0.34,
      });
      lSec.position.set(secondaryX - 0.55, 1.72, 0.15);
      root.add(lSec);

      // Eyepiece behind the central aperture
      root.add(createProfileLens3D(eyeLensX, 0, 0.58, 0.16, 0x22d3ee, 0x10b981, isSoftwareGl, true));
      const lEye = createLabelSprite(`অভিনেত্র (fₑ = ${cassFeCm.toFixed(1)} cm)`, {
        color: '#6ee7b7',
        border: 'rgba(52,211,153,0.82)',
        scale: 0.33,
      });
      lEye.position.set(eyeLensX + 0.25, 1.15, 0.15);
      root.add(lEye);

      root.add(createObserverEyeBadge(eyeLensX + 1.55, 0));

      // Cassegrain focus F_cass right behind the central hole before eyepiece
      const cassFocusX = primaryX + 0.65;
      const focusGlow = createHitGlowSpot(0x4ade80, 0.13);
      focusGlow.position.set(cassFocusX, 0, 0);
      root.add(focusGlow);
      const lF = createLabelSprite(`তুল্য ফোকাস (F_eff = ${cassEffFoCm.toFixed(0)} cm)`, {
        color: '#86efac',
        border: 'rgba(74,222,128,0.82)',
        scale: 0.33,
      });
      lF.position.set(cassFocusX - 0.2, -1.05, 0.15);
      root.add(lF);

      // Ray path: parallel incoming -> primary concave mirror -> convex secondary -> folded back through central hole -> Cassegrain focus -> Eyepiece -> Eye!
      const pVirtualF0 = new THREE.Vector3(secondaryX - 1.35, 0, 0);
      [-1.08, 1.08].forEach((rayY, idx) => {
        const pInStart = new THREE.Vector3(-4.85, rayY, 0);
        const priHitX = primaryX - (rayY * rayY) * 0.14;
        const pPriHit = new THREE.Vector3(priHitX, rayY, 0);

        const dirToF0 = new THREE.Vector3().subVectors(pVirtualF0, pPriHit).normalize();
        const tSec = (secondaryX - priHitX) / dirToF0.x;
        const pSecHit = pPriHit.clone().addScaledVector(dirToF0, tSec);

        const pCassFocus = new THREE.Vector3(cassFocusX, 0, 0);
        const dirPost = new THREE.Vector3().subVectors(pCassFocus, pSecHit).normalize();
        const tEye = (eyeLensX - pSecHit.x) / dirPost.x;
        const pEyeHit = pSecHit.clone().addScaledVector(dirPost, tEye);
        const pOutEnd = new THREE.Vector3(eyeLensX + 1.25, pEyeHit.y * (focusMode === 'infinity' ? 1.0 : 1.15), 0);

        addArrowSegment(root, pInStart, pPriHit, 0.033, OPTICS_DARKROOM.incident);
        addArrowSegment(root, pPriHit, pSecHit, 0.033, OPTICS_DARKROOM.refracted);
        addArrowSegment(root, pSecHit, pEyeHit, 0.033, OPTICS_DARKROOM.emergent);
        addArrowSegment(root, pEyeHit, pOutEnd, 0.031, OPTICS_DARKROOM.emergent);
        addDashedSegment(root, pSecHit, pVirtualF0, OPTICS_DARKROOM.incident, 0.11, 0.08, 0.62);

        spawnArrowTrack(root, tracks, [pInStart, pPriHit, pSecHit, pEyeHit, pOutEnd], idx === 0 ? OPTICS_DARKROOM.incident : OPTICS_DARKROOM.emergent, {
          count: 2,
          scale: 0.9,
          speedFactor: 0.82,
          phaseBase: idx * 0.28,
        });
      });

      const lStar = createLabelSprite('অসীম নক্ষত্রের সমান্তরাল রশ্মি', { color: '#fde047', border: 'rgba(250,204,21,0.75)', scale: 0.34 });
      lStar.position.set(-3.75, 1.82, 0.15);
      root.add(lStar);
    }

    animRef.current.tracks = tracks;
  }, [mode, focusMode, galFoCm, galFeAbsCm, terrFoCm, terrErectFCm, terrFeCm, cassFoCm, cassSecFactor, cassFeCm, isDark]);

  if (activeTab === 'formula') {
    return (
      <div className="space-y-4">
        <div className="glass-card rounded-2xl p-4 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">গ্যালিলীয়, পার্থিব ও ক্যাসগ্রেইন দূরবীক্ষণের সূত্র ও তুলনা</h2>
          <FormulaRenderer latex="L_{\text{gal}} = f_o - |f_e| \qquad L_{\text{terr}} = f_o + 4f + f_e \qquad F_{\text{cass}} = m_s f_o, \; M = \frac{F_{\text{cass}}}{f_e}" />
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/10">
                  <th className="py-2 pr-2 font-bold">দূরবীক্ষণের ধরন</th>
                  <th className="py-2 pr-2 font-bold">উপাদান</th>
                  <th className="py-2 pr-2 font-bold">প্রতিবিম্ব</th>
                  <th className="py-2 pr-2 font-bold">নলের দৈর্ঘ্য</th>
                  <th className="py-2 font-bold">ব্যবহার</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-slate-700 dark:text-slate-200">
                {TELESCOPE_COMPARE.map((row) => (
                  <tr key={row.name}>
                    <td className="py-2 pr-2 font-bold">{row.name}</td>
                    <td className="py-2 pr-2"><RichMathText text={row.optics} /></td>
                    <td className="py-2 pr-2">{row.image}</td>
                    <td className="py-2 pr-2 text-[11.5px]"><RichMathText text={row.length} /></td>
                    <td className="py-2">{row.use}</td>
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
          {TELESCOPE_MCQS.map((item, idx) => (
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
      why: 'সাধারণ নভো দূরবীক্ষণে অন্তিম প্রতিবিম্ব উল্টো হয়, যা নক্ষত্র দেখায় কোনো সমস্যা করে না; কিন্তু ভূপৃষ্ঠের বস্তু, পাখি বা মঞ্চাভিনয় দেখতে গেলে সোজা প্রতিবিম্ব প্রয়োজন হয়। গ্যালিলীয় দূরবীক্ষণে অবতল অভিনেত্র ব্যবহার করে ছোট নলেই সোজা প্রতিবিম্ব পাওয়া যায়, আর পার্থিব দূরবীক্ষণে অভিলম্ব লেন্স দিয়ে উল্টো বিম্বকে আবার সোজা করা হয়। অন্যদিকে ক্যাসগ্রেইন টেলিস্কোপ দুটি দর্পণের মাধ্যমে আলোকপথ ভাঁজ করে বিশাল ফোকাসকে অতি সংক্ষিপ্ত নলে ধারণ করে এবং বর্ণ অপেরণ দূর করে।',
      practical: 'ল্যাবরেটরিতে গ্যালিলীয় ও পার্থিব দূরবীক্ষণ যন্ত্রের নলের দৈর্ঘ্য পরিবর্তন করে দূরবর্তী দেওয়ালের সংখ্যারেখা বা স্তম্ভের বিবর্ধিত সোজা প্রতিবিম্ব পর্যবেক্ষণ করা হয়। নভো দূরবীক্ষণ ও পার্থিব দূরবীক্ষণের তুলনা করতে পার্থিব দূরবীক্ষণের মাঝখানের অভিলম্ব টিউবটি খুলে নিলে বিম্বটি আবার উল্টো হয়ে যায় ও নল ৪f পরিমাণ ছোট হয়।',
      application: 'গ্যালিলীয় নকশা অপেরা গ্লাস ও কমপ্যাক্ট থিয়েটার বাইনোকুলারে, পার্থিব দূরবীক্ষণ জরিপ থিওডোলাইট ও সামরিক স্পটিং স্কোপে এবং ক্যাসগ্রেইন প্রতিফলক নকশা হাবল স্পেস টেলিস্কোপ, কেক অবজারভেটরি ও আধুনিক জ্যোতির্বৈজ্ঞানিক গবেষণায় ব্যাপকভাবে ব্যবহৃত হয়।',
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

      <StickyCanvasShell title="3D গ্যালিলীয়, পার্থিব ও ক্যাসগ্রেইন দূরবীক্ষণ যন্ত্র">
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
          {mode === 'galilean' && (
            <>
              <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300">অভিলক্ষ্য (f₀)</div><div className="text-sm font-bold">{galFoCm} cm</div></div>
              <div className="rounded-xl bg-fuchsia-500/10 p-2"><div className="text-[10.5px] text-fuchsia-800 dark:text-fuchsia-300"><RichMathText text="অভিনেত্র (f_e)" /></div><div className="text-sm font-bold">−{galFeAbsCm.toFixed(1)} cm</div></div>
              <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">নলের দৈর্ঘ্য (L)</div><div className="text-sm font-bold">{galLengthCm.toFixed(1)} cm</div></div>
              <div className="rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300">বিবর্ধন (সোজা)</div><div className="text-sm font-bold">+{galMag.toFixed(1)}×</div></div>
            </>
          )}
          {mode === 'terrestrial' && (
            <>
              <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300">অভিলক্ষ্য (f₀)</div><div className="text-sm font-bold">{terrFoCm} cm</div></div>
              <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">৪f অংশ</div><div className="text-sm font-bold">{(4 * terrErectFCm).toFixed(0)} cm</div></div>
              <div className="rounded-xl bg-indigo-500/10 p-2"><div className="text-[10.5px] text-indigo-800 dark:text-indigo-300">মোট দৈর্ঘ্য (L)</div><div className="text-sm font-bold">{terrLengthCm.toFixed(1)} cm</div></div>
              <div className="rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300">বিবর্ধন (সোজা)</div><div className="text-sm font-bold">+{terrMag.toFixed(1)}×</div></div>
            </>
          )}
          {mode === 'cassegrain' && (
            <>
              <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300"><RichMathText text="তুল্য ফোকাস (F_eff)" /></div><div className="text-sm font-bold">{cassEffFoCm.toFixed(0)} cm</div></div>
              <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">ভৌত নল (~L)</div><div className="text-sm font-bold">{cassPhysicalLenCm.toFixed(0)} cm</div></div>
              <div className="rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300">কৌণিক বিবর্ধন</div><div className="text-sm font-bold">{cassMag.toFixed(0)}×</div></div>
              <div className="rounded-xl bg-indigo-500/10 p-2"><div className="text-[10.5px] text-indigo-800 dark:text-indigo-300">অপেরণ</div><div className="text-sm font-bold">বর্ণ-বিচ্যুতি মুক্ত</div></div>
            </>
          )}
        </div>
      </StickyCanvasShell>

      <div className="glass-card rounded-2xl p-3.5 space-y-3">
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={() => setFocusMode('infinity')} className={`rounded-lg px-2.5 py-1.5 text-xs font-bold ${focusMode === 'infinity' ? 'bg-indigo-600 text-white' : 'glass-pill'}`}>
            অসীম ফোকাসিং (স্বাভাবিক চোখ)
          </button>
          <button type="button" onClick={() => setFocusMode('near')} className={`rounded-lg px-2.5 py-1.5 text-xs font-bold ${focusMode === 'near' ? 'bg-emerald-600 text-white' : 'glass-pill'}`}>
            নিকট ফোকাসিং (D = 25 cm)
          </button>
        </div>

        {mode === 'galilean' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs font-bold">
            <label>উত্তল অভিলক্ষ্য f₀: {galFoCm} cm
              <input type="range" min={40} max={140} step={5} value={galFoCm} onChange={(e) => setGalFoCm(Number(e.target.value))} className="w-full accent-sky-600" />
            </label>
            <label><RichMathText text={`অবতল অভিনেত্র |f_e|: ${galFeAbsCm.toFixed(1)} cm`} />
              <input type="range" min={2.0} max={10.0} step={0.5} value={galFeAbsCm} onChange={(e) => setGalFeAbsCm(Number(e.target.value))} className="w-full accent-fuchsia-600" />
            </label>
          </div>
        )}

        {mode === 'terrestrial' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs font-bold">
            <label>অভিলক্ষ্য f₀: {terrFoCm} cm
              <input type="range" min={40} max={120} step={5} value={terrFoCm} onChange={(e) => setTerrFoCm(Number(e.target.value))} className="w-full accent-sky-600" />
            </label>
            <label>অভিলম্ব লেন্স f: {terrErectFCm.toFixed(1)} cm
              <input type="range" min={3.0} max={10.0} step={0.5} value={terrErectFCm} onChange={(e) => setTerrErectFCm(Number(e.target.value))} className="w-full accent-amber-500" />
            </label>
            <label><RichMathText text={`অভিনেত্র f_e: ${terrFeCm.toFixed(1)} cm`} />
              <input type="range" min={1.5} max={8.0} step={0.5} value={terrFeCm} onChange={(e) => setTerrFeCm(Number(e.target.value))} className="w-full accent-emerald-600" />
            </label>
          </div>
        )}

        {mode === 'cassegrain' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs font-bold">
            <label>প্রধান দর্পণ f₀: {cassFoCm} cm
              <input type="range" min={60} max={200} step={10} value={cassFoCm} onChange={(e) => setCassFoCm(Number(e.target.value))} className="w-full accent-sky-600" />
            </label>
            <label><RichMathText text={`গৌণ দর্পণ গুণক (m_s): ${cassSecFactor.toFixed(1)}×`} />
              <input type="range" min={2.0} max={5.0} step={0.5} value={cassSecFactor} onChange={(e) => setCassSecFactor(Number(e.target.value))} className="w-full accent-amber-500" />
            </label>
            <label><RichMathText text={`অভিনেত্র f_e: ${cassFeCm.toFixed(1)} cm`} />
              <input type="range" min={1.5} max={6.0} step={0.5} value={cassFeCm} onChange={(e) => setCassFeCm(Number(e.target.value))} className="w-full accent-emerald-600" />
            </label>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            setFocusMode('infinity');
            setGalFoCm(80);
            setGalFeAbsCm(4.0);
            setTerrFoCm(60);
            setTerrErectFCm(5.0);
            setTerrFeCm(3.0);
            setCassFoCm(120);
            setCassSecFactor(3.0);
            setCassFeCm(2.5);
          }}
          className="glass-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold"
        >
          <RotateCcw className="h-3.5 w-3.5" /> রিসেট
        </button>
      </div>
    </div>
  );
}
