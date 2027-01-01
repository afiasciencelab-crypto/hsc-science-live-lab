import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ArrowDownRight,
  ArrowUpRight,
  Camera,
  ChevronDown,
  Flame,
  Mountain,
  Pause,
  Play,
  RotateCcw,
  Target,
  Trophy,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { StickyCanvasShell } from '../components/StickyCanvasShell';
import { useProgress } from '../context/ProgressContext';
import { toBengaliNumber } from '../data/subjects';

const DEG = Math.PI / 180;
const G_VAL = 9.8;
const SCALE = 0.25;

const CAM_PRESETS = [
  { id: 'orbit', label: 'মুক্ত ৩ডি', pos: [-6, 12, 24], target: [8, 3, 0] },
  { id: 'side', label: 'পাশের প্রোফাইল', pos: [9, 5.5, 29], target: [9, 3.5, 0] },
  { id: 'top', label: 'ওপরের ভিউ', pos: [9, 32, 4], target: [9, 0, 0] },
];

const _camGoalPos = new THREE.Vector3();
const _camGoalLook = new THREE.Vector3();

function fmtNum(val, decimals = 2) {
  if (!Number.isFinite(val)) return '0';
  const r = Number(val.toFixed(decimals));
  return Object.is(r, -0) ? '0' : r.toString();
}

function fmtBn(val, decimals = 1) {
  return toBengaliNumber(fmtNum(val, decimals));
}

function useIsDarkMode() {
  const [isDark, setIsDark] = useState(
    () => typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );
  useEffect(() => {
    const root = document.documentElement;
    const obs = new MutationObserver(() => setIsDark(root.classList.contains('dark')));
    obs.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);
  return isDark;
}

/** Exact inclined plane projectile kinematics (direction: 'up' | 'down') */
function computeInclined(v0, thetaDeg, betaDeg, direction = 'up') {
  const th = thetaDeg * DEG;
  const be = betaDeg * DEG;
  const cosB = Math.cos(be);
  const sinB = Math.sin(be);
  const flightTime = (2 * v0 * Math.sin(th)) / (G_VAL * cosB);
  const maxPerpH = (v0 * v0 * Math.sin(th) * Math.sin(th)) / (2 * G_VAL * cosB);
  const gxP = direction === 'up' ? -G_VAL * sinB : G_VAL * sinB;
  const gyP = -G_VAL * cosB;
  const rangeSlope = v0 * Math.cos(th) * flightTime + 0.5 * gxP * flightTime * flightTime;
  const optThetaDeg = direction === 'up' ? 45 - betaDeg * 0.5 : 45 + betaDeg * 0.5;
  const optRange =
    direction === 'up'
      ? (v0 * v0) / (G_VAL * (1 + sinB))
      : (v0 * v0) / (G_VAL * (1 - sinB));

  // World coordinate transform (ramp rests on y = 0)
  const worldAngle = direction === 'up' ? be : -be;
  const launchWorldX = 0;
  const launchWorldY = direction === 'up' ? 0 : Math.max(rangeSlope * 1.15, 32) * sinB;

  const sampleWorldAt = (t) => {
    const tc = Math.max(0, Math.min(flightTime, t));
    const xP = v0 * Math.cos(th) * tc + 0.5 * gxP * tc * tc;
    const yP = Math.max(0, v0 * Math.sin(th) * tc + 0.5 * gyP * tc * tc);
    const wx = launchWorldX + xP * Math.cos(worldAngle) - yP * Math.sin(worldAngle);
    const wy = launchWorldY + xP * Math.sin(worldAngle) + yP * Math.cos(worldAngle);
    return { xP, yP, wx, wy };
  };

  const peakWorld = sampleWorldAt(flightTime * 0.5);
  const landWorld = sampleWorldAt(flightTime);
  const pts = [];
  for (let i = 0; i <= 52; i += 1) {
    pts.push(sampleWorldAt((i / 52) * flightTime));
  }

  return {
    flightTime,
    maxPerpH,
    rangeSlope,
    optThetaDeg,
    optRange,
    worldAngle,
    launchWorldX,
    launchWorldY,
    peakWorld,
    landWorld,
    pts,
    sampleWorldAt,
  };
}

function createRampTexture(isDark) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = isDark ? '#334155' : '#cbd5e1';
  ctx.fillRect(0, 0, 512, 128);
  for (let x = 0; x < 512; x += 32) {
    ctx.fillStyle = x % 64 === 0 ? (isDark ? '#475569' : '#94a3b8') : 'transparent';
    ctx.fillRect(x, 0, 3, 128);
  }
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 6, 512, 4);
  ctx.fillRect(0, 118, 512, 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  return tex;
}

