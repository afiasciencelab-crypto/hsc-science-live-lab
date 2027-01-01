import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const DEG = Math.PI / 180;
export const RAD = 180 / Math.PI;

export function useIsDarkMode() {
  const [isDark, setIsDark] = useState(
    () => typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );

  useEffect(() => {
    const root = document.documentElement;
    const observer = new MutationObserver(() => {
      setIsDark(root.classList.contains('dark'));
    });
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  return isDark;
}

export function detectSoftwareGl() {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function setupStudioEnvironment(renderer, scene) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new RoomEnvironment();
  const envRT = pmrem.fromScene(envScene, 0.04);
  scene.environment = envRT.texture;
  pmrem.dispose();
  envScene.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
      else obj.material.dispose();
    }
  });
  return envRT;
}

export function addStudioLighting(scene, isDark, _isSoftwareGl) {
  const bgColor = isDark ? 0x0b1526 : 0xeaf2fb;
  scene.background = new THREE.Color(bgColor);
  scene.fog = new THREE.Fog(bgColor, 20, 48);

  const hemi = new THREE.HemisphereLight(
    isDark ? 0xbfe0ff : 0xf0f9ff,
    isDark ? 0x1e293b : 0xb8c7da,
    isDark ? 1.15 : 1.3
  );
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xfffbeb, isDark ? 2.0 : 1.85);
  key.position.set(6, 10, 8);
  scene.add(key);

  const fill = new THREE.DirectionalLight(isDark ? 0x60a5fa : 0xbae6fd, isDark ? 0.95 : 0.72);
  fill.position.set(-7, 5, 5);
  scene.add(fill);

  const rim = new THREE.DirectionalLight(isDark ? 0x38bdf8 : 0x93c5fd, isDark ? 1.15 : 0.8);
  rim.position.set(-5, 4, -8);
  scene.add(rim);

  return { hemi, key, fill, rim };
}

export function disposeObject(root) {
  if (!root) return;
  root.traverse((child) => {
    if (child.geometry) {
      child.geometry.dispose();
    }
    if (child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach((mat) => {
        if (!mat) return;
        if (mat.map && mat.map.dispose) mat.map.dispose();
        if (mat.normalMap && mat.normalMap.dispose) mat.normalMap.dispose();
        if (mat.roughnessMap && mat.roughnessMap.dispose) mat.roughnessMap.dispose();
        mat.dispose();
      });
    }
  });
}

// Reusable math helpers (zero GC inside animation loops)
const _up = new THREE.Vector3(0, 1, 0);
const _tmpDir = new THREE.Vector3();
const _tmpPos = new THREE.Vector3();

/**
 * Software-WebGL safe loop pacing helper.
 */
export function scheduleAfterDraw(renderer, isDisposedFn, setTimerFn, cb) {
  const gl = renderer.getContext();
  if (gl && gl.fenceSync) {
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (isDisposedFn()) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (st === gl.UNSIGNALED) setTimerFn(window.setTimeout(poll, 5));
      else {
        if (sync) gl.deleteSync(sync);
        setTimerFn(window.setTimeout(cb, 70));
      }
    };
    setTimerFn(window.setTimeout(poll, 5));
  } else {
    setTimerFn(window.setTimeout(cb, 70));
  }
}

/**
 * Creates a crisp, unmistakable 3D glowing directional light ARROW (no spheres/dots!).
 * Oriented along +Y in local space so quaternion.setFromUnitVectors(_up, dir) aims it cleanly.
 */
export function createLightArrow(color = 0xfbbf24, scale = 1.0) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: color,
    emissiveIntensity: 0.95,
    roughness: 0.18,
    metalness: 0.1,
  });

  // Glowing cone arrowhead
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.115 * scale, 0.34 * scale, 12), mat);
  head.position.y = 0.11 * scale;
  g.add(head);

  // Sleek luminous tail shaft behind the cone
  const tail = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036 * scale, 0.012 * scale, 0.44 * scale, 10),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.88,
    })
  );
  tail.position.y = -0.24 * scale;
  g.add(tail);

  g.renderOrder = 8;
  return g;
}

/**
 * Registers animated directional light arrow(s) along a polyline `pts`.
 * Zero GC during animation updates.
 */
export function spawnArrowTrack(parent, tracks, pts, color = 0xfbbf24, opts = {}) {
  const { count = 1, scale = 0.92, speedFactor = 1.0, phaseBase = 0 } = opts;
  if (!pts || pts.length < 2) return;
  for (let c = 0; c < count; c++) {
    const arrow = createLightArrow(color, scale);
    parent.add(arrow);
    // Precompute segment lengths & cumulative ratios for uniform speed along ray
    const segLens = [];
    let totalLen = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const len = pts[i].distanceTo(pts[i + 1]);
      segLens.push(len);
      totalLen += len;
    }
    if (totalLen < 1e-4) continue;
    tracks.push({
      mesh: arrow,
      pts: pts.map((p) => p.clone()),
      segLens,
      totalLen,
      speedFactor,
      phaseOffset: (phaseBase + c / count) % 1.0,
    });
  }
}

