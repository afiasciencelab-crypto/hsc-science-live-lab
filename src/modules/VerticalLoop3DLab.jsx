import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronDown,
  Flame,
  Pause,
  Plane,
  Play,
  RotateCcw,
  ShieldCheck,
  Target,
  Trophy,
  Waves,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { StickyCanvasShell } from '../components/StickyCanvasShell';
import { useProgress } from '../context/ProgressContext';
import { toBengaliNumber } from '../data/subjects';

const G_DEFAULT = 9.8;
const RAIL_HALF_GAP = 0.44;
const APPROACH_LEN = 7.0;
const EXIT_LEN = 6.5;

const CAM_PRESETS = [
  { id: 'orbit', label: 'মুক্ত ৩ডি', pos: [7.5, 7.2, 16.5], target: [0, 4.0, 0] },
  { id: 'side', label: 'পাশের ভিউ', pos: [0, 4.3, 18.0], target: [0, 4.0, 0] },
  { id: 'apex', label: 'শীর্ষ বিন্দু', pos: [5.5, 9.0, 7.5], target: [0, 7.0, 0] },
  { id: 'follow', label: 'কার্ট ফলো', pos: [6, 5, 8], target: [0, 3, 0] },
];

const _up = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _start = new THREE.Vector3();
const _end = new THREE.Vector3();
const _goalPos = new THREE.Vector3();
const _goalLook = new THREE.Vector3();
const _cartPos = new THREE.Vector3();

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

/** Exact frictionless vertical circular loop physics (theta = 0 at bottom, pi at apex) */
function computeLoopStats(v0, R, mass, g = G_DEFAULT) {
  const vCritLoop = Math.sqrt(5 * g * R);
  const vCritMid = Math.sqrt(2 * g * R);
  const vTopSq = v0 * v0 - 4 * g * R;
  const vTop = vTopSq > 0 ? Math.sqrt(vTopSq) : 0;
  const nBottom = mass * ((v0 * v0) / R + g);
  const nTop = vTopSq > 0 ? mass * (vTopSq / R - g) : -Infinity;
  const gBottom = nBottom / (mass * g);
  const gTop = vTopSq > 0 ? nTop / (mass * g) : 0;
  const totalE = 0.5 * mass * v0 * v0;

  let regime = 'complete'; // 'complete' | 'detach' | 'oscillate'
  let detachAngleRad = Math.PI;
  if (v0 <= vCritMid + 1e-4) {
    regime = 'oscillate';
    const cosMax = THREE.MathUtils.clamp(1 - (v0 * v0) / (2 * g * R), -1, 1);
    detachAngleRad = Math.acos(cosMax);
  } else if (v0 < vCritLoop - 1e-4) {
    regime = 'detach';
    const cosDet = THREE.MathUtils.clamp((2 * g * R - v0 * v0) / (3 * g * R), -1, 1);
    detachAngleRad = Math.acos(cosDet);
  }

  return {
    vCritLoop,
    vCritMid,
    vTop,
    nBottom,
    nTop,
    gBottom,
    gTop,
    totalE,
    regime,
    detachAngleRad,
    detachAngleDeg: (detachAngleRad * 180) / Math.PI,
  };
}

/** Helper to map loop angle theta to world position with subtle helix offset so entry/exit rails clear */
function loopCenterPoint(theta, R, out) {
  const x = R * Math.sin(theta);
  const y = R * (1 - Math.cos(theta)) + 0.55;
  const z = (theta / (Math.PI * 2) - 0.5) * 1.1;
  return out.set(x, y, z);
}

function createArrow3D(colorHex, radius = 0.055) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.25,
    roughness: 0.35,
    metalness: 0.2,
  });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 1, 10), mat);
  shaft.position.y = 0.5;
  const head = new THREE.Mesh(new THREE.ConeGeometry(radius * 2.5, radius * 5.8, 12), mat);
  head.position.y = 1.0;
  group.add(shaft, head);

  const setFromTo = (sx, sy, sz, ex, ey, ez) => {
    _start.set(sx, sy, sz);
    _end.set(ex, ey, ez);
    _dir.subVectors(_end, _start);
    const len = _dir.length();
    if (len < 0.08) {
      group.visible = false;
      return;
    }
    group.visible = true;
    group.position.copy(_start);
    _dir.normalize();
    _quat.setFromUnitVectors(_up, _dir);
    group.quaternion.copy(_quat);
    const headLen = Math.min(len * 0.42, radius * 5.8);
    const shaftLen = Math.max(0.02, len - headLen);
    shaft.scale.set(1, shaftLen, 1);
    shaft.position.y = shaftLen * 0.5;
    head.scale.set(1, headLen / (radius * 5.8), 1);
    head.position.y = shaftLen + headLen * 0.5;
  };

  return { group, setFromTo };
}

