import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Pause, Play, RotateCcw } from 'lucide-react';
import {
  DEG,
  OPTICS_DARKROOM,
  RAD,
  addAngleArc,
  addArrowSegment,
  addDashedSegment,
  addStudioLighting,
  buildPrismStand,
  configureOpticalRenderer,
  createHitGlowSpot,
  createLabelSprite,
  createLaserEmitter,
  createOpticalBenchFloor,
  createPrismGlassMaterial,
  createProtractorArc,
  createRulerOpticalBench,
  createSilveredMirror,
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

function buildRefractionScene(group, tracks, params, _isDark, isSoftwareGl) {
  const { mu1 = 1.0, mu2 = 1.5, theta1 = 40, slabMode = false } = params || {};
  const C = OPTICS_DARKROOM;

  group.add(createOpticalBenchFloor(true, -2.35, 22));
  const blockMat = createPrismGlassMaterial(isSoftwareGl, 0x0284c7, Math.max(1.05, mu2));

  if (slabMode) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.9, 3.0), blockMat);
    slab.position.set(0, -0.32, 0);
    group.add(slab);
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(slab.geometry),
      new THREE.LineBasicMaterial({ color: 0x38bdf8, toneMapped: false, fog: false })
    );
    edges.position.copy(slab.position);
    group.add(edges);

    const topY = 0.63;
    const botY = -1.27;
    const t1 = theta1 * DEG;
    const sinT2 = (mu1 * Math.sin(t1)) / mu2;
    const t2 = Math.abs(sinT2) <= 1 ? Math.asin(sinT2) : Math.PI / 2;
    const x1 = -1.1;
    const x2 = x1 + 1.9 * Math.tan(t2);
    const P = new THREE.Vector3(x1 - 2.3 * Math.sin(t1), topY + 2.3 * Math.cos(t1), 0);
    const Q = new THREE.Vector3(x1, topY, 0);
    const R = new THREE.Vector3(x2, botY, 0);
    const S = new THREE.Vector3(x2 + 2.0 * Math.sin(t1), botY - 2.0 * Math.cos(t1), 0);

    const prot = createProtractorArc(1.55, true, -0.05);
    prot.position.set(x1, topY, -0.05);
    group.add(prot);

    group.add(createLaserEmitter(P, Q, C.incident));
    const hs1 = createHitGlowSpot(C.incident, 0.14);
    hs1.position.copy(Q);
    group.add(hs1);
    const hs2 = createHitGlowSpot(C.refracted, 0.14);
    hs2.position.copy(R);
    group.add(hs2);

    addArrowSegment(group, P, Q, 0.048, C.incident);
    addArrowSegment(group, Q, R, 0.048, C.refracted);
    addArrowSegment(group, R, S, 0.048, C.reflected);
    spawnArrowTrack(group, tracks, [P, Q, R, S], C.incident, { count: 2, scale: 0.98, speedFactor: 0.9 });

    addDashedSegment(group, Q, new THREE.Vector3(x1 + 2.55 * Math.sin(t1), topY - 2.55 * Math.cos(t1), 0), C.danger, 0.14, 0.09, 0.85);
    addDashedSegment(group, new THREE.Vector3(x1, topY + 1.85, 0), new THREE.Vector3(x1, topY - 1.55, 0), C.normal);
    addDashedSegment(group, new THREE.Vector3(x2, botY + 1.55, 0), new THREE.Vector3(x2, botY - 1.55, 0), C.normal);

    const l1 = createLabelSprite(`i = ${theta1.toFixed(0)}°`, { bg: 'rgba(120,53,15,0.94)', border: 'rgba(250,204,21,0.95)', color: '#fef08a', scale: 0.38 });
    l1.position.set(x1 - 0.85, topY + 1.2, 0.25);
    group.add(l1);
    const l2 = createLabelSprite(`r = ${(t2 * RAD).toFixed(1)}°`, { bg: 'rgba(12,74,110,0.94)', border: 'rgba(56,189,248,0.95)', color: '#bae6fd', scale: 0.38 });
    l2.position.set(x1 + 0.8, topY - 0.78, 0.25);
    group.add(l2);
    const lSlab = createLabelSprite(`কাচ ফলক (μ = ${mu2.toFixed(2)})`, { bg: 'rgba(12,74,110,0.94)', border: 'rgba(56,189,248,0.9)', color: '#e0f2fe', scale: 0.36 });
    lSlab.position.set(2.2, -0.32, 1.55);
    group.add(lSlab);
    const lPar = createLabelSprite('পার্শ্ব সরণ (d)', { border: 'rgba(251,113,133,0.9)', color: '#fecdd3', scale: 0.34 });
    lPar.position.set(x2 + 1.2, botY - 0.9, 0.25);
    group.add(lPar);
    return;
  }

  // Single interface refraction with FULL 360° optical protractor!
  const lower = new THREE.Mesh(new THREE.BoxGeometry(8.6, 2.25, 4.0), blockMat);
  lower.position.set(0, -1.125, 0);
  group.add(lower);
  const lowerEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(lower.geometry),
    new THREE.LineBasicMaterial({ color: 0x38bdf8, toneMapped: false, fog: false })
  );
  lowerEdges.position.copy(lower.position);
  group.add(lowerEdges);

  const iface = new THREE.Mesh(
    new THREE.PlaneGeometry(8.6, 4.0),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    })
  );
  iface.rotation.x = -Math.PI / 2;
  iface.position.y = 0.008;
  group.add(iface);

  group.add(createProtractorArc(2.05, true, -0.05));

  const O = new THREE.Vector3(0, 0, 0);
  addDashedSegment(group, new THREE.Vector3(0, 2.75, 0), new THREE.Vector3(0, -2.25, 0), C.normal);
  group.add(createHitGlowSpot(C.incident, 0.16));

  const t1 = theta1 * DEG;
  const P = new THREE.Vector3(-2.7 * Math.sin(t1), 2.7 * Math.cos(t1), 0);
  group.add(createLaserEmitter(P, O, C.incident));
  addArrowSegment(group, P, O, 0.052, C.incident);
  addAngleArc(group, O, new THREE.Vector3(0, 1, 0), P.clone().normalize(), 0.88, C.incident);

  const lN = createLabelSprite('অভিলম্ব (N)', { border: 'rgba(203,213,225,0.85)', color: '#f8fafc', scale: 0.36 });
  lN.position.set(0, 2.98, 0.2);
  group.add(lN);

  const li = createLabelSprite(`i = ${theta1.toFixed(0)}°`, { bg: 'rgba(120,53,15,0.94)', border: 'rgba(250,204,21,0.95)', color: '#fef08a', scale: 0.39 });
  li.position.set(-Math.max(0.7, 1.15 * Math.sin(t1 * 0.65)), Math.max(1.25, 1.45 * Math.cos(t1 * 0.65)), 0.25);
  group.add(li);

  const sinT2 = (mu1 * Math.sin(t1)) / mu2;
  if (Math.abs(sinT2) > 1) {
    const R = new THREE.Vector3(2.7 * Math.sin(t1), 2.7 * Math.cos(t1), 0);
    addArrowSegment(group, O, R, 0.052, C.danger);
    spawnArrowTrack(group, tracks, [P, O, R], C.danger, { count: 2, scale: 1.02, speedFactor: 0.92 });
    addAngleArc(group, O, new THREE.Vector3(0, 1, 0), R.clone().normalize(), 0.92, C.danger);
    const lbl = createLabelSprite('পূর্ণ অভ্যন্তরীণ প্রতিফলন (TIR)', { bg: 'rgba(136,19,55,0.95)', border: 'rgba(251,113,133,0.95)', color: '#fecdd3', scale: 0.39 });
    lbl.position.set(1.65, 2.35, 0.25);
    group.add(lbl);
  } else {
    const t2 = Math.asin(sinT2);
    const R = new THREE.Vector3(2.35 * Math.sin(t2), -2.35 * Math.cos(t2), 0);
    const Pext = new THREE.Vector3(2.2 * Math.sin(t1), -2.2 * Math.cos(t1), 0);
    addDashedSegment(group, O, Pext, 0xfacc15, 0.14, 0.09, 0.55);
    addArrowSegment(group, O, R, 0.052, C.reflected);
    spawnArrowTrack(group, tracks, [P, O, R], C.incident, { count: 2, scale: 1.02, speedFactor: 0.92 });
    addAngleArc(group, O, new THREE.Vector3(0, -1, 0), R.clone().normalize(), 0.88, C.reflected);
    const lr = createLabelSprite(`r = ${(t2 * RAD).toFixed(1)}°`, { bg: 'rgba(6,78,59,0.94)', border: 'rgba(52,211,153,0.95)', color: '#d1fae5', scale: 0.4 });
    lr.position.set(Math.max(0.85, 1.35 * Math.sin(t2 * 0.7)), -1.18, 0.28);
    group.add(lr);
    const lRef = createLabelSprite('প্রতিসৃত রশ্মি', { border: 'rgba(52,211,153,0.85)', color: '#a7f3d0', scale: 0.34 });
    lRef.position.set(R.x + 0.55, R.y + 0.12, 0.2);
    group.add(lRef);
  }

  const lm1 = createLabelSprite(`১ম মাধ্যম: μ₁ = ${mu1.toFixed(2)}`, { bg: 'rgba(15,23,42,0.94)', border: 'rgba(250,204,21,0.75)', color: '#fef9c3', scale: 0.36 });
  lm1.position.set(-2.95, 1.55, 0.2);
  group.add(lm1);
  const lm2 = createLabelSprite(`২য় মাধ্যম: μ₂ = ${mu2.toFixed(2)}`, { bg: 'rgba(12,74,110,0.94)', border: 'rgba(56,189,248,0.85)', color: '#e0f2fe', scale: 0.36 });
  lm2.position.set(-2.95, -1.05, 0.2);
  group.add(lm2);
}

