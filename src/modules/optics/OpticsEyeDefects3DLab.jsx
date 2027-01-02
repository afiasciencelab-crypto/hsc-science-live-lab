import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CheckCircle2, Eye, Glasses, Pause, Play, RotateCcw } from 'lucide-react';
import { FormulaRenderer } from '../../components/FormulaRenderer';
import { RichMathText } from '../../components/RichMathText';
import { StickyCanvasShell } from '../../components/StickyCanvasShell';
import {
  OPTICS_DARKROOM,
  addArrowSegment,
  addDashedSegment,
  addStudioLighting,
  configureOpticalRenderer,
  createLabelSprite,
  createOpticalBenchFloor,
  createPrismGlassMaterial,
  detectSoftwareGl,
  disposeObject,
  scheduleAfterDraw,
  setupStudioEnvironment,
  spawnArrowTrack,
  updateArrowTrack,
  useIsDarkMode,
} from './optics3DUtils';

const LAB_MODES = [
  { id: 'myopia', label: 'মায়োপিয়া (হ্রস্বদৃষ্টি)' },
  { id: 'hyperopia', label: 'হাইপারমেট্রোপিয়া (দীর্ঘদৃষ্টি)' },
  { id: 'accommodation', label: 'উপযোজন ও স্বাভাবিক চোখ' },
  { id: 'presbyopia', label: 'প্রেসবায়োপিয়া ও বিষমদৃষ্টি' },
];

const DEFECT_COMPARE_TABLE = [
  {
    name: 'মায়োপিয়া (হ্রস্বদৃষ্টি)',
    cause: 'অক্ষিগোলকের ব্যাসার্ধ বেড়ে যাওয়া বা চক্ষু লেন্সের অভিসারী ক্ষমতা বৃদ্ধি পাওয়া',
    focus: 'দূরবর্তী বস্তুর প্রতিবিম্ব রেটিনার সামনে গঠিত হয়',
    lens: 'অবতল (অপসারী / ঋণাত্মক ক্ষমতা) লেন্স',
    formula: 'P = -100 / (d_far - x)',
  },
  {
    name: 'হাইপারমেট্রোপিয়া (দীর্ঘদৃষ্টি)',
    cause: 'অক্ষিগোলকের ব্যাসার্ধ কমে যাওয়া বা চক্ষু লেন্সের ফোকাস দূরত্ব বেড়ে যাওয়া',
    focus: 'নিকটবস্তুর প্রতিবিম্ব রেটিনার পেছনে গঠিত হয়',
    lens: 'উত্তল (অভিসারী / ধনাত্মক ক্ষমতা) লেন্স',
    formula: 'P = 100/D - 100/d_near',
  },
  {
    name: 'প্রেসবায়োপিয়া (চালশে)',
    cause: 'বয়স বাড়লে সিলিয়ারি পেশি দুর্বল হয়ে লেন্সের উপযোজন ক্ষমতা হ্রাস পাওয়া',
    focus: 'দূর ও নিকট—উভয় দৃষ্টিই ঝাপসা হয়',
    lens: 'বাইফোকাল লেন্স (উপরে অবতল, নিচে উত্তল)',
    formula: 'Add = P_near - P_dist',
  },
  {
    name: 'অ্যাস্টিগমাটিজম (বিষমদৃষ্টি)',
    cause: 'কর্নিয়ার বক্রতা উল্লম্ব ও অনুভূমিক তলে অসমান হওয়া',
    focus: 'উভয় অক্ষের আলোকরশ্মি একই বিন্দুতে মিলিত হয় না',
    lens: 'নলাকার বা টোরিক (Cylindrical) লেন্স',
    formula: 'নির্দিষ্ট অক্ষে (Axis) নলাকার ক্ষমতা',
  },
];

const WORKED_EXAMPLES = [
  {
    title: 'হ্রস্বদৃষ্টি (Myopia) সংশোধনের চশমার ক্ষমতা নির্ণয়',
    problem: 'একজন মায়োপিয়া আক্রান্ত ব্যক্তি 125 cm-এর বেশি দূরের বস্তু স্পষ্ট দেখতে পান না। অসীম দূরের বস্তু দেখার জন্য তাঁর কত ক্ষমতার চশমা প্রয়োজন?',
    latex: 'f = -d_{\\text{far}} = -125\\text{ cm} = -1.25\\text{ m} \\implies P = \\frac{1}{f} = -\\frac{1}{1.25} = -0.80\\text{ D}',
    steps: [
      'অসীমে (u = ∞) থাকা বস্তুর অসদ প্রতিবিম্ব রোগীর দূরবিন্দুতে (v = −125 cm) তৈরি করতে হবে।',
      'লেন্স সূত্র অনুযায়ী 1/f = 1/∞ + 1/(−125) ⇒ f = −125 cm = −1.25 m।',
      'ঋণাত্মক চিহ্ন নির্দেশ করে চশমাটি অবতল (অপসারী) এবং ক্ষমতা −0.80 D।',
    ],
    ans: 'P = −0.80 D (অবতল লেন্স)',
  },
  {
    title: 'দীর্ঘদৃষ্টি (Hyperopia) ও স্পষ্ট দর্শনের ন্যূনতম দূরত্ব',
    problem: 'একজন দীর্ঘদৃষ্টিসম্পন্ন ব্যক্তির নিকটবিন্দু 75 cm। 25 cm দূরত্বে রেখে বই পড়তে চাইলে কত ক্ষমতার উত্তল লেন্স ব্যবহার করতে হবে?',
    latex: '\\frac{1}{f} = \\frac{1}{25} - \\frac{1}{75} = \\frac{3 - 1}{75} = \\frac{2}{75}\\text{ cm}^{-1} \\implies P = \\frac{200}{75} = +2.67\\text{ D}',
    steps: [
      'বস্তুর দূরত্ব u = 25 cm; চশমাটি রোগীর নিকটবিন্দুতে অসদ বিম্ব গঠন করবে (v = −75 cm)।',
      '1/f = 1/u + 1/v = 1/25 − 1/75 = 2/75 cm⁻¹ ⇒ f = +37.5 cm = +0.375 m।',
      'ক্ষমতা P = 100 / 37.5 = +2.67 D (উত্তল লেন্স)।',
    ],
    ans: 'P = +2.67 D (উত্তল লেন্স)',
  },
  {
    title: 'চোখ ও চশমার মধ্যবর্তী ব্যবধান (x) থাকলে সংশোধিত ক্ষমতা',
    problem: 'একজন ব্যক্তি চোখ থেকে 100 cm দূরের বস্তু পর্যন্ত দেখতে পান। তিনি চোখ থেকে 2 cm সামনে চশমা পরলে অসীমের বস্তু দেখার জন্য চশমার ক্ষমতা কত হবে?',
    latex: 'f = -(d_{\\text{far}} - x) = -(100 - 2) = -98\\text{ cm} \\implies P = -\\frac{100}{98} \\approx -1.02\\text{ D}',
    steps: [
      'চশমা ও চোখের দূরত্ব x = 2 cm হওয়ায় চশমা থেকে দূরবিন্দুর দূরত্ব = (100 − 2) = 98 cm।',
      'অতএব চশমার ফোকাস দূরত্ব f = −98 cm = −0.98 m।',
      'প্রয়োজনীয় ক্ষমতা P = −1 / 0.98 = −1.02 D।',
    ],
    ans: 'P ≈ −1.02 D (অবতল লেন্স)',
  },
];

