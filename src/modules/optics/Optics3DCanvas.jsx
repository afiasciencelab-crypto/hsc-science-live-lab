import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Pause, Play, RotateCcw } from 'lucide-react';
import {
  DEG,
  RAD,
  addAngleArc,
  addArrowSegment,
  addDashedSegment,
  addStudioLighting,
  buildPrismStand,
  createLabelSprite,
  createOpticalBenchFloor,
  createPrismGlassMaterial,
  createRulerOpticalBench,
  detectSoftwareGl,
  disposeObject,
  scheduleAfterDraw,
  setupStudioEnvironment,
  spawnArrowTrack,
  tracePrism2D,
  updateArrowTrack,
  useIsDarkMode,
} from './optics3DUtils';

const SPECTRUM = [
  { color: 0xef4444, dMu: -0.045 },
  { color: 0xf97316, dMu: -0.028 },
  { color: 0xeab308, dMu: -0.012 },
  { color: 0x22c55e, dMu: 0.0 },
  { color: 0x0ea5e9, dMu: 0.018 },
  { color: 0x6366f1, dMu: 0.036 },
  { color: 0xa855f7, dMu: 0.056 },
];

function buildRefractionScene(group, tracks, params, isDark, isSoftwareGl) {
  const { mu1 = 1.0, mu2 = 1.5, theta1 = 40, slabMode = false } = params || {};
  const labelBg = isDark ? 'rgba(15,23,42,0.88)' : 'rgba(255,255,255,0.94)';
  const labelColor = isDark ? '#f8fafc' : '#0f172a';

  group.add(createOpticalBenchFloor(isDark, -2.35, 22));

  const blockMat = createPrismGlassMaterial(isSoftwareGl, isDark ? 0x38bdf8 : 0x0ea5e9, Math.max(1.05, mu2));

  if (slabMode) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(7.0, 1.85, 3.2), blockMat);
    slab.position.set(0, -0.3, 0);
    group.add(slab);
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(slab.geometry),
      new THREE.LineBasicMaterial({ color: isDark ? 0xbae6fd : 0x0284c7, transparent: true, opacity: 0.9 })
    );
    edges.position.copy(slab.position);
    group.add(edges);

    const topY = 0.625;
    const botY = -1.225;
    const t1 = theta1 * DEG;
    const sinT2 = (mu1 * Math.sin(t1)) / mu2;
    const t2 = Math.abs(sinT2) <= 1 ? Math.asin(sinT2) : Math.PI / 2;
    const x1 = -1.1;
    const x2 = x1 + 1.85 * Math.tan(t2);
    const P = new THREE.Vector3(x1 - 2.3 * Math.sin(t1), topY + 2.3 * Math.cos(t1), 0);
    const Q = new THREE.Vector3(x1, topY, 0);
    const R = new THREE.Vector3(x2, botY, 0);
    const S = new THREE.Vector3(x2 + 2.0 * Math.sin(t1), botY - 2.0 * Math.cos(t1), 0);

    addArrowSegment(group, P, Q, 0.044, 0xf59e0b);
    addArrowSegment(group, Q, R, 0.044, 0x38bdf8);
    addArrowSegment(group, R, S, 0.044, 0x10b981);
    spawnArrowTrack(group, tracks, [P, Q, R, S], 0xfbbf24, { count: 2, scale: 0.98, speedFactor: 0.9 });

    addDashedSegment(group, Q, new THREE.Vector3(x1 + 2.3 * Math.sin(t1), topY - 2.3 * Math.cos(t1), 0), 0xf43f5e);
    addDashedSegment(group, new THREE.Vector3(x1, topY + 1.8, 0), new THREE.Vector3(x1, topY - 1.5, 0), 0x94a3b8);
    addDashedSegment(group, new THREE.Vector3(x2, botY + 1.5, 0), new THREE.Vector3(x2, botY - 1.6, 0), 0x94a3b8);

    const l1 = createLabelSprite(`i = ${theta1.toFixed(0)}°`, { bg: labelBg, color: labelColor, scale: 0.36 });
    l1.position.set(x1 - 0.85, topY + 1.15, 0.2);
    group.add(l1);
    const l2 = createLabelSprite(`r = ${(t2 * RAD).toFixed(1)}°`, { bg: labelBg, color: labelColor, scale: 0.36 });
    l2.position.set(x1 + 0.72, topY - 0.72, 0.2);
    group.add(l2);
    const lSlab = createLabelSprite(`কাচ ফলক (μ = ${mu2.toFixed(2)})`, { bg: 'rgba(2,132,199,0.9)', color: '#fff', scale: 0.34 });
    lSlab.position.set(2.1, -0.3, 1.65);
    group.add(lSlab);
    return;
  }

  const lower = new THREE.Mesh(new THREE.BoxGeometry(8.6, 2.2, 4.2), blockMat);
  lower.position.set(0, -1.1, 0);
  group.add(lower);
  const lowerEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(lower.geometry),
    new THREE.LineBasicMaterial({ color: isDark ? 0xbae6fd : 0x0284c7, transparent: true, opacity: 0.85 })
  );
  lowerEdges.position.copy(lower.position);
  group.add(lowerEdges);

  const iface = new THREE.Mesh(
    new THREE.PlaneGeometry(8.6, 4.2),
    new THREE.MeshBasicMaterial({
      color: isDark ? 0x38bdf8 : 0x0284c7,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  iface.rotation.x = -Math.PI / 2;
  iface.position.y = 0.008;
  group.add(iface);

  const O = new THREE.Vector3(0, 0, 0);
  addDashedSegment(group, new THREE.Vector3(0, 2.8, 0), new THREE.Vector3(0, -2.1, 0), isDark ? 0xe2e8f0 : 0x475569);

  const t1 = theta1 * DEG;
  const P = new THREE.Vector3(-2.7 * Math.sin(t1), 2.7 * Math.cos(t1), 0);
  addArrowSegment(group, P, O, 0.048, 0xf59e0b);
  addAngleArc(group, O, new THREE.Vector3(0, 1, 0), P.clone().normalize(), 0.82, 0xf59e0b);

  const sinT2 = (mu1 * Math.sin(t1)) / mu2;
  if (Math.abs(sinT2) > 1) {
    const R = new THREE.Vector3(2.7 * Math.sin(t1), 2.7 * Math.cos(t1), 0);
    addArrowSegment(group, O, R, 0.048, 0xf43f5e);
    spawnArrowTrack(group, tracks, [P, O, R], 0xf43f5e, { count: 2, scale: 1.0, speedFactor: 0.95 });
    addAngleArc(group, O, new THREE.Vector3(0, 1, 0), R.clone().normalize(), 0.88, 0xf43f5e);
    const lbl = createLabelSprite('পূর্ণ অভ্যন্তরীণ প্রতিফলন (TIR)', { bg: 'rgba(190,18,60,0.92)', color: '#fff', scale: 0.36 });
    lbl.position.set(1.6, 2.25, 0.25);
    group.add(lbl);
  } else {
    const t2 = Math.asin(sinT2);
    const R = new THREE.Vector3(2.35 * Math.sin(t2), -2.35 * Math.cos(t2), 0);
    addArrowSegment(group, O, R, 0.048, 0x10b981);
    spawnArrowTrack(group, tracks, [P, O, R], 0xfbbf24, { count: 2, scale: 1.0, speedFactor: 0.95 });
    addAngleArc(group, O, new THREE.Vector3(0, -1, 0), R.clone().normalize(), 0.82, 0x10b981);
    const lr = createLabelSprite(`r = ${(t2 * RAD).toFixed(1)}°`, { bg: 'rgba(5,150,105,0.9)', color: '#fff', scale: 0.36 });
    lr.position.set(1.05, -1.05, 0.2);
    group.add(lr);
  }

  const lm1 = createLabelSprite(`১ম মাধ্যম μ₁ = ${mu1.toFixed(2)}`, { bg: labelBg, color: labelColor, scale: 0.34 });
  lm1.position.set(-2.9, 1.55, 0.2);
  group.add(lm1);
  const lm2 = createLabelSprite(`২য় মাধ্যম μ₂ = ${mu2.toFixed(2)}`, { bg: labelBg, color: labelColor, scale: 0.34 });
  lm2.position.set(-2.9, -1.1, 0.2);
  group.add(lm2);
}

function buildPrismScene(group, tracks, params, isDark, isSoftwareGl) {
  const { apexA = 60, i1 = 48.6, mu = 1.5, muEnv = 1.0, whiteLight = false } = params || {};
  const labelBg = isDark ? 'rgba(15,23,42,0.88)' : 'rgba(255,255,255,0.94)';
  const labelColor = isDark ? '#f8fafc' : '#0f172a';

  const baseY = -1.35;
  const h = 3.0;
  const clampedHalf = Math.max(0.28, Math.min(2.6, h * Math.tan((apexA / 2) * DEG)));
  const depth = 2.6;

  group.add(createOpticalBenchFloor(isDark, baseY - 0.72, 22));
  buildPrismStand(group, baseY, clampedHalf * 1.4, depth * 0.75, isDark);

  const shape = new THREE.Shape();
  shape.moveTo(-clampedHalf, 0);
  shape.lineTo(clampedHalf, 0);
  shape.lineTo(0, h);
  shape.closePath();

  const extrudeGeom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSize: 0.03,
    bevelThickness: 0.03,
    bevelSegments: 2,
  });
  extrudeGeom.translate(0, baseY, -depth / 2);

  const prismMesh = new THREE.Mesh(extrudeGeom, createPrismGlassMaterial(isSoftwareGl, isDark ? 0x38bdf8 : 0x67cdfa, mu));
  prismMesh.renderOrder = 2;
  group.add(prismMesh);
  group.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(extrudeGeom),
      new THREE.LineBasicMaterial({ color: isDark ? 0xbae6fd : 0x0369a1, transparent: true, opacity: 0.92 })
    )
  );

  const yTop = baseY + h;
  const f = 0.52;
  const Q = new THREE.Vector3(-clampedHalf * (1 - f), baseY + h * f, 0);
  const leftSlope = new THREE.Vector2(clampedHalf, h).normalize();
  const n1Out = new THREE.Vector3(-leftSlope.y, leftSlope.x, 0).normalize();
  const n1In = n1Out.clone().negate();
  const rightSlope = new THREE.Vector2(-clampedHalf, h).normalize();
  const n2Out = new THREE.Vector3(rightSlope.y, -rightSlope.x, 0).normalize();

  const incDirFromNormal = n1Out.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), -i1 * DEG).normalize();
  const P = Q.clone().addScaledVector(incDirFromNormal, 3.15);
  addDashedSegment(group, Q.clone().addScaledVector(n1Out, 1.35), Q.clone().addScaledVector(n1In, 1.25), 0x94a3b8);

  const rayList = whiteLight
    ? SPECTRUM.map((c) => ({ color: c.color, effMu: Math.max(1.01, mu + c.dMu) }))
    : [{ color: 0xfbbf24, effMu: mu }];

  addArrowSegment(group, P, Q, 0.044, whiteLight ? 0xf8fafc : 0xfbbf24, whiteLight ? 0xe2e8f0 : 0xf59e0b, 0.55);

  const baseTrace = tracePrism2D(apexA, i1, mu, muEnv);
  const A_pt = new THREE.Vector3(0, yTop, 0);
  const C_pt = new THREE.Vector3(clampedHalf, baseY, 0);

  const intersectRight = (origin, dir) => {
    const seg = new THREE.Vector3().subVectors(C_pt, A_pt);
    const det = dir.x * seg.y - dir.y * seg.x;
    if (Math.abs(det) < 1e-6) return null;
    const dx = A_pt.x - origin.x;
    const dy = A_pt.y - origin.y;
    const t = (dx * seg.y - dy * seg.x) / det;
    const u = (dx * dir.y - dy * dir.x) / det;
    if (t > 0.02 && u >= 0 && u <= 1.05) return origin.clone().addScaledVector(dir, t);
    return null;
  };

  rayList.forEach((item, idx) => {
    const res = tracePrism2D(apexA, i1, item.effMu, muEnv);
    if (res.tir && res.tirFace === 1) return;

    const r1Dir = n1In.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), -res.r1).normalize();
    const hitR = intersectRight(Q, r1Dir);
    if (!hitR) {
      const tBase = (baseY - Q.y) / r1Dir.y;
      if (tBase > 0) {
        const hitB = Q.clone().addScaledVector(r1Dir, tBase);
        addArrowSegment(group, Q, hitB, whiteLight ? 0.026 : 0.042, item.color);
        if (!whiteLight || idx === 0 || idx === rayList.length - 1) {
          spawnArrowTrack(group, tracks, [P, Q, hitB], item.color, { count: 1, scale: 0.88, speedFactor: 1.4 / item.effMu });
        }
      }
      return;
    }

    addArrowSegment(group, Q, hitR, whiteLight ? 0.026 : 0.042, item.color);
    if (idx === Math.floor(rayList.length / 2)) {
      addDashedSegment(group, hitR.clone().addScaledVector(n2Out, 1.35), hitR.clone().addScaledVector(n2Out, -1.1), 0x94a3b8);
    }

    if (res.tir) {
      const n2In = n2Out.clone().negate();
      const reflDir = r1Dir.clone().addScaledVector(n2In, -2 * r1Dir.dot(n2In)).normalize();
      const tEnd = reflDir.y < -1e-4 ? Math.min(2.6, (baseY - hitR.y) / reflDir.y) : 2.2;
      const endPt = hitR.clone().addScaledVector(reflDir, Math.max(0.4, tEnd));
      addArrowSegment(group, hitR, endPt, whiteLight ? 0.026 : 0.042, 0xf43f5e);
      if (!whiteLight || idx === 0 || idx === 3 || idx === rayList.length - 1) {
        spawnArrowTrack(group, tracks, [P, Q, hitR, endPt], 0xf43f5e, { count: 1, scale: 0.9, speedFactor: 1.35 / item.effMu });
      }
    } else {
      const outDir = n2Out.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), -res.i2).normalize();
      const S = hitR.clone().addScaledVector(outDir, 3.1);
      addArrowSegment(group, hitR, S, whiteLight ? 0.026 : 0.042, item.color);
      if (!whiteLight || idx === 0 || idx === 3 || idx === rayList.length - 1) {
        spawnArrowTrack(group, tracks, [P, Q, hitR, S], item.color, {
          count: whiteLight ? 1 : 2,
          scale: 0.92,
          speedFactor: 1.45 / item.effMu,
        });
      }
    }
  });

  const lblA = createLabelSprite(`A = ${apexA.toFixed(0)}°`, { bg: labelBg, color: labelColor, scale: 0.36 });
  lblA.position.set(0, yTop + 0.5, 0.25);
  group.add(lblA);

  if (!baseTrace.tir) {
    const lblD = createLabelSprite(`δ = ${baseTrace.deltaDeg.toFixed(1)}°`, {
      bg: 'rgba(16,185,129,0.9)',
      color: '#ffffff',
      scale: 0.36,
    });
    lblD.position.set(clampedHalf + 1.55, baseY + h * 0.48, 0.25);
    group.add(lblD);
  } else if (baseTrace.tirFace === 2) {
    const lblTir = createLabelSprite('দ্বিতীয় তলে TIR!', {
      bg: 'rgba(225,29,72,0.92)',
      color: '#ffffff',
      scale: 0.36,
    });
    lblTir.position.set(clampedHalf + 1.45, baseY + h * 0.65, 0.25);
    group.add(lblTir);
  }
}