function buildPrismScene(group, tracks, params, _isDark, isSoftwareGl) {
  const { apexA = 60, i1 = 48.6, mu = 1.5, muEnv = 1.0, whiteLight = false } = params || {};
  const C = OPTICS_DARKROOM;

  const baseY = -1.35;
  const h = 3.0;
  const clampedHalf = Math.max(0.28, Math.min(2.6, h * Math.tan((apexA / 2) * DEG)));
  const depth = 2.6;

  group.add(createOpticalBenchFloor(true, baseY - 0.72, 22));
  buildPrismStand(group, baseY, clampedHalf * 1.4, depth * 0.75, true);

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

  const prismMesh = new THREE.Mesh(extrudeGeom, createPrismGlassMaterial(isSoftwareGl, 0x0284c7, mu));
  prismMesh.renderOrder = 2;
  group.add(prismMesh);
  group.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(extrudeGeom),
      new THREE.LineBasicMaterial({ color: 0x38bdf8, toneMapped: false, fog: false })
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

  const incDirFromNormal = n1Out.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), i1 * DEG).normalize();
  const P = Q.clone().addScaledVector(incDirFromNormal, 3.05);
  group.add(createLaserEmitter(P, Q, whiteLight ? 0xffffff : C.incident));
  addDashedSegment(group, Q.clone().addScaledVector(n1Out, 1.35), Q.clone().addScaledVector(n1In, 1.25), C.normal);

  const rayList = whiteLight
    ? SPECTRUM.map((c) => ({ color: c.color, effMu: Math.max(1.01, mu + c.dMu) }))
    : [{ color: C.incident, effMu: mu }];

  addArrowSegment(group, P, Q, 0.048, whiteLight ? 0xffffff : C.incident);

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

    const r1Dir = n1In.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), res.r1).normalize();
    const hitR = intersectRight(Q, r1Dir);
    if (!hitR) {
      const tBase = (baseY - Q.y) / r1Dir.y;
      if (tBase > 0) {
        const hitB = Q.clone().addScaledVector(r1Dir, tBase);
        addArrowSegment(group, Q, hitB, whiteLight ? 0.028 : 0.044, item.color);
        if (!whiteLight || idx === 0 || idx === rayList.length - 1) {
          spawnArrowTrack(group, tracks, [P, Q, hitB], item.color, { count: 1, scale: 0.92, speedFactor: 1.4 / item.effMu });
        }
      }
      return;
    }

    addArrowSegment(group, Q, hitR, whiteLight ? 0.028 : 0.044, item.color);
    if (idx === Math.floor(rayList.length / 2)) {
      addDashedSegment(group, hitR.clone().addScaledVector(n2Out, 1.35), hitR.clone().addScaledVector(n2Out, -1.1), C.normal);
    }

    if (res.tir) {
      const n2In = n2Out.clone().negate();
      const reflDir = r1Dir.clone().addScaledVector(n2In, -2 * r1Dir.dot(n2In)).normalize();
      const tEnd = reflDir.y < -1e-4 ? Math.min(2.6, (baseY - hitR.y) / reflDir.y) : 2.2;
      const endPt = hitR.clone().addScaledVector(reflDir, Math.max(0.4, tEnd));
      addArrowSegment(group, hitR, endPt, whiteLight ? 0.028 : 0.044, C.danger);
      if (!whiteLight || idx === 0 || idx === 3 || idx === rayList.length - 1) {
        spawnArrowTrack(group, tracks, [P, Q, hitR, endPt], C.danger, { count: 1, scale: 0.94, speedFactor: 1.35 / item.effMu });
      }
    } else {
      const outDir = n2Out.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), -res.i2).normalize();
      const S = hitR.clone().addScaledVector(outDir, 3.1);
      addArrowSegment(group, hitR, S, whiteLight ? 0.028 : 0.044, item.color);
      if (!whiteLight || idx === 0 || idx === 3 || idx === rayList.length - 1) {
        spawnArrowTrack(group, tracks, [P, Q, hitR, S], item.color, {
          count: whiteLight ? 1 : 2,
          scale: 0.96,
          speedFactor: 1.45 / item.effMu,
        });
      }
    }
  });

  const lblA = createLabelSprite(`A = ${apexA.toFixed(0)}°`, { border: 'rgba(56,189,248,0.9)', color: '#e0f2fe', scale: 0.38 });
  lblA.position.set(0, yTop + 0.5, 0.25);
  group.add(lblA);

  if (!baseTrace.tir) {
    const lblD = createLabelSprite(`δ = ${baseTrace.deltaDeg.toFixed(1)}°`, {
      bg: 'rgba(6,78,59,0.94)',
      border: 'rgba(52,211,153,0.95)',
      color: '#d1fae5',
      scale: 0.38,
    });
    lblD.position.set(clampedHalf + 1.55, baseY + h * 0.48, 0.25);
    group.add(lblD);
  } else if (baseTrace.tirFace === 2) {
    const lblTir = createLabelSprite('দ্বিতীয় তলে TIR!', {
      bg: 'rgba(136,19,55,0.94)',
      border: 'rgba(251,113,133,0.95)',
      color: '#fecdd3',
      scale: 0.38,
    });
    lblTir.position.set(clampedHalf + 1.45, baseY + h * 0.65, 0.25);
    group.add(lblTir);
  }
}

