import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Play, Pause, RotateCcw } from 'lucide-react';
import { FormulaRenderer } from '../../components/FormulaRenderer';
import { StickyCanvasShell } from '../../components/StickyCanvasShell';
import {
  OPTICS_DARKROOM,
  RAD,
  addArrowSegment,
  addDashedSegment,
  addStudioLighting,
  configureOpticalRenderer,
  createLabelSprite,
  createLaserEmitter,
  createLightArrow,
  createOpticalBenchFloor,
  detectSoftwareGl,
  disposeObject,
  scheduleAfterDraw,
  setupStudioEnvironment,
  useIsDarkMode,
} from './optics3DUtils';

const MODES = [
  { id: 'refract-snell', label: 'দুই মাধ্যমে ন্যূনতম সময় (স্নেল)' },
  { id: 'reflect-law', label: 'প্রতিফলনে আলোর দৌড় (∠i = ∠r)' },
  { id: 'reflect-coplanar', label: 'ত্রিমাত্রিক সমতলীয়তা' },
];

// Exact 60-step bisection solver for μ1 * sin(i) = μ2 * sin(r)
function solveFermatRefractionX(h1, h2, d, mu1, mu2) {
  let lo = 0;
  let hi = d;
  for (let k = 0; k < 60; k++) {
    const mid = 0.5 * (lo + hi);
    const f =
      (mu1 * mid) / Math.hypot(h1, mid) -
      (mu2 * (d - mid)) / Math.hypot(h2, d - mid);
    if (f < 0) lo = mid;
    else hi = mid;
  }
  return 0.5 * (lo + hi);
}