function buildLensScene(group, tracks, params, isDark, isSoftwareGl) {
  const {
    lensType = 'convex',
    f = 1.8,
    u = 3.6,
    muLens = 1.5,
    muMedium = 1.0,
    secondLens = false,
  } = params || {};
  const labelBg = isDark ? 'rgba(15,23,42,0.88)' : 'rgba(255,255,255,0.94)';
  const labelColor = isDark ? '#f8fafc' : '#0f172a';

  group.add(createOpticalBenchFloor(isDark, -2.35, 22));
  group.add(createRulerOpticalBench(isDark, -2.18, 12.2));
  addDashedSegment(group, new THREE.Vector3(-6.2, 0, 0), new THREE.Vector3(6.2, 0, 0), isDark ? 0xe2e8f0 : 0x475569);

  const relMu = muLens / Math.max(0.5, muMedium);
  const scaleFactor = (muLens - 1) / (Math.abs(relMu - 1) < 1e-3 ? 1e-3 : relMu - 1);
  const fEffMag = Math.min(18, Math.abs(f * scaleFactor));
  const fSign = (lensType === 'convex' ? 1 : -1) * Math.sign(relMu - 1 || 1);
  const fEff = fSign * fEffMag;

  const makeLensMesh = (xPos, isConv) => {
    const H = 1.9;
    const thickness = isConv ? 0.46 : 0.16;
    const edgeThick = isConv ? 0.08 : 0.48;
    const steps = 16;
    const lathePts = [];
    for (let k = 0; k <= steps; k++) {
      const r = (k / steps) * H;
      const t = r / H;
      const halfX = isConv
        ? (thickness / 2) * (1 - t * t) + (edgeThick / 2) * t * t
        : thickness / 2 + ((edgeThick - thickness) / 2) * t * t;
      lathePts.push(new THREE.Vector2(r, halfX));
    }
    for (let k = steps; k >= 0; k--) {
      const r = (k / steps) * H;
      const t = r / H;
      const halfX = isConv
        ? (thickness / 2) * (1 - t * t) + (edgeThick / 2) * t * t
        : thickness / 2 + ((edgeThick - thickness) / 2) * t * t;
      lathePts.push(new THREE.Vector2(r, -halfX));
    }
    const g = new THREE.LatheGeometry(lathePts, 40);
    g.rotateZ(Math.PI / 2);
    const mesh = new THREE.Mesh(g, createPrismGlassMaterial(isSoftwareGl, isConv ? 0x38bdf8 : 0xa78bfa, muLens));
    mesh.position.set(xPos, 0, 0);
    group.add(mesh);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(H, 0.045, 12, 48),
      new THREE.MeshStandardMaterial({ color: isConv ? 0x0284c7 : 0x7c3aed, roughness: 0.28, metalness: 0.78 })
    );
    rim.rotation.y = Math.PI / 2;
    rim.position.set(xPos, 0, 0);
    group.add(rim);
  };

  makeLensMesh(0, lensType === 'convex');
  if (secondLens) makeLensMesh(0.55, true);

  let fTotal = fEff;
  if (secondLens) {
    const f2Eff = 2.4 * scaleFactor;
    const inv = 1 / fEff + 1 / Math.max(0.3, Math.abs(f2Eff));
    if (Math.abs(inv) > 1e-4) fTotal = 1 / inv;
  }

  const hObj = 1.25;
  const objX = -Math.max(0.6, Math.min(5.2, u));
  addArrowSegment(group, new THREE.Vector3(objX, 0, 0), new THREE.Vector3(objX, hObj, 0), 0.055, 0x10b981);

  const objTop = new THREE.Vector3(objX, hObj, 0);
  const lensTop = new THREE.Vector3(0, hObj, 0);
  const origin = new THREE.Vector3(0, 0, 0);

  addArrowSegment(group, objTop, lensTop, 0.036, 0xf59e0b);
  addArrowSegment(group, objTop, origin, 0.036, 0x38bdf8);

  const denom = 1 / fTotal - 1 / Math.max(0.1, u);
  if (Math.abs(denom) > 0.05) {
    const v = THREE.MathUtils.clamp(1 / denom, -7, 7);
    const hImg = (-v / u) * hObj;
    const imgTop = new THREE.Vector3(v, THREE.MathUtils.clamp(hImg, -2.5, 2.5), 0);
    if (v > 0) {
      addArrowSegment(group, lensTop, imgTop, 0.036, 0xf59e0b);
      addArrowSegment(group, origin, imgTop, 0.036, 0x38bdf8);
      addArrowSegment(group, new THREE.Vector3(v, 0, 0), imgTop, 0.055, 0xf43f5e);
      spawnArrowTrack(group, tracks, [objTop, lensTop, imgTop], 0xfbbf24, { count: 2, scale: 0.92, speedFactor: 0.85 });
      spawnArrowTrack(group, tracks, [objTop, origin, imgTop], 0x38bdf8, { count: 1, scale: 0.88, speedFactor: 0.85, phaseBase: 0.4 });
    } else {
      const dir1 = new THREE.Vector3().subVectors(lensTop, imgTop).normalize();
      const end1 = lensTop.clone().addScaledVector(dir1, 4.0);
      addArrowSegment(group, lensTop, end1, 0.036, 0xf59e0b);
      addDashedSegment(group, lensTop, imgTop, 0xf59e0b);
      spawnArrowTrack(group, tracks, [objTop, lensTop, end1], 0xfbbf24, { count: 2, scale: 0.92, speedFactor: 0.85 });

      const dir2 = new THREE.Vector3().subVectors(origin, objTop).normalize();
      const end2 = origin.clone().addScaledVector(dir2, 3.8);
      addArrowSegment(group, origin, end2, 0.036, 0x38bdf8);
      addDashedSegment(group, origin, imgTop, 0x38bdf8);
      addDashedSegment(group, new THREE.Vector3(v, 0, 0), imgTop, 0xf43f5e);
      spawnArrowTrack(group, tracks, [objTop, origin, end2], 0x38bdf8, { count: 1, scale: 0.88, speedFactor: 0.85, phaseBase: 0.3 });
    }
    const lv = createLabelSprite(v > 0 ? `বাস্তব বিম্ব v=${v.toFixed(1)}` : 'অবাস্তব বিম্ব', {
      bg: labelBg,
      color: labelColor,
      scale: 0.36,
    });
    lv.position.set(v, v > 0 ? -0.65 : 0.72, 0.25);
    group.add(lv);
  }
}

