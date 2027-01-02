import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CheckCircle2, Pause, Play, RotateCcw } from 'lucide-react';
import { FormulaRenderer } from '../../components/FormulaRenderer';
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
  { id: 'displacement', label: 'স্থানচ্যুতি পদ্ধতি (D²−d²)/4D' },
  { id: 'newton', label: 'নিউটনের সূত্র (xy = f²)' },
  { id: 'practical-graph', label: 'ব্যবহারিক ১/u বনাম ১/v লেখ' },
];

const WORKED_EXAMPLES = [
  {
    title: 'স্থানচ্যুতি পদ্ধতিতে উত্তল লেন্সের ফোকাস দূরত্ব ও বস্তুর প্রকৃত আকার',
    problem: 'একটি বস্তু ও পর্দার মধ্যবর্তী দূরত্ব D = 100 cm। এদের মাঝে একটি উত্তল লেন্সকে d = 40 cm দূরত্বে দুটি অবস্থানে রাখলে পর্দায় যথাক্রমে 9 cm ও 4 cm দীর্ঘ স্পষ্ট বিম্ব পাওয়া যায়। লেন্সের ফোকাস দূরত্ব ও বস্তুর প্রকৃত দৈর্ঘ্য কত?',
    latex: 'f = \\frac{D^2 - d^2}{4D} = \\frac{100^2 - 40^2}{4 \\times 100} = \\frac{8400}{400} = 21\\text{ cm}, \\qquad O = \\sqrt{I_1 I_2} = \\sqrt{9 \\times 4} = 6\\text{ cm}',
    steps: [
      'স্থানচ্যুতি সূত্র: f = (D² − d²) / (4D) = (10000 − 1600) / 400 = 8400 / 400 = 21 cm।',
      'অনুবন্ধী ফোকাসের শর্তানুযায়ী I₁ = (v₁/u₁)O এবং I₂ = (u₁/v₁)O।',
      'গুণ করলে O² = I₁ I₂ ⇒ বস্তুর প্রকৃত দৈর্ঘ্য O = √(9 × 4) = 6 cm।',
    ],
    ans: 'f = 21 cm, বস্তুর দৈর্ঘ্য O = 6 cm',
  },
  {
    title: 'নিউটনের সূত্র (xy = f²) থেকে ফোকাস দূরত্ব নির্ণয়',
    problem: 'একটি উত্তল লেন্সের প্রথম ফোকাস থেকে বস্তুর দূরত্ব 9 cm এবং দ্বিতীয় ফোকাস থেকে বাস্তব প্রতিবিম্বের দূরত্ব 25 cm হলে লেন্সের ফোকাস দূরত্ব ও বিবর্ধন কত?',
    latex: 'f = \\sqrt{xy} = \\sqrt{9 \\times 25} = 15\\text{ cm}, \\qquad m = -\\frac{f}{x} = -\\frac{15}{9} = -1.67',
    steps: [
      'নিউটনের সূত্র xy = f² ⇒ f² = 9 × 25 = 225 ⇒ f = 15 cm।',
      'মোট বস্তু দূরত্ব u = f + x = 15 + 9 = 24 cm এবং v = f + y = 15 + 25 = 40 cm।',
      'বিবর্ধন m = −v/u = −40/24 = −5/3 = −1.67 (বাস্তব ও উল্টো)।',
    ],
    ans: 'f = 15 cm, m = −1.67',
  },
  {
    title: '১/u বনাম ১/v লেখচিত্রের ছেদবিন্দু থেকে ফোকাস দূরত্ব',
    problem: 'একটি উত্তল লেন্সের ব্যবহারিক পরীক্ষায় 1/u বনাম 1/v সরলরেখাটি উভয় অক্ষকে 0.05 cm⁻¹ বিন্দুতে ছেদ করে। লেন্সটির ফোকাস দূরত্ব ও ক্ষমতা কত?',
    latex: '\\frac{1}{f} = 0.05\\text{ cm}^{-1} \\implies f = 20\\text{ cm}, \\qquad P = \\frac{100}{20} = +5.0\\text{ D}',
    steps: [
      '1/u + 1/v = 1/f সমীকরণে 1/u = 0 বসালে y-অক্ষের ছেদক 1/v = 1/f = 0.05 cm⁻¹।',
      'অতএব ফোকাস দূরত্ব f = 1 / 0.05 = +20 cm = +0.20 m।',
      'লেন্সের ক্ষমতা P = 1 / 0.20 = +5.0 D।',
    ],
    ans: 'f = +20 cm, P = +5.0 D',
  },
];