function buildRampMesh(rampLenM, betaDeg, direction, isDark) {
  const group = new THREE.Group();
  const be = betaDeg * DEG;
  const L = Math.max(40, rampLenM) * SCALE;
  const H = L * Math.sin(be);
  const W = L * Math.cos(be);
  const depth = 4.6;

  // Extruded wedge side profile
  const shape = new THREE.Shape();
  if (direction === 'up') {
    shape.moveTo(0, 0);
    shape.lineTo(W, 0);
    shape.lineTo(W, H);
    shape.closePath();
  } else {
    shape.moveTo(0, 0);
    shape.lineTo(W, 0);
    shape.lineTo(0, H);
    shape.closePath();
  }

  const extrudeGeo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  extrudeGeo.translate(0, 0, -depth * 0.5);
  const sideMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x1e293b : 0x64748b,
    roughness: 0.88,
    metalness: 0.08,
  });
  const wedge = new THREE.Mesh(extrudeGeo, sideMat);
  wedge.receiveShadow = true;
  wedge.castShadow = true;
  group.add(wedge);

  // Ribbed top non-slip deck surface
  const deckTex = createRampTexture(isDark);
  const deckMat = new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.72, metalness: 0.1 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(L + 0.15, 0.12, depth + 0.15), deckMat);
  if (direction === 'up') {
    deck.position.set(W * 0.5, H * 0.5 + 0.03, 0);
    deck.rotation.z = be;
  } else {
    deck.position.set(W * 0.5, H * 0.5 + 0.03, 0);
    deck.rotation.z = -be;
  }
  deck.receiveShadow = true;
  group.add(deck);

  return { group, deckTex };
}

function buildMiniCannon() {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.82 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.9 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.25, 16), bodyMat);
  base.position.y = 0.125;
  group.add(base);

  const pitch = new THREE.Group();
  pitch.position.y = 0.42;
  group.add(pitch);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 1.55, 14), bodyMat);
  barrel.rotation.z = -Math.PI / 2;
  barrel.position.x = 0.55;
  pitch.add(barrel);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.035, 10, 16), brassMat);
  ring.rotation.y = Math.PI / 2;
  ring.position.x = 1.3;
  pitch.add(ring);

  return { group, pitch };
}

