import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Camera,
  ChevronDown,
  Crosshair,
  Flame,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Target,
  Trash2,
  Trophy,
  Wind,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { StickyCanvasShell } from '../components/StickyCanvasShell';
import { useProgress } from '../context/ProgressContext';
import { toBengaliNumber } from '../data/subjects';

const DEG = Math.PI / 180;
const SCALE = 0.28; // 1 physics meter = 0.28 scene units so 120m arena fits gracefully

const PLANETS = [
  { id: 'earth', name: 'পৃথিবী', g: 9.8 },
  { id: 'moon', name: 'চাঁদ', g: 1.62 },
  { id: 'mars', name: 'মঙ্গল', g: 3.72 },
];

const CAMERA_PRESETS = [
  { id: 'arena', label: 'মুক্ত ভিউ', pos: [-9, 13, 24], target: [11, 2.5, 0] },
  { id: 'side', label: 'পাশের ভিউ', pos: [12, 6, 30], target: [12, 3.5, 0] },
  { id: 'top', label: 'ওপরের ভিউ', pos: [12, 36, 4], target: [12, 0, 0] },
  { id: 'follow', label: 'ফলো ভিউ', pos: [-5, 4, 6], target: [4, 2, 0] },
];

// Reusable zero-GC scratch vectors
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _followPos = new THREE.Vector3();
const _followLook = new THREE.Vector3();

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

function compute3DTrajectory(v0, elevDeg, azimDeg, g, windZ = 0) {
  const eRad = elevDeg * DEG;
  const aRad = azimDeg * DEG;
  const vh = v0 * Math.cos(eRad);
  const v0x = vh * Math.cos(aRad);
  const v0y = v0 * Math.sin(eRad);
  const v0z = vh * Math.sin(aRad);
  const flightTime = (2 * v0y) / g;
  const maxHeight = (v0y * v0y) / (2 * g);
  // Lateral crosswind acceleration scaled nicely for educational clarity
  const windAccelZ = windZ * 0.45;

  const sampleAt = (t) => {
    const tc = Math.max(0, Math.min(flightTime, t));
    return {
      x: v0x * tc,
      y: Math.max(0, v0y * tc - 0.5 * g * tc * tc),
      z: v0z * tc + 0.5 * windAccelZ * tc * tc,
      vx: v0x,
      vy: v0y - g * tc,
      vz: v0z + windAccelZ * tc,
    };
  };

  const land = sampleAt(flightTime);
  const totalRange = Math.hypot(land.x, land.z);
  const pts = [];
  for (let i = 0; i <= 56; i += 1) {
    pts.push(sampleAt((i / 56) * flightTime));
  }
  return { v0x, v0y, v0z, windAccelZ, flightTime, maxHeight, totalRange, land, pts, sampleAt };
}

/* ========================================================
   PROCEDURAL PBR MODELS (3–10 PART COMPOSITE GROUPS)
   ======================================================== */
function buildCannonGroup() {
  const group = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85, metalness: 0.1 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.82 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.25, metalness: 0.9 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.78, metalness: 0.2 });

  // Circular stone plinth
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 0.32, 24), stoneMat);
  base.position.y = 0.16;
  base.receiveShadow = true;
  base.castShadow = true;
  group.add(base);

  // Rotating azimuth turntable
  const yawPivot = new THREE.Group();
  yawPivot.position.y = 0.32;
  group.add(yawPivot);

  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.88, 0.14, 20), steelMat);
  plate.position.y = 0.07;
  plate.castShadow = true;
  yawPivot.add(plate);

  // Twin side carriage cheeks
  [-0.38, 0.38].forEach((zOff) => {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.65, 0.14), steelMat);
    cheek.position.set(0, 0.45, zOff);
    cheek.castShadow = true;
    yawPivot.add(cheek);

    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.12, 16), wheelMat);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(-0.22, 0.26, zOff + (zOff > 0 ? 0.1 : -0.1));
    wheel.castShadow = true;
    yawPivot.add(wheel);
  });

  // Elevation barrel pivot
  const pitchPivot = new THREE.Group();
  pitchPivot.position.set(0, 0.62, 0);
  yawPivot.add(pitchPivot);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.26, 2.05, 18), steelMat);
  barrel.rotation.z = -Math.PI / 2;
  barrel.position.x = 0.72;
  barrel.castShadow = true;
  pitchPivot.add(barrel);

  const muzzleRing = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.045, 12, 20), brassMat);
  muzzleRing.rotation.y = Math.PI / 2;
  muzzleRing.position.x = 1.72;
  pitchPivot.add(muzzleRing);

  const breechCap = new THREE.Mesh(new THREE.SphereGeometry(0.27, 16, 12), brassMat);
  breechCap.position.x = -0.3;
  pitchPivot.add(breechCap);

  return { group, yawPivot, pitchPivot };
}

function createTargetTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const cx = 128;
  const cy = 128;
  const rings = [
    { r: 124, col: '#e11d48' },
    { r: 96, col: '#f8fafc' },
    { r: 68, col: '#e11d48' },
    { r: 42, col: '#f8fafc' },
    { r: 18, col: '#f59e0b' },
  ];
  rings.forEach((ring) => {
    ctx.fillStyle = ring.col;
    ctx.beginPath();
    ctx.arc(cx, cy, ring.r, 0, Math.PI * 2);
    ctx.fill();
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildTargetArenaGroup() {
  const group = new THREE.Group();
  const targetTex = createTargetTexture();

  // Horizontal ground bullseye pad
  const pad = new THREE.Mesh(
    new THREE.CircleGeometry(1.75, 32),
    new THREE.MeshStandardMaterial({
      map: targetTex,
      roughness: 0.55,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = 0.04;
  pad.receiveShadow = true;
  group.add(pad);

  // Outer emerald hit zone halo
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(1.76, 1.98, 40),
    new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.05;
  group.add(halo);

  // Side flagpole with bright flag
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.85 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 4.2, 10), poleMat);
  pole.position.set(1.5, 2.1, -1.2);
  pole.castShadow = true;
  group.add(pole);

  const flagShape = new THREE.Shape();
  flagShape.moveTo(0, 0);
  flagShape.lineTo(1.55, 0.38);
  flagShape.lineTo(0, 0.76);
  flagShape.closePath();
  const flag = new THREE.Mesh(
    new THREE.ShapeGeometry(flagShape),
    new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.6, side: THREE.DoubleSide })
  );
  flag.position.set(1.5, 3.4, -1.2);
  group.add(flag);

  return { group, targetTex };
}

function createArenaFieldTexture(isDark) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = isDark ? '#0f172a' : '#dcfce7';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle mowed grass / grid checkerboard
  const step = 64;
  for (let i = 0; i < 8; i += 1) {
    for (let j = 0; j < 8; j += 1) {
      if ((i + j) % 2 === 0) {
        ctx.fillStyle = isDark ? 'rgba(30,41,59,0.58)' : 'rgba(187,247,208,0.62)';
        ctx.fillRect(i * step, j * step, step, step);
      }
    }
  }
  ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.16)' : 'rgba(21,128,61,0.14)';
  ctx.lineWidth = 2;
  for (let k = 0; k <= 512; k += step) {
    ctx.beginPath();
    ctx.moveTo(k, 0);
    ctx.lineTo(k, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, k);
    ctx.lineTo(512, k);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ========================================================
   THREE.JS 3D ARENA CANVAS COMPONENT
   ======================================================== */
function Projectile3DCanvas({
  v0,
  elevDeg,
  azimDeg,
  g,
  windZ,
  targetX,
  targetZ,
  cameraPreset,
  isPlaying,
  resetTick,
  onLand,
  onTickHud,
  isDark,
}) {
  const mountRef = useRef(null);
  const propsRef = useRef({
    v0,
    elevDeg,
    azimDeg,
    g,
    windZ,
    targetX,
    targetZ,
    cameraPreset,
    isPlaying,
    onLand,
    onTickHud,
    isDark,
  });
  const animRef = useRef({ t: 0, landed: false, lastSync: 0, camTransition: false });
  const sceneObjectsRef = useRef(null);

  useEffect(() => {
    propsRef.current = {
      v0,
      elevDeg,
      azimDeg,
      g,
      windZ,
      targetX,
      targetZ,
      cameraPreset,
      isPlaying,
      onLand,
      onTickHud,
      isDark,
    };
  }, [v0, elevDeg, azimDeg, g, windZ, targetX, targetZ, cameraPreset, isPlaying, onLand, onTickHud, isDark]);

  // Reset shot timer when shot resets or parameters change
  useEffect(() => {
    animRef.current.t = 0;
    animRef.current.landed = false;
  }, [resetTick, v0, elevDeg, azimDeg, g, windZ]);

  // Trigger damped camera glide when user picks one of the 4 preset buttons
  useEffect(() => {
    animRef.current.camTransition = true;
  }, [cameraPreset]);

  // Update theme sky, fog & field texture live without tearing down WebGL
  useEffect(() => {
    const objs = sceneObjectsRef.current;
    if (!objs) return;
    const skyCol = isDark ? 0x070d19 : 0xcce8fa;
    objs.scene.background = new THREE.Color(skyCol);
    objs.scene.fog = new THREE.Fog(skyCol, 45, 115);

    const newTex = createArenaFieldTexture(isDark);
    newTex.anisotropy = objs.maxAniso;
    const oldTex = objs.fieldMat.map;
    objs.fieldMat.map = newTex;
    objs.fieldMat.needsUpdate = true;
    oldTex?.dispose();
  }, [isDark]);

  // Rebuild predicted dashed trajectory tube whenever launch params change
  useEffect(() => {
    const objs = sceneObjectsRef.current;
    if (!objs) return;
    const traj = compute3DTrajectory(v0, elevDeg, azimDeg, g, windZ);

    // Update cannon orientation
    objs.cannon.yawPivot.rotation.y = -azimDeg * DEG;
    objs.cannon.pitchPivot.rotation.z = elevDeg * DEG;

    // Update target arena position
    objs.target.group.position.set(targetX * SCALE, 0, targetZ * SCALE);

    // Update predicted trajectory curve geometry
    const linePts = traj.pts.map((pt) => new THREE.Vector3(pt.x * SCALE, pt.y * SCALE + 0.12, pt.z * SCALE));
    objs.trajLine.geometry.dispose();
    objs.trajLine.geometry = new THREE.BufferGeometry().setFromPoints(linePts);
    objs.trajLine.computeLineDistances();

    // Update landing spot ring marker on turf
    objs.landMarker.position.set(traj.land.x * SCALE, 0.06, traj.land.z * SCALE);
  }, [v0, elevDeg, azimDeg, g, windZ, targetX, targetZ]);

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

    const width = Math.max(290, mount.clientWidth || 360);
    const height = Math.max(270, mount.clientHeight || 320);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(width, height);
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const initDark = propsRef.current.isDark;
    const skyCol = initDark ? 0x070d19 : 0xcce8fa;
    scene.background = new THREE.Color(skyCol);
    scene.fog = new THREE.Fog(skyCol, 45, 115);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.2, 180);
    const initialPreset = CAMERA_PRESETS[0];
    camera.position.set(...initialPreset.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minDistance = 4;
    controls.maxDistance = 62;
    controls.target.set(...initialPreset.target);
    controls.addEventListener('start', () => {
      animRef.current.camTransition = false;
    });

    // Balanced warm/cool lighting rig (<= 1 shadow caster)
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x3f6212, 0.9);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfffbeb, 1.85);
    key.position.set(22, 34, 20);
    key.castShadow = !isSoftwareGl;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -28;
    key.shadow.camera.right = 34;
    key.shadow.camera.top = 24;
    key.shadow.camera.bottom = -20;
    key.shadow.bias = -0.0005;
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x93c5fd, 0.55);
    rim.position.set(-18, 12, -20);
    scene.add(rim);

    // Extended outdoor terrain (no indoor box walls!)
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const fieldTex = createArenaFieldTexture(initDark);
    fieldTex.anisotropy = maxAniso;
    const fieldMat = new THREE.MeshStandardMaterial({ map: fieldTex, roughness: 0.92, metalness: 0.02 });
    const ground = new THREE.Mesh(new THREE.CircleGeometry(75, 48), fieldMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Natural perimeter tree grove via InstancedMesh
    const treeCount = 28;
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 1.8, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.95 });
    const crownGeo = new THREE.ConeGeometry(1.15, 2.9, 8);
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < treeCount; i += 1) {
      const ang = (i / treeCount) * Math.PI * 2;
      const rad = 42 + (i % 4) * 3.5;
      const sc = 0.85 + ((i * 17) % 10) * 0.032;
      const tx = 14 + Math.cos(ang) * rad;
      const tz = Math.sin(ang) * rad;
      dummy.position.set(tx, 0.9 * sc, tz);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      dummy.position.set(tx, 2.8 * sc, tz);
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix);
    }
    trunks.computeBoundingSphere();
    crowns.computeBoundingSphere();
    scene.add(trunks, crowns);

    // Distance axis helper ring lines (X launch lane)
    const laneLineMat = new THREE.LineBasicMaterial({ color: 0x0284c7, transparent: true, opacity: 0.45 });
    const laneGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0.03, 0),
      new THREE.Vector3(38, 0.03, 0),
    ]);
    scene.add(new THREE.Line(laneGeo, laneLineMat));

    // Composite cannon & target arena
    const cannon = buildCannonGroup();
    scene.add(cannon.group);
    const target = buildTargetArenaGroup();
    target.group.position.set(propsRef.current.targetX * SCALE, 0, propsRef.current.targetZ * SCALE);
    scene.add(target.group);

    // Predicted dashed 3D trajectory line
    const initTraj = compute3DTrajectory(
      propsRef.current.v0,
      propsRef.current.elevDeg,
      propsRef.current.azimDeg,
      propsRef.current.g,
      propsRef.current.windZ
    );
    const trajLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(
        initTraj.pts.map((pt) => new THREE.Vector3(pt.x * SCALE, pt.y * SCALE + 0.12, pt.z * SCALE))
      ),
      new THREE.LineDashedMaterial({ color: 0x0ea5e9, dashSize: 0.55, gapSize: 0.35 })
    );
    trajLine.computeLineDistances();
    scene.add(trajLine);

    // Predicted ground landing indicator ring
    const landMarker = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.65, 24),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide })
    );
    landMarker.rotation.x = -Math.PI / 2;
    landMarker.position.set(initTraj.land.x * SCALE, 0.06, initTraj.land.z * SCALE);
    scene.add(landMarker);

    // Hero projectile sphere + glowing shadow dot
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 20, 16),
      new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xc2410c, emissiveIntensity: 0.35, roughness: 0.25, metalness: 0.6 })
    );
    ball.castShadow = !isSoftwareGl;
    scene.add(ball);

    const ballShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.36, 18),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false })
    );
    ballShadow.rotation.x = -Math.PI / 2;
    ballShadow.position.y = 0.03;
    scene.add(ballShadow);

    sceneObjectsRef.current = { scene, fieldMat, maxAniso, cannon, target, trajLine, landMarker };

    // ResizeObserver for crisp viewport sizing
    const handleResize = () => {
      const w = Math.max(290, mount.clientWidth || 360);
      const h = Math.max(270, mount.clientHeight || 320);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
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
          const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const tick = (ts) => {
      if (disposed) return;
      const p = propsRef.current;
      const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
      lastTs = ts;

      const traj = compute3DTrajectory(p.v0, p.elevDeg, p.azimDeg, p.g, p.windZ);
      if (p.isPlaying && !animRef.current.landed) {
        const rate = Math.max(1.0, traj.flightTime / 3.4);
        animRef.current.t = Math.min(traj.flightTime, animRef.current.t + dt * rate);
        if (animRef.current.t >= traj.flightTime) {
          animRef.current.landed = true;
          const dist = Math.hypot(traj.land.x - p.targetX, traj.land.z - p.targetZ);
          p.onLand?.({ x: traj.land.x, z: traj.land.z, dist });
        }
      }

      const cur = traj.sampleAt(animRef.current.t);
      const bx = cur.x * SCALE;
      const by = cur.y * SCALE + 0.34;
      const bz = cur.z * SCALE;
      ball.position.set(bx, by, bz);
      ballShadow.position.set(bx, 0.03, bz);
      const shScale = Math.max(0.35, 1 - cur.y / 65);
      ballShadow.scale.set(shScale, shScale, 1);

      // Camera damping (4 camera modes!)
      if (p.cameraPreset === 'follow') {
        _followPos.set(bx - 6.5, by + 3.2, bz + 7.2);
        _followLook.set(bx + 3.5, Math.max(0.5, by - 0.5), bz);
        camera.position.lerp(_followPos, 1 - Math.exp(-5 * dt));
        controls.target.lerp(_followLook, 1 - Math.exp(-6 * dt));
      } else if (animRef.current.camTransition) {
        const preset = CAMERA_PRESETS.find((c) => c.id === p.cameraPreset) || CAMERA_PRESETS[0];
        _targetPos.set(...preset.pos);
        _targetLook.set(...preset.target);
        const alpha = 1 - Math.exp(-5.5 * dt);
        camera.position.lerp(_targetPos, alpha);
        controls.target.lerp(_targetLook, alpha);
        if (camera.position.distanceTo(_targetPos) < 0.08 && controls.target.distanceTo(_targetLook) < 0.08) {
          animRef.current.camTransition = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (ts - animRef.current.lastSync > 85) {
        animRef.current.lastSync = ts;
        p.onTickHud?.({ t: animRef.current.t, x: cur.x, y: cur.y, z: cur.z });
      }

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
      target.targetTex?.dispose();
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
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
      sceneObjectsRef.current = null;
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className="relative h-[285px] w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 sm:h-[360px]"
      aria-label="৩ডি প্রাসের গতি ও টার্গেট এরিনা"
    />
  );
}

/* ========================================================
   SIMULATION TAB
   ======================================================== */
function SimulationTab({ shots, setShots, targetPos, setTargetPos }) {
  const isDark = useIsDarkMode();
  const { awardQuizXp } = useProgress();
  const awardedRef = useRef(false);

  const [v0, setV0] = useState(32);
  const [elevDeg, setElevDeg] = useState(40);
  const [azimDeg, setAzimDeg] = useState(0);
  const [windZ, setWindZ] = useState(0);
  const [planetId, setPlanetId] = useState('earth');
  const [cameraPreset, setCameraPreset] = useState('arena');
  const [isPlaying, setIsPlaying] = useState(false);
  const [resetTick, setResetTick] = useState(0);
  const [hud, setHud] = useState({ t: 0, x: 0, y: 0, z: 0 });
  const [lastShot, setLastShot] = useState(null);
  const [xpWon, setXpWon] = useState(false);

  const planet = PLANETS.find((p) => p.id === planetId) || PLANETS[0];
  const traj = useMemo(
    () => compute3DTrajectory(v0, elevDeg, azimDeg, planet.g, windZ),
    [v0, elevDeg, azimDeg, planet.g, windZ]
  );

  const handleLand = (res) => {
    setIsPlaying(false);
    const hit = res.dist <= 6;
    const bullseye = res.dist <= 2.8;
    setLastShot({ ...res, hit, bullseye });
    setShots((prev) => [
      ...prev.slice(-11),
      { id: `${Date.now()}`, x: res.x, z: res.z, dist: res.dist, hit, elevDeg, azimDeg, v0 },
    ]);
    if (hit && !awardedRef.current) {
      awardedRef.current = true;
      setXpWon(true);
      awardQuizXp();
    }
  };

  const handleFire = () => {
    setLastShot(null);
    setResetTick((r) => r + 1);
    setIsPlaying(true);
  };

  const handleNewTarget = () => {
    const nextX = Math.round(52 + Math.random() * 52);
    const nextZ = Math.round(-16 + Math.random() * 32);
    setTargetPos({ x: nextX, z: nextZ });
    setWindZ(Math.round(-4 + Math.random() * 8));
    setLastShot(null);
    setIsPlaying(false);
    setResetTick((r) => r + 1);
  };

  const predDist = Math.hypot(traj.land.x - targetPos.x, traj.land.z - targetPos.z);

  return (
    <div className="space-y-4">
      <GuidedBanner text="আঙুল দিয়ে ৩ডি মাঠ ঘুরিয়ে দেখুন, ৪টি ক্যামেরা অ্যাঙ্গেল বদলান, এবং ক্রসউইন্ডের বিপরীতে কোণ (θ, φ) মিলিয়ে লাল-সাদা টার্গেটে আঘাত করুন!" />

      <StickyCanvasShell title="৩ডি প্রাসের গতি ও টার্গেট এরিনা">
        <Projectile3DCanvas
          v0={v0}
          elevDeg={elevDeg}
          azimDeg={azimDeg}
          g={planet.g}
          windZ={windZ}
          targetX={targetPos.x}
          targetZ={targetPos.z}
          cameraPreset={cameraPreset}
          isPlaying={isPlaying}
          resetTick={resetTick}
          onLand={handleLand}
          onTickHud={setHud}
          isDark={isDark}
        />

        {/* 4 Camera Angles Bar */}
        <div className="grid grid-cols-4 gap-1.5">
          {CAMERA_PRESETS.map((cam) => (
            <button
              key={cam.id}
              type="button"
              onClick={() => setCameraPreset(cam.id)}
              className={`inline-flex min-h-[36px] items-center justify-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-bold transition-colors sm:text-xs ${
                cameraPreset === cam.id
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'glass-subtle text-slate-700 hover:bg-sky-50 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <Camera className="hidden h-3.5 w-3.5 sm:block" />
              <span>{cam.label}</span>
            </button>
          ))}
        </div>

        {/* Action controls */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleFire}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
            >
              <Flame className="h-4 w-4" />
              <span>নিক্ষেপ করুন</span>
            </button>
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="glass-subtle inline-flex min-h-[40px] items-center gap-1 rounded-xl px-3 text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isPlaying ? 'থামান' : 'চালান'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setLastShot(null);
                setResetTick((r) => r + 1);
              }}
              className="glass-subtle inline-flex min-h-[40px] items-center justify-center rounded-xl px-2.5 text-slate-700 dark:text-slate-200"
              aria-label="রিসেট"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleNewTarget}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-rose-300 bg-rose-50 px-3 text-xs font-bold text-rose-800 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/35 dark:text-rose-200"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>নতুন টার্গেট</span>
          </button>
        </div>

        {/* 4 compact KPIs */}
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2">
          <div className="glass-subtle rounded-xl px-2.5 py-2 text-center">
            <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">টার্গেট অবস্থান</p>
            <p className="mt-0.5 font-mono text-xs font-bold text-rose-600 dark:text-rose-400">
              ({fmtBn(targetPos.x, 0)}, {fmtBn(targetPos.z, 0)}) m
            </p>
          </div>
          <div className="glass-subtle rounded-xl px-2.5 py-2 text-center">
            <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">সর্বোচ্চ উচ্চতা (H)</p>
            <p className="mt-0.5 font-mono text-xs font-bold text-sky-600 dark:text-sky-400">
              {fmtBn(traj.maxHeight, 1)} m
            </p>
          </div>
          <div className="glass-subtle rounded-xl px-2.5 py-2 text-center">
            <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">মোট পাল্লা (R)</p>
            <p className="mt-0.5 font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
              {fmtBn(traj.totalRange, 1)} m
            </p>
          </div>
          <div className="glass-subtle rounded-xl px-2.5 py-2 text-center">
            <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">সম্ভাব্য ত্রুটি (Δd)</p>
            <p
              className={`mt-0.5 font-mono text-xs font-bold ${
                predDist <= 6 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {fmtBn(predDist, 1)} m
            </p>
          </div>
        </div>
      </StickyCanvasShell>

      {/* Hit / Miss Feedback Banner */}
      {lastShot && (
        <div
          className={`flex items-center gap-2.5 rounded-2xl border p-3.5 text-xs font-bold sm:text-sm ${
            lastShot.hit
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/35 dark:text-emerald-200'
              : 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/35 dark:text-amber-200'
          }`}
        >
          {lastShot.hit ? <Trophy className="h-5 w-5 shrink-0" /> : <Target className="h-5 w-5 shrink-0" />}
          <span>
            {lastShot.bullseye
              ? `দুর্দান্ত বুলস-আই! মাত্র ${fmtBn(lastShot.dist, 1)} m ত্রুটিতে নিখুঁত হিট${xpWon ? ' (+20 XP অর্জিত)' : ''}!`
              : lastShot.hit
              ? `সফল হিট! টার্গেটের ভেতরে (${fmtBn(lastShot.dist, 1)} m)${xpWon ? ' (+20 XP অর্জিত)' : ''}।`
              : `মিস হয়েছে! টার্গেট থেকে ${fmtBn(lastShot.dist, 1)} m দূরে পড়েছে—উন্নত কোণ (θ, φ) দিয়ে আবার চেষ্টা করুন।`}
          </span>
        </div>
      )}

      {/* Controls Card */}
      <div className="glass-card space-y-4 rounded-2xl p-3.5">
        <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80">
          {PLANETS.map((pl) => (
            <button
              key={pl.id}
              type="button"
              onClick={() => {
                setPlanetId(pl.id);
                setIsPlaying(false);
                setResetTick((r) => r + 1);
              }}
              className={`min-h-[38px] rounded-lg px-2 py-1 text-xs font-bold transition-colors ${
                planetId === pl.id
                  ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-900 dark:text-sky-300'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {pl.name} ({fmtBn(pl.g, 2)})
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>নিক্ষেপণ বেগ (v₀)</span>
              <span className="font-mono text-sky-600 dark:text-sky-400">{toBengaliNumber(v0)} m/s</span>
            </div>
            <input type="range" min={15} max={45} step={1} value={v0} onChange={(e) => { setV0(Number(e.target.value)); setIsPlaying(false); }} className="h-2.5 w-full cursor-pointer accent-sky-600" />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>উচ্চতা কোণ (θ)</span>
              <span className="font-mono text-emerald-600 dark:text-emerald-400">{toBengaliNumber(elevDeg)}°</span>
            </div>
            <input type="range" min={15} max={80} step={1} value={elevDeg} onChange={(e) => { setElevDeg(Number(e.target.value)); setIsPlaying(false); }} className="h-2.5 w-full cursor-pointer accent-emerald-600" />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>আনুভূমিক দিক কোণ (φ)</span>
              <span className="font-mono text-violet-600 dark:text-violet-400">{fmtBn(azimDeg, 0)}°</span>
            </div>
            <input type="range" min={-35} max={35} step={1} value={azimDeg} onChange={(e) => { setAzimDeg(Number(e.target.value)); setIsPlaying(false); }} className="h-2.5 w-full cursor-pointer accent-violet-600" />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span className="inline-flex items-center gap-1"><Wind className="h-3.5 w-3.5 text-rose-500" /> পার্শ্ববাতাস (Crosswind)</span>
              <span className="font-mono text-rose-600 dark:text-rose-400">{fmtBn(windZ, 1)} m/s</span>
            </div>
            <input type="range" min={-8} max={8} step={0.5} value={windZ} onChange={(e) => { setWindZ(Number(e.target.value)); setIsPlaying(false); }} className="h-2.5 w-full cursor-pointer accent-rose-500" />
          </label>
        </div>

        <FormulaRenderer
          latex={`\\vec{r}(${fmtNum(hud.t, 1)}) = (${fmtNum(hud.x, 1)}\\hat{i} + ${fmtNum(hud.y, 1)}\\hat{j} + ${fmtNum(hud.z, 1)}\\hat{k})\\text{ m}`}
          label="তাৎক্ষণিক ৩ডি অবস্থান ভেক্টর"
        />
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
      title: '৩ডি আদিবেগ উপাংশ বিশ্লেষণ (θ ও φ)',
      note: 'উচ্চতা কোণ θ এবং আনুভূমিক দিক কোণ φ ব্যবহার করে বেগটিকে তিনটি লম্ব অক্ষে ভাগ করা হয়।',
      latex: 'v_{0x} = v_0\\cos\\theta\\cos\\phi, \\quad v_{0y} = v_0\\sin\\theta, \\quad v_{0z} = v_0\\cos\\theta\\sin\\phi',
    },
    {
      num: '২',
      title: 'পার্শ্ববাতাসসহ ৩ডি অবস্থান ভেক্টর',
      note: 'Z অক্ষ বরাবর বাতাসের ত্বরণ a_w থাকলে বস্তুটি সোজা পথে না গিয়ে বাঁকা হয়ে সরে যায়।',
      latex: '\\vec{r}(t) = (v_{0x}t)\\hat{i} + \\left(v_{0y}t - \\tfrac{1}{2}gt^2\\right)\\hat{j} + \\left(v_{0z}t + \\tfrac{1}{2}a_w t^2\\right)\\hat{k}',
    },
    {
      num: '৩',
      title: 'বিচরণকাল ও সর্বোচ্চ উচ্চতা',
      note: 'সমতল ভূমির ক্ষেত্রে বিচরণকাল ও সর্বোচ্চ উচ্চতা কেবল উল্লম্ব উপাংশের ওপর নির্ভর করে।',
      latex: 'T = \\frac{2v_0\\sin\\theta}{g}, \\qquad H = \\frac{v_0^2\\sin^2\\theta}{2g}',
    },
    {
      num: '৪',
      title: 'টার্গেট থেকে দূরত্ব (ত্রিমাত্রিক ত্রুটি)',
      note: 'পড়ার স্থান (x_L, z_L) ও টার্গেট (x_T, z_T) এর মধ্যকার দূরত্বই নির্ভুলতার পরিমাপ।',
      latex: '\\Delta d = \\sqrt{(x_L - x_T)^2 + (z_L - z_T)^2}',
    },
  ];

  return (
    <div className="space-y-3">
      <FormulaRenderer
        latex={'\\vec{r}(t) = x(t)\\hat{i} + y(t)\\hat{j} + z(t)\\hat{k}'}
        label="ত্রিমাত্রিক প্রাসের অবস্থান ভেক্টর"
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
      q: 'পার্শ্ববাতাস থাকলেও সর্বোচ্চ উচ্চতা (H) ও বিচরণকাল (T) অপরিবর্তিত থাকে কেন?',
      a: 'কারণ পার্শ্ববাতাস কেবল আনুভূমিক (Z) অক্ষে বল প্রয়োগ করে, যা উল্লম্ব (Y) অক্ষের সাথে লম্ব। তাই উল্লম্ব গতি ও অভিকর্ষজ ত্বরণ (g) অপরিবর্তিত থাকে।',
    },
    {
      q: 'দিক কোণ (φ) বদলালে পাল্লা কীভাবে পরিবর্তিত হয়?',
      a: 'φ = ০° হলে পুরো আনুভূমিক বেগ X অক্ষে কাজ করে। কিন্তু φ বদলালে বেগটি X ও Z অক্ষে ভাগ হয়ে যায়, ফলে লক্ষ্যবস্তু ডানে বা বামে থাকলে সহজেই আঘাত করা যায়।',
    },
    {
      q: 'ওপরের ভিউ থেকে প্রাসের গতিপথ কেমন দেখায়?',
      a: 'বাতাস না থাকলে ওপর থেকে দেখলে গতিপথটি একটি সোজা সরলরেখা। আর পার্শ্ববাতাস থাকলে এটি ডানে বা বামে বাঁকানো বক্ররেখার মতো দেখায়।',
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
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-slate-500 transition-transform duration-200 dark:text-slate-400 ${
                  isOpen ? 'rotate-180' : ''
                }`}
              />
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
   PRACTICAL TAB — TOP-DOWN X-Z HIT RADAR MAP
   ======================================================== */
function PracticalTab({ shots, setShots, targetPos }) {
  const isDark = useIsDarkMode();
  const w = 500;
  const h = 230;
  const pad = 34;

  const toX = (xm) => pad + (xm / 120) * (w - pad * 2);
  const toZ = (zm) => h * 0.5 + (zm / 30) * (h * 0.5 - pad);

  return (
    <div className="space-y-4">
      <div className="glass-card space-y-3 rounded-2xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <PracticalStepHeader
            step={1}
            title="ওপর থেকে টার্গেট এরিনা রাডার (X–Z তল)"
            hint="সিমুলেশন ট্যাবে নিক্ষেপ করা প্রতিটি গোলার পতনবিন্দু এখানে লাল/সবুজ বিন্দু হিসেবে জমা হয়।"
          />
          {shots.length > 0 && (
            <button
              type="button"
              onClick={() => setShots([])}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/30 dark:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>রেকর্ড মুছুন</span>
            </button>
          )}
        </div>

        <div className="glass-subtle overflow-hidden rounded-xl p-2">
          <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full" role="img" aria-label="টার্গেট এরিনা X-Z রাডার">
            <rect x={pad} y={pad} width={w - pad * 2} height={h - pad * 2} rx={8} fill={isDark ? '#0f172a' : '#f0fdf4'} stroke={isDark ? '#334155' : '#86efac'} />
            <line x1={pad} x2={w - pad} y1={toZ(0)} y2={toZ(0)} stroke={isDark ? '#475569' : '#94a3b8'} strokeDasharray="4 4" />
            <circle cx={toX(0)} cy={toZ(0)} r={6} fill="#0284c7" />
            <text x={toX(0)} y={toZ(0) - 11} textAnchor="middle" fontSize="9.5" fontWeight="700" fill={isDark ? '#7dd3fc' : '#0369a1'}>কামান</text>

            {/* Target bullseye */}
            <circle cx={toX(targetPos.x)} cy={toZ(targetPos.z)} r={16} fill="rgba(16,185,129,0.18)" stroke="#10b981" strokeWidth={1.6} />
            <circle cx={toX(targetPos.x)} cy={toZ(targetPos.z)} r={6} fill="#e11d48" />
            <text x={toX(targetPos.x)} y={toZ(targetPos.z) - 20} textAnchor="middle" fontSize="9.5" fontWeight="700" fill={isDark ? '#6ee7b7' : '#047857'}>টার্গেট</text>

            {shots.map((s) => (
              <circle
                key={s.id}
                cx={Math.max(pad, Math.min(w - pad, toX(s.x)))}
                cy={Math.max(pad, Math.min(h - pad, toZ(s.z)))}
                r={5}
                fill={s.hit ? '#10b981' : '#f59e0b'}
                stroke="#ffffff"
                strokeWidth={1.5}
              />
            ))}

            <text x={w * 0.5} y={h - 10} textAnchor="middle" fontSize="10.5" fontWeight="700" fill={isDark ? '#cbd5e1' : '#334155'} fontFamily="Noto Sans Bengali, sans-serif">
              আনুভূমিক পাল্লা X (মিটার)
            </text>
          </svg>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200/80 dark:border-white/10">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100/90 text-[11px] font-bold text-slate-700 dark:bg-slate-800/80 dark:text-slate-200">
              <tr>
                <th className="px-2.5 py-2">শট</th>
                <th className="px-2.5 py-2">বেগ (v₀)</th>
                <th className="px-2.5 py-2">θ / φ</th>
                <th className="px-2.5 py-2">পতন (X, Z)</th>
                <th className="px-2.5 py-2">ত্রুটি (Δd)</th>
                <th className="px-2.5 py-2">ফলাফল</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
              {shots.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-5 text-center text-slate-500 dark:text-slate-400">
                    এখনও কোনো শট ছোড়া হয়নি। সিমুলেশন ট্যাব থেকে “নিক্ষেপ করুন” চাপুন!
                  </td>
                </tr>
              ) : (
                shots.map((s, i) => (
                  <tr key={s.id} className="bg-white/60 dark:bg-slate-900/40">
                    <td className="px-2.5 py-2 font-mono">{toBengaliNumber(i + 1)}</td>
                    <td className="px-2.5 py-2 font-mono">{toBengaliNumber(s.v0)} m/s</td>
                    <td className="px-2.5 py-2 font-mono">{fmtBn(s.elevDeg, 0)}° / {fmtBn(s.azimDeg, 0)}°</td>
                    <td className="px-2.5 py-2 font-mono">({fmtBn(s.x, 1)}, {fmtBn(s.z, 1)})</td>
                    <td className="px-2.5 py-2 font-mono">{fmtBn(s.dist, 1)} m</td>
                    <td className={`px-2.5 py-2 font-bold ${s.hit ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                      {s.hit ? 'হিট!' : 'মিস'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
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
      icon: Crosshair,
      title: 'ক্রীড়া ও ফ্রি-কিক লক্ষ্যভেদ',
      latex: 'z(t) = v_{0z}t + \\tfrac{1}{2}a_w t^2',
      accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'ফুটবল, ক্রিকেট বা তীরন্দাজিতে বাতাসের দিক ও তীব্রতা হিসাব করে নিখুঁত লক্ষ্যে বল/তীর ছোড়া হয়।',
    },
    {
      icon: Flame,
      title: 'অগ্নি-নির্বাপণ জলকামান',
      latex: 'R = \\frac{v_0^2\\sin 2\\theta}{g}',
      accent: 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300',
      desc: 'বহুতল ভবনে আগুন নেভাতে পানির জেটের উচ্চতা কোণ (θ) ও চাপ হিসাব করে ঠিক জানালায় পানি পৌঁছানো হয়।',
    },
    {
      icon: Target,
      title: 'ড্রোন ত্রাণ ও প্যাকেজ ড্রপ',
      latex: '\\Delta d = \\sqrt{(x_L - x_T)^2 + (z_L - z_T)^2}',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'দুর্গম এলাকায় ত্রাণ ফেলতে বাতাসের গতিবেগ মেপে নিরাপদ ত্রিমাত্রিক পতনবিন্দু আগেই নির্ধারণ করা হয়।',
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

export function Projectile3DArenaLab({ activeTab }) {
  const [shots, setShots] = useState([]);
  const [targetPos, setTargetPos] = useState({ x: 82, z: 0 });

  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab shots={shots} setShots={setShots} targetPos={targetPos} />;
  if (activeTab === 'application') return <ApplicationTab />;
  return (
    <SimulationTab
      shots={shots}
      setShots={setShots}
      targetPos={targetPos}
      setTargetPos={setTargetPos}
    />
  );
}