/** Build full procedural dual-rail tubular coaster loop + sleepers + grounded support pillars */
function buildCoasterTrack(R, detachAngleRad, regime, isDark) {
  const group = new THREE.Group();
  const railMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x94a3b8 : 0x334155,
    roughness: 0.26,
    metalness: 0.85,
  });
  const spineMat = new THREE.MeshStandardMaterial({
    color: 0xe11d48,
    roughness: 0.38,
    metalness: 0.45,
  });
  const tieMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x475569 : 0x64748b,
    roughness: 0.55,
    metalness: 0.5,
  });
  const pillarMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x1e293b : 0x475569,
    roughness: 0.65,
    metalness: 0.6,
  });

  // Build centerline sample list: approach -> loop (0..2pi) -> exit
  const centerPts = [];
  const p0 = new THREE.Vector3();
  const loopStart = loopCenterPoint(0, R, new THREE.Vector3());
  const loopEnd = loopCenterPoint(Math.PI * 2, R, new THREE.Vector3());

  for (let i = 0; i <= 8; i += 1) {
    const f = i / 8;
    centerPts.push(new THREE.Vector3(-APPROACH_LEN * (1 - f), loopStart.y, loopStart.z));
  }
  const loopSegs = 64;
  for (let i = 1; i < loopSegs; i += 1) {
    const th = (i / loopSegs) * Math.PI * 2;
    centerPts.push(loopCenterPoint(th, R, new THREE.Vector3()));
  }
  for (let i = 0; i <= 8; i += 1) {
    const f = i / 8;
    centerPts.push(new THREE.Vector3(EXIT_LEN * f, loopEnd.y, loopEnd.z));
  }

  const spineCurve = new THREE.CatmullRomCurve3(centerPts);
  const spineGeo = new THREE.TubeGeometry(spineCurve, 130, 0.1, 8, false);
  const spineMesh = new THREE.Mesh(spineGeo, spineMat);
  spineMesh.castShadow = true;
  group.add(spineMesh);

  // Two parallel tubular steel rails offset along Z
  [-RAIL_HALF_GAP, RAIL_HALF_GAP].forEach((zOff) => {
    const rPts = centerPts.map((pt) => new THREE.Vector3(pt.x, pt.y + 0.08, pt.z + zOff));
    const rCurve = new THREE.CatmullRomCurve3(rPts);
    const rail = new THREE.Mesh(new THREE.TubeGeometry(rCurve, 130, 0.055, 8, false), railMat);
    rail.castShadow = true;
    group.add(rail);
  });

  // Cross-ties (sleepers)
  const tieGeo = new THREE.BoxGeometry(0.16, 0.07, RAIL_HALF_GAP * 2 + 0.18);
  const ties = new THREE.InstancedMesh(tieGeo, tieMat, 48);
  const dummy = new THREE.Object3D();
  const tang = new THREE.Vector3();
  const zAxis = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i < 48; i += 1) {
    const u = i / 47;
    spineCurve.getPointAt(u, p0);
    spineCurve.getTangentAt(u, tang);
    dummy.position.set(p0.x, p0.y + 0.05, p0.z);
    const bankAngle = Math.atan2(tang.y, tang.x);
    dummy.quaternion.setFromAxisAngle(zAxis, bankAngle);
    dummy.updateMatrix();
    ties.setMatrixAt(i, dummy.matrix);
  }
  ties.computeBoundingSphere();
  group.add(ties);

  // Grounded vertical support pillars (bottom flush at y = 0)
  const pillarCoords = [
    [-APPROACH_LEN + 0.8, loopStart.y, loopStart.z],
    [-APPROACH_LEN * 0.45, loopStart.y, loopStart.z],
    [EXIT_LEN * 0.45, loopEnd.y, loopEnd.z],
    [EXIT_LEN - 0.8, loopEnd.y, loopEnd.z],
    [-R, R + 0.55, 0.28],
    [R, R + 0.55, -0.28],
    [-R * 0.72, R * (1 - Math.cos(Math.PI * 1.75)) + 0.55, 0.4],
    [R * 0.72, R * (1 - Math.cos(Math.PI * 0.25)) + 0.55, -0.4],
  ];
  pillarCoords.forEach(([px, py, pz]) => {
    const h = Math.max(0.2, py);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, h, 10), pillarMat);
    post.position.set(px, h * 0.5, pz);
    post.castShadow = true;
    group.add(post);

    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.12, 10), tieMat);
    foot.position.set(px, 0.06, pz);
    group.add(foot);
  });

  // Apex marker arch (yellow accent ring at top theta = pi)
  const apexPt = loopCenterPoint(Math.PI, R, new THREE.Vector3());
  const apexRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.68, 0.045, 8, 24),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.3, roughness: 0.3 })
  );
  apexRing.position.copy(apexPt);
  apexRing.rotation.y = Math.PI / 2;
  group.add(apexRing);

  // Detachment warning ring placed directly at theta_det when v0 < sqrt(5gR)
  if (regime === 'detach') {
    const detPt = loopCenterPoint(detachAngleRad, R, new THREE.Vector3());
    const detRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.75, 0.06, 8, 24),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xb91c1c, emissiveIntensity: 0.5, roughness: 0.25 })
    );
    detRing.position.copy(detPt);
    detRing.rotation.y = Math.PI / 2;
    group.add(detRing);
  }

  return group;
}

/** Composite roller coaster cart (body, beveled nose, windshield, 4 wheels, rider silhouette, lamps) */
function buildCoasterCart() {
  const root = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.24, metalness: 0.55 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.65 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.72 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.8 });
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.6 });

  // Main chassis hull (beveled ExtrudeGeometry profile)
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-0.68, 0);
  hullShape.lineTo(0.68, 0);
  hullShape.lineTo(0.84, 0.22);
  hullShape.lineTo(0.55, 0.36);
  hullShape.lineTo(-0.68, 0.44);
  hullShape.closePath();
  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 0.82,
    bevelEnabled: true,
    bevelSize: 0.04,
    bevelThickness: 0.04,
    bevelSegments: 2,
  });
  hullGeo.translate(0, 0.06, -0.41);
  const hull = new THREE.Mesh(hullGeo, bodyMat);
  hull.castShadow = true;
  root.add(hull);

  // Side accent racing stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.07, 0.92), trimMat);
  stripe.position.set(0, 0.2, 0);
  root.add(stripe);

  // Front windshield
  const shield = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.72), glassMat);
  shield.position.set(0.32, 0.48, 0);
  shield.rotation.z = 0.52;
  root.add(shield);

  // Dual headlamps
  [-0.26, 0.26].forEach((zOff) => {
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.06, 12), lampMat);
    lamp.rotation.z = Math.PI / 2;
    lamp.position.set(0.78, 0.25, zOff);
    root.add(lamp);
  });

  // Rider torso + safety helmet silhouette
  const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.62), darkMat);
  seatBack.position.set(-0.34, 0.52, 0);
  root.add(seatBack);
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.34, 12), trimMat);
  torso.position.set(-0.08, 0.52, 0);
  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.145, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2, metalness: 0.2 })
  );
  helmet.position.set(-0.08, 0.8, 0);
  root.add(torso, helmet);

  // 4 steel wheels hugging parallel rails
  [
    [-0.42, -RAIL_HALF_GAP],
    [-0.42, RAIL_HALF_GAP],
    [0.42, -RAIL_HALF_GAP],
    [0.42, RAIL_HALF_GAP],
  ].forEach(([wx, wz]) => {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 14), darkMat);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(wx, 0.03, wz);
    root.add(wheel);
  });

  return root;
}