function Inclined3DCanvas({
  v0,
  thetaDeg,
  betaDeg,
  direction,
  showOptimal,
  cameraPreset,
  isPlaying,
  resetTick,
  onLand,
  isDark,
}) {
  const mountRef = useRef(null);
  const refs = useRef({ scene: null, rampGroup: null, deckTex: null, cannon: null, trajLine: null, optLine: null, landFlag: null, ball: null, perpLine: null });
  const propsRef = useRef({ v0, thetaDeg, betaDeg, direction, showOptimal, cameraPreset, isPlaying, onLand, isDark });
  const animRef = useRef({ t: 0, landed: false, camTransition: false });

  useEffect(() => {
    propsRef.current = { v0, thetaDeg, betaDeg, direction, showOptimal, cameraPreset, isPlaying, onLand, isDark };
  }, [v0, thetaDeg, betaDeg, direction, showOptimal, cameraPreset, isPlaying, onLand, isDark]);

  useEffect(() => {
    animRef.current.t = 0;
    animRef.current.landed = false;
  }, [resetTick, v0, thetaDeg, betaDeg, direction]);

  useEffect(() => {
    animRef.current.camTransition = true;
  }, [cameraPreset]);

  // Update sky/fog on theme toggle
  useEffect(() => {
    const r = refs.current;
    if (!r.scene) return;
    const skyCol = isDark ? 0x070d19 : 0xcce8fa;
    r.scene.background = new THREE.Color(skyCol);
    r.scene.fog = new THREE.Fog(skyCol, 42, 110);
  }, [isDark]);

  // Rebuild ramp & trajectory curves cleanly when geometry params change
  useEffect(() => {
    const r = refs.current;
    if (!r.scene) return;

    const phys = computeInclined(v0, thetaDeg, betaDeg, direction);
    const optPhys = computeInclined(v0, phys.optThetaDeg, betaDeg, direction);
    const rampLen = Math.max(phys.rangeSlope, optPhys.rangeSlope, 40) * 1.15;

    // Dispose old ramp safely
    if (r.rampGroup) {
      r.scene.remove(r.rampGroup);
      r.rampGroup.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          if (o.material.map) o.material.map.dispose();
          o.material.dispose();
        }
      });
    }
    const nextRamp = buildRampMesh(rampLen, betaDeg, direction, isDark);
    r.rampGroup = nextRamp.group;
    r.scene.add(r.rampGroup);

    // Place cannon flush on launch point
    const lx = phys.launchWorldX * SCALE;
    const ly = phys.launchWorldY * SCALE;
    r.cannon.group.position.set(lx, ly + 0.08, 0);
    r.cannon.pitch.rotation.z = (direction === 'up' ? thetaDeg + betaDeg : thetaDeg - betaDeg) * DEG;

    // Primary trajectory line
    const pts = phys.pts.map((pt) => new THREE.Vector3(pt.wx * SCALE, pt.wy * SCALE + 0.14, 0));
    r.trajLine.geometry.dispose();
    r.trajLine.geometry = new THREE.BufferGeometry().setFromPoints(pts);

    // Optimal angle ghost parabola
    r.optLine.visible = showOptimal;
    if (showOptimal) {
      const optPts = optPhys.pts.map((pt) => new THREE.Vector3(pt.wx * SCALE, pt.wy * SCALE + 0.16, 0.08));
      r.optLine.geometry.dispose();
      r.optLine.geometry = new THREE.BufferGeometry().setFromPoints(optPts);
      r.optLine.computeLineDistances();
    }

    // Perpendicular drop line showing H_⊥ above inclined plane
    const peakBase = {
      wx: phys.launchWorldX + (phys.rangeSlope * 0.5 - 0.5 * 0) * 0 + (phys.pts[26]?.xP || 0) * Math.cos(phys.worldAngle),
      wy: phys.launchWorldY + (phys.pts[26]?.xP || 0) * Math.sin(phys.worldAngle),
    };
    const perpPts = [
      new THREE.Vector3(peakBase.wx * SCALE, peakBase.wy * SCALE + 0.1, 0),
      new THREE.Vector3(phys.peakWorld.wx * SCALE, phys.peakWorld.wy * SCALE + 0.14, 0),
    ];
    r.perpLine.geometry.dispose();
    r.perpLine.geometry = new THREE.BufferGeometry().setFromPoints(perpPts);
    r.perpLine.computeLineDistances();

    // Landing flag on slope
    r.landFlag.position.set(phys.landWorld.wx * SCALE, phys.landWorld.wy * SCALE + 0.1, 0);
    r.landFlag.rotation.z = phys.worldAngle;
  }, [v0, thetaDeg, betaDeg, direction, showOptimal, isDark]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return undefined;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const w = Math.max(290, mount.clientWidth || 360);
    const h = Math.max(270, mount.clientHeight || 320);

    const renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(w, h);
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const skyCol = propsRef.current.isDark ? 0x070d19 : 0xcce8fa;
    scene.background = new THREE.Color(skyCol);
    scene.fog = new THREE.Fog(skyCol, 42, 110);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(45, w / h, 0.2, 160);
    camera.position.set(...CAM_PRESETS[0].pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.target.set(...CAM_PRESETS[0].target);
    controls.addEventListener('start', () => {
      animRef.current.camTransition = false;
    });

    scene.add(new THREE.HemisphereLight(0xdbeafe, 0x365314, 0.92));
    const key = new THREE.DirectionalLight(0xfffbeb, 1.8);
    key.position.set(20, 32, 22);
    key.castShadow = !isSoftwareGl;
    key.shadow.mapSize.set(1024, 1024);
    scene.add(key);

    // Natural outdoor ground plane
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(70, 48),
      new THREE.MeshStandardMaterial({ color: propsRef.current.isDark ? 0x0f172a : 0x86efac, roughness: 0.95 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Instanced pine trees around distant perimeter
    const treeCount = 24;
    const trunks = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.18, 0.26, 1.6, 7),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.95 }),
      treeCount
    );
    const crowns = new THREE.InstancedMesh(
      new THREE.ConeGeometry(1.1, 2.7, 7),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 }),
      treeCount
    );
    const dummy = new THREE.Object3D();
    for (let i = 0; i < treeCount; i += 1) {
      const ang = (i / treeCount) * Math.PI * 2;
      const rad = 36 + (i % 3) * 4;
      const sc = 0.85 + (i % 5) * 0.08;
      dummy.position.set(8 + Math.cos(ang) * rad, 0.8 * sc, Math.sin(ang) * rad);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      dummy.position.set(8 + Math.cos(ang) * rad, 2.5 * sc, Math.sin(ang) * rad);
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix);
    }
    trunks.computeBoundingSphere();
    crowns.computeBoundingSphere();
    scene.add(trunks, crowns);

    const cannon = buildMiniCannon();
    scene.add(cannon.group);

    const trajLine = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: 0x0ea5e9, linewidth: 2 })
    );
    scene.add(trajLine);

    const optLine = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineDashedMaterial({ color: 0xf59e0b, dashSize: 0.5, gapSize: 0.35 })
    );
    scene.add(optLine);

    const perpLine = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineDashedMaterial({ color: 0x10b981, dashSize: 0.3, gapSize: 0.25 })
    );
    scene.add(perpLine);

    const landFlag = new THREE.Group();
    const flagPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.06, 2.2, 8),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.3 })
    );
    flagPole.position.y = 1.1;
    const flagLeaf = new THREE.Mesh(
      new THREE.ConeGeometry(0.45, 0.9, 3),
      new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.6 })
    );
    flagLeaf.rotation.z = -Math.PI / 2;
    flagLeaf.position.set(0.45, 1.9, 0);
    landFlag.add(flagPole, flagLeaf);
    scene.add(landFlag);

    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 18, 14),
      new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xc2410c, emissiveIntensity: 0.3, roughness: 0.25, metalness: 0.6 })
    );
    scene.add(ball);

    refs.current = { scene, rampGroup: null, cannon, trajLine, optLine, perpLine, landFlag, ball };

    const handleResize = () => {
      const cw = Math.max(290, mount.clientWidth || 360);
      const ch = Math.max(270, mount.clientHeight || 320);
      camera.aspect = cw / ch;
      camera.updateProjectionMatrix();
      renderer.setSize(cw, ch);
    };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    ro?.observe(mount);

    let frameId = 0;
    let disposed = false;
    let lastTs = 0;

    const afterDraw = (cb) => {
      const gl = renderer.getContext();
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (st === gl.UNSIGNALED) frameId = window.setTimeout(poll, 5);
          else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else frameId = window.setTimeout(cb, 80);
    };

    const tick = (ts) => {
      if (disposed) return;
      const p = propsRef.current;
      const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
      lastTs = ts;

      const phys = computeInclined(p.v0, p.thetaDeg, p.betaDeg, p.direction);
      if (p.isPlaying && !animRef.current.landed) {
        animRef.current.t = Math.min(phys.flightTime, animRef.current.t + dt * Math.max(1, phys.flightTime / 3.0));
        if (animRef.current.t >= phys.flightTime) {
          animRef.current.landed = true;
          p.onLand?.(phys);
        }
      }

      const cur = phys.sampleWorldAt(animRef.current.t);
      ball.position.set(cur.wx * SCALE, cur.wy * SCALE + 0.34, 0);

      if (animRef.current.camTransition) {
        const preset = CAM_PRESETS.find((c) => c.id === p.cameraPreset) || CAM_PRESETS[0];
        _camGoalPos.set(...preset.pos);
        _camGoalLook.set(...preset.target);
        const alpha = 1 - Math.exp(-5.5 * dt);
        camera.position.lerp(_camGoalPos, alpha);
        controls.target.lerp(_camGoalLook, alpha);
        if (camera.position.distanceTo(_camGoalPos) < 0.08) animRef.current.camTransition = false;
      }

      controls.update();
      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = window.requestAnimationFrame(tick);
    };

    if (!isSoftwareGl) renderer.compile(scene, camera);
    frameId = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      ro?.disconnect();
      controls.dispose();
      envTex?.dispose();
      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => {
              if (m.map) m.map.dispose();
              m.dispose();
            });
          } else {
            if (obj.material.map) obj.material.map.dispose();
            obj.material.dispose();
          }
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
      refs.current = { scene: null, rampGroup: null, cannon: null, trajLine: null, optLine: null, perpLine: null, landFlag: null, ball: null };
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className="relative h-[285px] w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 sm:h-[360px]"
      aria-label="৩ডি আনত তলে প্রাসের গতি"
    />
  );
}