function buildLensScene(group, tracks, params, _isDark, isSoftwareGl) {
  const {
    lensType = 'convex',
    f = 1.8,
    u = 3.6,
    muLens = 1.5,
    muMedium = 1.0,
    secondLens = false,
  } = params || {};
  const C = OPTICS_DARKROOM;

  group.add(createOpticalBenchFloor(true, -2.35, 22));
  group.add(createRulerOpticalBench(true, -2.18, 12.2));
  addDashedSegment(group, new THREE.Vector3(-6.2, 0, 0), new THREE.Vector3(6.2, 0, 0), C.normal);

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
    const mesh = new THREE.Mesh(g, createPrismGlassMaterial(isSoftwareGl, isConv ? 0x0284c7 : 0x7c3aed, muLens));
    mesh.position.set(xPos, 0, 0);
    group.add(mesh);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(H, 0.048, 12, 48),
      new THREE.MeshStandardMaterial({ color: isConv ? 0x38bdf8 : 0xa78bfa, roughness: 0.25, metalness: 0.85 })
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
  addArrowSegment(group, new THREE.Vector3(objX, 0, 0), new THREE.Vector3(objX, hObj, 0), 0.058, C.reflected);
  const lObj = createLabelSprite('বস্তু', { border: 'rgba(52,211,153,0.9)', color: '#d1fae5', scale: 0.35 });
  lObj.position.set(objX, hObj + 0.42, 0.2);
  group.add(lObj);

  const objTop = new THREE.Vector3(objX, hObj, 0);
  const lensTop = new THREE.Vector3(0, hObj, 0);
  const origin = new THREE.Vector3(0, 0, 0);

  addArrowSegment(group, objTop, lensTop, 0.04, C.incident);
  addArrowSegment(group, objTop, origin, 0.04, C.refracted);

  const denom = 1 / fTotal - 1 / Math.max(0.1, u);
  if (Math.abs(denom) > 0.05) {
    const v = THREE.MathUtils.clamp(1 / denom, -7, 7);
    const hImg = (-v / u) * hObj;
    const imgTop = new THREE.Vector3(v, THREE.MathUtils.clamp(hImg, -2.5, 2.5), 0);
    if (v > 0) {
      addArrowSegment(group, lensTop, imgTop, 0.04, C.incident);
      addArrowSegment(group, origin, imgTop, 0.04, C.refracted);
      addArrowSegment(group, new THREE.Vector3(v, 0, 0), imgTop, 0.058, C.danger);
      spawnArrowTrack(group, tracks, [objTop, lensTop, imgTop], C.incident, { count: 2, scale: 0.94, speedFactor: 0.85 });
      spawnArrowTrack(group, tracks, [objTop, origin, imgTop], C.refracted, { count: 1, scale: 0.9, speedFactor: 0.85, phaseBase: 0.4 });
    } else {
      const dir1 = new THREE.Vector3().subVectors(lensTop, imgTop).normalize();
      const end1 = lensTop.clone().addScaledVector(dir1, 4.0);
      addArrowSegment(group, lensTop, end1, 0.04, C.incident);
      addDashedSegment(group, lensTop, imgTop, C.incident);
      spawnArrowTrack(group, tracks, [objTop, lensTop, end1], C.incident, { count: 2, scale: 0.94, speedFactor: 0.85 });

      const dir2 = new THREE.Vector3().subVectors(origin, objTop).normalize();
      const end2 = origin.clone().addScaledVector(dir2, 3.8);
      addArrowSegment(group, origin, end2, 0.04, C.refracted);
      addDashedSegment(group, origin, imgTop, C.refracted);
      addDashedSegment(group, new THREE.Vector3(v, 0, 0), imgTop, C.danger);
      spawnArrowTrack(group, tracks, [objTop, origin, end2], C.refracted, { count: 1, scale: 0.9, speedFactor: 0.85, phaseBase: 0.3 });
    }
    const lv = createLabelSprite(v > 0 ? `বাস্তব বিম্ব v=${v.toFixed(1)}` : 'অবাস্তব বিম্ব', {
      bg: v > 0 ? 'rgba(136,19,55,0.94)' : 'rgba(88,28,135,0.94)',
      border: v > 0 ? 'rgba(251,113,133,0.95)' : 'rgba(192,132,252,0.95)',
      color: '#f8fafc',
      scale: 0.38,
    });
    lv.position.set(v, v > 0 ? -0.68 : 0.78, 0.25);
    group.add(lv);
  }
}

