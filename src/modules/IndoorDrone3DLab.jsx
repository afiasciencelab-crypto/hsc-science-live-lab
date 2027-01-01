import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Camera,
  ChevronDown,
  Navigation,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Target,
  Trophy,
  Wind,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { StickyCanvasShell } from '../components/StickyCanvasShell';
import { useProgress } from '../context/ProgressContext';
import { toBengaliNumber } from '../data/subjects';

const ROOM_W = 10;
const ROOM_H = 6;
const ROOM_D = 10;
const HALF_W = ROOM_W * 0.5;
const HALF_D = ROOM_D * 0.5;
const CYCLE_POLY = 4.0;
const VEL_SCALE = 0.42;
const ACC_SCALE = 0.28;

const CAM_PRESETS = [
  { id: 'orbit', label: 'মুক্ত ভিউ', pos: [10.8, 7.6, 11.4], target: [0, 2.4, 0] },
  { id: 'top', label: 'ওপরের ভিউ', pos: [0, 15.2, 0.2], target: [0, 2.0, 0] },
  { id: 'side', label: 'পাশের ভিউ', pos: [0, 3.3, 14.5], target: [0, 2.7, 0] },
  { id: 'follow', label: 'ড্রোন ফলো', pos: [8, 6, 9], target: [0, 2.8, 0] },
];

const FLIGHT_MODES = [
  { id: 'helix', label: 'সর্পিল কক্ষপথ' },
  { id: 'lissajous', label: '৮-আকৃতির লুপ' },
  { id: 'poly', label: 'প্যারাবোলিক পথ' },
];

// Pre-allocated math helpers (zero per-frame GC allocation)
const _up = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _start = new THREE.Vector3();
const _end = new THREE.Vector3();
const _goalPos = new THREE.Vector3();
const _goalLook = new THREE.Vector3();
const _droneWorld = new THREE.Vector3();

function fmtNum(val, decimals = 2) {
  if (!Number.isFinite(val)) return '0';
  const r = Number(val.toFixed(decimals));
  return Object.is(r, -0) ? '0' : r.toString();
}

function fmtBn(val, decimals = 2) {
  return toBengaliNumber(fmtNum(val, decimals));
}

function fmtSigned(val, decimals = 2) {
  const n = Number(val.toFixed(decimals));
  if (!Number.isFinite(n) || Math.abs(n) < 1e-6) return '0';
  return n > 0 ? `+${n}` : `${n}`;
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

/** Exact closed-form 3D drone kinematics in room coordinates x∈[0,10], y∈[0,6], z∈[0,10] */
function sampleDrone(mode, tRaw, amp, omega, vertAmp) {
  let x = 5;
  let y = 3;
  let z = 5;
  let vx = 0;
  let vy = 0;
  let vz = 0;
  let ax = 0;
  let ay = 0;
  let az = 0;

  if (mode === 'helix') {
    const th = omega * tRaw;
    const ph = 0.5 * omega * tRaw;
    const c = Math.cos(th);
    const s = Math.sin(th);
    x = 5 + amp * c;
    z = 5 + amp * s;
    y = 3.0 + vertAmp * Math.sin(ph);

    vx = -amp * omega * s;
    vz = amp * omega * c;
    vy = 0.5 * vertAmp * omega * Math.cos(ph);

    ax = -amp * omega * omega * c;
    az = -amp * omega * omega * s;
    ay = -0.25 * vertAmp * omega * omega * Math.sin(ph);
  } else if (mode === 'lissajous') {
    const th = omega * tRaw;
    const zAmp = amp * 0.85;
    x = 5 + amp * Math.sin(th);
    y = 3.0 + vertAmp * Math.cos(th);
    z = 5 + zAmp * Math.sin(2 * th);

    vx = amp * omega * Math.cos(th);
    vy = -vertAmp * omega * Math.sin(th);
    vz = 2 * zAmp * omega * Math.cos(2 * th);

    ax = -amp * omega * omega * Math.sin(th);
    ay = -vertAmp * omega * omega * Math.cos(th);
    az = -4 * zAmp * omega * omega * Math.sin(2 * th);
  } else {
    // Parabolic cruise with sinusoidal lateral sway over t ∈ [0, 4s]
    const t = ((tRaw % CYCLE_POLY) + CYCLE_POLY) % CYCLE_POLY;
    const s = t / CYCLE_POLY; // 0..1
    const th = omega * t;
    const zAmp = amp * 0.65;
    x = 5 + amp * (2 * s - 1);
    y = 1.0 + 4 * vertAmp * s * (1 - s);
    z = 5 + zAmp * Math.sin(th);

    vx = (2 * amp) / CYCLE_POLY;
    vy = ((4 * vertAmp) / CYCLE_POLY) * (1 - 2 * s);
    vz = zAmp * omega * Math.cos(th);

    ax = 0;
    ay = (-8 * vertAmp) / (CYCLE_POLY * CYCLE_POLY);
    az = -zAmp * omega * omega * Math.sin(th);
  }

  const speed = Math.hypot(vx, vy, vz);
  const accMag = Math.hypot(ax, ay, az);
  const posMag = Math.hypot(x, y, z);
  const dotVA = vx * ax + vy * ay + vz * az;
  const angleDeg =
    speed > 1e-4 && accMag > 1e-4
      ? Math.acos(Math.max(-1, Math.min(1, dotVA / (speed * accMag)))) * (180 / Math.PI)
      : 0;
  const aTangential = speed > 1e-4 ? dotVA / speed : 0;
  const aNormal = Math.sqrt(Math.max(0, accMag * accMag - aTangential * aTangential));

  return {
    x,
    y,
    z,
    vx,
    vy,
    vz,
    ax,
    ay,
    az,
    speed,
    accMag,
    posMag,
    angleDeg,
    aTangential,
    aNormal,
  };
}

function getCycleDuration(mode, omega) {
  if (mode === 'poly') return CYCLE_POLY;
  const safeW = Math.max(0.4, omega);
  if (mode === 'helix') return (4 * Math.PI) / safeW;
  return (2 * Math.PI) / safeW;
}

function createFloorGridTexture(isDark, maxAniso) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = isDark ? '#111827' : '#f1f5f9';
  ctx.fillRect(0, 0, 512, 512);

  // Checker subtle tile tint
  const tile = 512 / 10;
  for (let gx = 0; gx < 10; gx += 1) {
    for (let gz = 0; gz < 10; gz += 1) {
      if ((gx + gz) % 2 === 0) {
        ctx.fillStyle = isDark ? 'rgba(30,41,59,0.55)' : 'rgba(226,232,240,0.55)';
        ctx.fillRect(gx * tile, gz * tile, tile, tile);
      }
    }
  }

  ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.22)' : 'rgba(100,116,139,0.28)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 10; i += 1) {
    const p = i * tile;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(512, p);
    ctx.stroke();
  }

  ctx.strokeStyle = isDark ? 'rgba(56,189,248,0.35)' : 'rgba(2,132,199,0.32)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 508, 508);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createWallGridTexture(isDark, maxAniso) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 307;
  const ctx = c.getContext('2d');
  ctx.fillStyle = isDark ? '#0f172a' : '#e2e8f0';
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.14)' : 'rgba(71,85,105,0.18)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 10; i += 1) {
    const x = (i / 10) * c.width;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, c.height);
    ctx.stroke();
  }
  for (let j = 0; j <= 6; j += 1) {
    const y = (j / 6) * c.height;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(c.width, y);
    ctx.stroke();
  }

  // Subtle horizontal datum band at y = 3m
  ctx.fillStyle = isDark ? 'rgba(56,189,248,0.08)' : 'rgba(14,165,233,0.09)';
  ctx.fillRect(0, c.height * 0.49, c.width, 6);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createShadowBlobTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0, 'rgba(15, 23, 42, 0.55)');
  g.addColorStop(0.6, 'rgba(15, 23, 42, 0.18)');
  g.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAxisLabelSprite(text, colorHex) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.font = 'bold 34px IBM Plex Mono, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colorHex;
  ctx.fillText(text, 64, 34);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(1.3, 0.65, 1);
  return sp;
}