/**
 * Updates one animated light arrow track at normalized global progress [0..1).
 * Moves at true constant speed along polyline and smoothly aims the arrowhead.
 */
export function updateArrowTrack(tr, globalProgress) {
  if (!tr || !tr.mesh || tr.pts.length < 2) return;
  const p = ((globalProgress * tr.speedFactor) + tr.phaseOffset) % 1.0;
  const targetDist = (p < 0 ? p + 1 : p) * tr.totalLen;

  let accum = 0;
  let segIdx = 0;
  let localT = 0;
  for (let i = 0; i < tr.segLens.length; i++) {
    const sl = tr.segLens[i];
    if (targetDist <= accum + sl || i === tr.segLens.length - 1) {
      segIdx = i;
      localT = sl > 1e-5 ? (targetDist - accum) / sl : 0;
      break;
    }
    accum += sl;
  }

  const a = tr.pts[segIdx];
  const b = tr.pts[segIdx + 1];
  _tmpPos.lerpVectors(a, b, Math.min(1, Math.max(0, localT)));
  tr.mesh.position.copy(_tmpPos);

  _tmpDir.subVectors(b, a);
  if (_tmpDir.lengthSq() > 1e-6) {
    _tmpDir.normalize();
    tr.mesh.quaternion.setFromUnitVectors(_up, _tmpDir);
  }
}

export function addCylinderSegment(parent, a, b, radius, material, radialSegments = 12) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  if (len < 1e-4) return null;
  const geom = new THREE.CylinderGeometry(radius, radius, len, radialSegments);
  const mesh = new THREE.Mesh(geom, material);
  mesh.position.addVectors(a, b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(_up, dir.normalize());
  parent.add(mesh);
  return mesh;
}

export function addDashedSegment(parent, a, b, color = 0x94a3b8, dashSize = 0.14, gapSize = 0.09, opacity = 0.88) {
  const geom = new THREE.BufferGeometry().setFromPoints([a.clone(), b.clone()]);
  const mat = new THREE.LineDashedMaterial({
    color,
    dashSize,
    gapSize,
    transparent: opacity < 1,
    opacity,
  });
  const line = new THREE.Line(geom, mat);
  line.computeLineDistances();
  parent.add(line);
  return line;
}

/**
 * Draws a crisp glowing static ray with sleek directional arrowhead cones.
 */
export function addArrowSegment(parent, a, b, radius, color, emissive = 0x000000, emissiveIntensity = 0.42) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  if (len < 1e-4) return null;
  const nDir = dir.clone().normalize();
  const group = new THREE.Group();

  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: emissive || color,
    emissiveIntensity,
    roughness: 0.25,
    metalness: 0.12,
  });

  const shaftGeom = new THREE.CylinderGeometry(radius, radius, len, 12);
  const shaft = new THREE.Mesh(shaftGeom, mat);
  shaft.position.copy(a).addScaledVector(nDir, len * 0.5);
  shaft.quaternion.setFromUnitVectors(_up, nDir);
  group.add(shaft);

  const headLen = Math.min(0.28, Math.max(0.14, len * 0.22));
  const headRad = Math.max(radius * 2.55, 0.085);

  const addConeAt = (frac) => {
    const coneGeom = new THREE.ConeGeometry(headRad, headLen, 14);
    const cone = new THREE.Mesh(coneGeom, mat);
    cone.position.copy(a).addScaledVector(nDir, len * frac);
    cone.quaternion.setFromUnitVectors(_up, nDir);
    group.add(cone);
  };

  if (len > 3.1) {
    addConeAt(0.32);
    addConeAt(0.72);
  } else if (len > 0.48) {
    addConeAt(0.56);
  }

  parent.add(group);
  return group;
}

export function addAngleArc(parent, center, uStart, uEnd, radius, color = 0xf59e0b, segments = 24) {
  const a = uStart.clone().normalize();
  const b = uEnd.clone().normalize();
  const dot = THREE.MathUtils.clamp(a.dot(b), -1, 1);
  const angle = Math.acos(dot);
  if (angle < 0.025) return null;

  const axis = new THREE.Vector3().crossVectors(a, b);
  if (axis.lengthSq() < 1e-8) return null;
  axis.normalize();

  const pts = [];
  for (let k = 0; k <= segments; k++) {
    const t = k / segments;
    const p = a.clone().applyAxisAngle(axis, angle * t).multiplyScalar(radius).add(center);
    pts.push(p);
  }
  const geom = new THREE.BufferGeometry().setFromPoints(pts);
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.96 });
  const line = new THREE.Line(geom, mat);
  parent.add(line);
  return line;
}