/* ========================================================
   SIMULATION TAB
   ======================================================== */
function SimulationTab({ v0, setV0, thetaDeg, setThetaDeg, betaDeg, setBetaDeg, direction, setDirection }) {
  const isDark = useIsDarkMode();
  const { awardQuizXp } = useProgress();
  const awardedRef = useRef(false);

  const [cameraPreset, setCameraPreset] = useState('orbit');
  const [showOptimal, setShowOptimal] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [resetTick, setResetTick] = useState(0);
  const [xpWon, setXpWon] = useState(false);

  const phys = useMemo(() => computeInclined(v0, thetaDeg, betaDeg, direction), [v0, thetaDeg, betaDeg, direction]);
  const isNearOpt = Math.abs(thetaDeg - phys.optThetaDeg) <= 1.2;

  const handleLand = () => {
    setIsPlaying(false);
    if (isNearOpt && !awardedRef.current) {
      awardedRef.current = true;
      setXpWon(true);
      awardQuizXp();
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            setDirection('up');
            setThetaDeg(50);
            setIsPlaying(false);
          }}
          className={`flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
            direction === 'up'
              ? 'bg-sky-600 text-white shadow-md'
              : 'glass-subtle text-slate-700 hover:bg-sky-50 dark:text-slate-200 dark:hover:bg-slate-800'
          }`}
        >
          <ArrowUpRight className="h-4 w-4 shrink-0" />
          <span>উপরে নিক্ষেপ</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setDirection('down');
            setThetaDeg(38);
            setIsPlaying(false);
          }}
          className={`flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
            direction === 'down'
              ? 'bg-sky-600 text-white shadow-md'
              : 'glass-subtle text-slate-700 hover:bg-sky-50 dark:text-slate-200 dark:hover:bg-slate-800'
          }`}
        >
          <ArrowDownRight className="h-4 w-4 shrink-0" />
          <span>নিচে নিক্ষেপ</span>
        </button>
      </div>

      <GuidedBanner text="ঢালু পাহাড়ে সর্বোচ্চ পাল্লা ৪৫° কোণে পাওয়া যায় না! হলুদ ড্যাশ রেখাটির (সর্বোত্তম কোণ ৪৫° ∓ β/২) সাথে আপনার নীল গতিপথ মিলিয়ে দেখুন।" />

      <StickyCanvasShell title="৩ডি আনত তলে প্রাসের গতি">
        <Inclined3DCanvas
          v0={v0}
          thetaDeg={thetaDeg}
          betaDeg={betaDeg}
          direction={direction}
          showOptimal={showOptimal}
          cameraPreset={cameraPreset}
          isPlaying={isPlaying}
          resetTick={resetTick}
          onLand={handleLand}
          isDark={isDark}
        />

        <div className="grid grid-cols-3 gap-1.5">
          {CAM_PRESETS.map((cam) => (
            <button
              key={cam.id}
              type="button"
              onClick={() => setCameraPreset(cam.id)}
              className={`inline-flex min-h-[36px] items-center justify-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold transition-colors ${
                cameraPreset === cam.id ? 'bg-sky-600 text-white shadow-sm' : 'glass-subtle text-slate-700 dark:text-slate-200'
              }`}
            >
              <Camera className="h-3.5 w-3.5" />
              <span>{cam.label}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setResetTick((r) => r + 1);
                setIsPlaying(true);
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <Flame className="h-3.5 w-3.5" />
              <span>নিক্ষেপ করুন</span>
            </button>
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="glass-subtle inline-flex min-h-[38px] items-center gap-1 rounded-xl px-3 text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isPlaying ? 'থামান' : 'চালান'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setResetTick((r) => r + 1);
              }}
              className="glass-subtle inline-flex min-h-[38px] items-center justify-center rounded-xl px-2.5 text-slate-700 dark:text-slate-200"
              aria-label="রিসেট"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowOptimal((s) => !s)}
            className={`min-h-[36px] rounded-lg px-2.5 text-[11px] font-bold ${
              showOptimal ? 'bg-amber-500 text-white' : 'glass-subtle text-slate-700 dark:text-slate-200'
            }`}
          >
            সর্বোত্তম রেখা: {showOptimal ? 'চালু' : 'বন্ধ'}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2">
          <div className="glass-subtle rounded-xl px-2.5 py-2 text-center">
            <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">তল বরাবর পাল্লা (R)</p>
            <p className="mt-0.5 font-mono text-xs font-bold text-sky-600 dark:text-sky-400">{fmtBn(phys.rangeSlope, 1)} m</p>
          </div>
          <div className="glass-subtle rounded-xl px-2.5 py-2 text-center">
            <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">বিচরণকাল (T)</p>
            <p className="mt-0.5 font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">{fmtBn(phys.flightTime, 2)} s</p>
          </div>
          <div className="glass-subtle rounded-xl px-2.5 py-2 text-center">
            <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">লম্ব উচ্চতা (H⊥)</p>
            <p className="mt-0.5 font-mono text-xs font-bold text-violet-600 dark:text-violet-400">{fmtBn(phys.maxPerpH, 1)} m</p>
          </div>
          <div className="glass-subtle rounded-xl px-2.5 py-2 text-center">
            <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">সর্বোত্তম কোণ (θ*)</p>
            <p className="mt-0.5 font-mono text-xs font-bold text-amber-600 dark:text-amber-400">{fmtBn(phys.optThetaDeg, 1)}°</p>
          </div>
        </div>
      </StickyCanvasShell>

      <div className="glass-card space-y-4 rounded-2xl p-3.5">
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>নিক্ষেপণ বেগ (v₀)</span>
              <span className="font-mono text-sky-600 dark:text-sky-400">{toBengaliNumber(v0)} m/s</span>
            </div>
            <input type="range" min={12} max={40} step={1} value={v0} onChange={(e) => { setV0(Number(e.target.value)); setIsPlaying(false); }} className="h-2.5 w-full cursor-pointer accent-sky-600" />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>তলের সাথে কোণ (θ)</span>
              <span className="font-mono text-emerald-600 dark:text-emerald-400">{toBengaliNumber(thetaDeg)}°</span>
            </div>
            <input type="range" min={10} max={75} step={1} value={thetaDeg} onChange={(e) => { setThetaDeg(Number(e.target.value)); setIsPlaying(false); }} className="h-2.5 w-full cursor-pointer accent-emerald-600" />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>তলের ঢাল (β)</span>
              <span className="font-mono text-amber-600 dark:text-amber-400">{toBengaliNumber(betaDeg)}°</span>
            </div>
            <input type="range" min={10} max={40} step={1} value={betaDeg} onChange={(e) => { setBetaDeg(Number(e.target.value)); setIsPlaying(false); }} className="h-2.5 w-full cursor-pointer accent-amber-500" />
          </label>
        </div>

        <FormulaRenderer
          latex={
            direction === 'up'
              ? `R_{\\text{up}} = \\frac{v_0^2}{g\\cos^2\\beta}[\\sin(2\\theta+\\beta)-\\sin\\beta] = ${fmtNum(phys.rangeSlope, 1)}\\text{ m}`
              : `R_{\\text{down}} = \\frac{v_0^2}{g\\cos^2\\beta}[\\sin(2\\theta-\\beta)+\\sin\\beta] = ${fmtNum(phys.rangeSlope, 1)}\\text{ m}`
          }
          label="আনত তল বরাবর পাল্লা"
        />
      </div>

      {/* Challenge (+20 XP) */}
      <div
        className={`flex flex-col gap-2.5 rounded-2xl border p-3.5 text-xs sm:flex-row sm:items-center sm:justify-between sm:text-sm ${
          xpWon || isNearOpt
            ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/35 dark:text-emerald-200'
            : 'border-amber-200 bg-amber-50/80 text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/25 dark:text-amber-200'
        }`}
      >
        <div className="flex items-start gap-2.5">
          {xpWon ? <Trophy className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> : <Target className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />}
          <div>
            <p className="font-bold">
              {xpWon
                ? 'অভিনন্দন! সর্বোচ্চ পাল্লার কোণ প্রমাণিত (+20 XP অর্জিত)'
                : 'মিনি ল্যাব চ্যালেঞ্জ (+20 XP):'}
            </p>
            <p className="mt-0.5 text-xs">
              তলের কোণ <strong>β = {fmtBn(betaDeg, 0)}°</strong> এর জন্য নিক্ষেপণ কোণ <strong>θ</strong> পরিবর্তন করে <strong>{fmtBn(phys.optThetaDeg, 1)}°</strong>-এ আনুন এবং নিক্ষেপ করুন!
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setThetaDeg(Math.round(phys.optThetaDeg));
            setResetTick((r) => r + 1);
            setIsPlaying(true);
          }}
          className="min-h-[38px] shrink-0 rounded-xl border border-amber-300 bg-white px-3.5 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-200"
        >
          সর্বোত্তম কোণে নিক্ষেপ
        </button>
      </div>
    </div>
  );
}

