import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const DEG = Math.PI / 180;
export const RAD = 180 / Math.PI;

/**
 * Shared high-contrast darkroom palette (always crisp inside rounded light/dark cards).
 */
export const OPTICS_DARKROOM = {
  bg: 0x07111f,
  labelBg: 'rgba(6, 13, 27, 0.94)',
  labelColor: '#f8fafc',
  labelBorder: 'rgba(56, 189, 248, 0.65)',
  incident: 0xfacc15,   // vivid laser gold-yellow
  reflected: 0x34d399,  // vivid emerald green
  refracted: 0x38bdf8,  // vivid electric cyan
  emergent: 0x4ade80,   // crisp neon green
  danger: 0xfb7185,     // vivid coral-crimson (TIR / virtual)
  violet: 0xc084fc,     // crisp lavender-violet
  normal: 0xcbd5e1,     // bright cool silver-white dashed line
};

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

/**
 * Configures a WebGLRenderer for sharp, high-contrast optics rendering on mobile & desktop.
 * Uses NoToneMapping so laser colors & Bengali labels NEVER wash out to pastel white.
 * Caps DPR at 2 (safe for mobile Chrome without transmission/shadows).
 */
export function configureOpticalRenderer(renderer, isSoftwareGl) {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = false;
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

/**
 * Crisp optical darkroom studio lighting — ZERO fog so rays, glass & labels stay razor sharp.
 * Works beautifully in both light and dark outer UI themes (just like real laser benches & PhET).
 */
export function addStudioLighting(scene, _isDark, _isSoftwareGl) {
  scene.background = new THREE.Color(OPTICS_DARKROOM.bg);
  scene.fog = null;

  const hemi = new THREE.HemisphereLight(0xbce0ff, 0x0f172a, 0.72);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xffffff, 1.35);
  key.position.set(6, 10, 9);
  scene.add(key);

  const fill = new THREE.DirectionalLight(0x38bdf8, 0.62);
  fill.position.set(-7, 4, 6);
  scene.add(fill);

  const rim = new THREE.DirectionalLight(0x818cf8, 0.85);
  rim.position.set(-4, 5, -9);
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
 * Creates a razor-sharp, high-contrast 3D glowing directional light ARROW (zero spheres/dots!).
 * Uses toneMapped: false so laser hues never wash out.
 */
export function createLightArrow(color = 0xfacc15, scale = 1.0) {
  const g = new THREE.Group();

  // Outer luminous halo cone
  const haloMat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.34,
    toneMapped: false,
    fog: false,
    depthWrite: false,
  });
  const halo = new THREE.Mesh(new THREE.ConeGeometry(0.185 * scale, 0.46 * scale, 14), haloMat);
  halo.position.y = 0.08 * scale;
  g.add(halo);

  // Crisp bright arrowhead core
  const headMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    toneMapped: false,
    fog: false,
  });
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.115 * scale, 0.34 * scale, 14), headMat);
  head.position.y = 0.12 * scale;
  g.add(head);

  // Vivid colored collar ring for unmistakable hue contrast
  const collarMat = new THREE.MeshBasicMaterial({
    color,
    toneMapped: false,
    fog: false,
  });
  const collar = new THREE.Mesh(new THREE.ConeGeometry(0.145 * scale, 0.28 * scale, 14), collarMat);
  collar.position.y = 0.02 * scale;
  g.add(collar);

  // Sleek tapered luminous tail shaft
  const tail = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044 * scale, 0.012 * scale, 0.56 * scale, 10),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.94,
      toneMapped: false,
      fog: false,
    })
  );
  tail.position.y = -0.28 * scale;
  g.add(tail);

  g.renderOrder = 20;
  return g;
}

/**
 * Registers animated directional light arrow(s) along a polyline `pts`.
 */
