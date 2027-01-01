import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { FormulaRenderer } from '../../components/FormulaRenderer';
import { StickyCanvasShell } from '../../components/StickyCanvasShell';
import {
  DEG,
  RAD,
  addAngleArc,
  addArrowSegment,
  addDashedSegment,
  addStudioLighting,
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
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.shadowMap.enabled = false;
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
    camera.position.set(0.8, 2.2, 8.8);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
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

    const labelBg = isDark ? 'rgba(15,23,42,0.88)' : 'rgba(255,255,255,0.92)';
    const labelCol = isDark ? '#f8fafc' : '#0f172a';
    root.add(createOpticalBenchFloor(isDark, -2.5, 18));

    if (mode === 'reversibility') {
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(7.2, 2.0, 2.8),
        createPrismGlassMaterial(isSoftwareGl, 0x38bdf8, muG)
      );
      slab.position.y = -1.0;
      root.add(slab);
      const e1 = new THREE.LineSegments(new THREE.EdgesGeometry(slab.geometry), new THREE.LineBasicMaterial({ color: isDark ? 0xbae6fd : 0x0284c7, transparent: true, opacity: 0.85 }));
      e1.position.copy(slab.position);
      root.add(e1);

      const O = new THREE.Vector3(0, 0, 0);
      addDashedSegment(root, new THREE.Vector3(0, 2.4, 0), new THREE.Vector3(0, -2.2, 0), 0x94a3b8);
      const iRad = angleI * DEG;
      const rRad = Math.asin(Math.sin(iRad) / muG);
      const A = new THREE.Vector3(-2.4 * Math.sin(iRad), 2.4 * Math.cos(iRad), 0);
      const B = new THREE.Vector3(2.2 * Math.sin(rRad), -2.2 * Math.cos(rRad), 0);
      addArrowSegment(root, A, O, 0.048, 0xf59e0b);
      addArrowSegment(root, O, B, 0.048, 0x10b981);
      spawnArrowTrack(root, tracks, [A, O, B], 0xfbbf24, { count: 2, scale: 0.94, speedFactor: 0.88 });
      const off = new THREE.Vector3(0.18, 0, 0);
      addArrowSegment(root, B.clone().add(off), O.clone().add(off), 0.032, 0x38bdf8);
      addArrowSegment(root, O.clone().add(off), A.clone().add(off), 0.032, 0x38bdf8);
      spawnArrowTrack(root, tracks, [B.clone().add(off), O.clone().add(off), A.clone().add(off)], 0x38bdf8, { count: 2, scale: 0.84, speedFactor: 0.88, phaseBase: 0.2 });
      addAngleArc(root, O, new THREE.Vector3(0, 1, 0), A.clone().normalize(), 0.72, 0xf59e0b);
      addAngleArc(root, O, new THREE.Vector3(0, -1, 0), B.clone().normalize(), 0.72, 0x10b981);

      const l1 = createLabelSprite('ₐμ_b × _bμₐ = 1', { bg: labelBg, color: labelCol, scale: 0.36 });
      l1.position.set(1.8, 2.0, 0.25);
      root.add(l1);
    } else if (mode === 'layers') {
      const waterBox = new THREE.Mesh(
        new THREE.BoxGeometry(7.2, 1.35, 2.6),
        createPrismGlassMaterial(isSoftwareGl, 0x0ea5e9, muW)
      );
      waterBox.position.y = 0.675;
      root.add(waterBox);

      const glassBox = new THREE.Mesh(
        new THREE.BoxGeometry(7.2, 1.35, 2.6),
        createPrismGlassMaterial(isSoftwareGl, 0x6366f1, muG)
      );
      glassBox.position.y = -0.675;
      root.add(glassBox);

      const iR = angleI * DEG;
      const rwR = rW * DEG;
      const rgR = rG * DEG;
      const Q = new THREE.Vector3(-1.3, 1.35, 0);
      const P = Q.clone().add(new THREE.Vector3(-1.5 * Math.sin(iR), 1.5 * Math.cos(iR), 0));
      const R = Q.clone().add(new THREE.Vector3(1.35 * Math.tan(rwR), -1.35, 0));
      const S = R.clone().add(new THREE.Vector3(1.35 * Math.tan(rgR), -1.35, 0));
      const T = S.clone().add(new THREE.Vector3(1.35 * Math.sin(iR), -1.35 * Math.cos(iR), 0));

      addArrowSegment(root, P, Q, 0.045, 0xf59e0b);
      addArrowSegment(root, Q, R, 0.045, 0x38bdf8);
      addArrowSegment(root, R, S, 0.045, 0xa855f7);
      addArrowSegment(root, S, T, 0.045, 0x10b981);
      spawnArrowTrack(root, tracks, [P, Q, R, S, T], 0x10b981, { count: 2, scale: 0.94, speedFactor: 0.8 });

      const lTag = createLabelSprite('PQ ∥ ST', { bg: 'rgba(16,185,129,0.9)', color: '#fff', scale: 0.36 });
      lTag.position.set(2.3, -1.65, 0.25);
      root.add(lTag);
    } else {
      const dense = new THREE.Mesh(
        new THREE.BoxGeometry(7.6, 2.2, 3.0),
        createPrismGlassMaterial(isSoftwareGl, 0x0ea5e9, muW)
      );
      dense.position.y = -1.1;
      root.add(dense);

      const P = new THREE.Vector3(-2.6, -1.9, 0);
      const srcBase = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.3, 12), new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.6 }));
      srcBase.position.copy(P);
      root.add(srcBase);

      const tc = thetaCAir * DEG;
      const rays = [
        { ang: tc * 0.45, color: 0x38bdf8 },
        { ang: tc * 0.75, color: 0x10b981 },
        { ang: tc, color: 0xfbbf24 },
        { ang: Math.min(72 * DEG, tc * 1.2), color: 0xf43f5e },
      ];
      rays.forEach((ray, i) => {
        const hitX = P.x + 1.9 * Math.tan(ray.ang);
        const hit = new THREE.Vector3(hitX, 0, 0);
        addArrowSegment(root, P, hit, 0.036, ray.color);
        const sinOut = muW * Math.sin(ray.ang);
        if (i === 2) {
          const end = hit.clone().add(new THREE.Vector3(2.2, 0.02, 0));
          addArrowSegment(root, hit, end, 0.038, 0xfbbf24);
          spawnArrowTrack(root, tracks, [P, hit, end], 0xfbbf24, { count: 1, scale: 0.88, speedFactor: 0.9, phaseBase: 0.3 });
        } else if (sinOut > 1) {
          const refl = hit.clone().add(new THREE.Vector3(1.9 * Math.tan(ray.ang), -1.9, 0));
          addArrowSegment(root, hit, refl, 0.038, 0xf43f5e);
          spawnArrowTrack(root, tracks, [P, hit, refl], 0xf43f5e, { count: 1, scale: 0.88, speedFactor: 0.9, phaseBase: 0.5 });
        } else {
          const outAng = Math.asin(sinOut);
          const end = hit.clone().add(new THREE.Vector3(2.0 * Math.sin(outAng), 2.0 * Math.cos(outAng), 0));
          addArrowSegment(root, hit, end, 0.036, ray.color);
          spawnArrowTrack(root, tracks, [P, hit, end], ray.color, { count: 1, scale: 0.84, speedFactor: 0.9, phaseBase: i * 0.15 });
        }
      });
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
        <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 dark:border-white/10">
          <div ref={mountRef} className="sim-canvas-stage h-[310px] w-full sm:h-[375px]" />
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