function buildSphericalScene(group, tracks, params, isDark, isSoftwareGl) {
  const { R = 2.0, u = 4.2, mu1 = 1.0, mu2 = 1.5 } = params || {};
  group.add(createOpticalBenchFloor(isDark, -2.35, 22));
  group.add(createRulerOpticalBench(isDark, -2.18, 12.0));
  addDashedSegment(group, new THREE.Vector3(-6, 0, 0), new THREE.Vector3(6, 0, 0), isDark ? 0xe2e8f0 : 0x475569);

  const rad = Math.max(1.2, Math.min(3.5, R));
  const hemi = new THREE.Mesh(
    new THREE.SphereGeometry(rad, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.5),
    createPrismGlassMaterial(isSoftwareGl, 0x38bdf8, mu2)
  );
  hemi.rotation.z = -Math.PI / 2;
  hemi.position.set(rad, 0, 0);
  group.add(hemi);

  const obj = new THREE.Vector3(-Math.min(5.2, Math.max(0.9, u)), 0, 0);
  addArrowSegment(group, new THREE.Vector3(obj.x, -0.02, 0), new THREE.Vector3(obj.x, 0.68, 0), 0.05, 0x10b981);

  const hit = new THREE.Vector3(0.12, 0.85, 0);
  addArrowSegment(group, obj, hit, 0.04, 0xf59e0b);
  const denom = (mu2 - mu1) / rad - mu1 / Math.max(0.2, u);
  if (Math.abs(denom) > 0.04) {
    const v = THREE.MathUtils.clamp(mu2 / denom, -6, 6);
    const imgPt = new THREE.Vector3(v, 0, 0);
    if (v > 0) {
      addArrowSegment(group, hit, imgPt, 0.04, 0xf43f5e);
      spawnArrowTrack(group, tracks, [obj, hit, imgPt], 0xfbbf24, { count: 2, scale: 0.9, speedFactor: 0.9 });
    } else {
      const outDir = new THREE.Vector3().subVectors(hit, imgPt).normalize();
      const endPt = hit.clone().addScaledVector(outDir, 3.4);
      addArrowSegment(group, hit, endPt, 0.04, 0xa855f7);
      addDashedSegment(group, hit, imgPt, 0xa855f7);
      spawnArrowTrack(group, tracks, [obj, hit, endPt], 0xfbbf24, { count: 2, scale: 0.9, speedFactor: 0.9 });
    }
    addArrowSegment(group, new THREE.Vector3(v, 0, 0), new THREE.Vector3(v, v > 0 ? -0.58 : 0.58, 0), 0.045, 0xf43f5e);
  }
}