export function spawnArrowTrack(parent, tracks, pts, color = 0xfacc15, opts = {}) {
  const { count = 1, scale = 0.96, speedFactor = 1.0, phaseBase = 0 } = opts;
  if (!pts || pts.length < 2) return;
  for (let c = 0; c < count; c++) {
    const arrow = createLightArrow(color, scale);
    parent.add(arrow);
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

export function addDashedSegment(parent, a, b, color = 0xcbd5e1, dashSize = 0.16, gapSize = 0.1, opacity = 0.96) {
  const geom = new THREE.BufferGeometry().setFromPoints([a.clone(), b.clone()]);
  const mat = new THREE.LineDashedMaterial({
    color,
    dashSize,
    gapSize,
    transparent: opacity < 1,
    opacity,
    toneMapped: false,
    fog: false,
  });
  const line = new THREE.Line(geom, mat);
  line.computeLineDistances();
  line.renderOrder = 10;
  parent.add(line);
  return line;
}

/**
 * Draws a vivid, laser-grade static ray with outer translucent halo + crisp directional arrowheads.
 * Always toneMapped: false so colors pop intensely against the optical darkroom backdrop.
 */
export function addArrowSegment(parent, a, b, radius, color, _emissive = 0x000000, _emissiveIntensity = 0.5) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  if (len < 1e-4) return null;
  const nDir = dir.clone().normalize();
  const group = new THREE.Group();

  // Outer glowing beam halo for rich laser depth
  const haloMat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.24,
    toneMapped: false,
    fog: false,
    depthWrite: false,
  });
  const haloShaft = new THREE.Mesh(new THREE.CylinderGeometry(radius * 2.15, radius * 2.15, len, 12), haloMat);
  haloShaft.position.copy(a).addScaledVector(nDir, len * 0.5);
  haloShaft.quaternion.setFromUnitVectors(_up, nDir);
  haloShaft.renderOrder = 8;
  group.add(haloShaft);

  // Vivid core laser beam
  const coreMat = new THREE.MeshBasicMaterial({
    color,
    toneMapped: false,
    fog: false,
  });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.05, radius * 1.05, len, 12), coreMat);
  shaft.position.copy(a).addScaledVector(nDir, len * 0.5);
  shaft.quaternion.setFromUnitVectors(_up, nDir);
  shaft.renderOrder = 9;
  group.add(shaft);

  // Crisp arrowhead cones
  const headLen = Math.min(0.32, Math.max(0.16, len * 0.22));
  const headRad = Math.max(radius * 2.8, 0.1);

  const addConeAt = (frac) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(headRad, headLen, 14), coreMat);
    cone.position.copy(a).addScaledVector(nDir, len * frac);
    cone.quaternion.setFromUnitVectors(_up, nDir);
    cone.renderOrder = 10;
    group.add(cone);
  };

  if (len > 3.1) {
    addConeAt(0.3);
    addConeAt(0.7);
  } else if (len > 0.5) {
    addConeAt(0.54);
  }

  parent.add(group);
  return group;
}

export function addAngleArc(parent, center, uStart, uEnd, radius, color = 0xfacc15, segments = 32) {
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
  const curve = new THREE.CatmullRomCurve3(pts);
  const tube = new THREE.Mesh(
    new THREE.TubeGeometry(curve, segments, 0.022, 8, false),
    new THREE.MeshBasicMaterial({ color, toneMapped: false, fog: false })
  );
  tube.renderOrder = 12;
  parent.add(tube);
  return tube;
}

/**
 * Supersampled, razor-sharp Bengali & math label sprite.
 * Always high-contrast dark obsidian pill with vivid colored border (toneMapped: false, depthTest: false).
 */