const EYE_MCQS = [
  {
    q: 'স্বাভাবিক চোখের জন্য স্পষ্ট দর্শনের ন্যূনতম দূরত্ব (নিকটবিন্দু) ও দূরবিন্দু কত?',
    opts: ['25 cm ও ∞', '25 m ও ∞', '50 cm ও 100 cm', '10 cm ও 25 cm'],
    ans: 0,
    exp: 'সুস্থ স্বাভাবিক মানুষের চোখের নিকটবিন্দু 25 cm (D = 25 cm) এবং দূরবিন্দু অসীম (∞)।',
  },
  {
    q: 'কোন ত্রুটিতে দূরবর্তী বস্তুর প্রতিবিম্ব রেটিনার সামনে গঠিত হয়?',
    opts: ['হাইপারমেট্রোপিয়া', 'মায়োপিয়া', 'প্রেসবায়োপিয়া', 'অ্যাস্টিগমাটিজম'],
    ans: 1,
    exp: 'মায়োপিয়া (হ্রস্বদৃষ্টি) হলে অক্ষিগোলক লম্বা বা লেন্স বেশি অভিসারী হওয়ায় দূরবর্তী রশ্মি রেটিনার আগেই মিলিত হয়।',
  },
  {
    q: '−2.5 D ক্ষমতার চশমা কোন চোখের ত্রুটি ও কত দূরবিন্দু সংশোধনের জন্য ব্যবহৃত হয়?',
    opts: ['দীর্ঘদৃষ্টি, 40 cm', 'হ্রস্বদৃষ্টি, 40 cm', 'হ্রস্বদৃষ্টি, 250 cm', 'বিষমদৃষ্টি, 25 cm'],
    ans: 1,
    exp: 'ঋণাত্মক ক্ষমতা মানে অবতল লেন্স (মায়োপিয়া)। f = 100 / (−2.5) = −40 cm ⇒ দূরবিন্দু 40 cm।',
  },
  {
    q: 'চোখের উপযোজন (Accommodation) প্রক্রিয়ায় চক্ষু লেন্সের ফোকাস দূরত্ব পরিবর্তন করে কোনটি?',
    opts: ['আইরিশ', 'রেটিনা', 'সিলিয়ারি পেশি', 'অপটিক স্নায়ু'],
    ans: 2,
    exp: 'সিলিয়ারি পেশি সংকোচন-প্রসারণের মাধ্যমে চক্ষু লেন্সের বক্রতা ও পুরুত্ব বদলে ফোকাস দূরত্ব নিয়ন্ত্রণ করে।',
  },
  {
    q: 'অ্যাস্টিগমাটিজম বা বিষমদৃষ্টি দূর করতে কোন ধরনের লেন্স ব্যবহার করা হয়?',
    opts: ['উত্তল লেন্স', 'অবতল লেন্স', 'বাইফোকাল লেন্স', 'নলাকার (Cylindrical) লেন্স'],
    ans: 3,
    exp: 'কর্নিয়ার অসমান বক্রতা সংশোধনের জন্য নির্দিষ্ট অক্ষে নলাকার (Cylindrical / Toric) লেন্স ব্যবহার করা হয়।',
  },
];

function createProfileLensMesh(radius, centerHalf, edgeHalf, tint, isSoftwareGl, mu = 1.52) {
  const steps = 16;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const r = (i / steps) * radius;
    const t = r / radius;
    const hx = centerHalf * (1 - t * t) + edgeHalf * t * t;
    pts.push(new THREE.Vector2(r, hx));
  }
  for (let i = steps; i >= 0; i--) {
    const r = (i / steps) * radius;
    const t = r / radius;
    const hx = centerHalf * (1 - t * t) + edgeHalf * t * t;
    pts.push(new THREE.Vector2(r, -hx));
  }
  const geom = new THREE.LatheGeometry(pts, 40);
  geom.rotateZ(Math.PI / 2);
  return new THREE.Mesh(geom, createPrismGlassMaterial(isSoftwareGl, tint, mu));
}

function createSpectacleAssembly(kind, xPos, isSoftwareGl) {
  const g = new THREE.Group();
  g.position.set(xPos, 0, 0);
  const rad = 1.32;

  if (kind === 'bifocal') {
    // Upper half concave (distance) + lower half convex (reading)
    const upperLens = createProfileLensMesh(rad, 0.06, 0.22, 0x818cf8, isSoftwareGl, 1.52);
    upperLens.scale.set(1, 0.5, 1);
    upperLens.position.y = 0.64;
    g.add(upperLens);

    const lowerLens = createProfileLensMesh(rad, 0.24, 0.06, 0x38bdf8, isSoftwareGl, 1.55);
    lowerLens.scale.set(1, 0.5, 1);
    lowerLens.position.y = -0.64;
    g.add(lowerLens);

    // Bifocal dividing line across center
    const divLine = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.032, 0.9),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, toneMapped: false, fog: false })
    );
    g.add(divLine);
  } else if (kind === 'cylindrical') {
    // Cylindrical vertical-axis glass plate
    const cylGeom = new THREE.CylinderGeometry(1.45, 1.45, 2.55, 28, 1, false, -0.42, 0.84);
    cylGeom.rotateY(Math.PI);
    const cylMesh = new THREE.Mesh(cylGeom, createPrismGlassMaterial(isSoftwareGl, 0x2dd4bf, 1.54));
    cylMesh.position.x = 1.24;
    g.add(cylMesh);
  } else if (kind === 'concave') {
    g.add(createProfileLensMesh(rad, 0.065, 0.24, 0x818cf8, isSoftwareGl, 1.52));
  } else {
    g.add(createProfileLensMesh(rad, 0.24, 0.055, 0x38bdf8, isSoftwareGl, 1.52));
  }

  // Sleek titanium spectacle frame rim & bridge
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.25,
    metalness: 0.88,
  });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(rad + 0.02, 0.048, 14, 48), frameMat);
  rim.rotation.y = Math.PI / 2;
  g.add(rim);

  const noseStem = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.55, 12), frameMat);
  noseStem.position.set(0, -rad - 0.28, 0);
  g.add(noseStem);

  const standFoot = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.14, 0.72),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.7 })
  );
  standFoot.position.set(0, -1.94, 0);
  g.add(standFoot);

  return g;
}

