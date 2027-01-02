import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  CheckCircle2,
  Compass,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Target,
} from 'lucide-react';
import { FormulaRenderer } from '../../components/FormulaRenderer';
import { RichMathText } from '../../components/RichMathText';
import { StickyCanvasShell } from '../../components/StickyCanvasShell';
import {
  DEG,
  RAD,
  addAngleArc,
  addArrowSegment,
  addCylinderSegment,
  addDashedSegment,
  addStudioLighting,
  buildPrismStand,
  createLabelSprite,
  createLaserEmitter,
  createLightArrow,
  createOpticalBenchFloor,
  createPrismGlassMaterial,
  detectSoftwareGl,
  disposeObject,
  scheduleAfterDraw,
  setupStudioEnvironment,
  solveMinDeviation,
  tracePrism2D,
  useIsDarkMode,
} from './optics3DUtils';

const LAB_MODES = [
  { id: 'anatomy', label: 'ত্রিমাত্রিক গঠন ও প্রধান ছেদ' },
  { id: 'principal', label: 'রশ্মিপথ ও বিচ্যুতি প্রমাণ' },
  { id: 'graph', label: 'δ–i লেখচিত্র ও ন্যূনতম বিচ্যুতি' },
  { id: 'thin', label: 'সরু প্রিজম (A ≤ 10°)' },
];

const ENV_PRESETS = [
  { label: 'বায়ু (1.00)', value: 1.0 },
  { label: 'পানি (1.33)', value: 1.33 },
  { label: 'গ্লিসারিন (1.47)', value: 1.47 },
];

const THIN_SPECTRUM = [
  { name: 'লাল', color: 0xef4444, dMu: -0.042 },
  { name: 'হলুদ', color: 0xeab308, dMu: 0.0 },
  { name: 'বেগুনি', color: 0xa855f7, dMu: 0.052 },
];

const WORKED_EXAMPLES = [
  {
    title: 'সমবাহু প্রিজমের ন্যূনতম বিচ্যুতি নির্ণয়',
    problem: 'একটি সমবাহু প্রিজমের (A = 60°) উপাদানের প্রতিসরাঙ্ক 1.5 হলে ন্যূনতম বিচ্যুতি কোণ কত?',
    latex: '1.5 = \\frac{\\sin\\left(\\frac{60^\\circ + \\delta_m}{2}\\right)}{\\sin 30^\\circ} \\implies \\sin\\left(\\frac{60^\\circ + \\delta_m}{2}\\right) = 0.75',
    steps: [
      'সমবাহু প্রিজমের প্রতিসারক কোণ A = 60°, তাই A/2 = 30° এবং sin 30° = 0.5।',
      'sin((60° + δₘ)/2) = 1.5 × 0.5 = 0.75।',
      '(60° + δₘ)/2 = sin⁻¹(0.75) = 48.59° ⇒ δₘ = 97.18° − 60° = 37.18°।',
    ],
    ans: '37.18°',
  },
  {
    title: 'ন্যূনতম বিচ্যুতি থেকে প্রিজম কোণ নির্ণয়',
    problem: 'একটি প্রিজমের প্রতিসরাঙ্ক 1.5 এবং ন্যূনতম বিচ্যুতি কোণ 38° হলে এর প্রিজম কোণ A কত?',
    latex: '1.5 = \\frac{\\sin\\left(\\frac{A}{2} + 19^\\circ\\right)}{\\sin\\frac{A}{2}} = \\cos 19^\\circ + \\sin 19^\\circ \\cot\\frac{A}{2}',
    steps: [
      'sin(A/2 + 19°) = sin(A/2)cos 19° + cos(A/2)sin 19°।',
      'cos 19° ≈ 0.9455 এবং sin 19° ≈ 0.3256 বসিয়ে: cot(A/2) = (1.5 − 0.9455)/0.3256 ≈ 1.703।',
      'A/2 = cot⁻¹(1.703) ≈ 30.4° ⇒ A ≈ 60.8° (প্রায় 61°)।',
    ],
    ans: '≈ 60.8°',
  },
  {
    title: 'সরু প্রিজমের বিচ্যুতি কোণ',
    problem: 'একটি সরু প্রিজমের প্রিজম কোণ 6° এবং উপাদানের প্রতিসরাঙ্ক 1.5। এর মধ্য দিয়ে আলোকরশ্মির বিচ্যুতি কত?',
    latex: '\\delta = (\\mu - 1)A = (1.5 - 1) \\times 6^\\circ = 3^\\circ',
    steps: [
      'A = 6° ≤ 10°, তাই এটি একটি সরু প্রিজম এবং sin θ ≈ θ অনুমান প্রযোজ্য।',
      'সরু প্রিজমের সূত্র অনুযায়ী বিচ্যুতি আপতন কোণের ওপর নির্ভর করে না: δ = (μ − 1)A = 0.5 × 6° = 3°।',
    ],
    ans: '3°',
  },
];

