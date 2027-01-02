import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CheckCircle2, Pause, Play, RotateCcw } from 'lucide-react';
import { FormulaRenderer } from '../../components/FormulaRenderer';
import { RichMathText } from '../../components/RichMathText';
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
  createSilveredMirror,
  detectSoftwareGl,
  disposeObject,
  scheduleAfterDraw,
  setupStudioEnvironment,
  spawnArrowTrack,
  updateArrowTrack,
  useIsDarkMode,
} from './optics3DUtils';

const LAB_MODES = [
  { id: 'rotating-mirror', label: 'দর্পণ θ ঘূর্ণন → রশ্মি ২θ' },
  { id: 'multiple-images', label: 'হেলানো দর্পণে বহু প্রতিবিম্ব' },
  { id: 'min-height', label: 'পূর্ণ দেহ দর্শনে H/2 দর্পণ' },
  { id: 'mirror-velocity', label: 'চলন্ত বস্তু ও দর্পণে বেগ' },
];

const WORKED_EXAMPLES = [
  {
    title: 'দুটি হেলানো সমতল দর্পণে গঠিত প্রতিবিম্বের সংখ্যা নির্ণয়',
    problem: 'দুটি সমতল দর্পণ পরস্পরের সাথে 40° কোণে হেলানো আছে। এদের মাঝখানে প্রতিসম ও অপ্রতিসম অবস্থানে একটি বস্তু রাখলে কয়টি প্রতিবিম্ব তৈরি হবে?',
    latex: 'm = \\frac{360^\\circ}{40^\\circ} = 9 \\;(\\text{বিজোড়}) \\implies n_{\\text{অপ্রতিসম}} = 9,\\quad n_{\\text{প্রতিসম}} = 9 - 1 = 8',
    steps: [
      'প্রথমে m = 360° / θ = 360° / 40° = 9 হিসাব করি।',
      'm যদি জোড় হয় তবে সর্বদা n = m − 1টি প্রতিবিম্ব হয়।',
      'এখানে m = 9 (বিজোড়); তাই বস্তু কোণের সমদ্বিখণ্ডকের ওপর (প্রতিসম) থাকলে n = 9 − 1 = 8টি, আর অপ্রতিসম অবস্থানে থাকলে n = 9টি প্রতিবিম্ব গঠিত হবে।',
    ],
    ans: 'প্রতিসম অবস্থানে ৮টি, অপ্রতিসম অবস্থানে ৯টি',
  },
  {
    title: 'স্থির আপতিত রশ্মির সামনে দর্পণ ঘূর্ণনে প্রতিফলিত রশ্মির সরণ',
    problem: 'একটি সমতল দর্পণের ওপর স্থিরভাবে একটি লেজার রশ্মি পড়ছে। দর্পণটিকে 12° ঘোরানো হলে দর্পণ থেকে 2.5 m দূরের পর্দায় আলোক বিন্দুটি কতটুকু সরে যাবে?',
    latex: '\\Delta r = 2\\theta = 24^\\circ \\implies s = D \\tan(24^\\circ) = 2.5 \\times 0.4452 \\approx 1.11\\text{ m}',
    steps: [
      'দর্পণ θ = 12° ঘোরানো হলে প্রতিফলিত রশ্মি 2θ = 24° কোণে ঘুরে যায়।',
      'দূরবর্তী পর্দায় (প্রাথমিক অবস্থায় লম্ব আপতনে) সরণ s ≈ D tan(2θ) = 2.5 × tan(24°)।',
      'মান বসিয়ে s ≈ 1.11 m (অপটিক্যাল লিভার নীতি)।',
    ],
    ans: 'প্রতিফলিত রশ্মি 24° ঘুরবে, পর্দায় সরণ ≈ 1.11 m',
  },
  {
    title: 'সম্পূর্ণ প্রতিবিম্ব দেখার ন্যূনতম দর্পণ ও চলন্ত দর্পণে বেগ',
    problem: '1.70 m লম্বা একজন ব্যক্তি নিজের পুরো শরীর দেখতে চাইলে কমপক্ষে কত উঁচু সমতল দর্পণ লাগবে? এবং তিনি স্থির দর্পণের দিকে 2 m/s বেগে দৌড়ালে তার সাপেক্ষে প্রতিবিম্বের আপেক্ষিক বেগ কত?',
    latex: 'H_{\\min} = \\frac{H}{2} = 0.85\\text{ m}, \\qquad v_{i/o} = v_o - (-v_o) = 2v_o = 4\\text{ m/s}',
    steps: [
      'পূর্ণ দেহ দেখার জন্য ন্যূনতম দর্পণের উচ্চতা H_min = H / 2 = 1.70 / 2 = 0.85 m (বস্তুর দূরত্বের ওপর নির্ভর করে না)।',
      'দর্পণ স্থির থাকলে বস্তু 2 m/s বেগে দর্পণের দিকে এগোলে প্রতিবিম্বও 2 m/s বেগে বিপরীত দিক থেকে আসে।',
      'অতএব ব্যক্তির সাপেক্ষে প্রতিবিম্বের আপেক্ষিক বেগ = 2 − (−2) = 4 m/s।',
    ],
    ans: 'ন্যূনতম উচ্চতা 0.85 m, আপেক্ষিক বেগ 4 m/s',
  },
];