function createEyeballCutaway({ eyeCenterX, axialScale, accommodationFactor, isSoftwareGl, focusStatus }) {
  const g = new THREE.Group();
  const radius = 1.65;
  const scaledCenterX = eyeCenterX;

  // 1. Back hemisphere sclera shell (z <= 0 cutaway so interior rays are 100% visible)
  const scleraGeom = new THREE.SphereGeometry(radius, 40, 28, Math.PI, Math.PI, 0, Math.PI);
  scleraGeom.scale(axialScale, 1, 1);
  const scleraMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e3a5f,
    emissive: 0x0f172a,
    emissiveIntensity: 0.25,
    transparent: true,
    opacity: 0.48,
    roughness: 0.28,
    metalness: 0.08,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const sclera = new THREE.Mesh(scleraGeom, scleraMat);
  sclera.position.x = scaledCenterX;
  g.add(sclera);

  // 2. Glowing equatorial cutaway rim in XY plane
  const rimPts = [];
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    rimPts.push(new THREE.Vector3(scaledCenterX + Math.cos(a) * radius * axialScale, Math.sin(a) * radius, 0));
  }
  const rimCurve = new THREE.CatmullRomCurve3(rimPts, true);
  const rimTube = new THREE.Mesh(
    new THREE.TubeGeometry(rimCurve, 64, 0.036, 10, true),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false, fog: false })
  );
  g.add(rimTube);

  // 3. Retina curved inner arc + glowing Macula (Yellow Spot)
  const retinaPts = [];
  for (let i = -32; i <= 32; i++) {
    const a = (i / 32) * 1.05; // back arc around x = +radius
    retinaPts.push(
      new THREE.Vector3(
        scaledCenterX + Math.cos(a) * (radius - 0.07) * axialScale,
        Math.sin(a) * (radius - 0.07),
        0.02
      )
    );
  }
  const retinaCurve = new THREE.CatmullRomCurve3(retinaPts, false);
  const retinaTube = new THREE.Mesh(
    new THREE.TubeGeometry(retinaCurve, 40, 0.055, 10, false),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, toneMapped: false, fog: false })
  );
  g.add(retinaTube);

  const retinaX = scaledCenterX + (radius - 0.07) * axialScale;
  const maculaRing = new THREE.Mesh(
    new THREE.RingGeometry(0.08, 0.16, 28),
    new THREE.MeshBasicMaterial({
      color: focusStatus === 'sharp' ? 0x4ade80 : 0xfacc15,
      side: THREE.DoubleSide,
      toneMapped: false,
      fog: false,
    })
  );
  maculaRing.rotation.y = Math.PI / 2;
  maculaRing.position.set(retinaX - 0.02, 0, 0);
  g.add(maculaRing);

  // Optic nerve bundle exiting rear-lower right
  const nerveDir = new THREE.Vector3(0.85, -0.28, -0.18).normalize();
  const nerveStart = new THREE.Vector3(scaledCenterX + radius * axialScale * 0.92, -0.45, -0.15);
  const nerveMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.22, 0.72, 16),
    new THREE.MeshStandardMaterial({ color: 0xfde68a, emissive: 0xd97706, emissiveIntensity: 0.22, roughness: 0.45 })
  );
  nerveMesh.position.copy(nerveStart).addScaledVector(nerveDir, 0.34);
  nerveMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), nerveDir);
  g.add(nerveMesh);

  // 4. Protruding Cornea Dome at front of eyeball
  const corneaX = scaledCenterX - radius * axialScale;
  const corneaGeom = new THREE.SphereGeometry(0.88, 28, 20, Math.PI * 0.55, Math.PI * 0.9, 0.35, Math.PI - 0.7);
  const corneaMat = createPrismGlassMaterial(isSoftwareGl, 0x7dd3fc, 1.38);
  corneaMat.opacity = 0.42;
  const cornea = new THREE.Mesh(corneaGeom, corneaMat);
  cornea.position.set(corneaX + 0.42, 0, 0);
  g.add(cornea);

  // 5. Iris aperture & dark Pupil ring
  const irisX = corneaX + 0.28;
  const iris = new THREE.Mesh(
    new THREE.RingGeometry(0.56, 0.86, 32),
    new THREE.MeshStandardMaterial({ color: 0x0d9488, emissive: 0x0f766e, emissiveIntensity: 0.28, side: THREE.DoubleSide })
  );
  iris.rotation.y = Math.PI / 2;
  iris.position.set(irisX, 0, 0);
  g.add(iris);

  // 6. Dynamic Crystalline Eye Lens + Ciliary Muscles
  const lensX = corneaX + 0.56;
  const centerBulge = 0.16 + accommodationFactor * 0.17;
  const eyeLens = createProfileLensMesh(0.76, centerBulge, 0.04, 0x38bdf8, isSoftwareGl, 1.42);
  eyeLens.position.set(lensX, 0, 0);
  g.add(eyeLens);

  const ciliaryColor = accommodationFactor > 0.45 ? 0xf59e0b : 0xf43f5e;
  const ciliaryMat = new THREE.MeshStandardMaterial({
    color: ciliaryColor,
    emissive: ciliaryColor,
    emissiveIntensity: 0.35,
    roughness: 0.4,
  });
  [-1, 1].forEach((sgn) => {
    const muscle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.36, 12), ciliaryMat);
    muscle.position.set(lensX, sgn * 0.94, 0);
    g.add(muscle);
  });

  // Ground support stand under eyeball
  const standMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.75 });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.32, 16), standMat);
  stem.position.set(scaledCenterX, -radius - 0.15, 0);
  g.add(stem);

  return { group: g, lensX, retinaX, corneaX };
}

function createFocusIndicator(x, y, isSharp) {
  const g = new THREE.Group();
  g.position.set(x, y, 0.04);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.07, 0.16, 28),
    new THREE.MeshBasicMaterial({
      color: isSharp ? 0x4ade80 : 0xfb7185,
      side: THREE.DoubleSide,
      toneMapped: false,
      fog: false,
    })
  );
  ring.rotation.y = Math.PI / 2;
  const inner = new THREE.Mesh(
    new THREE.CircleGeometry(0.068, 24),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      toneMapped: false,
      fog: false,
    })
  );
  inner.rotation.y = Math.PI / 2;
  g.add(ring, inner);
  g.renderOrder = 22;
  return g;
}