function Loop3DCanvas({
  v0,
  radius,
  mass,
  gVal,
  showVectors,
  cameraPreset,
  isPlaying,
  resetTick,
  isDark,
  onTelemetry,
  onLoopComplete,
}) {
  const mountRef = useRef(null);
  const refs = useRef({ scene: null, trackGroup: null });
  const propsRef = useRef({ v0, radius, mass, gVal, showVectors, cameraPreset, isPlaying, isDark, onTelemetry, onLoopComplete });
  const simRef = useRef({
    phase: 'approach', // 'approach' | 'loop' | 'exit' | 'detached'
    x: -APPROACH_LEN,
    theta: 0,
    omegaDir: 1,
    vx: 0,
    vy: 0,
    px: 0,
    py: 0,
    pz: 0,
    passedApex: false,
    notifiedApex: false,
    uiAccum: 0,
  });
  const camTransRef = useRef(false);

  useEffect(() => {
    propsRef.current = { v0, radius, mass, gVal, showVectors, cameraPreset, isPlaying, isDark, onTelemetry, onLoopComplete };
  }, [v0, radius, mass, gVal, showVectors, cameraPreset, isPlaying, isDark, onTelemetry, onLoopComplete]);

  useEffect(() => {
    camTransRef.current = true;
  }, [cameraPreset]);

  // Reset cart simulation cleanly whenever launch settings or reset changes
  useEffect(() => {
    simRef.current = {
      phase: 'approach',
      x: -APPROACH_LEN,
      theta: 0,
      omegaDir: 1,
      vx: v0,
      vy: 0,
      px: -APPROACH_LEN,
      py: 0.55,
      pz: -0.55,
      passedApex: false,
      notifiedApex: false,
      uiAccum: 0,
    };
  }, [resetTick, v0, radius, gVal]);

  useEffect(() => {
    const r = refs.current;
    if (!r.scene) return;
    const skyCol = isDark ? 0x070d19 : 0xc7e6fd;
    r.scene.background = new THREE.Color(skyCol);
    r.scene.fog = new THREE.Fog(skyCol, 28, 76);
  }, [isDark]);

  // Rebuild roller coaster track geometry cleanly when R, v0, g, or theme changes
  useEffect(() => {
    const r = refs.current;
    if (!r.scene) return;
    if (r.trackGroup) {
      r.scene.remove(r.trackGroup);
      r.trackGroup.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((m) => m.dispose());
        }
      });
    }
    const stats = computeLoopStats(v0, radius, mass, gVal);
    const nextTrack = buildCoasterTrack(radius, stats.detachAngleRad, stats.regime, isDark);
    r.trackGroup = nextTrack;
    r.scene.add(nextTrack);
  }, [radius, v0, mass, gVal, isDark]);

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
    const skyCol = propsRef.current.isDark ? 0x070d19 : 0xc7e6fd;
    scene.background = new THREE.Color(skyCol);
    scene.fog = new THREE.Fog(skyCol, 28, 76);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(45, w / h, 0.2, 130);
    camera.position.set(...CAM_PRESETS[0].pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.minDistance = 4;
    controls.maxDistance = 38;
    controls.target.set(...CAM_PRESETS[0].target);
    controls.addEventListener('start', () => {
      camTransRef.current = false;
    });

    scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x365314, 0.94));
    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.8);
    keyLight.position.set(16, 26, 20);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    scene.add(keyLight);

    // Outdoor theme-park ground + perimeter instanced trees
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(58, 48),
      new THREE.MeshStandardMaterial({ color: propsRef.current.isDark ? 0x0f172a : 0x86efac, roughness: 0.95 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const treeCount = 22;
    const trunks = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.16, 0.24, 1.7, 7),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.95 }),
      treeCount
    );
    const crowns = new THREE.InstancedMesh(
      new THREE.ConeGeometry(1.15, 2.8, 7),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 }),
      treeCount
    );
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    for (let i = 0; i < treeCount; i += 1) {
      const ang = (i / treeCount) * Math.PI * 2;
      const rad = 22 + (i % 3) * 4.5;
      const sc = 0.85 + (i % 5) * 0.08;
      dummy.position.set(Math.cos(ang) * rad, 0.85 * sc, Math.sin(ang) * rad);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      dummy.position.set(Math.cos(ang) * rad, 2.6 * sc, Math.sin(ang) * rad);
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix);
      tint.setHSL(0.32 + ((i % 4) - 1.5) * 0.015, 0.55, 0.32 + (i % 3) * 0.04);
      crowns.setColorAt(i, tint);
    }
    trunks.computeBoundingSphere();
    crowns.computeBoundingSphere();
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    scene.add(trunks, crowns);

    // Initial coaster track
    const initStats = computeLoopStats(propsRef.current.v0, propsRef.current.radius, propsRef.current.mass, propsRef.current.gVal);
    const trackGroup = buildCoasterTrack(propsRef.current.radius, initStats.detachAngleRad, initStats.regime, propsRef.current.isDark);
    scene.add(trackGroup);

    const cart = buildCoasterCart();
    scene.add(cart);

    // Live 3D Force / Velocity vectors anchored to cart
    const vArrow = createArrow3D(0x10b981, 0.055);
    const nArrow = createArrow3D(0xf43f5e, 0.058);
    const mgArrow = createArrow3D(0xf59e0b, 0.055);
    scene.add(vArrow.group, nArrow.group, mgArrow.group);

    refs.current = { scene, trackGroup };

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
    const tmpPt = new THREE.Vector3();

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
      const st = simRef.current;
      const dt = lastTs ? Math.min(0.04, (ts - lastTs) / 1000) : 0.016;
      lastTs = ts;

      const R = p.radius;
      const g = p.gVal;
      const stats = computeLoopStats(p.v0, R, p.mass, g);
      let curV = p.v0;
      let curN = p.mass * g;
      let curY = 0;
      let isDetachedNow = false;
      let nx = 0;
      let ny = 1;
      let tx = 1;
      let ty = 0;

      if (p.isPlaying) {
        const simDt = dt * 0.72; // slightly cinematic speed for clear vector reading
        if (st.phase === 'approach') {
          st.x += p.v0 * simDt;
          if (st.x >= 0) {
            st.phase = 'loop';
            st.theta = 0;
            st.omegaDir = 1;
          }
        } else if (st.phase === 'loop') {
          // Sub-step loop motion for accurate energy & detachment angle
          const sub = 6;
          const hDt = simDt / sub;
          for (let k = 0; k < sub; k += 1) {
            const vSq = Math.max(0, p.v0 * p.v0 - 2 * g * R * (1 - Math.cos(st.theta)));
            const vNow = Math.sqrt(vSq);
            const nNow = p.mass * (vSq / R + g * Math.cos(st.theta));

            if (stats.regime === 'detach' && st.omegaDir > 0 && st.theta >= stats.detachAngleRad - 0.015) {
              // Exact detachment into parabolic free-fall inside the loop
              const pt = loopCenterPoint(st.theta, R, tmpPt);
              st.phase = 'detached';
              st.px = pt.x;
              st.py = pt.y;
              st.pz = pt.z;
              st.vx = vNow * Math.cos(st.theta);
              st.vy = vNow * Math.sin(st.theta);
              break;
            }

            if (stats.regime === 'oscillate' && vSq <= 0.04 && st.theta > 0.05) {
              st.omegaDir = -1;
            }
            if (stats.regime === 'oscillate' && st.theta < -stats.detachAngleRad + 0.02) {
              st.omegaDir = 1;
            }

            const dTh = (Math.max(0.25, vNow) / R) * hDt * st.omegaDir;
            st.theta += dTh;
            if (st.theta >= Math.PI) st.passedApex = true;
            if (st.passedApex && !st.notifiedApex && stats.regime === 'complete') {
              st.notifiedApex = true;
              p.onLoopComplete?.(stats);
            }
            if (st.theta >= Math.PI * 2 && stats.regime === 'complete') {
              st.phase = 'exit';
              st.x = 0;
              break;
            }
          }
        } else if (st.phase === 'exit') {
          st.x += p.v0 * simDt;
          if (st.x >= EXIT_LEN) {
            st.phase = 'approach';
            st.x = -APPROACH_LEN;
            st.theta = 0;
            st.passedApex = false;
          }
        } else if (st.phase === 'detached') {
          st.vy -= g * simDt;
          st.px += st.vx * simDt;
          st.py += st.vy * simDt;
          if (st.py <= 0.55) {
            st.py = 0.55;
            st.vx *= 0.8;
            st.vy = 0;
          }
        }
      }

      // Compute pose and vectors
      if (st.phase === 'approach') {
        _cartPos.set(st.x, 0.55, -0.55);
        cart.position.copy(_cartPos);
        cart.rotation.set(0, 0, 0);
        curV = p.v0;
        curN = p.mass * g;
        curY = 0;
        nx = 0; ny = 1; tx = 1; ty = 0;
      } else if (st.phase === 'exit') {
        _cartPos.set(st.x, 0.55, 0.55);
        cart.position.copy(_cartPos);
        cart.rotation.set(0, 0, 0);
        curV = p.v0;
        curN = p.mass * g;
        curY = 0;
        nx = 0; ny = 1; tx = 1; ty = 0;
      } else if (st.phase === 'loop') {
        const pt = loopCenterPoint(st.theta, R, tmpPt);
        _cartPos.copy(pt);
        cart.position.copy(_cartPos);
        cart.rotation.set(0, 0, st.theta);
        const vSq = Math.max(0, p.v0 * p.v0 - 2 * g * R * (1 - Math.cos(st.theta)));
        curV = Math.sqrt(vSq);
        curN = Math.max(0, p.mass * (vSq / R + g * Math.cos(st.theta)));
        curY = R * (1 - Math.cos(st.theta));
        nx = -Math.sin(st.theta);
        ny = Math.cos(st.theta);
        tx = Math.cos(st.theta) * st.omegaDir;
        ty = Math.sin(st.theta) * st.omegaDir;
      } else {
        _cartPos.set(st.px, st.py, st.pz);
        cart.position.copy(_cartPos);
        cart.rotation.z = Math.atan2(st.vy, st.vx) - 0.15;
        curV = Math.hypot(st.vx, st.vy);
        curN = 0;
        curY = Math.max(0, st.py - 0.55);
        isDetachedNow = true;
        tx = st.vx / Math.max(1e-4, curV);
        ty = st.vy / Math.max(1e-4, curV);
      }

      // Live vector arrows anchored above cart center
      const showVec = p.showVectors;
      const anchorX = _cartPos.x;
      const anchorY = _cartPos.y + 0.35;
      const anchorZ = _cartPos.z;

      vArrow.group.visible = showVec;
      if (showVec) {
        const vl = Math.min(2.6, curV * 0.16);
        vArrow.setFromTo(anchorX, anchorY, anchorZ, anchorX + tx * vl, anchorY + ty * vl, anchorZ);
      }

      mgArrow.group.visible = showVec;
      if (showVec) {
        const gl = Math.min(2.2, 0.8 + p.mass * 0.15);
        mgArrow.setFromTo(anchorX, anchorY, anchorZ, anchorX, anchorY - gl, anchorZ);
      }

      nArrow.group.visible = showVec && !isDetachedNow && curN > 0.2;
      if (nArrow.group.visible) {
        const nl = Math.min(2.8, Math.max(0.25, (curN / (p.mass * g)) * 0.55));
        nArrow.setFromTo(anchorX, anchorY, anchorZ, anchorX + nx * nl, anchorY + ny * nl, anchorZ);
      }

      // Smooth damped camera presets
      if (p.cameraPreset === 'follow') {
        _goalPos.set(_cartPos.x + 2.8, _cartPos.y + 2.2, _cartPos.z + 9.2);
        _goalLook.copy(_cartPos);
        const alpha = 1 - Math.exp(-3.4 * dt);
        camera.position.lerp(_goalPos, alpha);
        controls.target.lerp(_goalLook, alpha);
      } else if (camTransRef.current) {
        const preset = CAM_PRESETS.find((c) => c.id === p.cameraPreset) || CAM_PRESETS[0];
        _goalPos.set(...preset.pos);
        _goalLook.set(...preset.target);
        const alpha = 1 - Math.exp(-5.0 * dt);
        camera.position.lerp(_goalPos, alpha);
        controls.target.lerp(_goalLook, alpha);
        if (camera.position.distanceTo(_goalPos) < 0.08) camTransRef.current = false;
      }

      st.uiAccum += dt;
      if (st.uiAccum >= 0.08) {
        st.uiAccum = 0;
        p.onTelemetry?.({
          speed: curV,
          normal: curN,
          height: curY,
          thetaDeg: st.phase === 'loop' ? (st.theta * 180) / Math.PI : 0,
          detached: isDetachedNow,
          phase: st.phase,
        });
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
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if (m.map) m.map.dispose();
            m.dispose();
          });
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
      refs.current = { scene: null, trackGroup: null };
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className="relative h-[290px] w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 sm:h-[365px]"
      aria-label="৩ডি উল্লম্ব বৃত্তাকার লুপ রোলার কোস্টার"
    />
  );
}