/** Composite 3D arrow (cylinder shaft + cone tip) updated cleanly with zero allocations */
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
  const head = new THREE.Mesh(new THREE.ConeGeometry(radius * 2.5, radius * 6.0, 12), mat);
  head.position.y = 1.0;
  group.add(shaft, head);

  const setFromTo = (sx, sy, sz, ex, ey, ez) => {
    _start.set(sx, sy, sz);
    _end.set(ex, ey, ez);
    _dir.subVectors(_end, _start);
    const len = _dir.length();
    if (len < 0.06) {
      group.visible = false;
      return;
    }
    group.visible = true;
    group.position.copy(_start);
    _dir.normalize();
    _quat.setFromUnitVectors(_up, _dir);
    group.quaternion.copy(_quat);
    const headLen = Math.min(len * 0.42, radius * 6.0);
    const shaftLen = Math.max(0.02, len - headLen);
    shaft.scale.set(1, shaftLen, 1);
    shaft.position.y = shaftLen * 0.5;
    head.scale.set(1, headLen / (radius * 6.0), 1);
    head.position.y = shaftLen + headLen * 0.5;
  };

  return { group, setFromTo };
}

/** Composite multi-part 3D quadcopter drone (primary body, 4 arms, rings, rotors, canopy, gimbal) */
function buildDroneModel() {
  const root = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.72 });
  const shellMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22, metalness: 0.18 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x0284c7,
    emissiveIntensity: 0.45,
    roughness: 0.3,
    metalness: 0.4,
  });
  const warnMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xc2410c,
    emissiveIntensity: 0.35,
    roughness: 0.35,
    metalness: 0.2,
  });
  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.4,
    metalness: 0.3,
    transparent: true,
    opacity: 0.72,
  });

  // 1) Beveled extruded octagonal main chassis
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-0.32, -0.22);
  hullShape.lineTo(0.32, -0.22);
  hullShape.lineTo(0.42, 0);
  hullShape.lineTo(0.32, 0.22);
  hullShape.lineTo(-0.32, 0.22);
  hullShape.lineTo(-0.42, 0);
  hullShape.closePath();
  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  hullGeo.rotateX(Math.PI / 2);
  hullGeo.translate(0, 0.08, 0);
  const hull = new THREE.Mesh(hullGeo, shellMat);
  hull.castShadow = true;
  root.add(hull);

  // 2) Top canopy dome
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), accentMat);
  canopy.position.set(0, 0.12, 0);
  canopy.scale.set(1.2, 0.65, 0.92);
  root.add(canopy);

  // 3) Forward LED visor strip
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.28), warnMat);
  visor.position.set(0.43, 0.02, 0);
  root.add(visor);

  // 4) Bottom gimbal camera mount (Lathe / cylinder + lens)
  const gimbalPts = [
    new THREE.Vector2(0.0, -0.14),
    new THREE.Vector2(0.09, -0.14),
    new THREE.Vector2(0.11, -0.05),
    new THREE.Vector2(0.07, 0.04),
    new THREE.Vector2(0.0, 0.04),
  ];
  const gimbal = new THREE.Mesh(new THREE.LatheGeometry(gimbalPts, 14), bodyMat);
  gimbal.position.set(0.16, -0.12, 0);
  root.add(gimbal);

  // 5) Twin landing skids
  [-0.22, 0.22].forEach((zOff) => {
    const legA = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.28, 8), bodyMat);
    legA.position.set(0.14, -0.2, zOff);
    legA.rotation.x = zOff > 0 ? 0.22 : -0.22;
    const legB = legA.clone();
    legB.position.x = -0.14;
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.64, 8), bodyMat);
    skid.rotation.z = Math.PI / 2;
    skid.position.set(0, -0.32, zOff + (zOff > 0 ? 0.03 : -0.03));
    root.add(legA, legB, skid);
  });

  // 6) Four arms, motor pods, guard rings, and spinning rotors
  const rotors = [];
  const armAngles = [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.25, -Math.PI * 0.75];
  armAngles.forEach((ang, idx) => {
    const armLen = 0.72;
    const ex = Math.cos(ang) * armLen;
    const ez = Math.sin(ang) * armLen;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(armLen, 0.055, 0.075), bodyMat);
    arm.position.set(ex * 0.5, 0.02, ez * 0.5);
    arm.rotation.y = -ang;
    arm.castShadow = true;
    root.add(arm);

    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.14, 12), idx < 2 ? warnMat : accentMat);
    pod.position.set(ex, 0.08, ez);
    root.add(pod);

    const guard = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.018, 8, 20), bodyMat);
    guard.rotation.x = Math.PI / 2;
    guard.position.set(ex, 0.13, ez);
    root.add(guard);

    const rotorGroup = new THREE.Group();
    rotorGroup.position.set(ex, 0.155, ez);
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.012, 0.055), rotorMat);
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.012, 0.5), rotorMat);
    rotorGroup.add(blade1, blade2);
    root.add(rotorGroup);
    rotors.push(rotorGroup);
  });

  return { root, rotors };
}