const PLANE_MIRROR_MCQS = [
  {
    q: 'দুটি সমতল দর্পণ পরস্পরের সাথে 60° কোণে স্থাপিত হলে এদের মধ্যে থাকা বস্তুর মোট প্রতিবিম্বের সংখ্যা কত?',
    opts: ['৪টি', '৫টি', '৬টি', 'অসীম'],
    ans: 1,
    exp: 'm = 360° / 60° = 6 (জোড় সংখ্যা)। জোড় হলে সর্বদা প্রতিবিম্বের সংখ্যা n = m − 1 = 5টি।',
  },
  {
    q: 'দুটি সমতল দর্পণ পরস্পর সমান্তরাল (θ = 0°) রেখে মাঝখানে একটি মোমবাতি রাখলে কয়টি প্রতিবিম্ব দেখা যাবে?',
    opts: ['১টি', '২টি', '৪টি', 'অসীম সংখ্যক'],
    ans: 3,
    exp: 'θ = 0° হলে n = 360° / 0° = ∞; অর্থাৎ পরপর প্রতিফলনে অসীম সংখ্যক প্রতিবিম্ব গঠিত হয় (যেমন সেলুনের আয়না)।',
  },
  {
    q: 'একজন 1.8 m উচ্চতার মানুষ নিজের সম্পূর্ণ দেহ দেখতে চাইলে দেয়ালে কমপক্ষে কত দৈর্ঘ্যের সমতল দর্পণ বসাতে হবে?',
    opts: ['0.45 m', '0.90 m', '1.35 m', '1.80 m'],
    ans: 1,
    exp: 'ন্যূনতম দর্পণের উচ্চতা ব্যক্তির মোট উচ্চতার অর্ধেক = 1.8 / 2 = 0.90 m।',
  },
  {
    q: 'আপতিত রশ্মি স্থির রেখে একটি সমতল দর্পণকে 18° কোণে ঘোরানো হলে প্রতিফলিত রশ্মি কত কোণে ঘুরবে?',
    opts: ['9°', '18°', '36°', '72°'],
    ans: 2,
    exp: 'দর্পণ θ ঘুরলে অভিলম্ব θ ঘুরে যায়, ফলে আপতন ও প্রতিফলন উভয় কোণ θ করে বদলায় এবং মোট ঘূর্ণন 2θ = 36° হয়।',
  },
  {
    q: 'স্থির বস্তুর সামনে একটি সমতল দর্পণ 3 m/s বেগে বস্তুর দিকে এগিয়ে এলে প্রতিবিম্বটি কত বেগে বস্তুর দিকে এগোবে?',
    opts: ['1.5 m/s', '3 m/s', '6 m/s', '9 m/s'],
    ans: 2,
    exp: 'v_i = 2v_m − v_o = 2(3) − 0 = 6 m/s বেগে প্রতিবিম্ব এগিয়ে আসবে।',
  },
];

function computeImageCount(thetaDeg, symmetric) {
  if (thetaDeg <= 0) return Infinity;
  const m = 360 / thetaDeg;
  const floorM = Math.floor(m + 1e-6);
  const isInt = Math.abs(m - floorM) < 1e-4;
  if (isInt) {
    if (floorM % 2 === 0) return floorM - 1;
    return symmetric ? floorM - 1 : floorM;
  }
  return floorM;
}