function buildSphericalScene(group, tracks, params, _isDark, isSoftwareGl) {
  const { R = 2.0, u = 4.2, mu1 = 1.0, mu2 = 1.5 } = params || {};
  const C = OPTICS_DARKROOM;
  group.add(createOpticalBenchFloor(true, -2.35, 22));
  group.add(createRulerOpticalBench(true, -2.18, 12.0));
  addDashedSegment(group, new THREE.Vector3(-6, 0, 0), new THREE.Vector3(6, 0, 0), C.normal);

  const rad = Math.max(1.2, Math.min(3.5, R));
  const hemi = new THREE.Mesh(
    new THREE.SphereGeometry(rad, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.5),
    createPrismGlassMaterial(isSoftwareGl, 0x0284c7, mu2)
  );
  hemi.rotation.z = -Math.PI / 2;
  hemi.position.set(rad, 0, 0);
  group.add(hemi);

  const obj = new THREE.Vector3(-Math.min(5.2, Math.max(0.9, u)), 0, 0);
  addArrowSegment(group, new THREE.Vector3(obj.x, -0.02, 0), new THREE.Vector3(obj.x, 0.7, 0), 0.055, C.reflected);

  const hit = new THREE.Vector3(0.12, 0.85, 0);
  addArrowSegment(group, obj, hit, 0.044, C.incident);
  const denom = (mu2 - mu1) / rad - mu1 / Math.max(0.2, u);
  if (Math.abs(denom) > 0.04) {
    const v = THREE.MathUtils.clamp(mu2 / denom, -6, 6);
    const imgPt = new THREE.Vector3(v, 0, 0);
    if (v > 0) {
      addArrowSegment(group, hit, imgPt, 0.044, C.danger);
      spawnArrowTrack(group, tracks, [obj, hit, imgPt], C.incident, { count: 2, scale: 0.94, speedFactor: 0.9 });
    } else {
      const outDir = new THREE.Vector3().subVectors(hit, imgPt).normalize();
      const endPt = hit.clone().addScaledVector(outDir, 3.4);
      addArrowSegment(group, hit, endPt, 0.044, C.violet);
      addDashedSegment(group, hit, imgPt, C.violet);
      spawnArrowTrack(group, tracks, [obj, hit, endPt], C.incident, { count: 2, scale: 0.94, speedFactor: 0.9 });
    }
    addArrowSegment(group, new THREE.Vector3(v, 0, 0), new THREE.Vector3(v, v > 0 ? -0.6 : 0.6, 0), 0.05, C.danger);
  }
}