function buildLabProps(isDark) {
  const group = new THREE.Group();
  // Small lab bench tucked in the far corner away from flight envelope
  const woodMat = new THREE.MeshStandardMaterial({ color: isDark ? 0x451a03 : 0x92400e, roughness: 0.75, metalness: 0.05 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.78 });

  const table = new THREE.Group();
  table.position.set(-HALF_W + 1.05, 0, -HALF_D + 0.65);
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.9), woodMat);
  top.position.y = 0.86;
  top.receiveShadow = true;
  top.castShadow = true;
  table.add(top);

  [
    [-0.78, -0.35],
    [0.78, -0.35],
    [-0.78, 0.35],
    [0.78, 0.35],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.82, 8), legMat);
    leg.position.set(lx, 0.41, lz);
    table.add(leg);
  });

  // Ground telemetry pad on floor at room center (x=5, z=5)
  const padBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.75, 0.82, 0.05, 24),
    new THREE.MeshStandardMaterial({ color: isDark ? 0x1e293b : 0x475569, roughness: 0.65, metalness: 0.35 })
  );
  padBase.position.set(0, 0.025, 0);
  const padRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.56, 0.03, 8, 28),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4, metalness: 0.4 })
  );
  padRing.rotation.x = Math.PI / 2;
  padRing.position.set(0, 0.055, 0);

  group.add(table, padBase, padRing);
  return group;
}

