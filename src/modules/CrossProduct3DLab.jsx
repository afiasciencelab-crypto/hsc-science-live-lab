import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Award,
  Box,
  ChevronDown,
  ChevronUp,
  Compass,
  Play,
  RotateCcw,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { FormulaRenderer } from '../components/FormulaRenderer';
import { GuidedBanner, PracticalStepHeader } from '../components/GuidedBanner';
import { StickyCanvasShell } from '../components/StickyCanvasShell';
import { useProgress } from '../context/ProgressContext';
import { toBengaliNumber } from '../data/subjects';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

const CAMERA_PRESETS = {
  iso: {
    label: 'আইসোমেট্রিক',
    position: [7.6, 6.0, 8.0],
    target: [0.5, 0.9, -0.5],
  },
  top: {
    label: 'উপর থেকে (XY)',
    position: [0.45, 11.8, 0.55],
    target: [0.45, 0.0, -0.45],
  },
  side: {
    label: 'পাশ থেকে (XZ)',
    position: [0.5, 1.85, 11.4],
    target: [0.5, 1.15, 0.0],
  },
  reset: {
    label: 'রিসেট ক্যামেরা',
    position: [7.6, 6.0, 8.0],
    target: [0.5, 0.9, -0.5],
  },
};

const PRACTICAL_ANGLES = [0, 30, 60, 90, 120, 150, 180];

const WHY_QA = [
  {
    q: 'ক্রস গুণনে কোসাইন না এসে সাইন আসে কেন?',
    a: 'দুটি ভেক্টর দ্বারা গঠিত সামান্তরিকের ক্ষেত্রফল হলো ভূমি × লম্ব উচ্চতা। এখানে ভূমি |A| এবং লম্ব উচ্চতা |B| sin θ। দুটি ভেক্টর পরস্পর সমান্তরাল (θ = 0° বা 180°) হলে কোনো ক্ষেত্রফল তৈরি হয় না, তাই sin θ = 0 হওয়ায় ক্রস গুণন শূন্য হয়।',
  },
  {
    q: 'ক্রস গুণনের দিক সবসময় সমতলের সাথে লম্ব কেন হয়?',
    a: 'ত্রিমাত্রিক স্থানে দুটি ভেক্টর A ও B একটি নির্দিষ্ট সমতল নির্ধারণ করে। সেই সমতলের ঝোঁক ও ঘূর্ণন দিক বোঝাতে সবচেয়ে অনন্য দিক হলো সমতলের অভিলম্ব রেখা। ডানহাতি নিয়ম বা স্ক্রু নিয়ম অনুযায়ী A থেকে B-এর দিকে আঙুল ঘোরালে বৃদ্ধাঙ্গুল যে দিকে থাকে, সেটিই C = A × B-এর দিক।',
  },
  {
    q: 'A × B আর B × A সমান হয় না কেন?',
    a: 'ডানহাতি স্ক্রু A থেকে B-এর দিকে ঘোরালে যে দিকে অগ্রসর হয় (+Z), বিপরীত ক্রমে B থেকে A-এর দিকে ঘোরালে ঠিক তার উল্টো দিকে (−Z) যায়। তাই মান সমান থাকলেও দিক ঠিক বিপরীত হয়: B × A = −(A × B)।',
  },
  {
    q: 'টর্কে রেঞ্চের লম্ব দূরত্ব r⊥ এত গুরুত্বপূর্ণ কেন?',
    a: 'বোল্টের অক্ষ থেকে সরাসরি বাইরের দিকে (θ = 0°) বা ভিতরের দিকে (θ = 180°) বল প্রয়োগ করলে ঘূর্ণন সৃষ্টি হয় না, কারণ কার্যকর বাহু r⊥ = r sin θ = 0। ঠিক ৯০° কোণে বল প্রয়োগ করলে পুরো বাহুই কার্যকর থাকে এবং সর্বোচ্চ টর্ক পাওয়া যায়।',
  },
];

const APP_CARDS = [
  {
    icon: Wrench,
    title: 'টর্ক ও ঘূর্ণন বল',
    latex: '\\vec{\\tau} = \\vec{r} \\times \\vec{F}',
    desc: 'দরজার হাতল কব্জা থেকে দূরে লাগালে বা রেঞ্চের হ্যান্ডেল লম্বা হলে একই বলে অনেক বেশি ঘূর্ণন ক্ষমতা পাওয়া যায়।',
    tone: 'border-violet-300/70 dark:border-violet-400/25',
    badge: 'bg-violet-100 text-violet-800 dark:bg-violet-500/20 dark:text-violet-200',
  },
  {
    icon: Compass,
    title: 'লরেন্জ চৌম্বক বল',
    latex: '\\vec{F} = q(\\vec{v} \\times \\vec{B})',
    desc: 'চৌম্বক ক্ষেত্রে গতিশীল চার্জিত কণা তার বেগ ও চৌম্বক ক্ষেত্র উভয়ের লম্ব দিকে বাঁকে। বৈদ্যুতিক মোটর ও স্পিকার এই নিয়মে চলে।',
    tone: 'border-sky-300/70 dark:border-sky-400/25',
    badge: 'bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-200',
  },
  {
    icon: Box,
    title: 'কৌণিক ভরবেগ',
    latex: '\\vec{L} = \\vec{r} \\times \\vec{p}',
    desc: 'ঘূর্ণায়মান লাটিম, গ্রহ-উপগ্রহের কক্ষপথ বা সাইকেলের চাকার স্থিতিশীলতা নির্ধারিত হয় কেন্দ্রের সাপেক্ষে কৌণিক ভরবেগের মাধ্যমে।',
    tone: 'border-emerald-300/70 dark:border-emerald-400/25',
    badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200',
  },
];

// Reusable scratch vectors to avoid per-frame allocations
const _upY = new THREE.Vector3(0, 1, 0);
const _tmpDir = new THREE.Vector3();
const _tmpStart = new THREE.Vector3();
const _tmpEnd = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpNormal = new THREE.Vector3();

// Map right-handed physics (x, y, z) -> Three.js Y-up (x, z, -y)
// Preserves right-handedness: e_x × e_y = (1,0,0) × (0,0,-1) = (0,1,0) = e_z (vertical UP).
function physToScene(x, y, z, out = new THREE.Vector3()) {
  return out.set(x, z, -y);
}

function fmtNum(val, decimals = 2) {
  const clean = Math.abs(val) < 1e-6 ? 0 : val;
  return toBengaliNumber(clean.toFixed(decimals));
}

function detectSoftwareGl() {
  if (typeof document === 'undefined') return false;
  try {
    const glCanvas = document.createElement('canvas');
    const gl =
      glCanvas.getContext('webgl2') ||
      glCanvas.getContext('webgl') ||
      glCanvas.getContext('experimental-webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const rendererStr = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
  } catch {
    return false;
  }
}

function disposeObject3D(root) {
  root.traverse((obj) => {
    if (obj.geometry) {
      obj.geometry.dispose();
    }
    const mat = obj.material;
    if (mat) {
      const list = Array.isArray(mat) ? mat : [mat];
      for (const m of list) {
        if (m.map) m.map.dispose();
        if (m.emissiveMap) m.emissiveMap.dispose();
        if (m.normalMap) m.normalMap.dispose();
        if (m.roughnessMap) m.roughnessMap.dispose();
        m.dispose();
      }
    }
  });
}

function createTextSprite(text, colorHex, bgHex, maxAniso = 4) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, maxAniso || 1);

  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.5, 0.56, 1);
  sprite.renderOrder = 10;
  sprite.userData = {
    canvas,
    ctx,
    texture,
    text,
    colorHex,
    bgHex,
  };

  updateTextSprite(sprite, text, colorHex, bgHex);
  return sprite;
}

function updateTextSprite(sprite, text, colorHex, bgHex) {
  const data = sprite.userData;
  if (
    data.renderedText === text &&
    data.renderedColor === colorHex &&
    data.renderedBg === bgHex
  ) {
    return;
  }
  const { canvas, ctx, texture } = data;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.font = '700 42px "Noto Sans Bengali", system-ui, -apple-system, sans-serif';
  const metrics = ctx.measureText(text);
  const padX = 24;
  const boxW = Math.min(canvas.width - 8, Math.max(76, metrics.width + padX * 2));
  const boxH = 66;
  const x = (canvas.width - boxW) / 2;
  const y = (canvas.height - boxH) / 2;
  const r = 18;

  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + boxW - r, y);
  ctx.quadraticCurveTo(x + boxW, y, x + boxW, y + r);
  ctx.lineTo(x + boxW, y + boxH - r);
  ctx.quadraticCurveTo(x + boxW, y + boxH, x + boxW - r, y + boxH);
  ctx.lineTo(x + r, y + boxH);
  ctx.quadraticCurveTo(x, y + boxH, x, y + boxH - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();

  ctx.fillStyle = bgHex;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = colorHex;
  ctx.stroke();

  ctx.fillStyle = colorHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2);

  texture.needsUpdate = true;
  data.renderedText = text;
  data.renderedColor = colorHex;
  data.renderedBg = bgHex;
}

// Multi-part 3D arrow (base cap + cylindrical shaft + machined collar + conical head)
function createArrow3D(colorHex, shaftRadius = 0.068, headRadius = 0.19, headLen = 0.5) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.34,
    metalness: 0.25,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.25,
    metalness: 0.85,
  });

  const baseCapGeo = new THREE.SphereGeometry(shaftRadius * 1.15, 16, 12);
  const baseCap = new THREE.Mesh(baseCapGeo, mat);
  baseCap.castShadow = true;

  const shaftGeo = new THREE.CylinderGeometry(shaftRadius, shaftRadius, 1, 18);
  shaftGeo.translate(0, 0.5, 0);
  const shaft = new THREE.Mesh(shaftGeo, mat);
  shaft.castShadow = true;

  const collarGeo = new THREE.CylinderGeometry(shaftRadius * 1.42, shaftRadius * 1.42, 0.09, 18);
  const collar = new THREE.Mesh(collarGeo, collarMat);
  collar.castShadow = true;

  const headGeo = new THREE.ConeGeometry(headRadius, headLen, 22);
  headGeo.translate(0, headLen * 0.5, 0);
  const head = new THREE.Mesh(headGeo, mat);
  head.castShadow = true;

  group.add(baseCap, shaft, collar, head);
  group.userData = { mat, collarMat, shaft, collar, head, baseCap, headLen };
  return group;
}

function setArrow3D(arrow, start, end, colorHex) {
  const { mat, shaft, collar, head, headLen } = arrow.userData;
  if (colorHex !== undefined) {
    mat.color.setHex(colorHex);
  }
  _tmpDir.subVectors(end, start);
  const totalLen = _tmpDir.length();
  if (totalLen < 0.04) {
    arrow.visible = false;
    return;
  }
  arrow.visible = true;
  arrow.position.copy(start);
  _tmpDir.normalize();
  _tmpQuat.setFromUnitVectors(_upY, _tmpDir);
  arrow.quaternion.copy(_tmpQuat);

  const effHead = Math.min(headLen, totalLen * 0.48);
  const shaftLen = Math.max(0.02, totalLen - effHead);
  shaft.scale.set(1, shaftLen, 1);
  collar.position.set(0, shaftLen, 0);
  head.position.set(0, shaftLen, 0);
  const headScale = effHead / headLen;
  head.scale.set(headScale, headScale, headScale);
}