export function OpticsEyeDefects3DLab({ activeTab = 'simulation' }) {
  const isDark = useIsDarkMode();
  const [mode, setMode] = useState('myopia');
  const [withGlasses, setWithGlasses] = useState(false);

  // Myopia parameters
  const [myopiaFarCm, setMyopiaFarCm] = useState(125);
  const [lensGapCm, setLensGapCm] = useState(0);

  // Hyperopia parameters
  const [hyperNearCm, setHyperNearCm] = useState(75);
  const [desiredNearCm, setDesiredNearCm] = useState(25);

  // Accommodation parameters
  const [objDistCm, setObjDistCm] = useState(80);

  // Presbyopia / Astigmatism parameters
  const [presbySub, setPresbySub] = useState('bifocal');
  const [presbyFarCm, setPresbyFarCm] = useState(160);
  const [presbyNearCm, setPresbyNearCm] = useState(65);
  const [astigCylD, setAstigCylD] = useState(1.75);

  const [playing, setPlaying] = useState(true);
  const [mcqPicks, setMcqPicks] = useState({});

  const mountRef = useRef(null);
  const threeRef = useRef(null);
  const animRef = useRef({ progress: 0, playing: true, tracks: [] });

  useEffect(() => {
    animRef.current.playing = playing;
  }, [playing]);

  // Physics calculations for display & 3D solver
  const myopiaPower = -100 / Math.max(15, myopiaFarCm - lensGapCm);
  const hyperU = Math.max(10, desiredNearCm - lensGapCm);
  const hyperV = Math.max(hyperU + 5, hyperNearCm - lensGapCm);
  const hyperPower = 100 / hyperU - 100 / hyperV;

  // Normal eye optical power ~ 58.82 D at infinity (f_eye ≈ 1.7 cm), + accommodation
  const accommodationAdd = objDistCm >= 25 ? 100 / objDistCm : 4.0; // max 4 D at 25 cm
  const eyePowerD = 58.82 + accommodationAdd;
  const eyeFocalMm = 1000 / eyePowerD;
  const accommodationRatio = Math.min(1, Math.max(0, (100 / Math.max(25, objDistCm)) / 4.0));

  const presbyDistPower = -100 / Math.max(30, presbyFarCm);
  const presbyNearTotal = 100 / 25 - 100 / Math.max(30, presbyNearCm);
  const presbyAddPower = presbyNearTotal - presbyDistPower;

  useEffect(() => {
    if (activeTab !== 'simulation') return undefined;
    const container = mountRef.current;
    if (!container) return undefined;

    const isSoftwareGl = detectSoftwareGl();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'default',
    });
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

    const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 90);
    camera.position.set(0.15, 1.85, 11.4);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4.2;
    controls.maxDistance = 24.0;
    controls.target.set(0.15, -0.05, 0);

    const root = new THREE.Group();
    scene.add(root);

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
      for (let i = 0; i < tracks.length; i++) updateArrowTrack(tracks[i], animRef.current.progress);
      controls.update();
      renderer.render(scene, camera);
      if (isSoftwareGl) scheduleAfterDraw(renderer, () => disposed, (t) => { frameId = t; }, tick);
      else frameId = requestAnimationFrame(tick);
    };
    threeRef.current = { root, camera, controls, isSoftwareGl };

    const ro = new ResizeObserver(() => {
      if (disposed || !container) return;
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

  // Camera framing when switching sub-modes
  useEffect(() => {
    const api = threeRef.current;
    if (!api) return;
    if (mode === 'presbyopia' && presbySub === 'astigmatism') {
      api.camera.position.set(1.2, 2.55, 10.6);
      api.controls.target.set(0.2, 0.0, 0);
    } else {
      api.camera.position.set(0.15, 1.85, 11.4);
      api.controls.target.set(0.15, -0.05, 0);
    }
    api.controls.update();
  }, [mode, presbySub]);

  // Rebuild 3D anatomical eye, spectacle lens, and accurate optical ray traces
  useEffect(() => {
    const api = threeRef.current;
    if (!api) return;
    const { root, isSoftwareGl } = api;
    while (root.children.length > 0) {
      const c = root.children[0];
      root.remove(c);
      disposeObject(c);
    }

    const tracks = [];
    root.add(createOpticalBenchFloor(isDark, -2.06, 24));

    // Optical axis guide
    addDashedSegment(root, new THREE.Vector3(-5.8, 0, 0), new THREE.Vector3(4.5, 0, 0), OPTICS_DARKROOM.normal, 0.16, 0.1, 0.72);

    const specX = -1.35 - (lensGapCm * 0.14);
    const eyeCenterX = 2.02;

    let axialScale = 1.0;
    let accomFactor = 0.25;
    let isSharpFocus = true;

    if (mode === 'myopia') {
      axialScale = 1.12;
      accomFactor = 0.15;
      isSharpFocus = withGlasses;
    } else if (mode === 'hyperopia') {
      axialScale = 0.90;
      accomFactor = 0.85;
      isSharpFocus = withGlasses;
    } else if (mode === 'accommodation') {
      axialScale = 1.0;
      accomFactor = accommodationRatio;
      isSharpFocus = objDistCm >= 25;
    } else if (mode === 'presbyopia') {
      axialScale = 1.02;
      accomFactor = 0.12;
      isSharpFocus = withGlasses;
    }

    const { group: eyeGroup, lensX, retinaX } = createEyeballCutaway({
      eyeCenterX,
      axialScale,
      accommodationFactor: accomFactor,
      isSoftwareGl,
      focusStatus: isSharpFocus ? 'sharp' : 'blur',
    });
    root.add(eyeGroup);
    const lRetina = createLabelSprite('রেটিনা (পীতবিন্দু)', {
      color: '#fde68a',
      border: 'rgba(245,158,11,0.75)',
      scale: 0.36,
    });
    lRetina.position.set(retinaX + 0.1, 1.98, 0.1);
    root.add(lRetina);

    const lEyeLens = createLabelSprite('চক্ষু লেন্স', {
      color: '#7dd3fc',
      border: 'rgba(56,189,248,0.75)',
      scale: 0.36,
    });
    lEyeLens.position.set(lensX, -1.92, 0.15);
    root.add(lEyeLens);

    // =========================================================
    // MODE 1: MYOPIA (অসীম রশ্মি -> রেটিনার আগে / অবতল চশমায় রেটিনায়)
    // =========================================================
    if (mode === 'myopia') {
      const startX = -5.3;
      const specH = 0.56;
      const farX = -3.85; // Virtual far point marker in front of eye

      if (withGlasses) {
        root.add(createSpectacleAssembly('concave', specX, isSoftwareGl));
        const lSpec = createLabelSprite(`অবতল চশমা (${myopiaPower.toFixed(2)} D)`, {
          color: '#c4b5fd',
          border: 'rgba(139,92,246,0.78)',
          scale: 0.38,
        });
        lSpec.position.set(specX - 0.15, 1.98, 0.15);
        root.add(lSpec);
      }

      // Far point vertical dashed reference marker
      addDashedSegment(root, new THREE.Vector3(farX, -0.95, 0), new THREE.Vector3(farX, 0.95, 0), 0xc084fc, 0.12, 0.08, 0.9);
      const lFar = createLabelSprite(`দূরবিন্দু (${myopiaFarCm} cm)`, {
        color: '#e9d5ff',
        border: 'rgba(192,132,252,0.75)',
        scale: 0.35,
      });
      lFar.position.set(farX, -1.32, 0.15);
      root.add(lFar);

      const errShift = 0.72 + ((250 - Math.min(240, myopiaFarCm)) / 210) * 0.45;
      const focusX = withGlasses ? retinaX : retinaX - errShift;

      [-1, 1].forEach((sgn, idx) => {
        const pStart = new THREE.Vector3(startX, sgn * specH, 0);
        if (withGlasses) {
          const pSpec = new THREE.Vector3(specX, sgn * specH, 0);
          const dirDiv = new THREE.Vector3(specX - farX, sgn * specH, 0).normalize();
          const tEye = (lensX - specX) / dirDiv.x;
          const pLens = pSpec.clone().addScaledVector(dirDiv, tEye);
          const pFocus = new THREE.Vector3(focusX, 0, 0);

          addArrowSegment(root, pStart, pSpec, 0.036, OPTICS_DARKROOM.incident);
          addArrowSegment(root, pSpec, pLens, 0.036, OPTICS_DARKROOM.refracted);
          addArrowSegment(root, pLens, pFocus, 0.036, OPTICS_DARKROOM.emergent);
          addDashedSegment(root, pSpec, new THREE.Vector3(farX, 0, 0), OPTICS_DARKROOM.violet, 0.12, 0.09, 0.85);

          spawnArrowTrack(root, tracks, [pStart, pSpec, pLens, pFocus], OPTICS_DARKROOM.emergent, {
            count: 2,
            scale: 0.94,
            speedFactor: 0.88,
            phaseBase: idx * 0.18,
          });
        } else {
          const pLens = new THREE.Vector3(lensX, sgn * specH, 0);
          const pFocus = new THREE.Vector3(focusX, 0, 0);
          // Continuing blur cone hitting retina
          const dirPost = new THREE.Vector3().subVectors(pFocus, pLens).normalize();
          const tRet = (retinaX - focusX) / dirPost.x;
          const pRet = pFocus.clone().addScaledVector(dirPost, tRet);

          addArrowSegment(root, pStart, pLens, 0.036, OPTICS_DARKROOM.incident);
          addArrowSegment(root, pLens, pFocus, 0.036, OPTICS_DARKROOM.danger);
          addArrowSegment(root, pFocus, pRet, 0.028, OPTICS_DARKROOM.danger);

          spawnArrowTrack(root, tracks, [pStart, pLens, pFocus, pRet], OPTICS_DARKROOM.incident, {
            count: 2,
            scale: 0.94,
            speedFactor: 0.88,
            phaseBase: idx * 0.18,
          });
        }
      });

      root.add(createFocusIndicator(focusX, 0, withGlasses));
      const lFocus = createLabelSprite(withGlasses ? 'সঠিক ফোকাস (রেটিনায়)' : 'ফোকাস রেটিনার আগে!', {
        color: withGlasses ? '#86efac' : '#fda4af',
        border: withGlasses ? 'rgba(74,222,128,0.8)' : 'rgba(251,113,133,0.82)',
        scale: 0.36,
      });
      lFocus.position.set(focusX - 0.15, -1.96, 0.2);
      root.add(lFocus);

      const lSrc = createLabelSprite('অসীম থেকে সমান্তরাল রশ্মি', { color: '#fde047', border: 'rgba(250,204,21,0.72)', scale: 0.35 });
      lSrc.position.set(-4.35, 1.38, 0.15);
      root.add(lSrc);
    }

    // =========================================================
    // MODE 2: HYPEROPIA (নিকটবস্তু -> রেটিনার পেছনে / উত্তল চশমায় রেটিনায়)
    // =========================================================
    else if (mode === 'hyperopia') {
      const objX = -4.35;
      const objPoint = new THREE.Vector3(objX, 0, 0);
      const virtNearX = -5.65;

      // Bright glowing luminous object point/candle at D = 25 cm
      const candleStem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.08, 0.72, 14),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.4 })
      );
      candleStem.position.set(objX, -0.38, 0);
      root.add(candleStem);
      const lObj = createLabelSprite(`নিকটবস্তু (${desiredNearCm} cm)`, { color: '#fde047', border: 'rgba(250,204,21,0.75)', scale: 0.36 });
      lObj.position.set(objX, -1.32, 0.15);
      root.add(lObj);

      if (withGlasses) {
        root.add(createSpectacleAssembly('convex', specX, isSoftwareGl));
        const lSpec = createLabelSprite(`উত্তল চশমা (+${hyperPower.toFixed(2)} D)`, {
          color: '#7dd3fc',
          border: 'rgba(56,189,248,0.8)',
          scale: 0.38,
        });
        lSpec.position.set(specX - 0.1, 1.98, 0.15);
        root.add(lSpec);

        addDashedSegment(root, new THREE.Vector3(virtNearX, -0.9, 0), new THREE.Vector3(virtNearX, 0.9, 0), OPTICS_DARKROOM.violet, 0.12, 0.08, 0.88);
        const lNear = createLabelSprite(`অসদ নিকটবিন্দু (${hyperNearCm} cm)`, { color: '#e9d5ff', border: 'rgba(192,132,252,0.75)', scale: 0.34 });
        lNear.position.set(virtNearX + 0.15, 1.38, 0.15);
        root.add(lNear);
      }

      const behindShift = 0.65 + ((Math.min(200, hyperNearCm) - 40) / 160) * 0.55;
      const focusX = withGlasses ? retinaX : retinaX + behindShift;

      [-1, 1].forEach((sgn, idx) => {
        if (withGlasses) {
          const pSpec = new THREE.Vector3(specX, sgn * 0.56, 0);
          const dirToEye = new THREE.Vector3(specX - virtNearX, sgn * 0.56, 0).normalize();
          const tEye = (lensX - specX) / dirToEye.x;
          const pLens = pSpec.clone().addScaledVector(dirToEye, tEye);
          const pFocus = new THREE.Vector3(focusX, 0, 0);

          addArrowSegment(root, objPoint, pSpec, 0.036, OPTICS_DARKROOM.incident);
          addArrowSegment(root, pSpec, pLens, 0.036, OPTICS_DARKROOM.refracted);
          addArrowSegment(root, pLens, pFocus, 0.036, OPTICS_DARKROOM.emergent);
          addDashedSegment(root, pSpec, new THREE.Vector3(virtNearX, 0, 0), OPTICS_DARKROOM.violet, 0.12, 0.09, 0.85);

          spawnArrowTrack(root, tracks, [objPoint, pSpec, pLens, pFocus], OPTICS_DARKROOM.emergent, {
            count: 2,
            scale: 0.94,
            speedFactor: 0.88,
            phaseBase: idx * 0.18,
          });
        } else {
          const pLens = new THREE.Vector3(lensX, sgn * 0.58, 0);
          const pFocus = new THREE.Vector3(focusX, 0, 0);
          addArrowSegment(root, objPoint, pLens, 0.036, OPTICS_DARKROOM.incident);
          addArrowSegment(root, pLens, pFocus, 0.036, OPTICS_DARKROOM.danger);

          spawnArrowTrack(root, tracks, [objPoint, pLens, pFocus], OPTICS_DARKROOM.danger, {
            count: 2,
            scale: 0.94,
            speedFactor: 0.88,
            phaseBase: idx * 0.18,
          });
        }
      });

      root.add(createFocusIndicator(focusX, 0, withGlasses));
      const lFocus = createLabelSprite(withGlasses ? 'সঠিক ফোকাস (রেটিনায়)' : 'ফোকাস রেটিনার পেছনে!', {
        color: withGlasses ? '#86efac' : '#fda4af',
        border: withGlasses ? 'rgba(74,222,128,0.8)' : 'rgba(251,113,133,0.82)',
        scale: 0.36,
      });
      lFocus.position.set(focusX - 0.1, -1.96, 0.2);
      root.add(lFocus);
    }

    // =========================================================
    // MODE 3: ACCOMMODATION (উপযোজন ও স্বাভাবিক চোখ)
    // =========================================================
    else if (mode === 'accommodation') {
      // Map objDistCm [15..300] to X [-2.0 .. -5.2]
      const clampedU = Math.min(300, Math.max(15, objDistCm));
      const objX = -1.65 - ((clampedU - 15) / 285) * 3.55;
      const objPoint = new THREE.Vector3(objX, 0, 0);

      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.08, 0.72, 14),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.4 })
      );
      post.position.set(objX, -0.38, 0);
      root.add(post);

      const lObj = createLabelSprite(`বস্তু (u = ${objDistCm} cm)`, { color: '#fde047', border: 'rgba(250,204,21,0.75)', scale: 0.36 });
      lObj.position.set(objX, -1.32, 0.15);
      root.add(lObj);

      const tooClose = objDistCm < 25;
      const focusX = tooClose ? retinaX + 0.55 : retinaX;

      [-1, 1].forEach((sgn, idx) => {
        const pLens = new THREE.Vector3(lensX, sgn * 0.58, 0);
        const pFocus = new THREE.Vector3(focusX, 0, 0);
        const rayCol = tooClose ? OPTICS_DARKROOM.danger : OPTICS_DARKROOM.emergent;
        addArrowSegment(root, objPoint, pLens, 0.036, OPTICS_DARKROOM.incident);
        addArrowSegment(root, pLens, pFocus, 0.036, rayCol);
        spawnArrowTrack(root, tracks, [objPoint, pLens, pFocus], rayCol, {
          count: 2,
          scale: 0.94,
          speedFactor: 0.88,
          phaseBase: idx * 0.18,
        });
      });

      root.add(createFocusIndicator(focusX, 0, !tooClose));
      const lStatus = createLabelSprite(
        tooClose ? '২৫ সেমি-এর কাছে ঝাপসা!' : `সিলিয়ারি পেশি সক্রিয় (${eyePowerD.toFixed(1)} D)`,
        {
          color: tooClose ? '#fda4af' : '#86efac',
          border: tooClose ? 'rgba(251,113,133,0.82)' : 'rgba(74,222,128,0.8)',
          scale: 0.37,
        }
      );
      lStatus.position.set(0.35, 1.98, 0.15);
      root.add(lStatus);
    }

    // =========================================================
    // MODE 4: PRESBYOPIA (বাইফোকাল) & ASTIGMATISM (বিষমদৃষ্টি)
    // =========================================================
    else if (mode === 'presbyopia') {
      if (presbySub === 'bifocal') {
        if (withGlasses) {
          root.add(createSpectacleAssembly('bifocal', specX, isSoftwareGl));
          const lSpec = createLabelSprite(`বাইফোকাল (উপরে ${presbyDistPower.toFixed(1)}D / নিচে +${presbyAddPower.toFixed(1)}D)`, {
            color: '#7dd3fc',
            border: 'rgba(56,189,248,0.8)',
            scale: 0.36,
          });
          lSpec.position.set(specX + 0.15, 1.98, 0.15);
          root.add(lSpec);
        }

        // Upper distant ray (cyan/violet) & lower near ray (amber/emerald)
        const pTopStart = new THREE.Vector3(-5.2, 0.54, 0);
        const pBotStart = new THREE.Vector3(-4.1, -0.22, 0);

        const focusTopX = withGlasses ? retinaX : retinaX - 0.65;
        const focusBotX = withGlasses ? retinaX : retinaX + 0.68;

        if (withGlasses) {
          const pTopSpec = new THREE.Vector3(specX, 0.54, 0);
          const pTopLens = new THREE.Vector3(lensX, 0.62, 0);
          const pTopFocus = new THREE.Vector3(focusTopX, 0, 0);
          addArrowSegment(root, pTopStart, pTopSpec, 0.034, OPTICS_DARKROOM.refracted);
          addArrowSegment(root, pTopSpec, pTopLens, 0.034, OPTICS_DARKROOM.violet);
          addArrowSegment(root, pTopLens, pTopFocus, 0.034, OPTICS_DARKROOM.emergent);
          spawnArrowTrack(root, tracks, [pTopStart, pTopSpec, pTopLens, pTopFocus], OPTICS_DARKROOM.refracted, { count: 2, scale: 0.9, speedFactor: 0.85 });

          const pBotSpec = new THREE.Vector3(specX, -0.52, 0);
          const pBotLens = new THREE.Vector3(lensX, -0.44, 0);
          const pBotFocus = new THREE.Vector3(focusBotX, 0, 0);
          addArrowSegment(root, pBotStart, pBotSpec, 0.034, OPTICS_DARKROOM.incident);
          addArrowSegment(root, pBotSpec, pBotLens, 0.034, OPTICS_DARKROOM.incident);
          addArrowSegment(root, pBotLens, pBotFocus, 0.034, OPTICS_DARKROOM.emergent);
          spawnArrowTrack(root, tracks, [pBotStart, pBotSpec, pBotLens, pBotFocus], OPTICS_DARKROOM.incident, { count: 2, scale: 0.9, speedFactor: 0.85, phaseBase: 0.25 });
        } else {
          const pTopLens = new THREE.Vector3(lensX, 0.54, 0);
          const pTopFocus = new THREE.Vector3(focusTopX, 0, 0);
          addArrowSegment(root, pTopStart, pTopLens, 0.034, OPTICS_DARKROOM.refracted);
          addArrowSegment(root, pTopLens, pTopFocus, 0.034, OPTICS_DARKROOM.danger);
          spawnArrowTrack(root, tracks, [pTopStart, pTopLens, pTopFocus], OPTICS_DARKROOM.refracted, { count: 2, scale: 0.9, speedFactor: 0.85 });

          const pBotLens = new THREE.Vector3(lensX, -0.52, 0);
          const pBotFocus = new THREE.Vector3(focusBotX, 0, 0);
          addArrowSegment(root, pBotStart, pBotLens, 0.034, OPTICS_DARKROOM.incident);
          addArrowSegment(root, pBotLens, pBotFocus, 0.034, OPTICS_DARKROOM.danger);
          spawnArrowTrack(root, tracks, [pBotStart, pBotLens, pBotFocus], OPTICS_DARKROOM.incident, { count: 2, scale: 0.9, speedFactor: 0.85, phaseBase: 0.25 });
        }

        root.add(createFocusIndicator(focusTopX, 0, withGlasses));
        if (!withGlasses) root.add(createFocusIndicator(focusBotX, 0, false));

        const lTop = createLabelSprite('উপর: দূরবর্তী রশ্মি', { color: '#7dd3fc', border: 'rgba(56,189,248,0.72)', scale: 0.33 });
        lTop.position.set(-3.9, 1.15, 0.15);
        root.add(lTop);
        const lBot = createLabelSprite('নিচে: পড়ার নিকটরশ্মি', { color: '#fde047', border: 'rgba(250,204,21,0.72)', scale: 0.33 });
        lBot.position.set(-3.8, -1.18, 0.15);
        root.add(lBot);
      } else {
        // Astigmatism 3D two-meridian visualization (Vertical Y-plane cyan vs Horizontal Z-plane amber!)
        if (withGlasses) {
          root.add(createSpectacleAssembly('cylindrical', specX, isSoftwareGl));
          const lCyl = createLabelSprite(`নলাকার লেন্স (-${astigCylD.toFixed(2)} D Cyl)`, {
            color: '#5eead4',
            border: 'rgba(45,212,191,0.8)',
            scale: 0.36,
          });
          lCyl.position.set(specX, 1.98, 0.15);
          root.add(lCyl);
        }

        const startX = -5.1;
        const hFocusX = retinaX;
        const vFocusX = withGlasses ? retinaX : retinaX - (0.45 + astigCylD * 0.22);

        // Vertical meridian (XY plane)
        [-0.56, 0.56].forEach((py, idx) => {
          const p0 = new THREE.Vector3(startX, py, 0);
          const pLens = new THREE.Vector3(lensX, py, 0);
          const pf = new THREE.Vector3(vFocusX, 0, 0);
          addArrowSegment(root, p0, pLens, 0.032, OPTICS_DARKROOM.refracted);
          addArrowSegment(root, pLens, pf, 0.032, withGlasses ? OPTICS_DARKROOM.emergent : OPTICS_DARKROOM.danger);
          spawnArrowTrack(root, tracks, [p0, pLens, pf], OPTICS_DARKROOM.refracted, { count: 1, scale: 0.88, speedFactor: 0.85, phaseBase: idx * 0.25 });
        });

        // Horizontal meridian (XZ plane, z = ±0.56)
        [-0.56, 0.56].forEach((pz, idx) => {
          const p0 = new THREE.Vector3(startX, 0, pz);
          const pLens = new THREE.Vector3(lensX, 0, pz);
          const pf = new THREE.Vector3(hFocusX, 0, 0);
          addArrowSegment(root, p0, pLens, 0.032, OPTICS_DARKROOM.incident);
          addArrowSegment(root, pLens, pf, 0.032, OPTICS_DARKROOM.incident);
          spawnArrowTrack(root, tracks, [p0, pLens, pf], OPTICS_DARKROOM.incident, { count: 1, scale: 0.88, speedFactor: 0.85, phaseBase: 0.4 + idx * 0.25 });
        });

        root.add(createFocusIndicator(hFocusX, 0, withGlasses));
        if (!withGlasses) root.add(createFocusIndicator(vFocusX, 0, false));

        const lMer = createLabelSprite(
          withGlasses ? 'উভয় অক্ষ রেটিনায় মিলিত!' : 'উল্লম্ব ও অনুভূমিক ফোকাস ভিন্ন!',
          {
            color: withGlasses ? '#86efac' : '#fda4af',
            border: withGlasses ? 'rgba(74,222,128,0.82)' : 'rgba(251,113,133,0.82)',
            scale: 0.36,
          }
        );
        lMer.position.set(1.9, -1.96, 0.2);
        root.add(lMer);
      }
    }

    animRef.current.tracks = tracks;
  }, [
    mode,
    withGlasses,
    myopiaFarCm,
    lensGapCm,
    hyperNearCm,
    desiredNearCm,
    objDistCm,
    accommodationRatio,
    eyePowerD,
    presbySub,
    presbyFarCm,
    presbyNearCm,
    presbyDistPower,
    presbyAddPower,
    astigCylD,
    isDark,
  ]);

  if (activeTab === 'formula') {
    return (
      <div className="space-y-4">
        <div className="glass-card rounded-2xl p-4 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">চোখের ত্রুটি ও সংশোধনের চশমার সূত্র</h2>
          <FormulaRenderer latex="P_{\text{myopia}} = -\frac{100}{d_{\text{far}} - x} \;\text{ D} \qquad P_{\text{hyper}} = \frac{100}{D - x} - \frac{100}{d_{\text{near}} - x} \;\text{ D}" />
          <FormulaRenderer latex="\frac{1}{f} = \frac{1}{u} + \frac{1}{v} \qquad P = \frac{1}{f(\text{m})} = \frac{100}{f(\text{cm})}" />
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/10">
                  <th className="py-2 pr-2 font-bold">ত্রুটির নাম</th>
                  <th className="py-2 pr-2 font-bold">মূল কারণ</th>
                  <th className="py-2 pr-2 font-bold">প্রতিকার ও লেন্স</th>
                  <th className="py-2 font-bold">সূত্র</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-slate-700 dark:text-slate-200">
                {DEFECT_COMPARE_TABLE.map((row) => (
                  <tr key={row.name}>
                    <td className="py-2 pr-2 font-bold">{row.name}</td>
                    <td className="py-2 pr-2">{row.cause}</td>
                    <td className="py-2 pr-2">{row.lens}</td>
                    <td className="py-2 text-[11.5px]"><RichMathText text={row.formula} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-2.5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white px-1">সমাধান করা গাণিতিক উদাহরণ</h3>
          {WORKED_EXAMPLES.map((ex) => (
            <div key={ex.title} className="glass-card rounded-2xl p-4 space-y-2">
              <div className="text-sm font-bold text-slate-900 dark:text-white">{ex.title}</div>
              <p className="text-xs text-slate-700 dark:text-slate-200">{ex.problem}</p>
              <FormulaRenderer latex={ex.latex} />
              <ul className="list-disc pl-5 text-xs space-y-1 text-slate-700 dark:text-slate-300">
                {ex.steps.map((st) => <li key={st}>{st}</li>)}
              </ul>
              <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300">উত্তর: {ex.ans}</div>
            </div>
          ))}
        </div>

        <div className="glass-card rounded-2xl p-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">কনসেপ্ট যাচাই কুইজ</h3>
          {EYE_MCQS.map((item, idx) => (
            <div key={item.q} className="rounded-xl border border-slate-200/70 p-3 dark:border-white/10 space-y-2">
              <p className="text-xs font-semibold text-slate-900 dark:text-white">{idx + 1}. {item.q}</p>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {item.opts.map((opt, oi) => {
                  const chosen = mcqPicks[idx] === oi;
                  const right = oi === item.ans;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setMcqPicks((p) => ({ ...p, [idx]: oi }))}
                      className={`rounded-lg border px-2 py-1.5 text-xs font-bold ${
                        chosen
                          ? right
                            ? 'border-emerald-500 bg-emerald-500/20 text-emerald-800 dark:text-emerald-200'
                            : 'border-rose-500 bg-rose-500/20 text-rose-800 dark:text-rose-200'
                          : 'border-slate-200 bg-white/75 text-slate-700 dark:border-white/10 dark:bg-slate-800/70 dark:text-slate-200'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
              {mcqPicks[idx] !== undefined && (
                <p className="flex items-start gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                  <CheckCircle2 className={`h-3.5 w-3.5 shrink-0 mt-0.5 ${mcqPicks[idx] === item.ans ? 'text-emerald-600' : 'text-amber-500'}`} />
                  <span>{item.exp}</span>
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (activeTab !== 'simulation') {
    const body = {
      why: 'ক্যামেরার লেন্সের ফোকাস দূরত্ব স্থির, তাই বিম্বের দূরত্ব বদলাতে লেন্স সরাতে হয়। কিন্তু মানুষের চোখে সিলিয়ারি পেশি সংকুচিত ও প্রসারিত হয়ে স্থিতিস্থাপক চক্ষু লেন্সের বক্রতা ও পুরুত্ব বদলে ফেলে—এই জৈবিক ক্ষমতাই উপযোজন (Accommodation)। বয়স বাড়লে বা অক্ষিগোলকের আকার বদলালে আলো রেটিনার আগে বা পেছনে মিলিত হয়; তখন চশমার অপসারী (অবতল) বা অভিসারী (উত্তল) লেন্স আলোর পথ ঠিক করে অসদ বিম্বকে চোখের পাল্লার মধ্যে এনে দেয়।',
      practical: 'ল্যাবরেটরিতে অপটোমেট্রিস্ট স্নেলেন চার্ট (Snellen Chart) দিয়ে ৬ মিটার দূর থেকে দূরদৃষ্টি এবং নিকট-পাঠ কার্ড দিয়ে ২৫ সেমি দূরত্বে নিকটদৃষ্টি পরীক্ষা করেন। এরপর ট্রায়াল ফ্রেমে বিভিন্ন ডায়াপ্টারের অবতল (−) ও উত্তল (+) লেন্স বসিয়ে রোগীর জন্য সঠিক পাওয়ার নির্ণয় করা হয়।',
      application: 'আধুনিক লেসিক (LASIK) সার্জারিতে এক্সিমার লেজার দিয়ে কর্নিয়ার বক্রতা স্থায়ীভাবে সূক্ষ্মভাবে পরিবর্তন করে মায়োপিয়া, হাইপারমেট্রোপিয়া ও অ্যাস্টিগমাটিজম ঠিক করা হয়। এছাড়া প্রোগ্রেসিভ মাল্টিফোকাল চশমা ও কনট্যাক্ট লেন্সও একই আলোকবিজ্ঞান নীতিতে কাজ করে।',
    }[activeTab];
    return <div className="glass-card rounded-2xl p-4 text-sm leading-relaxed text-slate-700 dark:text-slate-200">{body}</div>;
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {LAB_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMode(m.id)}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
              mode === m.id
                ? 'bg-sky-600 text-white shadow-sm'
                : 'glass-pill text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <StickyCanvasShell title="3D মানব চোখ, উপযোজন ও দৃষ্টিত্রুটি সংশোধন ল্যাব">
        <div className="relative overflow-hidden rounded-2xl border border-slate-700/80 bg-[#07111f] shadow-lg">
          <div ref={mountRef} className="sim-canvas-stage h-[340px] w-full sm:h-[405px]" />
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

        <div className="mt-2 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
          {mode === 'myopia' && (
            <>
              <div className="rounded-xl bg-purple-500/10 p-2"><div className="text-[10.5px] text-purple-800 dark:text-purple-300"><RichMathText text="দূরবিন্দু (d_far)" /></div><div className="text-sm font-bold">{myopiaFarCm} cm</div></div>
              <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300">প্রয়োজনীয় ফোকাস</div><div className="text-sm font-bold">{-(myopiaFarCm - lensGapCm)} cm</div></div>
              <div className="rounded-xl bg-indigo-500/10 p-2"><div className="text-[10.5px] text-indigo-800 dark:text-indigo-300">চশমার ক্ষমতা (P)</div><div className="text-sm font-bold">{myopiaPower.toFixed(2)} D</div></div>
              <div className="rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300">ফোকাস অবস্থান</div><div className="text-sm font-bold">{withGlasses ? 'রেটিনায় (স্পষ্ট)' : 'রেটিনার আগে'}</div></div>
            </>
          )}
          {mode === 'hyperopia' && (
            <>
              <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300"><RichMathText text="নিকটবিন্দু (d_near)" /></div><div className="text-sm font-bold">{hyperNearCm} cm</div></div>
              <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300">পড়ার দূরত্ব (D)</div><div className="text-sm font-bold">{desiredNearCm} cm</div></div>
              <div className="rounded-xl bg-indigo-500/10 p-2"><div className="text-[10.5px] text-indigo-800 dark:text-indigo-300">উত্তল চশমার ক্ষমতা</div><div className="text-sm font-bold">+{hyperPower.toFixed(2)} D</div></div>
              <div className="rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300">ফোকাস অবস্থান</div><div className="text-sm font-bold">{withGlasses ? 'রেটিনায় (স্পষ্ট)' : 'রেটিনার পেছনে'}</div></div>
            </>
          )}
          {mode === 'accommodation' && (
            <>
              <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">বস্তুর দূরত্ব (u)</div><div className="text-sm font-bold">{objDistCm} cm</div></div>
              <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300">চক্ষু লেন্সের ক্ষমতা</div><div className="text-sm font-bold">{eyePowerD.toFixed(2)} D</div></div>
              <div className="rounded-xl bg-indigo-500/10 p-2"><div className="text-[10.5px] text-indigo-800 dark:text-indigo-300">কার্যকর ফোকাস</div><div className="text-sm font-bold">{eyeFocalMm.toFixed(2)} mm</div></div>
              <div className="rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300">উপযোজন চাপ</div><div className="text-sm font-bold">{Math.round(accommodationRatio * 100)}%</div></div>
            </>
          )}
          {mode === 'presbyopia' && presbySub === 'bifocal' && (
            <>
              <div className="rounded-xl bg-purple-500/10 p-2"><div className="text-[10.5px] text-purple-800 dark:text-purple-300">দূরের অংশ (অবতল)</div><div className="text-sm font-bold">{presbyDistPower.toFixed(2)} D</div></div>
              <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300">নিচের Add (উত্তল)</div><div className="text-sm font-bold">+{presbyAddPower.toFixed(2)} D</div></div>
              <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">দূর / নিকট বিন্দু</div><div className="text-sm font-bold">{presbyFarCm} / {presbyNearCm} cm</div></div>
              <div className="rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300">দৃষ্টি অবস্থা</div><div className="text-sm font-bold">{withGlasses ? 'উভয়ই স্পষ্ট' : 'ঝাপসা'}</div></div>
            </>
          )}
          {mode === 'presbyopia' && presbySub === 'astigmatism' && (
            <>
              <div className="rounded-xl bg-sky-500/10 p-2"><div className="text-[10.5px] text-sky-800 dark:text-sky-300">নলাকার ক্ষমতা (Cyl)</div><div className="text-sm font-bold">-{astigCylD.toFixed(2)} D</div></div>
              <div className="rounded-xl bg-amber-500/10 p-2"><div className="text-[10.5px] text-amber-800 dark:text-amber-300">অক্ষ (Axis)</div><div className="text-sm font-bold">180° (অনুভূমিক)</div></div>
              <div className="col-span-2 rounded-xl bg-emerald-500/10 p-2"><div className="text-[10.5px] text-emerald-800 dark:text-emerald-300">উভয় তলের ফোকাস</div><div className="text-sm font-bold">{withGlasses ? 'একই বিন্দুতে মিলিত' : 'Sturm ব্যবধান (দ্বি-ফোকাস)'}</div></div>
            </>
          )}
        </div>
      </StickyCanvasShell>

      <div className="glass-card rounded-2xl p-3.5 space-y-3">
        {mode !== 'accommodation' && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setWithGlasses((g) => !g)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold shadow-sm transition ${
                withGlasses
                  ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                  : 'bg-rose-600 text-white hover:bg-rose-500'
              }`}
            >
              {withGlasses ? <Glasses className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              {withGlasses ? 'চশমা পরা আছে (সংশোধিত)' : 'চশমা খোলা (ত্রুটিপূর্ণ চোখ)'}
            </button>
            {mode === 'presbyopia' && (
              <div className="flex gap-1.5">
                <button type="button" onClick={() => setPresbySub('bifocal')} className={`rounded-lg px-2.5 py-1.5 text-xs font-bold ${presbySub === 'bifocal' ? 'bg-sky-600 text-white' : 'glass-pill'}`}>প্রেসবায়োপিয়া (বাইফোকাল)</button>
                <button type="button" onClick={() => setPresbySub('astigmatism')} className={`rounded-lg px-2.5 py-1.5 text-xs font-bold ${presbySub === 'astigmatism' ? 'bg-teal-600 text-white' : 'glass-pill'}`}>বিষমদৃষ্টি (নলাকার)</button>
              </div>
            )}
          </div>
        )}

        {mode === 'myopia' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs font-bold">
            <label><RichMathText text={`চোখের দূরবিন্দু d_far: ${myopiaFarCm} cm`} />
              <input type="range" min={40} max={350} step={5} value={myopiaFarCm} onChange={(e) => setMyopiaFarCm(Number(e.target.value))} className="w-full accent-purple-600" />
            </label>
            <label>চশমা–চোখ ব্যবধান x: {lensGapCm.toFixed(1)} cm
              <input type="range" min={0} max={2.5} step={0.5} value={lensGapCm} onChange={(e) => setLensGapCm(Number(e.target.value))} className="w-full accent-sky-600" />
            </label>
          </div>
        )}

        {mode === 'hyperopia' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs font-bold">
            <label><RichMathText text={`চোখের নিকটবিন্দু d_near: ${hyperNearCm} cm`} />
              <input type="range" min={40} max={250} step={5} value={hyperNearCm} onChange={(e) => setHyperNearCm(Number(e.target.value))} className="w-full accent-amber-500" />
            </label>
            <label>পড়ার লক্ষ্য দূরত্ব D: {desiredNearCm} cm
              <input type="range" min={20} max={35} step={1} value={desiredNearCm} onChange={(e) => setDesiredNearCm(Number(e.target.value))} className="w-full accent-sky-600" />
            </label>
          </div>
        )}

        {mode === 'accommodation' && (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: 'নিকটবিন্দু (25 cm)', u: 25 },
                { label: 'বই পড়া (40 cm)', u: 40 },
                { label: 'কক্ষ দূরত্ব (120 cm)', u: 120 },
                { label: 'দূরবর্তী (300 cm)', u: 300 },
              ].map((p) => (
                <button key={p.label} type="button" onClick={() => setObjDistCm(p.u)} className="glass-pill rounded-lg px-2.5 py-1 text-[11px] font-bold hover:bg-white dark:hover:bg-slate-800">
                  {p.label}
                </button>
              ))}
            </div>
            <label className="block text-xs font-bold">বস্তুর দূরত্ব u: {objDistCm} cm
              <input type="range" min={15} max={300} step={5} value={objDistCm} onChange={(e) => setObjDistCm(Number(e.target.value))} className="w-full accent-emerald-600" />
            </label>
          </div>
        )}

        {mode === 'presbyopia' && presbySub === 'bifocal' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs font-bold">
            <label><RichMathText text={`দূরবিন্দু d_far: ${presbyFarCm} cm`} />
              <input type="range" min={60} max={350} step={10} value={presbyFarCm} onChange={(e) => setPresbyFarCm(Number(e.target.value))} className="w-full accent-purple-600" />
            </label>
            <label><RichMathText text={`নিকটবিন্দু d_near: ${presbyNearCm} cm`} />
              <input type="range" min={40} max={180} step={5} value={presbyNearCm} onChange={(e) => setPresbyNearCm(Number(e.target.value))} className="w-full accent-amber-500" />
            </label>
          </div>
        )}

        {mode === 'presbyopia' && presbySub === 'astigmatism' && (
          <label className="block text-xs font-bold">বিষমদৃষ্টির মাত্রা (Cylinder Power): -{astigCylD.toFixed(2)} D
            <input type="range" min={0.5} max={3.5} step={0.25} value={astigCylD} onChange={(e) => setAstigCylD(Number(e.target.value))} className="w-full accent-teal-600" />
          </label>
        )}

        <button
          type="button"
          onClick={() => {
            setWithGlasses(false);
            setMyopiaFarCm(125);
            setLensGapCm(0);
            setHyperNearCm(75);
            setDesiredNearCm(25);
            setObjDistCm(80);
            setPresbyFarCm(160);
            setPresbyNearCm(65);
            setAstigCylD(1.75);
          }}
          className="glass-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold"
        >
          <RotateCcw className="h-3.5 w-3.5" /> রিসেট
        </button>
      </div>
    </div>
  );
}