const PRISM_MCQS = [
  {
    q: 'সমদ্বিবাহু ও সমকোণী (45°–90°–45°) কাচ প্রিজমের অতিভুজ ছাড়া অন্য কোনো তলে আলো লম্বভাবে আপতিত হলে অপর তল দিয়ে কত কোণে নির্গত হবে?',
    opts: ['0°', '45°', '90°', '180°'],
    ans: 2,
    exp: 'অতিভুজে আপতন কোণ 45° যা কাচের সংকট কোণ (~41.8°) অপেক্ষা বেশি; তাই পূর্ণ অভ্যন্তরীণ প্রতিফলন ঘটে আলো 90° ঘুরে অপর লম্ব তল দিয়ে বের হয়।',
  },
  {
    q: 'প্রিজমের আপতন কোণ (i) বনাম বিচ্যুতি কোণ (δ) লেখচিত্রের আকৃতি কেমন?',
    opts: ['সরলরেখা', 'উল্টো U-আকৃতি', 'অসম U-আকৃতি (প্রথমে কমে, পরে বাড়ে)', 'বৃত্তাকার'],
    ans: 2,
    exp: 'আপতন কোণ বাড়ালে বিচ্যুতি প্রথমে কমতে কমতে ন্যূনতম মানে (δₘ) পৌঁছায়, তারপর দ্রুত বাড়তে থাকে।',
  },
  {
    q: 'ন্যূনতম বিচ্যুতির অবস্থায় প্রিজমের ভেতরের প্রতিসরণ কোণ r₁ ও r₂ এবং প্রিজম কোণ A-এর সম্পর্ক কী?',
    opts: ['r₁ = r₂ = A', 'r₁ = r₂ = A/2', 'r₁ + r₂ = 2A', 'r₁ = 2r₂'],
    ans: 1,
    exp: 'ন্যূনতম বিচ্যুতিতে রশ্মিপথ প্রতিসম হয়: i₁ = i₂ এবং r₁ = r₂ = A/2।',
  },
  {
    q: 'প্রিজমের প্রতিসরাঙ্ক বাড়লে (একই A-তে) ন্যূনতম বিচ্যুতি কোণ δₘ-এর কী পরিবর্তন হয়?',
    opts: ['কমে যায়', 'বেড়ে যায়', 'অপরিবর্তিত থাকে', 'শূন্য হয়ে যায়'],
    ans: 1,
    exp: 'μ = sin((A + δₘ)/2) / sin(A/2); μ বাড়লে sin((A+δₘ)/2) বাড়ে, ফলে δₘ বৃদ্ধি পায়।',
  },
  {
    q: 'একটি কাচ প্রিজমকে বায়ু থেকে পানিতে ডোবালে তার বিচ্যুতি কোণ কেমন হবে?',
    opts: ['বাড়বে', 'অনেক কমে যাবে', 'একই থাকবে', 'ঋণাত্মক হবে'],
    ans: 1,
    exp: 'পানিতে আপেক্ষিক প্রতিসরাঙ্ক μ_eff = μ_g / μ_w কমে যায় (~1.13), ফলে রশ্মি অনেক কম বেঁকে যায়।',
  },
];

// Pre-allocated vectors for animation loop (zero GC)
const _animPos = new THREE.Vector3();
const _animDir = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);

function intersectLineSegment2D(ox, oy, dx, dy, ax, ay, bx, by) {
  const sx = bx - ax;
  const sy = by - ay;
  const det = dx * sy - dy * sx;
  if (Math.abs(det) < 1e-6) return null;
  const t = ((ax - ox) * sy - (ay - oy) * sx) / det;
  const u = ((ax - ox) * dy - (ay - oy) * dx) / det;
  if (t > 0.02 && u >= 0 && u <= 1.02) {
    return { t, u, x: ox + dx * t, y: oy + dy * t };
  }
  return null;
}