// Multi-part 3D metallic right-hand screw (core + helical thread + chamfered head + cross slot + pointed tip)
function createScrew3D() {
  const group = new THREE.Group();

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.24,
    metalness: 0.88,
  });
  const threadMat = new THREE.MeshStandardMaterial({
    color: 0x7c3aed,
    roughness: 0.28,
    metalness: 0.72,
  });
  const headAccentMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.3,
    metalness: 0.82,
  });
  const slotMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.7,
    metalness: 0.2,
  });

  // Tapered bottom tip
  const tipGeo = new THREE.ConeGeometry(0.11, 0.28, 16);
  tipGeo.rotateX(Math.PI);
  tipGeo.translate(0, -0.14, 0);
  const tip = new THREE.Mesh(tipGeo, steelMat);
  tip.castShadow = true;

  // Inner cylindrical shank
  const coreGeo = new THREE.CylinderGeometry(0.11, 0.11, 1.18, 18);
  coreGeo.translate(0, 0.59, 0);
  const core = new THREE.Mesh(coreGeo, steelMat);
  core.castShadow = true;

  // Helical thread coil along Y axis
  const helixPts = [];
  const turns = 5.5;
  const steps = 110;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = t * turns * Math.PI * 2;
    const r = 0.145;
    helixPts.push(new THREE.Vector3(Math.cos(angle) * r, t * 1.12, Math.sin(angle) * r));
  }
  const helixCurve = new THREE.CatmullRomCurve3(helixPts);
  const helixGeo = new THREE.TubeGeometry(helixCurve, 120, 0.036, 8, false);
  const helix = new THREE.Mesh(helixGeo, threadMat);
  helix.castShadow = true;

  // Washer flange beneath head
  const flangeGeo = new THREE.CylinderGeometry(0.32, 0.34, 0.07, 24);
  flangeGeo.translate(0, 1.2, 0);
  const flange = new THREE.Mesh(flangeGeo, steelMat);
  flange.castShadow = true;

  // Beveled cylindrical screw head
  const headGeo = new THREE.CylinderGeometry(0.28, 0.31, 0.22, 24);
  headGeo.translate(0, 1.34, 0);
  const head = new THREE.Mesh(headGeo, headAccentMat);
  head.castShadow = true;

  // Phillips cross slot detail on top so rotation is unmistakably visible
  const slot1 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.04, 0.07), slotMat);
  slot1.position.set(0, 1.45, 0);
  const slot2 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.04, 0.38), slotMat);
  slot2.position.set(0, 1.45, 0);

  // Subtle brass pointer bar so user can track angular rotation clearly
  const pointerMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.3,
    metalness: 0.6,
  });
  const pointer = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.055, 0.06), pointerMat);
  pointer.position.set(0.2, 1.34, 0);

  group.add(tip, core, helix, flange, head, slot1, slot2, pointer);
  group.userData = { threadMat, headAccentMat };
  return group;
}

// Multi-part curved arc sweep arrow (used for screw-rule rotation & torque bolt ring)
function createArcArrow3D(colorHex, radius, startAngle, arcSpan, tubeRadius = 0.048, cw = false) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.32,
    metalness: 0.3,
    transparent: true,
    opacity: 0.94,
  });

  const safeSpan = Math.max(0.25, Math.abs(arcSpan));
  const dirSign = cw ? -1 : 1;
  const pts = [];
  const segs = 36;
  for (let i = 0; i <= segs; i++) {
    const a = startAngle + dirSign * (i / segs) * safeSpan;
    // In Three.js Y-up, CCW from +X toward +Y (physics) moves along -Z
    pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, -Math.sin(a) * radius));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const tubeGeo = new THREE.TubeGeometry(curve, 36, tubeRadius, 10, false);
  const tube = new THREE.Mesh(tubeGeo, mat);
  group.add(tube);

  const endPt = pts[pts.length - 1];
  const prevPt = pts[pts.length - 2];
  const tangent = new THREE.Vector3().subVectors(endPt, prevPt).normalize();
  const coneGeo = new THREE.ConeGeometry(tubeRadius * 2.9, tubeRadius * 6.5, 16);
  const cone = new THREE.Mesh(coneGeo, mat);
  cone.position.copy(endPt);
  cone.quaternion.setFromUnitVectors(_upY, tangent);
  group.add(cone);

  return group;
}

// Build hexagonal bolt shape for ExtrudeGeometry
function createHexShape(radius) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const x = Math.cos(a) * radius;
    const y = Math.sin(a) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

// Multi-part realistic 3D wrench & pivot bolt assembly (Mode B)
function createTorqueAssembly() {
  const root = new THREE.Group();

  const plateMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.55,
    metalness: 0.65,
  });
  const boltMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.28,
    metalness: 0.85,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.24,
    metalness: 0.9,
  });
  const gripMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.55,
    metalness: 0.15,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.35,
    metalness: 0.82,
  });

  // Base circular mounting flange lying flat on XY plane
  const plateGeo = new THREE.CylinderGeometry(1.18, 1.26, 0.16, 32);
  plateGeo.translate(0, -0.08, 0);
  const plate = new THREE.Mesh(plateGeo, plateMat);
  plate.receiveShadow = true;
  plate.castShadow = true;
  root.add(plate);

  // 4 decorative corner fasteners on the mounting plate
  const miniBoltGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.08, 6);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const mb = new THREE.Mesh(miniBoltGeo, steelMat);
    mb.position.set(Math.cos(a) * 0.9, 0.04, Math.sin(a) * 0.9);
    mb.castShadow = true;
    root.add(mb);
  }

  // Washer under central hex bolt
  const washerGeo = new THREE.CylinderGeometry(0.62, 0.64, 0.09, 28);
  washerGeo.translate(0, 0.045, 0);
  const washer = new THREE.Mesh(washerGeo, steelMat);
  washer.castShadow = true;
  root.add(washer);

  // Central beveled hexagonal bolt head (rotates gently to show torque!)
  const hexGroup = new THREE.Group();
  const hexGeo = new THREE.ExtrudeGeometry(createHexShape(0.45), {
    depth: 0.32,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  hexGeo.rotateX(-Math.PI / 2);
  hexGeo.translate(0, 0.09, 0);
  const hexMesh = new THREE.Mesh(hexGeo, boltMat);
  hexMesh.castShadow = true;
  hexGroup.add(hexMesh);

  // Top bolt cap marker line so bolt spin is crisp and clear
  const markBar = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.04, 0.09), darkMetalMat);
  markBar.position.set(0, 0.45, 0);
  hexGroup.add(markBar);
  root.add(hexGroup);

  // Wrench jaw collar + bar group (scales dynamically in length along +X)
  const wrenchGroup = new THREE.Group();
  const jawGeo = new THREE.TorusGeometry(0.54, 0.14, 14, 24);
  jawGeo.rotateX(Math.PI / 2);
  jawGeo.translate(0, 0.24, 0);
  const jaw = new THREE.Mesh(jawGeo, steelMat);
  jaw.castShadow = true;
  wrenchGroup.add(jaw);

  // Tapered main steel lever bar (unit length 1.0 along +X from x = 0.5 to 1.5, scaled via barScaleGroup)
  const barMeshGeo = new THREE.BoxGeometry(1, 0.15, 0.36);
  barMeshGeo.translate(0.5, 0.24, 0);
  const barMesh = new THREE.Mesh(barMeshGeo, steelMat);
  barMesh.castShadow = true;

  // Recessed central groove on wrench shaft for realism
  const grooveGeo = new THREE.BoxGeometry(0.76, 0.17, 0.13);
  grooveGeo.translate(0.48, 0.24, 0);
  const grooveMesh = new THREE.Mesh(grooveGeo, darkMetalMat);

  const barScaleGroup = new THREE.Group();
  barScaleGroup.position.set(0.46, 0, 0);
  barScaleGroup.add(barMesh, grooveMesh);
  wrenchGroup.add(barScaleGroup);

  // Ergonomic handle sleeve + end ring positioned at wrench tip
  const handleGroup = new THREE.Group();
  const gripGeo = new THREE.CylinderGeometry(0.2, 0.22, 0.85, 18);
  gripGeo.rotateZ(Math.PI / 2);
  gripGeo.translate(-0.42, 0.24, 0);
  const grip = new THREE.Mesh(gripGeo, gripMat);
  grip.castShadow = true;

  const endCapGeo = new THREE.SphereGeometry(0.21, 16, 12);
  endCapGeo.scale(0.85, 0.9, 1.05);
  endCapGeo.translate(0, 0.24, 0);
  const endCap = new THREE.Mesh(endCapGeo, darkMetalMat);
  endCap.castShadow = true;

  const pinGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.42, 16);
  pinGeo.translate(0, 0.25, 0);
  const pin = new THREE.Mesh(pinGeo, boltMat);
  pin.castShadow = true;

  handleGroup.add(grip, endCap, pin);
  wrenchGroup.add(handleGroup);

  root.add(wrenchGroup);

  // Torque arrow & rotating directional ring container
  const torqueRingGroup = new THREE.Group();
  torqueRingGroup.position.set(0, 0.78, 0);
  root.add(torqueRingGroup);

  return {
    root,
    hexGroup,
    wrenchGroup,
    barScaleGroup,
    handleGroup,
    torqueRingGroup,
    plateMat,
  };
}

function setWrenchLength(assembly, visualR) {
  const safeR = Math.max(1.5, visualR);
  assembly.barScaleGroup.scale.set(Math.max(0.55, safeR - 0.56), 1, 1);
  assembly.handleGroup.position.set(safeR, 0, 0);
}

// Compute cross product vectors in physics coordinates (x, y, z)
function computeCrossState(state) {
  if (state.mode === 'cross') {
    let ax = 0;
    let ay = 0;
    let az = 0;
    let bx = 0;
    let by = 0;
    let bz = 0;
    let thetaDeg = state.thetaDeg;

    if (state.inputMode === 'polar') {
      const th = state.thetaDeg * DEG2RAD;
      ax = state.magA;
      ay = 0;
      az = 0;
      bx = state.magB * Math.cos(th);
      by = state.magB * Math.sin(th);
      bz = 0;
    } else {
      ax = state.ax;
      ay = state.ay;
      az = state.az;
      bx = state.bx;
      by = state.by;
      bz = state.bz;
    }

    const magA = Math.hypot(ax, ay, az);
    const magB = Math.hypot(bx, by, bz);

    let cx = ay * bz - az * by;
    let cy = az * bx - ax * bz;
    let cz = ax * by - ay * bx;

    if (state.order === 'BA') {
      cx = -cx;
      cy = -cy;
      cz = -cz;
    }

    const magC = Math.hypot(cx, cy, cz);
    const dot = ax * bx + ay * by + az * bz;
    if (state.inputMode === 'components') {
      if (magA > 1e-6 && magB > 1e-6) {
        const cosT = Math.max(-1, Math.min(1, dot / (magA * magB)));
        thetaDeg = Math.acos(cosT) * RAD2DEG;
      } else {
        thetaDeg = 0;
      }
    }

    const nx = magC > 1e-6 ? cx / magC : 0;
    const ny = magC > 1e-6 ? cy / magC : 0;
    const nz = magC > 1e-6 ? cz / magC : state.order === 'AB' ? 1 : -1;

    return {
      ax,
      ay,
      az,
      bx,
      by,
      bz,
      cx,
      cy,
      cz,
      magA,
      magB,
      magC,
      areaPara: magC,
      areaTri: magC * 0.5,
      thetaDeg,
      nx,
      ny,
      nz,
    };
  }

  // Mode B: Torque τ = r × F
  const th = state.forceAngle * DEG2RAD;
  const rPerp = state.leverR * Math.sin(th);
  const magTau = state.leverR * state.forceF * Math.sin(th);
  const sign = state.torqueSense === 'ccw' ? 1 : -1;
  return {
    r: state.leverR,
    f: state.forceF,
    thetaDeg: state.forceAngle,
    rPerp,
    magTau,
    signedTau: magTau * sign,
    sign,
  };
}

