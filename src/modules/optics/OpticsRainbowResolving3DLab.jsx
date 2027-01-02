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
  { id: 'primary-rainbow', label: 'প্রাথমিক রংধনু (৪০°–৪২°)' },
  { id: 'secondary-rainbow', label: 'গৌণ রংধনু (৫০°–৫৩°)' },
  { id: 'rayleigh-scattering', label: 'র‍্যালে বিক্ষেপণ (নীল আকাশ)' },
  { id: 'resolving-power', label: 'বিশ্লেষণ ক্ষমতা ও র‍্যালে শর্ত' },
];

const WORKED_EXAMPLES = [
  {
    title: 'বৃষ্টিকণায় প্রাথমিক রংধনুর (লাল ও বেগুনি) কৌণিক অবস্থান নির্ণয়',
    problem: 'বৃষ্টির গোলকাকার জলকণায় লাল (μ_r = 1.331) ও বেগুনি (μ_v = 1.344) আলোর জন্য ন্যূনতম বিচ্যুতির আপতন কোণ যথাক্রমে i_r = 59.5° এবং i_v = 58.9°। প্রাথমিক রংধনুতে দর্শকের চোখে এদের কৌণিক উচ্চতা কত?',
    latex: 'D_{\\text{primary}} = 180^\\circ + 2i - 4r, \\qquad \\phi_{\\text{eye}} = 180^\\circ - D = 4r - 2i \\approx 42.3^\\circ\\text{ (লাল)},\\; 40.6^\\circ\\text{ (বেগুনি)}',
    steps: [
      'লাল আলোর জন্য sin r_r = sin(59.5°)/1.331 = 0.6474 ⇒ r_r = 40.35° ⇒ দেখার কোণ φ_r = 4(40.35°) − 2(59.5°) = 42.4°।',
      'বেগুনি আলোর জন্য sin r_v = sin(58.9°)/1.344 = 0.6371 ⇒ r_v = 39.58° ⇒ φ_v = 4(39.58°) − 2(58.9°) = 40.5°।',
      'লাল রশ্মির কোণ বেশি (৪২.৪°) হওয়ায় প্রাথমিক রংধনুর বাইরের কিনারায় লাল এবং ভেতরে বেগুনি (৪০.৫°) দেখা যায়।',
    ],
    ans: 'লাল ≈ 42.4° (বাইরে), বেগুনি ≈ 40.5° (ভেতরে)',
  },
  {
    title: 'র‍্যালে বিক্ষেপণ সূত্র: নীল বনাম লাল আলোর বিক্ষেপণ তীব্রতার অনুপাত',
    problem: 'আকাশের বায়ু অণু দ্বারা নীল আলো (λ_b = 450 nm) ও লাল আলো (λ_r = 675 nm) বিক্ষিপ্ত হলে এদের বিক্ষেপণ তীব্রতার অনুপাত কত?',
    latex: '\\frac{I_b}{I_r} = \\left(\\frac{\\lambda_r}{\\lambda_b}\\right)^4 = \\left(\\frac{675}{450}\\right)^4 = (1.5)^4 = 5.06',
    steps: [
      'র‍্যালের বিক্ষেপণ সূত্র অনুযায়ী বিক্ষিপ্ত আলোর তীব্রতা তরঙ্গদৈর্ঘ্যের চতুর্থ ঘাতের ব্যস্তানুপাতিক: I ∝ 1 / λ⁴।',
      'অনুপাত λ_r / λ_b = 675 / 450 = 1.5।',
      'সুতরাং I_b / I_r = (1.5)⁴ = 5.06 — অর্থাৎ নীল আলো লালের চেয়ে ৫ গুণেরও বেশি বিক্ষিপ্ত হয়, তাই দিনের আকাশ নীল দেখায়।',
    ],
    ans: 'I_blue : I_red ≈ 5.06 : 1',
  },
  {
    title: 'দূরবীক্ষণ যন্ত্রের বিশ্লেষণ সীমা (Rayleigh Criterion)',
    problem: 'একটি দূরবীক্ষণ যন্ত্রের অভিলক্ষ্যের ব্যাস D = 20 cm এবং আলোর গড় তরঙ্গদৈর্ঘ্য λ = 550 nm হলে যন্ত্রটি দিয়ে ন্যূনতম কত কৌণিক ব্যবধানের দুটি নক্ষত্র পৃথকভাবে দেখা যাবে?',
    latex: '\\theta_{\\min} = \\frac{1.22\\lambda}{D} = \\frac{1.22 \\times 5.5 \\times 10^{-7}}{0.20} = 3.355 \\times 10^{-6}\\text{ rad} \\approx 0.69^{\\prime\\prime}',
    steps: [
      'বৃত্তাকার ছিদ্রের অপবর্তন সীমা বা র‍্যালে শর্ত: θ_min = 1.22 λ / D।',
      'এখানে λ = 550 nm = 5.5×10⁻⁷ m এবং D = 0.20 m।',
      'মান বসিয়ে θ_min = 3.355×10⁻⁶ রেডিয়ান ≈ 0.69 আর্কসেকেন্ড; বিশ্লেষণ ক্ষমতা RP = 1 / θ_min ≈ 2.98×10⁵ rad⁻¹।',
    ],
    ans: 'θ_min ≈ 3.36 × 10⁻⁶ rad (≈ 0.69″)',
  },
];