export function createLabelSprite(text, options = {}) {
  const {
    color = '#f8fafc',
    bg = OPTICS_DARKROOM.labelBg,
    border = 'rgba(148, 163, 184, 0.72)',
    fontSize = 52,
    scale = 0.44,
    maxAnisotropy = 4,
  } = options;

  // Automatically upgrade pale white light-mode label backgrounds so text never washes out
  const isPaleBg = typeof bg === 'string' && /rgba?\(\s*255\s*,\s*255\s*,\s*255/i.test(bg);
  const finalBg = isPaleBg ? 'rgba(6, 13, 27, 0.94)' : bg;
  const finalColor = isPaleBg && (color === '#0f172a' || color === '#1e293b') ? '#f8fafc' : color;
  const finalBorder = isPaleBg ? 'rgba(56, 189, 248, 0.68)' : border;
  // Slightly boost very tiny scales so Bengali text stays crisp & readable on phones
  const finalScale = scale < 0.38 ? Math.max(scale * 1.18, 0.36) : scale;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.Object3D();

  const font = `700 ${fontSize}px "Noto Sans Bengali", "IBM Plex Mono", sans-serif`;
  ctx.font = font;
  const metrics = ctx.measureText(text);
  const padX = Math.round(fontSize * 0.56);
  const padY = Math.round(fontSize * 0.34);
  const width = Math.max(96, Math.ceil(metrics.width + padX * 2));
  const height = Math.ceil(fontSize + padY * 2);
  canvas.width = width;
  canvas.height = height;

  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const r = Math.min(22, Math.floor(height * 0.34));
  const inset = 4;
  ctx.beginPath();
  ctx.moveTo(inset + r, inset);
  ctx.lineTo(width - inset - r, inset);
  ctx.quadraticCurveTo(width - inset, inset, width - inset, inset + r);
  ctx.lineTo(width - inset, height - inset - r);
  ctx.quadraticCurveTo(width - inset, height - inset, width - inset - r, height - inset);
  ctx.lineTo(inset + r, height - inset);
  ctx.quadraticCurveTo(inset, height - inset, inset, height - inset - r);
  ctx.lineTo(inset, inset + r);
  ctx.quadraticCurveTo(inset, inset, inset + r, inset);
  ctx.closePath();

  ctx.fillStyle = finalBg;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = finalBorder;
  ctx.stroke();

  ctx.fillStyle = finalColor;
  ctx.fillText(text, width / 2, height / 2 + 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, maxAnisotropy);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    fog: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set((width / height) * finalScale, finalScale, 1);
  sprite.renderOrder = 999;
  return sprite;
}

/**
 * Glowing laser contact spot where a beam strikes a mirror, glass slab, or prism.
 */
export function createHitGlowSpot(color = 0xfacc15, radius = 0.14) {
  const g = new THREE.Group();
  const core = new THREE.Mesh(
    new THREE.RingGeometry(0.01, radius * 0.55, 24),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, toneMapped: false, fog: false })
  );
  core.rotation.x = -Math.PI / 2;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(radius * 0.52, radius, 28),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.72, side: THREE.DoubleSide, toneMapped: false, fog: false })
  );
  ring.rotation.x = -Math.PI / 2;
  g.add(ring, core);
  g.renderOrder = 14;
  return g;
}

/**
 * Realistic 3D Laser Emitter / Optical Torch placed at the start of an incident ray.
 * Points from `origin` toward `target`.
 */
export function createLaserEmitter(origin, target, color = 0xfacc15) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.34,
    metalness: 0.85,
  });
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.25,
    metalness: 0.9,
  });
  const tipMat = new THREE.MeshBasicMaterial({
    color,
    toneMapped: false,
    fog: false,
  });

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.52, 20), bodyMat);
  barrel.position.y = -0.26;
  g.add(barrel);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.158, 0.158, 0.09, 20), ringMat);
  collar.position.y = -0.06;
  g.add(collar);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.09, 20), bodyMat);
  cap.position.y = 0.02;
  g.add(cap);

  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.085, 20), tipMat);
  lens.rotation.x = -Math.PI / 2;
  lens.position.y = 0.068;
  g.add(lens);

  g.position.copy(origin);
  const dir = new THREE.Vector3().subVectors(target, origin).normalize();
  if (dir.lengthSq() > 1e-6) {
    g.quaternion.setFromUnitVectors(_up, dir);
  }
  return g;
}

/**
 * High-DPI 3D Optical Protractor standing vertically in the XY plane (0° at +Y normal).
 * Supports semicircle (reflection) or full 360° circle (refraction/slab).
 */