// ---------- Main Component ----------
export function CrossProduct3DLab({ activeTab = 'simulation' }) {
  const { awardQuizXp } = useProgress();

  // Lab mode & parameters
  const [mode, setMode] = useState('cross'); // 'cross' | 'torque'
  const [inputMode, setInputMode] = useState('polar'); // 'polar' | 'components'
  const [order, setOrder] = useState('AB'); // 'AB' | 'BA'
  const [shapeMode, setShapeMode] = useState('parallelogram'); // 'parallelogram' | 'triangle'

  // Polar defaults deliberately do NOT solve the mini challenge (|A|=5, |B|=6, area=15)
  const [magA, setMagA] = useState(4);
  const [magB, setMagB] = useState(5);
  const [thetaDeg, setThetaDeg] = useState(60);

  // Full 3D component defaults
  const [ax, setAx] = useState(3);
  const [ay, setAy] = useState(0);
  const [az, setAz] = useState(1);
  const [bx, setBx] = useState(1);
  const [by, setBy] = useState(3.5);
  const [bz, setBz] = useState(0);

  // Mode B: Torque defaults
  const [leverR, setLeverR] = useState(1.2);
  const [forceF, setForceF] = useState(45);
  const [forceAngle, setForceAngle] = useState(90);
  const [torqueSense, setTorqueSense] = useState('ccw'); // 'ccw' (+Z) | 'cw' (-Z)

  // UI & WebGL states
  const [isDark, setIsDark] = useState(() =>
    typeof document !== 'undefined'
      ? document.documentElement.classList.contains('dark')
      : false
  );
  const [webglError, setWebglError] = useState(null);
  const [activePreset, setActivePreset] = useState('iso');
  const [screwPlaying, setScrewPlaying] = useState(false);

  // Challenge state (awards +20 XP once via awardQuizXp)
  const [challengeSolved, setChallengeSolved] = useState(false);
  const challengeAwardedRef = useRef(false);

  const labData = useMemo(
    () =>
      computeCrossState({
        mode,
        inputMode,
        order,
        magA,
        magB,
        thetaDeg,
        ax,
        ay,
        az,
        bx,
        by,
        bz,
        leverR,
        forceF,
        forceAngle,
        torqueSense,
      }),
    [
      mode,
      inputMode,
      order,
      magA,
      magB,
      thetaDeg,
      ax,
      ay,
      az,
      bx,
      by,
      bz,
      leverR,
      forceF,
      forceAngle,
      torqueSense,
    ]
  );

  // Evaluate Mini Lab Challenge
  useEffect(() => {
    if (challengeAwardedRef.current) return;
    if (
      mode === 'cross' &&
      inputMode === 'polar' &&
      Math.abs(magA - 5) < 0.05 &&
      Math.abs(magB - 6) < 0.05 &&
      Math.abs(labData.areaPara - 15) <= 0.35
    ) {
      challengeAwardedRef.current = true;
      setChallengeSolved(true);
      if (typeof awardQuizXp === 'function') {
        awardQuizXp();
      }
    }
  }, [mode, inputMode, magA, magB, labData.areaPara, awardQuizXp]);

  // Keep refs synced for Three.js mount loop
  const mountRef = useRef(null);
  const stateRef = useRef(null);
  const sceneApiRef = useRef(null);

  stateRef.current = {
    mode,
    inputMode,
    order,
    shapeMode,
    isDark,
    labData,
    torqueSense,
  };

  // Watch html.dark class dynamically
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const checkDark = () => setIsDark(document.documentElement.classList.contains('dark'));
    checkDark();
    const observer = new MutationObserver(checkDark);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    return () => observer.disconnect();
  }, []);

  // Trigger camera glide
  const handleCameraPreset = useCallback((key) => {
    const preset = CAMERA_PRESETS[key];
    if (!preset) return;
    setActivePreset(key === 'reset' ? 'iso' : key);
    sceneApiRef.current?.goToPreset(preset);
  }, []);

  // Trigger screw-rule animation
  const handlePlayScrew = useCallback(() => {
    setMode('cross');
    setScrewPlaying(true);
    sceneApiRef.current?.triggerScrewAnim();
  }, []);

  // Load challenge starting values (sets |A|=5, |B|=6, θ=60° so user must solve for 30° or 150°)
  const handleLoadChallenge = useCallback(() => {
    setMode('cross');
    setInputMode('polar');
    setOrder('AB');
    setShapeMode('parallelogram');
    setMagA(5);
    setMagB(6);
    setThetaDeg(60);
  }, []);

  // Mount pure Three.js WebGL scene once when simulation tab is mounted
  useEffect(() => {
    if (activeTab !== 'simulation') return undefined;
    const container = mountRef.current;
    if (!container) return undefined;

    const isSoftwareGl = detectSoftwareGl();

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('এই ডিভাইসে থ্রিডি গ্রাফিক্স চালু করা যায়নি।');
      return undefined;
    }

    setWebglError(null);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const initW = Math.max(280, container.clientWidth || 640);
    const initH = Math.max(240, container.clientHeight || 340);
    renderer.setSize(initW, initH);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const maxAniso = renderer.capabilities.getMaxAnisotropy?.() || 4;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(stateRef.current.isDark ? 0x0b1220 : 0xeef5fc);
    scene.fog = new THREE.Fog(scene.background.getHex(), 18, 36);

    // Environment map via PMREMGenerator + RoomEnvironment for crisp metals
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(40, initW / initH, 0.1, 80);
    camera.position.set(...CAMERA_PRESETS.iso.position);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.iso.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.enablePan = true;
    controls.minDistance = 3.2;
    controls.maxDistance = 24;
    controls.maxPolarAngle = Math.PI * 0.92;
    controls.update();

    // Lighting rig
    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x334155, 1.0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.0);
    keyLight.position.set(8, 12, 9);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 30;
      const d = 8.5;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.65);
    rimLight.position.set(-7, 5, -8);
    scene.add(rimLight);

    // Ground disc (matte subtle surface to anchor shadows without fighting grid)
    const floorGeo = new THREE.CircleGeometry(10.5, 48);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xe2ecf7,
      roughness: 0.94,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: 2,
      polygonOffsetUnits: 2,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.y = -0.025;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // Dynamic GridHolder (rebuilt lightly on theme change)
    let gridHelper = new THREE.GridHelper(12, 12, 0x94a3b8, 0xcbd5e1);
    gridHelper.position.y = 0;
    scene.add(gridHelper);

    // Shared 3D Physics Axes (+X right, +Y back/-Z, +Z up/+Y)
    const axesGroup = new THREE.Group();
    const axisX = createArrow3D(0xef4444, 0.024, 0.09, 0.28);
    setArrow3D(axisX, physToScene(-5.0, 0, 0), physToScene(5.6, 0, 0));
    const axisY = createArrow3D(0x10b981, 0.024, 0.09, 0.28);
    setArrow3D(axisY, physToScene(0, -5.0, 0), physToScene(0, 5.6, 0));
    const axisZ = createArrow3D(0x6366f1, 0.024, 0.09, 0.28);
    setArrow3D(axisZ, physToScene(0, 0, -4.6), physToScene(0, 0, 5.4));
    axesGroup.add(axisX, axisY, axisZ);

    const lblX = createTextSprite('+X', '#dc2626', 'rgba(255,255,255,0.9)', maxAniso);
    physToScene(6.15, 0, 0, lblX.position);
    lblX.scale.set(0.92, 0.36, 1);

    const lblY = createTextSprite('+Y', '#059669', 'rgba(255,255,255,0.9)', maxAniso);
    physToScene(0, 6.15, 0, lblY.position);
    lblY.scale.set(0.92, 0.36, 1);

    const lblZ = createTextSprite('+Z', '#4f46e5', 'rgba(255,255,255,0.9)', maxAniso);
    physToScene(0, 0, 5.85, lblZ.position);
    lblZ.scale.set(0.92, 0.36, 1);

    const lblO = createTextSprite('O', '#334155', 'rgba(255,255,255,0.88)', maxAniso);
    physToScene(-0.45, -0.45, 0.15, lblO.position);
    lblO.scale.set(0.66, 0.3, 1);

    axesGroup.add(lblX, lblY, lblZ, lblO);
    scene.add(axesGroup);

    // ----- Mode A Group (Cross Product) -----
    const modeAGroup = new THREE.Group();
    scene.add(modeAGroup);

    const arrowA = createArrow3D(0x0284c7, 0.072, 0.2, 0.52);
    const arrowB = createArrow3D(0x059669, 0.072, 0.2, 0.52);
    const arrowC = createArrow3D(0x7c3aed, 0.088, 0.24, 0.58);
    modeAGroup.add(arrowA, arrowB, arrowC);

    const lblA = createTextSprite('A', '#0369a1', 'rgba(255,255,255,0.94)', maxAniso);
    lblA.scale.set(1.05, 0.42, 1);
    const lblB = createTextSprite('B', '#047857', 'rgba(255,255,255,0.94)', maxAniso);
    lblB.scale.set(1.05, 0.42, 1);
    const lblC = createTextSprite('A × B', '#6d28d9', 'rgba(255,255,255,0.94)', maxAniso);
    lblC.scale.set(1.52, 0.46, 1);
    modeAGroup.add(lblA, lblB, lblC);

    // Parallelogram / Triangle dynamic shaded mesh
    const areaGeo = new THREE.BufferGeometry();
    const areaVerts = new Float32Array(6 * 3); // up to 2 triangles
    areaGeo.setAttribute('position', new THREE.BufferAttribute(areaVerts, 3));
    const areaMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.4,
      metalness: 0.1,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const areaMesh = new THREE.Mesh(areaGeo, areaMat);
    areaMesh.renderOrder = 1;
    modeAGroup.add(areaMesh);

    // Parallelogram dashed edges + diagonal highlight
    const edgeGeo = new THREE.BufferGeometry();
    edgeGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(4 * 3), 3));
    const edgeMat = new THREE.LineDashedMaterial({
      color: 0x0284c7,
      dashSize: 0.22,
      gapSize: 0.14,
      transparent: true,
      opacity: 0.85,
    });
    const edgeLines = new THREE.LineSegments(edgeGeo, edgeMat);
    modeAGroup.add(edgeLines);

    const diagGeo = new THREE.BufferGeometry();
    diagGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(2 * 3), 3));
    const diagMat = new THREE.LineBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.95 });
    const diagLine = new THREE.Line(diagGeo, diagMat);
    modeAGroup.add(diagLine);

    // Angle θ arc between A and B
    const angleArcGeo = new THREE.BufferGeometry();
    const ARC_SEGS = 32;
    angleArcGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array((ARC_SEGS + 1) * 3), 3)
    );
    const angleArcMat = new THREE.LineBasicMaterial({ color: 0xf59e0b });
    const angleArcLine = new THREE.Line(angleArcGeo, angleArcMat);
    modeAGroup.add(angleArcLine);

    // 3D Screw-Rule animated group (aligned along unit normal n̂)
    const screwAnchor = new THREE.Group();
    const screwModel = createScrew3D();
    const screwSpinGroup = new THREE.Group();
    screwSpinGroup.add(screwModel);
    screwAnchor.add(screwSpinGroup);

    let screwSweepArc = createArcArrow3D(0x7c3aed, 1.35, 0.2, 1.75, 0.045, false);
    const screwArcHolder = new THREE.Group();
    screwArcHolder.position.set(0, 0.22, 0);
    screwArcHolder.add(screwSweepArc);
    screwAnchor.add(screwArcHolder);

    screwAnchor.visible = false;
    modeAGroup.add(screwAnchor);

    // ----- Mode B Group (Torque Wrench) -----
    const modeBGroup = new THREE.Group();
    modeBGroup.visible = false;
    scene.add(modeBGroup);

    const torqueAssembly = createTorqueAssembly();
    modeBGroup.add(torqueAssembly.root);

    const arrowR = createArrow3D(0x0284c7, 0.046, 0.14, 0.36);
    const arrowF = createArrow3D(0xea580c, 0.078, 0.22, 0.56);
    const arrowTau = createArrow3D(0x7c3aed, 0.088, 0.24, 0.58);
    modeBGroup.add(arrowR, arrowF, arrowTau);

    // Torque rotating indicator ring (rebuilt only when sign changes)
    let currentRingSign = 1;
    let torqueArcMesh = createArcArrow3D(0x7c3aed, 1.1, 0, Math.PI * 1.45, 0.052, false);
    torqueAssembly.torqueRingGroup.add(torqueArcMesh);

    // Dashed perpendicular lever arm r⊥ = r sinθ & line of action of F
    const rPerpGeo = new THREE.BufferGeometry();
    rPerpGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(2 * 3), 3));
    const rPerpMat = new THREE.LineDashedMaterial({
      color: 0x10b981,
      dashSize: 0.2,
      gapSize: 0.12,
    });
    const rPerpLine = new THREE.Line(rPerpGeo, rPerpMat);
    modeBGroup.add(rPerpLine);

    const actionGeo = new THREE.BufferGeometry();
    actionGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(2 * 3), 3));
    const actionMat = new THREE.LineDashedMaterial({
      color: 0xf97316,
      dashSize: 0.16,
      gapSize: 0.14,
      transparent: true,
      opacity: 0.65,
    });
    const actionLine = new THREE.Line(actionGeo, actionMat);
    modeBGroup.add(actionLine);

    // Right-angle marker at foot of perpendicular r⊥
    const rightAngleGeo = new THREE.BufferGeometry();
    rightAngleGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 3), 3));
    const rightAngleMat = new THREE.LineBasicMaterial({ color: 0x10b981 });
    const rightAngleLine = new THREE.Line(rightAngleGeo, rightAngleMat);
    modeBGroup.add(rightAngleLine);

    const lblR = createTextSprite('r', '#0369a1', 'rgba(255,255,255,0.94)', maxAniso);
    lblR.scale.set(0.85, 0.38, 1);
    const lblF = createTextSprite('F', '#c2410c', 'rgba(255,255,255,0.94)', maxAniso);
    lblF.scale.set(0.85, 0.38, 1);
    const lblTau = createTextSprite('τ', '#6d28d9', 'rgba(255,255,255,0.94)', maxAniso);
    lblTau.scale.set(0.95, 0.4, 1);
    const lblRPerp = createTextSprite('r⊥', '#047857', 'rgba(255,255,255,0.92)', maxAniso);
    lblRPerp.scale.set(0.95, 0.38, 1);
    modeBGroup.add(lblR, lblF, lblTau, lblRPerp);

    // Helper: update theme colors dynamically
    let lastThemeDark = null;
    const applyTheme = (dark) => {
      if (lastThemeDark === dark) return;
      lastThemeDark = dark;

      const bgHex = dark ? 0x0b1220 : 0xeef5fc;
      scene.background.setHex(bgHex);
      scene.fog.color.setHex(bgHex);

      floorMat.color.setHex(dark ? 0x111a2e : 0xe3eef9);
      hemiLight.color.setHex(dark ? 0xdbeafe : 0xffffff);
      hemiLight.groundColor.setHex(dark ? 0x0f172a : 0x64748b);
      hemiLight.intensity = dark ? 0.95 : 1.05;
      keyLight.intensity = dark ? 2.15 : 1.95;

      // Recreate GridHelper for crisp Light/Dark lines
      scene.remove(gridHelper);
      gridHelper.geometry.dispose();
      gridHelper.material.dispose();
      gridHelper = new THREE.GridHelper(
        12,
        12,
        dark ? 0x334155 : 0x94a3b8,
        dark ? 0x1e293b : 0xcbd5e1
      );
      gridHelper.position.y = 0;
      scene.add(gridHelper);

      const chipBg = dark ? 'rgba(15,23,42,0.9)' : 'rgba(255,255,255,0.94)';
      updateTextSprite(lblX, '+X', dark ? '#f87171' : '#dc2626', chipBg);
      updateTextSprite(lblY, '+Y', dark ? '#34d399' : '#059669', chipBg);
      updateTextSprite(lblZ, '+Z', dark ? '#818cf8' : '#4f46e5', chipBg);
      updateTextSprite(lblO, 'O', dark ? '#e2e8f0' : '#334155', chipBg);
      updateTextSprite(lblA, 'A', dark ? '#38bdf8' : '#0369a1', chipBg);
      updateTextSprite(lblB, 'B', dark ? '#34d399' : '#047857', chipBg);
      updateTextSprite(lblR, 'r', dark ? '#38bdf8' : '#0369a1', chipBg);
      updateTextSprite(lblF, 'F', dark ? '#fb923c' : '#c2410c', chipBg);
      updateTextSprite(lblRPerp, 'r⊥', dark ? '#34d399' : '#047857', chipBg);
    };

    // Camera transition state
    let camGoalPos = null;
    let camGoalTarget = null;

    // Screw animation state
    let screwAnimActive = false;
    let screwProgress = 0;
    let lastArcOrder = null;

    // Scene sync function called whenever state changes
    const syncGeometry = () => {
      const st = stateRef.current;
      applyTheme(st.isDark);
      const chipBg = st.isDark ? 'rgba(15,23,42,0.92)' : 'rgba(255,255,255,0.94)';

      if (st.mode === 'cross') {
        modeAGroup.visible = true;
        modeBGroup.visible = false;

        const d = st.labData;
        const vScale = st.inputMode === 'polar' ? 0.48 : 0.78;
        const aEnd = physToScene(d.ax * vScale, d.ay * vScale, d.az * vScale, _tmpStart);
        const bEnd = physToScene(d.bx * vScale, d.by * vScale, d.bz * vScale, _tmpEnd);
        const origin = new THREE.Vector3(0, 0, 0);

        setArrow3D(arrowA, origin, aEnd, st.isDark ? 0x38bdf8 : 0x0284c7);
        setArrow3D(arrowB, origin, bEnd, st.isDark ? 0x34d399 : 0x059669);

        // Label offsets slightly past arrowheads
        lblA.visible = d.magA > 0.1;
        lblA.position.copy(aEnd).add(aEnd.clone().normalize().multiplyScalar(0.55));
        lblB.visible = d.magB > 0.1;
        lblB.position.copy(bEnd).add(bEnd.clone().normalize().multiplyScalar(0.55));

        // C visual length scaled gracefully so both small and huge values stay inside frame
        const cVisualLen =
          d.magC < 0.05 ? 0 : Math.min(4.75, 0.5 + Math.pow(d.magC, 0.62) * 0.45);
        const cEnd = physToScene(
          d.nx * cVisualLen,
          d.ny * cVisualLen,
          d.nz * cVisualLen,
          new THREE.Vector3()
        );
        const cHex =
          st.order === 'AB'
            ? st.isDark
              ? 0xa78bfa
              : 0x7c3aed
            : st.isDark
            ? 0xfb7185
            : 0xe11d48;
        setArrow3D(arrowC, origin, cEnd, cHex);

        lblC.visible = d.magC >= 0.05;
        lblC.position.copy(cEnd).add(cEnd.clone().normalize().multiplyScalar(0.62));
        updateTextSprite(
          lblC,
          st.order === 'AB' ? 'A × B' : 'B × A',
          st.order === 'AB'
            ? st.isDark
              ? '#c4b5fd'
              : '#6d28d9'
            : st.isDark
            ? '#fda4af'
            : '#be123c',
          chipBg
        );

        // Parallelogram or Triangle plane with slight normal offset to avoid z-fighting
        const sumEnd = new THREE.Vector3().addVectors(aEnd, bEnd);
        const pOff = physToScene(d.nx * 0.025, d.ny * 0.025, d.nz * 0.025, new THREE.Vector3());
        const showArea = d.magC >= 0.05;
        areaMesh.visible = showArea;
        edgeLines.visible = showArea && st.shapeMode === 'parallelogram';
        diagLine.visible = showArea && st.shapeMode === 'triangle';

        if (showArea) {
          const pArr = areaGeo.attributes.position.array;
          const oX = pOff.x;
          const oY = pOff.y;
          const oZ = pOff.z;
          const aX = aEnd.x + oX;
          const aY = aEnd.y + oY;
          const aZ = aEnd.z + oZ;
          const bX = bEnd.x + oX;
          const bY = bEnd.y + oY;
          const bZ = bEnd.z + oZ;
          const sX = sumEnd.x + oX;
          const sY = sumEnd.y + oY;
          const sZ = sumEnd.z + oZ;

          // First triangle: O -> A -> B
          pArr[0] = oX; pArr[1] = oY; pArr[2] = oZ;
          pArr[3] = aX; pArr[4] = aY; pArr[5] = aZ;
          pArr[6] = bX; pArr[7] = bY; pArr[8] = bZ;

          if (st.shapeMode === 'parallelogram') {
            pArr[9] = aX; pArr[10] = aY; pArr[11] = aZ;
            pArr[12] = sX; pArr[13] = sY; pArr[14] = sZ;
            pArr[15] = bX; pArr[16] = bY; pArr[17] = bZ;
            areaGeo.setDrawRange(0, 6);
            areaMat.color.setHex(st.order === 'AB' ? 0x38bdf8 : 0xf43f5e);
            areaMat.opacity = st.isDark ? 0.3 : 0.28;
          } else {
            areaGeo.setDrawRange(0, 3);
            areaMat.color.setHex(0xf59e0b);
            areaMat.opacity = st.isDark ? 0.38 : 0.34;
          }
          areaGeo.attributes.position.needsUpdate = true;
          areaGeo.computeVertexNormals();

          // Parallelogram dashed sides
          const eArr = edgeGeo.attributes.position.array;
          eArr[0] = aX; eArr[1] = aY; eArr[2] = aZ;
          eArr[3] = sX; eArr[4] = sY; eArr[5] = sZ;
          eArr[6] = bX; eArr[7] = bY; eArr[8] = bZ;
          eArr[9] = sX; eArr[10] = sY; eArr[11] = sZ;
          edgeGeo.attributes.position.needsUpdate = true;
          edgeLines.computeLineDistances();

          // Highlighted diagonal in triangle mode
          const dArr = diagGeo.attributes.position.array;
          dArr[0] = aX; dArr[1] = aY; dArr[2] = aZ;
          dArr[3] = bX; dArr[4] = bY; dArr[5] = bZ;
          diagGeo.attributes.position.needsUpdate = true;
        }

        // Angle arc between A and B
        if (d.magA > 0.1 && d.magB > 0.1 && d.thetaDeg > 1) {
          angleArcLine.visible = true;
          const uA = aEnd.clone().normalize();
          const uB = bEnd.clone().normalize();
          const arcR = Math.min(1.3, Math.min(aEnd.length(), bEnd.length()) * 0.45);
          const arcArr = angleArcGeo.attributes.position.array;
          for (let i = 0; i <= ARC_SEGS; i++) {
            const t = i / ARC_SEGS;
            const p = new THREE.Vector3().lerpVectors(uA, uB, t).normalize().multiplyScalar(arcR);
            arcArr[i * 3] = p.x;
            arcArr[i * 3 + 1] = p.y + 0.025;
            arcArr[i * 3 + 2] = p.z;
          }
          angleArcGeo.attributes.position.needsUpdate = true;
        } else {
          angleArcLine.visible = false;
        }

        // Orient screw anchor along unit normal n̂ (positive for A×B, negative for B×A)
        _tmpNormal.set(d.nx, d.nz, -d.ny).normalize();
        screwAnchor.quaternion.setFromUnitVectors(_upY, _tmpNormal);
        screwModel.userData.threadMat.color.setHex(st.order === 'AB' ? 0x7c3aed : 0xe11d48);

        if (lastArcOrder !== st.order) {
          lastArcOrder = st.order;
          screwArcHolder.remove(screwSweepArc);
          disposeObject3D(screwSweepArc);
          // From the perspective of +_tmpNormal, A -> B is always CCW
          screwSweepArc = createArcArrow3D(
            st.order === 'AB' ? 0x7c3aed : 0xe11d48,
            1.32,
            0.25,
            1.8,
            0.046,
            false
          );
          screwArcHolder.add(screwSweepArc);
        }
      } else {
        // Mode B: Torque wrench & pivot bolt
        modeAGroup.visible = false;
        modeBGroup.visible = true;
        screwAnchor.visible = false;

        const d = st.labData;
        const visualR = 1.65 + ((d.r - 0.2) / 1.8) * 3.1; // maps 0.2..2.0m cleanly to 1.65..4.75 units
        setWrenchLength(torqueAssembly, visualR);

        // r vector along +X slightly above wrench bar
        const rStart = new THREE.Vector3(0, 0.42, 0);
        const rTip = new THREE.Vector3(visualR, 0.42, 0);
        setArrow3D(arrowR, rStart, rTip, st.isDark ? 0x38bdf8 : 0x0284c7);
        lblR.position.set(visualR * 0.48, 0.78, 0.22);

        // Applied Force F vector at wrench tip (angle θ from +X in XY plane)
        const fVisualLen = 1.05 + (d.f / 100) * 2.15;
        const th = d.thetaDeg * DEG2RAD;
        const fx = Math.cos(th) * fVisualLen;
        const fy = Math.sin(th) * fVisualLen * d.sign; // CCW pushes +Y, CW pushes -Y
        const fEnd = new THREE.Vector3(visualR + fx, 0.42, -fy);
        setArrow3D(arrowF, rTip, fEnd, st.isDark ? 0xfb923c : 0xea580c);
        lblF.position
          .copy(fEnd)
          .add(new THREE.Vector3(fx, 0, -fy).normalize().multiplyScalar(0.55));

        // Perpendicular lever arm r⊥ from origin O to line of action of F
        const dirF = new THREE.Vector3(fx, 0, -fy).normalize();
        const proj = new THREE.Vector3().copy(rTip).sub(rStart);
        proj.y = 0;
        const tFoot = -proj.dot(dirF);
        const foot = new THREE.Vector3(visualR + dirF.x * tFoot, 0.08, dirF.z * tFoot);

        const showPerp = d.magTau > 0.25 && Math.sin(th) > 0.05;
        rPerpLine.visible = showPerp;
        actionLine.visible = showPerp;
        rightAngleLine.visible = showPerp;
        lblRPerp.visible = showPerp;

        if (showPerp) {
          const rpArr = rPerpGeo.attributes.position.array;
          rpArr[0] = 0; rpArr[1] = 0.08; rpArr[2] = 0;
          rpArr[3] = foot.x; rpArr[4] = 0.08; rpArr[5] = foot.z;
          rPerpGeo.attributes.position.needsUpdate = true;
          rPerpLine.computeLineDistances();

          const acArr = actionGeo.attributes.position.array;
          const backPt = new THREE.Vector3(visualR - dirF.x * 3.4, 0.08, -dirF.z * 3.4);
          const fwdPt = new THREE.Vector3(visualR + dirF.x * 1.4, 0.08, dirF.z * 1.4);
          acArr[0] = backPt.x; acArr[1] = backPt.y; acArr[2] = backPt.z;
          acArr[3] = fwdPt.x; acArr[4] = fwdPt.y; acArr[5] = fwdPt.z;
          actionGeo.attributes.position.needsUpdate = true;
          actionLine.computeLineDistances();

          // Small right-angle square bracket at foot
          const uPerp = new THREE.Vector3(-foot.x, 0, -foot.z).normalize();
          const s = 0.28;
          const raArr = rightAngleGeo.attributes.position.array;
          const p1 = new THREE.Vector3().copy(foot).addScaledVector(uPerp, s);
          const p2 = new THREE.Vector3().copy(p1).addScaledVector(dirF, -tFoot >= 0 ? s : -s);
          const p3 = new THREE.Vector3().copy(foot).addScaledVector(dirF, -tFoot >= 0 ? s : -s);
          raArr[0] = p1.x; raArr[1] = 0.09; raArr[2] = p1.z;
          raArr[3] = p2.x; raArr[4] = 0.09; raArr[5] = p2.z;
          raArr[6] = p3.x; raArr[7] = 0.09; raArr[8] = p3.z;
          rightAngleGeo.attributes.position.needsUpdate = true;

          lblRPerp.position.set(foot.x * 0.52, 0.35, foot.z * 0.52);
        }

        // Torque vector τ along bolt axis (+Z up for CCW, -Z down for CW)
        const tauVisualLen =
          d.magTau < 0.25 ? 0 : Math.min(4.2, 0.65 + (d.magTau / 200) * 3.55);
        const tauColor =
          d.sign > 0
            ? st.isDark
              ? 0xa78bfa
              : 0x7c3aed
            : st.isDark
            ? 0xfb7185
            : 0xe11d48;
        setArrow3D(
          arrowTau,
          new THREE.Vector3(0, 0.42, 0),
          new THREE.Vector3(0, 0.42 + d.sign * tauVisualLen, 0),
          tauColor
        );
        lblTau.visible = d.magTau >= 0.25;
        lblTau.position.set(0, 0.42 + d.sign * (tauVisualLen + 0.52), 0);
        updateTextSprite(
          lblTau,
          d.sign > 0 ? '+τ (+Z)' : '−τ (−Z)',
          d.sign > 0
            ? st.isDark
              ? '#c4b5fd'
              : '#6d28d9'
            : st.isDark
            ? '#fda4af'
            : '#be123c',
          chipBg
        );

        // Rebuild torque rotating arc arrow only if direction flips
        if (currentRingSign !== d.sign) {
          currentRingSign = d.sign;
          torqueAssembly.torqueRingGroup.remove(torqueArcMesh);
          disposeObject3D(torqueArcMesh);
          torqueArcMesh = createArcArrow3D(
            tauColor,
            1.1,
            0,
            Math.PI * 1.45,
            0.052,
            d.sign < 0
          );
          torqueAssembly.torqueRingGroup.add(torqueArcMesh);
        }
        torqueAssembly.torqueRingGroup.visible = d.magTau >= 0.25;
      }
    };

    // Cancel camera glide when user grabs canvas
    const onControlStart = () => {
      camGoalPos = null;
      camGoalTarget = null;
    };
    controls.addEventListener('start', onControlStart);

    // Coalesced render loop (runs continuously during torque rotation, screw anim, or camera damping)
    let rafId = 0;
    let timeoutId = 0;
    let disposed = false;
    let prevTime = performance.now();

    const drawFrame = () => {
      if (disposed) return;
      rafId = 0;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;

      let needsMore = false;

      // Smooth damped camera preset transitions
      if (camGoalPos && camGoalTarget) {
        const lambda = 7.5;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, camGoalPos.x, lambda, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, camGoalPos.y, lambda, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, camGoalPos.z, lambda, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, camGoalTarget.x, lambda, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, camGoalTarget.y, lambda, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, camGoalTarget.z, lambda, dt);
        if (
          camera.position.distanceTo(camGoalPos) < 0.03 &&
          controls.target.distanceTo(camGoalTarget) < 0.03
        ) {
          camera.position.copy(camGoalPos);
          controls.target.copy(camGoalTarget);
          camGoalPos = null;
          camGoalTarget = null;
        } else {
          needsMore = true;
        }
      }

      // Screw rule animation (advances along +_tmpNormal and spins right-handed)
      if (screwAnimActive && stateRef.current.mode === 'cross') {
        screwAnchor.visible = true;
        screwProgress += dt / 2.6;
        if (screwProgress >= 1) {
          screwProgress = 1;
          screwAnimActive = false;
          setScrewPlaying(false);
        } else {
          needsMore = true;
        }
        const eased = 1 - Math.pow(1 - screwProgress, 3);
        const travel = 0.15 + eased * 1.65;
        screwSpinGroup.position.set(0, travel, 0);
        // Right-hand screw rule: looking down the arrow, CW tightens in, CCW advances out
        screwSpinGroup.rotation.y = eased * Math.PI * 4.5;
        screwArcHolder.rotation.y = eased * Math.PI * 1.4;
      }

      // Mode B continuous bolt & torque indicator rotation proportional to |τ|
      if (stateRef.current.mode === 'torque') {
        const d = stateRef.current.labData;
        if (d.magTau >= 0.25) {
          const speed = Math.min(3.4, 0.35 + (d.magTau / 140) * 2.5);
          torqueAssembly.torqueRingGroup.rotation.y += d.sign * speed * dt;
          torqueAssembly.hexGroup.rotation.y += d.sign * speed * 0.45 * dt;
          needsMore = true;
        }
      }

      const dampingChanged = controls.update();
      if (dampingChanged && !isSoftwareGl) {
        needsMore = true;
      }

      renderer.render(scene, camera);

      if (needsMore) {
        if (isSoftwareGl) {
          timeoutId = window.setTimeout(() => {
            if (!disposed && !rafId) rafId = window.requestAnimationFrame(drawFrame);
          }, 28);
        } else {
          rafId = window.requestAnimationFrame(drawFrame);
        }
      }
    };

    const requestRender = () => {
      if (disposed || rafId) return;
      rafId = window.requestAnimationFrame(drawFrame);
    };

    const onControlChange = () => requestRender();
    controls.addEventListener('change', onControlChange);

    // ResizeObserver for responsive container + StickyCanvasShell fullscreen toggle
    const handleResize = () => {
      if (disposed || !container) return;
      const w = Math.max(240, container.clientWidth || 640);
      const h = Math.max(220, container.clientHeight || 340);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);
    window.addEventListener('resize', handleResize);

    // Pre-warm shaders on hardware GL
    syncGeometry();
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    renderer.render(scene, camera);

    // Expose safe imperative hooks for React state/button events
    sceneApiRef.current = {
      sync: () => {
        syncGeometry();
        requestRender();
      },
      goToPreset: (preset) => {
        camGoalPos = new THREE.Vector3(...preset.position);
        camGoalTarget = new THREE.Vector3(...preset.target);
        requestRender();
      },
      triggerScrewAnim: () => {
        screwProgress = 0;
        screwAnimActive = true;
        screwAnchor.visible = true;
        syncGeometry();
        requestRender();
      },
    };

    // Start loop immediately if in torque mode
    if (stateRef.current.mode === 'torque') {
      requestRender();
    }

    return () => {
      disposed = true;
      sceneApiRef.current = null;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (timeoutId) window.clearTimeout(timeoutId);
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlChange);
      controls.dispose();

      disposeObject3D(scene);
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [activeTab]);

  // Re-sync 3D meshes whenever React state or theme changes
  useEffect(() => {
    sceneApiRef.current?.sync();
  }, [
    mode,
    inputMode,
    order,
    shapeMode,
    isDark,
    labData,
    torqueSense,
  ]);

  // ---------- Non-Simulation Tabs ----------
  if (activeTab === 'formula') {
    return <DerivationTab />;
  }
  if (activeTab === 'why') {
    return <WhyHowTab />;
  }
  if (activeTab === 'practical') {
    return (
      <PracticalTab
        isDark={isDark}
        currentTheta={mode === 'cross' ? labData.thetaDeg : forceAngle}
      />
    );
  }
  if (activeTab === 'application') {
    return <ApplicationTab />;
  }

  // ---------- Simulation Tab ----------
  const isCross = mode === 'cross';
  const orderLabel = order === 'AB' ? 'A × B' : 'B × A';

  const bannerReadouts = isCross
    ? [
        {
          label: `|${orderLabel}|`,
          value: fmtNum(labData.magC, 2),
          toneClass:
            order === 'AB'
              ? 'text-violet-700 dark:text-violet-300'
              : 'text-rose-700 dark:text-rose-300',
        },
        {
          label: 'সামান্তরিক ক্ষেত্রফল',
          value: fmtNum(labData.areaPara, 2),
          unit: 'বর্গ একক',
          toneClass: 'text-sky-700 dark:text-sky-300',
        },
        {
          label: 'ত্রিভুজ ক্ষেত্রফল',
          value: fmtNum(labData.areaTri, 2),
          unit: 'বর্গ একক',
          toneClass: 'text-amber-700 dark:text-amber-300',
        },
        {
          label: 'কোণ θ',
          value: fmtNum(labData.thetaDeg, 1),
          unit: '°',
          toneClass: 'text-emerald-700 dark:text-emerald-300',
        },
      ]
    : [
        {
          label: 'টর্ক |τ|',
          value: fmtNum(labData.magTau, 2),
          unit: 'N·m',
          toneClass:
            torqueSense === 'ccw'
              ? 'text-violet-700 dark:text-violet-300'
              : 'text-rose-700 dark:text-rose-300',
        },
        {
          label: 'কার্যকর বাহু r⊥',
          value: fmtNum(labData.rPerp, 2),
          unit: 'm',
          toneClass: 'text-emerald-700 dark:text-emerald-300',
        },
        {
          label: 'দিক',
          value:
            labData.magTau < 0.25
              ? 'শূন্য'
              : torqueSense === 'ccw'
              ? 'ঘড়ির বিপরীতে (+Z)'
              : 'ঘড়ির দিকে (−Z)',
          toneClass: 'text-sky-700 dark:text-sky-300',
        },
      ];

  const liveLatex = isCross
    ? inputMode === 'polar'
      ? `\\vec{${order === 'AB' ? 'A' : 'B'}} \\times \\vec{${
          order === 'AB' ? 'B' : 'A'
        }} = (${labData.magA.toFixed(1)})(${labData.magB.toFixed(1)})\\sin(${labData.thetaDeg.toFixed(
          0
        )}^\\circ)\\,${order === 'AB' ? '+\\hat{k}' : '-\\hat{k}'} = ${labData.magC.toFixed(
          2
        )}\\,${order === 'AB' ? '+\\hat{k}' : '-\\hat{k}'}`
      : `\\vec{C} = (${labData.cx.toFixed(2)})\\hat{i} + (${labData.cy.toFixed(
          2
        )})\\hat{j} + (${labData.cz.toFixed(2)})\\hat{k}, \\quad |\\vec{C}| = ${labData.magC.toFixed(
          2
        )}`
    : `\\tau = r F \\sin\\theta = (${leverR.toFixed(2)})(${forceF})\\sin(${forceAngle}^\\circ) = ${labData.magTau.toFixed(
        2
      )}\\text{ N}\\cdot\\text{m}\\;(${torqueSense === 'ccw' ? '+\\hat{k}' : '-\\hat{k}'})`;

  return (
    <div className="space-y-3 pb-4">
      <GuidedBanner
        title={isCross ? 'ভেক্টরের ত্রিমাত্রিক ক্রস গুণন' : 'টর্ক ও ঘূর্ণন বল ল্যাব'}
        text={
          isCross
            ? 'আঙুল বা মাউস দিয়ে ঘুরিয়ে ত্রিমাত্রিক দৃশ্য দেখুন। A × B ও B × A বদলে এবং স্ক্রু নিয়ম চালিয়ে অভিলম্ব দিকের পরিবর্তন লক্ষ্য করুন।'
            : 'রেঞ্চের দৈর্ঘ্য r, প্রযুক্ত বল F ও কোণ θ পরিবর্তন করে লম্ব দূরত্ব r⊥ এবং বোল্টের অক্ষে টর্ক τ-এর ঘূর্ণন দেখুন।'
        }
        readouts={bannerReadouts}
      />

      {/* Sticky 3D WebGL Viewport (no backdrop-blur overlays over the canvas!) */}
      <StickyCanvasShell title={isCross ? 'ত্রিমাত্রিক ক্রস গুণন মঞ্চ' : 'ত্রিমাত্রিক টর্ক রেঞ্চ'}>
        {webglError ? (
          <div className="flex h-[260px] items-center justify-center rounded-xl border border-rose-300/70 bg-rose-50 px-4 text-center text-sm font-semibold text-rose-800 dark:border-rose-500/30 dark:bg-rose-950/50 dark:text-rose-200 sm:h-[320px]">
            {webglError}
          </div>
        ) : (
          <div
            ref={mountRef}
            className="h-[270px] w-full touch-none overflow-hidden rounded-xl border border-slate-200/80 bg-slate-100 dark:border-slate-700/70 dark:bg-slate-950 sm:h-[340px]"
            aria-label="ত্রিমাত্রিক ভেক্টর ও টর্ক ওয়েবজিএল ক্যানভাস"
          />
        )}

        {/* Camera Preset Strip & Legend sitting cleanly below the canvas */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 px-0.5 pt-0.5">
          <div className="flex flex-wrap items-center gap-1">
            {Object.entries(CAMERA_PRESETS).map(([key, preset]) => {
              const isActive = key !== 'reset' && activePreset === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleCameraPreset(key)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold transition-colors ${
                    isActive
                      ? 'border-sky-500 bg-sky-600 text-white dark:border-sky-400 dark:bg-sky-500 dark:text-slate-950'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {key === 'reset' && <RotateCcw className="h-3 w-3" aria-hidden="true" />}
                  <span>{preset.label}</span>
                </button>
              );
            })}
          </div>

          {isCross && (
            <button
              type="button"
              onClick={handlePlayScrew}
              disabled={labData.magC < 0.05}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-xs transition-colors hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-violet-500 dark:text-slate-950 dark:hover:bg-violet-400"
            >
              <Play className="h-3 w-3 fill-current" aria-hidden="true" />
              <span>{screwPlaying ? 'স্ক্রু ঘুরছে...' : 'স্ক্রু নিয়ম চালান'}</span>
            </button>
          )}
        </div>

        {/* Minimal color legend */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
          {isCross ? (
            <>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-sky-500" /> ভেক্টর A
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> ভেক্টর B
              </span>
              <span className="inline-flex items-center gap-1">
                <span
                  className={`h-2.5 w-2.5 rounded-sm ${
                    order === 'AB' ? 'bg-violet-600' : 'bg-rose-500'
                  }`}
                />
                {orderLabel}
              </span>
              <span className="ml-auto text-[10px] text-slate-500 dark:text-slate-400">
                টেনে ঘোরান ও জুম করুন
              </span>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-sky-500" /> বাহু r
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-orange-500" /> বল F
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> লম্ব দূরত্ব r⊥
              </span>
              <span className="inline-flex items-center gap-1">
                <span
                  className={`h-2.5 w-2.5 rounded-sm ${
                    torqueSense === 'ccw' ? 'bg-violet-600' : 'bg-rose-500'
                  }`}
                />
                টর্ক τ
              </span>
            </>
          )}
        </div>
      </StickyCanvasShell>

      {/* Mode Switcher */}
      <div className="glass-card rounded-2xl p-2">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setMode('cross')}
            className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-bold transition-colors sm:text-sm ${
              isCross
                ? 'bg-sky-600 text-white shadow-sm dark:bg-sky-500 dark:text-slate-950'
                : 'bg-white/60 text-slate-700 hover:bg-white dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <Box className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>ক্রস গুণন ও ক্ষেত্রফল</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('torque')}
            className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-bold transition-colors sm:text-sm ${
              !isCross
                ? 'bg-violet-600 text-white shadow-sm dark:bg-violet-500 dark:text-slate-950'
                : 'bg-white/60 text-slate-700 hover:bg-white dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <Wrench className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>টর্ক ও ঘূর্ণন বল</span>
          </button>
        </div>
      </div>

      {/* Live Equation Box */}
      <div className="glass-card rounded-2xl p-3">
        <div className="mb-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
          লাইভ সমীকরণ ও দিক বিশ্লেষণ
        </div>
        <div className="overflow-x-auto rounded-xl bg-white/75 px-3 py-2 dark:bg-slate-900/70">
          <FormulaRenderer latex={liveLatex} display />
        </div>
        {isCross && inputMode === 'components' && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <span>
              একক অভিলম্ব n̂ = ({fmtNum(labData.nx, 2)}î, {fmtNum(labData.ny, 2)}ĵ,{' '}
              {fmtNum(labData.nz, 2)}k̂)
            </span>
            <span className="text-violet-700 dark:text-violet-300">
              θ = {fmtNum(labData.thetaDeg, 1)}°
            </span>
          </div>
        )}
      </div>

      {/* Controls Card */}
      {isCross ? (
        <div className="glass-card space-y-3 rounded-2xl p-3.5">
          <PracticalStepHeader
            step={1}
            title="ভেক্টর ও গুণনের ক্রম ঠিক করুন"
            hint="মান-কোণ অথবা i, j, k উপাংশ বেছে নিন"
          />

          {/* Input Mode & Order Toggles */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80">
              <button
                type="button"
                onClick={() => setInputMode('polar')}
                className={`flex-1 rounded-lg py-1.5 text-xs font-bold transition-colors ${
                  inputMode === 'polar'
                    ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-900 dark:text-sky-300'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                মান ও কোণ
              </button>
              <button
                type="button"
                onClick={() => setInputMode('components')}
                className={`flex-1 rounded-lg py-1.5 text-xs font-bold transition-colors ${
                  inputMode === 'components'
                    ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-900 dark:text-sky-300'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                i, j, k উপাংশ
              </button>
            </div>

            <div className="flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80">
              <button
                type="button"
                onClick={() => setOrder('AB')}
                className={`flex-1 rounded-lg py-1.5 text-xs font-bold transition-colors ${
                  order === 'AB'
                    ? 'bg-violet-600 text-white shadow-xs dark:bg-violet-500 dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                A × B (+Z)
              </button>
              <button
                type="button"
                onClick={() => setOrder('BA')}
                className={`flex-1 rounded-lg py-1.5 text-xs font-bold transition-colors ${
                  order === 'BA'
                    ? 'bg-rose-600 text-white shadow-xs dark:bg-rose-500 dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                B × A (−Z)
              </button>
            </div>

            <div className="flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80">
              <button
                type="button"
                onClick={() => setShapeMode('parallelogram')}
                className={`flex-1 rounded-lg py-1.5 text-xs font-bold transition-colors ${
                  shapeMode === 'parallelogram'
                    ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-900 dark:text-sky-300'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                সামান্তরিক
              </button>
              <button
                type="button"
                onClick={() => setShapeMode('triangle')}
                className={`flex-1 rounded-lg py-1.5 text-xs font-bold transition-colors ${
                  shapeMode === 'triangle'
                    ? 'bg-amber-500 text-white shadow-xs dark:bg-amber-400 dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                ত্রিভুজ (½)
              </button>
            </div>
          </div>

          {inputMode === 'polar' ? (
            <div className="space-y-2.5 pt-1">
              <SliderControl
                label="ভেক্টর A-এর মান |A|"
                value={magA}
                min={1}
                max={10}
                step={0.5}
                display={`${fmtNum(magA, 1)} একক`}
                accent="sky"
                onChange={setMagA}
              />
              <SliderControl
                label="ভেক্টর B-এর মান |B|"
                value={magB}
                min={1}
                max={10}
                step={0.5}
                display={`${fmtNum(magB, 1)} একক`}
                accent="emerald"
                onChange={setMagB}
              />
              <SliderControl
                label="মধ্যবর্তী কোণ θ"
                value={thetaDeg}
                min={0}
                max={180}
                step={1}
                display={`${fmtNum(thetaDeg, 0)}°`}
                accent="amber"
                onChange={setThetaDeg}
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
              <div className="space-y-2 rounded-xl border border-sky-200/80 bg-sky-50/50 p-2.5 dark:border-sky-500/20 dark:bg-sky-950/25">
                <div className="text-xs font-bold text-sky-800 dark:text-sky-200">
                  ভেক্টর A-এর উপাংশ
                </div>
                <SliderControl
                  label="Ax (î)"
                  value={ax}
                  min={-5}
                  max={5}
                  step={0.5}
                  display={fmtNum(ax, 1)}
                  accent="sky"
                  onChange={setAx}
                />
                <SliderControl
                  label="Ay (ĵ)"
                  value={ay}
                  min={-5}
                  max={5}
                  step={0.5}
                  display={fmtNum(ay, 1)}
                  accent="sky"
                  onChange={setAy}
                />
                <SliderControl
                  label="Az (k̂)"
                  value={az}
                  min={-5}
                  max={5}
                  step={0.5}
                  display={fmtNum(az, 1)}
                  accent="sky"
                  onChange={setAz}
                />
              </div>
              <div className="space-y-2 rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-2.5 dark:border-emerald-500/20 dark:bg-emerald-950/25">
                <div className="text-xs font-bold text-emerald-800 dark:text-emerald-200">
                  ভেক্টর B-এর উপাংশ
                </div>
                <SliderControl
                  label="Bx (î)"
                  value={bx}
                  min={-5}
                  max={5}
                  step={0.5}
                  display={fmtNum(bx, 1)}
                  accent="emerald"
                  onChange={setBx}
                />
                <SliderControl
                  label="By (ĵ)"
                  value={by}
                  min={-5}
                  max={5}
                  step={0.5}
                  display={fmtNum(by, 1)}
                  accent="emerald"
                  onChange={setBy}
                />
                <SliderControl
                  label="Bz (k̂)"
                  value={bz}
                  min={-5}
                  max={5}
                  step={0.5}
                  display={fmtNum(bz, 1)}
                  accent="emerald"
                  onChange={setBz}
                />
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="glass-card space-y-3 rounded-2xl p-3.5">
          <PracticalStepHeader
            step={1}
            title="রেঞ্চ ও বলের মান নিয়ন্ত্রণ করুন"
            hint="লম্ব দূরত্ব ও ঘূর্ণন দিক কীভাবে বদলায় দেখুন"
          />

          <div className="flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80">
            <button
              type="button"
              onClick={() => setTorqueSense('ccw')}
              className={`flex-1 rounded-lg py-1.5 text-xs font-bold transition-colors ${
                torqueSense === 'ccw'
                  ? 'bg-violet-600 text-white shadow-xs dark:bg-violet-500 dark:text-slate-950'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              ঘড়ির বিপরীতে (+Z)
            </button>
            <button
              type="button"
              onClick={() => setTorqueSense('cw')}
              className={`flex-1 rounded-lg py-1.5 text-xs font-bold transition-colors ${
                torqueSense === 'cw'
                  ? 'bg-rose-600 text-white shadow-xs dark:bg-rose-500 dark:text-slate-950'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              ঘড়ির দিকে (−Z)
            </button>
          </div>

          <div className="space-y-2.5">
            <SliderControl
              label="রেঞ্চের দৈর্ঘ্য r"
              value={leverR}
              min={0.2}
              max={2.0}
              step={0.05}
              display={`${fmtNum(leverR, 2)} m`}
              accent="sky"
              onChange={setLeverR}
            />
            <SliderControl
              label="প্রযুক্ত বল F"
              value={forceF}
              min={5}
              max={100}
              step={1}
              display={`${fmtNum(forceF, 0)} N`}
              accent="amber"
              onChange={setForceF}
            />
            <SliderControl
              label="বলের কোণ θ"
              value={forceAngle}
              min={0}
              max={180}
              step={1}
              display={`${fmtNum(forceAngle, 0)}°`}
              accent="violet"
              onChange={setForceAngle}
            />
          </div>
        </div>
      )}

      {/* Readout Grid */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {isCross ? (
          <>
            <ReadoutTile
              label={`|${orderLabel}|`}
              value={fmtNum(labData.magC, 2)}
              sub="একক"
              tone="violet"
            />
            <ReadoutTile
              label="সামান্তরিক ক্ষেত্রফল"
              value={fmtNum(labData.areaPara, 2)}
              sub="বর্গ একক"
              tone="sky"
            />
            <ReadoutTile
              label="ত্রিভুজ ক্ষেত্রফল"
              value={fmtNum(labData.areaTri, 2)}
              sub="½|A × B|"
              tone="amber"
            />
            <ReadoutTile
              label="ভেক্টরের দিক"
              value={
                labData.magC < 0.05
                  ? 'অনির্দিষ্ট'
                  : inputMode === 'polar'
                  ? order === 'AB'
                    ? '+Z অক্ষ'
                    : '−Z অক্ষ'
                  : `(${fmtNum(labData.nx, 1)}, ${fmtNum(labData.ny, 1)}, ${fmtNum(
                      labData.nz,
                      1
                    )})`
              }
              sub={labData.magC < 0.05 ? 'সমান্তরাল' : 'সমতলের লম্ব'}
              tone="emerald"
            />
          </>
        ) : (
          <>
            <ReadoutTile
              label="টর্ক τ"
              value={fmtNum(labData.magTau, 2)}
              sub="N·m"
              tone="violet"
            />
            <ReadoutTile
              label="লম্ব দূরত্ব r⊥"
              value={fmtNum(labData.rPerp, 2)}
              sub="m (r sin θ)"
              tone="emerald"
            />
            <ReadoutTile
              label="বলের কোণ θ"
              value={`${fmtNum(forceAngle, 0)}°`}
              sub={forceAngle === 90 ? 'সর্বোচ্চ টর্ক' : 'r ও F-এর কোণ'}
              tone="amber"
            />
            <ReadoutTile
              label="ঘূর্ণন দিক"
              value={
                labData.magTau < 0.25
                  ? 'স্থির'
                  : torqueSense === 'ccw'
                  ? 'খোলা (+Z)'
                  : 'আটকানো (−Z)'
              }
              sub="বোল্ট অক্ষ"
              tone="sky"
            />
          </>
        )}
      </div>

      {/* Mini Lab Challenge Card (+20 XP) */}
      <div
        className={`glass-card rounded-2xl border p-3.5 ${
          challengeSolved
            ? 'border-emerald-400/70 bg-emerald-50/70 dark:border-emerald-500/40 dark:bg-emerald-950/30'
            : 'border-amber-300/70 bg-amber-50/60 dark:border-amber-500/35 dark:bg-amber-950/25'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <div
              className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                challengeSolved
                  ? 'bg-emerald-600 text-white'
                  : 'bg-amber-500 text-white'
              }`}
            >
              {challengeSolved ? (
                <Award className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              )}
            </div>
            <div>
              <div className="text-xs font-extrabold text-slate-900 dark:text-white sm:text-sm">
                {challengeSolved
                  ? 'অভিনন্দন! চ্যালেঞ্জ সম্পন্ন হয়েছে (+20 XP)'
                  : 'মিনি ল্যাব চ্যালেঞ্জ (+20 XP)'}
              </div>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                {challengeSolved
                  ? 'দারুণ! sin 30° = sin 150° = 0.5 হওয়ায় |A| = 5 ও |B| = 6 হলে সামান্তরিকের ক্ষেত্রফল ঠিক 15 বর্গ একক হয়।'
                  : 'ক্রস গুণন মোডে (মান ও কোণ) |A| = 5 ও |B| = 6 রেখে কোণ θ এমনভাবে মিলিয়ে নিন যাতে সামান্তরিকের ক্ষেত্রফল ঠিক 15 বর্গ একক হয়।'}
              </p>
            </div>
          </div>
          {!challengeSolved && (
            <button
              type="button"
              onClick={handleLoadChallenge}
              className="shrink-0 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-amber-700 dark:bg-amber-500 dark:text-slate-950 dark:hover:bg-amber-400"
            >
              চ্যালেঞ্জ লোড
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------- Reusable Small UI Components ----------
function SliderControl({ label, value, min, max, step, display, accent, onChange }) {
  const accentMap = {
    sky: 'accent-sky-600 dark:accent-sky-400',
    emerald: 'accent-emerald-600 dark:accent-emerald-400',
    amber: 'accent-amber-500 dark:accent-amber-400',
    violet: 'accent-violet-600 dark:accent-violet-400',
  };
  return (
    <label className="block space-y-1">
      <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
        <span>{label}</span>
        <span className="rounded-md bg-white/80 px-2 py-0.5 font-bold text-slate-900 dark:bg-slate-800 dark:text-white">
          {display}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className={`h-2 w-full cursor-pointer rounded-lg bg-slate-200 dark:bg-slate-700 ${
          accentMap[accent] || accentMap.sky
        }`}
      />
    </label>
  );
}

function ReadoutTile({ label, value, sub, tone }) {
  const toneText = {
    violet: 'text-violet-700 dark:text-violet-300',
    sky: 'text-sky-700 dark:text-sky-300',
    amber: 'text-amber-700 dark:text-amber-300',
    emerald: 'text-emerald-700 dark:text-emerald-300',
  };
  return (
    <div className="glass-card rounded-xl p-2.5">
      <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">{label}</div>
      <div
        className={`mt-0.5 truncate text-sm font-extrabold sm:text-base ${
          toneText[tone] || 'text-slate-900 dark:text-white'
        }`}
      >
        {value}
      </div>
      <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">{sub}</div>
    </div>
  );
}

// ---------- Tab 2: Derivation ----------
function DerivationTab() {
  const steps = [
    {
      title: '১. মূল সংজ্ঞা ও মান',
      latex: '\\vec{A} \\times \\vec{B} = |\\vec{A}||\\vec{B}|\\sin\\theta\\,\\hat{n}',
      note: 'এখানে θ হলো A ও B-এর মধ্যবর্তী ক্ষুদ্রতম কোণ এবং n̂ হলো উভয় ভেক্টরের সমতলের সাথে লম্ব একক ভেক্টর।',
    },
    {
      title: '২. বিপরীত ক্রম ও বিনিময় বিরোধী নিয়ম',
      latex: '\\vec{B} \\times \\vec{A} = -(\\vec{A} \\times \\vec{B})',
      note: 'মান সমান থাকলেও স্ক্রু নিয়ম অনুসারে দিক ঠিক বিপরীত (−n̂) হয়ে যায়।',
    },
    {
      title: '৩. নির্ণায়ক রূপে ত্রিমাত্রিক হিসাব',
      latex:
        '\\vec{A} \\times \\vec{B} = \\begin{vmatrix} \\hat{i} & \\hat{j} & \\hat{k} \\\\ A_x & A_y & A_z \\\\ B_x & B_y & B_z \\end{vmatrix}',
      note: 'উপাংশ জানা থাকলে নির্ণায়ক ভেঙে সরাসরি Cx, Cy, Cz পাওয়া যায়।',
    },
    {
      title: '৪. সামান্তরিক ও ত্রিভুজের ক্ষেত্রফল',
      latex:
        '\\text{সামান্তরিক} = |\\vec{A} \\times \\vec{B}|, \\qquad \\text{ত্রিভুজ} = \\frac{1}{2}|\\vec{A} \\times \\vec{B}|',
      note: 'কর্ণ টানলে সামান্তরিক দুটি সমান ত্রিভুজে ভাগ হয়, তাই ত্রিভুজের ক্ষেত্রফল ঠিক অর্ধেক।',
    },
    {
      title: '৫. টর্কের সূত্র ও কার্যকর বাহু',
      latex: '\\vec{\\tau} = \\vec{r} \\times \\vec{F}, \\qquad \\tau = r_{\\perp} F = (r\\sin\\theta)F',
      note: 'θ = 90° হলে লম্ব দূরত্ব r⊥ = r হয় এবং টর্ক সর্বোচ্চ হয়।',
    },
  ];

  return (
    <div className="space-y-3 pb-4">
      <div className="glass-card rounded-2xl p-4">
        <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
          ধাপে ধাপে গাণিতিক প্রমাণ
        </h3>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
          ভেক্টর ক্রস গুণন, ক্ষেত্রফল ও টর্কের মূল সূত্রগুলো সহজভাবে সাজানো হলো।
        </p>
      </div>
      {steps.map((st, idx) => (
        <div key={idx} className="glass-card rounded-2xl p-3.5">
          <div className="text-xs font-bold text-sky-700 dark:text-sky-300">{st.title}</div>
          <div className="my-2 overflow-x-auto rounded-xl bg-white/80 px-3 py-2.5 dark:bg-slate-900/75">
            <FormulaRenderer latex={st.latex} display />
          </div>
          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">{st.note}</p>
        </div>
      ))}
    </div>
  );
}

// ---------- Tab 3: Why & How ----------
function WhyHowTab() {
  const [openIdx, setOpenIdx] = useState(0);
  return (
    <div className="space-y-2.5 pb-4">
      <div className="glass-card rounded-2xl p-4">
        <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
          কেন এবং কীভাবে কাজ করে?
        </h3>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
          প্রতিটি প্রশ্নে ট্যাপ করে সহজ বাংলায় ব্যাখ্যা পড়ুন।
        </p>
      </div>
      {WHY_QA.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div key={idx} className="glass-card overflow-hidden rounded-2xl">
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? -1 : idx)}
              className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-sm font-bold text-slate-900 dark:text-white"
            >
              <span>{item.q}</span>
              {isOpen ? (
                <ChevronUp className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
              )}
            </button>
            {isOpen && (
              <div className="border-t border-slate-200/70 px-4 py-3 text-xs leading-relaxed text-slate-700 dark:border-slate-700/70 dark:text-slate-200">
                {item.a}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ---------- Tab 4: Practical Table + Theme-Aware SVG Graph ----------
function PracticalTab({ isDark, currentTheta }) {
  const sampleA = 5;
  const sampleB = 6;
  const maxY = sampleA * sampleB; // 30

  const W = 520;
  const H = 260;
  const padL = 52;
  const padR = 22;
  const padT = 20;
  const padB = 46;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const toX = (deg) => padL + (deg / 180) * plotW;
  const toY = (val) => padT + plotH - (val / maxY) * plotH;

  const curvePts = [];
  for (let d = 0; d <= 180; d += 2) {
    const val = maxY * Math.sin(d * DEG2RAD);
    curvePts.push(`${toX(d).toFixed(1)},${toY(val).toFixed(1)}`);
  }

  const clampedTheta = Math.max(0, Math.min(180, currentTheta));
  const curVal = maxY * Math.sin(clampedTheta * DEG2RAD);

  const axisColor = isDark ? '#cbd5e1' : '#334155';
  const gridColor = isDark ? '#334155' : '#cbd5e1';
  const labelColor = isDark ? '#e2e8f0' : '#1e293b';
  const mutedColor = isDark ? '#94a3b8' : '#475569';
  const curveColor = isDark ? '#a78bfa' : '#7c3aed';
  const dotColor = isDark ? '#fbbf24' : '#d97706';

  return (
    <div className="space-y-3 pb-4">
      <div className="glass-card rounded-2xl p-3.5">
        <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
          পর্যবেক্ষণ লেখচিত্র (|A| = ৫, |B| = ৬)
        </h3>
        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
          কোণ θ-এর পরিবর্তনের সাথে |A × B| মান কীভাবে শূন্য থেকে ৩০-এ উঠে আবার শূন্যে নামে তা দেখুন।
        </p>

        <div className="mt-3 overflow-hidden rounded-xl border border-slate-200/80 bg-white/85 p-2 dark:border-slate-700/80 dark:bg-slate-900/90">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="h-auto w-full"
            role="img"
            aria-label="কোণ বনাম ক্রস গুণন মানের লেখচিত্র"
          >
            {/* Horizontal & Vertical Grid */}
            {[0, 10, 20, 30].map((v) => (
              <g key={`gy-${v}`}>
                <line
                  x1={padL}
                  y1={toY(v)}
                  x2={padL + plotW}
                  y2={toY(v)}
                  stroke={gridColor}
                  strokeWidth={v === 0 ? 1.5 : 1}
                  strokeDasharray={v === 0 ? undefined : '4 4'}
                />
                <text
                  x={padL - 8}
                  y={toY(v) + 4}
                  textAnchor="end"
                  fontSize="11"
                  fontWeight="600"
                  fill={mutedColor}
                >
                  {toBengaliNumber(v)}
                </text>
              </g>
            ))}

            {PRACTICAL_ANGLES.map((deg) => (
              <g key={`gx-${deg}`}>
                <line
                  x1={toX(deg)}
                  y1={padT}
                  x2={toX(deg)}
                  y2={padT + plotH}
                  stroke={gridColor}
                  strokeWidth={deg === 0 ? 1.5 : 1}
                  strokeDasharray={deg === 0 ? undefined : '4 4'}
                />
                <text
                  x={toX(deg)}
                  y={padT + plotH + 17}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="600"
                  fill={mutedColor}
                >
                  {toBengaliNumber(deg)}°
                </text>
              </g>
            ))}

            {/* Axes */}
            <line
              x1={padL}
              y1={padT}
              x2={padL}
              y2={padT + plotH}
              stroke={axisColor}
              strokeWidth="2"
            />
            <line
              x1={padL}
              y1={padT + plotH}
              x2={padL + plotW}
              y2={padT + plotH}
              stroke={axisColor}
              strokeWidth="2"
            />

            {/* Curve */}
            <polyline
              fill="none"
              stroke={curveColor}
              strokeWidth="3"
              strokeLinejoin="round"
              points={curvePts.join(' ')}
            />

            {/* Live Marker */}
            <line
              x1={toX(clampedTheta)}
              y1={toY(curVal)}
              x2={toX(clampedTheta)}
              y2={padT + plotH}
              stroke={dotColor}
              strokeWidth="1.5"
              strokeDasharray="3 3"
            />
            <circle
              cx={toX(clampedTheta)}
              cy={toY(curVal)}
              r="5.5"
              fill={dotColor}
              stroke={isDark ? '#0f172a' : '#ffffff'}
              strokeWidth="2"
            />

            {/* Axis Titles */}
            <text
              x={padL + plotW / 2}
              y={H - 8}
              textAnchor="middle"
              fontSize="12"
              fontWeight="700"
              fill={labelColor}
            >
              মধ্যবর্তী কোণ θ (ডিগ্রি)
            </text>
            <text
              x={15}
              y={padT + plotH / 2}
              textAnchor="middle"
              fontSize="12"
              fontWeight="700"
              fill={labelColor}
              transform={`rotate(-90 15 ${padT + plotH / 2})`}
            >
              |A × B| মান
            </text>
          </svg>
        </div>
      </div>

      {/* Observation Table */}
      <div className="glass-card overflow-hidden rounded-2xl p-3.5">
        <div className="mb-2 text-xs font-extrabold text-slate-900 dark:text-white">
          পর্যবেক্ষণ ছক
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[320px] border-collapse text-center text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300">
                <th className="py-2 font-bold">কোণ θ</th>
                <th className="py-2 font-bold">sin θ</th>
                <th className="py-2 font-bold">সামান্তরিক |A × B|</th>
                <th className="py-2 font-bold">ত্রিভুজ ½|A × B|</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/60">
              {PRACTICAL_ANGLES.map((deg) => {
                const s = Math.sin(deg * DEG2RAD);
                const area = maxY * s;
                const highlight = deg === 30 || deg === 90 || deg === 150;
                return (
                  <tr
                    key={deg}
                    className={
                      highlight
                        ? 'bg-sky-50/70 font-bold text-sky-900 dark:bg-sky-950/35 dark:text-sky-200'
                        : 'text-slate-700 dark:text-slate-200'
                    }
                  >
                    <td className="py-2">{toBengaliNumber(deg)}°</td>
                    <td className="py-2">{fmtNum(s, 3)}</td>
                    <td className="py-2">{fmtNum(area, 2)}</td>
                    <td className="py-2">{fmtNum(area / 2, 2)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ---------- Tab 5: Real-World Applications ----------
function ApplicationTab() {
  return (
    <div className="space-y-3 pb-4">
      <div className="glass-card rounded-2xl p-4">
        <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
          বাস্তব জীবনে ক্রস গুণন
        </h3>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
          দৈনন্দিন যন্ত্রপাতি ও পদার্থবিজ্ঞানের তিনটি গুরুত্বপূর্ণ প্রয়োগ।
        </p>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {APP_CARDS.map((card, i) => {
          const Icon = card.icon;
          return (
            <div key={i} className={`glass-card rounded-2xl border p-4 ${card.tone}`}>
              <div className={`inline-flex h-9 w-9 items-center justify-center rounded-xl ${card.badge}`}>
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <h4 className="mt-2.5 text-sm font-extrabold text-slate-900 dark:text-white">
                {card.title}
              </h4>
              <div className="my-2 overflow-x-auto rounded-lg bg-white/80 px-2 py-1.5 dark:bg-slate-900/75">
                <FormulaRenderer latex={card.latex} display />
              </div>
              <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                {card.desc}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