function Drone3DCanvas({
  mode,
  amp,
  omega,
  vertAmp,
  showPos,
  showVel,
  showAcc,
  showProj,
  showPath,
  cameraPreset,
  isPlaying,
  timeRef,
  resetTick,
  isDark,
  onSampleTick,
}) {
  const mountRef = useRef(null);
  const refs = useRef({
    scene: null,
    floorMat: null,
    wallMat: null,
    pathLine: null,
    maxAniso: 1,
  });
  const propsRef = useRef({
    mode,
    amp,
    omega,
    vertAmp,
    showPos,
    showVel,
    showAcc,
    showProj,
    showPath,
    cameraPreset,
    isPlaying,
    isDark,
    onSampleTick,
  });
  const camTransRef = useRef(false);

  useEffect(() => {
    propsRef.current = {
      mode,
      amp,
      omega,
      vertAmp,
      showPos,
      showVel,
      showAcc,
      showProj,
      showPath,
      cameraPreset,
      isPlaying,
      isDark,
      onSampleTick,
    };
  }, [mode, amp, omega, vertAmp, showPos, showVel, showAcc, showProj, showPath, cameraPreset, isPlaying, isDark, onSampleTick]);

  useEffect(() => {
    camTransRef.current = true;
  }, [cameraPreset]);

  useEffect(() => {
    timeRef.current = 0;
  }, [resetTick, timeRef]);

  // Update theme textures & background smoothly without recreating renderer
  useEffect(() => {
    const r = refs.current;
    if (!r.scene) return;
    const skyCol = isDark ? 0x070d19 : 0xe0f2fe;
    r.scene.background = new THREE.Color(skyCol);
    r.scene.fog = new THREE.Fog(skyCol, 22, 46);
    if (r.floorMat) {
      const nextFloor = createFloorGridTexture(isDark, r.maxAniso);
      r.floorMat.map?.dispose();
      r.floorMat.map = nextFloor;
      r.floorMat.needsUpdate = true;
    }
    if (r.wallMat) {
      const nextWall = createWallGridTexture(isDark, r.maxAniso);
      r.wallMat.map?.dispose();
      r.wallMat.map = nextWall;
      r.wallMat.needsUpdate = true;
    }
  }, [isDark]);

  // Rebuild full cycle preview trajectory whenever flight curve parameters change
  useEffect(() => {
    const r = refs.current;
    if (!r.pathLine) return;
    r.pathLine.visible = showPath;
    const dur = getCycleDuration(mode, omega);
    const pts = [];
    const steps = 120;
    for (let i = 0; i <= steps; i += 1) {
      const t = (i / steps) * (mode === 'poly' ? CYCLE_POLY : dur);
      const s = sampleDrone(mode, t, amp, omega, vertAmp);
      pts.push(new THREE.Vector3(s.x - HALF_W, s.y, s.z - HALF_D));
    }
    r.pathLine.geometry.dispose();
    r.pathLine.geometry = new THREE.BufferGeometry().setFromPoints(pts);
  }, [mode, amp, omega, vertAmp, showPath]);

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

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const scene = new THREE.Scene();
    const skyCol = propsRef.current.isDark ? 0x070d19 : 0xe0f2fe;
    scene.background = new THREE.Color(skyCol);
    scene.fog = new THREE.Fog(skyCol, 22, 46);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(45, w / h, 0.2, 100);
    camera.position.set(...CAM_PRESETS[0].pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.minDistance = 4;
    controls.maxDistance = 26;
    controls.target.set(...CAM_PRESETS[0].target);
    controls.addEventListener('start', () => {
      camTransRef.current = false;
    });

    // Studio warm/cool 3-point lighting rig
    scene.add(new THREE.HemisphereLight(0xf0f9ff, 0x334155, 0.95));
    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.75);
    keyLight.position.set(10, 16, 12);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -8;
    keyLight.shadow.camera.right = 8;
    keyLight.shadow.camera.top = 8;
    keyLight.shadow.camera.bottom = -8;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.65);
    rimLight.position.set(-10, 6, -10);
    scene.add(rimLight);

    // Indoor lab floor (10m x 10m)
    const floorTex = createFloorGridTexture(propsRef.current.isDark, maxAniso);
    const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.88, metalness: 0.05 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_D), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Two cutaway studio walls (-Z back wall & -X left wall) for unobstructed viewing
    const wallTex = createWallGridTexture(propsRef.current.isDark, maxAniso);
    const wallMat = new THREE.MeshStandardMaterial({
      map: wallTex,
      roughness: 0.92,
      metalness: 0.02,
      side: THREE.FrontSide,
    });
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_H), wallMat);
    backWall.position.set(0, ROOM_H * 0.5, -HALF_D);
    backWall.receiveShadow = true;
    scene.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_D, ROOM_H), wallMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-HALF_W, ROOM_H * 0.5, 0);
    leftWall.receiveShadow = true;
    scene.add(leftWall);

    // Ceiling subtle wireframe frame showing room volume
    const boxEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(ROOM_W, ROOM_H, ROOM_D)),
      new THREE.LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.4 })
    );
    boxEdges.position.y = ROOM_H * 0.5;
    scene.add(boxEdges);

    // Coordinate axes originating at corner O = (0,0,0) → world (-5, 0, -5)
    const originX = -HALF_W;
    const originZ = -HALF_D;
    const axisX = createArrow3D(0xef4444, 0.045);
    axisX.setFromTo(originX, 0.06, originZ, originX + 9.4, 0.06, originZ);
    const axisY = createArrow3D(0x10b981, 0.045);
    axisY.setFromTo(originX, 0.06, originZ, originX, 5.65, originZ);
    const axisZ = createArrow3D(0x3b82f6, 0.045);
    axisZ.setFromTo(originX, 0.06, originZ, originX, 0.06, originZ + 9.4);
    scene.add(axisX.group, axisY.group, axisZ.group);

    const lblX = createAxisLabelSprite('X (m)', '#ef4444');
    lblX.position.set(originX + 9.7, 0.45, originZ);
    const lblY = createAxisLabelSprite('Y (m)', '#10b981');
    lblY.position.set(originX, 5.95, originZ);
    const lblZ = createAxisLabelSprite('Z (m)', '#3b82f6');
    lblZ.position.set(originX, 0.45, originZ + 9.7);
    const lblO = createAxisLabelSprite('O', '#94a3b8');
    lblO.position.set(originX - 0.35, 0.35, originZ - 0.35);
    scene.add(lblX, lblY, lblZ, lblO);

    scene.add(buildLabProps(propsRef.current.isDark));

    // Soft dynamic contact shadow blob directly beneath the drone
    const shadowTex = createShadowBlobTexture();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.8, 1.8),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.55 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.03;
    scene.add(shadowPlane);

    // Trajectory ribbon curve
    const pathLine = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: 0x0284c7, transparent: true, opacity: 0.65 })
    );
    scene.add(pathLine);

    // Projection dashed lines from drone -> floor -> axes
    const projGeo = new THREE.BufferGeometry();
    projGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Array(18).fill(0), 3));
    const projMat = new THREE.LineDashedMaterial({ color: 0x64748b, dashSize: 0.25, gapSize: 0.18 });
    const projLines = new THREE.LineSegments(projGeo, projMat);
    scene.add(projLines);

    // Live vector arrows: Position (sky), Velocity (emerald), Acceleration (rose)
    const rArrow = createArrow3D(0x0ea5e9, 0.055);
    const vArrow = createArrow3D(0x10b981, 0.062);
    const aArrow = createArrow3D(0xf43f5e, 0.058);
    scene.add(rArrow.group, vArrow.group, aArrow.group);

    // Composite Quadcopter Drone
    const drone = buildDroneModel();
    scene.add(drone.root);

    refs.current = { scene, floorMat, wallMat, pathLine, maxAniso };

    // Initialize curve immediately on mount
    const initDur = getCycleDuration(propsRef.current.mode, propsRef.current.omega);
    const initPts = [];
    for (let i = 0; i <= 120; i += 1) {
      const s = sampleDrone(
        propsRef.current.mode,
        (i / 120) * (propsRef.current.mode === 'poly' ? CYCLE_POLY : initDur),
        propsRef.current.amp,
        propsRef.current.omega,
        propsRef.current.vertAmp
      );
      initPts.push(new THREE.Vector3(s.x - HALF_W, s.y, s.z - HALF_D));
    }
    pathLine.geometry.dispose();
    pathLine.geometry = new THREE.BufferGeometry().setFromPoints(initPts);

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
    let uiEmitAccum = 0;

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

      if (p.isPlaying) {
        timeRef.current += dt;
      }

      const s = sampleDrone(p.mode, timeRef.current, p.amp, p.omega, p.vertAmp);
      const wx = s.x - HALF_W;
      const wy = s.y;
      const wz = s.z - HALF_D;
      _droneWorld.set(wx, wy, wz);

      drone.root.position.copy(_droneWorld);
      // Orient drone nose gently along horizontal velocity + realistic pitch/roll tilt from acceleration
      if (Math.hypot(s.vx, s.vz) > 0.08) {
        const heading = Math.atan2(-s.vz, s.vx);
        drone.root.rotation.y = heading;
      }
      drone.root.rotation.z = THREE.MathUtils.clamp(-s.ay * 0.03 - Math.hypot(s.ax, s.az) * 0.012, -0.25, 0.25);

      // Spin 4 propellers
      const spinSpeed = p.isPlaying ? 28 : 10;
      for (let i = 0; i < drone.rotors.length; i += 1) {
        drone.rotors[i].rotation.y += dt * spinSpeed * (i % 2 === 0 ? 1 : -1);
      }

      // Grounded contact shadow scaling with altitude
      shadowPlane.position.set(wx, 0.03, wz);
      const shScale = 0.85 + wy * 0.22;
      shadowPlane.scale.set(shScale, shScale, 1);
      shadowPlane.material.opacity = THREE.MathUtils.clamp(0.58 - wy * 0.065, 0.14, 0.58);

      // Update live 3D vector arrows
      rArrow.group.visible = p.showPos;
      if (p.showPos) rArrow.setFromTo(originX, 0.06, originZ, wx, wy, wz);

      vArrow.group.visible = p.showVel;
      if (p.showVel) {
        vArrow.setFromTo(wx, wy, wz, wx + s.vx * VEL_SCALE, wy + s.vy * VEL_SCALE, wz + s.vz * VEL_SCALE);
      }

      aArrow.group.visible = p.showAcc;
      if (p.showAcc) {
        aArrow.setFromTo(wx, wy, wz, wx + s.ax * ACC_SCALE, wy + s.ay * ACC_SCALE, wz + s.az * ACC_SCALE);
      }

      // Projection drop lines onto floor and coordinate axes
      projLines.visible = p.showProj;
      if (p.showProj) {
        const arr = projLines.geometry.attributes.position.array;
        // Drone -> Floor (x,0,z)
        arr[0] = wx; arr[1] = wy; arr[2] = wz;
        arr[3] = wx; arr[4] = 0.04; arr[5] = wz;
        // Floor -> X axis (x,0,0)
        arr[6] = wx; arr[7] = 0.04; arr[8] = wz;
        arr[9] = wx; arr[10] = 0.04; arr[11] = originZ;
        // Floor -> Z axis (0,0,z)
        arr[12] = wx; arr[13] = 0.04; arr[14] = wz;
        arr[15] = originX; arr[16] = 0.04; arr[17] = wz;
        projLines.geometry.attributes.position.needsUpdate = true;
        projLines.computeLineDistances();
      }

      // Smooth damped camera preset transitions & follow mode
      if (p.cameraPreset === 'follow') {
        _goalPos.set(
          THREE.MathUtils.clamp(wx + 4.4, -HALF_W + 1.2, 11.5),
          THREE.MathUtils.clamp(wy + 2.4, 1.5, 9.5),
          THREE.MathUtils.clamp(wz + 5.2, -HALF_D + 1.2, 12.5)
        );
        _goalLook.copy(_droneWorld);
        const alpha = 1 - Math.exp(-3.6 * dt);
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

      // Throttle React telemetry state updates (~12 fps) so 3D loop stays silky
      uiEmitAccum += dt;
      if (uiEmitAccum >= 0.08) {
        uiEmitAccum = 0;
        p.onSampleTick?.(timeRef.current, s);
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
      refs.current = { scene: null, floorMat: null, wallMat: null, pathLine: null, maxAniso: 1 };
    };
  }, [timeRef]);

  return (
    <div
      ref={mountRef}
      className="relative h-[285px] w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 sm:h-[365px]"
      aria-label="৩ডি ঘরের ভেতর উড়ন্ত ড্রোন সিমুলেশন"
    />
  );
}