const NEWTON_MCQS = [
  {
    q: 'বস্তু ও পর্দার মধ্যে স্থির দূরত্ব D-তে রেখে একটি উত্তল লেন্সের দুটি অবস্থানে পর্দায় বাস্তব বিম্ব পাওয়ার ন্যূনতম শর্ত কী?',
    opts: ['D ≥ f', 'D ≥ 2f', 'D ≥ 4f', 'D = d'],
    ans: 2,
    exp: 'd = √(D² − 4fD) বাস্তব হওয়ার জন্য D² − 4fD ≥ 0, অর্থাৎ D ≥ 4f হতে হবে।',
  },
  {
    q: 'স্থানচ্যুতি পদ্ধতিতে পর্দায় গঠিত বিবর্ধিত ও খর্বিত বিম্বের দৈর্ঘ্য যথাক্রমে I₁ ও I₂ হলে বস্তুর প্রকৃত দৈর্ঘ্য কত?',
    opts: ['(I₁ + I₂)/2', '√(I₁ I₂)', 'I₁ / I₂', 'I₁ − I₂'],
    ans: 1,
    exp: 'অনুবন্ধী ফোকাসের কারণে m₁ × m₂ = (v₁/u₁)(u₁/v₁) = 1, ফলে O = √(I₁ I₂)।',
  },
  {
    q: 'নিউটনের লেন্স সূত্র xy = f² তে x এবং y কী নির্দেশ করে?',
    opts: ['লেন্সের আলোক কেন্দ্র থেকে দূরত্ব', 'প্রধান ফোকাসদ্বয় থেকে বস্তু ও বিম্বের দূরত্ব', 'বক্রতার ব্যাসার্ধ', 'নলের দৈর্ঘ্য'],
    ans: 1,
    exp: 'x = u − f (প্রথম ফোকাস থেকে বস্তুর দূরত্ব) এবং y = v − f (দ্বিতীয় ফোকাস থেকে বিম্বের দূরত্ব)।',
  },
  {
    q: 'ব্যবহারিক লেন্স পরীক্ষায় 1/u বনাম 1/v লেখচিত্রের প্রকৃতি ও ঢাল কেমন?',
    opts: ['অধিবৃত্ত, ঢাল +1', 'সরলরেখা, ঢাল −1', 'বৃত্ত', 'সরলরেখা, ঢাল +2'],
    ans: 1,
    exp: '1/v = −(1/u) + 1/f সমীকরণটি y = mx + c সরলরেখার মতো, যার ঢাল m = −1 এবং ছেদক 1/f।',
  },
  {
    q: 'যদি D = 100 cm এবং লেন্সের দুটি অবস্থানের দূরত্ব d = 0 হয় (একই অবস্থানে একটিই বিম্ব), তবে f কত?',
    opts: ['50 cm', '25 cm', '100 cm', '20 cm'],
    ans: 1,
    exp: 'd = 0 হলে D = 4f ⇒ f = D/4 = 100/4 = 25 cm।',
  },
];

function createBenchLens(xPos, radius, isSoftwareGl, rimColor = 0x38bdf8, ghost = false) {
  const g = new THREE.Group();
  g.position.set(xPos, 0, 0);

  const steps = 16;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const r = (i / steps) * radius;
    const t = r / radius;
    const hx = 0.24 * (1 - t * t) + 0.05 * t * t;
    pts.push(new THREE.Vector2(r, hx));
  }
  for (let i = steps; i >= 0; i--) {
    const r = (i / steps) * radius;
    const t = r / radius;
    const hx = 0.24 * (1 - t * t) + 0.05 * t * t;
    pts.push(new THREE.Vector2(r, -hx));
  }
  const geom = new THREE.LatheGeometry(pts, 36);
  geom.rotateZ(Math.PI / 2);
  const mat = createPrismGlassMaterial(isSoftwareGl, rimColor, 1.52);
  if (ghost) mat.opacity = 0.16;
  const mesh = new THREE.Mesh(geom, mat);
  g.add(mesh);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(radius, 0.044, 12, 42),
    new THREE.MeshStandardMaterial({
      color: rimColor,
      roughness: 0.25,
      metalness: 0.85,
      transparent: ghost,
      opacity: ghost ? 0.55 : 1,
    })
  );
  rim.rotation.y = Math.PI / 2;
  g.add(rim);

  const standMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.36,
    metalness: 0.78,
    transparent: ghost,
    opacity: ghost ? 0.45 : 1,
  });
  const stemH = Math.max(0.18, 2.02 - radius);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, stemH, 12), standMat);
  stem.position.y = -radius - stemH / 2;
  g.add(stem);

  const slider = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.92), standMat);
  slider.position.y = -2.02;
  g.add(slider);

  return g;
}