function buildEyeScene(group, tracks, params, isDark, isSoftwareGl) {
  const { defect = 'myopia', withLens = true } = params || {};
  group.add(createOpticalBenchFloor(isDark, -2.35, 20));

  const eyeShell = new THREE.Mesh(
    new THREE.SphereGeometry(1.75, 32, 24),
    createPrismGlassMaterial(isSoftwareGl, 0xe2e8f0, 1.38)
  );
  eyeShell.position.set(1.2, 0, 0);
  group.add(eyeShell);

  const eyeRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.75, 0.032, 10, 56),
    new THREE.MeshBasicMaterial({ color: isDark ? 0x94a3b8 : 0x334155, transparent: true, opacity: 0.72 })
  );
  group.add(eyeRing);
  eyeRing.position.set(1.2, 0, 0);

  // Cornea / eye lens inside eye front
  const cornea = new THREE.Mesh(
    new THREE.CylinderGeometry(0.75, 0.75, 0.22, 24),
    createPrismGlassMaterial(isSoftwareGl, 0x38bdf8, 1.44)
  );
  cornea.rotation.z = Math.PI / 2;
  cornea.position.set(-0.35, 0, 0);
  group.add(cornea);

  const retina = new THREE.Mesh(
    new THREE.CircleGeometry(0.68, 28),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.55, side: THREE.DoubleSide })
  );
  retina.rotation.y = Math.PI / 2;
  retina.position.set(2.92, 0, 0);
  group.add(retina);

  if (withLens) {
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 0.95, 0.16, 28),
      createPrismGlassMaterial(isSoftwareGl, defect === 'myopia' ? 0xa78bfa : 0x38bdf8, 1.52)
    );
    glass.rotation.z = Math.PI / 2;
    glass.position.set(-1.38, 0, 0);
    group.add(glass);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.04, 10, 40),
      new THREE.MeshStandardMaterial({ color: defect === 'myopia' ? 0x7c3aed : 0x0284c7, roughness: 0.25, metalness: 0.8 })
    );
    rim.rotation.y = Math.PI / 2;
    rim.position.set(-1.38, 0, 0);
    group.add(rim);
  }

  const focusX = withLens ? 2.9 : defect === 'myopia' ? 1.8 : 3.9;
  [-0.56, 0.56].forEach((y, i) => {
    const A = new THREE.Vector3(-4.2, y, 0);
    const B = new THREE.Vector3(-0.35, y, 0);
    const C = new THREE.Vector3(focusX, 0, 0);
    addArrowSegment(group, A, B, 0.036, 0x38bdf8);
    addArrowSegment(group, B, C, 0.036, withLens ? 0x10b981 : 0xf43f5e);
    spawnArrowTrack(group, tracks, [A, B, C], withLens ? 0x10b981 : 0xfbbf24, {
      count: 2,
      scale: 0.86,
      speedFactor: 0.95,
      phaseBase: i * 0.2,
    });
  });

  const lRet = createLabelSprite('রেটিনা', { bg: 'rgba(217,119,6,0.92)', color: '#fff', scale: 0.34 });
  lRet.position.set(3.2, 0.95, 0.2);
  group.add(lRet);
  const lStatus = createLabelSprite(withLens ? 'সঠিক ফোকাসিং!' : defect === 'myopia' ? 'রেটিনার সামনে ফোকাস' : 'রেটিনার পেছনে ফোকাস', {
    bg: withLens ? 'rgba(5,150,105,0.92)' : 'rgba(225,29,72,0.92)',
    color: '#fff',
    scale: 0.34,
  });
  lStatus.position.set(1.2, 2.2, 0.2);
  group.add(lStatus);
}

