// Reverse Solvers Utility with Unit Switchers & Step-by-Step Vertical KaTeX Procedures

export const UNIT_CONVERSIONS = {
  length: {
    base: 'm',
    units: {
      m: { label: 'মিটার (m)', toBase: (v) => v, fromBase: (v) => v },
      cm: { label: 'সেন্টিমিটার (cm)', toBase: (v) => v / 100, fromBase: (v) => v * 100 },
      km: { label: 'কিলোমিটার (km)', toBase: (v) => v * 1000, fromBase: (v) => v / 1000 },
      ft: { label: 'ফুট (ft)', toBase: (v) => v * 0.3048, fromBase: (v) => v / 0.3048 },
    },
  },
  velocity: {
    base: 'm/s',
    units: {
      'm/s': { label: 'মিটার/সেকেন্ড (m/s)', toBase: (v) => v, fromBase: (v) => v },
      'km/h': { label: 'কিলোমিটার/ঘণ্টা (km/h)', toBase: (v) => v / 3.6, fromBase: (v) => v * 3.6 },
    },
  },
  time: {
    base: 's',
    units: {
      s: { label: 'সেকেন্ড (s)', toBase: (v) => v, fromBase: (v) => v },
      min: { label: 'মিনিট (min)', toBase: (v) => v * 60, fromBase: (v) => v / 60 },
      h: { label: 'ঘণ্টা (h)', toBase: (v) => v * 3600, fromBase: (v) => v / 3600 },
    },
  },
  angle: {
    base: 'deg',
    units: {
      deg: { label: 'ডিগ্রি (°)', toBase: (v) => (v * Math.PI) / 180, fromBase: (v) => (v * 180) / Math.PI },
      rad: { label: 'রেডিয়ান (rad)', toBase: (v) => v, fromBase: (v) => v },
    },
  },
  acceleration: {
    base: 'm/s²',
    units: {
      'm/s²': { label: 'মিটার/সে² (m/s²)', toBase: (v) => v, fromBase: (v) => v },
      'g': { label: 'অভিকর্ষজ ত্বরণ (g ≈ 9.8)', toBase: (v) => v * 9.8, fromBase: (v) => v / 9.8 },
    },
  },
  force: {
    base: 'N',
    units: {
      N: { label: 'নিউটন (N)', toBase: (v) => v, fromBase: (v) => v },
      kN: { label: 'কিলোনিউটন (kN)', toBase: (v) => v * 1000, fromBase: (v) => v / 1000 },
      dyne: { label: 'ডাইন (dyne)', toBase: (v) => v * 1e-5, fromBase: (v) => v * 1e5 },
    },
  },
  mass: {
    base: 'kg',
    units: {
      kg: { label: 'কিলোগ্রাম (kg)', toBase: (v) => v, fromBase: (v) => v },
      g: { label: 'গ্রাম (g)', toBase: (v) => v / 1000, fromBase: (v) => v * 1000 },
      mg: { label: 'মিলিগ্রাম (mg)', toBase: (v) => v / 1e6, fromBase: (v) => v * 1e6 },
    },
  },
  volume: {
    base: 'm³',
    units: {
      'L': { label: 'লিটার (L)', toBase: (v) => v / 1000, fromBase: (v) => v * 1000 },
      'mL': { label: 'মিলিমিটার/সিসি (mL)', toBase: (v) => v / 1e6, fromBase: (v) => v * 1e6 },
      'm³': { label: 'ঘন মিটার (m³)', toBase: (v) => v, fromBase: (v) => v },
    },
  },
  pressure: {
    base: 'Pa',
    units: {
      atm: { label: 'বায়ুমণ্ডলীয় চাপ (atm)', toBase: (v) => v * 101325, fromBase: (v) => v / 101325 },
      kPa: { label: 'কিলোস্যাক্যাল (kPa)', toBase: (v) => v * 1000, fromBase: (v) => v / 1000 },
      Pa: { label: 'প্যাসকেল (Pa)', toBase: (v) => v, fromBase: (v) => v },
    },
  },
  temperature: {
    base: 'K',
    units: {
      K: { label: 'কেলভিন (K)', toBase: (v) => v, fromBase: (v) => v },
      '°C': { label: 'সেলসিয়াস (°C)', toBase: (v) => v + 273.15, fromBase: (v) => v - 273.15 },
    },
  },
  concentration: {
    base: 'mol/L',
    units: {
      'mol/L': { label: 'মোলার (M / mol/L)', toBase: (v) => v, fromBase: (v) => v },
      'g/L': { label: 'গ্রাম/লিটার (g/L)', toBase: (v) => v, fromBase: (v) => v },
    },
  },
  frequency: {
    base: 'Hz',
    units: {
      Hz: { label: 'হার্জ (Hz)', toBase: (v) => v, fromBase: (v) => v },
      kHz: { label: 'কিলোহার্জ (kHz)', toBase: (v) => v * 1000, fromBase: (v) => v / 1000 },
    },
  },
  current: {
    base: 'A',
    units: {
      A: { label: 'অ্যাম্পিয়ার (A)', toBase: (v) => v, fromBase: (v) => v },
      mA: { label: 'মিলিঅ্যাম্পিয়ার (mA)', toBase: (v) => v / 1000, fromBase: (v) => v * 1000 },
    },
  },
  voltage: {
    base: 'V',
    units: {
      V: { label: 'ভোল্ট (V)', toBase: (v) => v, fromBase: (v) => v },
      mV: { label: 'মিলিভোল্ট (mV)', toBase: (v) => v / 1000, fromBase: (v) => v * 1000 },
    },
  },
  resistance: {
    base: 'ohm',
    units: {
      ohm: { label: 'ওহম (Ω)', toBase: (v) => v, fromBase: (v) => v },
      kohm: { label: 'কিলোওহম (kΩ)', toBase: (v) => v * 1000, fromBase: (v) => v / 1000 },
    },
  },
};