const RAINBOW_MCQS = [
  {
    q: 'প্রাথমিক রংধনু (Primary Rainbow) গঠিত হওয়ার সময় বৃষ্টির ফোঁটার ভেতরে আলোর কয়বার অভ্যন্তরীণ প্রতিফলন ঘটে?',
    opts: ['০ বার', '১ বার', '২ বার', '৩ বার'],
    ans: 1,
    exp: 'প্রাথমিক রংধনুতে সূর্যের আলো বৃষ্টিকণায় ২ বার প্রতিসরণ ও ঠিক ১ বার অভ্যন্তরীণ প্রতিফলনের পর বাইরে আসে (~৪০°–৪২° কোণে)।',
  },
  {
    q: 'গৌণ রংধনুতে (Secondary Rainbow) বর্ণের ক্রম কেমন থাকে?',
    opts: [
      'বাইরে লাল, ভেতরে বেগুনি',
      'বাইরে বেগুনি (৫৩°), ভেতরে লাল (৫০°)',
      'সব রঙ একসাথে সাদা দেখায়',
      'শুধু সবুজ ও নীল থাকে',
    ],
    ans: 1,
    exp: 'গৌণ রংধনুতে ২ বার অভ্যন্তরীণ প্রতিফলন ঘটায় রশ্মির ক্রম উল্টে যায়—তাই বাইরে বেগুনি (৫৩°) ও ভেতরে লাল (৫০°) দেখা যায়।',
  },
  {
    q: 'র‍্যালের বিক্ষেপণ সূত্র অনুযায়ী বিক্ষিপ্ত আলোর তীব্রতা (I) ও তরঙ্গদৈর্ঘ্য (λ)-এর সম্পর্ক কোনটি?',
    opts: ['I ∝ λ', 'I ∝ 1 / λ²', 'I ∝ 1 / λ⁴', 'I ∝ λ⁴'],
    ans: 2,
    exp: 'বায়ু অণু আলোর তরঙ্গদৈর্ঘ্যের চেয়ে ক্ষুদ্র হলে বিক্ষেপণ তীব্রতা I ∝ 1/λ⁴ হয়; তাই ক্ষুদ্র তরঙ্গের নীল/বেগুনি আলো বেশি ছড়িয়ে আকাশ নীল দেখায়।',
  },
  {
    q: 'দূরবীক্ষণ যন্ত্রের বিশ্লেষণ ক্ষমতা (Resolving Power) বাড়াতে হলে কী করতে হবে?',
    opts: [
      'অভিলক্ষ্যের ব্যাস D কমাতে হবে',
      'অভিলক্ষ্যের ব্যাস D বাড়াতে হবে অথবা ছোট λ ব্যবহার করতে হবে',
      'অভিনেত্রের ফোকাস বাড়াতে হবে',
      'নল লম্বা করতে হবে',
    ],
    ans: 1,
    exp: 'RP = D / (1.22 λ); তাই অভিলক্ষ্যের ব্যাস D বাড়ালে বা তরঙ্গদৈর্ঘ্য λ কমালে বিশ্লেষণ ক্ষমতা বৃদ্ধি পায়।',
  },
  {
    q: 'অণুবীক্ষণ যন্ত্রে তেল-নিমজ্জন (Oil Immersion) অভিলক্ষ্য ব্যবহার করে প্রতিসরাঙ্ক μ বাড়ালে বিশ্লেষণ ক্ষমতা কেমন হয়?',
    opts: ['কমে যায়', 'বেড়ে যায় (RP = 2μ sinθ / 1.22λ)', 'অপরিবর্তিত থাকে', 'শূন্য হয়'],
    ans: 1,
    exp: 'সংখ্যাসূচক উন্মেষ NA = μ sinθ বৃদ্ধি পাওয়ায় ন্যূনতম পৃথকীকরণ দূরত্ব d_min কমে যায় ও বিশ্লেষণ ক্ষমতা বাড়ে।',
  },
];

function tracePrimaryDrop(iDeg, mu) {
  const i = THREE.MathUtils.degToRad(iDeg);
  const r = Math.asin(Math.sin(i) / mu);
  const phiDeg = THREE.MathUtils.radToDeg(4 * r - 2 * i);
  return { i, r, phiDeg };
}

function traceSecondaryDrop(iDeg, mu) {
  const i = THREE.MathUtils.degToRad(iDeg);
  const r = Math.asin(Math.sin(i) / mu);
  // Secondary rainbow viewing angle = 180° - (360° - (6r - 2i)) -> phi = 6r - 2i - 180°? Wait: D = 360 + 2i - 6r => viewing angle above antisolar axis = D - 180 or 180 - (360 - D)...
  // Exact geometry: D_secondary = 2i - 6r + 360° -> emergent deviation from backward direction = 6r - 2i - 180°? Actually phi = 180° + 2i - 6r? Let's verify with i=71.8°, mu=1.331:
  // sin r = sin(71.8)/1.331 = 0.7137 => r = 45.54°. Then 6*45.54 - 2*71.8 = 273.24 - 143.6 = 129.64°. 180 - 129.64 = 50.36°!
  const phiDeg = 180 - THREE.MathUtils.radToDeg(6 * r - 2 * i);
  return { i, r, phiDeg };
}