function PracticalGraphCard({ fCm, uCm, vCm }) {
  const invF = 1 / fCm;
  const maxInv = invF * 1.45;
  const invU = 1 / uCm;
  const invV = Number.isFinite(vCm) ? 1 / vCm : 0;

  const w = 320;
  const h = 200;
  const padL = 42;
  const padR = 18;
  const padT = 18;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const toX = (val) => padL + (val / maxInv) * plotW;
  const toY = (val) => padT + plotH - (val / maxInv) * plotH;

  const pIntX = toX(invF);
  const pIntY = toY(invF);
  const curX = Math.min(w - padR, Math.max(padL, toX(invU)));
  const curY = Math.min(padT + plotH, Math.max(padT, toY(invV)));

  return (
    <div className="glass-card rounded-2xl p-3.5 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-bold text-slate-900 dark:text-white">
          ব্যবহারিক ১/u বনাম ১/v সরলরেখা লেখচিত্র (ছেদবিন্দু = ১/f = {invF.toFixed(3)} cm⁻¹)
        </h3>
        <span className="rounded-lg bg-sky-500/15 px-2 py-0.5 text-[11px] font-bold text-sky-700 dark:text-sky-300">
          ঢাল = −1
        </span>
      </div>
      <div className="flex justify-center overflow-x-auto">
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full max-w-[440px] rounded-xl bg-slate-950/90 border border-slate-800">
          {/* Axes */}
          <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#64748b" strokeWidth="1.5" />
          <line x1={padL} y1={padT + plotH} x2={w - padR} y2={padT + plotH} stroke="#64748b" strokeWidth="1.5" />
          {/* 1/u + 1/v = 1/f straight line */}
          <line x1={padL} y1={pIntY} x2={pIntX} y2={padT + plotH} stroke="#38bdf8" strokeWidth="2.5" />
          {/* Intercept dots */}
          <circle cx={padL} cy={pIntY} r="4" fill="#fbbf24" />
          <circle cx={pIntX} cy={padT + plotH} r="4" fill="#fbbf24" />
          {/* Active point guides */}
          {invV >= 0 && (
            <>
              <line x1={curX} y1={padT + plotH} x2={curX} y2={curY} stroke="#4ade80" strokeDasharray="3 3" strokeWidth="1.2" />
              <line x1={padL} y1={curY} x2={curX} y2={curY} stroke="#4ade80" strokeDasharray="3 3" strokeWidth="1.2" />
              <circle cx={curX} cy={curY} r="5.5" fill="#4ade80" stroke="#ffffff" strokeWidth="1.5" />
            </>
          )}
          <text x={w / 2} y={h - 8} fill="#cbd5e1" fontSize="11" textAnchor="middle" fontWeight="bold">
            1/u (cm⁻¹)
          </text>
          <text x="14" y={h / 2} fill="#cbd5e1" fontSize="11" textAnchor="middle" fontWeight="bold" transform={`rotate(-90 14 ${h / 2})`}>
            1/v (cm⁻¹)
          </text>
          <text x={padL + 6} y={pIntY + 3} fill="#fde047" fontSize="10" fontWeight="bold">
            1/f = {invF.toFixed(3)}
          </text>
          <text x={pIntX} y={padT + plotH - 8} fill="#fde047" fontSize="10" textAnchor="middle" fontWeight="bold">
            1/f
          </text>
        </svg>
      </div>
    </div>
  );
}