export function createLabelSprite(text, options = {}) {
  const {
    color = '#f8fafc',
    bg = 'rgba(15, 23, 42, 0.88)',
    border = 'rgba(148, 163, 184, 0.48)',
    fontSize = 36,
    scale = 0.44,
    maxAnisotropy = 4,
  } = options;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.Object3D();

  const font = `700 ${fontSize}px "Noto Sans Bengali", "IBM Plex Mono", sans-serif`;
  ctx.font = font;
  const metrics = ctx.measureText(text);
  const padX = 24;
  const padY = 14;
  const width = Math.max(68, Math.ceil(metrics.width + padX * 2));
  const height = Math.ceil(fontSize + padY * 2);
  canvas.width = width;
  canvas.height = height;

  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const r = 16;
  ctx.beginPath();
  ctx.moveTo(r, 3);
  ctx.lineTo(width - r, 3);
  ctx.quadraticCurveTo(width - 3, 3, width - 3, r);
  ctx.lineTo(width - 3, height - r);
  ctx.quadraticCurveTo(width - 3, height - 3, width - r, height - 3);
  ctx.lineTo(r, height - 3);
  ctx.quadraticCurveTo(3, height - 3, 3, height - r);
  ctx.lineTo(3, r);
  ctx.quadraticCurveTo(3, 3, r, 3);
  ctx.closePath();

  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = border;
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.fillText(text, width / 2, height / 2 + 1);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(4, maxAnisotropy);
  texture.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set((width / height) * scale, scale, 1);
  sprite.renderOrder = 12;
  return sprite;
}

export function createOpticalBenchFloor(isDark, y = -2.0, size = 22) {
  const group = new THREE.Group();

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = isDark ? '#0e172a' : '#dde7f3';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = isDark ? 'rgba(56,189,248,0.16)' : 'rgba(51,65,85,0.14)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= 512; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
    ctx.strokeStyle = isDark ? 'rgba(56,189,248,0.34)' : 'rgba(14,165,233,0.3)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i <= 512; i += 128) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);

  const floorGeom = new THREE.PlaneGeometry(size, size);
  const floorMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.72,
    metalness: 0.1,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  const floor = new THREE.Mesh(floorGeom, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = y;
  group.add(floor);

  return group;
}

/**
 * Precision brushed aluminum optical bench rail with scale ticks.
 */
export function createRulerOpticalBench(isDark, y = -2.05, length = 11.4) {
  const group = new THREE.Group();

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = isDark ? '#1e293b' : '#cbd5e1';
    ctx.fillRect(0, 0, 1024, 128);
    ctx.strokeStyle = isDark ? '#38bdf8' : '#0284c7';
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 2, 1024, 124);
    ctx.fillStyle = isDark ? '#e2e8f0' : '#0f172a';
    ctx.strokeStyle = isDark ? '#94a3b8' : '#334155';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 64; i++) {
      const x = (i / 64) * 1024;
      const major = i % 8 === 0;
      const mid = i % 4 === 0;
      const h = major ? 44 : mid ? 28 : 16;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
  }
  const rulerTex = new THREE.CanvasTexture(canvas);
  rulerTex.colorSpace = THREE.SRGBColorSpace;
  rulerTex.needsUpdate = true;

  const railMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x334155 : 0x94a3b8,
    roughness: 0.34,
    metalness: 0.72,
  });
  const topScaleMat = new THREE.MeshStandardMaterial({
    map: rulerTex,
    roughness: 0.45,
    metalness: 0.35,
  });

  const beam = new THREE.Mesh(
    new THREE.BoxGeometry(length, 0.24, 0.88),
    [railMat, railMat, topScaleMat, railMat, railMat, railMat]
  );
  beam.position.set(0, y, 0);
  group.add(beam);

  const footMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x0f172a : 0x475569,
    roughness: 0.5,
    metalness: 0.65,
  });
  [-length * 0.4, length * 0.4].forEach((fx) => {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 1.35), footMat);
    foot.position.set(fx, y - 0.16, 0);
    group.add(foot);
  });

  return group;
}

/**
 * Stylized 3D bird with outstretched wings (replaces primitive spheres in refraction labs).
 */