export function OpticsFermat3DLab({ activeTab = 'simulation' }) {
  const isDark = useIsDarkMode();
  const [mode, setMode] = useState('refract-snell');
  const [xCand, setXCand] = useState(2.2);
  const [mu1, setMu1] = useState(1.0);
  const [mu2, setMu2] = useState(1.65);
  const [zDev, setZDev] = useState(0);
  const [playing, setPlaying] = useState(true);

  const h1 = 2.0;
  const h2 = 1.9;
  const d = 4.6;

  const optRefractX = useMemo(() => solveFermatRefractionX(h1, h2, d, mu1, mu2), [mu1, mu2]);
  const optReflectX = useMemo(() => (d * h1) / (h1 + h2), []);
  const optX = mode === 'reflect-law' ? optReflectX : optRefractX;

  const timeAt = (x) => {
    if (mode === 'reflect-law') {
      return (Math.hypot(h1, x) + Math.hypot(h2, d - x)) * mu1;
    }
    return mu1 * Math.hypot(h1, x) + mu2 * Math.hypot(h2, d - x);
  };

  const tOpt = timeAt(optX);
  const tCand = timeAt(xCand);
  const xStraight = (d * h1) / (h1 + h2);
  const tStraight = timeAt(xStraight);

  const iOpt = Math.atan2(optX, h1) * RAD;
  const rOpt = Math.atan2(d - optX, h2) * RAD;

  const mountRef = useRef(null);
  const raceRef = useRef({ progress: 0, playing: true });
  const threeRef = useRef(null);

  useEffect(() => {
    raceRef.current.playing = playing;
  }, [playing]);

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
    camera.position.set(0.4, 2.5, 8.8);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.target.set(0, 0.1, 0);

    const root = new THREE.Group();
    scene.add(root);

    let frameId = 0;
    let disposed = false;
    let lastTs = performance.now();
    const _upVec = new THREE.Vector3(0, 1, 0);
    const _dirVec = new THREE.Vector3();

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.08, (now - lastTs) / 1000);
      lastTs = now;

      if (raceRef.current.playing) {
        raceRef.current.progress = (raceRef.current.progress + dt * 0.3) % 1.0;
      }
      const runners = threeRef.current?.runners;
      if (runners) {
        const t = raceRef.current.progress;
        runners.forEach((rn) => {
          const curT = t * rn.maxT;
          if (curT <= rn.t1) {
            const u = rn.t1 > 0 ? curT / rn.t1 : 0;
            rn.mesh.position.lerpVectors(rn.a, rn.o, Math.min(1, u));
            _dirVec.subVectors(rn.o, rn.a);
          } else {
            const u = rn.t2 > 0 ? (curT - rn.t1) / rn.t2 : 1;
            rn.mesh.position.lerpVectors(rn.o, rn.b, Math.min(1, u));
            _dirVec.subVectors(rn.b, rn.o);
          }
          if (_dirVec.lengthSq() > 1e-6) {
            _dirVec.normalize();
            rn.mesh.quaternion.setFromUnitVectors(_upVec, _dirVec);
          }
        });
      }

      controls.update();
      renderer.render(scene, camera);
      if (isSoftwareGl) scheduleAfterDraw(renderer, () => disposed, (tm) => { frameId = tm; }, tick);
      else frameId = requestAnimationFrame(tick);
    };

    threeRef.current = { root, runners: [] };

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
    const { root } = api;
    while (root.children.length > 0) {
      const c = root.children[0];
      root.remove(c);
      disposeObject(c);
    }

    const C = OPTICS_DARKROOM;
    const labelBg = C.labelBg;
    const labelCol = C.labelColor;
    root.add(createOpticalBenchFloor(true, -2.5, 22));

    const offX = -d / 2;
    const A = new THREE.Vector3(offX, h1, 0);
    const B = mode === 'refract-snell'
      ? new THREE.Vector3(offX + d, -h2, 0)
      : new THREE.Vector3(offX + d, h2, 0);

    const Oopt = new THREE.Vector3(offX + optX, 0, 0);
    const Ocand = new THREE.Vector3(offX + xCand, 0, mode === 'reflect-coplanar' ? zDev : 0);

    const basePlane = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 0.16, 3.4),
      new THREE.MeshPhysicalMaterial({ color: mode === 'refract-snell' ? 0x0284c7 : 0x64748b, transparent: true, opacity: mode === 'refract-snell' ? 0.34 : 0.78, roughness: 0.16, metalness: mode === 'refract-snell' ? 0.08 : 0.8 })
    );
    basePlane.position.y = -0.08;
    root.add(basePlane);
    const bpEdge = new THREE.LineSegments(
      new THREE.EdgesGeometry(basePlane.geometry),
      new THREE.LineBasicMaterial({ color: 0x38bdf8, toneMapped: false, fog: false })
    );
    bpEdge.position.copy(basePlane.position);
    root.add(bpEdge);

    if (mode === 'refract-snell') {
      const lowerBox = new THREE.Mesh(
        new THREE.BoxGeometry(7.2, 2.2, 3.4),
        new THREE.MeshPhysicalMaterial({ color: 0x0369a1, transparent: true, opacity: 0.24, roughness: 0.1, depthWrite: false })
      );
      lowerBox.position.y = -1.18;
      root.add(lowerBox);
      addDashedSegment(root, A, B, C.danger, 0.16, 0.1, 0.85);
      addDashedSegment(root, new THREE.Vector3(Oopt.x, 2.1, 0), new THREE.Vector3(Oopt.x, -2.0, 0), C.normal);
    } else {
      addDashedSegment(root, new THREE.Vector3(Oopt.x, 0, 0), new THREE.Vector3(Oopt.x, 2.2, 0), C.normal);
    }

    root.add(createLaserEmitter(A, Oopt, C.reflected));
    addArrowSegment(root, A, Oopt, 0.048, C.reflected);
    addArrowSegment(root, Oopt, B, 0.048, C.reflected);
    addArrowSegment(root, A, Ocand, 0.036, C.incident);
    addArrowSegment(root, Ocand, B, 0.036, C.incident);

    const mkPhoton = (color) => {
      const m = createLightArrow(color, 1.15);
      root.add(m);
      return m;
    };

    const optM = mkPhoton(0x10b981);
    const candM = mkPhoton(0xf59e0b);
    const maxT = Math.max(tOpt, tCand, tStraight);

    api.runners = [
      {
        mesh: optM,
        a: A.clone(),
        o: Oopt.clone(),
        b: B.clone(),
        t1: mu1 * A.distanceTo(Oopt),
        t2: (mode === 'refract-snell' ? mu2 : mu1) * Oopt.distanceTo(B),
        maxT,
      },
      {
        mesh: candM,
        a: A.clone(),
        o: Ocand.clone(),
        b: B.clone(),
        t1: mu1 * A.distanceTo(Ocand),
        t2: (mode === 'refract-snell' ? mu2 : mu1) * Ocand.distanceTo(B),
        maxT,
      },
    ];

    const lA = createLabelSprite('উৎস A', { bg: labelBg, color: labelCol, scale: 0.4 });
    lA.position.set(A.x, A.y + 0.42, 0.15);
    root.add(lA);
    const lB = createLabelSprite('লক্ষ্য B', { bg: labelBg, color: labelCol, scale: 0.4 });
    lB.position.set(B.x, B.y + (B.y >= 0 ? 0.42 : -0.48), 0.15);
    root.add(lB);
  }, [mode, xCand, mu1, mu2, zDev, optX, tOpt, tCand, tStraight, isDark]);

  // SVG curve points for t(x)
  const curve = useMemo(() => {
    const pts = [];
    let minT = Infinity;
    let maxT = -Infinity;
    for (let k = 0; k <= 60; k++) {
      const x = (k / 60) * d;
      const t = timeAt(x);
      if (t < minT) minT = t;
      if (t > maxT) maxT = t;
      pts.push({ x, t });
    }
    const span = Math.max(0.05, maxT - minT);
    const toSvg = (x, t) => [36 + (x / d) * 288, 108 - ((t - minT) / span) * 84];
    const dAttr = pts.map((p, i) => {
      const [sx, sy] = toSvg(p.x, p.t);
      return `${i === 0 ? 'M' : 'L'}${sx.toFixed(1)},${sy.toFixed(1)}`;
    }).join(' ');
    const [ox, oy] = toSvg(optX, tOpt);
    const [cx, cy] = toSvg(xCand, tCand);
    return { dAttr, ox, oy, cx, cy };
  }, [mode, mu1, mu2, optX, tOpt, xCand, tCand]);

  if (activeTab === 'formula') {
    return (
      <div className="glass-card rounded-2xl p-4 space-y-3">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">ফার্মাটের নীতি ও গাণিতিক প্রমাণ</h2>
        <FormulaRenderer latex="t = \frac{1}{c}\int_A^B \mu\,ds \qquad \frac{dt}{dx} = 0 \implies \mu_1\sin i = \mu_2\sin r" />
        <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
          আলো দুই বিন্দুর মধ্যে সবচেয়ে কম দূরত্বের নয়, বরং সবচেয়ে কম সময়ের পথ বেছে নেয়। একই মাধ্যমে বেগ ধ্রুব হওয়ায় প্রতিফলনে ∠i = ∠r পথটিই ক্ষুদ্রতম; আর দুই মাধ্যমে ঘন মাধ্যমে আলো ধীর চলে বলে বাঁকা পথে গিয়ে দ্রুত পৌঁছায়।
        </p>
      </div>
    );
  }

  if (activeTab !== 'simulation') {
    return (
      <div className="glass-card rounded-2xl p-4 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
        সমুদ্রতীরে দাঁড়ানো লাইফগার্ডকে পানিতে ডুবন্ত কাউকে দ্রুত বাঁচাতে হলে বালিতে দৌড়ে বেশি দূরত্ব অতিক্রম করে পানিতে কম দূরত্ব সাঁতরাতে হয়—ঠিক যেমন আলোকরশ্মি হালকা মাধ্যমে বেশি ও ঘন মাধ্যমে কম পথ চলে!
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

      <StickyCanvasShell title="ফার্মাটের নীতি ও ন্যূনতম সময়ের 3D আলোক দৌড়">
        <div className="relative overflow-hidden rounded-2xl border border-slate-700/80 bg-[#07111f] shadow-lg">
          <div ref={mountRef} className="sim-canvas-stage h-[335px] w-full sm:h-[395px]" />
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
              onClick={() => { raceRef.current.progress = 0; setPlaying(true); }}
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
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="rounded-xl bg-white/75 p-2.5 dark:bg-slate-900/65">
            <svg viewBox="0 0 340 128" className="h-[110px] w-full">
              <line x1="36" y1="108" x2="324" y2="108" stroke="currentColor" strokeOpacity="0.25" />
              <line x1="36" y1="20" x2="36" y2="108" stroke="currentColor" strokeOpacity="0.25" />
              <path d={curve.dAttr} fill="none" stroke="#0ea5e9" strokeWidth="2.5" />
              <circle cx={curve.ox} cy={curve.oy} r="5.5" fill="#10b981" />
              <circle cx={curve.cx} cy={curve.cy} r="5" fill="#f59e0b" />
              <text x="180" y="124" textAnchor="middle" fontSize="11" fill="currentColor" opacity="0.7">অবস্থান x →</text>
              <text x="12" y="64" fontSize="11" fill="currentColor" opacity="0.7" transform="rotate(-90 12 64)">সময় t</text>
            </svg>
          </div>
          <div className="grid grid-cols-2 gap-2 text-center">
            <div className="rounded-xl bg-emerald-500/10 p-2.5">
              <div className="text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300">ন্যূনতম সময় (সবুজ)</div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">{tOpt.toFixed(3)}</div>
            </div>
            <div className="rounded-xl bg-amber-500/10 p-2.5">
              <div className="text-[10.5px] font-semibold text-amber-700 dark:text-amber-300">নির্বাচিত পথ (হলুদ)</div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">{tCand.toFixed(3)}</div>
            </div>
            <div className="col-span-2 rounded-xl bg-slate-500/10 p-2 text-xs font-bold text-slate-700 dark:text-slate-200">
              সর্বোত্তম বিন্দুতে i = {iOpt.toFixed(1)}°, r = {rOpt.toFixed(1)}°
            </div>
          </div>
        </div>
      </StickyCanvasShell>

      <div className="glass-card rounded-2xl p-3.5 space-y-3">
        <label className="block space-y-1 text-xs font-bold text-slate-700 dark:text-slate-200">
          <div className="flex justify-between"><span>বিভেদতলে নির্বাচিত অবস্থান (x)</span><span>{xCand.toFixed(2)}</span></div>
          <input type="range" min={0.1} max={d - 0.1} step={0.05} value={xCand} onChange={(e) => setXCand(Number(e.target.value))} className="w-full accent-amber-500" />
        </label>
        {mode === 'refract-snell' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block space-y-1 text-xs font-bold text-slate-700 dark:text-slate-200">
              <div className="flex justify-between"><span>১ম মাধ্যম (μ₁)</span><span>{mu1.toFixed(2)}</span></div>
              <input type="range" min={1.0} max={1.6} step={0.02} value={mu1} onChange={(e) => setMu1(Number(e.target.value))} className="w-full accent-sky-600" />
            </label>
            <label className="block space-y-1 text-xs font-bold text-slate-700 dark:text-slate-200">
              <div className="flex justify-between"><span>২য় মাধ্যম (μ₂)</span><span>{mu2.toFixed(2)}</span></div>
              <input type="range" min={1.05} max={2.42} step={0.02} value={mu2} onChange={(e) => setMu2(Number(e.target.value))} className="w-full accent-indigo-600" />
            </label>
          </div>
        )}
        {mode === 'reflect-coplanar' && (
          <label className="block space-y-1 text-xs font-bold text-slate-700 dark:text-slate-200">
            <div className="flex justify-between"><span>সমতলের বাইরে সরণ (z)</span><span>{zDev.toFixed(2)}</span></div>
            <input type="range" min={-2.0} max={2.0} step={0.05} value={zDev} onChange={(e) => setZDev(Number(e.target.value))} className="w-full accent-rose-500" />
          </label>
        )}
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setPlaying((p) => !p)} className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-bold text-white">
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />} {playing ? 'বিরতি' : 'দৌড় চালান'}
          </button>
          <button type="button" onClick={() => setXCand(Number(optX.toFixed(2)))} className="glass-pill rounded-xl px-3 py-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
            সর্বোত্তম বিন্দুতে নিন
          </button>
          <button type="button" onClick={() => { setMu1(1.0); setMu2(1.65); setXCand(2.2); setZDev(0); }} className="glass-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold">
            <RotateCcw className="h-3.5 w-3.5" /> রিসেট
          </button>
        </div>
      </div>
    </div>
  );
}