export function createProtractorArc(radius = 2.05, fullCircle = false, zOffset = -0.04) {
  const size = 1024;
  const cx = size / 2;
  const cy = size / 2;
  const R = size * 0.44;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);

    // Subtle dark glass dial disc
    ctx.beginPath();
    if (fullCircle) {
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
    } else {
      ctx.arc(cx, cy, R, Math.PI, 0, false);
      ctx.closePath();
    }
    ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
    ctx.stroke();

    // Inner guide ring
    ctx.beginPath();
    if (fullCircle) ctx.arc(cx, cy, R * 0.72, 0, Math.PI * 2);
    else ctx.arc(cx, cy, R * 0.72, Math.PI, 0, false);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.stroke();

    const drawTick = (degFromNormal, isLower = false) => {
      // degFromNormal in [-90, 90] measured from +Y (or -Y if isLower)
      const rad = degFromNormal * (Math.PI / 180);
      const baseAngle = isLower ? Math.PI / 2 : -Math.PI / 2;
      const a = baseAngle + (isLower ? -rad : rad);
      const absD = Math.abs(degFromNormal);
      const major = absD % 30 === 0 || absD === 45;
      const mid = absD % 10 === 0;
      const tickLen = major ? 34 : mid ? 22 : 12;

      const x1 = cx + Math.cos(a) * R;
      const y1 = cy + Math.sin(a) * R;
      const x2 = cx + Math.cos(a) * (R - tickLen);
      const y2 = cy + Math.sin(a) * (R - tickLen);

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineWidth = major ? 4 : mid ? 2.5 : 1.5;
      ctx.strokeStyle = absD === 0 ? '#facc15' : major ? '#e2e8f0' : 'rgba(148, 163, 184, 0.7)';
      ctx.stroke();

      if (major && !(isLower && absD === 90)) {
        const lx = cx + Math.cos(a) * (R - 62);
        const ly = cy + Math.sin(a) * (R - 62);
        ctx.font = '700 30px "IBM Plex Mono", sans-serif';
        ctx.fillStyle = absD === 0 ? '#fde047' : '#e2e8f0';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${absD}°`, lx, ly);
      }
    };

    for (let d = -90; d <= 90; d += 5) {
      drawTick(d, false);
      if (fullCircle) drawTick(d, true);
    }

    // Center crosshair line along interface
    ctx.beginPath();
    ctx.moveTo(cx - R, cy);
    ctx.lineTo(cx + R, cy);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;

  const sideSize = radius * 2.27;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(sideSize, sideSize),
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    })
  );
  mesh.position.z = zOffset;
  mesh.renderOrder = 3;
  return mesh;
}

/**
 * Realistic silvered plane mirror with dark anodized frame & diagonal backing hatch marks.
 */
export function createSilveredMirror(width = 6.2, depth = 2.6, thickness = 0.22) {
  const g = new THREE.Group();

  // Front/side silvered hatch texture (classic textbook mirror symbol!)
  const hatchCanvas = document.createElement('canvas');
  hatchCanvas.width = 1024;
  hatchCanvas.height = 128;
  const hctx = hatchCanvas.getContext('2d');
  if (hctx) {
    hctx.fillStyle = '#0f172a';
    hctx.fillRect(0, 0, 1024, 128);
    // Thin bright reflective glass strip on top
    hctx.fillStyle = '#7dd3fc';
    hctx.fillRect(0, 0, 1024, 24);
    hctx.fillStyle = '#e0f2fe';
    hctx.fillRect(0, 0, 1024, 8);
    // Crisp diagonal silvered coating hatches underneath
    hctx.strokeStyle = '#94a3b8';
    hctx.lineWidth = 5;
    for (let x = -128; x < 1152; x += 28) {
      hctx.beginPath();
      hctx.moveTo(x, 128);
      hctx.lineTo(x + 68, 28);
      hctx.stroke();
    }
  }
  const hatchTex = new THREE.CanvasTexture(hatchCanvas);
  hatchTex.colorSpace = THREE.SRGBColorSpace;
  hatchTex.needsUpdate = true;

  const sideMat = new THREE.MeshBasicMaterial({ map: hatchTex, toneMapped: false, fog: false });
  const topMirrorMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.14,
    metalness: 0.88,
    roughness: 0.08,
  });
  const backMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.7,
    metalness: 0.3,
  });

  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(width, thickness, depth),
    [sideMat, sideMat, topMirrorMat, backMat, sideMat, sideMat]
  );
  slab.position.y = -thickness / 2;
  g.add(slab);

  // Crisp metallic edge outline
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(slab.geometry),
    new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85, toneMapped: false, fog: false })
  );
  edges.position.copy(slab.position);
  g.add(edges);

  return g;
}

/**
 * Framed acrylic coplanarity plane with glowing coordinate grid (fixes blank pale rectangle!).
 */
export function createCoplanarPlaneFrame(width = 4.8, height = 3.2, color = 0x38bdf8) {
  const g = new THREE.Group();

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(14, 165, 233, 0.14)';
    ctx.fillRect(0, 0, 512, 384);
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.32)';
    ctx.lineWidth = 2;
    for (let x = 0; x <= 512; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 384);
      ctx.stroke();
    }
    for (let y = 0; y <= 384; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const pane = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    })
  );
  g.add(pane);

  const borderPts = [
    new THREE.Vector3(-width / 2, -height / 2, 0),
    new THREE.Vector3(width / 2, -height / 2, 0),
    new THREE.Vector3(width / 2, height / 2, 0),
    new THREE.Vector3(-width / 2, height / 2, 0),
    new THREE.Vector3(-width / 2, -height / 2, 0),
  ];
  const border = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(borderPts),
    new THREE.LineBasicMaterial({ color, toneMapped: false, fog: false })
  );
  g.add(border);

  return g;
}

export function createOpticalBenchFloor(_isDark, y = -2.0, size = 24) {
  const group = new THREE.Group();

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#091426';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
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
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.36)';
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
  const floorMat = new THREE.MeshBasicMaterial({
    map: tex,
    toneMapped: false,
    fog: false,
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
 * Precision dark anodized aluminum optical bench rail with bright cyan scale ticks.
 */
export function createRulerOpticalBench(_isDark, y = -2.05, length = 11.4) {
  const group = new THREE.Group();

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 1024, 128);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 2, 1024, 124);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2.5;
    for (let i = 0; i <= 64; i++) {
      const x = (i / 64) * 1024;
      const major = i % 8 === 0;
      const mid = i % 4 === 0;
      const h = major ? 52 : mid ? 34 : 18;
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
    color: 0x1e293b,
    roughness: 0.36,
    metalness: 0.78,
  });
  const topScaleMat = new THREE.MeshBasicMaterial({
    map: rulerTex,
    toneMapped: false,
    fog: false,
  });

  const beam = new THREE.Mesh(
    new THREE.BoxGeometry(length, 0.24, 0.88),
    [railMat, railMat, topScaleMat, railMat, railMat, railMat]
  );
  beam.position.set(0, y, 0);
  group.add(beam);

  const footMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.45,
    metalness: 0.75,
  });
  [-length * 0.4, length * 0.4].forEach((fx) => {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 1.35), footMat);
    foot.position.set(fx, y - 0.16, 0);
    group.add(foot);
  });

  return group;
}

/**
 * Stylized 3D bird with outstretched wings.
 */
export function createStylizedBird(color = 0xf59e0b) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color,
    emissive: 0xb45309,
    emissiveIntensity: 0.32,
    roughness: 0.38,
    metalness: 0.1,
  });
  const wingMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    emissive: 0xd97706,
    emissiveIntensity: 0.18,
    roughness: 0.45,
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

/**
 * Rich jewel-toned optical glass material that reads clearly against the darkroom backdrop.
 * Zero transmission (100% mobile Chrome safe!).
 */
export function createPrismGlassMaterial(_isSoftwareGl, tint = 0x0ea5e9, ior = 1.52) {
  return new THREE.MeshPhysicalMaterial({
    color: tint,
    emissive: tint,
    emissiveIntensity: 0.12,
    transparent: true,
    opacity: 0.32,
    roughness: 0.08,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    reflectivity: 1.0,
    ior,
    envMapIntensity: 1.35,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
}

export function buildPrismStand(group, baseY, width, depth, _isDark) {
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.32,
    metalness: 0.85,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.24,
    metalness: 0.9,
  });
  const matBase = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.55,
    metalness: 0.35,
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