function buildInstrumentScene(group, tracks, params, isDark, isSoftwareGl) {
  const { instrument = 'telescope', tubeLen = 6.0, fe = 1.1 } = params || {};
  group.add(createOpticalBenchFloor(isDark, -2.35, 22));
  group.add(createRulerOpticalBench(isDark, -2.18, 12.2));
  addDashedSegment(group, new THREE.Vector3(-6, 0, 0), new THREE.Vector3(6, 0, 0), isDark ? 0xe2e8f0 : 0x475569);

  const half = Math.max(2.0, Math.min(4.2, tubeLen * 0.55));
  const objRad = instrument === 'telescope' ? 1.48 : 0.78;
  const objLens = new THREE.Mesh(
    new THREE.CylinderGeometry(objRad, objRad, 0.24, 32),
    createPrismGlassMaterial(isSoftwareGl, 0x38bdf8, 1.52)
  );
  objLens.rotation.z = Math.PI / 2;
  objLens.position.set(-half * 0.65, 0, 0);
  group.add(objLens);
  const oRim = new THREE.Mesh(
    new THREE.TorusGeometry(objRad, 0.04, 10, 44),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.28, metalness: 0.8 })
  );
  oRim.rotation.y = Math.PI / 2;
  oRim.position.copy(objLens.position);
  group.add(oRim);

  const eyeLens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.86, 0.86, 0.2, 32),
    createPrismGlassMaterial(isSoftwareGl, 0x10b981, 1.52)
  );
  eyeLens.rotation.z = Math.PI / 2;
  eyeLens.position.set(half * 0.65, 0, 0);
  group.add(eyeLens);
  const eRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.86, 0.04, 10, 40),
    new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.28, metalness: 0.8 })
  );
  eRim.rotation.y = Math.PI / 2;
  eRim.position.copy(eyeLens.position);
  group.add(eRim);

  const x1 = objLens.position.x;
  const x2 = eyeLens.position.x;
  const fPt = x2 - Math.min(1.4, fe * 0.6);
  [-0.72, 0.72].forEach((y, i) => {
    const p0 = new THREE.Vector3(-5.2, y, 0);
    const p1 = new THREE.Vector3(x1, y, 0);
    const p2 = new THREE.Vector3(fPt, 0, 0);
    const p3 = new THREE.Vector3(x2, -y * 0.65, 0);
    const p4 = new THREE.Vector3(5.0, -y * 0.85, 0);
    addArrowSegment(group, p0, p1, 0.036, 0xfbbf24);
    addArrowSegment(group, p1, p2, 0.036, 0x38bdf8);
    addArrowSegment(group, p2, p3, 0.036, 0x38bdf8);
    addArrowSegment(group, p3, p4, 0.036, 0x10b981);
    spawnArrowTrack(group, tracks, [p0, p1, p2, p3, p4], 0xfbbf24, {
      count: 2,
      scale: 0.86,
      speedFactor: 0.72,
      phaseBase: i * 0.15,
    });
  });

  const lObj = createLabelSprite('অভিলক্ষ্য', { bg: 'rgba(2,132,199,0.9)', color: '#fff', scale: 0.34 });
  lObj.position.set(x1, objRad + 0.45, 0.15);
  group.add(lObj);
  const lEye = createLabelSprite('অভিনেত্র', { bg: 'rgba(5,150,105,0.9)', color: '#fff', scale: 0.34 });
  lEye.position.set(x2, 1.32, 0.15);
  group.add(lEye);
}