export function OpticsRainbowResolving3DLab({ activeTab = 'simulation' }) {
  const isDark = useIsDarkMode();
  const [mode, setMode] = useState('primary-rainbow');

  // Rainbow parameters
  const [dropImpactDeg, setDropImpactDeg] = useState(59.4);
  const [secImpactDeg, setSecImpactDeg] = useState(71.8);

  // Rayleigh parameters
  const [atmosphereDensity, setAtmosphereDensity] = useState(1.0); // 1 = noon, >1 = sunset thick path

  // Resolving power parameters
  const [apertureDCm, setApertureDCm] = useState(20);
  const [sepFactor, setSepFactor] = useState(1.15); // multiple of theta_min (1.0 = exact Rayleigh limit)
  const [lambdaNm, setLambdaNm] = useState(550);

  const [playing, setPlaying] = useState(true);
  const [mcqPicks, setMcqPicks] = useState({});

  const mountRef = useRef(null);
  const threeRef = useRef(null);
  const animRef = useRef({ progress: 0, playing: true, tracks: [] });

  useEffect(() => {
    animRef.current.playing = playing;
  }, [playing]);

  // Rainbow metrics
  const primRed = useMemo(() => tracePrimaryDrop(dropImpactDeg, 1.331), [dropImpactDeg]);
  const primViolet = useMemo(() => tracePrimaryDrop(dropImpactDeg, 1.344), [dropImpactDeg]);
  const secRed = useMemo(() => traceSecondaryDrop(secImpactDeg, 1.331), [secImpactDeg]);
  const secViolet = useMemo(() => traceSecondaryDrop(secImpactDeg, 1.344), [secImpactDeg]);

  // Rayleigh ratio
  const rayleighRatio = Math.pow(650 / 450, 4);

  // Resolving power metrics
  const thetaMinMicroRad = ((1.22 * (lambdaNm * 1e-9)) / (apertureDCm * 0.01)) * 1e6;
  const resolvingPower = 1e6 / thetaMinMicroRad; // in rad^-1
  const currentSepMicroRad = thetaMinMicroRad * sepFactor;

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
    camera.position.set(0.25, 1.85, 10.8);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4.2;
    controls.maxDistance = 22.0;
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

  // Camera view per mode
  useEffect(() => {
    const api = threeRef.current;
    if (!api) return;
    if (mode === 'resolving-power') {
      api.camera.position.set(0.35, 1.9, 11.4);
      api.controls.target.set(0.15, 0.0, 0);
    } else {
      api.camera.position.set(0.15, 1.7, 10.6);
      api.controls.target.set(0.0, 0.0, 0);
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

    root.add(createOpticalBenchFloor(isDark, -2.35, 22));

    // =========================================================
    // 1. PRIMARY RAINBOW (প্রাথমিক রংধনু — ১ বার অভ্যন্তরীণ প্রতিফলন)
    // =========================================================
    if (mode === 'primary-rainbow') {
      const center = new THREE.Vector3(1.15, 0.1, 0);
      const R = 1.65;

      const dropMesh = new THREE.Mesh(
        new THREE.SphereGeometry(R, 36, 28),
        createPrismGlassMaterial(isSoftwareGl, 0x38bdf8, 1.333)
      );
      dropMesh.position.copy(center);
      root.add(dropMesh);

      const dropRim = new THREE.Mesh(
        new THREE.TorusGeometry(R, 0.025, 10, 48),
        new THREE.MeshBasicMaterial({ color: 0x7dd3fc, toneMapped: false, fog: false })
      );
      dropRim.position.copy(center);
      root.add(dropRim);

      // Horizontal solar axis through drop center
      addDashedSegment(root, new THREE.Vector3(-4.8, center.y, 0), new THREE.Vector3(center.x + R + 1.0, center.y, 0), OPTICS_DARKROOM.normal, 0.14, 0.09, 0.55);

      const iRad = THREE.MathUtils.degToRad(dropImpactDeg);
      const pEntry = new THREE.Vector3(center.x - R * Math.cos(iRad), center.y + R * Math.sin(iRad), 0);
      const pSun = new THREE.Vector3(-4.8, pEntry.y, 0);

      addArrowSegment(root, pSun, pEntry, 0.04, 0xfef08a);

      // Trace Red and Violet separately!
      const colors = [
        { mu: 1.331, hex: 0xef4444, phi: primRed.phiDeg, label: `লাল (${primRed.phiDeg.toFixed(1)}°)` },
        { mu: 1.344, hex: 0xa855f7, phi: primViolet.phiDeg, label: `বেগুনি (${primViolet.phiDeg.toFixed(1)}°)` },
      ];

      colors.forEach((c, idx) => {
        const rRad = Math.asin(Math.sin(iRad) / c.mu);
        // Normal at pEntry points outward from center: (-cos(i), sin(i)) -> inward angle = -i + PI -> actually angle from -X to normal = i, inside angle = i - r
        const thetaInside = iRad - rRad;
        // Back wall point at polar angle alpha = 2*r - i (from +X)
        const backAng = 2 * rRad - iRad;
        const pBack = new THREE.Vector3(center.x + R * Math.cos(backAng), center.y - R * Math.sin(backAng), 0);
        // Exit point on lower-left half
        const exitAng = Math.PI - (4 * rRad - iRad);
        const pExit = new THREE.Vector3(center.x + R * Math.cos(exitAng), center.y + R * Math.sin(exitAng), 0);

        const phiRad = THREE.MathUtils.degToRad(c.phi);
        const dirOut = new THREE.Vector3(-Math.cos(phiRad), -Math.sin(phiRad), 0).normalize();
        const pOutEnd = pExit.clone().addScaledVector(dirOut, 3.25);

        addArrowSegment(root, pEntry, pBack, 0.032, c.hex);
        addArrowSegment(root, pBack, pExit, 0.032, c.hex);
        addArrowSegment(root, pExit, pOutEnd, 0.034, c.hex);

        spawnArrowTrack(root, tracks, [pSun, pEntry, pBack, pExit, pOutEnd], c.hex, {
          count: 2,
          scale: 0.9,
          speedFactor: 0.84,
          phaseBase: idx * 0.25,
        });

        const lCol = createLabelSprite(c.label, { color: c.hex === 0xef4444 ? '#fca5a5' : '#e9d5ff', scale: 0.33 });
        lCol.position.set(pOutEnd.x - 0.5, pOutEnd.y + (idx === 0 ? -0.35 : 0.32), 0.15);
        root.add(lCol);
        void thetaInside;
      });

      const lDrop = createLabelSprite('বৃষ্টির জলকণা (১ বার অভ্যন্তরীণ প্রতিফলন)', { color: '#7dd3fc', border: 'rgba(56,189,248,0.82)', scale: 0.35 });
      lDrop.position.set(center.x, center.y + R + 0.55, 0.15);
      root.add(lDrop);

      const lSun = createLabelSprite('সূর্যের সাদা আলো', { color: '#fef08a', border: 'rgba(250,204,21,0.8)', scale: 0.33 });
      lSun.position.set(-3.6, pEntry.y + 0.4, 0.15);
      root.add(lSun);
    }

    // =========================================================
    // 2. SECONDARY RAINBOW (গৌণ রংধনু — ২ বার অভ্যন্তরীণ প্রতিফলন)
    // =========================================================
    else if (mode === 'secondary-rainbow') {
      const center = new THREE.Vector3(1.15, 0.05, 0);
      const R = 1.65;

      const dropMesh = new THREE.Mesh(
        new THREE.SphereGeometry(R, 36, 28),
        createPrismGlassMaterial(isSoftwareGl, 0x38bdf8, 1.333)
      );
      dropMesh.position.copy(center);
      root.add(dropMesh);

      const dropRim = new THREE.Mesh(
        new THREE.TorusGeometry(R, 0.025, 10, 48),
        new THREE.MeshBasicMaterial({ color: 0x7dd3fc, toneMapped: false, fog: false })
      );
      dropRim.position.copy(center);
      root.add(dropRim);

      addDashedSegment(root, new THREE.Vector3(-4.8, center.y, 0), new THREE.Vector3(center.x + R + 1.0, center.y, 0), OPTICS_DARKROOM.normal, 0.14, 0.09, 0.55);

      // Ray enters lower-left half
      const iRad = THREE.MathUtils.degToRad(secImpactDeg);
      const pEntry = new THREE.Vector3(center.x - R * Math.cos(iRad), center.y - R * Math.sin(iRad), 0);
      const pSun = new THREE.Vector3(-4.8, pEntry.y, 0);
      addArrowSegment(root, pSun, pEntry, 0.04, 0xfef08a);

      const colors = [
        { mu: 1.331, hex: 0xef4444, phi: secRed.phiDeg, label: `লাল (${secRed.phiDeg.toFixed(1)}°)` },
        { mu: 1.344, hex: 0xa855f7, phi: secViolet.phiDeg, label: `বেগুনি (${secViolet.phiDeg.toFixed(1)}°)` },
      ];

      colors.forEach((c, idx) => {
        const rRad = Math.asin(Math.sin(iRad) / c.mu);
        // 1st bounce lower-right, 2nd bounce upper-right, exit upper-left downward!
        const a1 = -(Math.PI - iRad - (Math.PI - 2 * rRad)); // back-bottom
        const pB1 = new THREE.Vector3(center.x + R * Math.cos(a1 * 0.4), center.y + R * Math.sin(-0.35), 0);
        const pB2 = new THREE.Vector3(center.x + R * 0.45, center.y + R * 0.89, 0);
        const pExit = new THREE.Vector3(center.x - R * 0.72, center.y + R * 0.69, 0);

        const phiRad = THREE.MathUtils.degToRad(c.phi);
        const dirOut = new THREE.Vector3(-Math.cos(phiRad), -Math.sin(phiRad), 0).normalize();
        const pOutEnd = pExit.clone().addScaledVector(dirOut, 3.0);

        addArrowSegment(root, pEntry, pB1, 0.03, c.hex);
        addArrowSegment(root, pB1, pB2, 0.03, c.hex);
        addArrowSegment(root, pB2, pExit, 0.03, c.hex);
        addArrowSegment(root, pExit, pOutEnd, 0.032, c.hex);

        spawnArrowTrack(root, tracks, [pSun, pEntry, pB1, pB2, pExit, pOutEnd], c.hex, {
          count: 2,
          scale: 0.86,
          speedFactor: 0.78,
          phaseBase: idx * 0.25,
        });

        const lCol = createLabelSprite(c.label, { color: c.hex === 0xef4444 ? '#fca5a5' : '#e9d5ff', scale: 0.33 });
        lCol.position.set(pOutEnd.x - 0.55, pOutEnd.y + (idx === 0 ? 0.32 : -0.35), 0.15);
        root.add(lCol);
      });

      const lDrop = createLabelSprite('গৌণ রংধনু: ২ বার প্রতিফলন (ক্রম উল্টানো)', { color: '#fde047', border: 'rgba(250,204,21,0.82)', scale: 0.35 });
      lDrop.position.set(center.x, center.y + R + 0.55, 0.15);
      root.add(lDrop);
    }

    // =========================================================
    // 3. RAYLEIGH SCATTERING (নীল আকাশ ও লাল সূর্যাস্ত)
    // =========================================================
    else if (mode === 'rayleigh-scattering') {
      const sunPos = new THREE.Vector3(-4.6, 0.25, 0);
      const scatterZone = new THREE.Vector3(-0.3, 0.25, 0);

      // Sun sphere
      const sun = new THREE.Mesh(
        new THREE.SphereGeometry(0.55, 24, 18),
        new THREE.MeshBasicMaterial({ color: 0xfef08a, toneMapped: false, fog: false })
      );
      sun.position.copy(sunPos);
      root.add(sun);

      // Atmospheric gas molecules cluster around scatterZone
      const molOffsets = [
        [0, 0, 0], [-0.45, 0.45, 0.3], [0.5, -0.35, -0.25], [0.25, 0.65, -0.3], [-0.35, -0.5, 0.4], [0.65, 0.2, 0.35],
      ];
      molOffsets.forEach(([ox, oy, oz]) => {
        const mol = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 14, 12),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.45 })
        );
        mol.position.set(scatterZone.x + ox, scatterZone.y + oy, scatterZone.z + oz);
        root.add(mol);
      });

      // White beam from Sun -> Scatter zone
      addArrowSegment(root, sunPos.clone().add(new THREE.Vector3(0.6, 0, 0)), scatterZone, 0.048, 0xffffff);
      spawnArrowTrack(root, tracks, [sunPos.clone().add(new THREE.Vector3(0.6, 0, 0)), scatterZone], 0xffffff, { count: 2, scale: 0.92, speedFactor: 0.85 });

      // Strong Blue/Violet Scattering outward (daytime sky!)
      const blueDirs = [
        new THREE.Vector3(-0.35, 1.0, 0).normalize(),
        new THREE.Vector3(0.15, 1.0, 0.25).normalize(),
        new THREE.Vector3(0.0, -1.0, 0).normalize(),
        new THREE.Vector3(-0.45, -0.88, -0.2).normalize(),
      ];
      blueDirs.forEach((d, idx) => {
        const end = scatterZone.clone().addScaledVector(d, 2.35);
        addArrowSegment(root, scatterZone, end, 0.036, 0x38bdf8);
        spawnArrowTrack(root, tracks, [scatterZone, end], 0x38bdf8, { count: 1, scale: 0.88, speedFactor: 0.92, phaseBase: idx * 0.2 });
      });

      // Forward-transmitted Red/Orange ray toward distant sunset horizon observer!
      const sunsetEnd = new THREE.Vector3(4.65, 0.25, 0);
      addArrowSegment(root, scatterZone, sunsetEnd, 0.046, atmosphereDensity > 1.2 ? 0xef4444 : 0xf97316);
      spawnArrowTrack(root, tracks, [scatterZone, sunsetEnd], 0xef4444, { count: 2, scale: 0.94, speedFactor: 0.85 });

      const lDay = createLabelSprite('বিক্ষিপ্ত নীল আলো (I ∝ 1/λ⁴ → দিনের আকাশ নীল)', {
        color: '#7dd3fc',
        border: 'rgba(56,189,248,0.85)',
        scale: 0.34,
      });
      lDay.position.set(0.0, 2.55, 0.15);
      root.add(lDay);

      const lSunset = createLabelSprite(`অবশিষ্ট লাল-কমলা রশ্মি (বায়ুপথ ${atmosphereDensity.toFixed(1)}× → সূর্যাস্ত লাল)`, {
        color: '#fca5a5',
        border: 'rgba(248,113,113,0.85)',
        scale: 0.34,
      });
      lSunset.position.set(2.9, -0.82, 0.15);
      root.add(lSunset);
    }

    // =========================================================
    // 4. RESOLVING POWER & RAYLEIGH CRITERION
    // =========================================================
    else if (mode === 'resolving-power') {
      const lensX = -0.35;
      const scrX = 4.15;
      const apR = 0.65 + (apertureDCm - 10) * 0.025;
      const starSepY = 0.55 * sepFactor;

      // Objective Circular Lens with adjustable aperture D
      const steps = 14;
      const pts = [];
      for (let i = 0; i <= steps; i++) {
        const r = (i / steps) * apR;
        const t = r / apR;
        const hx = 0.22 * (1 - t * t) + 0.04 * t * t;
        pts.push(new THREE.Vector2(r, hx));
      }
      for (let i = steps; i >= 0; i--) {
        const r = (i / steps) * apR;
        const t = r / apR;
        const hx = 0.22 * (1 - t * t) + 0.04 * t * t;
        pts.push(new THREE.Vector2(r, -hx));
      }
      const lGeom = new THREE.LatheGeometry(pts, 40);
      lGeom.rotateZ(Math.PI / 2);
      const lens = new THREE.Mesh(lGeom, createPrismGlassMaterial(isSoftwareGl, 0x38bdf8, 1.52));
      lens.position.set(lensX, 0, 0);
      root.add(lens);

      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(apR, 0.045, 12, 44),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.88 })
      );
      rim.rotation.y = Math.PI / 2;
      rim.position.set(lensX, 0, 0);
      root.add(rim);

      // Focal screen
      const scr = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 3.2, 2.4),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, transparent: true, opacity: 0.86 })
      );
      scr.position.set(scrX, 0, 0);
      root.add(scr);
      const scrEdges = new THREE.LineSegments(
        new THREE.EdgesGeometry(scr.geometry),
        new THREE.LineBasicMaterial({ color: 0x38bdf8, toneMapped: false, fog: false })
      );
      scrEdges.position.copy(scr.position);
      root.add(scrEdges);

      // Two Star sources + Two Airy focal spots on screen!
      const starPairs = [
        { ySrc: starSepY * 0.5, yImg: -starSepY * 0.45, color: 0xfacc15 },
        { ySrc: -starSepY * 0.5, yImg: starSepY * 0.45, color: 0x4ade80 },
      ];

      starPairs.forEach((sp, idx) => {
        const pStar = new THREE.Vector3(-4.5, sp.ySrc, 0);
        const pHitTop = new THREE.Vector3(lensX, apR * 0.65, 0);
        const pHitBot = new THREE.Vector3(lensX, -apR * 0.65, 0);
        const pImg = new THREE.Vector3(scrX - 0.06, sp.yImg, 0);

        addArrowSegment(root, pStar, pHitTop, 0.028, sp.color);
        addArrowSegment(root, pHitTop, pImg, 0.028, sp.color);
        addArrowSegment(root, pStar, pHitBot, 0.028, sp.color);
        addArrowSegment(root, pHitBot, pImg, 0.028, sp.color);

        const airySpot = createHitGlowSpot(sp.color, Math.max(0.12, 0.24 - apertureDCm * 0.002));
        airySpot.position.copy(pImg);
        root.add(airySpot);

        spawnArrowTrack(root, tracks, [pStar, pHitTop, pImg], sp.color, { count: 1, scale: 0.88, speedFactor: 0.85, phaseBase: idx * 0.3 });
      });

      const statusText =
        sepFactor < 0.95
          ? 'অবিশ্লেষিত (দুটি বিম্ব মিশে গেছে!)'
          : sepFactor <= 1.15
            ? 'র‍্যালে সীমা (সবেমাত্র পৃথকযোগ্য θ = 1.22λ/D)'
            : 'স্পষ্ট বিশ্লেষিত (দুটি নক্ষত্র সম্পূর্ণ পৃথক)';
      const lStatus = createLabelSprite(statusText, {
        color: sepFactor < 0.95 ? '#fda4af' : '#86efac',
        border: sepFactor < 0.95 ? 'rgba(251,113,133,0.85)' : 'rgba(74,222,128,0.85)',
        scale: 0.34,
      });
      lStatus.position.set(scrX - 0.9, 1.95, 0.15);
      root.add(lStatus);

      const lD = createLabelSprite(`অভিলক্ষ্য ব্যাস D = ${apertureDCm} cm`, { color: '#7dd3fc', border: 'rgba(56,189,248,0.8)', scale: 0.33 });
      lD.position.set(lensX, apR + 0.55, 0.15);
      root.add(lD);
    }

    animRef.current.tracks = tracks;
  }, [mode, dropImpactDeg, secImpactDeg, primRed, primViolet, secRed, secViolet, atmosphereDensity, apertureDCm, sepFactor, isDark]);

  // SVG Rayleigh Airy intensity profile for Resolving Power mode
  const airySvg = useMemo(() => {
    const W = 320;
    const H = 110;
    const deltaX = 34 * sepFactor;
    const c1 = W / 2 - deltaX / 2;
    const c2 = W / 2 + deltaX / 2;
    const sincSq = (dx) => {
      const x = dx * 0.095;
      if (Math.abs(x) < 1e-4) return 1;
      const s = Math.sin(x) / x;
      return s * s;
    };
    let path1 = '';
    let path2 = '';
    let pathSum = '';
    for (let px = 16; px <= W - 16; px += 3) {
      const y1 = sincSq(px - c1);
      const y2 = sincSq(px - c2);
      const ys = Math.min(1.35, y1 + y2);
      const sy = (v) => (H - 16 - v * 62).toFixed(1);
      const cmd = px === 16 ? 'M' : 'L';
      path1 += `${cmd} ${px} ${sy(y1)} `;
      path2 += `${cmd} ${px} ${sy(y2)} `;
      pathSum += `${cmd} ${px} ${sy(ys)} `;
    }
    return { W, H, path1, path2, pathSum };
  }, [sepFactor]);

  if (activeTab === 'formula') {
    return (
      <div className="space-y-4">
        <div className="glass-card rounded-2xl p-4 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">রংধনু, র‍্যালে বিক্ষেপণ ও বিশ্লেষণ ক্ষমতার সূত্র</h2>
          <FormulaRenderer latex="\phi_{\text{primary}} = 4r - 2i \; (\approx 40^\circ\text{–}42^\circ) \qquad \phi_{\text{secondary}} = 180^\circ + 2i - 6r \; (\approx 50^\circ\text{–}53^\circ)" />
          <FormulaRenderer latex="I_{\text{scatter}} \propto \frac{1}{\lambda^4} \qquad \theta_{\min} = \frac{1.22\lambda}{D}, \quad \text{RP}_{\text{tele}} = \frac{D}{1.22\lambda}, \quad \text{RP}_{\text{micro}} = \frac{2\mu\sin\theta}{1.22\lambda}" />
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
          {RAINBOW_MCQS.map((item, idx) => (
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
      why: 'বৃষ্টির পর বাতাসে ভাসমান জলকণায় সূর্যালোক প্রবেশ করে বিচ্ছুরণ ও অভ্যন্তরীণ প্রতিফলন ঘটায়: ১ বার প্রতিফলনে ৪০°–৪২° কোণে উজ্জ্বল প্রাথমিক রংধনু (বাইরে লাল) এবং ২ বার প্রতিফলনে ৫০°–৫৩° কোণে ম্লান গৌণ রংধনু (বাইরে বেগুনি) গঠিত হয়। অন্যদিকে সূক্ষ্ম বায়ু অণু দ্বারা নীল আলো বেশি বিক্ষিপ্ত (I ∝ 1/λ⁴) হওয়ায় আকাশ নীল ও সূর্যাস্ত লাল দেখায়। আর আলোক যন্ত্রে শুধু বিবর্ধন বাড়ালেই স্পষ্ট দেখা যায় না, বরং অভিলক্ষ্যের ব্যাস D বড় হতে হয় যাতে র‍্যালির শর্তানুযায়ী দুটি নিকটবর্তী বিন্দুর অপবর্তন বিন্দু পৃথক করা যায়।',
      practical: 'ল্যাবরেটরিতে একটি কাচের ফ্লাস্কে পানি ভরে সাদা টর্চের আলো ফেললে পেছনের দেয়ালে বা মেঝেতে ৪০°–৪২° কোণে কৃত্রিম রংধনুর বলয় তৈরি হয়। এছাড়া পানিতে কয়েক ফোঁটা দুধ মিশিয়ে টর্চের আলো ফেললে পাশ থেকে নীল আভা (র‍্যালে/টিন্ডাল বিক্ষেপণ) ও সোজা বিপরীতে লালচে আভা দেখা যায়।',
      application: 'রংধনু বিশ্লেষণ ও বায়ুমণ্ডলীয় অপটিক্স আবহাওয়া বিজ্ঞানে, র‍্যালে বিক্ষেপণ লেজার ও ফাইবার অপটিক্সের ক্ষয় পরিমাপে এবং র‍্যালের বিশ্লেষণ ক্ষমতা জ্যোতির্বিদ্যার মহা-দূরবীক্ষণ (JWST/VLT) ও ইলেকট্রন-মাইক্রোস্কোপ নকশায় মূল ভিত্তি হিসেবে ব্যবহৃত হয়।',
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

      <StickyCanvasShell title="3D রংধনু, র‍্যালে বিক্ষেপণ ও আলোক যন্ত্রের বিশ্লেষণ ক্ষমতা">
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
          {mode === 'primary-rainbow' && (
            <>
              <div className="rounded-xl bg-rose-500/10 p-2"><div className="text-[10.5px] text-rose-800 dark:text-rose-300">লাল নির্গমন কোণ</div><div className="text-sm font-bold">{primRed.phiDeg.toFixed(1)}°</div></div>
              <div className="rounded-xl bg-purple-500/10 p-2"><div className="text-[10.5px] text-purple-800 dark:text-purple-300">বেগুনি নির্গমন কোণ</div><div className="text-sm font-bold">{primViolet.phiDeg.toFixed(1)}°</div></div>
              <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300">অভ্যন্তরীণ প্রতিফলন</div><div className="text-sm font-bold">১ বার</div></div>
              <div className="rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300">বর্ণের ক্রম</div><div className="text-sm font-bold">বাইরে লাল</div></div>
            </>
          )}
          {mode === 'secondary-rainbow' && (
            <>
              <div className="rounded-xl bg-rose-500/10 p-2"><div className="text-[10.5px] text-rose-800 dark:text-rose-300">লাল নির্গমন কোণ</div><div className="text-sm font-bold">{secRed.phiDeg.toFixed(1)}°</div></div>
              <div className="rounded-xl bg-purple-500/10 p-2"><div className="text-[10.5px] text-purple-800 dark:text-purple-300">বেগুনি নির্গমন কোণ</div><div className="text-sm font-bold">{secViolet.phiDeg.toFixed(1)}°</div></div>
              <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">অভ্যন্তরীণ প্রতিফলন</div><div className="text-sm font-bold">২ বার</div></div>
              <div className="rounded-xl bg-indigo-500/10 p-2"><div className="text-[10.5px] text-indigo-800 dark:text-indigo-300">বর্ণের ক্রম</div><div className="text-sm font-bold">বাইরে বেগুনি</div></div>
            </>
          )}
          {mode === 'rayleigh-scattering' && (
            <>
              <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300"><RichMathText text="নীল বনাম লাল (I_b/I_r)" /></div><div className="text-sm font-bold">{rayleighRatio.toFixed(2)}×</div></div>
              <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">বায়ুমণ্ডলীয় পথ</div><div className="text-sm font-bold">{atmosphereDensity.toFixed(1)}×</div></div>
              <div className="rounded-xl bg-indigo-500/10 p-2"><div className="text-[10.5px] text-indigo-800 dark:text-indigo-300">দিনের আকাশ</div><div className="text-sm font-bold">নীল</div></div>
              <div className="rounded-xl bg-rose-500/10 p-2"><div className="text-[10.5px] text-rose-800 dark:text-rose-300">সূর্যাস্তের দিগন্ত</div><div className="text-sm font-bold">লাল-কমলা</div></div>
            </>
          )}
          {mode === 'resolving-power' && (
            <>
              <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300"><RichMathText text="র‍্যালে সীমা (θ_min)" /></div><div className="text-sm font-bold">{thetaMinMicroRad.toFixed(2)} μrad</div></div>
              <div className="rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300">বিশ্লেষণ ক্ষমতা (RP)</div><div className="text-sm font-bold">{(resolvingPower / 1000).toFixed(0)}k rad⁻¹</div></div>
              <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">নক্ষত্র ব্যবধান</div><div className="text-sm font-bold">{currentSepMicroRad.toFixed(2)} μrad</div></div>
              <div className="rounded-xl bg-indigo-500/10 p-2"><div className="text-[10.5px] text-indigo-800 dark:text-indigo-300">অবস্থা</div><div className="text-sm font-bold">{sepFactor < 0.95 ? 'অস্পষ্ট' : 'বিশ্লেষিত'}</div></div>
            </>
          )}
        </div>
      </StickyCanvasShell>

      {mode === 'resolving-power' && (
        <div className="glass-card rounded-2xl p-3.5 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold">
            <span>এয়ারি ডিস্ক (Airy Disk) তীব্রতা ও র‍্যালে শর্ত লেখচিত্র</span>
            <span className={`rounded-md px-2 py-0.5 ${sepFactor < 0.95 ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300' : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'}`}>
              <RichMathText text={`θ / θ_min = ${sepFactor.toFixed(2)}`} />
            </span>
          </div>
          <svg viewBox={`0 0 ${airySvg.W} ${airySvg.H}`} className="w-full rounded-xl bg-slate-900/95">
            <line x1="12" y1={airySvg.H - 16} x2={airySvg.W - 12} y2={airySvg.H - 16} stroke="#475569" strokeWidth="1" />
            <path d={airySvg.path1} fill="none" stroke="#facc15" strokeWidth="1.4" strokeDasharray="4 3" />
            <path d={airySvg.path2} fill="none" stroke="#4ade80" strokeWidth="1.4" strokeDasharray="4 3" />
            <path d={airySvg.pathSum} fill="none" stroke="#38bdf8" strokeWidth="2.4" />
          </svg>
        </div>
      )}

      <div className="glass-card rounded-2xl p-3.5 space-y-3">
        {mode === 'primary-rainbow' && (
          <label className="block text-xs font-bold">বৃষ্টিকণায় আপতন কোণ i: {dropImpactDeg.toFixed(1)}° (সর্বোচ্চ উজ্জ্বলতা ≈ ৫৯.৪°)
            <input type="range" min={35} max={78} step={0.2} value={dropImpactDeg} onChange={(e) => setDropImpactDeg(Number(e.target.value))} className="w-full accent-sky-600" />
          </label>
        )}

        {mode === 'secondary-rainbow' && (
          <label className="block text-xs font-bold">গৌণ রংধনুর আপতন কোণ i: {secImpactDeg.toFixed(1)}° (সর্বোচ্চ ≈ ৭১.৮°)
            <input type="range" min={55} max={84} step={0.2} value={secImpactDeg} onChange={(e) => setSecImpactDeg(Number(e.target.value))} className="w-full accent-purple-600" />
          </label>
        )}

        {mode === 'rayleigh-scattering' && (
          <label className="block text-xs font-bold">বায়ুমণ্ডলীয় পথের দৈর্ঘ্য: {atmosphereDensity.toFixed(1)}× ({atmosphereDensity > 1.3 ? 'সন্ধ্যা/সূর্যাস্ত' : 'মধ্যাহ্ন'})
            <input type="range" min={1.0} max={2.5} step={0.1} value={atmosphereDensity} onChange={(e) => setAtmosphereDensity(Number(e.target.value))} className="w-full accent-amber-500" />
          </label>
        )}

        {mode === 'resolving-power' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs font-bold">
            <label>অভিলক্ষ্যের ব্যাস D: {apertureDCm} cm
              <input type="range" min={5} max={45} step={1} value={apertureDCm} onChange={(e) => setApertureDCm(Number(e.target.value))} className="w-full accent-sky-600" />
            </label>
            <label>তরঙ্গদৈর্ঘ্য λ: {lambdaNm} nm
              <input type="range" min={400} max={680} step={10} value={lambdaNm} onChange={(e) => setLambdaNm(Number(e.target.value))} className="w-full accent-purple-600" />
            </label>
            <label><RichMathText text={`কৌণিক ব্যবধান (θ / θ_min): ${sepFactor.toFixed(2)}×`} />
              <input type="range" min={0.45} max={2.0} step={0.05} value={sepFactor} onChange={(e) => setSepFactor(Number(e.target.value))} className="w-full accent-emerald-600" />
            </label>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            setDropImpactDeg(59.4);
            setSecImpactDeg(71.8);
            setAtmosphereDensity(1.0);
            setApertureDCm(20);
            setSepFactor(1.15);
            setLambdaNm(550);
          }}
          className="glass-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold"
        >
          <RotateCcw className="h-3.5 w-3.5" /> রিসেট
        </button>
      </div>
    </div>
  );
}
