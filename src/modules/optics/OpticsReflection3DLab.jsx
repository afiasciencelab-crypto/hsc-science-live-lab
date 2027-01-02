import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CheckCircle2, Pause, Play, RotateCcw } from 'lucide-react';
import { FormulaRenderer } from '../../components/FormulaRenderer';
import { StickyCanvasShell } from '../../components/StickyCanvasShell';
import {
  DEG,
  OPTICS_DARKROOM,
  addAngleArc,
  addArrowSegment,
  addDashedSegment,
  addStudioLighting,
  configureOpticalRenderer,
  createCoplanarPlaneFrame,
  createHitGlowSpot,
  createLabelSprite,
  createLaserEmitter,
  createOpticalBenchFloor,
  createPrismGlassMaterial,
  createProtractorArc,
  createSilveredMirror,
  detectSoftwareGl,
  disposeObject,
  scheduleAfterDraw,
  setupStudioEnvironment,
  spawnArrowTrack,
  updateArrowTrack,
  useIsDarkMode,
} from './optics3DUtils';

const MODES = [
  { id: 'laws', label: 'প্রতিফলনের সূত্র ও বিচ্যুতি' },
  { id: 'types', label: 'নিয়মিত বনাম অনিয়মিত' },
  { id: 'coplanar', label: 'সমতলীয়তার ৩D প্রমাণ' },
  { id: 'energy', label: 'শক্তির বিভাজন' },
];

const MCQS = [
  { q: 'একটি আলোকরশ্মি দর্পণের তলের সাথে 30° কোণে আপতিত হলে প্রতিফলন কোণ কত?', opts: ['30°', '60°', '90°', '120°'], ans: 1 },
  { q: 'দর্পণের তলের সাথে 30° কোণে আপতিত রশ্মির বিচ্যুতি কোণ কত?', opts: ['30°', '60°', '100°', '120°'], ans: 1 },
  { q: 'আপতিত ও প্রতিফলিত রশ্মির মধ্যবর্তী কোণ কত?', opts: ['30°', '60°', '100°', '120°'], ans: 3 },
];

function microNoise(idx) {
  return Math.sin(idx * 12.9898) * 0.5 + Math.cos(idx * 78.233) * 0.3;
}