/* ========================================================
   SIMULATION TAB
   ======================================================== */
function SimulationTab({ v0, setV0, radius, setRadius, mass, setMass, gVal, setGVal }) {
  const isDark = useIsDarkMode();
  const { awardQuizXp } = useProgress();
  const awardedRef = useRef(false);

  const [cameraPreset, setCameraPreset] = useState('orbit');
  const [showVectors, setShowVectors] = useState(true);
  const [isPlaying, setIsPlaying] = useState(true);
  const [resetTick, setResetTick] = useState(0);
  const [xpWon, setXpWon] = useState(false);

  const [tel, setTel] = useState({ speed: v0, normal: mass * gVal, height: 0, thetaDeg: 0, detached: false, phase: 'approach' });

  const stats = useMemo(() => computeLoopStats(v0, radius, mass, gVal), [v0, radius, mass, gVal]);
  const keNow = 0.5 * mass * tel.speed * tel.speed;
  const peNow = Math.max(0, stats.totalE - keNow);
  const kePct = stats.totalE > 0 ? Math.min(100, (keNow / stats.totalE) * 100) : 0;
  const pePct = stats.totalE > 0 ? Math.min(100, (peNow / stats.totalE) * 100) : 0;

  const isNearCritical = v0 >= stats.vCritLoop && v0 <= stats.vCritLoop + 1.5;

  const handleLoopComplete = () => {
    if (isNearCritical && !awardedRef.current) {
      awardedRef.current = true;
      setXpWon(true);
      awardQuizXp();
    }
  };

  return (
    <div className="space-y-4">
      <GuidedBanner text="নিরাপদে উল্লম্ব লুপ পূর্ণ করতে নিচের বিন্দুতে ন্যূনতম বেগ অবশ্যই v₀ ≥ √(৫gR) হতে হবে! এর চেয়ে কম হলে কার্টটি লাল রিংয়ের কাছে ট্র্যাক ছেড়ে পড়ে যাবে।" />

      {/* Critical Warning Banner */}
      {stats.regime === 'complete' ? (
        <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/35 dark:text-emerald-200 sm:text-sm">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>
            নিরাপদ লুপ সম্পূর্ণ! (v₀ = {fmtBn(v0, 1)} ≥ √৫gR = {fmtBn(stats.vCritLoop, 2)} m/s, শীর্ষে N = {fmtBn(stats.nTop, 1)} N)
          </span>
        </div>
      ) : (
        <div className="flex items-center gap-2.5 rounded-2xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-900 dark:border-rose-800/70 dark:bg-rose-950/35 dark:text-rose-200 sm:text-sm">
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
          <span>
            {stats.regime === 'detach'
              ? `সতর্কতা: v₀ < √৫gR (${fmtBn(stats.vCritLoop, 2)} m/s)! প্রায় ${fmtBn(stats.detachAngleDeg, 0)}° কোণে N = ০ হয়ে কার্ট ট্র্যাক ছেড়ে দেবে!`
              : `দোলন মোড: v₀ ≤ √২gR (${fmtBn(stats.vCritMid, 2)} m/s)! কার্টটি শীর্ষে না উঠে নিচে দুলতে থাকবে।`}
          </span>
        </div>
      )}

      <StickyCanvasShell title="৩ডি উল্লম্ব বৃত্তাকার লুপ (রোলার কোস্টার)">
        <Loop3DCanvas
          v0={v0}
          radius={radius}
          mass={mass}
          gVal={gVal}
          showVectors={showVectors}
          cameraPreset={cameraPreset}
          isPlaying={isPlaying}
          resetTick={resetTick}
          isDark={isDark}
          onTelemetry={setTel}
          onLoopComplete={handleLoopComplete}
        />

        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {CAM_PRESETS.map((cam) => (
            <button
              key={cam.id}
              type="button"
              onClick={() => setCameraPreset(cam.id)}
              className={`inline-flex min-h-[36px] items-center justify-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold transition-colors ${
                cameraPreset === cam.id ? 'bg-sky-600 text-white shadow-sm' : 'glass-subtle text-slate-700 dark:text-slate-200'
              }`}
            >
              <Camera className="h-3.5 w-3.5 shrink-0" />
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
              <span>আবার ছাড়ুন</span>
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
              onClick={() => setResetTick((r) => r + 1)}
              className="glass-subtle inline-flex min-h-[38px] items-center justify-center rounded-xl px-2.5 text-slate-700 dark:text-slate-200"
              aria-label="রিসেট"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowVectors((s) => !s)}
            className={`min-h-[36px] rounded-lg px-2.5 text-[11px] font-bold ${
              showVectors ? 'bg-sky-600 text-white' : 'glass-subtle text-slate-700 dark:text-slate-200'
            }`}
          >
            বল ও বেগ তীর: {showVectors ? 'চালু' : 'বন্ধ'}
          </button>
        </div>

        {/* Live Telemetry Cards */}
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2">
          <div className="glass-subtle rounded-xl px-2 py-2 text-center">
            <p className="text-[10px] text-slate-500 dark:text-slate-400">ন্যূনতম √৫gR</p>
            <p className="font-mono text-xs font-bold text-amber-600 dark:text-amber-400">{fmtBn(stats.vCritLoop, 2)} m/s</p>
          </div>
          <div className="glass-subtle rounded-xl px-2 py-2 text-center">
            <p className="text-[10px] text-slate-500 dark:text-slate-400">বর্তমান বেগ (v)</p>
            <p className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">{fmtBn(tel.speed, 1)} m/s</p>
          </div>
          <div className="glass-subtle rounded-xl px-2 py-2 text-center">
            <p className="text-[10px] text-slate-500 dark:text-slate-400">অভিলম্ব বল (N)</p>
            <p className={`font-mono text-xs font-bold ${tel.detached ? 'text-rose-600 dark:text-rose-400' : 'text-sky-600 dark:text-sky-400'}`}>
              {tel.detached ? '০ (বিচ্ছিন্ন!)' : `${fmtBn(tel.normal, 1)} N`}
            </p>
          </div>
          <div className="glass-subtle rounded-xl px-2 py-2 text-center">
            <p className="text-[10px] text-slate-500 dark:text-slate-400">তলদেশে G-বল</p>
            <p className="font-mono text-xs font-bold text-violet-600 dark:text-violet-400">{fmtBn(stats.gBottom, 2)} g</p>
          </div>
        </div>

        {/* Energy Conservation Bar */}
        <div className="space-y-1">
          <div className="flex justify-between text-[10.5px] font-semibold text-slate-600 dark:text-slate-300">
            <span>গতিশক্তি (KE): {fmtBn(keNow, 0)} J</span>
            <span>বিভব শক্তি (PE): {fmtBn(peNow, 0)} J</span>
          </div>
          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div className="h-full bg-emerald-500 transition-[width] duration-75" style={{ width: `${kePct}%` }} />
            <div className="h-full bg-amber-500 transition-[width] duration-75" style={{ width: `${pePct}%` }} />
          </div>
        </div>
      </StickyCanvasShell>

      {/* Sliders & Gravity Presets */}
      <div className="glass-card space-y-4 rounded-2xl p-3.5">
        <div className="grid grid-cols-3 gap-1.5">
          {[
            { label: 'পৃথিবী (৯.৮)', g: 9.8 },
            { label: 'মঙ্গল (৩.৭১)', g: 3.71 },
            { label: 'চাঁদ (১.৬২)', g: 1.62 },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setGVal(preset.g);
                setResetTick((r) => r + 1);
              }}
              className={`min-h-[36px] rounded-lg px-2 text-[11px] font-bold ${
                Math.abs(gVal - preset.g) < 0.05 ? 'bg-indigo-600 text-white' : 'glass-subtle text-slate-700 dark:text-slate-200'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>প্রারম্ভিক বেগ (v₀)</span>
              <span className="font-mono text-sky-600 dark:text-sky-400">{fmtBn(v0, 1)} m/s</span>
            </div>
            <input
              type="range"
              min={4}
              max={22}
              step={0.5}
              value={v0}
              onChange={(e) => setV0(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-sky-600"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>লুপের ব্যাসার্ধ (R)</span>
              <span className="font-mono text-rose-600 dark:text-rose-400">{fmtBn(radius, 1)} m</span>
            </div>
            <input
              type="range"
              min={2.0}
              max={5.5}
              step={0.5}
              value={radius}
              onChange={(e) => setRadius(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-rose-600"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>কার্টের ভর (m)</span>
              <span className="font-mono text-amber-600 dark:text-amber-400">{fmtBn(mass, 1)} kg</span>
            </div>
            <input
              type="range"
              min={1}
              max={8}
              step={0.5}
              value={mass}
              onChange={(e) => setMass(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-amber-500"
            />
          </label>
        </div>

        <FormulaRenderer
          latex={`v_{\\min} = \\sqrt{5gR} = \\sqrt{5 \\times ${fmtNum(gVal, 2)} \\times ${fmtNum(radius, 1)}} = ${fmtNum(stats.vCritLoop, 2)}\\text{ m/s}`}
          label="উল্লম্ব লুপ পূর্ণ করার ন্যূনতম শর্ত"
        />
      </div>

      {/* Mini Challenge (+20 XP) */}
      <div
        className={`flex flex-col gap-2.5 rounded-2xl border p-3.5 text-xs sm:flex-row sm:items-center sm:justify-between sm:text-sm ${
          xpWon || isNearCritical
            ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/35 dark:text-emerald-200'
            : 'border-amber-200 bg-amber-50/80 text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/25 dark:text-amber-200'
        }`}
      >
        <div className="flex items-start gap-2.5">
          {xpWon ? <Trophy className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> : <Target className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />}
          <div>
            <p className="font-bold">
              {xpWon ? 'সাবাশ! ঠিক সংকট বেগে নিরাপদ লুপ সম্পন্ন (+20 XP অর্জিত)' : 'মিনি ল্যাব চ্যালেঞ্জ (+20 XP):'}
            </p>
            <p className="mt-0.5 text-xs">
              বেগ <strong>v₀</strong> এমনভাবে বাড়ান যাতে এটি <strong>{fmtBn(stats.vCritLoop, 2)} থেকে {fmtBn(stats.vCritLoop + 1.5, 2)} m/s</strong> এর মধ্যে থাকে এবং কার্টটি শীর্ষ বিন্দু অতিক্রম করে!
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setV0(Number(Math.ceil(stats.vCritLoop * 2) / 2));
            setResetTick((r) => r + 1);
            setIsPlaying(true);
          }}
          className="min-h-[38px] shrink-0 rounded-xl border border-amber-300 bg-white px-3.5 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-200"
        >
          সংকট বেগে চালান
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
      title: 'যেকোনো কোণে অভিলম্ব প্রতিক্রিয়া বল (N)',
      note: 'সর্বনিম্ন বিন্দু থেকে θ কোণে ঘুরলে কেন্দ্রমুখী বলের সমীকরণ থেকে অভিলম্ব বল পাওয়া যায়:',
      latex: 'N(\\theta) = m\\left(\\frac{v^2}{R} + g\\cos\\theta\\right)',
    },
    {
      num: '২',
      title: 'শীর্ষ বিন্দুতে (θ = ১৮০°) ন্যূনতম বেগ',
      note: 'শীর্ষে ট্র্যাক ছাড়ার ঠিক আগের মুহূর্তে N = ০ বসালে শীর্ষের সংকট বেগ পাওয়া যায়:',
      latex: '\\frac{mv_{\\text{top}}^2}{R} = mg \\implies v_{\\text{top}} = \\sqrt{gR}',
    },
    {
      num: '৩',
      title: 'শক্তির সংরক্ষণ থেকে নিচের ন্যূনতম বেগ',
      note: 'শীর্ষ বিন্দুর উচ্চতা 2R হওয়ায় যান্ত্রিক শক্তির সংরক্ষণ সূত্র প্রয়োগ করলে:',
      latex: '\\frac{1}{2}mv_0^2 = \\frac{1}{2}m(gR) + mg(2R) \\implies v_0 = \\sqrt{5gR}',
    },
    {
      num: '৪',
      title: 'ট্র্যাক ছাড়ার কোণ (যখন v₀ < √৫gR)',
      note: 'যদি √২gR < v₀ < √৫gR হয়, তবে N = ০ শর্তে কার্টটি যে কোণে ট্র্যাক থেকে বিচ্ছিন্ন হবে:',
      latex: '\\cos\\theta_{\\text{det}} = \\frac{2gR - v_0^2}{3gR}',
    },
  ];

  return (
    <div className="space-y-3">
      <FormulaRenderer
        latex={'v_{\\text{top}} \\ge \\sqrt{gR}, \\qquad v_{\\text{bottom}} \\ge \\sqrt{5gR}, \\qquad N_{\\text{bottom}} = 6mg'}
        label="উল্লম্ব বৃত্তাকার লুপের মূল সূত্রাবলি"
      />
      <div className="space-y-3">
        {steps.map((s) => (
          <div key={s.num} className="glass-card rounded-2xl p-3.5">
            <div className="mb-1.5 flex items-center gap-2">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100 text-xs font-bold text-sky-700 dark:bg-sky-900/50 dark:text-sky-300">
                {s.num}
              </span>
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
      q: 'শীর্ষ বিন্দুতে বেগ শূন্য না হয়ে √gR থাকা দরকার কেন?',
      a: 'শীর্ষে অভিকর্ষ বল mg সরাসরি নিচের দিকে কাজ করে। যদি বেগ √gR এর কম হয়, তবে প্রয়োজনীয় কেন্দ্রমুখী বল mg এর চেয়ে কম হয়ে যাবে — তখন অভিকর্ষ বল কার্টটিকে বৃত্তাকার পথ ছেড়ে নিচে টেনে নামিয়ে ফেলবে!',
    },
    {
      q: 'সংকট বেগে চলার সময় নিচের বিন্দুতে যাত্রীরা ৬ গুণ ভারী (6g) অনুভব করেন কেন?',
      a: 'কারণ নিচের বিন্দুতে v₀² = 5gR হওয়ায় আসনের অভিলম্ব প্রতিক্রিয়া N = m(5gR/R + g) = 6mg। এই কারণেই বাস্তব রোলার কোস্টারে নিখুঁত বৃত্তের বদলে "ক্লথয়েড" (ডিম্বাকৃতি) লুপ ব্যবহার করা হয়!',
    },
    {
      q: 'যদি v₀ ≤ √2gR হয়, তখন কার্টটি পড়ে না গিয়ে দুলতে থাকে কেন?',
      a: 'কারণ তখন কার্টটি লুপের অর্ধেক উচ্চতাও (θ = ৯০°) অতিক্রম করতে পারে না। নিচের অর্ধে অভিকর্ষের একটা উপাংশ সব সময় কার্টকে ট্র্যাকের ওপর চেপে রাখে, তাই N > ০ থেকেই কার্টটি পেন্ডুলামের মতো দোলে।',
    },
  ];

  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div key={item.q} className="glass-card overflow-hidden rounded-2xl">
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? -1 : idx)}
              className="flex w-full items-center justify-between gap-3 p-4 text-left text-xs font-bold text-slate-900 dark:text-white sm:text-sm"
            >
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
   PRACTICAL TAB — N/mg vs θ SVG CURVE
   ======================================================== */
function PracticalTab({ v0, radius, gVal }) {
  const isDark = useIsDarkMode();
  const w = 520;
  const h = 235;
  const padL = 52;
  const padR = 20;
  const padT = 22;
  const padB = 42;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const series = useMemo(() => {
    const pts = [];
    for (let deg = 0; deg <= 360; deg += 5) {
      const th = (deg * Math.PI) / 180;
      const vSq = v0 * v0 - 2 * gVal * radius * (1 - Math.cos(th));
      const nOverMg = vSq / (gVal * radius) + Math.cos(th);
      const critOverMg = 3 + 3 * Math.cos(th); // exact curve for v0 = sqrt(5gR)!
      pts.push({ deg, nOverMg, critOverMg });
    }
    return pts;
  }, [v0, radius, gVal]);

  const minY = Math.min(-2, ...series.map((p) => p.nOverMg));
  const maxY = Math.max(7, ...series.map((p) => Math.max(p.nOverMg, p.critOverMg))) * 1.05;
  const xOf = (deg) => padL + (deg / 360) * plotW;
  const yOf = (val) => padT + ((maxY - val) / (maxY - minY)) * plotH;

  const curPath = series.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(p.deg).toFixed(1)} ${yOf(p.nOverMg).toFixed(1)}`).join(' ');
  const critPath = series.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(p.deg).toFixed(1)} ${yOf(p.critOverMg).toFixed(1)}`).join(' ');
  const labelCol = isDark ? '#cbd5e1' : '#334155';
  const gridCol = isDark ? 'rgba(148,163,184,0.18)' : 'rgba(148,163,184,0.36)';

  return (
    <div className="space-y-4">
      <div className="glass-card space-y-3 rounded-2xl p-4">
        <PracticalStepHeader
          step={1}
          title="কোণ (θ) বনাম আপেক্ষিক অভিলম্ব বল (N/mg)"
          hint="রেখাটি শূন্য (লাল ড্যাশ) রেখার নিচে নেমে যাওয়ার অর্থই হলো কার্টটি ট্র্যাক থেকে বিচ্ছিন্ন হয়ে যাবে!"
        />
        <div className="glass-subtle overflow-hidden rounded-xl p-2">
          <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full" role="img" aria-label="কোণ বনাম অভিলম্ব বল লেখচিত্র">
            <rect x={padL} y={padT} width={plotW} height={plotH} rx={6} fill={isDark ? '#0f172a' : '#ffffff'} />
            {[0, 2, 4, 6].map((val) => {
              if (val > maxY) return null;
              const y = yOf(val);
              return (
                <g key={val}>
                  <line x1={padL} x2={w - padR} y1={y} y2={y} stroke={val === 0 ? '#ef4444' : gridCol} strokeDasharray={val === 0 ? '5 4' : undefined} strokeWidth={val === 0 ? 1.8 : 1} />
                  <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill={val === 0 ? '#ef4444' : labelCol} fontFamily="IBM Plex Mono, Noto Sans Bengali, sans-serif">
                    {fmtBn(val, 0)}g
                  </text>
                </g>
              );
            })}
            {[0, 90, 180, 270, 360].map((d) => (
              <text key={d} x={xOf(d)} y={h - padB + 16} textAnchor="middle" fontSize="10" fill={labelCol} fontFamily="IBM Plex Mono, Noto Sans Bengali, sans-serif">
                {toBengaliNumber(d)}°
              </text>
            ))}

            <path d={critPath} fill="none" stroke="#f59e0b" strokeWidth={2} strokeDasharray="6 4" />
            <path d={curPath} fill="none" stroke="#0284c7" strokeWidth={2.6} />

            <text x={padL + 10} y={padT + 14} fontSize="10" fontWeight="700" fill="#0284c7">— বর্তমান v₀ = {fmtBn(v0, 1)} m/s</text>
            <text x={padL + 150} y={padT + 14} fontSize="10" fontWeight="700" fill="#f59e0b">-- সংকট রেখা (√৫gR)</text>

            <text x={padL + plotW * 0.5} y={h - 6} textAnchor="middle" fontSize="11" fontWeight="700" fill={labelCol} fontFamily="Noto Sans Bengali, sans-serif">
              লুপের কোণ θ (ডিগ্রি) — ১৮০° হলো শীর্ষ বিন্দু
            </text>
            <text
              x={15}
              y={padT + plotH * 0.5}
              textAnchor="middle"
              fontSize="11"
              fontWeight="700"
              fill={labelCol}
              transform={`rotate(-90 15 ${padT + plotH * 0.5})`}
              fontFamily="Noto Sans Bengali, sans-serif"
            >
              বল N / mg
            </text>
          </svg>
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
      icon: ShieldCheck,
      title: 'আধুনিক রোলার কোস্টার ডিজাইন',
      latex: 'v_{\\min} = \\sqrt{5gR}',
      accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'যাত্রীদের ঘাড়ে অতিরিক্ত G-ফোর্স কমাতে ও নিরাপদ লুপ নিশ্চিত করতে ইঞ্জিনিয়াররা এই সংকট বেগের সূত্র ব্যবহার করেন।',
    },
    {
      icon: Plane,
      title: 'স্টান্ট বিমানের উল্লম্ব লুপ',
      latex: 'N = m\\left(\\frac{v^2}{R} - g\\right)',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'পাইলট যখন উল্লম্ব বৃত্তে বিমান ঘোরান, তখন শীর্ষ বিন্দুতে পর্যাপ্ত দ্রুতি না থাকলে বিমানটি নিয়ন্ত্রণ হারাতে পারে।',
    },
    {
      icon: Waves,
      title: 'পানিভর্তি বালতির উল্লম্ব ঘূর্ণন',
      latex: 'v_{\\text{top}} \\ge \\sqrt{gR}',
      accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      desc: 'দড়িতে বাঁধা পানিভর্তি বালতি দ্রুত ঘোরালে শীর্ষে বালতি উল্টো হলেও পানি পড়ে না কারণ অভিকর্ষ বল কেন্দ্রমুখী বলেই ব্যয় হয়।',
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

export function VerticalLoop3DLab({ activeTab }) {
  const [v0, setV0] = useState(13.0);
  const [radius, setRadius] = useState(4.0);
  const [mass, setMass] = useState(2.0);
  const [gVal, setGVal] = useState(G_DEFAULT);

  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab v0={v0} radius={radius} gVal={gVal} />;
  if (activeTab === 'application') return <ApplicationTab />;
  return (
    <SimulationTab
      v0={v0}
      setV0={setV0}
      radius={radius}
      setRadius={setRadius}
      mass={mass}
      setMass={setMass}
      gVal={gVal}
      setGVal={setGVal}
    />
  );
}