export function OpticsNewtonDisplacement3DLab({ activeTab = 'simulation' }) {
  const isDark = useIsDarkMode();
  const [mode, setMode] = useState('displacement');

  // Displacement method parameters
  const [distDCm, setDistDCm] = useState(100);
  const [fCm, setFCm] = useState(21);
  const [posIndex, setPosIndex] = useState(1); // 1 (magnified), 2 (diminished)

  // Newton xy = f^2 parameters
  const [xNewtonCm, setXNewtonCm] = useState(12);

  // Practical 1/u vs 1/v parameters
  const [uGraphCm, setUGraphCm] = useState(35);

  const [playing, setPlaying] = useState(true);
  const [mcqPicks, setMcqPicks] = useState({});

  const mountRef = useRef(null);
  const threeRef = useRef(null);
  const animRef = useRef({ progress: 0, playing: true, tracks: [] });

  useEffect(() => {
    animRef.current.playing = playing;
  }, [playing]);

  // Physics computations
  const dispPossible = distDCm > 4 * fCm + 0.1;
  const dispGapD = dispPossible ? Math.sqrt(distDCm * distDCm - 4 * fCm * distDCm) : 0;
  const u1Disp = (distDCm - dispGapD) / 2;
  const v1Disp = (distDCm + dispGapD) / 2;
  const uActiveDisp = posIndex === 1 ? u1Disp : v1Disp;
  const vActiveDisp = posIndex === 1 ? v1Disp : u1Disp;
  const objHeightCm = 6.0;
  const img1Height = dispPossible ? objHeightCm * (v1Disp / u1Disp) : 0;
  const img2Height = dispPossible ? objHeightCm * (u1Disp / v1Disp) : 0;

  // Newton's formula xy = f^2
  const yNewtonCm = (fCm * fCm) / Math.max(2, xNewtonCm);
  const uNewtonCm = fCm + xNewtonCm;
  const vNewtonCm = fCm + yNewtonCm;

  // Practical 1/u vs 1/v
  const vGraphDenom = 1 / fCm - 1 / Math.max(2, uGraphCm);
  const vGraphCm = Math.abs(vGraphDenom) < 1e-4 ? Infinity : 1 / vGraphDenom;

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
    camera.position.set(0.2, 2.0, 11.8);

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

  // Build 3D Optical Bench Scene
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
    // MODE 1: DISPLACEMENT METHOD (স্থানচ্যুতি পদ্ধতি)
    // =========================================================
    if (mode === 'displacement') {
      const worldSpan = 8.4 * (distDCm / 120);
      const objX = -worldSpan / 2;
      const scrX = worldSpan / 2;

      // Glowing Fixed Object Pin on left
      const hObj = 0.78;
      const objTop = new THREE.Vector3(objX, hObj, 0);
      addArrowSegment(root, new THREE.Vector3(objX, 0, 0), objTop, 0.056, C.emergent);
      const lObj = createLabelSprite('বস্তু O', { color: '#86efac', border: 'rgba(74,222,128,0.8)', scale: 0.34 });
      lObj.position.set(objX, hObj + 0.38, 0.15);
      root.add(lObj);

      // Fixed Screen on right
      const scrMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 3.6, 2.2),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.65, metalness: 0.25 })
      );
      scrMesh.position.set(scrX + 0.08, 0, 0);
      root.add(scrMesh);
      const scrEdges = new THREE.LineSegments(
        new THREE.EdgesGeometry(scrMesh.geometry),
        new THREE.LineBasicMaterial({ color: 0x38bdf8, toneMapped: false, fog: false })
      );
      scrEdges.position.copy(scrMesh.position);
      root.add(scrEdges);

      const lScr = createLabelSprite(`পর্দা (D = ${distDCm} cm)`, { color: '#bae6fd', border: 'rgba(56,189,248,0.8)', scale: 0.34 });
      lScr.position.set(scrX, 2.15, 0.15);
      root.add(lScr);

      if (dispPossible) {
        const l1X = objX + (u1Disp / distDCm) * worldSpan;
        const l2X = objX + (v1Disp / distDCm) * worldSpan;
        const activeX = posIndex === 1 ? l1X : l2X;
        const ghostX = posIndex === 1 ? l2X : l1X;

        root.add(createBenchLens(activeX, 1.55, isSoftwareGl, 0x38bdf8, false));
        root.add(createBenchLens(ghostX, 1.55, isSoftwareGl, 0x818cf8, true));

        // Displacement distance bracket d between the two lens mounts!
        addArrowSegment(root, new THREE.Vector3(l1X, -1.68, 0.2), new THREE.Vector3(l2X, -1.68, 0.2), 0.025, 0xfacc15);
        const lGap = createLabelSprite(`স্থানচ্যুতি d = ${dispGapD.toFixed(1)} cm`, { color: '#fde047', border: 'rgba(250,204,21,0.85)', scale: 0.34 });
        lGap.position.set((l1X + l2X) / 2, -1.35, 0.35);
        root.add(lGap);

        // Inverted sharp image on the screen!
        const hImg = THREE.MathUtils.clamp(-(vActiveDisp / uActiveDisp) * hObj, -1.65, -0.25);
        const imgTop = new THREE.Vector3(scrX, hImg, 0);
        addArrowSegment(root, new THREE.Vector3(scrX, 0, 0), imgTop, 0.056, C.danger);
        const lImg = createLabelSprite(posIndex === 1 ? `বিবর্ধিত I₁ = ${img1Height.toFixed(1)} cm` : `খর্বিত I₂ = ${img2Height.toFixed(1)} cm`, {
          color: '#fda4af',
          border: 'rgba(251,113,133,0.85)',
          scale: 0.34,
        });
        lImg.position.set(scrX - 0.15, hImg - 0.36, 0.2);
        root.add(lImg);

        // Ray traces through active lens to screen
        const pLensTop = new THREE.Vector3(activeX, hObj, 0);
        const pLensCen = new THREE.Vector3(activeX, 0, 0);
        addArrowSegment(root, objTop, pLensTop, 0.036, C.incident);
        addArrowSegment(root, pLensTop, imgTop, 0.036, C.incident);
        addArrowSegment(root, objTop, pLensCen, 0.036, C.refracted);
        addArrowSegment(root, pLensCen, imgTop, 0.036, C.refracted);

        spawnArrowTrack(root, tracks, [objTop, pLensTop, imgTop], C.incident, { count: 2, scale: 0.92, speedFactor: 0.84 });
        spawnArrowTrack(root, tracks, [objTop, pLensCen, imgTop], C.refracted, { count: 1, scale: 0.88, speedFactor: 0.84, phaseBase: 0.35 });
      } else {
        // D <= 4f impossible warning!
        root.add(createBenchLens(0, 1.55, isSoftwareGl, 0xfb7185, false));
        const lWarn = createLabelSprite(`D ≤ 4f (${4 * fCm} cm)! পর্দায় বিম্ব হবে না`, {
          color: '#fecdd3',
          border: 'rgba(251,113,133,0.9)',
          scale: 0.38,
        });
        lWarn.position.set(0, 1.98, 0.2);
        root.add(lWarn);
      }
    }

    // =========================================================
    // MODE 2: NEWTON'S LENS FORMULA (xy = f²)
    // =========================================================
    else if (mode === 'newton') {
      const fVis = 1.45;
      const lensX = 0;
      root.add(createBenchLens(lensX, 1.62, isSoftwareGl, 0x38bdf8, false));

      const f1X = -fVis;
      const f2X = fVis;
      [-1, 1].forEach((s) => {
        const dot = createHitGlowSpot(0xfacc15, 0.13);
        dot.position.set(s * fVis, 0, 0.02);
        root.add(dot);
      });
      const lf1 = createLabelSprite('F₁', { color: '#fde047', scale: 0.32 });
      lf1.position.set(f1X, -0.38, 0.15);
      root.add(lf1);
      const lf2 = createLabelSprite('F₂', { color: '#fde047', scale: 0.32 });
      lf2.position.set(f2X, -0.38, 0.15);
      root.add(lf2);

      const xVis = THREE.MathUtils.clamp((xNewtonCm / fCm) * fVis, 0.35, 3.6);
      const yVis = THREE.MathUtils.clamp((fVis * fVis) / xVis, 0.35, 3.9);
      const objX = f1X - xVis;
      const imgX = f2X + yVis;

      const hObj = 0.95;
      const hImg = THREE.MathUtils.clamp(-(fVis / xVis) * hObj, -2.0, -0.25);

      const objTop = new THREE.Vector3(objX, hObj, 0);
      const imgTop = new THREE.Vector3(imgX, hImg, 0);
      const pLensTop = new THREE.Vector3(lensX, hObj, 0);
      const pLensBot = new THREE.Vector3(lensX, hImg, 0);

      addArrowSegment(root, new THREE.Vector3(objX, 0, 0), objTop, 0.056, C.emergent);
      addArrowSegment(root, new THREE.Vector3(imgX, 0, 0), imgTop, 0.056, C.danger);

      // Newton's two classic focal rays!
      addArrowSegment(root, objTop, pLensTop, 0.036, C.incident);
      addArrowSegment(root, pLensTop, imgTop, 0.036, C.incident);
      addArrowSegment(root, objTop, pLensBot, 0.036, C.refracted);
      addArrowSegment(root, pLensBot, imgTop, 0.036, C.refracted);

      spawnArrowTrack(root, tracks, [objTop, pLensTop, imgTop], C.incident, { count: 2, scale: 0.92, speedFactor: 0.84 });
      spawnArrowTrack(root, tracks, [objTop, pLensBot, imgTop], C.refracted, { count: 1, scale: 0.88, speedFactor: 0.84, phaseBase: 0.35 });

      // Highlight x and y spans along bench!
      addArrowSegment(root, new THREE.Vector3(f1X, -1.35, 0.15), new THREE.Vector3(objX, -1.35, 0.15), 0.025, 0xfacc15);
      addArrowSegment(root, new THREE.Vector3(f2X, -1.35, 0.15), new THREE.Vector3(imgX, -1.35, 0.15), 0.025, 0x4ade80);

      const lx = createLabelSprite(`x = ${xNewtonCm} cm`, { color: '#fde047', border: 'rgba(250,204,21,0.85)', scale: 0.34 });
      lx.position.set((f1X + objX) / 2, -1.72, 0.25);
      root.add(lx);
      const ly = createLabelSprite(`y = ${yNewtonCm.toFixed(1)} cm`, { color: '#86efac', border: 'rgba(74,222,128,0.85)', scale: 0.34 });
      ly.position.set((f2X + imgX) / 2, -1.72, 0.25);
      root.add(ly);

      const lEq = createLabelSprite(`xy = ${(xNewtonCm * yNewtonCm).toFixed(0)} = f² (${fCm * fCm})`, { color: '#7dd3fc', border: 'rgba(56,189,248,0.85)', scale: 0.36 });
      lEq.position.set(0, 2.02, 0.15);
      root.add(lEq);
    }

    // =========================================================
    // MODE 3: PRACTICAL 1/u VS 1/v GRAPH SCENE
    // =========================================================
    else {
      const fVis = 1.45;
      root.add(createBenchLens(0, 1.6, isSoftwareGl, 0x38bdf8, false));

      const uVis = THREE.MathUtils.clamp((uGraphCm / fCm) * fVis, 0.6, 4.9);
      const objX = -uVis;
      const hObj = 0.92;
      const objTop = new THREE.Vector3(objX, hObj, 0);
      addArrowSegment(root, new THREE.Vector3(objX, 0, 0), objTop, 0.056, C.emergent);

      const lObj = createLabelSprite(`বস্তু u = ${uGraphCm} cm`, { color: '#86efac', border: 'rgba(74,222,128,0.8)', scale: 0.34 });
      lObj.position.set(objX, hObj + 0.36, 0.15);
      root.add(lObj);

      const pLensTop = new THREE.Vector3(0, hObj, 0);
      const pLensCen = new THREE.Vector3(0, 0, 0);
      addArrowSegment(root, objTop, pLensTop, 0.036, C.incident);
      addArrowSegment(root, objTop, pLensCen, 0.036, C.refracted);

      if (Number.isFinite(vGraphCm)) {
        const vVis = THREE.MathUtils.clamp((vGraphCm / fCm) * fVis, -4.8, 4.8);
        const hImg = THREE.MathUtils.clamp((-vVis / uVis) * hObj, -2.1, 2.1);
        const imgTop = new THREE.Vector3(vVis, hImg, 0);

        if (vGraphCm > 0) {
          addArrowSegment(root, pLensTop, imgTop, 0.036, C.incident);
          addArrowSegment(root, pLensCen, imgTop, 0.036, C.refracted);
          addArrowSegment(root, new THREE.Vector3(vVis, 0, 0), imgTop, 0.056, C.danger);
          spawnArrowTrack(root, tracks, [objTop, pLensTop, imgTop], C.incident, { count: 2, scale: 0.92, speedFactor: 0.85 });
          spawnArrowTrack(root, tracks, [objTop, pLensCen, imgTop], C.refracted, { count: 1, scale: 0.88, speedFactor: 0.85, phaseBase: 0.3 });
          const lImg = createLabelSprite(`বিম্ব v = ${vGraphCm.toFixed(1)} cm`, { color: '#fda4af', border: 'rgba(251,113,133,0.85)', scale: 0.34 });
          lImg.position.set(vVis, hImg - 0.36, 0.15);
          root.add(lImg);
        } else {
          const d1 = new THREE.Vector3().subVectors(pLensTop, imgTop).normalize();
          const end1 = pLensTop.clone().addScaledVector(d1, 3.6);
          addArrowSegment(root, pLensTop, end1, 0.036, C.incident);
          addDashedSegment(root, pLensTop, imgTop, C.violet);
          addDashedSegment(root, new THREE.Vector3(vVis, 0, 0), imgTop, C.violet);
          spawnArrowTrack(root, tracks, [objTop, pLensTop, end1], C.incident, { count: 2, scale: 0.92, speedFactor: 0.85 });
        }
      }
    }

    animRef.current.tracks = tracks;
  }, [mode, distDCm, fCm, posIndex, dispPossible, dispGapD, u1Disp, v1Disp, uActiveDisp, vActiveDisp, img1Height, img2Height, xNewtonCm, yNewtonCm, uGraphCm, vGraphCm, isDark]);

  if (activeTab === 'formula') {
    return (
      <div className="space-y-4">
        <div className="glass-card rounded-2xl p-4 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">স্থানচ্যুতি পদ্ধতি ও নিউটনের লেন্স সূত্র</h2>
          <FormulaRenderer latex="f = \frac{D^2 - d^2}{4D} \qquad O = \sqrt{I_1 I_2} \qquad D_{\min} = 4f" />
          <FormulaRenderer latex="x y = f^2 \qquad m = -\frac{f}{x} = -\frac{y}{f} \qquad \frac{1}{u} + \frac{1}{v} = \frac{1}{f}" />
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
          {NEWTON_MCQS.map((item, idx) => (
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
      why: 'বস্তু ও পর্দার দূরত্ব D > 4f হলে অনুবন্ধী ফোকাস (Conjugate Foci) নীতির কারণে লেন্সের ঠিক দুটি অবস্থানে পর্দায় স্পষ্ট বাস্তব বিম্ব পাওয়া যায়—একবার বিবর্ধিত (u₁, v₁) এবং দ্বিতীয়বার খর্বিত (v₁, u₁)। দুই অবস্থানের ব্যবধান d = v₁ − u₁ মেপে সরাসরি ফোকাস দূরত্ব f = (D² − d²)/(4D) বের করা যায়, যাতে লেন্সের পুরুত্বের কোনো ত্রুটি আসে না।',
      practical: 'ল্যাবরেটরিতে অপটিক্যাল বেঞ্চের ওপর আলোকিত তারজালি (বস্তু) ও সাদা পর্দার দূরত্ব D = 100 cm স্থির রেখে উত্তল লেন্সটিকে সামনে-পিছনে সরিয়ে দুটি অবস্থানের রিডিং থেকে d নির্ণয় করা হয়। এছাড়া ১/u বনাম ১/v সরলরেখা অঙ্কন করেও ফোকাস দূরত্ব যাচাই করা হয়।',
      application: 'অপটিক্যাল লেন্সের সঠিক ফোকাল লেংথ ক্যালিব্রেশন, প্রজেক্টর ও ক্যামেরা প্রোটোটাইপের ফোকাসিং পরিসর নির্ণয়ে স্থানচ্যুতি ও নিউটনীয় সূত্র ব্যবহৃত হয়।',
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

      <StickyCanvasShell title="3D নিউটনের সূত্র (xy = f²), স্থানচ্যুতি পদ্ধতি ও ১/u–১/v ল্যাব">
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
          {mode === 'displacement' && (
            <>
              <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300">বস্তু–পর্দা (D) / ফোকাস (f)</div><div className="text-sm font-bold">{distDCm} / {fCm} cm</div></div>
              <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">স্থানচ্যুতি (d)</div><div className="text-sm font-bold">{dispPossible ? `${dispGapD.toFixed(1)} cm` : 'D ≤ 4f'}</div></div>
              <div className="rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300">I₁ ও I₂ (O = 6 cm)</div><div className="text-sm font-bold">{dispPossible ? `${img1Height.toFixed(1)} / ${img2Height.toFixed(1)} cm` : '—'}</div></div>
              <div className="rounded-xl bg-indigo-500/10 p-2"><div className="text-[10.5px] text-indigo-800 dark:text-indigo-300">√(I₁·I₂) যাচাই</div><div className="text-sm font-bold">{dispPossible ? `${Math.sqrt(img1Height * img2Height).toFixed(1)} cm` : '—'}</div></div>
            </>
          )}
          {mode === 'newton' && (
            <>
              <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">F₁ থেকে দূরত্ব (x)</div><div className="text-sm font-bold">{xNewtonCm} cm (u = {uNewtonCm} cm)</div></div>
              <div className="rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300">F₂ থেকে দূরত্ব (y)</div><div className="text-sm font-bold">{yNewtonCm.toFixed(1)} cm (v = {vNewtonCm.toFixed(1)} cm)</div></div>
              <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300">গুণফল xy</div><div className="text-sm font-bold">{(xNewtonCm * yNewtonCm).toFixed(0)} cm²</div></div>
              <div className="rounded-xl bg-indigo-500/10 p-2"><div className="text-[10.5px] text-indigo-800 dark:text-indigo-300">f² (নিউটন সূত্র)</div><div className="text-sm font-bold">{fCm * fCm} cm²</div></div>
            </>
          )}
          {mode === 'practical-graph' && (
            <>
              <div className="rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300">u / 1/u</div><div className="text-sm font-bold">{uGraphCm} cm / {(1 / uGraphCm).toFixed(3)}</div></div>
              <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">v / 1/v</div><div className="text-sm font-bold">{Number.isFinite(vGraphCm) ? `${vGraphCm.toFixed(1)} / ${(1 / vGraphCm).toFixed(3)}` : '∞ / 0'}</div></div>
              <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300">ছেদবিন্দু (1/f)</div><div className="text-sm font-bold">{(1 / fCm).toFixed(3)} cm⁻¹</div></div>
              <div className="rounded-xl bg-indigo-500/10 p-2"><div className="text-[10.5px] text-indigo-800 dark:text-indigo-300">ফোকাস f / ক্ষমতা P</div><div className="text-sm font-bold">{fCm} cm / +{(100 / fCm).toFixed(2)} D</div></div>
            </>
          )}
        </div>
      </StickyCanvasShell>

      {mode === 'practical-graph' && (
        <PracticalGraphCard fCm={fCm} uCm={uGraphCm} vCm={vGraphCm} />
      )}

      <div className="glass-card rounded-2xl p-3.5 space-y-3">
        {mode === 'displacement' && (
          <>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => setPosIndex(1)} className={`rounded-lg px-2.5 py-1.5 text-xs font-bold ${posIndex === 1 ? 'bg-sky-600 text-white' : 'glass-pill'}`}>১ম অবস্থান (বিবর্ধিত I₁)</button>
              <button type="button" onClick={() => setPosIndex(2)} className={`rounded-lg px-2.5 py-1.5 text-xs font-bold ${posIndex === 2 ? 'bg-indigo-600 text-white' : 'glass-pill'}`}>২য় অবস্থান (খর্বিত I₂)</button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs font-bold">
              <label>বস্তু–পর্দা দূরত্ব D: {distDCm} cm
                <input type="range" min={60} max={125} step={1} value={distDCm} onChange={(e) => setDistDCm(Number(e.target.value))} className="w-full accent-sky-600" />
              </label>
              <label>লেন্সের ফোকাস f: {fCm} cm (4f = {4 * fCm} cm)
                <input type="range" min={14} max={25} step={1} value={fCm} onChange={(e) => setFCm(Number(e.target.value))} className="w-full accent-emerald-600" />
              </label>
            </div>
          </>
        )}

        {mode === 'newton' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs font-bold">
            <label>১ম ফোকাস থেকে দূরত্ব x: {xNewtonCm} cm
              <input type="range" min={4} max={45} step={1} value={xNewtonCm} onChange={(e) => setXNewtonCm(Number(e.target.value))} className="w-full accent-amber-500" />
            </label>
            <label>লেন্সের ফোকাস f: {fCm} cm
              <input type="range" min={12} max={25} step={1} value={fCm} onChange={(e) => setFCm(Number(e.target.value))} className="w-full accent-sky-600" />
            </label>
          </div>
        )}

        {mode === 'practical-graph' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs font-bold">
            <label>বস্তুর দূরত্ব u: {uGraphCm} cm
              <input type="range" min={fCm + 3} max={75} step={1} value={Math.max(fCm + 3, uGraphCm)} onChange={(e) => setUGraphCm(Number(e.target.value))} className="w-full accent-emerald-600" />
            </label>
            <label>লেন্সের ফোকাস f: {fCm} cm
              <input type="range" min={12} max={25} step={1} value={fCm} onChange={(e) => setFCm(Number(e.target.value))} className="w-full accent-sky-600" />
            </label>
          </div>
        )}

        <button
          type="button"
          onClick={() => { setDistDCm(100); setFCm(21); setPosIndex(1); setXNewtonCm(12); setUGraphCm(35); }}
          className="glass-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold"
        >
          <RotateCcw className="h-3.5 w-3.5" /> রিসেট
        </button>
      </div>
    </div>
  );
}