/* ========================================================
   DERIVATION TAB
   ======================================================== */
function DerivationTab() {
  const steps = [
    {
      num: '১',
      title: 'অভিকর্ষজ ত্বরণের উপাংশ বিভাজন',
      note: 'আনত তল বরাবর ও লম্ব অক্ষ ধরে নিলে অভিকর্ষজ ত্বরণ দুটি উপাংশে বিভক্ত হয়।',
      latex: 'g_{\\parallel} = \\mp g\\sin\\beta, \\qquad g_{\\perp} = -g\\cos\\beta',
    },
    {
      num: '২',
      title: 'বিচরণকাল ও লম্ব উচ্চতা',
      note: 'তলের ওপর থেকে নিক্ষেপ করে পুনরায় তলে ফিরতে y\' = ০ বসালে বিচরণকাল পাওয়া যায়।',
      latex: 'T = \\frac{2v_0\\sin\\theta}{g\\cos\\beta}, \\qquad H_{\\perp} = \\frac{v_0^2\\sin^2\\theta}{2g\\cos\\beta}',
    },
    {
      num: '৩',
      title: 'সর্বোচ্চ পাল্লার কোণ',
      note: 'sin(2θ ± β) = ১ শর্ত বসালে সর্বোচ্চ পাল্লার জন্য আদর্শ কোণ পাওয়া যায়।',
      latex: '\\theta_{\\text{opt, up}} = 45^\\circ - \\frac{\\beta}{2}, \\qquad \\theta_{\\text{opt, down}} = 45^\\circ + \\frac{\\beta}{2}',
    },
    {
      num: '৪',
      title: 'সর্বোচ্চ পাল্লার সংক্ষিপ্ত সূত্র',
      note: 'সর্বোত্তম কোণে নিক্ষেপ করলে তল বরাবর সর্বোচ্চ পাল্লা সরাসরি নিচের সূত্র দেয়।',
      latex: 'R_{\\max, \\text{up}} = \\frac{v_0^2}{g(1+\\sin\\beta)}, \\qquad R_{\\max, \\text{down}} = \\frac{v_0^2}{g(1-\\sin\\beta)}',
    },
  ];

  return (
    <div className="space-y-3">
      <FormulaRenderer
        latex={'T = \\frac{2v_0\\sin\\theta}{g\\cos\\beta}, \\qquad R_{\\max} = \\frac{v_0^2}{g(1\\pm\\sin\\beta)}'}
        label="আনত তলে প্রাসের মূল সূত্র"
      />
      <div className="space-y-3">
        {steps.map((s) => (
          <div key={s.num} className="glass-card rounded-2xl p-3.5">
            <div className="mb-1.5 flex items-center gap-2">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100 text-xs font-bold text-sky-700 dark:bg-sky-900/50 dark:text-sky-300">{s.num}</span>
              <h4 className="text-xs font-bold text-slate-900 dark:text-white sm:text-sm">{s.title}</h4>
            </div>
            <p className="mb-2 text-xs text-slate-600 dark:text-slate-300">{s.note}</p>
            <FormulaRenderer latex={s.latex} label="" className="py-2" />
          </div>
        ))}
      </div>
    </div>
  );
}