function buildEyeScene(group, tracks, params, _isDark, isSoftwareGl) {
  const { defect = 'myopia', withLens = true } = params || {};
  const C = OPTICS_DARKROOM;
  group.add(createOpticalBenchFloor(true, -2.35, 20));

  const eyeShell = new THREE.Mesh(
    new THREE.SphereGeometry(1.75, 32, 24),
    createPrismGlassMaterial(isSoftwareGl, 0x94a3b8, 1.38)
  );
  eyeShell.position.set(1.2, 0, 0);
  group.add(eyeShell);

  const eyeRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.75, 0.042, 10, 56),
    new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.85, toneMapped: false, fog: false })
  );
  eyeRing.position.set(1.2, 0, 0);
  group.add(eyeRing);

  const cornea = new THREE.Mesh(
    new THREE.CylinderGeometry(0.75, 0.75, 0.22, 24),
    createPrismGlassMaterial(isSoftwareGl, 0x38bdf8, 1.44)
  );
  cornea.rotation.z = Math.PI / 2;
  cornea.position.set(-0.35, 0, 0);
  group.add(cornea);

  const retina = new THREE.Mesh(
    new THREE.CircleGeometry(0.72, 28),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, toneMapped: false, fog: false })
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
      new THREE.TorusGeometry(0.95, 0.045, 10, 40),
      new THREE.MeshStandardMaterial({ color: defect === 'myopia' ? 0xc084fc : 0x38bdf8, roughness: 0.22, metalness: 0.85 })
    );
    rim.rotation.y = Math.PI / 2;
    rim.position.set(-1.38, 0, 0);
    group.add(rim);
  }

  const focusX = withLens ? 2.9 : defect === 'myopia' ? 1.8 : 3.9;
  [-0.56, 0.56].forEach((y, i) => {
    const A = new THREE.Vector3(-4.2, y, 0);
    const B = new THREE.Vector3(-0.35, y, 0);
    const Cpt = new THREE.Vector3(focusX, 0, 0);
    addArrowSegment(group, A, B, 0.042, C.refracted);
    addArrowSegment(group, B, Cpt, 0.042, withLens ? C.reflected : C.danger);
    spawnArrowTrack(group, tracks, [A, B, Cpt], withLens ? C.reflected : C.incident, {
      count: 2,
      scale: 0.92,
      speedFactor: 0.92,
      phaseBase: i * 0.2,
    });
  });

  const lRet = createLabelSprite('রেটিনা', { bg: 'rgba(180,83,9,0.95)', border: 'rgba(251,191,36,0.95)', color: '#fef3c7', scale: 0.36 });
  lRet.position.set(3.25, 0.98, 0.2);
  group.add(lRet);
  const lStatus = createLabelSprite(withLens ? 'সঠিক ফোকাসিং!' : defect === 'myopia' ? 'রেটিনার সামনে ফোকাস' : 'রেটিনার পেছনে ফোকাস', {
    bg: withLens ? 'rgba(6,78,59,0.95)' : 'rgba(136,19,55,0.95)',
    border: withLens ? 'rgba(52,211,153,0.95)' : 'rgba(251,113,133,0.95)',
    color: '#ffffff',
    scale: 0.38,
  });
  lStatus.position.set(1.2, 2.25, 0.2);
  group.add(lStatus);
}

function buildInstrumentScene(group, tracks, params, _isDark, isSoftwareGl) {
  const { instrument = 'telescope', tubeLen = 6.0, fe = 1.1 } = params || {};
  const C = OPTICS_DARKROOM;
  group.add(createOpticalBenchFloor(true, -2.35, 22));
  group.add(createRulerOpticalBench(true, -2.18, 12.2));
  addDashedSegment(group, new THREE.Vector3(-6, 0, 0), new THREE.Vector3(6, 0, 0), C.normal);

  const half = Math.max(2.0, Math.min(4.2, tubeLen * 0.55));
  const objRad = instrument === 'telescope' ? 1.48 : 0.78;
  const objLens = new THREE.Mesh(
    new THREE.CylinderGeometry(objRad, objRad, 0.24, 32),
    createPrismGlassMaterial(isSoftwareGl, 0x0284c7, 1.52)
  );
  objLens.rotation.z = Math.PI / 2;
  objLens.position.set(-half * 0.65, 0, 0);
  group.add(objLens);
  const oRim = new THREE.Mesh(
    new THREE.TorusGeometry(objRad, 0.046, 10, 44),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.24, metalness: 0.85 })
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
    new THREE.TorusGeometry(0.86, 0.046, 10, 40),
    new THREE.MeshStandardMaterial({ color: 0x34d399, roughness: 0.24, metalness: 0.85 })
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
    addArrowSegment(group, p0, p1, 0.042, C.incident);
    addArrowSegment(group, p1, p2, 0.042, C.refracted);
    addArrowSegment(group, p2, p3, 0.042, C.refracted);
    addArrowSegment(group, p3, p4, 0.042, C.reflected);
    spawnArrowTrack(group, tracks, [p0, p1, p2, p3, p4], C.incident, {
      count: 2,
      scale: 0.92,
      speedFactor: 0.72,
      phaseBase: i * 0.15,
    });
  });

  const lObj = createLabelSprite('অভিলক্ষ্য', { bg: 'rgba(12,74,110,0.95)', border: 'rgba(56,189,248,0.95)', color: '#e0f2fe', scale: 0.36 });
  lObj.position.set(x1, objRad + 0.45, 0.15);
  group.add(lObj);
  const lEye = createLabelSprite('অভিনেত্র', { bg: 'rgba(6,78,59,0.95)', border: 'rgba(52,211,153,0.95)', color: '#d1fae5', scale: 0.36 });
  lEye.position.set(x2, 1.32, 0.15);
  group.add(lEye);
}