export function OpticsPlaneMirrorGeometry3DLab({ activeTab = 'simulation' }) {
  const isDark = useIsDarkMode();
  const [mode, setMode] = useState('rotating-mirror');

  // Mode 1: Rotating mirror
  const [tiltDeg, setTiltDeg] = useState(15);

  // Mode 2: Multiple images
  const [mirrorAngleDeg, setMirrorAngleDeg] = useState(60);
  const [symmetricPos, setSymmetricPos] = useState(true);

  // Mode 3: Minimum height H/2
  const [personHeightM, setPersonHeightM] = useState(1.68);
  const [personDistM, setPersonDistM] = useState(2.2);

  // Mode 4: Velocity
  const [vObj, setVObj] = useState(2.0);
  const [vMirror, setVMirror] = useState(1.5);

  const [playing, setPlaying] = useState(true);
  const [mcqPicks, setMcqPicks] = useState({});

  const mountRef = useRef(null);
  const threeRef = useRef(null);
  const animRef = useRef({ progress: 0, playing: true, tracks: [], dynamicRefs: null });

  useEffect(() => {
    animRef.current.playing = playing;
  }, [playing]);

  const imgCount = useMemo(() => computeImageCount(mirrorAngleDeg, symmetricPos), [mirrorAngleDeg, symmetricPos]);
  const minMirrorM = personHeightM / 2;
  const vImage = 2 * vMirror - vObj;
  const vRelToObj = vImage - vObj; // 2*(vMirror - vObj)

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
    camera.position.set(0.5, 4.2, 10.6);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4.2;
    controls.maxDistance = 22.0;
    controls.target.set(0, 0.1, 0);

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
        animRef.current.progress = (animRef.current.progress + dt * 0.36) % 1.0;
      }
      const tracks = animRef.current.tracks;
      for (let i = 0; i < tracks.length; i++) updateArrowTrack(tracks[i], animRef.current.progress);

      // Update live moving mirror/object positions if in mirror-velocity mode
      const dyn = animRef.current.dynamicRefs;
      if (dyn) {
        const s = Math.sin(animRef.current.progress * Math.PI * 2) * 0.65;
        const mPos = s * (dyn.vm / 4);
        const oPos = -2.2 + s * (dyn.vo / 4);
        const iPos = 2 * mPos - oPos;
        dyn.mirrorGrp.position.x = mPos;
        dyn.objGrp.position.x = oPos;
        dyn.imgGrp.position.x = iPos;
      }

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
    if (mode === 'multiple-images') {
      api.camera.position.set(0.0, 7.6, 5.4);
      api.controls.target.set(0, 0.0, 0.4);
    } else if (mode === 'min-height') {
      api.camera.position.set(0.2, 2.0, 10.6);
      api.controls.target.set(0, 0.35, 0);
    } else {
      api.camera.position.set(0.4, 3.2, 10.2);
      api.controls.target.set(0, 0.25, 0);
    }
    api.controls.update();
  }, [mode]);

  // Build 3D Geometry
  useEffect(() => {
    const api = threeRef.current;
    if (!api) return;
    const { root } = api;
    while (root.children.length > 0) {
      const c = root.children[0];
      root.remove(c);
      disposeObject(c);
    }
    animRef.current.dynamicRefs = null;
    const tracks = [];

    root.add(createOpticalBenchFloor(isDark, -2.15, 22));

    // =========================================================
    // 1. ROTATING MIRROR (দর্পণ θ ঘূর্ণন -> রশ্মি 2θ)
    // =========================================================
    if (mode === 'rotating-mirror') {
      const pivot = new THREE.Vector3(0, 0.1, 0);

      // Reference unrotated mirror outline (dashed horizontal)
      addDashedSegment(root, new THREE.Vector3(-2.4, 0.1, 0), new THREE.Vector3(2.4, 0.1, 0), 0x94a3b8, 0.14, 0.08, 0.6);
      addDashedSegment(root, pivot, new THREE.Vector3(0, 3.6, 0), OPTICS_DARKROOM.normal, 0.12, 0.08, 0.65);

      // Rotated Mirror by +tiltDeg around Z
      const thetaRad = THREE.MathUtils.degToRad(tiltDeg);
      const mirror = createSilveredMirror(4.2, 2.0, 0.1);
      mirror.position.copy(pivot);
      mirror.rotation.z = thetaRad;
      root.add(mirror);

      // Rotated normal
      const nVec = new THREE.Vector3(-Math.sin(thetaRad), Math.cos(thetaRad), 0);
      addDashedSegment(root, pivot, pivot.clone().addScaledVector(nVec, 3.3), 0x38bdf8, 0.12, 0.08, 0.9);

      // Fixed incident vertical beam coming down from top (along -Y)
      const pSource = new THREE.Vector3(0, 3.9, 0);
      addArrowSegment(root, pSource, pivot, 0.042, OPTICS_DARKROOM.incident);

      // Reference reflected straight up (0 tilt)
      addDashedSegment(root, pivot, new THREE.Vector3(0, 3.9, 0), 0xfde047, 0.12, 0.08, 0.45);

      // New reflected beam rotated by 2*theta!
      const twoTheta = 2 * thetaRad;
      const reflDir = new THREE.Vector3(-Math.sin(twoTheta), Math.cos(twoTheta), 0).normalize();
      const pReflEnd = pivot.clone().addScaledVector(reflDir, 3.9);
      addArrowSegment(root, pivot, pReflEnd, 0.042, OPTICS_DARKROOM.emergent);

      const hit = createHitGlowSpot(0xfacc15, 0.14);
      hit.position.copy(pivot);
      root.add(hit);

      // Angle arc showing 2*theta between vertical and new reflected ray
      if (Math.abs(tiltDeg) >= 2) {
        addAngleArc(root, pivot, new THREE.Vector3(0, 1, 0), reflDir, 1.85, OPTICS_DARKROOM.emergent);
      }

      spawnArrowTrack(root, tracks, [pSource, pivot, pReflEnd], OPTICS_DARKROOM.emergent, {
        count: 2,
        scale: 0.92,
        speedFactor: 0.85,
      });

      const lIn = createLabelSprite('স্থির আপতিত রশ্মি', { color: '#fde047', scale: 0.34 });
      lIn.position.set(1.4, 3.55, 0.15);
      root.add(lIn);

      const lTilt = createLabelSprite(`দর্পণ ঘূর্ণন θ = ${tiltDeg}°`, { color: '#7dd3fc', border: 'rgba(56,189,248,0.8)', scale: 0.34 });
      lTilt.position.set(-2.35, -0.55, 0.25);
      root.add(lTilt);

      const lOut = createLabelSprite(`প্রতিফলিত রশ্মি ২θ = ${2 * tiltDeg}°`, {
        color: '#86efac',
        border: 'rgba(74,222,128,0.85)',
        scale: 0.36,
      });
      lOut.position.set(pReflEnd.x - 0.3, pReflEnd.y + 0.35, 0.15);
      root.add(lOut);
    }

    // =========================================================
    // 2. MULTIPLE IMAGES IN TWO ANGLED MIRRORS (হেলানো দর্পণ)
    // =========================================================
    else if (mode === 'multiple-images') {
      const yPlane = 0.0;
      const apex = new THREE.Vector3(0, yPlane, -2.0);
      const halfAngle = THREE.MathUtils.degToRad(mirrorAngleDeg / 2);
      const armLen = 3.8;

      // Build Mirror 1 (left) and Mirror 2 (right) meeting at apex
      [-1, 1].forEach((sgn) => {
        const ang = sgn * halfAngle;
        const mid = new THREE.Vector3(
          apex.x + Math.sin(ang) * (armLen / 2),
          yPlane + 0.55,
          apex.z + Math.cos(ang) * (armLen / 2)
        );
        const mirrorPlate = new THREE.Mesh(
          new THREE.BoxGeometry(0.1, 1.3, armLen),
          new THREE.MeshStandardMaterial({ color: 0xbae6fd, emissive: 0x0284c7, emissiveIntensity: 0.24, metalness: 0.9, roughness: 0.1 })
        );
        mirrorPlate.position.copy(mid);
        mirrorPlate.rotation.y = ang;
        root.add(mirrorPlate);

        const edge = new THREE.LineSegments(
          new THREE.EdgesGeometry(mirrorPlate.geometry),
          new THREE.LineBasicMaterial({ color: 0x38bdf8, toneMapped: false, fog: false })
        );
        edge.position.copy(mid);
        edge.rotation.y = ang;
        root.add(edge);
      });

      // Object between the two mirrors on a circle of radius R = 2.35
      const R = 2.35;
      const objOffset = symmetricPos ? 0 : THREE.MathUtils.degToRad(Math.min(10, mirrorAngleDeg * 0.2));
      const objPos = new THREE.Vector3(
        apex.x + Math.sin(objOffset) * R,
        yPlane + 0.45,
        apex.z + Math.cos(objOffset) * R
      );

      // Dashed virtual circle passing through all images!
      const circlePts = [];
      for (let k = 0; k <= 64; k++) {
        const a = (k / 64) * Math.PI * 2;
        circlePts.push(new THREE.Vector3(apex.x + Math.sin(a) * R, yPlane + 0.05, apex.z + Math.cos(a) * R));
      }
      const circleGeom = new THREE.BufferGeometry().setFromPoints(circlePts);
      const circleMat = new THREE.LineDashedMaterial({ color: 0xa855f7, dashSize: 0.18, gapSize: 0.12 });
      const circleLine = new THREE.Line(circleGeom, circleMat);
      circleLine.computeLineDistances();
      root.add(circleLine);

      // Real Object sphere/pillar
      const objPin = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 0.72, 16),
        new THREE.MeshBasicMaterial({ color: 0x4ade80, toneMapped: false, fog: false })
      );
      objPin.position.copy(objPos);
      root.add(objPin);
      const lObj = createLabelSprite('মূল বস্তু O', { color: '#86efac', border: 'rgba(74,222,128,0.85)', scale: 0.34 });
      lObj.position.set(objPos.x, objPos.y + 0.75, objPos.z);
      root.add(lObj);

      // Generate reflected virtual image positions around the circle!
      const totalShow = Math.min(11, Number.isFinite(imgCount) ? imgCount : 8);
      for (let k = 1; k <= totalShow; k++) {
        const side = k % 2 === 1 ? 1 : -1;
        const step = Math.ceil(k / 2);
        const imgAngle = side * step * THREE.MathUtils.degToRad(mirrorAngleDeg) + (k % 2 === 0 ? objOffset : -objOffset);
        const imgPos = new THREE.Vector3(
          apex.x + Math.sin(imgAngle) * R,
          yPlane + 0.42,
          apex.z + Math.cos(imgAngle) * R
        );
        const imgPin = new THREE.Mesh(
          new THREE.ConeGeometry(0.13, 0.58, 14),
          new THREE.MeshBasicMaterial({ color: 0xfacc15, toneMapped: false, fog: false })
        );
        imgPin.position.copy(imgPos);
        root.add(imgPin);
      }

      // Draw a representative reflection ray from Object -> Mirror 1 -> Mirror 2 -> Viewer
      const m1Hit = new THREE.Vector3(
        apex.x - Math.sin(halfAngle) * (R * 0.72),
        yPlane + 0.45,
        apex.z + Math.cos(halfAngle) * (R * 0.72)
      );
      const m2Hit = new THREE.Vector3(
        apex.x + Math.sin(halfAngle) * (R * 0.85),
        yPlane + 0.45,
        apex.z + Math.cos(halfAngle) * (R * 0.85)
      );
      const viewer = new THREE.Vector3(-0.35, yPlane + 0.45, apex.z + R + 1.15);
      addArrowSegment(root, objPos, m1Hit, 0.032, OPTICS_DARKROOM.incident);
      addArrowSegment(root, m1Hit, m2Hit, 0.032, OPTICS_DARKROOM.refracted);
      addArrowSegment(root, m2Hit, viewer, 0.032, OPTICS_DARKROOM.emergent);
      spawnArrowTrack(root, tracks, [objPos, m1Hit, m2Hit, viewer], OPTICS_DARKROOM.emergent, {
        count: 2,
        scale: 0.88,
        speedFactor: 0.85,
      });

      const lCount = createLabelSprite(`θ = ${mirrorAngleDeg}° → প্রতিবিম্ব সংখ্যা n = ${imgCount}টি`, {
        color: '#fde047',
        border: 'rgba(250,204,21,0.85)',
        scale: 0.36,
      });
      lCount.position.set(0, 1.45, apex.z - 0.3);
      root.add(lCount);
    }

    // =========================================================
    // 3. MINIMUM MIRROR HEIGHT H/2 (পূর্ণ দেহ দর্শন)
    // =========================================================
    else if (mode === 'min-height') {
      const personX = -2.2 - (personDistM - 1.5) * 0.45;
      const mirrorX = 2.05;
      const floorY = -1.65;
      const hTotal = personHeightM * 1.95; // visual scale
      const footY = floorY;
      const headY = footY + hTotal;
      const eyeY = headY - 0.22;

      // Full body stick person
      addArrowSegment(root, new THREE.Vector3(personX, footY, 0), new THREE.Vector3(personX, headY, 0), 0.065, 0x4ade80);
      const headSphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 16, 14),
        new THREE.MeshBasicMaterial({ color: 0x4ade80, toneMapped: false, fog: false })
      );
      headSphere.position.set(personX, headY + 0.08, 0);
      root.add(headSphere);

      // Exact required H/2 mirror vertical span!
      const mirrorTopY = (headY + eyeY) / 2;
      const mirrorBottomY = (footY + eyeY) / 2;
      const mirrorHeightVis = mirrorTopY - mirrorBottomY;
      const mirrorCenterY = (mirrorTopY + mirrorBottomY) / 2;

      const mirror = createSilveredMirror(0.16, mirrorHeightVis, 1.55);
      mirror.position.set(mirrorX, mirrorCenterY, 0);
      mirror.rotation.y = Math.PI / 2;
      root.add(mirror);

      // Virtual full body image behind mirror at + (mirrorX - personX)
      const imgX = mirrorX + (mirrorX - personX);
      addDashedSegment(root, new THREE.Vector3(imgX, footY, 0), new THREE.Vector3(imgX, headY, 0), 0xa855f7, 0.14, 0.08, 0.88);

      const pEye = new THREE.Vector3(personX, eyeY, 0);
      const pHead = new THREE.Vector3(personX, headY, 0);
      const pFoot = new THREE.Vector3(personX, footY, 0);
      const pMirTop = new THREE.Vector3(mirrorX, mirrorTopY, 0);
      const pMirBot = new THREE.Vector3(mirrorX, mirrorBottomY, 0);

      // Ray from Head -> Mirror Top -> Eye
      addArrowSegment(root, pHead, pMirTop, 0.032, OPTICS_DARKROOM.incident);
      addArrowSegment(root, pMirTop, pEye, 0.032, OPTICS_DARKROOM.emergent);
      addDashedSegment(root, pMirTop, new THREE.Vector3(imgX, headY, 0), 0xa855f7, 0.12, 0.08, 0.72);

      // Ray from Foot -> Mirror Bottom -> Eye
      addArrowSegment(root, pFoot, pMirBot, 0.032, OPTICS_DARKROOM.incident);
      addArrowSegment(root, pMirBot, pEye, 0.032, OPTICS_DARKROOM.refracted);
      addDashedSegment(root, pMirBot, new THREE.Vector3(imgX, footY, 0), 0xa855f7, 0.12, 0.08, 0.72);

      spawnArrowTrack(root, tracks, [pHead, pMirTop, pEye], OPTICS_DARKROOM.emergent, { count: 1, scale: 0.88, speedFactor: 0.85 });
      spawnArrowTrack(root, tracks, [pFoot, pMirBot, pEye], OPTICS_DARKROOM.refracted, { count: 1, scale: 0.88, speedFactor: 0.85, phaseBase: 0.35 });

      const lPerson = createLabelSprite(`ব্যক্তির উচ্চতা H = ${personHeightM.toFixed(2)} m`, { color: '#86efac', border: 'rgba(74,222,128,0.82)', scale: 0.34 });
      lPerson.position.set(personX, headY + 0.55, 0.15);
      root.add(lPerson);

      const lMir = createLabelSprite(`ন্যূনতম দর্পণ H/2 = ${minMirrorM.toFixed(2)} m`, { color: '#fde047', border: 'rgba(250,204,21,0.84)', scale: 0.34 });
      lMir.position.set(mirrorX, mirrorTopY + 0.55, 0.15);
      root.add(lMir);

      const lImg = createLabelSprite('অসদ পূর্ণ বিম্ব', { color: '#e9d5ff', border: 'rgba(192,132,252,0.8)', scale: 0.33 });
      lImg.position.set(imgX, headY + 0.5, 0.15);
      root.add(lImg);
    }

    // =========================================================
    // 4. VELOCITY OF IMAGE WITH MOVING MIRROR & OBJECT
    // =========================================================
    else if (mode === 'mirror-velocity') {
      addDashedSegment(root, new THREE.Vector3(-5.2, 0, 0), new THREE.Vector3(5.2, 0, 0), OPTICS_DARKROOM.normal, 0.15, 0.09, 0.68);

      const mirrorGrp = new THREE.Group();
      const mPlate = createSilveredMirror(0.16, 2.5, 1.8);
      mPlate.rotation.y = Math.PI / 2;
      mirrorGrp.add(mPlate);
      const lMir = createLabelSprite(`দর্পণ বেগ vₘ = ${vMirror.toFixed(1)} m/s`, { color: '#7dd3fc', border: 'rgba(56,189,248,0.82)', scale: 0.34 });
      lMir.position.set(0, 1.72, 0.15);
      mirrorGrp.add(lMir);
      root.add(mirrorGrp);

      const objGrp = new THREE.Group();
      objGrp.position.set(-2.2, 0, 0);
      addArrowSegment(objGrp, new THREE.Vector3(0, -0.6, 0), new THREE.Vector3(0, 1.0, 0), 0.06, OPTICS_DARKROOM.emergent);
      const lObj = createLabelSprite(`বস্তু (vₒ = ${vObj.toFixed(1)} m/s)`, { color: '#86efac', border: 'rgba(74,222,128,0.82)', scale: 0.34 });
      lObj.position.set(0, 1.4, 0.15);
      objGrp.add(lObj);
      root.add(objGrp);

      const imgGrp = new THREE.Group();
      imgGrp.position.set(2.2, 0, 0);
      addDashedSegment(imgGrp, new THREE.Vector3(0, -0.6, 0), new THREE.Vector3(0, 1.0, 0), 0xa855f7, 0.13, 0.08, 0.9);
      const lImg = createLabelSprite(`প্রতিবিম্ব বেগ vᵢ = ${vImage.toFixed(1)} m/s`, { color: '#fde047', border: 'rgba(250,204,21,0.84)', scale: 0.34 });
      lImg.position.set(0, 1.4, 0.15);
      imgGrp.add(lImg);
      root.add(imgGrp);

      animRef.current.dynamicRefs = { mirrorGrp, objGrp, imgGrp, vo: vObj, vm: vMirror };
    }

    animRef.current.tracks = tracks;
  }, [mode, tiltDeg, mirrorAngleDeg, symmetricPos, imgCount, personHeightM, personDistM, minMirrorM, vObj, vMirror, vImage, isDark]);

  if (activeTab === 'formula') {
    return (
      <div className="space-y-4">
        <div className="glass-card rounded-2xl p-4 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">সমতল দর্পণের জ্যামিতি, বহু প্রতিবিম্ব ও ঘূর্ণনের সূত্র</h2>
          <FormulaRenderer latex="\Delta r = 2\theta \qquad n = \frac{360^\circ}{\theta} - 1 \qquad H_{\min} = \frac{H}{2} \qquad v_i = 2v_m - v_o" />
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
          {PLANE_MIRROR_MCQS.map((item, idx) => (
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
      why: 'সমতল দর্পণে প্রতিবিম্ব সর্বদা দর্পণ থেকে বস্তুর সমান দূরত্বে পেছনে গঠিত হয়। ফলে দর্পণ θ কোণে ঘুরলে অভিলম্ব θ ঘোরে এবং প্রতিফলিত রশ্মি 2θ কোণে ঘুরে যায়; আর দুটি হেলানো দর্পণের মাঝের বস্তু পরপর প্রতিফলিত হয়ে একটি কাল্পনিক বৃত্তের পরিধিতে একাধিক প্রতিবিম্ব সৃষ্টি করে।',
      practical: 'ল্যাবরেটরিতে দুটি সমতল দর্পণকে প্রোটেক্টর বোর্ডে ৬০° ও ৯০° কোণে বসিয়ে মাঝে একটি পিন রাখলে যথাক্রমে ৫টি ও ৩টি প্রতিবিম্ব সরাসরি গুণে ফর্মুলা যাচাই করা যায়। এছাড়া দর্পণ ঘূর্ণন পরীক্ষায় একটি লেজার পয়েন্টারের দেয়াল-সরণ মেপে Δr = 2θ প্রমাণ করা সহজ।',
      application: 'সাবমেরিনের পেরিস্কোপ (৪৫° কোণে দুটি দর্পণ), রঙিন নকশার ক্যালাইডোস্কোপ (৬০° কোণে তিনটি দর্পণ), সূক্ষ্ম কোণ মাপার সেক্সট্যান্ট যন্ত্র এবং মিরর গ্যালভানোমিটারে (অপটিক্যাল লিভার) এই নীতি ব্যবহৃত হয়।',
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

      <StickyCanvasShell title="3D সমতল দর্পণ জ্যামিতি, বহু প্রতিবিম্ব ও দর্পণ ঘূর্ণন">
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
          {mode === 'rotating-mirror' && (
            <>
              <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300">দর্পণ ঘূর্ণন (θ)</div><div className="text-sm font-bold">{tiltDeg}°</div></div>
              <div className="rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300">রশ্মি ঘূর্ণন (২θ)</div><div className="text-sm font-bold">{2 * tiltDeg}°</div></div>
              <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">অভিলম্ব কোণ</div><div className="text-sm font-bold">{tiltDeg}°</div></div>
              <div className="rounded-xl bg-indigo-500/10 p-2"><div className="text-[10.5px] text-indigo-800 dark:text-indigo-300">আপতন ও প্রতিফলন</div><div className="text-sm font-bold">{Math.abs(tiltDeg)}° = {Math.abs(tiltDeg)}°</div></div>
            </>
          )}
          {mode === 'multiple-images' && (
            <>
              <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300">মধ্যবর্তী কোণ (θ)</div><div className="text-sm font-bold">{mirrorAngleDeg}°</div></div>
              <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">৩৬০° / θ</div><div className="text-sm font-bold">{(360 / mirrorAngleDeg).toFixed(2)}</div></div>
              <div className="rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300">মোট প্রতিবিম্ব (n)</div><div className="text-sm font-bold">{imgCount}টি</div></div>
              <div className="rounded-xl bg-indigo-500/10 p-2"><div className="text-[10.5px] text-indigo-800 dark:text-indigo-300">অবস্থান</div><div className="text-sm font-bold">{symmetricPos ? 'প্রতিসম' : 'অপ্রতিসম'}</div></div>
            </>
          )}
          {mode === 'min-height' && (
            <>
              <div className="rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300">ব্যক্তির উচ্চতা (H)</div><div className="text-sm font-bold">{personHeightM.toFixed(2)} m</div></div>
              <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">ন্যূনতম দর্পণ (H/2)</div><div className="text-sm font-bold">{minMirrorM.toFixed(2)} m</div></div>
              <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300">ব্যক্তির দূরত্ব</div><div className="text-sm font-bold">{personDistM.toFixed(1)} m</div></div>
              <div className="rounded-xl bg-indigo-500/10 p-2"><div className="text-[10.5px] text-indigo-800 dark:text-indigo-300">দূরত্ব নির্ভরতা</div><div className="text-sm font-bold">নিরপেক্ষ!</div></div>
            </>
          )}
          {mode === 'mirror-velocity' && (
            <>
              <div className="rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300"><RichMathText text="বস্তুর বেগ (v_o)" /></div><div className="text-sm font-bold">{vObj.toFixed(1)} m/s</div></div>
              <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300"><RichMathText text="দর্পণের বেগ (v_m)" /></div><div className="text-sm font-bold">{vMirror.toFixed(1)} m/s</div></div>
              <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300"><RichMathText text="বিম্বের বেগ (v_i)" /></div><div className="text-sm font-bold">{vImage.toFixed(1)} m/s</div></div>
              <div className="rounded-xl bg-indigo-500/10 p-2"><div className="text-[10.5px] text-indigo-800 dark:text-indigo-300">আপেক্ষিক বেগ</div><div className="text-sm font-bold">{Math.abs(vRelToObj).toFixed(1)} m/s</div></div>
            </>
          )}
        </div>
      </StickyCanvasShell>

      <div className="glass-card rounded-2xl p-3.5 space-y-3">
        {mode === 'rotating-mirror' && (
          <label className="block text-xs font-bold">দর্পণের ঘূর্ণন কোণ θ: {tiltDeg}° (প্রতিফলিত রশ্মি ঘুরবে {2 * tiltDeg}°)
            <input type="range" min={-30} max={30} step={1} value={tiltDeg} onChange={(e) => setTiltDeg(Number(e.target.value))} className="w-full accent-sky-600" />
          </label>
        )}

        {mode === 'multiple-images' && (
          <div className="space-y-2.5 text-xs font-bold">
            <label className="block">দুটি দর্পণের মধ্যবর্তী কোণ θ: {mirrorAngleDeg}°
              <input type="range" min={30} max={120} step={5} value={mirrorAngleDeg} onChange={(e) => setMirrorAngleDeg(Number(e.target.value))} className="w-full accent-sky-600" />
            </label>
            <div className="flex flex-wrap gap-1.5">
              {[40, 45, 60, 72, 90, 120].map((deg) => (
                <button key={deg} type="button" onClick={() => setMirrorAngleDeg(deg)} className={`rounded-lg px-2.5 py-1 text-xs font-bold ${mirrorAngleDeg === deg ? 'bg-amber-600 text-white' : 'glass-pill'}`}>
                  {deg}°
                </button>
              ))}
              <button type="button" onClick={() => setSymmetricPos((v) => !v)} className={`rounded-lg px-2.5 py-1 text-xs font-bold ${symmetricPos ? 'bg-emerald-600 text-white' : 'bg-indigo-600 text-white'}`}>
                {symmetricPos ? 'প্রতিসম অবস্থান' : 'অপ্রতিসম অবস্থান'}
              </button>
            </div>
          </div>
        )}

        {mode === 'min-height' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs font-bold">
            <label>ব্যক্তির উচ্চতা H: {personHeightM.toFixed(2)} m
              <input type="range" min={1.2} max={2.0} step={0.02} value={personHeightM} onChange={(e) => setPersonHeightM(Number(e.target.value))} className="w-full accent-emerald-600" />
            </label>
            <label>দর্পণ হতে দূরত্ব d: {personDistM.toFixed(1)} m
              <input type="range" min={1.0} max={3.5} step={0.1} value={personDistM} onChange={(e) => setPersonDistM(Number(e.target.value))} className="w-full accent-sky-600" />
            </label>
          </div>
        )}

        {mode === 'mirror-velocity' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs font-bold">
            <label><RichMathText text={`বস্তুর বেগ v_o (+ডানে, −বামে): ${vObj.toFixed(1)} m/s`} />
              <input type="range" min={-4} max={4} step={0.5} value={vObj} onChange={(e) => setVObj(Number(e.target.value))} className="w-full accent-emerald-600" />
            </label>
            <label><RichMathText text={`দর্পণের বেগ v_m: ${vMirror.toFixed(1)} m/s`} />
              <input type="range" min={-4} max={4} step={0.5} value={vMirror} onChange={(e) => setVMirror(Number(e.target.value))} className="w-full accent-sky-600" />
            </label>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            setTiltDeg(15);
            setMirrorAngleDeg(60);
            setSymmetricPos(true);
            setPersonHeightM(1.68);
            setPersonDistM(2.2);
            setVObj(2.0);
            setVMirror(1.5);
          }}
          className="glass-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold"
        >
          <RotateCcw className="h-3.5 w-3.5" /> রিসেট
        </button>
      </div>
    </div>
  );
}