/* ========================================================
   WHY & HOW TAB
   ======================================================== */
function WhyHowTab() {
  const [openIdx, setOpenIdx] = useState(0);
  const items = [
    {
      q: 'পাহাড়ের ঢালে ৪৫° কোণে নিক্ষেপ করলে সর্বোচ্চ পাল্লা পাওয়া যায় না কেন?',
      a: 'সমতল ভূমিতে কেবল আনুভূমিক ও উল্লম্ব গতি আলাদা থাকে। কিন্তু ঢালে অভিকর্ষজ ত্বরণের একটি উপাংশ (g sin β) তল বরাবরই টানতে থাকে, তাই উপরে ছুড়লে একটু নিচু কোণে (৪৫° − β/২) এবং নিচে ছুড়লে একটু উঁচু কোণে (৪৫° + β/২) সর্বোচ্চ পাল্লা মেলে।',
    },
    {
      q: 'নিচে নিক্ষেপ করলে পাল্লা এত বেশি হয় কেন?',
      a: 'নিচের দিকে নিক্ষেপ করলে g sin β উপাংশটি বস্তুকে সামনের দিকে ত্বরান্বিত করে এবং ঢালু ভূমি নিচে নেমে যাওয়ায় বস্তুটি আকাশেও বেশি সময় থাকার সুযোগ পায়।',
    },
    {
      q: 'উপরে ও নিচে দুই ক্ষেত্রেই বিচরণকালের সূত্র একই কেন?',
      a: 'কারণ বিচরণকাল কেবল তলের লম্ব দিকের বেগ (v₀ sin θ) ও লম্ব ত্বরণ (g cos β) এর ওপর নির্ভর করে, যা উভয় ক্ষেত্রেই সমান।',
    },
  ];

  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div key={item.q} className="glass-card overflow-hidden rounded-2xl">
            <button type="button" onClick={() => setOpenIdx(isOpen ? -1 : idx)} className="flex w-full items-center justify-between gap-3 p-4 text-left text-xs font-bold text-slate-900 dark:text-white sm:text-sm">
              <span>{item.q}</span>
              <ChevronDown className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </button>
            {isOpen && (
              <div className="border-t border-slate-200/80 px-4 py-3 text-xs leading-relaxed text-slate-700 dark:border-white/10 dark:text-slate-300 sm:text-sm">
                {item.a}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ========================================================
   PRACTICAL TAB — θ vs R SHIFTED PEAK SVG CURVE
   ======================================================== */
function PracticalTab({ v0, betaDeg, thetaDeg, direction }) {
  const isDark = useIsDarkMode();
  const w = 520;
  const h = 235;
  const padL = 54;
  const padR = 20;
  const padT = 22;
  const padB = 42;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const curve = useMemo(() => {
    const pts = [];
    for (let deg = 5; deg <= 80; deg += 2) {
      const p = computeInclined(v0, deg, betaDeg, direction);
      pts.push({ deg, r: Math.max(0, p.rangeSlope) });
    }
    return pts;
  }, [v0, betaDeg, direction]);

  const phys = useMemo(() => computeInclined(v0, thetaDeg, betaDeg, direction), [v0, thetaDeg, betaDeg, direction]);
  const maxR = Math.max(20, ...curve.map((p) => p.r)) * 1.12;
  const xOf = (d) => padL + ((d - 5) / 75) * plotW;
  const yOf = (r) => padT + ((maxR - r) / maxR) * plotH;

  const path = curve.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(p.deg).toFixed(1)} ${yOf(p.r).toFixed(1)}`).join(' ');
  const labelCol = isDark ? '#cbd5e1' : '#334155';
  const gridCol = isDark ? 'rgba(148,163,184,0.18)' : 'rgba(148,163,184,0.36)';

  return (
    <div className="space-y-4">
      <div className="glass-card space-y-3 rounded-2xl p-4">
        <PracticalStepHeader
          step={1}
          title="কোণ (θ) বনাম পাল্লা (R) — সরে যাওয়া শীর্ষবিন্দু"
          hint="সবুজ ড্যাশ রেখা ৪৫° নির্দেশ করে, আর হলুদ বিন্দু দেখায় প্রকৃত সর্বোচ্চ পাল্লার কোণ!"
        />
        <div className="glass-subtle overflow-hidden rounded-xl p-2">
          <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full" role="img" aria-label="আনত তলে কোণ বনাম পাল্লা লেখচিত্র">
            <rect x={padL} y={padT} width={plotW} height={plotH} rx={6} fill={isDark ? '#0f172a' : '#ffffff'} />
            {[0, 0.25, 0.5, 0.75, 1].map((f) => {
              const rv = maxR * f;
              const y = yOf(rv);
              return (
                <g key={f}>
                  <line x1={padL} x2={w - padR} y1={y} y2={y} stroke={gridCol} strokeWidth={1} />
                  <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill={labelCol} fontFamily="IBM Plex Mono, Noto Sans Bengali, sans-serif">
                    {fmtBn(rv, 0)}
                  </text>
                </g>
              );
            })}
            {[15, 30, 45, 60, 75].map((d) => (
              <text key={d} x={xOf(d)} y={h - padB + 16} textAnchor="middle" fontSize="10" fill={labelCol} fontFamily="IBM Plex Mono, Noto Sans Bengali, sans-serif">
                {toBengaliNumber(d)}°
              </text>
            ))}

            {/* 45° reference line */}
            <line x1={xOf(45)} x2={xOf(45)} y1={padT} y2={h - padB} stroke="#10b981" strokeDasharray="4 4" strokeWidth={1.4} />
            <text x={xOf(45)} y={padT + 12} textAnchor="middle" fontSize="9.5" fill="#10b981" fontWeight="700">৪৫°</text>

            {/* Range curve */}
            <path d={path} fill="none" stroke="#0284c7" strokeWidth={2.6} />

            {/* Optimum peak dot */}
            <circle cx={xOf(phys.optThetaDeg)} cy={yOf(phys.optRange)} r={5.5} fill="#f59e0b" stroke="#ffffff" strokeWidth={1.8} />
            {/* Current angle dot */}
            <circle cx={xOf(thetaDeg)} cy={yOf(Math.max(0, phys.rangeSlope))} r={5.5} fill="#e11d48" stroke="#ffffff" strokeWidth={1.8} />

            <text x={padL + plotW * 0.5} y={h - 6} textAnchor="middle" fontSize="11" fontWeight="700" fill={labelCol} fontFamily="Noto Sans Bengali, sans-serif">
              তলের সাথে নিক্ষেপণ কোণ θ (ডিগ্রি)
            </text>
            <text x={15} y={padT + plotH * 0.5} textAnchor="middle" fontSize="11" fontWeight="700" fill={labelCol} transform={`rotate(-90 15 ${padT + plotH * 0.5})`} fontFamily="Noto Sans Bengali, sans-serif">
              পাল্লা R (m)
            </text>
          </svg>
        </div>
        <div className="grid grid-cols-2 gap-2 text-center text-xs sm:grid-cols-3">
          <div className="glass-subtle rounded-xl p-2">
            <p className="text-[10px] text-slate-500 dark:text-slate-400">বর্তমান পাল্লা</p>
            <p className="font-mono font-bold text-rose-600 dark:text-rose-400">{fmtBn(phys.rangeSlope, 1)} m</p>
          </div>
          <div className="glass-subtle rounded-xl p-2">
            <p className="text-[10px] text-slate-500 dark:text-slate-400">সর্বোচ্চ পাল্লা</p>
            <p className="font-mono font-bold text-amber-600 dark:text-amber-400">{fmtBn(phys.optRange, 1)} m</p>
          </div>
          <div className="glass-subtle col-span-2 rounded-xl p-2 sm:col-span-1">
            <p className="text-[10px] text-slate-500 dark:text-slate-400">সর্বোত্তম কোণ (θ*)</p>
            <p className="font-mono font-bold text-emerald-600 dark:text-emerald-400">{fmtBn(phys.optThetaDeg, 1)}°</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ========================================================
   APPLICATION TAB
   ======================================================== */
function ApplicationTab() {
  const apps = [
    {
      icon: Mountain,
      title: 'পাহাড়ি স্কি জাম্প ও ক্রীড়া',
      latex: 'R_{\\text{down}} = \\frac{v_0^2}{g(1 - \\sin\\beta)}',
      accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'স্কি জাম্পিংয়ে ঢালু পাহাড়ের নিচের দিকে লাফ দিলে অনেক বেশি সময় আকাশে ভেসে থেকে দীর্ঘ দূরত্ব অতিক্রম করা যায়।',
    },
    {
      icon: Target,
      title: 'উঁচু-নিচু মাঠে গলফ ও শট-পুট',
      latex: '\\theta_{\\text{opt}} = 45^\\circ \\mp \\frac{\\beta}{2}',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'টিলায় উঠিয়ে মারলে নিচু কোণে এবং নিচে মারলে উঁচু কোণে বল ছোড়া সবচেয়ে কার্যকর কৌশল।',
    },
    {
      icon: Flame,
      title: 'পাহাড়ি উদ্ধার ও দড়ি নিক্ষেপ',
      latex: 'T = \\frac{2v_0\\sin\\theta}{g\\cos\\beta}',
      accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      desc: 'পাহাড়ে আটকে পড়া যাত্রীদের কাছে উদ্ধার দড়ি বা ত্রাণ ছোড়ার সঠিক কোণ ও বেগ নির্ণয়ে এটি কাজে লাগে।',
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {apps.map((app) => {
        const Icon = app.icon;
        return (
          <div key={app.title} className="glass-card flex flex-col gap-3 rounded-2xl p-4">
            <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${app.accent}`}>
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">{app.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">{app.desc}</p>
            </div>
            <div className="mt-auto">
              <FormulaRenderer latex={app.latex} label="" className="py-2" />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function InclinedProjectile3DLab({ activeTab }) {
  const [v0, setV0] = useState(26);
  const [thetaDeg, setThetaDeg] = useState(50);
  const [betaDeg, setBetaDeg] = useState(22);
  const [direction, setDirection] = useState('up');

  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab v0={v0} betaDeg={betaDeg} thetaDeg={thetaDeg} direction={direction} />;
  if (activeTab === 'application') return <ApplicationTab />;
  return (
    <SimulationTab
      v0={v0}
      setV0={setV0}
      thetaDeg={thetaDeg}
      setThetaDeg={setThetaDeg}
      betaDeg={betaDeg}
      setBetaDeg={setBetaDeg}
      direction={direction}
      setDirection={setDirection}
    />
  );
}