export function OpticsReflection3DLab({ activeTab = 'simulation' }) {
  const isDark = useIsDarkMode();
  const [mode, setMode] = useState('laws');
  const [angleI, setAngleI] = useState(45);
  const [planeTilt, setPlaneTilt] = useState(0);
  const [surfaceR, setSurfaceR] = useState(72);
  const [surfaceA, setSurfaceA] = useState(14);
  const [mcqChoice, setMcqChoice] = useState({});
  const [playing, setPlaying] = useState(true);

  const mountRef = useRef(null);
  const threeRef = useRef(null);
  const animRef = useRef({ progress: 0, playing: true, tracks: [] });

  useEffect(() => {
    animRef.current.playing = playing;
  }, [playing]);

  const grazingTheta = 90 - angleI;
  const deviation = 180 - 2 * angleI;
  const transmitPct = Math.max(0, 100 - surfaceR - surfaceA);

  useEffect(() => {
    if (activeTab !== 'simulation') return undefined;
    const container = mountRef.current;
    if (!container) return undefined;

    const isSoftwareGl = detectSoftwareGl();
    const renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, powerPreference: 'default' });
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
    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 60);
    camera.position.set(1.2, 2.75, 8.2);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 3.2;
    controls.maxDistance = 18;
    controls.target.set(0, 0.95, 0);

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
      if (disposed) return;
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
    const { root, camera, controls, isSoftwareGl } = api;
    while (root.children.length > 0) {
      const c = root.children[0];
      root.remove(c);
      disposeObject(c);
    }
    const tracks = [];
    const C = OPTICS_DARKROOM;

    root.add(createOpticalBenchFloor(true, -1.25, 22));

    if (mode === 'laws') {
      camera.position.set(0.7, 2.35, 8.2);
      controls.target.set(0, 1.0, 0);

      root.add(createSilveredMirror(6.8, 2.7, 0.24));
      root.add(createProtractorArc(2.05, false, -0.05));

      const O = new THREE.Vector3(0, 0.01, 0);
      const N = new THREE.Vector3(0, 2.85, 0);
      addDashedSegment(root, O, N, C.normal, 0.16, 0.09);
      root.add(createHitGlowSpot(C.incident, 0.18));

      const rad = angleI * DEG;
      const P = new THREE.Vector3(-2.9 * Math.sin(rad), 2.9 * Math.cos(rad), 0);
      const Q = new THREE.Vector3(2.9 * Math.sin(rad), 2.9 * Math.cos(rad), 0);
      const Pext = new THREE.Vector3(1.65 * Math.sin(rad), -1.65 * Math.cos(rad), 0);

      root.add(createLaserEmitter(P, O, C.incident));
      addArrowSegment(root, P, O, 0.048, C.incident);
      addArrowSegment(root, O, Q, 0.048, C.reflected);
      addDashedSegment(root, O, Pext, 0xfbbf24, 0.14, 0.1, 0.65);

      spawnArrowTrack(root, tracks, [P, O, Q], C.incident, { count: 2, scale: 1.05, speedFactor: 0.92 });

      // Angles i, r, glancing theta, and deviation delta
      addAngleArc(root, O, new THREE.Vector3(0, 1, 0), P.clone().normalize(), 0.92, C.incident);
      addAngleArc(root, O, new THREE.Vector3(0, 1, 0), Q.clone().normalize(), 0.92, C.reflected);
      if (grazingTheta > 6) {
        addAngleArc(root, O, new THREE.Vector3(-1, 0, 0), P.clone().normalize(), 1.38, C.refracted);
        const lTheta = createLabelSprite(`θ = ${grazingTheta}°`, { border: 'rgba(56,189,248,0.85)', color: '#bae6fd', scale: 0.38 });
        lTheta.position.set(-1.68, 0.44, 0.25);
        root.add(lTheta);
      }
      if (deviation > 8) {
        addAngleArc(root, O, Q.clone().normalize(), Pext.clone().normalize(), 0.72, C.danger);
        const lDev = createLabelSprite(`δ = ${deviation}°`, { border: 'rgba(251,113,133,0.9)', color: '#fecdd3', scale: 0.38 });
        lDev.position.set(1.22, -0.35, 0.28);
        root.add(lDev);
      }

      // Clear Bengali labels
      const lN = createLabelSprite('অভিলম্ব (N)', { border: 'rgba(203,213,225,0.8)', color: '#f8fafc', scale: 0.38 });
      lN.position.set(0, 3.12, 0.2);
      root.add(lN);

      const lInc = createLabelSprite('আপতিত রশ্মি', { border: 'rgba(250,204,21,0.9)', color: '#fef08a', scale: 0.38 });
      lInc.position.set(P.x - 0.15, P.y + 0.48, 0.2);
      root.add(lInc);

      const lRef = createLabelSprite('প্রতিফলিত রশ্মি', { border: 'rgba(52,211,153,0.9)', color: '#a7f3d0', scale: 0.38 });
      lRef.position.set(Q.x + 0.15, Q.y + 0.42, 0.2);
      root.add(lRef);

      const li = createLabelSprite(`i = ${angleI}°`, { bg: 'rgba(120,53,15,0.92)', border: 'rgba(250,204,21,0.95)', color: '#fef9c3', scale: 0.4 });
      li.position.set(-Math.max(0.55, 0.95 * Math.sin(rad * 0.65)), Math.max(1.25, 1.48 * Math.cos(rad * 0.65)), 0.26);
      root.add(li);

      const lr = createLabelSprite(`r = ${angleI}°`, { bg: 'rgba(6,78,59,0.92)', border: 'rgba(52,211,153,0.95)', color: '#d1fae5', scale: 0.4 });
      lr.position.set(Math.max(0.55, 0.95 * Math.sin(rad * 0.65)), Math.max(1.25, 1.48 * Math.cos(rad * 0.65)), 0.26);
      root.add(lr);

      const lO = createLabelSprite('O (আপতন বিন্দু)', { border: 'rgba(56,189,248,0.85)', color: '#e0f2fe', scale: 0.36 });
      lO.position.set(0, -0.58, 0.85);
      root.add(lO);

      const lM = createLabelSprite("সমতল দর্পণ (MM')", { border: 'rgba(148,163,184,0.75)', color: '#e2e8f0', scale: 0.36 });
      lM.position.set(-2.3, -0.58, 1.15);
      root.add(lM);
    } else if (mode === 'energy') {
      camera.position.set(0.8, 2.2, 8.6);
      controls.target.set(0, 0.55, 0);

      // Semi-transparent sapphire glass block to show transmitted beam clearly
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(6.8, 1.45, 2.6),
        createPrismGlassMaterial(isSoftwareGl, 0x0ea5e9, 1.5)
      );
      slab.position.y = -0.725;
      root.add(slab);
      const slabEdge = new THREE.LineSegments(
        new THREE.EdgesGeometry(slab.geometry),
        new THREE.LineBasicMaterial({ color: 0x38bdf8, toneMapped: false, fog: false })
      );
      slabEdge.position.copy(slab.position);
      root.add(slabEdge);
      root.add(createProtractorArc(1.85, true, -0.05));

      const O = new THREE.Vector3(0, 0, 0);
      addDashedSegment(root, new THREE.Vector3(0, 2.6, 0), new THREE.Vector3(0, -1.7, 0), C.normal);
      root.add(createHitGlowSpot(C.incident, 0.16));

      const rad = angleI * DEG;
      const P = new THREE.Vector3(-2.7 * Math.sin(rad), 2.7 * Math.cos(rad), 0);
      const Q = new THREE.Vector3(2.7 * Math.sin(rad), 2.7 * Math.cos(rad), 0);
      root.add(createLaserEmitter(P, O, C.incident));
      addArrowSegment(root, P, O, 0.052, C.incident);
      addArrowSegment(root, O, Q, 0.02 + 0.045 * (surfaceR / 100), C.reflected);
      spawnArrowTrack(root, tracks, [P, O, Q], C.incident, { count: 2, scale: 0.98, speedFactor: 0.92 });

      if (transmitPct > 1) {
        const trans = new THREE.Vector3(2.1 * Math.sin(rad * 0.68), -1.4 * Math.cos(rad * 0.68), 0);
        addArrowSegment(root, O, trans, 0.02 + 0.045 * (transmitPct / 100), C.refracted);
        spawnArrowTrack(root, tracks, [O, trans], C.refracted, { count: 1, scale: 0.92, speedFactor: 0.85 });
        const lT = createLabelSprite(`প্রতিসৃত ${transmitPct}%`, { border: 'rgba(56,189,248,0.9)', color: '#bae6fd', scale: 0.36 });
        lT.position.set(trans.x + 0.35, trans.y - 0.18, 0.2);
        root.add(lT);
      }

      const lIn = createLabelSprite('আপতিত 100%', { border: 'rgba(250,204,21,0.9)', color: '#fef08a', scale: 0.36 });
      lIn.position.set(P.x, P.y + 0.45, 0.2);
      root.add(lIn);
      const lRef = createLabelSprite(`প্রতিফলিত ${surfaceR}%`, { border: 'rgba(52,211,153,0.9)', color: '#a7f3d0', scale: 0.36 });
      lRef.position.set(Q.x + 0.2, Q.y + 0.42, 0.2);
      root.add(lRef);
      const lAbs = createLabelSprite(`শোষিত (তাপ) ${surfaceA}%`, { bg: 'rgba(127,29,29,0.92)', border: 'rgba(251,113,133,0.9)', color: '#fecdd3', scale: 0.36 });
      lAbs.position.set(-1.9, -0.78, 1.35);
      root.add(lAbs);
    } else if (mode === 'types') {
      camera.position.set(0, 2.75, 8.6);
      controls.target.set(0, 0.85, 0);

      // Left: smooth silvered mirror
      const mirrorL = createSilveredMirror(2.8, 1.9, 0.2);
      mirrorL.position.set(-2.05, 0, 0);
      root.add(mirrorL);

      const rad = angleI * DEG;
      [-0.85, 0, 0.85].forEach((off, idx) => {
        const hit = new THREE.Vector3(-2.05 + off, 0.01, 0);
        const src = hit.clone().add(new THREE.Vector3(-1.4 * Math.sin(rad), 2.1 * Math.cos(rad), 0));
        const dst = hit.clone().add(new THREE.Vector3(1.4 * Math.sin(rad), 2.1 * Math.cos(rad), 0));
        addDashedSegment(root, hit, hit.clone().add(new THREE.Vector3(0, 1.3, 0)), C.normal, 0.1, 0.08, 0.55);
        addArrowSegment(root, src, hit, 0.036, C.incident);
        addArrowSegment(root, hit, dst, 0.036, C.reflected);
        spawnArrowTrack(root, tracks, [src, hit, dst], C.reflected, { count: 1, scale: 0.88, speedFactor: 0.9, phaseBase: idx * 0.2 });
      });

      // Right: rough multi-faceted surface
      const roughMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85, metalness: 0.12 });
      const edgeMat = new THREE.LineBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.65, toneMapped: false, fog: false });
      [-0.85, 0, 0.85].forEach((off, i) => {
        const tilt = microNoise(i + 1) * 0.52;
        const facet = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.2, 1.7), roughMat);
        facet.position.set(2.05 + off, -0.02, 0);
        facet.rotation.z = tilt;
        root.add(facet);
        const fEdge = new THREE.LineSegments(new THREE.EdgesGeometry(facet.geometry), edgeMat);
        fEdge.position.copy(facet.position);
        fEdge.rotation.copy(facet.rotation);
        root.add(fEdge);

        const hit = new THREE.Vector3(2.05 + off, 0.08, 0);
        const inDir = new THREE.Vector3(Math.sin(rad), -Math.cos(rad), 0).normalize();
        const n = new THREE.Vector3(-Math.sin(tilt), Math.cos(tilt), 0).normalize();
        const outDir = inDir.clone().addScaledVector(n, -2 * inDir.dot(n)).normalize();
        const src = hit.clone().addScaledVector(inDir, -2.05);
        const dst = hit.clone().addScaledVector(outDir, 2.15);

        addDashedSegment(root, hit, hit.clone().addScaledVector(n, 1.15), 0xfb7185, 0.1, 0.08, 0.72);
        addArrowSegment(root, src, hit, 0.036, C.incident);
        addArrowSegment(root, hit, dst, 0.036, C.danger);
        spawnArrowTrack(root, tracks, [src, hit, dst], C.danger, { count: 1, scale: 0.88, speedFactor: 0.9, phaseBase: i * 0.24 });
      });

      const lt1 = createLabelSprite('নিয়মিত প্রতিফলন (মসৃণ তল)', { bg: 'rgba(6,78,59,0.92)', border: 'rgba(52,211,153,0.9)', color: '#d1fae5', scale: 0.38 });
      lt1.position.set(-2.05, -0.68, 0.95);
      root.add(lt1);
      const lt1b = createLabelSprite('সমান্তরাল রশ্মি ফিরে আসে', { border: 'rgba(52,211,153,0.65)', color: '#a7f3d0', scale: 0.34 });
      lt1b.position.set(-2.05, 2.58, 0.2);
      root.add(lt1b);

      const lt2 = createLabelSprite('অনিয়মিত প্রতিফলন (অমসৃণ তল)', { bg: 'rgba(127,29,29,0.92)', border: 'rgba(251,113,133,0.9)', color: '#fecdd3', scale: 0.38 });
      lt2.position.set(2.05, -0.68, 0.95);
      root.add(lt2);
      const lt2b = createLabelSprite('ভিন্ন অভিলম্ব → ছড়িয়ে পড়ে', { border: 'rgba(251,113,133,0.65)', color: '#fecdd3', scale: 0.34 });
      lt2b.position.set(2.05, 2.58, 0.2);
      root.add(lt2b);
    } else {
      // Coplanarity 3D Proof (Screenshot 3 — completely upgraded!)
      camera.position.set(2.6, 2.6, 7.6);
      controls.target.set(0, 1.15, 0);

      root.add(createSilveredMirror(6.2, 3.8, 0.22));

      const planeGroup = createCoplanarPlaneFrame(4.9, 3.1, C.refracted);
      planeGroup.position.y = 1.55;
      planeGroup.rotation.y = planeTilt * DEG;
      root.add(planeGroup);

      const O = new THREE.Vector3(0, 0.01, 0);
      const N = new THREE.Vector3(0, 2.85, 0);
      addDashedSegment(root, O, N, C.normal, 0.14, 0.08);
      root.add(createHitGlowSpot(C.incident, 0.18));

      const rad = angleI * DEG;
      const rot = planeTilt * DEG;
      const P = new THREE.Vector3(-2.35 * Math.sin(rad) * Math.cos(rot), 2.35 * Math.cos(rad), 2.35 * Math.sin(rad) * Math.sin(rot));
      const Q = new THREE.Vector3(2.35 * Math.sin(rad) * Math.cos(rot), 2.35 * Math.cos(rad), -2.35 * Math.sin(rad) * Math.sin(rot));

      root.add(createLaserEmitter(P, O, C.incident));
      addArrowSegment(root, P, O, 0.05, C.incident);
      addArrowSegment(root, O, Q, 0.05, C.reflected);
      addAngleArc(root, O, new THREE.Vector3(0, 1, 0), P.clone().normalize(), 0.85, C.incident);
      addAngleArc(root, O, new THREE.Vector3(0, 1, 0), Q.clone().normalize(), 0.85, C.reflected);
      spawnArrowTrack(root, tracks, [P, O, Q], C.incident, { count: 2, scale: 1.02, speedFactor: 0.92 });

      const lPlane = createLabelSprite('আপতন সমতল (একই তলে অবস্থিত)', { bg: 'rgba(12,74,110,0.94)', border: 'rgba(56,189,248,0.95)', color: '#e0f2fe', scale: 0.38 });
      lPlane.position.set(0, 3.32, 0.1);
      root.add(lPlane);

      const lN = createLabelSprite('অভিলম্ব (N)', { border: 'rgba(203,213,225,0.85)', color: '#f8fafc', scale: 0.36 });
      lN.position.set(0, 2.75, 0.25);
      root.add(lN);

      const lInc = createLabelSprite('আপতিত রশ্মি', { border: 'rgba(250,204,21,0.9)', color: '#fef08a', scale: 0.36 });
      lInc.position.set(P.x, P.y + 0.42, P.z);
      root.add(lInc);

      const lRef = createLabelSprite('প্রতিফলিত রশ্মি', { border: 'rgba(52,211,153,0.9)', color: '#a7f3d0', scale: 0.36 });
      lRef.position.set(Q.x, Q.y + 0.42, Q.z);
      root.add(lRef);

      const lO = createLabelSprite('আপতন বিন্দু (O)', { border: 'rgba(56,189,248,0.85)', color: '#e0f2fe', scale: 0.35 });
      lO.position.set(0, -0.58, 1.15);
      root.add(lO);
    }

    animRef.current.tracks = tracks;
  }, [mode, angleI, planeTilt, surfaceR, surfaceA, transmitPct, grazingTheta, deviation, isDark]);

  const stats = useMemo(
    () => [
      { label: 'আপতন ও প্রতিফলন', val: `${angleI}° = ${angleI}°` },
      { label: 'তলের সাথে কোণ (θ)', val: `${grazingTheta}°` },
      { label: 'বিচ্যুতি (δ)', val: `${deviation}°` },
    ],
    [angleI, grazingTheta, deviation]
  );

  if (activeTab === 'formula') {
    return (
      <div className="space-y-4">
        <div className="glass-card rounded-2xl p-4 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">প্রতিফলনের সূত্র ও বিচ্যুতি</h2>
          <FormulaRenderer latex="\angle i = \angle r \qquad \delta = 180^\circ - 2i = 2\theta \qquad I_{\text{in}} = I_r + I_a + I_t" />
          <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
            আপতিত রশ্মি, প্রতিফলিত রশ্মি এবং আপতন বিন্দুতে অঙ্কিত অভিলম্ব একই সমতলে অবস্থান করে। মসৃণ তলে সমান্তরাল রশ্মিগুচ্ছ সমান্তরালভাবেই ফিরে আসে (নিয়মিত প্রতিফলন), আর অমসৃণ তলে প্রতিটি বিন্দুর অভিলম্ব ভিন্ন হওয়ায় রশ্মিগুলো চারদিকে ছড়িয়ে পড়ে (অনিয়মিত প্রতিফলন)।
          </p>
        </div>
        <div className="glass-card rounded-2xl p-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">দ্রুত অনুশীলনী</h3>
          {MCQS.map((item, idx) => (
            <div key={item.q} className="rounded-xl border border-slate-200/70 p-3 dark:border-white/10">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{idx + 1}. {item.q}</p>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {item.opts.map((opt, oi) => {
                  const picked = mcqChoice[idx] === oi;
                  const right = oi === item.ans;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setMcqChoice((prev) => ({ ...prev, [idx]: oi }))}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors ${
                        picked
                          ? right
                            ? 'border-emerald-500 bg-emerald-500/20 text-emerald-800 dark:text-emerald-200'
                            : 'border-rose-500 bg-rose-500/20 text-rose-800 dark:text-rose-200'
                          : 'border-slate-200 bg-white/70 text-slate-700 hover:bg-white dark:border-white/10 dark:bg-slate-800/70 dark:text-slate-200'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
              {mcqChoice[idx] !== undefined && mcqChoice[idx] === item.ans && (
                <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" /> সঠিক উত্তর!
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (activeTab === 'why' || activeTab === 'practical' || activeTab === 'application') {
    return (
      <div className="glass-card rounded-2xl p-4 space-y-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          {activeTab === 'why' ? 'কেন প্রতিটি কোণ অভিলম্বের সাথে মাপা হয়?' : activeTab === 'practical' ? 'ল্যাবে দর্পণ ও পিন পদ্ধতি' : 'দৈনন্দিন জীবনে প্রতিফলনের ব্যবহার'}
        </h3>
        <p>
          {activeTab === 'why'
            ? 'বক্র বা গোলাকার তলে পৃষ্ঠের সাথে কোণ নির্ণয় করা জটিল, কিন্তু আপতন বিন্দুতে অভিলম্ব সর্বদা সুনির্দিষ্ট। তাই সমতল হোক বা গোলীয়, অভিলম্বের সাথে কোণ মাপলেই সূত্রটি সর্বজনীনভাবে খাটে।'
            : activeTab === 'practical'
            ? 'একটি সমতল দর্পণের সামনে দুটি পিন বসিয়ে প্রতিবিম্বের সাথে সোজাসুজি মিলিয়ে আরও দুটি পিন স্থাপন করলে ∠i = ∠r সরাসরি চাঁদার সাহায্যে যাচাই করা যায়।'
            : 'সিনেমার পর্দা সাদা ও সামান্য অমসৃণ রাখা হয় যেন অনিয়মিত প্রতিফলনের মাধ্যমে হলের প্রতিটি কোণায় দর্শকের চোখে উজ্জ্বল আলো পৌঁছায়।'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMode(m.id)}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
              mode === m.id
                ? 'bg-sky-600 text-white'
                : 'glass-pill text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <StickyCanvasShell title="3D আলোর প্রতিফলন স্টুডিও">
        <div className="relative overflow-hidden rounded-2xl border border-slate-700/80 bg-[#07111f] shadow-lg">
          <div ref={mountRef} className="sim-canvas-stage h-[335px] w-full sm:h-[400px]" />
          <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3 py-1.5 text-xs font-bold text-white shadow-md hover:bg-sky-400 transition"
            >
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {playing ? 'বিরতি' : 'প্লে করুন'}
            </button>
            <button
              type="button"
              onClick={() => { animRef.current.progress = 0; setPlaying(true); }}
              className="inline-flex items-center justify-center rounded-xl bg-slate-800/90 p-1.5 text-white border border-white/15 hover:bg-slate-700 transition"
              aria-label="পুনরায় চালান"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="pointer-events-none absolute bottom-2.5 right-2.5 rounded-lg bg-slate-900/85 border border-white/15 px-2 py-0.5 text-[10px] font-semibold text-slate-200">
            ড্র্যাগ করে ঘোরান · জুম
          </div>
        </div>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {stats.map((s) => (
            <div key={s.label} className="rounded-xl border border-white/70 bg-white/70 px-2.5 py-2 text-center dark:border-white/10 dark:bg-slate-900/60">
              <div className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">{s.label}</div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">{s.val}</div>
            </div>
          ))}
        </div>
      </StickyCanvasShell>

      <div className="glass-card rounded-2xl p-3.5 space-y-3">
        <label className="block space-y-1 text-xs font-bold text-slate-700 dark:text-slate-200">
          <div className="flex justify-between"><span>আপতন কোণ (i)</span><span>{angleI}°</span></div>
          <input type="range" min={0} max={82} value={angleI} onChange={(e) => setAngleI(Number(e.target.value))} className="w-full accent-sky-600" />
        </label>

        {mode === 'coplanar' && (
          <label className="block space-y-1 text-xs font-bold text-slate-700 dark:text-slate-200">
            <div className="flex justify-between"><span>আপতন তলের ঘূর্ণন</span><span>{planeTilt}°</span></div>
            <input type="range" min={-70} max={70} value={planeTilt} onChange={(e) => setPlaneTilt(Number(e.target.value))} className="w-full accent-indigo-600" />
          </label>
        )}

        {mode === 'energy' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block space-y-1 text-xs font-bold text-slate-700 dark:text-slate-200">
              <div className="flex justify-between"><span>প্রতিফলন (%)</span><span>{surfaceR}%</span></div>
              <input type="range" min={4} max={96} value={surfaceR} onChange={(e) => setSurfaceR(Number(e.target.value))} className="w-full accent-emerald-600" />
            </label>
            <label className="block space-y-1 text-xs font-bold text-slate-700 dark:text-slate-200">
              <div className="flex justify-between"><span>শোষণ (%)</span><span>{surfaceA}%</span></div>
              <input type="range" min={0} max={Math.max(0, 100 - surfaceR)} value={surfaceA} onChange={(e) => setSurfaceA(Number(e.target.value))} className="w-full accent-amber-600" />
            </label>
          </div>
        )}

        <button
          type="button"
          onClick={() => { setAngleI(45); setPlaneTilt(0); setSurfaceR(72); setSurfaceA(14); }}
          className="glass-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold"
        >
          <RotateCcw className="h-3.5 w-3.5" /> রিসেট
        </button>
      </div>
    </div>
  );
}