export function OpticsPrismAnatomy3DLab({ activeTab = 'simulation' }) {
  const isDark = useIsDarkMode();
  const [mode, setMode] = useState('principal');
  const [apexA, setApexA] = useState(60);
  const [i1, setI1] = useState(48.6);
  const [mu, setMu] = useState(1.5);
  const [muEnv, setMuEnv] = useState(1.0);
  const [sliceZ, setSliceZ] = useState(0);
  const [explode, setExplode] = useState(0);
  const [whiteLight, setWhiteLight] = useState(true);
  const [playing, setPlaying] = useState(true);
  const [mcqPicks, setMcqPicks] = useState({});

  const effectiveA = mode === 'thin' ? Math.min(45, apexA) : apexA;
  const effectiveI1 = mode === 'thin' ? Math.min(35, i1) : i1;

  const trace = useMemo(
    () => tracePrism2D(effectiveA, effectiveI1, mu, muEnv),
    [effectiveA, effectiveI1, mu, muEnv]
  );
  const minDev = useMemo(
    () => solveMinDeviation(effectiveA, mu, muEnv),
    [effectiveA, mu, muEnv]
  );

  const muEff = mu / Math.max(0.5, muEnv);
  const thinDelta = (muEff - 1) * effectiveA;
  const thinErrPct =
    !trace.tir && Math.abs(trace.deltaDeg) > 0.05
      ? (Math.abs(trace.deltaDeg - thinDelta) / Math.abs(trace.deltaDeg)) * 100
      : 0;

  const switchMode = (nextMode) => {
    setMode(nextMode);
    if (nextMode === 'thin') {
      setApexA(6);
      setI1(5);
    } else if (apexA < 25) {
      setApexA(60);
      setI1(48.6);
    }
  };

  const snapToMinDev = () => {
    if (minDev.possible) {
      setI1(Number(minDev.iMin.toFixed(1)));
    }
  };

  // Build δ–i curve data + conjugate angle pair for current δ
  const graphData = useMemo(() => {
    const pts = [];
    let minD = Infinity;
    let maxD = -Infinity;
    for (let deg = 1; deg <= 89; deg += 1) {
      const r = tracePrism2D(effectiveA, deg, mu, muEnv);
      if (!r.tir && r.deltaDeg >= -1 && r.deltaDeg <= 95) {
        pts.push({ i: deg, d: r.deltaDeg });
        if (r.deltaDeg < minD) minD = r.deltaDeg;
        if (r.deltaDeg > maxD) maxD = r.deltaDeg;
      }
    }
    if (pts.length === 0) return null;
    maxD = Math.max(minD + 8, Math.min(90, maxD));
    const toSvg = (iDeg, dDeg) => [
      42 + (iDeg / 90) * 282,
      140 - ((dDeg - minD) / Math.max(1, maxD - minD)) * 112,
    ];
    const path = pts
      .map((p, idx) => {
        const [x, y] = toSvg(p.i, p.d);
        return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
    const curValid = !trace.tir && trace.deltaDeg >= minD - 0.5 && trace.deltaDeg <= maxD + 0.5;
    const curPt = curValid ? toSvg(effectiveI1, trace.deltaDeg) : null;
    const conjPt =
      curValid && !Number.isNaN(trace.i2Deg) && Math.abs(trace.i2Deg - effectiveI1) > 1.2
        ? toSvg(trace.i2Deg, trace.deltaDeg)
        : null;
    const minPt = minDev.possible ? toSvg(minDev.iMin, minDev.deltaMin) : null;
    return { path, pts, minD, maxD, curPt, conjPt, minPt, toSvg };
  }, [effectiveA, effectiveI1, mu, muEnv, trace, minDev]);

  const mountRef = useRef(null);
  const pulseRef = useRef({ progress: 0, playing: true, points: [] });
  const threeRef = useRef(null);

  useEffect(() => {
    pulseRef.current.playing = playing;
  }, [playing]);

  // Mount Three.js scene once per theme change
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
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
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

    const camera = new THREE.PerspectiveCamera(40, w / heightOrFallback(h), 0.1, 80);
    camera.position.set(1.8, 2.35, 8.8);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 3.2;
    controls.maxDistance = 18;
    controls.target.set(0, 0.15, 0);

    const root = new THREE.Group();
    scene.add(root);

    let frameId = 0;
    let disposed = false;
    let lastTs = performance.now();

    const afterDraw = (cb) => {
      const gl = renderer.getContext();
      if (gl && gl.fenceSync) {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) frameId = window.setTimeout(poll, 5);
          else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.08, (now - lastTs) / 1000);
      lastTs = now;

      const photon = threeRef.current?.photon;
      const pts = pulseRef.current.points;
      if (photon && pts && pts.length >= 2) {
        photon.visible = true;
        if (pulseRef.current.playing) {
          pulseRef.current.progress = (pulseRef.current.progress + dt * 0.34) % 1.0;
        }
        const segCount = pts.length - 1;
        const scaled = pulseRef.current.progress * segCount;
        const idx = Math.min(segCount - 1, Math.floor(scaled));
        const frac = scaled - idx;
        _animPos.lerpVectors(pts[idx], pts[idx + 1], frac);
        photon.position.copy(_animPos);
        _animDir.subVectors(pts[idx + 1], pts[idx]);
        if (_animDir.lengthSq() > 1e-6) {
          _animDir.normalize();
          photon.quaternion.setFromUnitVectors(_upAxis, _animDir);
        }
      } else if (photon) {
        photon.visible = false;
      }

      controls.update();
      renderer.render(scene, camera);
      if (isSoftwareGl) scheduleAfterDraw(renderer, () => disposed, (tm) => { frameId = tm; }, tick);
      else frameId = requestAnimationFrame(tick);
    };

    threeRef.current = { root, camera, controls, isSoftwareGl, photon: null };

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

  // Smoothly re-position camera when entering anatomy vs ray modes
  useEffect(() => {
    const api = threeRef.current;
    if (!api) return;
    if (mode === 'anatomy') {
      api.camera.position.set(3.4, 2.7, 7.6);
      api.controls.target.set(0, 0.2, 0);
    } else if (mode === 'thin') {
      api.camera.position.set(0.5, 1.3, 8.6);
      api.controls.target.set(0.3, 0.15, 0);
    } else {
      api.camera.position.set(0.15, 1.75, 8.4);
      api.controls.target.set(0.1, 0.2, 0);
    }
    api.controls.update();
  }, [mode]);

  // Rebuild 3D geometry when optical parameters change
  useEffect(() => {
    const api = threeRef.current;
    if (!api) return;
    const { root, isSoftwareGl } = api;

    while (root.children.length > 0) {
      const c = root.children[0];
      root.remove(c);
      disposeObject(c);
    }
    api.photon = null;
    pulseRef.current.points = [];

    const labelBg = 'rgba(6,13,27,0.94)';
    const labelCol = '#f8fafc';

    const baseY = -1.3;
    const prismH = 3.05;
    const halfBase = Math.max(0.18, Math.min(2.35, prismH * Math.tan((effectiveA / 2) * DEG)));
    const depth = 2.9;
    const halfZ = depth / 2;

    root.add(createOpticalBenchFloor(isDark, baseY - 0.71, 20));
    buildPrismStand(root, baseY, halfBase * 1.45, depth * 0.72, isDark);

    // Subtle liquid immersion box when muEnv > 1.02
    if (muEnv > 1.02) {
      const tank = new THREE.Mesh(
        new THREE.BoxGeometry(8.6, 4.4, 5.4),
        new THREE.MeshPhysicalMaterial({
          color: muEnv > 1.4 ? 0xf59e0b : 0x0ea5e9,
          transparent: true,
          opacity: isDark ? 0.12 : 0.15,
          roughness: 0.15,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      tank.position.set(0, baseY + 2.2, 0);
      root.add(tank);
    }

    const triShape = new THREE.Shape();
    triShape.moveTo(-halfBase, 0);
    triShape.lineTo(halfBase, 0);
    triShape.lineTo(0, prismH);
    triShape.closePath();

    const glassMat = createPrismGlassMaterial(isSoftwareGl, isDark ? 0x38bdf8 : 0x7dd3fc, mu);

    const buildFaceQuad = (v0, v1, v2, v3, color, opacity = 0.28) => {
      const geom = new THREE.BufferGeometry();
      const verts = new Float32Array([
        v0.x, v0.y, v0.z, v1.x, v1.y, v1.z, v2.x, v2.y, v2.z,
        v0.x, v0.y, v0.z, v2.x, v2.y, v2.z, v3.x, v3.y, v3.z,
      ]);
      geom.setAttribute('position', new THREE.BufferAttribute(verts, 3));
      geom.computeVertexNormals();
      const mat = new THREE.MeshStandardMaterial({
        color,
        transparent: true,
        opacity,
        roughness: 0.2,
        metalness: 0.08,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      return new THREE.Mesh(geom, mat);
    };

    if (mode === 'anatomy') {
      // Main translucent body slightly recessed so labeled faces gleam cleanly
      if (explode < 0.05) {
        const prismGeom = new THREE.ExtrudeGeometry(triShape, {
          depth,
          bevelEnabled: true,
          bevelSize: 0.03,
          bevelThickness: 0.03,
          bevelSegments: 2,
        });
        prismGeom.translate(0, baseY, -halfZ);
        const body = new THREE.Mesh(prismGeom, glassMat);
        body.renderOrder = 1;
        root.add(body);
        const edges = new THREE.LineSegments(
          new THREE.EdgesGeometry(prismGeom),
          new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.85, toneMapped: false, fog: false })
        );
        root.add(edges);
      }

      const exp = explode * 0.85;
      const leftN = new THREE.Vector3(-prismH, halfBase, 0).normalize();
      const rightN = new THREE.Vector3(prismH, halfBase, 0).normalize();

      const M = new THREE.Vector3(0, baseY + prismH, halfZ);
      const P = new THREE.Vector3(0, baseY + prismH, -halfZ);
      const N = new THREE.Vector3(-halfBase, baseY, halfZ);
      const Q = new THREE.Vector3(-halfBase, baseY, -halfZ);
      const O = new THREE.Vector3(halfBase, baseY, halfZ);
      const R = new THREE.Vector3(halfBase, baseY, -halfZ);

      // Left refracting face MPQN
      const leftFace = buildFaceQuad(M, P, Q, N, 0x0ea5e9, 0.28 + explode * 0.25);
      leftFace.position.addScaledVector(leftN, exp);
      root.add(leftFace);

      // Right refracting face MPRO
      const rightFace = buildFaceQuad(M, P, R, O, 0x6366f1, 0.28 + explode * 0.25);
      rightFace.position.addScaledVector(rightN, exp);
      root.add(rightFace);

      // Base face NQRO
      const baseFace = buildFaceQuad(N, Q, R, O, 0x64748b, 0.34 + explode * 0.2);
      baseFace.position.y -= exp * 0.75;
      root.add(baseFace);

      // Highlighted refracting edge MP
      const edgeMat = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 0.55,
        roughness: 0.25,
        metalness: 0.7,
      });
      addCylinderSegment(root, M, P, 0.055, edgeMat);

      // Movable Principal Section ABC perpendicular to MP
      const A_s = new THREE.Vector3(0, baseY + prismH, sliceZ);
      const B_s = new THREE.Vector3(-halfBase, baseY, sliceZ);
      const C_s = new THREE.Vector3(halfBase, baseY, sliceZ);
      const sliceGeom = new THREE.ShapeGeometry(triShape);
      const sliceMesh = new THREE.Mesh(
        sliceGeom,
        new THREE.MeshBasicMaterial({
          color: 0x10b981,
          transparent: true,
          opacity: 0.32,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      sliceMesh.position.set(0, baseY, sliceZ);
      sliceMesh.renderOrder = 3;
      root.add(sliceMesh);

      const sliceBorderMat = new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x059669,
        emissiveIntensity: 0.45,
        roughness: 0.3,
      });
      addCylinderSegment(root, A_s, B_s, 0.036, sliceBorderMat);
      addCylinderSegment(root, B_s, C_s, 0.036, sliceBorderMat);
      addCylinderSegment(root, C_s, A_s, 0.036, sliceBorderMat);

      // Apex angle arc on principal section ABC
      const uAB = new THREE.Vector3().subVectors(B_s, A_s).normalize();
      const uAC = new THREE.Vector3().subVectors(C_s, A_s).normalize();
      addAngleArc(root, A_s, uAB, uAC, 0.62, 0xf59e0b, 28);

      // Clean labels
      const lEdge = createLabelSprite('প্রতিসারক ধার MP', { bg: 'rgba(217,119,6,0.9)', color: '#fff', scale: 0.38 });
      lEdge.position.set(0, baseY + prismH + 0.52, -0.15);
      root.add(lEdge);

      const lA = createLabelSprite(`A = ${effectiveA}°`, { bg: labelBg, color: labelCol, scale: 0.36 });
      lA.position.set(0.32, baseY + prismH - 0.62, sliceZ + 0.12);
      root.add(lA);

      const lLeft = createLabelSprite('প্রতিসারক তল MPQN', { bg: 'rgba(2,132,199,0.88)', color: '#fff', scale: 0.34 });
      lLeft.position.set(-halfBase * 0.65 - exp, baseY + prismH * 0.52, halfZ + 0.35);
      root.add(lLeft);

      const lRight = createLabelSprite('প্রতিসারক তল MPRO', { bg: 'rgba(79,70,229,0.88)', color: '#fff', scale: 0.34 });
      lRight.position.set(halfBase * 0.65 + exp, baseY + prismH * 0.52, -halfZ - 0.35);
      root.add(lRight);

      const lBase = createLabelSprite('প্রিজমের ভূমি NQRO', { bg: 'rgba(51,65,85,0.88)', color: '#fff', scale: 0.32 });
      lBase.position.set(0, baseY - 0.15 - exp * 0.75, halfZ + 0.45);
      root.add(lBase);

      const lSec = createLabelSprite('প্রধান ছেদ ABC', { bg: 'rgba(5,150,105,0.9)', color: '#fff', scale: 0.34 });
      lSec.position.set(0, baseY + 0.45, sliceZ + 0.2);
      root.add(lSec);
      return;
    }

    // Ray-tracing modes (principal, graph, thin)
    const prismGeom = new THREE.ExtrudeGeometry(triShape, {
      depth: depth * 0.86,
      bevelEnabled: true,
      bevelSize: 0.025,
      bevelThickness: 0.025,
      bevelSegments: 2,
    });
    prismGeom.translate(0, baseY, -(depth * 0.86) / 2);
    const body = new THREE.Mesh(prismGeom, glassMat);
    body.renderOrder = 2;
    root.add(body);
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(prismGeom),
      new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.9, toneMapped: false, fog: false })
    );
    root.add(edges);

    const Apt = new THREE.Vector3(0, baseY + prismH, 0);
    const Bpt = new THREE.Vector3(-halfBase, baseY, 0);
    const Cpt = new THREE.Vector3(halfBase, baseY, 0);

    // Highlight principal section plane at z = 0
    const secBorder = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([Apt, Bpt, Cpt, Apt]),
      new THREE.LineBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.85 })
    );
    root.add(secBorder);

    // Entry point Q on left face AB
    const entryFrac = mode === 'thin' ? 0.56 : 0.48;
    const Q = new THREE.Vector3(
      Bpt.x + (Apt.x - Bpt.x) * entryFrac,
      Bpt.y + (Apt.y - Bpt.y) * entryFrac,
      0
    );

    const abDir = new THREE.Vector3().subVectors(Apt, Bpt).normalize();
    const n1Out = new THREE.Vector3(-abDir.y, abDir.x, 0).normalize();
    const n1In = n1Out.clone().negate();

    const acDir = new THREE.Vector3().subVectors(Cpt, Apt).normalize();
    const n2Out = new THREE.Vector3(-acDir.y, acDir.x, 0).normalize();
    const n2In = n2Out.clone().negate();

    // Incident ray direction coming INTO Q from below normal (+i1 CCW from n1Out)
    const awayFromQ = n1Out.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), effectiveI1 * DEG).normalize();
    const inDir = awayFromQ.clone().negate();
    const P = Q.clone().addScaledVector(awayFromQ, 3.0);

    root.add(createLaserEmitter(P, Q, mode === 'thin' && whiteLight ? 0xffffff : 0xfacc15));

    // Normals at Q
    addDashedSegment(root, Q.clone().addScaledVector(n1Out, 1.45), Q.clone().addScaledVector(n1In, 1.35), 0xcbd5e1);

    // Incident ray PQ
    addArrowSegment(
      root,
      P,
      Q,
      0.046,
      mode === 'thin' && whiteLight ? 0xf8fafc : 0xfacc15
    );

    // Arc for i1
    addAngleArc(root, Q, n1Out, awayFromQ, 0.72, 0xfacc15);

    // Thin prism dispersion fan vs single ray
    const rays =
      mode === 'thin' && whiteLight
        ? THIN_SPECTRUM.map((s) => ({ color: s.color, muVal: Math.max(1.01, mu + s.dMu), name: s.name }))
        : [{ color: 0x38bdf8, muVal: mu, name: '' }];

    let mainPoints = null;

    rays.forEach((rayItem, idx) => {
      const tr = tracePrism2D(effectiveA, effectiveI1, rayItem.muVal, muEnv);
      if (tr.tir && tr.tirFace === 1) return;
      const r1Dir = n1In.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), tr.r1).normalize();
      const hit = intersectLineSegment2D(Q.x, Q.y, r1Dir.x, r1Dir.y, Apt.x, Apt.y, Cpt.x, Cpt.y);

      if (!hit) {
        const hitBase = intersectLineSegment2D(Q.x, Q.y, r1Dir.x, r1Dir.y, Bpt.x, Bpt.y, Cpt.x, Cpt.y);
        if (hitBase) {
          const Hb = new THREE.Vector3(hitBase.x, hitBase.y, 0);
          addArrowSegment(root, Q, Hb, mode === 'thin' && whiteLight ? 0.026 : 0.042, rayItem.color);
          if (idx === Math.floor(rays.length / 2)) mainPoints = [P, Q, Hb];
        }
        return;
      }

      const R = new THREE.Vector3(hit.x, hit.y, 0);
      addArrowSegment(root, Q, R, mode === 'thin' && whiteLight ? 0.026 : 0.042, rayItem.color);

      if (idx === Math.floor(rays.length / 2)) {
        addDashedSegment(root, R.clone().addScaledVector(n2Out, 1.45), R.clone().addScaledVector(n2In, 1.35), 0xcbd5e1);
        addAngleArc(root, Q, n1In, r1Dir, 0.52, 0x38bdf8);
        addAngleArc(root, R, n2In, r1Dir.clone().negate(), 0.52, 0x38bdf8);

        // Interior normal meeting point O
        const oHit = intersectLineSegment2D(Q.x, Q.y, n1In.x, n1In.y, R.x, R.y, R.x + n2In.x * 5, R.y + n2In.y * 5);
        if (oHit && mode === 'principal') {
          const Odot = new THREE.Mesh(
            new THREE.SphereGeometry(0.08, 12, 12),
            new THREE.MeshStandardMaterial({ color: 0x94a3b8 })
          );
          Odot.position.set(oHit.x, oHit.y, 0);
          root.add(Odot);
          const lO = createLabelSprite('O', { bg: labelBg, color: labelCol, scale: 0.28 });
          lO.position.set(oHit.x, oHit.y - 0.28, 0.1);
          root.add(lO);
        }
      }

      if (tr.tir) {
        const reflDir = r1Dir.clone().addScaledVector(n2In, -2 * r1Dir.dot(n2In)).normalize();
        const hitB = intersectLineSegment2D(R.x, R.y, reflDir.x, reflDir.y, Bpt.x, Bpt.y, Cpt.x, Cpt.y);
        const endPt = hitB
          ? new THREE.Vector3(hitB.x, hitB.y, 0)
          : R.clone().addScaledVector(reflDir, 2.2);
        addArrowSegment(root, R, endPt, 0.042, 0xf43f5e);
        if (idx === Math.floor(rays.length / 2)) {
          mainPoints = [P, Q, R, endPt];
          const ltir = createLabelSprite('দ্বিতীয় তলে পূর্ণ অভ্যন্তরীণ প্রতিফলন!', {
            bg: 'rgba(225,29,72,0.9)',
            color: '#fff',
            scale: 0.36,
          });
          ltir.position.set(R.x + 1.1, R.y + 0.65, 0.2);
          root.add(ltir);
        }
      } else {
        const outDir = n2Out.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), -tr.i2).normalize();
        const S = R.clone().addScaledVector(outDir, 3.05);
        addArrowSegment(
          root,
          R,
          S,
          mode === 'thin' && whiteLight ? 0.028 : 0.044,
          mode === 'thin' && whiteLight ? rayItem.color : 0x10b981
        );

        if (idx === Math.floor(rays.length / 2)) {
          mainPoints = [P, Q, R, S];
          addAngleArc(root, R, n2Out, outDir, 0.72, 0x10b981);

          // Forward extension of PQ and backward extension of RS to show deviation angle δ at T!
          const fwdEnd = Q.clone().addScaledVector(inDir, 3.8);
          addDashedSegment(root, Q, fwdEnd, 0xfbbf24, 0.14, 0.08, 0.8);
          const tHit = intersectLineSegment2D(
            Q.x,
            Q.y,
            inDir.x,
            inDir.y,
            R.x,
            R.y,
            R.x - outDir.x * 5,
            R.y - outDir.y * 5
          );
          if (tHit && tHit.t > 0.1 && tHit.t < 4.5 && effectiveA >= 12) {
            const T = new THREE.Vector3(tHit.x, tHit.y, 0);
            addDashedSegment(root, R, T, 0x10b981, 0.14, 0.08, 0.8);
            addAngleArc(root, T, inDir, outDir, 0.56, 0xf43f5e, 24);
            const tDot = new THREE.Mesh(
              new THREE.SphereGeometry(0.07, 12, 12),
              new THREE.MeshStandardMaterial({ color: 0xf43f5e })
            );
            tDot.position.copy(T);
            root.add(tDot);
            const lT = createLabelSprite(`δ = ${tr.deltaDeg.toFixed(1)}°`, {
              bg: 'rgba(225,29,72,0.88)',
              color: '#fff',
              scale: 0.36,
            });
            lT.position.set(T.x + 0.55, T.y + 0.48, 0.18);
            root.add(lT);
          }

          // Labels for P, Q, R, S, i1, i2
          const lA = createLabelSprite(`A = ${effectiveA}°`, { bg: labelBg, color: labelCol, scale: 0.36 });
          lA.position.set(0, Apt.y + 0.46, 0.15);
          root.add(lA);
          const lQ = createLabelSprite(`Q · i₁=${effectiveI1.toFixed(1)}°`, { bg: labelBg, color: labelCol, scale: 0.33 });
          lQ.position.set(Q.x - 1.15, Q.y - 0.32, 0.15);
          root.add(lQ);
          const lR = createLabelSprite(`R · i₂=${tr.i2Deg.toFixed(1)}°`, { bg: labelBg, color: labelCol, scale: 0.33 });
          lR.position.set(R.x + 1.15, R.y - 0.32, 0.15);
          root.add(lR);
        }
      }
    });

    if (mode === 'thin' && whiteLight) {
      const angDisp = (0.094) * effectiveA;
      const lDisp = createLabelSprite(`কৌণিক বিচ্ছুরণ ≈ ${angDisp.toFixed(2)}°`, {
        bg: 'rgba(126,34,206,0.88)',
        color: '#fff',
        scale: 0.34,
      });
      lDisp.position.set(2.3, baseY + prismH * 0.5, 0.25);
      root.add(lDisp);
    }

    // Animated glowing 3D directional light arrow (no dots/balls!)
    if (mainPoints && mainPoints.length >= 2) {
      const photon = createLightArrow(0xfbbf24, 1.15);
      root.add(photon);
      api.photon = photon;
      pulseRef.current.points = mainPoints;
    }
  }, [mode, effectiveA, effectiveI1, mu, muEnv, sliceZ, explode, whiteLight, isDark]);

  // Handle interactive click/drag on SVG δ–i graph
  const handleGraphPointer = (e) => {
    const svg = e.currentTarget;
    const rect = svg.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 340;
    const clampedI = Math.round(Math.max(1, Math.min(89, ((x - 42) / 282) * 90)) * 2) / 2;
    const check = tracePrism2D(effectiveA, clampedI, mu, muEnv);
    if (!check.tir) setI1(clampedI);
  };

  if (activeTab === 'formula') {
    return (
      <div className="space-y-4">
        <div className="glass-card rounded-2xl p-4 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            প্রিজমের জ্যামিতি, ন্যূনতম বিচ্যুতি ও সরু প্রিজমের প্রমাণ
          </h2>
          <FormulaRenderer latex="A = r_1 + r_2 \qquad \delta = \delta_1 + \delta_2 = (i_1 - r_1) + (i_2 - r_2) = i_1 + i_2 - A" />
          <div className="rounded-xl bg-white/70 p-3 text-xs leading-relaxed text-slate-700 dark:bg-slate-900/60 dark:text-slate-200 space-y-1.5">
            <p><strong>১. প্রিজম কোণের প্রমাণ:</strong> ত্রিভুজ QOR-এ <span className="font-mono">r₁ + r₂ + ∠QOR = 180°</span>। আবার চতুর্ভুজ AQOR-এ অভিলম্ব থাকায় <span className="font-mono">∠AQO = ∠ARO = 90°</span>, তাই <span className="font-mono">A + ∠QOR = 180°</span>। তুলনা করলে সরাসরি পাওয়া যায় <strong>A = r₁ + r₂</strong>।</p>
            <p><strong>২. ন্যূনতম বিচ্যুতির শর্ত:</strong> <span className="font-mono">(A + δ)² = (i₁ − i₂)² + 4i₁i₂</span>। বর্গ রাশি শূন্য হলে অর্থাৎ <strong>i₁ = i₂ = i</strong> এবং প্রতিসমতার কারণে <strong>r₁ = r₂ = r = A/2</strong> হলে বিচ্যুতি সর্বনিম্ন (δₘ) হয়।</p>
          </div>
          <FormulaRenderer latex="\mu = \frac{\sin\left(\frac{A + \delta_m}{2}\right)}{\sin\left(\frac{A}{2}\right)} \qquad \text{সরু প্রিজম: } \delta = (\mu - 1)A" />
          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">
            সরু প্রিজমে A অত্যন্ত ছোট (সাধারণত ≤ 10°) হওয়ায় কোণগুলোও ক্ষুদ্র হয় এবং <span className="font-mono">sin θ ≈ θ</span>। ফলে প্রথম তলে <span className="font-mono">i₁ ≈ μr₁</span> ও দ্বিতীয় তলে <span className="font-mono">i₂ ≈ μr₂</span> যোগ করে <span className="font-mono">A + δ = μ(r₁ + r₂) = μA</span> ⇒ <strong>δ = (μ − 1)A</strong>।
          </p>
        </div>

        <div className="space-y-2.5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white px-1">ধাপে ধাপে সমাধান করা গাণিতিক উদাহরণ</h3>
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
          {PRISM_MCQS.map((item, idx) => (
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
                      className={`rounded-lg border px-2.5 py-1.5 text-left text-xs font-bold transition-colors ${
                        chosen
                          ? right
                            ? 'border-emerald-500 bg-emerald-500/20 text-emerald-800 dark:text-emerald-200'
                            : 'border-rose-500 bg-rose-500/20 text-rose-800 dark:text-rose-200'
                          : 'border-slate-200 bg-white/75 text-slate-700 hover:bg-white dark:border-white/10 dark:bg-slate-800/70 dark:text-slate-200'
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

  if (activeTab === 'why' || activeTab === 'practical' || activeTab === 'application') {
    const content = {
      why: {
        title: 'প্রিজমে আলো সর্বদা ভূমির দিকে বেঁকে যায় কেন?',
        body: 'কাচ বায়ুর চেয়ে ঘন হওয়ায় প্রথম তলে প্রবেশের সময় আলো অভিলম্বের দিকে বাঁকে—যা ভূমির দিক। দ্বিতীয় তলে কাচ থেকে বায়ুতে বের হওয়ার সময় অভিলম্ব থেকে দূরে সরে যায়—সেটিও ভূমিরই দিক! ফলে দুই বারের বাঁক যোগ হয়ে মোট বিচ্যুতি সর্বদা ভূমির দিকে হয়। কিন্তু প্রিজমটিকে তার চেয়েও ঘন তরলে ডোবালে ঠিক উল্টোটি ঘটে, অর্থাৎ আলো শীর্ষের দিকে বাঁকে।',
      },
      practical: {
        title: 'ল্যাবরেটরিতে প্রিজমের ন্যূনতম বিচ্যুতি নির্ণয়',
        body: 'সাদা কাগজে প্রিজমের ভূমি ও তলগুলোর রেখা টেনে আলপিন পদ্ধতিতে বিভিন্ন আপতন কোণ (যেমন 35°, 40°, 45°, 50°, 55°, 60°) নিয়ে বিচ্যুতি কোণ δ মেপে δ–i লেখচিত্র আঁকলে সর্বনিম্ন বিন্দু থেকে δₘ পাওয়া যায়। এরপর μ = sin((A + δₘ)/2) / sin(A/2) সূত্রে কাচের প্রতিসরাঙ্ক নির্ণয় করা হয়।',
      },
      application: {
        title: 'প্রিজমের বাস্তব প্রয়োগ',
        body: 'পেরিস্কোপ ও বাইনোকুলারে সমকোণী পূর্ণ অভ্যন্তরীণ প্রতিফলক প্রিজম ব্যবহার করা হয়—এতে সাধারণ আয়নার মতো দ্বৈত প্রতিবিম্ব বা আবরণের ক্ষয় হয় না। এছাড়া স্পেকট্রোমিটার, ক্যামেরার পেন্টাপ্রিজম এবং আলোক বর্ণালি বিশ্লেষণে প্রিজম অপরিহার্য।',
      },
    }[activeTab];
    return (
      <div className="glass-card rounded-2xl p-4 space-y-2.5">
        <h3 className="text-base font-bold text-slate-900 dark:text-white">{content.title}</h3>
        <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">{content.body}</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Mode Switcher */}
      <div className="flex flex-wrap gap-1.5">
        {LAB_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => switchMode(m.id)}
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

      {/* Main 3D Stage */}
      <StickyCanvasShell title="3D প্রিজম, প্রধান ছেদ ও ন্যূনতম বিচ্যুতি ল্যাব">
        <div className="relative overflow-hidden rounded-2xl border border-slate-700/80 bg-[#07111f] shadow-lg">
          <div ref={mountRef} className="sim-canvas-stage h-[335px] w-full sm:h-[400px]" />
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
              onClick={() => { pulseRef.current.progress = 0; setPlaying(true); }}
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

        {/* Live Telemetry Readouts */}
        {mode === 'anatomy' && (
          <div className="mt-2 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-amber-500/10 p-2">
              <div className="text-[10.5px] font-semibold text-amber-800 dark:text-amber-300">প্রতিসারক কোণ (A)</div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">{effectiveA}°</div>
            </div>
            <div className="rounded-xl bg-emerald-500/10 p-2">
              <div className="text-[10.5px] font-semibold text-emerald-800 dark:text-emerald-300">ছেদ অবস্থান (z)</div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">{sliceZ.toFixed(2)}</div>
            </div>
            <div className="rounded-xl bg-sky-500/10 p-2">
              <div className="text-[10.5px] font-semibold text-sky-800 dark:text-sky-300">প্রধান ছেদ কোণ</div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">90° (MP ⊥ ABC)</div>
            </div>
          </div>
        )}

        {(mode === 'principal' || mode === 'graph') && (
          <div className="mt-2 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
            <div className="rounded-xl bg-white/75 p-2 dark:bg-slate-900/65">
              <div className="text-[10.5px] font-semibold text-slate-500">r₁ + r₂ = A</div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                {trace.tir && trace.tirFace === 1
                  ? '—'
                  : `${trace.r1Deg.toFixed(1)}° + ${trace.r2Deg.toFixed(1)}° = ${effectiveA}°`}
              </div>
            </div>
            <div className="rounded-xl bg-white/75 p-2 dark:bg-slate-900/65">
              <div className="text-[10.5px] font-semibold text-slate-500">নির্গমন কোণ (i₂)</div>
              <div className="text-sm font-bold text-emerald-700 dark:text-emerald-300">
                {trace.tir ? 'TIR!' : `${trace.i2Deg.toFixed(1)}°`}
              </div>
            </div>
            <div className="rounded-xl bg-white/75 p-2 dark:bg-slate-900/65">
              <div className="text-[10.5px] font-semibold text-slate-500">মোট বিচ্যুতি (δ)</div>
              <div className="text-sm font-bold text-rose-600 dark:text-rose-300">
                {trace.tir ? '—' : `${trace.deltaDeg.toFixed(2)}°`}
              </div>
            </div>
            <div className="rounded-xl bg-indigo-500/10 p-2">
              <div className="text-[10.5px] font-semibold text-indigo-700 dark:text-indigo-300">ন্যূনতম বিচ্যুতি (δₘ)</div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                {minDev.possible ? `${minDev.deltaMin.toFixed(2)}°` : 'TIR'}
              </div>
            </div>
          </div>
        )}

        {mode === 'thin' && (
          <div className="mt-2 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-white/75 p-2 dark:bg-slate-900/65">
              <div className="text-[10.5px] font-semibold text-slate-500">সঠিক বিচ্যুতি (স্নেল)</div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                {trace.tir ? 'TIR' : `${trace.deltaDeg.toFixed(2)}°`}
              </div>
            </div>
            <div className="rounded-xl bg-sky-500/10 p-2">
              <div className="text-[10.5px] font-semibold text-sky-800 dark:text-sky-300">সরু সূত্র (μ−1)A</div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">{thinDelta.toFixed(2)}°</div>
            </div>
            <div className={`rounded-xl p-2 ${thinErrPct <= 2 ? 'bg-emerald-500/15' : 'bg-amber-500/15'}`}>
              <div className="text-[10.5px] font-semibold text-slate-600 dark:text-slate-300">পার্থক্য / ত্রুটি</div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">{thinErrPct.toFixed(1)}%</div>
            </div>
          </div>
        )}
      </StickyCanvasShell>

      {/* Interactive δ–i Graph Panel (shown in graph mode) */}
      {mode === 'graph' && graphData && (
        <div className="glass-card rounded-2xl p-3.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Compass className="h-4 w-4 text-sky-600" />
              আপতন কোণ (i) বনাম বিচ্যুতি কোণ (δ) — লেখচিত্রে ক্লিক করে রশ্মি ঘোরান
            </div>
            <button
              type="button"
              onClick={snapToMinDev}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white"
            >
              <Target className="h-3 w-3" /> ন্যূনতম বিচ্যুতিতে যান
            </button>
          </div>
          <svg
            viewBox="0 0 340 162"
            onClick={handleGraphPointer}
            className="h-[175px] w-full cursor-pointer select-none rounded-xl bg-white/80 dark:bg-slate-900/70"
          >
            <line x1="42" y1="140" x2="324" y2="140" stroke="currentColor" strokeOpacity="0.28" strokeWidth="1.2" />
            <line x1="42" y1="22" x2="42" y2="140" stroke="currentColor" strokeOpacity="0.28" strokeWidth="1.2" />
            <path d={graphData.path} fill="none" stroke="#0ea5e9" strokeWidth="2.8" />

            {/* Horizontal conjugate line */}
            {graphData.curPt && graphData.conjPt && (
              <line
                x1={Math.min(graphData.curPt[0], graphData.conjPt[0])}
                y1={graphData.curPt[1]}
                x2={Math.max(graphData.curPt[0], graphData.conjPt[0])}
                y2={graphData.conjPt[1]}
                stroke="#f59e0b"
                strokeWidth="1.5"
                strokeDasharray="4 3"
              />
            )}

            {/* Minimum deviation vertex */}
            {graphData.minPt && (
              <g>
                <line
                  x1={graphData.minPt[0]}
                  y1={graphData.minPt[1]}
                  x2={graphData.minPt[0]}
                  y2="140"
                  stroke="#10b981"
                  strokeDasharray="3 3"
                  strokeWidth="1.2"
                />
                <circle cx={graphData.minPt[0]} cy={graphData.minPt[1]} r="5" fill="#10b981" />
                <text
                  x={graphData.minPt[0]}
                  y={graphData.minPt[1] - 9}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="700"
                  fill="#059669"
                >
                  δₘ={minDev.deltaMin.toFixed(1)}°
                </text>
              </g>
            )}

            {/* Conjugate point i2 */}
            {graphData.conjPt && (
              <g>
                <circle cx={graphData.conjPt[0]} cy={graphData.conjPt[1]} r="4.5" fill="#a855f7" />
                <text x={graphData.conjPt[0]} y={graphData.conjPt[1] - 8} textAnchor="middle" fontSize="9" fill="#9333ea" fontWeight="700">
                  i₂={trace.i2Deg.toFixed(0)}°
                </text>
              </g>
            )}

            {/* Current point i1 */}
            {graphData.curPt && (
              <g>
                <circle cx={graphData.curPt[0]} cy={graphData.curPt[1]} r="5.5" fill="#f43f5e" stroke="#fff" strokeWidth="1.5" />
                <text x={graphData.curPt[0]} y={graphData.curPt[1] + 15} textAnchor="middle" fontSize="9" fill="#e11d48" fontWeight="700">
                  i₁={effectiveI1.toFixed(0)}°
                </text>
              </g>
            )}

            <text x="183" y="156" textAnchor="middle" fontSize="10.5" fill="currentColor" opacity="0.75">
              আপতন কোণ i (°) →
            </text>
            <text x="14" y="82" textAnchor="middle" fontSize="10.5" fill="currentColor" opacity="0.75" transform="rotate(-90 14 82)">
              বিচ্যুতি δ (°)
            </text>
          </svg>
        </div>
      )}

      {/* Controls Dock */}
      <div className="glass-card rounded-2xl p-3.5 space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block space-y-1 text-xs font-bold text-slate-700 dark:text-slate-200">
            <div className="flex justify-between">
              <span>প্রিজম কোণ (A)</span>
              <span>{effectiveA}°</span>
            </div>
            <input
              type="range"
              min={mode === 'thin' ? 2 : 20}
              max={mode === 'thin' ? 45 : 75}
              step={1}
              value={effectiveA}
              onChange={(e) => setApexA(Number(e.target.value))}
              className="w-full accent-amber-500"
            />
          </label>

          {mode !== 'anatomy' ? (
            <label className="block space-y-1 text-xs font-bold text-slate-700 dark:text-slate-200">
              <div className="flex justify-between">
                <span>আপতন কোণ (i₁)</span>
                <span>{effectiveI1.toFixed(1)}°</span>
              </div>
              <input
                type="range"
                min={mode === 'thin' ? 1 : 5}
                max={mode === 'thin' ? 35 : 85}
                step={0.5}
                value={effectiveI1}
                onChange={(e) => setI1(Number(e.target.value))}
                className="w-full accent-sky-600"
              />
            </label>
          ) : (
            <label className="block space-y-1 text-xs font-bold text-slate-700 dark:text-slate-200">
              <div className="flex justify-between">
                <span>প্রধান ছেদ সরণ (z)</span>
                <span>{sliceZ.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={-1.25}
                max={1.25}
                step={0.05}
                value={sliceZ}
                onChange={(e) => setSliceZ(Number(e.target.value))}
                className="w-full accent-emerald-600"
              />
            </label>
          )}
        </div>

        {mode === 'anatomy' ? (
          <label className="block space-y-1 text-xs font-bold text-slate-700 dark:text-slate-200">
            <div className="flex justify-between">
              <span>তলসমূহ আলাদা করে দেখুন</span>
              <span>{Math.round(explode * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={explode}
              onChange={(e) => setExplode(Number(e.target.value))}
              className="w-full accent-indigo-600"
            />
          </label>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block space-y-1 text-xs font-bold text-slate-700 dark:text-slate-200">
              <div className="flex justify-between">
                <span>প্রিজমের প্রতিসরাঙ্ক (μ)</span>
                <span>{mu.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={1.2}
                max={2.42}
                step={0.01}
                value={mu}
                onChange={(e) => setMu(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </label>
            <div className="space-y-1">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-200">চারপাশের মাধ্যম</div>
              <div className="flex flex-wrap gap-1.5">
                {ENV_PRESETS.map((env) => (
                  <button
                    key={env.label}
                    type="button"
                    onClick={() => setMuEnv(env.value)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                      Math.abs(muEnv - env.value) < 0.01
                        ? 'bg-cyan-600 text-white'
                        : 'glass-pill text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {env.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {mode !== 'anatomy' && (
            <>
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-bold text-white"
              >
                {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {playing ? 'রশ্মি থামান' : 'রশ্মি চালান'}
              </button>
              <button
                type="button"
                onClick={snapToMinDev}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
              >
                <Target className="h-3.5 w-3.5" /> ন্যূনতম বিচ্যুতি
              </button>
            </>
          )}
          {mode === 'thin' && (
            <button
              type="button"
              onClick={() => setWhiteLight((w) => !w)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold ${
                whiteLight ? 'bg-purple-600 text-white' : 'glass-pill text-slate-700 dark:text-slate-200'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" /> {whiteLight ? 'সাদা আলোর বর্ণালি চালু' : 'একবর্ণী রশ্মি'}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setApexA(mode === 'thin' ? 6 : 60);
              setI1(mode === 'thin' ? 5 : 48.6);
              setMu(1.5);
              setMuEnv(1.0);
              setSliceZ(0);
              setExplode(0);
            }}
            className="glass-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold"
          >
            <RotateCcw className="h-3.5 w-3.5" /> রিসেট
          </button>
        </div>
      </div>
    </div>
  );
}

function heightOrFallback(h) {
  return h > 0 ? h : 300;
}