export const REVERSE_SOLVERS = [
  {
    id: 'projectile-height',
    title: 'প্রাসের সর্বাধিক উচ্চতা ও বেগ (Projectile Motion)',
    category: 'physics-1',
    variables: [
      { id: 'H', name: 'সর্বোচ্চ উচ্চতা (H_max)', type: 'length', default: 20 },
      { id: 'v0', name: 'আদি বেগ (v₀)', type: 'velocity', default: 25 },
      { id: 'theta', name: 'নিক্ষেপণ কোণ (θ)', type: 'angle', default: 45 },
      { id: 'g', name: 'অভিকর্ষজ ত্বরণ (g)', type: 'acceleration', default: 9.8 },
    ],
    solve(targetId, inputs) {
      const v0 = inputs.v0 ?? 25;
      const thetaRad = inputs.theta ?? Math.PI / 4;
      const g = inputs.g ?? 9.8;
      const H = inputs.H ?? 20;

      const sinTheta = Math.sin(thetaRad);

      if (targetId === 'H') {
        const val = (v0 * v0 * sinTheta * sinTheta) / (2 * g);
        return {
          value: val,
          unit: 'মিটার (m)',
          steps: [
            { label: 'মূল সমীকরণ', latex: 'H_{max} = \\frac{v_0^2 \\sin^2\\theta}{2g}' },
            { label: 'মান প্রতিস্থাপন', latex: `H_{max} = \\frac{(${v0})^2 \\cdot \\sin^2(${Math.round((thetaRad * 180) / Math.PI)}^\\circ)}{2 \\cdot ${g}}` },
            { label: 'intermediate', latex: `H_{max} = \\frac{${(v0 * v0).toFixed(2)} \\cdot ${(sinTheta * sinTheta).toFixed(4)}}{${(2 * g).toFixed(2)}}` },
            { label: 'ফলাফল', latex: `H_{max} = ${val.toFixed(3)}\\text{ m}` },
          ],
        };
      } else if (targetId === 'v0') {
        const val = Math.sqrt((2 * g * H) / (sinTheta * sinTheta));
        return {
          value: val,
          unit: 'মিটার/সেকেন্ড (m/s)',
          steps: [
            { label: 'সমীকরণ রূপান্তর', latex: 'v_0 = \\sqrt{\\frac{2g H_{max}}{\\sin^2\\theta}}' },
            { label: 'মান প্রতিস্থাপন', latex: `v_0 = \\sqrt{\\frac{2 \\cdot ${g} \\cdot ${H}}{\\sin^2(${Math.round((thetaRad * 180) / Math.PI)}^\\circ)}}` },
            { label: 'ফলাফল', latex: `v_0 = ${val.toFixed(3)}\\text{ m/s}` },
          ],
        };
      } else if (targetId === 'theta') {
        const ratio = (2 * g * H) / (v0 * v0);
        if (ratio > 1 || ratio < 0) {
          throw new Error('দেওয়া উচ্চতা ও আদি বেগের জন্য এই কোণ অসম্ভব (sin²θ > 1)।');
        }
        const sinVal = Math.sqrt(ratio);
        const thetaRadVal = Math.asin(sinVal);
        const val = (thetaRadVal * 180) / Math.PI;
        return {
          value: val,
          unit: 'ডিগ্রি (°)',
          steps: [
            { label: 'সমীকরণ রূপান্তর', latex: '\\theta = \\arcsin\\left(\\sqrt{\\frac{2g H_{max}}{v_0^2}}\\right)' },
            { label: 'মান প্রতিস্থাপন', latex: `\\theta = \\arcsin\\left(\\sqrt{\\frac{2 \\cdot ${g} \\cdot ${H}}{(${v0})^2}}\\right)` },
            { label: 'ফলাফল', latex: `\\theta = ${val.toFixed(2)}^\\circ` },
          ],
        };
      } else {
        // solve g
        const val = (v0 * v0 * sinTheta * sinTheta) / (2 * H);
        return {
          value: val,
          unit: 'মিটার/সে² (m/s²)',
          steps: [
            { label: 'সমীকরণ রূপান্তর', latex: 'g = \\frac{v_0^2 \\sin^2\\theta}{2 H_{max}}' },
            { label: 'মান প্রতিস্থাপন', latex: `g = \\frac{(${v0})^2 \\cdot \\sin^2(${Math.round((thetaRad * 180) / Math.PI)}^\\circ)}{2 \\cdot ${H}}` },
            { label: 'ফলাফল', latex: `g = ${val.toFixed(3)}\\text{ m/s}^2` },
          ],
        };
      }
    },
  },
  {
    id: 'projectile-range',
    title: 'প্রাসের পাল্লা ও বিচরণকাল (Range & Time of Flight)',
    category: 'physics-1',
    variables: [
      { id: 'R', name: 'অনুভূমিক পাল্লা (R)', type: 'length', default: 50 },
      { id: 'v0', name: 'আদি বেগ (v₀)', type: 'velocity', default: 25 },
      { id: 'theta', name: 'নিক্ষেপণ কোণ (θ)', type: 'angle', default: 45 },
      { id: 'g', name: 'অভিকর্ষজ ত্বরণ (g)', type: 'acceleration', default: 9.8 },
    ],
    solve(targetId, inputs) {
      const v0 = inputs.v0 ?? 25;
      const thetaRad = inputs.theta ?? Math.PI / 4;
      const g = inputs.g ?? 9.8;
      const R = inputs.R ?? 50;

      if (targetId === 'R') {
        const val = (v0 * v0 * Math.sin(2 * thetaRad)) / g;
        return {
          value: val,
          unit: 'মিটার (m)',
          steps: [
            { label: 'মূল সমীকরণ', latex: 'R = \\frac{v_0^2 \\sin(2\\theta)}{g}' },
            { label: 'মান প্রতিস্থাপন', latex: `R = \\frac{(${v0})^2 \\cdot \\sin(2 \\cdot ${Math.round((thetaRad * 180) / Math.PI)}^\\circ)}{${g}}` },
            { label: 'ফলাফল', latex: `R = ${val.toFixed(3)}\\text{ m}` },
          ],
        };
      } else if (targetId === 'v0') {
        const sin2T = Math.sin(2 * thetaRad);
        if (Math.abs(sin2T) < 1e-5) throw new Error('কোণ ২θ = ০° বা ১৮০° হওয়ার কারণে পাল্লা নির্ণয় সম্ভব নয়।');
        const val = Math.sqrt((R * g) / sin2T);
        return {
          value: val,
          unit: 'মিটার/সেকেন্ড (m/s)',
          steps: [
            { label: 'সমীকরণ রূপান্তর', latex: 'v_0 = \\sqrt{\\frac{R g}{\\sin(2\\theta)}}' },
            { label: 'মান প্রতিস্থাপন', latex: `v_0 = \\sqrt{\\frac{${R} \\cdot ${g}}{\\sin(2 \\cdot ${Math.round((thetaRad * 180) / Math.PI)}^\\circ)}}` },
            { label: 'ফলাফল', latex: `v_0 = ${val.toFixed(3)}\\text{ m/s}` },
          ],
        };
      } else {
        // solve g
        const val = (v0 * v0 * Math.sin(2 * thetaRad)) / R;
        return {
          value: val,
          unit: 'মিটার/সে² (m/s²)',
          steps: [
            { label: 'সমীকরণ রূপান্তর', latex: 'g = \\frac{v_0^2 \\sin(2\\theta)}{R}' },
            { label: 'মান প্রতিস্থাপন', latex: `g = \\frac{(${v0})^2 \\cdot \\sin(2 \\cdot ${Math.round((thetaRad * 180) / Math.PI)}^\\circ)}{${R}}` },
            { label: 'ফলাফল', latex: `g = ${val.toFixed(3)}\\text{ m/s}^2` },
          ],
        };
      }
    },
  },
  {
    id: 'motion-equations',
    title: 'গতির সমীকরণসমূহ (v = u + at, s = ut + ½at²)',
    category: 'physics-1',
    variables: [
      { id: 'v', name: 'শেষ বেগ (v)', type: 'velocity', default: 20 },
      { id: 'u', name: 'আদি বেগ (u)', type: 'velocity', default: 5 },
      { id: 'a', name: 'ত্বরণ (a)', type: 'acceleration', default: 2 },
      { id: 't', name: 'সময় (t)', type: 'time', default: 7.5 },
    ],
    solve(targetId, inputs) {
      const u = inputs.u ?? 5;
      const a = inputs.a ?? 2;
      const t = inputs.t ?? 7.5;
      const v = inputs.v ?? 20;

      if (targetId === 'v') {
        const val = u + a * t;
        return {
          value: val,
          unit: 'মিটার/সেকেন্ড (m/s)',
          steps: [
            { label: 'মূল সমীকরণ', latex: 'v = u + at' },
            { label: 'মান প্রতিস্থাপন', latex: `v = ${u} + (${a}) \\cdot (${t})` },
            { label: 'ফলাফল', latex: `v = ${val.toFixed(3)}\\text{ m/s}` },
          ],
        };
      } else if (targetId === 'u') {
        const val = v - a * t;
        return {
          value: val,
          unit: 'মিটার/সেকেন্ড (m/s)',
          steps: [
            { label: 'সমীকরণ রূপান্তর', latex: 'u = v - at' },
            { label: 'মান প্রতিস্থাপন', latex: `u = ${v} - (${a}) \\cdot (${t})` },
            { label: 'ফলাফল', latex: `u = ${val.toFixed(3)}\\text{ m/s}` },
          ],
        };
      } else if (targetId === 'a') {
        if (Math.abs(t) < 1e-6) throw new Error('সময় শূন্য হতে পারে না।');
        const val = (v - u) / t;
        return {
          value: val,
          unit: 'মিটার/সে² (m/s²)',
          steps: [
            { label: 'সমীকরণ রূপান্তর', latex: 'a = \\frac{v - u}{t}' },
            { label: 'মান প্রতিস্থাপন', latex: `a = \\frac{${v} - ${u}}{${t}}` },
            { label: 'ফলাফল', latex: `a = ${val.toFixed(3)}\\text{ m/s}^2` },
          ],
        };
      } else {
        if (Math.abs(a) < 1e-6) throw new Error('ত্বরণ শূন্য হলে এই পদ্ধতিতে সময় নির্ণয় করা যায় না।');
        const val = (v - u) / a;
        return {
          value: val,
          unit: 'সেকেন্ড (s)',
          steps: [
            { label: 'সমীকরণ রূপান্তর', latex: 't = \\frac{v - u}{a}' },
            { label: 'মান প্রতিস্থাপন', latex: `t = \\frac{${v} - ${u}}{${a}}` },
            { label: 'ফলাফল', latex: `t = ${val.toFixed(3)}\\text{ s}` },
          ],
        };
      }
    },
  },
  {
    id: 'kinematics-suvat-distance',
    title: 'সরণ ও ত্বরণের সমীকরণ (s = ut + ½at²)',
    category: 'physics-1',
    variables: [
      { id: 's', name: 'সরণ (s)', type: 'length', default: 102 },
      { id: 'u', name: 'আদিবেগ (u)', type: 'velocity', default: 5 },
      { id: 'a', name: 'ত্বরণ (a)', type: 'acceleration', default: 4 },
      { id: 't', name: 'সময় (t)', type: 'time', default: 6 },
    ],
    solve(targetId, inputs) {
      const s = inputs.s ?? 102;
      const u = inputs.u ?? 5;
      const a = inputs.a ?? 4;
      const t = inputs.t ?? 6;

      if (targetId === 's') {
        const val = u * t + 0.5 * a * t * t;
        return {
          value: val,
          unit: 'মিটার (m)',
          steps: [
            { label: 'মূল সমীকরণ', latex: 's = ut + \\frac{1}{2}at^2' },
            { label: 'মান প্রতিস্থাপন', latex: `s = (${u})(${t}) + \\frac{1}{2}(${a})(${t})^2` },
            { label: 'ফলাফল', latex: `s = ${val.toFixed(3)}\\text{ m}` },
          ],
        };
      } else if (targetId === 'u') {
        if (Math.abs(t) < 1e-6) throw new Error('সময় শূন্য হতে পারে না।');
        const val = (s - 0.5 * a * t * t) / t;
        return {
          value: val,
          unit: 'মিটার/সেকেন্ড (m/s)',
          steps: [
            { label: 'সমীকরণ রূপান্তর', latex: 'u = \\frac{s - \\frac{1}{2}at^2}{t}' },
            { label: 'ফলাফল', latex: `u = ${val.toFixed(3)}\\text{ m/s}` },
          ],
        };
      } else if (targetId === 'a') {
        if (Math.abs(t) < 1e-6) throw new Error('সময় শূন্য হতে পারে না।');
        const val = (2 * (s - u * t)) / (t * t);
        return {
          value: val,
          unit: 'মিটার/সে² (m/s²)',
          steps: [
            { label: 'সমীকরণ রূপান্তর', latex: 'a = \\frac{2(s - ut)}{t^2}' },
            { label: 'ফলাফল', latex: `a = ${val.toFixed(3)}\\text{ m/s}^2` },
          ],
        };
      } else {
        if (Math.abs(a) < 1e-6) {
          if (Math.abs(u) < 1e-6) throw new Error('আদিবেগ ও ত্বরণ উভয়ই শূন্য হতে পারে না।');
          const val = s / u;
          if (val < 0) throw new Error('ধনাত্মক সময় পাওয়া যায়নি।');
          return {
            value: val,
            unit: 'সেকেন্ড (s)',
            steps: [
              { label: 'সমবেগে সময়', latex: 't = \\frac{s}{u}' },
              { label: 'ফলাফল', latex: `t = ${val.toFixed(3)}\\text{ s}` },
            ],
          };
        }
        const disc = u * u + 2 * a * s;
        if (disc < 0) throw new Error('বাস্তব সমাধান নেই (u² + 2as < 0)।');
        const t1 = (-u + Math.sqrt(disc)) / a;
        const t2 = (-u - Math.sqrt(disc)) / a;
        const pos = [t1, t2].filter((x) => x >= 0).sort((x, y) => x - y);
        if (pos.length === 0) throw new Error('ধনাত্মক সময় পাওয়া যায়নি।');
        const val = pos[0];
        return {
          value: val,
          unit: 'সেকেন্ড (s)',
          steps: [
            { label: 'দ্বিঘাত সমীকরণ', latex: '\\frac{1}{2}at^2 + ut - s = 0' },
            { label: 'ফলাফল', latex: `t = ${val.toFixed(3)}\\text{ s}` },
          ],
        };
      }
    },
  },
  {
    id: 'ohm-law',
    title: 'ওহমের সূত্র (V = I R)',
    category: 'physics-2',
    variables: [
      { id: 'V', name: 'বিভব পার্থক্য (V)', type: 'voltage', default: 12 },
      { id: 'I', name: 'বিদ্যুৎ প্রবাহ (I)', type: 'current', default: 2 },
      { id: 'R', name: 'রোধ (R)', type: 'resistance', default: 6 },
    ],
    solve(targetId, inputs) {
      const V = inputs.V ?? 12;
      const I = inputs.I ?? 2;
      const R = inputs.R ?? 6;

      if (targetId === 'V') {
        const val = I * R;
        return {
          value: val,
          unit: 'ভোল্ট (V)',
          steps: [
            { label: 'মূল সমীকরণ', latex: 'V = I R' },
            { label: 'মান প্রতিস্থাপন', latex: `V = (${I}) \\cdot (${R})` },
            { label: 'ফলাফল', latex: `V = ${val.toFixed(3)}\\text{ V}` },
          ],
        };
      } else if (targetId === 'I') {
        if (Math.abs(R) < 1e-6) throw new Error('রোধ শূন্য হতে পারে না।');
        const val = V / R;
        return {
          value: val,
          unit: 'অ্যাম্পিয়ার (A)',
          steps: [
            { label: 'সমীকরণ রূপান্তর', latex: 'I = \\frac{V}{R}' },
            { label: 'মান প্রতিস্থাপন', latex: `I = \\frac{${V}}{${R}}` },
            { label: 'ফলাফল', latex: `I = ${val.toFixed(3)}\\text{ A}` },
          ],
        };
      } else {
        if (Math.abs(I) < 1e-6) throw new Error('বিদ্যুৎ প্রবাহ শূন্য হতে পারে না।');
        const val = V / I;
        return {
          value: val,
          unit: 'ওহম (Ω)',
          steps: [
            { label: 'সমীকরণ রূপান্তর', latex: 'R = \\frac{V}{I}' },
            { label: 'মান প্রতিস্থাপন', latex: `R = \\frac{${V}}{${I}}` },
            { label: 'ফলাফল', latex: `R = ${val.toFixed(3)}\\text{ }\\Omega` },
          ],
        };
      }
    },
  },
  {
    id: 'wave-velocity',
    title: 'তরঙ্গ বেগ, কম্পাঙ্ক ও তরঙ্গদৈর্ঘ্য (v = f λ)',
    category: 'physics-1',
    variables: [
      { id: 'v', name: 'তরঙ্গ বেগ (v)', type: 'velocity', default: 340 },
      { id: 'f', name: 'কম্পাঙ্ক (f)', type: 'frequency', default: 50 },
      { id: 'lambda', name: 'তরঙ্গদৈর্ঘ্য (λ)', type: 'length', default: 6.8 },
    ],
    solve(targetId, inputs) {
      const v = inputs.v ?? 340;
      const f = inputs.f ?? 50;
      const lambda = inputs.lambda ?? 6.8;

      if (targetId === 'v') {
        const val = f * lambda;
        return {
          value: val,
          unit: 'মিটার/সেকেন্ড (m/s)',
          steps: [
            { label: 'মূল সমীকরণ', latex: 'v = f \\lambda' },
            { label: 'মান প্রতিস্থাপন', latex: `v = (${f}) \\cdot (${lambda})` },
            { label: 'ফলাফল', latex: `v = ${val.toFixed(3)}\\text{ m/s}` },
          ],
        };
      } else if (targetId === 'f') {
        if (Math.abs(lambda) < 1e-6) throw new Error('তরঙ্গদৈর্ঘ্য শূন্য হতে পারে না।');
        const val = v / lambda;
        return {
          value: val,
          unit: 'হার্জ (Hz)',
          steps: [
            { label: 'সমীকরণ রূপান্তর', latex: 'f = \\frac{v}{\\lambda}' },
            { label: 'মান প্রতিস্থাপন', latex: `f = \\frac{${v}}{${lambda}}` },
            { label: 'ফলাফল', latex: `f = ${val.toFixed(3)}\\text{ Hz}` },
          ],
        };
      } else {
        if (Math.abs(f) < 1e-6) throw new Error('কম্পাঙ্ক শূন্য হতে পারে না।');
        const val = v / f;
        return {
          value: val,
          unit: 'মিটার (m)',
          steps: [
            { label: 'সমীকরণ রূপান্তর', latex: '\\lambda = \\frac{v}{f}' },
            { label: 'মান প্রতিস্থাপন', latex: `\\lambda = \\frac{${v}}{${f}}` },
            { label: 'ফলাফল', latex: `\\lambda = ${val.toFixed(3)}\\text{ m}` },
          ],
        };
      }
    },
  },
  {
    id: 'ideal-gas',
    title: 'আদর্শ গ্যাস সূত্র (PV = nRT)',
    category: 'chemistry-2',
    variables: [
      { id: 'P', name: 'চাপ (P)', type: 'pressure', default: 101325 },
      { id: 'V', name: 'আয়তন (V)', type: 'volume', default: 0.0224 },
      { id: 'n', name: 'মোল সংখ্যা (n)', type: 'mass', default: 1 },
      { id: 'T', name: 'তাপমাত্রা (T)', type: 'temperature', default: 273.15 },
    ],
    solve(targetId, inputs) {
      const R = 8.314;
      const P = inputs.P ?? 101325;
      const V = inputs.V ?? 0.0224;
      const n = inputs.n ?? 1;
      const T = inputs.T ?? 273.15;

      if (targetId === 'P') {
        if (Math.abs(V) < 1e-8) throw new Error('আয়তন শূন্য হতে পারে না।');
        const val = (n * R * T) / V;
        return {
          value: val,
          unit: 'প্যাসকেল (Pa)',
          steps: [
            { label: 'মূল সমীকরণ', latex: 'P = \\frac{nRT}{V}' },
            { label: 'মান প্রতিস্থাপন', latex: `P = \\frac{(${n}) \\cdot 8.314 \\cdot (${T})}{${V}}` },
            { label: 'ফলাফল', latex: `P = ${val.toFixed(2)}\\text{ Pa}` },
          ],
        };
      } else if (targetId === 'V') {
        if (Math.abs(P) < 1e-2) throw new Error('চাপ শূন্য হতে পারে না।');
        const val = (n * R * T) / P;
        return {
          value: val,
          unit: 'ঘন মিটার (m³)',
          steps: [
            { label: 'সমীকরণ রূপান্তর', latex: 'V = \\frac{nRT}{P}' },
            { label: 'মান প্রতিস্থাপন', latex: `V = \\frac{(${n}) \\cdot 8.314 \\cdot (${T})}{${P}}` },
            { label: 'ফলাফল', latex: `V = ${val.toFixed(5)}\\text{ m}^3` },
          ],
        };
      } else if (targetId === 'n') {
        const val = (P * V) / (R * T);
        return {
          value: val,
          unit: 'মোল (mol)',
          steps: [
            { label: 'সমীকরণ রূপান্তর', latex: 'n = \\frac{PV}{RT}' },
            { label: 'মান প্রতিস্থাপন', latex: `n = \\frac{(${P}) \\cdot (${V})}{8.314 \\cdot (${T})}` },
            { label: 'ফলাফল', latex: `n = ${val.toFixed(3)}\\text{ mol}` },
          ],
        };
      } else {
        const val = (P * V) / (n * R);
        return {
          value: val,
          unit: 'কেলভিন (K)',
          steps: [
            { label: 'সমীকরণ রূপান্তর', latex: 'T = \\frac{PV}{nR}' },
            { label: 'মান প্রতিস্থাপন', latex: `T = \\frac{(${P}) \\cdot (${V})}{(${n}) \\cdot 8.314}` },
            { label: 'ফলাফল', latex: `T = ${val.toFixed(2)}\\text{ K}` },
          ],
        };
      }
    },
  },
  {
    id: 'solution-concentration',
    title: 'প্রমাণ দ্রবণ ও মোলারিটি (w = SMV / 1000)',
    category: 'chemistry-1',
    variables: [
      { id: 'w', name: 'দ্রব্যের ভর (w)', type: 'mass', default: 4 },
      { id: 'S', name: 'মোলারিটি (S)', type: 'concentration', default: 0.1 },
      { id: 'M', name: 'আণবিক ভর (M)', type: 'mass', default: 40 },
      { id: 'V', name: 'আয়তন (V)', type: 'volume', default: 1 }, // L -> converted in solver if needed
    ],
    solve(targetId, inputs) {
      const w = inputs.w ?? 4;
      const S = inputs.S ?? 0.1;
      const M = inputs.M ?? 40;
      const VmL = (inputs.V ?? 1) * 1000; // base L to mL

      if (targetId === 'w') {
        const val = (S * M * VmL) / 1000;
        return {
          value: val,
          unit: 'গ্রাম (g)',
          steps: [
            { label: 'মূল সমীকরণ', latex: 'w = \\frac{SMV}{1000}' },
            { label: 'মান প্রতিস্থাপন', latex: `w = \\frac{(${S}) \\cdot (${M}) \\cdot (${VmL})}{1000}` },
            { label: 'ফলাফল', latex: `w = ${val.toFixed(3)}\\text{ g}` },
          ],
        };
      } else if (targetId === 'S') {
        if (Math.abs(M * VmL) < 1e-6) throw new Error('আণবিক ভর বা আয়তন শূন্য হতে পারে না।');
        const val = (w * 1000) / (M * VmL);
        return {
          value: val,
          unit: 'মোলার (mol/L)',
          steps: [
            { label: 'সমীকরণ রূপান্তর', latex: 'S = \\frac{1000 w}{M V}' },
            { label: 'মান প্রতিস্থাপন', latex: `S = \\frac{1000 \\cdot (${w})}{(${M}) \\cdot (${VmL})}` },
            { label: 'ফলাফল', latex: `S = ${val.toFixed(4)}\\text{ M}` },
          ],
        };
      } else {
        if (Math.abs(S * VmL) < 1e-6) throw new Error('মোলারিটি বা আয়তন শূন্য হতে পারে না।');
        const val = (w * 1000) / (S * VmL);
        return {
          value: val,
          unit: 'গ্রাম/মোল (g/mol)',
          steps: [
            { label: 'সমীকরণ রূপান্তর', latex: 'M = \\frac{1000 w}{S V}' },
            { label: 'মান প্রতিস্থাপন', latex: `M = \\frac{1000 \\cdot (${w})}{(${S}) \\cdot (${VmL})}` },
            { label: 'ফলাফল', latex: `M = ${val.toFixed(2)}\\text{ g/mol}` },
          ],
        };
      }
    },
  },
  {
    id: 'parallelogram-law',
    title: 'ভেক্টরের সামান্তরিক সূত্র ও লব্ধি (R = √(P² + Q² + 2PQ cosα))',
    category: 'physics-1',
    variables: [
      { id: 'R', name: 'লব্ধি (R)', type: 'force', default: 35 },
      { id: 'P', name: 'প্রথম বল (P)', type: 'force', default: 25 },
      { id: 'Q', name: 'দ্বিতীয় বল (Q)', type: 'force', default: 20 },
      { id: 'alpha', name: 'মধ্যবর্তী কোণ (α)', type: 'angle', default: 60 },
    ],
    solve(targetId, inputs) {
      const P = inputs.P ?? 25;
      const Q = inputs.Q ?? 20;
      const alphaRad = inputs.alpha ?? Math.PI / 3;
      const R = inputs.R ?? 35;
      const cosAlpha = Math.cos(alphaRad);

      if (targetId === 'R') {
        const val = Math.sqrt(P * P + Q * Q + 2 * P * Q * cosAlpha);
        return {
          value: val,
          unit: 'নিউটন (N)',
          steps: [
            { label: 'মূল সমীকরণ', latex: 'R = \\sqrt{P^2 + Q^2 + 2PQ\\cos\\alpha}' },
            { label: 'মান প্রতিস্থাপন', latex: `R = \\sqrt{(${P})^2 + (${Q})^2 + 2 \\cdot ${P} \\cdot ${Q} \\cdot \\cos(${Math.round((alphaRad * 180) / Math.PI)}^\\circ)}` },
            { label: 'ফলাফল', latex: `R = ${val.toFixed(3)}\\text{ N}` },
          ],
        };
      } else if (targetId === 'P') {
        const aCoeff = 1;
        const bCoeff = 2 * Q * cosAlpha;
        const cCoeff = Q * Q - R * R;
        const disc = bCoeff * bCoeff - 4 * aCoeff * cCoeff;
        if (disc < 0) throw new Error('দেওয়া লব্ধি ও কোণের জন্য এই বল অসম্ভব।');
        const val = (-bCoeff + Math.sqrt(disc)) / (2 * aCoeff);
        return {
          value: Math.max(0, val),
          unit: 'নিউটন (N)',
          steps: [
            { label: 'দ্বিঘাত সমীকরণ সমাধান', latex: 'P^2 + (2Q\\cos\\alpha)P + (Q^2 - R^2) = 0' },
            { label: 'ফলাফল', latex: `P = ${Math.max(0, val).toFixed(3)}\\text{ N}` },
          ],
        };
      } else if (targetId === 'Q') {
        const aCoeff = 1;
        const bCoeff = 2 * P * cosAlpha;
        const cCoeff = P * P - R * R;
        const disc = bCoeff * bCoeff - 4 * aCoeff * cCoeff;
        if (disc < 0) throw new Error('দেওয়া লব্ধি ও কোণের জন্য এই বল অসম্ভব।');
        const val = (-bCoeff + Math.sqrt(disc)) / (2 * aCoeff);
        return {
          value: Math.max(0, val),
          unit: 'নিউটন (N)',
          steps: [
            { label: 'দ্বিঘাত সমীকরণ সমাধান', latex: 'Q^2 + (2P\\cos\\alpha)Q + (P^2 - R^2) = 0' },
            { label: 'ফলাফল', latex: `Q = ${Math.max(0, val).toFixed(3)}\\text{ N}` },
          ],
        };
      } else {
        const cosVal = (R * R - P * P - Q * Q) / (2 * P * Q);
        if (cosVal < -1 || cosVal > 1) throw new Error('এই লব্ধি মান P ও Q এর জন্য অসম্ভব (cosα সীমার বাইরে)।');
        const val = (Math.acos(cosVal) * 180) / Math.PI;
        return {
          value: val,
          unit: 'ডিগ্রি (°)',
          steps: [
            { label: 'কোণ রূপান্তর', latex: '\\alpha = \\arccos\\left(\\frac{R^2 - P^2 - Q^2}{2PQ}\\right)' },
            { label: 'মান প্রতিস্থাপন', latex: `\\alpha = \\arccos\\left(\\frac{(${R})^2 - (${P})^2 - (${Q})^2}{2 \\cdot ${P} \\cdot ${Q}}\\right)` },
            { label: 'ফলাফল', latex: `\\alpha = ${val.toFixed(2)}^\\circ` },
          ],
        };
      }
    },
  },
  {
    id: 'vector-max-min-forces',
    title: 'সর্বোচ্চ ও সর্বনিম্ন লব্ধি থেকে বল দুটি নির্ণয় (R_max, R_min → P, Q)',
    category: 'physics-1',
    variables: [
      { id: 'Rmax', name: 'সর্বোচ্চ লব্ধি (R_max = P + Q)', type: 'force', default: 40 },
      { id: 'Rmin', name: 'সর্বনিম্ন লব্ধি (R_min = |P − Q|)', type: 'force', default: 10 },
    ],
    solve(targetId, inputs) {
      const Rmax = inputs.Rmax ?? 40;
      const Rmin = inputs.Rmin ?? 10;
      if (Rmax < Rmin) throw new Error('সর্বোচ্চ লব্ধি সর্বনিম্ন লব্ধির চেয়ে ছোট হতে পারে না।');

      const P = (Rmax + Rmin) / 2;
      const Q = (Rmax - Rmin) / 2;

      return {
        value: targetId === 'Rmin' ? Q : P,
        unit: 'নিউটন (N)',
        steps: [
          { label: 'সূত্র', latex: 'R_{max} = P + Q, \\quad R_{min} = P - Q' },
          { label: 'যোগ করে P নির্ণয়', latex: `P = \\frac{R_{max} + R_{min}}{2} = \\frac{${Rmax} + ${Rmin}}{2} = ${P}\\text{ N}` },
          { label: 'বিয়োগ করে Q নির্ণয়', latex: `Q = \\frac{R_{max} - R_{min}}{2} = \\frac{${Rmax} - ${Rmin}}{2} = ${Q}\\text{ N}` },
          { label: 'ফলাফল', latex: `P = ${P}\\text{ N}, \\quad Q = ${Q}\\text{ N}` },
        ],
      };
    },
  },
  {
    id: 'vector-components-magnitude',
    title: 'উপাংশ থেকে মান ও সঠিক কোয়াড্র্যান্ট কোণ (Ax, Ay → |A|, θ)',
    category: 'physics-1',
    variables: [
      { id: 'Ax', name: 'X-উপাংশ (Ax)', type: 'length', default: 3 },
      { id: 'Ay', name: 'Y-উপাংশ (Ay)', type: 'length', default: 4 },
      { id: 'Az', name: 'Z-উপাংশ (Az)', type: 'length', default: 0 },
    ],
    solve(targetId, inputs) {
      const Ax = inputs.Ax ?? 3;
      const Ay = inputs.Ay ?? 4;
      const Az = inputs.Az ?? 0;
      const mag = Math.hypot(Ax, Ay, Az);
      const rawTheta = (Math.atan2(Math.abs(Ay), Math.abs(Ax)) * 180) / Math.PI;

      let quadStr = '১ম চতুর্ভাগ (1st Quadrant)';
      let finalAngle = rawTheta;
      if (Ax >= 0 && Ay >= 0) {
        quadStr = '১ম চতুর্ভাগ: θ';
        finalAngle = rawTheta;
      } else if (Ax < 0 && Ay >= 0) {
        quadStr = '২য় চতুর্ভাগ: 180° − θ';
        finalAngle = 180 - rawTheta;
      } else if (Ax < 0 && Ay < 0) {
        quadStr = '৩য় চতুর্ভাগ: 180° + θ';
        finalAngle = 180 + rawTheta;
      } else {
        quadStr = '৪র্থ চতুর্ভাগ: 360° − θ';
        finalAngle = 360 - rawTheta;
      }

      return {
        value: targetId === 'Ay' ? Ay : targetId === 'Az' ? Az : mag,
        unit: targetId === 'Ay' || targetId === 'Az' ? 'একক' : 'একক (Magnitude)',
        steps: [
          { label: 'মানের সূত্র', latex: '|\\vec{A}| = \\sqrt{A_x^2 + A_y^2 + A_z^2}' },
          { label: 'মান প্রতিস্থাপন', latex: `|\\vec{A}| = \\sqrt{(${Ax})^2 + (${Ay})^2 + (${Az})^2} = ${mag.toFixed(3)}` },
          { label: 'কোয়াড্র্যান্ট বিশ্লেষণ', latex: `\\text{অবস্থান: } ${quadStr} \\implies \\theta = ${finalAngle.toFixed(2)}^\\circ` },
        ],
      };
    },
  },
  {
    id: 'vector-dot-angle',
    title: 'দুটি ভেক্টরের মধ্যবর্তী কোণ নির্ণয় (A·B = AB cosθ → θ)',
    category: 'physics-1',
    variables: [
      { id: 'Ax', name: 'A_x', type: 'length', default: 1 },
      { id: 'Ay', name: 'A_y', type: 'length', default: 2 },
      { id: 'Az', name: 'A_z', type: 'length', default: 2 },
      { id: 'Bx', name: 'B_x', type: 'length', default: 2 },
      { id: 'By', name: 'B_y', type: 'length', default: 0 },
      { id: 'Bz', name: 'B_z', type: 'length', default: 1 },
    ],
    solve(targetId, inputs) {
      const Ax = inputs.Ax ?? 1;
      const Ay = inputs.Ay ?? 2;
      const Az = inputs.Az ?? 2;
      const Bx = inputs.Bx ?? 2;
      const By = inputs.By ?? 0;
      const Bz = inputs.Bz ?? 1;

      const dot = Ax * Bx + Ay * By + Az * Bz;
      const magA = Math.hypot(Ax, Ay, Az);
      const magB = Math.hypot(Bx, By, Bz);

      if (magA < 1e-6 || magB < 1e-6) throw new Error('শূন্য ভেক্টরের মধ্যবর্তী কোণ অনির্ধারিত।');
      const cosTheta = Math.max(-1, Math.min(1, dot / (magA * magB)));
      const thetaDeg = (Math.acos(cosTheta) * 180) / Math.PI;

      return {
        value: thetaDeg,
        unit: 'ডিগ্রি (°)',
        steps: [
          { label: 'ডট গুণন', latex: '\\vec{A} \\cdot \\vec{B} = A_x B_x + A_y B_y + A_z B_z' },
          { label: 'মান গণনা', latex: `\\vec{A} \\cdot \\vec{B} = (${Ax})(${Bx}) + (${Ay})(${By}) + (${Az})(${Bz}) = ${dot}` },
          { label: 'কোণ নির্ণয় সূত্র', latex: '\\theta = \\arccos\\left(\\frac{\\vec{A} \\cdot \\vec{B}}{|\\vec{A}| |\\vec{B}|}\\right)' },
          { label: 'ফলাফল', latex: `\\theta = ${thetaDeg.toFixed(2)}^\\circ` },
        ],
      };
    },
  },
];