export function createStylizedBird(color = 0xf59e0b) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color,
    emissive: 0xb45309,
    emissiveIntensity: 0.25,
    roughness: 0.4,
    metalness: 0.1,
  });
  const wingMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    roughness: 0.48,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });

  const body = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.52, 10), bodyMat);
  body.rotation.z = -Math.PI / 2;
  g.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), bodyMat);
  head.position.set(0.26, 0.06, 0);
  g.add(head);

  const beak = new THREE.Mesh(
    new THREE.ConeGeometry(0.04, 0.14, 8),
    new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.3 })
  );
  beak.rotation.z = -Math.PI / 2;
  beak.position.set(0.4, 0.05, 0);
  g.add(beak);

  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.quadraticCurveTo(0.18, 0.22, 0.42, 0.04);
  wingShape.lineTo(0.12, -0.06);
  wingShape.closePath();
  const wingGeom = new THREE.ExtrudeGeometry(wingShape, { depth: 0.025, bevelEnabled: false });

  const wingL = new THREE.Mesh(wingGeom, wingMat);
  wingL.rotation.x = Math.PI / 2;
  wingL.rotation.z = 0.2;
  wingL.position.set(0.02, 0.06, 0.05);
  wingL.rotation.y = -0.3;
  g.add(wingL);

  const wingR = wingL.clone();
  wingR.position.z = -0.05;
  wingR.scale.z = -1;
  wingR.rotation.y = 0.3;
  g.add(wingR);

  return g;
}

export function createPrismGlassMaterial(_isSoftwareGl, tint = 0x5cc9f8, ior = 1.52) {
  return new THREE.MeshPhysicalMaterial({
    color: tint,
    transparent: true,
    opacity: 0.36,
    roughness: 0.06,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 1.0,
    ior,
    envMapIntensity: 1.55,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
}

export function buildPrismStand(group, baseY, width, depth, isDark) {
  const metalMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x475569 : 0x64748b,
    roughness: 0.32,
    metalness: 0.82,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.24,
    metalness: 0.88,
  });
  const matBase = new THREE.MeshStandardMaterial({
    color: isDark ? 0x1e293b : 0x334155,
    roughness: 0.58,
    metalness: 0.28,
  });

  const plate = new THREE.Mesh(
    new THREE.CylinderGeometry(Math.max(width, depth) * 0.78, Math.max(width, depth) * 0.84, 0.16, 40),
    metalMat
  );
  plate.position.set(0, baseY - 0.08, 0);
  group.add(plate);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(Math.max(width, depth) * 0.76, 0.036, 12, 48),
    brassMat
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, baseY - 0.01, 0);
  group.add(ring);

  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.38, 0.42, 24),
    matBase
  );
  pillar.position.set(0, baseY - 0.37, 0);
  group.add(pillar);

  const foot = new THREE.Mesh(
    new THREE.CylinderGeometry(1.12, 1.28, 0.14, 32),
    metalMat
  );
  foot.position.set(0, baseY - 0.64, 0);
  group.add(foot);
}

export function tracePrism2D(A_deg, i1_deg, muAbs, muEnv = 1.0) {
  const muEff = muAbs / Math.max(0.5, muEnv);
  const A = A_deg * DEG;
  const i1 = i1_deg * DEG;
  const sinR1 = Math.sin(i1) / muEff;
  if (Math.abs(sinR1) >= 1) {
    return { tir: true, tirFace: 1, muEff, r1Deg: NaN, r2Deg: NaN, i2Deg: NaN, deltaDeg: NaN };
  }
  const r1 = Math.asin(sinR1);
  const r2 = A - r1;
  const thetaC = muEff > 1 ? Math.asin(1 / muEff) * RAD : 90;
  const sinI2 = muEff * Math.sin(r2);
  if (Math.abs(sinI2) > 1) {
    return {
      tir: true,
      tirFace: 2,
      muEff,
      thetaC,
      r1,
      r2,
      r1Deg: r1 * RAD,
      r2Deg: r2 * RAD,
      i2Deg: NaN,
      deltaDeg: NaN,
    };
  }
  const i2 = Math.asin(sinI2);
  const deltaDeg = i1_deg + i2 * RAD - A_deg;
  const delta1Deg = i1_deg - r1 * RAD;
  const delta2Deg = i2 * RAD - r2 * RAD;
  return {
    tir: false,
    muEff,
    thetaC,
    r1,
    r2,
    i2,
    r1Deg: r1 * RAD,
    r2Deg: r2 * RAD,
    i2Deg: i2 * RAD,
    delta1Deg,
    delta2Deg,
    deltaDeg,
  };
}

export function solveMinDeviation(A_deg, muAbs, muEnv = 1.0) {
  const muEff = muAbs / Math.max(0.5, muEnv);
  const r = (A_deg / 2) * DEG;
  const sinI = muEff * Math.sin(r);
  if (Math.abs(sinI) > 1) return { possible: false, muEff, iMin: NaN, deltaMin: NaN };
  const iMin = Math.asin(sinI) * RAD;
  const deltaMin = 2 * iMin - A_deg;
  return { possible: true, muEff, rDeg: A_deg / 2, iMin, deltaMin };
}