/* ========================================================
   SIMULATION TAB
   ======================================================== */
function SimulationTab({ mode, setMode, amp, setAmp, omega, setOmega, vertAmp, setVertAmp }) {
  const isDark = useIsDarkMode();
  const { awardQuizXp } = useProgress();
  const awardedRef = useRef(false);
  const timeRef = useRef(0);

  const [cameraPreset, setCameraPreset] = useState('orbit');
  const [isPlaying, setIsPlaying] = useState(true);
  const [resetTick, setResetTick] = useState(0);
  const [showPos, setShowPos] = useState(true);
  const [showVel, setShowVel] = useState(true);
  const [showAcc, setShowAcc] = useState(true);
  const [showProj, setShowProj] = useState(true);
  const [showPath, setShowPath] = useState(true);
  const [xpWon, setXpWon] = useState(false);
  const [challengeNote, setChallengeNote] = useState('');

  const [telemetry, setTelemetry] = useState(() => ({
    t: 0,
    ...sampleDrone(mode, 0, amp, omega, vertAmp),
  }));

  const handleSampleTick = useMemo(
    () => (t, sample) => {
      setTelemetry({ t, ...sample });
    },
    []
  );

  // Also refresh telemetry immediately when parameters change while paused
  useEffect(() => {
    setTelemetry({ t: timeRef.current, ...sampleDrone(mode, timeRef.current, amp, omega, vertAmp) });
  }, [mode, amp, omega, vertAmp]);

  const cycleLen = getCycleDuration(mode, omega);
  const displayT = mode === 'poly' ? ((telemetry.t % CYCLE_POLY) + CYCLE_POLY) % CYCLE_POLY : telemetry.t % cycleLen;
  const isPerp = Math.abs(telemetry.angleDeg - 90) <= 5;

  const verifyChallenge = () => {
    const s = sampleDrone(mode, timeRef.current, amp, omega, vertAmp);
    if (Math.abs(s.angleDeg - 90) <= 5) {
      if (!awardedRef.current) {
        awardedRef.current = true;
        setXpWon(true);
        awardQuizXp();
      }
      setChallengeNote(`দারুণ! বেগ ও ত্বরণের কোণ ${fmtBn(s.angleDeg, 1)}° — প্রায় সমকোণ!`);
    } else {
      setChallengeNote(
        `এখন বেগ ও ত্বরণের কোণ ${fmtBn(s.angleDeg, 1)}°। সর্পিল মোডে উল্লম্ব দোলন (H) ০.০ m করুন অথবা ৮৫°–৯৫° মুহূর্তে আবার যাচাই করুন!`
      );
    }
  };

  const vecLatex = useMemo(() => {
    const x = fmtSigned(telemetry.x, 1);
    const y = fmtSigned(telemetry.y, 1);
    const z = fmtSigned(telemetry.z, 1);
    return `\\vec{r}(t) = (${x})\\hat{i} + (${y})\\hat{j} + (${z})\\hat{k}\\text{ m}`;
  }, [telemetry.x, telemetry.y, telemetry.z]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
        {FLIGHT_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => {
              setMode(m.id);
              setResetTick((r) => r + 1);
            }}
            className={`min-h-[40px] rounded-xl px-2 py-1.5 text-[11px] font-bold transition-colors sm:text-xs ${
              mode === m.id
                ? 'bg-sky-600 text-white shadow-md'
                : 'glass-subtle text-slate-700 hover:bg-sky-50 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <GuidedBanner text="ঘরের কোণা O থেকে নীল তীরটি অবস্থান (r⃗), সবুজ তীরটি বেগ (v⃗) এবং লাল তীরটি ত্বরণ (a⃗)। আঙুল বা মাউস দিয়ে ঘরটি ঘুরিয়ে ত্রিমাত্রিক প্রজেকশন দেখুন!" />

      <StickyCanvasShell title="৩ডি ঘরের ভেতর উড়ন্ত ড্রোন">
        <Drone3DCanvas
          mode={mode}
          amp={amp}
          omega={omega}
          vertAmp={vertAmp}
          showPos={showPos}
          showVel={showVel}
          showAcc={showAcc}
          showProj={showProj}
          showPath={showPath}
          cameraPreset={cameraPreset}
          isPlaying={isPlaying}
          timeRef={timeRef}
          resetTick={resetTick}
          isDark={isDark}
          onSampleTick={handleSampleTick}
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
              onClick={() => setIsPlaying((p) => !p)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white hover:bg-emerald-700"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isPlaying ? 'থামান' : 'চালান'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setResetTick((r) => r + 1);
                timeRef.current = 0;
                setTelemetry({ t: 0, ...sampleDrone(mode, 0, amp, omega, vertAmp) });
              }}
              className="glass-subtle inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl px-3 text-xs font-bold text-slate-700 dark:text-slate-200"
              aria-label="রিসেট"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>রিসেট</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
            {[
              { key: 'r', active: showPos, toggle: () => setShowPos((v) => !v), label: 'r⃗', cls: 'bg-sky-600 text-white' },
              { key: 'v', active: showVel, toggle: () => setShowVel((v) => !v), label: 'v⃗', cls: 'bg-emerald-600 text-white' },
              { key: 'a', active: showAcc, toggle: () => setShowAcc((v) => !v), label: 'a⃗', cls: 'bg-rose-600 text-white' },
              { key: 'proj', active: showProj, toggle: () => setShowProj((v) => !v), label: 'অক্ষ রেখা', cls: 'bg-slate-700 text-white' },
              { key: 'path', active: showPath, toggle: () => setShowPath((v) => !v), label: 'গতিপথ', cls: 'bg-indigo-600 text-white' },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={item.toggle}
                className={`min-h-[32px] rounded-lg px-2.5 transition-colors ${
                  item.active ? item.cls : 'glass-subtle text-slate-600 dark:text-slate-300'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Live Magnitude Readouts */}
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2">
          <div className="glass-subtle rounded-xl px-2.5 py-2 text-center">
            <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">অবস্থান মান |r⃗|</p>
            <p className="mt-0.5 font-mono text-xs font-bold text-sky-600 dark:text-sky-400">{fmtBn(telemetry.posMag, 2)} m</p>
          </div>
          <div className="glass-subtle rounded-xl px-2.5 py-2 text-center">
            <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">দ্রুতি |v⃗|</p>
            <p className="mt-0.5 font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">{fmtBn(telemetry.speed, 2)} m/s</p>
          </div>
          <div className="glass-subtle rounded-xl px-2.5 py-2 text-center">
            <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">ত্বরণের মান |a⃗|</p>
            <p className="mt-0.5 font-mono text-xs font-bold text-rose-600 dark:text-rose-400">{fmtBn(telemetry.accMag, 2)} m/s²</p>
          </div>
          <div className="glass-subtle rounded-xl px-2.5 py-2 text-center">
            <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">কোণ ∠ (v⃗, a⃗)</p>
            <p className={`mt-0.5 font-mono text-xs font-bold ${isPerp ? 'text-amber-600 dark:text-amber-400' : 'text-violet-600 dark:text-violet-400'}`}>
              {fmtBn(telemetry.angleDeg, 1)}°
            </p>
          </div>
        </div>
      </StickyCanvasShell>

      {/* Cartesian Live Vectors + Sliders */}
      <div className="glass-card space-y-4 rounded-2xl p-3.5">
        <div className="grid gap-2 sm:grid-cols-3">
          <div className="rounded-xl border border-sky-200/70 bg-sky-50/70 p-2.5 dark:border-sky-800/50 dark:bg-sky-950/25">
            <p className="text-[11px] font-bold text-sky-700 dark:text-sky-300">অবস্থান r⃗ (m)</p>
            <p className="mt-0.5 font-mono text-xs font-semibold text-slate-800 dark:text-slate-100">
              ({fmtBn(telemetry.x, 2)}, {fmtBn(telemetry.y, 2)}, {fmtBn(telemetry.z, 2)})
            </p>
          </div>
          <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/70 p-2.5 dark:border-emerald-800/50 dark:bg-emerald-950/25">
            <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">বেগ v⃗ (m/s)</p>
            <p className="mt-0.5 font-mono text-xs font-semibold text-slate-800 dark:text-slate-100">
              ({fmtBn(telemetry.vx, 2)}, {fmtBn(telemetry.vy, 2)}, {fmtBn(telemetry.vz, 2)})
            </p>
          </div>
          <div className="rounded-xl border border-rose-200/70 bg-rose-50/70 p-2.5 dark:border-rose-800/50 dark:bg-rose-950/25">
            <p className="text-[11px] font-bold text-rose-700 dark:text-rose-300">ত্বরণ a⃗ (m/s²)</p>
            <p className="mt-0.5 font-mono text-xs font-semibold text-slate-800 dark:text-slate-100">
              ({fmtBn(telemetry.ax, 2)}, {fmtBn(telemetry.ay, 2)}, {fmtBn(telemetry.az, 2)})
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>আনুভূমিক বিস্তার (A)</span>
              <span className="font-mono text-sky-600 dark:text-sky-400">{fmtBn(amp, 1)} m</span>
            </div>
            <input
              type="range"
              min={1.2}
              max={3.6}
              step={0.1}
              value={amp}
              onChange={(e) => setAmp(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-sky-600"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>কৌণিক দ্রুততা (ω)</span>
              <span className="font-mono text-emerald-600 dark:text-emerald-400">{fmtBn(omega, 1)} rad/s</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={2.0}
              step={0.1}
              value={omega}
              onChange={(e) => setOmega(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-emerald-600"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>উল্লম্ব দোলন (H)</span>
              <span className="font-mono text-rose-600 dark:text-rose-400">{fmtBn(vertAmp, 1)} m</span>
            </div>
            <input
              type="range"
              min={0}
              max={2.0}
              step={0.1}
              value={vertAmp}
              onChange={(e) => setVertAmp(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer accent-rose-600"
            />
          </label>
        </div>

        {/* Manual Time Scrubber */}
        <label className="block space-y-1">
          <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
            <span>সময় স্ক্রাব (t)</span>
            <span className="font-mono text-slate-600 dark:text-slate-300">{fmtBn(displayT, 2)} s</span>
          </div>
          <input
            type="range"
            min={0}
            max={Number(cycleLen.toFixed(2))}
            step={0.05}
            value={Math.min(cycleLen, displayT)}
            onChange={(e) => {
              const nv = Number(e.target.value);
              setIsPlaying(false);
              timeRef.current = nv;
              setTelemetry({ t: nv, ...sampleDrone(mode, nv, amp, omega, vertAmp) });
            }}
            className="h-2 w-full cursor-pointer accent-violet-600"
          />
        </label>

        <FormulaRenderer latex={vecLatex} label="তাৎক্ষণিক ৩ডি অবস্থান ভেক্টর" />

        <div className="grid grid-cols-2 gap-2 text-center text-xs">
          <div className="glass-subtle rounded-xl p-2">
            <p className="text-[10px] text-slate-500 dark:text-slate-400">স্পর্শক ত্বরণ (aₜ)</p>
            <p className="font-mono font-bold text-emerald-600 dark:text-emerald-400">{fmtBn(telemetry.aTangential, 2)} m/s²</p>
          </div>
          <div className="glass-subtle rounded-xl p-2">
            <p className="text-[10px] text-slate-500 dark:text-slate-400">অভিলম্ব ত্বরণ (aₙ)</p>
            <p className="font-mono font-bold text-rose-600 dark:text-rose-400">{fmtBn(telemetry.aNormal, 2)} m/s²</p>
          </div>
        </div>
      </div>

      {/* Mini Lab Challenge (+20 XP) */}
      <div
        className={`flex flex-col gap-2.5 rounded-2xl border p-3.5 text-xs sm:flex-row sm:items-center sm:justify-between sm:text-sm ${
          xpWon || isPerp
            ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/35 dark:text-emerald-200'
            : 'border-amber-200 bg-amber-50/80 text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/25 dark:text-amber-200'
        }`}
      >
        <div className="flex items-start gap-2.5">
          {xpWon ? <Trophy className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> : <Target className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />}
          <div>
            <p className="font-bold">
              {xpWon
                ? 'চমৎকার! সমকোণী বেগ-ত্বরণ প্রমাণিত (+20 XP অর্জিত)'
                : 'মিনি ল্যাব চ্যালেঞ্জ (+20 XP):'}
            </p>
            <p className="mt-0.5 text-xs">
              ড্রোনের বেগ ও ত্বরণ ভেক্টরের মধ্যবর্তী কোণ <strong>৮৫° থেকে ৯৫°</strong> এর মধ্যে এনে যাচাই করুন (সর্পিল মোডে H = ০ m করলে ঠিক ৯০° পাবেন!)।
            </p>
            {challengeNote && <p className="mt-1 text-xs font-semibold text-sky-700 dark:text-sky-300">{challengeNote}</p>}
          </div>
        </div>
        <button
          type="button"
          onClick={verifyChallenge}
          className="min-h-[38px] shrink-0 rounded-xl border border-amber-300 bg-white px-3.5 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-200"
        >
          যাচাই করুন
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
      title: 'ত্রিমাত্রিক অবস্থান ভেক্টর',
      note: 'ঘরের কোণা O(০,০,০) থেকে ড্রোনের কেন্দ্র পর্যন্ত সরণকে তিনটি একক ভেক্টরে প্রকাশ করা হয়।',
      latex: '\\vec{r}(t) = x(t)\\hat{i} + y(t)\\hat{j} + z(t)\\hat{k}',
    },
    {
      num: '২',
      title: 'তাৎক্ষণিক বেগ (প্রথম অন্তরজ)',
      note: 'সময়ের সাপেক্ষে অবস্থানের পরিবর্তনের হার প্রতিটি অক্ষে আলাদাভাবে অন্তরীকরণ করে পাওয়া যায়।',
      latex: '\\vec{v}(t) = \\frac{d\\vec{r}}{dt} = \\dot{x}\\hat{i} + \\dot{y}\\hat{j} + \\dot{z}\\hat{k}',
    },
    {
      num: '৩',
      title: 'তাৎক্ষণিক ত্বরণ (দ্বিতীয় অন্তরজ)',
      note: 'বেগের পরিবর্তনের হার থেকে ড্রোনের প্রতিটি অক্ষের ত্বরণ ও মোট ত্বরণের মান নির্ণয় করা যায়।',
      latex: '\\vec{a}(t) = \\frac{d\\vec{v}}{dt} = \\frac{d^2\\vec{r}}{dt^2} = \\ddot{x}\\hat{i} + \\ddot{y}\\hat{j} + \\ddot{z}\\hat{k}',
    },
    {
      num: '৪',
      title: 'স্পর্শক ও অভিলম্ব ত্বরণ বিভাজন',
      note: 'স্পর্শক ত্বরণ দ্রুতি পরিবর্তন করে, আর অভিলম্ব ত্বরণ গতির দিক বাঁকা করে।',
      latex: 'a_t = \\frac{\\vec{v}\\cdot\\vec{a}}{|\\vec{v}|}, \\qquad a_n = \\sqrt{|\\vec{a}|^2 - a_t^2}',
    },
  ];

  return (
    <div className="space-y-3">
      <FormulaRenderer
        latex={'\\vec{v} = \\frac{d\\vec{r}}{dt}, \\qquad \\vec{a} = \\frac{d^2\\vec{r}}{dt^2}, \\qquad \\cos\\theta = \\frac{\\vec{v}\\cdot\\vec{a}}{|\\vec{v}||\\vec{a}|}'}
        label="৩ডি গতিবিদ্যার মূল সমীকরণসমূহ"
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
      q: 'বেগ ও ত্বরণ পরস্পর ৯০° লম্ব হলে কী ঘটে?',
      a: 'যখন v⃗ · a⃗ = ০ হয় তখন স্পর্শক ত্বরণ (aₜ) শূন্য থাকে। ফলে ড্রোনের দ্রুতির মান একটুও পরিবর্তিত হয় না, ত্বরণ কেবল ড্রোনের পথটি বাঁকিয়ে দেয় — যেমন সমদ্রুতিতে আনুভূমিক বৃত্তাকার ঘূর্ণন।',
    },
    {
      q: 'সর্পিল পথে উল্লম্ব দোলন (H) বাড়ালে কোণটি ৯০° থেকে সরে যায় কেন?',
      a: 'তখন y-অক্ষ বরাবর অতিরিক্ত বেগ ও ত্বরণ যোগ হয় যা একে অপরের সাথে সব সময় লম্ব থাকে না। তাই স্পর্শক উপাংশ তৈরি হয়ে দ্রুতি বাড়ে ও কমে এবং বেগ-ত্বরণের কোণ বদলে যায়।',
    },
    {
      q: 'অবস্থান ভেক্টরের দৈর্ঘ্য |r⃗| আর অতিক্রান্ত দূরত্ব কি একই জিনিস?',
      a: 'না। |r⃗| হলো মূলবিন্দু O থেকে ড্রোনের সরাসরি সরলরৈখিক দূরত্ব (সরণ)। আর ড্রোনটি বাঁকা পথে ঘুরতে ঘুরতে মোট যে পথ অতিক্রম করে তা সব সময় |r⃗| এর চেয়ে বড় বা সমান হয়।',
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
   PRACTICAL TAB — SYNCHRONIZED |v(t)| & |a(t)| SVG GRAPH + TABLE
   ======================================================== */
function PracticalTab({ mode, amp, omega, vertAmp }) {
  const isDark = useIsDarkMode();
  const w = 520;
  const h = 235;
  const padL = 52;
  const padR = 20;
  const padT = 22;
  const padB = 42;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const cycleLen = getCycleDuration(mode, omega);

  const series = useMemo(() => {
    const pts = [];
    for (let i = 0; i <= 60; i += 1) {
      const t = (i / 60) * cycleLen;
      const s = sampleDrone(mode, t, amp, omega, vertAmp);
      pts.push({ t, speed: s.speed, acc: s.accMag, angle: s.angleDeg, x: s.x, y: s.y, z: s.z });
    }
    return pts;
  }, [mode, amp, omega, vertAmp, cycleLen]);

  const tableRows = useMemo(() => [0, 12, 24, 36, 48, 60].map((idx) => series[idx]), [series]);

  const maxY = Math.max(2, ...series.map((p) => Math.max(p.speed, p.acc))) * 1.15;
  const xOf = (t) => padL + (t / cycleLen) * plotW;
  const yOf = (val) => padT + ((maxY - val) / maxY) * plotH;

  const vPath = series.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(p.t).toFixed(1)} ${yOf(p.speed).toFixed(1)}`).join(' ');
  const aPath = series.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(p.t).toFixed(1)} ${yOf(p.acc).toFixed(1)}`).join(' ');

  const labelCol = isDark ? '#cbd5e1' : '#334155';
  const gridCol = isDark ? 'rgba(148,163,184,0.18)' : 'rgba(148,163,184,0.36)';

  return (
    <div className="space-y-4">
      <div className="glass-card space-y-3 rounded-2xl p-4">
        <PracticalStepHeader
          step={1}
          title="এক পূর্ণ চক্রে দ্রুতি |v⃗(t)| ও ত্বরণ |a⃗(t)| লেখচিত্র"
          hint="সবুজ রেখা তাৎক্ষণিক দ্রুতি এবং লাল রেখা ত্বরণের মান নির্দেশ করে।"
        />
        <div className="glass-subtle overflow-hidden rounded-xl p-2">
          <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full" role="img" aria-label="ড্রোনের দ্রুতি ও ত্বরণ বনাম সময় লেখচিত্র">
            <rect x={padL} y={padT} width={plotW} height={plotH} rx={6} fill={isDark ? '#0f172a' : '#ffffff'} />
            {[0, 0.25, 0.5, 0.75, 1].map((f) => {
              const val = maxY * f;
              const y = yOf(val);
              return (
                <g key={f}>
                  <line x1={padL} x2={w - padR} y1={y} y2={y} stroke={gridCol} strokeWidth={1} />
                  <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill={labelCol} fontFamily="IBM Plex Mono, Noto Sans Bengali, sans-serif">
                    {fmtBn(val, 1)}
                  </text>
                </g>
              );
            })}
            {[0, 0.25, 0.5, 0.75, 1].map((f) => {
              const tv = cycleLen * f;
              return (
                <text key={f} x={xOf(tv)} y={h - padB + 16} textAnchor="middle" fontSize="10" fill={labelCol} fontFamily="IBM Plex Mono, Noto Sans Bengali, sans-serif">
                  {fmtBn(tv, 1)}s
                </text>
              );
            })}
            <path d={vPath} fill="none" stroke="#10b981" strokeWidth={2.5} />
            <path d={aPath} fill="none" stroke="#f43f5e" strokeWidth={2.5} strokeDasharray="6 3" />

            <text x={padL + 10} y={padT + 14} fontSize="10.5" fontWeight="700" fill="#10b981">— |v⃗| (m/s)</text>
            <text x={padL + 95} y={padT + 14} fontSize="10.5" fontWeight="700" fill="#f43f5e">-- |a⃗| (m/s²)</text>

            <text x={padL + plotW * 0.5} y={h - 6} textAnchor="middle" fontSize="11" fontWeight="700" fill={labelCol} fontFamily="Noto Sans Bengali, sans-serif">
              সময় t (সেকেন্ড)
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
              মান
            </text>
          </svg>
        </div>

        <PracticalStepHeader
          step={2}
          title="নমুনা উপাত্ত সারণি"
          hint="নির্বাচিত ফ্লাইট মোডে বিভিন্ন মুহূর্তে অবস্থান, দ্রুতি, ত্বরণ ও কোণের মান।"
        />
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
          <table className="w-full min-w-[440px] border-collapse text-center text-xs">
            <thead className="bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              <tr>
                <th className="px-2 py-2 font-bold">সময় (s)</th>
                <th className="px-2 py-2 font-bold">অবস্থান (x, y, z)</th>
                <th className="px-2 py-2 font-bold">|v⃗| (m/s)</th>
                <th className="px-2 py-2 font-bold">|a⃗| (m/s²)</th>
                <th className="px-2 py-2 font-bold">∠ (v⃗, a⃗)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 bg-white dark:divide-slate-700/70 dark:bg-slate-900">
              {tableRows.map((row) => (
                <tr key={row.t.toFixed(2)}>
                  <td className="px-2 py-2 font-mono text-slate-700 dark:text-slate-200">{fmtBn(row.t, 2)}</td>
                  <td className="px-2 py-2 font-mono text-sky-600 dark:text-sky-400">
                    ({fmtBn(row.x, 1)}, {fmtBn(row.y, 1)}, {fmtBn(row.z, 1)})
                  </td>
                  <td className="px-2 py-2 font-mono text-emerald-600 dark:text-emerald-400">{fmtBn(row.speed, 2)}</td>
                  <td className="px-2 py-2 font-mono text-rose-600 dark:text-rose-400">{fmtBn(row.acc, 2)}</td>
                  <td className="px-2 py-2 font-mono text-violet-600 dark:text-violet-400">{fmtBn(row.angle, 1)}°</td>
                </tr>
              ))}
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
      icon: Navigation,
      title: 'স্বয়ংক্রিয় ড্রোন নেভিগেশন',
      latex: '\\vec{r}(t) = \\vec{r}_0 + \\int_0^t \\vec{v}(\\tau)\\,d\\tau',
      accent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      desc: 'GPS ও অ্যাক্সিলারোমিটার সেন্সর থেকে প্রাপ্ত ৩ডি ত্বরণ সমাকলন করে ড্রোনের বর্তমান অবস্থান ও গতিপথ নির্ণয় করা হয়।',
    },
    {
      icon: Wind,
      title: 'ক্যামেরা জিম্বাল ও স্থিতিশীলতা',
      latex: '\\vec{a} = a_t\\hat{T} + a_n\\hat{N}',
      accent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      desc: 'হঠাৎ বাঁক নেওয়া বা ঝোড়ো হাওয়ার সময় অভিলম্ব ত্বরণ হিসেব করে ক্যামেরা জিম্বাল ড্রোনের কাঁপুনি রোধ করে।',
    },
    {
      icon: Radio,
      title: 'ইনডোর রোবোটিক্স ও মোশন ক্যাপচার',
      latex: '\\vec{v} = \\frac{d\\vec{r}}{dt}, \\qquad \\vec{a} = \\frac{d\\vec{v}}{dt}',
      accent: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      desc: 'গুদামঘর বা গবেষণাগারের ভেতর ক্যামেরা অ্যারে দিয়ে ড্রোনের অবস্থান, বেগ ও ত্বরণ মিলিমিটার সূক্ষ্মতায় ট্র্যাক করা হয়।',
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

export function IndoorDrone3DLab({ activeTab }) {
  const [mode, setMode] = useState('helix');
  const [amp, setAmp] = useState(2.6);
  const [omega, setOmega] = useState(1.1);
  const [vertAmp, setVertAmp] = useState(1.2);

  if (activeTab === 'formula') return <DerivationTab />;
  if (activeTab === 'why') return <WhyHowTab />;
  if (activeTab === 'practical') return <PracticalTab mode={mode} amp={amp} omega={omega} vertAmp={vertAmp} />;
  if (activeTab === 'application') return <ApplicationTab />;
  return (
    <SimulationTab
      mode={mode}
      setMode={setMode}
      amp={amp}
      setAmp={setAmp}
      omega={omega}
      setOmega={setOmega}
      vertAmp={vertAmp}
      setVertAmp={setVertAmp}
    />
  );
}