function buildMirrorScene(group, tracks, params, _isDark, _isSoftwareGl) {
  const { kind = 'plane', angleDeg = 45, tiltDeg = 0, theta = 60, newtonian = false, label } = params || {};
  const C = OPTICS_DARKROOM;
  group.add(createOpticalBenchFloor(true, -2.35, 22));

  if (kind === 'angled') {
    const rad = Math.max(15, Math.min(120, theta)) * DEG;
    const arm = 3.2;
    const pivot = new THREE.Vector3(-1.3, -0.45, 0);

    // Mirror 1 (horizontal along +X)
    const m1 = createSilveredMirror(arm, 1.5, 0.14);
    m1.rotation.x = Math.PI / 2;
    m1.position.set(pivot.x + arm / 2, pivot.y + 0.65, 0);
    group.add(m1);

    // Mirror 2 rotated by theta in XZ plane (viewed from top-front tilt)
    const m2Pivot = new THREE.Group();
    m2Pivot.position.set(pivot.x, pivot.y + 0.65, 0);
    m2Pivot.rotation.y = -rad;
    const m2 = createSilveredMirror(arm, 1.5, 0.14);
    m2.rotation.x = -Math.PI / 2;
    m2.position.set(arm / 2, 0, 0);
    m2Pivot.add(m2);
    group.add(m2Pivot);

    // Object arrow between the mirrors
    const objPos = new THREE.Vector3(pivot.x + 1.85 * Math.cos(rad * 0.45), pivot.y + 0.2, 1.85 * Math.sin(rad * 0.45));
    addArrowSegment(group, objPos, objPos.clone().add(new THREE.Vector3(0, 0.95, 0)), 0.055, C.reflected);
    const hsObj = createHitGlowSpot(C.reflected, 0.14);
    hsObj.position.copy(objPos);
    group.add(hsObj);

    const nImages = Math.max(1, Math.round(360 / Math.max(15, theta)) - 1);
    const Rcirc = 1.85;
    for (let k = 1; k <= Math.min(7, nImages); k++) {
      const a = k * rad + rad * 0.45;
      const pImg = new THREE.Vector3(pivot.x + Rcirc * Math.cos(a), pivot.y + 0.2, Rcirc * Math.sin(a));
      addArrowSegment(group, pImg, pImg.clone().add(new THREE.Vector3(0, 0.85, 0)), 0.04, C.violet);
    }

    // Show reflected beam bouncing inside the corner
    const hit1 = new THREE.Vector3(pivot.x + 1.35, pivot.y + 0.65, 0.04);
    const hit2 = new THREE.Vector3(pivot.x + 2.0 * Math.cos(rad), pivot.y + 0.65, 2.0 * Math.sin(rad));
    const eyePt = new THREE.Vector3(pivot.x + 2.9, pivot.y + 0.65, 1.35);
    addArrowSegment(group, objPos.clone().setY(pivot.y + 0.65), hit1, 0.04, C.incident);
    addArrowSegment(group, hit1, hit2, 0.04, C.refracted);
    addArrowSegment(group, hit2, eyePt, 0.04, C.reflected);
    spawnArrowTrack(group, tracks, [objPos.clone().setY(pivot.y + 0.65), hit1, hit2, eyePt], C.incident, { count: 2, scale: 0.9, speedFactor: 0.85 });

    const lbl = createLabelSprite(label || `θ = ${theta}° · প্রতিবিম্ব n = ${nImages}টি`, {
      bg: 'rgba(12,74,110,0.95)',
      border: 'rgba(56,189,248,0.95)',
      color: '#e0f2fe',
      scale: 0.38,
    });
    lbl.position.set(0.2, 2.15, 0.2);
    group.add(lbl);
    return;
  }

  if (kind === 'hHalf') {
    const floorY = -1.65;
    // Standing person (height H = 2.6)
    const xPerson = -2.1;
    const xMirror = 1.65;
    addArrowSegment(group, new THREE.Vector3(xPerson, floorY, 0), new THREE.Vector3(xPerson, floorY + 2.6, 0), 0.06, C.reflected);
    const eyeY = floorY + 2.35;
    const headY = floorY + 2.6;
    const footY = floorY;

    // Wall mirror of height H/2 = 1.3 placed vertically between mid-foot-eye and mid-head-eye
    const mBot = (footY + eyeY) / 2;
    const mTop = (headY + eyeY) / 2;
    const mHeight = mTop - mBot;
    const mCenterY = (mBot + mTop) / 2;
    const mirror = createSilveredMirror(mHeight, 1.8, 0.16);
    mirror.rotation.z = Math.PI / 2;
    mirror.position.set(xMirror, mCenterY, 0);
    group.add(mirror);

    const headPt = new THREE.Vector3(xPerson, headY, 0);
    const eyePt = new THREE.Vector3(xPerson, eyeY, 0);
    const footPt = new THREE.Vector3(xPerson, footY, 0);
    const hitTop = new THREE.Vector3(xMirror, mTop, 0);
    const hitBot = new THREE.Vector3(xMirror, mBot, 0);

    addArrowSegment(group, headPt, hitTop, 0.04, C.incident);
    addArrowSegment(group, hitTop, eyePt, 0.04, C.refracted);
    addArrowSegment(group, footPt, hitBot, 0.04, C.incident);
    addArrowSegment(group, hitBot, eyePt, 0.04, C.refracted);
    spawnArrowTrack(group, tracks, [headPt, hitTop, eyePt], C.incident, { count: 2, scale: 0.9, speedFactor: 0.85 });
    spawnArrowTrack(group, tracks, [footPt, hitBot, eyePt], C.refracted, { count: 2, scale: 0.9, speedFactor: 0.85, phaseBase: 0.35 });

    // Virtual image behind mirror
    const xVirt = xMirror + (xMirror - xPerson);
    addDashedSegment(group, hitTop, new THREE.Vector3(xVirt, headY, 0), C.violet);
    addDashedSegment(group, hitBot, new THREE.Vector3(xVirt, footY, 0), C.violet);
    addDashedSegment(group, new THREE.Vector3(xVirt, footY, 0), new THREE.Vector3(xVirt, headY, 0), C.violet);

    const lbl = createLabelSprite(label || 'ন্যূনতম দর্পণ = H / 2', {
      bg: 'rgba(6,78,59,0.95)',
      border: 'rgba(52,211,153,0.95)',
      color: '#d1fae5',
      scale: 0.38,
    });
    lbl.position.set(0.3, 1.85, 0.2);
    group.add(lbl);
    return;
  }

  if (kind === 'concave') {
    group.add(createRulerOpticalBench(true, -2.18, 12.2));
    addDashedSegment(group, new THREE.Vector3(-5.8, 0, 0), new THREE.Vector3(4.5, 0, 0), C.normal);

    const dishMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.16,
      metalness: 0.88,
      roughness: 0.1,
      side: THREE.DoubleSide,
    });
    const dish = new THREE.Mesh(
      new THREE.SphereGeometry(3.2, 32, 24, 0, Math.PI * 2, 0, 0.56),
      dishMat
    );
    dish.rotation.z = -Math.PI / 2;
    dish.position.set(-0.2, 0, 0);
    group.add(dish);

    if (newtonian) {
      // Secondary 45° plane mirror redirecting light up to eyepiece
      const flatM = createSilveredMirror(1.15, 0.9, 0.12);
      flatM.position.set(1.2, 0, 0);
      flatM.rotation.z = -Math.PI / 4;
      group.add(flatM);

      [-0.78, 0.78].forEach((y, idx) => {
        const p0 = new THREE.Vector3(-4.8, y, 0);
        const p1 = new THREE.Vector3(2.9, y, 0);
        const p2 = new THREE.Vector3(1.2 + y * 0.25, y * 0.25, 0);
        const p3 = new THREE.Vector3(1.2 + y * 0.25, 2.25, 0);
        addArrowSegment(group, p0, p1, 0.04, C.incident);
        addArrowSegment(group, p1, p2, 0.04, C.refracted);
        addArrowSegment(group, p2, p3, 0.04, C.reflected);
        spawnArrowTrack(group, tracks, [p0, p1, p2, p3], C.incident, { count: 2, scale: 0.9, speedFactor: 0.8, phaseBase: idx * 0.25 });
      });

      const lSec = createLabelSprite('৪৫° সমতল গৌণ দর্পণ', {
        bg: 'rgba(120,53,15,0.95)',
        border: 'rgba(250,204,21,0.95)',
        color: '#fef08a',
        scale: 0.36,
      });
      lSec.position.set(1.2, 2.55, 0.2);
      group.add(lSec);
      return;
    }

    const objX = -1.6;
    const objH = 0.85;
    const imgX = -3.4;
    const imgH = -1.45;
    const pole = new THREE.Vector3(3.0, 0, 0);
    const focus = new THREE.Vector3(1.4, 0, 0);
    const objTop = new THREE.Vector3(objX, objH, 0);
    const imgTop = new THREE.Vector3(imgX, imgH, 0);
    const hitTop = new THREE.Vector3(2.86, objH, 0);

    addArrowSegment(group, new THREE.Vector3(objX, 0, 0), objTop, 0.055, C.reflected);
    addArrowSegment(group, new THREE.Vector3(imgX, 0, 0), imgTop, 0.055, C.danger);
    addArrowSegment(group, objTop, hitTop, 0.04, C.incident);
    addArrowSegment(group, hitTop, imgTop, 0.04, C.refracted);
    addArrowSegment(group, objTop, pole, 0.04, C.incident);
    addArrowSegment(group, pole, imgTop, 0.04, C.refracted);
    spawnArrowTrack(group, tracks, [objTop, hitTop, focus, imgTop], C.incident, { count: 2, scale: 0.92, speedFactor: 0.82 });

    const lConc = createLabelSprite(label || 'অবতল দর্পণ · বাস্তব বিবর্ধিত বিম্ব', {
      bg: 'rgba(136,19,55,0.94)',
      border: 'rgba(251,113,133,0.95)',
      color: '#ffe4e6',
      scale: 0.37,
    });
    lConc.position.set(-0.5, 2.1, 0.2);
    group.add(lConc);
    return;
  }

  // Default kind === 'plane' (Reflection Law, Glancing Deviation, and Mirror Rotation 2θ)
  const hit = new THREE.Vector3(0, -0.5, 0);
  const mirror = createSilveredMirror(6.2, 2.4, 0.22);
  mirror.position.copy(hit);
  mirror.rotation.z = -tiltDeg * DEG;
  group.add(mirror);

  const prot = createProtractorArc(2.0, false, -0.05);
  prot.position.copy(hit);
  group.add(prot);

  const incRad = THREE.MathUtils.clamp(angleDeg, 10, 80) * DEG;
  const P = new THREE.Vector3(hit.x - 3.1 * Math.sin(incRad), hit.y + 3.1 * Math.cos(incRad), 0);
  const R0 = new THREE.Vector3(hit.x + 3.1 * Math.sin(incRad), hit.y + 3.1 * Math.cos(incRad), 0);

  group.add(createLaserEmitter(P, hit, C.incident));
  const hs = createHitGlowSpot(C.incident, 0.15);
  hs.position.copy(hit);
  group.add(hs);

  addDashedSegment(group, hit, new THREE.Vector3(hit.x, hit.y + 2.6, 0), C.normal);
  addArrowSegment(group, P, hit, 0.048, C.incident);

  if (tiltDeg > 0) {
    // Original reflected ray dashed, new reflected ray rotated by 2*tiltDeg
    addDashedSegment(group, hit, R0, C.reflected);
    const rotRad = (angleDeg + 2 * tiltDeg) * DEG;
    const R1 = new THREE.Vector3(hit.x + 3.1 * Math.sin(rotRad), hit.y + 3.1 * Math.cos(rotRad), 0);
    addArrowSegment(group, hit, R1, 0.048, C.danger);
    spawnArrowTrack(group, tracks, [P, hit, R1], C.incident, { count: 2, scale: 0.96, speedFactor: 0.9 });
    addAngleArc(group, hit, new THREE.Vector3().subVectors(R0, hit), new THREE.Vector3().subVectors(R1, hit), 1.45, C.danger);

    const lbl = createLabelSprite(label || `দর্পণ θ=${tiltDeg}° ⇒ রশ্মি 2θ=${2 * tiltDeg}°`, {
      bg: 'rgba(136,19,55,0.95)',
      border: 'rgba(251,113,133,0.95)',
      color: '#ffe4e6',
      scale: 0.38,
    });
    lbl.position.set(1.2, 2.25, 0.2);
    group.add(lbl);
  } else {
    addArrowSegment(group, hit, R0, 0.048, C.reflected);
    spawnArrowTrack(group, tracks, [P, hit, R0], C.incident, { count: 2, scale: 0.96, speedFactor: 0.9 });
    addAngleArc(group, hit, new THREE.Vector3(0, 1, 0), new THREE.Vector3(-Math.sin(incRad), Math.cos(incRad), 0), 1.15, C.incident);
    addAngleArc(group, hit, new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.sin(incRad), Math.cos(incRad), 0), 1.15, C.reflected);

    const dev = 180 - 2 * angleDeg;
    const lbl = createLabelSprite(label || `i = r = ${angleDeg}° · বিচ্যুতি δ = ${dev}°`, {
      bg: 'rgba(120,53,15,0.95)',
      border: 'rgba(250,204,21,0.95)',
      color: '#fef08a',
      scale: 0.38,
    });
    lbl.position.set(0, 2.4, 0.2);
    group.add(lbl);
  }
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
    configureOpticalRenderer(renderer, isSoftwareGl);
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
    camera.position.set(0.4, 2.35, 9.2);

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
        animRef.current.progress = (animRef.current.progress + dt * 0.34) % 1.0;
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
    else if (mode === 'mirror') buildMirrorScene(content, tracks, params, isDark, isSoftwareGl);
    else buildPrismScene(content, tracks, params, isDark, isSoftwareGl);

    animRef.current.tracks = tracks;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, paramsKey, isDark]);

  return (
    <div className={`relative w-full overflow-hidden rounded-2xl border border-slate-700/80 bg-[#07111f] shadow-lg ${className}`}>
      <div
        ref={mountRef}
        className="sim-canvas-stage h-[335px] w-full sm:h-[400px]"
        aria-label={title}
      />
      <div className="pointer-events-none absolute left-2.5 top-2.5 rounded-lg bg-slate-900/90 border border-sky-400/35 px-2.5 py-1 text-[11px] font-bold text-white">
        {title}
      </div>
      <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3 py-1.5 text-xs font-bold text-white shadow-md hover:bg-sky-400 active:scale-95 transition"
        >
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          {playing ? 'বিরতি' : 'প্লে করুন'}
        </button>
        <button
          type="button"
          onClick={() => { animRef.current.progress = 0; setPlaying(true); }}
          className="inline-flex items-center justify-center rounded-xl bg-slate-800/90 p-1.5 text-white border border-white/15 hover:bg-slate-700 transition"
          aria-label="পুনরায় চালান"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="pointer-events-none absolute bottom-2.5 right-2.5 rounded-lg bg-slate-900/85 border border-white/15 px-2 py-0.5 text-[10px] font-semibold text-slate-200">
        ড্র্যাগ করে ঘোরান · জুম
      </div>
    </div>
  );
}
