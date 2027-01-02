import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { FormulaRenderer } from '../../components/FormulaRenderer';
import { StickyCanvasShell } from '../../components/StickyCanvasShell';
import {
  DEG,
  OPTICS_DARKROOM,
  RAD,
  addAngleArc,
  addArrowSegment,
  addDashedSegment,
  addStudioLighting,
  configureOpticalRenderer,
  createHitGlowSpot,
  createLabelSprite,
  createLaserEmitter,
  createOpticalBenchFloor,
  createPrismGlassMaterial,
  createProtractorArc,
  detectSoftwareGl,
  disposeObject,
  scheduleAfterDraw,
  setupStudioEnvironment,
  spawnArrowTrack,
  updateArrowTrack,
  useIsDarkMode,
} from './optics3DUtils';

const MODES = [
  { id: 'reversibility', label: 'প্রত্যাবর্তনশীলতা প্রমাণ' },
  { id: 'layers', label: 'বায়ু–পানি–কাচ সমান্তরাল স্তর' },
  { id: 'critical', label: 'সংকট কোণ ও TIR' },
];

export function OpticsRefractionProofs3DLab({ activeTab = 'simulation' }) {
  const isDark = useIsDarkMode();
  const [mode, setMode] = useState('reversibility');
  const [angleI, setAngleI] = useState(40);
  const [muW, setMuW] = useState(1.33);
  const [muG, setMuG] = useState(1.5);
  const [playing, setPlaying] = useState(true);
  const mountRef = useRef(null);
  const threeRef = useRef(null);
  const animRef = useRef({ progress: 0, playing: true, tracks: [] });

  useEffect(() => {
    animRef.current.playing = playing;
  }, [playing]);

  const sinRw = Math.sin(angleI * DEG) / muW;
  const rW = Math.asin(THREE.MathUtils.clamp(sinRw, -1, 1)) * RAD;
  const sinRg = (muW * Math.sin(rW * DEG)) / muG;
  const rG = Math.asin(THREE.MathUtils.clamp(sinRg, -1, 1)) * RAD;
  const wMuG = muG / muW;
  const thetaC = Math.asin(Math.min(1, muW / muG)) * RAD;
  const thetaCAir = Math.asin(Math.min(1, 1 / muW)) * RAD;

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
    camera.position.set(0.6, 2.0, 9.2);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.minDistance = 3.4;
    controls.maxDistance = 18;
    controls.target.set(0, 0.05, 0);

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
    threeRef.current = { root, isSoftwareGl };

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
    const { root, isSoftwareGl } = api;
    while (root.children.length > 0) {
      const c = root.children[0];
      root.remove(c);
      disposeObject(c);
    }
    const tracks = [];
    const C = OPTICS_DARKROOM;
    root.add(createOpticalBenchFloor(true, -2.55, 22));

    if (mode === 'reversibility') {
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(7.6, 2.1, 2.8),
        createPrismGlassMaterial(isSoftwareGl, 0x0284c7, muG)
      );
      slab.position.y = -1.05;
      root.add(slab);
      const e1 = new THREE.LineSegments(
        new THREE.EdgesGeometry(slab.geometry),
        new THREE.LineBasicMaterial({ color: 0x38bdf8, toneMapped: false, fog: false })
      );
      e1.position.copy(slab.position);
      root.add(e1);

      root.add(createProtractorArc(1.85, true, -0.05));

      const O = new THREE.Vector3(0, 0, 0);
      addDashedSegment(root, new THREE.Vector3(0, 2.45, 0), new THREE.Vector3(0, -2.15, 0), C.normal);
      root.add(createHitGlowSpot(C.incident, 0.16));

      const iRad = angleI * DEG;
      const rRad = Math.asin(Math.sin(iRad) / muG);
      const A = new THREE.Vector3(-2.45 * Math.sin(iRad), 2.45 * Math.cos(iRad), 0);
      const B = new THREE.Vector3(2.2 * Math.sin(rRad), -2.2 * Math.cos(rRad), 0);
      root.add(createLaserEmitter(A, O, C.incident));
      addArrowSegment(root, A, O, 0.048, C.incident);
      addArrowSegment(root, O, B, 0.048, C.reflected);
      spawnArrowTrack(root, tracks, [A, O, B], C.incident, { count: 2, scale: 0.98, speedFactor: 0.88 });

      const off = new THREE.Vector3(0.24, 0, 0);
      addArrowSegment(root, B.clone().add(off), O.clone().add(off), 0.036, C.refracted);
      addArrowSegment(root, O.clone().add(off), A.clone().add(off), 0.036, C.refracted);
      spawnArrowTrack(root, tracks, [B.clone().add(off), O.clone().add(off), A.clone().add(off)], C.refracted, { count: 2, scale: 0.9, speedFactor: 0.88, phaseBase: 0.25 });

      addAngleArc(root, O, new THREE.Vector3(0, 1, 0), A.clone().normalize(), 0.78, C.incident);
      addAngleArc(root, O, new THREE.Vector3(0, -1, 0), B.clone().normalize(), 0.78, C.reflected);

      const l1 = createLabelSprite('ₐμb × bμₐ = 1 (প্রত্যাবর্তিতা)', { bg: 'rgba(12,74,110,0.94)', border: 'rgba(56,189,248,0.95)', color: '#e0f2fe', scale: 0.4 });
      l1.position.set(2.1, 2.0, 0.25);
      root.add(l1);
      const lN = createLabelSprite('অভিলম্ব (N)', { border: 'rgba(203,213,225,0.8)', color: '#f8fafc', scale: 0.35 });
      lN.position.set(0, 2.68, 0.2);
      root.add(lN);
      const lAir = createLabelSprite('বায়ু (μ = 1.00)', { border: 'rgba(148,163,184,0.7)', color: '#e2e8f0', scale: 0.35 });
      lAir.position.set(-2.95, 1.2, 0.2);
      root.add(lAir);
      const lGlass = createLabelSprite(`কাচ (μ = ${muG.toFixed(2)})`, { border: 'rgba(56,189,248,0.9)', color: '#bae6fd', scale: 0.35 });
      lGlass.position.set(-2.85, -1.05, 0.2);
      root.add(lGlass);
      const li = createLabelSprite(`i = ${angleI}°`, { bg: 'rgba(120,53,15,0.92)', border: 'rgba(250,204,21,0.95)', color: '#fef9c3', scale: 0.36 });
      li.position.set(-1.1, 1.32, 0.25);
      root.add(li);
      const lr = createLabelSprite(`r = ${(rRad * RAD).toFixed(1)}°`, { bg: 'rgba(6,78,59,0.92)', border: 'rgba(52,211,153,0.95)', color: '#d1fae5', scale: 0.36 });
      lr.position.set(1.15, -1.05, 0.25);
      root.add(lr);
    } else if (mode === 'layers') {
      const waterBox = new THREE.Mesh(
        new THREE.BoxGeometry(7.6, 1.35, 2.6),
        createPrismGlassMaterial(isSoftwareGl, 0x0ea5e9, muW)
      );
      waterBox.position.y = 0.675;
      root.add(waterBox);
      const wEdge = new THREE.LineSegments(
        new THREE.EdgesGeometry(waterBox.geometry),
        new THREE.LineBasicMaterial({ color: 0x38bdf8, toneMapped: false, fog: false })
      );
      wEdge.position.copy(waterBox.position);
      root.add(wEdge);

      const glassBox = new THREE.Mesh(
        new THREE.BoxGeometry(7.6, 1.35, 2.6),
        createPrismGlassMaterial(isSoftwareGl, 0x6366f1, muG)
      );
      glassBox.position.y = -0.675;
      root.add(glassBox);
      const gEdge = new THREE.LineSegments(
        new THREE.EdgesGeometry(glassBox.geometry),
        new THREE.LineBasicMaterial({ color: 0xa78bfa, toneMapped: false, fog: false })
      );
      gEdge.position.copy(glassBox.position);
      root.add(gEdge);

      const iR = angleI * DEG;
      const rwR = rW * DEG;
      const rgR = rG * DEG;
      const Q = new THREE.Vector3(-1.3, 1.35, 0);
      const P = Q.clone().add(new THREE.Vector3(-1.55 * Math.sin(iR), 1.55 * Math.cos(iR), 0));
      const R = Q.clone().add(new THREE.Vector3(1.35 * Math.tan(rwR), -1.35, 0));
      const S = R.clone().add(new THREE.Vector3(1.35 * Math.tan(rgR), -1.35, 0));
      const T = S.clone().add(new THREE.Vector3(1.4 * Math.sin(iR), -1.4 * Math.cos(iR), 0));

      root.add(createLaserEmitter(P, Q, C.incident));
      addDashedSegment(root, new THREE.Vector3(Q.x, 2.25, 0), new THREE.Vector3(Q.x, 0.25, 0), C.normal);
      addDashedSegment(root, new THREE.Vector3(R.x, 0.85, 0), new THREE.Vector3(R.x, -0.85, 0), C.normal);
      addDashedSegment(root, new THREE.Vector3(S.x, -0.5, 0), new THREE.Vector3(S.x, -2.25, 0), C.normal);

      // Extended incident dashed reference line showing PQ ∥ ST
      const Pext = Q.clone().add(new THREE.Vector3(4.1 * Math.sin(iR), -4.1 * Math.cos(iR), 0));
      addDashedSegment(root, Q, Pext, 0xfacc15, 0.14, 0.1, 0.65);

      addArrowSegment(root, P, Q, 0.046, C.incident);
      addArrowSegment(root, Q, R, 0.046, C.refracted);
      addArrowSegment(root, R, S, 0.046, C.violet);
      addArrowSegment(root, S, T, 0.046, C.reflected);
      spawnArrowTrack(root, tracks, [P, Q, R, S, T], C.emergent, { count: 2, scale: 0.96, speedFactor: 0.8 });

      const lAir = createLabelSprite('বায়ু (μ = 1.00)', { border: 'rgba(250,204,21,0.8)', color: '#fef08a', scale: 0.34 });
      lAir.position.set(2.55, 1.92, 0.2);
      root.add(lAir);
      const lW = createLabelSprite(`পানি (μw = ${muW.toFixed(2)})`, { border: 'rgba(56,189,248,0.9)', color: '#bae6fd', scale: 0.34 });
      lW.position.set(2.55, 0.68, 0.2);
      root.add(lW);
      const lG = createLabelSprite(`কাচ (μg = ${muG.toFixed(2)})`, { border: 'rgba(167,139,250,0.9)', color: '#ddd6fe', scale: 0.34 });
      lG.position.set(2.55, -0.68, 0.2);
      root.add(lG);
      const lTag = createLabelSprite('PQ ∥ ST (সমান্তরাল নির্গত)', { bg: 'rgba(6,78,59,0.94)', border: 'rgba(52,211,153,0.95)', color: '#d1fae5', scale: 0.36 });
      lTag.position.set(2.35, -1.85, 0.25);
      root.add(lTag);
    } else {
      const dense = new THREE.Mesh(
        new THREE.BoxGeometry(7.8, 2.2, 3.0),
        createPrismGlassMaterial(isSoftwareGl, 0x0284c7, muW)
      );
      dense.position.y = -1.1;
      root.add(dense);
      const dEdge = new THREE.LineSegments(
        new THREE.EdgesGeometry(dense.geometry),
        new THREE.LineBasicMaterial({ color: 0x38bdf8, toneMapped: false, fog: false })
      );
      dEdge.position.copy(dense.position);
      root.add(dEdge);

      const P = new THREE.Vector3(-2.6, -1.9, 0);
      const srcBase = createLaserEmitter(P, new THREE.Vector3(-0.2, 0, 0), C.incident);
      root.add(srcBase);

      const tc = thetaCAir * DEG;
      const rays = [
        { ang: tc * 0.42, color: C.refracted },
        { ang: tc * 0.72, color: C.reflected },
        { ang: tc, color: C.incident },
        { ang: Math.min(72 * DEG, tc * 1.2), color: C.danger },
      ];
      rays.forEach((ray, i) => {
        const hitX = P.x + 1.9 * Math.tan(ray.ang);
        const hit = new THREE.Vector3(hitX, 0, 0);
        addArrowSegment(root, P, hit, 0.04, ray.color);
        addDashedSegment(root, new THREE.Vector3(hitX, 1.3, 0), new THREE.Vector3(hitX, -1.2, 0), C.normal, 0.1, 0.08, 0.52);
        const sinOut = muW * Math.sin(ray.ang);
        if (i === 2) {
          const end = hit.clone().add(new THREE.Vector3(2.5, 0.03, 0));
          addArrowSegment(root, hit, end, 0.044, C.incident);
          spawnArrowTrack(root, tracks, [P, hit, end], C.incident, { count: 1, scale: 0.94, speedFactor: 0.9, phaseBase: 0.3 });
          const lCrit = createLabelSprite(`θc = ${thetaCAir.toFixed(1)}° (r = 90°)`, { bg: 'rgba(120,53,15,0.94)', border: 'rgba(250,204,21,0.95)', color: '#fef08a', scale: 0.35 });
          lCrit.position.set(hitX + 1.4, 0.52, 0.25);
          root.add(lCrit);
        } else if (sinOut > 1) {
          const refl = hit.clone().add(new THREE.Vector3(1.9 * Math.tan(ray.ang), -1.9, 0));
          addArrowSegment(root, hit, refl, 0.044, C.danger);
          spawnArrowTrack(root, tracks, [P, hit, refl], C.danger, { count: 1, scale: 0.94, speedFactor: 0.9, phaseBase: 0.5 });
          const lTir = createLabelSprite('TIR (পূর্ণ প্রতিফলন)', { bg: 'rgba(136,19,55,0.94)', border: 'rgba(251,113,133,0.95)', color: '#fecdd3', scale: 0.35 });
          lTir.position.set(refl.x + 0.1, refl.y + 0.4, 0.25);
          root.add(lTir);
        } else {
          const outAng = Math.asin(sinOut);
          const end = hit.clone().add(new THREE.Vector3(2.0 * Math.sin(outAng), 2.0 * Math.cos(outAng), 0));
          addArrowSegment(root, hit, end, 0.04, ray.color);
          spawnArrowTrack(root, tracks, [P, hit, end], ray.color, { count: 1, scale: 0.88, speedFactor: 0.9, phaseBase: i * 0.18 });
        }
      });

      const lDense = createLabelSprite(`ঘন মাধ্যম (μ = ${muW.toFixed(2)})`, { border: 'rgba(56,189,248,0.85)', color: '#bae6fd', scale: 0.34 });
      lDense.position.set(-2.5, -0.55, 0.25);
      root.add(lDense);
      const lAir = createLabelSprite('হালকা মাধ্যম: বায়ু (μ = 1.00)', { border: 'rgba(148,163,184,0.75)', color: '#e2e8f0', scale: 0.34 });
      lAir.position.set(-2.3, 1.55, 0.25);
      root.add(lAir);
    }

    animRef.current.tracks = tracks;
  }, [mode, angleI, muW, muG, rW, rG, thetaCAir, isDark]);

  if (activeTab === 'formula') {
    return (
      <div className="glass-card rounded-2xl p-4 space-y-3">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">প্রতিসরাঙ্ক, প্রত্যাবর্তনশীলতা ও সংকট কোণ</h2>
        <FormulaRenderer latex="{}_a\mu_b \times {}_b\mu_a = 1 \qquad {}_w\mu_g = \frac{{}_a\mu_g}{{}_a\mu_w} \qquad \sin\theta_c = \frac{\mu_{\text{light}}}{\mu_{\text{dense}}}" />
        <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
          আলোকরশ্মির গতিপথ প্রত্যাবর্তনশীল হওয়ায় প্রথম মাধ্যমের সাপেক্ষে দ্বিতীয় মাধ্যমের প্রতিসরাঙ্ক এবং বিপরীতক্রমে প্রতিসরাঙ্কের গুণফল সর্বদা ১। সমান্তরাল একাধিক স্তরে প্রবেশ করে পুনরায় প্রথম মাধ্যমে বের হলে আপতিত ও নির্গত রশ্মি পরস্পর সমান্তরাল থাকে।
        </p>
      </div>
    );
  }

  if (activeTab !== 'simulation') {
    return (
      <div className="glass-card rounded-2xl p-4 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
        ঘন মাধ্যম থেকে হালকা মাধ্যমে যাওয়ার সময় আপতন কোণ সংকট কোণ (θc) অতিক্রম করলে প্রতিসরণ সম্ভব হয় না; তখন সম্পূর্ণ আলো বিভেদতল থেকে প্রতিফলিত হয়ে ঘন মাধ্যমে ফিরে আসে। অপটিক্যাল ফাইবার ও হীরার ঝলকানি এই নীতির ওপরই কাজ করে।
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {MODES.map((m) => (
          <button key={m.id} type="button" onClick={() => setMode(m.id)} className={`rounded-xl px-3 py-1.5 text-xs font-bold ${mode === m.id ? 'bg-sky-600 text-white' : 'glass-pill text-slate-700 dark:text-slate-200'}`}>
            {m.label}
          </button>
        ))}
      </div>

      <StickyCanvasShell title="3D প্রতিসরণ ও সংকট কোণ প্রমাণ">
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
          <div className="rounded-xl bg-white/70 px-2.5 py-2 text-center dark:bg-slate-900/60">
            <div className="text-[10.5px] text-slate-500">wμg</div>
            <div className="text-sm font-bold text-slate-900 dark:text-white">{wMuG.toFixed(3)}</div>
          </div>
          <div className="rounded-xl bg-white/70 px-2.5 py-2 text-center dark:bg-slate-900/60">
            <div className="text-[10.5px] text-slate-500">পানি–বায়ু θc</div>
            <div className="text-sm font-bold text-slate-900 dark:text-white">{thetaCAir.toFixed(2)}°</div>
          </div>
          <div className="rounded-xl bg-white/70 px-2.5 py-2 text-center dark:bg-slate-900/60">
            <div className="text-[10.5px] text-slate-500">কাচ–পানি θc</div>
            <div className="text-sm font-bold text-slate-900 dark:text-white">{thetaC.toFixed(2)}°</div>
          </div>
        </div>
      </StickyCanvasShell>

      <div className="glass-card rounded-2xl p-3.5 space-y-3">
        <label className="block space-y-1 text-xs font-bold text-slate-700 dark:text-slate-200">
          <div className="flex justify-between"><span>আপতন কোণ (i)</span><span>{angleI}°</span></div>
          <input type="range" min={0} max={78} value={angleI} onChange={(e) => setAngleI(Number(e.target.value))} className="w-full accent-sky-600" />
        </label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block space-y-1 text-xs font-bold text-slate-700 dark:text-slate-200">
            <div className="flex justify-between"><span>পানির প্রতিসরাঙ্ক (μw)</span><span>{muW.toFixed(2)}</span></div>
            <input type="range" min={1.1} max={1.9} step={0.01} value={muW} onChange={(e) => setMuW(Number(e.target.value))} className="w-full accent-cyan-600" />
          </label>
          <label className="block space-y-1 text-xs font-bold text-slate-700 dark:text-slate-200">
            <div className="flex justify-between"><span>কাচের প্রতিসরাঙ্ক (μg)</span><span>{muG.toFixed(2)}</span></div>
            <input type="range" min={1.25} max={2.42} step={0.01} value={muG} onChange={(e) => setMuG(Number(e.target.value))} className="w-full accent-indigo-600" />
          </label>
        </div>
        <button type="button" onClick={() => { setAngleI(40); setMuW(1.33); setMuG(1.5); }} className="glass-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold">
          <RotateCcw className="h-3.5 w-3.5" /> রিসেট
        </button>
      </div>
    </div>
  );
}