export function Optics3DCanvas({ mode = 'prism', params = {}, title = '3D আলোকবিজ্ঞান ল্যাব', className = '' }) {
  const mountRef = useRef(null);
  const isDark = useIsDarkMode();
  const [playing, setPlaying] = useState(true);
  const paramsKey = JSON.stringify(params || {});
  const animRef = useRef({ progress: 0, playing: true, tracks: [] });
  const stateRef = useRef({ scene: null, camera: null, renderer: null, controls: null, content: null, isSoftwareGl: true });

  useEffect(() => {
    animRef.current.playing = playing;
  }, [playing]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    const isSoftwareGl = detectSoftwareGl();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'default',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.shadowMap.enabled = false;
    const onContextLost = (e) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const envRT = setupStudioEnvironment(renderer, scene);
    addStudioLighting(scene, isDark, isSoftwareGl);

    const width = Math.max(260, container.clientWidth);
    const height = Math.max(240, container.clientHeight);
    renderer.setSize(width, height);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 80);
    camera.position.set(0.4, 2.5, 9.4);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 3.2;
    controls.maxDistance = 20;
    controls.target.set(0, 0.05, 0);

    const content = new THREE.Group();
    scene.add(content);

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
      for (let i = 0; i < tracks.length; i++) {
        updateArrowTrack(tracks[i], animRef.current.progress);
      }

      controls.update();
      renderer.render(scene, camera);
      if (isSoftwareGl) {
        scheduleAfterDraw(renderer, () => disposed, (t) => { frameId = t; }, tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    stateRef.current = { scene, camera, renderer, controls, content, isSoftwareGl };

    const ro = new ResizeObserver(() => {
      if (disposed || !container) return;
      const w = Math.max(240, container.clientWidth);
      const h = Math.max(220, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);
    tick();

    return () => {
      disposed = true;
      ro.disconnect();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      controls.dispose();
      disposeObject(content);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost, false);
      envRT.dispose();
      renderer.dispose();
    };
  }, [isDark]);

  useEffect(() => {
    const { content, isSoftwareGl } = stateRef.current;
    if (!content) return;
    while (content.children.length > 0) {
      const child = content.children[0];
      content.remove(child);
      disposeObject(child);
    }
    const tracks = [];

    if (mode === 'prism') buildPrismScene(content, tracks, params, isDark, isSoftwareGl);
    else if (mode === 'refraction') buildRefractionScene(content, tracks, params, isDark, isSoftwareGl);
    else if (mode === 'lens') buildLensScene(content, tracks, params, isDark, isSoftwareGl);
    else if (mode === 'spherical') buildSphericalScene(content, tracks, params, isDark, isSoftwareGl);
    else if (mode === 'eye') buildEyeScene(content, tracks, params, isDark, isSoftwareGl);
    else if (mode === 'instrument') buildInstrumentScene(content, tracks, params, isDark, isSoftwareGl);
    else buildPrismScene(content, tracks, params, isDark, isSoftwareGl);

    animRef.current.tracks = tracks;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, paramsKey, isDark]);

  return (
    <div className={`relative w-full overflow-hidden rounded-2xl border border-slate-200/80 dark:border-white/10 ${className}`}>
      <div
        ref={mountRef}
        className="sim-canvas-stage h-[310px] w-full sm:h-[375px]"
        aria-label={title}
      />
      <div className="pointer-events-none absolute left-2.5 top-2.5 rounded-lg bg-slate-900/80 px-2.5 py-1 text-[11px] font-bold text-white">
        {title}
      </div>
      <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-bold text-white shadow-md hover:bg-sky-500 active:scale-95 transition"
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
  );
}
